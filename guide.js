'use strict'
// A continuous article drives a single persistent illustration. Scrolling never
// changes the query in the analysis views. Only the ending links do so.
;(()=>{
const D=window.GUIDE,hub=D.hub,src=D.source,story=$('story')
const ink='#130f08',teal='#34765b',orange='#bd6551',gold='#ba915b',muted='#554f46',rule='#e5e1d8'
const sum=a=>a.reduce((x,y)=>x+y,0), hours=Array.from({length:24},(_,i)=>i)
const clock=h=>pad(h)+':00',period=h=>clock(h)+'–'+clock(h+1)
const weekday=D.out.map(a=>sum(a)/D.dates.length),weekend=D.weekendOut.map(v=>v/D.weekend)
const scopes=new Map()
function stations(h){
 if(!scopes.has(h)){
  let list=all.map(i=>{
   const out=h===24?sum(D.out.map(a=>a[i])):D.out[h][i],inc=h===24?sum(D.inc.map(a=>a[i])):D.inc[h][i]
   return {i,out,inc,net:inc-out,size:out+inc,gap:Math.abs(inc-out)}
  })
  let max=k=>list.reduce((a,b)=>a[k]>=b[k]?a:b)
  scopes.set(h,{list,busy:max('size'),loss:max('gap')})
 }
 return scopes.get(h)
}
const A=stations(8).list[src]
const entry=v=>'借出 '+fmt(v.out)+'　归还 '+fmt(v.inc)+'　净值 '+sgn(v.net)+' 次'
const detail=v=>name(v.i)+'<br>借出 '+fmt(v.out)+'　归还 '+fmt(v.inc)+'<br>借还合计 '+fmt(v.size)+'　净值 '+sgn(v.net)
const key=arr=>'<div class="key">'+arr.map(([c,t])=>'<span><i style="background:'+c+'"></i>'+t+'</span>').join('')+'</div>'
const nearby=all.filter(i=>stations(8).list[i].net>0&&distance(i,src)<=2000).map(i=>{
 const dist=distance(src,i),net=stations(8).list[i].net
 const flag=D.dates.map((d,j)=>!D.active8[src][j]||!D.active8[i][j]?0:D.daily8[src][j]<0&&D.daily8[i][j]>0?2:1)
 const both=flag.filter(Boolean).length,hits=flag.filter(x=>x===2).length
 return {i,dist,net,flag,both,hits}
}).sort((a,b)=>b.hits-a.hits||a.dist-b.dist)

const images=new Map(),perMeter=40075016.686*Math.cos(st[src][3]*Math.PI/180)
const root=$('liveFigure'),canvas=()=>root.querySelector('.storyPlot'),tip=()=>root.querySelector('.storyTip')
const s={type:'',k:0,radius:1000,candidate:hub,partner:-1,running:!matchMedia('(prefers-reduced-motion: reduce)').matches}
function routeRanks(rows){
 const top=k=>rows.filter(r=>r[k]).sort((a,b)=>b[k]-a[k]||a[0]-b[0])
 const incoming=top(1),outgoing=top(3)
 const common=incoming.filter(r=>r[1]>=incoming[9][1]&&r[3]>=outgoing[9][3])
 return {incoming,outgoing,common}
}
const series=routeRanks(D.network[0])
let transition=null,rankHover=null,rankBoxes=[]
let nearInfo,hits=[],redrawId=0,frameId=0,pointsTour,visible=true,cellAt
const netLegend=[[teal,'＋ 净流入'],[orange,'− 净流出']]
const groupId=st[hub][4],focusIds=groups[groupId]
const hourData=[weekday,weekend]
const overlay=$('guideMotion')
const isNear=()=>['near','pair','explore'].includes(s.type)
function caption(title,legend,read){
 $('sceneTitle').textContent=title
 $('sceneKey').innerHTML=key(legend)
 $('sceneRead').innerHTML=read
}
function showNearby(){
 const list=nearby.filter(r=>r.dist<=s.radius)
 const cur=list.find(v=>v.i===s.candidate)||list.find(v=>v.i===hub)||list[0]
 s.candidate=cur.i
 nearInfo={list,cur}
 $('distanceRange').value=s.radius
 $('metres').textContent=s.radius+' 米'
 $('caseRange').textContent='W 20 St & 8 Ave　·　工作日 08:00–09:00　·　半径 '+s.radius+' 米　·　'+label(cur.i)
 const comparison=cur.hits+' / '+cur.both+' 天（'+(100*cur.hits/cur.both).toFixed(1)+'%）'
 const free=s.type==='explore'
 caption(free?'周边净流入站点 · '+list.length+' 站':s.type==='near'?'两站直线距离 · '+Math.round(cur.dist)+' 米':'两站逐日对照 · 每列一个工作日',
 [...netLegend,[muted,'工作日 08:00–09:00 · 次']],
 s.type==='near'?'W 20 St & 8 Ave　'+sgn(A.net)+'　　W 21 St & 6 Ave　'+sgn(cur.net)+'　·　累计':
 (free?'<b>'+name(cur.i)+'</b>　'+Math.round(cur.dist)+' 米　':'')+'W 20 St & 8 Ave 净流出、邻站净流入　'+comparison+'　·　其余日期淡显')
}
const comparisons={8:[6,8],12:[12,22]}
const flowRows=()=>s.k===0?series.incoming.slice(0,20):series.outgoing.slice(0,20)
function showRoute(){
 const r=flowRows().find(r=>r[0]===s.partner)||flowRows()[0]
 s.partner=r[0]
 caption(s.k===0?'08:00　骑向 W 21 St & 6 Ave':'18:00　从 W 21 St & 6 Ave 出发',[[s.k?orange:teal,'前 20 条路线 · 线宽表示次数'],[gold,'选中路线']],
 '<b>'+name(r[0])+'</b>　'+fmt(r[s.k?3:1])+' 次　·　按工作日出发时间')
}
$('switchFlow').onclick=()=>present('flow:'+Number(!s.k))
function present(scene){
 const [type,value]=scene.split(':'),k=Number(value)
 $('switchFlow').hidden=type!=='flow'
 $('switchFlow').textContent=k?'查看 08:00 来源':'查看 18:00 去向'
 rankHover=null
 transition=s.running&&s.type===type&&s.k!==k&&['net'].includes(type)
  ?{start:performance.now(),from:s.k}:null
 s.type=type;s.k=k
 tip().hidden=true
 overlay.hidden=type!=='flow'
 $('proximity').hidden=!isNear()||type==='near'
 $('proximity').querySelector('label').hidden=type!=='explore'
 $('repeatDays').hidden=!isNear()
 root.dataset.scene=scene
 root.classList.toggle('isMap',isNear()||type==='city'||type==='contrast')
 if(type==='calendar'){
  caption('纽约每日骑行量 · 2026 年 1–10 月',[[teal,'颜色越深，骑行越多'],[rule,'无记录']],
   '单日最高　<b>9 月 18 日　'+fmt(daily[k])+' 次</b>')
 }else if(type==='day'){
  caption('每小时日均借车量(次)',[[teal,'工作日'],[gold,'周末']],
   '工作日峰值　17:00–18:00　　周末峰值　15:00–16:00')
 }else if(type==='city'||type==='contrast'){
  const {busy,loss}=stations(k)
  if(comparisons[k]){
   const metric=k===8?'净流入':'借还合计'
   caption('工作日各时段最活跃的站点 · '+metric+'（次）',[[gold,'各时段借还总量第一'],[muted,'按一小时累计']],
    comparisons[k].map(hour=>clock(hour)+'　'+name(stations(hour).busy.i)+'　'+metric+' '+fmt(stations(hour).busy[k===8?'net':'size'])+' 次').join('　　 '))
  }else caption((k===24?'全天':period(k))+'　工作日累计借还净值(次)',[...netLegend,[muted,'圆越大，借还差额越大']],
   type==='contrast'?'借还合计　'+name(busy.i)+' '+fmt(busy.size)+'(次)　·　'+name(loss.i)+' '+fmt(loss.size)+' 次':entry(busy))
 }else if(type==='matrix'){
  caption(k?'A 群 · 曼哈顿南部的借还净值':'全市 2,548 站',netLegend,
    k?'工作日累计 · '+focusIds.length+' 站　｜　圆越大，差额越大。早晚分别设色，标注为净值（次）。':'按站群和日均净值排序 · 各行按站取均值')
 }else if(type==='week'){
  caption('W 21 St & 6 Ave · 各时段日均借还净值',[...netLegend,[muted,'颜色越深，差额越大']],[8,18].map(hr=>clock(hr)+'　'+sgn(stations(hr).list[hub].net)+' 次').join('　　 ')+'　·　工作日累计')
 }else if(type==='net'){
  caption(k?'站群 A · '+focusIds.length+' 站':'纽约的八个流动站群',[[teal,'站群 A'],[ink,k?'群内主要去向':'线宽表示群间骑行量']],
  k?'群内每站首要去向 · 全期':'A 群含 W 21 St & 6 Ave 和 W 20 St & 8 Ave　·　全期市内跨站骑行 39,251,383 次')
 }else if(type==='flow'){
  s.partner=k?src:-1;showRoute()
 }else if(type==='rank'){
  caption('W 21 St & 6 Ave · 早晚骑行联系前十',[[teal,'早晚均上榜'],['#a9bdb6','仅一个时段上榜']],'按工作日出发时间统计 · 骑行次数（次）')
 }else{
  s.radius=k;s.candidate=hub
  showNearby()
 }
 schedule()
}
function schedule(){if(!redrawId)redrawId=requestAnimationFrame(()=>{redrawId=0;drawFigure()})}
function drawFigure(){
 if(!reading||!visible)return
 cancelAnimationFrame(frameId)
 const [c,w,h]=setup(canvas())
 if(!w||!h)return
 hits=[];cellAt=null;rankBoxes=[]
 if(transition){
  const t=within((performance.now()-transition.start)/330,0,1)
  transition.t=1-(1-t)**3
  if(t===1)transition=null
  else schedule()
 }
 if(s.type==='calendar'||s.type==='day')drawRhythm(c,w,h)
 else if(s.type==='net'||s.type==='matrix'||s.type==='week'||s.type==='flow'){
  if(!storyBase){txt(c,w/2,h/2,'正在载入全期记录…','#7ca599',16);return}
  if(s.type==='week'||s.type==='matrix')drawWeeks(c,w,h)
  else drawNetwork(c,w,h)
 }else if(s.type==='rank')drawRanks(c,w,h)
 else{
  baseMap(c,w,h)
  if(isNear())drawNeighbors(c,w,h)
  else cityMap(c,w,h)
 }
}
window.addEventListener('atlasready',schedule)
function rect(c,x,y,w,h,color,r=0,alpha=1){
 c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();c.globalAlpha=1
}
function badge(c,w,h,x,y,t,fill=ink,fg='white'){
 c.font='600 13px Outfit,"Segoe UI","Source Han Sans SC","Microsoft YaHei",sans-serif'
 const width=Math.min(w-12,c.measureText(t).width+20)
 x=Math.max(width/2+6,Math.min(w-width/2-6,x));y=Math.max(17,Math.min(h-17,y))
 rect(c,x-width/2,y-13,width,26,fill,5,.97)
 txt(c,x,y,t,fg,13,'center',600)
}
const within=(n,a,b)=>Math.max(a,Math.min(b,n))
function interpolatedHour(){
 return transition?transition.from+(s.k-transition.from)*transition.t:s.k
}
function drawRhythm(c,w,h){
 const k=s.k
 if(s.type==='calendar'){
  const starts=[0,31,59,90,120,151,181,212,243,273,304],max=Math.max(...daily)
  const dx=(w-45)/31,dy=(h-36)/10
  for(let i=0;i<10;i++){
   txt(c,0,30+(i+.5)*dy,(i+1)+'月',muted,13,'left')
   for(let j=0;j<starts[i+1]-starts[i];j++){
    const d=starts[i]+j,x=45+dx*j,y=30+dy*i
    rect(c,x,y,dx-2,dy-3,daily[d]?teal:rule,1,daily[d] ? .06+.94*daily[d]/max:1)
    if(d===k){c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(x-1,y-1,dx,dy-1);txt(c,x+dx/2-1,y+dy/2,'18','white',12)}
   }
  }
  for(let j of [1,5,10,15,18,20,25,31])txt(c,45+dx*(j-.5),13,j+'日',j===18?ink:muted,12)
  cellAt=(x,y)=>{
   const i=Math.floor((y-30)/dy),j=Math.floor((x-45)/dx),d=starts[i]+j
   return i>=0&&i<10&&j>=0&&d<starts[i+1]?ymd(d)+'　'+(daily[d]?fmt(daily[d])+' 次':'无记录'):''
  }
  return
 }
 const max=Math.ceil(Math.max(...weekday,...weekend)/5000)*5000
 const X=i=>57+(w-85)*i/23,Y=v=>h-36-(h-94)*v/max
 for(let v=0;v<=max;v+=5000){
  line(c,57,Y(v),w-28,Y(v),1,rule);txt(c,48,Y(v),fmt(v),muted,12,'right')
 }
 for(let i of [0,3,6,8,12,15,17,20,23])txt(c,X(i),h-14,clock(i),muted,12)
 hourData.forEach((values,j)=>{
  const color=j?gold:teal
  if(j)c.setLineDash([7,5])
  c.beginPath();hours.forEach(i=>c.lineTo(X(i),Y(values[i])))
  c.strokeStyle=color;c.lineWidth=3;c.stroke();c.setLineDash([])
  for(let i of j?[15]:[8,17]){
   const x=X(i),y=Y(values[i])
   circle(c,x,y,5,color)
   badge(c,w,h,x+(j?-40:i===17?32:0),y-26,clock(i)+'　'+fmt(Math.round(values[i])),j?'#896638':teal)
  }
 })
 cellAt=x=>{
  const i=within(Math.round((x-57)*23/(w-85)),0,23)
  return period(i)+'<br>工作日 '+fmt(Math.round(weekday[i]))+' 次<br>周末 '+fmt(Math.round(weekend[i]))+' 次'
 }
}
function drawWeeks(c,w,h){
 const {coarse,freq,net}=storyBase
 const k=s.k,week=s.type==='week'
 if(week){
  const y=h*.09,selected=i=>i<120&&[8,18].includes(i%24)
  c.save();c.translate(0,y)
  const {left,cols,step,z}=paintWeek(c,w,h-y,[hub],coarse,freq,selected,true)
  c.restore()
  for(const hr of [8,18]){
   const x=left+cols*hr
   c.globalAlpha=1;c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(x-1,y-2,cols+1,step*5+1)
   badge(c,w,h,x+cols/2,y-22,clock(hr),hr===8?teal:orange)
  }
  cellAt=(px,py)=>{
   const d=Math.floor((py-y)/step),hr=Math.floor((px-left)/cols)
   return d>=0&&d<7&&hr>=0&&hr<24?'周'+days[d]+' '+period(hr)+'<br>日均净值 '+z[d*24+hr].toFixed(2)+' 次':''
  }
  return
 }
 drawGroupMaps(c,w,h)
}
// Fit both panels to the same projected extent. Scale magnitudes within each hour.
function drawGroupMaps(c,w,h){
 const gap=12,width=(w-gap)/2,height=h-34
 const xs=focusIds.map(i=>geo[i][0]),ys=focusIds.map(i=>geo[i][1])
 const bounds=[xs,ys].map(v=>[Math.min(...v),Math.max(...v)])
 const center=bounds.map(([a,b])=>(a+b)/2)
 const scale=Math.min(...bounds.map(([a,b],j)=>((j?height:width)-44)/(b-a)))
 for(const [j,hr] of [8,18].entries()){
  const offset=j*(width+gap)
  const list=focusIds.map(i=>stations(hr).list[i]).sort((a,b)=>a.gap-b.gap)
  const max=list.at(-1).gap
  txt(c,offset+width/2,14,period(hr),ink,17,'center',600)
  c.save();c.translate(offset,34);c.beginPath();c.rect(0,0,width,height);c.clip()
  baseMap(c,width,height,{center,scale})
  for(const v of list){
   const [x,y]=pointsTour[v.i],r=1.8+5*intensity(v.net,max)
   if(v.i!==hub&&v.i!==src)circle(c,x,y,r,valueColor('net',v.net,max),.84)
   hits.push({x:x+offset,y:y+34,r:Math.max(5,r),id:v.i,html:()=>period(hr)+'<br>'+detail(v)})
  }
  for(const id of [src,hub]){
   const [x,y]=pointsTour[id],v=stations(hr).list[id]
   const dir=id===src?-1:1,col=v.net>0?teal:'#a44935'
   const bx=dir<0?78:width-78,by=within(y+dir*78,29,height-30)
   line(c,x,y,bx,by,4,'#fdfbf9');line(c,x,y,bx,by,1.3,ink)
   ring(c,x,y,5.5,col)
   rect(c,bx-70,by-24,140,48,'#fdfbf9',2,.97)
   txt(c,bx,by-10,label(id),ink,14,'center',600)
   txt(c,bx,by+10,sgn(v.net)+' 次',col,16,'center',600)
  }
  c.restore()
 }
}
function drawNetwork(c,w,h){
 const colors=pal
 const {dirNet,best}=storyBase,local=s.type==='flow',focus=!local&&s.k===1
 const hubs=[],rows=local?flowRows():[]
 const edges=local?rows.map(r=>s.k===0?[r[0],hub,r[1]]:[hub,r[0],r[3]]):best.filter(e=>!focus||st[e[0]][4]===groupId)
 const zoomA=transition&&!local?(focus?1-transition.t:transition.t):0
 const radius=Math.min((w-94)*.45,(h-88)*.455)
 const original=Math.min((w-94)/1.54,h-88)*.155
 const anchor=[47+(w-94)*centers[groupId][0],48+(h-88)*centers[groupId][1]]
 const end=[w/2,48+(h-88)*.49]
 const project=(x,y)=>!zoomA?[x,y]:[x,y].map((v,j)=>{
  const collapsed=anchor[j]+(v-end[j])*original/radius
  const expanded=end[j]+(v-anchor[j])*radius/original
  return v+zoomA*((focus?collapsed:expanded)-v)
 })
 const pts=networkGeometry(c,w,h,project,{station:local?hub:-1,group:focus?groupId:-1,active:{visible:edges},area:[],zoom:1+zoomA*((focus?original/radius:radius/original)-1),dirNet,hubs,colors})
 const max=Math.max(1,...edges.map(r=>r[2]))
 let selected
 for(const [a,b,v] of edges){
  const lit=local&&(a===s.partner||b===s.partner)
  if(lit)selected=[a,b]
  curve(c,pts[a],pts[b],local?.16:.12,(local?1:.45)+(local?4:1.45)*Math.sqrt(v/max),lit?gold:local?(s.k?orange:teal):colors[st[a][4]],lit?1:local?.58:focus?.5:.3,null,null,v,local||focus)
  if(local){
   const [x,y]=pts[a],[u,t]=pts[b]
   for(let j=2;j<=18;j++){
    const m=j/20
    hits.push({x:x+(u-x)*m-.32*(t-y)*m*(1-m),y:y+(t-y)*m+.32*(u-x)*m*(1-m),id:a===hub?b:a,r:7,html:()=>name(a)+' → '+name(b)+'<br>'+fmt(v)+' 次'})
   }
  }
 }
 pts.forEach(([x,y],i)=>{
  const emph=(local&&(i===s.partner||i===hub))||(focus&&(i===src||i===hub))
  if(!local&&!focus&&(i===hub||i===src))ring(c,x,y,5,ink)
  else if(emph)ring(c,x,y,7,i===hub?ink:gold)
  else
  circle(c,x,y,local?5.5:focus?3.4:1.8,local?(s.k?orange:teal):colors[st[i][4]],.98)
  hits.push({x,y,r:local?11:5,id:i,html:()=>name(i)+'　·　站群 '+tag(st[i][4])})
 })
 for(const t of hubs){
  circle(c,t.x,t.y,t.i===groupId?19:14,t.i===groupId?teal:colors[t.i])
  txt(c,t.x,t.y,tag(t.i),'white',14,'center',800)
  hits.push({x:t.x,y:t.y,r:14,id:-1,html:()=>'站群 '+tag(t.i)+'　'+groups[t.i].length+' 站'})
 }
 if(focus||local){
  const other=local?s.partner:src
  const [x,y]=pts[other]
  badge(c,w,h,pts[hub][0],pts[hub][1]-28,label(hub),'#fff',ink)
  badge(c,w,h,x,y+(y<h/2?-27:27),label(other),'#efdfc8',ink)
 }
 if(local&&selected){
  const [a,b]=selected,[x,y]=pts[a],[u,t]=pts[b],dx=u-x,dy=t-y
  const [fx]=setup(overlay)
  if(!s.running)return
  const play=ms=>{
   if(!visible||s.type!=='flow')return
   fx.clearRect(0,0,w,h)
   const m=.08+.84*((ms/2200)%1)
   circle(fx,x+dx*m-.32*dy*m*(1-m),y+dy*m+.32*dx*m*(1-m),4,'#fff')
   frameId=requestAnimationFrame(play)
  }
  frameId=requestAnimationFrame(play)
 }
}
function drawRanks(c,w,h){
 const {incoming,outgoing,common}=series
 const left=incoming.filter(r=>r[1]>=incoming[9][1]),right=outgoing.filter(r=>r[3]>=outgoing[9][3])
 const size=(h-48)/Math.max(left.length,right.length)
 txt(c,4,19,common.length+' 站重合',teal,16,'left',700)
 for(const [j,rank] of [left,right].entries()){
  const k=j?3:1,x=6+j*w*.5,W=w*.5-23
  txt(c,x+W,19,j?'18:00 去向':'08:00 来源',muted,14,'right')
  rank.forEach((r,i)=>{
   const y=40+i*size,on=common.includes(r),col=on?teal:'#a9bdb6'
   rankBoxes.push({x,y:y-2,w:W,h:size,id:r[0],html:()=>name(r[0])+'<br>早间到站 '+r[1]+' 次　晚间流出 '+r[3]+' 次'})
   const sz=within(size*.72,13,15)
   if(on)rect(c,x-3,y-2,W+7,size,'#a6d7a0',2,.38)
   if(rankHover===r[0])rect(c,x-3,y-2,W+7,size,'#f4dea4',2)
   let title=label(r[0])
   if(title.length>(W-55)/(sz*.57))title=title.slice(0,Math.floor((W-55)/(sz*.57))-1)+'…'
   txt(c,x,y+size*.37,title,on?teal:muted,sz,'left',on?700:500)
   txt(c,x+W,y+size*.37,fmt(r[k]),ink,sz,'right',600)
   rect(c,x,y+size*.8,W*r[k]/rank[0][k],Math.max(1.5,size*.085),col)
  })
 }
}
// Project onto the locally bundled V4 basemap. Use a fixed city scale across hours.
function baseMap(c,w,h,frame){
 let center,scale
 if(frame){center=frame.center;scale=frame.scale}
 else if(!isNear()){
  center=world(-73.977,40.744)
  scale=Math.min(w/14600,h/10400)*perMeter
 }else{
  center=geo[src]
  scale=Math.min(w-120,h-88)*perMeter/(2*Math.max(1000,s.radius))
 }
 const xy=([a,b])=>[w/2+(a-center[0])*scale,h/2+(b-center[1])*scale]

 pointsTour=geo.map(xy)
 for(let [z,i,j] of TILES){
  if(z===13&&scale<1200000)continue
  const t=2**z,[x,y]=xy([i/t,j/t]),r=scale/t
  if(x>w||y>h||x+r<0||y+r<0)continue
  const file=[z,i,j].join('-')
  let image=images.get(file)
  if(!image){image=new Image();images.set(file,image);image.onload=schedule;image.src='assets/'+file+'.png'}
  if(image.naturalWidth)c.drawImage(image,x,y,r+.65,r+.65)
 }
 rect(c,0,0,w,h,'#fdfbf9',0,isNear()?.31:.2)
 const metres=[5000,2000,1000,500,200,100,50,25,10].find(m=>m*scale/perMeter<=95)||10
 const len=metres*scale/perMeter
 rect(c,10,h-35,len+20,30,'white',4,.89)
 line(c,20,h-11,20+len,h-11,2,gold);txt(c,20+len/2,h-23,metres+' m',ink,11)
 return scale/perMeter
}
function ring(c,x,y,r,col){
 circle(c,x,y,r+4,ink);circle(c,x,y,r+2,'white');circle(c,x,y,r,col)
}
function cityMap(c,w,h){
 const {list,busy,loss}=stations(s.k),contrast=s.type==='contrast'
 const col=v=>v.net>0?teal:v.net<0?orange:'#b6b3aa'
 if(comparisons[s.k]){
  for(const hr of comparisons[s.k]){
   const v=stations(hr).busy,[x,y]=pointsTour[v.i]
   ring(c,x,y,10,gold)
   badge(c,w,h,x,y+(y>h/2?34:-34),clock(hr)+'　'+label(v.i)+'　'+(s.k===8?sgn(v.net):fmt(v.size)))
   hits.push({x,y,r:15,id:v.i,html:()=>period(hr)+'<br>'+detail(v)})
  }
  return
 }
 const r=v=>Math.min(10,1.3+Math.sqrt(v.gap)*.074)
 for(const v of list){
  const [x,y]=pointsTour[v.i]
  if(!v.size||x<0||x>w||y<0||y>h)continue
  const previous=transition?stations(transition.from).list[v.i]:v
  const radius=transition?r(previous)+(r(v)-r(previous))*transition.t:r(v)
  circle(c,x,y,radius,col(v),contrast?.23:.6)
  hits.push({x,y,r:Math.max(5,r(v)),id:v.i,html:()=>detail(v)})
 }
 for(const v of contrast?[busy,loss]:[busy]){
  const [x,y]=pointsTour[v.i]
  ring(c,x,y,Math.max(5,r(v)),col(v))
  badge(c,w,h,x,y+(contrast&&v===busy?32:-32),label(v.i)+'　'+sgn(v.net),v===busy?ink:orange)
 }
}
function drawNeighbors(c,w,h){
 const {cur,list}=nearInfo,[x,y]=pointsTour[src],R=Math.min(w-120,h-88)*.5*s.radius/Math.max(1000,s.radius)
 circle(c,x,y,R,'#7dc899',.11)
 c.globalAlpha=1;c.strokeStyle=gold;c.setLineDash([6,4]);c.lineWidth=1.5;c.stroke()
 const [a,b]=pointsTour[cur.i]
 curve(c,[a,b],[x,y],0,2.4,ink,1,null,null,0,true)
 c.setLineDash([])
 for(let v of list){
  if(s.type!=='explore'&&v!==cur)continue
  const [u,t]=pointsTour[v.i],r=3+Math.sqrt(v.net)*.088
  circle(c,u,t,r+1,'white',.85);circle(c,u,t,r,teal,.76)
  hits.push({x:u,y:t,r:Math.max(8,r),id:v.i,html:()=>name(v.i)+' · '+Math.round(v.dist)+' 米<br>净流入 '+fmt(v.net)+' 次<br>同日反向 '+v.hits+' / '+v.both+' 天'})
 }
 ring(c,x,y,10,orange);ring(c,a,b,9,teal)
 hits.push({x,y,r:11,id:-1,html:()=>detail(A)})
 const dir=b<y?-1:1
 badge(c,w,h,x-50,y-dir*31,'W 20 St & 8 Ave · '+sgn(A.net),orange)
 badge(c,w,h,a+(a>x?55:-55),b+dir*31,label(cur.i)+' · '+sgn(cur.net),teal)
 if(s.radius<distance(src,hub)){
  const [u,v]=pointsTour[hub]
  circle(c,u,v,6,teal,.5);badge(c,w,h,u+81,v-9,'W 21 St & 6 Ave · 531 米','#546c68')
 }
 if(s.type!=='near'){
  const ids=[src,cur.i],labels=ids.map(label)
  const [ctx,W,H]=setup($('repeatDays'))
  ctx.font='500 13px Outfit,"Segoe UI",sans-serif'
  const L=Math.min(W*.57,Math.max(130,...labels.map(t=>ctx.measureText(t).width+10)))
  paintPair(ctx,W,H,D.dates,ids,(i,j)=>D.daily8[i][j],labels,L)
  // Keep the full time axis, but isolate days matching the stated direction.
  const dx=(W-L)/D.dates.length
  cur.flag.forEach((flag,j)=>{
   if(flag!==2)rect(ctx,L+j*dx,0,dx,H-14,'#fdfbf9',0,.79)
  })
  $('repeatDays').onpointermove=e=>{
   const j=Math.floor((e.offsetX-L)*D.dates.length/(W-L))
   if(j<0||j>=D.dates.length)return
   e.target.title=ymd(D.dates[j])+(cur.flag[j]===0?'　未共同活跃':cur.flag[j]===2?'　符合方向':'　其他情况')+'　W 20 St & 8 Ave '+sgn(D.daily8[src][j])+'　'+label(cur.i)+' '+sgn(D.daily8[cur.i][j])
  }
 }
}
// Enter the existing explorer with the time and spatial scope used in the story.
const chapterLinks=[
 ['day:8','对比工作日与周末','map','out'],
 ['contrast:18','查看晚六点的站点排名','map','net'],
 ['matrix:1','查看 W 21 St & 6 Ave 节律','grid','net'],
 ['rank:0','探索 W 21 St & 6 Ave 的流向','net','sum']
]
for(const [scene,title,view,key] of chapterLinks){
 const link=document.createElement('button')
 link.className='storyLink';link.textContent=title+'  ↗'
 story.querySelector('[data-scene="'+scene+'"]').append(link)
 link.onclick=()=>{
  resetExplore();setPage(false);clearSelection()
  metric=key;mode=view;screening=false;q=def()
  $('search').value='';$('results').hidden=true;$('side').scrollTop=0
  if(scene==='day:8')panelFolded=false
  else{
   q.days=[true,true,true,true,true,false,false]
   if(view!=='grid'){q.lo=1080;q.hi=1140}
   if(view!=='map')station=hub
  }
  $('busy').hidden=false;$('busy').querySelector('b').textContent=title
  $('progress').textContent=tdesc(q)
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===mode))
  query()
 }
}
function handoff(diagnose){
 resetExplore();metric=diagnose?"net":"sum"
 setPage(false)
 clearSelection();screening=false;mode='map';q=def()
 $('search').value='';$('results').hidden=true;$('side').scrollTop=0
 if(diagnose){
  q.days=[true,true,true,true,true,false,false];q.lo=480;q.hi=540
  station=src;near=true;radius=s.radius;neighbor=s.candidate;order='repeat'
 }
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===mode))
 $('busy').hidden=false
 $('busy').querySelector('b').textContent=diagnose?'正在核对两个站点的逐日借还':'正在打开全市地图'
 $('progress').textContent=tdesc(q)
 query()
}
function hitAt(x,y){
 let closest=null,d=Infinity
 for(let p of hits){
  let a=(p.x-x)**2+(p.y-y)**2
  if(a<=p.r*p.r&&a<=d){closest=p;d=a}
 }
 return closest
}
canvas().addEventListener('pointermove',e=>{
 const el=canvas(),x=e.offsetX,y=e.offsetY,p=hitAt(x,y),box=tip()
 const row=rankBoxes.find(v=>x>=v.x&&x<=v.x+v.w&&y>=v.y&&y<v.y+v.h)
 if((row?.id??null)!==rankHover){rankHover=row?.id??null;schedule()}
 const html=p?p.html():row?row.html():cellAt?.(x,y)
 el.style.cursor=p&&(s.type==='explore'||s.type==='flow')?'pointer':'default'
 box.hidden=!html
 if(!html)return
 box.innerHTML=html
 box.style.left=Math.max(5,x+box.offsetWidth+20>el.clientWidth?x-box.offsetWidth-12:x+12)+'px'
 box.style.top=Math.max(5,Math.min(el.clientHeight-box.offsetHeight-6,y+12))+'px'
})
canvas().addEventListener('pointerleave',()=>{tip().hidden=true;if(rankHover!==null){rankHover=null;schedule()}})
canvas().addEventListener('click',e=>{
 const p=hitAt(e.offsetX,e.offsetY)
 if(!p||p.id<0)return
 if(s.type==='flow'&&p.id!==hub){s.partner=p.id;showRoute()}
 if(s.type==='explore'&&p.id!==src){s.candidate=p.id;showNearby()}
 schedule()
})
$('distanceRange').addEventListener('input',e=>{
 s.radius=+e.target.value
 s.candidate=hub
 showNearby();schedule()
})
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting
 if(visible)schedule()
 else cancelAnimationFrame(frameId)
}).observe(root)
new ResizeObserver(schedule).observe(canvas())
const cover=$('panorama'),coverTiles=new Map()
let coverHour=8,coverFrame=0
function paintCover(){
 coverFrame=0
 if(!reading)return
 const [c,w,h]=setup(cover)
 if(!w||!h)return
 const pixels=Math.max(w/11800,h/8550),scale=pixels*perMeter
 const [cx,cy]=geo[hub],anchor=[w*.53,h*.48]
 const project=([x,y])=>[anchor[0]+(x-cx)*scale,anchor[1]+(y-cy)*scale]
 for(const [z,i,j] of TILES){
  const t=2**z,[x,y]=project([i/t,j/t]),r=scale/t
  if(x>w||y>h||x+r<0||y+r<0)continue
  const file=[z,i,j].join('-')
  let image=coverTiles.get(file)
  if(!image){image=new Image();coverTiles.set(file,image);image.onload=queueCover;image.src='assets/'+file+'.png'}
  if(image.naturalWidth)c.drawImage(image,x,y,r+.65,r+.65)
 }
 const {list}=stations(coverHour)
 for(let v of list){
  const [x,y]=project(geo[v.i])
  if(!v.size||x<0||y<0||x>w||y>h||v.i===hub)continue
  circle(c,x,y,1.25+Math.sqrt(v.gap)*.091,v.net>0?teal:v.net<0?orange:'#b6b3aa',.43+.34*Math.min(1,v.gap/1900))
 }
 const [x,y]=anchor,net=list[hub].net,col=net>0?teal:orange
 circle(c,x,y,24,col,.17);circle(c,x,y,12,'white');circle(c,x,y,9,col)
 const bx=x+56,by=y-94
 line(c,x+9,y-8,bx+1,by+46,2,ink)
 c.beginPath();c.roundRect(bx,by,184,65,7);c.fillStyle=ink;c.fill()
 txt(c,bx+15,by+17,'W 21 St & 6 Ave','#e0f4ed',13,'left',500)
 txt(c,bx+15,by+43,clock(coverHour)+'   '+sgn(net)+' 次','#fff',19,'left',600)
}
function queueCover(){if(!coverFrame)coverFrame=requestAnimationFrame(paintCover)}
new ResizeObserver(queueCover).observe(cover)
story.querySelectorAll('[data-clock]').forEach(b=>b.onclick=()=>{
 coverHour=+b.dataset.clock
 story.querySelectorAll('[data-clock]').forEach(el=>el.classList.toggle('pressed',el===b))
 queueCover()
})
$('diagnosis').onclick=()=>handoff(true)
$('openCity').onclick=()=>handoff(false)
const prose=[...story.querySelectorAll('.storyText [data-scene]')]
let activeLine=null,currentScene='',queued=false
function readPosition(){
 queued=false
 if(!reading)return
 $('readProgress').style.transform='scaleX('+Math.min(1,window.scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+')'
 const focal=innerHeight*.53
 let line=prose[0],nearest=Infinity
 for(const p of prose){
  const box=p.getBoundingClientRect(),delta=Math.abs(box.top+box.height/2-focal)
  if(delta<nearest){nearest=delta;line=p}
 }
 if(line===activeLine)return
 activeLine?.classList.remove('inFocus')
 activeLine=line;line.classList.add('inFocus')
 if(currentScene===line.dataset.scene)return
 canvas().getAnimations().forEach(animation=>animation.cancel())
 const last=currentScene
 currentScene=line.dataset.scene
 present(currentScene)
 if(visible){cancelAnimationFrame(redrawId);redrawId=0;drawFigure()}
 if(last&&s.running&&!transition){
  canvas().animate([{opacity:.62},{opacity:1}],{duration:260,easing:'ease-out'})
 }
}
function scrollStory(){if(!queued){queued=true;requestAnimationFrame(readPosition)}}
window.addEventListener('scroll',scrollStory,{passive:true})
window.addEventListener('resize',scrollStory)
readPosition()
document.fonts.ready.then(()=>{
 queueCover()
 schedule()
 if(data&&!reading){draw();drawTimes();if($('dailyPair'))drawPair()}
})
})()
