const {iso,duration,analyze,caution,merge,sort,SHAPES,AMOUNTS,COLORS,FEELS}=Stats;
const KEY='poop-tracker',$=id=>document.getElementById(id);
const DAYS='일월화수목금토';
let items=[],month=iso(new Date()).slice(0,7),picked=iso(new Date()).slice(0,10),today=picked,editing=null,toastTimer,locked=false;

const date=at=>{const d=new Date(at);return `${d.getMonth()+1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`};
const time=at=>{const [h,m]=at.slice(11).split(':');return `${h<12?'오전':'오후'} ${h%12||12}:${m}`};
const short=at=>`${+at.slice(5,7)}/${+at.slice(8,10)}`;

function showError(text){$('error').textContent=text;$('error').hidden=!text}
function load(){
  const raw=localStorage.getItem(KEY);
  if(raw===null){items=[];return}
  try{const data=JSON.parse(raw);if(!Array.isArray(data.items))throw 0;items=data.items}
  catch{
    // 읽지 못한 원본은 덮어쓰지 않게 따로 남긴다
    items=[];
    try{localStorage.setItem(KEY+'-broken-'+Date.now(),raw)}
    catch{locked=true;return showError('저장된 기록을 읽지 못했고 폰 저장 공간도 부족해요. 원본을 지키려고 새 기록을 막았어요. 공간을 비운 뒤 앱을 다시 열어 주세요.')}
    localStorage.removeItem(KEY);
    showError('저장된 기록을 읽지 못했어요. 원본은 폰에 따로 남겨 두었어요. 백업 파일이 있으면 통계 화면에서 불러와 주세요.');
  }
}
// 저장에 성공했을 때만 화면의 기록을 바꾼다
function save(next){
  if(locked)return false;
  next=sort(next);
  try{localStorage.setItem(KEY,JSON.stringify({app:KEY,items:next}))}
  catch{showError('기록을 저장하지 못했어요. 폰 저장 공간을 확인해 주세요.');return false}
  items=next;showError('');render();return true;
}

function toast(text,...buttons){
  clearTimeout(toastTimer);$('toastText').textContent=text;
  $('toastButtons').replaceChildren(...buttons.map(([label,run])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{$('toast').hidden=true;run()};return b}));
  $('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,10000);
}
const drop=id=>save(items.filter(x=>x.id!==id));
const same=x=>items.some(y=>y.id!==x.id&&y.at===x.at&&y.kind===x.kind);

function recordNow(kind){
  const x={id:crypto.randomUUID(),at:iso(new Date()),kind,shape:'',amount:'',color:'',feel:[]};
  if(same(x))return toast('방금 기록했어요');
  picked=x.at.slice(0,10);month=x.at.slice(0,7);
  if(!save([...items,x]))return;
  navigator.storage?.persist?.();
  toast(kind==='poop'?'기록했어요':'변비약을 기록했어요',[kind==='poop'?'모양·양 남기기':'시간 고치기',()=>openEdit(x)],['되돌리기',()=>drop(x.id)]);
}

function renderHome(){
  const s=analyze(items,new Date());
  $('caption').textContent=s.last?'마지막 기록 이후':'아직 기록이 없어요';
  $('elapsed').textContent=s.last?duration(s.elapsed):'첫 기록을 기다려요';
  $('lastAt').textContent=s.last?`${date(s.last.at)} ${time(s.last.at)}`:'다녀온 뒤 아래 버튼을 눌러 주세요';
  $('usual').textContent=s.average===null?'':`평소 간격은 ${duration(s.average)}쯤이에요`;
  const [y,m]=month.split('-').map(Number),count=new Date(y,m,0).getDate();
  $('month').textContent=`${y}년 ${m}월`;$('next').disabled=month>=today.slice(0,7);
  let html=[...DAYS].map(d=>`<b aria-hidden="true">${d}</b>`).join('')+'<i></i>'.repeat(new Date(y,m-1,1).getDay());
  for(let d=1;d<=count;d++){
    const key=`${month}-${String(d).padStart(2,'0')}`,list=items.filter(x=>x.at.startsWith(key)),n=list.filter(x=>x.kind==='poop').length,med=list.length>n;
    html+=`<button type="button" data-date="${key}" class="${key===today?'today':''}" aria-pressed="${key===picked}" ${key>today?'disabled':''} aria-label="${m}월 ${d}일${key===today?' 오늘':''}, ${n?`똥 ${n}번`:'기록 없음'}${med?', 변비약':''}">${d}<span class="marks ${n&&med?'both':''}">${n?'<svg><use href="#poop"/></svg>':''}${med?'<span class="pill">💊</span>':''}</span>${n>1?`<span class="n">${n}</span>`:''}</button>`;
  }
  $('cal').innerHTML=html;
  const list=items.filter(x=>x.at.startsWith(picked));
  $('day').innerHTML=`<h3>${date(picked+'T00:00')}</h3>`+(list.map(x=>`<div class="row"><span>${x.kind==='med'?'💊 ':''}${time(x.at)}${x.kind==='med'?' · 변비약':[x.shape&&SHAPES[x.shape-1],x.amount&&'양 '+x.amount,x.color,...x.feel].filter(Boolean).map(v=>' · '+v).join('')}</span><button type="button" data-id="${x.id}" aria-label="${time(x.at)} 기록 수정">수정</button></div>${caution(x)?`<p class="caution">${caution(x)}</p>`:''}`).join('')||'<p class="label">기록이 없어요</p>')+'<button type="button" class="link" data-add>이 날짜에 기록 넣기</button>';
}

