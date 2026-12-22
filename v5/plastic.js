// How the things of the 51st year look: the same lacquer as the blocks of the "50", in the same room and under the same sun
// (see stage.js), so that both are one picture. What is added here: the soft dark where things come close to each other, the
// golden light of the shooting star on what it passes, and a glint that runs over the number.
import * as THREE from 'three';

export const world = {
  uStar: { value: new THREE.Vector4(0, -99, 0, 0) },   // the shooting star: where it is, and how bright
  uStarC: { value: new THREE.Color('#ffb52e') },
  uGlint: { value: new THREE.Vector3(-99, 1, 0) },     // the glint: where, how wide, how strong
};
export const ink = h => new THREE.Color(h);

// the sun, the light from the other side and the sky: as over the "50", only turned towards what stands upright here
export function daylight(scene, { map = 2048, wide = 4.7, at = [0, 1.1, 0.4] } = {}) {
  const sun = new THREE.DirectionalLight(0xffffff, 2.4), fill = new THREE.DirectionalLight(0xeef4ff, 0.95), front = new THREE.DirectionalLight(0xffffff, 0.55), t = new THREE.Vector3(...at);
  sun.position.set(-0.52, 0.72, 0.62).normalize().multiplyScalar(18).add(t); fill.position.set(0.62, 0.30, 0.72).normalize().multiplyScalar(18).add(t); front.position.set(-0.1, 0.25, 1).normalize().multiplyScalar(18).add(t); for (const l of [sun, fill, front]) l.target.position.copy(t);
  sun.castShadow = true; sun.shadow.mapSize.set(map, map); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.012; Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 4, far: 34 });
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3ec, 0.6), sun, sun.target, fill, fill.target, front, front.target); return { sun, fill, front };
}

