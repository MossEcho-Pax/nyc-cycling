'use strict'
const metricLabels={sum:'借还总量',out:'借车量',inc:'还车量',net:'借还净值'}
const metricNotes={sum:'借还总量 = 借车 + 还车（次）',out:'借车量按实际出发时刻统计（次）',inc:'还车量按实际到达时刻统计（次）',net:'净值 = 还车 − 借车（次）'}
const metricColors={sum:'#ba915b',out:'#bd6551',inc:'#34765b'}
let metric='sum',wholeDays,wholeReturns,hourly,panelFolded=false,compareCity=false
let playingHours=false,playTimer=0
const mapKey=()=>near||screening?'net':metric
function metricValue(i){
 const k=mapKey()
 return k==='sum'?data.out[i]+data.inc[i]:k==='net'?summary[i].net:data[k][i]
}
// Use one magnitude scale for both signs, with zero always neutral.
const ramps=Object.fromEntries(Object.entries({
 sum:[[226,195,145],[136,81,21]],out:[[235,165,141],[154,51,32]],inc:[[137,204,161],[18,92,64]]
}).map(([key,[light,dark]])=>[key,Array.from({length:256},(_,j)=>
 'rgb('+light.map((v,i)=>Math.round(v+(dark[i]-v)*j/255)).join(',')+')')]))
