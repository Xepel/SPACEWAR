import * as THREE from 'three';
import { EffectComposer }  from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass }      from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass }      from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOSSES, SHIPS, UPGRADES, upCost, TOTAL_LEVELS, isBossLevel, bossOf, levelRules, bossHP, STR } from './data.js';

const $ = id => document.getElementById(id);
const rand = THREE.MathUtils.randFloat;
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;

/* ============================================================
   SAVE (in-memory; export / import via save code)
   ============================================================ */
const LIFE_MAX = 5, LIFE_MS = 10 * 60 * 1000;
const SAVE = {
  v:1, coins:300, gold:5, lives:LIFE_MAX, lifeT:Date.now(), unlocked:1,
  owned:['player'], sel:'player', up:{ hull:0, power:0, magnet:0, coin:0 },
  lang:'hi', snd:1, view:'tpp', items:{ shield:2, heal:2, magnet:1, rapid:1 }, boosts:{ shield:0, wpn:0 },
};
const T = k => { const v = STR[SAVE.lang][k]; return v === undefined ? STR.en[k] : v; };
const fmt = n => Math.floor(n).toLocaleString('en-IN');
const shipDef = k => SHIPS.find(s => s.key === k) || SHIPS[0];
function stats() {
  const sh = shipDef(SAVE.sel);
  return { maxHp: sh.hp + SAVE.up.hull * 8, dmg: sh.dmg * 2.4 * (1 + .15 * SAVE.up.power), speed: sh.speed, fire: sh.fire,
    magnet: 9 + 2 * SAVE.up.magnet, coinMul: 1 + .1 * SAVE.up.coin, trail: sh.trail };
}

/* ============================================================
   RENDERER / SCENE / CAMERA
   ============================================================ */
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);
{ const v = document.createElement("div"); v.id = "vignette"; renderer.domElement.after(v); }

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05060f, 0.0018);
const camera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight, 0.1, 4000);
camera.position.set(0, 7, 20);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
pmrem.dispose();
scene.add(new THREE.HemisphereLight(0x88aaff, 0x080810, 0.55));
const keyLight = new THREE.DirectionalLight(0xcfe0ff, 2.4); keyLight.position.set(8,12,10); scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0xff3d6e, 2.0); rimLight.position.set(-12,-5,-10); scene.add(rimLight);

/* ---------- background ---------- */
const stars = (() => {
  const N = 9000, pos = new Float32Array(N*3), col = new Float32Array(N*3), c = new THREE.Color();
  for (let i=0;i<N;i++){
    const r = 400 + Math.random()*900, th = Math.random()*TAU, ph = Math.acos(2*Math.random()-1);
    pos[i*3] = r*Math.sin(ph)*Math.cos(th); pos[i*3+1] = r*Math.cos(ph)*0.7; pos[i*3+2] = r*Math.sin(ph)*Math.sin(th);
    c.setHSL(0.55+Math.random()*0.16, 0.45, 0.55+Math.random()*0.45);
    col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.BufferAttribute(col,3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size:3, vertexColors:true, transparent:true, opacity:.95,
    depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
  p.frustumCulled = false; scene.add(p); return p;
})();
function radialTex(stops) {
  const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const ctx = cv.getContext('2d'), g = ctx.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  stops.forEach(([o,c]) => g.addColorStop(o,c));
  ctx.fillStyle = g; ctx.fillRect(0,0,s,s);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const softTex = radialTex([[0,'rgba(255,255,255,1)'],[0.35,'rgba(255,255,255,.4)'],[1,'rgba(255,255,255,0)']]);
stars.material.map = softTex;
const flareTex = radialTex([[0,'rgba(255,255,255,1)'],[0.12,'rgba(255,255,255,.85)'],[0.4,'rgba(255,255,255,.18)'],[1,'rgba(255,255,255,0)']]);

const nebulas = [];
[[-500,180,-1100,1600,.12],[560,-220,-1300,1800,.10],[0,340,-1400,1400,.08]].forEach(([x,y,z,s,o]) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:softTex, color:0xffffff, transparent:true, opacity:o,
    blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  sp.position.set(x,y,z); sp.scale.set(s,s,1); scene.add(sp); nebulas.push(sp);
});
const planetTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  for (let y=0;y<256;y++){
    const v = 0.55 + 0.25*Math.sin(y*0.09) + 0.12*Math.sin(y*0.31+1.3) + 0.08*Math.random();
    const l = Math.floor(255*Math.min(1,v)); ctx.fillStyle = `rgb(${l},${l},${l})`; ctx.fillRect(0,y,512,1);
  }
  for (let i=0;i<220;i++){ ctx.fillStyle = `rgba(255,255,255,${Math.random()*0.12})`;
    ctx.beginPath(); ctx.ellipse(Math.random()*512, Math.random()*256, 10+Math.random()*60, 2+Math.random()*6, 0, 0, TAU); ctx.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const planet = new THREE.Mesh(new THREE.SphereGeometry(130, 48, 32),
  new THREE.MeshStandardMaterial({ map:planetTex, color:0x3d7bd9, roughness:0.9, metalness:0, fog:false }));
planet.position.set(-620, -200, -900); planet.visible = false; scene.add(planet);
const atmo = new THREE.Sprite(new THREE.SpriteMaterial({ map:softTex, color:0x3d7bd9, transparent:true, opacity:.35,
  blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
atmo.scale.set(360,360,1); atmo.position.copy(planet.position); atmo.visible = false; scene.add(atmo);

const DUST = 700;
const dust = (() => {
  const pos = new Float32Array(DUST*3);
  for (let i=0;i<DUST;i++){ pos[i*3]=rand(-70,70); pos[i*3+1]=rand(-40,45); pos[i*3+2]=rand(-320,30); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color:0x9fd8ff, size:0.35, transparent:true, opacity:.7,
    blending:THREE.AdditiveBlending, depthWrite:false }));
  p.frustumCulled = false; scene.add(p); return p;
})();
/* ---------- cinematic galaxy backdrop (camera-locked, slow drift) ---------- */
const BG_N = 5, BG_B = .36, bgTex = [];
const bgLoader = new THREE.TextureLoader();
function bgT(i) { if (!bgTex[i]) { const t = bgLoader.load(`assets/bg/bg${i+1}.jpg`); t.colorSpace = THREE.SRGBColorSpace; bgTex[i] = t; } return bgTex[i]; }
const bgMat = new THREE.MeshBasicMaterial({ map:bgT(0), depthWrite:false, depthTest:false, fog:false });
bgMat.color.setScalar(BG_B);
const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMat);
bgMesh.renderOrder = -10; bgMesh.frustumCulled = false; bgMesh.position.z = -1500;
camera.add(bgMesh); scene.add(camera);
const BG_D = 1500;
function fitBg() {
  try { player.scale.setScalar(clamp(camera.aspect / .9, .72, 1)); } catch (e) {}
  const h = 2 * BG_D * Math.tan(THREE.MathUtils.degToRad(camera.fov/2)), w = h * camera.aspect;
  const s = Math.max(h, w / 1.777) * 1.18; bgMesh.scale.set(s*1.777, s, 1);
}
fitBg();
let bgIdx = 0, bgFade = 0, bgNext = 0;
function setBg(i) { i = ((i % BG_N) + BG_N) % BG_N; bgT(i); if (i === bgIdx) return; bgNext = i; bgFade = 1; }
function updateBg(dt, t) {
  if (bgFade > 0) {
    bgFade -= dt * 1.6;
    if (bgFade <= .5 && bgMat.map !== bgT(bgNext)) { bgMat.map = bgT(bgNext); bgIdx = bgNext; }
    bgMat.color.setScalar(BG_B * (bgFade > 0 ? Math.abs(bgFade - .5) * 2 : 1));
  }
  bgMesh.rotation.z = Math.sin(t * .03) * .025;
  const k = 1 + Math.sin(t * .05) * .02; bgMesh.position.x = Math.sin(t*.04) * 25; bgMesh.position.y = Math.cos(t*.035) * 15;
  bgMesh.scale.z = k;
}
const _c = new THREE.Color();
function applyPalette(h, bg) {
  if (bg !== undefined) setBg(bg);
  nebulas.forEach((n,i) => n.material.color.setHSL((h + (i-1)*.08 + 1) % 1, .7, .33));
  _c.setHSL((h + .5) % 1, .45, .18); planet.material.color.copy(_c); atmo.material.color.copy(_c);
  planet.position.set((Math.random()<.5?-1:1)*rand(560,680), rand(-260,-160), -900);
  atmo.position.copy(planet.position);
}

/* ============================================================
   SPRITES
   ============================================================ */
const TL = new THREE.TextureLoader();
const SPR = {};
function tex(key) {
  if (!SPR[key]) { const t = TL.load(`assets/sprites/${key}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; SPR[key] = t; }
  return SPR[key];
}
['player','fighter','bomber','kamikaze','drone','rival'].forEach(tex);
const planeGeo = new THREE.PlaneGeometry(1, 1);
function spriteMesh(key, size, bright = .92) {
  const m = new THREE.MeshBasicMaterial({ map:tex(key), transparent:true, alphaTest:.04, depthWrite:false, side:THREE.DoubleSide, fog:false });
  m.color.setScalar(bright); m.userData.base = bright;
  const mesh = new THREE.Mesh(planeGeo, m); mesh.scale.set(size, size, 1); return mesh;
}
function glowSprite(color, size, opacity = .9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:flareTex, color, transparent:true, opacity,
    blending:THREE.AdditiveBlending, depthWrite:false, fog:false }));
  s.scale.set(size, size, 1); return s;
}
const glowMat = (hex, opacity=.9) => new THREE.MeshBasicMaterial({ color:hex, transparent:true, opacity,
  blending:THREE.AdditiveBlending, depthWrite:false, fog:false });

/* ---------- player ship (8 designs) ---------- */
// engine positions as fraction of sprite size
const ENG = {
  player:[[-.1,-.12],[.1,-.12]], ship2:[[-.13,-.2],[.13,-.2]], ship3:[[-.12,-.2],[.12,-.2]], ship4:[[-.24,-.2],[.24,-.2]],
  ship5:[[-.11,-.2],[.11,-.2]], ship6:[[-.15,-.18],[.15,-.18]], ship7:[[-.06,-.2],[.06,-.2]], ship8:[[-.17,-.2],[0,-.22],[.17,-.2]],
};
function buildPlayerShip(key) {
  const g = new THREE.Group(), sz = key === 'player' ? 7 : 8, def = shipDef(key);
  const body = spriteMesh(key, sz, .88); body.renderOrder = 20; body.material.depthTest = false; g.add(body);
  const glows = [], engines = [];
  for (const [fx, fy] of (ENG[key] || ENG.ship2)) {
    const fl = glowSprite(def.trail, 2.4, .9); fl.renderOrder = 21; fl.position.set(fx*sz, fy*sz, .3); g.add(fl); glows.push(fl);
    const e = new THREE.Object3D(); e.position.set(fx*sz, fy*sz, .4); g.add(e); engines.push(e);
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(3.2, 32, 20), new THREE.MeshBasicMaterial({
    color:0x6f8cff, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:false }));
  shield.renderOrder = 22;
  shield.scale.set(1.25, .75, .5); g.add(shield);
  const magnetRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.8, 64), new THREE.MeshBasicMaterial({ color:0xff5db1,
    transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }));
  magnetRing.renderOrder = 22; g.add(magnetRing);
  body.visible = false; g.userData = { glows, engines, shield, body, magnetRing, key, sz };
  return g;
}
let player = buildPlayerShip(SAVE.sel);
scene.add(player); fitBg();
const shipImg = document.createElement('img'); shipImg.id = 'shipImg'; shipImg.alt = ''; shipImg.draggable = false;
shipImg.src = `assets/sprites/${SAVE.sel}.webp`; document.body.appendChild(shipImg);
const _sp = new THREE.Vector3();
function updateShipDom() {
  const on = player.visible && !fppOn && (S.state === 'playing' || S.state === 'dead') && S.state !== 'menu';
  if (!on) { if (shipImg.style.display !== 'none') shipImg.style.display = 'none'; return; }
  shipImg.style.display = 'block';
  _sp.copy(player.position).project(camera);
  const x = (_sp.x + 1) / 2 * innerWidth, y = (1 - _sp.y) / 2 * innerHeight;
  const dist = camera.position.distanceTo(player.position);
  const ppu = innerHeight / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const w = player.userData.sz * player.scale.x * ppu;
  shipImg.style.width = w + 'px'; shipImg.style.height = w + 'px';
  shipImg.style.transform = `translate(${(x - w/2).toFixed(1)}px,${(y - w/2).toFixed(1)}px) perspective(700px) rotateX(${(-player.rotation.x*40).toFixed(1)}deg) rotateY(${(player.rotation.y*-40).toFixed(1)}deg) rotateZ(${(-player.rotation.z*57).toFixed(1)}deg)`;
}
function setPlayerShip(key) {
  const pos = player.position.clone(), vis = player.visible;
  scene.remove(player); player = buildPlayerShip(key); fitBg(); if (typeof shipImg !== 'undefined') shipImg.src = `assets/sprites/${key}.webp`; player.position.copy(pos); player.visible = vis; scene.add(player);
}

const TRAIL = 260;
const trail = (() => {
  const pos = new Float32Array(TRAIL*3), col = new Float32Array(TRAIL*3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.BufferAttribute(col,3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size:0.5, vertexColors:true, transparent:true,
    blending:THREE.AdditiveBlending, depthWrite:false, map:softTex }));
  p.frustumCulled = false; scene.add(p);
  return { p, pos, col, age:new Float32Array(TRAIL).fill(9), vel:new Float32Array(TRAIL*3), i:0, c:new THREE.Color() };
})();

/* ---------- rival (VS mode) ---------- */
const rival = (() => {
  const g = new THREE.Group();
  const body = spriteMesh('rival', 12.5, .85); g.add(body);
  const halo = glowSprite(0xff2244, 14, .22); halo.position.z = -1; g.add(halo);
  const core = glowSprite(0xff2244, 3, .8); core.position.set(0, .2, .5); g.add(core);
  g.userData = { body, halo, core }; g.visible = false; scene.add(g); return g;
})();

/* ---------- enemies ---------- */
function noiseRock(seed) {
  const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, v = new THREE.Vector3();
  for (let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).normalize();
    const n = 1 + 0.22*Math.sin(v.x*3.1+seed)*Math.cos(v.y*2.7+seed*1.3) + 0.12*Math.sin(v.z*5.3+v.x*2.1+seed*2.1);
    v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}
const rockGeos = [noiseRock(1), noiseRock(4.2), noiseRock(7.7)];
const rockMat = new THREE.MeshStandardMaterial({ color:0x5a5048, metalness:.1, roughness:.95, flatShading:true });
const SPR_SIZE = { drone:3.8, fighter:6, bomber:9.5, kamikaze:4.2 };

/* ============================================================
   BOSS — generic sprite builder
   ============================================================ */
function buildBoss(def) {
  const S = def.size, g = new THREE.Group(), tint = def.tint;
  const halo = glowSprite(tint, S*1.15, .26); halo.position.z = -2; g.add(halo);
  const body = spriteMesh(def.key, S, .8); g.add(body);
  const mz = (fx, fy, parent = g) => { const o = new THREE.Object3D(); o.position.set(fx*S, fy*S, 2); parent.add(o); return o; };
  const muzzles = [mz(0,0), mz(-.3,-.1), mz(.3,-.1), mz(0,.25), mz(-.4,.15), mz(.4,.15)];
  const glows = (def.glows || [[0, 0, S*.14]]).map(([x,y,s]) => { const gl = glowSprite(tint, s, .8); gl.position.set(x*S, y*S, 1); g.add(gl); gl.userData.s = s; return gl; });
  let orbit = null, rings = [];
  if (def.orbit) {
    orbit = new THREE.Group(); orbit.position.z = 3; g.add(orbit);
    for (let i=0;i<10;i++){
      const a = i/10*TAU, o = glowSprite(tint, 3.2, .95); o.position.set(Math.cos(a)*S*.44, Math.sin(a)*S*.44, 0); orbit.add(o);
      const m = new THREE.Object3D(); m.position.copy(o.position); orbit.add(m); muzzles.push(m);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(S*.42, S*.435, 80), new THREE.MeshBasicMaterial({ color:tint, transparent:true, opacity:.3,
      blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }));
    orbit.add(ring);
  }
  if (def.rings) {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(S*.34, .35, 8, 80), glowMat(tint, .5)); r1.position.z = -1; g.add(r1);
    const r2 = r1.clone(); r2.scale.setScalar(1.18); g.add(r2); rings = [r1, r2];
  }
  return { group:g, muzzles, mats:[body.material], tint, def, hit:{ rx:S*.42, ry:S*.34, rz:14 },
    anim(t) {
      if (def.flap) { const f = Math.sin(t*1.6); body.scale.set(S*(1 + f*.045), S*(1 - f*.012), 1); }
      else { const p = 1 + Math.sin(t*2.2)*.02; body.scale.set(S*p, S*(1 + Math.sin(t*2.2+1)*.02), 1); }
      body.rotation.z = Math.sin(t*.8)*.04;
      glows.forEach((gl,i) => gl.scale.setScalar(gl.userData.s * (.8 + Math.abs(Math.sin(t*4 + i))*.45)));
      halo.material.opacity = .2 + Math.sin(t*2)*.07;
      if (orbit) orbit.rotation.z = t*.6;
      if (rings.length) { rings[0].rotation.set(Math.sin(t*.8)*1.1, t*.9, 0); rings[1].rotation.set(t*.6, Math.cos(t*.7)*1.1, 0); }
    } };
}

/* ============================================================
   PROJECTILES + LOOT
   ============================================================ */
const pBulletGeo = new THREE.CapsuleGeometry(0.10, 1.4, 4, 8); pBulletGeo.rotateX(Math.PI/2);
const pBulletMat = glowMat(0x9dfcff, .95), pBulletMat2 = glowMat(0xffe08a, .95);
const sphereGeo = new THREE.SphereGeometry(0.34, 10, 10);
const missileGeo = new THREE.CapsuleGeometry(0.22, 1.1, 4, 8); missileGeo.rotateX(Math.PI/2);
const EBC = {};
function EB(type) {
  if (type === 'missile') return EBC.missile || (EBC.missile = { geo:missileGeo, mat:glowMat(0xffd24d, .95), r:.8, dmg:14, homing:true });
  return EBC[type] || (EBC[type] = { geo:sphereGeo, mat:glowMat(type, .95), r:.5, dmg:9 });
}

function letterTex(ch, color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.font = `900 ${ch.length > 1 ? 64 : 84}px Orbitron, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = color; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; ctx.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const PU = {
  W:{ ch:'W',  color:0xffd24d, css:'#ffd24d', w:24 }, H:{ ch:'H', color:0x4dff9e, css:'#4dff9e', w:20 },
  S:{ ch:'S',  color:0x6f8cff, css:'#8fb0ff', w:14 }, E:{ ch:'E', color:0xb38cff, css:'#c9a0ff', w:8 },
  M:{ ch:'M',  color:0xff5db1, css:'#ff7ac4', w:12 }, X:{ ch:'2X', color:0xffb020, css:'#ffc24d', w:8 },
  R:{ ch:'R',  color:0xff5a3c, css:'#ff8a6a', w:8 },  T:{ ch:'T', color:0x5ff0ff, css:'#7ff0ff', w:5 },
  L:{ ch:'♥',  color:0xff3b6b, css:'#ff6b8b', w:1 },
  P:{ ch:'✈', color:0x7ff0ff, css:'#7ff0ff', w:9 }, A:{ ch:'A', color:0x4dff9e, css:'#4dff9e', w:5 },
};
const makePUTex = () => Object.values(PU).forEach(v => { v.tex = letterTex(v.ch, v.css); });
makePUTex(); document.fonts && document.fonts.ready.then(makePUTex);
const PU_W = Object.entries(PU).reduce((a,[,v]) => a + v.w, 0);
const coinGeo = new THREE.CylinderGeometry(.7, .7, .16, 22); coinGeo.rotateX(Math.PI/2);
const coinMat = new THREE.MeshStandardMaterial({ color:0xffc928, emissive:0xff9a00, emissiveIntensity:.3, metalness:1, roughness:.25 });
const barGeo = new THREE.BoxGeometry(1.9, .75, .9);
const barMat = new THREE.MeshStandardMaterial({ color:0xffd84a, emissive:0xffb000, emissiveIntensity:.9, metalness:1, roughness:.2 });

/* ============================================================
   STATE
   ============================================================ */
const S = {
  state:'menu', mode:'campaign', level:1, phase:'waves', health:100, maxHp:100, shield:0, weapon:1, emp:1,
  kills:0, need:12, fireCd:0, spawnCd:1, shake:0, inv:0, phaseT:0, time:0, lowWarned:false, revived:false,
  buffs:{ M:0, X:0, R:0, T:0, P:0, A:0 }, tmpW:null, runCoins:0, runGold:0, rules:levelRules(1), st:stats(),
};
const enemies = [], pBullets = [], eBullets = [], explosions = [], loot = [], rings = [];
let boss = null;
const VS = { type:'cpu', round:1, p1:0, p2:0, hp:100, max:100, tx:0, ty:2, fireCd:1, aiT:0, dodgeT:0, between:0, over:false };
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _w = new THREE.Vector3();

/* ============================================================
   AUDIO
   ============================================================ */
const A = { ctx:null, master:null, noise:null, step:0, nextT:0 };
const muted = () => !SAVE.snd;
function initAudio() {
  if (A.ctx) { A.ctx.resume(); return; }
  try {
    A.ctx = new (window.AudioContext || window.webkitAudioContext)();
    A.master = A.ctx.createGain(); A.master.gain.value = .32; A.master.connect(A.ctx.destination);
    const len = A.ctx.sampleRate, buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i=0;i<len;i++) d[i] = Math.random()*2-1;
    A.noise = buf;
  } catch (e) { A.ctx = null; }
}
function tone(type, f0, f1, dur, vol, when=0) {
  if (!A.ctx || muted()) return;
  const t = A.ctx.currentTime + when, o = A.ctx.createOscillator(), g = A.ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20,f1), t+dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  o.connect(g); g.connect(A.master); o.start(t); o.stop(t+dur+.02);
}
function noiseBurst(dur, vol, f0=1800, f1=120) {
  if (!A.ctx || muted()) return;
  const t = A.ctx.currentTime, s = A.ctx.createBufferSource(), f = A.ctx.createBiquadFilter(), g = A.ctx.createGain();
  s.buffer = A.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t+dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  s.connect(f); f.connect(g); g.connect(A.master); s.start(t); s.stop(t+dur);
}
let coinSfxT = 0;
const SFX = {
  shoot: () => tone('square', 980, 420, .05, .022),
  hit:   () => tone('triangle', 520, 260, .05, .04),
  boom:  () => noiseBurst(.45, .35),
  big:   () => { noiseBurst(1.2, .6, 1200, 60); tone('sine', 120, 30, 1.0, .4); },
  hurt:  () => { tone('sawtooth', 160, 60, .25, .12); noiseBurst(.2, .2, 900, 200); },
  power: () => { [660, 880, 1320].forEach((f,i) => tone('sine', f, f*1.01, .12, .12, i*.07)); },
  coin:  () => { if (S.time - coinSfxT < .04) return; coinSfxT = S.time; tone('sine', 1400, 2100, .07, .05); },
  gold:  () => { tone('triangle', 900, 1800, .15, .1); tone('sine', 1350, 2700, .2, .07, .06); },
  buy:   () => { [523, 659, 784, 1046].forEach((f,i) => tone('triangle', f, f, .12, .1, i*.06)); },
  warn:  () => { for (let i=0;i<4;i++){ tone('sawtooth', 440, 440, .32, .08, i*.7); tone('sawtooth', 330, 330, .32, .08, i*.7+.35); } },
  emp:   () => { tone('sine', 90, 900, .5, .25); noiseBurst(.8, .3, 3000, 200); },
  click: () => tone('sine', 700, 900, .05, .05),
};
const BASS = [0,0,3,0,5,0,3,7], BOSSBASS = [0,0,1,0,0,6,0,5];
function musicTick() {
  if (!A.ctx || muted() || S.state !== 'playing') return;
  const now = A.ctx.currentTime;
  if (A.nextT < now) A.nextT = now + .05;
  while (A.nextT < now + .2) {
    const hard = S.phase === 'boss' || S.mode === 'vs';
    const seq = hard ? BOSSBASS : BASS, root = hard ? 49 : 55 + ((Math.ceil(S.level/10)-1) % 6)*2;
    const f = root * Math.pow(2, seq[A.step % 8]/12), when = A.nextT - now, beat = hard ? .16 : .2;
    tone('sawtooth', f, f, beat*.9, .05, when);
    if (A.step % 2 === 0) tone('sine', 110, 40, .12, .12, when);
    if (A.step % 4 === 2) noiseBurst(.06, .04, 6000, 3000);
    A.step++; A.nextT += beat;
  }
}

/* ============================================================
   INPUT
   ============================================================ */
const pointer = new THREE.Vector2(0, 0), keys = {};
function setPointer(x, y) { pointer.x = (x/innerWidth)*2-1; pointer.y = -((y/innerHeight)*2-1); }
// mouse: absolute; touch: relative drag so the finger never covers the ship
const drag = { on:false, sx:0, sy:0, px:0, py:0 };
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') return setPointer(e.clientX, e.clientY);
  if (!drag.on) return;
  pointer.x = clamp(drag.px + (e.clientX - drag.sx) / innerWidth * 2.6, -1, 1);
  pointer.y = clamp(drag.py - (e.clientY - drag.sy) / innerHeight * 2.6, -1, 1);
});
addEventListener('pointerdown', e => {
  if (e.target !== renderer.domElement) return;
  if (e.pointerType === 'mouse') return setPointer(e.clientX, e.clientY);
  Object.assign(drag, { on:true, sx:e.clientX, sy:e.clientY, px:pointer.x, py:pointer.y });
});
addEventListener('pointerup', () => drag.on = false); addEventListener('pointercancel', () => drag.on = false);
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code) && S.state === 'playing') e.preventDefault();
  if (e.code === 'Space' || e.code === 'KeyE') fireEMP();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (/^Digit[1-4]$/.test(e.code) && !e.repeat) useItem(Object.keys(ITEM_DEF)[+e.code.slice(5) - 1]);
  if (e.code === 'KeyV' && !e.repeat) setView(SAVE.view === 'fpp' ? 'tpp' : 'fpp');
  if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', e => { keys[e.code] = false; });

