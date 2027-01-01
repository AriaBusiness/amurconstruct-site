// The courtyard has two distinct vanishing directions. Rotate the entire salon, including
// the screen wall, the support line, its separate canopy, the furniture and the deck.
function sunCourt(){
 const a=courtAngle,pivot=courtPoint(0,0),pt=courtPoint
 mass(3.59,9,1.65,4.46,M,[win(4.55,8.17,1.18,3.01,[365,173,462,166,214,213],1,{deep:.285,trim:.072,side:true})],{roof:.134,plinth:M})
 mass(-1.33,3.59,-.53,4.91,M,[gate(1.81,3.53,3.07)],{roof:.115,plinth:M})
 mass(-8.03,-1.33,-1.91,3.59,M,[],{roof:.12,plinth:M})
 // Join the splayed living room to the back volume, including both wall returns.
 A('facade',()=>{
   const v=pt(-8.95,-4.37),w=pt(0,-4.37)
   const join=[[-8.03,-1.93],[-1.36,-1.93],[-1.36,-.17],pt(-7.12,-2.91),[v[0]+.16,v[1]+.22]]
   const ring=join.map(([x,z])=>[x,3.585,z])
   for(let j=0;j<ring.length;j++){
     let a=ring[j],b=ring[(j+1)%ring.length]
     F(M,[a,b,[b[0],0,b[2]],[a[0],0,a[2]]])
   }
   for(let k=1;k<ring.length-1;k++)F('roof',[ring[0],ring[k],ring[k+1]])
 })
 A('facade',()=>{
   boxZ(M,-1.32,3.586,3.13,4.91,-.54,.57)
   boxZ(M,-1.32,1.47,y0,3.136,-.54,.574)
   boxZ('oak',1.47,3.59,3.087,3.13,-.54,.56)
   boxZ(M,-1.32,1.53,y0,3.07,-.54,-.12)
   boxZ('paving',.1,3.59,0,y0,-.531,1.76)
 })
 cap(-1.33,3.59,-.52,.57,4.91,.115)
 const faceLeft=-8.95,faceRight=-.52
 L(pivot[0],0,pivot[1],a,()=>{
   mass(faceLeft,0,0,3.77,M,[win(-7.87,-.67,y0,3.22,[86,160,266,172,224,221],[.146,.254,.411,.675,.872],{trim:.078,deep:.19})],{rear:-4.37,plinth:M,blind:true})
   cap(faceLeft,0,-4.37,0,3.77,.09)
   soffit(faceLeft,faceRight,-.16,2.84,3.86,.322,'frame',true)
   A('facade',()=>boxZ(M,faceLeft,faceLeft+.37,y0,3.538,-.032,2.67))
   for(let u of [-7.82,-2.76])post(u,3.53,2.49,.083,.099)
   A('steps',()=>boxZ('paving',faceLeft,faceRight,0,y0,-.014,2.85))
   seats(-5.32,1.33)
   tree(-8.02,1.02,.438);tree(-.59,.89,.399)
   lounge(-4.2,y0,-2.04,2.53)
 })
 const a1=pt(faceLeft,2.84),a2=pt(faceRight,2.84)
 function landing(corners,top,bottom){
   const v=corners.map(([x,z])=>[x,top,z])
   for(let j=1;j<v.length-1;j++)F('paving',[v[0],v[j],v[j+1]])
   for(let i=0;i<v.length;i++){
    let a=v[i],b=v[(i+1)%v.length]
    F('paving',[a,b,[b[0],bottom,b[2]],[a[0],bottom,a[2]]])
   }
 }
 A('steps',()=>{
   landing([pt(-.53,-.012),[1.02,-.22],[3.59,-.25],[3.59,1.74],a2],y0,0)
   const near=[a1[0]-.54,a1[1]+.19],far=[3.59,1.76]
   landing([a1,a2,far,near],y0-.003,0)
   let l=near,r=far
   const dx=far[0]-near[0],dz=far[1]-near[1],len=Math.hypot(dx,dz)
   const vx=-.326*dz/len,vz=.326*dx/len
   for(let i=0;i<4;i++){
     const hi=y0*(1-i/4),lo=hi-y0/4
     const u=[l[0]+vx,l[1]+vz],v=[r[0]+vx,r[1]+vz]
     for(const k of [.023,.977]){
       const x=l[0]+dx*k-vx*.3,z=l[1]+dz*k-vz*.3
       R('steel',[x,hi-.025,z],[x,hi+.94,z],.026,.026,8)
       if(i>0)R('frame',[x-vx,hi+.94+y0/4,z-vz],[x,hi+.94,z],.032,.032,9)
     }
     F('paving',[[l[0],hi,l[1]],[r[0],hi,r[1]],[r[0],lo,r[1]],[l[0],lo,l[1]]])
     const k=hi-.032
     F('shade',[[l[0],k,l[1]+.004],[r[0],k,r[1]+.004],[r[0],k-.012,r[1]+.004],[l[0],k-.012,l[1]+.004]])
     if(i!==3){
       F('paving',[[l[0],lo,l[1]],[r[0],lo,r[1]],[v[0],lo,v[1]],[u[0],lo,u[1]]])
       for(let [a,b] of [[l,u],[r,v]])F('paving',[[a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],0,b[1]],[a[0],0,a[1]]])
     }
     l=u;r=v
   }
 })
 lounge(6.38,y0,-1.42,2.21)
 bed(4.91,2.42,.86,.71,'grass');bed(5.59,3.07,.85,.51,'lavender');bed(6.83,2.39,.74,.6,'grass')
 bed(8.27,2.55,1.04,.75,'white');bed(7.84,3.07,.58,.42,'white');bed(8.94,2,.86,.94,'grass')
 bed(9.55,2.94,.76,.5,'lavender');bed(-6.14,7.16,.93,.75,'grass')
 bed(-6.47,8.19,1.11,.72,'white');bed(10.49,4.59,1.2,.97,'grass')
}
