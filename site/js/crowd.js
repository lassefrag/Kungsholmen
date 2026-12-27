// People further away: the same persons as up close, boiled down to about 550 triangles in seven frozen poses (four steps of a walk, standing, sitting, cycling)
import * as THREE from 'three';
export async function initCrowd(scene, base, cap = 48) {
  let J; try { J = await (await fetch(base + 'far.json')).json(); } catch (e) { return null; }
  const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), M = new Map(), figs = [...new Set(J.map(q => q.f))], all = [];
  for (const q of J) { const V = new Int16Array(raw(q.v)), C = new Uint8Array(raw(q.c)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(V, v => v / 1000), 3)); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(C, lin), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw(q.t)), 1)); g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.userData.live = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); M.set(figs.indexOf(q.f) + q.p, m); all.push(m); }
  const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  return { n: figs.length, begin() { for (const m of all) m.count = 0; }, add(x, y, z, rot, fig, pose) { const m = M.get((fig % figs.length) + pose); if (!m || m.count >= cap) return; m.setMatrixAt(m.count++, X.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, rot), S)); }, end() { for (const m of all) if (m.count) m.instanceMatrix.needsUpdate = true; } };
}
