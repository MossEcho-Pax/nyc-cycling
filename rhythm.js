'use strict'
const rt=RHYTHM.types, rnames=['早间集中流入','早出晚入','傍晚双向活跃','早晚均偏流入']
const rcolors=['#34765b','#af5743','#96703b','#52788a']
const decoded=new Map(), pending=new Set()
let rhythmBy='group',rhythmDrag=null,rhythmOrigin=null
let rhTrail=[],rhLevel=null,rhHover=null
const groupOf=i=>st[i][4]
const rhCategory=(i,by)=>by==='group'?groupOf(i):rt[i]
const categoryName=(by,id)=>by==='group'?groupName(id):rnames[id]
const categoryColor=(by,id)=>by==='group'?pal[id]:rcolors[id]
function rhSnapshot(){
 return {group,area,by:rhythmBy,level:rhLevel,zoom,ty,side:$('side').scrollTop}
}
function rhythmClear(){rhTrail=[];rhLevel=null;rhHover=null;rhythmDrag=null;rhythmOrigin=null}
function rhScope(){
 return scope().filter(i=>!screening||summary[i].candidate)
}
function matchesSet(i,g,t){return (g<0||groupOf(i)===g)&&(t<0||rt[i]===t)}
function openSet(g,t){
 const ids=rhScope().filter(i=>matchesSet(i,g,t))
 if(!ids.length)return
 rhTrail.push(rhSnapshot())
 rhLevel={g,t}
 group=g>=0&&g<8&&groups[g].length===ids.length?g:-1
 area=group>=0?[]:ids
 rhHover=null;resetView();refresh(true)
 if(!reduceNetworkMotion.matches)C.animate([{opacity:.55},{opacity:1}],{duration:300})
}
function levelTitle(){
 if(!rhLevel)return describe()
 const {g,t}=rhLevel
 return [g>=0?groupName(g):'',t>=0?rnames[t]:''].filter(Boolean).join(' × ')
}
function partitions(ids,by){
 const map=new Map()
 for(const i of ids){
  const id=rhCategory(i,by)
  if(!map.has(id))map.set(id,{id,title:categoryName(by,id),ids:[]})
  map.get(id).ids.push(i)
 }
 return [...map.values()].sort((a,b)=>a.id-b.id)
}
function setAttrs(g,t,caption){
 return ' data-set="'+g+','+t+'" tabindex="0" role="button" aria-label="'+esc(caption)+'"'
}
function parallelSets(ids){
 const left=partitions(ids,'group'),right=partitions(ids,'type')
 const height=282,unit=(height-12*(Math.max(left.length,right.length)-1))/ids.length
 // Shared unit on both axes; tiny nodes get larger label targets, not inflated ribbons.
 function place(rows){
  let y=12,prev=-20
  const gap=(height-unit*ids.length)/Math.max(1,rows.length-1)
  for(const r of rows){
   r.y=r.next=y;r.h=unit*r.ids.length
   r.label=Math.max(prev+21,y+r.h/2)
   prev=r.label;y+=r.h+gap
  }
  let limit=292
  for(const r of [...rows].reverse()){r.label=Math.min(limit,r.label);limit=r.label-21}
 }
 place(left);place(right)
 const links=[]
 for(const a of left)for(const b of right){
  const count=a.ids.filter(i=>rt[i]===b.id).length
  if(!count)continue
  const thick=count*unit,y=a.next+thick/2,z=b.next+thick/2
  a.next+=thick;b.next+=thick
  const cap=a.title+' × '+b.title+' · '+count+' 站'
  const a0=y-thick/2,b0=z-thick/2,a1=y+thick/2,b1=z+thick/2
  const shape='M86 '+a0+' C147 '+a0+' 155 '+b0+' 216 '+b0+' V'+b1+' C155 '+b1+' 147 '+a1+' 86 '+a1+' Z'
  links.push({thick,html:'<g class="setLink"'+setAttrs(a.id,b.id,cap)+'><path d="'+shape+'" fill="'+pal[a.id]+'"/></g>'})
 }
 function nodes(rows,isLeft){
  return rows.map(r=>{
   const g=isLeft?r.id:-1,t=isLeft?-1:r.id,x=isLeft?79:216,tx=isLeft?72:230,col=isLeft?pal[g]:rcolors[t]
   const title=isLeft?(tag(g)+' '+regions[g]):r.title
   const caption=r.title+' · '+fmt(r.ids.length)+' 站'
   return '<g class="setNode"'+setAttrs(g,t,caption)+'><rect x="'+x+'" y="'+r.y+'" width="7" height="'+Math.max(.55,r.h)+'" fill="'+col+'"/><line x1="'+(isLeft?79:223)+'" y1="'+(r.y+r.h/2)+'" x2="'+(isLeft?74:228)+'" y2="'+r.label+'" stroke="'+col+'"/><rect x="'+(isLeft?0:216)+'" y="'+(r.label-10)+'" width="'+(isLeft?86:104)+'" height="20" fill="transparent"/><text x="'+tx+'" y="'+(r.label+4)+'" text-anchor="'+(isLeft?'end':'start')+'" font-size="'+(title.length>7?11.5:13)+'">'+title+'</text></g>'
  }).join('')
 }
 return '<div class="split"><h3>站群与节律类型</h3><small>'+fmt(ids.length)+' 站</small></div><div class="setHead"><span>流动站群</span><span>节律类型</span></div><svg class="setPlot" viewBox="-12 0 350 306" aria-label="流动站群与节律类型的站点对应关系">'+links.sort((a,b)=>a.thick-b.thick).map(r=>r.html).join('')+nodes(left,true)+nodes(right,false)+'</svg><div id="setRead">连线越宽，共同站点越多。点击连线查看这些站点。</div>'
}
function composition(ids){
 const {g,t}=rhLevel
 const by=g<0?'group':'type'
 const rows=partitions(ids,by).sort((a,b)=>b.ids.length-a.ids.length)
 const both=g>=0&&t>=0
 return '<h3>'+esc(levelTitle())+'</h3><div class="split"><small>'+fmt(ids.length)+' 站</small><button id="rhMap">地图定位</button></div>'+
 (both?'<p>已筛选同时属于这两类的站点。</p>':'<h3>'+(g<0?'流动站群':'节律类型')+'构成</h3>'+rows.map(r=>{
  const f=r.ids.length/ids.length,title=r.title+' · '+r.ids.length+' 站'
  return '<button class="setBar"'+setAttrs(g<0?r.id:g,t<0?r.id:t,title)+'><span>'+r.title+'</span><span>'+fmt(r.ids.length)+' 站　'+pct(r.ids.length,ids.length)+'</span><i><b style="width:'+100*f+'%;background:'+categoryColor(by,r.id)+'"></b></i></button>'
 }).join('')+'<div id="setRead">点击条形，筛选同时属于两类的站点。</div>')
}
function rhythmPanel(){
 if(station>=0){
  prepareStation(station)
  return '<div class="rhSide"><small>'+groupName(groupOf(station))+'　/　'+rnames[rt[station]]+'</small><h2>'+name(station)+'</h2><div class="row">'+btn('地图定位','locate')+'<button id="rhNetwork">流动网络</button></div>'+dayStats(station)+'</div>'
 }
 const ids=rhScope()
 if(!ids.length)return '<p>当前范围没有符合条件的站点。</p>'
 return '<div class="rhSide">'+(rhLevel?composition(ids):parallelSets(ids))+stationRanks(ids)+'</div>'
}
$('rhGrouping').onclick=e=>{
 const by=e.target.dataset.by
 if(!by||rhythmBy===by)return
 rhythmBy=by;rhHover=null;resetView();refresh(true)
}
$('rhBack').onclick=()=>{
 const prev=station>=0?rhythmOrigin:rhTrail.pop()
 if(!prev){clearSelection();refresh(true);return}
 if(station>=0)rhTrail=prev.trail
 station=-1;stationGroupOnly=false;rhythmOrigin=null;rhHover=null
 group=prev.group;area=prev.area;rhLevel=prev.level;rhythmBy=prev.by
 resetView();zoom=prev.zoom;ty=prev.ty;refresh(true);$('side').scrollTop=prev.side
}
function setHighlight(target){
 if(mode!=='grid'||station>=0)return
 rhHover=target?target.dataset.set.split(',').map(Number):null
 const read=$('setRead')
 if(read){
  read.dataset.help??=read.textContent
  if(target){
   const [g,t]=rhHover,ids=rhScope(),count=ids.filter(i=>matchesSet(i,g,t)).length
   const den=g>=0&&t>=0&&!rhLevel?ids.filter(i=>matchesSet(i,g,-1)).length:ids.length
   read.textContent=target.getAttribute('aria-label')+' · '+(g>=0&&t>=0&&!rhLevel?'占该群 ':'占当前范围 ')+pct(count,den)
  }else read.textContent=read.dataset.help
 }
 drawSoon()
}
function lightSets(pair){
 for(const el of $('side').querySelectorAll('[data-set]')){
  const [a,b]=el.dataset.set.split(',').map(Number)
  let related=!pair||(a<0||pair[0]<0||a===pair[0])&&(b<0||pair[1]<0||b===pair[1])
  const label=el.querySelector('text')
  if(label){
   label.dataset.title??=label.textContent
   let caption=label.dataset.title
   if(pair&&((a<0&&pair[1]<0)||(b<0&&pair[0]<0))){
    const selected=rhScope().filter(i=>matchesSet(i,...pair)),n=selected.filter(i=>matchesSet(i,a,b)).length
    related=n>0
    if(related)caption=(a<0?label.dataset.title.split(' ')[0]:tag(a))+' '+(Math.round(100*n/selected.length)||'<1')+'%'
   }
   if(caption!==label.textContent)label.textContent=caption
   if(el.lastRead!==caption){
    el.lastRead=caption
    const available=a<0?104:81
    label.removeAttribute('textLength')
    if(label.getComputedTextLength()>available){
     label.setAttribute('lengthAdjust','spacingAndGlyphs');label.setAttribute('textLength',available)
    }
   }
  }
  el.classList.toggle('dimSet',!related)
  el.classList.toggle('litSet',!!pair&&related&&a>=0&&b>=0)
 }
}
$('side').addEventListener('click',e=>{
 if(mode!=='grid')return
 const el=e.target.closest('[data-set]')
 if(el){openSet(...el.dataset.set.split(',').map(Number));return}
 if(e.target.id==='rhNetwork')changeMode('net')
 if(e.target.id==='rhMap')changeMode('map')
})
$('side').addEventListener('keydown',e=>{
 if(e.target.matches('g[data-set]')&&['Enter',' '].includes(e.key)){e.preventDefault();openSet(...e.target.dataset.set.split(',').map(Number))}
})
for(const event of ['pointerover','focusin','pointerout','focusout']){
 $('side').addEventListener(event,e=>{
  const el=e.target.closest('[data-set]')
  if(el&&!el.contains(e.relatedTarget))setHighlight(event.endsWith('out')?null:el)
 })
}
const rhythmFormat=v=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:2}):'—'
const amountAt=(k,a,b)=>k==='net'?b-a:k==='inc'?b:k==='out'?a:a+b
const stationBundles=new Map()
async function stationBytes(i){
 const id=i>>5,j=i%32,offsets=RHYTHM.offsets[id]
 if(!stationBundles.has(id))stationBundles.set(id,binary('station-'+id,false).catch(e=>{stationBundles.delete(id);throw e}))
 return new Uint8Array(await stationBundles.get(id),offsets[j],offsets[j+1]-offsets[j])
}
async function prepareStation(i){
 if(decoded.has(i)||pending.has(i))return
 pending.add(i)
 try{
  const bytes=await stationBytes(i)
  const buf=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  decoded.set(i,new Uint16Array(buf))
  if(mode==='grid'&&i===station)refresh()
 }catch(e){notify('未能读取站点分时记录')}
 finally{pending.delete(i)}
}
function eventAt(i,d,h,k){
 const a=decoded.get(i),j=d*24+h
 return amountAt(k,a[j],a[j+7296])
}
function weekly(i,k){
 return Array.from({length:168},(_,u)=>{
  const n=data.freq[u/24|0],index=168*i+u
  return n?slotAmount(k,index,coarse[index])/n:NaN
 })
}
function dayStats(i){
 if(!decoded.has(i))return ''
 const ds=data.days,week=ds.filter(d=>(d+3)%7<5)
 const arr=Array.from({length:24},(_,h)=>ds.reduce((s,d)=>s+eventAt(i,d,h,'sum'),0))
 const avg=a=>a.length?rhythmFormat(a.reduce((s,d)=>s+Array.from({length:24},(_,h)=>eventAt(i,d,h,'sum')).reduce((a,b)=>a+b),0)/a.length):'—'
 const net=arr.map((_,h)=>ds.reduce((s,d)=>s+eventAt(i,d,h,'net'),0))
 const peak=(v,f)=>(f===Math.max?f(...v)>0:f(...v)<0)?pad(v.indexOf(f(...v)))+' 时':'—'
 return '<h3>全天特征</h3><small>借还高峰 '+peak(arr,Math.max)+'　净流入峰 '+peak(net,Math.max)+'　净流出峰 '+peak(net,Math.min)+'<br>工作日 / 周末日均借还 '+avg(week)+' / '+avg(ds.filter(d=>(d+3)%7>=5))+' 次<br>所选工作日 '+week.length+' 天 · 08 时净流入 '+week.filter(d=>eventAt(i,d,8,'net')>0).length+' 天 · 18 时净流出 '+week.filter(d=>eventAt(i,d,18,'net')<0).length+' 天</small>'
}
const rhInk='#130f08',rhSoft='#6f6b62',rhRule='#e5e1d8'
const rhMax=a=>a.reduce((m,v)=>Number.isFinite(v)?Math.max(m,Math.abs(v)):m,0)
function rhHeat(c,x,y,w,h,v,max,alpha=1){
 if(!Number.isFinite(v))return
 c.globalAlpha=alpha*(v?.2+.8*intensity(v,max):.14)
 c.fillStyle=valueColor(mapKey(),v,max);c.fillRect(x,y,w,h)
 c.globalAlpha=1
}
function rhythmKey(max){
 const k=mapKey(),v=rhythmFormat(max)
 const ramp=sign=>'<i style="background:linear-gradient(to '+(sign>0?'right':'left')+',#f1eee9,'+valueColor(k,sign,1)+')"></i>'
 $('gridKey').innerHTML=(k==='net'?'流出 −'+v+ramp(-1):'')+' 0 '+ramp(1)+(k==='net'?'+':'')+v+(k==='net'?' 流入':'')
}
function rhythmHit(col,row,text,action){return {type:'rh',col,row,text,action}}
function drawMatrix(c,w,h){
 const single=station>=0
 $('rhGrouping').hidden=single||!!rhLevel;$('rhBack').hidden=!single&&!rhLevel
 $('rhBack').textContent=single?'← 返回矩阵':rhTrail.length>1?'← 返回群体':'← 返回整体矩阵'
 $('title').textContent=single?label(station):describe()+' · '+fmt(scope().length)+' 站'
 for(const b of $('rhGrouping').children)b.setAttribute('aria-pressed',b.dataset.by===rhythmBy)
 $('gridKey').hidden=false
 $('legend').textContent='';$('edgeScale').textContent=''
 if(!hourly||single&&!decoded.has(station)){
  $('gridKey').textContent='正在读取分时记录…';return
 }
 if(single)drawDetail(c,w,h)
 else drawOverview(c,w,h)
}
// Reuse the current intensity when changing cells, including on fast pointer moves.
let rhFade={value:0,target:0,start:0,from:0,item:null,context:null}
function matrixFocus(context){
 const f=rhFade,now=performance.now()
 const item=!boxed&&!press&&!rhythmDrag&&!rhHover&&hot?.type==='rh'&&hot.col>=0?hot:null
 if(f.context!==context||rhHover||hot?.col===-1||press||rhythmDrag){
  Object.assign(f,{context,from:0,start:now,value:0,target:0,item:null})
 }
 if(item)f.item=item
 const target=item?1:0
 if(f.target!==target)Object.assign(f,{target,from:f.value,start:now})
 const t=reduceNetworkMotion.matches?1:Math.min(1,(now-f.start)/145)
 f.value=f.from+(target-f.from)*t*(2-t)
 if(t<1&&f.from!==target)drawSoon()
 if(!target&&!f.value)f.item=null
 return f
}
function softenContext(c,x,y,w,h,dx,focus,range){
 if(!focus.item||!focus.value)return
 const col=x+focus.item.col*dx
 const [a,b]=range||[y,y]
 c.save()
 c.globalAlpha=.71*focus.value
 c.fillStyle='#fdfbf9'
 // Only wash out the four quadrants outside the selected row and column.
 for(const [top,end] of [[y,Math.max(y,a)],[Math.min(b,y+h),y+h]]){
  if(end<=top)continue
  if(range&&rhLevel&&station<0){
   c.save();c.globalAlpha=.4*focus.value;c.fillRect(col,top,dx,end-top);c.restore()
  }
  c.fillRect(x,top,col-x,end-top)
  c.fillRect(col+dx,top,x+w-col-dx,end-top)
 }
 c.restore()
}
function stationTip(i,u,key){
 const count=data.freq[u/24|0],idx=i*168+u
 const heading='<div class="rhTip"><strong>'+name(i)+'</strong><div>'+groupName(groupOf(i))+' · '+rnames[rt[i]]+' · 周'+days[u/24|0]+' '+pad(u%24)+':00–'+pad(u%24+1)+':00</div>'
 if(!count)return heading+'无对应日期<div>点击查看本站每日记录</div></div>'
 const out=hourly[idx]/count,net=coarse[idx]/count
 const values={out,inc:out+net,net,sum:2*out+net}
 return heading+[...new Set([key,'out','inc','net'])].slice(0,3).map(k=>{
  const v=values[k]
  return '<div class="rhStat'+(k===key?' main':'')+'">日均'+metricLabels[k]+'<span>'+(k==='net'&&v>0?'+':'')+rhythmFormat(v)+' 次</span></div>'
 }).join('')+'<div>点击查看本站每日记录</div></div>'
}

