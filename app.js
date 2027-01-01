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
  $('fields').append(group);
  if(i===1)group.append($('crimeNote'));
  return input;
});
function preset(i,opt,text){
  if(i===0||(i===1&&opt==='なし'))opt='';
  if(opt==='お任せ')opt='要相談';
  const f=inputs[i];
  if(text!==undefined)f.dataset.manual=i===1?singleLine(text):text;
  else if(!f.dataset.preset)f.dataset.manual=f.value;
  if(i===2||i===3)f.type=opt?'text':'number';
  f.dataset.preset=opt;
  f.readOnly=i!==1&&!!opt;f.value=opt||f.dataset.manual||'';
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
  const match=/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)\/view(?:\?[^#\s]*)?$/.exec(url);
  if(!match)return '';
  const key=new URL(url).searchParams.get('resourcekey');
  return 'https://lh3.googleusercontent.com/d/'+match[1]+'=s0'+(key?'?resourcekey='+encodeURIComponent(key):'');
}
function invalidateLink(){
  if(!publication)return;
  publication=null;
  render();
}
function render(){
  $('itemName').textContent=value(0).trim()||'商品名';
  $('tipName').textContent=$('itemName').textContent;
  $('tipDescription').textContent=value(1)||'商品説明';
  $('deleteProduct').hidden=!current;
  let text=format.replace(/\{([^{}\n]+)\}/g,(all,k)=>names.includes(k)?value(names.indexOf(k)):all);
  const missing=names.filter(n=>!format.includes('{'+n+'}'));
  $('missingFields').hidden=!missing.length;
  $('missingFields').textContent='編集済みテンプレートに含まれない項目：'+missing.join('、')+'。「テンプレート編集」で追加できます。';
  const linked=directImageUrl(publication?.url);
  if($('include').checked&&linked)text+='\n'+linked;
  $('publicStatus').textContent=linked?'Google ドライブに保存済み':publication?.id?'保存待ちです。「生成」で再確認できます。':'';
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
$('generate').onclick=async()=>{
  const btn=$('generate');
  const parts=document.querySelectorAll('header,main,#tabs');
  const image=output;
  if($('include').checked && original){
    if(!image){notify('画像変換の完了をお待ちください');return}
    const activeSlot=slot;
    const same=()=>slot===activeSlot&&image===output;
    parts.forEach(el=>el.inert=true);
    btn.textContent='Driveに保存中…';
    try{
      if(!directImageUrl(publication?.url)){
        if(!publication?.id){
          const response=await fetch(imageHost+'/upload?target=drive',{method:'POST',body:image,credentials:'omit',signal:AbortSignal.timeout(30000)});
          if(response.status===429){notify('5秒後に再度お試しください');return}
          if(response.status===503){notify('Google ドライブ連携を利用できません。時間をおいて再度お試しください');return}
          if(response.status!==202)throw Error();
          const {id}=await response.json();
          if(!/^d-[0-9a-f-]{36}\.png$/.test(id)||!same())throw Error();
          publication={id};changed();await save(status);
        }
        const job=publication;
        const start=Date.now();
        while(same()&&publication===job){
          const elapsed=Math.floor((Date.now()-start)/1000);
          if(elapsed>=120){notify('保存を待っています。「生成」で再確認できます');return}
          btn.textContent='Drive保存待ち '+elapsed+'秒';
          const res=await fetch(imageHost+'/result/'+encodeURIComponent(job.id),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)});
          if(!same()||publication!==job)throw Error();
          if(res.status===202){await new Promise(resolve=>setTimeout(resolve,4000));continue}
          if(res.status===404){publication=null;changed();await save(status);notify('受付情報の期限が切れました。再度生成してください');return}
          if(!res.ok)throw Error();
          const {url}=await res.json();
          if(!directImageUrl(url)||!same()||publication!==job)throw Error();
          publication={url};changed();break;
        }
        if(!same()||!publication?.url)throw Error();
      }
      if(dirty)await save(status);
    }catch{notify('Drive保存を確認できませんでした。「生成」で再試行してください');return}
    finally{btn.textContent='生成';parts.forEach(el=>el.inert=false)}
  }
  render();$('result').showModal();
  if(publication&&dirty)$('feedback').textContent='画像は公開済みです。商品の保存を再試行してください。';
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
  publication=p?.publication||null;$('include').checked=p?.include??true;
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
    publication,include:$('include').checked,original,x,y,scale,frame:legacy?256:512,thumb:$('itemIcon').getAttribute('src')||''};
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
