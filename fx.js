/* StudyHub's look in motion. The app runs without this file; with it, three architectural models stand behind everything: the clock tower
   (BITS), a spiral stair with one tread for each week of the plan (GMAT) and this month as the roof of a building with a storey for every
   month gone (Calendar). Plaster, brass and black stone under one light, seen through Home's doors in focus and behind the pages out of it.
   On the page, things come into focus where they belong. What happened is said with a line of light along the edge of a card; an A, a
   finished week or set and a new best score get a medal.
   motion.js (window.MO) still says what happened: this file listens to those calls and makes what it moves calmer. It never decides what the
   app shows. The app's Animations switch and the device's Reduce Motion setting turn it off, and if anything here fails it steps aside and
   motion.js carries on alone. When nothing is happening, nothing is drawn. No libraries, nothing from the network.

   One file for both apps. It is written for the iPad's page: #app, #side, #bar, #scroll, #view, #title and addresses like #/gmat/plan. The laptop
   app has other names, no addresses, and a window that scrolls by itself, and says so in M.start({fx: {...}}) at the end of its page (HERE below).

   How it is wired in, before the app's own scripts:
     laptop       static/index.html loads /ipad/fx.js first.
     iPad         pocket.build_web() does all of this for every build: puts this file next to index.html, writes
                  <script src="./fx.js" integrity="sha256-..."></script> just before the locked app with this file's real fingerprint (the
                  browser won't run it otherwise), and lists './fx.js' in sw.js under a new CACHE name, so it is there offline and devices fetch it. */
(() => {
'use strict';
const D = document, HTML = D.documentElement, TAU = Math.PI * 2, SET = 'studyhub.motion', BIG = 'studyhub.fx', STEP = 'studyhub.fx.step';
const RM = matchMedia('(prefers-reduced-motion: reduce)'), DARK = matchMedia('(prefers-color-scheme: dark)'), PLAIN = matchMedia('(prefers-contrast: more)');
const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }};
const now = () => performance.now(), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)];
const make = (tag, css, cls) => { const e = D.createElement(tag); e.setAttribute('aria-hidden', 'true'); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; };

/* What the parts of the page are called, unless the app says otherwise. frame: what scrolls, or null when the window does. group: the card around a row.
   where(box): the page that is open, in the iPad's words; the iPad has addresses for that. leaf: more things that come in as one piece. */
const HERE = {shell: '#app', side: '#side', head: '#bar', motion: '#sheet #motion', group: '.grp'};

/* ---------- safety: one failure and everything here steps aside ---------- */
let dead = false, small = store.get(BIG) === 'off', C = null;   // small: no 3D, by choice. C: what the app told motion.js about itself
const allowed = () => !dead && !RM.matches && store.get(SET) !== 'off', live = () => allowed() && !D.hidden;
function die(e){ if (dead) return; dead = true; console.warn('StudyHub: the new motion is off until the next start.', e); try { off(); } catch {} }
const guard = f => function(...a){ if (dead) return; try { return f.apply(this, a); } catch (e) { die(e); } };
const soon = f => Promise.resolve().then(guard(f));   // once the app has finished what it is doing now
const timers = new Set(), later = (ms, f) => { const t = setTimeout(guard(() => { timers.delete(t); f(); }), ms); timers.add(t); return t; };

/* ---------- one clock for everything drawn frame by frame. It stops by itself when no job is left. ---------- */
const jobs = new Set(); let raf = 0, last = 0;
const beat = guard(t => {
  raf = 0; const gap = t - last, dt = clamp(gap / 1000, .001, .05); last = t;
  for (const j of [...jobs]) if (j(dt, t, gap) === false) jobs.delete(j);
  if (jobs.size && !raf) raf = requestAnimationFrame(beat);
});
function work(j){ jobs.add(j); if (!raf) { last = now(); raf = requestAnimationFrame(beat); } return j; }

/* ---------- two curves: one for what arrives, which slows down for a long time, and one that settles like a heavy door. Neither overshoots. ---------- */
const LINEAR = !!window.CSS?.supports?.('transition-timing-function', 'linear(0, 1)'), door = t => 1 - (1 + 8 * t) * Math.exp(-8 * t);
const E = {out: 'cubic-bezier(.16,1,.3,1)', soft: LINEAR ? `linear(${Array.from({length: 41}, (_, i) => +(door(i / 40) / door(1)).toFixed(4)).join(',')})` : 'cubic-bezier(.22,.8,.24,1)'};
/* A value that follows its target like a mass on a spring with exactly enough damping (z = 1) not to swing. */
class Chase {
  constructor(x, k = 90, z = 1){ this.x = this.to = x; this.v = 0; this.k = k; this.c = 2 * z * Math.sqrt(k); }
  step(dt){ for (let n = Math.ceil(dt / .008), h = dt / n, i = 0; i < n; i++) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
  set(x){ this.x = this.to = x; this.v = 0; }
  get calm(){ return Math.abs(this.to - this.x) < 1e-3 * (1 + Math.abs(this.to)) && Math.abs(this.v) < 2e-3 * (1 + Math.abs(this.to)); }
}

/* ---------- the browser's own animations, kept track of so they can all be taken away at once ---------- */
const running = new Set(), plain = Element.prototype.animate;
function run(el, frames, o, done){
  const a = plain.call(el, frames, {duration: 500, easing: E.out, fill: 'backwards', ...o}); running.add(a);
  const end = guard(ok => { running.delete(a); done?.(ok); }); a.finished.then(() => end(true), () => end(false)); return a;
}

/* ====================================================================================================================
   The renderer. Architectural models under a studio light: plaster, brushed brass, black stone. Bevelled edges that catch the light,
   soft shadows, a polished floor that reflects, darker where things meet, and a lens that can be in focus or not. WebGL 2, by hand.
   ==================================================================================================================== */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp = (fov, asp, n, f, sx, sy) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };   // sx, sy: where the middle lands, like a shift lens, so uprights stay upright
const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
const look = (e, at) => { const z = unit(sub(e, at)), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]), turnY = (a, x = 0, y = 0, z = 0) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]); };
const FLAT = move(0, 0, 0), MIRROR = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);   // '#24366B' as light
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/* a turn that lays the x axis along d */
function along(d, up = [0, 1, 0]){
  const x = unit(d); if (Math.abs(dot(x, up)) > .98) up = [0, 0, 1]; const z = unit(cross(x, up)), y = cross(z, x), t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
const spinY = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], spinX = a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], spinZ = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)], NOQ = [0, 0, 0, 1], UPRIGHT = spinZ(-Math.PI / 2);

/* A kit of parts. m: what it's made of. u, a: its turn and its angle when the whole thing unfolds. pic: what is engraved on it. */
const PLASTER = 0, BRASS = 1, LIGHT = 2, STONE = 3, WIDE = 18;
class Kit {
  constructor(){ this.a = []; this.n = 0; }
  put(p, q, s, c, o = {}){ this.a.push(p[0], p[1], p[2], q[0], q[1], q[2], q[3], s[0], s[1], s[2], c[0], c[1], c[2], o.e || 0, o.u || 0, o.a || 0, (o.m || 0) + .25, o.pic || 0); return this.n++; }
  box(x, y, z, w, h, d, c, o){ return this.put([x, y + h / 2, z], NOQ, [w, h, d], c, o); }   // y: its underside
  beam(a, b, w, h, c, o){ const d = sub(b, a); return this.put([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], along(d), [len(d), h, w], c, o); }
  rod(a, b, r, c, o){ const d = sub(b, a); return this.put([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], qm(along(d), UPRIGHT), [r * 2, len(d), r * 2], c, o); }   // for round parts: their length is the y axis
  data(){ return new Float32Array(this.a); }
}

const SHAPES = {
  /* A box whose edges are rounded by the same amount whatever its size: each corner is three points, one for each face it belongs to. */
  box(){ const v = [], i = [], at = (c, o) => c * 3 + o, id = (x, y, z) => (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0); for (let c = 0; c < 8; c++) { const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]; for (let o = 0; o < 3; o++) { const n = [0, 0, 0]; n[o] = s[o]; v.push(...s, ...n, s[0] * .5 + .5, o === 1 ? s[2] * .5 + .5 : .5 - s[1] * .5); } }
    const P = [-1, 1], c3 = (o, a, b, c) => { const s = [0, 0, 0]; s[o] = a; s[(o + 1) % 3] = b; s[(o + 2) % 3] = c; return id(...s); };
    for (let o = 0; o < 3; o++) for (const s of P) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => at(c3(o, s, b, c), o)); i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    for (let o = 0; o < 3; o++) { const p = (o + 1) % 3, r = (o + 2) % 3; for (const a of P) for (const b of P) { const q = [[-1, p], [1, p], [1, r], [-1, r]].map(([t, own]) => at(c3(o, t, a, b), own)); i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
    for (let c = 0; c < 8; c++) i.push(at(c, 0), at(c, 1), at(c, 2)); return [v, i]; },
  /* Turned on a lathe: [radius, height, smooth with the next] */
  lathe(prof, k = 40){ const v = [], i = []; let b = 0; for (let j = 0; j < prof.length - 1; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], dx = r1 - r0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, n0 = [dy / l, -dx / l]; for (let a = 0; a <= k; a++) { const c = Math.cos(a / k * TAU), s = Math.sin(a / k * TAU); for (const [r, y] of [[r0, y0], [r1, y1]]) v.push(c * r, y, s * r, c * n0[0], n0[1], s * n0[0], .5 + c * r, .5 + s * r); if (a < k) { const q = b + a * 2; i.push(q, q + 1, q + 3, q, q + 3, q + 2); } } b += (k + 1) * 2; } return [v, i]; },
  rod(){ return SHAPES.lathe([[0, -.5], [.5, -.5], [.5, .5], [0, .5]], 18); },
  drum(){ return SHAPES.lathe([[0, -.5], [.4965, -.5], [.5, -.42], [.5, .42], [.4965, .5], [0, .5]], 120); },
  coin(){ return SHAPES.lathe([[0, -.5], [.47, -.5], [.5, -.3], [.5, .3], [.47, .5], [0, .5]], 72); },
  medal(){ return SHAPES.lathe([[0, -.5], [.488, -.5], [.5, -.4], [.5, .4], [.488, .5], [.462, .5], [.452, .3], [0, .3]], 128); },
  ball(k = 28, m = 18, top = 0){ const v = [], i = [], rows = top ? m / 2 : m; for (let r = 0; r <= rows; r++) for (let a = 0; a <= k; a++) { const t = r / m * Math.PI, y = Math.cos(t), s = Math.sin(t), x = Math.cos(a / k * TAU) * s, z = Math.sin(a / k * TAU) * s; v.push(x / 2, y / 2, z / 2, x, y, z, a / k, r / m); if (r < rows && a < k) { const b = r * (k + 1) + a; i.push(b, b + 1, b + k + 2, b, b + k + 2, b + k + 1); } } return [v, i]; },
  dome(){ return SHAPES.ball(40, 28, 1); },
};

