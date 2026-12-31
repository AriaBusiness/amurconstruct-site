function placeExtras(g,h){
 const opt=h.opt||{},w=h.width,d=h.depth,X=w/2,Z=d/2
 const B=g.box.bind(g),R=g.rod.bind(g),F=g.face.bind(g),L=g.local.bind(g),G=g.group.bind(g)
 const items=[],bays=opt.garage||0
 let liftAxis=null
 const push=(id,x,z,y=0,a=0)=>items.push([id,x,z,y,a])
 const spanX=X+1.25+(bays===4?5.155:bays===3?3.61:2.408)
 if(bays>0&&bays<5)push(bays===1?'carport':'garage-'+(bays-1),spanX,Z-3.1)
 if(bays===5&&h.id==='custom')G('garage',()=>{
  // Side car lift. Align the platform with the basement bay and keep the entry clear.
  const bay=scheme(h,-1).rooms.find(q=>q.code==='a')
  if(!bay)return
  const z=bay.z+bay.d/2-Z,c=X+2.95
  liftAxis=z
  B('concrete',c,.039,z,5.76,.074,2.96)
  B('graphite',c,.085,z,5.54,.033,2.78)
  for(const s of [-1,1]){
    B('steel',c,.104,z+s*.824,5.42,.022,.33)
    B('frame',c,1.023,z+s*1.44,5.7,.066,.075)
    for(const dx of [-2.78,0,2.78])B('steel',c+dx,.564,z+s*1.44,.09,1,.09)
    B('railing',c,.546,z+s*1.44,5.55,.842,.028)
  }
  B('frame',c-2.764,.241,z,.12,.282,2.68)
  B('steel',c+2.787,.62,z-1.403,.18,1.16,.186)
  B('brass',c+2.787,1.21,z-1.403,.17,.062,.175)
  B('concrete',c+3.097,.036,z,.61,.069,2.86)
 })
 if(opt.kitchenYard)push('summer-kitchen',-X-3.836,Z-1.762)
 if(opt.gazebo)push('gazebo',-X-3.825,-Z+.285)
 if(opt.sauna)push('sauna',X+3.831,-Z-1.937)
 if(opt.kids)push('kids',-X-3.813,Z+3.662)
 if(opt.water)push('pool-'+['','6x3','8x4','10x5'][opt.water],-6.524,Z+7.014)
 if(opt.fountain)push('fountain',4.45,Z+5.316)
 if(opt.ev)push('ev-charger',bays&&bays!==5?X+1.671:X+1.37,Z+1.387)
 if(opt.camera)push('cctv',X-.371,Z+.062,2.774)
 if(opt.alarm)push('alarm',-1.252,Z+.036,2.204)
 if(opt.lamp)for(let i of [-1,1])for(let j=0;j<4;j++)push('garden-light',i*1.32,Z+4.242+j*1.416)
 if(opt.solar)G('solarField',()=>{
  const y=3.68+(h.form==='double'?3.2:0)
  if(h.roof==='flat'||h.roof==='deck'){
   for(let i of [-1,0,1])for(let j of [-1,1])push('solar',i*1.832,j*1.148,y+.308)
  }else{
   const amp=h.roof==='gable'?(h.form==='attic'?Math.max(3.96,Math.min(5.45,w*.46)):2.9):Math.min(2.78,w*.19)
   for(let i=0;i<9;i++)for(let j=0;j<8;j++){
    const point=(t,b)=>{
      let x=.276+t*(X-.54)/9,z=-Z*.672+b*d*.17
      if(h.roof==='hip'){x=(t-4.5)*Math.min(w*.057,.67);z=.379+b*Math.min(.425,Z*.076)}
      const ht=h.roof==='hip'?amp-(amp-.09)*Math.max(z/(Z+.37),Math.max(0,Math.abs(x)-Math.max(.01,X-Z))/(Math.min(X,Z)+.37)):amp*(1-x/X)
      return [x,y+.11+ht,z]
    }
    F('solar',[point(i,j),point(i+.968,j),point(i+.968,j+.972),point(i,j+.972)])
   }
  }
 })
 const f=Math.max(X+(bays===4?12:8.235),Math.sqrt(opt.plot||800)*.5),r=Math.max(Z+10,Math.sqrt(opt.plot||800)*.5)
 if(opt.fence){
   push('gate',0,r)
   G('fence',()=>{
    function line(x,z,a,width){
     L(x,0,z,a,()=>{
      const n=Math.ceil(width/2.48)
      B('basalt',0,.137,0,width,.274,.195)
      B('frame',0,1.348,0,width,.06,.073)
      for(let j=0;j<=n;j++)B('ash',-width/2+width*j/n,.791,0,.278,1.581,.278)
      for(let j=-width/2;j<width/2;j+=.163)B('steel',j,.782,0,.054,1.15,.052)
     })
    }
    for(let i of [-1,1]){
      if(i===1&&liftAxis!==null){
        for(const sign of [-1,1]){
          const edge=liftAxis+sign*1.92
          line(f,(edge+sign*r)/2,Math.PI*.5,r-sign*edge)
        }
        const start=X+6.35
        B('concrete',(start+f)/2,.022,liftAxis,f-start,.044,3.22)
      }else line(i*f,0,Math.PI*.5,r*2)
      line(i*(f+2.354)/2,r,0,f-2.354)
    }
    line(0,-r,0,2*f)
   })
 }
 if(h.roof==='deck')G('deck',()=>{
   const ht=3.68+(h.form==='double'?3.2:0)+.295
   for(let s of [-1,1]){
    B('frame',0,ht+.963,s*(Z-.209),w-.395,.054,.054)
    B('frame',s*(X-.207),ht+.963,0,.054,.054,d-.396)
    for(let k=-X+.204;k<X;k+=1.058)B('frame',k,ht+.456,s*(Z-.212),.043,.96,.043)
    for(let k=-Z+.203;k<Z;k+=1.084)B('frame',s*(X-.207),ht+.456,k,.043,.96,.043)
   }
 })
 for(let [id,x,z,y,a] of items){
    let item=amurProps[id]
    if(!item)throw Error('Missing '+id)
    L(x,y,z,a,()=>G('yardDetail',()=>item({B,R,F,G,...outdoorHelpers(B,R,G)})))
 }
 return g
}
