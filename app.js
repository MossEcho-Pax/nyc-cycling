'use strict'
const $=id=>document.getElementById(id), {s:st,n:N,daily}=CITY, all=Array.from({length:N},(_,i)=>i)
const days=['一','二','三','四','五','六','日'],districts=['曼哈顿','布朗克斯','布鲁克林','皇后区']
const pal=['#34765b','#516c88','#89658e','#ab604a','#74649b','#966932','#337985','#94465c','#706b62']
const groups=Array.from({length:8},(_,g)=>all.filter(i=>st[i][4]===g)),tag=i=>'ABCDEFGH·'[i]
// Geographic shorthand only. Membership comes from the original OD clustering.
const regions=['曼哈顿南部','曼哈顿中城','布朗克斯','曼哈顿北部','布鲁克林东北部','布鲁克林西南部','皇后区','总督岛']
const groupName=g=>g>=0&&g<groups.length?tag(g)+' · '+regions[g]:'全市'
const coverage=groups.map(ids=>districts.map((district,d)=>({district,n:ids.filter(i=>st[i][7]===d).length}))
 .filter(r=>r.n).sort((a,b)=>b.n-a.n).map(r=>r.district+' '+r.n+' 站').join('　'))
const fmt=x=>x.toLocaleString('en-US'),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const name=i=>esc(st[i][1]),label=i=>st[i][1],pct=(x,y)=>y?(100*x/y).toFixed(1)+'%':'—',sgn=n=>(n>0?'+':'')+fmt(n),color=n=>n>0?'positive':n<0?'negative':'',pad=n=>String(n).padStart(2,'0')
const base=Date.UTC(2026,0,1),ymd=d=>new Date(base+d*86400000).toISOString().slice(0,10),dayNum=v=>Math.round((Date.parse(v+'T00:00:00Z')-base)/86400000),hm=m=>pad(Math.floor(m/60))+':'+pad(m%60)
const def=()=>({continuous:false,from:0,to:303,lo:0,hi:1440,days:Array(7).fill(true)})
let q=def(),mode='net',group=-1,station=-1,area=[],edge=null,pair=null,screening=false,boxed=false
let spread=true,best=[]
let near=false,radius=1000,neighbors=[],neighbor=-1,order='distance',direction='out',limit=40,routePage=0,stationGroupOnly=false
let data=null,coarse,summary,dirNet,heat,connections=[],totals=[],links=[],active=null,currentReq=0,loading=true,calculating=false,detailId=0,working=false,recalc=false
const hr='<div class="hr"></div>',btn=(t,a,c='')=>'<button class="'+c+'" data-do="'+a+'">'+t+'</button>',nums=items=>'<div class="nums">'+items.map(([k,v,c])=>'<div><b class="'+(c||'')+'">'+v+'</b><span>'+k+'</span></div>').join('')+'</div>'
const options=(arr,v)=>arr.map(([id,t])=>'<option value="'+id+'" '+(v===id?'selected':'')+'>'+t+'</option>').join('')
const nfmt=x=>x>=10000?(x/10000).toFixed(1)+'万':fmt(x)
const scope=()=>station>=0?[station]:area.length?area:group>=0?groups[group]:all
function describe(){return station>=0?label(station):area.length?'框选 '+area.length+' 站':group>=0?groupName(group):'纽约全域'}
function tdesc(o){
 if(o.continuous)return ymd(o.from).slice(5)+' '+hm(o.lo)+' 至 '+ymd(o.to).slice(5)+' '+hm(o.hi)+' · 连续'
 const mask=o.days.map(Number).join('')
 let weekday=mask==='1111111'?'每天':mask==='1111100'?'工作日':mask==='0000011'?'周末':'周'+days.filter((s,i)=>o.days[i]).join('、')
 return ymd(o.from).slice(5)+(o.from===o.to?'':' 至 '+ymd(o.to).slice(5))+' · '+weekday+' · '+hm(o.lo)+'–'+hm(o.hi)
}
function notify(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').hidden=true,3000)}
const worker=new Worker(URL.createObjectURL(new Blob(['('+computeWorker.toString()+')()'],{type:'text/javascript'})))
async function binary(name,inflate=true){
 for(let attempt=0;;attempt++){
  try{
   const r=await fetch('data/'+name+'.bin',{cache:attempt?'reload':'default'})
   if(!r.ok)throw Error(name+' HTTP '+r.status)
   return await (inflate?new Response(r.body.pipeThrough(new DecompressionStream('gzip'))):r).arrayBuffer()
  }catch(e){
   if(attempt>=2)throw e
   await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
  }
 }
}
// Each month is transferred once. The worker sorts parts before scanning records.
const loaded=new Map()
function monthPart({m,first,last,count}){
 if(!loaded.has(m))loaded.set(m,binary(m).then(buf=>{
  if(buf.byteLength!==8*count+4*(1+(last-first)*1440))throw Error(m+' 月数据长度不符')
  worker.postMessage({kind:'load',n:N,first,last,count,buf},[buf])
 }).catch(e=>{loaded.delete(m);throw e}))
 return loaded.get(m)
}
async function rangeParts(range,valid,records=false){
 // An arrival on the first day can start on the previous day.
 const parts=MONTHS.filter(p=>p.first<=range.to&&p.last>range.from-(records?0:1))
 let done=0
 for(let i=0;i<parts.length&&valid();i+=3){
  await Promise.all(parts.slice(i,i+3).map(async p=>{
   await monthPart(p)
   if(valid()){
    $('calc').textContent='读取明细 '+(++done)+' / '+parts.length+' 个月'
    if(!$('busy').hidden){
     $('percent').value=10*done/parts.length
     $('progress').textContent=$('calc').textContent
    }
   }
  }))
 }
}
function error(msg){$('busy').hidden=false;$('busy').textContent='数据未能读取，请核对 data 文件夹后刷新。'+msg}
worker.onerror=e=>error(e.message)
// Keep the full-period context independent from subsequent workspace queries.
let storyBase=null,overview=null,resetWorkerCache=false
async function seed(){
 const [buf,hours]=await Promise.all([binary('seed'),binary('hours')])
 hourly=new Uint32Array(hours)
 let at=0
 function take(T,n){let z=new T(buf,at,n);at+=n*T.BYTES_PER_ELEMENT;return z}
 const od=take(Uint32Array,N*N),beg=take(Uint16Array,N*304),end=take(Uint16Array,N*304)
 coarse=take(Int32Array,N*168)
 const axis=take(Uint32Array,24),out=new Uint32Array(N),inc=new Uint32Array(N)
 for(let j=0;j<304;j++)for(let i=0;i<N;i++){out[i]+=beg[j*N+i];inc[i]+=end[j*N+i]}
 data={od,beg,end,axis,out,inc,days:Array.from({length:304},(_,i)=>i).filter(d=>d!==53),freq:[42,43,43,44,44,44,43],q:def(),total:40086209,events:40082100}
 overview={data,coarse,hourly}
 compute()
 wholeDays=beg;wholeReturns=end
 storyBase={coarse,freq:data.freq,net:summary.map(v=>v.net),dirNet,best,totals}
 window.dispatchEvent(new Event('atlasready'))
 $('busy').hidden=true;refresh()
}
async function init(){
 try{
  await seed()
  loading=false
  if(calculating)query()
  else{ $('calc').textContent=fmt(data.total)+' 次出发 · 全局';if(edge)requestSamples() }
 }catch(e){error(location.protocol==='file:'?'在线版请通过 HTTP 或 HTTPS 访问。':e.message)}
}
function query(playing=false){
 if(!playing)stopHours()
 if(q.continuous){
  q.days.fill(true)
  if(q.from===q.to&&q.hi<=q.lo){
   if(q.to<303){q.to++;notify('结束日期已顺延至次日')}
   else{q.hi=1440;notify('研究期截至 10 月 31 日 24:00')}
  }
 }
 syncTime();drawTimes();if(loading){calculating=true;$('calc').textContent='正在载入新范围…';return}
 $('calc').textContent='更新中…';calculating=true;currentReq++;detailId++
 if(working){recalc=true;return}
 dispatch()
}
async function dispatch(){
 working=true;recalc=false
 const token=currentReq,range={...q,days:q.days.slice()}
 try{
  if(!range.continuous&&range.from===0&&range.to===303&&range.lo===0&&range.hi===1440&&range.days.every(Boolean)){
   resetWorkerCache=true
   acceptResult({token,q:range,v:{...overview.data,coarse:overview.coarse,hourly:overview.hourly}})
   return
  }
  $('percent').value=0
  await rangeParts(range,()=>token===currentReq)
  if(token!==currentReq)return dispatch()
  worker.postMessage({kind:'query',q:range,token,force:resetWorkerCache||!coarse})
  resetWorkerCache=false
 }catch(e){
  if(token!==currentReq)return dispatch()
  working=calculating=false;$('busy').hidden=true
  $('calc').textContent='明细加载失败，请重新筛选'
  notify(e.message)
 }
}
worker.onmessage=({data:r})=>acceptResult(r)
function acceptResult(r){
 if(r.kind==='error'){error(r.msg);return}
 if(r.kind==='rows'){if(r.key===detailId&&r.token===currentReq)showSamples(r);return}
 working=false
 if(r.v.coarse){coarse=r.v.coarse;hourly=r.v.hourly}
 if(recalc||r.token!==currentReq){dispatch();return}
 data=r.v;data.q=r.q;calculating=false;$('busy').hidden=true
 compute()
 page=0;hot=null;$('tooltip').hidden=true
 if(edge&&weight(...edge)===0){edge=null;notify('这一时段没有该方向的行程，已保留站点范围')}
 if(near){findNearby();if(!neighbors.some(v=>v.i===neighbor))neighbor=-1}
 routePage=0;refresh();continueHours()
}
function weight(a,b){return data.od[a*N+b]}
function compute(){
 let v=data
 summary=all.map(i=>{
 let net=v.inc[i]-v.out[i],active=0,same=0,sum=0
 for(let d of v.days){
 let a=v.beg[d*N+i],b=v.end[d*N+i];active+=+(a+b>0);sum+=b-a
 }
 for(let d of v.days)if((v.end[d*N+i]-v.beg[d*N+i])*sum>0)same++
 const avg=sum/(v.days.length||1)
 return {net,active,same,avg,candidate:active>=20&&Math.abs(avg)>=3&&same>=.6*v.days.length}
 })
 dirNet=Array.from({length:8},()=>new Uint32Array(8))
 best=[];links=Array.from({length:8},()=>[]);totals=Array(8).fill(0)
 for(let g=0;g<8;g++){
 const arr=links[g]
 for(let a of groups[g]){
 const off=a*N;let dest=-1,big=0
 for(let b=0;b<N;b++){
 let val=v.od[off+b]
 if(!val)continue
 let h=st[b][4]
 if(h>=8)continue
 dirNet[g][h]+=val
 if(h===g){if(val>big){big=val;dest=b}totals[g]+=val;if(arr.length<80||val>arr[arr.length-1][2]){
 let pos=arr.length;while(pos&&arr[pos-1][2]<val)pos--
 arr.splice(pos,0,[a,b,val]);if(arr.length>80)arr.pop()
 }}
 }
 if(dest>=0)best.push([a,dest,big])
 }
 }
}
function topEdges(){
 let items=[],sum=0
 if(station>=0){
 for(let i=0;i<N;i++){
 if(i===station||stationGroupOnly&&st[i][4]!==st[station][4])continue
 const a=direction==='in'?i:station,b=direction==='in'?station:i
 const w=weight(a,b);if(w){items.push([a,b,w]);sum+=w}
 }
 }else if(pair){
 for(let a of groups[pair[0]])for(let b of groups[pair[1]])if(weight(a,b)){items.push([a,b,weight(a,b)]);sum+=weight(a,b)}
 }else if(area.length||group>=0){
 let ids=scope()
 for(let a of ids)for(let b of ids)if(weight(a,b)){items.push([a,b,weight(a,b)]);sum+=weight(a,b)}
 }else{
 let k=20
 for(let g=0;g<8;g++){items.push(...links[g].slice(0,k));sum+=totals[g]}
 if(spread)items=best.slice()
 if(edge&&!items.some(x=>x[0]===edge[0]&&x[1]===edge[1]))items.push([...edge,weight(...edge)])
 return {items,sum,visible:items}
 }
 items.sort((a,b)=>b[2]-a[2]||a[0]-b[0]||a[1]-b[1])
 let visible=items.slice(0,limit)
 if(spread&&station<0&&!pair){
 let seen=new Set();visible=items.filter(([x])=>{if(seen.has(x))return false;seen.add(x);return true})
 }
 if(edge&&!visible.some(x=>x[0]===edge[0]&&x[1]===edge[1]))visible.push([...edge,weight(...edge)])
 return {items,sum,visible}
}
function distance(i,j){
 const r=Math.PI/180,p=st[i],t=st[j]
 return 12742000*Math.asin(Math.sqrt(Math.sin((p[3]-t[3])*r/2)**2+Math.cos(p[3]*r)*Math.cos(t[3]*r)*Math.sin((p[2]-t[2])*r/2)**2))
}
function findNearby(){
 neighbors=[];if(station<0||!summary[station].net)return
 let a=station,focus=summary[a].net
 for(let i of all){
 let net=summary[i].net
 if(focus*net>=0)continue
 let dist=distance(i,a);if(dist>radius)continue
 let both=0,hits=0,aligned=0
 for(let d of data.days){
 let x=d*N+a,y=d*N+i,f=data.beg[x],g=data.end[x],u=data.beg[y],v=data.end[y]
 if(f+g&&u+v){both++;if((g-f)*focus>0&&(v-u)*net>0){hits++;aligned+=Math.min(Math.abs(g-f),Math.abs(v-u))}}
 }
 neighbors.push({i,dist,net,both,hits,aligned})
 }
 neighbors.sort((a,b)=>(order==='repeat'?((b.both?b.hits/b.both:-1)-(a.both?a.hits/a.both:-1)||b.both-a.both):order==='net'?Math.abs(b.net)-Math.abs(a.net):0)||a.dist-b.dist)
}
function refresh(scroll=false){
 if(!data)return
 if(mode==='net'&&station>=0)group=st[station][4]<groups.length?st[station][4]:-1
 const focused=mode==='net'&&group>=0&&!pair&&!area.length&&(!edge||station>=0)
 $('networkBack').hidden=!focused
 $('networkBack').innerHTML=focused?btn('返回全站','clear')+(station>=0?btn('返回站群','back'):''):''
 C.parentNode.classList.toggle('matrix',mode==='grid')
 $('gridKey').hidden=mode!=='grid'
 if(edge||near)$('tooltip').hidden=true
 active=topEdges()
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===(reading?'story':mode)))
 $('box').classList.toggle('on',boxed);$('screen').classList.toggle('on',screening)
 $('crumb').innerHTML=focused?'':(station>=0||pair||area.length||group>=0)?btn(esc(pair?tag(pair[0])+' → '+tag(pair[1]):describe())+'　×','clear'):''
 $('calc').textContent=loading?'正在加载分时记录…':calculating?'更新中…':fmt(data.total)+' 次出发 · 全局'
 $('graph').parentNode.classList.toggle('light',mode==='map')
 const pos=scroll?0:$('side').scrollTop
 if(canArrange()&&!groupLayouts.has(group))arrangeGroup()
 syncMetrics()
 $('side').innerHTML=panel()
 $('side').querySelectorAll('.groups button').forEach((button,g)=>button.title=groupName(g)+(mode==='net'?'':'　'+coverage[g]))
 if($('dailyPair'))drawPair()
 if(edge)requestSamples()
 $('side').scrollTop=pos
 draw();drawTimes()
}
function measure(){
 let ids=scope(),v=summary,agg=f=>ids.reduce((s,i)=>s+f(i),0)
 return {desc:describe(),period:tdesc(data.q),length:ids.length,net:agg(i=>v[i].net),cnt:agg(i=>+v[i].candidate),valid:agg(i=>+(v[i].active>=20)),d:data.days.length}
}

