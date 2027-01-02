// Apartment interiors: rooms, doors, furniture of three styles and the WebGL 1 renderer. Metres, Y up, no imports.
// Loaded only when a visitor opens 3D. Geometry and circulation come from the approved prototype: a passage is
// planned once and used by the wall, the threshold, the furniture and the camera, so change them only together.
const global=globalThis
const PI=Math.PI,clamp=(a,b,c)=>Math.max(b,Math.min(a,c))
const palettes=[
 ['efe8dc','faf6eb','997153','eee4d4','959889','b28a48','30312d','c6b39d','6b795f','ede3d8','ded6c9','764d36'],
 ['cdc7bc','ece8dd','73503a','b7aea2','98553b','b99363','242422','393936','716557','c8bcb1','b9afa4','533822'],
 ['e6decd','f6efdd','c69e71','e7ddc9','909079','806347','3f392d','baac93','768163','e2cfaf','d6c8b1','9b764e']
]
const css=c=>'#'+c
// One global entrance, found before assigning internal doors, windows or furniture.
// Segments are clockwise, starting at the upper left of each room. Distances in metres.
function findEntrance(src){
 const rooms=src.map(v=>({...v,w:Math.max(+v.w,.5),d:Math.max(+v.d,.5)}))
 let candidates=[]
 for(let [index,g] of rooms.entries()){
   if(!['hall','living','kitchen','study'].includes(g.type)||g.kit)continue
   const X=g.x,Z=g.y,R=X+g.w,B=Z+g.d
   for(let side=0;side<4;side++){
     const span=side%2?g.d:g.w,depth=side%2?g.w:g.d
     const beyond=rooms.flatMap((v,j)=>{
       if(j===index)return []
       const x=v.x,z=v.y,r=x+v.w,b=z+v.d
       const [lo,hi,near,far]=[[x-X,r-X,Z-b,Z-z],[z-Z,b-Z,x-R,r-R],[R-r,R-x,z-B,b-B],[B-b,B-z,X-r,X-x]][side]
       if(far<=.001||hi<=.001||lo>=span-.001)return []
       return [{lo,hi,near,far}]
     })
     let open=[[0,span]]
     for(let {lo,hi,near} of beyond){
       if(near>=.99)continue
       open=open.flatMap(([a,b])=>hi<=a||lo>=b?[[a,b]]:[[a,lo],[hi,b]].filter(([p,q])=>q>p))
     }
     for(let [a,b] of open){
       let gap=b-a
       if(gap<.9||depth<.89)continue
       const u=(a+b)/2, width=Math.min(1.088,gap-.118)
       const direct=beyond.every(v=>v.hi<=u-width*.5||v.lo>=u+width*.5)
       let score=({hall:80,living:30,kitchen:24,study:6})[g.type]+(direct?10:0)+Math.min(gap,1.32)*7+Math.min(depth,2.5)*2+(side===2?1.3:side===0?1:.4)
       if(g.type==='living'){
         // Preserve a clear path between the door and the internal circulation.
         // Prefer a long living-room wall next to the internal hall over a glazed end.
         score+=Math.min(span,6)*.78
         for(const a of rooms)if(a.type==='hall'){
           const overlap=(s,t,u,v)=>Math.min(t,v)-Math.max(s,u)>.85
           if(side%2&&(Math.abs(a.y-B)<.16||Math.abs(a.y+a.d-Z)<.16)&&overlap(X,R,a.x,a.x+a.w))score+=7
           if(!(side%2)&&(Math.abs(a.x-R)<.16||Math.abs(a.x+a.w-X)<.16)&&overlap(Z,B,a.y,a.y+a.d))score+=7
         }
       }
       if(depth<1.18)score-=4
       if(!direct)score-=2
       if(g.type!=='hall'&&span<2.1)score-=7
       if(g.type!=='hall'&&depth<2.9)score-=7
       if(g.door===side)score+=1000 // wall with the entrance door on the developer's drawing
       candidates.push({index,side,u,width,x:[X+u,R,R-u,X][side],z:[Z,Z+u,B,B-u][side],score,depth,span,direct,kind:g.type,reveal:(gap-width)*.5})
     }
   }
 }
 return candidates.sort((a,b)=>b.score-a.score)[0]
}
export {findEntrance,fitView}


// Every shared passage has one source in floor coordinates. Never select a
// door independently on the other side of the same wall.
function planCirculation(rooms,layoutId){
 const doors=rooms.map(()=>[[],[],[],[]]),links=[],candidates=[],layouts=[]
 const components=rooms.map((_,i)=>i)
 for(let i=0;i<rooms.length;i++)for(let j=i+1;j<rooms.length;j++){
   const a=rooms[i],b=rooms[j],x=Math.max(a.x,b.x),z=Math.max(a.y,b.y)
   const dx=Math.min(a.x+a.w,b.x+b.w)-x,dz=Math.min(a.y+a.d,b.y+b.d)-z
   if(Math.abs(Math.min(dx,dz))>.002||Math.max(dx,dz)<.70)continue
   const s=dx>dz?a.y<b.y?2:0:a.x<b.x?1:3
   const types=[a.type,b.type],has=t=>types.includes(t),span=Math.max(dx,dz)
   const seam=a.type===b.type&&(has('hall')||has('balcony')||has('living'))
   const glass=has('balcony')&&!seam
   const open=has('living')&&has('kitchen')
   let priority=seam?0:open?1:glass?has('living')?13:has('kitchen')?14:has('bedroom')?15:16:
      has('hall')?has('living')?2:3:has('living')?4:has('kitchen')?5:has('study')?6:has('bedroom')?7:9
   // A dressing room belongs to its bedroom; a storage room and a walk-in closet of the hall to the hall.
   if(a.kit||b.kit){const to=(a.kit?b:a).type;priority=((a.kit||b.kit)==='d'?{bedroom:3.5,hall:5,bath:8}:{hall:3.5,kitchen:5,bath:8})[to]??7}
   if(!seam&&span<.98)priority+=1.3
   if(glass&&span<1.23)priority+=3.1
   candidates.push({i,j,s,span,seam,glass,open,weight:priority-Math.min(4,span)*.12,
      x:dx>dz?x+dx/2:a.x+(s===1?a.w:0),z:dx>dz?a.y+(s===2?a.d:0):z+dz/2})
 }
 candidates.sort((a,b)=>a.weight-b.weight)
 // Nobody walks through a bathroom to another room: its second door is only the last resort.
 const bathDoors=rooms.map(r=>r.type==='bath'?0:-1e9)
 for(let c of [...candidates,...candidates.map(c=>({...c,last:true}))]){
   let {i,j,s,x,z,span,open,seam,glass}=c
   if(components[i]===components[j]||!c.last&&(bathDoors[i]>0||bathDoors[j]>0))continue
   bathDoors[i]++;bathDoors[j]++
   const group=components[j]
   for(let t=0;t<components.length;t++)if(components[t]===group)components[t]=components[i]
   const ideal=glass?1.62:rooms[i].type==='living'||rooms[j].type==='living'?1.17:1.015
   c.width=seam||open?span:Math.min(ideal,span-Math.min(.18,Math.max(.022,span-.94)))
   // Align traffic to one edge of four tight bedrooms. Apply to both
   // rooms in world coordinates, never to a single face of a doorway.
   let slide=0
   if(layoutId==='am-b43bc31daa/12'&&((i===1&&j===5)||(i===5&&j===6))){
     slide=.356
   }else if(layoutId==='am-e536f325ff/0'&&((i===0&&j===1)||(i===1&&j===13))){
     if(glass)c.width=1.105
     slide=.664
   }else if(layoutId==='am-f75f7e7340/3'&&i===2&&j===3){
     slide=1.04
   }else if((layoutId==='am-14ba2b76f9/0'&&(i===2||j===2))||(layoutId==='am-280224ca6f/4'&&(i===7||j===7))){
     if(glass)c.width=1.084
     slide=.681
   }
   if(slide){
     const n=Math.max(0,Math.min(slide,(span-c.width)/2-.082))
     if(s%2)c.z=z+=n
     else c.x=x+=n
   }
   links.push(c)
   for(let [k,h,to] of [[i,s,j],[j,(s+2)%4,i]]){
     const r=rooms[k],u=[x-r.x,z-r.y,r.x+r.w-x,r.y+r.d-z][h]
     doors[k][h].push({j:to,u,len:span,width:c.width,seam,open,glass})
   }
 }
 for(let row of doors)for(let wall of row)wall.sort((a,b)=>a.u-b.u)
 return {doors,links,layouts}
}