const GL_HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`, GL_TRI = `out vec2 vP;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vP=p*.5+.5;gl_Position=vec4(p,.9999,1.);}`, GL_ROOM = `
uniform vec4 uWin,uWall;uniform vec3 uA,uZ,uGlow;
vec3 back(){vec2 s=(gl_FragCoord.xy-uWin.xy)/uWin.zw;s.y=1.-s.y;vec3 c=mix(uA,uZ,smoothstep(0.,.92,s.y));vec2 d=(s-uWall.xy)*vec2(uWin.z/uWin.w,1.)/uWall.zw;return c+uGlow*exp(-dot(d,d)*1.6);}
`;
const GLSL = {
  solid: [`
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;
layout(location=3) in vec3 iP;layout(location=4) in vec4 iQ;layout(location=5) in vec3 iS;layout(location=6) in vec4 iC;layout(location=7) in vec4 iA;
uniform mat4 uVP,uM,uLP;uniform float uBox,uBev,uTile;uniform vec4 uFan,uFold,uTouch;
out vec3 vW;centroid out vec3 vN,vO;out vec4 vC,vS;centroid out vec3 vU;flat out float vM;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 qm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
float ez(float t){t=clamp(t,0.,1.);return t*t*t*(t*(t*6.-15.)+10.);}
void main(){
 vec3 P=iP,S=iS;vec4 Q=iQ;
 if(uFan.w>.5){float e=ez(uFan.x*(1.+uFan.y)-iA.x*uFan.y),d=-(1.-e)*iA.y;P.y=mix(iA.x*uFan.z,P.y,e);P.xz=vec2(P.x*cos(d)+P.z*sin(d),P.z*cos(d)-P.x*sin(d));Q=qm(vec4(0.,sin(d*.5),0.,cos(d*.5)),Q);}
 if(uFold.w>.5){P.y=uFold.y+(P.y-uFold.y)*uFold.x;if(S.y>1.)S.y*=max(uFold.x,.02);}
 if(uTile>.5){float e=ez(uFold.z*1.7-iA.x*.7);P.y+=(1.-e)*.55;vec2 d=P.xz-uTouch.xy;P.y+=uTouch.z*exp(-dot(d,d)*.13);}
 vec3 h=S*.5;float b=min(uBev,min(h.x,min(h.y,h.z))*.55);vec3 L=uBox>.5?aP*(h-b*(1.-abs(aN))):aP*S,n=uBox>.5?aN:normalize(aN/max(S,vec3(1e-3)));
 vec4 W=uM*vec4(rot(Q,L)+P,1.);vW=W.xyz;vN=mat3(uM)*rot(Q,n);vO=L;vC=iC;vM=floor(iA.z);
 int id=int(iA.w+.01);vU=vec3(0.);if(id>0){if(aN.y>.5){vec4 c=id==102?vec4(0.,0.,8.,8.):id==101?vec4(0.,6.,2.,2.):vec4(float(id%8),float(id/8),1.,1.);vU=vec3((c.xy+aT*c.zw)/8.,1.);}}
 vS=uLP*W;gl_Position=uVP*W;
}`, `${GL_ROOM}
in vec3 vW;centroid in vec3 vN,vO;in vec4 vC,vS;centroid in vec3 vU;flat in float vM;out vec4 o;
uniform vec3 uEye,uSun,uKey,uSky,uLow,uRim,uHue,uBoxA,uBoxB,uInk;uniform vec4 uLampP,uLampQ,uSpot;uniform mat4 uM;uniform vec3 uLampC,uLampD;uniform vec2 uSize,uSoft;uniform vec2 uSpin;uniform float uFree,uTop,uFoot,uEmi,uFloor,uMir,uPale,uDim,uRough,uShine;uniform highp sampler2DShadow uSh;uniform sampler2D uPic,uRef;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float h3(vec3 p){p=fract(p*.3183+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
const vec2 D[12]=vec2[](vec2(-.326,-.406),vec2(-.84,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.48),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float shade(vec3 N){vec3 p=vS.xyz/vS.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;float a=h1(gl_FragCoord.xy)*6.283,c=cos(a),s=sin(a),r=0.,b=.0006+.0022*(1.-max(dot(N,uSun),0.));mat2 m=mat2(c,s,-s,c);for(int i=0;i<12;i++)r+=texture(uSh,vec3(p.xy+m*D[i]*uSoft,p.z-b));return r/12.;}
/* The studio, as a polished thing sees it: a big soft box overhead on the left, a tall strip on the right, and the room's own colour. */
vec3 studio(vec3 r,float ro,float face,float me){vec3 c=mix(uLow+uKey*vec3(.2,.185,.155)*me*(1.-uFree),uHue,smoothstep(-.35,.5,r.y));float k=1./(1.+ro*5.);
 float a=dot(r,vec3(-.5774,.7698,.2722));c+=uBoxA*k*smoothstep(mix(.8,.1,ro),mix(.92,1.1,ro),a);
 float b=max(dot(r,vec3(.9285,.0743,.3714)),0.);vec2 q=vec2(r.x*.3714-r.z*.9285,r.y-.16);c+=uBoxB*k*b*smoothstep(mix(.16,.7,ro),mix(.05,0.,ro),abs(q.x))*smoothstep(mix(.85,1.2,ro),mix(.5,.1,ro),abs(q.y));
 return c+uBoxA*.2*smoothstep(.55,1.,face)+uBoxA*.05*smoothstep(-.1,.02,r.y)*smoothstep(.2,.04,r.y);}
vec3 spin(vec3 v){return vec3(v.x*uSpin.x-v.z*uSpin.y,v.y,v.x*uSpin.y+v.z*uSpin.x);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 if(uMir>.5&&vW.y<-.004)discard;vec3 N=normalize(vN),V=uEye-vW;float d=length(V);V/=d;if(uMir>.5)V=normalize(vec3(uEye.x,-uEye.y,uEye.z)*vec3(1.,-1.,1.)-vW);vec3 al=vC.rgb;float em=vC.a,ro=.85,me=0.,ink=0.,F0=.035;
 bool brass=vM>.5&&vM<1.5,light=vM>1.5&&vM<2.5,stone=vM>2.5;
 if(brass){me=1.;ro=.3+.1*noise(vO*vec3(7.,60.,7.));}else if(stone)ro=.34;else if(!light){float g=noise(vW*11.)-.5;al*=1.+g*.05;N=normalize(N+(vec3(noise(vW*22.),noise(vW*22.+7.),noise(vW*22.+13.))-.5)*.05);}
 vec3 H=normalize(uSun+V);float ray=0.;
 if(uFree>.5){vec3 X=normalize(mat3(uM)*vec3(1.,0.,0.)),Z=normalize(mat3(uM)*vec3(0.,0.,1.)),T=normalize(X*vO.x+Z*vO.z+1e-5);float r=length(vO.xz),a=atan(vO.z,vO.x);
  if(vU.z>.99){float e=2.2/1024.;ink=smoothstep(.35,.65,texture(uPic,vU.xy).a);float dx=0.,dy=0.;for(int i=1;i<4;i++){float k=e*float(i);dx+=textureLod(uPic,vU.xy-vec2(k,0.),1.6).a-textureLod(uPic,vU.xy+vec2(k,0.),1.6).a;dy+=textureLod(uPic,vU.xy-vec2(0.,k),1.6).a-textureLod(uPic,vU.xy+vec2(0.,k),1.6).a;}float cut=smoothstep(.29,.32,r);N=normalize(N+(X*dx+Z*dy)*mix(.62,-.3,cut));
   float g=noise(vec3(a*70.,1.,r*2.))*.6+noise(vec3(a*190.,4.,r*3.))*.4,th=dot(T,H);ray=(pow(max(1.-th*th,0.),42.)*.62+pow(max(1.-th*th,0.),6.)*.24)*(.55+.9*g)*(1.-ink)*smoothstep(.02,.2,r);ro=mix(.46,mix(.2,.6,cut),ink);al*=mix(.54,mix(1.1,.07,cut),ink);}
  else if(abs(vO.y)<.3&&r>.485)N=normalize(N+(Z*vO.x-X*vO.z)*sin(a*190.)*.9);}
 else if(vU.z>.99){vec2 e=vec2(1.2)/1024.;ink=texture(uPic,vU.xy).a;float dx=texture(uPic,vU.xy-vec2(e.x,0.)).a-texture(uPic,vU.xy+vec2(e.x,0.)).a,dy=texture(uPic,vU.xy-vec2(0.,e.y)).a-texture(uPic,vU.xy+vec2(0.,e.y)).a;N=normalize(N+vec3(-dx,0.,-dy)*.55);ink=smoothstep(.2,.7,ink);al*=mix(1.,me>.5?.12:.1+.36*step(vC.r,.6),ink);em*=1.-ink;}
 if(uFloor>.5){al=uHue;ro=uRough+.12*noise(vec3(vW.xz*.7,1.))+.05*noise(vec3(vW.xz*5.,3.));}
 float nl=dot(N,uSun),nv=max(dot(N,V),.02),fall=mix(uFoot,1.,uFree>.5?1.:smoothstep(-.1,1.,vW.y/uTop)),deep=mix(1.,fall*fall,1.-smoothstep(.1,.42,uFoot)),pool=(uFree>.5?1.:1.-smoothstep(uSpot.z,uSpot.w,length(vW.xz-uSpot.xy)))*fall,sh=nl<=0.?0.:uFree>.5?1.:shade(N);vec3 key=uKey*pool*sh;
 vec3 F=mix(vec3(F0),al,me),R=reflect(-V,N);float g=ro*ro,fr=pow(1.-nv,5.);
 vec3 c=al*(1.-me)*(mix(uLow,uSky,.5+.5*N.y)*deep+key*max(nl,0.));
 vec3 L=uLampP.xyz-vW;float q=dot(L,L);c+=al*(1.-me*.6)*uLampC*deep*max(dot(N,L)/sqrt(q+.01)*.8+.2,0.)/(1.+q*uLampP.w);L=uLampQ.xyz-vW;q=dot(L,L);c+=al*(1.-me*.6)*uLampD*max(dot(N,L)/sqrt(q+.01)*.8+.2,0.)/(1.+q*uLampQ.w);
 float nh=max(dot(N,H),0.),t=nh*nh*(g*g-1.)+1.;c+=key*max(nl,0.)*F*(g*g/(3.1416*t*t))*.25/(mix(max(nl,.01),1.,g*.5)*mix(nv,1.,g*.5))*uShine*2.4;
 vec3 sp=studio(spin(R),ro,dot(R,V),me)*(F+(max(vec3(1.-ro),F)-F)*fr);
 if(uFloor>.5){vec2 uv=gl_FragCoord.xy/uSize;vec3 rf=vec3(0.);float w=.0016+.006*ro;for(int i=0;i<12;i++){vec2 z=D[i]*w*vec2(.7,1.6);vec3 s=texture(uRef,uv+z).rgb;rf+=s*s;}sp=rf/12.*(.07+.9*fr)*uShine+uBoxB*.004;}
 c+=sp+al*key*ray;float rim=pow(1.-nv,3.)*max(dot(spin(N),normalize(vec3(.75,.35,-.55))),0.);c+=uRim*rim*(1.-uFloor);
 c+=vC.rgb*em*uEmi*(light?1.:.75+.25*N.y);c*=uDim;float hot=max(max(c.r,c.g),c.b);c=film(c);
 c=mix(c,mix(uInk,vec3(1.),clamp(max(nl,0.)*sh*.75+.2+.2*N.y,0.,1.)),uPale);vec3 bg=back();float f=uFree>.5?0.:uFloor>.5?smoothstep(uSpot.w*.72,uSpot.w*1.5,length(vW.xz-uSpot.xy)):smoothstep(uSpot.w*1.05,uSpot.w*1.9,length(vW.xz-uSpot.xy));c=mix(c,bg,f);
 o=vec4(sqrt(max(c,0.)),max(clamp((hot-1.15)*.5,0.,1.),light?.08:0.)*(1.-f)*(1.-uPale));
}`],
  depth: [null, `out vec4 o;void main(){o=vec4(1.);}`],
  peek: [GL_TRI, `in vec2 vP;out vec4 o;uniform sampler2D uZ0;void main(){o=vec4(texture(uZ0,vP).r);}`],
  back: [GL_TRI, `${GL_ROOM}out vec4 o;void main(){o=vec4(sqrt(max(back(),0.)),0.);}`],
  /* dust in the light, and the light itself: soft cards that face you or stand along an axis */
  card: [`layout(location=0) in vec4 iP;layout(location=1) in vec4 iV;layout(location=2) in vec4 iC;uniform mat4 uVP;uniform vec3 uEye,uX,uY;uniform float uT,uShow;out vec2 vP;out vec4 vC;flat out float vK;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=q;vC=iC;vec3 c=iP.xyz;float s=iP.w,l=length(iV.xyz);vec3 X=uX*s,Y=uY*s;vK=l>.001?1.:0.;if(l>.001){vec3 a=iV.xyz/l;X=normalize(cross(a,uEye-c))*s;Y=iV.xyz;}else{float h=fract(sin(iP.x*12.9+iP.z*78.2)*43758.5)*6.283;c+=vec3(sin(uT*.11+h),sin(uT*.07+h*2.)*1.4+0.,cos(uT*.09+h*3.))*iV.w;vC.a*=.5+.5*sin(uT*.35+h*5.);}vC.a*=uShow;gl_Position=uVP*vec4(c+X*q.x+Y*q.y,1.);}`,
    `in vec2 vP;in vec4 vC;flat in float vK;out vec4 o;void main(){float a=vK>.5?exp(-vP.x*vP.x*5.)*smoothstep(1.,-.2,vP.y)*smoothstep(-1.,-.6,vP.y):exp(-dot(vP,vP)*4.)-.02;a=max(a,0.)*vC.a;o=vec4(vC.rgb*a,0.);}`],
  /* how far into a corner each spot is */
  ao: [GL_TRI, `in vec2 vP;out vec4 o;uniform vec4 uClip;vec2 cl(vec2 u){return clamp(u,uClip.xy,uClip.zw);}uniform sampler2D uZ0;uniform vec4 uLens;uniform vec2 uNF,uPx;uniform vec4 uIn;uniform float uRad;uniform vec2 uEnd;
float dz(vec2 u){float d=texture(uZ0,cl(u)).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
vec3 pos(vec2 u){float z=dz(u);vec2 n=((u-uIn.xy)/uIn.zw*2.-1.-uLens.zw)*uLens.xy;return vec3(n*z,-z);}
void main(){float raw=texture(uZ0,vP).r;if(raw>.99995){o=vec4(1.,0.,0.,1.);return;}vec3 p=pos(vP),a=pos(vP+vec2(uPx.x,0.))-p,b=p-pos(vP-vec2(uPx.x,0.)),c=pos(vP+vec2(0.,uPx.y))-p,d=p-pos(vP-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float z=-p.z,r=uRad/(z*uLens.y*2.)*uIn.w,s=0.,t=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;const int K=18;for(int i=0;i<K;i++){float k=(float(i)+.5)/float(K);t+=2.39996;vec2 u=vP+vec2(cos(t)*uPx.x/uPx.y,sin(t))*r*k;vec3 v=pos(u)-p;float vv=dot(v,v),vn=dot(v,n)-.012*z*.02,f=max(uRad*uRad-vv,0.);s+=f*f*f*max(vn/(.02+vv),0.);}
 float R6=uRad*uRad*uRad;R6*=R6;o=vec4(mix(clamp(1.-s*5./(R6*float(K))*1.05,0.,1.),1.,smoothstep(uEnd.x,uEnd.y,z)),z/uNF.y,0.,1.);}`],
  aob: [GL_TRI, `in vec2 vP;out vec4 o;uniform vec4 uClip;vec2 cl(vec2 u){return clamp(u,uClip.xy,uClip.zw);}uniform sampler2D uS;uniform vec2 uD;void main(){vec2 c=texture(uS,vP).rg;float s=c.r,w=1.;for(int i=-4;i<=4;i++){if(i==0)continue;vec2 t=texture(uS,cl(vP+uD*float(i))).rg;float k=exp(-float(i*i)*.09)*max(0.,1.-abs(t.g-c.g)*uDz);s+=t.r*k;w+=k;}o=vec4(s/w,c.g,0.,1.);}`.replace('uniform vec2 uD;', 'uniform vec2 uD;uniform float uDz;')],
  /* the lens: every spot spreads as far as it is out of focus */
  coc: [GL_TRI, `in vec2 vP;out vec4 o;uniform vec4 uClip;vec2 cl(vec2 u){return clamp(u,uClip.xy,uClip.zw);}uniform sampler2D uS,uZ0,uAoT;uniform float uAo;uniform vec2 uNF,uPx;uniform vec4 uLensF;float soft(vec2 u){float d=texture(uZ0,cl(u)).r*2.-1.,z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));return clamp(abs(z-uLensF.x)/uLensF.x*uLensF.y-.04,0.,1.);}
void main(){vec2 e=uPx*1.5;float c=min(min(soft(vP+e),soft(vP-e)),min(soft(vP+vec2(e.x,-e.y)),soft(vP+vec2(-e.x,e.y))));c=max(c*uLensF.w,uLensF.z);vec3 s=vec3(0.);float a=0.;for(int i=0;i<4;i++){vec4 t=texture(uS,cl(vP+uPx*(vec2(i&1,i>>1)-.5)));s+=t.rgb*t.rgb;a+=t.a;}o=vec4(sqrt(s*.25*mix(1.,texture(uAoT,vP).r,uAo*(1.-smoothstep(.02,.07,a*.25)))),c);}`],
  bokeh: [GL_TRI, `in vec2 vP;out vec4 o;uniform vec4 uClip;vec2 cl(vec2 u){return clamp(u,uClip.xy,uClip.zw);}uniform sampler2D uS;uniform vec2 uPx;uniform float uMax,uTaps;void main(){vec4 c=texture(uS,vP);vec3 s=c.rgb*c.rgb;float w=1.,t=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;int n=int(uTaps);for(int i=1;i<n;i++){float r=sqrt(float(i)/uTaps);t+=2.39996;vec4 q=texture(uS,cl(vP+vec2(cos(t),sin(t))*r*uMax*uPx));float k=smoothstep(r,r+.1,q.a-.035);s+=q.rgb*q.rgb*k;w+=k;}o=vec4(sqrt(s/w),c.a);}`],
  tent: [GL_TRI, `in vec2 vP;out vec4 o;uniform vec4 uClip;vec2 cl(vec2 u){return clamp(u,uClip.xy,uClip.zw);}uniform sampler2D uS;uniform vec2 uPx;void main(){vec4 s=vec4(0.);float w=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){float k=(x==0?2.:1.)*(y==0?2.:1.);vec4 c=texture(uS,cl(vP+vec2(x,y)*uPx));s+=vec4(c.rgb*c.rgb,c.a)*k;w+=k;}s/=w;o=vec4(sqrt(s.rgb),s.a);}`],
  blur: [GL_TRI, `in vec2 vP;out vec4 o;uniform vec4 uClip;vec2 cl(vec2 u){return clamp(u,uClip.xy,uClip.zw);}uniform sampler2D uS;uniform vec2 uD;uniform float uFirst;vec3 sq(vec2 u){vec3 t=texture(uS,cl(u)).rgb;return t*t;}
void main(){vec3 c=vec3(0.);if(uFirst>.5){for(int i=0;i<4;i++){vec4 s=texture(uS,vP+uD*(vec2(i&1,i>>1)*2.-1.));c+=s.rgb*s.rgb*s.a;}c*=.25;}
 else{c=sq(vP)*.227;c+=(sq(vP+uD*1.385)+sq(vP-uD*1.385))*.316;c+=(sq(vP+uD*3.231)+sq(vP-uD*3.231))*.07;}o=vec4(sqrt(c),1.);}`],
  last: [GL_TRI, `out vec4 o;uniform sampler2D uS,uG1,uG2,uAoT,uDof;uniform vec4 uWin,uVeil;uniform vec2 uSize,uRise;uniform vec3 uPage;uniform float uQ,uRad,uGlo,uFade,uTame,uShade,uAlpha,uSeed,uAo,uLensOn;
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
void main(){vec2 p=gl_FragCoord.xy,m=p-uWin.xy-uWin.zw*.5;float a=clamp(.5-box(m,uWin.zw*.5,min(uRad,min(uWin.z,uWin.w)*.5)),0.,1.);if(a<=0.)discard;
 vec2 s=p*uQ/uSize,q=m/uWin.zw;vec4 t0=texture(uS,s);vec3 c=t0.rgb*t0.rgb*mix(1.,texture(uAoT,s).r,uAo*(1.-smoothstep(.02,.07,t0.a)));if(uLensOn>.5){vec4 b=texture(uDof,s);c=mix(c,b.rgb*b.rgb,smoothstep(.02,.16,b.a));}
 vec3 g1=texture(uG1,s).rgb,g2=texture(uG2,s).rgb;c+=(g1*g1*.55+g2*g2*.8)*uGlo;float y=q.y+.5;c=mix(c,uVeil.rgb,uVeil.a*(1.-smoothstep(uRise.x,uRise.y,y)));c*=1.-uShade*smoothstep(.1,.75,dot(q,q)*1.9);
 c=mix(c,uPage,uFade);vec3 far=c-uPage;c=uPage+far/(1.+max(max(abs(far.r),abs(far.g)),abs(far.b))*uTame);
 float n=fract(sin(dot(p+uSeed,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(p-uSeed,vec2(39.346,11.135)))*24634.6345)-1.;o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))+n/170.,1.)*a*uAlpha;}`],
};
GLSL.depth[0] = GLSL.solid[0];

class Engine {   // everything on the graphics chip
  constructor(){
    const c = this.canvas = make('canvas'); c.id = 'fx-world';
    const gl = this.gl = c.getContext('webgl2', {alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance'});
    if (!gl) throw new Error('no WebGL 2');
    this.p = {}; for (const [k, [v, f]] of Object.entries(GLSL)) this.p[k] = this.program(v, f);   // compiled side by side, checked later
    this.w = this.h = 0;
  }
  program(v, f){ const gl = this.gl, p = gl.createProgram(), s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, src]) => { const h = gl.createShader(t); gl.shaderSource(h, GL_HEAD + src); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return {p, s}; }
  ready(){
    const gl = this.gl; if (this.ok) return this;
    for (const [k, o] of Object.entries(this.p)) {
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error(`${k}: ${gl.getProgramInfoLog(o.p)} ${o.s.map(s => gl.getShaderInfoLog(s)).join(' ')}`);
      o.u = {}; for (let i = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(o.p, i); o.u[a.name] = [gl.getUniformLocation(o.p, a.name), a.type]; }
    }
    this.shape = {}; for (const k of ['box', 'rod', 'drum', 'coin', 'medal', 'ball', 'dome']) { const [v, i] = SHAPES[k](), V = gl.createBuffer(), I = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, V); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, I); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i), gl.STATIC_DRAW); this.shape[k] = {V, I, n: i.length}; }
    this.none = gl.createVertexArray(); const S = this.sunS = 2048;
    this.sun = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sun); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.sunF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sunF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sun, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.pic = this.pictures(); this.deep = this.tryDepth(); this.ok = true; return this;
  }
  /* Not every chip hands over the depth of a smoothed picture. Try it once, on four dots: without it there is one focus for everything. */
  tryDepth(){
    const gl = this.gl, F = gl.createFramebuffer(), c = gl.createRenderbuffer(), z = gl.createRenderbuffer(), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), d = this.target(4, 4, gl.DEPTH_COMPONENT24, {depth: true, near: true}), o = this.target(4, 4), px = new Uint8Array(4); for (let i = 0; i < 9 && gl.getError(); i++); gl.bindFramebuffer(gl.FRAMEBUFFER, F);
    for (const [r, f, at] of [[c, gl.RGBA8, gl.COLOR_ATTACHMENT0], [z, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
    gl.viewport(0, 0, 4, 4); gl.depthMask(true); gl.clearDepth(.5); gl.clear(gl.DEPTH_BUFFER_BIT); gl.clearDepth(1); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d.F); gl.blitFramebuffer(0, 0, 4, 4, 0, 0, 4, 4, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, o.F); gl.bindVertexArray(this.none); this.on = null; this.tex(d); this.use(this.p.peek, {uZ0: 0}); this.tri(); gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ok = !gl.getError() && Math.abs(px[0] - 128) < 4;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (const x of [d, o]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.F); } gl.deleteFramebuffer(F); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(z); this.on = null; return ok;
  }
  /* what is engraved: the days and the clock's dial. Drawn once with the device's own fonts. */
  pictures(){
    const gl = this.gl, c = D.createElement('canvas'), S = 128; c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `500 62px ${SANS}`; for (let i = 1; i < 32; i++) g.fillText(String(i), (i % 8) * S + 64, (i / 8 | 0) * S + 67);
    g.save(); g.translate(128, 6 * S + 128); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * TAU); const h = i % 5 === 0; g.lineWidth = h ? 6.5 : 1.8; g.beginPath(); g.moveTo(0, -108); g.lineTo(0, h ? -84 : -101); g.stroke(); g.restore(); } g.restore();
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
  }
  /* What a medal says: a mark in the middle, a line along the top and one along the bottom. */
  engrave(mark, top, low){
    const gl = this.gl, c = D.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.translate(512, 512); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5;
    const arc = (t, r, up) => { g.font = `700 60px ${SANS}`; const gap = 12, ws = [...t].map(c => g.measureText(c).width + gap), all = ws.reduce((a, b) => a + b, 0); let a = -all / 2 / r; [...t].forEach((ch, i) => { a += ws[i] / 2 / r; g.save(); g.rotate(up ? a : -a); g.fillText(ch, 0, up ? -r : r); g.restore(); a += ws[i] / 2 / r; }); return all / 2 / r; };
    const a = top ? arc(top, 354, true) : 0, b = low ? arc(low, 354, false) : 0; g.beginPath(); g.arc(0, 0, 424, 0, 7); g.stroke(); g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); const p = Math.PI / 2 - a - .16, q = -Math.PI / 2 + b + .16; if (p > q) { s > 0 ? g.arc(0, 0, 354, -p, -q) : g.arc(0, 0, 354, Math.PI + q, Math.PI + p); g.stroke(); } }
    if (mark) { const n = mark.length; g.font = `600 ${n < 2 ? 470 : n < 3 ? 372 : 262}px ${SERIF}`; const m = g.measureText(mark), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight; g.fillText(mark, (l - r) / 2, (up - dn) / 2); }
    else { g.lineWidth = 46; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-138, 8); g.lineTo(-42, 106); g.lineTo(146, -104); g.stroke(); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const ani = gl.getExtension('EXT_texture_filter_anisotropic'); if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  }
  /* a set of parts ready to draw. live: its numbers change while it's on screen */
  group(shape, kit, o = {}){
    const gl = this.gl, s = this.shape[shape], a = gl.createVertexArray(), B = gl.createBuffer(), d = kit.data(); gl.bindVertexArray(a);
    gl.bindBuffer(gl.ARRAY_BUFFER, s.V); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, at); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.I);
    gl.bindBuffer(gl.ARRAY_BUFFER, B); gl.bufferData(gl.ARRAY_BUFFER, d, o.live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); let at = 0;
    for (const [i, n] of [[3, 3], [4, 4], [5, 3], [6, 4], [7, 4]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, WIDE * 4, at * 4); gl.vertexAttribDivisor(i, 1); at += n; } gl.bindVertexArray(null);
    return {a, B, d, n: kit.n, i: s.n, box: shape === 'box', m: FLAT, ...o};
  }
  touch(g){ const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, g.B); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.d); }
  drop(g){ this.gl.deleteVertexArray(g.a); this.gl.deleteBuffer(g.B); }
  cards(list){ const gl = this.gl, a = gl.createVertexArray(), B = gl.createBuffer(), d = new Float32Array(list.flat()); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, B); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return {a, B, d, n: list.length}; }
  target(w, h, f, o = {}){ const gl = this.gl, t = gl.createTexture(), F = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f || gl.RGBA8, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, o.near ? gl.NEAREST : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferTexture2D(gl.FRAMEBUFFER, o.depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let z = null; if (o.withDepth) { z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); } if (o.depth) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } return {t, F, w, h, z}; }
  size(w, h, scale){
    const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale)); if (W === this.w && H === this.h && this.main) return; const gl = this.gl; this.w = W; this.h = H; this.scale = scale; this.canvas.width = W; this.canvas.height = H; this.free();
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), F = gl.createFramebuffer(), c = gl.createRenderbuffer(), z = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    const q = k => [Math.max(2, W >> k), Math.max(2, H >> k)], T = (...a) => this.target(...a); this.main = {F, c, z}; this.flat = T(W, H); this.zed = T(W, H, gl.DEPTH_COMPONENT24, {depth: true, near: true}); this.ref = T(...q(1), null, {withDepth: true}); this.ao = [T(...q(1)), T(...q(1))]; this.lens = [T(...q(1)), T(...q(1))]; this.g1 = [T(...q(2)), T(...q(2))]; this.g2 = [T(...q(4)), T(...q(4))];
  }
  free(){ const gl = this.gl; if (!this.main) return; gl.deleteFramebuffer(this.main.F); gl.deleteRenderbuffer(this.main.c); gl.deleteRenderbuffer(this.main.z); for (const x of [this.flat, this.zed, this.ref, ...this.ao, ...this.lens, ...this.g1, ...this.g2]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.F); if (x.z) gl.deleteRenderbuffer(x.z); } this.main = null; }
  use(o, u){ const gl = this.gl; if (this.on !== o) { gl.useProgram(o.p); this.on = o; } for (const k in u) { const l = o.u[k]; if (!l) continue; const v = u[k]; switch (l[1]) { case gl.FLOAT: gl.uniform1f(l[0], v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l[0], v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l[0], false, v); break; default: gl.uniform1i(l[0], v); } } }
  parts(o, list){ const gl = this.gl; for (const g of list) if (!g.hide && g.n) { this.use(o, {uM: g.m, uBox: g.box ? 1 : 0, uBev: g.bev ?? .045, uTile: g.tile ? 1 : 0, uFan: g.fan || NIL, uFold: g.fold || NIL, uFloor: g.floor ? 1 : 0}); gl.bindVertexArray(g.a); gl.drawElementsInstanced(gl.TRIANGLES, g.i, gl.UNSIGNED_SHORT, 0, g.n); } }
  tex(...t){ const gl = this.gl; t.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t || x); }); }
  tri(){ this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  begin(){ const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.on = null; }
  /* One place through one window. win: [left, bottom, width, height] in canvas pixels. fine: how much the device can take, 2 all of it. */
  draw(o){
    const gl = this.gl, P = this.p, {cam, pal, list, cards, t, fine} = o, [ox, oy, ow, oh] = o.win.map(Math.round), OX = clamp(ox, 0, this.w), OY = clamp(oy, 0, this.h), OW = clamp(ox + ow, 0, this.w) - OX, OH = clamp(oy + oh, 0, this.h) - OY; if (OW < 2 || OH < 2) return;
    const blurry = o.focus > .4, q = blurry ? .5 : 1, [x, y, w, h, X, Y, W, H] = [ox, oy, ow, oh, OX, OY, OW, OH].map(v => Math.round(v * q));   // out of focus, half as many dots do
    const far = cam.far, coin = o.coin, near = Math.max(1, Math.min(far - o.reach * 3.2, coin ? far * coin.near * .86 : 1e9)), end = far + o.reach * 6, asp = w / h, sun = o.sun, light = mul(ortho(o.reach, 1, 160), look([o.mid[0] + sun[0] * 80, o.mid[1] + sun[1] * 80, o.mid[2] + sun[2] * 80], o.mid)), V = look(cam.eye, cam.at), PR = persp(cam.fov, asp, near, end, cam.sx, cam.sy), VP = mul(PR, V);
    const lit = o.key ?? 1, wallAt = [(cam.sx * .5 + .5), .5 - cam.sy * .5 - .04, .62, .5], room = .12 + .88 * Math.min(1, lit), bg = {uWin: [x, y, w, h], uA: pal.a.map(v => v * room), uZ: pal.z.map(v => v * room), uGlow: pal.glow.map(v => v * (.25 + .75 * lit)), uWall: wallAt}, same = {uLP: light, uTouch: o.touch || NIL};
    const solid = {...same, ...bg, uEye: cam.eye, uSun: sun, uKey: pal.key.map(v => v * lit), uSky: pal.sky, uLow: pal.low, uRim: pal.rim.map(v => v * (.4 + .6 * lit)), uHue: pal.hue, uBoxA: pal.boxA.map(v => v * (.12 + .88 * lit)), uBoxB: pal.boxB, uEmi: pal.emi * (o.lamps ?? 1), uPale: pal.pale, uInk: pal.ink, uDim: pal.dim, uRough: pal.rough, uShine: pal.shine, uSpot: o.spot, uTop: o.top || 20, uFoot: pal.foot, uLampP: o.lamp?.p || NIL, uLampC: o.lamp?.c || NIL3, uLampQ: o.lamp2?.p || NIL, uLampD: o.lamp2?.c || NIL3, uSize: [this.w, this.h], uSoft: [2.6 / this.sunS * o.soft, 2.6 / this.sunS * o.soft], uSh: 0, uPic: 1, uRef: 2, uFree: 0, uSpin: [Math.cos(o.spin || 0), Math.sin(o.spin || 0)]};
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sunF); gl.viewport(0, 0, this.sunS, this.sunS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2); this.use(P.depth, {...same, uVP: light}); this.parts(P.depth, list.filter(g => !g.floor && !g.bare)); gl.disable(gl.POLYGON_OFFSET_FILL);
    // the polished floor: the same place again, upside down
    const floor = list.some(g => g.floor && !g.hide), mir = floor && fine > 0 && !blurry; if (floor) { const f = this.ref, S = [X >> 1, Y >> 1, (W >> 1) + 1, (H >> 1) + 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, f.F); gl.enable(gl.SCISSOR_TEST); gl.scissor(...S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (mir) { gl.viewport(x / 2, y / 2, w / 2, h / 2); this.tex(this.sun, this.pic, this.flat); this.use(P.solid, {...solid, uVP: mul(VP, MIRROR), uMir: 1, uSize: [this.w / 2, this.h / 2]}); this.parts(P.solid, list.filter(g => !g.floor)); } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.F); gl.viewport(x, y, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, W, H); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none); this.use(P.back, bg); this.tri(); gl.enable(gl.DEPTH_TEST); this.tex(this.sun, this.pic, this.ref); this.use(P.solid, {...solid, uVP: VP, uMir: 0}); this.parts(P.solid, list);
    if (coin) { const d = far * coin.near, t = Math.tan(cam.fov / 2), s = coin.size * 2 * t * d, c = Math.cos(coin.turn), S = Math.sin(coin.turn), k = Math.cos(coin.tip), K = Math.sin(coin.tip), px = (coin.x - cam.sx) * t * asp * d, py = (coin.y - cam.sy) * t * d, l = coin.light;   // it hangs in front of the lens, always lit the same way
      this.tex(this.sun, coin.pic, this.ref); this.use(P.solid, {...solid, uVP: PR, uMir: 0, uFree: 1, uSpin: [1, 0], uEye: NIL3, uSun: unit([-.42, .72, .62]), uKey: [2.3 * l, 2 * l, 1.6 * l], uSky: [.5 * l, .47 * l, .42 * l], uLow: [.05 * l, .04 * l, .03 * l], uHue: [.34 * l, .3 * l, .24 * l], uRim: [.5 * l, .42 * l, .3 * l], uBoxA: [2.6 * l, 2.4 * l, 2.1 * l], uBoxB: [1.8 * l, 1.7 * l, 1.6 * l], uDim: 1, uPale: 0, uLampC: NIL3, uLampD: NIL3, uShine: 1});
      this.coin ||= this.group('medal', (k => (k.put([0, 0, 0], NOQ, [1, .085, 1], [.94, .65, .29], {m: BRASS, pic: 102}), k))(new Kit())); this.coin.m = new Float32Array([c * s, 0, -S * s, 0, S * k * s, -K * s, c * k * s, 0, -S * K * s, -k * s, -c * K * s, 0, px, py, -d, 1]); this.parts(P.solid, [this.coin]); }
    if (cards?.n && pal.show > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); this.use(P.card, {uVP: VP, uEye: cam.eye, uT: t, uShow: pal.show * lit, uX: [V[0], V[4], V[8]], uY: [V[1], V[5], V[9]]}); gl.bindVertexArray(cards.a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cards.n); gl.disable(gl.BLEND); gl.depthMask(true); }
    const blit = (d, bit) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.F); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, d.F); gl.blitFramebuffer(X, Y, X + W, Y + H, X, Y, X + W, Y + H, bit, gl.NEAREST); }; const lens = fine > 0 || o.focus > .01 || !!coin, deep = lens && this.deep; blit(this.flat, gl.COLOR_BUFFER_BIT); if (deep) blit(this.zed, gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.none);
    const part = (d, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.F); gl.viewport(0, 0, d.w, d.h); gl.scissor(Math.max(0, (X >> k) - 2), Math.max(0, (Y >> k) - 2), (W >> k) + 5, (H >> k) + 5); }, pass = (p, d, k, u, ...t) => { part(d, k); this.tex(...t); const m = this.w / t[0].w * .6; this.use(P[p], {...u, uClip: [(X + m) / this.w, (Y + m) / this.h, (X + W - m) / this.w, (Y + H - m) / this.h]}); this.tri(); }, half = this.ao[0], px = [1 / half.w, 1 / half.h], NF = [near, end], tan = Math.tan(cam.fov / 2), ao = deep && fine > 1 && !blurry && pal.ao > .01;
    if (ao) { pass('ao', this.ao[0], 1, {uZ0: 0, uLens: [tan * asp, tan, cam.sx, cam.sy], uNF: NF, uPx: px, uIn: [x / this.w, y / this.h, w / this.w, h / this.h], uRad: o.hug, uEnd: [far + o.spot[2] * .8, far + o.spot[3] * 1.2]}, this.zed); const dz = end / (o.hug * 1.2); pass('aob', this.ao[1], 1, {uS: 0, uD: [px[0], 0], uDz: dz}, this.ao[0]); pass('aob', this.ao[0], 1, {uS: 0, uD: [0, px[1]], uDz: dz}, this.ao[1]); }
    if (lens) { pass('coc', this.lens[0], 1, {uS: 0, uZ0: 1, uAoT: 2, uAo: ao ? pal.ao : 0, uNF: NF, uPx: [1 / this.w, 1 / this.h], uLensF: [far * (o.sharp ?? 1), deep ? o.open * (1 - o.focus) : 0, o.focus, lerp(.62, 1, clamp((1 - (o.sharp ?? 1)) * 3))]}, this.flat, this.zed, this.ao[0]); pass('bokeh', this.lens[1], 1, {uS: 0, uPx: px, uMax: Math.min(26, h * .021), uTaps: o.focus > .02 || coin ? 58 : 30}, this.lens[0]); pass('tent', this.lens[0], 1, {uS: 0, uPx: px}, this.lens[1]); if (coin) { pass('tent', this.lens[1], 1, {uS: 0, uPx: px}, this.lens[0]); pass('tent', this.lens[0], 1, {uS: 0, uPx: px}, this.lens[1]); } }
    if (pal.bloom > .01) { const [a, b] = this.g1, [c, d] = this.g2; pass('blur', a, 2, {uS: 0, uFirst: 1, uD: [1 / this.w, 1 / this.h]}, this.flat); pass('blur', b, 2, {uS: 0, uFirst: 0, uD: [1 / a.w, 0]}, a); pass('blur', a, 2, {uD: [0, 1 / a.h]}, b); pass('blur', c, 4, {uD: [2 / a.w, 2 / a.h]}, a); pass('blur', d, 4, {uD: [1 / c.w, 0]}, c); pass('blur', c, 4, {uD: [0, 1 / c.h]}, d); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); gl.scissor(OX, OY, OW, OH); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.tex(this.flat, this.g1[0], this.g2[0], this.ao[0], this.lens[0]);
    this.use(P.last, {uS: 0, uG1: 1, uG2: 2, uAoT: 3, uDof: 4, uQ: q, uWin: [ox, oy, ow, oh], uSize: [this.w, this.h], uRad: o.rad || 0, uGlo: pal.bloom, uFade: pal.fade, uTame: pal.tame, uPage: pal.page, uShade: pal.shade, uAlpha: o.alpha ?? 1, uVeil: [...pal.veil, o.veil ?? 0], uRise: o.rise || [.06, .46], uSeed: t % 7, uAo: ao ? pal.ao : 0, uLensOn: lens ? 1 : 0}); this.tri(); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE0);
  }
}
const NIL = [0, 0, 0, 0], NIL3 = [0, 0, 0], SANS = '-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI Variable Display","Segoe UI",system-ui,sans-serif', SERIF = 'ui-serif,"New York","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';

/* ====================================================================================================================
   The three models. Each unfolds once, in one continuous movement, and then stands still in a light that hardly moves.
   ==================================================================================================================== */
const IVORY = [.74, .7, .62], SHADE = [.5, .46, .4], METAL = [.93, .7, .37], BRONZE = [.3, .19, .12], NIGHT = [.05, .05, .055], LAMP = [1, .27, .075], WARM = [1, .56, .27], OPAL = [1, .86, .64];
const PAGE = {light: '#F2F2F7', dark: '#000000'};
const ez = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };   // starts and stops without a jolt
/* How a model is lit: in its door, and as the quiet, out-of-focus backdrop of a page. All numbers, so one can turn into the other. The light
   is the real time's: warm and low at the ends of the day, clear at noon, and at night the lamps do more of the work. */
function lights([top, foot, hue, tint]){
  const T = lin(top), F = lin(foot), H = lin(hue), I = lin(tint), k = (c, v, w = 0) => c.map(x => x * v + w), d = new Date(), high = Math.sin((d.getHours() + d.getMinutes() / 60 - 6) / 12 * Math.PI), day = step(-.12, .3, high), low = day * (1 - step(.12, .75, high)), mix3 = (p, q, v) => p.map((x, i) => lerp(x, q[i], v));
  const door = dark => { const v = dark ? .86 : 1; return {a: k(T, v), z: k(F, v), page: F, glow: k(H, lerp(.2, .3, day) * v), key: k(mix3([1.3, 1.26, 1.3], mix3([1.75, 1.62, 1.42], [1.85, 1.3, .84], low), day), v), sky: k(H, .42, .03), low: k(F, .7, .006), rim: k(H, .9, .12), hue: k(H, .3, .004), boxA: [3, 2.75, 2.4], boxB: k(H, .9, .7), emi: lerp(1.25, .85, day), pale: 0, dim: 1, rough: .2, shine: 1, show: .8, bloom: 1, fade: 0, tame: 0, shade: .5, veil: k(F, .8), ao: .95, ink: H, foot: .42}; };
  const L = lin(PAGE.light), quiet = {light: {...door(false), a: L, z: L, page: L, glow: NIL3, hue: L, pale: 1, rough: .6, shine: 0, show: 0, bloom: 0, fade: .08, tame: 13, shade: 0, veil: L, ao: .4, ink: mix3([.46, .46, .48], I, .6)}, dark: {...door(true), a: NIL3, z: NIL3, page: NIL3, glow: k(I, .02), key: k(I, .62), sky: k(I, .05), low: k(I, .01), rim: k(I, .5), hue: k(I, .012), boxA: k(I, .8), boxB: k(I, .4), emi: .8, foot: .1, show: .1, bloom: .6, fade: .06, tame: 20, shade: 0, veil: NIL3, ao: .9}};
  return {door: {light: door(false), dark: door(true)}, page: quiet};
}
const blend = (p, q, k) => { if (k <= 0) return p; if (k >= 1) return q; const o = {}; for (const n in p) o[n] = typeof p[n] === 'number' ? lerp(p[n], q[n], k) : p[n].map((v, i) => lerp(v, q[n][i], k)); return o; };

class Place {
  constructor(eng, name, hues, o){ this.e = eng; this.name = name; this.t = rand(30); this.go = 0; this.up = false; this.heat = 0; this.list = []; this.bornLight = 0; Object.assign(this, {long: 2.05, soft: 1.7, hug: 1.5, open: 1.15, aim: [-.56, .8, .5]}, o); this.look = () => { this.pals = lights(hues); }; this.look(); }
  raise(fast){ this.go = fast ? 1.2 : 0; this.up = !fast; this.glow = fast ? 1 : 0; }
  hold(s){ this.until = Math.max(this.until || 0, this.t + s); }   // keep drawing for this long
  frame(dt){ this.t += dt; if (this.up) { this.go += dt / this.long; if (this.go >= 1.2) { this.go = 1.2; this.up = false; } } this.heat *= Math.exp(-dt * 1.1); const a = Math.atan2(this.aim[0], this.aim[2]) + (this.turned || 0) + Math.sin(this.t * .1) * .1 - (1 - ez(this.go / .95)) * .9, r = Math.hypot(this.aim[0], this.aim[2]); this.sun = unit([Math.sin(a) * r, this.aim[1], Math.cos(a) * r]); this.key = ez(this.go / .8) * (1 + this.heat * .25); this.lamps = step(.72, 1.15, this.go) * (1 + this.heat * .5); this.tick(dt, this.t); }
  get busy(){ return this.up || this.heat > .02 || this.t < (this.until || 0) || this.moving; }
  warm(k = 1){ this.heat = Math.max(this.heat, k); this.hold(1.2); }   // the light swells, and dies down
  dust(n, r, y0, y1, c, extra = []){ if (this.cards) this.e.drop(this.cards); this.cards = this.e.cards([...Array.from({length: n}, () => [rand(r, -r), rand(y1, y0), rand(r, -r), rand(.09, .03), 0, 0, 0, rand(1.6, .4), ...c, rand(.5, .1)]), ...extra]); }
}

/* ---------- BITS: the clock tower at Pilani. It rises out of its own roof, and its clock keeps time to the second. ---------- */
class Tower extends Place {
  constructor(eng){ super(eng, 'bits', ['#153A44', '#030E12', '#3C7484', '#7CC9DB'], {mid: [0, 12, 0], top: 24, reach: 21, half: [7.4, 14.6], pool: [0, 0, 15, 27]}); this.build(); }
  build(){
    const e = this.e, base = new Kit(), rods = new Kit(), T = new Kit(), R = new Kit(), dial = new Kit(), dome = new Kit(), P = {m: PLASTER}, G = {m: LIGHT, e: 1}, B = {m: BRASS}, lamp = () => ({m: LIGHT, e: rand(1.05, .62)});
    const both = f => { f(1); f(-1); }, b = (x, y, z, w, h, d, c = IVORY, o = P) => base.box(x, y, z, w, h, d, c, o), t = (x, y, z, w, h, d, c = IVORY, o = P) => T.box(x, y, z, w, h, d, c, o);
    b(0, 0, .2, 25.4, .34, 9.6); b(0, .34, .2, 24.6, .22, 8.9);   // two steps the whole house stands on
    both(s => {
      const x0 = s * 8, w = 8.6; b(x0, .56, -.35, w - .5, 5.1, 5.3, SHADE); b(x0, 5.66, 0, w + .1, .3, 6.7); b(x0, 5.96, 0, w - .2, .16, 6.3); b(x0, 3, 0, w - .06, .24, 6.36); b(x0, 6.12, 2.98, w - .4, .42, .16); b(s * 12.05, 6.12, 0, .16, .42, 5.9);
      for (let i = 0; i <= 5; i++) b(s * (4 + i * 1.6), .56, 2.95, .36, 5.1, .44); for (let i = 0; i < 5; i++) for (const y of [.86, 3.5]) { const x = s * (4.8 + i * 1.6); base.box(x, y, 2.36, 1.24, 1.92, .06, LAMP, lamp()); b(x, y, 2.5, .055, 1.92, .1); b(x, y + 1.18, 2.5, 1.24, .055, .1); b(x, y - .16, 2.72, 1.3, .14, .5); }
      for (let i = 0; i <= 4; i++) b(s * 12.02, .56, -2.6 + i * 1.3, .44, 5.1, .34); for (let i = 0; i < 4; i++) for (const y of [.86, 3.5]) base.box(s * 11.86, y, -1.95 + i * 1.3, .06, 1.92, .96, LAMP, lamp());
      b(s * 3.68, .34, 0, .72, 6.5, 7.6); b(s * 3.68, 6.84, 0, .86, .24, 7.8);   // the walls the tower comes up between
    });
    b(0, 4.3, 3.5, 6.7, 2.54, .7); b(0, 6.84, 3.5, 7, .24, .9); b(0, .34, -3.5, 6.7, 6.5, .7); b(0, 6.84, -3.5, 7, .24, .9); for (const x of [-2.5, -.84, .84, 2.5]) { rods.rod([x, .34, 3.72], [x, 4.2, 3.72], .23, IVORY, P); b(x, .34, 3.72, .62, .16, .62); b(x, 4.12, 3.72, .62, .2, .62); } for (const x of [-1.67, 0, 1.67]) base.box(x, .4, 3.06, 1.2, 3.5, .06, LAMP, {m: LIGHT, e: 1}); for (let i = 0; i < 4; i++) b(0, i * .085, 5.9 - i * .4, 7.4 - i * .3, .085, 1.4);
    // what rises: the shaft, the clock room, the belfry and the dome
    const lifts = 9, hi = 1.94, y0 = -.6; for (let l = 0; l < lifts; l++) { const y = y0 + l * hi, w = lerp(5.7, 5, l / (lifts - 1)), k = w / 2; t(0, y, 0, w - 1.1, hi, w - 1.1, SHADE); for (const x of [-1, 1]) for (const z of [-1, 1]) t(x * (k - .42), y, z * (k - .42), .84, hi, .84); for (const f of [-1, 1]) for (const i of [-1, 0, 1]) { t(i * .82, y, f * (k - .36), .2, hi, .5); t(f * (k - .36), y, i * .82, .5, hi, .2); } if (l % 3 === 0) t(0, y - .12, 0, w + .02, .24, w + .02); }
    const c = y0 + lifts * hi; t(0, c, 0, 5.5, .22, 5.5); t(0, c + .22, 0, 5.86, .2, 5.86); t(0, c + .42, 0, 4.9, 3.5, 4.9); both(x => both(z => t(x * 2.36, c + .42, z * 2.36, .5, 3.5, .5))); t(0, c + 3.92, 0, 5.6, .22, 5.6); t(0, c + 4.14, 0, 6, .22, 6); t(0, c + 4.36, 0, 5.3, .2, 5.3);
    this.face = c + 2.16; for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2, s = Math.sin(a), k = Math.cos(a), q = qm(spinY(a), spinX(Math.PI / 2)); dial.put([s * 2.47, this.face, k * 2.47], q, [3.02, .16, 3.02], METAL, B); dial.put([s * 2.5, this.face, k * 2.5], q, [2.74, .18, 2.74], OPAL, {m: LIGHT, e: .62, pic: 101}); }
    const v = c + 4.56; both(x => both(z => { t(x * 1.2, v, z * 1.2, .5, 2.5, .5); })); t(0, v, 0, 3.7, .18, 3.7); for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2, s = Math.sin(a), k = Math.cos(a); for (let i = 0; i < 9; i++) { const u = (i + .5) / 9 * Math.PI, X = Math.cos(u) * .95, Y = Math.sin(u) * .86; T.put([s * 1.2 + k * X, v + 1.52 + Y, k * 1.2 - s * X], along([k * -Math.sin(u), Math.cos(u), s * Math.sin(u)]), [.36, .2, .44], IVORY, P); } }
    T.box(0, v + .3, 0, .5, .5, .5, LAMP, {m: LIGHT, e: 1.3}); t(0, v + 2.5, 0, 3.3, .2, 3.3); t(0, v + 2.7, 0, 3.6, .16, 3.6); R.rod([0, v + 2.86, 0], [0, v + 3.12, 0], 1.42, IVORY, P); dome.put([0, v + 3.1, 0], NOQ, [2.7, 3.1, 2.7], IVORY, P); R.rod([0, v + 4.6, 0], [0, v + 6.3, 0], .045, METAL, B); R.rod([0, v + 4.58, 0], [0, v + 4.78, 0], .17, METAL, B); const orb = new Kit(); orb.put([0, v + 5.1, 0], NOQ, [.3, .3, .3], METAL, B); orb.put([0, v + 5.62, 0], NOQ, [.18, .18, .18], METAL, B);
    const hands = new Kit(); for (let i = 0; i < 12; i++) hands.box(0, 0, 0, .1, 1, .05, NIGHT, {m: i % 3 === 2 ? BRASS : STONE}); const floor = new Kit(); floor.box(0, -.04, 0, 190, .04, 190, NIGHT, {m: STONE});
    this.g = {base: e.group('box', base, {bev: .05}), rods: e.group('rod', rods), T: e.group('box', T, {bev: .05}), R: e.group('rod', R), dial: e.group('coin', dial), dome: e.group('dome', dome), orb: e.group('ball', orb), hands: e.group('box', hands, {live: true, bev: .012}), floor: e.group('box', floor, {floor: true})}; this.list = Object.values(this.g); this.dust(46, 17, 1, 32, [1, .9, .72]);
  }
  tick(){
    const g = this.g, a = move(0, -(1 - ez(this.go * 1.55)) * 7.4, 0), m = move(0, -(1 - ez((this.go - .2) / .8)) * 23.4, 0); g.base.m = g.rods.m = a; for (const k of ['T', 'R', 'dial', 'dome', 'orb', 'hands']) g[k].m = m;
    const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, mi = d.getMinutes() + s / 60, wind = (1 - ez(this.go / 1.1)) * 5, h = g.hands; for (let f = 0; f < 4; f++) [[(d.getHours() % 12 + mi / 60) / 12 * TAU - wind * .4, .74, .13, .3], [mi / 60 * TAU - wind * 3, 1.04, .085, .34], [s / 60 * TAU, 1.12, .026, .38]].forEach(([r, L, w, z], i) => { const b = f * Math.PI / 2, S = Math.sin(b), K = Math.cos(b), o = (f * 3 + i) * WIDE, q = qm(spinY(b), spinZ(-r)), u = Math.sin(r) * L * .4, v = Math.cos(r) * L * .4, D_ = 2.3 + z; h.d.set([S * D_ + K * u, this.face + v, K * D_ - S * u, ...q, w, L, .03], o); }); this.e.touch(h);
    this.lamp = {p: [0, 2.4, 5.6, .16], c: WARM.map(v => v * 1.3 * this.lamps)}; this.lamp2 = {p: [2.2, this.face, 4.6, .3], c: OPAL.map(v => v * .7 * this.lamps)};
  }
  view(key){
    return {door: {at: [0, 12.3, 0], az: .52, h: 7, r: 108, half: this.half}, award: {at: [0, 18.6, 0], az: .44, h: 2, r: 104, half: [4.6, 8.4]}, 'bits/courses': {at: [0, 12, 0], az: -.42, h: 6, r: 108, half: [9, 11]}, 'bits/grades': {at: [0, 15.2, 0], az: .36, h: 4, r: 104, half: [6, 7]}, 'bits/cgpa': {at: [0, 13.5, 0], az: 1.12, h: 26, r: 102, half: [9, 11.5]}, 'bits/papers': {at: [0, 10, 0], az: -.95, h: 9, r: 108, half: [9, 11.5]}, 'bits/links': {at: [0, 18.4, 0], az: -1.3, h: 8, r: 104, half: [6, 7]}, 'bits/batch': {at: [0, 11, 0], az: .8, h: 12, r: 108, half: [12, 14]}}[key] || {at: [0, 12.6, 0], az: .16, h: 6, r: 108, half: [8.4, 10.4]};
  }
}

/* ---------- GMAT: a spiral stair, one tread a week. A light under each tread is on as far as that week is done; a point of light rests on this one. ---------- */
class Stair extends Place {
  constructor(eng){ super(eng, 'gmat', ['#1A2446', '#04070F', '#4A5B94', '#7E99F5'], {long: 2.2, hug: 1.1}); this.at = 0; this.set(null, 0); }
  /* list: [{week, done}], the same one motion.js draws its staircase from */
  set(list, week){
    const by = new Map(); for (const p of list || []) { if (!(p.week > 0)) continue; const w = by.get(p.week) || by.set(p.week, [0, 0]).get(p.week); w[1]++; if (p.done) w[0]++; }
    let ks = [...by.keys()].sort((a, b) => a - b); const real = ks.length > 2; if (!real) ks = Array.from({length: 20}, (_, i) => i + 1); const n = ks.length, part = ks.map(k => real ? by.get(k)[0] / by.get(k)[1] : 0), i0 = real ? Math.max(0, ks.indexOf(week)) : 0, key = ks.join(); this.part = part; this.i0 = i0; if (key === this.key) return; this.key = key; this.n = n; this.lit = part.map(() => 0); this.build();
  }
  angle(i){ return i * this.turn - .9; }
  get front(){ const a = this.angle(this.i0); return Math.atan2(Math.cos(a), -Math.sin(a)); }   // from where this week's tread is nearest
  spot(i, r = 3.5, up = 0){ const a = this.angle(i); return [Math.cos(a) * r, .5 + i * this.rise + up, -Math.sin(a) * r]; }
  build(){
    const e = this.e, n = this.n; for (const g of this.list) e.drop(g); this.rise = clamp(17 / n, .56, 1.05); this.turn = clamp(9.6 / n, .34, .52); const top = n * this.rise + 1.6; this.top = top; this.mid = [0, top / 2, 0]; this.reach = Math.max(12, top * .72); this.half = [5.7, top / 2 + 1.9]; this.pool = [0, 0, 9, 21];
    const T = new Kit(), led = new Kit(), rail = new Kit(), col = new Kit(), disc = new Kit(), o = (i, m) => ({m, u: i / n, a: i * this.turn}); for (let i = 0; i < n; i++) { const a = this.angle(i), q = spinY(a), p = this.spot(i, 2.62), [px, y, pz] = this.spot(i, 4.5); T.put([p[0], p[1] - .1, p[2]], q, [4.1, .2, 1.72], IVORY, o(i, PLASTER)); T.put([Math.cos(a) * .95, y - .32, -Math.sin(a) * .95], q, [1.6, .26, .3], IVORY, o(i, PLASTER)); for (const s of [-1, 1]) led.put([p[0] + s * Math.sin(a) * .868, y - .125, p[2] + s * Math.cos(a) * .868], q, [4, .08, .035], LAMP, {...o(i, LIGHT), e: 3.4}); rail.rod([px, y, pz], [px, y + 1.5, pz], .032, METAL, o(i, BRASS)); }
    const fine = 5; for (let j = 0; j < (n - 1) * fine; j++) { const A = this.spot(j / fine, 4.5, 1.5), B_ = this.spot((j + 1.04) / fine, 4.5, 1.5); rail.rod(A, B_, .062, METAL, o((j + .5) / fine, BRASS)); }
    col.rod([0, 0, 0], [0, top + .4, 0], .34, IVORY, {m: PLASTER}); col.rod([0, top + .4, 0], [0, top + .62, 0], .42, METAL, {m: BRASS}); disc.rod([0, 0, 0], [0, .2, 0], 5.7, IVORY, {m: PLASTER}); disc.rod([0, .2, 0], [0, .24, 0], 5.36, METAL, {m: BRASS}); disc.rod([0, .22, 0], [0, .36, 0], 5.28, IVORY, {m: PLASTER});
    const orb = new Kit(); orb.put([0, 0, 0], NOQ, [.46, .46, .46], OPAL, {m: LIGHT, e: 2.4}); const floor = new Kit(); floor.box(0, -.04, 0, 160, .04, 160, NIGHT, {m: STONE});
    this.g = {T: e.group('box', T, {bev: .05}), led: e.group('box', led, {live: true, bev: .01, bare: true}), rail: e.group('rod', rail), col: e.group('drum', col), disc: e.group('drum', disc), orb: e.group('ball', orb, {live: true, bare: true}), floor: e.group('box', floor, {floor: true})}; this.list = Object.values(this.g); 
    this.dust(60, 8, 1, top + 5, [.86, .9, 1], [[0, top * .62, 0, 3.4, 0, top * .9, 0, 0, .55, .66, 1, .055], [0, top * .7, 0, 1.3, 0, top, 0, 0, .8, .87, 1, .06]]); this.paint(1);
  }
  paint(k){ let on = false; this.part.forEach((p, i) => { const w = this.lit[i], v = Math.abs(p - w) < .003 ? p : lerp(w, p, k); if (v === w && k < 1) return; on = true; this.lit[i] = v; const L = 4 * v, a = this.angle(i), r = .6 + L / 2, S = Math.sin(a), K = Math.cos(a), d = this.g.led.d; for (const s of [-1, 1]) { const o = (i * 2 + (s > 0 ? 1 : 0)) * WIDE; d[o] = K * r + s * S * .868; d[o + 2] = -S * r + s * K * .868; d[o + 7] = Math.max(.001, L); d[o + 8] = v ? .08 : 0; } }); if (on) this.e.touch(this.g.led); return on; }
  tick(dt){
    const g = this.g, f = [this.go / 1.02, 1.1, .5, 1]; g.T.fan = g.led.fan = g.rail.fan = f; const p = this.paint(1 - Math.exp(-dt * 3)); const goal = this.go > .55 ? this.i0 : 0, gap = goal - this.at; this.at += gap * (1 - Math.exp(-dt * 2)); if (Math.abs(gap) < .02) this.at = goal; this.moving = p || Math.abs(gap) >= .02;
    const face = this.front + .5, by = this.side == null || this.go < .3 ? null : (face - this.side + Math.PI * 5) % TAU - Math.PI; this.side = by == null ? face : this.side + by * (1 - Math.exp(-dt * 2)); this.turned = this.side - .5; if (Math.abs(by) > .01) this.moving = true;
    const u = ez(this.go), q = this.spot(this.at, 3.1 , .62 + Math.sin(this.t * .7) * .05), e = ez(this.go / 1.02 * 2.1 - this.at / this.n * 1.1), dA = -(1 - e) * this.at * this.turn, c = Math.cos(dA), s = Math.sin(dA); const pos = [q[0] * c + q[2] * s, lerp(.9, q[1], e), q[2] * c - q[0] * s], size = .46 * step(.3, .7, this.go) * (1 + this.heat * .25); g.orb.d.set(pos, 0); g.orb.d.set([size, size, size], 7); this.e.touch(g.orb); const l = step(.35, .8, this.go) * (1 + this.heat * 1.2); this.lamp = {p: [...pos, .5], c: [2.6 * l, 1.9 * l, 1.15 * l]}; this.lamp2 = {p: [0, this.top + 4, 0, .02], c: [.3 * u, .36 * u, .55 * u]};
  }
  view(key){ const m = this.top, i = ['today', 'gmat/plan', 'gmat/questions', 'gmat/homework', 'gmat/practice', 'gmat/skills', 'gmat/mocks', 'gmat/review', 'gmat/score', 'gmat/progress', 'gmat/schools', 'gmat/errors'].indexOf(key); const side = this.side ?? this.front + .5; if (key === 'door') return {at: [0, m / 2 + .2, 0], az: side, h: 24, r: 92, half: this.half}; if (key === 'award') return {at: [0, m * .56, 0], az: side + .4, h: 9, r: 92, half: [5.2, m * .42]}; const k = Math.max(0, i), y = .5 + this.i0 * this.rise + .62; return {at: [0, y - 3.2 - .5 * ((k * .37) % 1), 0], az: this.front + [.35, -.75, .95, -.2, .62, -1.05, .1, 1.15, -.5, .8, -.9, .5][k], h: 10 + 16 * ((k * .61) % 1), r: 90, half: [5, 5.6]}; }
}

/* ---------- Calendar: a tower of stone slabs, one for every month of the year that is over, each turned a little further than the one below. This
   month is the top one: days gone are set into it, days to come still stand proud, and today is brass. ---------- */
class Days extends Place {
  constructor(eng){ super(eng, 'cal', ['#34201A', '#0B0605', '#75503F', '#EFA283'], {long: 2.1, hug: .95, soft: 2}); this.build(); }
  build(){
    const e = this.e, d = new Date(), today = d.getDate(), first = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7, n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), rows = Math.ceil((first + n) / 7), S = 1.9, m = d.getMonth(), th = .98, st = th + .27, H = 1.75 + m * st; this.day = d.toDateString(); for (const g of this.list) e.drop(g);
    const W = 7 * S + .5, Z = rows * S + .5, P = {m: PLASTER}, past = new Kit(), next = new Kit(), now_ = new Kit(), body = new Kit(), at = i => [((first + i - 1) % 7 - 3) * S, H, (((first + i - 1) / 7 | 0) - (rows - 1) / 2) * S]; this.H = H; this.today = at(today); this.half = [8.6, 9.2]; this.mid = [0, H / 2, 0]; this.top = H; this.reach = 13 + H * .42; this.pool = [0, 0, 16, 34];
    for (let i = 1; i <= n; i++) { const [x, , z] = at(i), u = (first + i) / (first + n); if (i < today) past.put([x, H - .16, z], NOQ, [S - .06, .2, S - .06], [.56, .5, .43], {...P, u, pic: i}); else if (i > today) next.put([x, H + .12, z], NOQ, [S - .07, .56, S - .07], IVORY, {...P, u, pic: i}); }
    const [tx, , tz] = this.today; now_.put([tx, H + .42, tz], NOQ, [S - .07, 1.1, S - .07], METAL, {m: BRASS, u: 1, pic: today}); body.put([tx, H - .02, tz], NOQ, [S + .06, .12, S + .06], LAMP, {m: LIGHT, e: 1.4});
    body.box(0, H - 1.38, 0, W + .2, 1.12, Z + .2, IVORY, P); for (const s of [-1, 1]) { body.box(s * (W / 2 + .1), H - 1.4, 0, .5, 1.4, Z + .7, IVORY, P); body.box(0, H - 1.4, s * (Z / 2 + .1), W + .7, 1.4, .5, IVORY, P); }   // the tray the days lie in
    for (let i = 1 - first; i <= rows * 7 - first; i++) if (i < 1 || i > n) { const [x, , z] = at(i); body.put([x, H - .16, z], NOQ, [S - .06, .2, S - .06], IVORY, P); }
    for (let f = 0; f < m; f++) { const q = spinY((f - m) * .04), y = .35 + f * st; body.put([0, y + th / 2, 0], q, [W + .7, th, Z + .7], IVORY, P); body.put([0, y + th + .13, 0], q, [W + .42, .28, Z + .42], LAMP, {m: LIGHT, e: rand(1.5, 1.2)}); } body.put([0, .17, 0], spinY(-m * .04), [W - .1, .36, Z - .1], NIGHT, {m: STONE});
    const floor = new Kit(); floor.box(0, -.04, 0, 170, .04, 170, NIGHT, {m: STONE});
    this.g = {body: e.group('box', body, {bev: .04}), past: e.group('box', past, {tile: true, bev: .05}), next: e.group('box', next, {tile: true, bev: .06}), now: e.group('box', now_, {tile: true, bev: .07}), floor: e.group('box', floor, {floor: true})}; this.list = Object.values(this.g); this.dust(40, 14, H, H + 16, [1, .84, .66]); this.finger = [0, 0, 0, 0]; this.press = new Chase(0, 70, 1);
  }
  tick(dt){
    if (this.day !== new Date().toDateString()) this.build(); const f = [Math.max(.03, ez(this.go / .82)), 0, clamp((this.go - .62) / .5), 1]; for (const k of ['body', 'past', 'next', 'now']) this.g[k].fold = f; this.finger[2] = this.press.step(dt) * .5; this.moving = !this.press.calm; const [x, , z] = this.today, y = this.H * f[0] + 1.6, l = this.lamps * (.9 + this.heat); this.lamp = {p: [x, y, z, .34], c: [1.5 * l, .95 * l, .45 * l]}; this.lamp2 = null;
  }
  touch(x, z, on){ if (on) { this.finger[0] = x; this.finger[1] = z; } this.press.to = on ? 1 : 0; this.hold(.5); }
  view(key){ const H = this.H; return {door: {at: [0, H - 6, 0], az: -.5, h: 57, r: 92, half: this.half}, award: {at: [0, H - 5, 0], az: -.62, h: 40, r: 98, half: [8.4, 9]}, 'gmat/calendar': {at: [0, H - 5, 0], az: .62, h: 44, r: 96, half: [7.4, 7.6]}, 'bits/calendar': {at: [0, H - 5, 0], az: -.8, h: 48, r: 96, half: [7.4, 7.6]}}[key] || {at: [0, H - 5, 0], az: .34, h: 46, r: 96, half: [7.4, 7.6]}; }
}

/* ====================================================================================================================
   The stage: which model shows through which window, where its camera stands and what is in focus, and how much drawing the device can take.
   Every move here is critically damped: it starts gently, slows down for a long time, and never goes past where it is going.
   ==================================================================================================================== */
const PLACE = k => /calendar$/.test(k) ? 'cal' : k.startsWith('bits/') ? 'bits' : 'gmat';   // the model behind a page
const SCALES = [2, 1.5, 1.2, 1, .75], FINE = [2, 2, 2, 1, 0];
const slow = (x, k) => new Chase(x, k, 1), pace = (c, k) => { c.k = k; c.c = 2 * Math.sqrt(k); return c; };

class View {   // one model, its camera and its window
  constructor(p){ Object.assign(this, {p, k: slow(1, 14), w: slow(1, 40), mix: slow(0, 26), blur: slow(0, 26), press: slow(0, 130), tx: slow(0, 8), ty: slow(0, 8), alpha: slow(1, 26), rect: [0, 0, 1, 1], rad: 28, pose: null, show: false}); }
  /* Where it should be, from now on. to(): [rect, corner, pose]. It's asked every frame, so a turned iPad needs nothing extra. k: the camera's pace, w: the window's */
  send(to, jump, k = 14, w = k){ this.from = [this.rect.slice(), this.rad, this.pose?.slice()]; this.to = to; const x = jump || !this.pose ? 1 : 0; this.k = slow(x, k); this.w = slow(x, w); this.k.to = this.w.to = 1; }
  step(dt){
    for (const c of [this.k, this.w, this.mix, this.blur, this.press, this.tx, this.ty, this.alpha]) c.step(dt); const [r, c, p] = this.to(), k = this.k.x, w = this.w.x, f = this.from;
    if (!f[2]) f[2] = p; this.rect = r.map((v, i) => lerp(f[0][i], v, w)); this.rad = Math.max(0, lerp(f[1], c, w)); this.pose = p.map((v, i) => i === 3 ? f[2][3] + ((v - f[2][3] + Math.PI * 5) % TAU - Math.PI) * k : lerp(f[2][i], v, k));
  }
  get calm(){ return this.k.calm && this.w.calm && this.mix.calm && this.blur.calm && this.press.calm && this.alpha.calm; }
  camera(par){
    const [ax, ay, az, a, h, r, V, cx, cy] = this.pose, t = this.p.t, A = a + this.tx.x * .22 + Math.sin(t * .083) * .05 + par * .7, H = h + this.ty.x * 7 + Math.sin(t * .061) * .5 + par * 9, at = [ax, ay, az], eye = [ax + Math.sin(A) * r, Math.max(ay + H, .7), az + Math.cos(A) * r], far = len(sub(eye, at));
    return {eye, at, far, fov: 2 * Math.atan(V * (1 - .03 * this.press.x) / 2 / far), sx: 2 * cx - 1, sy: 1 - 2 * cy};
  }
}

const stage = {
  on: false, mode: 'off', wake: 0, tier: 1, slow: 0, ema: 16, seen: 0, pace: slow(1, 16), par: slow(0, 26), order: [], medal: null,
  boot(){ if (!this.eng) this.eng = new Engine(); },
  /* Puts the drawing behind the app. Fails quietly: then the doors keep their own pictures. The laptop starts at the step it ended on; on a new day one
     step finer, in case it was only busy. */
  start(){
    try {
      this.boot(); this.eng.ready(); if (!this.v) { const e = this.eng; this.v = {bits: new View(new Tower(e)), gmat: new View(new Stair(e)), cal: new View(new Days(e))}; }
      const c = this.eng.canvas; if (!this.wired) { this.wired = true; c.addEventListener('webglcontextlost', guard(e => { e.preventDefault(); calm(); this.stop(); this.v = null; this.lost = true; later(2500, () => this.revive()); })); c.addEventListener('webglcontextrestored', guard(() => this.revive())); }
      D.body.prepend(c); HTML.classList.add('fx-gl'); const pin = store.get('studyhub.fx.tier'); if (pin != null) { this.tier = clamp(+pin, 0, 4); this.pinned = true; } else if (C.where) { const [n, day] = (store.get(STEP) || '').split('|'); if (n) this.tier = clamp(n - (day !== new Date().toDateString()), 1, 4); } this.fit(); return this.on = true;
    } catch (e) { console.warn('StudyHub: no 3D on this device.', e); this.stop(); this.none = true; return false; }
  },
  /* iPadOS takes the graphics chip away from apps in the background. When it's back, build the models again and carry on. */
  revive(){ if (!this.lost || this.on || !live()) return; this.eng = this.v = this.top = null; this.wired = false; this.mode = 'off'; if (this.start()) { this.lost = false; this.met = true; if (planned[0]) note(...planned); sync(); } else this.none = false; },
  stop(){ this.on = false; HTML.classList.remove('fx-gl'); jobs.delete(this.job); this.job = this.medal = null; this.eng?.canvas.remove(); },
  fit(){ const s = Math.min(devicePixelRatio || 1, SCALES[this.tier]); this.eng.size(innerWidth, innerHeight, s); this.area = null; },
  /* the free corner of a page: beside the title and behind the right-hand side */
  corner(){ if (this.area) return this.area; const a = $(C.shell), m = a && $('main', a) || a, r = m?.getBoundingClientRect(), W = innerWidth, H = innerHeight, x = r?.width ? r.left : 0, w = C.frame === null ? W - x : r?.width || W; return this.area = {x: x + w * .5, y: H * -.08, w: w * .5, h: H * .8}; },
  pose(v, key, rect, art){ const o = v.p.view(key), [hw, hh] = o.half, V = Math.max(2 * hh * rect[3] / art.h, 2 * hw * rect[3] / art.w); return [...o.at, o.az, o.h, o.r, V, (art.x - rect[0] + art.w / 2) / rect[2], (art.y - rect[1] + art.h / 2) / rect[3]]; },
  door(name){ return $(`#home .door.${name}`); },
  /* A door's place on screen, whatever it is in the middle of. */
  frame(name){ const d = this.door(name), h = d?.offsetParent; if (!h) return null; const b = h.getBoundingClientRect(); return [b.left + d.offsetLeft, b.top + d.offsetTop - h.scrollTop, d.offsetWidth, d.offsetHeight]; },
  doorTo(v){ let kept = null; return () => { const f = this.frame(v.p.name) || kept; if (!f) return [[0, 0, 1, 1], 28, v.pose || this.pose(v, 'door', [0, 0, 1, 1], {x: 0, y: 0, w: 1, h: 1})]; kept = f; const a = $('mo-art', this.door(v.p.name)), art = a?.offsetWidth > 20 ? {x: f[0] + a.offsetLeft, y: f[1] + a.offsetTop, w: a.offsetWidth, h: a.offsetHeight} : {x: f[0] + f[2] * .1, y: f[1] + f[3] * .06, w: f[2] * .8, h: f[3] * .66}, i = v.press.x * 3; return [[f[0] + i, f[1] + i, f[2] - 2 * i, f[3] - 2 * i], 28, this.pose(v, 'door', f, art)]; }; },
  pageTo(v, key){ return () => { const f = [0, 0, innerWidth, innerHeight]; return [f, 0, this.pose(v, key, f, this.corner())]; }; },
  awardTo(v){ return () => { const W = innerWidth, H = innerHeight, f = [0, 0, W, H], tall = H > W; return [f, 0, this.pose(v, 'award', f, tall ? {x: W * .3, y: -H * .02, w: W * .66, h: H * .6} : {x: W * .6, y: H * .02, w: W * .36, h: H * .86})]; }; },
  /* In colour and sharp, or pale and out of focus. */
  rack(v, page, k = 20, set, soft = k){ for (const [c, far, q] of [[v.mix, 1, k], [v.blur, .45, soft]]) { pace(c, q); c.to = page ? far : 0; if (set) c.set(c.to); } },

  /* ---- where we are ---- */
  home(first, from){
    this.mode = 'home'; this.medal = null; this.stay(24); HTML.classList.add('fx-wait'); later(first ? 420 : 620, () => HTML.classList.remove('fx-wait')); for (const n in this.v) this.v[n].p.look(); const names = ['bits', 'gmat', 'cal'];
    names.forEach((n, i) => { const v = this.v[n], p = v.p; v.show = true; pace(v.alpha, first ? 70 : 34).to = 1;
      if (first) { this.rack(v, false, 20, true); v.alpha.set(0); v.alpha.to = 0; later(30 + i * 90, () => { if (this.mode === 'home') v.alpha.to = 1; }); v.pose = null; v.send(this.doorTo(v), true); p.raise(false); p.go = -.03 - i * .1; }
      else { if (p.go < 1 && !p.up) p.raise(true); if (n === from) { this.rack(v, false, 150, false, 22); v.send(this.doorTo(v), false, 26, 60); v.alpha.set(1); } else { this.rack(v, false, 20, true); v.pose = null; v.alpha.set(0); v.alpha.to = 1; v.send(this.doorTo(v), true); } } });
    this.order = names.map(n => this.v[n]).sort((a, b) => (a.p.name === from) - (b.p.name === from)); this.play();
  },
  /* Through the door: its window grows to the whole screen while the camera moves on and the focus is pulled away; the others go dark. */
  open(name, key){
    this.mode = 'page'; this.area = null; for (const n in this.v) { const v = this.v[n], p = v.p; if (n === name) { v.show = true; v.press.to = v.tx.to = v.ty.to = 0; pace(v.alpha, 60).to = 1; v.send(this.pageTo(v, key), false, 15, 92); later(120, () => { if (this.mode === 'page' && this.top === v) this.rack(v, true, 17); }); if (p.go < 1 || p.up) { p.up = false; p.go = 1.2; } p.hold(1.4); } else { pace(v.alpha, 90).to = 0; later(520, () => { if (this.mode === 'page' && this.top !== v) v.show = false; }); } }
    this.top = this.v[name]; this.order = [...Object.values(this.v).filter(v => v !== this.top), this.top]; this.key = key; this.wake = 0; this.stay(1.6); this.play();
  },
  /* Another page: the camera walks to where that page looks from. A page of another place dissolves into it. */
  page(key){
    const v = this.v[PLACE(key)], was = this.top; this.mode = 'page'; this.key = key; this.area = null; this.par.to = 0; if (v === was && v.show) { v.send(this.pageTo(v, key), false, 7); this.rack(v, true, 20); }
    else { const p = v.p; if (p.go < 1 || p.up) { p.up = false; p.go = 1.2; } v.show = true; this.rack(v, true, 20, true); v.pose = null; v.send(this.pageTo(v, key), true); v.alpha.set(was ? 0 : 1); pace(v.alpha, 34).to = 1; if (was) later(1300, () => { if (this.top === v && was !== v) was.show = false; }); }
    this.top = v; this.order = [...Object.values(this.v).filter(x => x !== v), v]; this.wake = 0; this.stay(.8); this.play();
  },
  /* The page has stepped aside: the model in full light, then a medal in front of it. */
  award(o){ const v = this.top; if (!v || this.mode !== 'page' || !o) return; const e = this.eng, m = this.medal = {pic: e.engrave(o.mark, o.top, o.low), turn: slow(-1.62, 5.5), tip: slow(.34, 4), light: slow(0, 10), size: slow(.31, 5), sharp: slow(.35, 12), t: 0, eng: e}; m.turn.to = -.2; m.tip.to = .07; m.light.to = m.sharp.to = 1; m.size.to = innerHeight > innerWidth ? .36 * innerWidth / innerHeight * 1.3 : .36; m.size.x = m.size.to * .86; this.rack(v, false, 46, false, 20); v.send(this.awardTo(v), false, 5); v.p.warm(1); this.stay(1); this.play(); },
  unaward(){ const m = this.medal, v = this.top; if (!m || m.over) return; m.over = true; pace(m.turn, 13).to = 1.6; pace(m.light, 26).to = 0; if (v) { this.rack(v, true, 40, false, 24); if (this.mode === 'page') v.send(this.pageTo(v, this.key), false, 9); } this.stay(1.4); },
  stay(s){ this.wake = Math.max(this.wake, now() + s * 1000); this.play(); },
  play(){ if (this.on && !D.hidden && !this.job) { this.seen = 0; this.job = work((dt, t, gap) => this.tick(dt, t, gap)); } },
  tick(dt, t, gap){
    if (!this.on || D.hidden) { this.job = null; return false; } this.measure(gap); const up = this.order.filter(v => v.show && v.to), m = this.medal, busy = up.some(v => !v.calm || v.p.busy) || !this.par.calm || m, on = t < this.wake || busy;
    this.pace.to = on ? 1 : 0; const p = this.pace.step(dt); this.par.step(dt); this.eng.begin(); const S = this.eng.scale, H = this.eng.h, dark = DARK.matches ? 'dark' : 'light', home = this.mode === 'home';
    if (m) { m.t += dt; for (const k of ['turn', 'tip', 'light', 'size', 'sharp']) m[k].step(dt); if (m.over && m.light.x < .004) { m.eng.gl.deleteTexture(m.pic); this.medal = null; } }
    for (const v of up) {
      v.step(dt); const pl = v.p; pl.frame(dt * p); const [x, y, w, h] = v.rect; if (v.alpha.x < .004 || w < 2 || h < 2 || x > innerWidth || y > innerHeight || x + w < 0 || y + h < 0) continue; const cam = v.camera(home ? 0 : this.par.x), mixed = blend(pl.pals.door[dark], pl.pals.page[dark], clamp(v.mix.x)), pal = PLAIN.matches && v.mix.x > .99 ? {...mixed, fade: 1} : mixed, coin = this.medal && v === this.top ? m : null;
      this.eng.draw({win: [x * S, H - (y + h) * S, w * S, h * S], rad: v.rad * S, cam, pal, list: pl.list, cards: pl.cards, t: pl.t, sun: pl.sun, spin: pl.turned, key: pl.key * (coin ? 1 - .4 * clamp(m.light.x) : 1), lamps: pl.lamps * (coin ? 1 - .62 * clamp(m.light.x) : 1), lamp: pl.lamp, lamp2: pl.lamp2 && {p: pl.lamp2.p, c: pl.lamp2.c.map(c => c * (1 - .92 * clamp(v.mix.x)))}, touch: pl.finger, mid: pl.mid, reach: pl.reach, spot: pl.pool, top: pl.top, soft: pl.soft, hug: pl.hug, open: pl.open, focus: clamp(v.blur.x), fine: FINE[this.tier], veil: home ? 1 : coin ? .92 * clamp(m.light.x) : (1 - clamp(v.mix.x)) * clamp(1 - v.w.x * 1.6), rise: coin && [.1, .66], alpha: clamp(v.alpha.x),
        sharp: coin ? lerp(1, .56, clamp(m.sharp.x)) : 1, coin: coin && {near: .56, size: m.size.x, turn: m.turn.x + Math.sin(m.t * .55) * .07, tip: m.tip.x + Math.sin(m.t * .4) * .025, x: 0, y: .13, light: m.light.x, pic: m.pic}});
    }
    if (!on && p < .01) { this.job = null; return false; }
  },
  /* If the device can't keep up, draw with fewer dots; if that doesn't help, it wasn't the dots (Low Power Mode draws half as often). If it has
     time to spare, use every dot the screen has. A laptop's screen shows 60 pictures a second or 30 and nothing between, so there a step can help
     without showing it yet: try them all before giving up. If it can hardly draw at all, leave the 3D out until the next start. */
  measure(gap){
    if (this.pinned) return; const set = t => { this.tier = t; if (C.where) store.set(STEP, `${t}|${new Date().toDateString()}`); this.slow = this.seen = this.quick = this.crawl = 0; this.fit(); };
    if (gap > 180) { if (gap < 2500 && (this.crawl = (this.crawl || 0) + 1) > 7) { if (this.tier < 4) set(4); else { this.none = true; later(0, off); } } return; } this.crawl = 0; if (++this.seen < 12) return; const e = this.ema += (gap - this.ema) * .06;
    if (this.sharp && this.tier === 0) { if (e > Math.max(19.5, this.sharp * 1.35)) { if (++this.slow > 30) { this.pinned = true; set(1); } } else this.slow = 0; return; }
    if (e > 23) { if (++this.slow > 36) { if (C.where && this.tier < 4) { this.tried ||= e; set(this.less()); } else if (this.tried && e > this.tried * .88) { this.pinned = true; set(Math.max(0, this.tier - 1)); } else if (this.tier < 4) { this.tried = e; set(this.less()); } else this.pinned = true; } } else this.slow = Math.max(0, this.slow - 2);
    if (this.tier === 1 && !this.tried && devicePixelRatio > 1.5 && e < 18.5 && (this.quick = (this.quick || 0) + 1) > 240) { this.sharp = e; set(0); }
  },
  /* The next step that has really less to draw: on a screen with few dots some of them come to the same. */
  less(){ const dots = t => Math.min(devicePixelRatio || 1, SCALES[t]), t0 = this.tier; let t = t0 + 1; while (t < 4 && FINE[t] === FINE[t0] && dots(t) > dots(t0) * .92) t++; return t; },
  /* which point of the ground is under a finger */
  ground(v, px, py, up = 0){ if (!v?.pose) return null; const c = v.camera(0), [x, y, w, h] = v.rect, V = look(c.eye, c.at), t = Math.tan(c.fov / 2), a = ((px - x) / w * 2 - 1 - c.sx) * t * w / h, b = (1 - (py - y) / h * 2 - c.sy) * t, d = [0, 1, 2].map(i => V[i * 4] * a + V[i * 4 + 1] * b - V[i * 4 + 2]); if (d[1] > -.01) return null; const k = (up - c.eye[1]) / d[1]; return [c.eye[0] + d[0] * k, c.eye[2] + d[2] * k]; },
};

