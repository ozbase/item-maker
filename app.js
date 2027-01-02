const icons={box:'M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10M7 5l10 5',list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',image:'M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M16 7h.1v.1H16z',upload:'M12 16V3M6 9l6-6 6 6M3 15v6h18v-6',chat:'M3 4h18v13H9l-6 4zM8 9h8M8 13h4'};
function icon(name){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const oldNames=['商品名','商品説明','Food','Drink','Joint','使用エモート項目'];
const names=['商品名','商品説明','Food','Drink','Joint','賞味期限','飲食時間','使用エモート項目','バフ効果','リワード','重量','価格'];
const makeFormat=fields=>fields.map(n=>n+(['使用エモート項目','価格'].includes(n)?'：':':')+'{'+n+'}').join('\n');
const initial=makeFormat(names);
let format=initial, current='', status='未申請',dirty=false,products=[],db;
const singleLine=text=>text.replace(/[\r\n\u2028\u2029]/g,'');
const inputs=names.map((n,i)=>{
  const row=document.createElement('div');
  row.className='bar field';
  row.innerHTML='<label for="f'+i+'">'+n+'</label>';
  const input=document.createElement(i===1?'textarea':'input');
  input.id='f'+i;input.rows=3;input.autocomplete='off';
  if(i===2||i===3){input.type='number';input.step='any'}
  const choices=i===0?[]:i===1?['要相談','考え中']:['なし','要相談','考え中'];
  for(const option of choices){
    const l=document.createElement('label');l.className='option';
    const box=document.createElement('input');box.type='checkbox';box.value=option;
    box.onchange=()=>{
      for(const b of row.querySelectorAll('input'))if(b!==box)b.checked=false;
      preset(i,box.checked?option:'');changed();
    };
    l.append(box,option);row.append(l);
  }
  if(i===1){
    const note=document.createElement('small');
    note.textContent='　*改行無効';
    row.querySelector('label').append(note);
    input.placeholder='表示幅に合わせて自動で折り返します。';
    input.onbeforeinput=e=>{
      if(!e.isComposing && ['insertLineBreak','insertParagraph'].includes(e.inputType))e.preventDefault();
    };
  }
  input.oninput=()=>{
    if(i===1 && input.value!==singleLine(input.value)){
      const caret=singleLine(input.value.slice(0,input.selectionStart)).length;
      input.value=singleLine(input.value);
      input.setSelectionRange(caret,caret);
    }
    if(i===1&&input.dataset.preset){
      input.dataset.preset='';
      for(const b of row.querySelectorAll('input'))b.checked=false;
    }
    changed();
  };
  const group=document.createElement('div');
  group.className=i<2?'entry wide':'entry';
  group.append(row,input);
  if(n==='賞味期限'){
    input.hidden=true;
    row.querySelector('label').htmlFor='expiryDays';
    const controls=document.createElement('div');
    controls.className='expiryControls';
    for(const [id,label,unit,max] of [['expiryDays','日数','日',365],['expiryHours','時間','時間',23]]){
      const select=document.createElement('select');
      select.id=id;
      select.setAttribute('aria-label','賞味期限の'+label);
      select.add(new Option('－ '+unit,''));
      for(let v=0;v<=max;v++)select.add(new Option(v+unit,String(v)));
      select.onchange=()=>{
        const d=Number($('expiryDays').value),h=Number($('expiryHours').value);
        input.value=d&&h?d+'日'+h+'時間':d?d+'日間':h?h+'時間':'';
        input.hidden=true;
        changed();
      };
      controls.append(select);
    }
    group.append(controls);
  }
  $('fields').append(group);
  if(i===1)group.append($('crimeNote'));
  return input;
});
function parseExpiry(text){
  const m=/^(?:(\d+)日間?)?(?:(\d+)時間)?$/.exec(text.normalize('NFKC').replace(/\s/g,''));
  if(!m)return null;
  const hours=Number(m[1]||0)*24+Number(m[2]||0);
  return Number.isSafeInteger(hours)?[Math.floor(hours/24),hours%24]:null;
}
function syncExpiry(input){
  const parsed=parseExpiry(input.dataset.manual||'');
  const [days,hours]=parsed||[0,0];
  const d=$('expiryDays'),h=$('expiryHours');
  if(d.lastElementChild.dataset.extra)d.lastElementChild.remove();
  if(days>365){const extra=new Option(days+'日',String(days));extra.dataset.extra='1';d.add(extra)}
  d.value=days||hours?String(days):'';
  h.value=days||hours?String(hours):'';
  input.hidden=!input.dataset.preset&&!!parsed;
  d.parentElement.hidden=!!input.dataset.preset;
  input.readOnly=true;
}
function preset(i,opt,text){
  if(i===0||(i===1&&opt==='なし'))opt='';
  if(opt==='お任せ')opt='要相談';
  const f=inputs[i];
  if(text!==undefined)f.dataset.manual=i===1?singleLine(text):text;
  else if(!f.dataset.preset)f.dataset.manual=f.value;
  if(i===2||i===3)f.type=opt?'text':'number';
  f.dataset.preset=opt;
  f.readOnly=i!==1&&!!opt;f.value=opt||f.dataset.manual||'';
  if(f.id==='f5')syncExpiry(f);
  for(const b of f.previousElementSibling.querySelectorAll('input'))b.checked=b.value===opt;
}
const value=i=>{
  const text=inputs[i].value;
  if(i===1&&$('crime').checked&&!text.trimStart().startsWith('【犯罪利用禁止】'))return '【犯罪利用禁止】'+text;
  return text;
};
$('crime').onchange=changed;
let publication=null;
const imageHost='https://item-maker-images.pages.dev';
// Keep the Drive sharing URL in saved products. Only the application text needs a direct image URL.
function directImageUrl(url){
  if(typeof url==='string'&&/^https:\/\/blogger\.googleusercontent\.com\/img\/[A-Za-z0-9_/-]+\/s0\/[a-zA-Z0-9_-]+\.png$/.test(url))return url;
  const match=/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)\/view(?:\?[^#\s]*)?$/.exec(url);
  if(!match)return '';
  const key=new URL(url).searchParams.get('resourcekey');
  return 'https://lh3.googleusercontent.com/d/'+match[1]+'=s0'+(key?'?resourcekey='+encodeURIComponent(key):'');
}
let useImages=[];
const maxUse=5;
const useMode=()=>useImages.length===1?'固定':'使用するたびにランダムで1枚';
function renderUse(){
  const list=$('useList');
  list.querySelectorAll('img').forEach(img=>URL.revokeObjectURL(img.src));
  list.replaceChildren();
  $('useCount').textContent=(useImages.length?useMode()+'　':'')+useImages.length+' / '+maxUse+' 枚';
  $('addUse').disabled=$('pasteUse').disabled=useImages.length>=maxUse;
  useImages.forEach(({blob},i)=>{
    const frame=document.createElement('figure'),img=new Image();
    img.src=URL.createObjectURL(blob);img.alt='使用時の画像 '+(i+1);
    const number=document.createElement('span'),remove=document.createElement('button');
    number.textContent=i+1;
    remove.textContent='×';remove.setAttribute('aria-label',img.alt+'を外す');
    remove.onclick=()=>{useImages.splice(i,1);renderUse();changed()};
    frame.append(img,number,remove);list.append(frame);
  });
}
function lockEditor(locked){
  document.querySelectorAll('header,main,#tabs').forEach(el=>el.inert=locked);
}
async function addUseImages(files){
  if(document.querySelector('main').inert||!files.length)return;
  if(files.length+useImages.length>maxUse){notify('使用時の画像は合計5枚までです');return}
  if(files.some(f=>f.size>5000000||!/^image\/(png|jpeg|webp)$/i.test(f.type))){
    notify('1枚5 MB以内のPNG・JPEG・WebPを選択してください');return;
  }
  lockEditor(true);
  try{
    const added=[];
    for(const file of files){
      const bmp=await createImageBitmap(file);
      const c=document.createElement('canvas');
      try{
        const r=Math.min(1,512/Math.max(bmp.width,bmp.height));
        c.width=Math.max(1,Math.round(bmp.width*r));c.height=Math.max(1,Math.round(bmp.height*r));
        const context=c.getContext('2d');
        context.imageSmoothingQuality='high';
        context.drawImage(bmp,0,0,c.width,c.height);
      }finally{bmp.close()}
      const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
      if(!blob)throw Error();
      added.push({blob,publication:null});
    }
    useImages.push(...added);renderUse();changed();
  }catch{notify('追加画像を読み込めませんでした')}
  finally{lockEditor(false)}
}
$('useNote').oninput=changed;
$('addUse').onclick=()=>$('useFiles').click();
$('pasteUse').onclick=async()=>{
  const list=useImages;
  try{
    for(const item of await navigator.clipboard.read()){
      const type=item.types.find(t=>t.startsWith('image/'));
      if(!type)continue;
      const file=await item.getType(type);
      if(useImages===list)await addUseImages([file]);
      return;
    }
  }catch{}
  $('pasteUse').focus();notify('画像をコピーして、このボタンで Ctrl + V を押してください');
};
$('useFiles').onchange=e=>{addUseImages([...e.target.files]);e.target.value=''};
const useDrop=$('useDrop');
useDrop.ondragover=e=>{
  e.preventDefault();e.stopPropagation();$('drop').classList.remove('over');useDrop.classList.add('over');
};
useDrop.ondragleave=()=>useDrop.classList.remove('over');
useDrop.ondrop=e=>{
  e.preventDefault();e.stopPropagation();useDrop.classList.remove('over');addUseImages([...e.dataTransfer.files]);
};
useDrop.onpaste=e=>{
  if(e.clipboardData.files.length){e.preventDefault();e.stopPropagation();addUseImages([...e.clipboardData.files])}
};
function invalidateLink(){
  if(!publication)return;
  publication=null;
  render();
}
function render(){
  $('itemName').textContent=value(0).trim()||'商品名';
  $('tipName').textContent=$('itemName').textContent;
  $('tipDescription').textContent=value(1)||'商品説明';
  const [days,hours]=parseExpiry(value(5))||[0,0];
  const expiry=$('tipExpiry');
  expiry.hidden=!days&&!hours;
  expiry.textContent=expiry.hidden?'':'賞味期限: 残り'+(days?days+'日':'')+hours+'時間';
  $('deleteProduct').hidden=!current;
  let text=format.replace(/\{([^{}\n]+)\}/g,(all,k)=>names.includes(k)?value(names.indexOf(k)):all);
  const missing=names.filter(n=>!format.includes('{'+n+'}'));
  $('missingFields').hidden=!missing.length;
  $('missingFields').textContent='編集済みテンプレートに含まれない項目：'+missing.join('、')+'。「テンプレート編集」で追加できます。';
  const linked=directImageUrl(publication?.url);
  if($('include').checked&&linked)text+='\n'+linked;
  if($('include').checked&&useImages.length){
    text+='\n\n【アイテム使用時の画像】\n表示方法：'+useMode()+'（'+useImages.length+'枚）';
    for(const item of useImages){
      const url=directImageUrl(item.publication?.url);
      if(url)text+='\n'+url;
    }
  }
  const note=$('useNote').value.trim();
  if(note)text+='\n備考：'+note;
  const images=original?[{publication},...useImages]:useImages;
  const registered=images.filter(i=>directImageUrl(i.publication?.url)).length;
  const waiting=images.some(i=>i.publication?.id);
  $('publicStatus').textContent=images.length?'登録済み '+registered+' / '+images.length+' 枚'+(waiting?' ・ 受付済みの画像があります':''):'';
  $('register').disabled=!$('include').checked||registered===images.length;
  $('preview').textContent=$('generated').textContent=text;
  $('feedback').textContent='';
  $('state').textContent=dirty?'未保存':status;
  $('submitted').textContent=status==='申請済み'?'未申請に戻す':'申請済みにする';
  $('save').textContent=current?'変更を保存':'下書き保存';
}
function changed(){
  dirty=true;render();
  const tab=$('tabs').querySelector('[aria-pressed=true]');
  if(tab){
    tab.title=value(0).trim()||'新規商品';
    tab.querySelector('b').textContent=tab.title;
  }
}
$('include').onchange=changed;
const waitFor=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function saveImages(images,btn,valid){
  let nextUpload=0;
  const pending=images.filter(item=>!directImageUrl(item.publication?.url));
  for(const [index,item] of pending.entries()){
    if(item.publication?.id)continue;
    btn.textContent='送信中 '+(index+1)+'/'+pending.length;
    // The image server accepts one upload per five seconds from the same IP.
    if(nextUpload>Date.now())await waitFor(nextUpload-Date.now());
    for(let retry=0;;retry++){
      if(!valid())return false;
      const response=await fetch(imageHost+'/upload?target=blogger',{method:'POST',body:item.blob,credentials:'omit',signal:AbortSignal.timeout(30000)});
      if(response.status===429&&retry<2){await waitFor(5200);continue}
      if(response.status===429){notify('5秒後に再度お試しください');return false}
      if(response.status===503){notify('Blogger連携を利用できません。時間をおいて再度お試しください');return false}
      if(response.status!==202)throw Error();
      const {id}=await response.json();
      if(!/^b-[0-9a-f-]{36}\.png$/.test(id)||!valid())throw Error();
      item.publication={id};changed();await save(status);
      nextUpload=Date.now()+5100;
      break;
    }
  }
  const start=Date.now();
  while(valid()&&pending.length){
    const elapsed=Math.floor((Date.now()-start)/1000);
    if(elapsed>=180){notify('保存を待っています。「画像登録」で再確認できます');return false}
    btn.textContent='登録待ち '+pending.length+'枚・'+elapsed+'秒';
    const results=await Promise.allSettled(pending.map(async item=>{
      const res=await fetch(imageHost+'/result/'+encodeURIComponent(item.publication.id),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(res.status===202)return;
      if(res.status===404)return null;
      if(!res.ok)throw Error();
      const {url}=await res.json();
      if(!directImageUrl(url))throw Error();
      return {url};
    }));
    if(!valid())return false;
    let expiredJob=false;
    for(let i=pending.length-1;i>=0;i--){
      const result=results[i];
      if(result.status==='rejected'||result.value===undefined)continue;
      pending[i].publication=result.value;
      if(!result.value)expiredJob=true;
      pending.splice(i,1);changed();
    }
    if(dirty)await save(status);
    if(expiredJob){notify('受付情報の期限が切れました。再度「画像登録」を押してください');return false}
    if(pending.length)await waitFor(4000);
  }
  return valid();
}
$('generate').onclick=async()=>{
  if($('include').checked&&((original&&!directImageUrl(publication?.url))||useImages.some(i=>!directImageUrl(i.publication?.url)))){
    notify('「画像登録」を押してから生成してください。文章だけの場合はリンクのチェックを外してください。');
    $('register').focus();return;
  }
  render();$('result').showModal();
  $('parts').replaceChildren();
  let rest=$('generated').textContent;
  $('copy').textContent=rest.length>2000?'全文をコピー':'Discord用にコピー';
  if(rest.length>2000){
    const parts=[];
    while(rest.length>2000){
      let cut=rest.lastIndexOf('\n',1999)+1;
      if(!cut)cut=/[\uD800-\uDBFF]/.test(rest[1999])?1999:2000;
      parts.push(rest.slice(0,cut));rest=rest.slice(cut);
    }
    parts.push(rest);
    $('feedback').textContent='2,000文字を超えています。分けて貼る場合は、番号順にコピーしてください。';
    parts.forEach((part,i)=>{
      const b=document.createElement('button');
      b.textContent=(i+1)+' / '+parts.length+' をコピー';
      b.onclick=async()=>{
        try{await navigator.clipboard.writeText(part);$('feedback').textContent=(i+1)+' / '+parts.length+' をコピーしました。'}
        catch{$('feedback').textContent='コピーできませんでした。本文を選択してコピーしてください。'}
      };
      $('parts').append(b);
    });
  }
};
$('register').onclick=async()=>{
  const btn=$('register');
  if($('include').checked&&(original||useImages.length)){
    if(original&&!output){notify('画像変換の完了をお待ちください');return}
    const activeSlot=slot, image=output, list=useImages;
    const same=()=>slot===activeSlot&&image===output&&list===useImages;
    const items=[...list];
    if(original)items.unshift({blob:image,get publication(){return publication},set publication(v){publication=v}});
    lockEditor(true);
    try{
      if(!await saveImages(items,btn,same))return;
      if(dirty)await save(status);
    }catch{notify('画像登録を確認できませんでした。「画像登録」で再試行してください');return}
    finally{btn.textContent='画像登録';lockEditor(false);render()}
  }
  notify(dirty?'登録済みです。商品の保存を再試行してください':'画像を登録しました。「生成」で申請文をコピーできます。');
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('generated').textContent);$('feedback').textContent='コピーしました。Discordに貼り付けてください。'}
  catch{const r=document.createRange();r.selectNodeContents($('generated'));window.getSelection().removeAllRanges();window.getSelection().addRange(r);$('feedback').textContent='選択した文章を Ctrl + C でコピーしてください。'}
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('edit').onclick=()=>{$('format').value=format;$('template').showModal()};
for(const n of names){
  const b=document.createElement('button');b.textContent=n;
  b.onclick=()=>{const t=$('format');t.setRangeText('{'+n+'}',t.selectionStart,t.selectionEnd,'end');t.focus()};
  $('tokens').append(b);
}
$('reset').onclick=()=>$('format').value=initial;
$('apply').onclick=async()=>{
  const v=$('format').value;
  if(!v.trim())return;
  try{await write([['settings',v,'format']]);format=v;$('template').close();render()}
  catch{alert('テンプレートを保存できませんでした')}
};
function write(entries){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(entries.map(e=>e[0]),'readwrite');
    for(const [s,v,k] of entries)tx.objectStore(s).put(v,k);
    tx.oncomplete=resolve;tx.onabort=reject;
  });
}
function read(store,key){
  return new Promise((resolve,reject)=>{
    const s=db.transaction(store).objectStore(store),q=key?s.get(key):s.getAll();
    q.onsuccess=()=>resolve(q.result);q.onerror=reject;
  });
}
const limit=5, lifetime=30*86400000, gateKey='itemMakerSlots';
let slot=1;
const expired=p=>p.time+lifetime<=Date.now();
const vacant=()=>[1,2,3,4,5].find(n=>!products.some(p=>p.slot===n));
function renderTabs(){
  const locked=products.length>=limit;
  try{
    const cookie=gateKey+'='+products.length;
    if(!document.cookie.split('; ').includes(cookie))
      document.cookie=cookie+'; Path=/item-maker/; Max-Age=2592000; SameSite=Lax; Secure';
  }catch{}
  $('gate').textContent=(locked?'満杯です。商品を削除すると空きます。':'')+'タブ切替時に変更を保存します。最終保存から30日後に自動削除されます。';
  $('count').textContent=products.length+' / 5 件';
  $('duplicate').disabled=locked;
  for(const id of ['save','submitted','generate'])$(id).disabled=locked&&!current;
  $('tabs').replaceChildren();
  for(let n=1;n<=limit;n++){
    const item=products.find(p=>p.slot===n);
    const btn=document.createElement('button'),badge=document.createElement('span'),title=document.createElement('b');
    badge.textContent=n;
    const active=item?item.id===current:!current&&slot===n;
    title.textContent=active?(value(0).trim()||'新規商品'):(item?.name||'＋ 新規');
    const content=document.createElement('div');
    content.append(title);
    if(item){
      const meta=document.createElement('small');
      const date=new Date(item.time+lifetime);
      meta.textContent=item.status+' ・ '+(date.getMonth()+1)+'/'+date.getDate()+' 期限';
      content.append(meta);
    }
    btn.append(badge,content);btn.title=title.textContent;
    btn.setAttribute('aria-pressed',active);
    btn.disabled=active||(!item&&locked);
    btn.onclick=()=>switchTab(item,n);
    $('tabs').append(btn);
  }
}
function refreshData(){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['products','history'],'readwrite');
    const store=tx.objectStore('products');
    let live=[],removed=false;
    tx.onabort=reject;
    tx.oncomplete=()=>{products=live;resolve(removed)};
    store.getAll().onsuccess=e=>{
      const used=new Set(),gone=new Set();
      for(const p of e.target.result.sort((a,b)=>b.time-a.time)){
        if(expired(p)){store.delete(p.id);gone.add(p.id);removed=true;continue}
        if(!p.slot||used.has(p.slot)){
          p.slot=1;while(used.has(p.slot))p.slot++;
          store.put(p,p.id);
        }
        used.add(p.slot);live.push(p);
      }
      tx.objectStore('history').openCursor().onsuccess=e=>{
        const c=e.target.result;if(!c)return;
        if(gone.has(c.value.id)||expired(c.value)){c.delete();removed=true}
        c.continue();
      };
    };
  });
}
async function reconcile(){
  const removed=await refreshData();
  if(removed){$('records').replaceChildren();$('log').close()}
  if(current&&!products.some(p=>p.id===current)){
    $('deleteDialog').close();$('result').close();
    if(dirty){current='';status='未申請';slot=vacant()||1;render();renderTabs()}
    else await openProduct(products.length>=limit?products[0]:null);
    notify('保存商品が期限切れまたは削除されました');
  }else renderTabs();
}
const discard=()=>!dirty||confirm('未保存の変更を破棄しますか？');
async function openProduct(p,n){
  if(!discard())return;
  if(!await loadImage(p?.original||null,p||{}))return;
  const storedNames=p?.fields||(p?.manual.length===6?oldNames:names);
  inputs.forEach((f,i)=>{
    const index=storedNames.indexOf(names[i]);
    preset(i,p?.options[index]??'',p?.manual[index]??'');
  });
  $('crime').checked=p?.crime??false;
  useImages=(p?.useImages||[]).map(item=>({...item}));
  $('useNote').value=p?.useNote||'';
  renderUse();
  // Old 512px jobs and links refer to the larger PNG. Keep existing Drive files intact.
  const resized=p?.frame===512 && source && Math.max(source.width,source.height)>iconLimit;
  publication=resized?null:(p?.publication||null);
  if(resized&&p.publication)notify('商品画像を400px以内に調整しました。「画像登録」で新しいリンクを取得できます');
  $('include').checked=p?.include??true;
  slot=p?.slot||n||vacant()||1;
  current=p?.id||'';status=p?.status||'未申請';dirty=false;render();renderTabs();
}
async function switchTab(item,n){
  if(item&&item.id===current)return;
  document.querySelector('main').inert=$('tabs').inert=document.querySelector('header').inert=true;
  try{
    if(dirty){
      await save(status);
      if(dirty)return;
    }
    if(!item && (!n||products.some(p=>p.slot===n)))n=vacant();
    if(!item&&!n){notify('5件保存しました。新規作成には空き枠が必要です');return}
    await openProduct(item,n);
  }finally{
    document.querySelector('main').inert=$('tabs').inert=document.querySelector('header').inert=false;
  }
}