// ---- the paint. color: its colour (times the colours of the points, if vertex). hollow: the dark given with the points lies on the
// colour itself, as inside the blocks of the "50"; otherwise it only takes away the light of the room. draw: GLSL that may change
// col, rough, shade and glow from q (the place on the thing itself) and nq (which way it looks there). bevel: a box ([middle],
// [half sizes], width) whose edges, sharp in the drawing, are to catch the light as the fine round ones of a real block do. room:
// { map, power, turn } the room that is mirrored in it, if it is to be turned another way than for the rest
export function plastic({ color = '#ffffff', rough = 0.36, spec = 1, coat = 0.6, coatRough = 0.22, metal = 0, vertex = false, hollow = false, bevel, draw, side, room, uniforms = {} } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, specularIntensity: spec, vertexColors: vertex, side: side ?? THREE.FrontSide, clearcoat: coat, clearcoatRoughness: coatRough }); if (room) { m.envMap = room.map; m.envMapIntensity = room.power; m.envMapRotation.set(...room.turn); }
  const own = { ...world, ...uniforms, ...(bevel ? { uBoxA: { value: new THREE.Vector4(...bevel[0], bevel[2]) }, uBoxB: { value: new THREE.Vector3(...bevel[1]) } } : {}) }; m.userData.own = own;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float ao; varying float vDeep; varying vec3 vOwn, vOwnN, vAtW;${bevel ? ' varying mat3 vTurn;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vDeep = ao; vOwn = position; vOwnN = normal;${bevel ? ' vTurn = normalMatrix;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        w = instanceMatrix * w;
      #endif
      vAtW = (modelMatrix * w).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vDeep; varying vec3 vOwn, vOwnN, vAtW; uniform vec3 uStarC, uGlint; uniform vec4 uStar;
      vec3 gGlow = vec3(0.0); float gRough = 0.0, gShade = 1.0;${bevel ? ' uniform vec4 uBoxA; uniform vec3 uBoxB; varying mat3 vTurn;' : ''}
      float cover(float d) { float w = max(fwidth(d), 1e-5); return clamp(0.5 - d / w, 0.0, 1.0); }
      ${draw?.head || ''}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vOwn, nq = normalize(vOwnN), col = diffuseColor.rgb, glow = vec3(0.0); float rough = ${rough.toFixed(3)}, shade = 1.0; { ${draw?.main || ''} }
      diffuseColor.rgb = col${hollow ? ' * vDeep' : ''}; gGlow = glow; gRough = rough; gShade = shade; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      ${bevel ? '{ vec3 a = (vOwn - uBoxA.xyz) / uBoxB, b = clamp((abs(a) - 1.0) * uBoxB / uBoxA.w + 1.0, 0.0, 1.0), k = b * b * sign(a), n1 = normalize(vOwnN); if (dot(n1, k) > 0.8) normal = normalize(vTurn * normalize(n1 + 0.72 * (k - n1 * dot(n1, k)))); }' : ''}`).replace('#include <clearcoat_normal_fragment_begin>', `#ifdef USE_CLEARCOAT
        vec3 clearcoatNormal = normal;
      #endif`).replace('#include <aomap_fragment>', hollow ? '' : `
      { // (in the dark of a corner a colour does not go grey: it gets deeper, as if lit by itself)
        float o = pow(vDeep, 1.4); vec3 al = diffuseColor.rgb, many = max(vec3(o), ((o * (2.0404 * al - 0.3324) + (-4.7951 * al + 0.6417)) * o + (2.7552 * al + 0.6903)) * o);
        reflectedLight.indirectDiffuse *= many * gShade; reflectedLight.indirectSpecular *= mix(1.0, o, 0.8) * gShade; reflectedLight.directDiffuse *= mix(1.0, o, 0.55) * gShade;
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= mix(1.0, o, 0.8) * gShade;
        #endif
      }`).replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', `vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular; totalEmissiveRadiance += gGlow;
      if (uStar.w > 0.001) { vec3 v = uStar.xyz - vAtW; float d = dot(v, v), k = uStar.w * clamp(0.25 + 0.75 * dot(inverseTransformDirection(normal, viewMatrix), v * inversesqrt(d + 1e-4)), 0.0, 1.0) / (0.45 + d); totalDiffuse *= mix(vec3(1.0), vec3(1.0, 0.87, 0.55), min(0.7, 0.8 * k)); totalEmissiveRadiance += uStarC * (0.03 + 0.97 * diffuseColor.rgb) * 0.7 * k * gShade; }`);
  };
  m.customProgramCacheKey = () => JSON.stringify([draw?.head, draw?.main, rough, hollow, !!bevel]); return m;
}
// every shape needs to know how deep in the dark each of its points lies (1: not at all)
export function open(g, f) { const n = g.attributes.position.count, a = new Float32Array(n).fill(1); if (f) for (let i = 0; i < n; i++) a[i] = f(i); g.setAttribute('ao', new THREE.BufferAttribute(a, 1)); return g; }

// ---- what is white and flat, like the floor under the "50": paper that takes a light shadow and nothing else. draw: GLSL that may
// change c (its colour) from w (the place in the world) and n (which way it looks)
export const paper = (main = '', { shade = 0.12, uniforms = {}, head = '', ...o } = {}) => new THREE.ShaderMaterial({ lights: true, toneMapped: false, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...world, ...uniforms }, ...o, vertexShader: `
    #include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 w, n;
    void main() {
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      #include <worldpos_vertex>
      #include <shadowmap_vertex>
      w = (modelMatrix * vec4(position, 1.0)).xyz; n = normalize(mat3(modelMatrix) * normal);
    }`, fragmentShader: `
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform vec4 uStar; varying vec3 w, n; ${head}
    void main() { vec3 c = vec3(1.0); ${main}
      // (the shooting star lays a golden light on it as it passes)
      if (uStar.w > 0.001) { vec3 v = uStar.xyz - w; float d = dot(v, v); c *= mix(vec3(1.0), vec3(1.0, 0.93, 0.68), min(0.8, 1.1 * uStar.w * clamp(dot(n, v) * inversesqrt(d), 0.0, 1.0) / (0.45 + d))); }
      gl_FragColor = vec4(c * mix(vec3(1.0), vec3(${(1 - 1.25 * shade).toFixed(3)}, ${(1 - 1.1 * shade).toFixed(3)}, ${(1 - 0.9 * shade).toFixed(3)}), 1.0 - getShadowMask()), 1.0);
    }` });
