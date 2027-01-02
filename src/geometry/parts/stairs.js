// Shared geometric stair study. No member sizing or reinforcement is specified.
function stairStudy(g,layout,q,rough,walk){
 const B=g.box.bind(g),R=g.rod.bind(g),s=layout.stair
 const x=q.x+q.w/2,n=s.n,h=s.pitch,u=s.tread,f=q.d-.017,b=f-s.run,mid=s.rise/2,off=layout.level?-s.rise:0
 const wood=rough?'concrete':'plank'
 const plate=(cx,y,z,w,d)=>B(wood,cx,off+y-.062,z,w,.124,d)
 const rod=(a,c)=>R('graphite',a,c,.022,.022,8)
 plate(x,mid,b-s.landing*.5,2.19,s.landing)
 plate(x,mid,(b-s.landing+.061)/2,2.19,Math.max(0,b-s.landing-.061))
 for(const dir of [-1,1]){
  const cx=x+dir*.562
  for(let j=0;j<n-1;j++){
   const y=(dir<0?0:mid)+(j+1)*h,z=dir<0?f-(j+.5)*u:b+(j+.5)*u
   plate(cx,y,z,1.069,u+.002)
   B(wood,cx,off+y-h/2,z-dir*u*.48,1.065,h,.029)
   const px=x+dir*.059
   if(j%2===0||j===n-2)rod([px,off+y,z],[px,off+y+.925,z])
   if(j<n-2)rod([px,off+y+.925,z],[px,off+y+.925+h,z+dir*u])
  }
 }
 B(wood,x-.562,off+mid-h/2,b,1.07,h,.03)
 B(wood,x+.562,off+s.rise-h/2,f,1.07,h,.03)
 const z=f+.002,y=off+s.rise
 rod([x-1.125,y+.976,z],[x+.02,y+.976,z])
 for(let i=0;i<=11;i++)rod([x-1.10+i*.1,y,z],[x-1.10+i*.1,y+.976,z])
 if(!layout.level)B(rough?'concrete':'white',x,y-.091,f+.57,2.2,.182,1.138)
}
// Entrance door seen from inside: frame, boarded leaf and a handle on both sides.
function houseEntryLeaf(g,l,r,y,top,z,glazed){
 const B=g.box.bind(g),w=r-l,c=(l+r)/2,h=top-y
 for(const edge of [l+.024,r-.024])B('frame',edge,y+h/2,z,.048,h,.17)
 for(const head of [y+.017,top-.026])B('frame',c,head,z,w-.096,.044,.17)
 B(glazed?'glass':'oak',c,y+h/2,z,w-.096,h-.076,.081)
 for(const side of [-1,1]){
  if(!glazed){
   const panels=Math.max(4,Math.round((w-.1)/.15))
   for(let i=1;i<panels;i++)B('graphite',l+.05+(w-.1)*i/panels,y+h/2,z+side*.042,.006,h-.11,.005)
  }
  const u=r-.163
  B('brass',u,y+1.1,z+side*.116,.032,.667,.035)
  for(const mount of [.845,1.355])B('brass',u,y+mount,z+side*.078,.032,.032,.087)
 }
}
function facadeStudy(g,layout,q,wall,ht,walk,rough){
 const B=g.box.bind(g),zp=q.row?q.z+q.d:q.z
 let prev=q.x
 const chunk=(a,b,y,t,m=wall,th=.16)=>{if(b-a>.001&&t>y)B(m,(a+b)/2,(t+y)/2,zp,b-a,t-y,th)}
 for(let [axis,width,base,cap,isDoor] of q.openings.slice().sort((a,b)=>a[0]-b[0])){
  const x=axis-layout.left,a=x-width/2,b=x+width/2,low=Math.min(ht,base),top=Math.min(ht,cap)
  chunk(prev,a,0,ht);chunk(a,b,0,low)
  if(top>low){
   if(isDoor)houseEntryLeaf(g,a,b,low,top,zp,layout.loftDoor)
   else{
    for(const e of [a,b])chunk(e-.028,e+.028,low,top,'frame',.184)
    if(walk)chunk(a+.02,b-.02,low,top,'glass',.027)
    const n=Math.ceil(width/1.53)
    for(let i=1;i<n;i++)chunk(a+width*i/n-.022,a+width*i/n+.022,low,top,'frame',.084)
   }
   if(low>0)chunk(a,b,low,low+.044,'frame',.18)
  }
  if(cap<ht)chunk(a,b,cap,ht)
  prev=b
 }
 chunk(prev,q.x+q.w,0,ht)
}
function stiffFloor(g,p){
 // Schematic only. Edges and openings are generated in the same floor coordinates.
 const s=shaftSpec(p);if(!s)return
 const q=checkedPlan(p,1),st=q.rooms.find(t=>t.code==='s')
 const y=initialSurvey[p.id].grade+s.rise
 const x1=q.left+st.x,x2=x1+st.w,z1=-p.depth/2,z2=z1+q.depth1
 const plate=(a,b,c,d)=>{if(b>a&&d>c)g.box('diaphragm',(a+b)/2,y-.11,(c+d)/2,b-a,.18,d-c)}
 g.group('skeleton',()=>{
  plate(q.left,x1,z1,z2)
  if(q.twin){
    plate(x2,link09.l,z1,z2);plate(link09.r,q.left+q.w,z1,z2)
    plate(q.left,q.left+q.w,z2,z2+q.mid)
    plate(q.left,link09.l,z2+q.mid,p.depth/2);plate(link09.r,q.left+q.w,z2+q.mid,p.depth/2)
    return
  }
  plate(x2,q.left+q.w,z1,z2)
  plate(q.left,q.left+q.w,z2,z2+q.mid)
  plate(q.left,q.voidX??q.left+q.w,z2+q.mid,p.depth/2)
 })
}