/* ============================================================
   UI HELPERS
   ============================================================ */
const ui = {
  hud:$('hud'), health:$('healthBar'), shield:$('shieldBar'), pips:$('pips'), emp:$('empRow'), coins:$('hudCoins'), gold:$('hudGold'),
  sector:$('sectorName'), prog:$('progBar'), sectorTag:$('sectorTag'), bossHud:$('bossHud'), bossName:$('bossName'), bossBar:$('bossBar'),
  comms:$('comms'), commsName:$('commsName'), commsText:$('commsText'), toast:$('toast'), red:$('redFlash'), empBtn:$('empBtn'), buffs:$('buffs'),
};
for (let i=0;i<5;i++){ const p = document.createElement('div'); p.className = 'pip'; ui.pips.appendChild(p); }
const show = (id, on=true) => $(id).classList.toggle('on', on);
let commsTimer = 0, typeIdx = 0, typeMsg = '';
function say(msg, dur=4.5, who='CAPT. NOVA') { typeMsg = msg; typeIdx = 0; commsTimer = dur; ui.commsName.textContent = who; ui.commsText.textContent = ''; ui.comms.classList.add('on'); }
let toastTimer = 0;
function toast(msg, color='#ffd24d') { ui.toast.textContent = msg; ui.toast.style.color = color; ui.toast.classList.add('on'); toastTimer = 1.4; }

const BUFF_INFO = { M:['M','#ff7ac4'], X:['2X','#ffc24d'], R:['R','#ff8a6a'], T:['T','#7ff0ff'], P:['✈','#7ff0ff'], A:['A','#4dff9e'] };
let hudCache = '';
function updateHUD() {
  const hp = S.health / S.maxHp * 100;
  ui.health.style.width = hp + '%';
  ui.health.style.background = hp > 50 ? 'linear-gradient(90deg,#00e5ff,#4dff9e)' : hp > 25 ? 'linear-gradient(90deg,#ffd24d,#ff9a3c)' : 'linear-gradient(90deg,#ff3b3b,#ff6b6b)';
  ui.shield.style.width = (S.shield/60*100) + '%';
  [...ui.pips.querySelectorAll('.pip')].forEach((p,i) => p.classList.toggle('on', i < S.weapon));
  ui.coins.textContent = fmt(SAVE.coins); ui.gold.textContent = fmt(SAVE.gold);
  ui.emp.textContent = S.mode === 'vs' ? `${T('round')} ${VS.round}` : 'EMP ×' + S.emp;
  ui.empBtn.disabled = S.emp <= 0;
  ui.prog.style.width = Math.min(100, S.kills / S.need * 100) + '%';
  if (boss) ui.bossBar.style.width = Math.max(0, boss.hp / boss.max * 100) + '%';
  if (S.mode === 'vs') ui.bossBar.style.width = Math.max(0, VS.hp / VS.max * 100) + '%';
  const b = Object.entries(S.buffs).filter(([,v]) => v > 0).map(([k,v]) => `<span class="buff" style="color:${BUFF_INFO[k][1]}"><b>${BUFF_INFO[k][0]}</b><i class="num">${Math.ceil(v)}s</i></span>`).join('');
  if (b !== hudCache) { ui.buffs.innerHTML = b; hudCache = b; }
}

/* ============================================================
   EFFECTS
   ============================================================ */
