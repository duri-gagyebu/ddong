// 기록 한 건: {id, at:'2026-12-25T08:10'(폰 시간), kind:'poop'|'med', shape:''|'1'~'7', amount:''|AMOUNTS, color:''|COLORS, feel:[FEELS]}
// 모양 1~7은 병원에서 쓰는 브리스톨 척도 순서다. 1·2는 변비, 3·4는 이상적, 5~7은 묽은 쪽
const Stats=(()=>{
  const HOUR=36e5,DAY=24*HOUR,SHAPES=['토끼똥','울퉁불퉁','금 간 소시지','매끈함','말랑 조각','죽 같음','물 같음'];
  const AMOUNTS=['적음','보통','많음'],COLORS=['갈색','노란색','초록색','검은색','붉은색','회백색'],FEELS=['힘들었어요','덜 나온 느낌','아팠어요','피가 보였어요'];
  const pad=n=>String(n).padStart(2,'0');
  const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const ms=x=>new Date(x.at).getTime();
  const sort=items=>[...items].sort((a,b)=>a.at<b.at?-1:a.at>b.at?1:0);

  function duration(t){
    const m=Math.floor(t/6e4),h=Math.floor(m/60),d=Math.floor(h/24);
    if(m<1)return '방금';
    if(h<1)return m+'분';
    if(d<1)return h+'시간';
    return d+'일'+(h%24?` ${h%24}시간`:'');
  }

  // 간격과 평균은 최근 90일만 본다. 오래된 습관이 지금 평균을 흐리지 않게 하려는 것
  function analyze(items,now){
    const all=sort(items),poops=all.filter(x=>x.kind==='poop'),since=now-90*DAY;
    const gaps=poops.slice(1).map((x,i)=>({from:poops[i].at,to:x.at,ms:ms(x)-ms(poops[i])})).filter(g=>new Date(g.from)>=since);
    const last=poops.at(-1);
    const sunday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-now.getDay());
    return {
      last,elapsed:last?now-ms(last):null,gaps,
      average:gaps.length?gaps.reduce((s,g)=>s+g.ms,0)/gaps.length:null,
      longest:gaps.length?Math.max(...gaps.map(g=>g.ms)):null,
      week:poops.filter(x=>ms(x)>=sunday).length,
      month:poops.filter(x=>x.at.slice(0,7)===iso(now).slice(0,7)).length,
      meds:all.filter(x=>x.kind==='med'&&ms(x)>=since).map(x=>{const next=poops.find(p=>p.at>=x.at);return {at:x.at,after:next?ms(next)-ms(x):null}})
    };
  }

  function valid(x,now){
    return !!x&&typeof x.id==='string'&&/^[\w-]{1,64}$/.test(x.id)&&typeof x.at==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x.at)
      &&!isNaN(ms(x))&&iso(new Date(x.at))===x.at&&x.at<=iso(now)&&['poop','med'].includes(x.kind)&&['','1','2','3','4','5','6','7'].includes(x.shape)
      &&['',...AMOUNTS].includes(x.amount)&&['',...COLORS].includes(x.color)&&Array.isArray(x.feel)&&x.feel.every(f=>FEELS.includes(f));
  }

  // 출처: Mayo Clinic 'Stool color: When to worry', 질병관리청 국가건강정보포털 '변비'
  function caution(x){
    if(x.feel.includes('피가 보였어요')||['검은색','붉은색'].includes(x.color))return '붉은 음식이나 철분제 때문일 수도 있지만, 피가 섞인 것일 수도 있어요. 짐작 가는 이유가 없으면 바로 병원에 물어보세요.';
    if(x.color==='회백색')return '먹는 약 때문일 수도 있지만, 담즙이 잘 안 나오는 것일 수도 있어요. 병원에 물어보세요.';
    return '';
  }

  // 백업 불러오기: 폰에 없는 기록만 더한다. 지금 기록은 바꾸거나 지우지 않는다
  function merge(items,text,now){
    let data;try{data=JSON.parse(text)}catch{}
    if(data?.app!=='poop-tracker'||!Array.isArray(data.items)||!data.items.every(x=>valid(x,now)))throw new Error('똥 트래커 백업 파일이 아니에요');
    const out=[...items];
    for(const {id,at,kind,shape,amount,color,feel} of data.items)if(!out.some(x=>x.id===id||x.at===at&&x.kind===kind))out.push({id,at,kind,shape,amount,color,feel});
    return sort(out);
  }
  return {SHAPES,AMOUNTS,COLORS,FEELS,iso,sort,duration,analyze,caution,merge};
})();
if(typeof module!=='undefined')module.exports=Stats;
