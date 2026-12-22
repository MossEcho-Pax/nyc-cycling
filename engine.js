// Worker: each monthly shard is indexed by local departure minute.
// Arrival minutes may cross midnight. City OD and station events are separate populations.
function computeWorker(){
 const parts=[],DAY=1440;let n,cacheKey='',filter
 function selected(days,from,to,d){return d>=from&&d<=to&&days[(d+3)%7]}
 function minutes(q){
  const ar=new Uint8Array(q.continuous?DAY*304:DAY)
  if(q.continuous){ar.fill(1,q.from*DAY+q.lo,q.to*DAY+q.hi);return ar}
  for(let j=0;j<DAY;j++)ar[j]=(q.lo<q.hi?j>=q.lo&&j<q.hi:j>=q.lo||j<q.hi)?1:0
  return ar
 }
 function query(q,token,force){
  const key=q.from+'-'+q.to,refresh=force||cacheKey!==key
  const od=new Uint32Array(n*n),out=new Uint32Array(n),inc=new Uint32Array(n)
  const coarse=refresh?new Int32Array(n*168):null
  const hourly=refresh?new Uint32Array(n*168):null
  const freq=new Uint8Array(7),doDay=new Uint8Array(304),dm=minutes(q)
  const beg=new Uint16Array(304*n),end=new Uint16Array(304*n)
  let total=0,events=0
  for(let d=q.from;d<=q.to;d++){doDay[d]=+selected(q.days,q.from,q.to,d);if(d!==53)freq[(d+3)%7]++}
  const axis=new Uint32Array(24)
  for(const {i,a,b,t,first,last} of parts){
   let start=Math.max(q.from-1,first),stop=Math.min(q.to+1,last)
   for(let d=start;d<stop;d++){
    const today=doDay[d],next=doDay[d+1],week=((d+3)%7)*24,off=(d-first)*DAY
    if(!refresh&&!today&&!next)continue
    for(let minute=0;minute<DAY;minute++){
     const dep=today&&dm[q.continuous?d*DAY+minute:minute],h=(minute/60)|0
     const lo=i[off+minute],hi=i[off+minute+1]
     if(today)axis[h]+=hi-lo
     if(dep)total+=hi-lo
     for(let j=lo;j<hi;j++){
      const x=a[j],y=b[j],tm=t[j],day=d+(tm>=DAY?1:0)
      if(dep){
       out[x]++;beg[d*n+x]++
       if(x!==y&&y<n)od[x*n+y]++
      }
      if(y<n&&doDay[day]&&dm[q.continuous?d*DAY+tm:tm%DAY]){inc[y]++;end[day*n+y]++;events++}
      if(refresh){
       if(d>=q.from&&d!==53){coarse[x*168+week+h]--;hourly[x*168+week+h]++}
       if(y<n&&day>=q.from&&day<=q.to&&day!==53)coarse[y*168+((day+3)%7)*24+Math.floor((tm%DAY)/60)]++
      }
     }
    }
   }
  }
  const days=[];for(let d=q.from;d<=q.to;d++)if(doDay[d]&&d!==53)days.push(d)
  const v={od,out,inc,beg,end,axis,days,coarse,hourly,total,events,freq}
  postMessage({kind:'reply',token,q,v},Object.values(v).filter(x=>x?.buffer).map(x=>x.buffer))
  cacheKey=key;filter=q
 }
 function records({x,y,key,token,q,skip}){
  const dm=minutes(q),rows=[];let count=0
  search:for(let {i,a,b,t,f,first,last} of parts){
   for(let d=Math.max(first,q.from);d<Math.min(q.to+1,last);d++){
    if(!selected(q.days,q.from,q.to,d))continue
    for(let m=0;m<DAY;m++)if(dm[q.continuous?d*DAY+m:m]){
     let z=(d-first)*DAY+m
     for(let j=i[z];j<i[z+1];j++)if(a[j]===x&&b[j]===y){
      if(count++<skip)continue
      rows.push([(d*DAY+m)*60+(f[j]&63),(d*DAY+t[j])*60+((f[j]>>6)&63),f[j]>>12])
      if(rows.length===8)break search
     }
    }
   }
  }
  postMessage({kind:'rows',key,token,rows,skip})
 }
 onmessage=({data:d})=>{
  try{
   if(d.kind==='load'){
    const {buf,first,last,count}=d; n=d.n
    const len=(last-first)*DAY+1
    const v=j=>new Uint16Array(buf,len*4+count*j*2,count)
    const i=new Uint32Array(buf,0,len)
    if(i[len-1]!==count)throw Error('时间索引校验失败')
    const a=v(0)
    parts.push({i,a,b:v(1),t:v(2),f:v(3),first,last})
    parts.sort((x,y)=>x.first-y.first)
   }else if(d.kind==='query')query(d.q,d.token,d.force)
   else if(d.kind==='records')records(d)
  }catch(e){postMessage({kind:'error',msg:e.message})}
 }
}

