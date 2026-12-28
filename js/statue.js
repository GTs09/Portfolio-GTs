/* The marble head. Three real views (front, left, right) are placed on their measured
   shape and turned in 3D: it follows the page scroll and looks towards the pointer. */
{
const hero = document.getElementById('hero'), bust = document.getElementById('bust');
const start = document.getElementById('wordsStart'), end = document.getElementById('wordsEnd');
const stage = hero.firstElementChild;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

const SIDE = 34 * Math.PI / 180;                 // angle of the two side pictures
const VIEWS = { F: [0, 149], L: [SIDE, 127], R: [-SIDE, 188] };   // angle, centre
const W = 325, H = 525, GX = 66, GY = 106, FRAME = 332;           // sizes in picture units

const VS = `attribute vec3 p;attribute vec2 t;uniform vec2 A,B;uniform float S;varying vec2 u,v;
void main(){float x=p.x*A.x-p.z*A.y,z=p.x*A.y+p.z*A.x;float y=p.y*B.x-z*B.y;z=p.y*B.y+z*B.x;
 vec2 q=vec2((x+S)/${(FRAME / 2).toFixed(1)},y/${(H / 2).toFixed(1)});u=t;v=vec2(q.x*.5+.5,q.y*.5+.5);gl_Position=vec4(q.x,-q.y,-z/400.,1.);}`;
const FS = `precision highp float;varying vec2 u,v;uniform sampler2D C,M;uniform vec2 A;uniform float F,T,X,Y,G;
float n2(vec2 p){return sin(p.x*9.+sin(p.y*7.)*1.3)*.5+sin(p.x*23.+p.y*11.)*.22;}
vec3 pal(float t){t=fract(t)*5.;
 vec3 a=vec3(1.,.66,.84),b=vec3(1.,.83,.66),c=vec3(.62,.95,.97),d=vec3(.48,.68,1.),e=vec3(.80,.64,1.);
 return t<1.?mix(a,b,t):t<2.?mix(b,c,t-1.):t<3.?mix(c,d,t-2.):t<4.?mix(d,e,t-3.):mix(e,a,t-4.);}
// one colour picture, five materials: 0 marble, 1 iridescent, 2 chrome, 3 gold, 4 red lacquer
vec3 look(float m,vec3 n,float l,float s,vec3 stone){
 if(m<.5)return stone;
 float spec=pow(max(dot(n,normalize(vec3(-.45,-.6,1.75))),0.),22.);
 if(m<1.5){vec3 b=pal(n.x*.36-n.y*.42+l*.30+T*.30+.33);b=mix(b*vec3(.40,.36,.66),b,s)+spec*.34*s;return mix(b,vec3(1.),smoothstep(.88,1.,l)*.3);}
 if(m>3.5){vec3 b=mix(vec3(.26,.01,.03),vec3(.80,.07,.12),s);b+=pow(max(dot(n,normalize(vec3(-.45,-.65,1.2))),0.),40.)*vec3(.75,.62,.62);return b+smoothstep(.55,.95,n.x)*vec3(.22,.05,.06);}
 float h=n.y+n.x*.30+T*.12;
 float g=mix(1.,.66,smoothstep(-.8,-.2,h));g=mix(g,.34,smoothstep(-.22,.10,h));g=mix(g,.82,smoothstep(.12,.66,h));
 g=mix(g,l,.42)*mix(.42,1.,smoothstep(.12,.72,l));g+=spec*.45+smoothstep(.80,.97,l)*.12;
 return m<2.5?mix(vec3(.10,.12,.16),vec3(.98,.99,1.),smoothstep(.12,.92,g)):mix(mix(vec3(.30,.14,.02),vec3(.85,.54,.15),smoothstep(.10,.55,g)),vec3(1.,.94,.72),smoothstep(.55,1.05,g));}
void main(){vec4 c=texture2D(C,u);if(c.a<.02)discard;
 vec3 m=texture2D(M,u).rgb;vec3 n=vec3(m.xy*2.-1.,m.z);n=normalize(vec3(n.x*A.x-n.z*A.y,n.y,n.x*A.y+n.z*A.x));
 float l=dot(c.rgb,vec3(.3,.59,.11));
 float s=smoothstep(.20,.84,l),wave=n2(v)*.014;
 vec3 now=look(X,n,l,s,c.rgb),was=look(Y,n,l,s,c.rgb);
 float e=G-v.y+wave;vec3 col=mix(was,now,smoothstep(0.,.018,e))+exp(-abs(e-.006)*55.)*vec3(.3)*step(.001,G)*step(G,1.05);
 float d=F-v.y+wave,k=smoothstep(0.,.018,d),g=exp(-abs(d-.006)*55.);
 vec3 o=mix(c.rgb,col,k)+g*vec3(.30,.27,.38)*step(.001,F)*step(F,1.05);
 gl_FragColor=vec4(min(o,1.)*c.a,c.a);}`;
const VQ = `attribute vec2 q;varying vec2 v;void main(){v=q*.5+.5;gl_Position=vec4(q,0.,1.);}`;
const FQ = `precision highp float;varying vec2 v;uniform sampler2D P,Q;uniform float K;void main(){vec4 a=texture2D(P,v),b=texture2D(Q,v),m=mix(a,b,clamp(K,.02,.98));float o=max(a.a,b.a);gl_FragColor=m.a>.001?m*(o/m.a):vec4(0.);}`;

let gl, solid, blend, views = {}, buffers = [], quad, index, count, ready = false, queued = false;
// what the statue is made of, what it was before, and how far the change has travelled
let made = 1, before = 1, sweep = 1.2, touched = false, reach = 0, clock = 0;
let tx = 0, ty = 0, gx = 0, gy = 0;

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.linkProgram(p);
  const out = { p }, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; out[u] = gl.getUniformLocation(p, u); }
  return out;
}
function texture(img) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function mesh(key) {
  const raw = Uint8Array.from(atob(HEAD_SHAPE[key]), c => c.charCodeAt(0)), z = new Int16Array(raw.buffer), a = new Float32Array(GX * GY * 5);
  for (let j = 0, o = 0; j < GY; j++) for (let i = 0; i < GX; i++, o += 5) {
    const u = (i + .5) / GX, v = (j + .5) / GY;
    a.set([u * W - VIEWS[key][1], v * H - H / 2, z[j * GX + i] / 50, u, v], o);
  }
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return b;
}

