/* The woods: flat illustrated trees on a winding 3D path.
   window.Woods = { GAP, D, render(u, dt, motion), project(i) } or null without WebGL. */
window.Woods = null;
try { (() => {
const GAP = 46, D = 9, STOPS = 10, END = -(STOPS - 1) * GAP;
const canvas = document.getElementById('woods');
const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(58, 1, 0.3, 400);
cam.rotation.order = 'YXZ';

let seed = 7;
const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const pick = a => a[Math.floor(R(a.length))];
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const pathX = z => Math.sin(z * .021) * 7 + Math.sin(z * .047 + 1) * 2.6;
const LAKE = { x: 17, z: -32, rx: 20, rz: 25 };
const lake = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
const height = (x, z) => {
  const d = Math.abs(x - pathX(z));
  return (Math.sin(x * .13 + z * .07) * .9 + Math.sin(z * .11 - x * .05) * .7 + d * .05) * smooth(3, 16, d) * smooth(1, 1.5, lake(x, z));
};

/* One palette per stop; sky, fog, ground and leaves all come from it. */
const Z = [
  // the banner: moonlit lake
  { top:'#06457e', hor:'#0e79ab', hill:'#07306b', ground:'#062663', path:'#2a6ea6', leaf:'#073a78', shade:'#041b52', edge:'#1a6ba3', trunk:'#03133f', disc:'#c5e8cd', de:.19, dr:.17, star:.8, kind:0, mote:'#e6ffb0' },
  { top:'#052f68', hor:'#0f6f94', hill:'#06305f', ground:'#07324f', path:'#3d7f95', leaf:'#0a4d6b', shade:'#05274d', edge:'#2393a0', trunk:'#041c3c', disc:'#c5e8cd', de:.26, dr:.12, star:1, kind:0, mote:'#e6ffb0' },
  // dawn
  { top:'#2b5fa8', hor:'#f3b7a4', hill:'#5d6fa6', ground:'#2c6a63', path:'#d9a88c', leaf:'#2f8275', shade:'#1b5262', edge:'#8cc79a', trunk:'#3a3558', disc:'#fff0c2', de:.05, dr:.10, star:.15, kind:0, mote:'#fff3c9' },
  // the yellow house's bright day
  { top:'#12a5e8', hor:'#b5f0f4', hill:'#6fc3a4', ground:'#5cb548', path:'#f1d494', leaf:'#2e9a52', shade:'#14694a', edge:'#8ed45c', trunk:'#6b4330', disc:'#fffbe0', de:.48, dr:.07, star:0, kind:0, mote:'#ffffff' },
  { top:'#2f9fd0', hor:'#e0efac', hill:'#6aa55a', ground:'#4da23e', path:'#e5bd7c', leaf:'#3d9440', shade:'#1c6339', edge:'#a6d24f', trunk:'#5e3a28', disc:'#fff6c4', de:.34, dr:.08, star:0, kind:0, mote:'#fff9c0' },
  // Golden Circle sunset
  { top:'#a83a1c', hor:'#ffb347', hill:'#b3501f', ground:'#6f3418', path:'#f0994a', leaf:'#8f3d14', shade:'#4a1d16', edge:'#ee8a2c', trunk:'#2e1212', disc:'#fff1a8', de:.09, dr:.15, star:0, kind:0, mote:'#ffe27a' },
  // Forgotten Tales snow
  { top:'#6fa3d8', hor:'#e3effa', hill:'#9dbfdd', ground:'#f0f6fc', path:'#b4cde6', leaf:'#4f86ac', shade:'#2f5f8c', edge:'#ffffff', trunk:'#3a4c6e', disc:'#ffffff', de:.22, dr:.09, star:0, kind:1, mote:'#ffffff' },
  // Halfshadow autumn
  { top:'#f6a043', hor:'#ffe6b8', hill:'#e79a55', ground:'#c2591f', path:'#f7cf93', leaf:'#e8791f', shade:'#b5401b', edge:'#ffc23d', trunk:'#fbf3e4', disc:'#fffbe8', de:.30, dr:.10, star:0, kind:2, mote:'#f0661f' },
  // the guide's pink twilight
  { top:'#4b3a8c', hor:'#f7a6bd', hill:'#8a5a9c', ground:'#3f4a6b', path:'#d99bb0', leaf:'#e0607a', shade:'#8f3266', edge:'#ffa99b', trunk:'#37234d', disc:'#ffe9f0', de:.15, dr:.13, star:.7, kind:2, mote:'#ffb3c4' },
  { top:'#0b1f5c', hor:'#2b6fa8', hill:'#123a7a', ground:'#0a2c60', path:'#4a86b8', leaf:'#0d4580', shade:'#06215a', edge:'#3a8ebc', trunk:'#05163f', disc:'#c5e8cd', de:.24, dr:.15, star:1, kind:0, mote:'#e6ffb0' }
];
const KEYS = ['top','hor','hill','ground','path','leaf','shade','edge','trunk','disc','mote'];
for (const z of Z) for (const k of KEYS) z[k] = new THREE.Color(z[k]);
const tmp = new THREE.Color();
const zone = (k, u, out = tmp) => {
  u = Math.min(STOPS - 1, Math.max(0, u)); const i = Math.min(STOPS - 2, Math.floor(u)), t = u - i;
  return typeof Z[i][k] === 'number' ? lerp(Z[i][k], Z[i + 1][k], t) : out.copy(Z[i][k]).lerp(Z[i + 1][k], t);
};
const zAt = z => (-z - 12) / GAP;

/* ---------- shared uniforms and shaders ---------- */
const U = { uTop:{value:new THREE.Color()}, uHor:{value:new THREE.Color()}, uHill:{value:new THREE.Color()}, uDisc:{value:new THREE.Color()},
  uMote:{value:new THREE.Color()}, uMoon:{value:new THREE.Vector3()}, uStar:{value:0}, uTime:{value:0}, uCam:{value:new THREE.Vector3()},
  uLook:{value:new THREE.Vector2()}, uTan:{value:new THREE.Vector2()}, uKind:{value:0}, uPx:{value:1} };
const FOG = `float fogK(float d){float f=clamp((d-9.)/88.,0.,1.);return 1.-pow(1.-f,1.7);}`;

/* sky: gradient, flat clouds, moon or sun, hill ridges */
const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,
  fragmentShader: `varying vec2 p;uniform vec3 uTop,uHor,uHill,uDisc,uMoon,uCam;uniform vec2 uLook,uTan;uniform float uStar,uTime;
  float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float ridge(float a,float k){return sin(a*3.1+k)*.035+sin(a*7.3+k*2.)*.018+abs(fract(a*46.+k)-.5)*.014+abs(fract(a*83.+k)-.5)*.009;}
  void main(){
    float az=uLook.x+atan(p.x*uTan.x),el=uLook.y+atan(p.y*uTan.y);
    vec3 c=mix(uHor,uTop,smoothstep(.0,.62,el));
    vec2 s=vec2(az,el)*70.;float r=h(floor(s));
    c+=uStar*step(.965,r)*smoothstep(.22,.05,length(fract(s)-.5))*smoothstep(.12,.4,el)*(.6+.4*sin(uTime*1.5+r*400.));
    vec2 m=p*uTan-tan(clamp(uMoon.xy-uLook,-1.4,1.4));float d=length(m),w=fwidth(d);
    c=mix(c,uDisc,.28*smoothstep(uMoon.z*2.6,uMoon.z,d));
    c=mix(c,uDisc,smoothstep(w,-w,d-uMoon.z));
    float cl=n(vec2(az*3.+uTime*.006,el*17.))*.65+n(vec2(az*8.+uTime*.01,el*38.))*.35,cw=fwidth(cl);
    c=mix(c,mix(c,uHor,.5),smoothstep(.56-cw,.56+cw,cl)*smoothstep(.05,.15,el)*.75);
    for(int i=0;i<3;i++){float k=float(i),e=el-(.105-k*.034+ridge(az+uCam.x*.002*(k+1.),k*2.7+uCam.z*.0016*(k+1.)));
      float q=fwidth(el);c=mix(c,mix(uHor,uHill,.28+k*.26),smoothstep(q,-q,e));}
    c=mix(c,uHor,smoothstep(.03,-.02,el)*.55);
    gl_FragColor=vec4(c,1.);}` }));
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