function parts(o){
 const rooms=o.rooms.map(r=>({...r,x:+r.x,y:+r.y,w:Math.max(.5,+r.w),d:Math.max(.5,+r.d)}))
 const l=Math.min(...rooms.map(r=>r.x)),r=Math.max(...rooms.map(r=>r.x+r.w)),t=Math.min(...rooms.map(r=>r.y)),b=Math.max(...rooms.map(r=>r.y+r.d))
 const entry=findEntrance(rooms),circulation=planCirculation(rooms,String(o.seed||""))
 let joined=false
 let entryView
 const cut=!rooms[o.room], day=o.day!==false,style=+o.style||0,classic=style===0,modern=style===1,japan=style===2
 // Stable, unit-specific detailing. Materials, joinery and composition share a seed.
 const key=String(o.seed??rooms.map(v=>[v.type,v.x,v.y,v.w,v.d].join(',')).join('|'))
 let unit=7919
 for(let j=0;j<key.length;j++)unit=(unit*131+key.charCodeAt(j))%2147483647
 unit=(Math.imul(unit^(unit>>>13),1597334677)>>>0)%2147483647
 const pick=(a,n=1)=>a[Math.floor(unit/n)%a.length]
 let [paint,white,oak,linen,tone,brass,black,grey,olive,floor,rug,walnut]=palettes[style]
 let accent=pick([['6f8882','887394','4e6a7a','b69268','9e715e','7d8571'],['90472f','5b655f','3e525e','956338','883e37','41544a'],['859076','997656','98917d','626a56','a38a71','716965']][style])
 let cloth=pick([['ecdcca','d5cfbe','c2c8be','e8e1d4'],['ada79d','d4cec1','847d73','beb0a3'],['f2ecdf','d8c8ab','e4d9ca','d6cebb']][style],7)
 let wood=pick([oak,classic?'905f36':modern?'533c2e':'b58f62',classic?'a88563':modern?'63483a':'d5b482'],31)
 
 // Upholstery, accent, architectural timber and secondary finish paired with the selected design board.
 const samples={
  '0-living':'dfd4bd 61573d 8f6445 6d644c','s0-living':'e5d2b8 817250 a57547 947352','x0-living':'f0e6da 776240 715038 6d7155',
  m0:'ebdfd2 52602e 9a805e 636839',m1:'e3d8c7 8f9d9b 897058 607370',m2:'514935 897640 6b4e36 494332',m6:'f0e6d9 a17f51 996943 605243',m7:'5f603e 887b56 8f654b 726f48',m8:'beb09b 756544 79523b 7a735f',
  b1:'cdc9b6 586447 78563b 585e40',b2:'8b5b3e 735138 855436 754228',b3:'344962 526782 59412e 364353',b4:'e4dbca c5ac90 aa8960 c8af91',b6:'58573a 443e2a 735034 494c2e',b7:'efe6d7 bfa882 7b5037 b9aa94',b8:'ede0cf 885734 a97649 8f6949',trio0:'ecdbca a78668 9d7952 6e6a48',
  '1-living':'c5bcad 6a594d 663c29 b2a493','s1-living':'d5caba a89177 65412f 9c795e','x1-living':'ccc2b4 954526 81553c a48669',
  c0:'dfd7ca 654232 70503c b9aea0',c1:'965839 63351f 573822 984f30',c2:'334933 836d51 654127 293c33',c6:'e0d3bd 925136 57321d d3c2ac',c7:'49443f 904023 61341f 473f36',c8:'dfd6c8 8e4a26 784b31 dbd0bf',
  l0:'cfbfae 864632 5f4030 ad9277',l1:'e4dbcc 41462f 895c40 d3ccbe',l2:'85533d 6e472f 523522 724a33',l3:'853922 be7044 7a482c 733925',l4:'c7c1b8 2b5960 553924 305359',l5:'203548 8c623d 734931 22384c',l6:'e8dfd4 a63726 704832 bfa690',l7:'b27a44 544533 78432c 975932',l8:'ddd3be 785036 6d4833 b9afa0',trio1:'d8c7b0 78322b 513421 b59881',
  '2-living':'e9dfcf 928267 cca570 cbb491','s2-living':'efe5d1 a08a64 c69b6f b9a788','x2-living':'e8d9c7 79644b b68754 a8977a',firdus:'e6d6bf 99704b b57c4c a68b6a',
  j0:'eee7d5 9f8867 9d7148 775539',j1:'a99a82 615641 9d764c 776446',j2:'dfd6c6 646033 af8453 797957',j6:'e1d4c0 947e60 9c693c a88f6f',j7:'ded1bf 82704e 967044 776653',j8:'b89975 614530 8e6541 a28b78',
  k0:'d1bfa6 796648 7d5339 8f7552',k1:'d1b68c a27349 a16e41 94704a',k2:'eae1cf 927653 b9885f b9a183',k3:'62503b c19f76 6b452a 534433',k4:'dfd1b7 8a7052 b08655 a1855f',k5:'47352c 846848 704a30 4d372d',k6:'717355 4c543a 825837 69714d',k8:'d9cfbd 594836 a67f55 baaa8e',trio2:'e2d6c4 737252 ba9162 a69072',
  '0-bedroom':'e3dbcd 858258 724d38 897650','s0-bedroom':'dcc6a6 a57a4e 875e3f b4997c','x0-bedroom':'d7c7b0 7d7152 996740 988164',m4:'efe1c7 866b48 784b34 b89c75',
  '1-bedroom':'aa9280 784f36 603a23 715449','s1-bedroom':'b39772 734125 5e331e 7f5636','x1-bedroom':'c3b7a5 92775a 77523a 867258',c4:'aca497 574a40 5d3929 8a7460',
  '2-bedroom':'e7d8bf a58a67 c59c71 bfa982','s2-bedroom':'e5d4b9 c4a585 be9363 bba88a','x2-bedroom':'e7d3bb 826545 b88b5a b49173',j4:'baa27e 7d6245 906742 746554'
 }
 const baseBoard={wood,grey,cloth,accent,paint,walnut,oak}
 function finish(kind){
   let ref=o.design?.[kind]||o.design?.living
   const data=samples[ref]||samples[o.design?.living]
   ;({wood,grey,cloth,accent,paint,walnut,oak}=baseBoard)
   if(data){[cloth,accent,wood,grey]=data.split(' ');oak=wood}
   if(kind==='bath'){
      grey=modern?(ref==='x1-bath'?'756458':ref==='s1-bath'?'645044':'5c5047'):classic?'cdbca5':'c4b299'
      if(classic||japan)paint=ref==='j5'?'cfbfaa':'e5dbca'
   }
   if(kind==='kitchen'){
     if(['c3','x1-kitchen','1-kitchen'].includes(ref)){wood='56321d';walnut='452d21';grey='39332c'}
     else if(['m3','m5','0-kitchen','x0-kitchen','s0-kitchen'].includes(ref)){wood='d2c3ad';grey='ebe4db';paint='f2ede3'}
     else if(['j3','s2-kitchen','x2-kitchen','2-kitchen'].includes(ref)){wood='c7a274';walnut='a37a50';grey='c6b191'}
     else if(ref==='b5'){wood='8a8a7e';grey='9d9c92'}
   }
 }
 finish('living')


 const groups=[[],[]],colors={}
 let batch=0,seed=unit||4719934
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 // Relative transform used to place local, hand-modelled pieces.
 let M=[1,0,0,0,1,0,0,0,1,0,0,0]
 function move(x,y,z,a,f,tilt=0){
   let u=M,c=Math.cos(a),s=Math.sin(a),t=Math.cos(tilt),v=Math.sin(tilt)
   const B=[c,0,-s,s*v,t,c*v,s*t,-v,c*t,x,y,z]
   M=B.map((n,i)=>{let j=i%3,k=i-j;return u[j]*B[k]+u[j+3]*B[k+1]+u[j+6]*B[k+2]+(i>=9?u[i]:0)})
   f(); M=u
 }
 function mesh(c,k=0){
   let col=colors[c]||(colors[c]=[parseInt(c.slice(0,2),16)/255,parseInt(c.slice(2,4),16)/255,parseInt(c.slice(4),16)/255])
   function vert(v){const [x,y,z,i,j,h]=v,u=M;groups[batch].push(x*u[0]+y*u[3]+z*u[6]+u[9],x*u[1]+y*u[4]+z*u[7]+u[10],x*u[2]+y*u[5]+z*u[8]+u[11],i*u[0]+j*u[3]+h*u[6],i*u[1]+j*u[4]+h*u[7],i*u[2]+j*u[5]+h*u[8],col[0],col[1],col[2],k)}
   return (a,b,c,d)=>{vert(a);vert(b);vert(c);vert(a);vert(c);vert(d)}
 }
 const axes=[[1,0,0],[0,1,0],[0,0,1]]
 function box(x,y,z,w,h,d,c,k=0,round=0){
   if(Math.min(w,h,d)<=.0001)return
   let q=mesh(c,k),R=Math.min(round,.48*Math.min(w,h,d))
   if(cut)R=0
   const size=[w/2,h/2,d/2]
   for(let a=0;a<3;a++)for(let s of [-1,1]){
     let b=(a+1)%3,e=(a+2)%3
     const vx=(i,j)=>{
       let v=[0,0,0];v[a]=s*size[a];v[b]=i;v[e]=j
       const n=v.map((p,l)=>p-clamp(p,-size[l]+R,size[l]-R)),mg=Math.hypot(...n)
       if(!R)n[a]=s
       else for(let l=0;l<3;l++){v[l]+=n[l]*(R/mg-1);n[l]/=mg}
       return [v[0]+x,v[1]+y,v[2]+z,...n]
     }
     const grid=l=>R?[-size[l],-size[l]+R,size[l]-R,size[l]]:[-size[l],size[l]]
     let u=grid(b),v=grid(e)
     for(let i=1;i<u.length;i++)for(let j=1;j<v.length;j++)q(vx(u[i-1],v[j-1]),vx(u[i],v[j-1]),vx(u[i],v[j]),vx(u[i-1],v[j]))
   }
 }
 function round(x,y,z,rx,ry,rz,c,k=0){
   let q=mesh(c,k),N=cut?8:18,A=cut?4:10
   function point(i,j){let a=i*PI*2/N,b=PI*(j/A-.5),u=Math.cos(b)*Math.cos(a),v=Math.sin(b),w=Math.cos(b)*Math.sin(a),m=Math.hypot(u/rx,v/ry,w/rz);return [x+u*rx,y+v*ry,z+w*rz,u/rx/m,v/ry/m,w/rz/m]}
   for(let i=0;i<N;i++)for(let j=0;j<A;j++)q(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1))
 }
 function cyl(x,y,z,r,h,c,k=0,upper=r,N=cut?9:26){
   if(h<.00001||r<.00001)return
   const q=mesh(c,k)
   for(let j=0;j<N;j++){
     const p=(i,t,cap=0)=>{let a=i*2*PI/N,u=Math.cos(a),v=Math.sin(a),b=t?upper:r;return [x+b*u,y+h*t,z+b*v,cap?0:u,cap||(r-upper)/h,cap?0:v]}
     q(p(j,0),p(j,1),p(j+1,1),p(j+1,0))
     for(let i of [-1,1]){let t=i===1?1:0,v=[x,y+h*t,z,0,i,0];q(v,p(j,t,i),p(j+1,t,i),v)}
   }
 }
 // Thin radiused surfaces, open rings and oval profiles. Avoid costly bevels in the overview.
 function oval(x,y,z,rx,rz,h,c,k=0){
   if(Math.min(rx,rz,h)<=0)return
   const q=mesh(c,k),N=cut?12:30
   const p=(i,j,sgn=0)=>{let a=i*2*PI/N,u=Math.cos(a),v=Math.sin(a),m=Math.hypot(u/rx,v/rz);return [x+rx*u,y+h*j,z+rz*v,sgn?0:u/rx/m,sgn,sgn?0:v/rz/m]}
   for(let j=0;j<N;j++){
     q(p(j,0),p(j,1),p(j+1,1),p(j+1,0))
     for(let s of [-1,1]){let f=s===1?1:0,v=[x,y+h*f,z,0,s,0];q(v,p(j,f,s),p(j+1,f,s),v)}
   }
 }
 function hoop(x,y,z,rx,rz,th,h,c,k){
   let q=mesh(c,k),N=cut?12:48
   const p=(i,e,f,n,g)=>{let a=i*2*PI/N,u=Math.cos(a),v=Math.sin(a);return [x+(rx-e*th)*u,y+h*f,z+(rz-e*th)*v,n*u,g,n*v]}
   for(let i=0;i<N;i++)for(let e of [0,1]){
     let s=e?-1:1
     q(p(i,e,0,s,0),p(i,e,1,s,0),p(i+1,e,1,s,0),p(i+1,e,0,s,0))
     q(p(i,0,e,0,-s),p(i,1,e,0,-s),p(i+1,1,e,0,-s),p(i+1,0,e,0,-s))
   }
 }
 function turned(x,y,z,h,r){
   cyl(x,y,z,r*.56,h,walnut,2,r,cut?6:12)
   if(!cut){
    cyl(x,y,z,r*.69,.042,brass,6)
    cyl(x,y+h*.79,z,r*1.14,h*.09,brass,6)
    round(x,y+h*.69,z,r*.97,h*.079,r*.97,wood,2)
   }
 }
 function carpet(x,z,w,d){
   if(classic){
    box(x,.009,z,w,.016,d,rug,11)
    for(let i of [-1,1])for(let j of [0,1]){
      let gap=.042+.058*j,col=j?grey:accent
      box(x+i*(w/2-gap),.018,z,.013,.002,d-2*gap,col,11)
      box(x,.018,z+i*(d/2-gap),w-2*gap,.002,.013,col,11)
    }
   }else if(modern){
     oval(x,.002,z,w*.5,d*.5,.017,rug,11)
     oval(x+w*.13,.019,z-d*.15,w*.36,d*.29,.003,grey,11)
   }else{
     for(let i=0;i<3;i++){
       const u=x+(i-1)*w/3
       box(u,.009,z,w/3-.006,.018,d,i===1?'c6b291':'d9c6a4',11)
       for(let j of [-1,1])box(u,.019,z+j*(d*.5-.044),w/3-.006,.002,.044,walnut,11)
     }
   }
 }
 function shade(x,y,z,w,d,power=.28){
   batch=1
   let q=mesh('000000',7)
   let p=(i,j)=>[x+i*w*.67,y+.003,z+j*d*.67,i,power,j]
   q(p(-1,-1),p(-1,1),p(1,1),p(1,-1)); batch=0
 }
 function stack(x,y,z,n=3){
   for(let j=0;j<n;j++)move(x,y+.027+j*.049,z,(rnd()-.55)*.4,()=>{
     box(0,0,0,.244,.042,.176,[olive,white,grey,black][j%4])
     if(!cut)box(-.002,.001,.001,.237,.033,.177,'e7ded0')
   })
 }
 function plant(x,y,z,s){
   shade(x,y,z,s*.48,s*.48)
   cyl(x,y,z,.131*s,.32*s,japan?'6b5540':'b29c86',3,.183*s)
   cyl(x,y+.32*s,z,.159*s,.009*s,'493323')
   for(let i=0;i<(cut?4:11);i++){
     let len=s*(.30+rnd()*.48)
     move(x,y+.29*s,z,i*2.4,()=>{
       cyl(0,0,0,.006*s,len,'635a35',0,.002*s,5)
       for(let j=0;j<(cut?1:2);j++)move(0,len-.08*j*s,0,j*PI,()=>{
         round(0,0,.129*s,.068*s,.018*s,.144*s,['64713e','718051','4c623a','8c9960'][i%4],12)
       },-.17-rnd()*.84)
     },.1+.23*rnd())
   }
 }
 function vessel(x,y,z,s,c=grey){
   round(x,y+s*.135,z,s*.109,s*.144,s*.109,c,3)
   cyl(x,y+s*.171,z,s*.071,.131*s,c,3,.039*s)
   cyl(x,y+.302*s,z,.033*s,.002,'5b5040')
 }
 function pendant(x,z,h,r){
   const variant=pick([0,1,2],41)
   if(variant===2&&modern){
     const len=r*2.6
     for(let s of [-1,1])cyl(x+s*len*.4,h,z,.005,2.845-h,black,6)
     box(x,h,z,len,.037,.051,black,6)
     for(let j=-1;j<=1;j++){
       const xx=x+j*len*.33,drop=j===0?.143:.062
       cyl(xx,h-drop,z,.018,drop,black,6)
       round(xx,h-drop-.036,z,.078,.076,.078,'ffefda',5)
     }
     return
   }
   if(variant===1&&japan){
     for(let j of [-1,1]){
       const xx=x+r*.59*j,base=h+j*.079
       cyl(xx,base,z,.006,2.847-base,walnut,2)
       cyl(xx,base-.181,z,.154,.371,'ffeacd',5)
       for(let k of [-1,1])cyl(xx,base+k*.184,z,.161,.017,wood,2)
     }
     return
   }
   if(variant===1&&classic){
     cyl(x,h,z,.008,2.845-h,brass,6)
     cyl(x,h,z,r,.2,'f8e3bf',5,r*.85)
     for(let a of [0,.201])cyl(x,h+a,z,a?r*.866:r*1.02,.017,brass,6)
     round(x,h-.016,z,.074,.064,.074,brass,6)
     return
   }
   if(!modern)cyl(x,h,z,.007,2.845-h,black,6)
   cyl(x,2.802,z,.085,.039,black,6)
   if(classic){
     cyl(x,h,z,r*.19,.105,brass,6)
     for(let i=0;i<7;i++)move(x,h+.035,z,i*PI*2/7,()=>{
       box(0,0,r*.46,.013,.019,r*.92,brass,6)
       cyl(0,0,.92*r,.018,.138,brass,6)
       round(0,.166,.92*r,.079,.078,.079,'ffedce',5)
     })
   }else if(modern){
    const R=r*1.16
    for(let i of [0,1])move(x+(i?R*.52:0),h+i*.181,z-i*R*.2,i*.7,()=>{
      const radius=R*(i?.69:1)
      hoop(0,0,0,radius,radius,.035,.037,black,6)
      hoop(0,-.009,0,radius-.004,radius-.004,.026,.011,'ffe1b6',5)
      for(let s of [-1,1])cyl(s*radius*.93,.034,0,.0026,2.806-h-i*.181,black,6,.003,5)
    })
   }else{
    round(x,h,z,r,r*.74,r,'ffefd1',5)
    for(let i=-7;i<=7;i++)cyl(x,h+r*.09*i,z,r*Math.sqrt(1-Math.pow(i*.09/.74,2))+.002,.003,'bc996e')
    cyl(x,h+r*.69,z,.041,.039,walnut,2)
   }
 }
 function framed(x,y,z,w,h,c,col=wood){
   box(x,y,z,w,h,.04,col,2)
   box(x,y,z+.023,w-.032,h-.032,.006,white)
   box(x,y,z+.029,w*.91,h*.914,.008,c,9)
   shade(x,0,z,w*.95,.105,.23)
 }
 function panel(x,y,z,w,h,c,th=.024){
   for(let i of [-1,1]){
    box(x+i*w/2,y,z,th,h,.018,c)
    box(x,y+i*h/2,z,w+th,th,.018,c)
   }
 }
 function lamp(x,y,z){
   if(classic){
     cyl(x,y,z,.107,.027,brass,6);cyl(x,y,z,.019,.31,brass,6)
     round(x,y+.112,z,.071,.088,.071,white,3)
     cyl(x,y+.23,z,.17,.208,'ffedd0',5,.119)
   }else if(modern){
     cyl(x,y,z,.076,.176,black,6,.051)
     cyl(x,y+.18,z,.138,.015,'ffdeaf',5)
     cyl(x,y+.194,z,.155,.072,black,6,.134)
   }else{
     cyl(x,y,z,.079,.095,wood,2)
     round(x,y+.198,z,.132,.177,.132,'ffedcb',5)
     if(!cut)for(let i=-2;i<=2;i++)hoop(x,y+.195+i*.048,z,.133-.005*i*i,.133-.005*i*i,.01,.005,walnut,2)
   }
 }
 function chair(x,z,a,s=1){
   move(x,0,z,a,()=>{
     shade(0,.019,0,.59*s,.63*s)
     if(classic){
       oval(0,.391,0,.256*s,.241*s,.106,cloth,1)
       move(0,.728,-.217*s,0,()=>{
         oval(0,0,0,.238*s,.264*s,.048,wood,2)
         oval(0,.046,0,.207*s,.232*s,.048,accent,1)
       },PI/2)
       for(let j of [-1,1])for(let i of [-1,1])turned(i*.158*s,.015,j*.15*s,.384,.034)
     }else if(modern){
       cyl(0,.018,0,.206*s,.036,black,6)
       cyl(0,.047,0,.039,.342,black,6,.079)
       oval(0,.375,0,.268*s,.267*s,.112,accent,1)
       // Wrap-around upholstered tub back
       for(let i=-5;i<=5;i++)move(0,0,0,i*.272,()=>box(0,.583+.081*Math.cos(i*.292),-.23*s,.085*s,.294,.076*s,accent,1,.024))
     }else{
       box(0,.38,0,.484*s,.071,.48*s,wood,2,.02)
       box(0,.431,0,.436*s,.063,.424*s,cloth,1,.022)
       for(let j of [-1,1])for(let i of [-1,1])cyl(i*.197*s,.012,j*.191*s,.021,j<0?.786:.377,wood,2,.024,7)
       for(let j=0;j<2;j++)box(0,.675+.104*j,-.195*s,.478*s,.076,.041,wood,2,.019)
     }
   })
 }
 function sofa(x,z,width,a,depth=.97,extension=0){
   move(x,0,z,a,()=>{
    let w=width,d=depth
    if(w<.86){chair(0,0,0,.765);return}
    shade(0,.027,0,w+.12,d+.18,.43)
    if(classic){
      // Chesterfield profile with rolled arms, carved feet and buttoned back.
      for(let s of [-1,1])for(let j of [-1,1])turned(s*(w*.5-.129),.021,j*d*.36,.176,.052)
      box(0,.244,0,w-.047,.162,d,cloth,1,.046)
      box(0,.549,-d*.383,w-.11,.676,.208,cloth,1,.099)
      if(!cut)for(let j=0;j<3;j++)for(let i=0;i<Math.floor((w-.39)/.136);i++){
        let u=-w*.5+.25+i*.136+(j%2)*.061
        round(u,.527+.12*j,-d*.383+.103,.011,.011,.009,grey,1)
      }
      for(let s of [-1,1]){
        box(s*(w-.199)/2,.473,0,.173,.429,d,cloth,1,.083)
        move(s*(w-.25)*.5,.699,-d*.505,0,()=>{
          cyl(0,0,0,.116,d*1.02,cloth,1,.116,cut?9:22)
          cyl(0,d*1.02,0,.105,.01,white,1)
          cyl(0,d*1.03,0,.097,.012,cloth,1)
        },PI/2)
        box(s*(w-.382)*.25,.348,.082,(w-.401)*.5,.21,d*.786,cloth,1,.087)
      }
    }else if(modern){
      // Low, asymmetric modules including a deep chaise on larger footprints.
      let n=w>2.25?3:2,m=w/n
      for(let j=0;j<n;j++){
        let xx=-w*.5+(j+.5)*m,ext=j===n-1?extension:0,col=j===n-1?grey:cloth
        shade(xx,.025,ext*.5,m+.042,d+ext+.091,.38)
        box(xx,.09,ext*.5,m-.131,.116,d+ext-.11,black,2)
        box(xx,.273,ext*.5,m-.008,.352,d+ext,col,1,.085)
        box(xx,.541,-d*.351,m-.009,.444,d*.29,col,1,.081)
        if(j!==n-1)box(xx,.735,-d*.284,m-.013,.216,d*.184,cloth,1,.075)
      }
      box(-w*.5+.113,.501,.026,.218,.333,d-.059,cloth,1,.082)
    }else{
      // Joinery, individual spindles, low cushions and a timber tea ledge.
      for(let s of [-1,1])box(s*w*.365,.087,0,.064,.139,d*.77,walnut,2,.012)
      box(0,.164,0,w,.089,d,wood,2,.018)
      box(0,.675,-d*.416,w-.04,.078,.079,wood,2,.013)
      for(let j=0;j<=Math.max(5,Math.floor(w/.09));j++){
       let xx=-w*.469+j*w*.938/Math.max(5,Math.floor(w/.09))
       box(xx,.437,-d*.416,.027,.466,.033,walnut,2)
      }
      for(let s of [-1,1]){
        box(s*w*.211,.286,.04,w*.42,.171,d*.81,cloth,1,.076)
        move(s*w*.212,.519,-d*.227,0,()=>box(0,0,0,w*.423,.462,.16,cloth,1,.072),-.17)
        box(s*(w*.5-.042),.324,d*.353,.05,.274,.053,wood,2)
        box(s*(w*.5-.042),.479,0,.082,.049,d*.831,wood,2,.012)
      }
    }
    if(w>1.21)for(let s of [-1,1])move(s*(w*.5-(classic?.493:.411)),japan?.539:.621,d*.071,-s*.366,()=>{
      let a=modern?.371:.402
      if(modern&&s===1)round(0,0,0,.161,.162,.137,accent,1)
      else box(0,0,0,a,a,.194,s<0?accent:japan?olive:grey,1,.092)
    },-.31)
   })
 }
 function coffee(x,z,s){
   shade(x,.023,z,s*1.014,s*1.035)
   if(classic){
     for(let i of [-1,1])for(let j of [-1,1])turned(x+i*s*.185,.024,z+j*.303*s,.384,.034)
     oval(x,.127,z,.272*s,.417*s,.023,wood,2)
     oval(x,.408,z,.346*s,.498*s,.032,brass,6)
     oval(x,.44,z,.341*s,.493*s,.049,white,3)
     if(s>.61){stack(x,.491,z-.191*s,2);vessel(x,.491,z+.145*s,.684,accent)}
   }else if(modern){
     box(x-.088*s,.153,z-.097*s,.526*s,.273,.737*s,black,2,.026)
     box(x-.088*s,.316,z-.097*s,.546*s,.064,.765*s,grey,3,.018)
     cyl(x+.188*s,.028,z+.197*s,.16*s,.38,walnut,2)
     cyl(x+.188*s,.408,z+.197*s,.271*s,.045,white,3)
     if(s>.64){stack(x-.102*s,.351,z-.176*s,2);vessel(x+.18*s,.454,z+.201*s,.537,black)}
   }else{
     for(let j of [-1,1])box(x,.132,z+j*.231*s,.478*s,.216,.087,walnut,2,.027)
     oval(x,.239,z,.361*s,.522*s,.082,wood,2)
     if(s>.62){
       cyl(x,.323,z,.216*s,.026,walnut,2)
       vessel(x,.35,z-.083*s,.638,grey)
       for(let a of [-1,1])cyl(x+a*.089*s,.352,z+.071*s,.044,.069,white,3,.048)
     }
   }
 }
 function battens(x,z,width,h,n,col=wood){
   for(let j=0;j<n;j++)box(x+width*((j+.5)/n-.5),h*.5,z,width*.569/n,h,.042,col,2)
 }
 function mediaWall(x,z,w){
   move(x,0,z,-PI/2,()=>{
     const h=cut?.72:2.74
     if(classic){
       box(0,h/2,.04,w,h,.075,'e8ded0',0)
       for(let s of [-1,1]){box(s*w*.442,h*.5,.116,w*.072,h,.113,white);if(!cut)panel(s*w*.442,1.366,.179,w*.053,2.362,'c0a279',.014)}
       box(0,.216,.244,w*.892,.413,.41,paint)
       box(0,.449,.232,w*.93,.049,.469,white,3)
       box(0,.253,.455,w*.511,.31,.026,black,14)
       if(!cut)for(let j=0;j<19;j++)round(w*.435*(rnd()-.5),.121,.47,.022,.036+.066*rnd(),.011,'f1ae60',5)
     }else if(modern){
       box(0,h*.5,.042,w,h,.081,'877969',3)
       battens(w*.38,.11,w*.246,h,13,walnut)
       box(-w*.036,.318,.259,w*.905,.247,.411,black,2,.019)
       box(-w*.031,.181,.367,w*.86,.011,.096,'ffce8e',5)
     }else{
       box(0,h*.5,.04,w,h,.074,paint)
       battens(-w*.372,.103,w*.24,h,8,wood)
       box(0,.314,.242,w*.965,.257,.409,wood,2)
       for(let s of [-1,1]){box(w*.37*s,.11,.24,.084,.185,.356,walnut,2);box(w*.231*s,.302,.45,w*.422,.205,.009,'ceb791',11)}
     }
     shade(0,0,.232,w,.52)
     if(!cut){
        const m=Math.min(w*.607,1.55)
        box(-w*.051,1.26,.115,m,m*.571,.052,'25211e',6,.012)
        box(-w*.051,1.26,.145,m-.017,m*.571-.017,.009,'201c1a',14)
        box(-w*.051,.489,.305,w*.355,.064,.106,'353332',1,.016)
     }
     vessel(-w*.362,classic?.474:.445,.297,.878,black)
     if(w>1.14)stack(w*.339,classic?.474:.445,.29,3)
   })
 }
 function bed(x,z,w,d,a,compact=false){
   move(x,0,z,a,()=>{
     const base=classic?.34:modern?.27:.156,pw=w*(japan?.897:.985),bk=-d*.47
     shade(0,.022,0,w+.19,d+.112,.46)
     if(classic){
       box(0,.185,0,w,.31,d,grey,1,.051)
       box(0,.615,bk,w+.135,1.211,.116,grey,1,.039)
       for(let i=0;i<9;i++){
         const h=1.245+.15*Math.sin(PI*(i+.5)/9)
         box((i-4)*w/9,h*.5,bk+.046,w/9-.003,h,.096,cloth,1,.047)
       }
       for(let j of [-1,1])box(j*(w+.092)*.5,.63,bk+.045,.066,1.245,.199,grey,1,.031)
       if(!cut){
         panel(0,1.536,-d*.5-.039,w+(compact?.157:.336),2.193,white,.038)
         if(pick([0,1],17))framed(0,1.984,-d*.5+.022,w*.712,.666,accent,brass)
         else for(let j of [-1,1])framed(j*w*.208,1.982,-d*.5+.022,w*.34,.75,j<0?accent:grey,brass)
       }
     }else if(modern){
       box(0,.121,0,w*.847,.218,d*.793,black,2)
       box(0,.216,0,w+.094,.109,d,walnut,2,.034)
       box(0,.16,0,w*.967,.012,d*.976,'ffd49a',5)
       const hp=cut?.81:1.286
       box(0,hp*.5,bk,w+(compact?.164:.944),hp,.116,walnut,2)
       box(0,hp+.014,bk,w+(compact?.147:.929),.025,.088,'ffdfa7',5)
       for(let s of [-1,1])box(s*w*.253,.724,bk+.071,w*.493,.681,.149,grey,1,.066)
       if(!cut){
         if(!compact)battens(-w*.472,bk-.071,.831,2.803,18,walnut)
         if(pick([0,1],19))framed(w*.174,1.976,-d*.5+.051,w*.586,1.016,accent,black)
         else for(let i=0;i<3;i++)box((i-.5)*w*.25,1.989,-d*.5+.047,w*.213,1.192-i*.232,.043,[walnut,grey,accent][i],2)
       }
     }else{
       box(0,.077,0,w*.883,.121,d*.934,walnut,2)
       box(0,.127,0,w+.164,.063,d+.092,wood,2,.011)
       battens(0,bk,w+.065,.753,Math.ceil(w/.069),wood)
       box(0,.774,bk,w+.071,.046,.06,walnut,2)
       if(!cut){
         move(0,1.657,-d*.5+.034,0,()=>{
            let radius=Math.min(.554,w*.336)
            cyl(0,0,0,radius,.036,'976851',0)
            hoop(0,.034,0,radius,radius,.019,.007,wood,2)
         },PI/2)
         if(!compact)for(let s of [-1,1])battens(s*(w*.5+.259),bk-.025,.382,2.503,7)
       }
     }
     box(0,base+.123,0,pw,.245,d-.039,white,1,.08)
     box(0,base+.222,d*.122,pw+.056,.175,d*.752,white,1,.08)
     for(let i of [-1,1]){
       move(i*pw*.224,base+.381,-d*.283,0,()=>{
        box(0,0,0,pw*.412,.151,.394,cloth,1,.071)
        if(!japan)box(0,.028,.129,pw*.332,.155,.348,accent,1,.071)
       },.333)
       if(compact)continue
       const sx=i*(w*.5+.28),sz=-d*.342
       shade(sx,.026,sz,.437,.489)
       if(classic){
         box(sx,.273,sz,.364,.456,.416,paint)
         box(sx,.515,sz,.413,.043,.445,white,3)
         for(let j of [0,1]){panel(sx,.179+j*.2,sz+.218,.289,.149,grey,.011);round(sx,.179+j*.2,sz+.237,.017,.017,.017,brass,6)}
         lamp(sx,.538,sz)
       }else if(modern){
         box(sx,.394,sz-.035,.434,.156,.484,walnut,2,.016)
         if(!cut){
           cyl(sx,1.111,sz,.007,1.734,black,6)
           cyl(sx,.993,sz,.049,.273,black,6)
           cyl(sx,.938,sz,.047,.055,'ffdfae',5)
         }
         stack(sx,.472,sz,2)
       }else{
         cyl(sx,.021,sz,.16,.268,wood,2,.124)
         cyl(sx,.284,sz,.193,.042,wood,2)
         if(i===1)lamp(sx,.326,sz);else vessel(sx,.326,sz,.915,grey)
       }
     }
     if(classic)box(0,base+.333,d*.294,pw+.077,.063,d*.197,accent,1,.02)
     else if(modern)box(pw*.232,base+.332,d*.153,pw*.31,.052,d*.628,accent,1,.018)
     else for(let i=0;i<3;i++)box(0,base+.326,d*(.264+.058*i),pw+.077,.049,d*.058,i===1?olive:grey,11,.012)
   })
 }
 function counter(x,z,len,a,full=false,stove=1,modules=0){
   move(x,0,z,a,()=>{
     let n=modules||Math.max(2,Math.ceil(len/.59)),w=len/n
     box(0,.451,.298,len,.864,.555,black)
     for(let i=0;i<n;i++){
      let u=(i-(n-1)/2)*w
      box(u,.47,.579,w-.009,.797,.035,classic?paint:modern?walnut:wood,classic?0:2,.007)
      if(classic)panel(u,.47,.604,w-.081,.677,white,.026)
      if(japan&&i!==stove)battens(u,.606,w-.04,.847,Math.max(3,Math.floor(w/.058)),wood)
      if(i!==stove){
        if(classic)box(u,.791,.616,w*.341,.013,.033,brass,6)
        if(modern)for(let j=0;j<3;j++)box(u,.32+j*.249,.604,w-.008,.011,.014,black,6)
        if(japan)box(u,.792,.637,w*.697,.029,.027,walnut,2)
      }
      else {
        box(u,.493,.609,w*.906,.482,.034,black,14,.011)
        box(u,.663,.637,w*.742,.026,.049,brass,6)
      }
      if(!cut){
        if(classic){
          box(u,2.064,.206,w-.004,1.177,.412,white,0,.009)
          panel(u,2.061,.426,w-.077,1.022,paint,.024)
          box(u,2.673,.221,w,.059,.446,paint)
          box(u,2.721,.229,w,.041,.468,white)
          round(u-w*.255,1.616,.428,.018,.018,.018,brass,6)
        }else if(modern){
          box(u,2.151,.195,w-.005,1.321,.39,i===0?walnut:black,i===0?2:0,.007)
          if(i===stove){box(u,1.653,.208,w-.007,.39,.401,grey,6);box(u,1.47,.253,w-.005,.041,.5,black,6)}
        }else{
          for(let j=0;j<2;j++){
             const y=1.47+j*.491
             box(u,y,.151,w,.048,.292,wood,2)
             if(i===stove&&j===0)continue
             if((j+i)%2===0){
               for(let l=0;l<4;l++)cyl(u,y+.027+l*.029,.152,Math.min(.122,w*.33),.023,white,3)
             }else vessel(u,y+.024,.171,.848,j?grey:olive)
          }
          if(i===stove){box(u,2.197,.206,w,.607,.412,white);box(u,1.724,.211,w,.37,.426,white,3)}
        }
        box(u,1.473,.384,w,.023,.033,'ffe8bf',5)
      }
     }
     shade(0,0,.413,len,.816)
     box(0,.893,.324,len+.017,.064,.646,modern?grey:white,3,.014)
     if(!cut)box(0,1.196,.045,len,.558,.067,modern?grey:japan?'d7c8b2':white,japan?13:3)
     if(n>=3){
        const bx=-w*(n-1)*.5
        box(bx,.931,.335,w*.831,.017,.396,black,6,.009)
        box(bx,.94,.335,w*.774,.008,.342,'645e53',6)
        cyl(bx,.936,.124,.018,.316,brass,6)
        box(bx,1.245,.21,.038,.034,.212,brass,6)
        cyl(bx,1.189,.308,.018,.069,brass,6)
     }
     let hob=w*(stove-(n-1)/2)
     box(hob,.928,.341,w*.881,.012,.469,black,14)
     for(let i of [-1,1])for(let j of [-1,1])cyl(hob+w*.195*i,.935,.341+j*.116,Math.min(.097,w*.144),.004,'574f48',6)
     if(n>=3){plant(w*(n-1)*.5,.926,.29,.373);vessel(w*(n-1)*.5-.206,.928,.371,.664,brass)}
   })
 }
 function dining(px,pz,r,w,d){
   shade(px,.016,pz,r*2.35,r*2.59)
   if(classic){
     for(let a of [-1,1])for(let b of [-1,1])turned(px+a*r*.479,.019,pz+b*r*.561,.695,.043)
     oval(px,.704,pz,r,r*1.122,.039,brass,6)
     oval(px,.743,pz,r,r*1.122,.042,white,3)
     chair(px,pz+r+.203,PI+.04);chair(px,pz-r-.214,-.066)
     vessel(px,.786,pz,.827,olive)
   }else if(modern){
     // Waterfall stone island and pedestal stools
     const x=px-.174
     box(x,.476,pz,.68,.896,r*2.47,walnut,2)
     box(x+.115,.937,pz,.926,.08,r*2.657,grey,3,.015)
     for(let s of [-1,1]){
       box(x+.115,.474,pz+s*r*1.282,.926,.946,.05,grey,3)
       const u=Math.min(x+.689,w-.246),v=pz+s*r*.56
       cyl(u,.025,v,.161,.022,black,6);cyl(u,.046,v,.039,.591,black,6)
       hoop(u,.248,v,.143,.143,.016,.017,black,6)
       cyl(u,.631,v,.201,.076,accent,1)
     }
     stack(x,.98,pz-r*.441,2);vessel(x+.123,.979,pz+r*.34,.944,white)
   }else{
     for(let s of [-1,1]){
       box(px,.359,pz+s*r*.626,r*1.24,.682,.076,walnut,2)
       const x=px+s*Math.min(r*1.151,w*.245)
       box(x,.427,pz,.302,.062,r*1.892,wood,2,.013)
       for(let t of [-1,1])box(x,.206,pz+t*r*.648,.247,.384,.056,wood,2)
     }
     box(px,.722,pz,r*1.55,.069,r*2.315,wood,2,.018)
     for(let j of [-1,1])cyl(px,.76,pz+j*r*.597,.106,.045,grey,3,.13)
     vessel(px,.761,pz,.756,white)
   }
 }
 function writingDesk(x,z,a,width){
  move(x,0,z,a,()=>{
   for(let i of [-1,1])box(i*width*.407,.362,.296,.083,.724,.45,walnut,2)
   box(0,.727,.308,width,.066,.589,wood,2,.018)
   shade(0,0,.341,width,.734)
   box(0,.77,.411,.389,.024,.22,black,6)
   move(0,.891,.273,0,()=>box(0,0,0,.387,.232,.016,'303b3b',14,.007),-.214)
   lamp(-width*.348,.766,.238)
   stack(width*.337,.766,.261,2)
   chair(0,.894,PI+.184)
   if(!cut)framed(0,1.743,.028,width*.611,.794,accent)
  })
 }
 function bathroom(w,d,vanityOnly=false){
   let width=Math.min(w-.149,1.424)
   const top=classic?.785:modern?.827:.723
   if(classic){
     box(w/2,.443,.312,width,.591,.521,paint)
     for(let s of [-1,1]){
       panel(w/2+s*width*.245,.442,.584,width*.417,.502,white)
       round(w/2+s*.051,.465,.612,.019,.019,.019,brass,6)
       for(let j of [-1,1])turned(w/2+s*width*.411,.021,.319+j*.201,.136,.033)
     }
   }else if(modern){
     box(w/2,.598,.31,width,.341,.523,black,2,.012)
     box(w/2,.412,.451,width-.081,.012,.139,'ffe2b9',5)
   }else{
     box(w/2,.232,.306,width,.052,.497,wood,2)
     box(w/2,.585,.302,width,.209,.527,wood,2)
     for(let i=0;i<2;i++)box(w/2,.298+i*.082,.339,width*.46,.077,.328,cloth,1,.032)
   }
   box(w/2,top-.035,.324,width+.023,.07,.567,modern?'777773':white,3,.012)
   if(modern){
      box(w/2,top+.065,.341,width*.646,.133,.401,white,3,.014)
      box(w/2,top+.134,.341,width*.596,.004,.353,'c2bdb3',3)
   }else{
      oval(w/2,top,.354,width*.266,.199,.122,japan?grey:white,3)
      oval(w/2,top+.122,.354,width*.238,.179,.006,'d6cec5',3)
   }
   cyl(w/2,top+.229,.081,.022,.119,modern?black:brass,6)
   box(w/2,top+.33,.152,.04,.04,.228,modern?black:brass,6)
   if(!cut){
     if(modern){
        box(w/2,1.694,.072,width,.958,.06,'ffe5c3',5)
        box(w/2,1.686,.106,width-.021,.891,.016,'a4afad',10)
     }else{
        move(w/2,1.717,.061,0,()=>{
          const rx=width*(classic?.289:.318),rz=japan?rx:.501
          oval(0,0,0,rx,rz,.042,japan?wood:brass,japan?2:6)
          oval(0,.043,0,rx-.034,rz-.034,.019,'bac5c2',10)
        },PI/2)
        if(classic)for(let s of [-1,1]){
           cyl(w/2+s*width*.427,1.424,.108,.024,.416,brass,6)
           round(w/2+s*width*.427,1.871,.128,.078,.091,.078,'ffefd6',5)
        }
        if(japan)for(let s of [-1,1])battens(w/2+s*width*.415,.081,width*.132,2.701,4)
     }
   }
   if(width>1){
     const s=pick([-1,1],5)
     plant(w/2+width*.395*s,top,.334,.306)
     if(pick([0,1],9))vessel(w/2-width*.406*s,top,.37,.591,accent)
   }
   if(vanityOnly)return
   if(!cut&&w>1.37&&d>1.5&&pick([0,1],8)){
     const z=d*.341
     box(.116,1.393,z,.053,.036,.599,modern?black:brass,6)
     for(let u of [-1,1])box(.081,1.393,z+u*.281,.083,.036,.029,modern?black:brass,6)
     for(let u of [-1,1])box(.129,1.113,z+u*.13,.034,.549,.237,u<0?cloth:accent,11,.015)
   }
   if(d>1.61){
     box(.144,.376,d*.645,.27,.742,.396,white,3,.042)
     round(.414,.232,d*.645,.355,.244,.224,white,3)
     round(.479,.479,d*.645,.277,.034,.213,white,3)
     shade(.39,0,d*.645,.781,.531)
   }
   if(w>2.04&&d>1.67){
    box(w-.488,.049,d-.599,.928,.097,1.11,white,3)
    box(w-.912,.607,d-.091,.06,1.182,.055,brass,6)
    if(!cut){
      cyl(w-.069,.52,d-.539,.016,1.654,brass,6)
      box(w-.224,2.161,d-.539,.344,.027,.035,brass,6)
      cyl(w-.414,2.113,d-.539,.185,.031,brass,6)
    }
   }
 }
 function drapes(width,side,opening){
   if(classic){
     box(width/2,2.755,.168,width-.062,.148,.207,white)
     box(width/2,2.683,.274,width-.068,.021,.017,brass,6)
     for(let s of [-1,1]){
       const sw=Math.min(.821,width*.268)
       for(let i=0;i<25;i++){
         let edge=(i+.5)*sw/25,x=s===-1?edge:width-edge
         const c=i<16?cloth:'f3eee3'
         box(x,1.374,.148+.05*Math.sin(i*.981),sw/25+.009,2.698,.071,c,1,.012)
       }
       box(s===-1?sw*.326:width-sw*.326,1.046,.239,sw*.679,.066,.043,brass,6,.014)
     }
   }else if(modern){
     const drop=.219+pick([0,.096,.17,.25],5)
     box(width/2,2.619-drop*.5,.111,opening+.054,drop,.041,'888379',11)
     box(width/2,2.612-drop,.119,opening+.071,.027,.032,black,6)
     const sw=Math.min(.516,width*.163)
     for(let s of [-1,1])for(let j=0;j<8;j++)box(s<0?.059+j*sw/8:width-.059-j*sw/8,1.412,.174+.033*(j%2),sw*.129,2.751,.05,'615f59',1)
   }else{
     // Paired shoji leaves with timber lattice, stacked against the reveals
     let pw=Math.min(width*.258,.894)
     for(let s of [-1,1]){
       const x=s===1?width-pw*.5-.092:pw*.5+.092
       box(x,1.392,.116,pw,2.61,.026,'efe5ce',11)
       for(let j=0;j<4;j++)box(x+(j/3-.5)*pw,1.392,.137,j===0||j===3?.039:.014,2.61,.033,wood,2)
       for(let j=0;j<=10;j++)box(x,.087+j*.261,.141,pw,j%5===0?.034:.014,.021,wood,2)
     }
   }
 }
 // Full-height entrance remains legible in the cutaway. Both faces, the metal
 // threshold, frame, lock hardware and seals occupy a real gap in the wall.
 function frontDoor(u,width){
   const recess=arguments[2]===true
   const upper=+o.level===2
   const jamb=classic?'644031':modern?'373533':'745336',lip=modern?'bb9363':'c3a06d'
   const inner=classic?'905a39':modern?'684634':'b7885e'
   const dark=modern?'282828':'40372e'
   const slim=width<1,slab=width-(slim?.066:.105),F=width*.5
   if(cut){
     // Keep the structural lintel and a tapered section of the surrounding
     // wall. Stay inside the unobstructed external span on both sides.
     const sill=.825,head=2.225,top=2.487
     const reach=Math.min(entry.reveal,.983),pier=Math.min(.258,reach*.448)
     const total=width+2*pier,th=.066
     box(u,(head+top)/2,0,total,top-head,2*th,paint)
     for(const sign of [-1,1]){
       box(u+sign*(F+pier*.5),(sill+head)/2,0,pier,head-sill,2*th,paint)
       const x=u+sign*(F+pier),y=u+sign*(F+reach)
       const wedge=mesh(paint),n=Math.hypot(top-sill,reach-pier)
       for(const face of [-1,1]){
         const a=[x,sill,face*th,0,0,face],b=[x,top,face*th,0,0,face],c=[y,sill,face*th,0,0,face]
         wedge(a,b,c,c)
       }
       const edge=(a,b,s)=>[a,b,s*th,sign*(top-sill)/n,(reach-pier)/n,0]
       wedge(edge(x,top,1),edge(y,sill,1),edge(y,sill,-1),edge(x,top,-1))
     }
   }
   box(u,1.091,0,slab,2.135,.082,dark,2,.003)
   for(const sign of [-1,1]){
     box(u+sign*(F-(slim?.014:.023)),1.112,0,slim?.028:.046,2.225,.147,jamb,2,.004)
     box(u+sign*(F-(slim?.031:.051)),1.092,0,slim?.008:.013,2.148,.092,black,6)
   }
   box(u,2.194,0,width,.064,.147,jamb,2)
   box(u,.013,0,width,.027,.211,black,6)
   box(u,.030,0,width-.096,.009,.128,lip,6)
   for(const exterior of [false,true])move(u,0,0,exterior?PI:0,()=>{
     const face=exterior?japan?'8d6645':modern?'62402e':'66402c':inner
     const hw=exterior?1:-1
     box(0,1.093,.045,slab-.013,2.119,.013,face,2,.004)
     for(const sign of [-1,1]){
       box(sign*(F-.003),1.123,.084,slim?.05:.08,2.245,.027,jamb,2,.004)
       box(sign*(F-(slim?.022:.032)),1.113,.101,.007,2.201,.011,lip,6)
     }
     box(0,2.212,.084,width+.078,.077,.031,jamb,2,.005)
     box(0,2.206,.104,width-.053,.008,.012,lip,6)
     if(classic){
       for(const [y,height] of [[.485,.617],[1.46,1.047]]){
         const sw=slab-.255
         box(0,y,.055,sw,height,.011,face,2)
         for(const sign of [-1,1]){
           box(sign*sw*.5,y,.071,.033,height+.03,.028,jamb,2,.005)
           box(0,y+sign*height*.5,.071,sw,.03,.029,jamb,2,.005)
           if(!cut){
             box(sign*(sw*.5-.025),y,.067,.007,height-.045,.012,lip,6)
             box(0,y+sign*(height*.5-.025),.067,sw-.043,.007,.012,lip,6)
           }
         }
       }
     }else if(modern){
       const f=hw*(slab*.5-.165)
       box(f,1.095,.055,.047,2.107,.014,dark,6)
       box(f-hw*.032,1.095,.054,.008,2.105,.009,lip,6)
       for(let j=1;j<5;j++)box(-hw*.095,.04+j*.421,.054,slab-.222,.009,.009,'3a281d',0)
     }else{
       const band=slab*.378
       for(let k=0;k<11;k++)box(hw*(-slab*.5+.048+band*k/11),1.091,.062,band*.066,2.107,.029,jamb,2,.002)
       box(hw*(slab*.5-.177),1.091,.059,.007,2.107,.012,lip,6)
     }
     if(!upper){
       round(0,1.558,.079,.023,.023,.019,lip,6)
       round(0,1.558,.095,.015,.015,.007,'101415',6)
     }
     const x=hw*(slab*.5-.086)
     box(x,1.065,.069,.063,.267,.022,dark,6,.01)
     round(x,1.118,.084,.027,.028,.009,lip,6)
     round(x,1.119,.094,.011,.016,.005,black,6)
     if(recess&&!exterior){
       box(x,1.024,.102,.031,.036,.054,lip,6,.004)
       box(x-hw*.046,1.024,.13,.119,.031,.019,lip,6,.004)
     }else if(exterior&&!classic){
       for(let y of [.84,1.326])box(x,y,.113,.037,.043,.125,dark,6)
       cyl(x,.791,.16,.022,.585,lip,6)
     }else{
       box(x,1.015,.117,.036,.038,.109,lip,6,.009)
       box(x-hw*.066,1.015,.164,.169,.027,.033,lip,6,.009)
     }
     for(let y of [.28,1.084,1.921])cyl(-hw*(F-.06),y,.074,.011,.13,lip,6)
   })
   // Exposed hall threshold rather than a marker floating outside the building.
   if(cut){
     box(u,-.085,-.292,width+.054,.157,.58,modern?'c0b7aa':'d4c6ae',3)
     box(u,.002,-.337,slab-.028,.019,.379,'5a5047',11)
     for(let sign of [-1,1])move(u+sign*.08,.014,-.34,-sign*.549,()=>box(0,0,0,.201,.007,.034,'ecd5af',6))
   }
   if(!upper){
     box(u,.011,.378,slab-.052,.018,.461,classic?'84725c':modern?'524b43':'af9268',11)
     for(let j of [-1,1])box(u,.023,.378+j*.171,slab-.078,.006,.011,'d7bd90',11)
     if(!cut&&entry.reveal>.47){
       // Interior release and switch; fit only where a solid jamb is available.
       const x=u-F-.256
       box(x,1.466,.081,.189,.162,.072,white,0,.01)
       box(x,1.479,.118,.161,.112,.008,'373c3e',6,.003)
       box(x,1.479,.123,.145,.102,.004,'262e33',10)
       round(x+.064,1.406,.119,.004,.004,.003,'9fc698',5)
       box(x,1.084,.066,.105,.107,.054,white,0,.006)
       box(x,1.084,.095,.077,.083,.014,classic?brass:white,0,.003)
     }
   }
 }


 // NovaVan Residence, first drawing. Coordinates are traced on the 1230 px source sheet.
