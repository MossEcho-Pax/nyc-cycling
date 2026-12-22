const C=$('graph'),TAU=Math.PI*2
const world=(x,y)=>[(x+180)/360,(1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)/2]
const geo=all.map(i=>world(st[i][2],st[i][3])),cache=new Map()
let zoom=1,tx=0,ty=0,points=[],paths=[],hubs=[],picks=[],hot=null,press=null,grid=null
function setup(el){
 let w=el.clientWidth,h=el.clientHeight,k=Math.min(2,devicePixelRatio||1),c=el.getContext('2d')
 if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}
 c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h);c.globalAlpha=1;c.lineCap='round'
 return [c,w,h]
}
function txt(c,x,y,s,col='#554f46',sz=13,align='center',bold=500){
 const tick=sz<=13&&/^\d{1,2}(:\d{2})?$/.test(String(s))
 c.fillStyle=col;c.globalAlpha=1;c.font=(tick?'400 ':bold+' ')+sz+'px '+(tick?'Abel,':'')+'Outfit,"Segoe UI","Source Han Sans SC","Microsoft YaHei",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y)
}
function circle(c,x,y,r,fill,alpha=1){
 c.globalAlpha=alpha;c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}
function line(c,x,y,X,Y,w,color,alpha=1){
 c.beginPath();c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
}
function boxText(c,x,y,s,col='#ffffff',bg='#34765b',sz=13){
 c.font='600 '+sz+'px Outfit,"Segoe UI","Source Han Sans SC","Microsoft YaHei",sans-serif'
 let w=c.measureText(s).width+16
 x=Math.max(w/2+4,Math.min(C.clientWidth-w/2-4,x));y=Math.max(14,Math.min(C.clientHeight-49,y))
 c.globalAlpha=.98;c.fillStyle=bg;c.beginPath();c.roundRect(x-w/2,y-12,w,24,5);c.fill();txt(c,x,y,s,col,sz,'center',600)
}
function curve(c,a,b,bend,width,color,opacity,type,ids,v,arrow){
 let [x,y]=a,[u,w]=b,dx=u-x,dy=w-y,l=Math.hypot(dx,dy)
 if(l<2)return
 let cx=(x+u)/2-dy*bend,cy=(y+w)/2+dx*bend
 let pos=t=>[(1-t)**2*x+2*t*(1-t)*cx+t*t*u,(1-t)**2*y+2*t*(1-t)*cy+t*t*w]
 c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=opacity;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(cx,cy,u,w);c.stroke()
 if(type)paths.push({type,ids,v,width,path:Array.from({length:13},(_,j)=>pos(j/12))})
 if(!arrow||l<16)return
 let [X,Y]=pos(.56),[X0,Y0]=pos(.52)
 c.save();c.translate(X,Y);c.rotate(Math.atan2(Y-Y0,X-X0));c.fillStyle=color;c.globalAlpha=Math.min(1,opacity*1.9)
 const sz=Math.min(l/6,Math.max(4,width+3));c.beginPath();c.moveTo(sz,0);c.lineTo(-sz*.7,-sz*.54);c.lineTo(-sz*.7,sz*.54);c.closePath();c.fill();c.restore()
}
const centers=[[.332,.41],[.507,.192],[.824,.20],[.664,.415],[.535,.733],[.189,.732],[.816,.746],[.116,.18]]
// Use the overview's projected centers and radii for station drill-downs.
let stationDisks=[],satellites=[]
function stationGeometry(c,map,state,cc,rr){
 const {station,active,edge,zoom}=state,own=st[station][4],coords=new Array(N)
 const visible=new Set(active.visible.flatMap(([a,b])=>[a,b]))
 if(edge)for(const id of edge)visible.add(id)
 visible.delete(station)
 const buckets=groups.map(()=>[])
 for(const id of visible)buckets[st[id][4]].push(id)
 stationDisks=buckets.map((ids,g)=>{
  const [cx,cy]=cc[g],r=rr[g]*1.06,[x,y]=map(cx,cy)
  const home=g===own,empty=!home&&!ids.length
  circle(c,x,y,r*zoom,pal[g],home?.09:empty?.014:.052)
  c.setLineDash(home?[]:[2,5]);c.strokeStyle=pal[g];c.globalAlpha=home?.85:empty?.26:.58
  c.lineWidth=home?1.8:1;c.stroke();c.setLineDash([])
  if(home)coords[station]=[x,y]
  // Pack successive rings by circumference. Keep the center clear for the
  // selected station and leave a margin inside every group's boundary.
  const n=ids.length,outer=Math.max(1,r-6),inner=home?Math.min(24,outer*.58):0
  const layers=Math.max(1,Math.ceil(Math.sqrt(n/Math.PI)*(home?.85:1)))
  const pitch=(outer-inner)/layers
  const size=Math.min(5,Math.max(1.1,Math.sqrt(Math.PI*(outer*outer-inner*inner)/Math.max(1,n))*.32))
  let start=0
  for(let k=1;k<=layers;k++){
   const radius=inner+k*pitch
   const end=Math.round(n*k*(inner+pitch*(k+1)/2)/(layers*(inner+pitch*(layers+1)/2)))
   for(let j=start;j<end;j++){
    const angle=TAU*((j-start)/(end-start)+k*.381966)
    const d=n===1&&!home?0:radius
    coords[ids[j]]=map(cx+d*Math.cos(angle),cy+d*Math.sin(angle))
   }
   start=end
  }
  return {g,x,y,r:r*zoom,home,empty,size,count:n}
 })
 return coords
}
function labelStationDisks(c){
 for(const {g,x,y,r,home,empty,count} of [...stationDisks,...satellites]){
  if(group>=0&&home)continue
  const below=group>=0||g>=4,ly=y+(below?1:-1)*(r+12)
  const caption=groupName(g)+(home?' · 本站':'')+(count?'  '+count:'')
  c.font='600 13px Outfit,"Segoe UI","Source Han Sans SC","Microsoft YaHei",sans-serif'
  c.globalAlpha=1;c.textAlign='center';c.textBaseline='middle';c.strokeStyle='#fdfbf9';c.lineWidth=4
  c.strokeText(caption,x,ly)
  txt(c,x,ly,caption,empty?'#817d73':pal[g],13,'center',600)
 }
}
function netLayout(c,w,h,map){
 const disks=currentDisks(w,h)
 points=networkGeometry(c,w,h,map,{station,group,pair,edge,active,area,zoom,hot,dirNet,hubs,tx,ty,record:true,disks})
 placeGroup(disks[group],map)
 const nav=$('networkBack')
 if(!nav.hidden&&disks[group]){
  const {x,y,r}=disks[group], [cx,top]=map(x,y-r)
  const half=station>=0?105:53
  nav.style.left=Math.max(half,Math.min(w-half,cx))+'px'
  nav.style.top=Math.max(5,Math.min(h-78,top-40))+'px'
 }
} 
function drawSatellite(c,g,x,y,r){
 const over=hot?.type==='group'&&hot.i===g
 satellites.push({type:'group',i:g,g,x,y,r})
 circle(c,x,y,r,pal[g],over?.13:.048)
 c.setLineDash([2,4]);c.lineWidth=over?2:1;c.globalAlpha=over?1:.52;c.strokeStyle=pal[g];c.stroke();c.setLineDash([])
 const scale=(r-2)/1060
 for(const i of groups[g])circle(c,x+st[i][5]*scale,y+st[i][6]*scale,Math.min(1.6,r*.037),pal[g],over?.67:.36)
 circle(c,x,y,Math.min(12,r*.58),pal[g],.98)
 txt(c,x,y,tag(g),'white',Math.min(13,r*.8),'center',600)
}
function networkGeometry(c,w,h,map,state){
 const {station,group,pair,edge,active,area,zoom,hot,dirNet,hubs,tx,ty,record}=state
 const colors=state.colors||pal
 let points
 let H=h-88,W=w-94,rad=Math.min(W/1.54,H),focus=group>=0&&!pair&&station<0,cc=[],rr=[]
 for(let g=0;g<8;g++){
 if(state.disks&&!pair&&(!edge||station>=0)){
  const {x,y,r}=state.disks[g]
  cc.push([x,y]);rr[g]=r/1.06;continue
 }
 let [x,y]=centers[g]
 if(pair){x=g===pair[0]?.25:.75;y=.49}
 if(focus){const disk=groupDisk(w,h);cc.push([disk.cx,disk.cy]);rr[g]=disk.r;continue}
 cc.push([47+W*x,48+H*y])
 rr[g]=pair?Math.min(W*.206,H*.43):rad*overviewRadii[g]
 }
 if(record&&station>=0&&st[station][4]<groups.length)return stationGeometry(c,map,state,cc,rr)
 points=new Array(N)
 if(station>=0){
 let cx=w*.5,cy=40+H*.52
 points[station]=map(cx,cy)
 let ids=[...new Set(active.visible.flatMap(([i,j])=>[i,j]).filter(i=>i!==station))]
 if(edge)for(let i of edge)if(i!==station&&!ids.includes(i))ids.push(i)
 const rings=ids.length<=16?1:ids.length<=50?2:ids.length<=120?3:Math.ceil(Math.sqrt(ids.length/10))
 for(let j=0;j<ids.length;j++){
 let k=j%rings,angle=(Math.floor(j/rings)/Math.ceil((ids.length-k)/rings)+k*.044)*TAU
 let scale=.26+.71*(k+1)/rings
 points[ids[j]]=map(cx+Math.cos(angle)*W*.41*scale,cy+Math.sin(angle)*H*.455*scale)
 }
 return points
 }
 for(let g=0;g<8;g++){
 if(focus&&group!==g){
  if(record&&!edge)drawSatellite(c,g,...map(...cc[g]),rr[g]*1.06*zoom)
  continue
 }
 if(pair&&!pair.includes(g))continue
 const [a,b]=cc[g],r=rr[g],pt=map(a,b)
 if(!edge&&!focus&&!pair)hubs.push({type:'group',i:g,x:pt[0],y:pt[1]})
 if(!edge){
  circle(c,...pt,r*zoom*1.06,colors[g],.052)
  c.setLineDash([2,5]);c.lineWidth=1;c.globalAlpha=.37;c.strokeStyle=colors[g];c.stroke();c.setLineDash([])
 }
 for(let i of groups[g])points[i]=map(a+st[i][5]*r/1000,b+st[i][6]*r/1000)
 }
 if(edge&&points[edge[0]]&&points[edge[1]]){
 const p=points[edge[0]],u=points[edge[1]]
 const X=(p[0]+u[0])/2,Y=(p[1]+u[1])/2
 const scale=Math.min(W*.53/Math.max(1,Math.abs(p[0]-u[0])),H*.56/Math.max(1,Math.abs(p[1]-u[1])))*zoom
 points=points.map(([x,y])=>[w/2+tx+(x-X)*scale,h/2+ty+(y-Y)*scale])
 return points
 }
 if(!focus&&!pair&&!area.length){
 let max=1
 for(let i=0;i<8;i++)for(let j=0;j<i;j++)max=Math.max(max,dirNet[i][j]+dirNet[j][i])
 for(let i=0;i<8;i++)for(let j=0;j<i;j++){
 let v=dirNet[i][j]+dirNet[j][i];if(!v)continue
 const hoverGroup=hot?.type==='group'?hot.i:-1
 const lit=hoverGroup>=0?i===hoverGroup||j===hoverGroup:hot?.type==='bridge'&&hot.ids[0]===i&&hot.ids[1]===j
 const a=map(...cc[i]),b=map(...cc[j]),grad=c.createLinearGradient(...a,...b)
 grad.addColorStop(0,colors[i]);grad.addColorStop(1,colors[j])
 curve(c,a,b,.12,(lit?3:1)+13*Math.sqrt(v/max),grad,edge?.07:lit?1:hoverGroup>=0?.035:.47,record?'bridge':null,[i,j],v,false)
 }}
 return points
}
function geoLayout(c,w,h,map){
 const ids=near?[station]:edge?edge:station>=0?[station]:scope()
 let xmin=1,xmax=0,ymin=1,ymax=0
 for(let i of ids){const [x,y]=geo[i];xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
 const X=(xmin+xmax)/2,Y=(ymin+ymax)/2
 const per=40075016.686*Math.cos((station>=0?st[station][3]:40.74)*Math.PI/180)
 let extent=near?2*radius/per:station>=0&&!edge?3500/per:900/per
 let scale=Math.min((w-172)/Math.max(xmax-xmin,extent),(h-194)/Math.max(ymax-ymin,extent))
 if(!near&&!edge&&station<0)scale=Math.min((w-123)/Math.max(xmax-xmin,extent),(h-92)/Math.max(ymax-ymin,extent))
 // Center fitted points in the uncovered map. Keep the same origin when folded.
 const ox=mapCenterX(w)
 scale=Math.min(scale,2*(w-ox-36)/Math.max(xmax-xmin,extent))
 const project=(x,y)=>map(w/2+(x-X)*scale,h/2-10+(y-Y)*scale).map((v,j)=>j?v:v+ox-w/2)
 points=geo.map(x=>project(...x))
 for(let [z,x,y] of TILES){
 if(z===13&&scale*zoom<1200000)continue
 const t=2**z,[a,b]=project(x/t,y/t),r=scale*zoom/t
 if(a>w||b>h||a+r<0||b+r<0)continue
 let key=[z,x,y].join('-'),img=cache.get(key)
 if(!img){img=new Image();cache.set(key,img);img.onload=drawSoon;img.src='assets/'+key+'.png'}
 if(img.naturalWidth)c.drawImage(img,a,b,r+.65,r+.65)
 }
 if(near){
 const [x,y]=points[station],r=radius*scale*zoom/per
 circle(c,x,y,r,'#a6d7a0',.092);c.strokeStyle='#ba915b';c.lineWidth=1.5;c.globalAlpha=.88;c.setLineDash([6,4]);c.stroke();c.setLineDash([])
 boxText(c,x,y-r,radius+' m','#fff','#34765b')
 for(let v of neighbors)if(v.i!==neighbor)line(c,x,y,...points[v.i],1,'#34765b',.18)
 if(neighbor>=0){const out=summary[station].net>0;c.setLineDash([5,5]);curve(c,out?[x,y]:points[neighbor],out?points[neighbor]:[x,y],0,2.5,'#0c3545',1,null,null,null,true);c.setLineDash([])}
 }
 let m=1000;while(m*scale*zoom/per>133)m/=2;while(m*scale*zoom/per<53)m*=2
 let r=m*scale*zoom/per;line(c,w-20-r,h-55,w-20,h-55,2,'#ba915b');txt(c,w-20-r/2,h-67,Math.round(m)+' m','#253e4a')
 return scale*zoom/per
}
function draw(){
 if(!data)return
 let [c,w,h]=setup(C);stationDisks=[];satellites=[];paths=[];picks=[];hubs=[];grid=null
 if(!w||!h)return
 if(mode!=='net')resetDiskMotion()
 if(mode==='grid'){drawMatrix(c,w,h);return}
 const isMap=mode==='map',wide=station<0&&group<0&&!pair&&!area.length
 let map=(x,y)=>[w/2+tx+(x-w/2)*zoom,h/2+ty+(y-h/2)*zoom]
 // Use on-screen distance so automatically fitted areas behave like manual zoom.
 const pixelsPerMeter=isMap?geoLayout(c,w,h,map):0
 if(!isMap)netLayout(c,w,h,map)
 const single=stationDisks.length>0
 const origin=hubs.length&&hot?.type==='group'?hot.i:-1
 const linked=g=>origin>=0&&g!==origin&&dirNet[origin][g]+dirNet[g][origin]>0
 const detail=Math.max(0,Math.min(1,(pixelsPerMeter-.013)/.065))
 const mapOpacity=.88+.09*detail
 let hovered=hot?.type==='node'?hot.i:-1,seen=hot?.type==='link'?hot.ids:null
 const highlight=single&&hovered>=0&&hovered!==station?active.visible.find(([a,b])=>a===hovered||b===hovered):null
 const chosen=edge||seen||highlight?.slice(0,2),src=station>=0?station:hovered
 const shown=near?[]:isMap&&station<0&&!edge?[]:active.visible
 let related=new Set(),covered=0
 const directed=chosen&&shown.find(x=>x[0]===chosen[0]&&x[1]===chosen[1])
 let max=Math.max(1,...shown.map(v=>v[2]))
 for(let item of [...shown].sort((u,v)=>(u===directed?1:0)-(v===directed?1:0))){
 let [a,b,val]=item;covered+=val
 if(!points[a]||!points[b])continue
 let on=item===directed,incident=src===a||src===b
 if(incident){related.add(a);related.add(b)}
 const thickness=on?4.0:wide?.55+1.55*Math.sqrt(val/max):.65+2.8*Math.sqrt(val/max)
 const arrow=single?(on||shown.length<=80):(!wide||on||incident||zoom>1.4)
 const peerGroup=single?st[a===station?b:a][4]:-1
 const co=on?'#130f08':single?pal[peerGroup]:isMap?'#34765b':incident?'#34765b':pal[st[a][4]]
 curve(c,points[a],points[b],single?(peerGroup===st[station][4]?.07:.10):wide?.12:.16,single&&!on?thickness*.67:thickness,co,origin>=0?(st[a][4]===origin?.32:.04):on?1:chosen?.07:single?Math.max(.085,Math.min(.6,3.5/Math.sqrt(shown.length))):incident?.92:src>=0?.1:wide?.27:.49,'link',[a,b],val,arrow)
 }
 const selected=new Set(area),cand=new Set(neighbors.map(x=>x.i))
 const layer=i=>i===station||chosen?.includes(i)||i===neighbor||(isMap&&i===hovered)?2:near&&cand.has(i)?1:0
 const view=all.filter(i=>points[i]).sort((a,b)=>layer(a)-layer(b)||(isMap?Math.abs(metricValue(a))-Math.abs(metricValue(b)):0))
 // Hover changes emphasis only. Recompute the scale from visible, filtered stations.
 let mapMax=0
 if(isMap)for(const i of view){
  const [x,y]=points[i]
  if(x<0||x>w||y<0||y>h)continue
  if(edge?!edge.includes(i):near?!cand.has(i)&&i!==station:
    station>=0?i!==station&&!related.has(i):
    (selected.size&&!selected.has(i))||(group>=0&&st[i][4]!==group)||(screening&&!summary[i].candidate))continue
  mapMax=Math.max(mapMax,Math.abs(metricValue(i)))
 }
 for(let i of view){
 let [x,y]=points[i];if(x<0||x>w||y<0||y>h)continue
 let z=summary[i],marked=chosen?.includes(i)||i===station||i===neighbor,high=i===hovered,ok=(!selected.size||selected.has(i))&&(isMap&&group>=0&&station<0&&!near?st[i][4]===group:true)
 if(near)ok=cand.has(i)||i===station
 else if(screening)ok=ok&&z.candidate
 if(chosen)ok=chosen.includes(i)
 else if(!near&&src>=0)ok=ok&&(related.has(i)||i===src)
 if(!isMap&&station<0&&!focusCandidate(i))ok=false
 const co=isMap?valueColor(mapKey(),metricValue(i),mapMax):near||screening?(z.net>0?'#34765b':z.net<0?'#bd6551':'#b6b3aa'):pal[st[i][4]]
 let r=near?3.6+6*intensity(z.net,mapMax):isMap?metricRadius(i,mapMax,detail):wide?1.54:single?stationDisks[st[i][4]].size:station>=0?5:3.3
 r=Math.min(13,r*Math.pow(zoom,.27))
 if(marked)r=7.3
 if(high||marked){
  circle(c,x,y,r+4,'#34765b')
  circle(c,x,y,r+2.1,'#fdfbf9')
 }
 const alpha=isMap
  ? (marked||high ? 1 : !ok ? .11 : near ? .86 : mapOpacity)
  : origin>=0?(st[i][4]===origin?.95:linked(st[i][4])?.48:.06):(marked||high||ok ? .97 : .13)
 circle(c,x,y,r,co,alpha)
 if(isMap){c.strokeStyle='#fffefac9';c.lineWidth=.45+.35*detail;c.stroke()}
 if(!near||cand.has(i)||i===station)picks.push({type:'node',i,x,y,r})
 }
 if(single||satellites.length)labelStationDisks(c)
 for(const t of hubs){
  const {x,y,i}=t,focus=i===origin,peer=linked(i),dim=origin>=0&&!focus&&!peer
  const r=focus?17:14
  if(focus||peer){
   circle(c,x,y,r+5,focus?'#130f08':pal[i])
   circle(c,x,y,r+3,'#fdfbf9')
  }
  circle(c,x,y,r,pal[i],dim?.19:1)
  txt(c,x,y,tag(i),'#fff',14,'center',800)
  if(!dim){
   c.font='600 13px Outfit,"Segoe UI","Source Han Sans SC","Microsoft YaHei",sans-serif'
   c.textAlign='center';c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#fdfbf9'
   c.strokeText(regions[i],x,y+r+14)
   txt(c,x,y+r+14,regions[i],focus?'#130f08':pal[i],13,'center',600)
  }
 }
 document.querySelectorAll('.groups button').forEach((button,i)=>{
  button.classList.toggle('origin',origin===i)
  button.classList.toggle('linked',linked(i))
  button.classList.toggle('unlinked',origin>=0&&i!==origin&&!linked(i))
 })
 if(chosen&&(!highlight||edge)){
 const [a,b]=chosen,p=points[a],u=points[b]
 if(p&&u){
 let up=p[1]<=u[1]?-1:1
 boxText(c,p[0],p[1]+up*29,'起 · '+label(a))
 boxText(c,u[0],u[1]-up*29,'终 · '+label(b))
 const ph=paths.find(t=>t.type==='link'&&t.ids[0]===a&&t.ids[1]===b)
 if(ph)boxText(c,ph.path[6][0]+(Math.abs(p[0]-u[0])<64?51:0),ph.path[6][1]-23,fmt(weight(a,b))+' 次','#130f08','#a6d7a0')
 }
 }else if(!single&&station>=0&&points[station]){
 let [x,y]=points[station];boxText(c,x,y-29,label(station))
 if(near&&neighbor>=0)boxText(c,points[neighbor][0],points[neighbor][1]+(points[neighbor][1]<y-35?-28:30),label(neighbor))
 }
 
 $('title').textContent=single&&!edge&&group>=0?tag(group)+' · '+describe():near?'反向邻站 · '+neighbors.length+' 站':edge?'已锁定起终站':pair?groupName(pair[0])+' → '+groupName(pair[1]):wide?(isMap?'站点'+metricLabels[mapKey()]:'8 个流动站群'):describe()
 $('subtitle').textContent=tdesc(data.q)
 $('legend').textContent=isMap?(near?'虚线表示调度复核方向，非骑行轨迹':metricNotes[mapKey()]):screening?'绿色净流入　红色净流出':single?(direction==='out'?'本站流出':'流入本站')+(group>=0?' · 本群 '+stationDisks[group].count+' 站 · 外圈数字为关联站数':' · 数字为关联站数 · 空圈无入选路线'):wide?'悬停字母查看相连站群 · 点击展开群内站点' : '节点为站点　箭头表示骑行方向　线宽表示次数'
 $('edgeScale').textContent=near?'按实际借还时间统计':shown.length?'图层 '+shown.length+' 条 · 覆盖'+(wide?'群内':'所选')+'骑行 '+pct(covered,active.sum):isMap?'按实际借还时间统计':'当前范围无异站联系'
 c.globalAlpha=1
}
function focusCandidate(i){return !!(data.inc[i]+data.out[i])}
let timer=0
function drawSoon(){cancelAnimationFrame(timer);timer=requestAnimationFrame(draw)}

function selectedHour(k){
 let h=k%24,a=h*60,b=a+60,u=data.q
 if(u.continuous){
 for(let d=u.from;d<=u.to;d++)if((d+3)%7===(k/24|0)&&(d!==u.from||b>u.lo)&&(d!==u.to||a<u.hi))return true
 return false
 }
 return u.days[k/24|0]&&(u.lo<u.hi?(b>u.lo&&a<u.hi):(b>u.lo||a<u.hi))
}
// Hourly departures and the net balance use the same station × weekday × hour index.
function slotAmount(key,index,net){
 if(key==='net')return net
 const out=hourly[index]
 return key==='out'?out:key==='inc'?out+net:2*out+net
}
function paintWeek(c,w,h,ids,coarse,freq,selectedHour,large=false,key='net'){
 const left=large?58:17,cols=(w-left-1)/24,step=(h-(large?34:16))/7
 const z=Array.from({length:168},(_,k)=>freq[k/24|0]?ids.reduce((s,i)=>s+slotAmount(key,i*168+k,coarse[i*168+k]),0)/freq[k/24|0]:0)
 const max=Math.max(0,...z.map((v,k)=>selectedHour(k)?Math.abs(v):0))
 for(let k=0;k<168;k++){
 let j=k/24|0,x=k%24
 if(x===0)txt(c,large?22:4,j*step+step/2,(large?'周':'')+days[j],'#554f46',large?14:12)
 c.globalAlpha=(.15+.85*intensity(z[k],max))*(selectedHour(k)?1:.45)
 c.fillStyle=valueColor(key,z[k],max);c.fillRect(left+cols*x,j*step,cols-(large?2:1),step-(large?3:1))
 }
 for(let k of (large?[0,3,6,9,12,15,18,21,23]:[0,6,12,18,23]))txt(c,left+(k+.45)*cols,h-(large?15:6),pad(k),'#554f46',large?13:12)
 return {left,cols,step,z}
}
function timeline(el,values,L,R,n,labels,shade){
 const [c,w,h]=setup(el)
 paintTimeline(c,w,h,values,L,R,n,labels)
}
function paintTimeline(c,w,h,values,L,R,n,labels,max=Math.max(1,...values),large=false){
 const dx=(w-12)/n,H=h-25
 for(let j=0;j<values.length;j++){
 let l=j*n/values.length,r=(j+1)*n/values.length
 let bar=(H-7)*values[j]/max
 const inRange=L<R?l<R&&r>L:r>L||l<R
 c.fillStyle=inRange?'#34765b':'#e5e1d8'
 c.globalAlpha=inRange ? .24+.76*values[j]/max : 1
 c.fillRect(6+l*dx,H-bar,Math.max(1,w/values.length-1),bar)
 }
 c.globalAlpha=1
 c.fillStyle='#7dc89918';if(L<=R)c.fillRect(6+L*dx,2,(R-L)*dx,H-2)
 else{c.fillRect(6,2,R*dx,H-2);c.fillRect(6+L*dx,2,(n-L)*dx,H-2)}
 if(!large)for(let j of [L,R]){
 let x=6+dx*j;line(c,x,2,x,H,1.4,'#34765b');c.fillStyle='#34765b';c.beginPath();c.roundRect(x-4,H/2-8,8,18,3);c.fill();line(c,x,H/2-3,x,H/2+4,1,'white')
 }
 for(let [m,l] of labels)txt(c,Math.max(10,Math.min(w-11,6+m*dx)),h-10,l,'#554f46',13)
}
function drawTimes(){
 const ts=timeData()
 if(!drawAnalysis(ts))return
 if(!$('calendar').hidden)timeline($('calendar'),ts.daily,q.from,q.to+1,304,[0,31,59,90,120,151,181,212,243,273,304].slice(0,10).map((a,i)=>[a+14,(i+1)+' 月']))
 if(!$('hours').hidden)timeline($('hours'),ts.axis,q.lo,q.hi,1440,Array.from({length:9},(_,k)=>[k*180,pad(k*3)]))
}
function pick(x,y){
 if(grid?.hit)return grid.hit(x,y)
 if(grid){
 let {x0,y0,W,H,step,cols,rows}=grid
 if(x>=x0&&x<x0+W&&y>=y0&&y<y0+H){
  const row=Math.floor((y-y0)/step),u=Math.floor((x-x0)/cols)
  return {type:'cell',u,ids:rows[row],value:grid.cells[row*168+u]}
 }
 return null
 }
 for(const p of satellites)if(Math.hypot(p.x-x,p.y-y)<=p.r)return p
 for(let p of hubs)if(Math.hypot(p.x-x,p.y-y)<14)return p
 let best=null,mind=Infinity
 for(let p of picks){
 if(edge&&!edge.includes(p.i))continue
 let d=Math.hypot(x-p.x,y-p.y);if(d<=p.r+3&&d<mind){best=p;mind=d}
 }
 if(best)return best
 mind=7
 for(let p of paths){
 if(edge&&(p.type!=='link'||p.ids[0]!==edge[0]||p.ids[1]!==edge[1]))continue
 for(let k=1;k<p.path.length;k++){
 let [a,b]=p.path[k-1],[u,v]=p.path[k],l=u-a,t=v-b,r=Math.min(1,Math.max(0,((x-a)*l+(y-b)*t)/(l*l+t*t||1)))
 let d=Math.hypot(x-a-l*r,y-b-t*r)
 if(d<Math.max(p.width*.5+1,4)&&d<mind){mind=d;best=p}
 }}
 return best
}
function tip(t){
 if(t.type==='rh')return t.text
 if(t.type==='cell'){
 const j=Math.floor(t.u/24),v=t.value
 const detail=Number.isFinite(v)?'每站日均'+metricLabels[grid.key]+' '+(grid.key==='net'&&v>0?'+':'')+v.toFixed(2)+' 次':data.freq[j]?'无入选站点':'没有对应日期'
 return [...new Set(t.ids.map(i=>groupName(st[i][4])))].join(' / ')+' · '+(t.ids.length===1?name(t.ids[0]):t.ids.length+' 站')+' · 周'+days[j]+' '+pad(t.u%24)+' 时<br>'+detail
 }
 if(t.type==='node'){
 let i=t.i,v=summary[i]
 return '<b>'+name(i)+'</b> · '+esc(st[i][0])+(mode==='map'?'<br>借还总量 '+fmt(data.out[i]+data.inc[i])+' 次':'')+'<br>'+groupName(st[i][4])+ (mode==='net'?'':'　／　'+districts[st[i][7]])+'<br>实际借车 '+fmt(data.out[i])+'　还车 '+fmt(data.inc[i])+'<br>净值 <b class="'+color(v.net)+'">'+sgn(v.net)+'</b> 次'+(near?'　直线 '+Math.round(distance(station,i))+' 米':'')
 }
 if(t.type==='group'){
  const g=t.i,peers=groups.map((_,j)=>({j,v:j===g?0:dirNet[g][j]+dirNet[j][g]})).filter(r=>r.v).sort((a,b)=>b.v-a.v)
  return '<b>'+groupName(g)+' · '+groups[g].length+' 站</b>　·　点击展开群内站点'+
   '<br>群内异站骑行 '+fmt(totals[g])+' 次　·　与 '+peers.length+' 个站群相连'+
   (peers.length?'，双向合计 '+fmt(peers.reduce((sum,r)=>sum+r.v,0))+' 次　·　联系最多　'+groupName(peers[0].j)+' · '+fmt(peers[0].v)+' 次':'')
 }
 let [a,b]=t.ids
 if(t.type==='bridge')return groupName(a)+' → '+groupName(b)+'　'+fmt(dirNet[a][b])+' 次<br>站群 '+tag(b)+' → '+tag(a)+'　'+fmt(dirNet[b][a])+' 次<br>点击查看站间联系'
 return '<b>'+name(a)+' → '+name(b)+'</b><br>'+fmt(weight(a,b))+' 次 · 反向 '+fmt(weight(b,a))+' 次<br>点击锁定起终点'
}

function drawPair(){
 let el=$('dailyPair'),[c,w,h]=setup(el),ds=data.days,L=32,dx=(w-L)/Math.max(1,ds.length)
 paintPair(c,w,h,ds,[station,neighbor],(i,j)=>data.end[ds[j]*N+i]-data.beg[ds[j]*N+i])
 el.onpointermove=e=>{
 let j=Math.floor((e.offsetX-L)/dx);if(j<0||j>=ds.length)return
 let d=ds[j],v=i=>sgn(data.end[d*N+i]-data.beg[d*N+i])
 el.title=ymd(d)+'  本站 '+v(station)+'  邻站 '+v(neighbor)
 }
}

function paintPair(c,w,h,ds,ids,value,labels=['本站','邻站'],L=32){
 const dx=(w-L)/Math.max(1,ds.length),row=(h-14)/2
 if(!ds.length){txt(c,w/2,22,'无可用日期');return}
 const max=Math.max(0,...ids.flatMap(i=>Array.from(ds,(_,j)=>Math.abs(value(i,j)))))
 for(let [k,i] of ids.entries()){
 c.font='500 13px Outfit,"Segoe UI","Source Han Sans SC",sans-serif'
 c.textAlign='left';c.textBaseline='middle';c.fillStyle='#554f46';c.globalAlpha=1
 c.fillText(labels[k],1,k*row+row/2,L-5)
 ds.forEach((d,j)=>{
 let v=value(i,j)
 c.fillStyle=valueColor('net',v,max)
 c.fillRect(L+dx*j,k*row,dx>5?dx-1:dx+.1,row-4)
 })
 }
 txt(c,L,h-6,ymd(ds[0]).slice(5),'#554f46',10,'left')
 txt(c,w-2,h-6,ymd(ds.at(-1)).slice(5),'#554f46',10,'right')
}
