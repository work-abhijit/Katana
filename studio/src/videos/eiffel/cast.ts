// Cast and 2D effect cards for the Eiffel Tower Con short (all rendered on the NOINK layer).
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, townsfolk, dealer, VICTOR, POISSON, COP,
  fxNote, fxBurst, fxStars, fxShadow, fxContact, fxSaleSign, fxCoin, fxCash, fxDocument,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, D0, SHOTS, BRIBE_HIT_F, COP_HIT_F, FORGE_POP_F, clamp01, smooth } from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216;
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
const ROOTS = new Set<THREE.Object3D>();

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}

export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- helpers ----------------
export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; mirror?: boolean; yaw?: number; roll?: number; size?: [number, number, number] };
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const DEALERS = [0, 1, 2, 3, 4].map((v) => dealer(v));
const CITIZENS = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

const LID = [0.5, 1, 1, 0.5];
const lidAt = (f: number, i: number) => {
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, side: boolean, mirror: boolean, fo: FrontOpts, so: SideOpts, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const m = side && mirror, light = light2D(cam, m), seed = ((who.i * 5 + 3) % 7) + 1;
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return { key, x, y, z, scale, mirror: m, draw: (p) => (side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)), size: [w, h, k] };
};

const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- staging per shot ----------------
export const stageEiffel = (id: number, f: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  const t = f / FPS;
  const u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  LNAME = s.light;
  findSun(cam, SUN);

  const vic: Who = { i: 1, o: VICTOR, okey: "victor" };
  const poi: Who = { i: 2, o: POISSON, okey: "poisson" };
  const cop: Who = { i: 3, o: COP, okey: "cop" };

  if (s.mode === "hook") {
    const wave = Math.sin(t * 4.5) * 0.45;
    out.places.push(person(cam, vic, -0.1, D0, -2.0, false, false, { mode: "stand", expr: "grin", prop: "cane", wave, blink: lidAt(f, 1), facing: 1 }, {}));
    blob(out, -0.1, D0, -2.0);
    // "FOR SALE" Eiffel icon sign held up beside Victor
    const pop = smooth(Math.min(1, u * 4));
    out.fx.push({ key: "saleSign", cw: 420, ch: 520, draw: fxSaleSign, x: 0.75, y: D0 + 1.48, z: -1.75, w: 0.76 * pop, h: 0.94 * pop, rot: -0.06 });
  } else if (s.mode === "aerial") {
    // Tiny pedestrians strolling on the Seine bridge & Champs-de-Mars avenue
    for (let i = 0; i < 10; i++) {
      const z = 14 + ((i * 2.2 + t * 0.7) % 18);
      const x = -2.2 + (i % 3) * 2.1;
      const who: Who = { i: 20 + i, o: CITIZENS[i % 6], okey: `cit${i % 6}` };
      out.places.push(person(cam, who, x, D0 + 0.05, z, false, false, { mode: "stroll", phase: (t * 0.8 + i * 0.2) % 1, expr: "smile_closed", blink: lidAt(f, 20 + i) }, {}));
      blob(out, x, D0 + 0.05, z);
    }
  } else if (s.mode === "forge") {
    // Victor at his terrace desk stamping forged Ministry stationery
    const hit = Math.max(0, Math.min(1, (f - (FORGE_POP_F - 8)) / 8));
    const expr: Expr = f < FORGE_POP_F ? "neutral" : "smile";
    out.places.push(person(cam, vic, 14.0, D0, -4.7, false, false, { mode: "sit", expr, prop: "paper", tilt: -4 * Math.sin(hit * Math.PI), blink: lidAt(f, 1) }, {}));
    if (f >= FORGE_POP_F - 2) {
      const k = smooth((f - (FORGE_POP_F - 2)) / 8);
      out.fx.push({ key: "forgedDoc", cw: 320, ch: 400, draw: fxDocument, x: 14.48, y: D0 + 1.55 + 0.15 * k, z: -3.9, w: 0.52 * k, h: 0.65 * k, rot: 0.08 });
    }
  } else if (s.mode === "meeting" || s.mode === "whisper" || s.mode === "bribe" || s.mode === "shame") {
    // Victor at head of the luxury hotel table (-16, D0, -12.6)
    const vExpr: Expr = s.mode === "bribe" && f >= BRIBE_HIT_F ? "laugh" : s.mode === "whisper" ? "smile" : "grin";
    out.places.push(person(cam, vic, -16.0, D0, -12.6, false, false, { mode: "stand", expr: vExpr, prop: "paper", wave: s.mode === "meeting" ? Math.sin(t * 3.5) * 0.3 : undefined, blink: lidAt(f, 1) }, {}));
    blob(out, -16.0, D0, -12.6);

    // 5 scrap dealers seated/standing along the table
    const seats: [number, number, number][] = [[-17.6, -7.2, 1], [-17.6, -9.2, 1], [-17.6, -11.2, 1], [-14.4, -9.2, -1], [-14.4, -11.2, -1]];
    seats.forEach(([sx, sz, face], i) => {
      const dWho: Who = { i: 10 + i, o: DEALERS[i], okey: `dlr${i}` };
      const dExpr: Expr = s.mode === "bribe" && f >= BRIBE_HIT_F ? "shock" : s.mode === "whisper" ? "nervous" : "neutral";
      out.places.push(person(cam, dWho, sx, D0, sz, false, false, { mode: "sit", expr: dExpr, facing: face as -1 | 1, blink: lidAt(f, 10 + i) }, {}));
    });

    // André Poisson at (-14.3, D0, -7.2)
    let pExpr: Expr = "neutral";
    let pTilt = 0;
    if (s.mode === "whisper") pExpr = "nervous";
    else if (s.mode === "bribe") { pExpr = f < BRIBE_HIT_F ? "nervous" : "relief_open"; pTilt = f >= BRIBE_HIT_F ? -6 : 2; }
    else if (s.mode === "shame") { pExpr = "pained"; pTilt = 12; }
    out.places.push(person(cam, poi, -14.3, D0, -7.2, false, false, { mode: "sit", expr: pExpr, facing: -1, tilt: pTilt, headTilt: s.mode === "shame" ? 10 : 0, blink: lidAt(f, 2) }, {}));

    // Bribe burst + floating cash bills & coins on BRIBE_HIT_F
    if (s.mode === "bribe" && f >= BRIBE_HIT_F) {
      const bt = clamp01((f - BRIBE_HIT_F) / 14);
      if (bt < 1) out.fx.push({ key: `burst|${q(bt, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, bt, "#ffe875"), x: -15.3, y: D0 + 1.1, z: -7.2, w: 1.3, h: 1.3 });
      for (let c = 0; c < 4; c++) {
        const lift = ((f - BRIBE_HIT_F) / FPS) * (1.2 + c * 0.25);
        out.fx.push({ key: "cash", cw: 280, ch: 160, draw: fxCash, x: -15.4 + (c - 1.5) * 0.28, y: D0 + 1.15 + Math.min(0.95, lift), z: -7.2 + (c % 2) * 0.15, w: 0.42, h: 0.24, rot: 0.25 * Math.sin(t * 5 + c) });
      }
    }
    // Shame circling stars over Poisson in Shot 7
    if (s.mode === "shame") {
      const st = (t * 0.9) % 1;
      out.fx.push({ key: `stars|${q(st, 30)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, st), x: -14.3, y: D0 + 2.05, z: -7.2, w: 0.85, h: 0.42 });
    }
  } else if (s.mode === "stroll") {
    // Victor strolling smugly along the Seine embankment in golden hour
    const vx = 2.0 + 5.2 * u;
    out.places.push(person(cam, vic, vx, D0, 8.0, true, false, {}, { mode: "march", phase: (t * 1.1) % 1, expr: "whistle", stomp: 0.9, stride: 1, blink: lidAt(f, 1) }));
    blob(out, vx, D0, 8.0);
    for (let k = 0; k < 2; k++) {
      const nu = ((t * 1.3 + k * 0.5) % 1);
      out.fx.push({ key: `note|${k}`, cw: 240, ch: 240, draw: (p) => fxNote(p, k), x: vx + 0.35 + k * 0.2, y: D0 + 2.05 + nu * 0.65, z: 8.0, w: 0.36, h: 0.36 });
    }
  } else if (s.mode === "shell") {
    // Park bench shell game at (22, D0, -18)
    out.places.push(person(cam, vic, 21.6, D0, -18.7, false, false, { mode: "stand", expr: "grin", wave: Math.sin(t * 5) * 0.5, blink: lidAt(f, 1) }, {}));
    blob(out, 21.6, D0, -18.7);
    const spec: Who = { i: 15, o: CITIZENS[2], okey: "spec" };
    out.places.push(person(cam, spec, 23.2, D0, -17.5, false, false, { mode: "stand", expr: u > 0.55 ? "shock" : "nervous", facing: -1, blink: lidAt(f, 15) }, {}));
    blob(out, 23.2, D0, -17.5);
    // Gold coin hovering over the shell-game table
    const hop = Math.abs(Math.sin(t * 4.2)) * 0.28;
    out.fx.push({ key: "coin", cw: 200, ch: 200, draw: fxCoin, x: 22.0 + 0.32 * Math.sin(t * 2.5), y: D0 + 1.05 + hop, z: -17.95, w: 0.3, h: 0.3 });
  } else if (s.mode === "round2") {
    // Golden hour: back under the Eiffel Tower pitching to a new buyer
    out.places.push(person(cam, vic, -0.55, D0, -14.2, false, false, { mode: "stand", expr: "grin", prop: "briefcase", wave: Math.sin(t * 3.8) * 0.4, facing: 1, blink: lidAt(f, 1) }, {}));
    blob(out, -0.55, D0, -14.2);
    const buyer2: Who = { i: 16, o: DEALERS[3], okey: "dlr2" };
    out.places.push(person(cam, buyer2, 0.85, D0, -15.0, false, false, { mode: "stand", expr: "nervous", facing: -1, blink: lidAt(f, 16) }, {}));
    blob(out, 0.85, D0, -15.0);
  } else if (s.mode === "escape") {
    // Policeman blowing whistle & Victor sprinting toward the departing train
    const copExpr: Expr = f >= COP_HIT_F ? "stern" : "shock";
    out.places.push(person(cam, cop, -2.5, D0, 36.2, false, false, { mode: "stand", expr: copExpr, wave: 0.9, blink: lidAt(f, 3) }, {}));
    blob(out, -2.5, D0, 36.2);
    if (f >= COP_HIT_F) {
      const bt = clamp01((f - COP_HIT_F) / 14);
      if (bt < 1) out.fx.push({ key: `copBurst|${q(bt, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, bt, "#ffd452"), x: -2.5, y: D0 + 1.75, z: 36.2, w: 1.2, h: 1.2 });
    }
    const vx = -4.2 + 12.0 * smooth(u);
    out.places.push(person(cam, vic, vx, D0, 38.6, true, false, {}, { mode: "march", phase: (t * 2.2) % 1, expr: "shock", stomp: 1.4, stride: 1.15, blink: lidAt(f, 1) }));
    blob(out, vx, D0, 38.6);
  }

  return out;
};
