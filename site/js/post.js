// The camera: the scene is drawn in high dynamic range, then gets corner shading (ambient occlusion), glow from bright things, a film tone curve and a light grade.
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); qs.add(quad); quad.frustumCulled = false;
const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const T = () => ({ value: null });
const RT = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
export const P = { exposure: { value: 1.14 }, night: { value: 0 }, warm: { value: new THREE.Color(1, 1, 1) }, sun: { value: new THREE.Vector3() }, on: true, ao: true };
let main, ao, aob, B, ready = false, sz = new THREE.Vector2();
const aoM = M(`varying vec2 v; uniform sampler2D tD; uniform mat4 pi, pj; uniform vec2 px; uniform float t;
  vec3 vp(vec2 u){ float d = texture2D(tD, u).x; vec4 q = pi * vec4(u * 2. - 1., d * 2. - 1., 1.); return q.xyz / q.w; }
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  void main(){ float d0 = texture2D(tD, v).x; if (d0 > .99999) { gl_FragColor = vec4(1.); return; } vec3 p = vp(v);
    vec3 r1 = vp(v + vec2(px.x, 0.)) - p, r2 = p - vp(v - vec2(px.x, 0.)), u1 = vp(v + vec2(0., px.y)) - p, u2 = p - vp(v - vec2(0., px.y));
    vec3 n = normalize(cross(abs(r1.z) < abs(r2.z) ? r1 : r2, abs(u1.z) < abs(u2.z) ? u1 : u2)); float a0 = ign(gl_FragCoord.xy) * 6.2832, o = 0.; float dist = -p.z;
    for (int s = 0; s < 2; s++) { float R = s == 0 ? .55 : 2.6; float rr = clamp(R * pj[1][1] * .5 / dist, px.y * 2., .22);
      for (int i = 0; i < 7; i++) { float f = (float(i) + .5) / 7., a = a0 + float(i) * 2.3999 + float(s) * 1.1; vec2 u = v + vec2(cos(a) * px.x / px.y, sin(a)) * rr * sqrt(f); vec3 q = vp(u) - p; float l = length(q); o += max(0., dot(q, n) / (l + .001) - .12) * smoothstep(R * 1.6, R * .3, l) * (s == 0 ? .55 : .6); } }
    float k = clamp(1. - o / 7. * 1.55, 0., 1.); gl_FragColor = vec4(mix(k, 1., smoothstep(90., 220., dist)), dist, 0., 1.); }`, { tD: T(), pi: { value: new THREE.Matrix4() }, pj: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, t: { value: 0 } });
const aobM = M(`varying vec2 v; uniform sampler2D tA; uniform vec2 px; void main(){ vec4 c = texture2D(tA, v); float s = 0., w = 0.; for (int i = -2; i <= 1; i++) for (int j = -2; j <= 1; j++) { vec4 q = texture2D(tA, v + (vec2(i, j) + .5) * px); float k = 1. / (1. + abs(q.y - c.y) * 6. / (1. + c.y * .08)); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`, { tA: T(), px: { value: new THREE.Vector2() } });
const brM = M(`varying vec2 v; uniform sampler2D tC; uniform vec2 px; uniform float th; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += min(texture2D(tC, v + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb, vec3(12.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th * 1.8, l), 1.); }`, { tC: T(), px: { value: new THREE.Vector2() }, th: { value: 1.1 } });
const dnM = M(`varying vec2 v; uniform sampler2D tC; uniform vec2 px; void main(){ vec3 c = texture2D(tC, v).rgb * 4.; for (int i = 0; i < 4; i++) c += texture2D(tC, v + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb; gl_FragColor = vec4(c / 8., 1.); }`, { tC: T(), px: { value: new THREE.Vector2() } });
const upM = M(`varying vec2 v; uniform sampler2D tC, tP; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += texture2D(tC, v + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb; gl_FragColor = vec4(c * .25 * .85 + texture2D(tP, v).rgb, 1.); }`, { tC: T(), tP: T(), px: { value: new THREE.Vector2() } });
const outM = M(`varying vec2 v; uniform sampler2D tC, tA, tB; uniform float ex, night, t, useAO; uniform vec2 px;
  vec3 film(vec3 x){ // Hable-like shoulder with an open toe
    const float a = .22, b = .30, c = .10, d = .20, e = .01, f = .30; vec3 y = ((x * (a * x + c * b) + d * e) / (x * (a * x + b) + d * f)) - e / f; const float W = 6.5; float w = ((W * (a * W + c * b) + d * e) / (W * (a * W + b) + d * f)) - e / f; return y / w; }
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
  void main(){ vec3 c = texture2D(tC, v).rgb; float o = mix(1., texture2D(tA, v).x, useAO); c *= mix(vec3(o), vec3(1.), .12 * (1. - o)) ; c += texture2D(tB, v).rgb * mix(.05, .13, night);
    c *= ex; c = film(c * 2.1); c = pow(max(c, 0.), vec3(1. / 2.2));
    float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, mix(.84, .92, night)); c = mix(c, c * c * (3. - 2. * c), .28); // a little less colour, a little more contrast
    c += mix(vec3(-.004, .004, .012), vec3(.014, .006, -.012), smoothstep(.15, .75, l)) * (1. - night * .5); // cool shadows, warm light
    vec2 q = v - .5; c *= 1. - dot(q, q) * .28; c += (h(gl_FragCoord.xy) - .5) * .014; gl_FragColor = vec4(c, 1.); }`, { tC: T(), tA: T(), tB: T(), ex: P.exposure, night: P.night, t: { value: 0 }, useAO: { value: 1 }, px: { value: new THREE.Vector2() } });
