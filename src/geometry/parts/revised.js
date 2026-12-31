// Physical X-coordinates, not percentages. Same reference axes on adjacent levels.
// First row is at the rear. A reduced loft study has its own left/right limits.
const floorBands={
 h320:[['bhhsw',-4.25,-2.28,-.31,2.09],['lek',1.70,3.73],['bhhsb',-4.25,-2.28,-.31,2.09],['obb',-4.49,-.92]],
 h084:[['bbwh',-1.61,1.77,3.39],['lek',-.38,2.29]],
 h214:[['bwhsh',-4.25,-2.23,-.52,1.88],['lehk',-.09,3.62,5.1],['osb',-.52,1.88],['b'],[-2.789,4.221]],
 h128:[['kwsh',-1.29,.14,2.54],['le',1.05],['bsh',.14,2.54],['bb',.24]],
 h186:[['bbhwko',-5.62,-2.24,-.28,1.45,5.55],['lheb',-.19,1.55,3.76]],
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
 const depth1=stair?Math.max(stair.depth,d*.431):d*.436,mid=1.34,other=d-mid-depth1,rooms=[],nums={}
 function next(code,u,v,z,dep,row){
   nums[code]=(nums[code]||0)+1
   if(h.id==='h242'&&loft&&row!==2&&u===link09.l)u=link09.r
   const q={code,x:u-left,z,w:v-u,d:dep,row,index:rooms.length,num:nums[code],axis:(u+v)/2,openings:[],gap:code==='s'?2.21:.97}
   if(h.id==='h242'&&loft){
     if(row===0&&code==='b')q.doorAxis=-6.20
     if(row===0&&code==='o')q.doorAxis=-2.49
     if(code==='h'||row===1&&u===link09.r)q.doorAxis=6.13
   }
   if(row===0&&code!=='s')q.openings.push([q.axis,Math.min(1.91,q.w*.55),code==='h'?1.42:.83,2.18])
   if(row===1){
    let gaps=item.frontGaps.filter(a=>(a[2]>3?1:0)===level)
    if(h.id==='h214'&&!level)gaps=gaps.filter(a=>a[0]!==-1.05).concat([[.532,1.772,.48,2.656,1,0],[-1.05,.532,.48,2.656],[1.772,3.219,.48,2.656]])
    if(h.id==='h186')gaps.push([-8.04,-.84,.764,3.22])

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
   if(h.id==='h154'&&level&&code==='o')q.openings=q.openings.filter(a=>a[1]>.52)
   q.span=q.openings.reduce((s,a)=>s+a[1],0)/q.w
   const gW=q.w-(row===2?.135:(u===left?.0745:.0605)+.0605)
   const gD=dep-(row===2?.101:.1305)
   q.net=gW*gD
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
 return {rooms,w,d,A,level,loft,twin,mid,depth1,stair,left,voidX,checked:true,loftDoor:h.id==='h214'&&!level}
}