// The drawing gives areas, not surveyed lengths. Keep the original aspect throughout.
if(key==='am-079671e6d4/0'){
 const P=u=>u/74.5,X=u=>P(u-360),Z=v=>P(v-198)
 const h=cut?.825:2.845,w=P(510),d=P(cut?867:838),back=Z(872)
 const stone=modern?'958b81':classic?'e1d6c5':'d8cebb',alum=classic?brass:modern?black:walnut
 const casing=classic?white:modern?walnut:wood
 const doorcol=classic?'f3eada':modern?'694936':'c6a880'
 const full=!cut
 const vroom=rooms[o.room]?.type
 Object.assign(entry,{index:1,kind:'hall',side:0,width:P(66),x:X(681),z:Z(205),reveal:.093})
 // Arbitrary edges use the same centreline for a cut wall, full wall and its joinery.
 const edge=(x,z,a,b,build)=>move(X(x),0,Z(z),-Math.atan2(b-z,a-x),()=>build(P(Math.hypot(a-x,b-z))))
 function rect(x,z,a,b,y,t,c,k=0,r=0){
   box(X((x+a)/2),y+t/2,Z((z+b)/2),P(a-x),t,P(b-z),c,k,r)
 }
 function slab(points,y,t,c,k){
   const poly=mesh(c,k),side=mesh('aa9e8c')
   const top=(i,v=1)=>[X(points[i][0]),y+(v-1)*t,Z(points[i][1]),0,v?1:-1,0]
   for(let i=1;i<points.length-1;i++){
     poly(top(0),top(i+1),top(i),top(0))
     if(t)side(top(0,0),top(i,0),top(i+1,0),top(0,0))
   }
   if(t)for(let i=0;i<points.length;i++){
     const j=(i+1)%points.length,dx=points[j][0]-points[i][0],dz=points[j][1]-points[i][1],m=Math.hypot(dx,dz)
     const s=(p,g)=>[X(points[p][0]),y-(g?0:t),Z(points[p][1]),dz/m,0,-dx/m]
     side(s(i,1),s(j,1),s(j,0),s(i,0))
   }
 }
 function wall(x,z,a,b,T,c=paint,k=0){
   edge(x,z,a,b,L=>{
     box(L/2,h/2,0,L,h,P(T),c,k)
     if(cut)box(L/2,h+.005,0,L,.01,P(T),'e7dfd1')
     for(const i of [-1,1]){
       box(L/2,.047,i*(P(T)*.5+.006),L,.093,.012,classic?white:japan?wood:'564b3e',classic?0:2)
       if(full&&classic){
         box(L/2,h-.062,i*(P(T)*.5+.026),L,.125,.053,white)
         box(L/2,h-.026,i*(P(T)*.5+.038),L,.054,.079,white)
       }
     }
   })
 }
 function door(x,z,a,b,ang){
   edge(x,z,a,b,L=>{
     for(const u of [0,L]){
       const post=cut?h+.066:2.194
       box(u,post*.5,0,.046,post,.165,casing,classic?0:2)
       for(const j of [-1,1])box(u,post*.5,j*.089,.057,post,.017,alum,6)
     }
     if(full){
       box(L*.5,2.155,0,L+.055,.055,.194,casing,classic?0:2)
       box(L*.5,(h+2.18)*.5,0,L+.046,h-2.18,P(10),paint)
     }
     const leaf=L-.054,H=cut?.615:2.10
     move(.022,0,0,ang,()=>{
       box(leaf*.5,H*.5+.014,0,leaf,H,.042,doorcol,classic?0:2,.006)
       if(classic&&full)for(const i of [-1,1]){
         panel(leaf*.5,1.44,i*.023,leaf-.173,1.012,white,.024)
         panel(leaf*.5,.49,i*.023,leaf-.173,.62,white,.024)
       }
       for(const i of [-1,1]){
         box(leaf-.073,cut?.454:1.036,i*.043,.03,.03,.063,alum,6)
         box(leaf-.115,cut?.454:1.036,i*.075,.13,.02,.019,alum,6)
       }
     })
   })
 }
 function openings(){
   wall(390,205,648,205,14);wall(714,205,870,205,14)
   wall(397,210,397,853,14);wall(862,210,862,855,16)
   wall(398,245,550,245,12);wall(472,212,472,240,6);wall(546,211,546,302,10)
   rect(360,370,391,412,-.16,h+.16,paint)
   rect(824,367,856,407,0,h,stone,13)
   wall(725,211,725,273,10);wall(725,331,725,414,10)
   wall(724,410,856,410,10)
   wall(636,499,636,865,10)
   wall(634,503,657,480,10);wall(703,434,727,410,10)
   door(725,331,725,273,-PI/2)
   door(657,480,703,434,-PI/2)
   move(X(681),0,Z(205),0,()=>frontDoor(0,P(66)))
   if(full)rect(648,198,714,212,2.225,h-2.225,paint)
   rect(360,837,405,893,-.16,h+.16,paint)
   rect(404,858,426,893,0,h,paint)
   rect(587,858,648,893,0,h,paint)
   rect(810,858,870,893,0,h,paint)
   rect(825,835,870,859,0,h,paint)
   // The two terrace doors open away from the glazing into opposed jambs.
   for(const [a,b,left,right,rev] of [[426,529,529,587,1],[706,810,648,706,-1]]){
     const H=cut?.429:2.506,L=P(b-a)
     rect(a,858,b,891,0,.156,stone,3)
     rect(a,857,b,891,.157,.03,white,3)
     for(const u of [a,b,rev>0?right:left]){
       box(X(u),H/2,Z(873),.053,H,.099,alum,6)
       box(X(u),H/2,Z(873),.018,H,.117,black,6)
     }
     for(const y of [.205,H])box(X((a+b)/2),y,Z(873),L,.043,.067,alum,6)
     if(full){
       rect(Math.min(a,left),860,Math.max(b,right),887,2.523,h-2.523,paint)
       rect(left,870,right,877,2.481,.045,alum,6)
       const u=rev>0?a-7:b+7
       for(let i=-3;i<=3;i++){
         cyl(X(u)+i*.032,.018,Z(851)+Math.cos(i*PI)*.022,.036,2.69,linen,1,.028,9)
       }
       box(X((a+b)/2),2.71,Z(851),L+.34,.037,.043,alum,6)
     }
     rect(left,870,right,877,0,.025,alum,6)
     const xp=X((rev>0?right:left)-rev*2.5),len=P(right-left-4),center=Z(873)-len/2
     for(const j of [-1,1]){
       box(xp,H/2,center+j*(len/2-.017),.058,H,.041,alum,6)
       box(xp,H/2+j*(H/2-.026),center,.058,.048,len,alum,6)
     }
     box(xp,H*.46,center-len/2+.045,.142,.028,.028,alum,6)
   }
   if(full){
     rect(388,198,870,889,h,.077,white)
     rect(344,890,871,1043,h,.077,stone)
     rect(100,1070,1150,1074,-3.5,9,'000000',8)
     rect(895,866,899,1073,-3.5,9,'000000',8)
     rect(319,866,323,1073,-3.5,9,'000000',8)
   }
 }
 function terrace(){
   const points=[[360,888],[870,888]]
   for(let i=1;i<=24;i++)points.push([723+147*Math.cos(i*PI/48),888+147*Math.sin(i*PI/48)])
   points.push([360,1035])
   slab(points,-.009,.155,stone,13)
   rect(360,884,380,1036,-.009,cut?.677:1.17,paint)
   rect(380,1016,441,1036,-.009,cut?.677:1.17,paint)
   const rim=[[864,892]]
   for(let i=1;i<=20;i++)rim.push([723+141*Math.cos(i*PI/40),888+141*Math.sin(i*PI/40)])
   rim.push([441,1029])
   const rail=cut?.763:1.087
   for(let i=1;i<rim.length;i++)edge(...rim[i-1],...rim[i],L=>{
     box(L*.5,rail-.018,0,L+.005,.043,.052,black,6)
     box(L*.5,.073,0,L+.005,.033,.039,black,6)
     const n=Math.ceil(L/.145)
     for(let j=0;j<n;j++){
       const t=(i%4===1&&j===0||j>0&&j%6===0)?.031:.013
       box(L*j/n,rail*.5,0,t,rail+.02,t,alum,6)
     }
   })
   plant(X(401),-.009,Z(914),.783)
   plant(X(398),-.009,Z(994),.565)
   for(const x of [749,804])chair(X(x),Z(929),0,1.118)
   if(full){
     rect(360,880,381,1035,1.14,h-1.14,paint)
     for(const x of [498,754])cyl(X(x),2.79,Z(958),.055,.064,'fff5d4',5)
   }
 }
 function bath(){
   const tile=modern?'9b9485':japan?'dbcfbd':'e1d8ca'
   rect(730,212,855,405,.002,.005,tile,13)
   if(full){
     rect(730,212,855,213,0,h,tile,13)
     rect(730,404,825,405,0,h,tile,13)
     rect(854,212,855,368,0,h,tile,13)
     rect(730,330,731,405,0,h,tile,13)
     rect(730,212,731,273,0,h,tile,13)
     rect(823,367,825,405,0,h,tile,13)
     rect(824,366,855,368,0,h,tile,13)
   }
   // Washer tucked behind the entry return.
   rect(732,215,773,258,.007,.86,white,0,.023)
   rect(733,215,772,258,.869,.032,stone,3)
   if(full)move(X(752),.437,Z(258),0,()=>{
     cyl(0,0,0,.211,.031,black,6)
     cyl(0,.029,0,.166,.022,'494843',14)
     hoop(0,.032,0,.217,.193,.031,.033,grey,6)
   },PI/2)
   // WC and vanity are on the east wall.
   move(X(854),0,Z(245),-PI/2,()=>{
     box(0,.406,.059,.439,.8,.116,white,0,.028)
     oval(0,.023,.337,.138,.209,.325,white)
     oval(0,.303,.397,.19,.295,.092,white)
     oval(0,.395,.397,.185,.286,.032,'e7e7e5')
     oval(0,.427,.397,.188,.291,.033,white)
   })
   move(X(854),0,Z(301),-PI/2,()=>{
     box(0,.555,.177,.609,.456,.354,wood,2,.017)
     box(0,.791,.202,.644,.067,.404,white,3,.028)
     oval(0,.822,.219,.253,.161,.104,white)
     oval(0,.924,.219,.205,.119,.004,'dfdfd9')
     cyl(0,.932,.211,.02,.005,alum,6)
     cyl(0,.827,.052,.017,.252,alum,6)
     box(0,1.075,.108,.032,.027,.144,alum,6,.007)
     if(full){
       box(0,1.676,.025,.64,.947,.036,alum,6)
       box(0,1.676,.047,.603,.914,.018,'b8bfc0',10)
       box(0,2.181,.081,.571,.034,.093,'fff1d1',5)
     }
   })
   rect(731,338,824,404,.007,.049,white,3,.012)
   rect(734,341,821,401,.056,.004,'d9d8d2')
   cyl(X(807),.061,Z(372),.042,.009,alum,6)
   for(const z of [338,404])rect(732,z-1,824,z+1,.056,.022,alum,6)
   const rail=cut?.599:2.119
   for(const x of [784,823])box(X(x),rail/2,Z(339),.023,rail,.023,alum,6)
   box(X(803),rail,Z(339),P(40),.023,.025,alum,6)
   if(full){
     cyl(X(818),.798,Z(373),.018,1.404,alum,6)
     box(X(803),2.20,Z(373),.454,.028,.029,alum,6)
     cyl(X(790),2.162,Z(373),.146,.032,alum,6)
     box(X(816),.991,Z(373),.047,.074,.289,alum,6)
   }
 }
 function kitchenHall(){
   counter(X(404),Z(358),P(210),PI/2,false,1,5)
   rect(449,251,495,293,.032,.827,classic?white:wood,classic?0:2)
   rect(449,251,496,295,.863,.063,modern?grey:white,3)
   box(X(472),.793,Z(294),.24,.021,.023,alum,6)
   vessel(X(471),.929,Z(268),.73,olive)
   rect(496,251,541,295,.019,cut?.936:2.432,modern?black:stone,6,.013)
   for(const y of [.628,cut?.93:2.434])rect(496,295,541,296,y,.014,alum,6)
   rect(498,295,500,298,.709,cut?.157:.787,alum,6)
   if(full){
     rect(450,251,496,284,1.5,1.252,classic?white:wood,classic?0:2)
     rect(450,251,496,284,1.473,.024,'ffe0b7',5)
     if(classic)move(X(473),0,Z(284),0,()=>panel(0,2.126,0,.516,1.121,paint,.026))
   }
   rect(552,214,641,249,.043,.7,modern?black:wood,2)
   rect(551,213,642,251,.742,.049,white,3)
   for(let i=0;i<3;i++){
     rect(553+i*29,249,581+i*29,250,.074,.649,classic?white:wood,classic?0:2)
     box(X(567+29*i),.649,Z(251),.111,.019,.019,alum,6)
   }
   vessel(X(566),.799,Z(233),.897,accent)
   stack(X(610),.798,Z(229),2)
   if(full){
     move(X(594),1.565,Z(215),0,()=>{
       cyl(0,0,0,.478,.031,alum,6)
       cyl(0,.034,0,.458,.013,'b8aba1',10)
     },PI/2)
     if(japan)battens(X(597),Z(213),1.135,2.734,18)
     if(classic)panel(X(596),1.644,Z(213),1.144,1.658,white,.033)
     rect(633,212,641,217,1.101,.121,white)
     rect(633,216,641,218,1.116,.097,alum,6)
   }
 }
 function dining(){
   const x=X(455),z=Z(546)
   shade(x,.006,z,1.65,1,.29)
   if(classic){
     for(const i of [-1,1])for(const j of [-1,1])turned(x+i*.574,.009,z+j*.305,.708,.042)
   }else if(modern){
     cyl(x,.006,z,.278,.69,black,6,.157)
   }else{
     for(const i of [-1,1])box(x+i*.428,.358,z,.082,.714,.542,wood,2,.012)
   }
   box(x,.728,z,1.331,.061,.794,modern?grey:wood,modern?3:2,.028)
   for(const u of [434,475]){
     chair(X(u),Z(503),0,.922);chair(X(u),Z(589),PI,.922)
     for(const j of [-1,1]){
       cyl(X(u),.76,z+j*.216,.127,.011,linen,3)
       cyl(X(u),.771,z+j*.216,.091,.016,white)
     }
   }
   chair(X(517),z,-PI/2,.923)
   vessel(X(422),.76,z,.732,olive)
   oval(X(467),.762,z,.133,.073,.033,accent)
   if(full){
     pendant(x,z,1.822,.254)
     move(X(405),0,z,PI/2,()=>framed(0,1.588,0,.935,.976,accent,alum))
   }
 }
 function living(){
   carpet(X(502),Z(738),2.168,2.472)
   sofa(X(439),Z(761),P(151),PI/2,.851,0)
   coffee(X(520),Z(762),1.074)
   mediaWall(X(630),Z(758),1.887)
   move(X(519),0,Z(659),-.194,()=>{
     shade(0,.023,0,.797,.763,.343)
     const upholstery=modern?accent:cloth
     for(const i of [-1,1])for(const j of [-1,1])box(.252*i,.108,.224*j,.041,.196,.041,wood,2)
     box(0,.268,0,.621,.154,.611,wood,2,.03)
     box(0,.387,.026,.59,.135,.554,upholstery,1,.048)
     box(0,.539,-.278,.614,.416,.097,upholstery,1,.04)
     for(const i of [-1,1])box(.318*i,.457,0,.049,.271,.579,japan?wood:upholstery,japan?2:1,.021)
     move(0,.593,-.163,0,()=>box(0,0,0,.55,.293,.153,upholstery,1,.065),-.169)
   })
   if(full){
     pendant(X(518),Z(760),2.142,.318)
     move(X(405),0,Z(758),PI/2,()=>{
       if(classic){
         panel(0,1.578,.015,1.916,1.588,white,.037)
         framed(0,1.590,.052,1.388,.968,accent,brass)
       }else if(modern){
         for(let j=-1;j<=1;j++)framed(.519*j,1.584,.021,.466,1.029,j?grey:accent,black)
       }else{
         battens(0,.006,2.242,2.837,32)
         move(0,1.662,.046,0,()=>{
           cyl(0,0,0,.516,.029,'c0a484',3)
           hoop(0,.029,0,.514,.514,.018,.019,walnut,2)
         },PI/2)
       }
     })
   }
 }
 function bedroom(){
   carpet(X(763),Z(740),1.991,2.11)
   bed(X(777),Z(740),1.492,1.952,-PI/2)
   const H=cut?.859:2.698
   rect(815,416,854,569,.021,H,wood,2)
   for(let j=0;j<4;j++){
     const z=Z(435.5+38*j)
     box(X(814),H*.5+.014,z,.024,H-.009,.498,classic?white:modern&&j===2?'afa196':wood,classic?0:modern&&j===2?10:2)
     if(full&&classic)move(X(812),0,z,-PI/2,()=>panel(0,1.394,0,.425,2.443,paint,.022))
     box(X(812),cut?.434:1.109,z+(j%2?-.175:.175),.031,cut?.147:.359,.022,alum,6)
   }
   rect(642,673,668,805,.077,.435,wood,2)
   rect(641,672,669,806,.512,.04,white,3)
   for(let j=0;j<4;j++)rect(668,673+j*33,669,705+j*33,.117,.364,classic?paint:walnut,classic?0:2)
   stack(X(656),.558,Z(701),2)
   vessel(X(658),.562,Z(794),.653,accent)
   if(full){
     rect(643,694,646,783,1.037,.683,black,6)
     rect(646,695,647,782,1.056,.645,'232428',14)
     move(X(770),0,Z(416),0,()=>framed(0,1.564,0,.754,.897,accent,alum))
     pendant(X(720),Z(608),2.196,.24)
   }
 }
 function build(){
   rect(390,198,870,888,-.16,.16,classic?'c8aa86':modern?'b09273':'d4b487',4)
   rect(398,246,544,380,0,.004,stone,13)
   slab([[398,380],[544,380],[457,465],[398,465]],.004,0,stone,13)
   rect(544,205,726,380,0,.004,modern?'a99d8d':'c7c1b7',13)
   slab([[543,380],[726,380],[726,411],[649,486]],.004,0,modern?'a99d8d':'c7c1b7',13)
   rect(400,211,543,241,0,.006,'b0a89b')
   openings()
   terrace()
   if(typeof finish==='function')finish('bath')
   bath()
   if(typeof finish==='function')finish('kitchen')
   kitchenHall()
   if(typeof finish==='function')finish('living')
   dining();living()
   if(typeof finish==='function')finish('bedroom')
   bedroom()
   if(full){
     for(const [x,z] of [[683,264],[636,389],[469,367],[798,277],[770,377],[737,493],[775,775],[465,649],[575,574],[579,813]]){
       cyl(X(x),2.806,Z(z),.068,.043,alum,6)
       cyl(X(x),2.803,Z(z),.053,.013,'fff4d3',5)
     }
   }
 }
 // Interiors use the renderer's window-facing axis. Rotate the camera with the shell.
 if(cut)build();else move(w,0,back,PI,build)
 const pos=(u,y,v)=>[w-X(u),y,back-Z(v)]
 const camera=(x,z,a,b,fy=1.338,ey=1.442,ty=1.087)=>({eye:pos(x,ey,z),target:pos(a,ty,b),fy})
 const entrance=camera(680,372,681,205,1.51,1.191,1.111)
 const vantage=cut?null:o.entryView?entrance:({
   hall:camera(578,424,636,226,1.369),
   kitchen:camera(627,431,437,342,1.22,1.488,1.223),
   living:camera(609,512,498,770,1.525,1.452,1.066),
   bath:camera(742,304,852,283,1.021,1.415,1.023),
   bedroom:camera(661,536,789,745,1.435,1.462,1.019),
   balcony:camera(403,958,798,967,1.723,1.384,1.141)
 })[vroom]
 const pads=[[390,198,480,690],[360,888,399,147],[759,888,77,101],[836,888,26,51]]
 const footprint=pads.map(([x,z,a,b])=>({x:X(x),y:Z(z),w:P(a),d:P(b)}))
 return {w,d,cx:w/2,cz:Z(603),cut,day,style,groups,rooms:footprint,l:0,t:0,entry,entryView:entrance,vantage,isNova:true}
}


 // Smaller NovaVan sheets share a diagonal bedroom wall. V1 faces the street on top.