function renderStats(){
  const s=analyze(items,new Date()),show=v=>v===null?'아직 없어요':duration(v);
  $('numbers').innerHTML=[['평균 간격',show(s.average)],['가장 길었던 간격',show(s.longest)],['이번 주',s.week+'번'],['이번 달',s.month+'번']].map(([a,b])=>`<div class="card"><p class="label">${a}</p><strong>${b}</strong></div>`).join('');
  const gaps=s.gaps.slice(-10).reverse(),max=Math.max(1,...gaps.map(g=>g.ms));
  $('bars').innerHTML=gaps.map(g=>`<div class="gap"><span>${short(g.from)} → ${short(g.to)}</span><i style="width:${g.ms/max*100}%"></i><span>${duration(g.ms)}</span></div>`).join('')||'<p class="label">똥 기록이 2번 쌓이면 보여 드릴게요</p>';
  $('medCard').hidden=!s.meds.length;
  $('meds').innerHTML=s.meds.slice(-5).reverse().map(x=>`<div class="row"><span>💊 ${short(x.at)} ${time(x.at)}</span><span>${after(x)}</span></div>`).join('');
  const b=localStorage.getItem(KEY+'-backup');$('backupAt').textContent=b?`마지막 백업: ${date(b)}`:'아직 백업한 적이 없어요';
}
const after=x=>x.after===null?'아직 기록 없음':x.after<6e4?'바로 기록':duration(x.after)+' 뒤 똥';

function render(){
  const day=iso(new Date()).slice(0,10);
  if(day!==today){if(picked===today){picked=day;month=day.slice(0,7)}today=day}
  renderHome();renderStats();
}
function tab(name){
  for(const [id,button] of [['home','tabHome'],['stats','tabStats']]){$(id).hidden=id!==name;id===name?$(button).setAttribute('aria-current','page'):$(button).removeAttribute('aria-current')}
  scrollTo(0,0);
}

// 모양 그림: 1~7형 순서
const DRAW=['<circle cx="8" cy="14" r="4"/><circle cx="18" cy="9" r="4"/><circle cx="24" cy="17" r="4"/><circle cx="33" cy="11" r="4"/>',
  '<circle cx="9" cy="11" r="6"/><circle cx="17" cy="12" r="7"/><circle cx="25" cy="10" r="7"/><circle cx="32" cy="12" r="6"/>',
  '<rect x="3" y="5" width="34" height="12" rx="6"/><path d="M12 5l2 5M20 17l-2-5M28 5l1 5" stroke="#fff" stroke-width="1.5"/>',
  '<path d="M6 15c7-12 13 6 28-7" fill="none" stroke="#b97a56" stroke-width="8" stroke-linecap="round"/>',
  '<ellipse cx="9" cy="13" rx="6" ry="4"/><ellipse cx="21" cy="8" rx="6" ry="4"/><ellipse cx="31" cy="15" rx="6" ry="4"/>',
  '<path d="M4 16q-2-5 4-6 1-6 8-4 5-5 10 0 8-1 7 5 5 2 2 6-6 3-10 0-5 4-10 1-6 2-11-2z"/>',
  '<ellipse cx="20" cy="15" rx="17" ry="5" opacity=".6"/><circle cx="12" cy="5" r="2" opacity=".6"/><circle cx="27" cy="5" r="2.5" opacity=".6"/>'];