function panel(){
 if(mode==="grid")return rhythmPanel()
 const m=measure()
 let block=''
 if(screening)block+='<div class="callout">历史筛查 · '+m.cnt+' / '+m.valid+' 个可评估站入选<br>活跃 ≥ 20 天 · 日均净差 ≥ 3 · 同向 ≥ 60%</div>'
 if(near)return dispatchPanel()+block
 if(edge)return linePanel()+block
 if(station>=0)return stationPanel()+block
 if(pair)return '<div class="kicker">群间骑行 · 按出发时间</div><h2>站群 '+groupName(pair[0])+' → '+groupName(pair[1])+'</h2>'+btn('交换方向','flipPair','full')+block+ranking()
 let full=group<0&&!area.length
 let html='<div class="kicker">'+(full?'全局概览':'当前站点集合')+'</div><h2>'+esc(describe())+'</h2>'
 let ids=scope(),a=0,b=0;for(let i of ids){a+=data.out[i];b+=data.inc[i]}
 if(mode==='map')html+=mapSummary(ids,a,b)+block
 else html+=nums([['站点',fmt(ids.length)],['实际借车',nfmt(a)],['实际还车',nfmt(b)]])+block
 if(full){
 html+=hr+'<div class="split"><h3>'+(mode==='map'?'站群筛选':'流动站群')+'</h3><small>点选查看详情</small></div>'+
 '<p class="groupNote">按骑行联系和行政区划分群</p><div class="groups">'+
 groups.map((g,k)=>btn('<b style="background:'+pal[k]+'">'+tag(k)+'</b><span>'+regions[k]+'<small>'+g.length+' 站</small></span>','group:'+k)).join('')+'</div>'
 if(mode==='net')html+='<div class="parts">'+btn('每站首要去向','spread',spread?'on':'')+btn('每群前 20 条','top',!spread?'on':'')+'</div>'
 }else{
 if(canArrange())html+='<p>拖动圆内站点调整布局，点击外围小圆切换站群。按住 Shift 可框选。</p>'

 if(!canArrange())html+=btn('返回全局','clear','full')
 if(mode==='net')html+=ranking()
 }
 if(mode==='map'&&!screening)html+=stationRanks(ids)
 if(screening){
 let v=ids.filter(i=>summary[i].candidate).sort((a,b)=>Math.abs(summary[b].avg)-Math.abs(summary[a].avg))
 html+=hr+'<h3>候选站 · 日均净值</h3>'+v.slice(0,20).map(i=>btn('<span>'+name(i)+'</span><b class="'+color(summary[i].avg)+'">'+summary[i].avg.toFixed(1)+'</b>','select:'+i,'linkrow')).join('')+(!v.length?'<p>没有符合门槛的站点。短期查询仍可直接选择站点查找反向邻站。</p>':'')
 }
 return html
}
function ranking(){
 let {items,sum,visible}=active,covered=visible.reduce((a,b)=>a+b[2],0)
 const list=items.slice(routePage*12,routePage*12+12)
 const multi=station<0&&!pair
 return hr+'<div class="split"><h3>'+(station>=0?(direction==='out'?'目的地':'出发站'):'站间骑行')+'</h3><select id="limit" aria-label="显示路线数">'+options([...(multi?[0]:[]),10,20,40,80,...(station>=0?[2548]:[])].map(k=>[k,k===0?'每站首要去向':k===2548?'全部':'前 '+k+' 条']),multi&&spread?0:limit)+'</select></div><p>图示 '+visible.length+' / '+fmt(items.length)+' 条 · 覆盖 '+pct(covered,sum)+'<br>按出发时刻统计，共 '+fmt(sum)+' 次异站骑行</p>'+
 list.map(([x,y,v])=>btn('<span>'+(station>=0?name(x===station?y:x):name(x)+'<small>→ '+name(y)+'</small>')+'</span><b>'+fmt(v)+'</b><i class="measure" style="width:'+92*v/items[0][2]+'%"></i>','edge:'+x+':'+y,'linkrow')).join('')+
 (items.length>12?pager('more',routePage,Math.ceil(items.length/12)):'')
}
function pager(id,x,n){return '<div class="row"><button data-do="'+id+':-1" '+(x<=0?'disabled':'')+'>上一页</button><small>'+(x+1)+' / '+n+'</small><button data-do="'+id+':1" '+(x>=n-1?'disabled':'')+'>下一页</button></div>'}
function basic(i){
 let s=summary[i]
 return '<div class="kicker">'+districts[st[i][7]]+'　·　'+esc(st[i][0])+'　·　'+(groupName(st[i][4]))+'</div><h2 class="stationName">'+name(i)+'</h2>'+nums([['借车',fmt(data.out[i])],['还车',fmt(data.inc[i])],['净值',sgn(s.net),color(s.net)]])
}
function stationPanel(){
 return basic(station)+btn('查找反向邻站　↗','near','primary full')+'<div class="row">'+(mode==='net'&&group>=0?'':btn(group>=0?'返回站群':'取消选站','back'))+btn(mode==='map'?'查看网络':'地图定位','locate')+'</div>'+
 (mode==='net'||mode==='map'?'<div class="parts">'+btn('流出','out',direction==='out'?'on':'')+btn('流入','in',direction==='in'?'on':'')+btn('同站群','own',stationGroupOnly?'on':'')+'</div>'+ranking():'')
}
let page=0
function linePanel(){
 let [a,b]=edge,k=weight(a,b),v=weight(b,a)
 return '<div class="split"><h3>有向联系</h3>'+btn('取消高亮 ×','unline')+'</div>'+hr+
 '<div class="kicker">起点 · '+esc(st[a][0])+'</div><h3 class="stationName">'+name(a)+'</h3><p>↓</p><div class="kicker">终点 · '+esc(st[b][0])+'</div><h3 class="stationName">'+name(b)+'</h3>'+
 nums([['本方向',fmt(k)],['反方向',fmt(v)],['直线距离',(distance(a,b)/1000).toFixed(2)+' km']])+
 '<div class="row">'+btn('选起点','select:'+a)+btn('选终点','select:'+b)+(v?btn('反向','reverse'):'')+'</div>'+
 btn(mode==='map'?'在网络中查看':'在地图上查看','lineView','full')+hr+'<h3>实际行程记录</h3><div id="details" class="details">读取中…</div>'+pager('records',page,Math.ceil(k/8))+'<p>连线仅表示起终站，数据不含 GPS 轨迹。</p>'
}
async function requestSamples(){
 if(calculating||loading)return
 const token=currentReq,key=++detailId,range=data.q,[x,y]=edge,skip=page*8
 const valid=()=>key===detailId&&token===currentReq&&edge?.[0]===x&&edge[1]===y
 try{
  await rangeParts(range,valid,true)
  if(!valid())return
  $('calc').textContent=fmt(data.total)+' 次出发 · 全局'
  worker.postMessage({kind:'records',x,y,token,key,q:range,skip})
 }catch(e){if(valid()){$('calc').textContent='明细加载失败，请重新选择路线';notify(e.message)}}
}
function showSamples(r){
 if(!$('details'))return
 let stamp=sec=>new Date(base+sec*1000).toISOString().slice(5,19).replace('T',' ')
 $('details').innerHTML=r.rows.map(([a,b,f])=>'<div><code>'+stamp(a)+' → '+stamp(b).slice(Math.floor(a/86400)===Math.floor(b/86400)?6:0)+'</code><br><small>'+(f&1?'电动单车':'普通单车')+' · '+(f&2?'会员':'临时用户')+' · '+(Math.floor((b-a)/60))+' 分 '+(b-a)%60+' 秒</small></div>').join('')
}

