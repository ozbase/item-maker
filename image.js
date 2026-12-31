const $=id=>document.getElementById(id);
let timer;
function notify(message){
  clearTimeout(timer); $('toast').textContent=message; $('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,3500);
}
const canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
let source=null, original=null, x=0,y=0,scale=100,output=null, drag, job=0, loading=0;
let legacy=false;
function draw(){
  const r=source?Math.min(1,512/Math.max(source.width,source.height)):1;
  const w=canvas.width=source&&!legacy?Math.max(1,Math.round(source.width*r)):256;
  const h=canvas.height=source&&!legacy?Math.max(1,Math.round(source.height*r)):256;
  canvas.style.width='min(100%, '+(256*w/Math.max(w,h))+'px)';
  $('drop').classList.toggle('loaded',!!source);
  $('zoom').value=scale; $('percent').textContent=scale+'%';
  for(const key of ['copyImg','download','zoom','fit','remove']) $(key).disabled=!source;
  if(source){
    const s=2.56*scale/Math.max(source.width,source.height);
    const dw=legacy?source.width*s:w*scale/100,dh=legacy?source.height*s:h*scale/100;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(source,w/2+x*w/256-dw/2,h/2+y*h/256-dh/2,dw,dh);
  }
  const id=++job;
  output=null;
  $('info').textContent=source?'変換中…':'出力　長辺最大512 px ・ PNG ・ 150 KB 以内';
  $('sizes').replaceChildren();
  for(const n of [64,48,32]){
    const d=document.createElement('div');d.style.setProperty('--size',n+'px');
    if(source){const im=new Image();d.append(im)}
    d.append(n+' px');$('sizes').append(d);
  }
  if(!source)return;
  $('copyImg').disabled=$('download').disabled=true;
  encode(id);
}
async function encode(id){
  const tmp=document.createElement('canvas'),c=tmp.getContext('2d',{willReadFrequently:true});
  const longest=Math.max(canvas.width,canvas.height);
  for(let limit=longest;limit>=1;limit=Math.floor(limit*.85)){
    const w=tmp.width=Math.max(1,Math.round(canvas.width*limit/longest));
    const h=tmp.height=Math.max(1,Math.round(canvas.height*limit/longest));
    c.imageSmoothingQuality='high';
    c.drawImage(canvas,0,0,w,h);
    const raw=c.getImageData(0,0,w,h);
    for(const bits of [8,6,5,4]){
      if(bits<8){
        const levels=2**bits-1;
        const pixels=new ImageData(raw.data.slice(),w,h);
        for(let i=0;i<pixels.data.length;i++) if(i%4!==3)
          pixels.data[i]=Math.round(raw.data[i]*levels/255)*255/levels;
        c.putImageData(pixels,0,0);
      }
      const blob=await new Promise(resolve=>tmp.toBlob(resolve,'image/png'));
      if(id!==job)return;
      if(blob && blob.size<=150000){
        output=blob;
        $('info').textContent=source.width+'×'+source.height+' → '+w+'×'+h+' PNG ・ '+(blob.size/1000).toFixed(1)+' KB ✓'+(bits<8?' 減色':'');
        $('copyImg').disabled=$('download').disabled=false;
        const url=tmp.toDataURL();
        $('sizes').querySelectorAll('img').forEach(im=>im.src=url);
        return;
      }
    }
  }
  $('info').textContent='画像を変換できませんでした';
}
async function loadImage(blob,pos={},id=++loading){
  try{
    let im=null;
    if(blob){
      if(!/^image\/(png|jpeg|webp)$/i.test(blob.type))throw Error();
      im=await createImageBitmap(blob);
    }
    if(id!==loading){im?.close();return false}
    legacy=!!pos.id && pos.frame!==512;
    source?.close(); source=im;original=blob;
    x=pos.x??0;y=pos.y??0;scale=pos.scale??100;draw();return true;
  }catch{notify('PNG・JPEG・WebPを選択してください');return false}
}
async function incoming(blob,id=++loading){
  if(id!==loading)return;
  if(blob && blob.size>5000000){notify('画像は5 MB（5,000,000バイト）以内にしてください');return}
  if(await loadImage(blob,{},id))changed();
}
$('choose').onclick=$('selectBtn').onclick=()=>$('file').click();
$('file').onchange=e=>{if(e.target.files[0])incoming(e.target.files[0]);e.target.value=''};
$('remove').onclick=()=>incoming(null);
$('fit').onclick=()=>{legacy=false;x=y=0;scale=100;draw();changed()};
$('zoom').oninput=e=>{scale=+e.target.value;draw();changed()};
canvas.onwheel=e=>{if(source){e.preventDefault();scale=Math.max(10,Math.min(600,scale-Math.sign(e.deltaY)*5));draw();changed()}};
canvas.onpointerdown=e=>{if(source){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y]}};
canvas.onlostpointercapture=()=>drag=null;
canvas.onpointermove=e=>{
  if(!drag||!source)return;
  x=drag[2]+(e.clientX-drag[0])*256/canvas.clientWidth;
  y=drag[3]+(e.clientY-drag[1])*256/canvas.clientHeight;
  draw();changed();
};
document.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('drop').classList.add('over')}};
document.ondragleave=()=>$('drop').classList.remove('over');
document.ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');if(e.dataTransfer.files[0])incoming(e.dataTransfer.files[0])};
document.onpaste=e=>{const f=e.clipboardData.files[0];if(f&&!document.querySelector('dialog[open]')){e.preventDefault();incoming(f)}};
$('paste').onclick=async()=>{
  try{for(const item of await navigator.clipboard.read()){
    const type=item.types.find(t=>t.startsWith('image/'));
    if(type)return incoming(await item.getType(type));
  }}catch{}
  notify('画像をコピーして Ctrl + V で貼り付けてください');
};
$('fetchBtn').onclick=async()=>{
  const id=++loading;
  try{
    const u=new URL($('url').value.trim());
    if(u.protocol!=='https:')throw Error();
    const res=await fetch(u,{credentials:'omit',signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error();
    await incoming(await res.blob(),id);
  }catch{notify('取得できません。公開HTTPS画像を確認するか、画像を直接貼り付けてください')}
};
$('download').onclick=()=>{
  if(!output)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(output);
  a.download=(value(0)||'item').replace(/[\\/:*?"<>|]/g,'_')+'.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('copyImg').onclick=async()=>{
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':output})]);notify('画像をコピーしました')}
  catch{notify('コピーできません。画像保存をご利用ください')}
};