/* ground, path and lake */
{
  const rows = 400, cols = 44, z0 = 14, z1 = END - 120, pos = [], g = [], p = [], off = [], idx = [];
  for (let r = 0; r <= rows; r++) { const z = lerp(z0, z1, r / rows), gc = zone('ground', zAt(z)).clone(), pc = zone('path', zAt(z)).clone();
    for (let c = 0; c <= cols; c++) { const t = c / cols * 2 - 1, o = Math.sign(t) * (Math.abs(t) * 12 + Math.pow(Math.abs(t), 3) * 70), x = pathX(z) + o;
      pos.push(x, height(x, z), z); g.push(gc.r, gc.g, gc.b); p.push(pc.r, pc.g, pc.b); off.push(o);
      if (r < rows && c < cols) { const a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } } }
  const geo = new THREE.BufferGeometry(), F = (n, a, s) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  F('position', pos, 3); F('aG', g, 3); F('aP', p, 3); F('aO', off, 1); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, extensions: { derivatives: true },
    vertexShader: `attribute vec3 aG,aP;attribute float aO;varying vec3 g,q,w;varying float o;void main(){g=aG;q=aP;o=aO;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 g,q,w;varying float o;uniform vec3 uHor,uDisc,uMoon,uCam,uTop;uniform float uTime;${FOG}
    float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float st(float a,float b){float k=fwidth(b)+.001;return smoothstep(a-k,a+k,b);}
    void main(){
      float e=abs(o)+n(w.xz*.9)*.9-.45+n(w.xz*3.)*.25,d=distance(w,uCam);
      vec3 c=mix(g,g*1.18,st(.56,n(w.xz*.33)));
      c=mix(c,g*.8,st(.66,n(w.xz*.55+40.)));
      c=mix(c,mix(g,q,.45),1.-st(2.05,e));
      vec3 pc=mix(q,q*.88,st(.6,n(w.xz*vec2(1.3,.6)+9.)));
      pc=mix(pc,q*1.09,st(.8,n(w.xz*4.)));
      c=mix(c,pc,1.-st(1.6,e));
      float f=fogK(d);
      float L=length((w.xz-vec2(${LAKE.x}.,${LAKE.z}.))/vec2(${LAKE.rx}.,${LAKE.rz}.))+n(w.xz*.25)*.14;
      if(L<1.12){
        vec3 v=normalize(w-uCam);float az=atan(v.x,-v.z),el=-asin(v.y);
        float rip=sin(w.z*2.2+sin(w.x*.5+uTime*.5)*1.4+uTime*.9);
        vec3 wa=mix(vec3(0.,.73,.86),vec3(0.,.56,.76),smoothstep(0.,.16,el));
        wa=mix(wa,vec3(.1,.8,.9),step(.82,rip)*.5);
        float mm=length(vec2(az-uMoon.x+rip*.010,(el-uMoon.y*.5)*1.25));
        wa=mix(wa,mix(wa,uDisc,.62),st(0.,uMoon.z*.96-mm));
        wa=mix(wa,g*.75,st(1.0,L));
        c=mix(c,wa,1.-st(1.1,L));f*=.45;
      }
      gl_FragColor=vec4(mix(c,uHor,f),1.);}` }));
  m.frustumCulled = false; scene.add(m);
}