function explode(position, color, count=70, power=1, flash=true) {
  const positions = new Float32Array(count*3), vel = [];
  for (let i=0;i<count;i++){
    positions[i*3]=position.x; positions[i*3+1]=position.y; positions[i*3+2]=position.z;
    vel.push(new THREE.Vector3().randomDirection().multiplyScalar((5 + Math.random()*20) * power));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions,3));
  const mat = new THREE.PointsMaterial({ color, size:1.7*Math.max(1,power*.8), transparent:true, opacity:1, map:softTex,
    blending:THREE.AdditiveBlending, depthWrite:false, fog:false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  let sp = null;
  if (flash) {
    sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:flareTex, color, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true }));
    sp.position.copy(position); sp.scale.setScalar(2); scene.add(sp);
  }
  explosions.push({ pts, vel, sp, life:0, max:.95, power, base:mat.size });
}
function shockRing(position, color, maxScale=30, dur=.6) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 64), new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.9,
    blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }));
  m.position.copy(position); m.lookAt(camera.position); scene.add(m);
  rings.push({ m, life:0, dur, maxScale });
}
function emitTrail(dt) {
  const T_ = trail; T_.c.setHex(S.st.trail);
  for (const e of player.userData.engines) {
    for (let k=0;k<2;k++){
      const i = T_.i = (T_.i + 1) % TRAIL;
      e.getWorldPosition(_w);
      T_.pos[i*3] = _w.x + rand(-.15,.15); T_.pos[i*3+1] = _w.y + rand(-.15,.15); T_.pos[i*3+2] = _w.z;
      T_.vel[i*3] = rand(-1,1); T_.vel[i*3+1] = rand(-1,1); T_.vel[i*3+2] = 40 + rand(0,15);
      T_.age[i] = 0;
    }
  }
  for (let i=0;i<TRAIL;i++){
    T_.age[i] += dt;
    const f = Math.max(0, 1 - T_.age[i]/.45);
    T_.pos[i*3] += T_.vel[i*3]*dt; T_.pos[i*3+1] += T_.vel[i*3+1]*dt; T_.pos[i*3+2] += T_.vel[i*3+2]*dt;
    T_.col[i*3] = T_.c.r*f; T_.col[i*3+1] = T_.c.g*f; T_.col[i*3+2] = T_.c.b*f;
  }
  T_.p.geometry.attributes.position.needsUpdate = true; T_.p.geometry.attributes.color.needsUpdate = true;
}

/* ============================================================
   SPAWNING
   ============================================================ */
function addEnemy(type, pos, extra={}) {
  let mesh;
  if (type === 'asteroid') {
    mesh = new THREE.Mesh(rockGeos[Math.floor(Math.random()*3)], rockMat);
    const s = rand(1.2, 2.6); mesh.scale.set(s, s*rand(.7,1), s*rand(.8,1.2));
  } else {
    mesh = new THREE.Group();
    const body = spriteMesh(type, SPR_SIZE[type], .9); mesh.add(body);
    const gc = { drone:0xff3355, fighter:0xff5a2a, bomber:0xff3355, kamikaze:0xff8a2a }[type];
    const gl = glowSprite(gc, SPR_SIZE[type]*.45, .6); gl.position.z = -.3; mesh.add(gl);
    mesh.userData.body = body; mesh.userData.gl = gl;
  }
  mesh.position.copy(pos);
  const D = { drone:{hp:2, r:1.8}, fighter:{hp:3, r:2.1}, bomber:{hp:10, r:3.4}, kamikaze:{hp:1, r:1.6}, asteroid:{hp:4, r:2.6} }[type];
  const keep = { body:mesh.userData.body, gl:mesh.userData.gl };
  mesh.userData = Object.assign(keep, { type, hp:D.hp * S.rules.hpMul, r: type==='asteroid' ? mesh.scale.x*1.1 : D.r, t:0,
    fireTimer:rand(1.2, 2.8), phase0:rand(0,TAU), speed:0, spin:new THREE.Vector3(rand(-1,1),rand(-1,1),rand(-1,1)) }, extra);
  scene.add(mesh); enemies.push(mesh);
  return mesh;
}
function spawnWave() {
  const R = S.rules, type = R.types[Math.floor(Math.random()*R.types.length)];
  const diff = Math.min(1.8, 1 + S.level*0.004 + S.kills/90);
  if (type === 'fighter') {
    const n = 3 + Math.floor(Math.random()*(S.level > 30 ? 4 : 3)), bx = rand(-12,12), by = rand(-5,6), phase = Math.random()*TAU;
    const amp = rand(6,12), freq = rand(.8,1.4), spd = rand(42,52)*diff;
    for (let i=0;i<n;i++){
      const off = i - (n-1)/2;
      addEnemy('fighter', _v.set(bx + off*3.2, by, -300 - Math.abs(off)*8), { bx:bx+off*3.2, by, phase, amp, freq, speed:spd });
    }
  } else if (type === 'drone') {
    for (let i=0;i<2 + (S.level > 50 ? 1 : 0);i++) addEnemy('drone', _v.set(rand(-20,20), rand(-9,9), rand(-280,-220)), { speed:rand(24,32)+diff*3 });
  } else if (type === 'bomber') {
    addEnemy('bomber', _v.set(rand(-14,14), rand(0,7), -300), { speed:22, hold:0 });
  } else if (type === 'kamikaze') {
    for (let i=0;i<3;i++) addEnemy('kamikaze', _v.set(rand(-22,22), rand(-10,10), rand(-300,-240)), { speed:rand(48,58)*Math.min(1.4, diff) });
  } else if (type === 'asteroid') {
    for (let i=0;i<2;i++) addEnemy('asteroid', _v.set(rand(-22,22), rand(-10,10), rand(-320,-260)), { speed:rand(28,40) });
  }
}

/* ---------- per-ship weapons ---------- */
const WPN = {
  twin:   { col:0x9dfcff, rate:1,    css:'#9dfcff' },
  flame:  { col:0xff8a3d, rate:1.1,  css:'#ff8a3d' },
  needle: { col:0x9dff4d, rate:.55,  css:'#9dff4d' },
  cannon: { col:0xffa040, rate:2.0,  css:'#ffa040' },
  plasma: { col:0xff5de0, rate:1.25, css:'#ff5de0' },
  missile:{ col:0x5f9dff, rate:1.3,  css:'#5f9dff' },
  beam:   { col:0xbfe8ff, rate:1.6,  css:'#bfe8ff', beam:1 },
  mega:   { col:0xffe066, rate:1.2,  css:'#ffe066', beam:.8 },
};
const WGEO = {
  bolt: pBulletGeo,
  needle: (() => { const q = new THREE.CapsuleGeometry(0.06, 2.2, 4, 6); q.rotateX(Math.PI/2); return q; })(),
  orb: new THREE.SphereGeometry(.38, 12, 10), big: new THREE.SphereGeometry(.62, 14, 12), plasma: new THREE.SphereGeometry(.5, 14, 12),
  missile: (() => { const q = new THREE.CapsuleGeometry(0.16, 1.1, 4, 8); q.rotateX(Math.PI/2); return q; })(),
};
const WMAT = {}; const wmat = hex => WMAT[hex] || (WMAT[hex] = glowMat(hex, .95));
function curWeapon() {
  if (S.mode === 'vs' && VS.type === '2p') return 'twin';
  if (S.buffs.P > 0 && S.tmpW) return S.tmpW;
  return shipDef(SAVE.sel).wpn || 'twin';
}
function addPB(geo, col, x, y, z, vx, vy, vz, o = {}) {
  const b = new THREE.Mesh(geo, wmat(col));
  b.position.set(x, y, z); const vel = new THREE.Vector3(vx, vy, vz);
  b.lookAt(_t.copy(b.position).add(vel)); scene.add(b);
  pBullets.push(Object.assign({ mesh:b, vel, dmg:1, pierce:0, hitR:0, t:0 }, o));
}
function firePlayer() {
  const w = curWeapon(), W_ = WPN[w];
  if (W_.beam && w === 'beam') { if (S.weapon >= 3) fireTwinSide(0xbfe8ff); return; }
  const p = player.position, lv = S.mode === 'vs' && VS.type === '2p' ? 1 : S.weapon, z0 = p.z - (fppOn ? 7 : 2), y0 = p.y - .1;
  if (w === 'twin') return fireTwin(lv);
  if (w === 'flame') {
    const n = 3 + (lv - 1);
    for (let i=0;i<n;i++){ const f = n === 1 ? 0 : i/(n-1)*2-1; addPB(WGEO.orb, 0xff8a3d, p.x + f*1.2, y0, z0, f*(16 + lv*3), rand(-1,1), -175, { dmg:.75 }); }
  } else if (w === 'needle') {
    const n = 2 + Math.floor(lv/2);
    for (let i=0;i<n;i++){ const f = n === 1 ? 0 : i/(n-1)*2-1; addPB(WGEO.needle, 0x9dff4d, p.x + f*1.6, y0, z0, f*4, 0, -270, { dmg:.62 }); }
  } else if (w === 'cannon') {
    addPB(WGEO.big, 0xffa040, p.x, y0, z0, 0, 0, -150, { dmg:3.4, pierce:2, hitR:.6 });
    if (lv >= 3) for (const s of [-1,1]) addPB(WGEO.big, 0xffc060, p.x + s*2, y0, z0, s*8, 0, -150, { dmg:2.2, pierce:1, hitR:.5 });
    if (lv >= 5) addPB(WGEO.big, 0xffc060, p.x, y0 + 1, z0, 0, 0, -165, { dmg:2.2, pierce:1, hitR:.5 });
    S.shake = Math.min(.5, S.shake + .12);
  } else if (w === 'plasma') {
    const n = 1 + Math.floor((lv - 1) / 2);
    for (let i=0;i<n;i++){ const f = n === 1 ? 0 : i/(n-1)*2-1; addPB(WGEO.plasma, 0xff5de0, p.x + f*2.2, y0, z0, f*10, 0, -150, { dmg:1.7, wob:rand(0,TAU), hitR:.8 }); }
    if (lv >= 2) fireTwinSide(0xff9ef0);
  } else if (w === 'missile') {
    fireTwin(Math.min(lv, 2));
    S.misT = (S.misT || 0) + 1;
    if (S.misT % 2 === 0) { const n = 1 + Math.floor(lv/2); for (let i=0;i<n;i++){ const s = i % 2 ? 1 : -1; addPB(WGEO.missile, 0x5f9dff, p.x + s*2.4, y0 - .3, z0, s*14, rand(4,8), -95, { dmg:2.4, homing:1, hitR:.4 }); } }
  } else if (w === 'mega') {
    fireTwinSide(0xffe066); if (lv >= 3) fireTwinSide(0xffe066, 4.2, 10);
  }
  SFX.shoot();
}
function fireTwinSide(col, off = 2.8, vx = 0) {
  const p = player.position, z0 = p.z - (fppOn ? 7 : 2);
  for (const s of [-1,1]) addPB(WGEO.bolt, col, p.x + s*off, p.y - .1, z0, s*vx, 0, -210, { dmg:.6 });
}
function fireTwin(lv) {
  const p = player.position;
  const shots = [[-1.5,0,0], [1.5,0,0]];
  if (lv >= 2) shots.push([0,0.3,0]);
  if (lv >= 3) shots.push([-1.2,0,-14], [1.2,0,14]);
  if (lv >= 4) shots.push([-2.6,0,-28], [2.6,0,28]);
  if (lv >= 5) shots.push([-0.8,0.6,-6], [0.8,0.6,6]);
  for (const [x,y,vx] of shots) {
    addPB(pBulletGeo, lv >= 4 && vx !== 0 ? 0xffe08a : 0x9dfcff, p.x + x, p.y - .1 + y, p.z - (fppOn ? 7 : 2), vx, 0, -200);
  }
  SFX.shoot();
}
function shootAt(origin, target, speed, type, dmgMul = 1) {
  const B = EB(type), m = new THREE.Mesh(B.geo, B.mat);
  m.position.copy(origin);
  const vel = new THREE.Vector3().subVectors(target, origin).normalize().multiplyScalar(speed * (S.mode === 'vs' ? 1 : S.rules.bulletMul));
  if (B.homing) m.lookAt(target);
  scene.add(m); eBullets.push({ mesh:m, vel, B, life:0, speed, dmg:B.dmg * dmgMul * (S.mode === 'vs' ? 1 : 1 + Math.min(1.2, S.level*.005)) });
}

/* ---------- loot ---------- */
function spawnLoot(kind, pos, type, val=1) {
  let g;
  if (kind === 'coin') { g = new THREE.Mesh(coinGeo, coinMat); }
  else if (kind === 'gold') { g = new THREE.Group(); g.add(new THREE.Mesh(barGeo, barMat)); g.add(glowSprite(0xffc94d, 4, .55)); }
  else {
    const P = PU[type]; g = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 0), new THREE.MeshStandardMaterial({ color:P.color, emissive:P.color, emissiveIntensity:1.4, metalness:.3, roughness:.2, transparent:true, opacity:.55 }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, .08, 8, 36), glowMat(P.color, .9));
    let shipK = null;
    if (type === 'P') { const others = SHIPS.filter(s => s.key !== SAVE.sel); shipK = others[Math.floor(Math.random()*others.length)].key; }
    const lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: shipK ? tex(shipK) : P.tex, transparent:true, depthWrite:false, depthTest:false }));
    lbl.scale.set(shipK ? 3 : 1.8, shipK ? 3 : 1.8, 1); g.add(gem, ring, lbl); g.userData = { gem, ring, shipK };
  }
  g.position.copy(pos); scene.add(g);
  loot.push({ g, kind, type, val, t:Math.random()*5, vel:new THREE.Vector3(rand(-9,9), rand(-6,6), rand(-4,6)) });
}
function randPU() {
  let r = Math.random() * PU_W;
  for (const [k,v] of Object.entries(PU)) { if ((r -= v.w) <= 0) return k; }
  return 'W';
}
const coinValue = () => 2 + Math.floor(S.level / 15);
function dropLoot(e) {
  const t = e.userData.type, p = e.position;
  const nc = { drone:[1,2], fighter:[1,2], bomber:[3,5], kamikaze:[1,1], asteroid:[0,1] }[t];
  const n = nc[0] + Math.floor(Math.random()*(nc[1]-nc[0]+1));
  for (let i=0;i<n;i++) spawnLoot('coin', p, null, coinValue());
  if (Math.random() < (t === 'bomber' ? .12 : .02)) spawnLoot('gold', p, null, 1);
  if (Math.random() < (t === 'bomber' ? .5 : t === 'asteroid' ? .05 : .09)) spawnLoot('pu', p, randPU());
}
function collectLoot(l) {
  if (l.kind === 'coin') {
    const v = Math.max(1, Math.round(l.val * S.st.coinMul * (S.buffs.X > 0 ? 2 : 1)));
    SAVE.coins += v; S.runCoins += v; SFX.coin();
  } else if (l.kind === 'gold') {
    SAVE.gold += l.val; S.runGold += l.val; SFX.gold(); toast('+' + l.val + ' ' + T('gold').toUpperCase(), '#ffd24d');
  } else collect(l.type, l.g.userData.shipK);
}
function collect(type, shipK) {
  SFX.power(); shockRing(player.position, PU[type].color, 8, .4);
  const c = PU[type].css;
  if (type === 'W') { if (S.weapon < 5) { S.weapon++; toast(T('pWeapon') + ' ' + S.weapon, c); } else { const v = 50; SAVE.coins += v; S.runCoins += v; toast(T('pMax') + ' +50', c); } }
  if (type === 'H') { S.health = Math.min(S.maxHp, S.health + S.maxHp*.3); S.lowWarned = S.health < S.maxHp*.3; toast(T('pHull'), c); }
  if (type === 'S') { S.shield = 60; toast(T('pShield'), c); }
  if (type === 'E') { S.emp = Math.min(3, S.emp + 1); toast(T('pEmp'), c); }
  if (type === 'M') { S.buffs.M = 10; toast(T('pMagnet'), c); }
  if (type === 'X') { S.buffs.X = 15; toast(T('pX2'), c); }
  if (type === 'R') { S.buffs.R = 8; toast(T('pRapid'), c); }
  if (type === 'T') { S.buffs.T = 6; toast(T('pSlow'), c); }
  if (type === 'L') { SAVE.lives = Math.min(9, SAVE.lives + 1); toast(T('pLife'), c); }
  if (type === 'P') { const s = shipDef(shipK || 'ship7'); S.tmpW = s.wpn; S.buffs.P = 12; toast(`${s[SAVE.lang]} ${T('pPower')}!`, WPN[s.wpn].css); say(T('wn_' + s.wpn) + ' · 12s', 2.5); }
  if (type === 'A') { S.buffs.A = 15; addWingmen(); toast(T('pWing'), c); }
}