/* ====================================================================================================================
   How things move on the page. Nothing bounces, spins or flies: things come into focus where they belong, and leave by losing it.
   ==================================================================================================================== */
const NEAR = 24;   // the furthest anything travels, in dots
const jumps = e => typeof e === 'string' && (e.startsWith('linear(') ? (e.match(/-?[\d.]+/g) || []).some(v => +v > 1.002) : e.startsWith('cubic-bezier(') && e.slice(13, -1).split(',').some((v, i) => i % 2 && (+v > 1 || +v < 0)));
const nearer = s => s.replace(/rotate[XYZ]?\([^)]*\)/g, '').replace(/translate([XY]?)\(([^)]*)\)/g, (_, ax, v) => `translate${ax}(${v.split(',').map(p => /px$/.test(p.trim()) ? `${clamp(parseFloat(p), -NEAR, NEAR)}px` : p.trim()).join(',')})`).replace(/scale\(([^)]*)\)/g, (_, v) => `scale(${clamp(parseFloat(v), .965, 1.015)})`).trim() || 'none';
/* motion.js, the app's first engine, has springs that overshoot, letters that arrive one by one and pieces that come from far away. It still
   decides what moves and when; on its way to the browser every one of those movements is made shorter and calmer here. */
const AS_IS = /^(MO-S|MO-O|MO-W|MO-TOKEN|MO-PILL|MO-DOOR)$/;
function soften(el, frames, o){
  if (!Array.isArray(frames) || !o || typeof o !== 'object') return [frames, o]; o = {...o}; if (jumps(o.easing)) o.easing = E.soft; frames = frames.map(f => jumps(f.easing) ? {...f, easing: E.soft} : f);
  if (el instanceof SVGElement && (el.matches('.mo-stairs .b') || /scale\(0\)/.test(frames[0]?.transform || ''))) return [[{opacity: 0}, {opacity: 1}], {...o, duration: 900, easing: E.out}];   // the ball on the little stair doesn't hop, and nothing pops up out of a point
  if (el instanceof SVGElement || AS_IS.test(el.nodeName)) return [el.nodeName === 'MO-TOKEN' ? frames.map(f => f.transform ? {...f, transform: f.transform.replace(/scale\([^)]*\)/, '')} : f) : frames, o];
  const a = frames[0], z = frames[frames.length - 1], word = el.nodeName === 'I' && el.parentElement?.matches('.w');
  if (word) return [[{opacity: 0}, {opacity: 1}], {...o, duration: 900, delay: Math.max(0, (o.delay || 0) - 60 * ([...el.parentElement.children].indexOf(el) - 1)), easing: E.out}];   // a word is one thing, not letters
  if (visit && a.opacity === 0 && a.transform && z.opacity === 1 && C?.page.contains(el) && now() - visit.t < 1400) return null;   // the page has its own way in: enter()
  if (a.opacity === 0 && a.transform && C?.fixed?.some(f => f.contains(el))) return [[{opacity: 0}, {opacity: 1}], {...o, duration: 700, easing: E.out}];
  if ((el.nodeName === 'MO-IN' && el.parentElement?.nodeName === 'MO-GHOST') || (C?.where && el.classList.contains('mo-out'))) return [[{opacity: 1, transform: 'none', filter: 'blur(0px)'}, {opacity: 0, transform: nearer(z.transform || 'none'), filter: 'blur(7px)'}], {...o, duration: 230, easing: 'cubic-bezier(.4,0,.6,1)'}];
  frames = frames.map(f => typeof f.transform === 'string' && f.transform !== 'none' ? {...f, transform: nearer(f.transform)} : f); if (el === C?.title) { frames = [{...a, transform: nearer(a.transform), filter: 'blur(6px)'}, {...z, filter: 'blur(0px)'}]; o.duration = 700; o.easing = E.out; if (visit?.door) o.delay = 400; }
  return [frames, o];
}
const calmer = function(frames, o){ if (dead) return plain.call(this, frames, o); let r; try { r = soften(this, frames, o); } catch { r = [frames, o]; } return r ? plain.call(this, ...r) : plain.call(this, [{}, {}], {duration: 1}); };
Element.prototype.animate = calmer;

