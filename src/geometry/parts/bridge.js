// A local schematic link at the upper hall only. No structural member sizing.
// Coordinates shared by floor plan, cutaway, exterior, section and route check.
const courtAngle=.78
const courtPoint=(x,z)=>[.91+Math.cos(courtAngle)*x+Math.sin(courtAngle)*z,.26-Math.sin(courtAngle)*x+Math.cos(courtAngle)*z]
const link09=Object.freeze({
  l:-.4,r:3.822, rear:-5.69,front:-4.35, floor:3.970, soffit:6.23, top:6.49,
  lining:.10, endAllowance:.22
})
function linkCut(hx,hy,ridge,peak){
 return hx+(ridge-hx)*(link09.top-hy)/(peak-hy)
}
function roofOfLink(g,material){
 const a=link09,{l,r,rear,front,floor,top,soffit,lining}=a
 const left=linkCut(l,4.446,-4.38,8.842),right=linkCut(r,4.009,6.129,7.16)
 const B=(m,x1,x2,y1,y2,z1,z2)=>g.box(m,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,x2-x1,y2-y1,z2-z1)
 g.group('roof',()=>{
  B('roof',left,right,soffit,top-.063,rear,front)
  B('frame',left,right,top-.063,top,rear,front)
 })
 g.group('facade',()=>{
  for(const z of [rear,front-lining]){
   B(material,l,r,floor,soffit,z,z+lining)
   for(const [x,e,y] of [[left,l,4.446],[right,r,4.009]]){
    // Cheeks above the roof intersection only. No wall through either end of the link.
    const f=z===rear?z:z+lining
    g.face(material,[[x,top,f],[e,top,f],[e,y,f]])
   }
  }
 })
 g.group('interior',()=>B('oak',left,right,floor-.15,floor,rear,front))
}
function diagramRoute(h){
 if(h.id!=='h242')return null
 const d=link09
 return {width:d.front-d.rear-2*d.lining,head:d.soffit-d.floor,span:d.r-d.l,level:d.floor}
}
function hallRoofSlope(g,material,ridge,peak,v,base,head,back,edge,cut){
 const a=link09
 const strip=(x,y,f,b)=>{
   g.face('roof',[[ridge,peak,f],[x,y,f],[x,y,b],[ridge,peak,b]])
   g.face('oak',[[ridge,peak-edge,f],[x,y-edge,f],[x,y-edge,b],[ridge,peak-edge,b]])
 }
 if(!cut){strip(v,base,head,back);return}
 strip(v,base,head,a.front)
 strip(v,base,a.rear,back)
 strip(linkCut(v,base,ridge,peak),a.top,a.front,a.rear)
}