/* ---------- wingmen ---------- */
let wingmen = [];
function addWingmen() {
  removeWingmen();
  const pool = SHIPS.filter(s => s.key !== SAVE.sel);
  for (const side of [-1, 1]) {
    const def = pool[Math.floor(Math.random()*pool.length)], g = new THREE.Group();
    const body = spriteMesh(def.key, 3.4, .95); g.add(body);
    const gl = glowSprite(def.trail, 2.2, .8); gl.position.set(0, -1.1, .2); g.add(gl);
    g.position.copy(player.position); g.userData = { side, col:def.trail, cd:rand(0,.2) };
    scene.add(g); wingmen.push(g);
  }
}
function removeWingmen() { wingmen.forEach(w => { explode(w.position, w.userData.col, 30, .6, false); scene.remove(w); }); wingmen = []; }
function updateWingmen(dt) {
  if (!wingmen.length) return;
  if (S.buffs.A <= 0) { removeWingmen(); return; }
  for (const w of wingmen) {
    const u = w.userData, tx = player.position.x + u.side*5.5, ty = player.position.y - .8 + Math.sin(S.time*3 + u.side)*.4;
    w.position.x += (tx - w.position.x) * Math.min(1, dt*6); w.position.y += (ty - w.position.y) * Math.min(1, dt*6); w.position.z = 1;
    w.rotation.z = (w.position.x - tx) * .05;
    u.cd -= dt;
    if (u.cd <= 0) { u.cd = .22; addPB(pBulletGeo, u.col, w.position.x, w.position.y, -1, 0, 0, -200, { dmg:.7 }); }
  }
}

/* ---------- light beam weapon ---------- */
const beamGeo = new THREE.BoxGeometry(1, 1, 1); beamGeo.translate(0, 0, -.5);
const beamOuter = new THREE.Mesh(beamGeo, glowMat(0xbfe8ff, .3)), beamCore = new THREE.Mesh(beamGeo, glowMat(0xffffff, .95));
const beamTip = glowSprite(0xffffff, 5, .9);
[beamOuter, beamCore, beamTip].forEach(m => { m.visible = false; m.frustumCulled = false; scene.add(m); });
function beamOff() { beamOuter.visible = beamCore.visible = beamTip.visible = false; }
function updateBeam(dt) {
  const w = curWeapon(), W_ = WPN[w], alive = player.visible || S.inv > 0;
  if (!W_.beam || !alive || S.state !== 'playing' || (S.mode === 'vs' && VS.between > 0)) { beamOff(); return; }
  const p = player.position, lv = S.weapon, width = .55 + lv*.18, z0 = p.z - (fppOn ? 5 : 2.5), y0 = p.y - .05;
  let len = 300, hitE = -1, hitBoss = false, hitRival = false;
  for (let j=0;j<enemies.length;j++){
    const e = enemies[j], r = e.userData.r;
    if (e.position.z < z0 && Math.abs(e.position.x - p.x) < r + width*.5 && Math.abs(e.position.y - y0) < r + width*.5) {
      const d = z0 - e.position.z; if (d < len) { len = d; hitE = j; }
    }
  }
  if (boss && S.phase === 'boss' && !boss.entering) {
    const b = boss.group.position, h = boss.hit;
    const nx = (p.x - b.x)/h.rx, ny = (y0 - b.y)/h.ry;
    if (nx*nx + ny*ny < 1 && z0 - b.z < len) { len = z0 - b.z; hitE = -1; hitBoss = true; }
  }
  if (S.mode === 'vs' && rival.visible) {
    const r = rival.position;
    if (Math.abs(r.x - p.x) < 4.5 && Math.abs(r.y - y0) < 2.8) { len = z0 - r.z; hitE = -1; hitBoss = false; hitRival = true; }
  }
  const flick = .85 + Math.random()*.3;
  beamOuter.material.color.setHex(W_.col); beamTip.material.color.setHex(W_.col);
  beamOuter.position.set(p.x, y0, z0); beamOuter.scale.set(width*2.2*flick, width*2.2*flick, len);
  beamCore.position.set(p.x, y0, z0); beamCore.scale.set(width*.55, width*.55, len);
  beamTip.position.set(p.x, y0, z0 - len); beamTip.scale.setScalar((hitE >= 0 || hitBoss || hitRival ? 6 : 2.5) * flick);
  beamOuter.visible = beamCore.visible = beamTip.visible = true;
  const dps = S.st.dmg * 12 * W_.beam * (1 + .22*(lv - 1)) * (S.buffs.R > 0 ? 1.6 : 1);
  S.beamFx = (S.beamFx || 0) - dt;
  const fx = S.beamFx <= 0; if (fx) S.beamFx = .07;
  if (hitE >= 0) {
    const e = enemies[hitE]; e.userData.hp -= dps*dt;
    if (fx) explode(beamTip.position, W_.col, 6, .35, false);
    if (e.userData.hp <= 0) killEnemy(hitE, true);
  } else if (hitBoss) { damageBoss(dps*dt, beamTip.position.clone()); }
  else if (hitRival) { VS.hp -= dps*dt*.5; rival.userData.flash = 1; if (VS.hp <= 0) { VS.hp = 0; vsRoundEnd(true); } }
  if (fx && Math.random() < .3) SFX.hit();
}

/* ---------- battle items (buttons / keys 1-4) ---------- */
const ITEM_DEF = {
  shield:{ ch:'S', css:'#8fb0ff', use:() => { S.shield = 60; toast(T('pShield'), '#8fb0ff'); } },
  heal:  { ch:'H', css:'#4dff9e', use:() => { S.health = Math.min(S.maxHp, S.health + S.maxHp*.4); S.lowWarned = S.health < S.maxHp*.3; toast(T('pHull').replace('30', '40%'), '#4dff9e'); } },
  magnet:{ ch:'M', css:'#ff7ac4', use:() => { S.buffs.M = 12; toast(T('pMagnet'), '#ff7ac4'); } },
  rapid: { ch:'R', css:'#ff8a6a', use:() => { S.buffs.R = 10; toast(T('pRapid'), '#ff8a6a'); } },
};
function useItem(k) {
  if (S.state !== 'playing' || paused || !SAVE.items[k]) { if (S.state === 'playing' && !SAVE.items[k]) SFX.hit(); return; }
  SAVE.items[k]--; ITEM_DEF[k].use(); SFX.power(); shockRing(player.position, new THREE.Color(ITEM_DEF[k].css).getHex(), 10, .45); renderItemBar();
}
function renderItemBar() {
  const bar = $('itemBar'); if (!bar) return;
  bar.innerHTML = Object.entries(ITEM_DEF).map(([k, d], i) => `<button class="itemBtn" data-use="${k}" style="--c:${d.css}" ${SAVE.items[k] ? '' : 'disabled'} aria-label="${T('it' + k[0].toUpperCase() + k.slice(1))}"><b>${d.ch}</b><i>${SAVE.items[k]}</i><u>${i+1}</u></button>`).join('');
}

/* ============================================================
   BOSS AI
   ============================================================ */
const muzzle = (b, i) => b.muzzles[i % b.muzzles.length].getWorldPosition(new THREE.Vector3());
const tgt = (x, y, z=0) => new THREE.Vector3(x, y, z);
const pp = () => player.position;
const PAT = {
  fan: (n, spread, speed, type, waves=1, gap=.4, mz=0) => { let k=0; return { dur:waves*gap+.5, tick(b,t){
    while (k<waves && t>=k*gap){ const o = muzzle(b, mz+k), yo = rand(-1.5,1.5);
      for (let i=0;i<n;i++) shootAt(o, tgt(pp().x + (i-(n-1)/2)*spread, pp().y + yo), speed, type); k++; } } }; },
  burst: (count, gap, speed, type, mzAll=false) => { let k=0; return { dur:count*gap+.4, tick(b,t){
    while (k<count && t>=k*gap){
      if (mzAll) b.muzzles.slice(0, 6).forEach((m,i) => shootAt(muzzle(b,i), tgt(pp().x+rand(-1,1), pp().y+rand(-1,1)), speed, type));
      else shootAt(muzzle(b,k), tgt(pp().x, pp().y), speed, type);
      k++; } } }; },
  sweep: (dur, gap, speed, type, mz=0) => { let k=0; const y0 = pp().y, dir = Math.random()<.5?1:-1; return { dur:dur+.5, tick(b,t){
    while (k*gap <= Math.min(t,dur)){ const f = (k*gap)/dur, x = dir*(-20 + 40*f);
      shootAt(muzzle(b,mz), tgt(x, y0), speed, type); k++; } } }; },
  spiral: (dur, gap, arms, speed, type) => { let k=0; const c = pp().clone(); return { dur:dur+.4, tick(b,t){
    while (k*gap <= Math.min(t,dur)){
      for (let a=0;a<arms;a++){ const ang = k*.32 + a/arms*TAU, r = 3 + 10*Math.abs(Math.sin(k*.09));
        shootAt(muzzle(b,0), tgt(c.x + Math.cos(ang)*r, c.y + Math.sin(ang)*r*.65), speed, type); }
      k++; } } }; },
  ring: (n, r, speed, type, count=1, gap=.5) => { let k=0; return { dur:count*gap+.5, tick(b,t){
    while (k<count && t>=k*gap){ const cx = pp().x + rand(-3,3), cy = pp().y + rand(-2,2), rot = Math.random()*TAU;
      for (let i=0;i<n;i++){ const a = rot + i/n*TAU; shootAt(muzzle(b,0), tgt(cx + Math.cos(a)*r, cy + Math.sin(a)*r*.7), speed, type); }
      k++; } } }; },
  missiles: (n, gap) => { let k=0; return { dur:n*gap+.6, tick(b,t){
    while (k<n && t>=k*gap){ const o = muzzle(b, 1 + k);
      shootAt(o, tgt(o.x + rand(-14,14), o.y + rand(-6,10), o.z + 30), 34, 'missile'); k++; } } }; },
  summon: (type, n) => { let done=false; return { dur:1.2, tick(b){
    if (done) return; done = true;
    for (let i=0;i<n;i++){ const o = muzzle(b, i+1);
      addEnemy(type, o, { speed: type==='kamikaze' ? 46 : type === 'fighter' ? 40 : 30, fireTimer:rand(1.2,2.4), bx:o.x, by:o.y, phase:Math.random()*TAU, amp:rand(5,9), freq:1 }); } } }; },
  shards: (dur, gap, speed, type) => { let k=0; return { dur:dur+.4, tick(b,t){
    while (k*gap <= Math.min(t,dur)){ const i = 1 + (k % (b.muzzles.length-1));
      shootAt(muzzle(b,i), tgt(pp().x + rand(-1.5,1.5), pp().y + rand(-1.5,1.5)), speed, type); k++; } } }; },
};
function bossPattern(name, p2, k, c) {
  const r = Math.round;
  switch (name) {
    case 'fan':      return PAT.fan((p2?9:7) + r(k*2), 3.0 - k*.4, 52 + k*10, c, p2?3:2, .45);
    case 'burst':    return PAT.burst((p2?8:5) + r(k*3), .16, 64 + k*8, c);
    case 'burstAll': return PAT.burst(4 + r(k*2), .3, 58 + k*8, c, true);
    case 'sweep':    return PAT.sweep(2.0, (p2?.035:.05) - k*.01, 60 + k*8, c, Math.floor(Math.random()*4));
    case 'ring':     return PAT.ring(12 + r(k*6), 5, 48 + k*8, c, p2?3:2, .5);
    case 'spiral':   return PAT.spiral(3, (p2?.05:.07) - k*.015, (p2?4:3) + r(k), 44 + k*8, c);
    case 'shards':   return PAT.shards(2.4, (p2?.08:.12) - k*.03, 58 + k*8, c);
    case 'missiles': return PAT.missiles((p2?8:5) + r(k*3), .25);
    case 'summonD':  return PAT.summon('drone', (p2?5:3) + r(k*2));
    case 'summonK':  return PAT.summon('kamikaze', (p2?5:3) + r(k*2));
    case 'summonF':  return PAT.summon('fighter', (p2?4:3) + r(k*2));
  }
  return PAT.fan(7, 3, 52, c);
}
function spawnBoss() {
  const idx = S.level / 10 - 1, def = BOSSES[idx], b = buildBoss(def), hp = bossHP(idx);
  Object.assign(b, { idx, hp, max:hp, t:0, pat:null, patT:0, cool:1.2, p2:false, entering:true, flash:0, lastIdx:-1 });
  const sc = clamp(camera.aspect/1.2, .66, 1) * .7; b.group.scale.setScalar(sc); b.hit.rx *= sc; b.hit.ry *= sc;
  b.group.position.set(0, 25, -360); scene.add(b.group);
  boss = b;
  ui.bossName.textContent = def[SAVE.lang].toUpperCase(); ui.bossHud.classList.add('on'); ui.sectorTag.style.display = 'none';
  S.phase = 'boss';
}
function updateBoss(dt) {
  const b = boss; b.t += dt; b.anim(b.t);
  const g = b.group;
  if (b.entering) {
    g.position.z += (-70 - g.position.z) * Math.min(1, dt*1.1);
    g.position.y += (2 - g.position.y) * Math.min(1, dt*1.1);
    if (g.position.z > -73) b.entering = false;
  } else {
    const sp = b.p2 ? 1.35 : 1;
    g.position.x = Math.sin(b.t*.45*sp) * 11;
    g.position.y = 4 + Math.sin(b.t*.7*sp) * 3;
    g.position.z = -70 + Math.sin(b.t*.3)*5;
    if (b.pat) {
      b.patT += dt; b.pat.tick(b, b.patT, dt);
      if (b.patT >= b.pat.dur) { b.pat = null; b.cool = (b.p2 ? .55 : 1.0) * (1 - b.idx*.012); }
    } else {
      b.cool -= dt;
      if (b.cool <= 0) {
        const list = b.def.pats.slice(); if (b.p2 && !list.includes('ring')) list.push('ring');
        let idx; do { idx = Math.floor(Math.random()*list.length); } while (list.length > 1 && idx === b.lastIdx);
        b.lastIdx = idx; b.pat = bossPattern(list[idx], b.p2, b.idx/24, b.tint); b.patT = 0;
      }
    }
  }
  g.rotation.set(0, clamp((player.position.x - g.position.x)*.004, -.15, .15), 0);
  b.flash = Math.max(0, b.flash - dt*6);
  b.mats.forEach(m => m.color.setScalar(m.userData.base * (1 + b.flash*.45)));
  if (!b.p2 && b.hp < b.max*.5) {
    b.p2 = true; say(T('mHalf'), 3.5);
    shockRing(g.position, b.tint, 40, .8); S.shake = 1.2; SFX.big();
  }
}
function damageBoss(n, at) {
  const b = boss; if (!b || b.entering || S.phase !== 'boss') return;
  b.hp -= n; b.flash = Math.min(1, b.flash + .25);
  if (Math.random() < .3) explode(at, b.tint, 10, .4, false);
  if (b.hp <= 0) {
    b.hp = 0; S.phase = 'bossDying'; S.phaseT = 0; b.pat = null;
    eBullets.forEach(e => scene.remove(e.mesh)); eBullets.length = 0;
    say(T('mDown'), 3);
  }
}