/* ---------- sprites drawn once on canvas ----------
   Trees are masks: black = leaf, red = shaded side, green = lit edge, blue = trunk.
   Props are painted in real colour. */
const LEAF = '#000', SH = '#f00', ED = '#0f0', TR = '#00f';
const sprite = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.lineCap = x.lineJoin = 'round'; draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy()); return t;
};
const blob = (x, cx, cy, r, f, sq = .85) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, q = r * (1 + Math.sin(a * 5 + cx) * .05); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * sq); } x.fill(); };
const poly = (x, f, ...p) => { x.fillStyle = f; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.fill(); };
const ell = (x, f, cx, cy, a, b = a, r = 0) => { x.fillStyle = f; x.beginPath(); x.ellipse(cx, cy, a, b, r, 0, 6.3); x.fill(); };

const spruce = full => sprite(512, 1024, (x, w, h) => {
  const c = w / 2; poly(x, TR, c - 5, 40, c + 5, 40, c + 17, h, c - 17, h);
  const N = full ? 23 : 19;
  for (let i = 0; i < N; i++) { const t = i / (N - 1), y = 60 + Math.pow(t, 1.08) * (full ? 830 : 720), W = 22 + t * (full ? 205 : 165), th = 30 + t * 34;
    for (const s of [-1, 1]) { const L = W * R(.8, 1.1), dr = L * R(.28, .45);
      x.fillStyle = s < 0 ? SH : LEAF; x.beginPath(); x.moveTo(c - s * 6, y - 12);
      x.quadraticCurveTo(c + s * L * .55, y + dr * .25, c + s * L, y + dr);
      for (let k = 8; k >= 0; k--) { const q = k / 9, b = y + dr * q * (.5 + q * .5); x.lineTo(c + s * L * (q + .05), b + th * (1.15 - q * .95) + R(9)); x.lineTo(c + s * L * q, b + th * (.72 - q * .55)); }
      x.fill();
      if (s > 0 || i % 2) { x.fillStyle = ED; x.beginPath(); x.moveTo(c + s * 4, y - 10); x.quadraticCurveTo(c + s * L * .55, y + dr * .25, c + s * L, y + dr); x.quadraticCurveTo(c + s * L * .5, y + dr * .25 + 15, c + s * 4, y + 4); x.fill(); } } }
  poly(x, LEAF, c, 8, c + 13, 80, c - 13, 80);
});
const clumps = (x, cs) => { for (const [a, b, r] of cs) blob(x, a, b, r, SH); for (const [a, b, r] of cs) blob(x, a + r * .1, b - r * .13, r * .86, LEAF); for (const [a, b, r] of cs) { blob(x, a + r * .3, b - r * .4, r * .42, ED, .6); blob(x, a + r * .22, b - r * .28, r * .42, LEAF, .62); } };
const round = v => sprite(512, 1024, (x, w, h) => {
  const c = w / 2; x.strokeStyle = TR;
  x.fillStyle = TR; x.beginPath(); x.moveTo(c - 22, 440); x.quadraticCurveTo(c - 14, 850, c - 58, h); x.lineTo(c + 58, h); x.quadraticCurveTo(c + 12, 850, c + 24, 440); x.fill();
  for (const [a, b, l] of [[-120, 470, 18], [125, 430, 16], [-60, 340, 14]]) { x.lineWidth = l; x.beginPath(); x.moveTo(c, 720); x.quadraticCurveTo(c + a * .2, 600, c + a, b); x.stroke(); }
  x.fillStyle = SH; x.beginPath(); x.moveTo(c - 20, 560); x.quadraticCurveTo(c - 10, 850, c - 58, h); x.lineTo(c - 16, h); x.quadraticCurveTo(c, 850, c - 2, 560); x.globalAlpha = 1; x.fill();
  clumps(x, v ? [[130, 440, 105], [385, 420, 110], [255, 480, 100], [180, 290, 115], [335, 270, 120], [255, 160, 110]] : [[110, 380, 85], [400, 400, 92], [250, 330, 125], [160, 230, 100], [350, 215, 108], [250, 120, 92]]);
});
const birch = sprite(512, 1024, (x, w, h) => {
  for (const [a, b, l] of [[200, 190, 36], [330, 240, 25]]) { x.strokeStyle = TR; x.lineWidth = l; x.beginPath(); x.moveTo(a === 200 ? 240 : 285, h + 10); x.quadraticCurveTo(a, 700, a + 20, b); x.stroke(); }
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 44; i++) { const y = R(250, 1010), a = R(170, 320); poly(x, SH, a, y, a + R(16, 34), y + 3, a + 4, y + R(6, 13)); } x.globalCompositeOperation = 'source-over';
  const cs = [[130, 330, 68], [350, 350, 78], [235, 260, 92], [150, 190, 68], [325, 175, 82], [235, 95, 70]]; clumps(x, cs);
  for (let i = 0; i < 70; i++) { const a = R(6.283), r = R(120, 215); ell(x, pick([LEAF, SH, ED]), 240 + Math.cos(a) * r, 260 + Math.sin(a) * r * 1.08, 12, 7, R(3)); }
});
/* big trunk that runs out of the top of the view */
const trunk = sprite(512, 1024, (x, w, h) => {
  x.fillStyle = TR; x.beginPath(); x.moveTo(170, 0); x.bezierCurveTo(200, 500, 175, 800, 40, h); x.lineTo(150, h - 22); x.lineTo(215, h); x.lineTo(300, h - 26); x.lineTo(475, h); x.bezierCurveTo(345, 800, 330, 500, 350, 0); x.fill();
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = SH; x.beginPath(); x.moveTo(150, 0); x.bezierCurveTo(262, 500, 235, 800, 110, h); x.lineTo(0, h); x.lineTo(0, 0); x.fill();
  x.lineWidth = 7; for (let i = 0; i < 26; i++) { const a = R(195, 345), y = R(940), l = R(40, 150); x.strokeStyle = i % 4 ? SH : ED; x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + R(-14, 14), y + l / 2, a + R(-6, 6), y + l); x.stroke(); }
  ell(x, SH, 282, 430, 30, 46); ell(x, TR, 284, 432, 15, 28);
});
/* leafy bough that hangs over the path */
const bough = sprite(1024, 512, (x, w) => {
  x.strokeStyle = TR; x.lineWidth = 26; x.beginPath(); x.moveTo(90, 90); x.quadraticCurveTo(450, 60, 900, 230); x.stroke();
  const cs = []; for (let i = 0; i < 12; i++) { const t = i / 11; cs.push([125 + t * 815, 90 + t * t * 160 + R(-45, 65), 112 - t * 54]); } clumps(x, cs);
  for (let i = 0; i < 60; i++) ell(x, pick([LEAF, SH]), R(60, 920), R(190, 350), 19, 9, R(1, 2));
});
const bush = sprite(512, 512, x => { clumps(x, [[90, 420, 85], [420, 425, 85], [180, 330, 100], [335, 325, 105], [255, 420, 110]]); });
const fern = sprite(512, 512, x => {
  for (let i = 0; i < 9; i++) { const a = -2.95 + i * .345, L = R(190, 245), col = i % 2 ? LEAF : SH; let px = 256, py = 505;
    for (let k = 1; k <= 13; k++) { const t = k / 13, q = a + (a < -1.57 ? -1 : 1) * t * t * .75, nx = 256 + Math.cos(q) * L * t, ny = 505 + Math.sin(q) * L * t * 1.7, s = (1 - t * .85) * 50;
      x.strokeStyle = col; x.lineWidth = 5; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      for (const d of [-1, 1]) ell(x, d > 0 && i % 2 ? ED : col, nx + Math.cos(q + d * 1.15) * s * .5, ny + Math.sin(q + d * 1.15) * s * .5, s * .55, 6 + s * .09, q + d * 1.15); px = nx; py = ny; } }
});
const grass = sprite(512, 256, x => { for (let i = 0; i < 62; i++) { const a = R(20, 492), l = R(70, 215) * (1 - Math.abs(a - 256) / 420), b = R(-42, 42); x.fillStyle = pick([LEAF, LEAF, SH, ED]); x.beginPath(); x.moveTo(a - 7, 256); x.quadraticCurveTo(a, 256 - l * .6, a + b, 256 - l); x.quadraticCurveTo(a + 8, 256 - l * .5, a + 7, 256); x.fill(); } });
/* painted props */
const flowers = cols => sprite(512, 256, x => { for (let i = 0; i < 20; i++) { const a = R(40, 470), y = R(45, 175); x.strokeStyle = '#1f7a45'; x.lineWidth = 6; x.beginPath(); x.moveTo(a + R(-12, 12), 256); x.quadraticCurveTo(a, 210, a, y); x.stroke(); const c = pick(cols); for (let k = 0; k < 5; k++) { const q = k * 1.257 + i; ell(x, c, a + Math.cos(q) * 13, y + Math.sin(q) * 13, 11); } ell(x, '#ffdf5a', a, y, 8); } });
const mush = sprite(512, 512, x => { for (const [a, b, s] of [[330, 505, 1], [150, 508, .66], [450, 508, .42]]) { x.save(); x.translate(a, b); x.scale(s, s);
  x.fillStyle = '#fff3dc'; x.beginPath(); x.moveTo(-30, -200); x.quadraticCurveTo(-26, -70, -48, 0); x.lineTo(48, 0); x.quadraticCurveTo(26, -70, 30, -200); x.fill(); poly(x, '#dcb996', -30, -200, -6, -200, -14, 0, -48, 0);
  x.fillStyle = '#d4242c'; x.beginPath(); x.moveTo(-165, -190); x.bezierCurveTo(-150, -400, 150, -400, 165, -190); x.quadraticCurveTo(0, -145, -165, -190); x.fill();
  x.save(); x.clip(); ell(x, '#9c1526', -150, -230, 95, 170); for (const [p, q, r] of [[-70, -270, 25], [20, -310, 28], [95, -250, 24], [10, -215, 19], [-115, -205, 15], [135, -195, 13]]) ell(x, '#fff', p, q, r, r * .8); x.restore(); x.restore(); } });