function intensity(v,max){
 return max>0?Math.sqrt(Math.min(1,Math.abs(v)/max)):0
}
function valueColor(k,v,max){
 if(!v)return '#b6b3aa'
 return ramps[k==='net'?(v>0?'inc':'out'):k][Math.round(255*intensity(v,max))]
}
function metricRadius(i,max,detail){
 const v=metricValue(i)
 return v?1.85+detail+(3.35+2.4*detail)*intensity(v,max):1.15
}
const netKey=$('mapKey').innerHTML
function syncMetrics(){
 const k=mapKey()
 document.querySelectorAll('[data-metric]').forEach(b=>{
  b.disabled=(near||screening)&&b.dataset.metric!=='net'
  b.classList.toggle('on',k===b.dataset.metric);b.setAttribute('aria-pressed',k===b.dataset.metric)
 })
 $('mapKey').innerHTML=k==='net'?netKey:'<div><span><i style="background:'+metricColors[k]+'"></i>'+metricLabels[k]+'（次）</span><span><i class="zeroDot"></i>无记录</span></div><div><span><i class="sizeDot"></i>大圆深色表示'+metricLabels[k]+'高</span></div>'
 $('playHours').disabled=q.continuous
 $('playHours').title=q.continuous?'请切换到每日时段':'从所选起点逐小时播放'
}
$('metrics').onclick=e=>{
 if(!e.target.dataset.metric||near||screening||!data)return
 metric=e.target.dataset.metric;hot=null;$('tooltip').hidden=true;refresh(true)
 if(!reduceNetworkMotion.matches)C.animate([{opacity:.72},{opacity:1}],{duration:260})
}
function mapSummary(ids,a,b){
 const n=ids.filter(i=>data.out[i]+data.inc[i]).length,d=data.days.length
 return nums([[ids===all?'骑行总量':'出发量',nfmt(a)],['活跃站点',fmt(n)],['日均出发',d?nfmt(Math.round(a/d)):'—']])+
 '<p>借车 '+fmt(a)+'　还车 '+fmt(b)+'　净值 '+sgn(b-a)+' 次</p>'
}
function stationRanks(ids){
 const k=mapKey(),top=ids.filter(i=>metricValue(i)!==0).sort((a,b)=>Math.abs(metricValue(b))-Math.abs(metricValue(a))||a-b).slice(0,10)
 const title=k==='net'?'借还差额绝对值':metricLabels[k]
 return hr+'<div class="split"><h3>'+title+'前十</h3><small>次 · 点击定位</small></div>'+
 (top.length?top.map((i,j)=>{
  const v=metricValue(i),w=100*Math.abs(v/metricValue(top[0]))
  return btn('<span>'+pad(j+1)+'　'+name(i)+'</span><b>'+(k==='net'?sgn(v):fmt(v))+'</b><i class="measure" style="background:'+valueColor(k,v,Math.abs(metricValue(top[0])))+';width:'+w+'%"></i>','select:'+i,'linkrow metricRank')
 }).join(''):'<p>所选时段没有非零记录</p>')
}
function stopHours(){
 playingHours=false;clearTimeout(playTimer)
 $('playHours').textContent='▶ 播放';$('playHours').classList.remove('on')
}
function playHour(h){
 q.lo=h*60;q.hi=q.lo+60
 query(true)
}
function continueHours(){
 if(!playingHours)return
 clearTimeout(playTimer)
 playTimer=setTimeout(()=>playHour((q.lo/60+1)%24),+$('speed').value)
}
$('playHours').onclick=()=>{
 if(playingHours)return stopHours()
 if(q.continuous)return
 playingHours=true;$('playHours').textContent='Ⅱ 暂停';$('playHours').classList.add('on')
 playHour(Math.floor(q.lo/60)%24)
}
$('speed').onchange=()=>{if(!calculating)continueHours()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHours()})
function resetExplore(){
 rhythmBy='group'
 stopHours();metric='sum';compareCity=false;panelFolded=false
}
function mapCenterX(w){
 const inset=$('mapAnalysis').parentElement.offsetWidth+20
 return (w+inset-40)/2
}
$('foldTime').onclick=()=>{panelFolded=!panelFolded;drawTimes()}
$('cityCompare').onclick=()=>{compareCity=!compareCity;drawTimes()}
const emptyHours=()=>new Float64Array(24)
let calendarCache,profileCache
// The footer keeps its departure reference. Panel series use the selected
// metric and actual local event times, not OD counts grouped by departure.
function timeData(){
 const ids=scope(),key=station>=0?'s'+station:area.length?area:group
 const k=mode==='map'?mapKey():'out'
 const amount=(out,inc)=>k==='sum'?out+inc:k==='inc'?inc:k==='net'?inc-out:out
 if(!calendarCache||calendarCache.key!==key||calendarCache.source!==wholeDays){
  const aggregate=table=>Array.from({length:304},(_,d)=>ids.reduce((s,i)=>s+(table?.[d*N+i]||0),0))
  calendarCache={key,source:wholeDays,values:ids===all?daily:aggregate(wholeDays),arrivals:aggregate(wholeReturns)}
 }
 if(profileCache?.key===key&&profileCache.k===k&&profileCache.data===data&&profileCache.hourly===hourly)return profileCache
 const ts={key,k,data,hourly,daily:calendarCache.values,axis:emptyHours(),returns:emptyHours(),avg:[emptyHours(),emptyHours()],city:emptyHours(),counts:[0,0]}
 ts.volume=ts.daily.map((v,i)=>amount(v,calendarCache.arrivals[i]))
 if(!data)return ts
 if(k==='net')ts.week=[]
 if(!hourly&&k!=='net'){ts.axis=ids===all?data.axis:emptyHours();return ts}
 for(let day=0;day<7;day++){
  const bucket=day<5?0:1
  ts.counts[bucket]+=data.freq[day]
  for(let h=0;h<24;h++){
   const slot=day*24+h
   let dep=0,net=0
   for(const i of ids){
    const index=i*168+slot
    net+=coarse[index]
    if(hourly)dep+=hourly[index]
   }
   if(ts.week)ts.week.push(data.freq[day]?net/data.freq[day]:null)
   if(data.q.days[day]){
    ts.axis[h]+=dep;ts.returns[h]+=dep+net
    if(ids!==all&&k!=='net')for(let i=0;i<N;i++){
     const idx=i*168+slot
     ts.city[h]+=amount(hourly[idx],hourly[idx]+coarse[idx])
    }
   }
   ts.avg[bucket][h]+=amount(dep,dep+net)
  }
 }
 if(!hourly)ts.axis=ids===all?data.axis:emptyHours()
 ts.current=ts.axis.map((v,i)=>amount(v,ts.returns[i]))
 for(let j=0;j<2;j++)for(let h=0;h<24;h++)ts.avg[j][h]/=ts.counts[j]||1
 return profileCache=ts
}
function drawAnalysis(ts){
 const panel=$('mapAnalysis')
 panel.hidden=mode!=='map'||near||!!edge||!!pair
 if(reading)return false
 if(panel.hidden)return true
 const balance=ts.k==='net',open=!panelFolded
 $('timeScope').textContent=describe()
 $('timeCharts').classList.toggle('balance',balance)
 $('foldTime').setAttribute('aria-expanded',open)
 $('foldTime').lastElementChild.textContent=open?'−':'＋'
 $('timeCharts').hidden=!open
 if(!open)return true
 $('heatDays').hidden=$('profiles').hidden=balance
 $('netWeek').hidden=$('netHours').hidden=!balance
 $('cityCompare').hidden=balance||scope()===all
 $('cityCompare').classList.toggle('on',compareCity)
 $('cityCompare').setAttribute('aria-pressed',compareCity)
 $('cityCompare').textContent=compareCity?'返回日均':'全市对照'
 $('dateHint').textContent=balance?'日均净值 · 次':'每日'+metricLabels[ts.k]+' · 次'
 if(balance){
  drawNetWeek(ts.week)
  $('hourHint').innerHTML='逐时净值 · 次　<b class="positive">＋ 流入</b>　<b class="negative">− 流出</b>'
  drawBalance(ts)
 }else{
  const max=Math.max(...ts.volume),peak=ts.volume.indexOf(max)
  $('dateDetail').textContent=max?'峰值 '+ymd(peak).slice(5)+'　'+fmt(max):'无记录'
  drawHeat(ts);drawProfiles(ts)
 }
 return true
}
const monthOffsets=[0,31,59,90,120,151,181,212,243,273,304]
function drawHeat(ts){
 const [c,w,h]=setup($('heatDays')),dx=(w-34)/31,dy=(h-20)/10,max=Math.max(1,...ts.volume.slice(q.from,q.to+1))
 for(let j of [1,5,10,15,20,25,31])txt(c,34+(j-.5)*dx,9,j,'#554f46',12)
 for(let m=0;m<10;m++){
  if(dy>=14||m%2===0)txt(c,0,20+(m+.5)*dy,(m+1)+'月','#554f46',12,'left')
  for(let d=monthOffsets[m];d<monthOffsets[m+1];d++){
   const x=34+(d-monthOffsets[m])*dx,y=20+m*dy
   const inside=d>=q.from&&d<=q.to
   c.fillStyle=d===53?'#e5e1d8':valueColor(ts.k,ts.volume[d],max)
   const opacity=ts.volume[d] ? .26+.74*Math.min(1,ts.volume[d]/max) : .12
   c.globalAlpha=d===53?1:opacity*(inside?1:.22)
   c.fillRect(x,y,dx-1.5,dy-1.5)
   c.globalAlpha=1
   if(d===53)line(c,x,y+dy-2,x+dx-2,y,1,'#887f71')
   if(inside&&(q.from||q.to!==303)&&(d===q.from||d===q.to)){
    c.strokeStyle='#130f08';c.lineWidth=2;c.strokeRect(x+1,y+1,dx-3,dy-3)
   }
  }
 }
}
const hourAt=e=>Math.max(0,Math.min(23,Math.round((e.offsetX-22)*23/(e.target.clientWidth-44))))
function plotLines(c,w,h,series,colors,max,peaks){
 const X=i=>22+(w-44)*i/23,Y=v=>h-17-v*(h-41)/max
 for(let k=0;k<4;k++)line(c,20,Y(max*k/3),w-20,Y(max*k/3),1,'#e5e1d8')
 for(const j of [0,4,8,12,16,20,23])txt(c,X(j),h-9,pad(j),'#554f46',13)
 if(peaks&&!q.continuous&&(q.lo!==0||q.hi!==1440))for(let i=0;i<24;i++){
  const a=i*60,b=a+60
  if(q.lo<q.hi?a<q.hi&&b>q.lo:a<q.hi||b>q.lo){
   c.fillStyle='#7dc89929';c.fillRect(X(i)-(w-44)/46,0,(w-44)/23,h-20)
  }
 }
 series.forEach((values,j)=>{
  if(!values)return
  c.beginPath();c.strokeStyle=colors[j];c.lineWidth=2.2;c.setLineDash(j?[6,4]:[])
  values.forEach((v,i)=>c.lineTo(X(i),Y(v)));c.stroke();c.setLineDash([])
  const v=Math.max(...values),i=values.indexOf(v)
  if(!v)return
  circle(c,X(i),Y(v),3.5,colors[j])
  const text=pad(i)+'时 '+(peaks==='share'?v.toFixed(1)+'%':v<10?v.toFixed(1):fmt(Math.round(v)))
  txt(c,j?w-8:8,9,text,colors[j],12,j?'right':'left',600)
 })
}
function drawProfiles(ts){
 const [c,w,h]=setup($('profiles'))
 const compare=compareCity&&scope()!==all
 $('hourHint').innerHTML=compare?'<span>当前</span>　<span>全市</span> · 小时占比 %':'<span>工作日</span>　<span>周末</span> · 日均（次）'
 if(!hourly){txt(c,w/2,h/2,'正在读取分时记录…');return}
 const shares=values=>{const total=values.reduce((a,b)=>a+b,0);return values.map(v=>100*v/(total||1))}
 const lines=compare?[shares(ts.current),shares(ts.city)]:ts.avg.map((a,j)=>ts.counts[j]?a:null)
 const max=Math.max(1,...lines.flatMap(v=>v?Array.from(v):[]))
 const labels=compare?['当前','全市']:['工作日','周末']
 $('profiles').onpointermove=e=>{
  const i=hourAt(e)
  showTimeTip(e,pad(i)+':00　'+lines.map((a,j)=>labels[j]+' '+(!a?'无日期':compare?a[i].toFixed(2)+'%':a[i].toFixed(2)+' 次')).join('　'))
  if(hourStart!=null)pickHours(i)
 }
 if(!lines.some(a=>a&&a.some(Boolean))){txt(c,w/2,h/2,'所选范围无记录');return}
 plotLines(c,w,h,lines,['#34765b','#996a31'],max,compare?'share':true)
}
function drawNetWeek(week){
 const canvas=$('netWeek'),[c,w,h]=setup(canvas)
 const left=19,dx=(w-left)/24,dy=(h-17)/7
 const max=Math.max(...week.map(Math.abs))
 const bound=max.toLocaleString('zh-CN',{maximumFractionDigits:2})
 $('dateDetail').innerHTML=max?'−'+bound+'<i></i>+'+bound:'净值为 0'
 if(dy<=0)return
 const selected=week.map((v,k)=>v!==null&&selectedHour(k))
 const partial=week.some((v,k)=>v!==null&&!selected[k])
 for(let j=0;j<7;j++)txt(c,7,(j+.5)*dy,days[j],'#554f46',Math.min(13,dy))
 for(const i of [0,4,8,12,16,20,23])txt(c,left+(i+.5)*dx,h-8,pad(i),'#554f46',12)
 week.forEach((v,k)=>{
  const x=left+k%24*dx,y=Math.floor(k/24)*dy
  if(v===null)return
  c.globalAlpha=selected[k]?1:.42
  c.fillStyle=v?valueColor('net',v,max):'#e5e1d8'
  c.fillRect(x,y,dx-1,dy-1)
  if(partial&&selected[k]){
   c.strokeStyle='#130f08';c.lineWidth=1
   c.strokeRect(x+.5,y+.5,dx-2,dy-2)
  }
 })
 c.globalAlpha=1
 const cell=e=>{
  const i=Math.floor((e.offsetX-left)/dx),j=Math.floor(e.offsetY/dy)
  return i>=0&&i<24&&j>=0&&j<7?j*24+i:-1
 }
 canvas.onpointermove=e=>{
  const k=cell(e)
  if(k<0){timeTip.hidden=true;return}
  const v=week[k]
  showTimeTip(e,'周'+days[Math.floor(k/24)]+' '+pad(k%24)+':00　'+(v===null?'无对应日期':'日均净值 '+(v>0?'+':'')+v.toFixed(2)+' 次'))
 }
 canvas.onpointerleave=()=>timeTip.hidden=true
 canvas.onclick=e=>{
  const k=cell(e)
  if(k<0||week[k]===null)return
  timeTip.hidden=true
  selectCell(k,true)
 }
}
function drawBalance(ts){
 const [b,W,H]=setup($('netHours'))
 if(!hourly){txt(b,W/2,H/2,'正在读取分时记录…');return}
 const values=ts.current,dx=(W-44)/23,mid=(H-16)/2
 const max=Math.max(1,...values.map(Math.abs))
 line(b,12,mid,W-12,mid,1,'#827d72')
 txt(b,6,mid,'0','#554f46',11)
 values.forEach((v,i)=>{
  const x=22+i*dx,y=mid-v*(mid-12)/max
  if(!q.continuous&&q.hi-q.lo<1440&&(q.lo<q.hi?i*60<q.hi&&i*60+60>q.lo:i*60<q.hi||i*60+60>q.lo)){
   b.fillStyle='#ba915b26';b.fillRect(x-dx/2,0,dx,H-16)
  }
  b.fillStyle=valueColor('net',v,max)
  b.fillRect(x-dx*.4,mid,dx*.8,y-mid)
  if(i%4===0||i===23)txt(b,x,H-7,pad(i),'#554f46',12)
 })
 for(const sign of [1,-1]){
  const peak=Math.max(...values.map(v=>sign*v))
  if(peak<=0)continue
  const x=22+values.indexOf(sign*peak)*dx
  txt(b,Math.max(30,Math.min(W-30,x)),mid-sign*(peak*(mid-12)/max+6),sgn(sign*peak),sign>0?'#34765b':'#9e4531',11,'center',600)
 }
 $('netHours').onpointermove=e=>{
  const i=hourAt(e)
  showTimeTip(e,pad(i)+':00　借车 '+fmt(ts.axis[i])+'　还车 '+fmt(ts.returns[i])+'　净值 '+sgn(values[i])+' 次')
  if(hourStart!=null)pickHours(i)
 }
}
const timeTip=document.createElement('div')
timeTip.id='timeTip';timeTip.hidden=true;document.body.append(timeTip)
function showTimeTip(e,text){
 timeTip.textContent=text;timeTip.hidden=false
 timeTip.style.left=Math.max(6,Math.min(innerWidth-timeTip.offsetWidth-6,e.clientX+10))+'px'
 timeTip.style.top=(e.clientY-40)+'px'
}
let dayStart=null,hourStart=null
function dayAt(e){
 const m=Math.floor((e.offsetY-20)*10/(e.target.clientHeight-20)),j=Math.floor((e.offsetX-34)*31/(e.target.clientWidth-34))
 if(m<0||m>=10||j<0||j>=monthOffsets[m+1]-monthOffsets[m])return null
 return monthOffsets[m]+j
}
function pickHours(i){
 q.lo=Math.min(hourStart,i)*60;q.hi=(Math.max(hourStart,i)+1)*60;syncTime();drawTimes()
}
$('heatDays').onpointermove=e=>{
 const d=dayAt(e)
 if(d==null){timeTip.hidden=true;return}
 showTimeTip(e,ymd(d)+' 周'+days[(d+3)%7]+'　'+(d===53?'无记录':metricLabels[mapKey()]+' '+fmt(timeData().volume[d])+' 次'))
 if(dayStart!=null){
  q.from=Math.min(d,dayStart);q.to=Math.max(d,dayStart);syncTime();drawTimes()
 }
}
$('heatDays').onpointerdown=e=>{
 dayStart=dayAt(e);if(dayStart==null)return
 stopHours();e.target.setPointerCapture(e.pointerId);q.from=q.to=dayStart;syncTime();drawTimes()
}
for(const el of [$('profiles'),$('netHours')])el.onpointerdown=e=>{
 stopHours();hourStart=hourAt(e);e.target.setPointerCapture(e.pointerId);pickHours(hourStart)
}
for(const el of [$('heatDays'),$('profiles'),$('netHours')]){
 el.onpointerleave=()=>timeTip.hidden=true
 el.onpointerup=el.onpointercancel=()=>{
  if(hourStart==null&&dayStart==null)return
  if(dayStart!=null&&q.from===q.to&&!q.days[(q.from+3)%7]){
   q.days.fill(true);notify('已选日期不在原星期范围内，已切换到全周')
  }
  dayStart=hourStart=null;timeTip.hidden=true;query()
 }
}