/* ============================================================
   DAMAGE / EMP
   ============================================================ */
function damagePlayer(amount) {
  if (S.inv > 0 || S.state !== 'playing' || (S.mode === 'vs' && VS.between > 0)) return;
  if (S.shield > 0) {
    const absorbed = Math.min(S.shield, amount); S.shield -= absorbed; amount -= absorbed;
    player.userData.shield.material.opacity = .6;
  }
  if (amount > 0) {
    S.health = Math.max(0, S.health - amount); S.inv = .45;
    ui.red.style.opacity = 1; setTimeout(() => ui.red.style.opacity = 0, 140);
    SFX.hurt();
  } else SFX.hit();
  S.shake = Math.min(1.4, S.shake + 0.4);
  if (S.mode === 'campaign' && S.health < S.maxHp*.3 && !S.lowWarned) { S.lowWarned = true; say(T('mLow'), 3.5); }
  if (S.health <= 0) { if (S.mode === 'vs') vsRoundEnd(false); else playerDied(); }
}
function fireEMP() {
  if (S.state !== 'playing' || S.emp <= 0 || S.mode === 'vs' || paused) return;
  S.emp--; SFX.emp(); S.shake = 1;
  shockRing(player.position, 0xb38cff, 90, .9);
  eBullets.forEach(b => { explode(b.mesh.position, 0xb38cff, 6, .3, false); scene.remove(b.mesh); }); eBullets.length = 0;
  for (let i=enemies.length-1;i>=0;i--){ const e = enemies[i]; e.userData.hp -= 6 * S.rules.hpMul; if (e.userData.hp <= 0) killEnemy(i, true); }
  if (boss) damageBoss(boss.max*.06, boss.group.position);
  toast('EMP BLAST', '#c9a0ff');
}
function killEnemy(i, byPlayer=true) {
  const e = enemies[i], d = e.userData;
  const col = d.type === 'asteroid' ? 0xc8a07a : d.type === 'bomber' ? 0xff7a2a : 0xff8844;
  explode(e.position, col, d.type === 'bomber' ? 140 : 80, d.type === 'bomber' ? 1.8 : 1.2);
  if (d.type === 'bomber') shockRing(e.position, 0xff7a2a, 16, .5);
  SFX.boom();
  if (byPlayer) {
    if (S.phase === 'waves' && d.type !== 'asteroid') S.kills++;
    dropLoot(e);
  }
  scene.remove(e); enemies.splice(i, 1);
}

/* ============================================================
   FLOW — campaign
   ============================================================ */
function clearWorld() {
  [...enemies, ...pBullets.map(b=>b.mesh), ...eBullets.map(b=>b.mesh), ...loot.map(p=>p.g), ...rings.map(r=>r.m)].forEach(o => scene.remove(o));
  explosions.forEach(x => { scene.remove(x.pts); if (x.sp) scene.remove(x.sp); });
  enemies.length = pBullets.length = eBullets.length = explosions.length = loot.length = rings.length = 0;
  if (boss) { scene.remove(boss.group); boss = null; }
  rival.visible = false; removeWingmen(); beamOff();
  ui.bossHud.classList.remove('on'); ui.sectorTag.style.display = '';
}
function hideScreens() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); ui.toast.classList.remove('on'); toastTimer = 0; }
function showHUD(on) {
  ui.hud.classList.toggle('on', on);
  ['muteBtn','pauseBtn','viewBtn'].forEach(id => show(id, on));
  show('empBtn', on && S.mode !== 'vs'); show('itemBar', on && S.mode !== 'vs'); if (on) renderItemBar();
  if (!on) ui.comms.classList.remove('on');
}
function resetRun() {
  S.st = stats(); S.maxHp = S.st.maxHp; S.health = S.maxHp;
  S.shield = 0; S.weapon = 1; S.emp = 1; S.shake = 0; S.inv = 0; S.fireCd = 0;
  S.buffs = { M:0, X:0, R:0, T:0, P:0, A:0 }; S.tmpW = null; S.pvx = 0; S.pvy = 0; removeWingmen(); beamOff();
  player.position.set(0,0,0); player.rotation.set(0,0,0); player.visible = true; pointer.set(0,0);
}
function startLevel(n) {
  hideScreens(); clearWorld(); resetRun();
  S.mode = 'campaign'; S.level = n; S.rules = levelRules(n);
  S.phase = 'waves'; S.kills = 0; S.need = isBossLevel(n) ? Math.ceil(S.rules.need * .5) : S.rules.need;
  S.spawnCd = 1.4; S.phaseT = 0; S.lowWarned = false; S.revived = false; S.runCoins = 0; S.runGold = 0;
  if (SAVE.boosts.shield) { S.shield = 60; SAVE.boosts.shield = 0; }
  if (SAVE.boosts.wpn) { S.weapon = 3; SAVE.boosts.wpn = 0; }
  const sec = Math.ceil(n / 10);
  applyPalette(((sec - 1) * .137 + .72) % 1, sec - 1);
  if (isBossLevel(n)) tex(bossOf(n).key);
  ui.sector.textContent = `${T('level')} ${n} · ${T('sector')} ${sec}`;
  S.state = 'playing'; paused = false;
  toast(`${T('level')} ${n}`, '#7ff0ff');
  say(typeof T('mStart') === 'function' ? T('mStart')(n) : '', 4.5);
  showHUD(true); clock.getDelta();
}
function tryStart(n) {
  initAudio();
  if (SAVE.lives < 1) { S.level = n; S.mode = 'campaign'; openDead('nolives'); return; }
  startLevel(n);
}
function levelCleared() {
  S.state = 'clear'; showHUD(false);
  const n = S.level, bossLv = isBossLevel(n);
  let bc = S.rules.coins, bg = 0;
  if (bossLv) { const idx = n/10 - 1; bc += 200 + idx*50; bg = 3 + Math.floor(idx/3); }
  if (!S.revived && S.health >= S.maxHp * .99) bc += 25;
  SAVE.coins += bc; SAVE.gold += bg; S.runCoins += bc; S.runGold += bg;
  SAVE.unlocked = Math.max(SAVE.unlocked, Math.min(TOTAL_LEVELS, n + 1));
  const last = n >= TOTAL_LEVELS;
  $('clearTitle').textContent = bossLv ? T('bossDefeated') : T('levelClear');
  $('clearText').innerHTML = last ? T('victoryAll') : `${T('level')} ${n} · ${bossLv ? bossOf(n)[SAVE.lang] : T('earned')}`;
  $('clearImg').src = `assets/sprites/${bossLv ? bossOf(n).key : SAVE.sel}.webp`;
  $('clearRewards').innerHTML = `<span class="chip"><span class="coin-i"></span>+${fmt(S.runCoins)}</span>` + (S.runGold ? `<span class="chip"><span class="gold-i"></span>+${fmt(S.runGold)}</span>` : '');
  $('nextBtn').style.display = last ? 'none' : '';
  $('nextBtn').textContent = `${T('next')} · ${n + 1}`;
  hideScreens(); show('clearScreen'); renderWallets();
}
function playerDied() {
  S.state = 'dead';
  explode(player.position, 0x7ff0ff, 160, 2); shockRing(player.position, 0x7ff0ff, 30, .8); player.visible = false; SFX.big();
  SAVE.lives = Math.max(0, SAVE.lives - 1);
  if (SAVE.lives < LIFE_MAX && SAVE.lifeT > Date.now() - 1000) SAVE.lifeT = Date.now();
  setTimeout(() => { if (S.state === 'dead') openDead('dead'); }, 1400);
}
function openDead(mode) {
  showHUD(false); hideScreens();
  $('deadTitle').textContent = mode === 'dead' ? T('destroyed') : T('lives').toUpperCase() + ' 0';
  const noL = SAVE.lives < 1;
  $('deadText').textContent = noL ? T('noLives') : `${T('level')} ${S.level} · ${T('lives')}: ${SAVE.lives}`;
  $('reviveBtn').style.display = mode === 'dead' && !S.revived ? '' : 'none';
  $('retryBtn').style.display = noL ? 'none' : '';
  $('retryBtn').textContent = `${T('retry')} · ${T('level')} ${S.level}`;
  $('adLifeBtn').style.display = noL ? '' : 'none';
  $('buyLifeBtn').style.display = noL ? '' : 'none';
  $('deadScreen').dataset.mode = mode;
  show('deadScreen'); renderWallets();
}
function revive() {
  SAVE.lives = Math.min(9, SAVE.lives + 1);   // ad revive: life refund
  hideScreens(); S.revived = true; S.state = 'playing';
  S.health = S.maxHp; S.shield = 60; S.inv = 2.5; player.visible = true;
  eBullets.forEach(b => scene.remove(b.mesh)); eBullets.length = 0;
  shockRing(player.position, 0x7ff0ff, 40, .8); toast(T('pShield'), '#8fb0ff');
  showHUD(true); clock.getDelta();
}
function goHome() {
  clearWorld(); S.state = 'menu'; S.mode = 'campaign'; paused = false;
  player.visible = true; player.position.set(0,0,0);
  showHUD(false); hideScreens(); show('menu'); renderMenu();
}

let paused = false;
function togglePause() {
  if (S.state !== 'playing') return;
  paused = !paused; show('pauseScreen', paused);
  if (!paused) clock.getDelta();
}
function toggleMute() { SAVE.snd = SAVE.snd ? 0 : 1; $('muteBtn').textContent = SAVE.snd ? '♪' : '×'; renderSettings(); }

/* ============================================================
   VS MODE
   ============================================================ */
function startVs(type) {
  initAudio(); hideScreens(); clearWorld(); resetRun();
  S.mode = 'vs'; VS.type = type; VS.round = 1; VS.p1 = 0; VS.p2 = 0; VS.over = false;
  S.rules = levelRules(1); S.phase = 'vs'; S.state = 'playing'; paused = false;
  applyPalette(.97, 3);
  ui.bossHud.classList.add('on'); ui.sectorTag.style.display = 'none';
  startRound(); showHUD(true);
  say(T('mVs'), 4);
  clock.getDelta();
}
function startRound() {
  eBullets.forEach(b => scene.remove(b.mesh)); eBullets.length = 0;
  pBullets.forEach(b => scene.remove(b.mesh)); pBullets.length = 0;
  if (VS.type === '2p') { S.maxHp = 100; S.weapon = 1; VS.max = 100; }
  else { S.maxHp = S.st.maxHp; S.weapon = 2; VS.max = 400 + (VS.round - 1) * 50; }
  S.health = S.maxHp; S.shield = 0; VS.hp = VS.max; S.inv = 1;
  rival.visible = true; rival.position.set(0, 3, -55); VS.tx = 0; VS.ty = 3; VS.fireCd = 1.2; VS.between = 0;
  player.visible = true;
  ui.bossName.textContent = `${VS.type === '2p' ? T('p2') : T('rival')} · ${T('round')} ${VS.round} · ${VS.p1}-${VS.p2}`;
  toast(`${T('round')} ${VS.round}`, '#ff7ac4');
}
function vsRoundEnd(p1won) {
  if (VS.between > 0 || VS.over) return;
  if (p1won) { VS.p1++; explode(rival.position, 0xff2244, 200, 2.5); shockRing(rival.position, 0xff2244, 40, .8); rival.visible = false; }
  else { VS.p2++; explode(player.position, 0x7ff0ff, 160, 2); shockRing(player.position, 0x7ff0ff, 30, .8); player.visible = false; }
  SFX.big(); S.shake = 1.3;
  ui.bossName.textContent = `${VS.type === '2p' ? T('p2') : T('rival')} · ${T('round')} ${VS.round} · ${VS.p1}-${VS.p2}`;
  if (VS.p1 >= 2 || VS.p2 >= 2) { VS.over = true; VS.between = 2.2; }
  else { VS.between = 2.4; VS.round++; }
}
function endVs() {
  S.state = 'vsEnd'; showHUD(false);
  const win = VS.p1 > VS.p2;
  let c = 0, g = 0;
  if (VS.type === 'cpu') { c = win ? 150 : 30; g = win ? 2 : 0; } else c = 40;
  SAVE.coins += c; SAVE.gold += g;
  $('vsEndTitle').textContent = VS.type === '2p' ? (win ? T('p1wins') : T('p2wins')) : (win ? T('youWin') : T('youLose'));
  $('vsEndText').textContent = `${VS.p1} - ${VS.p2}`;
  $('vsRewards').innerHTML = `<span class="chip"><span class="coin-i"></span>+${c}</span>` + (g ? `<span class="chip"><span class="gold-i"></span>+${g}</span>` : '');
  hideScreens(); show('vsEnd'); renderWallets();
}
function updateVs(dt) {
  const r = rival, xr = xRange();
  if (VS.between > 0) {
    VS.between -= dt;
    if (VS.between <= 0) { if (VS.over) { endVs(); return; } startRound(); }
    return;
  }
  // movement
  if (VS.type === '2p') {
    const kx = (keys.ArrowRight?1:0) - (keys.ArrowLeft?1:0), ky = (keys.ArrowUp?1:0) - (keys.ArrowDown?1:0);
    VS.tx = clamp(VS.tx + kx*dt*22, -xr, xr); VS.ty = clamp(VS.ty + ky*dt*16, -6, 10);
  } else {
    VS.aiT -= dt; VS.dodgeT -= dt;
    if (VS.aiT <= 0) { VS.aiT = rand(.9, 2.2); VS.tx = clamp(player.position.x + rand(-10,10), -xr, xr); VS.ty = rand(-4, 9); }
    if (VS.dodgeT <= 0) {
      VS.dodgeT = .15;
      for (const b of pBullets) {
        const p = b.mesh.position;
        if (p.z > r.position.z && p.z < r.position.z + 70 && Math.abs(p.x - r.position.x) < 5 && Math.abs(p.y - r.position.y) < 3.2 && Math.random() < .55 + VS.round*.08) {
          const dir = Math.sign(r.position.x - p.x) || (Math.random() < .5 ? -1 : 1);
          VS.tx = clamp(r.position.x + dir*rand(6,10), -xr, xr); VS.aiT = .7; break;
        }
      }
    }
  }
  const px = r.position.x;
  r.position.x += (VS.tx - r.position.x) * Math.min(1, dt * (VS.type === '2p' ? 10 : 3.2));
  r.position.y += (VS.ty - r.position.y) * Math.min(1, dt * (VS.type === '2p' ? 10 : 2.6));
  r.position.z = -55 + Math.sin(S.time*.8)*2;
  const vx = (r.position.x - px) / Math.max(dt, 1e-4);
  r.rotation.z += (clamp(vx*.02, -.5, .5) - r.rotation.z) * Math.min(1, dt*8);
  r.userData.core.scale.setScalar(2.6 + Math.sin(S.time*10)*.6);
  r.userData.body.material.color.setScalar(.85 * (1 + (r.userData.flash || 0)*.6));
  r.userData.flash = Math.max(0, (r.userData.flash || 0) - dt*6);
  // firing
  VS.fireCd -= dt;
  if (VS.fireCd <= 0) {
    const o = r.position, red = 0xff2244;
    if (VS.type === '2p') {
      for (const x of [-1.8, 1.8]) shootAt(_t.set(o.x + x, o.y - .3, o.z + 2), tgt(o.x + x, o.y - .3, 40), 110, red, 1/9);
      VS.fireCd = .14;
    } else {
      const m = Math.random(), lv = VS.round;
      if (m < .45) { for (const x of [-1.5, 1.5]) shootAt(_t.set(o.x + x, o.y, o.z + 2), tgt(pp().x + x*.4, pp().y), 70 + lv*6, red, .9); VS.fireCd = rand(.45, .75) - lv*.05; }
      else if (m < .75) { for (const x of [-1.8, 1.8]) shootAt(_t.set(o.x + x, o.y, o.z + 2), tgt(o.x + x, o.y, 40), 95, red, .9); VS.fireCd = rand(.25, .4); }
      else { for (let i=0;i<5+lv;i++) shootAt(_t.set(o.x, o.y, o.z + 2), tgt(pp().x + (i - (4+lv)/2)*3, pp().y), 60 + lv*5, 0xff5db1, .8); VS.fireCd = rand(.9, 1.3); }
    }
  }
}
const xRange = () => Math.max(7, 16*Math.min(1, camera.aspect/1.3));

