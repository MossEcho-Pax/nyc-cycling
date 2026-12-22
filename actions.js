function resetView(){
 zoom=1;tx=ty=0;hot=null;press=null;$('tooltip').hidden=true
}
function clearSelection(){
 rhythmClear()
 station=neighbor=group=-1;near=stationGroupOnly=false;edge=pair=null;area=[];routePage=page=0;limit=40;direction='out';boxed=false
 resetView()
}
let reading=true,storyOffset=0
function setPage(story){
 stopHours()
 if(reading===story)return
 if(reading)storyOffset=window.scrollY
 reading=story
 document.body.classList.toggle('reading',story)
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===(story?'story':mode)))
 window.scrollTo(0,story?storyOffset:0)
}
function changeMode(k){
 stopHours()
 if(k==='story'){
  if(reading)window.scrollTo({top:0,behavior:'smooth'})
  else setPage(true)
  return
 }
 setPage(false)
 if(mode===k){refresh();return}
 if(k!=='map'){near=false;neighbor=-1}
 if(k==='grid'){
 if(edge){area=[...edge];station=group=-1;edge=null}
 else if(pair){area=[...groups[pair[0]],...groups[pair[1]]]}
 pair=null
 }
 mode=k;boxed=false;resetView();refresh(true)
}
function chooseGroup(i){
 clearSelection();group=i
 refresh(true)
}
function select(i){
 if(!data)return
 const g=group
 const saved=mode==='grid'&&station<0?{...rhSnapshot(),trail:rhTrail}:null
 clearSelection();rhythmOrigin=saved;station=i;if(g===st[i][4]){group=g;stationGroupOnly=mode!=='net'}
 if(!data.out[i]&&data.inc[i])direction='in'
 refresh(true)
}
function chooseEdge(a,b){
 if(!weight(a,b))return
 if(station>=0)direction=a===station?'out':'in'
 if(pair&&st[a][4]!==pair[0])pair.reverse()
 edge=[a,b];page=0;resetView();refresh(true)
}
function openNeighbors(){
 if(station<0)return
 edge=null;near=true;neighbor=-1;mode='map';boxed=false;resetView();findNearby();refresh(true)
}
function candidate(i){if(i===station)return;neighbor=neighbor===i?-1:i;refresh(true)}
function adjustRadius(v){
 if(!Number.isFinite(v)||v<100||v>5000){notify('请输入 100 至 5,000 米之间的半径');$('radius').value=radius;return}
 radius=Math.round(v);findNearby();if(!neighbors.some(v=>v.i===neighbor))neighbor=-1
 resetView();refresh()
}
function move(t){
 if(t.type==='rh')return t.action?.()
 if(t.type==='node')return near?candidate(t.i):select(t.i)
 if(t.type==='group')return chooseGroup(t.i)
 if(t.type==='link')return chooseEdge(...t.ids)
 if(t.type==='bridge'){
 clearSelection();pair=[...t.ids];if(dirNet[pair[0]][pair[1]]<dirNet[pair[1]][pair[0]])pair.reverse()
 refresh(true);return
 }
 if(t.type==='cell'){
 clearSelection()
 if(t.ids.length===1)station=t.ids[0];else area=t.ids
 selectCell(t.u)
 }
}
function selectCell(u,keepView=false){
 q.continuous=false;q.days=days.map((_,j)=>j===Math.floor(u/24));q.lo=u%24*60;q.hi=q.lo+60
 if(!keepView)resetView()
 query()
}
function zoomBy(f,x=mode==='map'?mapCenterX(C.clientWidth):C.clientWidth/2,y=C.clientHeight/2){
 let old=zoom
 zoom=Math.max(1,Math.min(mode==='grid'?Math.max(1,(station>=0?data.days.length:(grid?.rows?.length||scope().length))/8):mode==='net'?7:32,zoom*f))
 let r=zoom/old
 const ox=mode==='map'?mapCenterX(C.clientWidth):C.clientWidth/2
 tx=(tx+ox-x)*r-ox+x
 ty=mode==='grid'?(ty-y+(grid?.y0||104))*r+y-(grid?.y0||104):(ty+C.clientHeight/2-y)*r-C.clientHeight/2+y
 if(zoom===1)tx=ty=0
 if(grid)ty=Math.max(-(zoom-1)*grid.H,Math.min(0,ty))
 hot=null;$('tooltip').hidden=true;draw()
}
$('fit').onclick=()=>{resetView();draw()}
$('plus').onclick=()=>zoomBy(1.6)
$('minus').onclick=()=>zoomBy(.625)
C.onwheel=e=>{e.preventDefault();if(data)zoomBy(e.deltaY<0?1.3:1/1.3,e.offsetX,e.offsetY)}
C.onpointerdown=e=>{
 if(!data||calculating)return
 if(networkMotion){displayedDisks=networkMotion.target;networkMotion=null;draw()}
 C.setPointerCapture(e.pointerId);$('tooltip').hidden=true
 if((station>=0||!boxed&&!e.shiftKey)&&grid?.start?.(e))return
 const box=!near&&!(mode==='grid'&&station>=0)&&(boxed||e.shiftKey)
 const hit=!box&&canArrange()?pick(e.offsetX,e.offsetY):null
 press={x:e.offsetX,y:e.offsetY,tx,ty,box}
 if(hit?.type==='node')Object.assign(press,{node:hit.i,dx:e.offsetX-hit.x,dy:e.offsetY-hit.y})
}
C.onpointermove=e=>{
 if(!data)return
 let x=e.offsetX,y=e.offsetY
 if(rhythmDrag){rhythmBrush(e);return}
 if(press){
 if(press.node!=null){
  if(press.moved||Math.hypot(x-press.x,y-press.y)>=5){
   press.moved=true
   dragNode(press,x,y)
  }
  return
 }
 if(press.box){
 draw();let c=C.getContext('2d');c.strokeStyle='#18ba97';c.fillStyle='#30e2b037';c.lineWidth=1.5;c.globalAlpha=1;c.fillRect(press.x,press.y,x-press.x,y-press.y);c.strokeRect(press.x,press.y,x-press.x,y-press.y)
 }else if(Math.hypot(x-press.x,y-press.y)>4){
 tx=press.tx+x-press.x;ty=press.ty+y-press.y
 if(grid)ty=Math.max(-(zoom-1)*grid.H,Math.min(0,ty))
 drawSoon()
 }return
 }
 const t=pick(x,y),el=$('tooltip')
 C.style.cursor=boxed?'crosshair':t?.type==='node'&&canArrange()?'grab':t?'pointer':'grab'
 if((t?.type!==hot?.type||t?.i!==hot?.i||t?.ids?.join()!==hot?.ids?.join())&&!grid)drawSoon()
 if(grid&&(t?.col!==hot?.col||t?.row!==hot?.row||t?.weekSlot!==hot?.weekSlot||t?.blockId!==hot?.blockId))drawSoon()
 hot=t
 if(!t||boxed){el.hidden=true;return}
 el.classList.toggle('groupDetail',t.type==='group')
 el.innerHTML=tip(t);el.hidden=false
 if(t.type==='group')return
 el.style.left=(x+el.offsetWidth+25>C.clientWidth?Math.max(5,x-el.offsetWidth-13):x+15)+'px'
 const above=grid&&y+el.offsetHeight+18>C.clientHeight
 el.style.top=Math.max(4,Math.min(above?y-el.offsetHeight-13:y+13,C.clientHeight-el.offsetHeight-5))+'px'
}
C.onpointerleave=()=>{hot=null;$('tooltip').hidden=true;drawSoon()}
C.onpointercancel=()=>{rhythmDrag=null;press=null;draw()}
C.onpointerup=e=>{
 if(rhythmDrag){rhythmBrush(e,true);return}
 if(!press)return
 const p=press;press=null
 const x=e.offsetX,y=e.offsetY
 if(p.node!=null&&(p.moved||Math.hypot(x-p.x,y-p.y)>=5)){
  dragNode(p,x,y)
  hot=null;C.style.cursor='grab'
  return
 }
 if(Math.hypot(x-p.x,y-p.y)<5){
 let t=pick(x,y)
 if(t)move(t)
 else if(edge){edge=null;resetView();refresh(true)}
 return
 }
 if(!p.box)return
 let a=Math.min(x,p.x),b=Math.max(x,p.x),g=Math.min(y,p.y),h=Math.max(y,p.y)
 const ids=grid?grid.rows.flatMap((v,j)=>grid.positions[j][1]>=g&&grid.positions[j][0]<=h?v:[]):picks.filter(p=>p.x>=a&&p.x<=b&&p.y>=g&&p.y<=h).map(v=>v.i)
 if(grid&&a<grid.x0+grid.W&&b>grid.x0){
 let start=Math.max(0,Math.floor((a-grid.x0)/grid.cols)),end=Math.min(167,Math.floor((b-grid.x0)/grid.cols))
 q.continuous=false;q.days=days.map((_,i)=>i>=Math.floor(start/24)&&i<=Math.floor(end/24))
 if(Math.floor(start/24)===Math.floor(end/24)){q.lo=(start%24)*60;q.hi=(end%24+1)*60}
 else{q.lo=0;q.hi=1440;notify('跨星期框选保留整日，可在底部再设每日时段')}
 }
 if(ids.length){clearSelection();area=ids;refresh(true);if(mode==='grid')query()}
 else{boxed=false;refresh();notify('框内没有站点')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.tab){changeMode(b.dataset.tab);return}
 if(!b.dataset.do||!data)return
 let [act,i,j]=b.dataset.do.split(':');i=Number(i);j=Number(j)
 switch(act){
 case 'clear':clearSelection();break
 case 'spread':case 'top':spread=act==='spread';break
 case 'group':chooseGroup(i);return
 case 'select':$('search').value='';$('results').hidden=true;select(i);return
 case 'back':if(group>=0){chooseGroup(group);return}clearSelection();break
 case 'near':openNeighbors();return
 case 'exit':near=false;neighbor=-1;resetView();break
 case 'locate':case 'lineView':changeMode(mode==='map'?'net':'map');return
 case 'radius':adjustRadius(i);return
 case 'candidate':candidate(i);return
 case 'anchor':select(i);openNeighbors();return
 case 'in':case 'out':direction=act;routePage=0;resetView();break
 case 'own':stationGroupOnly=!stationGroupOnly;routePage=0;resetView();break
 case 'edge':chooseEdge(i,j);return
 case 'reverse':chooseEdge(edge[1],edge[0]);return
 case 'unline':edge=null;resetView();break
 case 'more':routePage+=i;refresh();return
 case 'records':page+=i;refresh();return
 case 'flipPair':pair.reverse();routePage=0;resetView();break
 default:return
 }
 refresh(true)
})
$('side').onchange=e=>{
 const {id,value}=e.target
 if(id==='radius'||id==='radiusRange')adjustRadius(Number(value))
 if(id==='sort'){order=value;findNearby();refresh()}
 if(id==='limit'){if(station<0&&!pair)spread=+value===0;limit=Number(value)||40;refresh()}
}
$('side').oninput=e=>{if(e.target.id==='radiusRange'){
 radius=e.target.valueAsNumber;$('radius').value=radius;findNearby();if(!neighbors.some(d=>d.i===neighbor))neighbor=-1;resetView();draw()
}}
$('screen').onclick=()=>{screening=!screening;refresh(true)}
$('box').onclick=()=>{if(near){notify('退出反向邻站查询后可框选');return}boxed=!boxed;refresh()}
$('reset').onclick=()=>{resetExplore();groupLayouts.clear();clearSelection();q=def();screening=false;spread=true;radius=1000;order='distance';$('search').value='';query()}
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||reading)return
 if(!$('results').hidden){$('results').hidden=true;return}
 if(near)near=false;else if(edge)edge=null;else clearSelection()
 resetView();refresh(true)
})
function matches(){
 let s=$('search').value.trim().toLowerCase();if(!s)return []
 return all.filter(i=>st[i][1].toLowerCase().includes(s)||st[i][0].toLowerCase().includes(s)).sort((i,j)=>Number(st[j][0]===s)-Number(st[i][0]===s))
}
$('search').oninput=()=>{
 let items=matches(),out=$('results');out.hidden=!$('search').value.trim()
 out.innerHTML=items.length?items.slice(0,30).map(i=>btn(name(i)+' <small>'+esc(st[i][0])+'</small>','select:'+i)).join(''):'没有匹配的站点'
}
$('search').onkeydown=e=>{if(e.key==='Enter'){let ids=matches();if(ids.length){$('results').hidden=true;$('search').value='';select(ids[0])}}}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))$('results').hidden=true})
$('repeat').onchange=e=>{q.continuous=e.target.value==='range';query()}
function syncTime(){
 $('repeat').value=q.continuous?'range':'daily'
 $('from').value=ymd(q.from);$('to').value=ymd(q.to)
 $('lo').value=hm(q.lo);$('hi').value=hm(q.hi)
 $('dateCount').textContent=(q.to-q.from+1)+' 天'
 $('duration').textContent=q.continuous?'连续 '+(Math.round(((q.to-q.from)*1440+q.hi-q.lo)/6)/10)+' 小时':q.lo>q.hi?'跨夜 · 同日两段':(q.hi-q.lo)+' 分钟'
 let m=Number(ymd(q.from).slice(5,7))
 $('month').value=q.from===0&&q.to===303?0:q.from===monthStart(m)&&q.to===monthStart(m+1)-1?m:-1
 document.querySelectorAll('[data-day]').forEach(b=>{
 b.disabled=q.continuous;b.title=q.continuous?'请切换到每日时段后再选星期':'';let j=+b.dataset.day,mask=q.days.map(Number).join('')
 b.classList.toggle('on',j<7?q.days[j]:mask===['1111111','1111100','0000011'][j-7])})
 document.querySelectorAll('[data-span]').forEach(b=>b.classList.toggle('on',b.dataset.span===[q.lo,q.hi].join(',')))
}
const monthStart=m=>(Date.UTC(2026,m-1,1)-base)/86400000
for(let m=1;m<=10;m++)$('month').add(new Option(m+' 月',m))
$('month').onchange=()=>{
 let m=+$('month').value;if(m<0)return
 q.from=m?monthStart(m):0;q.to=m?monthStart(m+1)-1:303;query()
}
for(let id of ['from','to'])$(id).onchange=()=>{
 let dt=dayNum($(id).value)
 if(!Number.isInteger(dt)||dt<0||dt>303){notify('日期应在 2026 年 1 月 1 日至 10 月 31 日之间');syncTime();return}
 q[id]=dt;if(q.from>q.to)q.from=q.to=dt
 query()
}
function parseTime(s){let x=s.trim().replace('：',':').match(/^(\d{1,2})(?::?(\d{2}))?$/)
 if(!x||Number(x[2])>=60)return -1;return +x[1]*60+Number(x[2]||0)}
