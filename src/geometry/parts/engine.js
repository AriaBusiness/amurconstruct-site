const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i])
const mul=(a,s)=>a.map(x=>x*s), cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=a=>mul(a,1/(Math.hypot(...a)||1))
const RGB=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)
const linear=h=>RGB(h).map(c=>c<=0.04045?c/12.92:Math.pow((c+.055)/1.055,2.4))
const mat={
  sand:['e6c396',.8,'stone'], rose:['d5987e',.8,'stone'], ash:['dbd4c5',.8,'stone'],
  apricot:['e4b886',.8,'stone'],ivory:['f1e1c5',.74,'stone'], basalt:['575557',.79,'stone'],
  paving:['d9c8b0',.85,'stone'], oak:['b47c46',.55,'timber'], interior:['d4c3aa',.93],
  roof:['424750',.46,null,.48], steel:['302f30',.45,null,.4], frame:['242529',.36,null,.55],
  linen:['e6d8be',.94], umber:['8b6045',.92], moss:['657230',.84],leaf:['8b9943',.85],fir:['364622',.87],
  light:['ffe3b3',.5], bronze:['ab8458',.34,null,.71], glass:['5e727a',.13,null,.18,.42],
  railing:['98bcc6',.12,null,.22,.26], lavender:['8e78a5',.86],bloom:['fff6e1',.7],soil:['503c28',.95], shade:['605644',.76],water:['49a7b3',.09,null,.24,.71],solar:['213457',.21,null,.54],silver:['a5b2bb',.27,null,.78],brick:['ca733a',.73],rubber:['5d807c',.84], ceramic:['ba9979',.85,'stone']
}
function rng(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
class Mesh{
 constructor(){this.groups=new Map();this.map=p=>p;this.part='walls';this.props=[]}
 // Anchor for a detailed asset (plant, furniture) placed by the renderer instead of plain faces.
 prop(type,x,y,z,extra={}){const [a,b,c]=this.map([x,y,z]);this.props.push({type,x:a,y:b,z:c,...extra})}
 group(part,fn){const p=this.part;this.part=part;fn();this.part=p}
 local(x,y,z,a,build){
  const map=this.map,c=Math.cos(a),s=Math.sin(a)
  this.map=([i,j,k])=>map([x+c*i+s*k,y+j,z-s*i+c*k])
  build();this.map=map
 }
 face(material,verts){
  let list=verts.map(this.map)
  let normal=unit(cross(sub(list[1],list[0]),sub(list[2],list[0])))
  if(Math.hypot(...normal)<.99)return
  let key=this.part+'|'+material
  if(!this.groups.has(key))this.groups.set(key,{part:this.part,material,pos:[],uv:[],nor:[],idx:[]})
  let t=this.groups.get(key),v=t.pos.length/3
  const top=Math.abs(normal[1])>.72,side=Math.abs(normal[0])>.7
  const scale=mat[material][2]==='timber'?1.68:material==='paving'?3.29:2.4
  for(const p of list){
   t.pos.push(...p);t.nor.push(...normal);t.uv.push((!top&&side?p[2]:p[0])/scale,(top?p[2]:-p[1]+.48)/scale)
  }
  for(let i=2;i<list.length;i++)t.idx.push(v,v+i-1,v+i)
 }
 box(m,x,y,z,w,h,d){
  if(Math.min(w,h,d)<.0001)return
  let p=Array.from({length:8},(_,i)=>[x+((i&1)?w:-w)/2,y+((i&2)?h:-h)/2,z+((i&4)?d:-d)/2])
  for(const f of [[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[2,6,7,3],[0,1,5,4]])this.face(m,f.map(i=>p[i]))
 }
 rod(m,a,b,r,r2=r,n=8){
  let ax=unit(sub(b,a)),u=unit(cross(ax,Math.abs(ax[1])<.7?[0,1,0]:[0,0,1])),v=cross(ax,u)
  let radial=Array.from({length:n},(_,j)=>add(mul(u,Math.cos(j*2*Math.PI/n)),mul(v,Math.sin(j*2*Math.PI/n))))
  let lo=radial.map(t=>add(a,mul(t,r))),hi=radial.map(t=>add(b,mul(t,r2)))
   // Radial normals keep round parts round at any distance.
  const o=this.map([0,0,0]),turn=v=>sub(this.map(v),o)
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   this.face(m,[lo[i],lo[j],hi[j],hi[i]])
   if(n<6)continue
   const t=this.groups.get(this.part+'|'+m);if(!t)continue
   const k=t.nor.length-12
   if(k<0)continue
   ;[radial[i],radial[j],radial[j],radial[i]].forEach((v,q)=>{const w=turn(v);t.nor[k+q*3]=w[0];t.nor[k+q*3+1]=w[1];t.nor[k+q*3+2]=w[2]})
  }
  this.face(m,hi);this.face(m,lo.reverse())
 }
}
Object.assign(mat,{trim:['e9dcc4',.8,'stone'],decking:['a98560',.7,'timber'],cladStone:['575557',.82,'stone'],stoneWall:['c9a27c',.8,'stone'],cladWood:['a8713f',.6,'timber'],view:['ffffff',.12],rosebud:['e08295',.86],meadow:['858947',.86],reed:['bbb268',.85]})
 function house(p){
 const {id,width:W,depth:D,stone:M}=p
 const g=new Mesh(),rand=rng((Number(id.slice(1))||197)*97)
 const B=g.box.bind(g),F=g.face.bind(g),R=g.rod.bind(g),A=g.group.bind(g),L=g.local.bind(g)
 const H=3.2,Y=.48,Z=D/2,X=W/2, levels=p.form==='double'?2:1, high=Y+levels*H
 const modern=id==='h186'||id==='h286',lux=id==='h214',loft=p.form==='attic'
 const step= (x,z,w,d,n=3)=>A('steps',()=>{
  for(let i=0;i<n;i++){let t=i*Y/n,depth=d+(n-i-1)*.34;B('paving',x,t+Y/n/2,z+depth/2,w+(n-i-1)*.23,Y/n-.006,depth)
    if(p.tier==='premium')B('light',x,t+.10,z+depth+.005,w-.32,.016,.012)}
 })
 const canopy=(x,z,y,w,d,posts=false,marble=false)=>A('canopy',()=>{
  B(marble?M:'steel',x,y-.085,z+d*.5,w,.17,d);B('frame',x,y+.013,z+d*.5,w+.04,.035,d+.03)
  B('oak',x,y-.18,z+d*.5,w-.06,.025,d-.03)
  for(let i of [-1,1]){
   if(posts){
    const stone=posts==='stone',k=stone?.36:posts==='oak'?.2:.095,m=stone?M:posts==='oak'?'oak':'steel',n=stone&&w>8?2:1
    for(let q=0;q<n;q++){const px=x+i*(w*.5-.37)*(q?.36:1);B(m,px,(Y+y-.19)/2,z+d-.26,k,y-Y-.19,k);if(stone){B('trim',px,Y+.09,z+d-.26,k+.1,.18,k+.1);B('trim',px,y-.27,z+d-.26,k+.1,.16,k+.1)}}
   }
   for(let k=0;k<Math.max(1,Math.floor(w/4));k++)R('light',[x+i*w*(.25+k*.65)/(Math.max(1,Math.floor(w/4))*2),y-.2,z+d*.68],[x+i*w*(.25+k*.65)/(Math.max(1,Math.floor(w/4))*2),y-.19,z+d*.68],.053,.053,10)
  }
 })
 function pot(x,y,z,r=.3){
  A('planting',()=>{
   R('ceramic',[x,y,z],[x,y+1.05*r,z],.69*r,r,16);R('ceramic',[x,y+1.05*r,z],[x,y+1.55*r,z],r,.86*r,16)
   R('soil',[x,y+1.54*r,z],[x,y+1.57*r,z],.8*r,.8*r,16)
   if(p.rich){g.prop('potTree',x,y+1.5*r,z,{r});return}
   R('umber',[x,y+1.5*r,z],[x,y+3.55*r,z],.05*r,.03*r)
   for(let a=0;a<19;a++){
    const t=a*2.4,s=r*(.5+rand()*.78),dx=Math.cos(t)*s,dz=Math.sin(t)*s
    let u=y+r*(3.25+rand()*1.8-.55*s/r)
    R('umber',[x,y+r*2.35,z],[x+dx,u,z+dz],.018,.004,4)
    for(let l=0;l<14;l++){
     const v=l*2.4,f=.45+.58*rand(),xx=x+dx*f,zz=z+dz*f,yy=u-r*(1-f)+r*.4*rand()
     const ax=r*Math.cos(v),az=r*Math.sin(v)
     F(['fir','leaf','moss'][l%3],[[xx,yy,zz],[xx+ax*.25-az*.105,yy+.07,zz+az*.25+ax*.105],[xx+ax*.6,yy+r*.5,zz+az*.6],[xx+ax*.25+az*.105,yy+.07,zz+az*.25-ax*.105]])
    }
   }
  })
 }
 function loungers(x,z){
  A('terraceFurniture',()=>{
   for(const s of [-1,1])L(x+s*1.12,Y,z,-s*.33,()=>{
    for(const i of [-1,1]){
     for(const j of [-1,1])R('oak',[i*.36,0,j*.35],[i*.32,.57,j*.31],.028,.023)
     B('oak',i*.32,.58,0,.056,.046,.71)
    }
    B('oak',0,.29,0,.72,.07,.66);B('linen',0,.38,-.005,.63,.145,.64);B('linen',0,.61,-.28,.63,.4,.125)
   })
   R('ceramic',[x,Y,z+.16],[x,Y+.36,z+.16],.31,.35,20)
   R('paving',[x,Y+.36,z+.16],[x,Y+.415,z+.16],.45,.45,24)
   R('bronze',[x,Y+.415,z+.16],[x,Y+.59,z+.16],.078,.056,12)
  })
 }
 // Columns of real masonry with recessed openings. Each local wall faces its own +Z.
 function panel(m,w,h,holes){
   A('facade',()=>{
    let right=-w/2
    for(const [x,l,b,t] of holes){
     let left=x-l/2
     if(left<right-.001||x+l/2>w/2+.001||t>h+.001)throw Error(id+' wall opening out of bounds '+[w,h,x,l,b,t])
     B(m,(left+right)/2,h/2,-.145,left-right,h,.29)
     B(m,x,b/2,-.145,l,b,.29)
     B(m,x,(h+t)/2,-.145,l,h-t,.29);right=x+l/2
    }
    B(m,(w/2+right)/2,h/2,-.145,w/2-right,h,.29)
   })
   for(const [x,l,b,t,num=2,kind='room'] of holes){
    const door=kind==='door',a=x-l/2,c=x+l/2,q=t-b
    A('frames',()=>{
     for(let u of [a+.03,c-.03])B('frame',u,(t+b)/2,-.145,.065,q,.125)
     for(let v of [b+.03,t-.03])B('frame',x,v,-.145,l,.065,.125)
     if(b>.12)B('paving',x,b-.036,-.074,l+.115,.072,.315)
     if(door){
      let dw=l>1.36?l*.68:l
      B('oak',a+dw/2,(t+b)/2,-.166,dw-.08,q-.095,.08)
      for(let i=1;i<9;i++)B('umber',a+.05+(dw-.1)*i/9,(t+b)/2,-.121,.008,q-.12,.012)
      B('steel',a+dw-.16,b+1.06,-.044,.038,.62,.04)
      for(let y of [.82,1.3])B('steel',a+dw-.16,b+y,-.085,.035,.035,.1)
      if(l>dw)B('frame',a+dw,(b+t)/2,-.137,.06,q,.114)
     }else for(let j=1;j<num;j++)B('frame',a+l*j/num,(b+t)/2,-.135,.052,q,.103)
    })
    if(!door||l>1.36)A('glass',()=>{
     let left=door?a+.68*l:a
     F('glass',[[left,b,-.15],[c,b,-.15],[c,t,-.15],[left,t,-.15]])
    })
    if(!door&&kind!=='clear')A('curtains',()=>{
     for(let s of [-1,1])for(let j=0;j<6;j++){
      const u=x+s*(l/2-.046*j),z=-.36
      const v=i=>[u-s*.046*i,z-.047*(i%2)]
      let [u1,z1]=v(j%2),[u2,z2]=v(1-j%2)
      F('linen',[[u1,.03,z1],[u2,.03,z2],[u2,t+.1,z2],[u1,t+.1,z1]])
     }
    })
   }
 }
 function hip(w,d,y,amp,cz=0,cx=0){
  A('roof',()=>L(cx,y,cz,0,()=>{
   const x=w/2+.37,z=d/2+.37,r=Math.max(.01,x-z)
   B('oak',0,-.04,0,x*2,.09,z*2);B('steel',0,.04,0,x*2+.035,.1,z*2+.035)
   for(const angle of [0,Math.PI])L(0,0,0,angle,()=>{
    F('roof',[[-x,.09,z],[x,.09,z],[r,amp,0],[-r,amp,0]])
    F('roof',[[x,.09,z],[x,.09,-z],[r,amp,0]])
    if(!p.cover)for(let i=-x+.38;i<x;i+=.48){
     const t=Math.min(1,(x-Math.abs(i))/(x-r));R('steel',[i,.1,z],[i,.1+t*(amp-.09),z*(1-t)],.014,.014,4)
    }
    if(!p.cover)for(let j=-z+.4;j<z;j+=.48){
     const t=1-Math.abs(j)/z;R('steel',[x,.098,j],[x-(x-r)*t,.1+t*(amp-.09),j],.014,.014,4)
    }
    for(let s of [-1,1])R('frame',[s*x,.11,z],[s*r,amp+.02,0],.046,.046,6)
   })
   R('frame',[-r,amp+.02,0],[r,amp+.02,0],.065)
  }))
 }
 function gable(w,d,y,rise,center=0){
  const e=w/2, over=lux?.15:.35, k=rise/e, z=d/2+over
  A('roof',()=>L(center,y,0,0,()=>{
   for(let s of [-1,1]){
    let x=s*(e+over),v=-over*k
    F('roof',[[x,v,z],[x,v,-z],[0,rise,-z],[0,rise,z]])
    F('oak',[[x,v-.145,z],[x,v-.145,-z],[0,rise-.145,-z],[0,rise-.145,z]])
    if(!p.cover)for(let i=-z+.06;i<z;i+=.45)R('steel',[x,v+.01,i],[0,rise+.01,i],.017,.017,4)
    B('steel',x,v-.065,0,.09,.18,2*z+.04)
    for(let t of [-1,1]){F('frame',[[x,v+.02,z*t],[0,rise+.02,z*t],[0,rise-.18,z*t],[x,v-.18,z*t]])
      R(lux?'frame':'oak',[x,v-.18,z*t],[0,rise-.18,z*t],.08,.08,6)}
   }
   R('steel',[0,rise, z],[0,rise,-z],.06)
  }))
  for(let side of [-1,1])L(center,y,side*d/2,side===1?0:Math.PI,()=>{
   if(lux&&side===1){
    const a=2.7,b=rise-1.12
    A('facade',()=>{
     for(let s of [-1,1]){
      let f=[[s*e,0,0],[0,rise,0],[0,b,0],[s*a,0,0]]
      F(M,s===1?f:f.reverse())
      F(M,[[s*a,0,0],[0,b,0],[0,b,-.46],[s*a,0,-.46]])
      R('frame',[s*a,0,-.26],[0,b,-.26],.06,.06,5)
     }
    })
    A('glass',()=>F('glass',[[-a,0,-.26],[a,0,-.26],[0,b,-.26]]))
    A('frames',()=>{for(let j=-1;j<=1;j++){const t=b*(1-Math.abs(j*.5));B('frame',j*a*.5,t*.5,-.254,.063,t,.12)} B('frame',0,1.35,-.255,2*a*(1-1.35/b),.064,.12)})
   }else{
    let a=e-2.47/k
    if(a<.7)a=.7
    const h=rise*(1-a/e)
    A('facade',()=>{
      F(M,[[-e,0,0],[-a,0,0],[-a,h,0]]);F(M,[[a,0,0],[e,0,0],[a,h,0]])
      F(M,[[-a,h,0],[a,h,0],[0,rise,0]])
    })
    let holes=id==='h142'?[[-.91,1.16,.46,h-.15],[.91,1.16,.46,h-.15]]:[[0,Math.min(1.75,a*1.6),.46,h-.18]]
    panel(M,a*2,h,holes)
   }
  })
 }
 function flat(x,z,w,d,y){
  A('roof',()=>{
   B('roof',x,y+.07,z,w+.14,.14,d+.14)
   B('steel',x,y+.16,z,w+.17,.062,d+.17)
   B('roof',x,y+.21,z,w-.32,.045,d-.32)
  })
 }
 function chimney(x,z,top,m){
  A('chimney',()=>{
   B(m,x,(top+Y)/2,z,.88,top-Y,.83)
   B('steel',x,top+.035,z,.96,.07,.9)
   for(const s of [-1,1])for(const t of [-1,1])B('steel',x+.34*s,top+.17,z+.31*t,.052,.29,.05)
   B('frame',x,top+.34,z,1,.11,.97)
  })
 }
 function base(x,z,w,d){
  A('foundation',()=>{B('basalt',x,.21,z,w+.05,.42,d+.05);B('paving',x,.445,z,w,.07,d)})
 }
 function sides(x,z,w,d,n,m,opts={}){
  if(!opts.skipBase)base(x,z,w,d)
  for(let j=0;j<n;j++){
   const y=Y+H*j
   A('interior',()=>{
    if(j)B('interior',x,y-.095,z,w-.58,.19,d-.58)
    if(!opts.open||j>0)B('interior',x,y+H-.09,z,w-.58,.18,d-.58)
    B('interior',x,y+1.56,z-1,w-.64,3.11,.13)
   })
   L(x,y,z-d/2,Math.PI,()=>panel(m,w,H,w>6?[[-w*.255,1.74,.8,2.49],[w*.255,1.74,.8,2.49]]:[[0,w*.57,.8,2.48]]))
   for(let s of [-1,1]){
    if((s<0&&opts.noLeft)||(s>0&&opts.noRight))continue
    L(x+s*w/2,y,z,s*Math.PI/2,()=>panel(m,d-.581,H,[[-d*.225,1.43,.77,2.48],[d*.195,1.58,.77,2.48]]))
   }
  }
 }
 function lounge(x,y,z,w=2.25){
  A('interior',()=>{
   B('umber',x,y+.22,z,w,.34,.85);B('linen',x,y+.73,z-.36,w,.68,.27)
   for(let s of [-1,1]){
    B('linen',x+s*(w*.5-.11),y+.48,z,.22,.59,.88)
    B('linen',x+s*(w*.25-.105),y+.45,z,w*.5-.23,.19,.68)
    B('umber',x+s*(w*.5-.4),y+.73,z-.08,.42,.412,.23)
   }
   R('oak',[x,y,z+1.17],[x,y+.35,z+1.17],.27,.24,12)
   R('paving',[x,y+.35,z+1.17],[x,y+.428,z+1.17],.56,.56,24)
   let a=x-w*.5-.36
   R('bronze',[a,y,z],[a,y+1.59,z],.025)
   R('light',[a,y+1.44,z],[a,y+1.84,z],.25,.17,16)
   R('bronze',[x,y+2.44,z],[x,y+3.05,z],.018)
   R('light',[x,y+2.31,z],[x,y+2.5,z],.38,.13,16)
  })
 }
 const door=(x,w=1.53)=>[x,w,.005,2.56,1,'door']
// Extra home geometry runs inside house(p) with the same part groups and material catalogue.
const ext=(m,x,z,w,d,num,levelsForWindows=num)=>{
  sides(x,z,w,d,num,m)
  for(let i=0;i<levelsForWindows;i++){
    const y=Y+H*i
    L(x,y,z+d*.5,0,()=>panel(m,w,H,[[0,w*.67,.16,2.68,Math.max(2,Math.round(w/1.7))]]))
    lounge(x,y,z+d*.5-2.3,Math.min(w*.54,2.72))
  }
}
function screens(x,y,z,w,h,side=0,n=Math.ceil(w/.145)){
  A('louvres',()=>L(x,y,z,side,()=>{
    for(let i=0;i<n;i++)B('oak',-w/2+(i+.5)*w/n,h/2,0,.068,h,.143)
    for(const t of [.09,h-.09])B('frame',0,t,-.075,w,.055,.04)
  }))
}
function rail(x,y,z,w,d=.26){
 A('balcony',()=>{
   B('steel',x,y,z+d*.5,w,.098,d+.12)
   B('steel',x,y+1.04,z+d,w,.047,.06)
   const q=Math.ceil(w/.12)
   for(let i=0;i<=q;i++)B('frame',x+(i/q-.5)*w,y+.52,z+d,.019,1.025,.024)
   for(let i of [-1,1])B('steel',x+i*(w/2-.018),y+1.04,z+d/2,.034,.046,d)
 })
}
function pent(x,z,w,d,y,amp,m,glass=false) {
 const e=w/2, depth=d/2, end=depth+.29
 A('roof',()=>L(x,y,z,0,()=>{
  for(let s of [-1,1]){
   const point=s*(e+.215),v=-amp*.215/e
   F('roof',[[point,v,end],[point,v,-end],[0,amp,-end],[0,amp,end]])
   for(let i=-end;i<=end;i+=.455)R('steel',[point,v+.015,i],[0,amp+.015,i],.017,.017,4)
   for(let t of [-1,1]){
     const f=t*end
     F('frame',[[point,v+.025,f],[0,amp+.025,f],[0,amp-.125,f],[point,v-.125,f]])
     R('oak',[point,v-.12,f],[0,amp-.12,f],.058,.058,6)
   }
   B('steel',point,v-.05,0,.073,.166,2*end)
  }
  for(const t of [-1,1]){
   const s=t*depth
   F(t===1&&glass?'glass':m,[[-e,0,s],[e,0,s],[0,amp,s]])
   if(t===1&&glass) {
     B('frame',0,.01,s,w,.117,.19)
     for(let k=-2;k<=2;k++){
       const d=amp*(1-Math.abs(k/3))
       B('frame',k*w/6,d/2,s,.068,d,.17)
     }
   }
  }
 }))
}
function pool(x,z,w,d) {
 A('pool',()=>{
   B('basalt',x,.055,z,w+.4,.11,d+.4)
   for(let i of [-1,1]){
     B('paving',x+i*(w/2+.14),.09,z,.28,.14,d+.56)
     B('paving',x,.09,z+i*(d/2+.14),w,.14,.28)
   }
   F('water',[[x-w/2,.135,z+d/2],[x+w/2,.135,z+d/2],[x+w/2,.135,z-d/2],[x-w/2,.135,z-d/2]])
 })
}
function lamp(x,y,z){
 A('sconce',()=>{
    B('steel',x,y,z+.068,.114,.41,.154)
    for(let s of [-1,1])B('light',x,y+s*.208,z+.068,.09,.018,.128)
 })
}
function detailGarden(){
 if(p.garden===false)return
 A('landscape',()=>{
  const sway=(x,z,h,size)=>{
   for(let k=0;k<22;k++){
     let t=rand()*Math.PI*2,b=rand()*size,c=Math.cos(t),s=Math.sin(t),u=x+c*b,v=z+s*b,l=h*(.4+rand()*.74),w=.009+.009*rand(),m=rand()>.47?'moss':'fir'
     F(m,[[u+s*w,.01,v-c*w],[u-s*w,.01,v+c*w],[u+c*.13,l,v+s*.13]])
   }
  }
  for(const s of [-1,1]){
   for(let i=0;i<45;i++){
     const x=(X+1.1+rand()*1.5)*s,z=Z+2.1-rand()*(D+3)
     sway(x,z,.48*rand()+.14,.22)
   }
  }
 })
}
function slateRoof(x,y,z,w,d) {
 A('roof',()=>{
  B('roof',x,y+.075,z,w+.17,.15,d+.18)
  B('frame',x,y+.17,z,w+.24,.059,d+.24)
  B('steel',x,y+.225,z,w-.45,.1,d-.45)
 })
}
function loftCap(x,z,w,d,y,amp,m){
  const e=w/2,a=w*.216,h=amp*(1-a/e)
  pent(x,z,w,d,y,amp,m)
  L(x,y,z+d*.5+.094,0,()=>{
    A('frames',()=>{
      B('frame',0,h*.51,0,a*1.62,h*.83,.134)
      B('glass',0,h*.51,.075,a*1.50,h*.75,.043)
      B('frame',0,h*.51,.117,.065,h*.79,.067)
      B('paving',0,h*.09,.097,a*1.68,.076,.215)
    })
  })
}
/* @part catalog */
/* @part custom.js */
if(p.lens){buildCatalogue();if(p.scene==='frame')stiffFloor(g,p);if(p.scene==='frame')for(let [key,v] of g.groups)if(v.part!=='skeleton')g.groups.delete(key);return g}
if(id==='custom'&&p.scene==='frame'){frameBox(g,-X,X,Z,-Z,.48,high,levels===2?.48+H:0);return g}
 if(id==='custom'){buildCustom();return g}
 // A removable, art-directed garden for the catalogue. Omit this node for a client plot.
 detailGarden()
 if(p.garden!==false)A('garden',()=>{
  const [entry,front]=p.entrance||({h084:[.62,1.88],h128:[2.14,1.88],h108:[0,1.88],h186:[1.61,3.77],h286:[1.35,3.77],h214:[-.22,3.13],h119:[-.46,2.56],h142:[0,2.56],h255:[-1.97,3.16]})[id]
  for(let i=0;i<11;i++){
   const z=Z+front+.32+i*.65
   B('paving',entry-.44,.007,z,.83,.04,.61)
   B('paving',entry+.44,.008,z,.85,.042,.61)
  }
  function shrub(x,z,w,h){
   const pieces=['leaf','fir','moss']
   for(let i=0;i<54;i++){
    const a=i*2.4,s=Math.sin(a),c=Math.cos(a),r=w*Math.sqrt(rand()),y=(.8+.24*rand())*h*Math.sqrt(1-r*r/(w*w))
    const u=x+r*c,v=z+r*s,d=.05+rand()*.057
    F(pieces[(i+Math.floor(y*15))%3],[[u-.13*c,y-.27,v-.13*s],[u-d*s,y-.056,v+d*c],[u+.09*c,y+.06,v+.09*s],[u+d*s,y-.052,v-d*c]])
   }
  }
  function grass(x,z,w,h,kind){
   for(let j=0;j<42;j++){
    const t=j*2.4,a=Math.cos(t),b=Math.sin(t),r=w*Math.sqrt(rand()),y=h*(.52+rand()*.51),e=.016+rand()*.013
    const u=x+a*r,v=z+b*r,xx=x+r*.32*a,zz=z+r*.32*b
    F(['leaf','moss','fir'][j%3],[[xx+e*b,.002,zz-e*a],[xx-e*b,.002,zz+e*a],[u-e*b*.44,y*.83,v+e*a*.44],[u,y,v]])
    if(kind&&j%3===0){
     const p=kind==='bloom'?.045:.024
     F(kind,[[u,y-.03,v],[u+b*p,y+p,v-a*p],[u,y+(kind==='bloom'?.08:.19),v],[u-b*p,y+p,v+a*p]])
    }
   }
  }
  for(let a of [-1,1]){
   for(let i=0;i<7;i++){
    const x=a*(X-.27)-a*rand()*.58,z=Z+(modern?1.1:.38)+rand()*.59-i*.61
    shrub(x+a*1.15,z,.4+rand()*.32,.56+rand()*.54)
    grass(x+a*1.7,z,.38,.61,i%2?'lavender':'bloom')
   }
   for(let i=0;i<11;i++){
    const x=entry+a*(1.38+i*.46),z=Z+front+.32+rand()*.42; if((id==='h320' && x>2.7)||(id==='h268'&&x<-.99))continue
    if(Math.abs(x)>X+1.7)break
    grass(x,z,.36,.27+rand()*.32,i%3?'lavender':'bloom')
    if(i%2===0)shrub(x+.1*a,z-.68,.44,.45+rand()*.2)
    grass(x,z+.41,.32,.3)
   }
  }
 })
 return g
}

/* @part basis.js */
/* @part bridge.js */
/* @part revised.js */
/* @part stairs.js */
/* @part spatial.js */
const amurProps={};
function outdoorHelpers(B,R,G){
  function post(x,z,h=.84,m='steel',w=.083){B(m,x,h/2,z,w,h,w)}
  function light(x,y,z){R('light',[x,y-.035,z],[x,y,z],.058,.058,12)}
  function pergola(w,d,h,solid=true){
   G('footing',()=>B('paving',0,.065,0,w,.13,d))
   G('frame',()=>{for(let x of [-w/2+.2,w/2-.2])for(let z of [-d/2+.21,d/2-.21])post(x,z,h-.17,'steel',.127)
    for(let s of [-1,1])B('steel',0,h-.18,s*(d/2-.17),w,.195,.18)
    if(solid){B('roof',0,h-.05,0,w+.22,.1,d+.22);B('oak',0,h-.115,0,w-.24,.054,d-.24)}
    else for(let x=-w/2+.12;x<w/2;x+=.23)B('oak',x,h-.081,0,.081,.155,d+.2)
   })
   if(solid)for(let x of [-w*.32,0,w*.32])light(x,h-.13,0)
  }
  function counter(x,z,w,h){
   B('oak',x,h/2+.11,z,w,h,.64)
   for(let a=-w*.5+.02;a<w*.5;a+=.51){
    B('steel',x+a,h*.5+.11,z+.32,.015,h,.021)
    B('bronze',x+a+.09,h-.06,z+.362,.14,.021,.04)
   }
   B('basalt',x,h+.134,z,w+.09,.06,.72)
  }

 return {post,light,pergola,counter}}
function prop(id,w,d,h,fn){amurProps[id]=fn}
 for(const [w,d] of [[6,3],[8,4],[10,5]])prop('pool-'+w+'x'+d,w+.58,d+.58,.15,({B,G})=>{
  G('basin',()=>{B('rubber',0,-1.39,0,w,.16,d)
   for(let s of [-1,1]){
    B('rubber',s*(w/2+.05),-.66,0,.1,1.45,d)
    B('rubber',0,-.66,s*(d/2+.05),w+.2,1.45,.1)
    B('paving',s*(w/2+.145),.062,0,.29,.133,d+.58)
    B('paving',0,.062,s*(d/2+.145),w,.133,.29)
    for(let x=-w/2+.58;x<w/2;x+=1.44)B('light',x,-.15,s*(d/2-.022),.17,.06,.05)
   }
   for(let i=0;i<4;i++)B('ivory',-w/2+.18+i*.35,-.79-.126*i,0,.356,1.21-.252*i,d)
  })
  G('surface',()=>B('water',0,.035,0,w,.035,d))
 },'waterline')
 for(let bays of [1,2,3]){
  let w=bays*3.25+.56
  prop('garage-'+bays,w,6.4,3.12,({B,G,light})=>{
   G('facade',()=>{
    B('ivory',0,1.48,0,w,2.96,6.2);B('basalt',0,.145,0,w+.03,.29,6.23)
    B('roof',0,3.015,0,w+.32,.14,6.54);B('steel',0,3.094,0,w+.35,.047,6.56)
   })
   G('doors',()=>{for(let j=0;j<bays;j++){
    const x=(j-(bays-1)*.5)*3.25
    B('steel',x,1.275,3.149,2.98,2.55,.09)
    for(let i=0;i<13;i++)B('oak',x,.103+.187*i,3.21,2.83,.178,.045)
    for(let i=-1;i<=1;i++)B('glass',x+i*.81,2.18,3.245,.695,.152,.026)
    light(x,2.95,3.19)
   }})
  })
 }
 prop('carport',3.85,6.2,2.85,({pergola})=>pergola(3.85,6.2,2.85))
 prop('summer-kitchen',5.2,3.45,2.97,({B,pergola,counter,R})=>{
  pergola(5.2,3.45,2.97)
  B('sand',0,1.41,-1.46,4.97,2.81,.26)
  counter(0,-.975,4.6,.93);counter(-.15,.64,2.81,.87)
  B('steel',-1.15,1.12,-.944,1.39,.105,.55);B('silver',1.38,1.11,-.92,.61,.037,.41)
  for(let y of [1.73,2.16])B('oak',1.05,y,-1.2,1.92,.065,.31)
  B('frame',-1.14,1.95,-1.05,1.52,.16,.72);B('steel',-1.14,2.42,-1.18,.47,.91,.34)
  for(let x of [-.97,-.17,.63]){R('steel',[x,.13,1.31],[x,.76,1.31],.07,.046);R('oak',[x,.76,1.31],[x,.816,1.31],.212,.212,16)}
 })
 prop('gazebo',4.3,3.8,2.81,({B,pergola})=>{
  pergola(4.3,3.8,2.81,false)
  for(let s of [-1,1]){
   B('oak',0,.55,s*.93,2.85,.115,.48)
   for(let t of [-1,1]){B('steel',t*1.04,.31,s*.93,.14,.433,.395);B('steel',s*.98,.539,t*.34,.107,.805,.108)}
  }
  B('oak',0,.95,0,2.85,.082,1.04)
 })
 prop('sauna',4.7,3.6,2.91,({B,light})=>{
  B('basalt',0,.126,0,4.6,.252,3.39);B('oak',0,1.51,0,4.53,2.53,3.36)
  B('roof',0,2.82,0,4.88,.17,3.85)
  for(let i=0;i<30;i++)B('umber',-2.22+i*.151,1.5,1.69,.012,2.51,.026)
  B('frame',-.74,1.49,1.728,2.49,2.18,.06);B('glass',-.74,1.49,1.76,2.36,2.03,.02)
  B('frame',1.45,1.36,1.731,1.067,2.29,.1);B('oak',1.45,1.36,1.791,.962,2.21,.027)
  B('bronze',1.12,1.41,1.832,.044,.52,.038);light(1.49,2.735,1.81)
 })
 prop('terrace',6,3,2.85,({B,pergola})=>{
  pergola(6,3,2.85)
  for(let i=0;i<32;i++)B('oak',-2.886+i*.186,.152,0,.18,.055,2.96)
 })
 prop('kids',4.45,3.7,2.48,({B,R})=>{
   B('rubber',0,.035,0,4.45,.07,3.7)
   for(let s of [-1,1])for(let t of [-1,1])R('oak',[s*1.61,.06,t*1.24],[s*1.61,2.38,0],.089)
   B('brick',0,2.38,0,3.79,.18,.18)
   for(let x of [-.76,.76]){
    for(let s of [-1,1])R('steel',[x+s*.29,.57,0],[x+s*.29,2.33,0],.019)
    B('brick',x,.566,0,.71,.09,.32)
   }
 })
 prop('solar',1.82,1.13,.064,({B})=>{
   B('silver',0,.027,0,1.82,.054,1.13)
   for(let i=0;i<10;i++)for(let j=0;j<6;j++)B('solar',-.801+i*.178,.057,-.453+j*.181,.174,.012,.177)
 },'roof')
 prop('ev-charger',.38,.34,1.45,({B,R})=>{
   B('steel',0,.58,0,.14,1.16,.14);B('ivory',0,1.13,0,.38,.64,.25)
   B('frame',0,1.2,.134,.286,.35,.04);B('light',0,1.32,.155,.18,.024,.01)
   let a=[.109,1.04,.174]
   for(let i=0;i<22;i++){let t=i/21*Math.PI*1.72,b=[.1+.18*Math.sin(t),.67+.355*Math.cos(t),.19];R('steel',a,b,.016);a=b}
 })
 prop('garden-light',.12,.12,.851,({B,post})=>{
   post(0,0,.68,'frame',.108);B('light',0,.735,0,.095,.115,.095);B('frame',0,.82,0,.122,.061,.122)
 })
 prop('cctv',.25,.38,.236,({B,R})=>{
   B('ivory',0,0,0,.176,.196,.041);B('steel',0,.042,.104,.067,.07,.191)
   R('ivory',[0,-.024,.15],[0,-.093,.381],.091,.091,14);R('frame',[0,-.093,.369],[0,-.098,.394],.08,.08,16)
 },'wall')
 prop('alarm',.24,.08,.31,({B})=>{B('ivory',0,0,0,.24,.31,.068);B('brick',0,.095,.032,.238,.079,.023);for(let i=0;i<4;i++)B('steel',0,-.098+i*.036,.035,.15,.012,.012)},'wall')
 prop('gate',4.8,.27,1.93,({B,post})=>{
  for(let s of [-1,1])post(s*2.27,0,1.93,'basalt',.25)
  for(let i=0;i<16;i++)B('steel',0,.123+i*.106,0,4.36,.093,.058)
  for(let x of [-2.11,0,2.11])B('frame',x,.92,.04,.079,1.75,.079)
 })
 prop('fountain',2.3,2.3,.97,({R})=>{
  R('basalt',[0,0,0],[0,.29,0],1.1,1.15,36);R('water',[0,.29,0],[0,.301,0],1.03,1.03,36)
  R('ivory',[0,.305,0],[0,.89,0],.18,.13,18);R('paving',[0,.73,0],[0,.97,0],.15,.61,28)
  R('water',[0,.97,0],[0,.975,0],.547,.547,28)
 })

/* @part yard.js */