/* ============================================================
   POST
   ============================================================ */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .95, .65, .55);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ============================================================
   UPDATE
   ============================================================ */
function update(dt) {
  S.time += dt;
  stars.rotation.y += dt*.004; planet.rotation.y += dt*.01; updateBg(dt, S.time);
  const pulse = .85 + Math.sin(S.time*12)*.18;
  player.userData.glows.forEach(f => f.scale.setScalar(2.4*pulse));
  const dp = dust.geometry.attributes.position.array, dSpeed = S.state === 'playing' ? 140 : 40;
  for (let i=0;i<DUST;i++){ dp[i*3+2] += dSpeed*dt; if (dp[i*3+2] > 30) { dp[i*3+2] = -320; dp[i*3] = rand(-70,70); dp[i*3+1] = rand(-40,45); } }
  dust.geometry.attributes.position.needsUpdate = true;
  if (commsTimer > 0) {
    commsTimer -= dt;
    if (typeIdx < typeMsg.length) { typeIdx = Math.min(typeMsg.length, typeIdx + dt*60); ui.commsText.textContent = typeMsg.slice(0, Math.floor(typeIdx)); }
    if (commsTimer <= 0) ui.comms.classList.remove('on');
  }
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) ui.toast.classList.remove('on'); }
  updateFX(dt);
  if (player.visible) emitTrail(dt);

  if (S.state === 'menu') {
    player.position.x = Math.sin(S.time*.6)*4; player.position.y = Math.sin(S.time*.9)*1.5;
    player.rotation.z = -Math.cos(S.time*.6)*.35;
    updateCamera(dt); return;
  }
  if (S.state !== 'playing') { updateCamera(dt); return; }
  musicTick();
  for (const k in S.buffs) S.buffs[k] = Math.max(0, S.buffs[k] - dt);
  const edt = S.buffs.T > 0 ? dt * .45 : dt;   // slow time for enemies

  /* ---------- PLAYER ---------- */
  const two = S.mode === 'vs' && VS.type === '2p';
  const kx = (keys.KeyD || (!two && keys.ArrowRight) ? 1 : 0) - (keys.KeyA || (!two && keys.ArrowLeft) ? 1 : 0);
  const ky = (keys.KeyW || (!two && keys.ArrowUp) ? 1 : 0) - (keys.KeyS || (!two && keys.ArrowDown) ? 1 : 0);
  if (kx || ky) { pointer.x = clamp(pointer.x + kx*dt*1.8, -1, 1); pointer.y = clamp(pointer.y + ky*dt*1.8, -1, 1); }
  const alive = S.mode !== 'vs' || VS.between <= 0 || player.visible;
  const xr = xRange(), tx = pointer.x*xr, ty = pointer.y < 0 ? pointer.y*5 : pointer.y*8, prevX = player.position.x, prevY = player.position.y;
  const lerp = Math.min(1, dt * S.st.speed);
  player.position.x += (tx - player.position.x) * lerp;
  player.position.y += (ty - player.position.y) * lerp;
  const dx = (player.position.x - prevX) / Math.max(dt, 1e-4) * .016, dy = (player.position.y - prevY) / Math.max(dt,1e-4) * .016;
  S.pvx += (dx/.016 - S.pvx) * Math.min(1, dt*5); S.pvy += (dy/.016 - S.pvy) * Math.min(1, dt*5);
  player.rotation.z += (-dx*.7 - player.rotation.z) * Math.min(1, dt*8);
  player.rotation.y += (clamp(-dx*.2, -.35, .35) - player.rotation.y) * Math.min(1, dt*8);
  player.rotation.x += (clamp(-dy*.2, -.3, .3) - player.rotation.x) * Math.min(1, dt*8);
  S.inv = Math.max(0, S.inv - dt);
  if (alive && (S.mode !== 'vs' || VS.between <= 0)) player.visible = S.inv <= 0 || Math.floor(S.inv*20) % 2 === 0;
  const sh = player.userData.shield.material;
  sh.opacity += ((S.shield > 0 ? .12 + .1*Math.sin(S.time*6) : 0) - sh.opacity) * Math.min(1, dt*6);
  const mr = player.userData.magnetRing;
  mr.material.opacity = S.buffs.M > 0 ? .35 + .2*Math.sin(S.time*8) : 0; mr.rotation.z += dt*2; mr.scale.setScalar(1 + .08*Math.sin(S.time*5));

  /* ---------- FIRE ---------- */
  S.fireCd -= dt;
  if (S.fireCd <= 0 && (S.mode !== 'vs' || VS.between <= 0)) {
    firePlayer();
    S.fireCd = two ? .14 : S.st.fire * WPN[curWeapon()].rate * (S.weapon >= 5 ? .8 : 1) * (S.buffs.R > 0 ? .5 : 1);
  }

  /* ---------- PHASES ---------- */
  if (S.mode === 'vs') updateVs(dt);
  else if (S.phase === 'waves') {
    S.spawnCd -= edt;
    const cap = Math.min(13, 5 + Math.floor(S.level/12));
    if (S.spawnCd <= 0 && enemies.length < cap) { spawnWave(); S.spawnCd = Math.max(.6, S.rules.spawn*1.9 - S.kills*.01); }
    if (S.kills >= S.need) {
      if (isBossLevel(S.level)) { S.phase = 'warn'; S.phaseT = 0; say(T('mBoss'), 4); }
      else { S.phase = 'outro'; S.phaseT = 1.4; }
    }
  } else if (S.phase === 'warn') {
    S.phaseT += dt;
    if (S.phaseT > 1.6 && !$('bossIntro').classList.contains('on') && S.phaseT < 2) {
      const def = bossOf(S.level);
      $('bossImg').src = `assets/sprites/${def.key}.webp`;
      $('bossTitle').textContent = `${T('sector')} ${S.level/10} · ${def[SAVE.lang].toUpperCase()}`;
      $('bossDesc').textContent = SAVE.lang === 'hi' ? def.dHi : def.dEn;
      const img = $('bossImg'); img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
      show('bossIntro'); SFX.warn();
    }
    if (S.phaseT > 5) { show('bossIntro', false); spawnBoss(); }
  } else if (S.phase === 'boss') {
    updateBoss(edt);
  } else if (S.phase === 'bossDying') {
    S.phaseT += dt; boss.t += dt; boss.anim(boss.t);
    boss.group.position.y -= dt*2; boss.group.rotation.z += dt*.4;
    boss.flash = Math.random(); boss.mats.forEach(m => m.color.setScalar(m.userData.base * (1 + boss.flash*1.2)));
    if (Math.random() < dt*14) {
      const p = boss.group.position.clone().add(new THREE.Vector3(rand(-10,10), rand(-8,8), rand(-4,4)));
      explode(p, Math.random()<.5 ? boss.tint : 0xffb066, 60, 1.4); SFX.boom(); S.shake = Math.min(1.2, S.shake+.2);
    }
    if (S.phaseT > 2.6) {
      const p = boss.group.position.clone();
      explode(p, 0xffffff, 260, 3.5); explode(p, boss.tint, 200, 2.6); shockRing(p, boss.tint, 70, 1.1); SFX.big(); S.shake = 1.4;
      scene.remove(boss.group);
      // treasure chest
      p.z = -45;
      for (let i=0;i<24;i++) spawnLoot('coin', p, null, coinValue() + 2);
      for (let i=0;i<3 + Math.floor(boss.idx/4);i++) spawnLoot('gold', p, null, 1);
      spawnLoot('pu', p, 'W'); spawnLoot('pu', p, 'H'); spawnLoot('pu', p, 'P');
      const ik = Object.keys(ITEM_DEF)[Math.floor(Math.random()*4)]; SAVE.items[ik]++; renderItemBar();
      toast(T('pChest'), '#ffd24d');
      ui.bossHud.classList.remove('on');
      S.phase = 'outro'; S.phaseT = 0;
    }
  } else if (S.phase === 'outro') {
    S.phaseT += dt;
    if (S.phaseT > 3.6 || (S.phaseT > 1.6 && loot.length === 0)) { if (boss) { boss = null; } levelCleared(); return; }
  }

  /* ---------- ENEMIES (unpredictable AI) ---------- */
  const skill = Math.min(.85, .38 + S.level*.004);
  for (let i=enemies.length-1;i>=0;i--){
    const e = enemies[i], d = e.userData; d.t += edt;
    const ep = e.position;
    if (d.type === 'asteroid') {
      ep.z += d.speed*edt; e.rotation.x += d.spin.x*edt; e.rotation.y += d.spin.y*edt;
    } else if (d.type === 'kamikaze') {
      if (!d.st) { d.st = 'in'; d.zt = rand(-95, -60); d.wait = rand(.4, 1.8); d.tx = ep.x; d.ty = ep.y; }
      if (d.st === 'in') {
        ep.z += (d.zt - ep.z) * Math.min(1, edt*1.8); ep.x += Math.sin(d.t*3 + d.phase0)*edt*6;
        if (Math.abs(ep.z - d.zt) < 3) d.st = 'aim';
      } else if (d.st === 'aim') {
        d.wait -= edt; ep.x += (Math.sin(d.t*9)*.8)*edt*8;
        d.gl.material.color.setHex(Math.floor(d.t*12) % 2 ? 0xff2244 : 0xffd24d); d.gl.scale.setScalar(SPR_SIZE.kamikaze*(.7 + Math.random()*.3));
        if (d.wait <= 0) {
          d.st = 'dive'; const lead = .55;
          _t.set(player.position.x + (S.pvx||0)*lead + rand(-2,2), player.position.y + (S.pvy||0)*lead, player.position.z);
          d.dir = new THREE.Vector3().subVectors(_t, ep).normalize(); d.speed *= 1.35;
        }
      } else {
        if (ep.z < -18) { _v.subVectors(player.position, ep).normalize(); d.dir.lerp(_v, Math.min(1, edt*.9)).normalize(); }
        ep.addScaledVector(d.dir, d.speed*edt);
      }
      e.rotation.set(0, 0, d.dir ? -d.dir.x*.8 : 0); d.body.rotation.z = Math.sin(d.t*14)*.12;
    } else {
      // fighters / drones / bombers: hold a combat depth, weave, strafe, dodge bullets, then retreat
      if (!d.st) { d.st = 'in'; d.zt = d.type === 'bomber' ? rand(-110, -85) : rand(-105, -55); d.tx = ep.x; d.ty = ep.y; d.mt = 0; d.vx = 0; d.vy = 0; d.life = rand(13, 20); d.dodgeCd = 0; }
      d.mt -= edt; d.dodgeCd -= edt;
      if (d.st === 'in') { ep.z += (d.zt - ep.z) * Math.min(1, edt*(d.type === 'bomber' ? .8 : 1.4)); if (Math.abs(ep.z - d.zt) < 4) d.st = 'fight'; }
      if (d.st === 'fight' && d.t > d.life) d.st = 'out';
      if (d.st === 'out') { ep.y += edt*22; ep.z -= edt*30; }
      if (d.mt <= 0 && d.st !== 'out') {
        const xr = xRange() + 4, m = Math.random();
        if (m < .35) { d.tx = rand(-xr, xr); d.ty = rand(-6, 9); d.mt = rand(1, 2.2); }                     // reposition
        else if (m < .6) { d.tx = clamp(player.position.x + rand(-8, 8), -xr, xr); d.ty = player.position.y + rand(-3, 5); d.mt = rand(.8, 1.6); } // hunt
        else if (m < .8) { d.tx = clamp(ep.x + (Math.random()<.5?-1:1)*rand(8, 16), -xr, xr); d.mt = rand(.5, 1); }  // dash
        else { d.mt = rand(.6, 1.2); }                                                                      // hover
        if (d.st === 'fight' && Math.random() < .25) d.zt = clamp(d.zt + rand(-20, 20), -120, -50);
      }
      // dodge incoming player bullets
      if (d.dodgeCd <= 0 && d.st === 'fight') {
        for (const b of pBullets) {
          const bp = b.mesh.position, gap = ep.z - bp.z;
          if (gap < 0 && gap > -55 && Math.abs(bp.x - ep.x) < d.r + 1.6 && Math.abs(bp.y - ep.y) < d.r + 1.6) {
            if (Math.random() < skill) { const s = bp.x > ep.x ? -1 : 1; d.tx = ep.x + s*rand(6, 11); d.ty = ep.y + rand(-3, 3); d.mt = rand(.5, .9); d.boost = .45; }
            d.dodgeCd = rand(.5, 1.1); break;
          }
        }
      }
      const acc = d.boost > 0 ? 7 : d.type === 'bomber' ? 1.4 : 2.6; d.boost = (d.boost || 0) - edt;
      const px = ep.x;
      d.vx += ((d.tx - ep.x)*acc - d.vx) * Math.min(1, edt*4); d.vy += ((d.ty - ep.y)*acc - d.vy) * Math.min(1, edt*4);
      ep.x += d.vx*edt; ep.y += d.vy*edt;
      if (d.type === 'drone') { ep.x += Math.sin(d.t*2.4 + d.phase0)*edt*5; d.body.rotation.z = d.t*1.5; }
      ep.z += Math.sin(d.t*.9 + d.phase0)*edt*4;
      const vx = (ep.x - px)/Math.max(edt,1e-4);
      e.rotation.set(0, clamp(vx*.01, -.4, .4), clamp(-vx*.03, -.7, .7));
      if (d.gl) d.gl.material.opacity = .45 + Math.random()*.3;
      // varied fire patterns, incl. lead shots that predict your movement
      d.fireTimer -= edt;
      if (d.fireTimer <= 0 && d.st === 'fight') {
        const P_ = player.position, m = Math.random(), lead = (P_.z - ep.z) / 56;
        if (d.type === 'bomber') {
          if (m < .5) { for (let k=-2;k<=2;k++) shootAt(ep, tgt(P_.x + k*3.5, P_.y), 44, 0xff9a2e); }
          else { for (let k=0;k<3;k++) setTimeout(() => { if (enemies.includes(e) && S.state === 'playing') shootAt(ep, tgt(P_.x + (S.pvx||0)*.5, P_.y), 52, 0xff9a2e, 1.3); }, k*160); }
          d.fireTimer = rand(1.3, 2.2);
        } else if (m < .4) { shootAt(ep, tgt(P_.x, P_.y), 56, 0xff3355); d.fireTimer = rand(.9, 2.2) / S.rules.bulletMul; }
        else if (m < .7) { shootAt(ep, tgt(P_.x + (S.pvx||0)*lead, P_.y + (S.pvy||0)*lead), 60, 0xff3355); d.fireTimer = rand(1, 2.4) / S.rules.bulletMul; }
        else if (m < .88) { for (let k=0;k<3;k++) setTimeout(() => { if (enemies.includes(e) && S.state === 'playing') shootAt(ep, tgt(player.position.x, player.position.y), 62, 0xff5577, .8); }, k*130); d.fireTimer = rand(1.6, 2.8) / S.rules.bulletMul; }
        else { for (let k=-1;k<=1;k++) shootAt(ep, tgt(P_.x + k*4, P_.y), 50, 0xff3355, .9); d.fireTimer = rand(1.6, 2.6) / S.rules.bulletMul; }
      }
    }
    // ramming hurts — both ways
    if (ep.distanceTo(player.position) < d.r + 1.6) {
      const dmg = { drone:24, fighter:28, bomber:40, kamikaze:32, asteroid:22 }[d.type];
      damagePlayer(dmg); S.shake = Math.min(1.6, S.shake + .8); killEnemy(i, d.type === 'kamikaze' ? false : true); continue;
    }
    if (ep.z > 30 || ep.y > 45) { scene.remove(e); enemies.splice(i,1); }
  }

  /* ---------- PLAYER BULLETS ---------- */
  updateBeam(dt); updateWingmen(dt);
  for (let i=pBullets.length-1;i>=0;i--){
    const b = pBullets[i], bp = b.mesh.position;
    b.t += dt;
    if (b.homing && b.t > .15) {
      let best = null, bd = 1e9;
      for (const e of enemies) { if (e.position.z < bp.z) { const dd = e.position.distanceToSquared(bp); if (dd < bd) { bd = dd; best = e.position; } } }
      if (!best && boss && S.phase === 'boss' && !boss.entering) best = boss.group.position;
      if (!best && S.mode === 'vs' && rival.visible) best = rival.position;
      if (best) { _v.subVectors(best, bp).normalize().multiplyScalar(150); b.vel.lerp(_v, Math.min(1, dt*3.5)); b.mesh.lookAt(_t.copy(bp).add(b.vel)); }
    }
    if (b.wob !== undefined) bp.x += Math.cos(b.t*14 + b.wob) * 9 * dt;
    bp.addScaledVector(b.vel, dt);
    const dmg = (two ? 1 : S.st.dmg) * (b.dmg || 1);
    let hit = false;
    if (S.mode === 'vs') {
      const r = rival.position;
      if (rival.visible && VS.between <= 0 && Math.abs(bp.z - r.z) < 4 && Math.abs(bp.x - r.x) < 5 && Math.abs(bp.y - r.y) < 3) {
        VS.hp -= dmg; rival.userData.flash = 1; hit = true;
        if (Math.random() < .4) explode(bp, 0xff5d7a, 10, .4, false); SFX.hit();
        if (VS.hp <= 0) { VS.hp = 0; vsRoundEnd(true); }
      }
    } else {
      for (let j=enemies.length-1;j>=0;j--){
        const e = enemies[j];
        if (b.last === e) continue;
        if (bp.distanceTo(e.position) < e.userData.r + (b.hitR || 0)) {
          e.userData.hp -= dmg;
          if (e.userData.hp <= 0) killEnemy(j, true);
          else { explode(bp, b.mesh.material.color.getHex(), 10, .4, false); SFX.hit(); }
          if (b.pierce > 0) { b.pierce--; b.last = e; } else hit = true;
          break;
        }
      }
      if (!hit) for (let j=eBullets.length-1;j>=0;j--){
        const m = eBullets[j];
        if (m.B.homing && bp.distanceTo(m.mesh.position) < 1.8) {
          explode(m.mesh.position, 0xffd24d, 30, .7); scene.remove(m.mesh); eBullets.splice(j,1); hit = true;
          if (Math.random() < .3) spawnLoot('coin', m.mesh.position, null, 1);
          break;
        }
      }
      if (!hit && boss && S.phase === 'boss' && !boss.entering) {
        const g = boss.group.position, h = boss.hit;
        const nx = (bp.x-g.x)/h.rx, ny = (bp.y-g.y)/h.ry, nz = (bp.z-g.z)/h.rz;
        if (nx*nx + ny*ny + nz*nz < 1) { damageBoss(dmg, bp); hit = true; }
      }
    }
    if (hit || bp.z < -340 || b.t > 4) { scene.remove(b.mesh); pBullets.splice(i,1); }
  }

  /* ---------- ENEMY BULLETS ---------- */
  for (let i=eBullets.length-1;i>=0;i--){
    const b = eBullets[i], m = b.mesh; b.life += edt;
    if (b.B.homing && b.life > .5 && b.life < 3.2) {
      _v.subVectors(player.position, m.position).normalize().multiplyScalar(b.speed*1.5);
      b.vel.lerp(_v, Math.min(1, edt*1.4));
      m.lookAt(_t.copy(m.position).add(b.vel));
    }
    m.position.addScaledVector(b.vel, edt);
    if (m.position.distanceTo(player.position) < b.B.r + 1.5) {
      explode(m.position, b.B.mat.color.getHex(), 26, .6);
      scene.remove(m); eBullets.splice(i,1); damagePlayer(b.dmg); continue;
    }
    if (m.position.z > 35 || b.life > 7) { scene.remove(m); eBullets.splice(i,1); }
  }

  /* ---------- LOOT ---------- */
  const magR = S.buffs.M > 0 ? 999 : S.st.magnet;
  for (let i=loot.length-1;i>=0;i--){
    const l = loot[i], g = l.g; l.t += dt;
    const d = g.position.distanceTo(player.position);
    if (d < magR && (S.buffs.M > 0 || g.position.z > -40)) {
      _v.subVectors(player.position, g.position).normalize();
      g.position.addScaledVector(_v, (S.buffs.M > 0 ? 70 : 34 + (magR - d)*3) * dt);
    } else {
      l.vel.multiplyScalar(1 - dt*1.8);
      g.position.addScaledVector(l.vel, dt); g.position.z += 24*dt;
    }
    if (l.kind === 'coin') g.rotation.y = l.t*5;
    else if (l.kind === 'gold') { g.rotation.set(Math.sin(l.t*2)*.3, l.t*2.5, 0); }
    else { g.userData.gem.rotation.set(l.t*1.5, l.t*2, 0); g.userData.ring.rotation.set(Math.PI/2 + Math.sin(l.t*2)*.4, l.t*3, 0); }
    if (d < 3.2) { collectLoot(l); scene.remove(g); loot.splice(i,1); continue; }
    if (g.position.z > 30) { scene.remove(g); loot.splice(i,1); }
  }

  updateCamera(dt);
  updateHUD();
}