// 930 px drawing coordinates. The two baths and hall cabinets differ.
if(key==='am-079671e6d4/1'||key==='am-079671e6d4/2'){
 const rev=key.endsWith('/1'),q=(a,b)=>rev?a:b
 const top=q(162,148),low=q(768,782),P=u=>u/56,X=u=>P(u-285),Z=v=>P(v-top)
 const w=P(365),d=P(low-top),back=Z(q(649,651)),h=cut?.825:2.845
 const stone=modern?'958b81':classic?'e1d6c5':'d8cebb',alum=classic?brass:modern?black:walnut
 const casing=classic?white:modern?walnut:wood,doorcol=classic?'f3eada':modern?'694936':'c6a880'
 const full=!cut,vroom=rooms[o.room]?.type
 const en=q(507,501),B=q(470,456),A=q(174,159),R=q(618,612),L=q(327,322)
 const Y=q(277,279),U=q(406,420),V=q(470,484),C=q(473,467),K=q(593,587),T=q(650,651),G=q(310,305),D=q(635,630)
 Object.assign(entry,{index:rooms.findIndex(v=>v.type==='hall'),kind:'hall',side:q(2,0),width:P(48),x:X(en),z:rev?d-.1:.1,reveal:.151})
 const edge=(x,z,a,b,build)=>move(X(x),0,Z(z),-Math.atan2(b-z,a-x),()=>build(P(Math.hypot(a-x,b-z))))
 function rect(x,z,a,b,y,t,c,k=0,r=0){
   box(X((x+a)/2),y+t/2,Z((z+b)/2),P(a-x),t,P(b-z),c,k,r)
 }
 function slab(points,y,t,c,k){
   const poly=mesh(c,k),side=mesh('aa9e8c')
   const top=(i,v=1)=>[X(points[i][0]),y+(v-1)*t,Z(points[i][1]),0,v?1:-1,0]
   for(let i=1;i<points.length-1;i++){
     poly(top(0),top(i+1),top(i),top(0))
     if(t)side(top(0,0),top(i,0),top(i+1,0),top(0,0))
   }
   if(t)for(let i=0;i<points.length;i++){
     const j=(i+1)%points.length,dx=points[j][0]-points[i][0],dz=points[j][1]-points[i][1],m=Math.hypot(dx,dz)
     const s=(p,g)=>[X(points[p][0]),y-(g?0:t),Z(points[p][1]),dz/m,0,-dx/m]
     side(s(i,1),s(j,1),s(j,0),s(i,0))
   }
 }
 function wall(x,z,a,b,T,c=paint,k=0){
   edge(x,z,a,b,L=>{
     box(L/2,h/2,0,L,h,P(T),c,k)
     if(cut)box(L/2,h+.005,0,L,.01,P(T),'e7dfd1')
     for(const i of [-1,1]){
       box(L/2,.047,i*(P(T)*.5+.006),L,.093,.012,classic?white:japan?wood:'564b3e',classic?0:2)
       if(full&&classic){
         box(L/2,h-.062,i*(P(T)*.5+.026),L,.125,.053,white)
         box(L/2,h-.026,i*(P(T)*.5+.038),L,.054,.079,white)
       }
     }
   })
 }
 function door(x,z,a,b,ang){
   edge(x,z,a,b,L=>{
     for(const u of [0,L]){
       const post=cut?h+.066:2.194
       box(u,post*.5,0,.046,post,.165,casing,classic?0:2)
       for(const j of [-1,1])box(u,post*.5,j*.089,.057,post,.017,alum,6)
     }
     if(full){
       box(L*.5,2.155,0,L+.055,.055,.194,casing,classic?0:2)
       box(L*.5,(h+2.18)*.5,0,L+.046,h-2.18,P(10),paint)
     }
     const leaf=L-.054,H=cut?.615:2.10
     move(.022,0,0,ang,()=>{
       box(leaf*.5,H*.5+.014,0,leaf,H,.042,doorcol,classic?0:2,.006)
       if(classic&&full)for(const i of [-1,1]){
         panel(leaf*.5,1.44,i*.023,leaf-.173,1.012,white,.024)
         panel(leaf*.5,.49,i*.023,leaf-.173,.62,white,.024)
       }
       for(const i of [-1,1]){
         box(leaf-.073,cut?.454:1.036,i*.043,.03,.03,.063,alum,6)
         box(leaf-.115,cut?.454:1.036,i*.075,.13,.02,.019,alum,6)
       }
     })
   })
 }
 
 function structure(){
   rect(G,top,D,T,-.158,.158,classic?'c8aa86':modern?'b09273':'d4b487',4)
   rect(G,T,D,low,-.157,.157,stone,13)
   rect(B,top,R,Y,0,.004,'c3b9a8',13)
   rect(C,V,K,T,0,.004,stone,13)
   rect(348,A,B,Y,0,.005,stone,13)
   const g=q(316,311)
   wall(g,top+5,en-24,top+5,10)
   wall(en+24,top+5,q(630,624),top+5,10)
   move(X(en),0,Z(top+5),0,()=>frontDoor(0,P(48)))
   if(full)rect(en-24,top,en+24,top+10,2.215,h-2.215,paint)
   wall(g+4,top+8,g+4,Y,8)
   wall(348,top+8,348,Y,8)
   wall(B,top+7,B,q(220,220),7)
   door(B,261,B,220,PI/2)
   wall(B,261,B,Y,7)
   wall(g,Y,B+3,Y,7)
   if(!rev){
     wall(592,top+6,592,Y,8)
     wall(620,top+6,620,Y,8)
     wall(551,Y,620,Y,7)
   }else wall(624,top+8,624,Y,12)
   wall(L-6,Y,L-6,T,12)
   wall(R+6,Y,R+6,V,12)
   wall(K+4,V,K+4,T,8)
   wall(D-6,V,D-6,T,12)
   wall(K,V,D,V,7)
   wall(K,V+76,D,V+76,6)
   for(const y of [Y,V+164]){
     rect(G-17,y-16,L,y+16,-.16,h+.16,paint)
     rect(R,y-16,D+17,y+16,-.16,h+.16,paint)
   }
   wall(L,U,C-64,U,7)
   wall(C-65,U-1,C-54,U+10,7)
   door(C-54,U+10,C-23,V-23,-PI/2)
   wall(C-23,V-23,C+1,V+1,7)
   wall(C,V-1,C,T,8)
   // Broad two-leaf terrace openings. One operable leaf faces the clear aisle.
   const leftEnd=C-84,rightStart=C+84
   rect(G-16,T-16,leftEnd,T+9,0,h,paint)
   rect(C-15,T-16,C+15,T+9,0,h,paint)
   rect(rightStart,T-16,D,T+9,0,h,paint)
   for(const sign of [-1,1]){
     const a=C+sign*15,b=C+sign*84,H=cut?.397:2.51
     const X1=X(a+sign*2),X2=X(b),len=P(40)
     for(const x of [X1,X2,X1+sign*len])box(x,H/2,Z(T),.039,H,.061,alum,6)
     for(const y of [.025,H-.023])box((X1+X2)/2,y,Z(T),Math.abs(X1-X2),.045,.077,alum,6)
     const px=X1+sign*.032,pz=Z(T)-len/2
     for(const i of [-1,1]){
       box(px,H/2,pz+i*(len-.033)/2,.054,H,.034,alum,6)
       box(px,H/2+i*(H-.044)/2,pz,.054,.045,len,alum,6)
     }
     box(px,H*.458,pz-.281,.131,.022,.027,alum,6)
     if(full){
       rect(Math.min(a,b),T-12,Math.max(a,b),T+5,H,h-H,paint)
       for(let i=-3;i<=3;i++)cyl(X2+sign*.048+i*.032,.01,Z(T-16)+.021*Math.cos(i*PI),.035,2.665,linen,1,.03,9)
       box((X1+X2)/2,2.699,Z(T-16),1.504,.039,.04,alum,6)
     }
   }
   if(full){
     rect(G,top,D,low,h,.071,white)
     rect(71,low+30,900,low+32,-4,10,'000000',8)
     rect(255,T-8,259,low+31,-4,10,'000000',8)
     rect(673,T-8,677,low+31,-4,10,'000000',8)
     for(const [x,y] of [[392,226],[515,245],[512,362],[382,475],[365,581],[519,535],[411,707],[578,713]])cyl(X(x),2.81,Z(y),.061,.041,'fff4da',5)
   }
 }
 function terrace(){
   const H=cut?.758:1.058
   const rail=(...p)=>edge(...p,len=>{
     for(const y of [H,.091])box(len/2,y,0,len,.038,.046,black,6)
     const n=Math.ceil(len/.135)
     for(let i=0;i<=n;i++)box(len*i/n,H/2,0,.016,H,.018,alum,6)
   })
   rail(G+2,T,G+2,low-2);rail(G+2,low-2,D-2,low-2);rail(D-2,T,D-2,low-2)
   for(const x of rev?[335,373]:[459,506])chair(X(x),Z(q(682,724)),0,1.094)
   if(rev)chair(X(568),Z(731),-1.098,1.076)
   const x=X(q(531,479)),z=Z(q(745,760))
   cyl(x,0,z,.145,.361,wood,2,.11)
   cyl(x,.361,z,.214,.055,wood,2)
   plant(X(D-23),0,Z(676),.892)
   plant(X(D-43),0,Z(672),.618)
 }
 function bathroom(){
   const sw=51
   const shower=[[352,A],[352+sw,A],[352+sw,A+24],[376,A+51],[352,A+51]]
   slab(shower,.067,.055,white,3)
   const Q=cut?.51:2.078
   for(const [x,z,a,b] of [[403,A,403,A+24],[352,A+51,376,A+51]]){
     edge(x,z,a,b,len=>{
       for(const k of [0,len])box(k,Q/2,0,.023,Q,.023,alum,6)
       for(const y of [.069,Q])box(len/2,y,0,len,.022,.023,alum,6)
     })
   }
   cyl(X(373),.068,Z(A+23),.033,.008,alum,6)
   if(full){
     cyl(X(357),.821,Z(A+16),.014,1.39,alum,6)
     box(X(366),2.192,Z(A+16),.384,.021,.021,alum,6)
     cyl(X(375),2.15,Z(A+16),.144,.037,alum,6)
   }
   const axis=(toilet,fn)=>{
     if(rev===toilet)move(X(352),0,Z(q(247,244)),PI/2,fn)
     else move(X(q(433,429)),0,Z(A),0,fn)
   }
   axis(true,()=>{
     box(0,.374,.054,.392,.747,.103,white,0,.021)
     oval(0,.016,.358,.144,.226,.323,white)
     oval(0,.326,.374,.199,.282,.072,white)
     oval(0,.404,.374,.192,.266,.043,white)
   })
   axis(false,()=>{
     box(0,.523,.169,.578,.521,.345,wood,2,.015)
     box(0,.797,.182,.589,.055,.371,stone,3,.018)
     oval(0,.822,.212,.251,.16,.117,white)
     oval(0,.939,.212,.206,.116,.005,'d9d8d2')
     cyl(0,.827,.055,.015,.264,alum,6)
     box(0,1.085,.123,.029,.026,.14,alum,6)
     if(full){
       box(0,1.613,.024,.555,.912,.037,alum,6)
       box(0,1.613,.046,.533,.892,.014,'c1c5c2',10)
     }
   })
 }
 function cook(){
   counter(X(K-1),Z(V+82),P(159),-PI/2,false,3,6)
   rect(R-33,V-36,R-1,V-2,0,cut?.927:2.433,modern?black:stone,6,.015)
   rect(R-34,V-36,R-33,V-2,.639,.018,alum,6)
   rect(R-35,V-32,R-33,V-30,.723,cut?.168:.779,alum,6)
   move(X(q(581,588)),0,Z(A),q(0,-PI/2),()=>{
     const x=q(0,1.017),W=q(1.312,1.958)
     box(x,.385,.257,W,.737,.495,wood,2)
     box(x,.776,.266,W,.052,.531,stone,3)
     for(let j=-1;j<=1;j++){
       box(x+j*W/3,.398,.516,W/3-.012,.665,.024,classic?paint:wood,classic?0:2)
       box(x+j*W/3,.687,.532,.135,.019,.031,alum,6)
     }
     vessel(x-.316,.806,.254,.863,accent);stack(x+.214,.808,.259,2)
     if(full){
       box(x,1.637,.034,.86,1.12,.046,alum,6)
       box(x,1.637,.064,.819,1.077,.021,'c0bfb8',10)
     }
   })
 }
 function lounge(){
   const z=U-63
   carpet(X(L+66),Z(z),1.572,1.664)
   sofa(X(L+25),Z(z),1.518,PI/2,.807)
   coffee(X(L+81),Z(z),1.075)
   const x=X(R-25),zc=Z(z)
   box(x,.725,zc,.735,.059,1.425,modern?grey:wood,modern?3:2,.023)
   for(const i of [-1,1]){
     chair(X(R-54),Z(z+i*16),PI/2,.89)
     chair(x,Z(z+i*50),i===1?PI:0,.89)
     for(const j of [-1,1])box(x+i*.284,.35,zc+j*.591,.048,.702,.048,wood,2)
     cyl(x,.757,zc+i*.382,.119,.018,white,3)
   }
   vessel(x,.756,zc,.754,accent)
   if(full){
     pendant(x,zc,1.824,.264);pendant(X(L+81),zc,2.161,.259)
     move(X(L+1),0,zc,PI/2,()=>{
       if(classic)panel(0,1.61,0,1.817,1.632,white,.032)
       if(japan)battens(0,0,1.976,2.835,29)
       framed(0,1.612,.053,1.289,.913,accent,alum)
     })
   }
 }
 function sleeping(){
   carpet(X(L+66),Z(552),1.961,2.101)
   bed(X(L+55),Z(552),1.465,1.894,PI/2)
   const H=cut?.809:2.621
   rect(L+1,U+4,L+32,U+58,.017,H,wood,2)
   for(const i of [0,1]){
     rect(L+32,U+5+i*27,L+33,U+31+i*27,.028,H,classic?paint:wood,classic?0:2)
     rect(L+33,U+26+i*8,L+35,U+28+i*8,.357,cut?.193:.801,alum,6)
   }
   if(full)move(X(C-5),0,Z(551),-PI/2,()=>framed(0,1.557,0,.906,.687,accent))
 }
 function build(){
   structure();terrace()
   if(typeof finish==='function')finish('bath')
   bathroom()
   if(typeof finish==='function')finish('kitchen')
   cook()
   if(typeof finish==='function')finish('living')
   lounge()
   if(typeof finish==='function')finish('bedroom')
   sleeping()
 }
 if(rev)M=[1,0,0,0,1,0,0,0,-1,0,0,cut?d:back]
 if(cut||rev)build();else move(w,0,back,PI,build)
 const pos=(x,y,z)=>[rev?X(x):w-X(x),y,back-Z(z)]
 const camera=(x,z,a,b,fy=1.376,ey=1.391,ty=1.04)=>({eye:pos(x,ey,z),target:pos(a,ty,b),fy})
 const entrance=camera(en,top+125,en,top+4,1.53,1.17,1.12)
 const vantage=cut?null:o.entryView?entrance:({
   hall:camera(478,333,518,193,1.324),
   living:camera(527,391,337,U-66,1.68),
   kitchen:camera(489,404,548,V+76,1.277),
   bedroom:camera(C-14,V+14,L+53,554,1.151,1.372,.887),
   bath:camera(B-13,245,361,A+36,1.045,1.41,1.027),
   balcony:camera(333,714,590,721,1.362)
 })[vroom]
 return {w,d:d+.438,cx:w/2,cz:d/2+q(.166,-.166),cut,day,style,groups,rooms:[{x:X(G),y:0,w:P(D-G),d}],l:0,t:0,entry,entryView:entrance,vantage,isNova:true}
}


 function makeRoom(oR,i){
   finish(oR.type)
   seed=(unit+(i+1)*10007)%2147483647||5171
   const edges=[[],[],[],[]],X=oR.x,Y=oR.y,W=oR.w,D=oR.d,kind=oR.type
   for(let j=0;j<rooms.length;j++){
     if(j===i) continue
     let v=rooms[j],mnX=Math.max(X,v.x),mxX=Math.min(X+W,v.x+v.w),mnY=Math.max(Y,v.y),mxY=Math.min(Y+D,v.y+v.d)
     function adj(idx,a,b,len){
       if(len<.15)return
       const primary=v.type==='hall'||kind==='hall'||v.type==='balcony'||kind==='balcony'
       edges[idx].push({j,primary,len,u:(a+b)*.5})
     }
     if(Math.abs(Y-v.y-v.d)<.16)adj(0,mnX-X,mxX-X,mxX-mnX)
     if(Math.abs(X+W-v.x)<.16)adj(1,mnY-Y,mxY-Y,mxY-mnY)
     if(Math.abs(Y+D-v.y)<.16)adj(2,X+W-mnX,X+W-mxX,mxX-mnX)
     if(Math.abs(X-v.x-v.w)<.16)adj(3,Y+D-mnY,Y+D-mxY,mxY-mnY)
   }
   const bath=kind==='bath',hall=kind==='hall',balcony=kind==='balcony'
   const glazing=k=>edges[k].length===1&&rooms[edges[k][0].j].type==='balcony'&&edges[k][0].len>(k%2?D:W)*.64
   const score=k=>(glazing(k)?8:edges[k].length?0:5)+(edges[(k+2)%4].some(n=>n.primary)?4:0)+(edges[(k+3)%4].length?0:1)+(k%2?D:W)*.08
   let q=[0,1,2,3].sort((a,b)=>score(b)-score(a))[0],w=q%2?D:W,d=q%2?W:D
   const front=entry?.index===i
   if(front){
      const facades=[0,1,2,3].filter(k=>k!==entry.side&&(!edges[k].length||glazing(k)))
      const parallel=(entry.side+2)%4
      q=hall?entry.side:facades.includes(parallel)?parallel:(facades.sort((a,b)=>score(b)-score(a))[0]??parallel)
      w=q%2?D:W;d=q%2?W:D
   }
   const entryWall=front?(entry.side+4-q)%4:-1,entryAisle=entryWall===1||entryWall===3
   if(front&&o.entryView&&!cut){
      const k=entryWall,px=[entry.u,w,w-entry.u,0][k],pz=[0,entry.u,d,d-entry.u][k]
      const dx=[0,-1,0,1][k],dz=[1,0,-1,0][k],dist=Math.min(hall?2.23:1.137,entry.depth-.195)
      entryView={eye:[px+dx*dist,1.14,pz+dz*dist],target:[px,1.14,pz],fy:(dist-.14)*.754}
   }
   const h=cut?.825:2.846
   const openings=circulation.doors[i].map(a=>a.slice())
   if(front)openings[entry.side]=[...openings[entry.side],{entrance:true,u:entry.u,len:entry.width}].sort((a,b)=>a.u-b.u)
   const originX=[X,X+W,X+W,X][q],originZ=[Y,Y,Y+D,Y+D][q]
   const floorColor=bath||balcony?grey:floor
   const leftSpace=openings[(q+3)%4].length,rightSpace=openings[(q+1)%4].length
   const flip=entryAisle?entryWall===3:!bath&&!hall&&!balcony&&!rightSpace&&(leftSpace||(kind==='living'&&key==='am-e857e7d16f/0')||pick([false,true],73))
   const tightTurn=openings.flat().some(g=>g.width<.88)
   function construct(){
     box(w/2,-.079,d/2,w,.158,d,bath||balcony?floorColor:modern?'b4aea3':classic?'b9946f':'d9c4a1',bath||balcony||modern?13:4)
     if(!cut&&!balcony){
       box(w/2,2.877,d/2,w,.057,d,white)
       for(let a of [.15,.85])for(let b of [.21,.79]){
         cyl(w*a,2.827,d*b,.062,.022,modern?black:brass,6)
         cyl(w*a,2.821,d*b,.048,.013,'ffefd1',5)
       }
       if(!bath&&!hall){
         pendant(w*(kind==='kitchen'?.608:.512),d*.51,2.156,Math.min(.363,w*.126,d*.134))
         if(classic){
           for(let s of [-1,1])for(let j=0;j<2;j++){
             let m=.221+j*.069
             box(w*.5,2.818,d*.5+s*(d*.5-m),w-2*m,.043,.027,paint)
             box(w*.5+s*(w*.5-m),2.818,d*.5,.027,.043,d-2*m,paint)
           }
         }else if(modern){
           for(let u of [.214,.812]){
              box(w*u,2.816,d*.5,.053,.041,d*.788,black,6)
              for(let v of [.248,.313,.768])cyl(w*u,2.701,d*v,.056,.119,black,6)
           }
         }else if(w>1.5&&d>1.5){
           for(let j of [.189,.793])box(w*.5,2.813,d*j,w-.12,.06,.071,wood,2)
         }
       }
     }
     for(let k=0;k<4;k++){
       let idx=(k+q)%4,width=(k%2?d:w),wallColor=bath?(modern?grey:paint):k===3&&modern?'b3a493':paint
       move([0,w,w,0][k],0,[0,0,d,d][k],-k*PI/2,()=>{
         function wall(u,v){
          if(v-u<.001)return
          let a=(u+v)/2,len=v-u
          if(balcony&&!edges[idx].length){
           box(a,.011,.062,len,.065,.12,grey,3)
           box(a,1.021,.062,len,.056,.054,black,6)
           for(let n=0;n<Math.ceil(len/.119);n++)box(u+.021+n*.119,.529,.055,.019,.981,.022,black,6)
           return
          }
          box(a,h/2,0,len,h,.089,wallColor,bath?13:0)
          box(a,.054,.047,len,.105,.033,classic?white:walnut,classic?0:2)
          if(cut||balcony)return
          box(a,h-.049,.055,len,.102,.129,white)
          if(classic){
            box(a,h-.126,.063,len,.056,.083,'e9dfcf')
            let count=Math.max(1,Math.round(len/1.151))
            if(len>.479)for(let j=0;j<count;j++){
             let m=u+len*(j+.5)/count
             panel(m,1.756,.062,len/count-.168,1.489,white)
             panel(m,.527,.062,len/count-.168,.583,white)
            }
            box(a,.892,.063,len,.047,.043,white)
          }else box(a,h-.119,.103,len,.014,.023,day?white:'ffdfb2',5)
         }
         let win=!rooms[i].kit&&!openings[idx].length&&k!==entryWall&&k===0&&width>1.05&&!hall&&!bath&&!balcony&&(!edges[idx].length||glazing(idx))
         if(win){
           let side=Math.min(.59,width*.157),opening=width-2*side,base=glazing(idx)?.031:.189,top=2.614
           wall(0,side);wall(width-side,width)
           box(width/2,base/2,0,opening,base,.159,wallColor)
           box(width/2,base,tightTurn?0:.045,opening+.07,.055,tightTurn?.134:.23,white,3)
           if(!cut){
            box(width/2,(h+top)/2,0,opening,h-top,.14,wallColor)
            box(width/2,(top+base)/2,-.061,opening,top-base,.009,white,8)
           }
           const H=cut?.717:top-base,n=Math.ceil(opening/1.236)
           for(let j=0;j<=n;j++)box(side+opening*j/n,base+H/2,.004,.044,H,.078,black,6)
           for(let f of [base,base+H])box(width/2,f,.015,opening,.048,.084,black,6)
           if(!cut)drapes(width,side,opening)
         }else{
           let start=0
           for(let door of openings[idx]){
            if(door.entrance){
              const end=door.u+door.len/2
              wall(start,door.u-door.len/2)
              if(!cut)box(door.u,(h+2.225)/2,0,door.len,h-2.225,.098,wallColor)
              frontDoor(door.u,door.len,tightTurn)
              start=end;continue
            }
            const dw=door.width,u=door.u,a=u-dw/2,b=u+dw/2
            wall(start,a)
            if(door.open||door.seam){
              start=b;continue
            }
            const frame=door.glass?black:walnut
            if(!cut){
              const head=door.glass?2.586:2.195
              box(u,(h+head)*.5,0,dw,h-head,.098,wallColor)
              box(u,head,.045,dw+.05,.058,.046,frame,2)
              if(door.glass){
                box(u,head/2,-.061,dw-.025,head,.009,white,8)
                box(u-dw*.171,head/2,.01,.031,head,.059,black,6)
                box(u,.024,.02,dw,.041,.07,black,6)
                box(u-dw*.171,.948,.069,.022,.229,.038,brass,6)
              }else{
                box(u,1.093,0,dw-.024,2.174,.044,wood,2)
                if(classic)panel(u,1.1,.035,dw*.722,1.844,walnut)
                if(front&&hall&&Math.min(w,d)<1.09){
                  box(u+dw*.331,1.047,.027,.062,.184,.009,black,6)
                  box(u+dw*.331,1.047,.037,.018,.129,.019,brass,6)
                }else box(u+dw*.331,1.047,.078,.14,.032,.052,brass,6)
              }
            }else{
              box(u,.009,.046,dw-.039,.017,.091,door.glass?black:wood,2)
              box(u,.019,.084,dw-.033,.005,.012,brass,6)
            }
            for(let s of [-1,1]){
              const x=u+s*dw/2
              box(x,cut?.46:1.1,tightTurn?.026:.039,.047,cut?.921:2.2,tightTurn?.05:.076,frame,2)
              box(x+s*.026,cut?.45:1.1,tightTurn?.052:.078,.025,cut?.904:2.2,tightTurn?.012:.025,wood,2)
              if(cut)box(x,.924,tightTurn?.026:.042,.056,.014,tightTurn?.061:.098,brass,6)
            }
            start=u+dw/2
           }
           wall(start,width)
         }
       })
     }
     // Work in the same local frame both for the dollhouse and a room camera.
     // Reserve each threshold and an unobstructed interior landing. Through
     // rooms additionally need a route between all landings after furnishing.
     const items=[],gates=[],keep=[],rect=(x,z,w,d)=>[x-w/2,z-d/2,x+w/2,z+d/2]
     const at=(k,u,n)=>[[u,w-n,w-u,n][k],[n,u,d-n,d-u][k]]
     for(let k=0;k<4;k++)for(let a of openings[(k+q)%4]){
       const depth=Math.min(k%2?w:d,a.entrance?1.17:.79),width=a.width||a.len
       const [x,z]=at(k,a.u,depth/2)
       const strip=Math.min(width,a.entrance?.97:.866)
       keep.push(k%2?rect(x,z,depth,strip):rect(x,z,strip,depth))
       const [tx,tz]=at(k,a.u,.133)
       keep.push(k%2?rect(tx,tz,.266,width):rect(tx,tz,width,.266))
       gates.push([x,z])
     }
     circulation.layouts[i]={w,d,q,items,keep,gates}
     const clashes=(a,b,p=.012)=>a[0]<b[2]+p&&b[0]<a[2]+p&&a[1]<b[3]+p&&b[1]<a[3]+p
     const landing=(a,b,c)=>[Math.min(a[0],b[0])-c,Math.min(a[1],b[1])-c,Math.max(a[0],b[0])+c,Math.max(a[1],b[1])+c]
     function reachable(boxes){
       if(gates.length<2)return true
       const reach=.33,start=gates[0]
       function clear(a,b){const path=landing(a,b,reach);return !boxes.some(v=>clashes(path,v,0))}
       function pass(u,v){
          const a=[u[0],v[1]],b=[v[0],u[1]]
          return (clear(u,a)&&clear(a,v))||(clear(u,b)&&clear(b,v))
       }
       for(let j=1;j<gates.length;j++){
         const end=gates[j]
         if(pass(start,end))continue
         let ok=false
         for(let x of [.42,w-.42,w/2,...(key==="am-381b758ffb/0"&&i===8?[3.026]:[]),(start[0]+end[0])/2]){
           if(pass(start,[x,start[1]])&&pass([x,start[1]],[x,end[1]])&&pass([x,end[1]],end)){ok=true;break}
         }
         if(!ok)for(let z of [.42,d-.42,d/2,(start[1]+end[1])/2]){
           if(pass(start,[start[0],z])&&pass([start[0],z],[end[0],z])&&pass([end[0],z],end)){ok=true;break}
         }
         if(!ok)return false
       }
       return true
     }
     const available=a=>!keep.some(v=>clashes(a,v))&&!items.some(v=>clashes(a,v))&&reachable([...items,a])
     function reserve(name,a,draw){
       if(a[0]<.047||a[1]<.047||a[2]>w-.047||a[3]>d-.047||!available(a))return false
       a.name=name;items.push(a);draw();return true
     }
     const windowWall=!rooms[i].kit&&entryWall!==0&&w>1.05&&!hall&&!bath&&!balcony&&(!edges[q].length||glazing(q))
     const walls=[flip?1:3,flip?3:1,2,0]
     let deferFixtures
     function against(name,sides,depth,wanted,min,draw,target=.5,allowWindow=false){
       let best=null
       for(let k of sides){
          if(k===0&&windowWall&&!allowWindow)continue
          const extent=k%2?d:w,perp=k%2?w:d
          if(depth>perp-.07)continue
          let ranges=[[.095,extent-.095]]
          for(let r of [...items,...keep]){
            let vertical=k%2,near=[r[1],w-r[2],d-r[3],r[0]][k]
            if(near>depth+.018)continue
            let a=r[vertical]-.024,b=r[2+vertical]+.024
            ranges=ranges.flatMap(([u,v])=>v<=a||u>=b?[[u,v]]:[[u,Math.min(a,v)],[Math.max(b,u),v]])
          }
          for(let [u,v] of ranges){
            let span=Math.min(v-u,wanted)
            if(span<min)continue
            for(let amount of [span,min]){
             let a=u+amount/2,b=v-amount/2
             for(let m of [clamp(extent*target,a,b),a,b]){
               const [x,z]=at(k,k>=2?extent-m:m,0)
               const box=k%2?rect(k===1?w-depth/2:depth/2,z,depth,amount):rect(x,k===2?d-depth/2:depth/2,amount,depth)
               const score=amount-.16*sides.indexOf(k)-Math.abs(target*extent-m)*.086
               if((best&&best.score>=score)||!available(box))continue
               best={k,x,z,m,amount,score,box}
             }
            }
          }
       }
       if(!best)return null
       const {k,x,z,amount,box}=best
       box.name=name;items.push(box)
       const render=()=>move(x,0,z,(3-k)*PI/2,()=>draw(amount,k))
       if(deferFixtures)deferFixtures.push(render)
       else render()
       return best
     }
     function island(name,sizeX,sizeZ,targets,draw){
       for(let [x,z] of targets)if(reserve(name,rect(x,z,sizeX,sizeZ),()=>draw(x,z)))return true
       return false
     }
     const corners=[[.43,.43],[w-.43,.43],[w-.43,d-.43],[.43,d-.43]]
     const greenery=()=>island('plant',.72,.72,corners,(x,z)=>plant(x,0,z,.763))
// Allur 1.7: this room is the dressing room of the drawing (no. 6).
     if(rooms[i].kit){
       for(const k of [3,1,0,2]){
         against('storage',[k],.568,3.1,.68,span=>{
           let top=cut?.79:2.46
           box(.29,top/2,0,.492,top,span-.018,wood,2)
           const n=Math.ceil(span/.52)
           for(let x=0;x<n;x++){
             const z=span*((x+.5)/n-.5)
             box(.551,top/2,z,.04,top-.011,span/n-.009,x===1?linen:oak,2)
             if(!cut)box(.58,1.241,z+span/n*.335,.033,.369,.016,brass,6)
           }
         })
       }
       return
     }
     if(key==='am-381b758ffb/0'&&kind==='living'&&q===1){
       // Window aisle to balcony kept free. Sofa faces the TV, dining is behind the sofa.
       const sx=2.214,sz=1.646
       carpet(1.625,sz,2.29,2.18)
       reserve('sofa',rect(sx,sz,.85,1.619),()=>sofa(sx,sz,1.605,-PI/2,.811))
       reserve('media',rect(.36,sz,.614,1.97),()=>move(.071,0,sz,PI,()=>mediaWall(0,0,1.936)))
       reserve('table',rect(1.216,sz,.72,.743),()=>coffee(1.216,sz,.676))
       const tx=4.165,tz=1.649
       reserve('dining',rect(tx,tz,1.515,2.21),()=>dining(tx,tz,.413,w,d))
       greenery()
       return
     }

     if(bath){
       // Try alternative fixture positions without emitting any geometry
       // until the best navigable arrangement has been selected.
       let compact=false,aim=.72,solution=null
       // Allur 1.7, bathroom next to the dressing room. Fixtures stand as in its pictures.
       const own=key==='am-381b758ffb/0'&&i===2?{sink:[[1],.53],WC:[[0],.806],shower:[[3],.55]}:{}
       function sink(){const vanity=!compact&&against('sink',own.sink?.[0]||[0,1,3,2],.65,Math.min(1.275,Math.max(.685,w-(own.sink?.8:.967))),.546,span=>{
          move(0,0,span/2,PI/2,()=>bathroom(span,1.51,true))
       },own.sink?.[1]||aim)
       if(!vanity)against('sink',[0,1,3,2],.47,.686,.475,span=>{
         box(.266,.611,0,.327,.377,span-.066,wood,2)
         box(.255,.826,0,.409,.067,span,white,3,.021)
         oval(.281,.871,0,.131,span*.328,.09,white,3)
         cyl(.097,.841,0,.022,.256,brass,6)
         box(.172,1.08,0,.194,.041,.042,brass,6)
       },aim)}
       function toilet(){const wc=against('WC',own.WC?.[0]||[3,1,0,2],.772,.65,.506,()=>{
         box(.144,.376,0,.27,.742,.396,white,3,.042)
         round(.414,.232,0,.355,.244,.224,white,3)
         round(.479,.479,0,.277,.034,.213,white,3)
         shade(.39,0,0,.781,.531)
       },own.WC?.[1]||1-aim)
       if(!wc)against('WC',[3,1,0,2],.599,.528,.415,()=>{
         box(.075,.358,0,.126,.689,.369,white,3,.032)
         round(.334,.251,0,.258,.196,.193,white,3)
         round(.348,.459,0,.234,.028,.186,white,3)
         shade(.334,0,0,.49,.394)
       },1-aim)}
       function shower(){const wet=against('shower',own.shower?.[0]||[1,2,3,0],.905,1.13,.84,span=>{
         box(.474,.049,0,.856,.096,span-.025,white,3)
         box(.844,.61,span/2-.041,.06,1.182,.055,brass,6)
         if(!cut){
           cyl(.071,.52,0,.016,1.654,brass,6)
           box(.224,2.161,0,.344,.027,.035,brass,6)
           cyl(.414,2.113,0,.185,.031,brass,6)
         }
       },own.shower?.[1]||aim)
       if(!wet)against('shower',[1,2,3,0],.796,.886,.784,span=>{
         box(.414,.029,0,.755,.063,span-.024,white,3)
         box(.775,.423,span/2-.041,.042,.775,.05,brass,6)
         if(!cut){
           cyl(.07,.52,0,.016,1.654,brass,6)
           box(.194,2.161,0,.294,.027,.035,brass,6)
           cyl(.359,2.113,0,.156,.031,brass,6)
         }
       },aim)}
       for(let trial=0;trial<12;trial++){
         aim=trial%2?.19:.81
         compact=trial>=6
         items.length=0
         deferFixtures=[]
         const arr=trial%6<2?[sink,toilet,shower]:trial%6<4?[toilet,sink,shower]:[shower,toilet,sink]
         arr.forEach(f=>f())
         const score=items.reduce((a,b)=>a+({WC:10,sink:9,shower:4}[b.name]||0),0)
         if(!solution||score>solution.score)solution={score,boxes:items.slice(),renderers:deferFixtures}
         if(score===23)break
       }
       items.length=0;items.push(...solution.boxes)
       deferFixtures=null
       for(const render of solution.renderers)render()
       return
     }
     if(balcony){
       island('chair',.76,.76,corners,(x,z)=>chair(x,z,x>w/2?-.495:.48,.87))
       greenery();return
     }
     if(hall){
       if(w>1.1&&d>1.1){
         if(!front)carpet(w*.5,d*.5,w*.48,d*.718)
         else if(d>2.11)carpet(w*.5,.839+(d-.93)*.47,w*.43,(d-.93)*.827)
         if(!front&&!edges[q].length&&!cut)framed(w*.5,1.469,.079,Math.min(w*.734,1.41),.873,olive)
       }
       return
     }
     if(kind==='bedroom'){
       const wide=pick([1.58,1.76,1.89],71)
       for(let [len,extra,min,compact] of [[2.046,1.056,1.26,false],[2,.211,1.12,true],[1.923,.211,.82,true],[1.815,.202,.746,true],[1.774,.203,.714,true]]){
         const place=against('bed',walls,len+.195,wide+extra,min+extra,span=>{
            bed(len/2+.132,0,Math.min(wide,span-extra),len,PI/2,compact)
         },.5,compact&&len<1.96)
         if(place){
           const vertical=place.k%2
           carpet(w*.501,d*.501,Math.min(w*.822,vertical?2.47:2.69),Math.min(d*.814,vertical?2.69:2.47))
           if(Math.min(w,d)>2.6)against('closet',[(place.k+2)%4],.567,2.57,1.12,span=>{
              box(.29,cut?.383:1.239,0,.474,cut?.767:2.478,span,paint)
              if(!cut)for(let j=0;j<5;j++){
                box(.543,1.226,span*(-.4+j*.2),.039,2.44,span*.196,wood,2)
                box(.57,1.166,span*(-.464+j*.2),.033,.271,.017,black,6)
              }
           })
           if(Math.min(w,d)>2.52)greenery()
           break
         }
       }
     }else if(kind==='kitchen'){
       const c=against('counter',walls,.772,5.18,1.098,span=>counter(.081,0,span-.026,PI/2))||
          against('counter',walls,.587,3.51,.917,span=>{
            move(.051,0,0,0,()=>{M[0]*=.759;counter(0,0,span-.026,PI/2)})
          },.5,true)||
          against('counter',walls,.422,2.5,.86,span=>{
            box(.221,.44,0,.347,.842,span-.042,wood,2)
            box(.221,.887,0,.385,.053,span-.021,white,3)
            box(.222,.92,-span*.23,.29,.012,span*.43,black,14)
            for(let t of [-1,1])cyl(.222,.928,-span*.23+t*span*.106,.082,.009,grey,3)
            box(.209,.919,span*.206,.285,.015,span*.358,grey,3)
            cyl(.105,.921,span*.206,.015,.27,brass,6)
            box(.169,1.19,span*.206,.144,.018,.02,brass,6)
          },.5,true)
       const r=Math.min(w*.167,.561,d*.18)
       if(c&&r>.378){
         const tx=c.k===1?.34:c.k===3?.66:.50,tz=c.k===2?.33:c.k===0?.67:.50
         island('dining',classic?2*r+.09:modern?1.5:2.302*r+.32,classic?2*r+1.258:modern?2.66*r+.04:2.34*r,
           [[w*tx,d*tz],[w*tx,d*.378],[w*tx,d*.621],[w*.48,d*.52]],(x,z)=>dining(x,z,r,w,d))
       }
     }else if(kind==='study'){
       const c=against('desk',walls,1.46,1.72,.936,span=>writingDesk(.118,0,PI/2,span-.029))||
         against('desk',walls,1.46,1.45,.93,span=>writingDesk(.118,0,PI/2,span-.029),.5,true)
       if(c){
         if(Math.min(w,d)>2.344)against('daybed',[(c.k+2)%4],.961,1.87,1.37,span=>sofa(.523,0,span-.078,PI/2,.791))
         greenery()
       }
     }else{
       carpet(w*.486,d*.501,Math.min(w*.739,2.738),Math.min(d*.827,3.017))
       const s=Math.min(.965,Math.max(.785,Math.min(w,d)*.305)),wide=pick([2.67,2.994,3.28],49)
       function lounge(ext){
         return against('sofa',walls,s+.158+ext,wide+.078,ext?2.25:1.357,span=>{
           const size=span-.078,cz=0
           sofa(s*.5+.11,0,size,PI/2,s,ext)
           if(!cut&&d>1.321)move(.101,0,cz,PI/2,()=>{
           if(modern){
            for(let i=-8;i<=8;i++)box(i*.043-size*.344,1.37,.013,.029,2.739,.068,walnut,2)
            if(pick([0,1],37))framed(.256,1.675,.048,size*.479,.966,accent,black)
            else for(let s of [-1,1])framed(size*(.13+s*.134),1.658,.048,size*.221,1.106,s<0?accent:grey,black)
           }else if(classic){
              if(pick([0,1],17))for(let i of [-1,1])framed(i*size*.181,1.691,.042,size*.32,Math.min(size*.442,1.147),i>0?grey:accent,brass)
              else framed(0,1.689,.042,size*.676,Math.min(size*.369,1.033),accent,brass)
           }else{
              battens(size*.314,.024,size*.231,2.741,10)
              move(-size*.115,1.574,.042,0,()=>{
                const R=Math.min(.607,size*.247)
                cyl(0,0,0,R,.028,'d7bd92',0)
                hoop(0,.032,0,R,R,.028,.019,walnut,2)
              },PI/2)
              box(-size*.151,1.016,.058,size*.561,.051,.083,wood,2)
           }
         })

         },pick([.486,.513,.558],57),ext<0)
       }
       const couch=(modern&&Math.min(w,d)>3.38&&lounge(.42))||lounge(0)||lounge(-.001)
       if(couch){
         const k=couch.k,along=k%2?d:w,across=k%2?w:d
         const flipAxis=k===1||k===2
         const facing=n=>flipAxis?across-n:n
         const p=(x,z)=>k%2?[facing(x),z]:[z,facing(x)]
         const t=Math.min(.986,across*.26,along*.27),draw=(x,z)=>coffee(x,z,t)
         const tx=Math.max(across*.53,s+.18+t*.5)
         const m=couch.m
         against('media',[(k+2)%4],.572,Math.min(along*.65,2.878),1.14,span=>{
            move(.072,0,0,PI,()=>mediaWall(0,0,span-.02))
         },m/along)
         island('table',t*.96,t*1.07,[p(tx,m),p(tx,m-.27),p(tx,m+.33),p(tx+.269,m),p(tx+.31,m+.279),p(tx+.38,m-.37)],draw)||
           island('table',.653,.717,[p(s+.685,m),p(tx,m-.86),p(tx,m+.86),p(tx-.213,m-.92),p(tx-.213,m+.92),p(tx,m),p(tx+.38,m-.82)],(x,z)=>coffee(x,z,.669))
         if(across>3.015&&along>2.51){
           island('seat',.851,.851,[p(across*.65,.68),p(across*.64,along-.69),p(across*.61,.51)],(x,z)=>{
             if(japan){cyl(x,.028,z,.344,.137,'af986c',11);cyl(x,.167,z,.311,.053,cloth,1)}
             else chair(x,z,-.631+(3-k)*PI/2,.954)
           })
         }
       }
       greenery()
       if(Math.max(w,d)>3.311)island('lamp',.481,.481,corners,(x,z)=>{
         cyl(x,.02,z,.206,.44,wood,2);lamp(x,.47,z)
       })
     }

   }
   if(cut||joined)move(originX,0,originZ,-PI*q/2,construct)
   else {
     construct()
     // The same open-plan partitions remain open in the eye-level view.
     // Show the adjoining spaces through them, in the selected room's frame.
     const visible=new Set([i])
     for(const n of visible)for(const group of circulation.doors[n])for(const door of group)
       if(door.open||door.seam)visible.add(door.j)
     if(visible.size>1){
       joined=true
       move(0,0,0,PI*q/2,()=>move(-originX,0,-originZ,0,()=>{
          for(const n of visible)if(n!==i)makeRoom(rooms[n],n)
       }))
       joined=false
     }
   }
   return {w,d,mirror:flip}
 }
 let dims
 if(cut){
   for(let i=0;i<rooms.length;i++)makeRoom(rooms[i],i)
   dims={w:r-l,d:b-t,cx:(r+l)/2,cz:(t+b)/2}
 }else dims=makeRoom(rooms[o.room],o.room)
 return {...dims,cut,groups,rooms,l,t,day,style,entry,entryView,circulation}
}