let rhCache
function stationLayer(ids,key){
 const blocks=rhLevel?[{ids:ids.slice(),title:levelTitle(),id:0}]:partitions(ids,rhythmBy)
 const totals=new Float64Array(168),records=[]
 let max=0
 for(const block of blocks){
  if(!rhLevel)block.leading=partitions(block.ids,rhythmBy==='group'?'type':'group').sort((a,b)=>b.ids.length-a.ids.length)[0]
  const nodes=block.ids.map(i=>{
   const values=weekly(i,key)
   values.forEach((v,u)=>totals[u]+=v||0)
   max=Math.max(max,rhMax(values))
   // Place similar morning/evening balances next to one another within a block.
   let am=0,pm=0,n=0
   for(let d=0;d<5;d++)for(const h of [8,18]){
    const p=i*168+d*24+h
    if(h===8)am+=coarse[p];else pm+=coarse[p]
    n+=hourly[p]*2+coarse[p]
   }
   return {i,values,score:(am-pm)/(n||1),block}
  }).sort((a,b)=>b.score-a.score||metricValue(b.i)-metricValue(a.i)||a.i-b.i)
  block.start=records.length
  records.push(...nodes)
 }
 // Store all 168 hours at native resolution, one source pixel row per station.
 const layer=document.createElement('canvas')
 layer.width=168;layer.height=records.length
 const ctx=layer.getContext('2d'),image=ctx.createImageData(168,records.length)
 const colors=new Map()
 records.forEach(({values},j)=>values.forEach((v,k)=>{
  if(!Number.isFinite(v))return
  const index=(j*168+k)*4,bucket=Math.round(255*intensity(v,max))*Math.sign(v)
  if(!colors.has(bucket)){
   ctx.fillStyle=valueColor(key,Math.sign(v)*Math.pow(Math.abs(v)/(max||1),.65),1)
   const hex=ctx.fillStyle
   colors.set(bucket,[1,3,5].map(a=>parseInt(hex.slice(a,a+2),16)))
  }
  const alpha=v?.32+.68*Math.pow(Math.abs(v)/(max||1),.26):.055
  const rgb=colors.get(bucket)
  for(let a=0;a<3;a++)image.data[index+a]=[253,251,249][a]*(1-alpha)+rgb[a]*alpha
  image.data[index+3]=255
 }))
 ctx.putImageData(image,0,0)
 return {layer,blocks,records,max,totals}
}
function drawOverview(c,w,h){
 const key=mapKey(),net=key==='net',ids=scope(),expanded=!!rhLevel
 const token=[key,rhythmBy,group,expanded,screening].join()
 if(!rhCache||rhCache.data!==data||rhCache.ids!==ids||rhCache.token!==token){
  const chosen=rhScope()
  if(!chosen.length){$('gridKey').textContent='没有符合筛选条件的站点';return}
  rhCache={...stationLayer(chosen,key),data,ids,token}
 }
 const {layer,blocks,records,totals,max}=rhCache
 const n=records.length,x0=expanded?18:w<900?158:174,W=w-x0-24,cols=W/168
 const y0=154,H=Math.max(80,h-y0-64),peak=rhMax(totals)||1,base=net?102:121
 const times=Array.from({length:168},(_,k)=>selectedHour(k))
 const focus=matrixFocus(rhCache),col=focus.item?.col,rowIndex=focus.item?.row
 const pair=rhHover||hot?.pair,filter=rhHover||(hot?.col===-1?hot.pair:null)
 lightSets(pair)
 for(const el of $('side').querySelectorAll('.metricRank')){
  el.classList.toggle('rhRankActive',hot?.stationId!=null&&el.dataset.do==='select:'+hot.stationId)
 }
 $('title').textContent=levelTitle()+' · '+fmt(n)+' 站'
 $('title').title=$('title').textContent
 if(!expanded){
  txt(c,14,95,'范围合计',rhInk,14,'left')
  txt(c,14,114,'日均 · 次',rhSoft,13,'left')
 }
 line(c,x0,base,x0+W,base,1,rhRule)
 totals.forEach((v,k)=>{
  c.fillStyle=valueColor(key,v,peak);c.globalAlpha=k===col?1:(times[k]?1:.28)*(1-.72*focus.value)
  c.fillRect(x0+k*cols,base,cols-.4,-v/peak*(net?20:42))
 })
 c.globalAlpha=1
 if(!expanded)txt(c,14,y0-15,rhythmBy==='group'?'流动站群':'节律类型',rhSoft,13,'left')
 if(!expanded)txt(c,x0-14,y0-15,'站数',rhSoft,13,'right')
 const gap=expanded?0:3,room=H-gap*(blocks.length-1)
 const floor=expanded?0:Math.min(21,room/blocks.length*.8)
 const layout=[],rows=[],positions=[]
 let y=y0+ty
 c.save();c.beginPath();c.rect(0,y0,w,H);c.clip()
 c.imageSmoothingQuality='high'
 for(const b of blocks){
  const count=b.ids.length,height=(floor+(room-floor*blocks.length)*count/n)*zoom,dy=height/count
  const row={...b,y,height,dy};layout.push(row)
  const focusId=!expanded&&filter?filter[rhythmBy==='group'?0:1]:-1
  const active=focusId===b.id
  if(active){c.fillStyle='#e8f0e8';c.fillRect(6,y,x0-10,height)}
  if(!expanded){
   const mid=Math.min(y+height/2,y0+H-10)
   const col=categoryColor(rhythmBy,b.id)
   c.fillStyle=col;c.fillRect(x0-7,y,4,height)
   if(y+height>y0+12&&y<y0+H-12){
    txt(c,12,Math.max(mid,y0+10),b.title.replace(' · ',' '),active?col:rhInk,13,'left',active?700:500)
    txt(c,x0-14,Math.max(mid,y0+10),fmt(count),rhSoft,13,'right')
   }
  }
  const viewTop=Math.max(y,y0),viewBottom=Math.min(y+height,y0+H)
  if(viewBottom>viewTop){
   // Downsample vertical strips only. Browser mipmaps can otherwise blur adjacent hours.
   c.imageSmoothingEnabled=false
   if(dy<1){
    const pixels=Math.max(1,Math.round(height))
    if(b.strip?.height!==pixels){
     const strip=document.createElement('canvas')
     strip.width=168;strip.height=pixels
     const ctx=strip.getContext('2d'),samples=new Uint16Array(pixels)
     for(let j=0;j<count;j++){
      const top=j*dy,bottom=(j+1)*dy
      // Each station contributes to its own display row, including at city scale.
      const py=Math.min(pixels-1,Math.floor((top+bottom)/2))
      ctx.globalAlpha=1/++samples[py]
      ctx.drawImage(layer,0,b.start+j,168,1,0,py,168,1)
     }
     b.strip=strip
    }
    c.drawImage(b.strip,x0,y,W,height)
   }else{
    c.drawImage(layer,0,b.start+(viewTop-y)/dy,168,(viewBottom-viewTop)/dy,x0,viewTop,W,viewBottom-viewTop)
   }
  }
  for(let j=0;j<count;j++){
   const idx=b.start+j,i=records[idx].i,top=y+j*dy
   rows.push([i]);positions.push([top,top+dy])
   if(top+dy<=y0||top>=y0+H)continue
   const lit=focusId>=0&&!rhHover||!filter||matchesSet(i,...filter)
   if(!lit){c.fillStyle='#fdfbf9ba';c.fillRect(x0,top,W,dy)}
   if(dy>6)line(c,x0,top,x0+W,top,1,'#fdfbf9')
  }
  // A city-scale station row can be thinner than a pixel. Dim a whole block in one pass.
  if(focusId>=0&&!active&&!rhHover){
   c.fillStyle='#fdfbf9c4';c.fillRect(6,y,x0+W-6,height)
  }
  y+=height+gap*zoom
 }
 const range=positions[rowIndex]
 for(let k=0;k<168;k++)if(!times[k]&&k!==col){
  c.fillStyle='#fdfbf998';c.fillRect(x0+k*cols,y0,cols+.08,H)
 }
 if(range){
  const [a,b]=range,dy=b-a
  const height=Math.min(H,Math.max(3.5,dy)),top=Math.max(y0,Math.min(y0+H-height,(a+b-height)/2))
  // Use the actual station values even if its displayed row is subpixel.
  c.globalAlpha=focus.value
  c.imageSmoothingEnabled=false
  c.drawImage(layer,0,rowIndex,168,1,x0,top,W,height)
  c.globalAlpha=1
  softenContext(c,x0,y0,W,H,cols,focus,[top,top+height])
 }else softenContext(c,x0,y0,W,H,cols,focus)
 c.restore()
 for(let d=0;d<7;d++){
  const x=x0+24*d*cols,lit=col!=null&&Math.floor(col/24)===d
  txt(c,x+12*cols,y0-14,'周'+days[d],lit?'#19553e':col==null?rhInk:rhSoft,14,'center',lit?700:500)
  if(d)line(c,x,76,x,y0+H,1.4,'#fdfbf9')
  for(let t of [0,8,16]){
   if(lit&&Math.abs(t-col%24)<5)continue
   txt(c,x+(t+1)*cols,y0+H+13,pad(t),rhSoft,12)
  }
 }
 if(col!=null)txt(c,x0+(col+.5)*cols,y0+H+13,pad(col%24),'#19553e',14,'center',700)
 rhythmKey(max)
 $('legend').textContent='每行一站 · 日均'+metricLabels[key]+'（次）'+(net?' · 绿入红出':'')
 $('edgeScale').textContent=expanded?'悬停查看站名 · 点击查看详情':'点击分组展开 · 滚轮放大'
 grid={x0,y0,W,H,cols,rows,positions,layout,key,records,hit(x,y){
  const k=Math.floor((x-x0)/cols),inCol=k>=0&&k<168
  const time='周'+days[k/24|0]+' '+pad(k%24)+' 时'
  if(inCol&&((y>=76&&y<y0)||(y>=y0+H&&y<y0+H+24)))return rhythmHit(k,-1,time+' · 日均合计 '+rhythmFormat(totals[k])+' 次',()=>selectCell(k))
  if(y<y0||y>=y0+H||x>=x0+W||expanded&&!inCol)return null
  const b=layout.find(r=>y>=r.y&&y<r.y+r.height)
  if(!b)return null
  const j=b.start+Math.floor((y-b.y)/b.dy)
  const {i}=records[j]
  const part=rhythmBy==='group'?[b.id,-1]:[-1,b.id]
  if(!expanded){
   const top=b.leading
   const tip=b.title+' · '+fmt(b.ids.length)+' 站（占当前范围 '+pct(b.ids.length,n)+'）<br>组内占比最高的'+(rhythmBy==='group'?'节律类型':'站群')+'　'+top.title+' '+pct(top.ids.length,b.ids.length)+'<br>点击查看组内站点'
   return {...rhythmHit(-1,-1,tip,()=>openSet(...part)),pair:part,blockId:b.id}
  }
  return {...rhythmHit(k,j,stationTip(i,k,key),()=>select(i)),pair:[groupOf(i),rt[i]],stationId:i}
 },start(e){
  if(e.offsetY<76||e.offsetY>=y0||e.offsetX<x0||e.offsetX>=x0+W)return false
  rhythmDrag={x:e.offsetX,y:e.offsetY};return true
 }}
}
function drawDetail(c,w,h){
 const focus=matrixFocus(station),col=focus.item?.col,ri=focus.item?.row
 const ids=[station],key=mapKey(),net=key==='net'
 const x0=102,W=w-x0-30,ds=data.days
 if(!ds.length){$('gridKey').textContent='所选日期没有记录';txt(c,w/2,h/2,'当前日期范围没有可用记录，请调整日期或星期。',rhSoft,15);return}
 const curveH=Math.min(138,Math.max(72,(h-260)*.36)),top=98
 const y0=top+curveH+47,H=h-y0-53
 const count=Math.ceil(ds.length/zoom),start=Math.max(0,Math.min(ds.length-count,Math.round(-ty*count/H))),dates=ds.slice(start,start+count)
 const width=W,dy=H/count
 const series=ids.map(i=>{
  const vals=dates.map(d=>Array.from({length:24},(_,h)=>eventAt(i,d,h,key)))
  return {i,vals,week:weekly(i,key),max:Math.max(...vals.map(rhMax))}
 })
 const max=series[0].max
 const lines=[]
 function addLine(group,weekdays,title,color,dash){
  const values=Array.from({length:24},(_,h)=>{
   let s=0,n=0
   for(let j=0;j<7;j++){
    if(!data.q.days[j]||!weekdays(j)||!data.freq[j])continue
    n+=data.freq[j]*group.length
    for(const i of group){const index=i*168+j*24+h;s+=slotAmount(key,index,coarse[index])}
   }
   return n?s/n:NaN
  })
  if(values.some(Number.isFinite))lines.push({values,title,color,dash})
 }
 addLine(ids,j=>j<5,'工作日',rcolors[0],false)
 addLine(ids,j=>j>=5,'周末',rcolors[2],true)
 const peak=Math.max(.01,...lines.map(l=>rhMax(l.values)))
 const Y=v=>top+curveH*(net?.5:1)-v/peak*curveH*(net?.48:.94),X=i=>x0+W*(i+.5)/24
 txt(c,13,top-14,'小时日均 · 次',rhSoft,13,'left')
 txt(c,x0-8,top+7,rhythmFormat(peak),rhInk,12,'right')
 txt(c,x0-8,Y(0),'0',rhSoft,12,'right')
 if(net)txt(c,x0-8,top+curveH-3,'−'+rhythmFormat(peak),rhSoft,12,'right')
 for(let f of [0,.5,1])line(c,x0,top+curveH*f,x0+W,top+curveH*f,1,rhRule)
 line(c,x0,Y(0),x0+W,Y(0),1,'#aea99e')
 for(let t=0;t<24;t+=3)txt(c,X(t),top+curveH+11,pad(t),rhSoft,12)
 lines.forEach(({values,title,color,dash},j)=>{
  const x=x0+j*W/lines.length
  line(c,x,83,x+13,83,2,color)
  txt(c,x+18,83,title.length>W/lines.length/8?title.slice(0,Math.floor(W/lines.length/8)-3)+'…':title,color,13,'left',600)
  c.beginPath();c.setLineDash(dash?[5,3]:[]);c.strokeStyle=color;c.lineWidth=2
  values.forEach((v,i)=>c.lineTo(X(i),Y(v)));c.stroke();c.setLineDash([])
 })
 txt(c,12,y0-12,'日期 × 小时',rhInk,13,'left',600)
 let last=-20
 dates.forEach((d,j)=>{
  if(j*dy-last>=17&&(j===0||dy>=17||ymd(d).endsWith('-01')||j*dy-last>=45)){
   txt(c,x0-11,y0+j*dy+Math.max(4,dy/2),ymd(d).slice(5),rhSoft,12,'right');last=j*dy
  }
 })
 {
  const vals=series[0].vals,x=x0
  txt(c,x,y0-12,'实际'+metricLabels[key]+'（次）',rhSoft,13,'left')
  for(let u=0;u<24;u++)if(u%3===0||u===col)txt(c,x+(u+.5)*width/24,y0+H+11,pad(u),u===col?'#19553e':rhSoft,u===col?14:12,'center',u===col?700:500)
  vals.forEach((a,b)=>a.forEach((v,u)=>rhHeat(c,x+u*width/24,y0+b*dy,width/24-.45,dy>3?dy-.5:dy+.08,v,max,u===col||b===ri||selectedHour((dates[b]+3)%7*24+u)?1:.34)))
  const range=ri>=0&&ri<count?[y0+ri*dy,y0+(ri+1)*dy]:null
  if(range&&dy<3.5){
   range[0]=Math.max(y0,Math.min(y0+H-3.5,range[0]+dy/2-1.75))
   range[1]=range[0]+3.5
   c.fillStyle='#fdfbf9';c.fillRect(x,range[0],width,3.5)
   vals[ri].forEach((v,u)=>rhHeat(c,x+u*width/24,range[0],width/24-.45,3.5,v,max))
  }
  softenContext(c,x,y0,width,H,width/24,focus,range)
 }
 if(col!=null&&col<24){
  const u=col
  for(const l of lines){
   circle(c,X(u),Y(l.values[u]),4.5,'#fdfbf9')
   circle(c,X(u),Y(l.values[u]),3,l.color)
  }
 }
 rhythmKey(max)
 $('legend').textContent='曲线为小时日均值，热力图为各日期实际次数'
 $('edgeScale').textContent='拖选日期 · 滚轮放大'
 grid={key,x0,y0,H,W,width,dy,dates,series,lines,cells:series[0].week,hit(x,y){
  if(x<x0||x>=x0+W)return null
  if(y>=top&&y<=top+curveH){
   const u=Math.floor((x-x0)*24/W)
   return rhythmHit(u,-1,pad(u)+' 时 · 日均'+metricLabels[key]+'<br>'+lines.map(l=>esc(l.title)+' '+rhythmFormat(l.values[u])).join('<br>'),()=>setHour(u))
  }
  const v=Math.floor((y-y0)/dy),u=Math.floor((x-x0)%(width+10)*24/width)
  if(v<0||v>=count||u>=24)return null
  return {...rhythmHit(u,v,ymd(dates[v])+' '+pad(u)+' 时 · '+metricLabels[key]+'<br>'+series.map(a=>name(a.i)+'　'+a.vals[v][u]+' 次').join('<br>')),weekSlot:(dates[v]+3)%7*24+u}
 },start(e){
  if(e.offsetY<y0||e.offsetY>=y0+H||e.offsetX<x0||e.offsetX>=x0+W)return false
  if(zoom>1&&!boxed&&!e.shiftKey)return false
  rhythmDrag={x:e.offsetX,y:e.offsetY};return true
 }}
}
function setHour(h){q.continuous=false;q.lo=h*60;q.hi=q.lo+60;query()}
function rhythmBrush(e,done=false){
 const {x,y}=rhythmDrag,{x0,y0,W,H,dates,dy}=grid
 const clip=(v,n)=>Math.min(n-1,Math.max(0,Math.floor(v)))
 if(!done){
  draw()
  const c=C.getContext('2d');c.fillStyle='#34765b44';c.globalAlpha=1
  if(dates)c.fillRect(x0,y,W,e.offsetY-y)
  else c.fillRect(x,78,e.offsetX-x,H+y0-78)
  return
 }
 rhythmDrag=null;boxed=false
 if(dates){
  const a=dates[clip((y-y0)/dy,dates.length)],b=dates[clip((e.offsetY-y0)/dy,dates.length)]
  q.from=Math.min(a,b);q.to=Math.max(a,b)
  if(a===b)setHour(clip((x-x0)%(grid.width+10)*24/grid.width,24))
  else query()
 }else{
  const a=clip((Math.min(x,e.offsetX)-x0)*168/W,168),b=clip((Math.max(x,e.offsetX)-x0)*168/W,168)
  q.continuous=false;q.days=days.map((_,j)=>j>=(a/24|0)&&j<=(b/24|0))
  const same=(a/24|0)===(b/24|0)
  q.lo=same?a%24*60:0;q.hi=same?(b%24+1)*60:1440
  if(!same)notify('跨星期拖选按完整日统计')
  query()
 }
 resetView()
}