$('duplicate').onclick=async()=>{
  if(dirty){await save(status);if(dirty)return}
  if(!vacant()){notify('複製には空き枠が必要です');return}
  slot=vacant();current='';status='未申請';publication=null;preset(0,'',value(0)+'（複製）');changed();renderTabs();notify('複製しました。別の商品として保存できます');
};
async function save(next){
  if(original&&!output){notify('画像の変換完了後に保存してください');return}
  const editing=current;
  const p={slot,id:current||crypto.randomUUID(),name:value(0).trim()||'名称未設定',time:Date.now(),status:next,
    fields:names,crime:$('crime').checked,
    manual:inputs.map(f=>f.dataset.preset?f.dataset.manual:f.value),options:inputs.map(f=>f.dataset.preset||''),
    useImages:useImages.map(item=>({...item})),useNote:$('useNote').value,publication,include:$('include').checked,original,x,y,scale,frame:legacy?256:iconLimit,thumb:$('itemIcon').getAttribute('src')||''};
  const entries=[['products',p,p.id]];
  if(next==='申請済み'&&status!=='申請済み')entries.push(['history',{...p,text:$('preview').textContent,original:output},crypto.randomUUID()]);
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(entries.map(e=>e[0]),'readwrite');
      tx.oncomplete=resolve;tx.onabort=reject;
      tx.objectStore('products').getAll().onsuccess=e=>{
        const all=e.target.result;
        if(editing?!all.some(q=>q.id===p.id&&!expired(q)):all.length>=limit||all.some(q=>q.slot===slot)){
          tx.abort();return;
        }
        for(const [s,v,k] of entries)tx.objectStore(s).put(v,k);
      };
    });
    current=p.id;status=next;dirty=false;
    products=[p,...products.filter(v=>v.id!==current)];renderTabs();render();notify('保存しました');
  }catch{notify('保存できません。別タブでの変更や商品の空き枠、保存容量を確認してください')}
}
$('save').onclick=()=>save(status);
$('submitted').onclick=()=>save(status==='申請済み'?'未申請':'申請済み');
$('deleteProduct').onclick=()=>{
  const item=products.find(p=>p.id===current);
  if(!item)return;
  const dialog=$('deleteDialog');
  $('deleteName').textContent=item.name;
  $('deleteError').textContent='';
  $('deleteHistory').checked=false;
  dialog.showModal();
  $('confirmDelete').onclick=async()=>{
    if(item.id!==current)return;
    const withHistory=$('deleteHistory').checked;
    $('confirmDelete').disabled=$('cancelDelete').disabled=true;
    dialog.oncancel=e=>e.preventDefault();
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction(withHistory?['products','history']:['products'],'readwrite');
        tx.oncomplete=resolve;
        tx.onabort=reject;
        const store=tx.objectStore('products');
        store.get(item.id).onsuccess=e=>{
          const saved=e.target.result;
          if(!saved||saved.time!==item.time){tx.abort();return}
          store.delete(item.id);
          if(withHistory)tx.objectStore('history').openCursor().onsuccess=event=>{
            const cursor=event.target.result;
            if(!cursor)return;
            if(cursor.value.id===item.id)cursor.delete();
            cursor.continue();
          };
        };
      });
      products=products.filter(p=>p.id!==item.id);
      dirty=false;
      await openProduct(products.length>=limit?products[0]:null,item.slot);
      $('records').replaceChildren();
      dialog.close();
      notify(withHistory?'商品と申請履歴を削除しました':'商品を削除しました。申請履歴は残っています');
    }catch{
      $('deleteError').textContent='削除できませんでした。別のタブで商品が変更されていないか確認してください。';
    }finally{
      dialog.oncancel=null;
      $('confirmDelete').disabled=$('cancelDelete').disabled=false;
    }
  };
};
$('historyBtn').onclick=async()=>{
  const data=await read('history');$('records').textContent=data.length?'':'申請履歴はありません';
  for(const p of data.sort((a,b)=>b.time-a.time)){
    const d=document.createElement('details'),s=document.createElement('summary'),t=document.createElement('pre');
    s.textContent=new Date(p.time).toLocaleString('ja-JP')+'　'+p.name;
    t.textContent=p.text;d.append(s);
    if(p.thumb){const im=new Image();im.src=p.thumb;d.append(im)}
    d.append(t);$('records').append(d);
  }
  $('log').showModal();
};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
try{
  const count=document.cookie.split('; ').find(c=>c.startsWith(gateKey+'='));
  if(count)$('count').textContent=count.split('=')[1]+' / 5 件';
}catch{}
document.querySelector('main').inert=true;
const req=indexedDB.open('item-maker-v1',1);
req.onupgradeneeded=()=>['products','settings','history'].forEach(k=>req.result.createObjectStore(k));
req.onerror=()=>{document.querySelector('main').inert=false;openProduct();notify('このブラウザでは保存できません')};
req.onsuccess=async()=>{
  db=req.result;
  const savedFormat=await read('settings','format');
  format=!savedFormat||savedFormat===makeFormat(oldNames)?initial:savedFormat;
  await refreshData();
  await openProduct(products.find(p=>p.slot===1),1);
  setInterval(reconcile,60000);
  window.addEventListener('focus',reconcile);
  document.querySelector('main').inert=false;
};



