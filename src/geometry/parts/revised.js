// Physical X-coordinates, not percentages. Same reference axes on adjacent levels.
// First row is at the rear. A reduced loft study has its own left/right limits.
const floorBands={
 h320:[['bhhsw',-4.25,-2.28,-.31,2.09],['lek',1.70,3.73],['bhhsb',-4.25,-2.28,-.31,2.09],['obb',-4.49,-.92]],
 h084:[['bbwh',-1.61,1.77,3.39],['lek',-.38,2.29]],
 h214:[['bwhsh',-4.25,-2.23,-.52,1.88],['lehk',-.09,3.62,5.1],['osb',-.52,1.88],['b'],[-2.789,4.221]],
 h128:[['kwsh',-1.29,.14,2.54],['le',1.05],['bsh',.14,2.54],['bb',.24]],
 h186:[['bbhwko',-4.68,-1.33,.50,1.95,5.75],['lheb',.15,1.60,3.59]],
 h108:[['bsh',-1.2,1.2],['lek',-1.19,1.24],['so',1.2],['b'],[-1.2,3.12]],
 h204:[['bbbhhoh',-5.87,-2.25,1.36,3.15,4.98,7.68],['lkew',.10,4.425,6.92]],
 h134:[['hskw',-2.45,-.05,2.52],['el',-.79],['hsb',-2.45,-.05],['bb',.15]],
 h242:[['bskwh',-5.58,-3.18,1.85,5.11],['leh',-.18,3.77],['bsoh',-5.58,-3.18,link09.l],['bb',link09.l],[-8.5,8.5]],
 h096:[['bbhk',-2.62,.60,2.29],['lwe',.37,2.89]],
 h286:[['bshw',-3.27,-.87,1.46],['lek',1.16,3.94],['bshh',-3.27,-.87,.67],['bbo',-3.62,1.26]],
 h126:[['kshw',-3.1,-.70,1.21],['leb',.75,2.97],['bsh',-3.1,-.70],['b'],[-5.9,1.21]],
 h232:[['bbbbhh',-7.2,-3.5,.1,3.7,7.35],['lekoh',-3.21,1.887,5.794,9.64]],
 h154:[['kshw',-1.44,.96,2.95],['le',1.12],['bsh',-1.44,.96],['bob',-1.17,.96]],
 h268:[['bshw',-4.30,-1.9,.18],['lekh',1.63,3.95,5.95],['bsho',-4.30,-1.9,.18],['bb',-3.04],[-8.5,1.715]],
 h119:[['bbbwh',-3.15,-.06,3.02,4.54],['lekh',-1.75,1.28,3.76]],
 h255:[['bksh',-3.17,.29,2.69],['wel',-5.01,-2.01],['bshh',.29,2.69,4.75],['bbo',-2,2.05]],
 h142:[['bsh',-1.12,1.28],['lek',-1.19,1.49],['bsh',-1.12,1.28],['b'],[-4.35,3.44]]
}
// Windows of the right-hand wall: [centre from the front line, width, bottom, top], metres, same axes as the
// facade. The outside model, the plan and the rooms all read this list. None of them crosses a partition.
const rightGlass={
 h320:[[-3.04,1.673,.56,6.023]],
 h214:[[-3.561,1.149,1.011,2.848],[-5.02,1.0,1.011,2.848],[-7.92,1.01,1.01,2.848]],
 h255:[[-2.174,1.52,.942,2.75],[-4.71,1.15,.942,2.75],[-6.21,1.128,4.273,5.939]],
 h286:[[-4.45,1.15,.967,2.96]],
 h232:[[-5.42,1.15,1.03,2.809]],
 h242:[[-6.53,1.446,1.094,2.913]],
 h142:[[-3.18,1.431,1.09,2.934]]
}
// Where two volumes of a facade meet: a rear window stands in one of them, never across the joint.
const rearJoints={h320:[3.426],h286:[3.598],h126:[3.552],h214:[-2.789,4.221],h232:[-3.492,2.031],h242:[-.4,3.822],h268:[1.715],h186:[-1.33,3.59]}
function clearOfJoint(id,u,v,axis,width){
 for(const j of rearJoints[id]||[]){
  if(j<=u+.01||j>=v-.01||Math.abs(j-axis)>width/2+.14)continue
  const left=j-u>v-j,a=left?u+.06:j+.13,b=left?j-.13:v-.06
  return[(a+b)/2,Math.min(width,(b-a)*.72)]
 }
 return[axis,width]
}
// Height of the roof line above x on the gable of a loft.
function gableAt(h,x){
 const g=initialSurvey[h.id].peaks.find(([a,b])=>x>=a-.01&&x<=b+.01);if(!g)return 0
 const[a,b,c,eaves,top]=g;return eaves+(top-.084-eaves)*(1-(x<c?(c-x)/(c-a):(x-c)/(b-c)))
}
// A loft window has to stay under the slope: it moves towards the ridge and gets smaller when needed.
function underSlope(h,u,v,width,base,cap,floor){
 const g=initialSurvey[h.id].peaks.find(([a,b])=>(u+v)/2>a&&(u+v)/2<b),low=Math.max(.55,g[3]-floor+.06);let best=null
 for(let w=.6;w<=Math.max(.6,Math.min(width,1.5))+.001;w+=.05)for(let c=u+.16+w/2;c<=v-.16-w/2+.001;c+=.05){
  const top=Math.min(cap,Math.min(gableAt(h,c-w/2),gableAt(h,c+w/2))-floor-.17),b=Math.max(low,Math.min(base,top-.9)),area=w*(top-b)
  if(top-b<.5)continue
  const score=area-Math.abs(c-(u+v)/2)*.25
  if(!best||score>best[0])best=[score,c,w,b,top]
 }
 if(!best)throw Error('No loft window '+h.id+' '+[u,v])
 return best.slice(1).map(n=>+n.toFixed(3))
}
// h186: the living room stands in the wing turned towards the garden. Outline in facade axes.
const wing=Object.freeze({w:8.95,d:4.37,glass:[-7.87,-.67]})
const wingOutline=z=>[[-8.03,z],[.15,z],[.15,-.51],courtPoint(0,0),courtPoint(-wing.w,0),courtPoint(-wing.w,-wing.d),[-8.03,-1.93]]
// A shaft is reserved across levels without changing the marketed area.
const floorRise={h320:3.298,h214:3.389,h128:2.638,h108:2.688,h134:3.105,h242:3.34,h286:3.043,h126:2.81,h154:2.932,h268:3.34,h255:3.182,h142:2.917}
function clearStudy(h,level){
 const rise=floorRise[h.id]
 // Indicative lining and slab envelope, not a regulatory minimum.
 if(!level&&rise)return +(rise-.18).toFixed(3)
 const limits={h084:2.77,h186:2.64,h204:3.12,h096:3.16,h232:2.783,h119:2.98,h320:3.13,h128:2.29,h134:2.57,h286:2.89,h154:3.72,h255:2.64}
 return limits[h.id]??2.61
}
const shaftSpec=h=>{
 const rise=floorRise[h.id];if(!rise)return null
 const n=Math.ceil(rise/.38),run=.269*(n-1)
 return {rise,n,run,pitch:rise/(2*n),tread:.269,landing:1.09,clear:1.01,depth:Math.max(3.47,run+1.36)}
}
function checkedPlan(h,level){
 const item=initialSurvey[h.id],bands=floorBands[h.id],stair=shaftSpec(h),A=levelAreas(h)[level],loft=!!level&&h.form==='attic'
 const [left,right]=loft?bands[4]:[-h.width/2,h.width/2],w=right-left,d=h.depth
 const twin=h.id==='h242'&&loft
 const voidX=h.id==='h320'&&level?3.426:null
 const court=h.id==='h186',depth1=court?5.2:stair?Math.max(stair.depth,d*.431):d*.436,mid=1.34,other=d-mid-depth1,rooms=[],nums={}
 function next(code,u,v,z,dep,row){
   nums[code]=(nums[code]||0)+1
   if(h.id==='h242'&&loft&&row!==2&&u===link09.l)u=link09.r
   const q={code,x:u-left,z,w:v-u,d:dep,row,index:rooms.length,num:nums[code],axis:(u+v)/2,openings:[],gap:code==='s'?2.21:.97}
   if(h.id==='h242'&&loft){
     if(row===0&&code==='b')q.doorAxis=-6.20
     if(row===0&&code==='o')q.doorAxis=-2.49
     if(code==='h'||row===1&&u===link09.r)q.doorAxis=6.13
   }
   if(court){
    // Three volumes end at different lines: the entrance recess and the bedroom wing.
    if(row!==2&&u===left){q.x=.97;q.w=v+8.03;q.axis=(v-8.03)/2;q.outer=-1}
    if(row===2){q.x=.97;q.w=w-.97;q.outer=-1}
    if(row===1)q.d=code==='b'?1.65+d-z:code==='l'?d-1.91-z:d-.53-z
   }
   if(row===0&&code!=='s'){
    const width=Math.min(1.91,q.w*.55),base=code==='h'?1.42:.83
    q.openings.push(loft?underSlope(h,u,v,width,base,2.18,item.grade+stair.rise):[...clearOfJoint(h.id,u===left&&court?-8.03:u,v,q.axis,width),base,2.18])
   }
   if(row===1){
    let gaps=item.frontGaps.filter(a=>(a[2]>3?1:0)===level)
    if(h.id==='h214'&&!level)gaps=gaps.filter(a=>a[0]!==-1.05).concat([[.532,1.772,.48,2.656,1,0],[-1.05,.532,.48,2.656],[1.772,3.219,.48,2.656]])
    if(court)gaps=gaps.filter(()=>code==='e'||code==='b')
    if(level&&loft){
     const tops={h108:[[-.756,.984]],h126:[[-2.703,-1.34]],h142:[[-1.153,-.151],[.339,1.444]],h214:[[-1.05,3.219]],h242:[[-7.946,-2.516],[5.696,6.628]],h268:[[-5.483,-.23]]}
     gaps=tops[h.id].map(([a,b])=>[a,b,1,2.46])
    }
    for(const [x1,x2,b,t,gate,glass] of gaps){
      const a=Math.max(u+.045,x1),b2=Math.min(v-.045,x2)
      if(b2-a<.14)continue
      const bottom=level&&loft?.66:Math.max(0,b-item.grade-(level?stair.rise:0))
      if(gate&&code==='e'){
       q.openings.push([(x1+x2-(glass||0))/2,x2-x1-(glass||0),0,Math.min(2.24,t-item.grade),true])
       if(glass)q.openings.push([x2-glass/2,glass,.08,2.22])
      }else if(!gate)q.openings.push([(a+b2)/2,b2-a,bottom,Math.min(2.45,bottom+(t-b))])
    }
   }
   if(court&&code==='l'){
    // Room centre, width and depth of the turned part; the glass faces the garden.
    const[cx,cz]=courtPoint(-wing.w/2,-wing.d/2)
    q.turn={angle:courtAngle,cx,cz:cz+d,w:wing.w,d:wing.d,glass:[(wing.glass[0]+wing.glass[1])/2+wing.w/2,wing.glass[1]-wing.glass[0],0,2.456],at:courtPoint((wing.glass[0]+wing.glass[1])/2,0)}
    q.poly=wingOutline(z-d).map(([x,y])=>[x-left,y+d])
    q.doorAxis=-3.9;q.flip=true
   }
   // Windows of the right wall that fall into this room. The upper hall and the void have them too.
   if(Math.abs(v-right)<.01||voidX&&v===voidX)for(const s of sideGlass(h,level)){
    if(v===right&&s[0]>z&&s[0]<z+q.d){(q.side||=[]).push(s);if(code==='l')q.flip=true}
   }
   if(h.id==='h154'&&level&&code==='o')q.openings=q.openings.filter(a=>a[1]>.52)
   q.span=q.openings.reduce((s,a)=>s+a[1],0)/q.w
   const gW=q.w-(row===2?.135:(u===left?.0745:.0605)+.0605)
   const gD=q.d-(row===2?.101:.1305)
   q.net=q.poly?ringArea(q.poly)-.0675*ringLength(q.poly):gW*gD
   q.clearW=gW;q.clearD=gD
   q.area=Math.round(q.net*10)/10
   rooms.push(q)
 }
 for(let r of [0,1]){
   const [keys,...div]=bands[2*level+r],xs=[left,...div,r===1&&voidX?voidX:right]
   if(xs.length!==keys.length+1)throw Error('axes '+h.id)
   ;[...keys].forEach((k,j)=>next(k,xs[j],xs[j+1],r?depth1+mid:0,r?other:depth1,r))
 }
 next('v',left,right,depth1,mid,2)
 return {rooms,w,d,A,level,loft,twin,sideGlass:sideGlass(h,level),outline:court?courtOutline(left,d):twin?twinOutline(left,d,depth1,mid,w):null,mid,depth1,stair,left,voidX,checked:true,loftDoor:h.id==='h214'&&!level}
}
// Right-hand windows of one level: [centre from the rear wall, width, bottom, top] above its floor.
function sideGlass(h,level){
 const floor=initialSurvey[h.id].grade+(level?floorRise[h.id]:0),next=level||!floorRise[h.id]?99:floorRise[h.id]
 return(rightGlass[h.id]||[]).filter(a=>a[3]>floor+.6&&a[2]<floor+next-.6).map(([x,w,b,t])=>[x+h.depth,w,Math.max(0,+(b-floor).toFixed(3)),+(Math.min(t-floor,next===99?9:next-.25)).toFixed(3)])
}
const ringArea=p=>Math.abs(p.reduce((a,[x,y],i)=>{const[u,v]=p[(i+1)%p.length];return a+x*v-u*y},0)/2)
const ringLength=p=>p.reduce((a,[x,y],i)=>{const[u,v]=p[(i+1)%p.length];return a+Math.hypot(u-x,v-y)},0)
// Outer walls of the floors that are not a rectangle, in plan coordinates (x from the left, z from the rear).
const courtOutline=(left,d)=>[[-8.03,-d],[9,-d],[9,1.65],[3.59,1.65],[3.59,-.53],[.13,-.53],courtPoint(0,0),courtPoint(-wing.w,0),courtPoint(-wing.w,-wing.d),[-8.03,-1.93]].map(([x,z])=>[x-left,z+d])
const twinOutline=(left,d,a,mid,w)=>{const l=link09.l-left,r=link09.r-left;return[[0,0],[l,0],[l,a],[r,a],[r,0],[w,0],[w,d],[r,d],[r,a+mid],[l,a+mid],[l,d],[0,d]]}
