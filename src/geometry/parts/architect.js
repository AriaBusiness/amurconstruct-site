// Measured front elevations. Metres, Y up. The main front is at local Z = 0.
// A pane gets a small UV quadrilateral from its own project for reflected trees and depth of the room.
// All stonework, reveals, eaves, rails, doors, steps, furniture and vegetation are geometry.
function buildCatalogue(){
 const [yaw,cameraRange,focus,ox,cy,eye]=p.lens
 const ss=Math.sin(yaw),cc=Math.cos(yaw)
 const at=(u,z=0)=>((u-270)*(cameraRange-z*cc)+focus*(ox+z*ss))/(focus*cc+(u-270)*ss)
 const middle=(l,r)=>(l+r)/2
 const baseY=({h186:.764,h204:.59,h096:.65,h232:.39,h268:.60,h242:.63,h084:.52,h320:.56,h286:.57})[id]||.48
 const y0=baseY, wallDepth=.257
 const bar=(m,l,r,b,t,z,d)=>B(m,(l+r)/2,(b+t)/2,z-d/2,r-l,t-b,d)
 const boxZ=(m,l,r,b,t,rear,front)=>bar(m,l,r,b,t,front,front-rear)
 function skin(material,xyz,px){
   F(material,xyz)
   const m=g.groups.get(g.part+'|'+material)
   const i=m.uv.length-px.length*2
   for(let k=0;k<px.length;k++){m.uv[i+k*2]=px[k][0]/540;m.uv[i+k*2+1]=px[k][1]/360}
 }
 function pane(l,r,b,t,z,patch){
   if(patch){
    const [xl,yl,xr,yr,botL,botR=botL]=patch
    A('glazing',()=>skin('view',[[l,b,z],[r,b,z],[r,t,z],[l,t,z]],[[xl,botL],[xr,botR],[xr,yr],[xl,yl]]))
   }else A('glass',()=>F('glass',[[l,b,z],[r,b,z],[r,t,z],[l,t,z]]))
 }
 const win=(l,r,b,t,img,n=1,more={})=>({l,r,b,t,img,n,...more})
 const gate=(l,r,t,glass=0,b=y0,mirror=false)=>({l,r,b,t,door:true,glass,mirror})
 function aperture({l,r,b,t,img,n,door,glass,mirror,deep=.16,crossbar,side,trim,sill=false},z){
  const frame=trim||.049,edge=z-deep,thick=.085
  A('frames',()=>{
   for(let i of [l,r-frame])bar('frame',i,i+frame,b,t,edge+.049,thick)
   for(let j of [b,t-frame])bar('frame',l,r,j,j+frame,edge+.049,thick)
   if(sill)bar('paving',l-.065,r+.065,b-.05,b+.008,z+.041,.33)
   if(door){
     const x=l+(mirror?glass:0),right=r-(mirror?0:glass)
     bar('oak',x+frame,right-frame,b+frame,t-frame,edge+.011,.094)
     let n=Math.max(5,Math.round((right-x)/.128))
     for(let j=1;j<n;j++){
       const u=x+(right-x)*j/n
       bar('umber',u,u+.009,b+frame,t-frame,edge+.014,.009)
     }
     const u=mirror?x+.16:right-.16
     bar('steel',u-.019,u+.019,b+.72,b+1.53,edge+.113,.041)
     for(let h of [.79,1.46])bar('steel',u-.014,u+.014,b+h,b+h+.028,edge+.089,.082)
     if(glass>0){
       const a=mirror?l:right,d=mirror?x:r
       pane(a,d,b,t,edge-.016)
       bar('frame',(mirror?x:right)-.03,(mirror?x:right)+.03,b,t,edge+.064,.12)
     }
   }else{
     if(id==='h214'&&Math.abs(l+1.05)<.005&&img){
       const [xl,yl,xr,yr,bl,br=bl]=img
       const mix=(x,y,a)=>x+(y-x)*(a-l)/(r-l)
       const draw=(a,c,low,hi,off)=>{
        const ht=(x,Y)=>mix(bl,br,x)+(mix(yl,yr,x)-mix(bl,br,x))*(Y-b)/(t-b)
        pane(a,c,low,hi,edge+off,[mix(xl,xr,a),ht(a,hi),mix(xl,xr,c),ht(c,hi),ht(a,low),ht(c,low)])
       }
       draw(l+.012,.532,b+.012,t-.012,-.016);draw(1.772,r-.012,b+.012,t-.012,-.016)
       draw(.532,1.772,2.636,t-.012,-.016);draw(.558,1.746,b+.026,2.636,.008)
      }else pane(l+.012,r-.012,b+.012,t-.012,edge-.016,img)
     const columns=Array.isArray(n)?n:Array.from({length:n-1},(_,j)=>(j+1)/n)
     for(let k of columns){
       let x=l+(r-l)*k
       bar('frame',x-frame*.5,x+frame*.5,b,t,edge+.037,.088)
     }
     for(let h of crossbar||[])bar('frame',l,r,h-.028,h+.028,edge+.04,.091)
     if(side)for(let k of [l+.075,r-.12])bar('linen',k,k+.09,b,t,edge-.24,.047)
   }
  })
 }
 function wall(l,r,z,b,t,m,openings=[],thick=wallDepth){
  const sorted=openings.slice().sort((a,b)=>a.b-b.b)
  const xs=[...new Set([l,r,...sorted.flatMap(o=>[o.l,o.r])])].sort((a,b)=>a-b)
  for(let w of sorted)if(w.r>r+.001||w.l<l-.001||w.t>t+.001||w.b<b-.001||w.r-w.l<.11||w.t-w.b<.11)throw Error(id+' opening '+JSON.stringify(w)+' outside '+[l,r,b,t])
  A('facade',()=>{
   for(let j=0;j<xs.length-1;j++){
     let u=xs[j],v=xs[j+1],h=b
     if(id==='h134'&&v-u<.27){
      let webs=[]
      for(let x of sorted.filter(o=>Math.abs(o.r-u)<.00001))for(let y of sorted.filter(o=>Math.abs(o.l-v)<.00001)){
       let a=Math.max(x.b,y.b),c=Math.min(x.t,y.t)
       if(c>a)webs.push([a,c])
      }
      if(webs.length&&!sorted.some(a=>a.l<v&&a.r>u)){
       for(let [a,c] of webs){bar(m,u,v,h,a,z,thick);bar('frame',u,v,a,c,z-.054,.109);h=c}
       bar(m,u,v,h,t,z,thick);continue
      }
     }
     for(let a of sorted){
       if(a.l>=v||a.r<=u)continue
       if(a.b<h-.001)throw Error(id+' overlapping apertures')
       bar(m,u,v,h,a.b,z,thick);h=a.t
     }
     bar(m,u,v,h,t,z,thick)
   }
  })
  for(let hole of sorted)aperture(hole,z)
 }
 function mass(l,r,z,top,m,openings=[],opt={}){
   const {rear=-D,low=y0,plinth='basalt',floor=0,right=[],left=[],roof=0,open=false}=opt
   const w=r-l,d=z-rear,cx=(l+r)/2
   if(p.scene==='frame')frameBox(g,l,r,z,rear,low,top,floor,openings,p,right,left)
   if(low===y0)A('foundation',()=>boxZ(plinth,l+.012,r-.012,0,low,rear+.012,z-.012))
   wall(l,r,z,low,top,m,openings)
   A('interior',()=>{
    if(!open){
      const slabY=id==='h242'?link09.floor:top
      const cut=floorRise[id]&&!floor&&low===y0&&Math.abs(top-y0-floorRise[id])<.09
      if(!cut)boxZ('interior',l+.24,r-.24,slabY-.12,slabY,rear+.25,z-.25)
      else{
       const q=checkedPlan(p,0),s=q.rooms.find(k=>k.code==='s'),a=q.left+s.x,c=a+s.w,e=rear+s.d
       if(a>l+.24)boxZ('interior',l+.24,Math.min(a,r-.24),slabY-.12,slabY,rear+.25,e)
       if(c<r-.24)boxZ('interior',Math.max(l+.24,c),r-.24,slabY-.12,slabY,rear+.25,e)
       boxZ('interior',l+.24,r-.24,slabY-.12,slabY,e,z-.25)
      }
    }
    if(floor){
      const q=checkedPlan(p,0),s=q.rooms.find(k=>k.code==='s')
      const a=q.left+s.x,c=a+s.w,e=rear+s.d
      const slab=(x1,x2,z1,z2)=>{if(x2>x1&&z2>z1)boxZ('interior',x1,x2,floor-.144,floor,z1,z2)}
      slab(l+.24,Math.min(a,r-.24),rear+.25,e)
      slab(Math.max(c,l+.24),r-.24,rear+.25,e)
      slab(l+.24,r-.24,e,z-.25)
    }
    if(d>3.3)bar('interior',l+.17,r-.17,low,id==='h242'?Math.min(top,link09.floor):top,z-Math.min(5.2,d*.68),.13)
   })
   A('facade',()=>{
    for(let side of [-1,1]){
     const windows=side===1?right:left
     if(windows===false)continue
     L(side>0?r:l,0,0,side*Math.PI/2,()=>{
       const start=side>0?-z+wallDepth:rear+wallDepth,end=side>0?-rear-wallDepth:z-wallDepth
       const faceX=side>0?r:l
         if(id==='h242'&&(Math.abs(faceX-link09.l)<.001||Math.abs(faceX-link09.r)<.001)){
           const u=side>0?-link09.front:link09.rear,v=side>0?-link09.rear:link09.front
           wall(start,u,0,low,top,m)
           wall(u,v,0,low,link09.floor,m)
           wall(v,end,0,low,top,m)
           return
         }
         wall(start,end,0,low,top,m,windows.map(([x,size,b,t])=>win(-x*side-size/2,-x*side+size/2,b,t,null,2)))
     })
    }
    if(opt.back!==false)L(cx,0,rear,Math.PI,()=>{
      let holes=[]
      for(let j of [low,...(floor?[floor]:[])]){
       const span=floor&&j===low?floor:top
       if(span-j<2.45||w<2.02)continue
       for(let k of (w>6?[-.246,.246]:[0])){
        let dx=Math.min(.885,w*.29)
        holes.push(win(k*w-dx,k*w+dx,j+.79,j+2.36,null,2))
       }
      }
      if(id!=='h186'){
       holes=[]
       for(const level of [0,1]){
        const sy=y0+(level?floorRise[id]||0:0)
        if(sy<low-.005||sy+2.18>top||level&&!floorRise[id])continue
        const q=checkedPlan(p,level)
        for(const room of q.rooms.filter(o=>o.row===0))for(let [axis,span,b,t] of room.openings){
         const x=cx-axis
         if(x-span/2>-w/2+.085&&x+span/2<w/2-.085)holes.push(win(x-span/2,x+span/2,sy+b,sy+t,null,2))
        }
       }
      }
      wall(-w/2,w/2,0,low,top,m,holes)
    })
   })
   if(roof&&id==='h242'&&l===link09.l){
     cap(l,r,rear,link09.rear-.065,top,roof)
     cap(l,r,link09.front+.065,z,top,roof)
   }else if(roof)cap(l,r,rear,z,top,roof)
 }
 function cap(l,r,a,z,y,depth=.13){
   A('roof',()=>{
    boxZ('roof',l-.048,r+.048,y,y+depth,a-.045,z+.045)
    boxZ('frame',l-.063,r+.063,y+depth-.028,y+depth+.018,a-.06,z+.06)
    boxZ('steel',l+.15,r-.15,y+depth+.018,y+depth+.049,a+.15,z-.15)
   })
 }
 function soffit(l,r,z,w,y,depth=.225,edge='steel',back=false){
   A('canopy',()=>{
    boxZ(edge,l,r,y-depth,y,z,z+w)
    boxZ('roof',l-.02,r+.02,y,y+.042,z,z+w+.022)
    boxZ('oak',l+.023,r-.023,y-depth-.038,y-depth,z,z+w-.02)
    const cnt=Math.max(1,Math.floor((r-l)/1.95))
    for(let j=0;j<cnt;j++){
      const x=l+(r-l)*(j+.5)/cnt
      for(let u of (back?[.28,.77]:[.52]))R('light',[x,y-depth-.043,z+w*u],[x,y-depth-.038,z+w*u],.049,.049,12)
    }
   })
 }
 // A raised terrace is a platform, with stairs only at the designated opening.
 function raisedDeck(l,r,back,front,openingL,openingR){
   A('steps',()=>{
     boxZ('paving',l,r,.002,y0-.033,back,front)
     boxZ('paving',l,r,y0-.033,y0,back,front)
     const guard=(a,b,c,d)=>{
       const length=Math.hypot(c-a,d-b)
       if(length<.09)return
       const n=Math.ceil(length/1.35)
       for(let j=0;j<=n;j++)R('steel',[a+(c-a)*j/n,y0-.015,b+(d-b)*j/n],[a+(c-a)*j/n,y0+1.01,b+(d-b)*j/n],.021,.021,7)
       R('frame',[a,y0+1.01,b],[c,y0+1.01,d],.03,.03,8)
       B('railing',(a+c)/2,y0+.531,(b+d)/2,Math.max(.032,c-a),.919,Math.max(.032,d-b))
     }
     guard(l+.046,front-.042,openingL,front-.042)
     guard(openingR,front-.042,r-.046,front-.042)
     for(const edge of [l+.046,r-.046])guard(edge,id==='h242'?(edge<0?1.055:.023):id==='h204'?2.12:(edge<0?.186:-.978),edge,front-.042)
   })
 }
 function stairs(l,r,z,d,count=3,rise=y0,spread=.06,stepD=.337){
   A('steps',()=>{
    const h=rise/count
    if(count>=3&&rise>.45){
      for(const x of [l+.073,r-.073]){
       for(let j=0;j<count;j++){
        let t=z+d+j*stepD-.101,u=rise-h*j
        R('steel',[x,u-.015,t],[x,u+.94,t],.024,.024,7)
        if(j)R('frame',[x,u+h+.94,t-stepD],[x,u+.94,t],.031,.031,9)
       }
      }
    }
    for(let j=0;j<count;j++){
     let a=l-j*spread,b=r+j*spread,y=rise-h*j,end=z+d+j*stepD
     boxZ('paving',a,b,y-h+.002,y-.026,z,end)
     boxZ('paving',a-.011,b+.011,y-.031,y,z,end+.028)
     boxZ('shade',a,b,y-.051,y-.032,end-.034,end+.002)
    }
   })
 }
 function post(x,y,z,w,d,m='frame',b=y0){
  A('supports',()=>{
    B(m,x,(b+y)/2,z,w,y-b,d)
    if(w>.14)B('steel',x,b+.033,z,w+.029,.067,d+.029)
  })
 }
 function strip(l,r,b,t,z,m='oak',n=Math.ceil((r-l)/.127)){
  A('louvres',()=>{
   bar('umber',l,r,b,t,z-.074,.042)
   for(let i=0;i<n;i++){
     const x=l+(i+.5)*(r-l)/n
     B(m,x,(b+t)/2,z-.044,(r-l)/n*.64,t-b,.125)
   }
  })
 }
 function lip(l,r,z,d,y){
  A('balcony',()=>{
   const h=1.02
   for(const [x,u] of [[l,1],[r,-1]]){
    F('railing',[[x,y,z],[x,y,z+d],[x,y+h,z+d],[x,y+h,z]])
    B('steel',x,y+h,z+d/2,.031,.028,d+.018)
   }
   F('railing',[[l,y,z+d],[r,y,z+d],[r,y+h,z+d],[l,y+h,z+d]])
   B('frame',(l+r)/2,y+h,z+d,r-l,.031,.038)
   let n=Math.ceil((r-l)/1.84)
   for(let i=0;i<=n;i++)B('bronze',l+i*(r-l)/n,y+h/2,z+d,.014,h,.022)
  })
 }
 function seats(x,z,scale=1){
  L(x,y0-Y,z,0,()=>{
   loungers(0,0)
   A('bouquet',()=>{
    for(let k=0;k<23;k++){
      const a=k*2.39,r=.16*Math.sqrt(rand()),dx=r*Math.cos(a),dz=r*Math.sin(a),h=Y+.68+rand()*.08
      R('fir',[0,Y+.49,.16],[dx,h,dz+.16],.008,.005,3)
      R(k%3?'bloom':'moss',[dx,h-.026,dz+.16],[dx,h+.052,dz+.16],.057,.034,5)
    }
   })
  })
 }
 function table(x,z,y=y0){
  A('dining',()=>{
   B('oak',x,y+.81,z,2.03,.072,.9)
   for(let i of [-1,1])for(let j of [-1,1]){
    B('umber',x+i*.87,y+.395,z+j*.33,.084,.78,.084)
    let u=x+i*.53,v=z+j*.72
    for(const a of [-1,1])for(const b of [-1,1])B('umber',u+a*.19,y+.22,v+b*.18,.033,.43,.033)
    B('linen',u,y+.45,v,.52,.09,.46)
    B('linen',u,y+.72,v+j*.205,.494,.45,.066)
   }
  })
 }
 const tree=(x,z,r=.33,base=y0)=>pot(x,base,z,r)
 const light=(x,z,b=1.92)=>lamp(x,b,z)
 const stack=(x,z,y,m=M)=>chimney(x,z,y,m)
 const hipRoof=(w,d,y,h,z=0,x=0)=>hip(w,d,y,h,z-d/2,x)
 const garden=[],walk=[]
 const bed=(x,z,r=.65,h=.62,kind='mixed')=>garden.push([x,z,r,h,kind])
 const path=(x,z,bend=0,w=1.33,n=9)=>walk.push([x,z,bend,w,n])
 L(0,0,Z,0,()=>{
   buildElevation()
   if(p.garden!==false)plantGarden()
 })
 // ELEVATIONS
 // PITCHED
 // LANDSCAPE
}
