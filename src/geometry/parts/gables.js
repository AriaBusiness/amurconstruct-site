// Real folded roof planes. The glass slopes, the solid sides of the dormer and the
// back gable are separate meshes. The two roof pitches can be unequal.
function pitched(l,r,z,y,peak,m,options={}){
 const {ridge=(l+r)*.5,rear=-D,over=.19,edge=.18,front=.21,loftWindow,fan,pair=false}=options
 const rise=peak-y,ends=[l,r]
 A('roof',()=>{
  for(const e of ends){
   const s=e<ridge?-1:1,v=e+s*over,b=y-rise*over/Math.abs(ridge-e)
   const head=z+front,back=rear-.235
   const cut=id==='h242'&&(Math.abs(e-link09.l)<.01||Math.abs(e-link09.r)<.01)
   hallRoofSlope(g,m,ridge,peak,v,b,head,back,edge,cut)
   for(let f of [head,back]){
    F('frame',[[ridge,peak+.014,f],[v,b+.014,f],[v,b-edge,f],[ridge,peak-edge,f]])
    R('steel',[ridge,peak+.019,f],[v,b+.019,f],.028,.028,5)
    if(f>0)R('oak',[ridge,peak-edge,f],[v,b-edge,f],.042,.042,4)
   }
   for(let j=back+.19;j<head;j+=.42){
     const trimmed=cut&&j>link09.rear-.04&&j<link09.front+.04
     R('steel',[ridge,peak+.018,j],trimmed?[linkCut(v,b,ridge,peak),link09.top+.018,j]:[v,b+.018,j],.018,.018,4)
   }
   const drip=(u,t)=>B('steel',v,b-edge/2,(u+t)/2,.087,edge+.044,t-u)
   if(cut){drip(back-.04,link09.rear);drip(link09.front,head+.04)}
   else B('steel',v,b-edge/2,(head+back)/2,.087,edge+.044,head-back+.08)
   if(!fan&&id!=='h142')R('steel',[e-.008*s,.05,z-.08],[e-.008*s,y-.006,z-.08],.04,.04,9)
  }
  R('frame',[ridge,peak+.005,z+front],[ridge,peak+.005,rear-.258],.042)
 })
 const tip=peak-.084
 const holes=[]
 if(p.form==='attic'){
  const sy=y0+floorRise[id]
  for(const room of checkedPlan(p,1).rooms)if(room.row===0)for(const[axis,span,b,t] of room.openings)if(axis>l&&axis<r){holes.push(win(-axis-span/2,-axis+span/2,sy+b,sy+t,null,2));(g.rear||=[]).push([1,axis])}
 }
 // Seen from behind, x runs the other way.
 L(0,0,rear,Math.PI,()=>gableWall(-r,-l,y,-ridge,tip,m,holes))
 if(pair){
   // Split glazing follows the two sloping edges but leaves a solid central masonry pier.
   const {a,c,b,base,gap,uv}=pair
   for(const [sign,i,e,ex] of [[-1,0,l,a],[1,1,r,c]]){
     const inner=ridge+sign*gap,yi=pair.side,hi=b-.94*gap,outer=ex
     A('facade',()=>{
       F(m,[[e,y,z],[ridge,tip,z],[inner,hi,z],[ex,yi,z]])
       F(m,[[e,y,z],[ex,yi,z],[ex,y,z]])
       bar(m,Math.min(ex,inner),Math.max(ex,inner),y,base,z,.263)
       F(m,[[ex,yi,z],[inner,hi,z],[inner,hi,z-.191],[ex,yi,z-.191]])
     })
     const [x0,t0,x1,t1,bo]=uv[i]
     A('glazing',()=>skin('view',[[outer,base,z-.18],[outer,yi,z-.18],[inner,hi,z-.18],[inner,base,z-.18]],[[x0,bo],[x0,t0],[x1,t1],[x1,bo]]))
     A('frames',()=>{
       for(let [k,q] of [[outer,yi],[inner,hi]])bar('frame',k-.032,k+.032,base,q,z-.131,.086)
       bar('frame',Math.min(inner,outer),Math.max(inner,outer),base,base+.077,z-.131,.088)
       R('frame',[outer,yi,z-.149],[inner,hi,z-.149],.049,.049,6)
     })
   }
   A('facade',()=>{
     bar(m,ridge-gap,ridge+gap,y,b-.94*gap,z,.258)
     F(m,[[ridge-gap,b-.94*gap,z],[ridge+gap,b-.94*gap,z],[ridge,tip,z]])
   })
   return
 }
 if(fan){
   const {a,c,b=tip-.84,uv,mid,barH=[],trim=.073,gap=.245,deep=.239}=fan||pair
   const q=[[a,y,z],[ridge,b,z],[c,y,z]]
   A('facade',()=>{
    for(let i=0;i<2;i++){
     const e=ends[i],k=i===0?a:c
     F(m,[[e,y,z],[k,y,z],[ridge,b,z],[ridge,tip,z]])
     F(m,[[k,y,z],[k,y,z-deep],[ridge,b,z-deep],[ridge,b,z]])
     R('frame',[k,y,z-deep],[ridge,b,z-deep],.053,.053,6)
    }
   })
   if(fan){
    const [u,t,v,x,w,h]=uv
    A('glazing',()=>skin('view',[[a,y,z-deep],[ridge,b,z-deep],[c,y,z-deep]],[[u,t],[v,x],[w,h]]))
    A('frames',()=>{
     for(const k of mid||[ridge]){
       const t=y+(b-y)*(k<ridge?(k-a)/(ridge-a):(c-k)/(c-ridge))
       bar('frame',k-trim*.5,k+trim*.5,y,t,z-deep+.057,.105)
     }
     for(let h of [y,...barH]){
       let v=(h-y)/(b-y)
       bar('frame',a+(ridge-a)*v,c-(c-ridge)*v,h-.033,h+.034,z-deep+.06,.097)
     }
    })
   }else{
    const [u,t,v,x,w,h]=uv
    A('facade',()=>bar(m,ridge-gap,ridge+gap,y,b+.24,z,.31))
    for(let s of [-1,1]){
      const ex=s<0?a:c,edge=ridge+s*gap
      const top=b-(b-y)*gap/Math.abs(ridge-ex),fy=pair.base
      A('facade',()=>bar(m,Math.min(ex,edge),Math.max(ex,edge),y,fy,z,.27))
      const t0=s<0?u:w,t1=s<0?207:288
      const P=[ex,y,z-deep],Q=[edge,top,z-deep]
      A('glazing',()=>skin('view',[[ex,fy,z-deep],P,Q,[edge,fy,z-deep]],[[t0,197],[t0,s<0?t:h],[s<0?233:254,x],[s<0?233:254,197]]))
      A('frames',()=>{
       for(let [i,height] of [[ex,y],[edge,top]])bar('frame',i-.023,i+.023,fy,height,z-deep+.035,.074)
       bar('frame',Math.min(ex,edge),Math.max(ex,edge),fy,fy+.059,z-deep+.03,.073)
      })
    }
   }
 }else if(loftWindow){
   const {l:u,r:v,t}=loftWindow,h=t+.093
   const a=l+(ridge-l)*(h-y)/(tip-y),b=r+(ridge-r)*(h-y)/(tip-y)
   if(u<a-.001||v>b+.001)throw Error('Attic headroom '+id+' '+[a,u,v,b])
   A('facade',()=>{
    F(m,[[l,y,z],[a,y,z],[a,h,z]])
    F(m,[[b,y,z],[r,y,z],[b,h,z]])
    F(m,[[a,h,z],[b,h,z],[ridge,tip,z]])
   })
   wall(a,b,z,y,h,m,[loftWindow])
 }else A('facade',()=>F(m,[[l,y,z],[r,y,z],[ridge,tip,z]]))
}
// A gable with real window openings: full-height strips between the openings, the slope closes each of them.
function gableWall(l,r,y,ridge,tip,m,holes){
 const at=x=>y+(tip-y)*(x<ridge?(x-l)/(ridge-l):(r-x)/(r-ridge)),xs=[...new Set([l,ridge,r,...holes.flatMap(o=>[o.l,o.r])])].sort((a,b)=>a-b)
 A('facade',()=>{
  for(let j=0;j<xs.length-1;j++){
   const u=xs[j],v=xs[j+1],o=holes.find(o=>o.l<v-.001&&o.r>u+.001),hu=at(u),hv=at(v),flat=Math.min(hu,hv)
   if(!o){F(m,[[u,y,0],[v,y,0],[v,hv,0],[u,hu,0]].filter(([x,h],i)=>i<2||h>y+.001));continue}
   if(o.t>flat-.05)throw Error(id+' loft window above the slope')
   if(o.b>y+.001)bar(m,u,v,y,o.b,0,.257)
   bar(m,u,v,o.t,flat,0,.257)
   F(m,[[u,flat,0],[v,flat,0],hu>hv?[u,hu,0]:[v,hv,0]])
  }
  // Masonry thickness at the sides of the openings.
  for(const o of holes)for(const x of [o.l,o.r])F(m,[[x,o.b,0],[x,o.t,0],[x,o.t,-.257],[x,o.b,-.257]])
 })
 for(const o of holes)aperture(o,0)
}
function tall(l,r,z,foot,y,peak,m,gx,gw,middle,img,tri,joins,transom=[],opt={}){
 const a=gx,b=gw
 mass(l,r,z,y,m,[win(a,b,foot,y,img,joins.map(t=>(t-a)/(b-a)),{trim:.083,crossbar:transom.filter(h=>h<y-.04),deep:.28})],{open:true,plinth:m,...opt.mass})
 pitched(l,r,z,y,peak,m,{over:.11,front:.173,ridge:opt.ridge,fan:{a,c:b,b:middle,uv:tri,mid:joins,deep:.289,barH:transom.filter(h=>h>y+.081)},...opt.roof})
 A('interior',()=>{
  if(!floorRise[id])return
  const q=checkedPlan(p,0),s=q.rooms.find(k=>k.code==='s'),a=q.left+s.x,c=a+s.w,e=-D+s.d
  if(id==='h242')y=link09.floor
  if(a>l+.24)boxZ('oak',l+.24,Math.min(a,r-.24),y-.2,y,-D+.31,e)
  if(c<r-.24)boxZ('oak',Math.max(c,l+.24),r-.24,y-.2,y,-D+.31,e)
  boxZ('oak',l+.24,r-.24,y-.2,y,e,z-2.61)
 })
}