const themeButton=$('theme');
function showThemeChoice(){
  themeButton.textContent=document.documentElement.dataset.theme==='dark'?'☀ ライトにする':'☾ ダークにする';
}
themeButton.onclick=()=>{
  const root=document.documentElement;
  root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
  try{localStorage.setItem('itemMaker.theme',root.dataset.theme)}catch{}
  showThemeChoice();
};
showThemeChoice();

const sample=$('sample'),tip=$('itemTip');
function showDetails(event){
  const rect=sample.getBoundingClientRect();
  const x=event?.clientX??rect.right,y=event?.clientY??rect.bottom;
  tip.hidden=false;
  const w=tip.offsetWidth,h=tip.offsetHeight;
  const left=x+12+w<=innerWidth-8?x+12:x-w-12;
  const top=y+12+h<=innerHeight-8?y+12:y-h-12;
  tip.style.left=Math.max(8,Math.min(innerWidth-w-8,left))+'px';
  tip.style.top=Math.max(8,Math.min(innerHeight-h-8,top))+'px';
}
function hideDetails(){tip.hidden=true}
sample.onpointerenter=sample.onpointermove=e=>{
  if(e.pointerType!=='touch')showDetails(e);
};
sample.onpointerleave=e=>{if(e.pointerType!=='touch')hideDetails()};
sample.onpointerdown=e=>{if(e.pointerType==='touch')showDetails(e)};
sample.onfocus=()=>{if(sample.matches(':focus-visible'))showDetails()};
sample.onblur=hideDetails;
document.addEventListener('pointerdown',e=>{if(!sample.contains(e.target))hideDetails()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideDetails()});
window.addEventListener('scroll',hideDetails);
window.addEventListener('resize',hideDetails);
window.addEventListener('blur',hideDetails);
