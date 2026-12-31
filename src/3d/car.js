// Modern electric crossover, no brand marks. Nose points to +z.
import { THREE, mat, lin } from './kit.js'
let M = null
function materials() {
  return M ??= {
    paint: new THREE.MeshPhysicalMaterial({ color: lin('#e9e9e6'), metalness: .1, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }),
    glass: new THREE.MeshPhysicalMaterial({ color: lin('#0d1216'), metalness: .2, roughness: .04, clearcoat: 1 }),
    black: new THREE.MeshStandardMaterial({ color: lin('#141516'), roughness: .55 }), tire: new THREE.MeshStandardMaterial({ color: lin('#1b1c1e'), roughness: .9 }),
    rim: new THREE.MeshStandardMaterial({ color: lin('#777b80'), metalness: .85, roughness: .3 })
  }
}
function extrude(points, depth, bevel, m, parent) {
  const sh = new THREE.Shape(); sh.moveTo(...points[0]); sh.splineThru(points.slice(1).map(p => new THREE.Vector2(...p))); sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 4, curveSegments: 36, steps: 1 }); g.translate(0, 0, -depth / 2)
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o)
}
export function car(root, x, z, ry = 0) {
  const m = materials(), g = new THREE.Group(), b = new THREE.Group(), add = (geo, mt, px, py, pz) => { const o = new THREE.Mesh(geo, mt); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; b.add(o); return o }, bx = (w, h, d) => new THREE.BoxGeometry(w, h, d)
  extrude([[-2.3, .32], [-2.38, .55], [-2.36, .86], [-2.28, 1], [-1.6, 1.06], [.3, 1.08], [1.2, 1.05], [1.75, .98], [2.15, .86], [2.36, .7], [2.36, .48], [2.25, .32], [1.9, .3], [0, .3], [-1.9, .3]], 1.78, .07, m.paint, b)
  extrude([[-2.26, 1], [-1.95, 1.18], [-1.45, 1.42], [-.75, 1.6], [-.15, 1.63], [.35, 1.6], [.85, 1.38], [1.25, 1.07], [.3, 1.05], [-1.5, 1.03]], 1.42, .07, m.glass, b)
  add(bx(.22, .04, 1.6), m.paint, -2.24, 1.03, 0).rotation.z = .12; add(bx(4.3, .12, 1.94), m.black, 0, .34, 0)
  for (const s of [-1, 1]) { add(bx(.2, .11, .16), m.paint, 1.1, 1.08, s * 1.02); for (const h of [.45, -.75]) add(bx(.24, .018, .01), m.black, h, .93, s * .965); add(bx(.008, .55, .01), m.black, -.15, .68, s * .962) }
  add(bx(.03, .035, 1.55), mat('#f6f9ff', { emissive: '#eaf2ff', ei: .6, glow: 2.5 }), 2.31, .8, 0); add(bx(.03, .05, 1.6), mat('#5a0f12', { emissive: '#ff2a2a', ei: .35, glow: 1.8 }), -2.33, .9, 0)
  for (const wx of [-1.445, 1.445]) for (const s of [-1, 1]) {
    add(new THREE.TorusGeometry(.44, .045, 8, 24, Math.PI), m.black, wx, .37, s * .965)
    add(new THREE.CylinderGeometry(.37, .37, .26, 28), m.tire, wx, .37, s * .84).rotation.x = Math.PI / 2; add(new THREE.CylinderGeometry(.27, .27, .27, 28), m.black, wx, .37, s * .84).rotation.x = Math.PI / 2
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; add(bx(.045, .25, .02), m.rim, wx - Math.sin(a) * .13, .37 + Math.cos(a) * .13, s * .978).rotation.z = a }
  }
  b.rotation.y = -Math.PI / 2; g.add(b); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g)
}