const DOTS=['#8a5a36','#d9a92b','#6f8f3c','#2b2522','#b3372b','#d8d2c6'];
const chip=(type,name,value,label)=>`<label><input type="${type}" name="${name}" value="${value}"><span>${label}</span></label>`;
$('shapeChips').innerHTML=SHAPES.map((s,i)=>chip('radio','shape',i+1,`<svg viewBox="0 0 40 22" fill="#b97a56" aria-hidden="true">${DRAW[i]}</svg>${s}`)).join('')+chip('radio','shape','','안 고름');
$('amountChips').innerHTML=[...AMOUNTS,''].map(a=>chip('radio','amount',a,a||'안 고름')).join('');
$('colorChips').innerHTML=COLORS.map((c,i)=>chip('radio','color',c,`<i class="dot" style="background:${DOTS[i]}"></i>${c}`)).join('')+chip('radio','color','','안 고름');
$('feelChips').innerHTML=FEELS.map(f=>chip('checkbox','feel',f,f)).join('');
const details=f=>f.kind.value==='med'?{shape:'',amount:'',color:'',feel:[]}:{shape:f.shape.value,amount:f.amount.value,color:f.color.value,feel:[...f.feel].filter(b=>b.checked).map(b=>b.value)};
function sync(){const f=$('form');$('details').hidden=f.kind.value==='med';$('caution').textContent=caution(details(f))}

function openEdit(x,day){
  const f=$('form'),now=iso(new Date());editing=x||null;
  $('editTitle').textContent=x?'기록 고치기':'언제였나요?';
  f.kind.value=x?.kind||'poop';f.date.value=x?.at.slice(0,10)||day||now.slice(0,10);f.time.value=(x?.at||now).slice(11);f.date.max=now.slice(0,10);f.shape.value=x?.shape||'';f.amount.value=x?.amount||'';f.color.value=x?.color||'';for(const b of f.feel)b.checked=!!x?.feel.includes(b.value);
  sync();$('remove').hidden=!x;$('formError').textContent='';$('toast').hidden=true;$('edit').showModal();
}
$('form').onchange=sync;
$('form').onsubmit=e=>{
  e.preventDefault();const f=$('form');
  if(!f.date.value||!f.time.value)return $('formError').textContent='날짜와 시간을 넣어 주세요';
  const x={id:editing?.id||crypto.randomUUID(),at:`${f.date.value}T${f.time.value.slice(0,5)}`,kind:f.kind.value,...details(f)};
  if(x.at>iso(new Date()))return $('formError').textContent='아직 오지 않은 시간이에요';
  if(same(x))return $('formError').textContent='같은 시간의 기록이 이미 있어요';
  picked=x.at.slice(0,10);month=x.at.slice(0,7);
  const ok=save([...items.filter(y=>y.id!==x.id),x]);$('edit').close();if(ok)toast('저장했어요');
};
$('remove').onclick=()=>{const x=editing;$('edit').close();if(drop(x.id))toast('기록을 지웠어요',['되돌리기',()=>save([...items,x])])};
$('cancel').onclick=()=>$('edit').close();

$('export').onclick=()=>{
  const now=iso(new Date()),url=URL.createObjectURL(new Blob([JSON.stringify({app:KEY,items})],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=`똥트래커_백업_${now.slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  try{localStorage.setItem(KEY+'-backup',now)}catch{}
  renderStats();toast('다운로드 폴더에 백업 파일을 저장해요');
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  try{const before=items.length,next=merge(items,await file.text(),new Date());if(save(next))toast(`기록 ${next.length-before}개를 불러왔어요`)}
  catch(e){toast(e.message)}
  $('file').value='';
};

$('now').onclick=()=>recordNow('poop');$('med').onclick=()=>recordNow('med');$('past').onclick=()=>openEdit();
$('tabHome').onclick=()=>tab('home');$('tabStats').onclick=()=>tab('stats');
const move=n=>{const [y,m]=month.split('-').map(Number);month=iso(new Date(y,m-1+n,1)).slice(0,7);renderHome()};
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('cal').onclick=e=>{const b=e.target.closest('[data-date]');if(!b)return;picked=b.dataset.date;renderHome();$('cal').querySelector(`[data-date="${picked}"]`).focus()};
$('day').onclick=e=>{const b=e.target.closest('button');if(!b)return;b.dataset.id?openEdit(items.find(x=>x.id===b.dataset.id)):openEdit(null,picked)};
addEventListener('storage',e=>{if(e.key===KEY||e.key===null){load();render()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
setInterval(()=>{if(!document.hidden)render()},60000);

load();render();tab('home');
navigator.serviceWorker?.register('sw.js').catch(()=>{});