/* The part of the window the page is seen through, what holds how far down it is, and the point it grows and shrinks about: a page as long as its text
   has to do that about the middle of the window, not its own. */
const sight = () => { if (C.frame) return C.frame.getBoundingClientRect(); const x = Math.max(0, C.page.getBoundingClientRect().left); return {left: x, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth - x, height: innerHeight}; };
const scroller = () => C.frame || D.scrollingElement, pivot = a => { if (a && C.frame === null) a.style.transformOrigin = `50% ${innerHeight / 2 - a.getBoundingClientRect().top}px`; return a; };

/* ---------- a page comes in ---------- */
const LEAF = 'table,ul,ol,nav,article,.list,.grp,.figs,.hist,.pad,.map,.term,.mo-chart,form,svg,details,p,h1,h2,h3,.gh,.hero,.l-card,.l-run,.l-chart,.l-seg,.l-btns,.l-school,.kc-bar,.kc-sub,.kc-month,.kc-grid,.kc-panel,.segs,.seg,.btns';
const mid = r => [r.left + r.width / 2, r.top + r.height / 2], seenBy = r => r.width > 2 && r.height > 2 && r.bottom > -20 && r.top < innerHeight + 20;
function pieces(root, max = 30){
  const out = []; if (!root) return out; const add = (el, d) => { if (el.nodeName.startsWith('MO-') || el.nodeName === 'STYLE') return; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || !seenBy(r)) return;
    if (d < 6 && el.children.length && el.children.length < 40 && r.height > 60 && !el.matches(LEAF) && !(C.leaf && el.matches(C.leaf))) for (const c of el.children) add(c, d + 1); else out.push({el, r}); };
  for (const c of root.children) add(c, 0); return out.sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left).slice(0, max);
}
let visit = null;   // the page change we're in the middle of: {door, dir, t, at, first}
function enter(ps, v, gone){
  const deep = v.door ? 420 : 100, ms = v.door ? 980 : 720; ps.forEach(({el}, i) => { if (v.did?.has(el)) return; v.did?.add(el); const n = Math.min(i, 9), a = run(el, [{translate: v.dir && !v.door ? `${v.dir * NEAR}px 0` : `0 ${v.door ? 34 : 16}px`, opacity: 0, filter: 'blur(8px)'}, {translate: '0 0', opacity: 1, filter: 'blur(0px)'}], {duration: ms, delay: deep + n * (v.door ? 46 : 32), easing: E.out}); if (gone) a.currentTime = gone; });
}
/* The app changes to the next section's colour before the old page has gone. What is leaving keeps the colours it had. */
const tints = () => { const c = getComputedStyle(D.body); return ['--tint', '--tint-bg', '--hero', '--mo-tint', '--ref-ink', '--ref-tint'].map(n => [n, c.getPropertyValue(n)]); }, dye = (e, c) => { if (e && c) for (const [n, v] of c) e.style.setProperty(n, v); }; let worn = null;   // worn: the colours of the page on screen
/* A page that is moved into a box of its own starts where its first margin is, not where it was. y: where its first part stood */
const first = root => root.firstElementChild?.getBoundingClientRect().top, level = (box, y) => { const d = box && y != null && box.firstElementChild ? y - first(box) : 0; if (Math.abs(d) > .5 && Math.abs(d) < 80) box.style.top = `${parseFloat(box.style.top) + d}px`; };
const NAMED = '#rules,#pq';   // the two parts of pages whose looks hang on their id
/* Lists that are scrolled lose their place when they are moved or copied. This remembers it: call what comes back to put it right. to: the copies, in the same order */
const places = (root, to) => { const l = [root, ...$$('*', root)].map((e, i) => (e.scrollTop || e.scrollLeft) && [to ? to[i] : e, e.scrollTop, e.scrollLeft]).filter(Boolean); return () => { for (const [e, y, x] of l) if (e) { e.scrollTop = y; e.scrollLeft = x; } }; };
/* A picture of something that is about to be drawn again, exactly over it. Calling what comes back lets it fade. */
function still(el){
  const r = el?.getBoundingClientRect(); if (!r?.width || !seenBy(r) || el.getElementsByTagName('*').length > 1500) return null; const f = sight(), c = el.cloneNode(true), g = make('fx-old', `left:${f.left}px;top:${f.top}px;width:${f.width}px;height:${f.height}px`); let all = c; for (let p = el.parentElement; p && p !== D.body; p = p.parentElement) { const q = p.cloneNode(false); q.style.cssText = 'display:contents'; q.append(all); all = q; }   // inside empty copies of what it stood in, so that it keeps its looks
  c.style.cssText += `;position:absolute;margin:0;left:${r.left - f.left}px;top:${r.top - f.top}px;width:${r.width}px;height:${r.height}px`; g.inert = true; g.append(all); const keep = places(el, [c, ...$$('*', c)]); D.body.append(g); keep(); const old_ = later(500, () => g.remove());
  return dir => { clearTimeout(old_); timers.delete(old_); run(c, [{opacity: 1, translate: '0 0', filter: 'blur(0px)'}, {opacity: 0, translate: `${-dir * NEAR * .6}px 0`, filter: 'blur(7px)'}], {duration: 300, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both'}, () => g.remove()); };
}
/* Many small things at once, like the numbers of every question: light spreads over them from where you tapped. */
function wave(x, y){ const m = $$('.map,.l-qs', C.page).find(e => seenBy(e.getBoundingClientRect())), cs = m ? [...m.children].map(el => ({el, r: el.getBoundingClientRect()})).filter(c => seenBy(c.r)).slice(0, 170) : []; if (cs.length < 8) return; const b = m.getBoundingClientRect(); x ??= b.left; y ??= b.top; for (const {el, r} of cs) { const [cx, cy] = mid(r); run(el, [{opacity: 0, scale: .94}, {opacity: 1, scale: 1}], {duration: 520, delay: Math.hypot(cx - x, cy - y) * .55, easing: E.out}); } }

/* ---------- under the finger ---------- */
const PRESS = '.row,.pick,.kc-row,.kc-day,.l-set,.l-deck,.hero,.figs>div,.l-fig,.nav,#tabs>*'; let press = null;
function pressIn(e){ if (!live() || e.button > 0) return; const el = e.target.closest?.(C?.press || PRESS); if (!el || e.target.closest('input,select,textarea,.btn,.go,.tick,.more,.switch,.act')) return; const k = clamp(1 - 9 / el.offsetWidth, .95, .992); press = {el, k, x: e.clientX, y: e.clientY, a: run(el, [{scale: 1}, {scale: k}], {duration: 220, delay: 40, easing: E.out, fill: 'both'})}; }
function pressOut(){ const p = press; if (!p) return; press = null; const on = p.a.currentTime > 50; p.a.cancel(); if (on && p.el.isConnected && live()) run(p.el, [{scale: p.k}, {scale: 1}], {duration: 520, easing: E.out, fill: 'none'}); }

/* ====================================================================================================================
   Light in front of the page. What just happened is said with a line of light along the edge of the card it happened to.
   One canvas, there only while something is lit.
   ==================================================================================================================== */
const TONE = {gold: ['178,124,30', '255,205,120'], green: ['24,150,84', '92,232,152'], red: ['214,56,42', '255,104,90']}, tone = n => TONE[n][DARK.matches ? 1 : 0];
const drop = e => { e?.remove(); const l = $('fx-top'); if (l && !l.firstChild) l.remove(); };   // takes something out of the front layer, and the layer with it when nothing is left
const top_ = () => { let l = $('fx-top'); if (!l) { l = make('fx-top'); D.body.append(l); } return l; };
/* The outline of a card, measured along its length from the top left corner. */
function rim(r, rad){
  const w = r.width, h = r.height, c = Math.min(rad, w / 2, h / 2), q = c * Math.PI / 2, a = w - 2 * c, b = h - 2 * c, L = 2 * (a + b) + 4 * q, X = r.left, Y = r.top;
  const at = s => { s = ((s % L) + L) % L; for (const [n, f] of [[a, s => [X + c + s, Y]], [q, s => arc(X + w - c, Y + c, -Math.PI / 2 + s / c)], [b, s => [X + w, Y + c + s]], [q, s => arc(X + w - c, Y + h - c, s / c)], [a, s => [X + w - c - s, Y + h]], [q, s => arc(X + c, Y + h - c, Math.PI / 2 + s / c)], [b, s => [X, Y + h - c - s]], [q, s => arc(X + c, Y + c, Math.PI + s / c)]]) { if (s <= n) return f(s); s -= n; } return [X + c, Y]; }, arc = (x, y, t) => [x + Math.cos(t) * c, y + Math.sin(t) * c];
  return {L, at, near(x, y){ let best = 0, d = 1e9; for (let i = 0; i < 96; i++) { const s = i / 96 * L, p = at(s), e = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (e < d) { d = e; best = s; } } return best; }};
}
const lit = {
  cv: null, list: new Set(),
  open(){ if (this.cv || !live()) return !!this.cv; const c = this.cv = make('canvas'), d = this.d = Math.min(2, devicePixelRatio || 1); c.id = 'fx-lit'; c.width = innerWidth * d; c.height = innerHeight * d; this.cx = c.getContext('2d'); top_().prepend(c); this.job = work(dt => this.tick(dt)); return true; },
  close(){ const c = this.cv; this.cv = this.cx = null; this.list.clear(); jobs.delete(this.job); if (c) drop(c); },
  add(f){ if (this.open()) this.list.add(f); },
  tick(dt){ const g = this.cx; if (!g) return false; if (!live()) { this.close(); return false; } g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; for (const f of [...this.list]) if (f(dt, g) === false) this.list.delete(f); if (!this.list.size) { this.close(); return false; } },
  spot(g, x, y, r, c, a){ if (a <= 0) return; const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(${c},${a})`); s.addColorStop(.35, `rgba(${c},${a * .3})`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); },
  outline(g, r, rad){ const x = r.left, y = r.top, X = x + r.width, Y = y + r.height, c = Math.min(rad, r.width / 2, r.height / 2); g.beginPath(); g.moveTo(x + c, y); g.arcTo(X, y, X, Y, c); g.arcTo(X, Y, x, Y, c); g.arcTo(x, Y, x, y, c); g.arcTo(x, y, X, y, c); g.closePath(); g.stroke(); },
  /* A stroke that is brightest at its head: many strokes from the head, each a little longer than the last, so there are no seams. */
  comet(g, m, head, tail, c, all, k){ const n = Math.max(6, Math.ceil(tail / 5)), P = Array.from({length: n + 1}, (_, i) => m.at(head - k * tail * i / n)); for (const [w, a] of [[11, .06], [5, .17], [1.6, 1]]) { const N = 14, q = 1 - (1 - Math.min(.985, a * all)) ** (1 / N); g.lineWidth = w; g.strokeStyle = `rgba(${c},${q.toFixed(4)})`; for (let i = N; i > 0; i--) { const e = Math.max(1, Math.round(n * (i / N) ** 1.7)); g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let j = 1; j <= e; j++) g.lineTo(P[j][0], P[j][1]); g.stroke(); } } },
  /* Two lights leave a point of the edge, run round the card each their own way and meet on the far side. at(): the card's place now, so it stays on it */
  edge(at, from, name = 'gold', o = {}){
    let r = at(), t = 0, s0 = null; if (!r?.width) return; const rad = o.rad ?? 12, L0 = 2 * (r.width + r.height), T = (o.ms || 620 + L0 * .24) / 1000, c = tone(name), dark = DARK.matches, y0 = from[1] - r.top, x0 = from[0] - r.left;
    this.add((dt, g) => { t += dt; const was = r; r = at(); if (!r) { r = was; if (t < T) t = T; } const m = rim(r, rad), k = clamp(t / T), e = k * k * (3 - 2 * k) * .35 + (1 - (1 - k) ** 2.4) * .65, out = clamp((t - T) / .75); if (out >= 1) return false; s0 ??= m.near(r.left + x0, r.top + y0); const run_ = e * m.L / 2, tail = Math.min(run_, m.L * .3, 460) * (1 - out), base = 1 - out;
      if (dark) g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
      if (tail > 1) for (const d of [-1, 1]) this.comet(g, m, s0 + d * run_, tail, c, base, d);
      for (const d of [-1, 1]) { const p = m.at(s0 + d * run_); this.spot(g, p[0], p[1], 26, c, .5 * base * Math.min(1, t * 6)); } const meet = Math.exp(-(((t - T) / .16) ** 2)); if (meet > .02) { const p = m.at(s0 + m.L / 2); this.spot(g, p[0], p[1], 64, c, .4 * meet); } const rest = .34 * step(.45, 1, k) * (1 - out) ** 2; g.strokeStyle = `rgba(${c},${rest})`; g.lineWidth = 1.2; this.outline(g, r, rad); g.globalCompositeOperation = 'source-over'; });
  },
  /* The whole edge at once, and then it fades. */
  glow(at, name, o = {}){ let r = at(), t = 0; if (!r?.width) return; const T = (o.ms || 950) / 1000, c = tone(name), rad = o.rad ?? 12; this.add((dt, g) => { t += dt; if (t > T) return false; r = at() || r; const a = Math.min(1, t / .09) * (1 - clamp(t / T)) ** 1.6; if (DARK.matches) g.globalCompositeOperation = 'lighter'; for (const [w, k] of [[14, .05], [7, .12], [1.8, .95]]) { g.lineWidth = w; g.strokeStyle = `rgba(${c},${k * a})`; this.outline(g, r, rad); } g.globalCompositeOperation = 'source-over'; }); },
  /* A thin ring opens and is gone. */
  ring(x, y, a, b, name = 'gold', ms = 780){ let t = 0; const c = tone(name); this.add((dt, g) => { t += dt * 1000 / ms; if (t >= 1) return false; const e = 1 - (1 - t) ** 3; g.strokeStyle = `rgba(${c},${.75 * (1 - t) ** 1.8})`; g.lineWidth = 1.6 * (1 - t) + .4; g.beginPath(); g.arc(x, y, lerp(a, b, e), 0, 7); g.stroke(); }); },
};

/* A few words on a piece of glass. */
let glass = null;
function capsule(text){
  if (!live() || !text) return; glass?.(); const e = make('fx-pill'), l = top_(); e.textContent = text; const f = sight(); if (f.width) e.style.cssText = `left:${f.left}px;right:${innerWidth - f.right}px`; l.append(e); const r = e.getBoundingClientRect(), away = () => { if (glass !== away) return; glass = null; run(e, [{opacity: 1, translate: '0 0', filter: 'blur(0px)'}, {opacity: 0, translate: '0 -8px', filter: 'blur(6px)'}], {duration: 380, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both'}, () => drop(e)); }; glass = away;
  run(e, [{opacity: 0, translate: '0 -12px', scale: .97, filter: 'blur(8px)'}, {opacity: 1, translate: '0 0', scale: 1, filter: 'blur(0px)'}], {duration: 760, easing: E.out, fill: 'both'}); later(240, () => lit.edge(() => e.isConnected && {left: r.left, top: r.top, width: r.width, height: r.height}, [r.left + r.width / 2, r.bottom], 'gold', {rad: r.height / 2, ms: 1150})); later(1900 + text.length * 26, away);
}

/* ---------- the bar: a beam on two supports. The bead is how far down the page you are, and the beam bends under it as a real one would:
   y = Pbx(L² - b² - x²) / 6EIL to the left of the load, and the same from the other end to the right of it. ---------- */
const beam = {
  cv: null, W: 0, at: slow(0, 90), on: slow(0, 40), job: null,
  poke(){ const f = scroller(), bar = $(C.head), more = f.scrollHeight - f.clientHeight; if (!bar || !live() || !f.clientWidth) return; if (!bar.offsetWidth) return this.drop(); this.at.to = more > 60 ? clamp(f.scrollTop / more) : 0; this.on.to = more > 60 && f.scrollTop > 24 ? 1 : 0; if (!this.cv && this.on.to) { this.cv = make('canvas'); this.cv.id = 'fx-beam'; if (C.frame === null) this.cv.style.top = `${bar.clientHeight - 8.5}px`; bar.append(this.cv); this.at.set(this.at.to); } if (!this.cv) return; this.W = bar.clientWidth; if (!this.job) this.job = work(dt => this.tick(dt)); },
  tick(dt){ if (!this.cv || !live()) { this.drop(); return false; } this.at.step(dt); this.on.step(dt); if (!this.on.to && this.on.x < .01) { this.drop(); return false; } this.draw(); if (this.at.calm && this.on.calm) { this.job = null; return false; } },
  drop(){ this.cv?.remove(); jobs.delete(this.job); this.cv = this.job = null; this.on.set(0); },
  sag(x, a, L){ const b = L - a; return x <= a ? b * x * (L * L - b * b - x * x) : a * (L - x) * (L * L - a * a - (L - x) ** 2); },
  draw(){
    const c = this.cv, d = Math.min(3, devicePixelRatio || 1), W = this.W, H = 24, dark = DARK.matches, on = this.on.x, L = W, a = clamp(this.at.x, .0001, .9999) * L, k = 5.5 * on * 8 / L ** 4, y = x => 8 + this.sag(x, a, L) * k, N = Math.max(40, W / 12 | 0); if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = H * d; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const line = (from, to, col, w) => { g.beginPath(); for (let i = 0; i <= N; i++) { const x = lerp(from, to, i / N); i ? g.lineTo(x, y(x)) : g.moveTo(x, y(x)); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); }; line(0, W, dark ? `rgba(120,120,128,${.55 * on})` : `rgba(60,60,67,${.24 * on})`, .8); const gold = g.createLinearGradient(0, 0, a, 0); gold.addColorStop(0, `rgba(${dark ? '214,170,98' : '168,118,38'},0)`); gold.addColorStop(1, `rgba(${dark ? '236,196,124' : '168,118,38'},${on})`); line(0, a, gold, 1.4);
    const X = clamp(a, 5, W - 5), Y = y(a) - 3.6, s = g.createRadialGradient(X - 1.2, Y - 1.4, .2, X, Y, 4); s.addColorStop(0, '#FFF3D6'); s.addColorStop(.35, '#E2B869'); s.addColorStop(1, '#8A6224'); g.globalAlpha = on; g.fillStyle = s; g.beginPath(); g.arc(X, Y, 3.5, 0, 7); g.fill(); g.globalAlpha = 1;
  },
};

/* ====================================================================================================================
   What happened, and how it is said. Small things get a line of light. An A, a finished week, a finished set and a new best score get a medal:
   the page steps back out of focus, the model behind it comes into the light, and the medal turns to face you. A tap brings the page back.
   ==================================================================================================================== */
const place = () => stage.on && stage.mode === 'page' && stage.top ? stage.top.p : null, warm = (k, s = 1.2) => { const p = place(); if (p) { p.warm(k); stage.stay(s); } };
const month = () => new Date().toLocaleDateString('en-GB', {month: 'long', year: 'numeric'}).toUpperCase();
let scene = null;
function moment(o){   // o: {mark, top, text, sub, ms}
  if (scene || !live()) return; if (!stage.on || stage.mode !== 'page' || !stage.top || $('dialog[open]') || !$(C.shell)?.offsetWidth) return capsule(o.text);
  const app = pivot($(C.shell)), l = top_(), e = make('fx-line'), b = D.createElement('b'), s = D.createElement('span'); b.textContent = o.text; s.textContent = o.sub || ''; e.append(b); if (o.sub) e.append(s); l.append(e); l.classList.add('up'); const t0 = now(), away = {opacity: 0, scale: 1.03, filter: 'blur(16px)'}, here = {opacity: 1, scale: 1, filter: 'blur(0px)'};
  const gone = run(app, [here, away], {duration: 760, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards'}); const cv = lit.cv; if (cv) run(cv, [{opacity: 1}, {opacity: 0}], {duration: 420, easing: 'ease-out', fill: 'forwards'}, () => { if (lit.cv === cv) lit.close(); }); later(260, () => { if (scene === me && !me.over) stage.award({mark: o.mark, top: o.top, low: month()}); });
  for (const [x, wait] of [[b, 1250], [s, 1420]]) run(x, [{opacity: 0, translate: '0 14px', filter: 'blur(8px)'}, {opacity: 1, translate: '0 0', filter: 'blur(0px)'}], {duration: 1100, delay: wait, easing: E.out, fill: 'both'});
  const me = scene = {end(at_once){ if (me.over || (!at_once && now() - t0 < 420)) return; me.over = true; clearTimeout(me.timer); timers.delete(me.timer); stage.unaward(); run(e, [{opacity: 1, filter: 'blur(0px)'}, {opacity: 0, filter: 'blur(8px)'}], {duration: 320, easing: 'ease-out', fill: 'both'}, () => drop(e)); later(140, () => { l.classList.remove('up'); run(app, [away, here], {duration: 900, easing: E.out, fill: 'none'}); gone.cancel(); scene = null; }); }}; me.timer = later(o.ms || 5200, () => me.end());
}

let streak = 0;
function ticked(id, on){   // before the redraw: where the tick is now
  const find = () => $(`${C.row}[data-id="${CSS.escape(String(id))}"]`, C.page), li = find(), d = li?.querySelector(C.tick), r = d?.getBoundingClientRect(), i = (planned[0] || []).find(p => String(p.id) === String(id)); if (i) i.done = on ? 1 : 0; if (stage.v) stage.v.gmat.p.set(planned[0], planned[1]);
  if (!r?.width) return; if (!on) return void stage.stay(1); const [x, y] = mid(r), box = li.closest(C.group) || li, last = box.getBoundingClientRect(), all = [String(id), ...$$(C.row, box).map(e => e.dataset.id)], at = () => { for (const i of all) { const n = i && $(`${C.row}[data-id="${CSS.escape(i)}"]`, C.page); if (n) return (n.closest(C.group) || n).getBoundingClientRect(); } return null; };
  lit.ring(x, y, r.width * .5, r.width * 1.25); later(90, () => lit.edge(at, [last.left, y], 'gold')); warm(.7, 1.6);
}
function answered(ok, again_, done){   // after the redraw
  if (!again_) streak = ok ? streak + 1 : 0; const card = $$(C.card, C.page).find(e => e.getClientRects().length), all = $$(C.ans, card || C.page), hit = all.find(b => b.classList.contains(ok ? 'ok' : 'no') && (ok || !b.classList.contains('ok'))) || all[0]; if (!card || !hit) return;
  const h = hit.getBoundingClientRect(), [x, y] = mid(h), rad = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 12, own = parseFloat(getComputedStyle(hit).borderTopLeftRadius) || 12, say = $(C.say, card), at = () => card.isConnected && card.getBoundingClientRect(), on = () => hit.isConnected && hit.getBoundingClientRect();
  if (say) run(say, [{translate: '0 10px', opacity: 0, filter: 'blur(5px)'}, {translate: '0 0', opacity: 1, filter: 'blur(0px)'}], {duration: 700, delay: 160, easing: E.out});
  if (!ok) { lit.glow(at, 'red', {rad}); run(card, Array.from({length: 25}, (_, i) => { const t = i / 24; return {translate: `${(7 * Math.sin(t * TAU * 2.5) * Math.exp(-t * 3.6)).toFixed(2)}px 0`}; }), {duration: 520, easing: 'linear', fill: 'none'}); return; }
  run(hit, [{scale: .96}, {scale: 1}], {duration: 620, easing: E.out}); lit.glow(on, 'green', {rad: own, ms: 1300}); lit.edge(at, [x, y], 'green', {rad}); warm(.8, 1.6);
  if (done) later(1150, () => moment({mark: '', top: done.toUpperCase(), text: done})); else if (!again_ && (streak === 3 || (streak && streak % 5 === 0))) later(420, () => capsule(`${streak} in a row`));
}
/* A grade comes out: el is the menu it was chosen from, or its place on screen. */
function graded(el, o){
  const r = el.getBoundingClientRect?.() || el; if (C.where && !el.closest) el = D.elementFromPoint(...mid(r)) || el; const g = String(o.grade || ''), id = el.closest?.('[data-id]')?.dataset?.id, last = el.closest?.(`${C.group},.l-card,.pad`)?.getBoundingClientRect() || r, at = () => (id && $(`[data-id="${CSS.escape(id)}"]`, C.page)?.closest(C.group)?.getBoundingClientRect()) || last; lit.edge(at, mid(r), 'gold'); warm(.8, 1.6);
  if (g[0] === 'A') later(1050, () => moment({mark: g.replace('-', '\u2212'), top: o.code || '', text: g.replace('-', '\u2212') + (o.code ? ` in ${o.code}` : ''), sub: o.called ? 'You called it' : ''})); else if (o.called) later(700, () => capsule('You called it'));
}
/* A mock score is in. */
function scored(total, best){ if (!total) return; if (best) later(500, () => moment({mark: String(total), top: 'NEW BEST', text: `New best: ${total}`})); else { later(200, () => capsule(`Scored ${total}`)); warm(.7, 1.6); } }

/* ---------- Home: the names on the doors, the links below them, and what a finger does to the models inside ---------- */
const doors = () => $$('#home .door');
function words(first, from){
  doors().forEach((d, i) => { const me = from && d.classList.contains(from), t0 = first ? 620 + i * 170 : me ? 260 : 120 + i * 50; [$('.w', d), $('.d', d)].forEach((e, j) => e && run(e, [{opacity: 0, translate: `0 ${first ? 22 : 10}px`, filter: 'blur(9px)'}, {opacity: 1, translate: '0 0', filter: 'blur(0px)'}], {duration: first ? 1500 : 800, delay: t0 + j * (first ? 190 : 70), easing: E.out})); });
  $$('#dock>*').forEach((a, i) => run(a, [{translate: '0 12px', opacity: 0}, {translate: '0 0', opacity: 1}], {duration: first ? 1100 : 640, delay: (first ? 1250 : 160) + i * 45, easing: E.out}));
}
/* Home is hidden at once when a door opens, so what fades away here is a copy of its words. */
function leaveHome(name){
  const g = make('fx-old', 'left:0;top:0;width:100vw;height:100vh'), home = $('#home'); if (!home?.getClientRects().length) return; g.inert = true; const copy = e => { const r = e.getBoundingClientRect(), c = e.cloneNode(true), cs = getComputedStyle(e); c.removeAttribute('id'); for (const x of $$('[id]', c)) x.removeAttribute('id'); c.style.cssText += `;position:absolute;margin:0;left:${r.left}px;top:${r.top}px;width:${r.width + 2}px;height:${r.height}px;font:${cs.font};letter-spacing:${cs.letterSpacing};line-height:${cs.lineHeight};color:${cs.color};text-wrap:${cs.getPropertyValue('text-wrap') || 'wrap'};text-align:${cs.textAlign}`; return c; };
  const parts = []; for (const d of doors()) { const me = d.classList.contains(name); for (const e of [$('.w', d), $('.d', d)]) if (e) parts.push([copy(e), me, g]); } const dk = make('div', 'position:absolute;inset:0;display:block;padding:0;background:none'); $$('#dock>*').forEach(e => parts.push([copy(e), false, dk])); for (const [c, , to] of parts) to.append(c); dk.id = 'dock'; g.append(dk); D.body.append(g);
  for (const [c, me] of parts) run(c, [{opacity: 1, scale: 1, filter: 'blur(0px)'}, {opacity: 0, scale: me ? 1.05 : 1, filter: `blur(${me ? 10 : 4}px)`}], {duration: me ? 420 : 240, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both'}); later(460, () => g.remove());
}
/* The page steps back while its door closes over it. Home is on screen already, so this too is a copy, made of the page's own parts. */
function leavePage(){
  if (C.frame === null) return leaveWindow(); const f = sight(), g = make('fx-old', 'left:0;top:0;width:100vw;height:100vh'); g.inert = true; let keep = null, page = null, y = null; const tops = [], put = (e, r) => { const c = e.cloneNode(true); c.style.cssText += `;position:absolute;inset:auto;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;visibility:visible;transform:none;margin:0`; g.append(c); return c; };
  if (C.page.getElementsByTagName('*').length < 1900) { const w = make('fx-in', `left:${f.left}px;top:${f.top}px;width:${f.width}px;height:${f.height}px;overflow:hidden`), r = C.page.getBoundingClientRect(), i = make('fx-in', `left:${r.left - f.left}px;top:${r.top - f.top}px;width:${r.width}px`); keep = places(C.page); y = first(C.page); while (C.page.firstChild) i.append(C.page.firstChild); for (const e of $$('[id]', i)) if (!e.matches(NAMED)) e.removeAttribute('id'); w.append(i); g.append(w); page = i; } else C.page.replaceChildren();
  for (const s of ['#side', '#bar', '#title']) { const e = $(s), r = e?.getBoundingClientRect(); if (r?.width && r.right > 0 && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden') { const c = put(e, r); tops.push([c, e.scrollTop]); } } D.body.append(g); keep?.(); for (const [c, y] of tops) c.scrollTop = y; level(page, y); dye(g, worn);
  run(g, [{opacity: 1, scale: 1, filter: 'blur(0px)'}, {opacity: 0, scale: .985, filter: 'blur(10px)'}], {duration: 340, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both'}, () => g.remove());
}
/* The same where every page stays in place and the window scrolls: a copy of the part you can see, inside empty copies of what it stands in. */
function leaveWindow(){
  const app = $(C.shell), r = app?.getBoundingClientRect(); if (!r?.width) return; const g = make('fx-old', 'left:0;top:0;width:100vw;height:100vh'), a = app.cloneNode(false), m = C.page.cloneNode(false), side = $(C.side), back = []; g.inert = true;
  const put = (e, to) => { const c = e.cloneNode(true); back.push(places(e, [c, ...$$('*', c)])); to.append(c); }; if (side?.offsetWidth) put(side, a); if (C.page.getElementsByTagName('*').length < 6000) for (const e of C.page.children) if (e.offsetHeight && e.getElementsByTagName('*').length < 1900) put(e, m); a.append(m);
  for (const e of $$('input[type=radio]', a)) e.removeAttribute('name'); a.style.cssText = `position:absolute;margin:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; g.append(a); D.body.append(g); for (const f of back) f(); dye(g, worn);
  run(g, [{opacity: 1, scale: 1, filter: 'blur(0px)'}, {opacity: 0, scale: .985, filter: 'blur(10px)'}], {duration: 340, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both'}, () => g.remove());
}
const doorAt = t => { const d = t?.closest?.('#home .door'); return d && ['bits', 'gmat', 'cal'].find(n => d.classList.contains(n)); };
function overDoor(e){
  if (stage.mode !== 'home' || !stage.on) return; const n = doorAt(e.target), x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; for (const k in stage.v) { const v = stage.v[k], me = k === n ? 1.4 : .6; v.tx.to = -x * me; v.ty.to = y * me; } stage.stay(24);
  const v = stage.v.cal, g = n === 'cal' && stage.ground(v, e.clientX, e.clientY, v.p.H); g ? v.p.touch(g[0], g[1], true) : v.p.touch(0, 0, false);
}
function offDoor(){ if (stage.v) { for (const k in stage.v) { const v = stage.v[k]; v.press.to = 0; if (stage.mode === 'home') v.tx.to = v.ty.to = 0; } stage.v.cal.p.touch(0, 0, false); } }

/* ====================================================================================================================
   Listening in on motion.js, and turning everything on and off.
   ==================================================================================================================== */
let old = null, at0 = {x: innerWidth / 2, y: innerHeight / 2, t: -1e9}, planned = [null, 0], paging = null, chosen = null;
const key = box => { if (C?.where) return C.where(box); const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); return p[0] === 'gmat' || p[0] === 'bits' ? p[1] ? p.slice(0, 2).join('/') : p[0] === 'gmat' ? 'gmat/plan' : 'bits/courses' : p[0] || 'home'; };
const note = (list, week) => { if (Array.isArray(list) && list.length) { planned = [list, week]; if (stage.on) stage.v.gmat.p.set(list, week); } };

const DOORS = ['bits', 'gmat', 'cal'], doorOf = n => DOORS.includes(n) ? n : 'bits';   // the laptop app names the page behind the door, as motion.js lets it
/* The laptop app keeps every page in place and shows one at a time: box is the one that comes, was the one that goes. It calls before it has switched
   over, so what depends on the new page waits until it has. A page that opens on one of its tabs calls twice; that is one change. */
let turning = false;
function part(dir, box, was){
  const twice = turning && visit?.gone, d = visit?.door && (twice || !visit.gone) ? visit.door : null, had = worn, k = key(box); pressOut(); scene?.end(true); const v = visit = {door: d, dir: twice ? visit.dir : Math.sign(dir || 0), t: now(), gone: true, box: twice ? visit.box : box, did: new WeakSet()};   // did: what has come in already
  const room = getComputedStyle(C.page).paddingLeft;
  if (stage.on) { if (!d) stage.page(k); else if (twice) stage.open(d, k); } const r = old.go(dir, box, twice ? null : was); if (was?.classList.contains('mo-out')) dye(was, had);
  turning = true; soon(() => { turning = false; worn = tints(); if (d && !twice) frameIn(); if (visit === v && !v.at) drawn();
    if (was?.classList.contains('mo-out') && getComputedStyle(C.page).paddingLeft !== room) for (const a of was.getAnimations()) a.finish(); }); return r;   // the sidebar went or came: the old page has lost its place, so it goes at once
}

function install(MO){
  old = {...MO}; const wrap = (k, f) => { if (typeof MO[k] !== 'function') return; MO[k] = (...a) => { if (!C || !live()) return old[k](...a); try { return f(...a); } catch (e) { die(e); return old[k](...a); } }; };
  const start = MO.start; MO.start = c => { const r = start(c); try { begin(c); } catch (e) { die(e); } return r; };
  wrap('atHome', from => { visit = null; scene?.end(true); if (!stage.on) return old.atHome(from); from = from && from !== 'home' ? doorOf(from) : null; const first = !stage.met; stage.met = true; stage.home(first, from); words(first, from); });
  wrap('door', name => { const page = name; name = doorOf(name); visit = {door: name, dir: 0, t: now()}; if (!stage.on) return old.door(page); leaveHome(name); stage.open(name, key()); });
  wrap('fold', () => { beam.drop(); if (!stage.on) return old.fold(); leavePage(); });
  wrap('plan', (list, week) => { planned = [list, week]; if (stage.on) note(list, week); else old.plan(list, week); });
  wrap('stairs', (list, week, ...r) => { note(list, week); return old.stairs(list, week, ...r); });
  wrap('go', (dir, box, was) => { if (C.where) return part(dir, box, was); if (box !== C.page || was !== box) return old.go(dir, box, was); pressOut(); scene?.end(true); const d = visit?.door && !visit.gone ? visit.door : null; visit = {door: d, dir: Math.sign(dir || 0), t: now(), gone: true}; if (stage.on && !d) stage.page(key()); if (d) frameIn(); const keep = d ? null : places(box), had = worn, y = first(box), ids = $$(NAMED, box).map(e => [e, e.id]), r = old.go(dir, box, d ? null : was), g = d ? null : $('mo-ghost'); if (g) { for (const [e, id] of ids) e.id = id; dye(g, had); level(g.firstElementChild, y); keep(); } worn = tints(); return r; });
  wrap('tick', (id, on, by, cheerFor) => { ticked(id, on); if (cheerFor) { const n = /\d+/.exec(cheerFor)?.[0]; later(1300, () => moment({mark: n || '', top: n ? 'WEEK DONE' : cheerFor.toUpperCase(), text: cheerFor})); } return old.tick(id, on, by, ''); });
  wrap('answer', (ok, again_, done) => answered(ok, again_, done));
  wrap('grade', (el, o) => graded(el, o || {}));
  wrap('mock', (total, best) => scored(total, best));
  const set = MO.set; if (set) MO.set = on => { const r = set(on); refresh(); return r; };
}
/* The sidebar and the bar come in after a door. */
function frameIn(){ for (const [s, x, y] of [[C.side, '-18px', '0'], [C.head, '0', '-8px']]) { const e = $(s); if (e?.offsetWidth && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).position !== 'fixed') run(e, [{translate: `${x} ${y}`, opacity: 0}, {translate: '0 0', opacity: 1}], {duration: 900, delay: 260, easing: E.out}); } }

/* The page was drawn again. */
const drawn = guard(() => {
  if (!live()) return; const t = now();
  if (visit?.gone && (!visit.at || (t - visit.at < (visit.door ? 1800 : 1100) && (visit.did || !visit.first?.isConnected)))) { const ps = pieces(visit.box || C.page); if (ps.length) { const gone = visit.at ? t - visit.at : 0; visit.at ||= t; visit.first = ps[0].el; enter(ps, visit, gone); if (!gone) wave(); } return; }
  if (chosen && t - chosen.t < 700) { const c = chosen; chosen = null; wave(c.x, c.y); }
  if (paging && t - paging.t < 900 && !paging.was?.isConnected) { const m = $('.kc-month,.kc-grid,.kc-list', C.page), p = paging; paging = null; p.gone?.(p.dir); if (m) { run(m, [{translate: `${p.dir * NEAR}px 0`, opacity: 0, filter: 'blur(7px)'}, {translate: '0 0', opacity: 1, filter: 'blur(0px)'}], {duration: 720, easing: E.out}); } }
});

let begun = false, sunk = null;
function sink(on){   // sunk is the animation that holds the page back; letting go of it is what brings the page home
  const a = $(C.shell); if (!a || !!sunk === on) return; if (!on) { const s = sunk; sunk = null; if (live() && a.offsetWidth) run(a, [{scale: .972}, {scale: 1}], {duration: 620, easing: E.out, fill: 'none'}); return s.cancel(); }
  if (!a.offsetWidth) return; sunk = run(pivot(a), [{scale: 1}, {scale: .972}], {duration: 620, easing: E.out, fill: 'forwards'});
}
function sheets(){
  const P = window.HTMLDialogElement?.prototype; if (!P) return; const show = P.showModal;
  P.showModal = function(){ const was = this.open; show.call(this); if (!was) guard(() => { if (live()) sink(true); })(); };
  D.addEventListener('close', guard(() => { if (!$('dialog[open]')) sink(false); }), true);
}
function begin(c){
  C = {...HERE, ...c, ...c.fx}; if (C.frame !== null) C.frame ||= $('#scroll') || C.page.parentElement; for (const [k, v] of Object.entries({row: '.task', tick: '.tick i', card: '.pad', ans: '.ans button', say: '.res'})) C[k] ||= v;
  if (!['bits', 'gmat', 'cal'].every(n => stage.door(n))) stage.none = true;   // not the Home this was made for: leave its doors alone
  D.head.append(css); refresh(); new MutationObserver(ms => { if (ms.some(m => m.type === 'childList' && [...m.addedNodes].some(n => n.nodeType === 1 && !n.nodeName.startsWith('MO-') && !n.dataset?.moGhost))) drawn(); }).observe(C.page, {childList: true, subtree: true});
  const on = (t, f, o = {passive: true}) => addEventListener(t, guard(f), o);
  on('pointerdown', e => { at0 = {x: e.clientX, y: e.clientY, t: now()}; if (scene) return scene.end(); if (stage.mode === 'home' && stage.on) { stage.stay(24); const n = doorAt(e.target); if (n) { stage.v[n].press.to = 1; overDoor(e); } } else pressIn(e); }, {capture: true, passive: true});
  on('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) pressOut(); if (stage.mode === 'home' && (e.pointerType === 'mouse' || e.buttons)) overDoor(e); });
  for (const t of ['pointerup', 'pointercancel']) on(t, () => { pressOut(); offDoor(); }, {capture: true, passive: true});
  on('keydown', e => { if (scene) { scene.end(); if (e.key === 'Escape') e.stopPropagation(); } }, {capture: true, passive: true});
  on('click', e => { const n = e.target.closest?.('.kc-ar button,[data-k=today],.kc-views button'); if (n) { const k = n.dataset.k; const was = $('.kc-month,.kc-grid,.kc-list', C.page); if (live()) paging = {t: now(), dir: k === 'prev' ? -1 : k === 'next' ? 1 : 0, was, gone: still(was)}; } if (e.target.closest?.('.seg button')) chosen = {x: e.clientX || at0.x, y: e.clientY || at0.y, t: now()}; }, {capture: true, passive: true});
  (C.frame || window).addEventListener('scroll', guard(() => { if (!live()) return; const f = scroller(), more = f.scrollHeight - f.clientHeight; if (stage.on && stage.mode === 'page') { stage.par.to = more > 60 ? clamp(f.scrollTop / Math.max(more, 900)) : 0; stage.play(); } beam.poke(); }), {passive: true});
  D.addEventListener('visibilitychange', guard(() => { if (D.hidden) calm(); else { stage.revive(); sync(); } }));
  on('hashchange', () => later(80, sync));
  let w = innerWidth, h = innerHeight; on('resize', () => { if (innerWidth === w && innerHeight === h) return; w = innerWidth; h = innerHeight; lit.close(); beam.drop(); if (stage.on) { stage.fit(); if (stage.mode === 'page') stage.top?.send(stage.pageTo(stage.top, stage.key), true); stage.stay(stage.mode === 'home' ? 20 : .4); } });
  for (const q of [RM, DARK]) q.addEventListener?.('change', guard(() => { if (worn) worn = tints(); refresh(); if (stage.on) stage.stay(.4); })); setInterval(guard(() => { if (stage.on && !D.hidden && !stage.job && stage.mode === 'home') stage.tick(.001, now() + 1e4, 16); }), 20000);   // one frame now and then: the clock on the tower keeps time
  const sheet = $('dialog#sheet'); new MutationObserver(guard(() => settings())).observe(sheet || C.page, {childList: true, subtree: true}); sheets(); begun = true;
}
/* Stop everything that is moving; the app is simply as it is. */
function calm(){
  for (const a of [...running]) try { a.cancel(); } catch {} running.clear(); for (const t of timers) clearTimeout(t); timers.clear(); press?.a.cancel(); sunk?.cancel(); press = visit = paging = chosen = sunk = scene = glass = null; if (stage.medal) { stage.medal.eng.gl.deleteTexture(stage.medal.pic); stage.medal = null; }
  HTML.classList.remove('fx-wait'); lit.close(); for (const e of $$('fx-old,fx-top')) e.remove(); beam.drop(); jobs.clear(); stage.job = null; if (raf) cancelAnimationFrame(raf); raf = 0;
  if (stage.v) for (const k in stage.v) { const v = stage.v[k]; for (const c of [v.k, v.w]) { c.x = c.to = 1; c.v = 0; } v.press.set(0); v.alpha.set(1); if (stage.mode === 'page') { v.show = v === stage.top; v.mix.set(1); v.blur.set(.45); } else { v.mix.set(0); v.blur.set(0); } }
}
/* What the stage should be showing, from what the app is showing. Usually it already is. */
function sync(){ if (!stage.on || !live()) return; const home = !$('#home')?.hidden, k = key(); if (home) { if (stage.mode !== 'home') { const first = !stage.met; stage.met = true; stage.home(first); words(first); } } else if (stage.mode !== 'page' || (stage.key !== k && !(visit?.door && now() - visit.t < 1500))) { if (stage.mode !== 'page') stage.top = null; stage.page(k); } stage.stay(home ? 20 : .4); }
function off(){ calm(); const had = stage.on; stage.stop(); stage.mode = 'off'; stage.top = null; if (dead) Element.prototype.animate = plain; HTML.classList.toggle('fx', allowed()); if (!begun || !had) return; if (planned[0]) old.plan?.(...planned); if (!$('#home')?.hidden) old.atHome?.(null); }   // the doors get their own pictures back
/* The switch, Reduce Motion or the wish for no 3D changed: put the right thing on screen. */
function refresh(){
  if (!C) return; const on = allowed(), want = on && !small && !stage.none; HTML.classList.toggle('fx', on); if (!on && !stage.on) return calm(); if (stage.on === want) return;
  if (!want) return off(); stage.start(); if (begun && stage.on) { if (planned[0]) note(...planned); stage.met = true; sync(); }
}
/* One more switch under the app's own Animations switch, and a way to see a medal without waiting for an A. */
function settings(){
  const m = $(C.motion), row = m?.closest('label'); if (!row || $('#fx-3d')) return; const page = !row.matches('.row'), l = D.createElement(page ? 'p' : 'label'), b = D.createElement('button'), can = () => m.checked && !m.disabled; l.className = 'row'; l.innerHTML = '<span class="x">3D models<span class="s">The scenes on Home and behind each page, and the medal for an A. Off uses less battery.</span></span><input type="checkbox" class="switch" id="fx-3d">'; b.type = 'button'; b.className = 'row lnk'; b.textContent = 'Preview the medal';
  if (page) { l.className = 'lead'; l.innerHTML = '<label><input type="checkbox" id="fx-3d"> 3D models: the scenes on Home and behind each page, and the medal for an A. Off uses less battery.</label>'; b.className = 'act'; }   // the laptop app's switches are lines of text on a page
  const i = $('input', l), paint = () => { i.checked = !small; i.disabled = !can(); b.hidden = !can() || small || !!stage.none; }; paint(); (page && row.closest('p') || row).after(l, b);
  i.addEventListener('change', guard(() => { small = !i.checked; store.set(BIG, small ? 'off' : 'on'); if (!small && !stage.on) stage.none = false; refresh(); paint(); })); m.addEventListener('change', () => setTimeout(paint)); b.addEventListener('click', guard(() => { if (page) return moment(SAMPLE); $('#sheet').close(); const home = !$('#home')?.hidden; if (home) location.hash = '#/today'; later(home ? 1900 : 700, () => moment(SAMPLE)); }));
}
const SAMPLE = {mark: 'A', top: 'STUDYHUB', text: 'Preview', sub: 'The real one comes with your next A'};

const css = make('style'); css.id = 'fx-css'; css.textContent = `
#fx-world{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;display:block}
html.fx-gl body{background:none}html.fx-gl .door{background:none!important;transform:none!important;box-shadow:inset 0 0 0 .5px rgba(255,255,255,.2),0 1px 2px rgba(10,14,24,.1),0 18px 44px -18px rgba(10,14,24,.4)!important}html.fx-gl .door{transition:box-shadow .5s ease-out}html.fx-gl.fx-wait .door{box-shadow:none!important;transition:none}html.fx-gl .door mo-art{visibility:hidden}html.fx-gl .door::after{display:none}
html.fx-gl .door .w{font-weight:600;letter-spacing:-.022em;color:#F6F1E7;text-shadow:none}html.fx-gl .door .d{color:rgba(246,241,231,.66)}
#fx-beam{position:absolute;left:0;top:calc(var(--bar,52px) + var(--st,0px) - 8.5px);width:100%;height:24px;pointer-events:none}html.fx #bar.on,html.fx #refbar:has(#fx-beam){border-color:transparent!important}
fx-top,fx-old,fx-in,fx-pill,fx-line{display:block;pointer-events:none;-webkit-user-select:none;user-select:none}
fx-top{position:fixed;inset:0;z-index:96;overflow:hidden;contain:strict}fx-top.up{pointer-events:auto}fx-old{position:fixed;overflow:hidden;z-index:4}fx-in{position:absolute}fx-old .w i{font-style:normal;display:inline-block}
#fx-lit{position:absolute;left:0;top:0;width:100%;height:100%}
fx-pill{position:absolute;left:0;right:0;top:calc(20px + env(safe-area-inset-top));margin:auto;width:fit-content;max-width:calc(100% - 40px);padding:13px 26px;border-radius:26px;font:600 17px/1.25 var(--disp,system-ui);letter-spacing:-.012em;font-variant-numeric:tabular-nums;color:var(--ink,#111);background:rgba(255,255,255,.74);-webkit-backdrop-filter:blur(26px) saturate(1.7);backdrop-filter:blur(26px) saturate(1.7);box-shadow:0 0 0 .5px rgba(0,0,0,.09),0 14px 40px -10px rgba(10,14,24,.3)}
fx-line{position:absolute;left:24px;right:24px;top:calc(50% + 20vh);text-align:center;color:#F6F1E7}fx-line b{display:block;font:600 clamp(26px,3.5vw,40px)/1.15 var(--disp,system-ui);letter-spacing:-.024em;font-variant-numeric:tabular-nums}fx-line span{display:block;margin-top:8px;font:400 17px/1.35 var(--font,system-ui);color:rgba(246,241,231,.68)}
@media (prefers-color-scheme:dark){fx-pill{color:#F6F1E7;background:rgba(44,44,48,.66);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.16),0 14px 40px -10px rgba(0,0,0,.7)}}
html.mo.mo.mo :is(.btn,.go>span,.ans button,.chip,.ib,.act,.qans button,.plain){transition:transform .5s ${E.out},background .2s}html.mo.mo.mo :is(.btn,.go>span,.ans button,.chip,.ib,.act,.qans button):active,html.mo.mo.mo .go:active>span{transform:scale(.97);transition-duration:.16s,.2s}
html.mo mo-layer>canvas,html.mo mo-ring,html.mo mo-sweep,html.mo mo-wave,html.mo mo-stamp,html.mo mo-shout{display:none!important}
html.mo mo-token{font:600 16px/1.2 var(--disp,system-ui);padding:7px 13px;border-radius:16px;background:rgba(255,255,255,.8);color:#A5321F;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:0 0 0 .5px rgba(0,0,0,.1),0 8px 24px -8px rgba(10,14,24,.35)}html.mo mo-token[data-up="1"]{background:rgba(255,255,255,.8);color:#1E7A3C}
@media (prefers-color-scheme:dark){html.mo mo-token,html.mo mo-token[data-up="1"]{background:rgba(48,48,52,.8);color:#FF8A78}html.mo mo-token[data-up="1"]{color:#7BE39A}}
@media print{#fx-world,fx-top,fx-old{display:none}}
`; D.head.append(css);

try { if (allowed() && !small) stage.boot(); } catch { stage.none = true; }   // shaders start compiling while the app is still being unlocked
if (window.MO) install(window.MO); else Object.defineProperty(window, 'MO', {configurable: true, get: () => undefined, set(v){ Object.defineProperty(window, 'MO', {value: v, writable: true, configurable: true, enumerable: true}); try { install(v); } catch (e) { die(e); } }});
/* If motion.js isn't there to say what happened, the page itself does: places, doors and page changes still work. */
let alone = null;
addEventListener('hashchange', guard(() => { if (!alone || !live()) return; const k = key(); if (k !== alone && !$('#app')?.hidden) { visit = {door: null, dir: 0, t: now(), gone: true}; if (stage.on) stage.page(k); } alone = k; }), true);
const watch = new MutationObserver(guard(() => { if (C) return watch.disconnect(); if (!$('#home') || !$('#view')) return; watch.disconnect(); setTimeout(guard(() => { if (C || !$('#view')) return; alone = key(); begin({page: $('#view'), title: $('#title'), frame: $('#scroll')}); sync(); }), 1200); })); watch.observe(D.body, {childList: true});
/* for trying things out from the console, and for the tests */
window.FX = {stage, lit, moment, capsule, graded, scored, jobs, running, get scene(){ return scene; }, get dead(){ return dead; }};
})();