function updateFX(dt) {
  for (let i=explosions.length-1;i>=0;i--){
    const x = explosions[i]; x.life += dt;
    const a = x.pts.geometry.attributes.position;
    for (let k=0;k<x.vel.length;k++){
      x.vel[k].multiplyScalar(1 - dt*2.2);
      a.array[k*3] += x.vel[k].x*dt; a.array[k*3+1] += x.vel[k].y*dt; a.array[k*3+2] += x.vel[k].z*dt;
    }
    a.needsUpdate = true;
    const t = x.life / x.max;
    x.pts.material.opacity = Math.max(0, 1-t); x.pts.material.size = x.base*(1 - t*.6);
    if (x.sp) { x.sp.scale.setScalar(2 + t*7*x.power); x.sp.material.opacity = Math.max(0, .8 - t*2.2); }
    if (x.life >= x.max) {
      scene.remove(x.pts); x.pts.geometry.dispose(); x.pts.material.dispose();
      if (x.sp) { scene.remove(x.sp); x.sp.material.dispose(); }
      explosions.splice(i,1);
    }
  }
  for (let i=rings.length-1;i>=0;i--){
    const r = rings[i]; r.life += dt; const t = r.life/r.dur;
    r.m.scale.setScalar(1 + t*r.maxScale); r.m.material.opacity = Math.max(0, .9*(1-t));
    if (t >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i,1); }
  }
}
let fppOn = null;
function applyView() {
  const f = SAVE.view === 'fpp' && S.state === 'playing';
  if (f !== fppOn) {
    fppOn = f; const u = player.userData;
    u.body.visible = false; u.shield.visible = !f; u.glows.forEach(gl => gl.visible = !f);
    document.body.classList.toggle('fpp', f);
  }
  document.body.classList.toggle('fppShield', f && S.shield > 0);
}
function setView(v) {
  SAVE.view = v === 'fpp' ? 'fpp' : 'tpp'; fppOn = null; applyView();
  $('viewBtn').textContent = SAVE.view.toUpperCase();
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === SAVE.view));
  if (S.state === 'playing') toast(SAVE.view === 'fpp' ? T('fppName') : T('tppName'), '#7ff0ff');
}
function updateCamera(dt) {
  applyView(); updateCamCore(dt); updateShipDom();
}
function updateCamCore(dt) {
  if (fppOn) {
    const p = player.position;
    camera.position.set(p.x, p.y + .7, p.z + 1.2);
    if (S.shake > .001) {
      camera.position.x += (Math.random()-.5)*S.shake*.6; camera.position.y += (Math.random()-.5)*S.shake*.6;
      S.shake = Math.max(0, S.shake - dt*3.2);
    }
    camera.lookAt(p.x + player.rotation.y*-8, p.y + .5 + player.rotation.x*6, p.z - 80);
    camera.rotateZ(player.rotation.z * .55);
    return;
  }
  camera.position.x += (player.position.x*.32 - camera.position.x) * Math.min(1, dt*4);
  camera.position.y += (7 + player.position.y*.32 - camera.position.y) * Math.min(1, dt*4);
  camera.position.z = 20;
  if (S.shake > .001) {
    camera.position.x += (Math.random()-.5)*S.shake; camera.position.y += (Math.random()-.5)*S.shake;
    S.shake = Math.max(0, S.shake - dt*3.2);
  }
  camera.lookAt(player.position.x*.3, player.position.y*.3, player.position.z - 26);
}

/* ============================================================
   LIVES REGEN + LOOP
   ============================================================ */
let walletT = 0;
function lifeTick(dt) {
  const now = Date.now();
  if (SAVE.lives >= LIFE_MAX) SAVE.lifeT = now;
  else while (SAVE.lives < LIFE_MAX && now - SAVE.lifeT >= LIFE_MS) { SAVE.lives++; SAVE.lifeT += LIFE_MS; }
  walletT -= dt;
  if (walletT <= 0) { walletT = 1; if (S.state !== 'playing') renderWallets(); }
}
const clock = new THREE.Clock();
let manual = false;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  lifeTick(dt);
  if (!manual && !paused) update(dt);
  composer.render();
}
animate();

/* ============================================================
   MENUS / SHOP / HANGAR / MAP / SETTINGS
   ============================================================ */
function renderWallets() {
  let timer = '';
  if (SAVE.lives < LIFE_MAX) {
    const ms = Math.max(0, LIFE_MS - (Date.now() - SAVE.lifeT)), m = Math.floor(ms/60000), s = Math.floor(ms/1000) % 60;
    timer = ` <small class="num">${T('nextLife')} ${m}:${String(s).padStart(2,'0')}</small>`;
  }
  const html = `<span class="chip"><span class="coin-i"></span><b class="num">${fmt(SAVE.coins)}</b></span>`
    + `<span class="chip"><span class="gold-i"></span><b class="num">${fmt(SAVE.gold)}</b></span>`
    + `<span class="chip"><span class="heart">♥</span><b class="num">${SAVE.lives}/${LIFE_MAX}</b>${timer}</span>`;
  document.querySelectorAll('.wallet').forEach(w => { if (w.innerHTML !== html) w.innerHTML = html; });
}
function applyLang() {
  document.documentElement.lang = SAVE.lang;
  document.querySelectorAll('[data-t]').forEach(el => { const v = T(el.dataset.t); if (typeof v === 'string') el.textContent = v; });
  document.querySelectorAll('.langBtn').forEach(b => b.textContent = SAVE.lang === 'hi' ? 'EN | हिं ✓' : 'EN ✓ | हिं');
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === SAVE.lang));
  renderMenu(); renderMap(); renderHangar(); renderShop(); renderSettings(); renderWallets();
  if (boss) ui.bossName.textContent = boss.def[SAVE.lang].toUpperCase();
  if (S.state === 'playing' && S.mode === 'campaign') ui.sector.textContent = `${T('level')} ${S.level} · ${T('sector')} ${Math.ceil(S.level/10)}`;
}
function renderMenu() { $('playLvl').textContent = `${T('level')} ${SAVE.unlocked}`; }

let mapSector = 1;
function renderMap() {
  const maxSec = Math.ceil(SAVE.unlocked / 10);
  $('sectorTabs').innerHTML = BOSSES.map((b, i) => `<button data-sec="${i+1}" class="${i+1 === mapSector ? 'on' : ''}" ${i+1 > maxSec ? 'disabled' : ''}>${i+1}</button>`).join('');
  const bd = BOSSES[mapSector - 1];
  $('sectorBanner').innerHTML = `<img src="assets/sprites/${bd.key}.webp" alt=""><div><span>${T('sector')} ${mapSector} · BOSS ${T('level')} ${mapSector*10}</span><b>${bd[SAVE.lang].toUpperCase()}</b><span>${SAVE.lang === 'hi' ? bd.dHi : bd.dEn}</span></div>`;
  let h = '';
  for (let i=1;i<=10;i++){
    const n = (mapSector-1)*10 + i, bossLv = i === 10, locked = n > SAVE.unlocked;
    const cls = [bossLv ? 'boss' : '', n < SAVE.unlocked ? 'done' : '', n === SAVE.unlocked ? 'cur' : ''].join(' ');
    h += `<button data-lvl="${n}" class="${cls}" ${locked ? 'disabled' : ''}>${bossLv ? `<img src="assets/sprites/${bd.key}.webp" alt="">` : ''}<span class="num">${n}</span>${locked ? `<small>${T('locked')}</small>` : n < SAVE.unlocked ? '<small>✓</small>' : ''}</button>`;
  }
  $('levelGrid').innerHTML = h;
}
$('sectorTabs').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (!b || b.disabled) return; SFX.click(); mapSector = +b.dataset.sec; renderMap(); });
$('levelGrid').addEventListener('click', e => { const b = e.target.closest('[data-lvl]'); if (!b || b.disabled) return; tryStart(+b.dataset.lvl); });