const vertexShader=`
attribute vec3 coord,normal,albedo;
attribute float matId;
uniform vec3 eye,forward,right,up;
uniform vec2 lens;
uniform vec4 passInfo,skyBox,settings;
uniform vec2 slope;
varying vec3 p,n,base;
varying float material;
void main(){
 vec3 delta=coord-eye;
 float z=dot(delta,forward);
 gl_Position=vec4(dot(delta,right)*lens.x,dot(delta,up)*lens.y,z*1.0003-(.045+1.35*settings.y),z);
 if(passInfo.x==1.){
   vec2 projected=(coord.xz+coord.y*slope)*skyBox.xy+skyBox.zw;
   gl_Position=vec4(projected*2.-1.,.76-.5*coord.y,1.);
 }
 p=coord;n=normal;base=albedo;material=matId;
}
`
const fragmentShader=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 eye;
uniform vec2 size;
uniform vec4 settings;
uniform vec2 ready;
uniform sampler2D noiseTex,treeTex,woodTex,shadowTex,viewTex;
uniform vec3 forward,right,up;
uniform vec4 passInfo,skyBox;
uniform vec2 lens,slope;
varying vec3 p,n,base;
varying float material;
vec4 encodeZ(float depth){
 float a=clamp(depth,0.,.99998)*255.;
 return vec4(floor(a)/255.,fract(a),.0,1.);
}
float depthAt(vec4 s){return dot(s.rg,vec2(1.,1./255.));}
float shadowTap(vec2 st,float z){
 float other=depthAt(texture2D(shadowTex,st));
 return smoothstep(-.0007,.0007,other-z);
}
float directShadow(vec3 N,float tilt,float grain){
 if(passInfo.y<.5)return 1.;
 float penumbra=max(1.54*passInfo.w,.0051);
 vec3 shifted=p+N*min(.026,.003+.006*(1.-tilt)/max(.16,tilt));
 vec2 uv=(shifted.xz+shifted.y*slope)*skyBox.xy+skyBox.zw;
 float z=.88-.25*shifted.y-.00115;
 vec2 offset=vec2(.37+grain*.23,.1-grain*.24)*penumbra;
 float c=shadowTap(uv,z);
 {
  c+=shadowTap(uv+offset,z);
  offset=mat2(-.862,.736,-.736,-.862)*offset;
 }
 {
  c+=shadowTap(uv+offset,z);
  offset=mat2(-.862,.736,-.736,-.862)*offset;
 }
 {
  c+=shadowTap(uv+offset,z);
  offset=mat2(-.862,.736,-.736,-.862)*offset;
 }
 {
  c+=shadowTap(uv+offset,z);
  offset=mat2(-.862,.736,-.736,-.862)*offset;
 }
 {
  c+=shadowTap(uv+offset,z);
  offset=mat2(-.862,.736,-.736,-.862)*offset;
 }
 {
  c+=shadowTap(uv+offset,z);
  offset=mat2(-.862,.736,-.736,-.862)*offset;
 }
 return c/7.;
}
float contact(vec3 N,float grain){
 if(passInfo.z<.5)return 1.;
 // Reconstruct signed distances in view space. Both passes use the same projection.
 float z=1./gl_FragCoord.w;
 vec3 v=p-eye;
 vec2 ray=vec2(dot(v,right),dot(v,up))/z;
 vec2 uv=ray*lens*.5+.5;
 vec3 normalV=vec3(dot(N,right),dot(N,up),dot(N,forward));
 vec2 spin=texture2D(noiseTex,gl_FragCoord.xy/256.).gb-.5;
 spin=normalize(vec2(.552,.838)+spin*.69);
 float d=.019+grain*.003;
 float amount=0.;
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 {
   vec2 dv=spin*d/max(z,.55);
   vec2 pos=uv+dv*lens*.5;
   float zz=depthAt(texture2D(viewTex,pos))*64.;
   float dz=zz-z;
   vec3 a=vec3(zz*dv+dz*ray,dz);
   float r=dot(a,a);
   float cosPhi=max(0.,dot(normalV,a)-.0025-.00047*z)*inversesqrt(.00009+r);
   amount+=cosPhi/(1.+r*12.);
   d=d*1.294+.0038;
   spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
 }
 return max(.53,1.-amount*.098);
}
float rand2(vec2 s){return fract(sin(dot(s,vec2(12.321,7.23)))*4321.871);}
float ns(vec2 s){return texture2D(noiseTex,s*.00390625).r;}
float cloudy(vec2 s){return .61*ns(s)+.26*ns(s*2.11)+.13*ns(s*5.47);}
void main(){
 float k=floor(material+.5),day=settings.x,cut=settings.y;
 if(passInfo.x==1.){
   if(k==8.||k==5.||p.y>2.765)discard;
   gl_FragColor=encodeZ(gl_FragCoord.z);return;
 }
 if(passInfo.x==2.){gl_FragColor=encodeZ(1./(gl_FragCoord.w*64.));return;}
 vec3 color=base;
 vec3 N=normalize(n+vec3(.00001)),V=normalize(eye-p);
 if(dot(N,V)<0.)N=-N;
 vec3 absN=abs(N);
 vec2 uv=absN.y>.66?p.xz:(absN.x>.73?p.zy:p.xy);
 float spec=.016,gloss=19.;
 float grain=texture2D(noiseTex,gl_FragCoord.xy/256.).r-.5;
 if(k==15.){
   vec2 r=abs(n.xz)-base.xy;
   float depth=length(max(r,vec2(0.)));
   float foot=exp(-depth*depth*8.)*.126+exp(-depth*19.)*.193;
   gl_FragColor=vec4(.172,.118,.081,foot);return;
 }
 if(k==7.){
   float drop=pow(1.-smoothstep(.29,1.,length(n.xz)),1.4)*n.y;
   gl_FragColor=vec4(.119,.074,.044,drop);return;
 }
 if(k==5.){
   gl_FragColor=vec4(mix(vec3(1.,.842,.626),base,.66*day+.11),1.);return;
 }
 if(k==8.){
   vec2 fc=vec2(.48+(p.x/size.x-.5)*.57,.62-p.y*.212)+.041*V.xy;
   if(base.b<.003)fc=vec2(.50-.215*atan(V.x,V.z),.347+.62*V.y);
   if(base.b>=.003&&(abs(V.z)<.29||fc.x<.02||fc.x>.98))fc.x=.5+.38*V.z*sign(V.x);
   float s=cloudy(fc*vec2(33.,7.));
   float leaves=cloudy(fc*vec2(44.,53.));
   vec3 sky=mix(vec3(.75,.83,.86),vec3(.986,.996,.993),s);
   vec3 woodland=mix(vec3(.364,.427,.265),vec3(.793,.815,.668),leaves);
   vec3 trees=texture2D(treeTex,clamp(fc,0.,1.)).rgb;
   woodland=mix(woodland,trees,ready.x);
   vec3 outside=mix(woodland,sky,smoothstep(1.15,2.03,p.y-.86*s)*(1.-.9*ready.x));
   vec3 night=vec3(.073,.125,.169)+.08*outside;
   outside=mix(night,min(vec3(1.),outside*vec3(1.061,1.055,1.03)+vec3(.28,.276,.266)),day);
   gl_FragColor=vec4(outside+grain*.009,1.);return;
 }
 if(k==16.){
   // Satin bronze, stepped bas-relief ridges and a fine kintsugi seam.
   vec2 st=base.xy;
   float patina=cloudy(st*4.3),dent=ns(st*63.);
   float y=st.y+.013*(dent-.5);
   float ridge=.13*sin(st.x*3.9+.39)+.051*cos(st.x*7.1-.21)+.141*(cloudy(st*6.)-.5);
   float lead=y-ridge*.75+.134*st.x-.028;
   float front=y-.135*cos(4.03*st.x+1.76)-.102*st.x+.253+.115*(cloudy(st.yx*7.33)-.57);
   vec3 bronze=mix(vec3(.465,.331,.197),vec3(.858,.666,.421),.75*patina+.22+.19*st.y);
   bronze=mix(bronze,vec3(.367,.305,.225)+patina*.125,smoothstep(-.012,.012,-lead));
   bronze=mix(bronze,vec3(.204,.241,.203)+patina*.142,smoothstep(-.012,.012,-front));
   float edge=min(abs(lead),abs(front));
   float burnish=.19*exp(-edge*82.)+.25*smoothstep(.903,.985,length(st));
   vec2 sunPos=st-vec2(-.305,.408);
   float r=length(sunPos);
   bronze+=vec3(.16,.119,.054)*(1.-smoothstep(.188,.2,r));
   bronze+=.043*sin(r*237.)*(1.-smoothstep(.192,.237,r));
   float crack=st.x-.242+.32*st.y+.153*sin(4.5*st.y+.33)+.081*sin(11.4*st.y)+.119*(cloudy(st.yx*16.)-.5);
   float fork=crack-.47*(st.y+.162)+.063*sin(22.3*(st.y+.162));
   float line=min(abs(crack),abs(fork)+.63*max(-.162-st.y,0.));
   bronze-=.124*exp(-line*48.);
   bronze+=vec3(.57,.396,.174)*(1.-smoothstep(.003,.018,line));
   float metallic=.111*(dent-.5)+.168*(patina-.5)+.072*grain;
   color=bronze+vec3(1.,.842,.53)*(burnish+metallic);
   N=normalize(N+vec3(0.,.203*(dent-.5),.124*(ns(st*29.)-.5)));
   spec=.216;gloss=27.;
 }else if(k==0.){
   color+=.018*grain+.022*(cloudy(uv*2.6)-.5);
 }else if(k==1.||k==11.){
   vec2 weave=uv+vec2(.0033,.0027)*(cloudy(uv*5.2)-.5);
   float yarn=ns(weave*vec2(222.,16.))-.5;
   float warp=ns(weave.yx*vec2(191.,14.))-.5;
   float fibre=ns(weave*307.)-.5;
   float fabric=.104*yarn+.097*warp+.082*fibre+.023*grain;
   float thread=sin(weave.x*478.+.69*warp)*sin(weave.y*412.+1.17*yarn);
   float weaveLift=.063*(cloudy(uv*21.)-.5)+fabric+.022*thread;
   color*=1.+weaveLift*1.09;
   color+=.021*(yarn+warp);
   color=mix(color,vec3(.998,.958,.917),.178*pow(1.-clamp(dot(N,V),0.,1.),2.5));
   if(k==11.)color+=.016*sin(.46*uv.y+ns(uv*13.)+uv.x*29.);
   N=normalize(N+vec3(warp*.093,(thread+fibre)*.052,yarn*.083));
   spec=.007;
 }else if(k==2.||k==4.){
   vec2 q=uv;
   if(k==4.){
     q*=vec2(5.3,.573);
     float j=rand2(vec2(floor(q.x),1.824));
     q.y+=j*1.94;
     vec2 f=abs(fract(q)-.5);
     color-=.098*smoothstep(.486,.501,max(f.x,f.y*.984));
     color+=.076*(rand2(floor(q))-.5);
     q=uv+vec2(j*7.84,j*3.132);
   }
   float warp=.049*cloudy(q*vec2(7.31,1.03))+.029*sin(q.y*3.641+q.x*1.8);
   float pattern=cloudy(vec2((q.x+warp)*88.,q.y*2.47));
   float vein=sin((q.x+warp)*412.+pattern*4.174);
   vec2 st=.5-abs(fract(q*vec2(.79,.5))-.5);
   vec3 tw=texture2D(woodTex,st*2.).rgb;
   float pores=ns(vec2((q.x+warp)*194.,q.y*14.1))-.5;
   color+=(pattern-.5)*.126+vein*.016+grain*.015+pores*.046;
   color+=vec3(.038,.021,-.014)*(pattern-.5);
   color*=1.+ready.y*.684*(dot(tw,vec3(.31,.54,.15))-.42);
   spec=k==4.?.078:.039;gloss=k==4.?30.:24.;
 }else if(k==3.||k==13.){
   float m=cloudy(uv*4.7);
   float u=sin(uv.x*5.41+uv.y*2.615+cloudy(uv*2.41)*8.+m*1.4);
   color+=.073*(m-.5)+grain*.016;
   color-=.062*(1.-smoothstep(.0,.138,abs(u)))*smoothstep(.28,.68,m);
   if(k==13.){
    vec2 f=abs(fract(uv/vec2(1.2,.6))-.5);
    color-=.099*smoothstep(.492,.5,max(f.x,f.y));
   }
   spec=.051;gloss=37.;
 }else if(k==6.){
   color*=.902;
   spec=.419;gloss=65.;
 }else if(k==9.){
   vec2 q=uv;
   float mm=cloudy(q*29.);
   vec3 paper=vec3(.86,.809,.72);
   float layer=sin(q.x*4.42+q.y*1.61)*.528+sin(q.y*3.64)*.641;
   color=mix(paper,base,smoothstep(.16,.24,layer+mm*.08));
   color=mix(color,vec3(.254,.199,.143),smoothstep(.51,.54,sin(q.y*6.42+q.x*1.14+mm*.088)-q.x*.094));
   color=mix(color,vec3(.75,.412,.222),1.-smoothstep(.146,.153,length(fract(q/1.009)-vec2(.466,.649))));
   color+=grain*.069+mm*.043;
 }else if(k==10.||k==14.){
   vec3 refl=reflect(-V,N);
   color+=vec3(.108,.112,.128)*(.12+smoothstep(.17,.712,abs(refl.x)))+vec3(.057)*refl.y;
   spec=.118;gloss=63.;
 }else if(k==12.){color*=.923+ns(uv*53.)*.18;}
 vec3 sun=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 delta=vec3(size.x*.50,1.86,-.58)-p;
 vec3 L=normalize(delta),R=reflect(-V,N);
 float sky=.52+.477*N.y;
 float diffuse=max(dot(N,L),0.);
 float wall=min(min(p.x,size.x-p.x),min(p.z,size.y-p.z));
 float corner=1.-.167*exp(-max(min(p.y,2.84-p.y),.0)*9.)*(1.-absN.y);
 corner*=1.-.17*exp(-abs(wall)*7.4)*absN.y;
 float ao=contact(N,grain)*mix(corner,1.,cut);
 float ndv=clamp(dot(N,V),0.,1.);
 float fall=1.-smoothstep(.1,size.y+2.05,length(delta));
 float avail=settings.z;
 vec3 indirect=vec3(.741,.712,.676)+vec3(.119,.133,.142)*sky;
 indirect+=vec3(.137,.168,.202)*diffuse*(.45+.55*avail);
 indirect+=vec3(.177,.171,.167)*fall*avail;
 vec3 bulb=vec3(size.x*.514,2.288,size.y*.505)-p;
 float b2=dot(bulb,bulb)+.012;
 vec3 B=bulb*inversesqrt(b2);
 float lamp=(.26+max(dot(B,N),.0))/(1.+.452*b2);
 vec3 warm=vec3(1.,.776,.528);
 vec3 living=mix(vec3(.492,.422,.359)+vec3(.02,.042,.089)*diffuse,indirect,day);
 living+=warm*mix(1.034,.165,day)*lamp;
 living+=warm*.206*exp(-abs(p.y-2.72)*10.)*(1.-day);
 vec3 overhead=vec3(.681,.654,.61)+vec3(.181,.192,.207)*sky;
 living=mix(living,overhead*(.694+.306*day),cut);
 float cosine=max(0.,dot(sun,N));
 float light=0.;
 if(cosine>.001&&(cut>.5||day*avail>.0)){
   float shadow=directShadow(N,cosine,grain);
   vec2 projected=p.xy+vec2(-slope.x,1.)*(p.z/slope.y);
   float margin=min(.59,size.x*.157);
   float opening=min(min(projected.x-margin,size.x-margin-projected.x),min(2.61-projected.y,projected.y-.16));
   float aperture=smoothstep(-.04,.06,opening);
   light=cosine*shadow*mix(aperture*.686,.289,cut);
 }
 vec3 shaded=color*ao*(living+mix(vec3(1.161,.961,.733),vec3(.991,.991,.967),cut)*light);
 float fresnel=pow(1.-ndv,3.);
 float windowLobe=pow(max(.001,dot(R,L)),gloss*.6);
 float softLobe=pow(max(.001,dot(R,B)),gloss*.92);
 vec3 reflected=vec3(.968,.981,1.)*windowLobe*day*(.19+.81*avail);
 reflected+=vec3(1.,.817,.612)*softLobe*(.81-.47*day);
 float edge=smoothstep(.03,.15,-R.z)*smoothstep(-.28,.061,R.y)*(1.-smoothstep(.49,.88,abs(R.x)));
 float sheen=mix(.026,.089,step(.045,spec));
 shaded+=ao*(spec*(reflected+vec3(.248,.213,.188)*sky+edge*.413*day*(1.-cut)*avail)+sheen*fresnel);
 // Filmic highlight shoulder in display space leaves timber and brass saturated.
 vec3 hot=max(shaded-.79,.0);
 shaded=min(shaded,vec3(.79))+hot/(1.+hot*4.82);
 vec3 viewRay=normalize(p-eye);
 float off=1.-max(.0,dot(viewRay,forward));
 shaded*=1.-.21*off;
 shaded+=grain*.008;
 gl_FragColor=vec4(clamp(shaded,.0,1.),1.);
}
`

const instances=new WeakMap(),programs=new WeakMap(),decoded=new Map()
function flat(canvas,o){
 let ctx=canvas.getContext('2d')
 let rooms=o.rooms,zoom=1
 function draw(){
   if(!ctx)return
   const l=Math.min(...rooms.map(v=>v.x)),t=Math.min(...rooms.map(v=>v.y))
   const r=Math.max(...rooms.map(v=>v.x+v.w)),b=Math.max(...rooms.map(v=>v.y+v.d))
   const w=canvas.width=canvas.clientWidth*2,h=canvas.height=canvas.clientHeight*2
   const colors=palettes[o.style||0],k=.89*zoom*Math.min(w/(r-l),h/(b-t))
   ctx.fillStyle=css(colors[1]);ctx.fillRect(0,0,w,h)
   ctx.translate((w-(r-l)*k)/2,(h-(b-t)*k)/2)
   for(let [j,v] of rooms.entries()){
     let x=(v.x-l)*k,y=(v.y-t)*k
     ctx.fillStyle=css(colors[j===o.room?4:9])
     ctx.fillRect(x,y,v.w*k,v.d*k)
     ctx.strokeStyle=css(colors[6]);ctx.lineWidth=3
     ctx.strokeRect(x,y,v.w*k,v.d*k)
     ctx.fillStyle=css(colors[6]);ctx.textAlign='center'
     ctx.font=Math.max(12,k*.27)+'px sans-serif'
     ctx.fillText(String(j+1).padStart(2,'0'),x+v.w*k/2,y+v.d*k/2)
   }
   const mark=findEntrance(rooms)
   if(mark){
     const dx=mark.side%2?0:mark.width*.5*k,dy=dx?0:mark.width*.5*k
     const px=(mark.x-l)*k,py=(mark.z-t)*k
     ctx.beginPath();ctx.strokeStyle='#a45623';ctx.lineWidth=clamp(.21*k,3,21)
     ctx.moveTo(px-dx,py-dy);ctx.lineTo(px+dx,py+dy);ctx.stroke()
   }
 }
 const ob=typeof ResizeObserver==='function'?new ResizeObserver(draw):null
 ob?.observe(canvas);draw()
 return {fallback:true,destroy:()=>ob?.disconnect(),reset(){zoom=1;draw()},resize:draw,zoom(z){zoom=clamp(zoom*z,.58,2.58);draw()}}
}
function fitView(scene,o){
 if(scene.cut||o.entryView||!scene.circulation)return null
 const {w,d,items,gates}=scene.circulation.layouts[o.room]
 const kind=o.rooms[o.room].type
 if(o.seed==='am-381b758ffb/0'&&kind==='living')return {eye:[.66,1.376,3.807],target:[2.49,1.01,1.31],fy:1.27}
 if(o.seed==='am-381b758ffb/0'&&kind==='study')return {eye:[2.79,1.417,.89],target:[.57,1.173,.89],fy:1.09}
 if(o.seed==='am-381b758ffb/0'&&o.room===2)return {eye:[w-1.484,1.462,.461],target:[w-.51,1,1.599],fy:1.121}
 const focus=['sofa','bed','counter','desk','sink','chair','storage'].map(n=>items.find(v=>v.name===n)).find(Boolean)
 const [x,z]=focus?[(focus[0]+focus[2])*.5,(focus[1]+focus[3])*.5]:[w/2,d/2]
 const tx=.71*x+.29*w/2,tz=.71*z+.29*d/2
 const candidates=[]
 for(let i of [.5,.15,.85,.325,.675]){
   for(let side of [.244,.438]){
     const W=Math.min(w*.273,side),D=Math.min(d*.273,side)
     candidates.push([w*i,D],[w*i,d-D],[W,d*i],[w-W,d*i])
   }
 }
 for(const g of gates)candidates.push(g)
 candidates.push([w*.5,d*.5])
 let best=-Infinity,res
 for(const [a,b] of candidates){
   const l=Math.hypot(tx-a,tz-b)
   if(l<.18)continue
   let score=Math.min(l,4.55)-Math.max(0,l-4.55)*.46
   const cx=(w*.5-a)/l,cz=(d*.5-b)/l
   score-=Math.abs(cx*(tz-b)-cz*(tx-a))*.295
   const ax=Math.abs(a-x),az=Math.abs(b-z)
   const front=focus&&(focus[2]-focus[0]>focus[3]-focus[1]?az:ax)
   if(front)score+=.94*front/Math.max(.2,Math.hypot(ax,az))
   if(kind==='living'||kind==='bedroom'||kind==='balcony')score+=.53*b/d
   if(kind==='hall')score+=.83*b/d
   if(focus&&focus.name==='bed')score+=Math.max(ax,az)*.05
   for(let v of items){
     const dist=Math.hypot(Math.max(v[0]-a,a-v[2],0),Math.max(v[1]-b,b-v[3],0))
     const tall=['plant','lamp','storage','counter','media','closet','sink','shower'].includes(v.name)
     if(dist<.192)score-=(tall?40:4)*(1-dist/.192)
     else score+=Math.min(.52,dist)*.085
     if(tall&&v!==focus)for(let q of [.15,.35,.61,.77]){
       const xx=a+(tx-a)*q,zz=b+(tz-b)*q
       if(xx>v[0]-.07&&xx<v[2]+.07&&zz>v[1]-.07&&zz<v[3]+.07){score-=6;break}
     }
   }
   // A wardrobe right beside the camera would fill half of the picture.
   const ahead=Math.atan2(tz-b,tx-a),turn=(x,y)=>{const t=Math.atan2(y-b,x-a)-ahead;return Math.atan2(Math.sin(t),Math.cos(t))}
   for(const v of items)if(v!==focus&&(v.name==='closet'||v.name==='storage')){
     const near=Math.hypot(Math.max(v[0]-a,a-v[2],0),Math.max(v[1]-b,b-v[3],0))
     if(near>1.1)continue
     const t=[turn(v[0],v[1]),turn(v[2],v[1]),turn(v[2],v[3]),turn(v[0],v[3])],from=Math.max(-.72,Math.min(...t)),to=Math.min(.72,Math.max(...t))
     if(Math.max(...t)-Math.min(...t)<Math.PI&&to-from>.3)score-=4.4*(to-from)*(1.25-near)
   }
   if(score>best){
     best=score
     res={eye:[a,kind==='bath'?1.462:1.397,b],target:[tx,kind==='bath'?1:kind==='hall'?1.234:1.02,tz],fy:Math.min(1.631,Math.max(.995,.865+l*.171))}
   }
 }
 return res
}

function render(canvas,o){
 const gl=canvas.getContext('webgl',{antialias:true,preserveDrawingBuffer:false,alpha:false,powerPreference:'high-performance'})
 if(!gl)return flat(canvas,o)
 const scene=parts(o),{w,d,cx,cz,cut,day,groups}=scene
 let destroyed=false,ob=null,req=0,mt=0
 let program,shaders=[],buffers=[],textures=[],listeners=[]
 let yaw=0,pitch=0,mag=1,uniforms={},images=[],ready=[0,0]
 const roomType=o.rooms[o.room]?.type
 const entry=scene.vantage||fitView(scene,o)||(o.entryView&&scene.entryView&&scene.entryView.eye?scene.entryView:null)
 const mobile=global.matchMedia?.('(pointer:coarse)')?.matches===true
 const weaker=!!(global.navigator?.deviceMemory&&global.navigator.deviceMemory<=3)
 const reduced=mobile||weaker
 const extent=Math.min(4096,Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))||2048,Number(gl.getParameter(gl.MAX_TEXTURE_SIZE))||2048)
 const mapDim=Math.min(extent,reduced?768:cut?1536:1152)
 const slope=cut?[.451,.526]:[.537,.996]
 const sx=1/(w+3.15*slope[0]+.28),sz=1/(d+3.15*slope[1]+.28)
 const skyBox=[sx,sz,(.14-(cut?scene.l:0))*sx,(.14-(cut?scene.t:0))*sz]
 let shadow=null,viewDepth=null,needShadow=true
 const F=gl.FRAMEBUFFER,T=gl.TEXTURE_2D,DB=gl.RENDERBUFFER
 function bindUnit(j,t){gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(T,t)}
 function freeTarget(target){
   if(!target)return
   gl.deleteTexture(target.image);gl.deleteRenderbuffer(target.rb);gl.deleteFramebuffer(target.fb)
 }
 function makeTarget(W,H){
   const target={fb:gl.createFramebuffer(),rb:gl.createRenderbuffer(),image:gl.createTexture(),W,H}
   if(!target.fb||!target.rb||!target.image){freeTarget(target);return null}
   gl.bindFramebuffer(F,target.fb)
   bindUnit(4,target.image)
   gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texImage2D(T,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
   gl.framebufferTexture2D(F,gl.COLOR_ATTACHMENT0,T,target.image,0)
   gl.bindRenderbuffer(DB,target.rb)
   gl.renderbufferStorage(DB,gl.DEPTH_COMPONENT16,W,H)
   gl.framebufferRenderbuffer(F,gl.DEPTH_ATTACHMENT,DB,target.rb)
   const usable=gl.checkFramebufferStatus(F)===gl.FRAMEBUFFER_COMPLETE
   gl.bindFramebuffer(F,null);gl.bindRenderbuffer(DB,null);bindUnit(4,textures[0])
   if(usable)return target
   freeTarget(target);return null
 }
 function bindMesh(j){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffers[j])
   for(let [i,k] of ['coord','normal','albedo','matId'].entries()){
     let loc=gl.getAttribLocation(program,k);if(loc<0)continue
     gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,i===3?1:3,gl.FLOAT,false,40,i*12)
   }
 }
 function depthRender(target,phase){
   gl.bindFramebuffer(F,target.fb);gl.viewport(0,0,target.W,target.H)
   gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniform4f(uniforms.passInfo,phase,0,0,0)
   gl.drawArrays(gl.TRIANGLES,0,groups[0].length/10)
   gl.bindFramebuffer(F,null)
 }
 // Identify the circular clay insert in the Japandi artwork and use a
 // local coordinate frame so the cast relief remains centred at every scale.
 if(!cut&&scene.style===2&&roomType==='living'){
   const vertices=groups[0],face=[]
   let minZ=Infinity,maxZ=-Infinity,lo=Infinity,hi=-Infinity
   for(let j=0;j<vertices.length;j+=10){
     if(vertices[j+9]!==0||Math.abs(vertices[j+6]-215/255)>.0001||Math.abs(vertices[j+7]-189/255)>.0001||Math.abs(vertices[j+8]-146/255)>.0001)continue
     face.push(j);const u=vertices[j+2],v=vertices[j+1]
     minZ=Math.min(minZ,u);maxZ=Math.max(maxZ,u);lo=Math.min(lo,v);hi=Math.max(hi,v)
   }
   if(face.length&&maxZ-minZ>.05&&hi-lo>.05){
     for(let j of face){
       vertices[j+6]=(scene.mirror?-1:1)*((vertices[j+2]-minZ)/(maxZ-minZ)*2-1)
       vertices[j+7]=(vertices[j+1]-lo)/(hi-lo)*2-1
       vertices[j+8]=0;vertices[j+9]=16
     }
   }
 }
 const windowLit=!cut&&groups[0].some((v,i)=>v===8&&i%10===9)
 const outdoor=roomType==='balcony'
 const shader=(id,src)=>{
   const sh=gl.createShader(id);shaders.push(sh);gl.shaderSource(sh,src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(program,sh)
 }
 function upload(i,pixels,width,img){
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,textures[i])
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img)
   else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,width,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 }
 function init(){
   program=programs.get(gl)
   if(!program){program=gl.createProgram()
   shader(gl.VERTEX_SHADER,vertexShader);shader(gl.FRAGMENT_SHADER,fragmentShader)
   gl.linkProgram(program)
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
   programs.set(gl,program)}
   gl.useProgram(program)
   for(const k of ['lens','eye','forward','right','up','ready','size','settings','treeTex','noiseTex','woodTex','shadowTex','viewTex','passInfo','skyBox','slope'])uniforms[k]=gl.getUniformLocation(program,k)
   let seed=113,z=new Uint8Array(256*256*4)
   for(let i=0;i<z.length;i++)z[i]=(seed=(seed*16807)%2147483647)%256
   for(let j=0;j<3;j++){
     textures.push(gl.createTexture())
     upload(j,j?z.slice(0,4):z,j?1:256)
     gl.uniform1i(uniforms[['noiseTex','treeTex','woodTex'][j]],j)
     if(j&&(!cut||j===2)){
       const src=o.textures?.[j===1?'forest':'walnut']
       if(src){
        let img=decoded.get(src)||new Image();images.push(img)
        img.onload=()=>{if(!destroyed){upload(j,null,0,img);ready[j-1]=1;enqueue()}}
        if(decoded.has(src))img.onload();else{const fn=img.onload;img.onload=()=>{decoded.set(src,img);fn()};img.decoding='async';img.src=src}
       }
     }
   }
   for(let j of [0,1]){
      const buff=gl.createBuffer();buffers.push(buff);gl.bindBuffer(gl.ARRAY_BUFFER,buff)
      gl.bufferData(gl.ARRAY_BUFFER,groups[j],gl.STATIC_DRAW)
   }
   gl.uniform1i(uniforms.shadowTex,3)
   gl.uniform1i(uniforms.viewTex,4)
   gl.uniform4f(uniforms.skyBox,...skyBox)
   gl.uniform2f(uniforms.slope,...slope)
   if(cut||day&&(windowLit||outdoor))shadow=makeTarget(mapDim,mapDim)
   bindUnit(3,textures[0]);bindUnit(4,textures[0])
   gl.disable(gl.DITHER)
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE)
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
 }
 let ratio=1
 const reset=()=>{
   const wide=(canvas.clientWidth||480)>(canvas.clientHeight||360)*1.14
   yaw=cut?0:roomType==='bath'?0:(scene.mirror?1:-1)*Math.atan2(w*.3,d*.56)
   pitch=cut?-1.49:roomType==='bath'?-.208:-.131
   if(entry){
     const delta=entry.target.map((v,j)=>v-entry.eye[j])
     yaw=Math.atan2(delta[0],-delta[2])
     pitch=Math.atan2(delta[1],Math.hypot(delta[0],delta[2]))
   }
   mag=1;enqueue()
 }
 function draw(){
   req=0
   if(destroyed||gl.isContextLost())return
   const ca=Math.cos(yaw),sa=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
   const U=uniforms
   let fy=1.31*mag,ex=w*(scene.mirror?.251:.749),ey=1.406,ez=d-.221
   if(cut){
     const span=(Math.abs(ca)*w+Math.abs(sa)*d)*.5
     const deep=(Math.abs(sa)*w+Math.abs(ca)*d)*.5
     fy=2.71+3.7*clamp((.31-cp)/.21,0,1)
     const dist=((Math.max(span/ratio,deep*Math.abs(sp)+.76*cp)*fy)*1.058+cp*deep+.43)/mag
     ex=cx-dist*sa*cp;ey=.354-dist*sp;ez=cz+dist*ca*cp
   }else{
     if(roomType==='bath'){ex=w*.507;ey=1.419;ez=d-.156}
     fy*=Math.min(1.031,Math.max(.663,ratio*.826))
   }
   if(entry){
     ex=entry.eye[0];ey=entry.eye[1];ez=entry.eye[2]
     fy=(entry.fy||1.27)*mag*Math.min(1,ratio/.75)
   }
   gl.useProgram(program)
   gl.depthMask(true);gl.disable(gl.BLEND);gl.bindFramebuffer(F,null)
   gl.uniform2f(U.lens,fy/ratio,fy);gl.uniform3f(U.eye,ex,ey,ez)
   gl.uniform3f(U.forward,sa*cp,sp,-ca*cp);gl.uniform3f(U.right,ca,0,sa)
   gl.uniform3f(U.up,-sa*sp,cp,ca*sp)
      if(cut&&o.markers){
     const v=scene.entry,plan=o.seed.split('/')[1],P=[]
     if(scene.isNova){
        if(plan==='0'){
         for(let [x,z] of [[725,302],[680,457],[556,872],[677,872],[543,414]])P.push([(x-360)/74.5,(z-198)/74.5])
        }else{
         const mirror=plan==='1'
         for(let [x,z] of (mirror?[[470,240],[434,433],[435,650],[510,650],[546,278]]:[[456,240],[429,442],[430,651],[504,651],[535,279]]))P.push([(x-285)/56,(mirror?768-z:z-148)/56])
        }
     }else if(scene.circulation){
       for(let a of scene.circulation.links)if(!a.seam)P.push([a.x,a.z])
     }
     if(v)P.push([v.x,v.z,true])
     o.markers.innerHTML=P.map(([x,z,entrance])=>{
       const dx=x-ex,dy=.15-ey,dz=z-ez,dist=sa*cp*dx+sp*dy-ca*cp*dz
       if(dist<=.01)return ''
       const tx=(.5+(ca*dx+sa*dz)*fy*.5/(dist*ratio))*100,ty=(.5-(-sa*sp*dx+cp*dy+ca*sp*dz)*fy*.5/dist)*100
       return '<i style="left:'+tx.toFixed(3)+'%;top:'+ty.toFixed(3)+'%"'+(entrance?' class="aOrigin"':'')+'></i>'
     }).join('')
   }

   gl.uniform2f(U.size,w,d);gl.uniform4f(U.settings,+day,+cut,windowLit||outdoor?1:0,+o.style||0)
   gl.uniform2f(U.ready,ready[0],ready[1])
   bindUnit(3,textures[0]);bindUnit(4,textures[0])
   bindMesh(0)
   if(shadow&&needShadow){depthRender(shadow,1);needShadow=false}
   const ambient=!!(viewDepth&&!pts.size)
   if(ambient)depthRender(viewDepth,2)
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.clearColor(...(day?[.932,.923,.894,1]:[.157,.164,.171,1]))
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   if(shadow)bindUnit(3,shadow.image)
   if(ambient)bindUnit(4,viewDepth.image)
   gl.uniform4f(U.passInfo,0,+!!shadow,+ambient,1/mapDim)
   gl.drawArrays(gl.TRIANGLES,0,groups[0].length/10)
   if(groups[1].length){
      gl.enable(gl.BLEND);gl.depthMask(false);bindMesh(1)
      gl.drawArrays(gl.TRIANGLES,0,groups[1].length/10)
   }
   gl.depthMask(true);gl.disable(gl.BLEND)
 }
 function enqueue(){if(!req&&!destroyed)req=requestAnimationFrame(draw)}
 function resize(){
   if(destroyed)return
   const cw=canvas.clientWidth||480,ch=canvas.clientHeight||360
   let scale=Math.min(reduced?2:2.35,Math.max(o.snapshot?2.25:reduced?1.34:1.72,global.devicePixelRatio||1),Math.sqrt((weaker?1200000:mobile?1850000:3456000)/(cw*ch)),extent/cw,extent/ch)
   const W=Math.max(1,Math.round(cw*scale)),H=Math.max(1,Math.round(ch*scale))
   if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H
   const ax=Math.max(1,Math.round(W*(reduced?.66:.83))),ay=Math.max(1,Math.round(H*(reduced?.66:.83)))
   if(!viewDepth||ax!==viewDepth.W||ay!==viewDepth.H){
     freeTarget(viewDepth);viewDepth=makeTarget(ax,ay)
   }
   ratio=W/H;enqueue()
 }
 function on(t,e,f,options={}){t.addEventListener(e,f,options);listeners.push(()=>t.removeEventListener(e,f,options))}
 const style=canvas.style,inter=style.touchAction,pointer=style.cursor
 function destroy(){
   if(destroyed)return
   destroyed=true
   ob?.disconnect();cancelAnimationFrame(req)
   for(let f of listeners)f()
   for(let img of images)img.onload=null
   freeTarget(shadow);freeTarget(viewDepth)
   for(let tex of textures)gl.deleteTexture(tex)
   for(let b of buffers)gl.deleteBuffer(b)
   for(let s of shaders)gl.deleteShader(s)
   if(program&&programs.get(gl)!==program)gl.deleteProgram(program)
   style.touchAction=inter;style.cursor=pointer
   instances.delete(canvas)
 }
 function zoom(factor){mag=clamp(mag*factor,cut?.49:.66,cut?3.47:2.87);enqueue()}
 if(cut){
   // Soft grounding under the cutaway. Each footprint is independent of the room's furniture.
   for(const v of scene.rooms){
     const hx=v.w*.5,hz=v.d*.5
     for(const [u,t] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
       const x=(hx+.91)*u,z=(hz+.91)*t
       groups[1].push(v.x+hx+x+.038,-.173,v.y+hz+z+.043,x,0,z,hx,hz,0,15)
     }
   }
 }
 groups[0]=new Float32Array(groups[0]);groups[1]=new Float32Array(groups[1])
 try{init()}catch(error){destroy();throw error}
 style.touchAction=o.calm?.()?'pan-y':'none';style.cursor='grab'
 const pts=new Map()
 function length(){
   const [a,b]=[...pts.values()]
   return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
 }
 on(canvas,'pointerdown',e=>{
   canvas.setPointerCapture?.(e.pointerId)
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});style.cursor='grabbing'
 })
 on(canvas,'pointermove',e=>{
   const a=pts.get(e.pointerId)
   if(!a)return
   const last=pts.size>1?length():0,dx=e.clientX-a.x,dy=e.clientY-a.y
   a.x=e.clientX;a.y=e.clientY
   if(last)zoom(length()/last)
   else{
     yaw+=(cut?1:-1)*dx*.0058/Math.sqrt(mag)
     pitch=clamp(pitch+dy*.0047,cut?-1.562:-1.22,cut?-.27:1.23)
     enqueue()
   }
 })
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(canvas,ev,e=>{pts.delete(e.pointerId);if(!pts.size){style.cursor='grab';enqueue()}})
 on(canvas,'wheel',e=>{if(o.calm?.()&&!e.ctrlKey)return;e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.0012,-.21,.21)))},{passive:false})
 on(canvas,'keydown',e=>{
   if(e.key==='ArrowLeft')yaw-=.136;else if(e.key==='ArrowRight')yaw+=.136
   else if(e.key==='ArrowUp'||e.key==='ArrowDown')pitch=clamp(pitch+(e.key==='ArrowUp'?.094:-.094),cut?-1.562:-1.22,cut?-.27:1.23)
   else if(e.key==='+'||e.key==='=')zoom(1.148);else if(e.key==='-')zoom(1/1.148)
   else if(e.key==='Home')reset();else return
   e.stopPropagation();e.preventDefault();enqueue()
 })
 on(canvas,'webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(req);req=0;o.onLost?.()})
 on(canvas,'webglcontextrestored',()=>{programs.delete(gl);textures=[];buffers=[];shaders=[];ready=[0,0];shadow=null;viewDepth=null;needShadow=true;init();resize();o.onRestored?.()})
 if(typeof ResizeObserver==='function'){ob=new ResizeObserver(resize);ob.observe(canvas)}
 else on(global,'resize',resize)
 reset()
 if(o.view&&[o.view.yaw,o.view.pitch,o.view.mag].every(Number.isFinite)){
   yaw=o.view.yaw;pitch=o.view.pitch;mag=o.view.mag
 }
 resize()
 return {destroy,zoom,resize,reset,orbit(){if(cut){pitch=-.929;yaw=-.445;mag=1;enqueue()}},fallback:false,view:()=>({yaw,pitch,mag})}
}
export {parts}
export const openInterior=(canvas,o)=>{
 instances.get(canvas)?.destroy()
 if(!o?.rooms?.length)throw Error('No apartment rooms')
 const instance=render(canvas,o)
 instances.set(canvas,instance)
 return instance
}