const pumpkin = sprite(512, 512, x => { for (const [a, b, s] of [[200, 380, 1], [400, 440, .55]]) { x.save(); x.translate(a, b); x.scale(s, s); x.strokeStyle = '#3d6b2c'; x.lineWidth = 24; x.beginPath(); x.moveTo(0, -90); x.quadraticCurveTo(4, -150, 42, -160); x.stroke(); for (const [p, r, c] of [[-105, 62, '#b84e12'], [105, 62, '#ef8a24'], [-58, 68, '#d9661a'], [58, 68, '#f59b2e'], [0, 62, '#ec7d1f']]) ell(x, c, p, 15, r, 112); x.restore(); } });
const lantern = sprite(256, 1024, x => {
  x.strokeStyle = '#1b1030'; x.lineWidth = 22; x.beginPath(); x.moveTo(60, 1030); x.lineTo(70, 200); x.quadraticCurveTo(80, 110, 160, 130); x.stroke(); x.lineWidth = 7; x.beginPath(); x.moveTo(160, 130); x.lineTo(160, 190); x.stroke();
  poly(x, '#1b1030', 112, 235, 160, 180, 208, 235); poly(x, '#ffe67a', 122, 235, 198, 235, 188, 350, 132, 350); poly(x, '#fff8cf', 145, 260, 175, 260, 170, 335, 150, 335); poly(x, '#1b1030', 120, 348, 200, 348, 192, 368, 128, 368); x.fillStyle = '#1b1030'; x.fillRect(156, 235, 7, 115);
});
/* the yellow house from the podcast art, drawn afresh */
const house = sprite(1024, 1024, x => {
  poly(x, '#a8402c', 640, 130, 705, 130, 705, 400, 640, 400); poly(x, '#7c2a24', 640, 130, 662, 130, 662, 400, 640, 400); x.fillStyle = '#7c2a24'; x.fillRect(630, 118, 85, 24);
  x.fillStyle = '#ffd21f'; x.beginPath(); x.moveTo(60, 1024); x.bezierCurveTo(170, 900, 250, 700, 330, 420); x.bezierCurveTo(370, 200, 390, 90, 500, 70); x.bezierCurveTo(620, 80, 650, 240, 710, 480); x.bezierCurveTo(770, 720, 860, 900, 970, 1024); x.fill();
  x.save(); x.clip(); x.fillStyle = '#e2a30c'; x.beginPath(); x.moveTo(0, 1024); x.bezierCurveTo(330, 820, 380, 500, 440, 60); x.lineTo(0, 0); x.fill();
  x.strokeStyle = '#e2a30c'; x.lineWidth = 16; for (const y of [560, 720, 880]) { x.beginPath(); x.moveTo(430, y); x.bezierCurveTo(560, y + 70, 700, y - 50, 980, y + 40); x.stroke(); } x.restore();
  const win = (a, b, w, h) => { x.fillStyle = '#fff1dc'; x.fillRect(a - 12, b - 12, w + 24, h + 24); x.fillStyle = '#ff9a2e'; x.fillRect(a, b, w, h); poly(x, '#ffd45e', a + w * .5, b, a + w, b, a + w, b + h); x.fillStyle = '#6b4330'; x.fillRect(a + w / 2 - 4, b, 8, h); x.fillRect(a, b + h / 2 - 4, w, 8); x.fillStyle = '#d7a58c'; x.fillRect(a - 44, b - 8, 28, h + 16); x.fillRect(a + w + 16, b - 8, 28, h + 16); };
  poly(x, '#2d8f63', 410, 520, 600, 355, 790, 520); poly(x, '#f2c41a', 455, 520, 600, 395, 745, 520, 745, 620, 455, 620); poly(x, '#1d6b50', 395, 525, 600, 345, 805, 525, 775, 528, 600, 382, 425, 528);
  win(555, 480, 92, 100); win(470, 190, 62, 70); win(255, 800, 80, 86); win(745, 800, 80, 86);
  x.fillStyle = '#6b4330'; x.beginPath(); x.moveTo(425, 1024); x.lineTo(425, 830); x.arc(515, 830, 90, Math.PI, 0); x.lineTo(605, 1024); x.fill(); x.fillStyle = '#c98f72'; x.beginPath(); x.moveTo(443, 1024); x.lineTo(443, 832); x.arc(515, 832, 72, Math.PI, 0); x.lineTo(587, 1024); x.fill(); x.strokeStyle = '#9c6650'; x.lineWidth = 5; for (const a of [480, 515, 550]) { x.beginPath(); x.moveTo(a, 775); x.lineTo(a, 1024); x.stroke(); } ell(x, '#3a2030', 568, 905, 10);
});

