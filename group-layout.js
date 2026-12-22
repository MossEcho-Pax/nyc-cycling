'use strict'
// Only the expanded network uses these positions. Coordinates are fractions
// of its drawable area before pan/zoom, independent of the geographic map.
const groupLayouts=new Map()
const canArrange=()=>mode==='net'&&group>=0&&station<0&&!edge&&!pair&&!area.length
// Same center and radius as the original expanded group. Leave room for
// the station marker and its hover outline inside the dashed circumference.
function groupDisk(w,h){
 const r=Math.min((w-94)*.45,(h-88)*.455,(w/2-176)/1.06)
 return {cx:w/2,cy:48+(h-88)*.49,r,limit:r*1.06-9}
}

function placeGroup(disk,map){
 const layout=groupLayouts.get(group)
 if(!canArrange()||!layout)return
 const {x,y,r}=disk,limit=Math.max(1,r-9)
 for(const [i,[u,v]] of layout){
  const target=map(x+u*limit,y+v*limit)
  const t=networkMotion?Math.min(1,networkMotion.elapsed/.65):1
  points[i]=target.map((value,j)=>points[i][j]*(1-t)+value*t)
 }
}

function dragNode(p,x,y){
 const w=C.clientWidth,h=C.clientHeight,{cx,cy,limit}=groupDisk(w,h)
 // Invert the viewport transform, keeping the initial grab offset.
 const u=(w/2+(x-p.dx-w/2-tx)/zoom-cx)/limit
 const v=(h/2+(y-p.dy-h/2-ty)/zoom-cy)/limit
 if(!groupLayouts.has(group))groupLayouts.set(group,new Map())
 const norm=Math.max(1,Math.hypot(u,v))
 groupLayouts.get(group).set(p.node,[u/norm,v/norm])
 hot={type:'node',i:p.node}
 C.style.cursor='grabbing'
 drawSoon()
}

// Relax the displayed routes only. The original positions seed a deterministic
// layout; disconnected stations still occupy space and remain selectable.
function arrangeGroup(){
 if(!canArrange())return
 const {limit:R}=groupDisk(C.clientWidth,C.clientHeight)
 const ids=groups[group],n=ids.length,index=new Map(ids.map((id,i)=>[id,i]))
 const x=new Float64Array(n),y=new Float64Array(n),dx=new Float64Array(n),dy=new Float64Array(n)
 const spacing=Math.min(95,R*Math.sqrt(Math.PI/n)),gap=Math.min(23,spacing*.78)
 const max=Math.max(1,...active.visible.map(e=>e[2]))
 const links=active.visible.map(([a,b,v])=>[index.get(a),index.get(b),.10+.14*Math.sqrt(v/max)])
 for(let i=0;i<n;i++){
  const row=st[ids[i]]
  x[i]=R*row[5]/1100+Math.cos(i)
  y[i]=R*row[6]/1100+Math.sin(i)
 }
 for(let step=0;step<116;step++){
  const limit=spacing*(.32*(1-step/116)+.013)
  for(let i=0;i<n;i++){
   const distance=Math.sqrt(x[i]*x[i]+y[i]*y[i])||1
   const inward=.006+.35*Math.max(0,1-(R-spacing*.55)/distance)
   dx[i]=-x[i]*inward;dy[i]=-y[i]*inward
  }
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
   const a=x[i]-x[j],b=y[i]-y[j],d2=a*a+b*b+.01
   if(d2>36*spacing*spacing)continue
   const repulsion=.042*(spacing*spacing/d2-1/36)
   dx[i]+=a*repulsion;dx[j]-=a*repulsion
   dy[i]+=b*repulsion;dy[j]-=b*repulsion
  }
  for(const [i,j,strength] of links){
   const a=x[i]-x[j],b=y[i]-y[j]
   const pull=strength*Math.max(0,1-spacing/Math.sqrt(a*a+b*b+.01))
   dx[i]-=a*pull;dx[j]+=a*pull
   dy[i]-=b*pull;dy[j]+=b*pull
  }
  for(let i=0;i<n;i++){
   const scale=Math.min(1,limit/Math.sqrt(dx[i]**2+dy[i]**2+.01))
   x[i]+=dx[i]*scale
   y[i]+=dy[i]*scale
   project(i)
  }
 }
 // Project after each relaxation and collision pass. Never stretch the axes.
 function project(i){
  const d2=x[i]*x[i]+y[i]*y[i]
  if(d2>R*R){const k=R/Math.sqrt(d2);x[i]*=k;y[i]*=k}
 }
 for(let pass=0;pass<32;pass++){
  let moved=false
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
   let a=x[i]-x[j],b=y[i]-y[j]
   if(a*a+b*b>=gap*gap)continue
   if(!a&&!b){a=Math.cos(i);b=Math.sin(i)}
   const push=.51*(gap/Math.sqrt(a*a+b*b)-1)
   x[i]+=a*push;x[j]-=a*push
   y[i]+=b*push;y[j]-=b*push
   moved=true
  }
  for(let i=0;i<n;i++)project(i)
  if(!moved)break
 }
 const extent=Math.max(1,...ids.map((_,i)=>Math.hypot(x[i],y[i])))
 const radius=Math.min(R,extent/(n<10?.74:.99))
 groupLayouts.set(group,new Map(ids.map((id,i)=>[id,[x[i]/radius,y[i]/radius]])))

}