function dispatchPanel(){
 let i=station,s=summary[i].net,j=neighbors.find(v=>v.i===neighbor)
 return '<div class="split"><h3>反向邻站</h3>'+btn('返回本站 ×','exit')+'</div>'+hr+basic(i)+
 '<div class="split"><label for="radius">直线半径</label><div><input id="radius" type="number" value="'+radius+'" min="100" max="5000" step="1"> 米</div></div>'+
 '<input aria-label="调整半径" id="radiusRange" type="range" min="100" max="5000" step="1" value="'+radius+'">'+
 '<div class="row">'+[500,1000,2000].map(r=>btn(r===500?'500 米':r/1000+' 公里','radius:'+r,r===radius?'on':'')).join('')+'</div>'+
 (!s?'<p>本站所选时段净值为零，无法判定相反方向。可更换时段。</p>':'<p>'+(s<0?'本站净流出，查找净流入站':'本站净流入，查找净流出站')+'。仅比较所选时段的累计方向。</p>')+
 (j?'<div class="callout"><b>'+name(j.i)+'</b><p>复核方向　'+(s>0?'本站 → 该站':'该站 → 本站')+'</p><p>直线 '+Math.round(j.dist)+' 米 · 净值 '+sgn(j.net)+' 次</p>两站方向均与累计方向一致的天数<br><b>'+j.hits+' / '+j.both+' 个共同活跃日　'+pct(j.hits,j.both)+'</b><div class="pair-day"><canvas id="dailyPair" aria-label="当前站与邻站每日借还方向"></canvas></div><small>逐日净值 · 绿入红出，灰色为持平或无活动</small>'+btn('改查该站','anchor:'+j.i,'full')+'</div>':'')+
 '<div class="split"><h3>'+neighbors.length+' 个候选站</h3><select id="sort" aria-label="邻站排序">'+options([['distance','距离近优先'],['repeat','方向复现率高优先'],['net','净差大优先']],order)+'</select></div>'
+
 (neighbors.length?neighbors.map(v=>btn('<span>'+name(v.i)+'<small>'+Math.round(v.dist)+' 米　'+v.hits+' / '+v.both+' 天</small></span><b class="'+color(v.net)+'">'+sgn(v.net)+'<small>'+pct(v.hits,v.both)+'</small></b>','candidate:'+v.i,'linkrow '+(v.i===neighbor?'on':''))).join(''):s?'<p>范围内没有反向站点，可扩大范围或更换时间。</p>':'')
}