const priceHTML = (cost, cur) => `<span class="price"><span class="${cur === 'gold' ? 'gold-i' : 'coin-i'}"></span>${fmt(cost)}</span>`;
function renderHangar() {
  const bar = (v) => `<span class="sb"><i style="width:${Math.round(clamp(v,0,1)*100)}%"></i></span>`;
  $('shipGrid').innerHTML = SHIPS.map(s => {
    const own = SAVE.owned.includes(s.key), sel = SAVE.sel === s.key;
    const btn = own ? (sel ? `<button class="cta sm" disabled>${T('selected')}</button>` : `<button class="cta sm" data-sel="${s.key}">${T('select')}</button>`)
      : `<button class="cta sm ${s.cur === 'gold' ? 'gold' : ''}" data-buy="${s.key}">${T('buy')} · ${priceHTML(s.cost, s.cur)}</button>`;
    return `<div class="card ${sel ? 'sel' : ''}"><img class="shipImg" src="assets/sprites/${s.key}.webp" alt="${s.en}">
      <h4>${s[SAVE.lang]}</h4><div class="wpnTag" style="color:${WPN[s.wpn].css}">${T('weapon')}: ${T('wn_' + s.wpn)}</div>
      <div class="stat">${T('stHp')}${bar(s.hp/180)}</div><div class="stat">${T('stSpeed')}${bar(s.speed/9.5)}</div>
      <div class="stat">${T('stFire')}${bar((.2 - s.fire)/.11)}</div><div class="stat">${T('stDmg')}${bar(s.dmg/1.6)}</div>
      ${btn}</div>`;
  }).join('');
}
$('shipGrid').addEventListener('click', e => {
  const sb = e.target.closest('[data-sel]'), bb = e.target.closest('[data-buy]');
  if (sb) { SAVE.sel = sb.dataset.sel; setPlayerShip(SAVE.sel); S.st = stats(); SFX.click(); renderHangar(); }
  if (bb) {
    const s = shipDef(bb.dataset.buy), wallet = s.cur === 'gold' ? 'gold' : 'coins';
    if (SAVE[wallet] < s.cost) { toast(T('notEnough'), '#ff6b8b'); return; }
    SAVE[wallet] -= s.cost; SAVE.owned.push(s.key); SAVE.sel = s.key; setPlayerShip(s.key); S.st = stats();
    SFX.buy(); toast(T('purchased'), '#4dff9e'); renderHangar(); renderWallets();
  }
});

const ITEMS = [
  { id:'life1', icon:'♥', cost:15, cur:'gold', ok:() => SAVE.lives < 9, run:() => { SAVE.lives++; } },
  { id:'lifeFull', icon:'♥♥', cost:40, cur:'gold', ok:() => SAVE.lives < LIFE_MAX, run:() => { SAVE.lives = LIFE_MAX; } },
  { id:'boostShield', icon:'S', cost:300, cur:'coin', ok:() => !SAVE.boosts.shield, run:() => { SAVE.boosts.shield = 1; } },
  { id:'boostWpn', icon:'W', cost:500, cur:'coin', ok:() => !SAVE.boosts.wpn, run:() => { SAVE.boosts.wpn = 1; } },
  { id:'itShield', icon:'S', cost:150, cur:'coin', n:'shield', ok:() => true, run:() => { SAVE.items.shield++; } },
  { id:'itHeal', icon:'H', cost:120, cur:'coin', n:'heal', ok:() => true, run:() => { SAVE.items.heal++; } },
  { id:'itMagnet', icon:'M', cost:100, cur:'coin', n:'magnet', ok:() => true, run:() => { SAVE.items.magnet++; } },
  { id:'itRapid', icon:'R', cost:160, cur:'coin', n:'rapid', ok:() => true, run:() => { SAVE.items.rapid++; } },
  { id:'exchange', icon:'⇄', cost:1000, cur:'coin', ok:() => true, run:() => { SAVE.gold += 5; } },
];
const FREE = [
  { id:'freeCoins', icon:'¢', run:() => { SAVE.coins += 250; } },
  { id:'freeGold', icon:'▮', run:() => { SAVE.gold += 3; } },
];
function renderShop() {
  $('upGrid').innerHTML = UPGRADES.map(u => {
    const lv = SAVE.up[u.key], max = lv >= u.max, c = upCost(u, lv);
    return `<div class="card"><div class="icon">${u.icon}</div><h4>${u[SAVE.lang]}</h4><p>${SAVE.lang === 'hi' ? u.dHi : u.dEn}</p>
      <div class="lvlDots">${Array.from({ length:u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      ${max ? `<button class="cta sm" disabled>${T('max')}</button>` : `<button class="cta sm" data-up="${u.key}">${T('buy')} · ${priceHTML(c, 'coin')}</button>`}</div>`;
  }).join('');
  $('itemGrid').innerHTML = ITEMS.map(it => {
    const name = it.id === 'exchange' ? T('exchange') : T(it.id), desc = it.id === 'exchange' ? T('exchanged') : T(it.id + 'd');
    const ok = it.ok();
    return `<div class="card"><div class="icon" style="color:${it.cur === 'gold' ? '#ffd24d' : '#7ff0ff'}">${it.icon}</div><h4>${name}${it.n ? ` <small class="muted">· ${T('owned')} ${SAVE.items[it.n]}</small>` : ''}</h4><p>${desc}</p>
      <button class="cta sm ${it.cur === 'gold' ? 'gold' : ''}" data-item="${it.id}" ${ok ? '' : 'disabled'}>${ok ? `${T('buy')} · ${priceHTML(it.cost, it.cur)}` : (it.id.startsWith('boost') ? '✓' : T('max'))}</button></div>`;
  }).join('');
  $('freeGrid').innerHTML = FREE.map(f => `<div class="card"><div class="icon" style="color:#c9a0ff">${f.icon}</div><h4>${T(f.id)}</h4><p>${T('adDemo')}</p>
    <button class="cta sm ad" data-free="${f.id}">${T('watchAd')}</button></div>`).join('');
}
$('shopScreen').addEventListener('click', e => {
  const u = e.target.closest('[data-up]'), it = e.target.closest('[data-item]'), fr = e.target.closest('[data-free]');
  if (u) {
    const up = UPGRADES.find(x => x.key === u.dataset.up), c = upCost(up, SAVE.up[up.key]);
    if (SAVE.coins < c) { toast(T('notEnough'), '#ff6b8b'); return; }
    SAVE.coins -= c; SAVE.up[up.key]++; S.st = stats(); SFX.buy(); toast(T('purchased'), '#4dff9e');
  }
  if (it) {
    const item = ITEMS.find(x => x.id === it.dataset.item), w = item.cur === 'gold' ? 'gold' : 'coins';
    if (!item.ok()) return;
    if (SAVE[w] < item.cost) { toast(T('notEnough'), '#ff6b8b'); return; }
    SAVE[w] -= item.cost; item.run(); SFX.buy(); toast(T('purchased'), '#4dff9e');
  }
  if (fr) { const f = FREE.find(x => x.id === fr.dataset.free); showAd(() => { f.run(); SFX.buy(); toast(T(f.id), '#ffd24d'); renderShop(); renderWallets(); }); }
  renderShop(); renderWallets();
});

function encodeSave() { return btoa(unescape(encodeURIComponent(JSON.stringify(SAVE)))); }
function renderSettings() {
  document.querySelectorAll('[data-snd]').forEach(b => b.classList.toggle('on', +b.dataset.snd === SAVE.snd));
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === SAVE.lang));
  $('saveBox').value = encodeSave();
  $('muteBtn').textContent = SAVE.snd ? '♪' : '×';
  $('viewBtn').textContent = SAVE.view.toUpperCase();
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === SAVE.view));
}
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => { SAVE.lang = b.dataset.lang; SFX.click(); applyLang(); }));
document.querySelectorAll('[data-snd]').forEach(b => b.addEventListener('click', () => { SAVE.snd = +b.dataset.snd; initAudio(); SFX.click(); renderSettings(); }));
$('copySave').addEventListener('click', () => {
  const box = $('saveBox'); box.value = encodeSave(); box.select();
  try { navigator.clipboard.writeText(box.value).then(() => toast('✓', '#4dff9e'), () => document.execCommand('copy')); } catch (e) { document.execCommand('copy'); }
});
$('loadSave').addEventListener('click', () => {
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob($('saveBox').value.trim()))));
    if (typeof d.coins !== 'number' || !Array.isArray(d.owned)) throw 0;
    Object.assign(SAVE, d, { up:Object.assign({ hull:0, power:0, magnet:0, coin:0 }, d.up), boosts:Object.assign({ shield:0, wpn:0 }, d.boosts), items:Object.assign({ shield:0, heal:0, magnet:0, rapid:0 }, d.items) });
    if (!SAVE.owned.includes(SAVE.sel)) SAVE.sel = 'player';
    setPlayerShip(SAVE.sel); S.st = stats(); applyLang(); toast(T('loaded'), '#4dff9e');
  } catch (e) { toast(T('badCode'), '#ff6b8b'); }
});

/* ---------- demo ad ---------- */
let adTimer = null, adCb = null;
function showAd(cb) {
  adCb = cb; let n = 5;
  $('adCount').textContent = n; $('adClaim').style.display = 'none'; document.querySelector('.adTimer').style.display = '';
  show('adScreen');
  clearInterval(adTimer);
  adTimer = setInterval(() => {
    n--; $('adCount').textContent = n;
    if (n <= 0) { clearInterval(adTimer); $('adClaim').style.display = 'block'; document.querySelector('.adTimer').style.display = 'none'; }
  }, 1000);
}
$('adClaim').addEventListener('click', () => { show('adScreen', false); const cb = adCb; adCb = null; cb && cb(); });

/* ---------- navigation ---------- */
function openPage(id) {
  SFX.click(); hideScreens();
  if (id === 'mapScreen') { mapSector = Math.ceil(SAVE.unlocked / 10); renderMap(); }
  if (id === 'hangarScreen') renderHangar();
  if (id === 'shopScreen') renderShop();
  if (id === 'settingsScreen') renderSettings();
  show(id); renderWallets();
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { initAudio(); openPage(b.dataset.go); }));
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => { SFX.click(); hideScreens(); show('menu'); renderMenu(); renderWallets(); }));
document.querySelectorAll('[data-home]').forEach(b => b.addEventListener('click', goHome));
document.querySelectorAll('.langBtn').forEach(b => b.addEventListener('click', () => { SAVE.lang = SAVE.lang === 'hi' ? 'en' : 'hi'; SFX.click(); applyLang(); }));
$('playBtn').addEventListener('click', () => tryStart(SAVE.unlocked));
$('nextBtn').addEventListener('click', () => tryStart(S.level + 1));
$('clearMap').addEventListener('click', () => { goHome(); openPage('mapScreen'); });
$('retryBtn').addEventListener('click', () => tryStart(S.level));
$('reviveBtn').addEventListener('click', () => showAd(revive));
$('adLifeBtn').addEventListener('click', () => showAd(() => { SAVE.lives++; SFX.buy(); openDead($('deadScreen').dataset.mode === 'dead' && !S.revived ? 'dead' : 'nolives'); }));
$('buyLifeBtn').addEventListener('click', () => {
  if (SAVE.gold < 15) { toast(T('notEnough'), '#ff6b8b'); return; }
  SAVE.gold -= 15; SAVE.lives++; SFX.buy(); openDead($('deadScreen').dataset.mode);
});
$('rematchBtn').addEventListener('click', () => startVs(VS.type));
$('vsCpuBtn').addEventListener('click', () => startVs('cpu'));
$('vs2pBtn').addEventListener('click', () => startVs('2p'));
$('resumeBtn').addEventListener('click', togglePause);
$('pauseBtn').addEventListener('click', togglePause);
$('muteBtn').addEventListener('click', toggleMute);
$('viewBtn').addEventListener('click', () => { SFX.click(); setView(SAVE.view === 'fpp' ? 'tpp' : 'fpp'); });
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { SFX.click(); setView(b.dataset.view); }));
$('empBtn').addEventListener('pointerdown', e => { e.stopPropagation(); fireEMP(); });
$('itemBar').addEventListener('pointerdown', e => { const b = e.target.closest('[data-use]'); e.stopPropagation(); if (b) useItem(b.dataset.use); });

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  fitBg(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth, innerHeight);
});
applyLang();

/* ============================================================
   TEST HOOKS
   ============================================================ */
window.advanceTime = (ms) => { manual = true; const steps = Math.max(1, Math.round(ms/16.67)); for (let i=0;i<steps;i++) { lifeTick(1/60); if (!paused) update(1/60); } composer.render(); };
window.render_game_to_text = () => JSON.stringify({
  state:S.state, mode:S.mode, level:S.level, phase:S.phase, health:Math.round(S.health), maxHp:S.maxHp, shield:Math.round(S.shield),
  weapon:S.weapon, emp:S.emp, kills:S.kills, need:S.need, coins:SAVE.coins, gold:SAVE.gold, lives:SAVE.lives, unlocked:SAVE.unlocked,
  ship:SAVE.sel, lang:SAVE.lang, buffs:Object.fromEntries(Object.entries(S.buffs).filter(([,v]) => v > 0).map(([k,v]) => [k, +v.toFixed(1)])),
  player:{ x:+player.position.x.toFixed(1), y:+player.position.y.toFixed(1) },
  enemies:enemies.map(e => e.userData.type).reduce((a,t) => (a[t]=(a[t]||0)+1, a), {}),
  enemyBullets:eBullets.length, loot:loot.map(l => l.kind === 'pu' ? l.type : l.kind).reduce((a,t) => (a[t]=(a[t]||0)+1, a), {}),
  boss: boss ? { name:boss.def.en, hp:Math.round(boss.hp), max:boss.max, phase2:boss.p2, entering:boss.entering } : null,
  vs: S.mode === 'vs' ? { type:VS.type, round:VS.round, score:`${VS.p1}-${VS.p2}`, rivalHp:Math.round(VS.hp), rival:{ x:+rival.position.x.toFixed(1), y:+rival.position.y.toFixed(1) } } : null,
});
window.__S = S; window.__SAVE = SAVE;
window.__debug = {
  startLevel, tryStart, spawnBoss, startVs, goHome, showAd,
  damageBoss: n => boss && damageBoss(n, boss.group.position),
  killPlayer: () => { S.inv = 0; S.shield = 0; damagePlayer(99999); },
  kills: n => { S.kills = n; },
  drop: (kind, type, n=1) => { for (let i=0;i<n;i++) spawnLoot(kind, _v.set(player.position.x + rand(-12,12), player.position.y + rand(-5,5), -30), type, kind === 'coin' ? coinValue() : 1); },
  give: (c=0, g=0) => { SAVE.coins += c; SAVE.gold += g; renderWallets(); },
  unlock: n => { SAVE.unlocked = n; renderMenu(); },
  rivalHp: n => { VS.hp = n; },
};