// Expanded and station views share a single world-space set of disks.
const overviewRadii=[.155,.111,.17,.119,.17,.185,.166,.051]
let displayedDisks=[],networkMotion=null,networkFocus=-1,networkSize='',motionFrame=0
const reduceNetworkMotion=matchMedia('(prefers-reduced-motion: reduce)')
function overviewDisks(w,h){
 const W=w-94,H=h-88,unit=Math.min(W/1.54,H)*1.06
 return centers.map(([x,y],g)=>({x:47+W*x,y:48+H*y,r:overviewRadii[g]*unit}))
}
function focusedDisks(w,h,g){
 const base=overviewDisks(w,h)
 if(g<0)return base
 const disk=groupDisk(w,h),result=[],main=base[g]
 result[g]={x:disk.cx,y:disk.cy,r:disk.r*1.06}
 // Keep the left/right order of the original centers, sharing the available
 // perimeter when a group near an edge would otherwise displace all seven to one side.
 const others=base.map((p,i)=>({...p,i})).filter(p=>p.i!==g).sort((a,b)=>a.x-b.x)
 // Avoid sending the middle column through the incoming disk from either corner.
 const split=g===7?2:Math.max(3,Math.min(4,others.filter(p=>p.x<main.x).length))
 if(g===6)[others[3],others[4]]=[others[4],others[3]]
 for(const [side,list] of [[-1,others.slice(0,split)],[1,others.slice(split)]]){
  list.sort((a,b)=>a.y-b.y)
  const top=side<0?68:38,bottom=side<0?h-43:h-96
  const step=(bottom-top)/list.length
  list.forEach((p,j)=>{
   const y=top+(j+.5)*step-8
   const offset=Math.min(1,Math.abs(y-disk.cy)/(h*.42))
   const inset=Math.min(w*.16,116+offset*offset*64)
   const r=Math.min(step*.5-13,p.r*.72,Math.min(w,h)*.088)
   result[p.i]={x:side<0?inset:w-inset,y,r:Math.max(13,r)}
  })
 }
 return result
}
// Resolve temporary contacts while the large disk crosses the overview.
// The focused disk carries more inertia, so its neighbors move away first.
function separateDisks(disks,g,w,h,passes=16){
 for(let pass=0;pass<passes;pass++){
  for(let i=0;i<8;i++){
   const a=disks[i]
   for(let j=0;j<i;j++){
    const b=disks[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||.001
    const push=(a.r+b.r+4-d)/d
    if(push<=0)continue
    const share=i===g?.04:j===g?.96:.5
    a.x+=dx*push*share;a.y+=dy*push*share
    b.x-=dx*push*(1-share);b.y-=dy*push*(1-share)
   }
  }
  for(const a of disks){
   a.x=Math.max(a.r+6,Math.min(w-a.r-6,a.x))
   a.y=Math.max(a.r+5,Math.min(h-a.r-38,a.y))
  }
 }
}
// Treat neighboring samples as connected by springs. A contact then bends
// the whole trajectory instead of flipping the contact normal in one frame.
function planDisks(from,to,heavy,w,h){
 const path=Array.from({length:33},(_,k)=>to.map((b,i)=>{
  const a=from[i],t=k/32
  const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,r:a.r+(b.r-a.r)*t}
  if(i===heavy)return p
  const h0=from[heavy],h1=to[heavy]
  const ax=a.x-h0.x,ay=a.y-h0.y,bx=b.x-h1.x,by=b.y-h1.y
  const angle=Math.atan2(ay,ax)+t*Math.atan2(ax*by-ay*bx,ax*bx+ay*by)
  const clearance=h0.r+(h1.r-h0.r)*t+p.r+6
  const distance=Math.hypot(ax*(1-t)+bx*t,ay*(1-t)+by*t)
  if(distance<clearance){
   p.x=h0.x+(h1.x-h0.x)*t+Math.cos(angle)*clearance
   p.y=h0.y+(h1.y-h0.y)*t+Math.sin(angle)*clearance
  }
  return p
 }))
 for(let pass=0;pass<64;pass++){
  for(let k=1;k<32;k++){
   const j=pass%2?k:32-k
   for(let i=0;i<8;i++){
    const p=path[j][i],a=path[j-1][i],b=path[j+1][i]
    p.x=(a.x+b.x)*.5;p.y=(a.y+b.y)*.5
   }
   separateDisks(path[j],heavy,w,h,1)
  }
 }
 return path
}
// Each peripheral position is a slot. Reassign just the two participants,
// keeping the other six circles fixed even when the viewport is resized.
let slotRoot=-1,slots=[]
function swapDisks(m,t,w,h){
 const {target,previous,heavy,from}=m
 const u=Math.min(1,t/.82),v=u*u*(3-2*u)
 const arc=Math.sin(Math.PI*v)
 const sign=from[heavy].y<from[previous].y?-1:1
 const out=target.slice()
 for(const i of [previous,heavy]){
  const a=from[i],b=target[i]
  const narrow=Math.max(0,Math.min(1,(h/w-.78)*3))
  const lateral=v+(i===heavy?1:-1)*.21*arc*narrow
  const x=a.x+(b.x-a.x)*lateral
  const y=a.y+(b.y-a.y)*v+(i===previous?sign:-sign)*arc*Math.min(h*.197,from[previous].r*.54)
  // Give the two disks clearance as they pass on opposite arcs.
  let r=(a.r+(b.r-a.r)*v)*(1-.34*arc*arc)
  if(t>.82)r*=1+.028*Math.sin((t-.82)*Math.PI/.09)*(1-t)/.18
  r=Math.min(r,x-5,w-x-5,y-5,h-y-38)
  for(let j=0;j<8;j++)if(j!==previous&&j!==heavy){
   const p=target[j]
   r=Math.min(r,Math.hypot(x-p.x,y-p.y)-p.r-3)
  }
  out[i]={x,y,r:Math.max(2,r)}
 }
 const a=out[previous],b=out[heavy]
 const scale=Math.min(1,(Math.hypot(a.x-b.x,a.y-b.y)-4)/(a.r+b.r))
 a.r*=scale;b.r*=scale
 return out
}
function resetDiskMotion(){
 cancelAnimationFrame(motionFrame)
 networkMotion=null;displayedDisks=[];networkFocus=slotRoot=-1
}
function currentDisks(w,h){
 const next=group>=0&&!pair&&!area.length?group:-1
 const size=w+'x'+h
 if(size!==networkSize||!displayedDisks.length||next!==networkFocus){
  const swap=networkFocus>=0&&next>=0&&next!==networkFocus
  if(swap){
   const slot=slots[next]
   slots[next]=slots[networkFocus];slots[networkFocus]=slot
  }else if(next!==networkFocus||!slots.length){
   slotRoot=next;slots=centers.map((_,i)=>i)
  }
  const base=focusedDisks(w,h,slotRoot),target=slots.map(i=>base[i])
  if(size===networkSize&&displayedDisks.length&&!reduceNetworkMotion.matches){
   const heavy=next<0?networkFocus:next
   const path=swap?null:planDisks(displayedDisks,target,heavy,w,h)
   networkMotion={path,from:displayedDisks,target,start:performance.now(),elapsed:0,heavy,previous:networkFocus}
  }else{displayedDisks=target;networkMotion=null}
  networkSize=size;networkFocus=next
 }
 const m=networkMotion
 if(!m)return displayedDisks
 const t=m.elapsed=Math.min(1,(performance.now()-m.start)/(m.path?790:640))
 if(t===1||reduceNetworkMotion.matches){
  displayedDisks=m.target;networkMotion=null
  return displayedDisks
 }
 if(!m.path)displayedDisks=swapDisks(m,t,w,h)
 else{
  const u=Math.min(1,t/.68),phase=32*u*u*(3-2*u)
  const k=Math.min(31,Math.floor(phase)),f=phase-k
  const bounce=t<=.68?0:Math.sin((t-.68)*Math.PI/.16)*Math.pow((1-t)/.32,2)*.072
  displayedDisks=m.target.map((end,i)=>{
   const a=m.path[k][i],b=m.path[k+1][i],start=m.from[i]
   const value=key=>a[key]+(b[key]-a[key])*f+(end[key]-start[key])*bounce
   return {x:value('x'),y:value('y'),r:Math.max(12,value('r'))}
  })
  separateDisks(displayedDisks,m.heavy,w,h)
 }
 cancelAnimationFrame(motionFrame)
 motionFrame=requestAnimationFrame(()=>{if(!reading&&mode==='net')draw()})
 return displayedDisks
}
