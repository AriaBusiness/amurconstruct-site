function plantGarden(){
 A('landscape',()=>{
   for(let [cx,cz,bend,w,n] of walk){
    for(let k=0;k<n;k++){
     let z=cz+.315+k*.665,x=cx+bend*(1-Math.cos(k*.31))
     L(x,0,z,Math.atan(bend*Math.sin(k*.31)*.46),()=>{
       B('paving',-w*.223,.009,0,w*.536,.032,.598)
       B('paving',w*.277,.01,.004,w*.425,.034,.584)
     })
    }
   }
   for(let side of [-1,1]){
    for(let j=0;j<7;j++)bed(side*(X+.38+rand()*.6),-.68-j*(D-1.42)/7,.55+rand()*.4,.46+rand()*.63,j%3?'grass':'mixed')
   }
   const dir=['fir','leaf','moss','meadow','reed']
   if(p.rich){for(const [x,z,w,h,kind] of garden)g.prop('bed',x,0,z,{r:w,h,kind});return}
   for(let [x,z,w,h,type] of garden){
    const flowering=['white','rosebud','lavender','mixed'].includes(type)
    const stem=type==='lavender'?'lavender':type==='rosebud'?'rosebud':'bloom'
    let count=Math.ceil((type==='grass'?190:132)*Math.max(w,.57))
    for(let i=0;i<count;i++){
     const t=rand()*6.2832,c=Math.cos(t),s=Math.sin(t),l=Math.sqrt(rand()),v=h*(.46+rand()*.56)*(.58+.52*Math.sqrt(1-l*l))
     const u=x+c*l*w*.57,a=z+s*l*w*.57,th=(type==='grass'?.008:.013)+rand()*.017
     const m=dir[Math.floor(rand()*(type==='grass'?5:4))],len=w*(.066+.42*l),q=v*(.71+.26*rand())
     const p=[u-s*th,.007,a+c*th],r=[u+s*th,.007,a-c*th]
     const o=[u+len*c*.41-s*th*.69,q*.77,a+len*s*.41+c*th*.69],b=[u+len*c*.41+s*th*.69,q*.77,a+len*s*.41-c*th*.69]
     F(m,[p,r,b,o]);F(m,[o,b,[u+len*c,q,a+len*s]])
     if(flowering&&i%4===0){
       const y=v*.99,xx=u+len*c*.38,zz=a+len*s*.38,amp=type==='lavender'?.022:.057
       F('moss',[[u-.012,0,a],[u+.012,0,a],[xx+.009,y,zz],[xx-.009,y,zz]])
       const lobes=type==='lavender'?3:8
       for(let j=0;j<lobes;j++){
        const r=j*2.4,g=Math.cos(r)*amp,f=Math.sin(r)*amp
        const k=type==='lavender'?.039*j:.05*Math.sin(r*3.9)
        F(j%5===1&&type==='mixed'?'lavender':stem,[[xx,y+k,zz],[xx+g-f*.51,y+.041+k,zz+f+g*.53],[xx+g*.96,y+.089+k,zz+f*.96],[xx+g+f*.49,y+.041+k,zz+f-g*.48]])
       }
     }
    }
   }
 })
}
