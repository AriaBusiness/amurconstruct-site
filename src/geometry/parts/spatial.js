// Shared schedule for the diagram, the cutaway model and room-level navigation.
const schedules={
 h084:[84],h096:[96],h119:[119],h186:[186],h204:[204],h232:[232],
 h128:[64,64],h134:[67,67],h154:[77,77],h255:[128,127],h286:[145,141],h320:[166,154],
 h108:[72,36],h126:[91,35],h142:[92,50],h214:[137,77],h242:[151,91],h268:[169,99]
}
const plans={
 h084:['bbh','lkwe'],h096:['bbh','klwe'],h119:['bbbh','lkweh'],
 h186:['bbhwko','lheb'],h204:['bbbhh','welkho'],h232:['bbbbh','lkeohh'],
 h128:['kwsh','le','bbh','bs'],h134:['kwsh','el','bbh','sb'],
 h154:['kswh','le','bbb','osh'],h255:['bkwhs','el','bbbh','osh'],
 h286:['bkhws','le','bbbh','sho'],h320:['bkhhws','le','bbbbh','osh'],
 h108:['bkh','sle','b','so'],h126:['khws','ble','bb','sh'],h142:['bkh','lse','bb','sh'],
 h214:['bwhhs','lkeh','bb','os'],h242:['bkwsh','leh','bbbh','os'],h268:['bwsh','lkeh','bbbh','os']
}
// Indicative room schedules for visual review, not surveyed plans.
const weights={p:3,b:1.12,h:.605,l:1.85,k:1.08,e:.61,s:.67,w:.55,o:.98,t:.65,c:1.17,g:1,v:.83}
// Narrowest sensible width of a room in a personal design, metres.
const narrow={p:3,b:2.4,h:1.35,l:3,k:2.1,e:1.3,w:1.2,o:2,t:1.2,c:1.5,g:2.4}
// Shares a row between its rooms by weight, but never below the narrow width while it fits.
function shareRow(keys,room){
 const need=keys.reduce((a,k)=>a+narrow[k],0)
 if(need>=room)return keys.map(k=>room*narrow[k]/need)
 const out=keys.map(()=>0),open=new Set(keys.keys())
 for(;;){
  const left=room-out.reduce((a,v)=>a+v,0),units=[...open].reduce((a,j)=>a+weights[keys[j]],0)
  const small=[...open].filter(j=>left*weights[keys[j]]/units<narrow[keys[j]])
  if(!small.length){for(const j of open)out[j]=left*weights[keys[j]]/units;return out}
  for(const j of small){out[j]=narrow[keys[j]];open.delete(j)}
 }
}
function levelAreas(h){
 if(schedules[h.id])return schedules[h.id]
 const a=h.width*h.depth
 return h.form==='single'?[a]:[a,h.form==='double'?a:Math.round(a*6.4)/10]
}
function scheme(h,level=0){
 if(initialSurvey[h.id])return checkedPlan(h,level)
 const sizes=levelAreas(h),step=level>0,loft=step&&h.form==='attic',A=level<0?h.width*h.depth:sizes[level]
 const o=h.opt||{},id=h.id
 let w=h.width,d=h.depth
 const customShaft=id==='custom'&&(h.form!=='single'||o.cellar)
 // Use the same roof footprint and stair axes on all levels. Usable attic area is still A.
 if(loft&&!customShaft){const factor=Math.sqrt(A/(w*d));w*=Math.max(.64,factor);d*=factor}
 const schedule=plans[id]
 let back,front
 if(level===-1){back='tw'+(o.wine?'c':'o');front=o.poolIndoor?'p':'sg'}
 else if(schedule){[back,front]=schedule.slice(step?2:0,step?4:2)}
 else{
  const two=h.form!=='single', count=o.beds||2,baths=o.baths||1
  const upper=two?Math.min(count,Math.max(1,Math.ceil(count*.7))):0
  const topBath=two?Math.floor(baths/2):0
  if(!step){
    back='b'.repeat(count-upper)+'h'.repeat(baths-topBath)+(two?'s':'')+(o.utility?'t':'')+(o.laundry?'w':'')
    front='lke'
  }else{back='b'.repeat(upper)+'h'.repeat(topBath);front='so'}
 }
 if(id==='custom'&&level>=0){
  const load=k=>[...k].reduce((a,c)=>a+(c==='s'?0:weights[c]),0)
  while(back.split('b').length>2&&load(back)-weights.b>load(front)+weights.b*.2){
   back=back.replace('b','');front+='b'
  }
  while(back.split('h').length>2&&load(back)-weights.h>load(front)+weights.h){back=back.replace('h','');front+='h'}
 }
 if(!back||!front)throw Error('No plan '+id)
 if(level===0&&o.cellar&&!back.includes('s')&&!front.includes('s'))back+='s'
 if(customShaft){
   back=back.replace('s','')+'s'
   front=front.replace('s','')
 }
 if(id==='custom'&&level>=0){
  // Service rooms move to the other side of the corridor when one side is too crowded.
  const stair=customShaft?(o.stairShape===1?3.36:2.45):0
  const tight=(k,room)=>[...k].reduce((a,c)=>a+(narrow[c]||0),0)/room,worst=(a,b)=>Math.max(tight(a,w-stair),tight(b,w))
  for(const c of ['w','t','h','h','b','h','b']){
   if(tight(back,w-stair)>.92&&back.includes(c)&&worst(back.replace(c,''),front+c)<worst(back,front)-.01&&!(c==='b'&&level===0&&back.split('b').length<3)){back=back.replace(c,'');front+=c}
  }
 }
 if(o.reverse){back=[...back].reverse().join('');front=[...front].reverse().join('')}
 if(customShaft&&level===-1&&o.garage===5)front=o.poolIndoor?'pa':'ga'
 // Match the three visible bays of the principal courtyard, including the bedroom on the right.
 const bays=id==='h186'?[[3.38,3.38,1.96,1.73,4.10,3.45],[8.95,1.86,1.78,5.41]]:null
 const depth1=d*(customShaft?.439:loft?.55:step?.543:.439),mid=Math.min(1.28,d*.138),rest=d-depth1-mid
 const rooms=[],nums={}
 function next(code,x,z,rw,rd,row){
   nums[code]=(nums[code]||0)+1
   rooms.push({code,x,z,w:rw,d:rd,row,index:rooms.length,num:nums[code]})
 }
 for(const [keys,z,rd,row] of [[back,0,depth1,0],[front,depth1+mid,rest,1]]){
   const fixed=customShaft?(row===0?{s:o.stairShape===1?3.36:2.45}:keys.includes('a')?{a:5.63}:{}):{}
   const arr=[...keys],units=arr.reduce((a,k)=>a+(fixed[k]?0:weights[k]),0)
   const available=w-Object.values(fixed).reduce((s,n)=>s+n,0)
   const free=id==='custom'?shareRow(arr.filter(k=>!fixed[k]),available):null
   let x=0,at=0
   for(let [j,key] of arr.entries()){
     let span=bays?bays[row][j]:fixed[key]||(free?free[at++]:available*weights[key]/units)
     const frontRecess=bays&&row===1&&['e','h'].includes(key)?.72:0
     next(key,x,z,span,rd-frontRecess,row)
     x+=span
   }
 }
 next('v',0,depth1,w,mid,2)
 for(const q of rooms){
   q.wide=id!=='custom'?q.code==='l':!!h.pano&&'lbo'.includes(q.code)
   q.span=q.code==='e'?(bays?.85:.417):q.code==='h'?.28:q.wide?(bays?.804:.772):bays&&q.row===1?.67:.546
   if(bays&&q.code==='h'&&q.row===1)q.span=0
   if(customShaft&&q.code==='s'){q.span=0;q.gap=q.w-.15}
   if(q.code==='a')q.span=0
 }
 const total=rooms.reduce((t,q)=>t+q.w*q.d,0)
 const target=Math.round(A*10)
 let used=0
 for(let [j,q] of rooms.entries()){
  const qArea=j===rooms.length-1?target-used:Math.round(q.w*q.d/total*target)
  q.area=qArea/10;used+=qArea
 }
 return {rooms,w,d,A,level,loft,mid,depth1,customShaft}
}
const flatMaterials={
  wallPaint:['d9d1c5',.93],floorMat:['b48552',.5],bathMat:['efece6',.3],bareWall:['b98a70',.95],
  diaphragm:['83a49e',.65,null,0,.68],bareGlass:['667974',.19,null,.36,.73],blackTuff:['4d4845',.75,'stone'],column:['e1dbca',.71],belt:['d2904d',.58],baseRC:['727570',.82],concrete:['b4b3ac',.86],
  oat:['f0e6d4',.91],carpet:['c3a783',.98],cushion:['efe6d9',.99],forestSoft:['647460',.88],
  graphite:['42484a',.71],mirror:['849ca0',.39,null,.41],white:['faf8ee',.32],brass:['bc8946',.46,null,.62],
  porcelain:['e7decb',.7],tiles:['d9d1bb',.9,'stone'],plaster:['eae0cd',.81],sageWall:['97a489',.8],
  plasterWarm:['d5c7b3',.85],plank:['c69d73',.64,'timber'],woodWall:['b38d65',.73,'timber'],wineClay:['8b4c3b',.86]
}
Object.assign(mat,flatMaterials)
function frameBox(g,l,r,z,rear,b,top,mid,apertures=[],record=null,right=[],left=[],blind=false){
 // This is a presentation layer identifying element types, with no sizing or reinforcement schedule.
 const B=g.box.bind(g),w=r-l,d=z-rear,c=(l+r)/2,q=(z+rear)/2
 const cols=[]
 const add=(x,t)=>{if(!cols.some(([a,s])=>Math.abs(a-x)<.13&&Math.abs(s-t)<.13))cols.push([x,t])}
 const clear=(x,ops)=>!ops.some(a=>a.l-.119<x&&x<a.r+.119)
 const rearOps=[]
 if(blind){}else if(record){
   for(let [i] of levelAreas(record).entries()){
    const lay=checkedPlan(record,i)
    for(let room of lay.rooms.filter(t=>!t.row))for(let [ax,sw] of room.openings)rearOps.push({l:ax-sw/2,r:ax+sw/2})
   }
 }else for(let k of (w>6?[-.246,.246]:[0]))rearOps.push({l:c+k*w-Math.min(.885,w*.29),r:c+k*w+Math.min(.885,w*.29)})
 for(let a of [l+.105,r-.105])for(let t of [rear+.105,z-.105])if(clear(a,t>q?apertures:rearOps))add(a,t)
 for(let h of apertures){
  for(let x of [h.l-.127,h.r+.127])if(x>l+.174&&x<r-.174&&!apertures.some(a=>a.l-.119<x&&x<a.r+.119))add(x,z-.105)
 }
 for(let u of rearOps)for(let x of [u.l-.148,u.r+.148])if(x>l+.27&&x<r-.27&&clear(x,rearOps))add(x,rear+.105)
 for(let j=1;j<Math.ceil(d/4);j++)for(let x of [l+.105,r-.105]){
   const z0=rear+j*d/Math.ceil(d/4),holes=(x<c?left:right)||[]
   if(!holes.some(([u,k])=>Math.abs(u-z0)<k/2+.125))add(x,z0)
 }
 g.group('skeleton',()=>{
  if(b<1)B('baseRC',c,.144,q,w+.24,.288,d+.24)
  const base=b<1?.265:b-.14
  const frameAt=(x,h)=>record?.id==='h242'&&(Math.abs(x-link09.l)<.2||Math.abs(x-link09.r)<.2)?Math.min(h,link09.floor):h
  for(let [x,t] of cols){const upper=frameAt(x,top);B('column',x,(base+upper)/2,t,.236,upper-base,.236)}
  for(let y of [b,...(mid?[mid]:[]),top]){
   for(let t of [z-.105,rear+.105])B('belt',c,y-.12,t,w+.075,.24,.289)
   for(let x of [l+.105,r-.105])B('belt',x,frameAt(x,y)-.12,q,.29,.24,d-.07)
  }
 })
}
// Custom preview only. A shaft is open towards the hall on every connected level.
function customFlights(g,h,q,up,down){
 const B=g.box.bind(g),R=g.rod.bind(g),opt=h.opt||{},rise=3.2
 const finish=h.package==='shell'?'concrete':['plank','concrete','steel'][opt.stairMat||0]
 const rail=(a,b)=>R('graphite',a,b,.022,.022,8)
 const x=q.x+q.w/2,end=q.d,shape=opt.stairShape||0
 function flight(base){
   const plate=(cx,y,z,w,d)=>B(finish,cx,base+y-.055,z,w,.11,d)
   const step=rise/18
   if(shape===2){
     const z=end-1.15
     R('steel',[x,base,z],[x,base+rise,z],.095,.095,12)
     const point=(i,r,y)=>[x+Math.sin(i*Math.PI/9)*r,base+y,z+Math.cos(i*Math.PI/9)*r]
     for(let i=0;i<18;i++){
       const y=(i+1)*step
       const corners=[[i,.08],[i,1.07],[i+1,1.07],[i+1,.08]]
       const a=corners.map(([j,r])=>point(j,r,y)),b=corners.map(([j,r])=>point(j,r,y-.09))
       g.face(finish,a.slice().reverse());g.face(finish,b)
       for(let j=0;j<4;j++){const k=(j+1)%4;g.face(finish,[a[j],a[k],b[k],b[j]])}
       if(i>0&&i<17){rail(point(i,1.045,y),point(i,1.045,y+.93));rail(point(i,1.045,y+.93),point(i+1,1.045,y+.93+step))}
     }
     plate(x,rise,end-.11,.9,.22)
     return
   }
   const run=Math.min(2.4,end-1.09),z=end-run,left=q.x+.61,right=q.x+q.w-.61
   const turn=shape===1,u=run/8,v=turn?(right-left-.99)/8:u
   plate(turn?left:x,rise/2,z-.48,turn?.99:q.w-.22,.96)
   if(turn)plate(right,rise,(end+z-.96)/2,.99,run+.96)
   for(let side=0;side<=1;side++){
     const at=(i,y)=>side?(turn?[left+.495+i*v,base+y,z]:[right-.475,base+y,z+i*v]):[left+.475,base+y,end-i*u]
     for(let i=0;i<8;i++){
       const y=(i+1+side*9)*step
       if(!side)plate(left,y,end-(i+.5)*u,.99,u+.003)
       else if(turn)plate(left+.495+(i+.5)*v,y,z-.48,v+.003,.96)
       else plate(right,y,z+(i+.5)*v,.99,v+.003)
       rail(at(i,y),at(i,y+.92));rail(at(i,y+.92),at(i+1,y+step+.92))
     }
   }
   if(turn){
     rail([right-.48,base+rise+.93,z],[right-.48,base+rise+.93,end])
     for(let i=0;i<=8;i++)rail([right-.48,base+rise,z+i*u],[right-.48,base+rise+.93,z+i*u])
   }
 }
 if(down)flight(-rise)
 if(up)flight(0)
 if(!up&&shape!==2){
   const r=q.x+q.w-1.12
   rail([q.x+.08,.99,end],[r,.99,end])
   for(let i=q.x+.08;i<=r;i+=.105)rail([i,0,end],[i,.99,end])
 }
}
// Designer houses: one window on the side wall of each corner room. z is measured from the rear wall.
function sideWindows(layout,depth){
 if(layout.checked||layout.level<0||layout.loft)return []
 const list=[]
 for(const q of layout.rooms){
  if(q.row===2||!'blkoe'.includes(q.code)||q.d<2.3)continue
  const w=Math.min(1.5,q.d*.44),z=q.z+q.d/2
  if(q.x<.001)list.push({side:-1,z,w,b:.77,t:2.4,room:q.index})
  if(Math.abs(q.x+q.w-layout.w)<.001&&!(q.code==='k'))list.push({side:1,z,w,b:.77,t:2.4,room:q.index})
 }
 return list
}
function roomMesh(h){
 const layout=h.layout,{rooms,w,d}=layout,walk=h.scene==='room',opt=h.opt||{},rough=h.package==='shell',rich=!!h.rich
 const g=new Mesh(),B=g.box.bind(g),R=g.rod.bind(g),L=g.local.bind(g),A=g.group.bind(g)
 const ht=walk?(layout.checked?clearStudy(h,layout.level):2.96):1.05,wall=rich?(rough?'bareWall':'wallPaint'):rough?'concrete':['white','plasterWarm','sageWall','plaster','woodWall'][opt.wallTone??1],floor=rough?'concrete':rich?'floorMat':['plank','oak','tiles','porcelain'][opt.floorTone||0]
 const bath=rich?'bathMat':['white','graphite','plasterWarm'][opt.bathTone||0],kitchen=['oat','graphite','woodWall'][opt.kitchenTone??2]
 const furnish=!rough&&h.furniture!==false
 const wallH=walk?ht:.89
 const mural=(x,y,z,w,h)=>{B('umber',x,y,z,w+.04,h+.04,.042);B('linen',x,y,z+.03,w,h,.032);B('forestSoft',x-w*.14,y,z+.058,w*.38,h*.78,.023);B('wineClay',x+w*.17,y-h*.13,z+.06,w*.245,h*.52,.022)}
 const plant=(x,z)=>{R('ceramic',[x,0,z],[x,.44,z],.143,.213,12);for(let i=0;i<18;i++){const c=Math.cos(i*2.4),s=Math.sin(i*2.4);R('fir',[x,.41,z],[x+c*.21,.67+(i%5)*.075,z+s*.22],.013,.048,4);R('moss',[x+c*.21,.67+(i%5)*.075,z+s*.22],[x+c*.33,.975+(i%5)*.075,z+s*.32],.067,.006,4)}}
 const divider=(left,right,y,z,gate,axis)=>{
   if(gate){
    const a=layout.checked?.485:Math.min(.47,(right-left)*.313),c=axis??(left+right)/2
    B(wall,(left+c-a)/2,wallH/2,z,c-a-left,wallH,.101)
    B(wall,(right+c+a)/2,wallH/2,z,right-c-a,wallH,.101)
    if(walk)B(wall,c,(wallH+2.24)/2,z,2*a,wallH-2.24,.102)
    for(let s of [-1,1])B(rough?'concrete':'woodWall',c+s*a,Math.min(wallH,2.24)/2,z,.05,Math.min(wallH,2.24),.122)
   }else B(wall,(left+right)/2,y/2,z,right-left,y,.108)
 }
 const sofa=(x,z,span,back=1)=>{
  B('forestSoft',x,.279,z,span,.421,.851);B('cushion',x,.461,z,span-.11,.159,.815)
  for(let s of [-1,1]){B('forestSoft',x+s*(span/2-.093),.425,z,.182,.518,.89);B('oat',x+s*.231*span,.721,z+.357*back,span*.45,.492,.163)}
 }
 const stool=(x,z)=>{B('oak',x,.457,z,.454,.059,.433);for(let i of [-1,1])for(let j of [-1,1])B('umber',x+.17*i,.222,z+.175*j,.037,.446,.035)}
 g.ceiling=ht
 // A room that is not a rectangle: floor and ceiling follow its outline, a wall stands on every side.
 const wingRoom=q=>{
  const P=q.poly,ring=[...P.slice(2),...P.slice(0,2)],flat=(m,y,up)=>g.face(m,(up?[...ring].reverse():ring).map(([x,z])=>[x,y,z]))
  const ground=rough?'concrete':floor
  flat(ground,0,true);flat('baseRC',-.24,false)
  P.forEach((s,i)=>{const e=P[(i+1)%P.length];g.face('baseRC',[[s[0],-.24,s[1]],[e[0],-.24,e[1]],[e[0],-.001,e[1]],[s[0],-.001,s[1]]])})
  if(walk){flat(rough?'concrete':'white',ht,false)}
  divider(q.x,q.x+q.w,wallH,q.z,true,q.doorAxis-layout.left)
  P.forEach((s,i)=>{
   if(!i)return
   const e=P[(i+1)%P.length],len=Math.hypot(e[0]-s[0],e[1]-s[1])
   L(s[0],0,s[1],Math.atan2(s[1]-e[1],e[0]-s[0]),()=>{
    if(i!==3){B(wall,len/2,ht/2,0,len+.1,ht,.15);return}
    const[,gw,lo,hi]=q.turn.glass,c=-(wing.glass[0]+wing.glass[1])/2,a=c-gw/2,b=c+gw/2,cap=Math.min(ht,hi)
    B(wall,a/2,ht/2,0,a,ht,.16);B(wall,(b+len)/2,ht/2,0,len-b,ht,.16);if(ht>hi)B(wall,c,(ht+hi)/2,0,gw,ht-hi,.16)
    for(let j=0;j<=5;j++)B('frame',a+gw*j/5,(lo+cap)/2,0,.055,cap-lo,.1)
    B('frame',c,cap,0,gw,.055,.1);B('frame',c,.02,0,gw,.04,.1)
    if(walk)B('glass',c,cap/2,0,gw,cap,.03)
   })
  })
  if(walk)for(const[x,z] of [[q.turn.cx-layout.left,q.turn.cz]]){B('white',x,ht-.099,z,.658,.087,.659);B('light',x,ht-.164,z,.52,.044,.522)}
 }
 A('apartment',()=>L(-w/2,0,-d/2,0,()=>{
  if(!layout.checked&&!layout.customShaft)B('baseRC',w/2,-.129,d/2,w+.169,.227,d+.163)
  if(walk&&!layout.checked&&!layout.customShaft)B(rough?'concrete':'white',w/2,ht,d/2,w,.095,d)
  if(layout.twin){
    const c=(link09.l+link09.r)/2-layout.left
    for(const z of [layout.depth1+.05,layout.depth1+layout.mid-.05])
     B(wall,c,wallH/2,z,link09.r-link09.l,wallH,.10)
    if(walk)B('white',c,link09.soffit-link09.floor+.045,layout.depth1+layout.mid/2,link09.r-link09.l,.09,layout.mid)
  }
  for(let q of rooms){
   let {x,z,w:a,d:b,code:k,row}=q,xx=x+a/2,zz=z+b/2
   const ground=rough?'concrete':k==='h'?bath:floor
   const shaft=k==='s'&&(layout.checked||layout.customShaft)
   const down=shaft&&(layout.customShaft?layout.level>(opt.cellar?-1:0):!!layout.level)
   const up=shaft&&(layout.customShaft?layout.level<(h.form==='single'?0:1):!layout.level)
   if(layout.checked||layout.customShaft){
    if(!down&&k!=='p')B('baseRC',xx,-.131,zz,a,.22,b)
    if(walk&&!up)B(rough?'concrete':'white',xx,ht+.046,zz,a,.092,b)
   }
   if(!down&&!(rich&&k==='p'&&!rough))B(ground,xx,-.019,zz,a-.002,.038,b-.002)
   if(!rough&&!shaft&&!rich){
     const jump=k==='h'||opt.floorTone>1?.549:.194
     for(let u=x+jump;u<x+a-.05;u+=jump)B('shade',u,.001,zz,.007,.003,b)
     if(jump>.5)for(let v=z+jump;v<z+b;v+=jump)B('shade',xx,.001,v,a,.003,.007)
   }
   const holes=h.id==='custom'?sideWindows(layout,d).filter(o=>o.room===q.index):(q.side||[]).map(([z,w,b,t])=>({side:1,z,w,b,t}))
   const outerWall=(wx,list,a0=z,b0=z+b)=>{
    for(const o of [...list].sort((m,n)=>m.z-n.z)){
     const l0=o.z-o.w/2,r0=o.z+o.w/2,low=Math.min(ht,o.b),cap=Math.min(ht,o.t)
     B(wall,wx,ht/2,(a0+l0)/2,.149,ht,l0-a0);B(wall,wx,low/2,o.z,.149,low,o.w);a0=r0
     if(ht>o.t)B(wall,wx,(ht+o.t)/2,o.z,.149,ht-o.t,o.w)
     if(cap<=low)continue
     for(const e of [l0+.03,o.z,r0-.03])B('frame',wx,(low+cap)/2,e,.09,cap-low,.05)
     for(const e of [low,cap])B('frame',wx,e,o.z,.1,.05,o.w)
     if(walk)B('glass',wx,(low+cap)/2,o.z,.03,cap-low,o.w-.06)
    }
    B(wall,wx,ht/2,(a0+b0)/2,.149,ht,b0-a0)
   }
   if(q.poly){wingRoom(q);continue}
   if(x<.001||q.outer===-1)outerWall(x,holes.filter(t=>t.side<0))
   // The bedroom wing of the courtyard house stands further out than the entrance beside it.
   if(h.id==='h186'&&row===1&&k==='b'){const e=rooms.find(t=>t.code==='e');outerWall(x,[],e.z+e.d,z+b)}
   if(layout.twin&&Math.abs(x+layout.left-link09.r)<.001)B(wall,x,ht/2,zz,.121,ht,b+.001)
   if(k==='a'){
     const span=2.64,cap=Math.min(ht,2.32)
     for(const s of [-1,1])B('concrete',x+a,ht/2,zz+s*(b+span)/4,.15,ht,(b-span)/2)
     if(ht>cap)B('concrete',x+a,(cap+ht)/2,zz,.15,ht-cap,span)
     for(let i=0;i<12;i++)B('steel',x+a,cap*(i+.5)/12,zz,.072,cap/12-.012,span)
     for(let side of [-1,1])B('white',xx,.003,zz+side*1.16,a-.43,.005,.08)
   }else if(holes.some(t=>t.side>0))outerWall(x+a,holes.filter(t=>t.side>0));else B(wall,x+a,ht/2,zz,.121,ht,b+.001)
   if(walk&&!shaft){B('white',xx,ht-.099,zz,.658,.087,.659);B('light',xx,ht-.164,zz,.52,.044,.522)}
   if(row===2){
    if(layout.voidX){
     const edge=layout.voidX-layout.left
     B('steel',(edge+w)/2,1.078,z+b,w-edge,.054,.067)
     B('railing',(edge+w)/2,.53,z+b,w-edge,1.06,.051)
    }
    continue
   }
   if(shaft){
     B(wall,xx,ht/2,z,a,ht,.159)
     if(layout.customShaft)customFlights(g,h,q,up,down)
     else stairStudy(g,layout,q,rough,walk)
     continue
   }
   divider(x,x+a,wallH,row?z:z+b,true,q.doorAxis==null?undefined:q.doorAxis-layout.left)
   if(layout.checked)facadeStudy(g,layout,q,wall,ht,walk,rough)
   else{
   const side=row?1:-1,outer=row?z+b:z
   const glassSpan=a*q.span
   const door=k==='e',sill=door?0:q.wide?.084:k==='h'?1.41:.749
   for(let s of [-1,1]){
     B(wall,xx+s*(a+glassSpan)/4,ht/2,outer,(a-glassSpan)/2,ht,.167)
     if(glassSpan>.03)B('frame',xx+s*glassSpan/2,ht*.47,outer,.061,ht*.93,.104)
   }
   if(sill&&glassSpan>0)B(wall,xx,Math.min(sill,ht)/2,outer,glassSpan,Math.min(sill,ht),.172)
   if(walk&&glassSpan>.03){
    B(wall,xx,2.677,outer,glassSpan,.563,.171)
    B(door?'oak':'glass',xx,(2.406+sill)/2,outer,glassSpan,2.406-sill,.033)
    if(!door){
     let n=q.wide?Math.max(2,Math.round(glassSpan/1.31)):2
     for(let i=1;i<n;i++)B('frame',xx+glassSpan*(i/n-.5),(2.4+sill)/2,outer,.046,2.4-sill,.094)
     if(furnish&&a>2.7&&['b','l','o'].includes(k)){
      B('brass',xx,2.643,outer-side*.188,Math.min(a-.16,glassSpan+.64),.039,.031)
      for(let s of [-1,1])for(let i=0;i<9;i++){
        const px=xx+s*(glassSpan/2+.165-.036*i)
        const delta=side*(.21+Math.cos(i*1.818)*.043)
        R(i%3?'oat':'cushion',[px,.079,outer-delta],[px,2.642,outer-delta],.043,.035,7)
      }
     }
    }
    for(let y of [sill,2.394])B('frame',xx,y,outer,glassSpan,.059,.101)
   }
   }
   const storage=k==='t'||k==='w'||k==='c'||k==='g'
   L(xx,0,zz,row?Math.PI:0,()=>{
    const l=-a/2,r=a/2,rear=-b/2,f=b/2
    if(k==='s'){
      const stair=['plank','concrete','steel'][opt.stairMat||0]
      for(let i=0;i<14;i++){
       const angle=opt.stairShape===2?i*.368:0
       if(angle||opt.stairShape===2)L(0,0,0,angle,()=>B(stair,Math.min(.48,a*.23),.059+i*.111,0,Math.min(.9,a*.365),.094,.359))
       else if(opt.stairShape===1&&i>=10)B(stair,(i-9)*a*.096,.059+i*.104,rear+.478,a*.119,.107,.795)
       else B(stair,opt.stairShape===1?-a*.127:0,.054+i*.104,f-.144-(i+.5)*(b-.284)/14,Math.min(a*.76,1.097),.108,(b-.284)/14)
      }
      return
    }
    if(rough||k==='e'||k==='a')return
    if(walk&&ht>2.88){
     for(const sign of [-1,1])B('oat',sign*(a*.5-.085),.067,0,.04,.127,b-.15)
     if(k==='b'||k==='l'||k==='o'){
      B('oat',0,2.753,rear+.167,a-.17,.169,.308)
      B('light',0,2.66,rear+.19,a-.223,.014,.024)
     }
    }
    if(rich)return
    if(k==='h'){
     // Fixtures use the far end of the room.
     B(bath,l+a*.207,.43,rear+b*.227,a*.32,.837,Math.min(.619,b*.34))
     B('white',l+a*.208,.87,rear+b*.231,a*.279,.069,.393)
     B('mirror',l+.087,1.59,rear+b*.22,.042,.769,.642)
     B('porcelain',r-a*.204,.083,rear+b*.202,a*.36,.156,b*.346)
     B('glass',r-a*.209,walk?1.08:.515,rear+b*.379,a*.371,walk?2.164:.879,.027)
     R('white',[l+a*.212,.026,b*.037],[l+a*.212,.473,b*.037],.201,.261,14)
     B('white',l+.173,.56,b*.038,.194,.734,.41)
     return
    }
    if(!furnish||a<1.66)return
    if(k==='b'){
      // Keep the approach clear at the foot of the bed.
      const bw=Math.min(a*.589,1.767),bd=Math.min(2.07,b*.637)
      B('carpet',0,.019,rear+b*.405,Math.min(a*.92,bw+.727),.028,bd+.52)
      B('umber',0,.224,rear+.139+bd/2,bw,.378,bd)
      B('forestSoft',0,.476,rear+.134,bw+.14,.841,.132)
      B('oat',0,.516,rear+.135+bd/2,bw,.277,bd-.052)
      B('cushion',0,.671,rear+.264+bd/2,bw+.026,.086,bd*.639)
      B('forestSoft',0,.731,rear+bd*.885,bw+.031,.047,.327)
      for(let s of [-1,1]){
       B('white',s*bw*.225,.725,rear+.416,bw*.393,.153,.345)
       const u=s*(bw*.5+Math.min(.291,(a-bw)*.242))
       B('plank',u,.266,rear+.389,Math.min(.452,(a-bw)*.319),.484,.434)
       R('brass',[u,.5,rear+.389],[u,.796,rear+.389],.035)
       R('light',[u,.721,rear+.389],[u,.917,rear+.389],.124,.091,12)
      }
      if(walk)L(l+.098,0,.049,Math.PI*.5,()=>mural(0,1.57,0,1.281,.932))
    }else if(k==='l'||k==='o'){
      const span=Math.min(2.724,a*.764)
      B('carpet',0,.011,0,a*.714,.026,b*.676)
      for(let s of [-1,1])for(let offset of [.0,.032]){B('oat',0,.026,s*(b*.306-offset),a*.663,.003,.014);B('oat',s*(a*.331-offset),.026,0,.014,.003,b*.61)}
      sofa(0,rear+b*.245,span,-1)
      for(let s of [-1,1])L(s*(span*.5-.36),.685,rear+b*.245-.092,s*.14,()=>B(s>0?'wineClay':'oat',0,0,0,.35,.343,.157))
      if(a>4.8){
       const reach=Math.min(a*.5-.56,2.34)
       for(let s of [-1,1])L(s*reach,0,.179,-s*1.388,()=>{
        for(let wire of [-1,1])for(let side of [-1,1])B('plank',side*.368,.302,wire*.334,.046,.605,.048)
        B('plank',0,.302,0,.81,.071,.73);B('cushion',0,.415,0,.741,.181,.712);B('oat',0,.643,-.333,.74,.547,.127)
        for(let side of [-1,1])B('plank',side*.367,.608,0,.047,.058,.728)
       })
      }
      R('plank',[0,.055,.26],[0,.316,.26],.329,.261,18)
      R('tiles',[0,.321,.26],[0,.386,.26],.507,.507,24)
      R('ceramic',[0,.388,.26],[0,.629,.26],.091,.068)
      plant(r-.405,rear+.398)
      if(a>2.381)L(l+.122,0,0,Math.PI*.5,()=>{mural(0,1.534,0,1.475,.817);B('oak',0,.291,.18,1.742,.533,.395)})
      if(a>5.81&&b>3.69){stool(l+.806,f-.644);stool(r-.812,f-.644)}
    }else if(k==='k'||storage){
     const finish=storage?'plank':kitchen
     B(finish,0,.443,rear+.432,a-.248,.883,.613);B('tiles',0,.925,rear+.432,a-.222,.082,.659)
     for(let i=l+.201;i<r-.121;i+=.518)B('steel',i,.478,rear+.746,.009,.796,.009)
     B('steel',a*.226,.975,rear+.444,a*.265,.034,.412)
     if(walk&&!storage&&ht>2.88){
      for(let i=0;i<3;i++)B('plank',l+.419,1.43+i*.46,0,.475,.428,b-.284)
      B('light',l+.446,1.208,0,.357,.013,b-.446)
      R('steel',[.219,2.055,.301],[.219,walk?ht:2.86,.301],.014)
      R('brass',[.219,1.984,.301],[.219,2.156,.301],.241,.075,18)
      R('light',[.219,1.978,.301],[.219,1.984,.301],.218,.218,18)
     }
     if(b>2.8){B(finish,l+.413,.461,0,.609,.909,b-.269);B('tiles',l+.411,.929,0,.635,.057,b-.267)}
     if(!storage&&a>3.49&&b>4.26){
       R('plank',[.219,0,.301],[.219,.736,.301],.121)
       R('plank',[.219,.736,.301],[.219,.801,.301],.541,.541,24)
       for(let s of [-1,1])stool(.219,.301+s*.758)
     }
     if(k==='w'){B('white',0,.439,rear+.427,.621,.871,.683);R('graphite',[0,.403,rear+.76],[0,.403,rear+.803],.219,.217,18)}
    }else{plant(l+.337,rear+.427);if(walk)L(r-.089,0,0,-Math.PI*.5,()=>mural(0,1.546,0,.643,.97))}
   })
  }
 }))
 return g
}