const VS = mask => `attribute vec3 cL,cS,cE,cT;attribute float sway;varying vec2 v;varying float d,e;${mask ? 'varying vec3 L,S,E,T;' : ''}uniform vec3 uCam;uniform float uTime;
void main(){v=uv;${mask ? 'L=cL;S=cS;E=cE;T=cT;' : ''}vec4 w=instanceMatrix*vec4(position,1.);w.x+=sin(uTime*.9+w.z*.7+w.x*.3)*sway*uv.y*uv.y;d=distance(w.xyz,uCam);e=atan((w.y-uCam.y)/max(1.,length(w.xz-uCam.xz)));gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = mask => `uniform sampler2D map;uniform vec3 uHor,uTop;varying vec2 v;varying float d,e;${mask ? 'varying vec3 L,S,E,T;' : ''}${FOG}
void main(){vec4 t=texture2D(map,v);float a=clamp((t.a-.5)/max(fwidth(t.a),.0001)+.5,0.,1.);if(a<.05)discard;vec3 m=t.rgb/max(t.a,.01);
${mask ? 'vec3 c=mix(mix(mix(L,S,m.r),E,m.g),T,m.b);' : 'vec3 c=m;'}gl_FragColor=vec4(mix(c,mix(uHor,uTop,smoothstep(0.,.62,e)),fogK(d)),a);}`;
const plants = [];
const kind = (tex, mask) => { const k = { tex, mask, list: [] }; plants.push(k); return k; };
const K = { spruce: kind(spruce(1), 1), slim: kind(spruce(0), 1), round: kind(round(0), 1), oak: kind(round(1), 1), birch: kind(birch, 1), trunk: kind(trunk, 1), bough: kind(bough, 1), bush: kind(bush, 1), fern: kind(fern, 1), grass: kind(grass, 1),
  meadow: kind(flowers(['#ff6f91', '#ffffff', '#7a8cff', '#ff9d3c']), 0), mush: kind(mush, 0), pumpkin: kind(pumpkin, 0), lantern: kind(lantern, 0), house: kind(house, 0) };
const put = (k, x, z, w, h, o = {}) => K[k].list.push({ x, z, w, h, y: o.y ?? height(x, z) - h * .015, flip: o.flip ?? (R() < .5), sway: o.sway ?? 0, u: zAt(z) + R(-.12, .12), v: R(.9, 1.1) });

/* ---------- planting ---------- */
const mix = [ // species near each stop
  ['spruce', 'slim', 'spruce'], ['spruce', 'slim', 'oak'], ['spruce', 'round', 'slim'], ['round', 'oak', 'spruce'], ['oak', 'round'],
  ['oak', 'round', 'slim'], ['spruce', 'slim', 'spruce'], ['birch', 'birch', 'round'], ['oak', 'round', 'birch'], ['spruce', 'slim']];
const floor = [['fern', 'grass'], ['fern', 'grass', 'bush'], ['grass', 'fern', 'meadow'], ['meadow', 'grass', 'bush'], ['grass', 'pumpkin', 'meadow', 'bush'], ['mush', 'fern', 'grass'], ['bush', 'grass'], ['bush', 'grass', 'pumpkin'], ['grass', 'mush', 'fern'], ['fern', 'grass']];
const Zi = z => Math.min(9, Math.max(0, Math.round(zAt(z) + R(-.35, .35))));
for (let z = 4; z > END - 105; z -= .62) {
  const side = R() < .5 ? -1 : 1, o = side * (4.6 + Math.pow(R(), 1.5) * 42), zz = z + R(-.4, .4), x = pathX(zz) + o;
  if (lake(x, zz) < 1.22 || (Math.abs(o) < 7 && zz > -3)) continue;
  const s = mix[Zi(zz)], k = pick(s); if (Math.abs(o) < 8 && (k === 'spruce' || k === 'slim')) continue; const h = k === 'spruce' || k === 'slim' ? R(9, 17) : R(8, 13.5);
  put(k, x, zz, h * (k === 'slim' ? .46 : .55), h, { sway: .12 });
}
for (let z = -16; z > END - 70; z -= 8.6) { // trunks and boughs close to the path
  const side = R() < .5 ? -1 : 1, x = pathX(z) + side * R(4.3, 6.2); if (lake(x, z) < 1.2) continue;
  const i = Zi(z); if (i !== 7) put('trunk', x, z, R(4, 5.5), 19);
  if (i !== 6 && R() < .75) put('bough', pathX(z) + side * R(3.6, 5), z + .3, 9, 4.6, { y: R(4.4, 5.8), flip: side > 0, sway: .18 });
}
for (let z = 1; z > END - 60; z -= .34) { // forest floor
  const side = R() < .5 ? -1 : 1, o = side * (2.5 + Math.pow(R(), 1.8) * 13), x = pathX(z) + o; if (lake(x, z) < 1.15) continue;
  const k = pick(floor[Zi(z)]), s = k === 'fern' || k === 'bush' ? R(1.1, 2.2) : R(.7, 1.15), wide = k === 'grass' || k === 'meadow';
  put(k, x, z, wide ? s * 1.9 : s, wide ? s * .95 : s, { sway: k === 'mush' || k === 'pumpkin' ? 0 : .07 });
}
for (let i = 0; i < STOPS; i++) for (const s of [-1, 1]) { const z = -i * GAP - D - (s > 0 ? 3.5 : 12); if (i || s < 0) put('lantern', pathX(z) + s * 2.9, z, .85, 3.4, { flip: s > 0 }); }
for (const [z, s, w] of [[-3 * GAP + 12, 9.5, 12], [-3 * GAP - 19, -9, 11]]) put('house', pathX(z) + s, z, w, w, { flip: false });
for (const [x, z, s] of [[-3.6, -4.6, 2.6], [-5, -6, 3.2], [-2.9, -7.5, 1.7]]) put('fern', x, z, s * 1.2, s, { sway: .05 });

const base = new THREE.PlaneGeometry(1, 1); base.translate(0, .5, 0);
// trunks keep going up past their picture, so a far one never shows a cut top
const tall = new THREE.PlaneGeometry(1, 4); tall.translate(0, 2, 0); for (let i = 0, a = tall.attributes.uv; i < a.count; i++) a.setY(i, a.getY(i) * 4);
const M = new THREE.Matrix4(), col = new THREE.Color();
const shadows = [];
for (const k of plants) {
  k.list.sort((a, b) => b.z - a.z);
  const g = (k === K.trunk ? tall : base).clone(), n = k.list.length, sway = new Float32Array(n);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: k.tex } }, vertexShader: VS(k.mask), fragmentShader: FS(k.mask), side: THREE.DoubleSide, extensions: { derivatives: true } });
  mat.alphaToCoverage = true;
  const mesh = new THREE.InstancedMesh(g, mat, n);
  const cols = k.mask ? { cL: 'leaf', cS: 'shade', cE: 'edge', cT: 'trunk' } : {};
  const arr = {}; for (const a in cols) arr[a] = new Float32Array(n * 3);
  k.list.forEach((p, i) => {
    M.makeScale(p.flip ? -p.w : p.w, p.h, 1); M.setPosition(p.x, p.y, p.z); mesh.setMatrixAt(i, M); sway[i] = p.sway;
    for (const a in cols) { zone(cols[a], p.u, col).multiplyScalar(a === 'cE' ? 1 : p.v).toArray(arr[a], i * 3); }
    if (p.h > 2.4 && k !== K.bough) shadows.push(p);
  });
  g.setAttribute('sway', new THREE.InstancedBufferAttribute(sway, 1));
  for (const a in arr) g.setAttribute(a, new THREE.InstancedBufferAttribute(arr[a], 3));
  mesh.frustumCulled = false; scene.add(mesh);
}
{ // flat shadow shapes under the trees
  const g = new THREE.CircleGeometry(.5, 20); g.rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `varying float d;uniform vec3 uCam;void main(){vec4 w=instanceMatrix*vec4(position,1.);d=distance(w.xyz,uCam);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying float d;${FOG}void main(){gl_FragColor=vec4(.02,.05,.2,.26*(1.-fogK(d)));}` }), shadows.length);
  shadows.forEach((p, i) => { M.makeScale(p.w * .75, 1, p.w * .26); M.setPosition(p.x - p.w * .12, p.y + p.h * .015 + .07, p.z + .05); m.setMatrixAt(i, M); });
  m.frustumCulled = false; m.renderOrder = -1; scene.add(m);
}

/* fireflies, snow and falling leaves share one cloud of points */
{
  const n = 420, a = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { a[i * 3] = Math.random(); a[i * 3 + 1] = Math.random(); a[i * 3 + 2] = Math.random(); s[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float s;varying float q,k,r;uniform vec3 uCam;uniform float uTime,uKind,uPx;
    void main(){vec3 B=vec3(30.,11.,30.);float fall=min(uKind,1.);vec3 p=position*B;
      p.y-=uTime*fall*(.7+s*.8);p.x+=sin(uTime*(.3+s*.5)+s*40.)*(.6+s);p.y+=sin(uTime*.5+s*70.)*.4;
      p=mod(p-uCam+B*.5,B)-B*.5+uCam;p.y=mod(p.y,B.y);if(fall<.5)p.y=.3+p.y*.36;
      vec4 v=viewMatrix*vec4(p,1.);q=s;r=uTime*(1.+s)+s*30.;k=smoothstep(.6,2.,-v.z)*smoothstep(15.,10.,-v.z)*(fall<.5?(.35+.65*pow(.5+.5*sin(uTime*(.8+s)+s*90.),2.))*step(s,.3):1.);
      gl_PointSize=uPx*(uKind>1.5?.2:(uKind>.5?.085:.075))*(.6+s*.9)/max(.6,-v.z);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying float q,k,r;uniform vec3 uMote;uniform float uKind;void main(){vec2 p=gl_PointCoord-.5;float a;
      if(uKind>1.5){p=mat2(cos(r),-sin(r),sin(r),cos(r))*p;p.y*=2.+sin(r*1.7);a=step(length(p),.44);}
      else a=uKind>.5?smoothstep(.5,.4,length(p)):max(smoothstep(.2,.15,length(p)),smoothstep(.5,.0,length(p))*.5);
      gl_FragColor=vec4(uMote*(uKind>1.5?.82+q*.3:1.),a*k);}` }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
}
/* the dragon from the Legends artwork */
const dragon = new THREE.Mesh(new THREE.PlaneGeometry(1, .87), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
dragon.renderOrder = -5; scene.add(dragon);
new THREE.TextureLoader().load('img/dragon.png', t => { dragon.material.map = t; dragon.material.needsUpdate = true; dragon.ready = 1; });

/* ---------- camera ---------- */
let W = 0, H = 0, step = 0, lastZ = 0, half = 1;
const size = () => { W = innerWidth; H = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 1.6 : 1.75)); gl.setSize(W, H, false);
  cam.aspect = W / H; cam.fov = W < H ? 70 : 58; cam.updateProjectionMatrix(); const t = Math.tan(cam.fov * Math.PI / 360); U.uTan.value.set(t * cam.aspect, t); half = Math.atan(t * cam.aspect); U.uPx.value = gl.getPixelRatio() * H; };
