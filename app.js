const icons={box:'M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10M7 5l10 5',list:'M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5',image:'M3 3h18v18H3zM3 17l6-6 4 4 3-3 5 5M16 7h.1v.1H16z',upload:'M12 16V3M6 9l6-6 6 6M3 15v6h18v-6',chat:'M3 4h18v13H9l-6 4zM8 9h8M8 13h4'};
function icon(name){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const names=['商品名','商品説明','Food','Drink','Joint','使用エモート項目'];
const initial=names.map((n,i)=>n+(i===5?'：':':')+'{'+n+'}').join('\n');
let format=initial, current='', status='未申請',dirty=false,products=[],db;
const inputs=names.map((n,i)=>{
  const row=document.createElement('div');
  row.className='bar field';
  row.innerHTML='<label for="f'+i+'">'+n+'</label>';
  const input=document.createElement(i===1?'textarea':'input');
  input.id='f'+i;input.rows=3;input.autocomplete='off';
  if(i===2||i===3){input.type='number';input.step='any'}
  for(const option of ['なし','お任せ','考え中']){
    const l=document.createElement('label');l.className='option';
    const box=document.createElement('input');box.type='checkbox';box.value=option;
    box.onchange=()=>{
      for(const b of row.querySelectorAll('input'))if(b!==box)b.checked=false;
      preset(i,box.checked?option:'');changed();
    };
    l.append(box,option);row.append(l);
  }
  input.oninput=changed;
  $('fields').append(row,input);return input;
});
function preset(i,opt,text){
  const f=inputs[i];
  if(text!==undefined)f.dataset.manual=text;
  else if(!f.readOnly)f.dataset.manual=f.value;
  if(i===2||i===3)f.type=opt?'text':'number';
  f.readOnly=!!opt;f.value=opt||f.dataset.manual||'';
  for(const b of f.previousElementSibling.querySelectorAll('input'))b.checked=b.value===opt;
}
const value=i=>inputs[i].value;
function render(){
  $('deleteProduct').hidden=!current||status!=='申請済み';
  let text=format.replace(/\{([^{}\n]+)\}/g,(all,k)=>names.includes(k)?value(names.indexOf(k)):all);
  if($('include').checked&&$('url').value.trim())text+='\n商品画像URL:\n'+$('url').value.trim();
  $('preview').textContent=$('generated').textContent=text;
  $('feedback').textContent='';
  $('state').textContent=dirty?'未保存':status;
  $('submitted').textContent=status==='申請済み'?'未申請に戻す':'申請済みにする';
  $('save').textContent=current?'変更を保存':'下書き保存';
}
function changed(){dirty=true;render()}
$('url').oninput=()=>{$('address').value=$('url').value;changed()};
$('address').oninput=()=>{$('url').value=$('address').value;changed()};
$('include').onchange=changed;
$('generate').onclick=()=>{$('address').value=$('url').value;render();$('result').showModal()};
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
function list(){
  $('items').replaceChildren();
  const filtered=products.filter(p=>p.name.toLowerCase().includes($('search').value.toLowerCase())&&(!$('filter').selectedIndex||p.status===$('filter').value));
  $('count').textContent=filtered.length+' 件';
  if(!filtered.length)$('items').innerHTML='<div class="empty"><i>'+icon('box')+'</i>'+(products.length?'該当する商品はありません':'保存した商品が<br>ここに表示されます')+'</div>';
  for(const p of filtered){
    const b=document.createElement('button'),d=document.createElement('div'),s=document.createElement('small');
    if(p.id===current)b.className='active';
    if(p.thumb){const im=new Image();im.src=p.thumb;b.append(im)}
    else b.innerHTML='<i>'+icon('box')+'</i>';
    s.textContent=p.status+' ・ '+new Date(p.time).toLocaleDateString('ja-JP');
    d.append(p.name,s);b.append(d);b.onclick=()=>openProduct(p);$('items').append(b);
  }
}
$('search').oninput=$('filter').onchange=list;
const discard=()=>!dirty||confirm('未保存の変更を破棄しますか？');
async function openProduct(p){
  if(!discard())return;
  if(!await loadImage(p?.original||null,p||{}))return;
  inputs.forEach((f,i)=>preset(i,p?p.options[i]:i===4?'お任せ':'',p?.manual[i]??''));
  $('url').value=p?.url||'';$('include').checked=p?.include??true;
  current=p?.id||'';status=p?.status||'未申請';dirty=false;render();list();
}
$('create').onclick=()=>openProduct();
$('duplicate').onclick=()=>{
  current='';status='未申請';$('url').value='';preset(0,'',value(0)+'（複製）');changed();list();notify('複製しました。別の商品として保存できます');
};
async function save(next){
  if(original&&!output){notify('画像の変換完了後に保存してください');return}
  const p={id:current||crypto.randomUUID(),name:value(0).trim()||'名称未設定',time:Date.now(),status:next,
    manual:inputs.map(f=>f.readOnly?f.dataset.manual:f.value),options:inputs.map(f=>f.readOnly?f.value:''),
    url:$('url').value,include:$('include').checked,original,x,y,scale,frame:legacy?256:512,thumb:$('sizes img')?.src||''};
  p.thumb=$('sizes').querySelector('img')?.src||'';
  const entries=[['products',p,p.id]];
  if(next==='申請済み'&&status!=='申請済み')entries.push(['history',{...p,text:$('preview').textContent,original:output},crypto.randomUUID()]);
  try{
    await write(entries);current=p.id;status=next;dirty=false;
    products=[p,...products.filter(v=>v.id!==current)];list();render();notify('保存しました');
  }catch{notify('保存できません。ブラウザの空き容量を確認してください')}
}
$('save').onclick=()=>save(status);
$('submitted').onclick=()=>save(status==='申請済み'?'未申請':'申請済み');
$('deleteProduct').onclick=()=>{
  const item=products.find(p=>p.id===current);
  if(item?.status!=='申請済み')return;
  const dialog=$('deleteDialog');
  $('deleteName').textContent=item.name;
  $('deleteError').textContent='';
  $('deleteHistory').checked=false;
  dialog.showModal();
  $('confirmDelete').onclick=async()=>{
    if(item.id!==current||status!=='申請済み')return;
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
          if(saved?.status!=='申請済み'||saved.time!==item.time){tx.abort();return}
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
      await openProduct();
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
openProduct();
const req=indexedDB.open('item-maker-v1',1);
req.onupgradeneeded=()=>['products','settings','history'].forEach(k=>req.result.createObjectStore(k));
req.onerror=()=>notify('このブラウザでは保存できません');
req.onsuccess=async()=>{
  db=req.result;format=await read('settings','format')||initial;
  products=(await read('products')).sort((a,b)=>b.time-a.time);
  list();render();
};