async function boot() {
  const cv = document.createElement('canvas');
  gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return;
  const keys = Object.keys(VIEWS);
  const pics = await Promise.all(keys.flatMap(k => [load(`images/head-${k}.webp`), load(`images/head-${k}-map.webp`)]));
  solid = program(VS, FS); blend = program(VQ, FQ);
  keys.forEach((k, i) => { views[k] = { mesh: mesh(k), pic: texture(pics[i * 2]), map: texture(pics[i * 2 + 1]) }; });
  const ix = [];
  for (let j = 0; j < GY - 1; j++) for (let i = 0; i < GX - 1; i++) { const a = j * GX + i; ix.push(a, a + 1, a + GX, a + 1, a + GX + 1, a + GX); }
  count = ix.length; index = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  buffers = [0, 1].map(() => ({ fb: gl.createFramebuffer(), tex: texture(), depth: gl.createRenderbuffer() }));
  cv.setAttribute('aria-hidden', 'true');
  cv.addEventListener('webglcontextlost', () => { ready = false; bust.classList.remove('live'); cv.remove(); });
  bust.append(cv); ready = true; size(); draw(); bust.classList.add('live');
}

function size() {
  if (ready) {
    const c = gl.canvas, r = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.round(Math.min(1062, bust.clientWidth * r)); c.height = Math.round(c.width * H / FRAME);
    for (const b of buffers) {
      gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, c.width, c.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, b.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, c.width, c.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b.depth);
    }
    gl.viewport(0, 0, c.width, c.height);
  }
  ask();
}

function head(key, target, turn, nod, front) {
  const v = views[key], d = turn - VIEWS[key][0], P = solid;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(P.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, v.mesh); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  for (const [n, s, o] of [['p', 3, 0], ['t', 2, 12]]) { const a = gl.getAttribLocation(P.p, n); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, s, gl.FLOAT, false, 20, o); }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, v.pic); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, v.map); gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(P.C, 0); gl.uniform1i(P.M, 1);
  gl.uniform2f(P.A, Math.cos(d), Math.sin(d)); gl.uniform2f(P.B, Math.cos(nod), Math.sin(nod));
  gl.uniform1f(P.S, -34 * Math.sin(turn) / Math.sin(SIDE)); gl.uniform1f(P.F, front); gl.uniform1f(P.T, turn);
  gl.uniform1f(P.X, made); gl.uniform1f(P.Y, before); gl.uniform1f(P.G, sweep);
  gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
}

