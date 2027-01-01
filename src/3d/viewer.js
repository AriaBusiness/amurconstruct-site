// One viewer for ready houses and the designer: exterior, structure, cutaway floor, room.
// Moving picture = plain rasterisation. Still picture = progressive accumulation of many
// slightly different frames (soft sun, sky occlusion, bounced interior light, clean edges).
import * as THREE from 'three'
import * as K from './kit.js'
import { plantAll, lawn, beds, dropNature } from './nature.js'
import { houseMaterial, floors, meshToGroup, walls } from './skins.js'
import { furnish } from './furnish.js'
import { buildPlot } from './plot.js'
import * as G from '#geometry'

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

const skyFrag = `
uniform sampler2D map;uniform float night,lift,studio;uniform vec3 paper;varying vec3 vDir;
void main(){vec3 r=normalize(vDir);
 float a=atan(r.x,-r.z)*.15915494,e=asin(clamp(r.y,-1.,1.));
 float x=1.-abs(2.*fract(.34+a)-1.);
 float up=.54*(1.-exp(-1.62*max(e,0.))),dn=.46*(1.-exp(-1.75*max(-e,0.)));
 vec2 t=vec2(.006+.988*x,1.-(.5535-up+dn));
 vec3 c=texture2D(map,t).rgb;
 c=mix(c,vec3(.27,.40,.60),smoothstep(.62,1.25,e));
 c=mix(c,vec3(.13,.16,.05),smoothstep(.7,1.3,-e));
 float l=dot(c,vec3(.3,.59,.11));
 c*=1.+lift*smoothstep(.55,1.,l);
 vec3 n=mix(vec3(l),c,.35)*vec3(.15,.185,.27)*(1.+1.3*smoothstep(-.02,.03,e));
 c=mix(c,n,night);
 c=mix(c,paper*(1.-.10*smoothstep(-.2,-1.2,e)),studio);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
const skyVert = 'varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}'

export function createViewer(host, o = {}) {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); if (o.label) canvas.setAttribute('aria-label', o.label)
  host.prepend(canvas)
  const phone = matchMedia('(max-width:820px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent)
  const weak = o.lite || phone || (navigator.hardwareConcurrency || 4) < 4 || (navigator.deviceMemory || 8) < 4
  const Q = { samples: o.samples ?? (weak ? 24 : 48), shadow: weak ? 1024 : 2048, dpr: Math.min(devicePixelRatio || 1, weak ? 1.5 : 1.75), pixels: o.lite ? 7e5 : weak ? 9e5 : 1.9e6, blades: weak ? 1400 : 6500 }
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep })
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false
  const floatOk = gl.extensions.has('EXT_color_buffer_float') && gl.extensions.has('EXT_float_blend')
  K.setLite(!!o.lite || phone)
  K.setup({ base: o.base, aniso: Math.min(8, gl.capabilities.getMaxAnisotropy()), onAsset: () => { gl.shadowMap.needsUpdate = true; stir(0) } })

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1.5, .08, 400)
  const sun = new THREE.DirectionalLight('#ffd9a8', 3.4), sky = new THREE.DirectionalLight('#cfe0ff', 1.6)
  for (const [l, s] of [[sun, Q.shadow], [sky, Q.shadow / 2]]) { l.castShadow = true; l.shadow.mapSize.set(s, s); l.shadow.bias = -.0004; l.shadow.normalBias = .035; scene.add(l, l.target) }
  const vpl = new THREE.PointLight('#fff', 0, 0, 1); vpl.castShadow = true; vpl.shadow.mapSize.set(256, 256); vpl.shadow.bias = -.004; vpl.shadow.normalBias = .02; vpl.shadow.camera.near = .05; vpl.shadow.camera.far = 14; vpl.visible = false; scene.add(vpl)
  const skyU = { map: { value: null }, night: { value: 0 }, lift: { value: 0 }, studio: { value: 0 }, paper: { value: new THREE.Color('#e8e5da') } }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false }))
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome)

  // Accumulation buffers
  let rt = null, sum = null, fast = null, busy = 0
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), quadScene = new THREE.Scene(); quad.frustumCulled = false; quadScene.add(quad)
  const addM = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(24.)),k);}', transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: false })
  const outM = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: addM.vertexShader, fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', depthTest: false, depthWrite: false })

  let env = null, envNight = null, envRoom = null, record = null, world = new THREE.Group(), stamp = 0, nightLights = [], evening = false, mode = 'outside', rig = {}, vplPlan = null, disposed = false, visible = true
  scene.add(world)
  const st = { yaw: 0, pitch: 0, zoom: 1, tyaw: 0, tpitch: 0, tzoom: 1, spin: false, look: 0, pan: V3() }
  let spots = {}, last = 0, sample = 0, raf = 0, drag = null, slow = 0, scale = 1, anim = null

  const forest = K.tex('forest', true); skyU.map.value = forest
  const ready = new Promise(ok => { const t = () => forest.image?.complete !== false && forest.image?.width ? ok() : setTimeout(t, 40); t() })
  function makeEnv(night, studio = 0) {
    const pm = new THREE.PMREMGenerator(gl), s = new THREE.Scene(), m = dome.material.clone(); m.uniforms = { ...THREE.UniformsUtils.clone(skyU), map: { value: forest }, night: { value: night }, lift: { value: night ? 0 : 5 }, studio: { value: studio }, paper: { value: new THREE.Color('#fff8ee') } }
    const d = new THREE.Mesh(dome.geometry, m); d.frustumCulled = false; s.add(d)
    const r = pm.fromScene(s, 0, .1, 10).texture; pm.dispose(); m.dispose(); return r
  }

  const SUN = V3(-.80, .74, .82).normalize(), MOON = V3(-.5, .8, .3).normalize()
  function lights() {
    const E = evening && mode !== 'inside' && mode !== 'frame', studio = mode === 'inside' || mode === 'frame', room = mode === 'room'
    skyU.night.value = E ? 1 : 0; skyU.studio.value = studio ? 1 : 0
    scene.environment = room || studio ? envRoom : E ? envNight : env
    scene.environmentIntensity = room ? (evening ? .13 : .36) : E ? 1.05 : .42
    sun.color.set(E ? '#a9b8dc' : room ? '#ffdcae' : '#ffe2bd'); sun.intensity = E ? .32 : room ? 5 : studio ? 2.5 : 3.5
    sky.color.set(E ? '#7b8cb4' : studio ? '#eef1f4' : '#d5e2f7'); sky.intensity = E ? .34 : room ? 0 : studio ? 1.9 : 1.75
    sky.visible = !room
    for (const l of nightLights) l.visible = E
    K.setNightMaterials(E || (room && evening)); ownGlass.forEach(m => { m.emissiveIntensity = E ? 1.5 : .92 })
    const r = rig.reach || 16, c = rig.centre || V3()
    for (const l of [sun, sky]) { const k = l.shadow.camera, q = l === sky ? r * 1.15 : r; k.left = k.bottom = -q; k.right = k.top = q; k.near = 1; k.far = 140; k.updateProjectionMatrix(); l.target.position.copy(c); l.target.updateMatrixWorld() }
    aim(E ? MOON : room && rig.sun ? rig.sun : SUN, V3(.22, 1, .42).normalize())
  }
  function aim(a, b) { sun.shadow.normalBias = mode === 'room' ? .012 : .035; sun.position.copy(sun.target.position).addScaledVector(a, 60); sky.position.copy(sky.target.position).addScaledVector(b, 60) }
  const baseSun = () => evening && mode === 'outside' ? MOON : mode === 'room' && rig.sun ? rig.sun : SUN

  function size() {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return false
    const dpr = Math.min(Q.dpr, Math.sqrt(Q.pixels / (w * h))) * scale, W = Math.round(w * dpr), H = Math.round(h * dpr)
    if (canvas.width !== W || canvas.height !== H) {
      gl.setPixelRatio(1); gl.setSize(W, H, false)
      rt?.dispose(); sum?.dispose(); fast?.dispose()
      fast = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: weak ? 2 : 4 })
      rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); sum = new THREE.WebGLRenderTarget(W, H, { type: floatOk ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
      sample = 0
    }
    return true
  }
  // --- Cameras -------------------------------------------------------------------------------
  function place(jx = 0, jy = 0) {
    const w = canvas.width, h = canvas.height, a = w / h, { yaw, pitch, zoom } = st, u = Math.sin(yaw), v = Math.cos(yaw), c = Math.cos(pitch), s = Math.sin(pitch)
    let eye, f, shift = 0
    camera.up.set(0, 1, 0)
    if (mode === 'room') {
      eye = rig.eye; f = Math.tan(clamp(68 / st.zoom, 28, 84) * Math.PI / 360) * (a < 1 ? 1.28 : 1)
      const d = V3(u * c, s, v * c); camera.position.copy(eye); camera.lookAt(eye.x + d.x, eye.y + d.y, eye.z + d.z)
    } else {
      if (rig.lens) {
        // Photo-matched camera: the first view repeats the cover picture, vertical lines stay vertical.
        const [start, R, F, ox, cy, level] = rig.lens, H = rig, delta = 1 - Math.cos(yaw - start), t = Math.min(1, delta * 3.5 + Math.abs(pitch) * 1.4)
        const sx = Math.sin(start), cx = Math.cos(start), pz = H.depth / 2 - .93, radius = R + pz * cx, ff = F * Math.min(w / 540, h / 360) * zoom
        const iz = Math.min(1, Math.abs(pitch) * 1.9), forward = radius + (ox * sx + 2.42) * t + iz * 2.2, side = (ox - pz * sx) * (1 - t) - H.width * .015 * t
        const framing = (cy - 180) * radius / F * (1 - iz), centre = level + (cy - 180) * radius / F
        eye = V3(u * c * forward + v * side + u * s * framing, centre + s * forward - c * framing, .93 + v * c * forward - u * side + v * s * framing)
        f = h / (2 * ff); shift = -framing / (forward * f)
      } else {
        const t = rig.target.clone().add(st.pan); f = Math.min(.36, .52 / a)
        const dist = Math.max(rig.fitW / a, rig.fitH) / f * .5 / zoom + rig.deep
        eye = V3(t.x + u * c * dist, t.y + s * dist, t.z + v * c * dist)
      }
      if (eye.y < .35) eye.y = .35
      const fwd = V3(-u * c, -s, -v * c); camera.position.copy(eye)
      camera.lookAt(eye.x + fwd.x, eye.y + fwd.y, eye.z + fwd.z)
    }
    camera.fov = Math.atan(f) * 360 / Math.PI; camera.aspect = a; camera.near = mode === 'room' ? .06 : .3; camera.updateProjectionMatrix()
    const e = camera.projectionMatrix.elements; e[9] -= shift; e[8] += jx * 2 / w; e[9] += jy * 2 / h
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld()
  }
  // --- Loop ----------------------------------------------------------------------------------
  function stir(hold = 140) { last = Math.max(last, performance.now() + hold); sample = 0; if (!raf && !disposed) raf = requestAnimationFrame(tick) }
  function blit(m, target) { quad.material = m; gl.setRenderTarget(target); const c = gl.autoClear; gl.autoClear = false; gl.render(quadScene, quadCam); gl.autoClear = c }
  let still = false, building = false // no frames while the next scene is half ready
  function tick(now) {
    raf = 0
    if (disposed || building || !record || !env || busy || !size()) return
    if (anim) { const t = clamp((now - anim.t0) / anim.ms, 0, 1), k = t * t * (3 - 2 * t); for (const q of ['yaw', 'pitch', 'zoom']) st[q] = st['t' + q] = anim.a[q] + (anim.b[q] - anim.a[q]) * k; st.pan.lerpVectors(anim.p, anim.q, k); last = now + 60; sample = 0; if (t >= 1) anim = null }
    if (st.spin) { st.tyaw += .0045; last = now + 60; sample = 0 }
    const d = Math.abs(st.tyaw - st.yaw) + Math.abs(st.tpitch - st.pitch) + Math.abs(st.tzoom - st.zoom)
    if (d > .0006) { st.yaw += (st.tyaw - st.yaw) * .28; st.pitch += (st.tpitch - st.pitch) * .28; st.zoom += (st.tzoom - st.zoom) * .28; last = Math.max(last, now + 90); sample = 0 }
    const moving = now < last
    if (moving) {
      if (still) { still = false; gl.shadowMap.needsUpdate = true }
      aim(baseSun(), V3(.22, 1, .42).normalize()); interiorLight(-1)
      place(); gl.setRenderTarget(fast); gl.render(scene, camera); outM.uniforms.t.value = fast.texture; blit(outM, null)
      const cost = performance.now() - now; slow = slow * .9 + cost * .1
      if (o.onMotion) o.onMotion(true)
    } else if (sample < Q.samples) {
      still = true
      const n = sample, burst = 1
      for (let b = 0; b < burst; b++) {
        const i = sample + 1, a = halton(i, 2), c = halton(i, 3), e = halton(i, 5), g = halton(i, 7)
        const base = baseSun(), side = V3().crossVectors(base, V3(0, 1, 0)).normalize(), up = V3().crossVectors(side, base), q = 6.283 * a, w = Math.sqrt(c) * (evening ? .06 : .022)
        const s = base.clone().addScaledVector(side, Math.cos(q) * w).addScaledVector(up, Math.sin(q) * w).normalize()
        const y = .06 + .94 * (i - .5 + (e - .5)) / Q.samples % 1, yy = clamp(((i * .618034) % 1) * .94 + .05, .05, 1), rr = Math.sqrt(1 - yy * yy), t = 6.283 * halton(i, 3)
        aim(s, V3(Math.cos(t) * rr, yy, Math.sin(t) * rr)); interiorLight(i)
        gl.shadowMap.needsUpdate = true
        place(e - .5, g - .5); gl.setRenderTarget(rt); gl.render(scene, camera)
        addM.uniforms.t.value = rt.texture; addM.uniforms.k.value = 1 / i
        blit(addM, sum); sample++
      }
      outM.uniforms.t.value = sum.texture; if (sample > 5 || n === 0 && Q.samples < 6) blit(outM, null)
      gl.setRenderTarget(null)
      if (sample >= Q.samples && o.onStill) o.onStill()
    }
    if (visible && (moving || sample < Q.samples || st.spin)) raf = requestAnimationFrame(tick)
  }
  // Interior: daylight from every window, the ceiling lamp and light bounced from floor and walls.
  function interiorLight(i) {
    if (mode !== 'room' || !vplPlan) { vpl.visible = false; return }
    vpl.visible = true
    const { windows, lamp, box: B } = vplPlan, dark = evening
    if (i < 0) { vpl.position.copy(lamp).setY(lamp.y - .35); vpl.color.set(dark ? '#ffd6a0' : '#fff2e0'); vpl.intensity = dark ? 7 : 7.5; if (still || vpl.userData.moved) { gl.shadowMap.needsUpdate = true; vpl.userData.moved = false } return }
    vpl.userData.moved = true
    const a = halton(i, 2), b = halton(i, 3), c = halton(i, 5), k = i % 10
    if (windows.length && k < (dark ? 1 : 5)) {
      const w = windows[(i * 7) % windows.length], out = .25 + c * 1.9
      vpl.position.set(w.x + w.nx * out + (w.nz ? (a - .5) * (w.w + out * 1.3) : 0), w.y + (b - .28) * (w.h + out), w.z + w.nz * out + (w.nx ? (a - .5) * (w.w + out * 1.3) : 0))
      vpl.color.set(dark ? '#5b78c0' : '#e9f1ff'); vpl.intensity = (dark ? 2 : 24) * Math.min(2.2, Math.sqrt(windows.length) * Math.sqrt(w.w * w.h) * .75)
    } else if (k < (dark ? 6 : 6)) {
      vpl.position.set(lamp.x + (a - .5) * .8, lamp.y - .12 - b * .1, lamp.z + (c - .5) * .8); vpl.color.set('#ffdfb4'); vpl.intensity = dark ? 13 : 7
    } else {
      const m = .32
      vpl.position.set(B.min.x + m + a * (B.max.x - B.min.x - 2 * m), k % 2 ? .3 + b * .5 : B.max.y - .3 - b * .7, B.min.z + m + c * (B.max.z - B.min.z - 2 * m)); vpl.color.set(dark ? '#e8a868' : k % 2 ? '#f0cfa4' : '#fff6e8'); vpl.intensity = dark ? 3.4 : 6
    }
  }
  // --- Scenes --------------------------------------------------------------------------------
  function groundPlane(reach, cz, dry, wide, eye = 0, vast = false) {
    const g = new THREE.CircleGeometry(vast ? 330 : Math.max(reach * 3.4, eye * 2.2), 72); g.rotateX(-Math.PI / 2); K.planarUV(g, 3.1)
    const m = new THREE.MeshStandardMaterial({ map: K.tex('turf', true), roughness: 1, transparent: true, envMapIntensity: .8 })
    // Seen from above, the lawn runs up to the treeline: flowers of the backdrop would look giant.
    const near = vast ? 150 : Math.max(reach * (wide ? 1.9 : 1.05), eye * 1.15), far = vast ? 310 : Math.max(reach * (wide ? 3.35 : 2.6), eye * 2.1)
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;float gh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <map_fragment>', `vec4 a1=texture2D(map,vMapUv),a2=texture2D(map,vMapUv.yx*.37+.31);float gr=gn(vP.xz*.16)*.55+gn(vP.xz*.62)*.3+gn(vP.xz*2.3)*.15;
vec3 t=mix(a1.rgb,a2.rgb,.4);float gl2=dot(t,vec3(.3,.59,.11));t=mix(vec3(gl2),t,${dry ? '.55' : '.86'});
t*=mix(vec3(1.7,1.12,1.5),vec3(3.1,1.62,1.9),gr)*${dry ? 'vec3(1.12,.92,.95)' : 'vec3(1.,1.,1.)'};diffuseColor.rgb=t;
float dd=length(vP.xz-vec2(0.,${cz.toFixed(2)}));diffuseColor.a=1.-smoothstep(${near.toFixed(1)},${far.toFixed(1)},dd+4.*gr);`)
    }
    m.customProgramCacheKey = () => 'turf' + near + far + cz + dry
    const o3 = K.mesh(g, m, world, false); o3.position.y = -.004; o3.renderOrder = -1; o3.userData.keep = true
    return o3
  }
  // Cells of the garden that are covered by paving, walls or furniture.
  function occupancy(groups, reach) {
    const n = Math.ceil(reach * 2 / .25), map = new Uint8Array(n * n), at = v => Math.floor((v + reach) / .25)
    const mark = (x0, x1, z0, z1) => { for (let i = Math.max(0, at(x0)); i <= Math.min(n - 1, at(x1)); i++) for (let j = Math.max(0, at(z0)); j <= Math.min(n - 1, at(z1)); j++) map[i * n + j] = 1 }
    for (const g of groups) g.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || m.userData.keep) return
      const p = m.geometry.attributes.position.array
      for (let i = 0; i < p.length; i += 9) if (Math.min(p[i + 1], p[i + 4], p[i + 7]) < .4) mark(Math.min(p[i], p[i + 3], p[i + 6]) - .04, Math.max(p[i], p[i + 3], p[i + 6]) + .04, Math.min(p[i + 2], p[i + 5], p[i + 8]) - .04, Math.max(p[i + 2], p[i + 5], p[i + 8]) + .04)
    })
    return (x, z) => { const i = at(x), j = at(z); return i >= 0 && j >= 0 && i < n && j < n && !map[i * n + j] }
  }
  // Shaders are prepared in the background, the previous picture stays on screen meanwhile.
  async function compile(alive) {
    if (!size()) return
    busy++; o.onBusy?.(true); place(); interiorLight(-1)
    // A few programs at a time: compiling all of them at once needs hundreds of megabytes.
    const one = new Map(), t0 = performance.now(), step = o.step || (weak ? 2 : 4)
    scene.traverseVisible(m => { if (m.isMesh) for (const q of [m.material].flat()) { const k = q.uuid + (m.isInstancedMesh ? 'i' : '') + (m.receiveShadow ? 's' : ''); if (!one.has(k)) one.set(k, m) } })
    const list = [...new Set(one.values())]
    try {
      for (let i = 0; i < list.length && alive() && performance.now() - t0 < 15000; i += step) {
        gl.setRenderTarget(rt); const wait = list.slice(i, i + step).map(m => gl.compileAsync(m, camera, scene)); gl.setRenderTarget(null)
        await Promise.race([Promise.all(wait), new Promise(r => setTimeout(r, 6000))])
      }
    } catch { /* the first frame compiles instead */ }
    busy--; if (!busy) o.onBusy?.(false)
    if (alive()) { mirrors(); gl.shadowMap.needsUpdate = true; stir(60) }
  }
  // Mirrors show the room itself: one small panorama taken from the middle of the room.
  let pano = null, blur = null
  // three.js never releases the blurred copy it makes of such a panorama, so the copy is made here.
  const mirrorLooks = new Set()
  function dropPano() { for (const m of mirrorLooks) { m.envMap = null; m.needsUpdate = true } mirrorLooks.clear(); pano?.dispose(); pano = null }
  function mirrors() {
    dropPano()
    if (mode !== 'room' || !vplPlan) return
    const glass = new Set(), hide = []
    world.traverse(m => { if (m.isMesh && m.material.userData.mirror) { glass.add(m.material); hide.push(m) } })
    if (!glass.size) return
    interiorLight(-1); gl.shadowMap.needsUpdate = true
    const cube = new THREE.WebGLCubeRenderTarget(weak ? 128 : 256, { type: THREE.HalfFloatType })
    const cam = new THREE.CubeCamera(.05, 400, cube); vplPlan.box.getCenter(cam.position); cam.position.y = 1.5
    for (const m of hide) m.visible = false
    cam.update(gl, scene); blur ??= new THREE.PMREMGenerator(gl); pano = blur.fromCubemap(cube.texture); cube.dispose(); gl.setRenderTarget(null)
    for (const m of hide) m.visible = true
    for (const m of glass) { mirrorLooks.add(m); m.envMap = pano.texture; m.envMapIntensity = 1; m.roughness = .02; m.metalness = 1; m.needsUpdate = true }
  }
  const ownGlass = []
  function clearWorld() { dropPano(); nightLights = []; for (const m of ownGlass) { m.emissiveMap?.dispose(); m.dispose() } ownGlass.length = 0; K.free(world); world = new THREE.Group(); scene.add(world); vplPlan = null }

  async function show(rec) {
    const my = ++stamp, alive = () => my === stamp && !disposed
    await ready
    if (!alive()) return
    if (!env) { env = makeEnv(0); envNight = makeEnv(1); envRoom = makeEnv(0, 1) }
    const h = rec.house, changedView = !record || record.mode !== rec.mode || record.house.id !== h.id || (rec.mode === 'room' && (rec.room !== record.room || rec.level !== record.level)) || (rec.mode === 'inside' && rec.level !== record.level)
    building = true; record = rec; mode = rec.mode; evening = !!rec.evening
    clearWorld()
    const ctx = { ...rec, h, base: o.base, K }
    if (mode === 'outside') await exterior(rec, ctx, alive)
    else if (mode === 'frame') frame(rec, ctx)
    else interior(rec, ctx, alive)
    if (!alive()) return
    building = false
    if (changedView || rec.reset) home(true)
    lights(); await compile(alive)
  }
  async function exterior(rec, ctx, alive) {
    const h = rec.house, custom = h.id === 'custom'
    if (rec.photo) ctx.photo = await new Promise(ok => new THREE.TextureLoader().load(rec.photo, t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; ok(t) }, undefined, () => ok(null)))
    if (!alive()) return
    const g = G.house({ ...h, scene: 'outside', rich: true })
    const body = meshToGroup(g, ctx, G.mat); world.add(body)
    body.traverse(m => { if (m.material?.userData.own && !ownGlass.includes(m.material)) ownGlass.push(m.material) })
    const inner = custom ? insideOut(rec, ctx, body) : []
    const W = h.width, D = h.depth, top = G.roofTop ? G.roofTop(g) : 7
    let plot = null
    if (rec.plot) { plot = new THREE.Group(); world.add(plot); const roofs = body.children.filter(m => /^(roof|chimney)\|/.test(m.name)), ray = new THREE.Raycaster()
      body.updateMatrixWorld(true)
      const probe = (x, z) => { ray.set(V3(x, 60, z), V3(0, -1, 0)); const t = ray.intersectObjects(roofs, false)[0]; if (!t || !/^roof/.test(t.object.name)) return null; const n = t.face.normal.clone(); if (n.y < 0) n.negate(); return { y: t.point.y, n } }
      const e = G.scheme(h, 0).rooms.find(q => q.code === 'e')
      nightLights = buildPlot(plot, rec.plot, { w: W, d: D, wallTop: .48 + 3.2 * (h.form === 'double' ? 2 : 1), probe, doorX: e ? e.x + e.w / 2 - W / 2 : 0, ...h }, { alive }) }
    K.bake(body); if (plot) { K.bake(plot); plot.userData.after(world) }; spots = plot?.userData.spots || {}
    const lightsIn = lampLights(h); nightLights = [...inner, ...lightsIn.slice(0, plot ? 1 : 3), ...nightLights].slice(0, 9); world.traverse(l => { if (l.isPointLight && !nightLights.includes(l)) l.visible = false })
    const R = plot?.userData.bounds, reach = R ? Math.max(R.left, R.right, R.front, R.back) + 3 : Math.max(W, D) * .75 + 9
    groundPlane(R ? reach : reach * 1.1, 0, rec.dry, !!R, h.lens && !custom ? h.lens[1] : 0, !!R)
    const free = occupancy(plot ? [body, plot] : [body], reach + 14)
    const far = h.lens && !custom ? h.lens[1] : 0, u0 = far ? Math.sin(h.lens[0]) : 0
    if (far) lawn(world, { count: Q.blades * 1.5, radius: 9, cx: u0 * (far - 10), cz: Math.cos(h.lens[0]) * (far - 10), free })
    lawn(world, { count: Q.blades * 1.6, radius: Math.min(15, W * .85 + 3), cz: D / 2 + 6.5, free, tint: rec.dry ? ['#6f7030', '#9a9446'] : undefined })
    lawn(world, { count: Q.blades * .7, radius: Math.min(reach, 24), cz: 0, free, tint: rec.dry ? ['#6f7030', '#9a9446'] : undefined })
    const props = g.props, pots = props.filter(p => p.type === 'potTree')
    const trees = pots.map((p, i) => ({ kind: 'pot', x: p.x, y: p.y, z: p.z, s: p.r / .3, ry: i * 1.7 }))
    beds(props.filter(p => p.type === 'bed' && free(p.x, p.z + 0)), world, alive, weak)
    K.scatter('outdoor_table_chair_set_01', props.filter(p => p.type === 'diningSet').map(p => ({ x: p.x, y: p.y, z: p.z })), world, alive)
    K.scatter('planter_box_01', props.filter(p => p.type === 'planter').map(p => ({ x: p.x, y: p.y, z: p.z })), world, alive)
    if (!custom) {
      const e = W / 2, b = -D / 2
      trees.push({ kind: 'oak', x: e + 7.6, z: b - 3.4, s: .95 }, { kind: 'olive', x: e + 4.2, z: D / 2 - .4, s: .95 }, { kind: 'oak', x: -e - 8, z: b - 5.5, s: 1.05 }, { kind: 'fruit', x: -e - 5.6, z: 1.5, s: 1.05 }, { kind: 'multi', x: -e - 4.4, z: b + .5, s: .85 }, { kind: 'fruit', x: 1.5, z: b - 6.5, s: 1.2 }, { kind: 'multi', x: e + 3.2, z: b - 1.5, s: .8 })
    }
    if (!custom && !rec.dry) {
      // Loose foreground planting on both sides of the entrance view, as on the project pictures.
      const r = K.rng(h.id.charCodeAt(1) * 31 + h.id.charCodeAt(3)), stones = [], tall = [], shrubs = [], low = [], a = h.lens?.[0] ?? .4, e = W / 2
      const cluster = (cx, cz, n) => { for (let i = 0; i < n; i++) { const x = cx + (r() - .5) * 4.4, z = cz + (r() - .5) * 2.4; if (!free(x, z)) continue; const k = r(); if (k < .2) stones.push({ x, y: -.06, z, s: 4 + r() * 5, ry: r() * 6 }); else if (k < .5) tall.push({ x, z, h: .55 + r() * .5, sx: 1.15, ry: r() * 6 }); else if (k < .68) shrubs.push({ x, z, h: .45 + r() * .35, ry: r() * 6 }); else low.push({ kind: r() > .45 ? 'lavender' : 'flowers', x, z, s: .5 + r() * .3 }) } }
      const u = Math.sin(a), n = premiumGarden(h) ? 20 : 12
      cluster(e * .82 + u * 5, D / 2 + 5.4, n); cluster(-e * .72 + u * 3.4, D / 2 + 6.6, n); cluster(e + 2.2, D / 2 - 1.5, n * .6); cluster(-e - 2.4, D / 2 + .6, n * .6)
      K.scatter('stone_01', stones, world, alive); K.scatterKinds('grass_medium_01', tall, world, alive); K.scatterKinds('shrub_03', shrubs, world, alive); plantAll(low, world)
    }
    plantAll(trees, world)
    rig = { width: W, depth: D, lens: h.lens && !custom ? h.lens : null, reach: Math.min(30, Math.max(reach, Math.max(W, D) * .8 + 6)), centre: V3(0, 2, 0), target: V3(0, Math.min(3.1, top * .4), .4), fitW: Math.max(W, D * .8) * 1.32 + 1.5, fitH: top * 1.35 + 2, deep: D * .35, home: custom ? R ? [.62, .19, .86] : [.62, .17, 1] : [h.lens?.[0] ?? .4, 0, 1], limit: [.02, 1.45], far: R ? Math.max(.24, 14 / reach) : .5, plot: R }
  }
  const premiumGarden = h => h.series === 'premium' || h.collection === 'premium' || h.width > 14
  // Designer houses show their real rooms behind the glass.
  function insideOut(rec, ctx, body) {
    const h = rec.house, H = 3.2, inner = []
    G.levelAreas(h).forEach((_, n) => {
      if (n && h.form === 'attic') return
      const lay = G.scheme(h, n), m = G.roomMesh({ ...h, layout: lay, scene: 'room', furniture: false, rich: true, package: rec.pack })
      const g = meshToGroup(m, { ...ctx, interior: true, skip: new Set(['glass', 'frame', 'baseRC']) }, G.mat)
      if (rec.pack !== 'shell') furnish(g, lay, { ...rec, light: true })
      const k = Math.min((h.width - .5) / lay.w, (h.depth - .5) / lay.d)
      g.scale.set(k, .985, k); g.position.set(0, .5 + n * H, 0); g.userData.inner = true
      K.bake(g); g.traverse(q => { if (q.isMesh) q.castShadow = false }); world.add(g)
      const l = new THREE.PointLight('#ffcf94', 26, Math.max(h.width, h.depth) * 1.1, 1.3); l.position.set(0, 2.9 + n * H, h.depth * .12); world.add(l); inner.push(l)
    })
    return inner
  }
  function lampLights(h) {
    const list = [], W = h.width, D = h.depth, e = h.entrance || [0, 2.5]
    for (const [x, y, z, i, r] of [[e[0], 2.7, D / 2 + 1.2, 9, 9], [-W * .3, 1.9, D / 2 + 1.8, 6, 9], [W * .3, 1.9, D / 2 + 1.8, 6, 9]]) { const l = new THREE.PointLight('#ffb765', i, r, 1.6); l.position.set(x, y, z); world.add(l); list.push(l) }
    return list
  }
  function frame(rec, ctx) {
    const g = G.house({ ...rec.house, scene: 'frame', garden: false }), body = meshToGroup(g, { ...ctx, frame: true }, G.mat)
    K.bake(body); world.add(body)
    const b = new THREE.Box3().setFromObject(body), s = b.getSize(V3()), c = b.getCenter(V3()); studioFloor(b.min.y - .01, Math.max(s.x, s.z))
    rig = { target: c.setY(c.y - .3), fitW: s.x * 1.18 + s.z * .4, fitH: s.y * 1.3 + 2 + s.z * .25, deep: s.z * .3, reach: Math.max(s.x, s.z) * .85 + 4, centre: V3(c.x, 2, c.z), home: [.66, .3, 1], limit: [.02, 1.5], far: .5 }
  }
  function studioFloor(y, r) {
    const m = new THREE.ShadowMaterial({ opacity: .2, color: '#3d3524' }), f = K.mesh(new THREE.CircleGeometry(r * 3, 48).rotateX(-Math.PI / 2), m, world, false); f.position.y = y
  }
  function interior(rec, ctx, alive) {
    const h = rec.house, lay = rec.layout, room = mode === 'room'
    const m = G.roomMesh({ ...h, layout: lay, scene: room ? 'room' : 'inside', room: rec.room, furniture: rec.furniture, rich: true, package: rec.pack })
    const g = meshToGroup(m, { ...ctx, interior: true }, G.mat); world.add(g)
    const bare = rec.pack === 'shell'
    const only = room ? rec.room : null
    if (!bare) furnish(g, lay, { ...rec, room: only, walk: room, alive, parent: world })
    // Above the stairs the visitor sees the walls and the ceiling of the next floor, not the sky.
    const well = room && (lay.rooms[only].code === 's' || lay.rooms[only].row === 2) && lay.rooms.find(r => r.code === 's')
    if (well && (lay.customShaft ? lay.level < (h.form === 'single' ? 0 : 1) : lay.checked && !lay.level)) {
      const y0 = (m.ceiling || 2.9) + .02, H2 = 2.75, wx = well.x + well.w / 2 - lay.w / 2, front2 = well.z ? well.z - (lay.mid || 0) : well.z, z0 = front2 - lay.d / 2, z1 = Math.min(lay.d, well.z + well.d + (well.z ? 0 : lay.mid || 0)) - lay.d / 2
      const look = bare ? '#a9a69e' : walls[h.opt?.wallTone ?? 1], wall2 = (w2, d2, x, z) => K.box(w2, H2, d2, look, x, y0, z, g, { rough: .93 })
      wall2(.08, z1 - z0, wx - well.w / 2, (z0 + z1) / 2); wall2(.08, z1 - z0, wx + well.w / 2, (z0 + z1) / 2); wall2(well.w, .08, wx, z0 - .02); wall2(well.w, .08, wx, z1 + .02)
      K.box(well.w + .1, .08, z1 - z0 + .1, '#f1ede4', wx, y0 + H2, (z0 + z1) / 2, g, { rough: .95 })
    }
    // Looking down from the upper floor: the walls and the floor of the storey below.
    const drop = room && well && (lay.customShaft ? (lay.level > (h.opt?.cellar ? -1 : 0) ? 3.2 : 0) : lay.checked && lay.level ? lay.stair.rise : 0)
    if (drop) {
      const look = bare ? '#a9a69e' : walls[h.opt?.wallTone ?? 1], x = well.x + well.w / 2 - lay.w / 2, z = well.z + well.d / 2 - lay.d / 2, part = (w2, y2, d2, look2, x2, y3, z2) => K.box(w2, y2, d2, look2, x2, y3, z2, g, { rough: .93 })
      for (const k of [-1, 1]) { part(.08, drop, well.d, look, x + k * well.w / 2, -drop, z); part(well.w, drop - (k > 0 ? .2 : 0), .08, look, x, -drop, z + k * (well.d / 2 + .02)) }
      part(well.w + .1, .06, well.d + .1, bare ? '@concrete#a9a7a1' : floors[h.opt?.floorTone ?? 0], x, -drop - .06, z)
    }
    K.bake(g); g.traverse(q2 => { if (q2.isMesh) { q2.material.shadowSide = room ? THREE.DoubleSide : null } })
    if (room) {
      const q = lay.rooms[rec.room], w = lay.w, d = lay.d, hall = q.row === 2, back = q.row === 0, clear = m.ceiling || 2.9
      const stair = q.code === 's' && (lay.checked || lay.customShaft)
      const eye = stair ? V3(q.x + q.w / 2 - w / 2 + (lay.customShaft ? 0 : rec.level ? .1 : -.56), 1.54, Math.min(q.d + .54, d - .4) - d / 2) : V3(q.x + q.w * (hall ? .1 : .5) - w / 2, 1.5, q.z + q.d * (hall ? .5 : back ? .87 : .13) - d / 2)
      let aimAt = hall ? Math.PI / 2 : q.row === 1 ? 0 : Math.PI
      // Start in a corner by the door and look across the furniture towards the window.
      if (!hall && q.code !== 's' && !bare && q.w > 1.7) {
        const A = (q.turn?.w ?? q.w) - .16, B = (q.turn?.d ?? q.d) - .16, R = A / 2, flip = q.flip ? -1 : 1, inner = q.x < .01 || q.outer < 0 ? 1 : q.x + q.w > w - .01 ? -1 : q.index % 2 ? 1 : -1, S = q.row ? -inner : inner, t = q.code === 'l' ? -1 : S
        const gap = { b: A > 3.6 && B >= 3 ? 1.15 : .7, o: .85, e: .6, w: R, t: R }[q.code] ?? .55
        const ex = q.code === 'l' ? flip * Math.min(R - .6, 6.4 - R) : -t * Math.max(0, R - gap), tx = q.code === 'l' ? flip * (-R + Math.min(1.7, A * .35)) : t * R * (q.code === 'b' || q.code === 'w' ? .35 : q.code === 'e' ? 0 : .62)
        const dx = tx - ex, turn = Math.min(.8, Math.atan2(Math.abs(dx), B * .74)), sign = q.row === 1 ? -1 : 1
        eye.x = q.x + q.w / 2 - w / 2 + sign * ex; aimAt -= Math.sign(dx) * turn
        if (q.turn) { const p = V3(ex, 1.5, B * .4).applyAxisAngle(V3(0, 1, 0), Math.PI + q.turn.angle); eye.set(q.turn.cx + p.x, 1.5, q.turn.cz - d / 2 + p.z); aimAt += q.turn.angle }
      }
      const box3 = new THREE.Box3(V3(q.x - w / 2, 0, q.z - d / 2), V3(q.x + q.w - w / 2, clear, q.z + q.d - d / 2))
      if (q.poly) for (const [x, z] of q.poly) box3.expandByPoint(V3(x - w / 2, 1, z - d / 2))
      const holes = []
      const side = q.row === 1 ? 1 : -1
      if (q.row !== 2) {
        const z = (q.row === 1 ? q.z + q.d : q.z) - d / 2
        if (q.openings) for (const [axis, span, b, t] of q.openings) holes.push({ x: axis - lay.left - w / 2, y: (b + t) / 2, z, w: span, h: t - b, nx: 0, nz: side })
        else if (q.span > .02) { const b = q.code === 'e' ? .2 : q.wide ? .08 : q.code === 'h' ? 1.4 : .75; holes.push({ x: q.x + q.w / 2 - w / 2, y: (b + 2.4) / 2, z, w: q.w * q.span, h: 2.4 - b, nx: 0, nz: side }) }
        for (const o2 of G.sideWindows && h.id === 'custom' ? G.sideWindows(lay, lay.d) : []) if (o2.room === q.index) holes.push({ x: (o2.side < 0 ? 0 : w) - w / 2, y: 1.6, z: o2.z - d / 2, w: o2.w, h: 1.6, nx: o2.side, nz: 0 })
        if (q.turn) { const [gx, gw, b, t] = q.turn.glass, [x, z2] = q.turn.at; holes.push({ x: x - lay.left - w / 2, y: (b + t) / 2, z: z2 + d / 2, w: gw, h: t - b, nx: Math.sin(q.turn.angle), nz: Math.cos(q.turn.angle) }) }
      }
      for (const [z, span, b, t] of q.side || []) holes.push({ x: w / 2, y: (b + Math.min(t, clear)) / 2, z: z - d / 2, w: span, h: Math.min(t, clear) - b, nx: 1, nz: 0 })
      if (hall) for (const x of [-1, 1]) holes.push({ x: x * (q.w / 2 - .6) + q.x + q.w / 2 - w / 2, y: 1.6, z: (q.z + q.d / 2) - d / 2, w: .5, h: 1, nx: 0, nz: .01 })
      vplPlan = { windows: holes, lamp: V3(q.x + q.w / 2 - w / 2, clear - .2, q.z + q.d / 2 - d / 2), box: box3 }
      const hole = holes[0], sun3 = V3(-.42, .52, side * .78).normalize()
      rig = { eye, home: [aimAt, drop && stair ? -.5 : stair || hall ? -.045 : -.13, 1], limit: [-1.2, 1.2], reach: Math.max(w, d) * .75 + 2, centre: V3(0, 1, 0), sun: hole ? sun3 : null, room: true }
    } else {
      const zs = (lay.outline || [[0, 0], [0, lay.d]]).map(p => p[1]), deep = Math.max(...zs) - Math.min(...zs), mid = (Math.max(...zs) + Math.min(...zs) - lay.d) / 2
      studioFloor(-.26, Math.max(lay.w, deep))
      rig = { target: V3(0, .3, mid), fitW: lay.w * 1.12 + 1, fitH: deep * .98 + 1.6, deep: deep * .28, reach: Math.max(lay.w, deep) * .72 + 2, centre: V3(), home: [.34, .98, 1], limit: [.2, 1.52], far: .6 }
    }
  }
  // --- Controls ------------------------------------------------------------------------------
  const go = (yaw, pitch, zoom = 1, ms = 700, pan = V3()) => { const near = st.yaw + Math.atan2(Math.sin(yaw - st.yaw), Math.cos(yaw - st.yaw)); anim = { t0: performance.now(), ms, a: { yaw: st.yaw, pitch: st.pitch, zoom: st.zoom }, b: { yaw: near, pitch, zoom }, p: st.pan.clone(), q: pan }; stir() }
  function home(now) { const [a, b, c] = rig.home; if (now) { st.yaw = st.tyaw = a; st.pitch = st.tpitch = b; st.zoom = st.tzoom = c; st.pan.set(0, 0, 0); anim = null; stir() } else go(a, b, c) }
  const zoomBy = k => { anim = null; st.tzoom = clamp(st.tzoom * k, mode === 'room' ? .8 : rig.far ?? .6, mode === 'room' ? 2.4 : 3.2); stir() }
  const pts = new Map(); let pinch = 0
  const down = e => { if (e.button) return; pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); st.spin = false; anim = null; o.onTouch?.() }
  const move = e => {
    if (!pts.has(e.pointerId)) return
    pts.set(e.pointerId, [e.clientX, e.clientY])
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 4) zoomBy(d / pinch); pinch = d; drag = null; return }
    if (!drag) return
    const k = mode === 'room' ? -.0042 : .0062, dx = e.clientX - drag[0], dy = e.clientY - drag[1]
    st.tyaw -= dx * k; st.tpitch = clamp(st.tpitch + dy * (mode === 'room' ? .0036 : .0052), rig.limit[0], rig.limit[1]); drag = [e.clientX, e.clientY]; stir()
  }
  const up = e => { pts.delete(e.pointerId); drag = null; pinch = 0 }
  const wheel = e => { if (o.wheel === 'ctrl' && !e.ctrlKey && !document.fullscreenElement) return; e.preventDefault(); zoomBy(Math.exp(-e.deltaY * .0011)) }
  const key = e => {
    const m = { ArrowLeft: [-.14, 0], ArrowRight: [.14, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]
    if (m) { const s = mode === 'room' ? -1 : 1; st.tyaw += m[0] * s; st.tpitch = clamp(st.tpitch + m[1], rig.limit[0], rig.limit[1]) } else if (e.key === '+' || e.key === '=') zoomBy(1.15); else if (e.key === '-') zoomBy(1 / 1.15); else if (e.key === 'Home') home(); else return
    e.preventDefault(); stir(); o.onTouch?.()
  }
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move)
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, up)
  canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('keydown', key)
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); o.onLost?.() })
  const ro = new ResizeObserver(() => stir(80)); ro.observe(host)
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) stir(0) }); io.observe(host)

  return {
    show, home: () => home(false), zoom: zoomBy,
    evening(v) { evening = !!v; if (record) record.evening = evening; lights(); const my = stamp; return compile(() => my === stamp && !disposed) },
    spin(v) { st.spin = v; stir() }, get spinning() { return st.spin },
    view(name) { st.spin = false; ({ front: () => go(0, .05, .95), top: () => go(st.yaw, 1.4, .8), back: () => go(Math.PI, .12, .95), left: () => go(-Math.PI / 2, .1, .95), right: () => go(Math.PI / 2, .1, .95), yard: () => go(.7, .62, Math.max(rig.far ?? .5, .42)) })[name]?.() },
    // Turn towards a garden object and step back enough to see it.
    focus(name) { const p = spots[name]; if (!p || mode !== 'outside') return false; const d = Math.hypot(p[0], p[1]); if (p[4]) { go(p[2], p[3], p[4], 900, V3(p[0], p[5] || 0, p[1])); return true } go(p[2] ?? Math.atan2(p[0], p[1]) + .42, p[3] ?? .4, clamp(1.02 - d * .022, rig.far ?? .3, .95), 900, V3(p[0] * .62, 0, p[1] * .62)); return true },
    snapshot(type = 'image/jpeg', q = .9) { if (sample > 5) blit(outM, null); else { place(); gl.setRenderTarget(fast); gl.render(scene, camera); outM.uniforms.t.value = fast.texture; blit(outM, null) } return canvas.toDataURL(type, q) },
    get info() { return { triangles: gl.info.render.triangles, calls: gl.info.render.calls, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, sample, samples: Q.samples, mode, w: canvas.width, h: canvas.height, floatOk, pose: [st.yaw, st.pitch, st.zoom] } },
    pose(y, p, z) { st.yaw = st.tyaw = y; st.pitch = st.tpitch = p; st.zoom = st.tzoom = z; stir() },
    dispose() {
      disposed = true; stamp++; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); K.free(world); fast?.dispose(); dropNature(); K.dropAll()
      rt?.dispose(); sum?.dispose(); dropPano(); blur?.dispose(); env?.dispose(); envNight?.dispose(); envRoom?.dispose(); dome.geometry.dispose(); dome.material.dispose(); addM.dispose(); outM.dispose(); gl.dispose(); gl.forceContextLoss(); canvas.remove()
    }
  }
}