function changeHours(){
 let l=parseTime($('lo').value),r=parseTime($('hi').value)
 if(r===0)r=1440
 if(l<0||r<0||l>=1440||r>1440||l===r&&!q.continuous){notify('请填写两个不同时间，如 07:30 至 09:45');syncTime();return}
 q.lo=l;q.hi=r;query()
}
for(let id of ['lo','hi']){
 $(id).onchange=changeHours
 $(id).onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
}
days.forEach((s,i)=>{let b=document.createElement('button');b.textContent='周'+s;b.dataset.day=i;$('weekday').append(b)})
$('weekday').onclick=e=>{
 let i=Number(e.target.dataset.day);if(!Number.isInteger(i))return
 if(i>6)q.days=days.map((_,j)=>i===7||i===8&&j<5||i===9&&j>=5)
 else if(q.days.every(Boolean))q.days=days.map((_,j)=>j===i)
 else{q.days[i]=!q.days[i];if(!q.days.some(Boolean))q.days.fill(true)}
 query()
}
$('preset').onclick=e=>{let v=e.target.dataset.span;if(!v)return;[q.lo,q.hi]=v.split(',').map(Number);query()}
function brushes(el,calendar){
 let drag=null;let n=calendar?304:1440,step=calendar?1:15
 const value=x=>Math.max(0,Math.min(n,((x-6)/(el.clientWidth-12))*n))
 el.onpointerdown=e=>{
 let k=value(e.offsetX),a=calendar?q.from:q.lo,b=calendar?q.to+1:q.hi,slop=8*n/(el.clientWidth-12)
 let handle=Math.min(Math.abs(k-a),Math.abs(k-b))>slop?0:Math.abs(k-a)<Math.abs(k-b)?1:2
 drag={k,handle,a,b,x:e.offsetX};el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{
 let k=value(e.offsetX)
 if(!drag){el.title=calendar?ymd(Math.min(303,k|0))+' · '+fmt(timeData().daily[Math.min(303,k|0)])+' 次出发':hm((Math.min(k,1439)/60|0)*60)+' · '+fmt(timeData().axis[Math.min(23,k/60|0)]||0)+' 次出发';return}
 let {a,b,handle}=drag,v=Math.round(k/step)*step
 if(handle===1)a=Math.min(v,n-step)
 else if(handle===2)b=Math.max(v,step)
 else if(calendar){a=Math.min(n-1,Math.floor(Math.min(drag.k,k)));b=Math.min(n,Math.max(a+1,Math.ceil(Math.max(drag.k,k))))}
 else{a=Math.min(1440-step,Math.round(Math.min(drag.k,k)/step)*step);b=Math.max(a+step,Math.round(Math.max(drag.k,k)/step)*step)}
 if(calendar){q.from=Math.min(a,b-1);q.to=Math.max(q.from,b-1)}
 else if(a!==b&&a<n){q.lo=a;q.hi=b}
 syncTime();drawTimes()
 }
 el.onpointerup=e=>{
 if(!drag)return
 if(Math.abs(e.offsetX-drag.x)<3){
 let k=drag.k
 if(calendar)q.from=q.to=Math.min(303,k|0)
 else{q.lo=Math.min(23,k/60|0)*60;q.hi=q.lo+60}
 }
 drag=null;query()
 }
 el.onpointercancel=()=>{drag=null;query()}
}
brushes($('calendar'),true);brushes($('hours'),false)
new ResizeObserver(()=>{draw();drawTimes();if($('dailyPair'))drawPair()}).observe(C)
syncTime();drawTimes();init()