function render(turn, nod, front) {
  const k = Math.min(1, Math.max(0, (Math.abs(turn) / SIDE - .2) / .5)), mix = k * k * (3 - 2 * k);
  head('F', buffers[0], turn, nod, front);
  head(turn > 0 ? 'L' : 'R', buffers[1], turn, nod, front);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.useProgram(blend.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
  const q = gl.getAttribLocation(blend.p, 'q'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, buffers[1].tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, buffers[0].tex);
  gl.uniform1i(blend.P, 0); gl.uniform1i(blend.Q, 1); gl.uniform1f(blend.K, mix);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function draw() {
  queued = false;
  const box = hero.getBoundingClientRect(), room = box.height - stage.clientHeight;
  if (box.bottom < 0) return;
  const p = still ? 1 : Math.min(1, Math.max(0, -box.top / Math.max(room, 1)));
  // the line starts after a short pause and finishes before the statue scrolls away
  const rolled = Math.min(1, Math.max(0, (p - .06) / .74));
  const t = performance.now(), dt = Math.min(.05, (t - clock) / 1000); clock = t;
  if (sweep < 1.2) { sweep = Math.min(1.2, sweep + dt * 1.1); ask(); }
  if (touched && reach < 1) { reach = Math.min(1, reach + dt * .9); ask(); }
  const q = Math.max(rolled, reach);
  say(q > .5 ? made : 0);
  const st = stage.getBoundingClientRect(), b = bust.getBoundingClientRect();
  const y = q <= 0 ? -10 : q >= 1 ? st.height + 10 : b.top - st.top + b.height * .02 + q * b.height * .96;
  const cut = Math.min(100, Math.max(0, y / st.height * 100)) + '%';
  start.style.setProperty('--cut', cut); end.style.setProperty('--cut', cut);
  tx += (gx - tx) * .08; ty += (gy - ty) * .08;
  if (ready) {
    const ease = q * q * (3 - 2 * q);
    const turn = Math.max(-1, Math.min(1, (still ? 0 : .85 - ease * 1.05) - tx)) * SIDE;
    render(turn, ty * .16, q <= 0 ? -.2 : q >= 1 ? 1.2 : (y - (b.top - st.top)) / b.height);
  }
  if (Math.abs(gx - tx) + Math.abs(gy - ty) > .002) ask();
}
/* The prompt line: types what the statue is made of, and lets people choose. */
const panel = document.getElementById('prompt'), line = panel.querySelector('output'), picks = [...panel.querySelectorAll('button')];
const TEXT = ['Portrait in white marble', 'Portrait in iridescent light', 'Portrait in liquid chrome', 'Portrait in polished gold', 'Portrait in red lacquer'];
let said = 0, typing = 0;
function say(m) {
  if (m === said) return;
  said = m; picks.forEach((b, i) => b.setAttribute('aria-pressed', i === m));
  clearInterval(typing);
  if (still) { line.textContent = TEXT[m]; return; }
  typing = setInterval(() => {
    const goal = TEXT[said], now = line.textContent;
    if (now === goal) clearInterval(typing);
    else line.textContent = goal.startsWith(now) ? goal.slice(0, now.length + 1) : now.slice(0, -1);
  }, 32);
}
panel.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const m = +b.dataset.m, visible = said;
  if (m === visible) return;
  if (visible === 0 && !(touched && reach >= 1) && scrollY < hero.offsetHeight - stage.clientHeight - 5) { made = before = m; sweep = 1.2; touched = true; reach = 0; }
  else { before = made; made = m; sweep = still ? 1.2 : -.05; }
  clock = performance.now(); ask();
});

function ask() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

addEventListener('scroll', ask, { passive: true });
addEventListener('resize', size);
if (!still) addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  gx = (e.clientX / innerWidth - .5) * 1.7; gy = (e.clientY / innerHeight - .5); ask();
}, { passive: true });
ask();
boot().catch(err => console.warn('Statue stays still:', err));
self.turnHead = render;
}