addEventListener('resize', size); size();
const ahead = new THREE.Vector3(), P = new THREE.Vector3();
let mx = 0, my = 0, lx = 0, ly = 0;
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / W - .5; my = e.clientY / H - .5; } }, { passive: true });

Woods = { GAP, D, onstep: null,
  render(u, dt, motion) {
    const z = -u * GAP, v = dt ? Math.abs(z - lastZ) / dt : 0; lastZ = z;
    const was = step; step += Math.min(v, 7) * dt * .62; const amp = motion ? Math.min(1, v / 3) * (v > 40 ? .5 : 1) : 0;
    if (Math.floor(was) !== Math.floor(step) && Woods.onstep) Woods.onstep();
    if (motion) { lx += (mx - lx) * .05; ly += (my - ly) * .05; U.uTime.value += dt; }
    cam.position.set(pathX(z) + Math.sin(step * Math.PI) * .05 * amp, 1.9 + Math.abs(Math.sin(step * Math.PI)) * .085 * amp, z);
    ahead.set(pathX(z - D), 0, z - D);
    cam.rotation.set(.07 - ly * .05, Math.atan2(-(ahead.x - pathX(z)), D) - lx * .12, Math.sin(step * Math.PI) * .004 * amp);
    cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uLook.value.set(-cam.rotation.y, cam.rotation.x);
    for (const [k, n] of [['top', 'uTop'], ['hor', 'uHor'], ['hill', 'uHill'], ['disc', 'uDisc'], ['mote', 'uMote']]) zone(k, u, U[n].value);
    U.uMoon.value.set(-.2 + Math.min(.42, half * .5), zone('de', u), zone('dr', u)); U.uStar.value = zone('star', u); U.uKind.value = Z[Math.min(9, Math.max(0, Math.round(u)))].kind;
    const t = U.uTime.value, q = Math.max(smooth(.75, .2, u), smooth(4.4, 4.8, u) * smooth(5.9, 5.4, u));
    dragon.visible = !!dragon.ready && q > 0;
    if (dragon.visible) { const a = U.uMoon.value.x + Math.sin(t * .13) * .12, e = U.uMoon.value.y + .15 + Math.sin(t * .31) * .02, r = 90, s = 15 * Math.min(1, half * 1.9) * (1 + Math.sin(t * .9) * .03);
      dragon.position.set(cam.position.x + Math.sin(a) * r, 1.9 + Math.tan(e) * r, z - Math.cos(a) * r); dragon.quaternion.copy(cam.quaternion); dragon.scale.set(s, s * (1 + Math.sin(t * 2.2) * .04), 1); dragon.material.opacity = q; }
    gl.render(scene, cam);
  },
  /* where stop i stands on screen */
  project(i) { const z = -i * GAP - D, d = cam.position.z - z; if (d < .5) return { d, x: 0 }; P.set(pathX(z), 1.9, z).project(cam); return { d, x: P.x * W / 2 }; }
};
})(); } catch (e) { console.warn('Forest unavailable', e); }
