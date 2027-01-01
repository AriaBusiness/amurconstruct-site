 // Designer house. Openings come from the same room plan as the interior and the floor sketch,
 // so a window outside is always the window of that room inside.
 function buildCustom(){
  const stoneLook=['tuff','tuffBlack','tuffYellow','tuffGrey','basalt','travertine','brick'].includes(p.finish)
  const trim='trim'
  const combined=p.finish==='combined',panorama=p.windows==='panoramic'||p.pano
  const span=high-Y
  base(0,0,W,D)
  const facadeHoles=(plan,row)=>plan.rooms.filter(q=>q.row===row&&q.span>0).map(q=>{
   const x=q.x+q.w/2-W/2,l=q.w*q.span,door=q.code==='e'
   if(door)return{x,l:Math.min(Math.max(l,1.24),q.w-.2,1.9),b:.005,t:2.56,door,q}
   return{x,l,b:q.wide?.084:q.code==='h'?1.41:.749,t:2.4,q,num:q.wide?Math.max(2,Math.round(l/1.31)):l>1.3?2:1}
  })
  const surround=(holes,front)=>{
   A('bands',()=>{for(const h of holes){
    if(h.door&&!front)continue
    for(const s of [-1,1])B(trim,h.x+s*(h.l/2+.075),(h.b+h.t)/2,.022,.15,h.t-h.b,.044)
    B(trim,h.x,h.t+.1,.03,h.l+.34,.2,.06)
    if(!h.door&&h.b>.3)B(trim,h.x,h.b-.05,.05,h.l+.3,.1,.13)
   }})
  }
  const side=(plan,dir)=>sideWindows(plan,D).filter(o=>o.side===dir)
  for(let j=0;j<levels;j++){
   const y=Y+H*j,plan=scheme(p,j)
   if(j)A('interior',()=>B('interior',0,y-.12,0,W-.56,.2,D-.56))
   const front=facadeHoles(plan,1),rear=facadeHoles(plan,0).map(h=>({...h,x:-h.x})).sort((a,b)=>a.x-b.x)
   const mate=combined?(j?'cladWood':'cladStone'):M
   L(0,y,Z,0,()=>{
    if(combined){
     // One clad bay around the entrance (stone below, timber above), plaster on the rest.
     const e=scheme(p,0).rooms.find(q=>q.code==='e'),a=e?e.x-W/2:-1,c=e?a+e.w:1
     A('bands',()=>{
      const holes=front.filter(h=>h.x>a&&h.x<c)
      let x=a
      for(const h of holes){
       B(mate,(x+h.x-h.l/2)/2,H/2,.03,h.x-h.l/2-x,H,.06)
       if(h.b>.02)B(mate,h.x,h.b/2,.03,h.l,h.b,.06)
       B(mate,h.x,(h.t+H)/2,.03,h.l,H-h.t,.06);x=h.x+h.l/2
      }
      B(mate,(x+c)/2,H/2,.03,c-x,H,.06)
     })
    }
    panel(M,W,H,front.map(h=>[h.x,h.l,h.b,h.t,h.num||1,h.door?'door':'clear']));surround(front,true)
   })
   L(0,y,-Z,Math.PI,()=>{panel(M,W,H,rear.map(h=>[h.x,h.l,h.b,h.t,h.num||1,'clear']));surround(rear)})
   for(const s of [-1,1])L(s*X,y,0,s*Math.PI/2,()=>{
    // Local x runs along the depth: +z of the plot is -x on the right wall.
    const holes=side(plan,s).map(o=>({x:-s*(o.z-D/2),l:o.w,b:o.b,t:o.t,num:2})).sort((a,b)=>a.x-b.x)
    if(combined)A('bands',()=>{
     // Side walls: a stone dado and one timber bay in the widest gap between the windows.
     const w=D-.5,foot=Math.min(.7,...holes.map(h=>h.b-.12))
     if(!j&&foot>.2)B('cladStone',0,foot/2,.03,w,foot,.06)
     const ends=[-w/2,...holes.flatMap(h=>[h.x-h.l/2-.3,h.x+h.l/2+.3]),w/2];let best=[0,0]
     for(let i=0;i<ends.length;i+=2)if(ends[i+1]-ends[i]>best[1]-best[0])best=[ends[i],ends[i+1]]
     const u=Math.min(3.2,best[1]-best[0]),low=j||foot<=.2?0:foot
     if(u>.9)B('cladWood',(best[0]+best[1])/2,(low+H)/2,.03,u,H-low,.055)
    })
    panel(M,D-.581,H,holes.map(h=>[h.x,h.l,h.b,h.t,h.num,'clear']));surround(holes)
   })
   if(j)A('bands',()=>B(stoneLook?trim:'steel',0,y-.02,0,W+(stoneLook?.12:.05),stoneLook?.2:.07,D+(stoneLook?.12:.05)))
   // Guards: floor-to-ceiling windows upstairs get a glass balustrade.
   if(j&&panorama)L(0,0,0,0,()=>{for(const h of front)if(!h.door&&h.b<.3)rail(h.x,y,Z,h.l+.3,.28)})
  }
  if(stoneLook)A('bands',()=>{
   B(trim,0,Y+.03,0,W+.09,.09,D+.09)
   for(const a of [-1,1])for(const b of [-1,1])for(let k=0;k<Math.floor(span/.4);k++){
    const long=k%2,u=long?.46:.28,v=long?.28:.46
    B(trim,a*(X-u/2+.028),Y+.2+k*.4,b*(Z-v/2+.028),u,.37,v)
   }
  })
  const amp=p.roof==='gable'?(loft?Math.max(3.96,Math.min(5.45,W*.46)):Math.min(2.9,W*.24)):Math.min(2.78,W*.19)
  if(p.roof==='gable')gable(W,D,high,amp)
  else if(p.roof==='flat'||p.roof==='deck'){
   slateRoof(0,high,0,W,D)
   A('bands',()=>{
    const h=p.roof==='deck'?.3:.42
    for(const s of [-1,1]){B(stoneLook?trim:M,0,high+h/2,s*(Z-.1),W+.14,h,.3);B(stoneLook?trim:M,s*(X-.1),high+h/2,0,.3,h,D-.2)}
   })
   if(p.roof==='deck')deckRail(high+.3)
  }else hip(W,D,high,amp)
  const door=scheme(p,0).rooms.find(q=>q.code==='e'),dx=door?door.x+door.w/2-W/2:0
  if(p.terrace){
   const w=W-.1
   canopy(0,Z,Y+H-.055,w,2.6,stoneLook?'stone':'oak')
   step(0,Z,W-.14,3.2)
   if(!door||Math.abs(dx+X-2.11)>2.2)loungers(-X+2.11,Z+1.31)
   else loungers(X-2.11,Z+1.31)
   pot(X-.55,Y,Z+2.6,.33);pot(-X+.55,Y,Z+2.6,.33)
  }else{
   step(dx,Z,Math.min(3.48,W*.5),1.61)
   canopy(dx,Z,Y+2.86,Math.min(3.2,W*.45),1.35,stoneLook?'stone':false)
   pot(dx-1.25,Y,Z+.67,.27);pot(dx+1.25,Y,Z+.67,.27)
  }
  if(p.slats){const s=dx>0?-1:1;screens(s*(X-.62),Y,Z+.11,.95,span-.05)}
  if(p.chimney)chimney(-X*.42,-D*.2,p.roof==='flat'||p.roof==='deck'?high+1.5:high+amp+.35,'basalt')
  for(const s of [-1,1])lamp(dx+s*1.12,Y+1.9,Z)
  if((p.opt||{}).cellar)for(const s of [-1,1])A('foundation',()=>{
   B('steel',s*W*.3,.12,-Z-.36,1.5,.24,.62);B('glass',s*W*.3,.245,-Z-.36,1.36,.015,.5)
  })
  function deckRail(y){
   A('balcony',()=>{
    const e=X-.12,f=Z-.12
    const line=(a,b)=>{
     const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/1.5)
     for(let i=0;i<=n;i++)R('steel',[a[0]+(b[0]-a[0])*i/n,y,a[1]+(b[1]-a[1])*i/n],[a[0]+(b[0]-a[0])*i/n,y+1,a[1]+(b[1]-a[1])*i/n],.022,.022,8)
     R('frame',[a[0],y+1.02,a[1]],[b[0],y+1.02,b[1]],.028,.028,8)
     F('railing',[[a[0],y+.06,a[1]],[b[0],y+.06,b[1]],[b[0],y+.96,b[1]],[a[0],y+.96,a[1]]])
    }
    line([-e,-f],[e,-f]);line([e,-f],[e,f]);line([e,f],[-e,f]);line([-e,f],[-e,-f])
    // Stair head and decking.
    B('decking',0,high+.3,0,W-.5,.05,D-.5)
    B(M,-X*.55,high+1.45,-Z*.5,2.6,2.3,2.4);B('roof',-X*.55,high+2.66,-Z*.5,2.9,.12,2.7);B('oak',-X*.55,high+1.36,-Z*.5+1.21,.95,2.05,.05)
   })
   g.prop('diningSet',X*.35,high+.33,0,{})
   for(const s of [-1,1])g.prop('planter',X*.35+s*2.3,high+.33,-Z+1,{})
  }
 }