function setup(r, samples) {
  main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  ao = RT({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); aob = RT(); B = [0, 1, 2, 3, 4].map(() => RT()); B.up = [0, 1, 2, 3].map(() => RT()); ready = true;
}
const pass = (r, m, to) => { quad.material = m; r.setRenderTarget(to); r.render(qs, cam); };
export function render(r, scene, camera, samples) {
  if (!P.on) return r.render(scene, camera); if (!ready) setup(r, samples); if (main.samples !== samples) { main.dispose(); main.samples = samples; }
  r.getDrawingBufferSize(sz); const w = sz.x, h = sz.y; if (main.width !== w || main.height !== h) { main.setSize(w, h); const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1); ao.setSize(hw, hh); aob.setSize(hw, hh); B.forEach((b, i) => b.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))); B.up.forEach((b, i) => b.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))); }
  r.setRenderTarget(main); r.render(scene, camera); const sa = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
  if (P.ao) { aoM.uniforms.tD.value = main.depthTexture; aoM.uniforms.pi.value.copy(camera.projectionMatrixInverse); aoM.uniforms.pj.value.copy(camera.projectionMatrix); aoM.uniforms.px.value.set(1 / ao.width, 1 / ao.height); pass(r, aoM, ao); aobM.uniforms.tA.value = ao.texture; aobM.uniforms.px.value.set(1 / ao.width, 1 / ao.height); pass(r, aobM, aob); }
  brM.uniforms.tC.value = main.texture; brM.uniforms.px.value.set(1 / w, 1 / h); brM.uniforms.th.value = P.night.value > .5 ? .75 : 1.5; pass(r, brM, B[0]);
  for (let i = 1; i < 5; i++) { dnM.uniforms.tC.value = B[i - 1].texture; dnM.uniforms.px.value.set(1 / B[i - 1].width, 1 / B[i - 1].height); pass(r, dnM, B[i]); }
  let last = B[4]; for (let i = 3; i >= 0; i--) { upM.uniforms.tC.value = last.texture; upM.uniforms.tP.value = B[i].texture; upM.uniforms.px.value.set(1 / last.width, 1 / last.height); pass(r, upM, B.up[i]); last = B.up[i]; }
  const u = outM.uniforms; u.tC.value = main.texture; u.tA.value = aob.texture; u.tB.value = last.texture; u.useAO.value = P.ao ? 1 : 0; u.t.value = performance.now() % 1000; pass(r, outM, null); r.shadowMap.autoUpdate = sa;
}
// ---------- what shiny things mirror: the sky of the moment over a dark street
let pm, envRT, envKey = ''; const es = new THREE.Scene(), eM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { hz: { value: new THREE.Color() }, zn: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, sd: { value: new THREE.Vector3() }, k: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 hz, zn, sc, sd; uniform float k; void main(){ vec3 n = normalize(d); float a = atan(n.z, n.x), roof = .22 + .10 * step(.5, fract(a * 2.3)) + .05 * step(.6, fract(a * 5.1)); vec3 s = mix(hz, zn, smoothstep(0., .7, n.y)) * 1.15; vec3 b = hz * vec3(.34, .29, .24) * (.7 + .5 * step(.45, fract(a * 9.)) * step(.4, fract(n.y * 22.))); vec3 c = n.y > roof ? s : n.y > 0. ? b : hz * vec3(.17, .17, .18); c += sc * pow(max(dot(n, sd), 0.), 180.) * 14. * k; gl_FragColor = vec4(c, 1.); }` }); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), eM));
export function env(r, scene, U, key) { if (key === envKey) return; envKey = key; pm = pm || new THREE.PMREMGenerator(r); eM.uniforms.hz.value.copy(U.hz.value); eM.uniforms.zn.value.copy(U.zn.value); eM.uniforms.sc.value.copy(U.sunC.value); eM.uniforms.sd.value.copy(U.sunD.value); eM.uniforms.k.value = U.day.value; const n = pm.fromScene(es, .01); if (envRT) envRT.dispose(); envRT = n; scene.environment = n.texture; }
