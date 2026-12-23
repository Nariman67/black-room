/* «Спуск»: вывеска загорается по буквам, листаешь вниз и входишь в бар.
   Один холст, один прямоугольник, фото с картой глубины. Без библиотек. */
(() => {
  const root = document.getElementById('top'), cv = document.getElementById('cv');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const map = (v, a, b) => clamp((v - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const out3 = t => 1 - Math.pow(1 - t, 3);

  let W = 0, H = 0, A = 1, small = false, q = 1, P = 0, goal = 0, raf = 0, last = 0, born = 0, dead = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const L = new Float32Array(9), lights = { cap: 0, lamp: 0, door: 0, amb: .25 };
  let intro = calm ? 1 : 0, introOn = false;

  /* вывеска: когда и как загорается каждая буква (порядок живой, не по линейке) */
  const start = [.15, .52, .36, .74, .62, .95, 1.22, 1.10, 1.36];
  const flick = [[0, 0], [.04, .85], [.09, .05], [.16, .55], [.2, .08], [.3, 1], [.36, .72], [.44, 1]];
  const curve = t => { if (t <= 0) return 0; for (let i = 1; i < flick.length; i++) if (t < flick[i][0]) return mix(flick[i - 1][1], flick[i][1], (t - flick[i - 1][0]) / (flick[i][0] - flick[i - 1][0])); return 1; };
  let blink = null;

  const VS = `attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`;
  const FS = `precision highp float;varying vec2 v;
uniform sampler2D cA,dA,cB,dB,lm;uniform vec4 wA,wB;uniform vec3 vA,vB;uniform vec2 kA,kB,mo;uniform float pr,n,isF,L[9],cap,lamp,door,amb,px,sc,dim;
vec2 walk(sampler2D d,vec2 s,vec4 w,vec3 van,vec2 k){vec2 p=w.xy+(s-.5)*w.zw,q=van.xy+(p-van.xy)*(1.-van.z*(1.-k.x*.4));
 for(int i=0;i<7;i++){float h=texture2D(d,clamp(q,0.,1.)).r;vec2 r=van.xy+(p-van.xy)*(1.-van.z*(1.-k.x*(1.-h)))+mo*(h-.5)*k.y;q=mix(q,r,.8);}return q;}
float inb(vec2 q){vec2 a=smoothstep(vec2(-.002),vec2(.012),q)*smoothstep(vec2(-.002),vec2(.012),1.-q);return a.x*a.y;}
float band(float x,float a,float b,float f){return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x));}
vec3 lit(vec2 q,vec3 c){vec3 m=texture2D(lm,q).rgb;float x=q.x*sc-px,f=mix(52.,9.,smoothstep(.22,.5,dot(c,vec3(.3,.5,.2))));float e[10];e[0]=-900.;e[1]=135.;e[2]=205.;e[3]=280.;e[4]=358.;e[5]=455.;e[6]=551.;e[7]=640.;e[8]=722.;e[9]=2000.;
 float s=0.;for(int i=0;i<9;i++)s+=band(x,e[i],e[i+1],f)*L[i];
 float g=q.y<.33?cap:door,r=clamp(1.-m.r-m.g-m.b,0.,1.);return c*(r*amb+.02+m.r*s+m.g*g+m.b*lamp);}
vec3 A(vec2 s){vec2 q=walk(dA,s,wA,vA,kA);vec3 c=texture2D(cA,clamp(q,0.,1.)).rgb;if(isF>.5)c=lit(clamp(q,0.,1.),c);return c*inb(q);}
vec3 B(vec2 s){vec2 q=walk(dB,s,wB,vB,kB);return texture2D(cB,clamp(q,0.,1.)).rgb*inb(q);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c;
 if(pr<=0.)c=A(v);else if(pr>=1.)c=B(v);else{
  float i=floor(v.x*n),u=fract(v.x*n),dl=.55,t=clamp(pr*(1.+dl)-i/max(n-1.,1.)*dl,0.,1.);t=t*t*(3.-2.*t);float a=t*1.5707963,ca=cos(a),sa=sin(a),b=ca/(ca+sa);
  if(u<b)c=A(vec2((i+u/b)/n,v.y))*mix(1.,.10,sa);else c=B(vec2((i+(u-b)/(1.-b))/n,v.y))*mix(.10,1.,sa);
  float w=2.*ca*sa,ed=min(u,1.-u);c*=1.-w*.85*(1.-smoothstep(0.,.10,ed));c+=vec3(.75,.88,1.)*.05*w*(1.-smoothstep(0.,.025,abs(u-b)));}
 c*=dim;c+=(hash(gl_FragCoord.xy)-.5)/190.;gl_FragColor=vec4(c,1.);}`;

  let gl, U, tex = {}, ready = {};
  const list = [
    { k: 'facade', d: 0, m: .004 }, { k: 'stairs', d: .22, m: .016 }, { k: 'hall', d: .26, m: .018 }, { k: 'mugs', d: .22, m: .022 }
  ];
  const size = {};

  function img(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
  function bind(name, im) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    tex[name] = t;
  }
  const file = k => small ? (k === 'mugs' ? 'mugs-v' : k + '-m') : k;
  const dfile = k => small && k === 'facade' ? 'facade-m-d' : (small && k === 'mugs' ? 'mugs-v-d' : k + '-d');
  async function load(k) {
    const jobs = [img(`img/${file(k)}.webp`), img(`img/${dfile(k)}.webp`)]; if (k === 'facade') jobs.push(img(`img/${file(k)}-l.webp`));
    const r = await Promise.all(jobs); size[k] = r[0].width / r[0].height; bind(k, r[0]); bind(k + 'd', r[1]); if (r[2]) bind('lm', r[2]); ready[k] = true; kick();
  }

  function setup() {
    gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pg); if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pg)); gl.useProgram(pg);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pg, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pg, 'p'), 2, gl.FLOAT, false, 0, 0);
    U = new Proxy({}, { get: (o, k) => k in o ? o[k] : (o[k] = gl.getUniformLocation(pg, k)) });
    ['cA', 'dA', 'cB', 'dB', 'lm'].forEach((s, i) => gl.uniform1i(U[s], i)); return true;
  }

  /* рамка камеры для каждой сцены */
  function facadeView(t, z) {
    const PX = small ? 14 : 300, FW = small ? 928 : 1500, FH = 1248;
    let wv = clamp(800 * A, 928, 1500), hv = wv / A; const tall = map(hv, 820, 1720);
    let cx = 443 + PX, cy = mix(30, -92, tall) + hv / 2;
    const k = mix(small ? .90 : .70, 1, z); wv *= k; hv *= k; cy = mix(246, cy, z);          // начало: крупно на вывеске
    return { w: [cx / FW, cy / FH, wv / FW, hv / FH], v: [(417 + PX) / FW, 968 / FH, t] };
  }
  function cover(k, fx, van, t) {
    const a = size[k]; let w = 1, h = 1; if (A > a) h = a / A; else w = A / a; const x = clamp(fx, w / 2, 1 - w / 2);
    return { w: [x, clamp(van[1], h / 2, 1 - h / 2), w, h], v: [van[0], van[1], t] };
  }
  function view(i, p) {
    if (i === 0) return facadeView(.80 * ease(map(p, .02, .36)), out3(intro));
    if (i === 1) return cover('stairs', .60, [.60, .555], .62 * ease(map(p, .27, .70)));
    if (i === 2) return cover('hall', A > 1 ? .5 : .81, A > 1 ? [.74, .42] : [.80, .42], .34 * map(p, .54, .96));
    return cover('mugs', small ? .5 : .5, [.5, .55], .01 + .11 * map(p, .78, 1.05));
  }
  const cuts = [[.30, .41], [.57, .68], [.80, .91]];

  function draw() {
    let i = 0, pr = 0; for (let c = 0; c < 3; c++) { if (!ready[list[c + 1].k]) break; const t = map(P, cuts[c][0], cuts[c][1]); if (t >= 1) { i = c + 1; pr = 0; } else if (t > 0) { i = c; pr = t; break; } else break; }
    const a = list[i], b = list[Math.min(3, i + (pr > 0 ? 1 : 0))]; if (!ready[a.k]) return;
    const va = view(i, P), vb = view(list.indexOf(b), P);
    [[a.k], [a.k + 'd'], [b.k], [b.k + 'd'], ['lm']].forEach(([n], s) => { gl.activeTexture(gl.TEXTURE0 + s); gl.bindTexture(gl.TEXTURE_2D, tex[n] || null); });
    gl.uniform4fv(U.wA, va.w); gl.uniform3fv(U.vA, va.v); gl.uniform4fv(U.wB, vb.w); gl.uniform3fv(U.vB, vb.v); gl.uniform2f(U.kA, a.d, a.m * 2); gl.uniform2f(U.kB, b.d, b.m * 2);
    gl.uniform2f(U.mo, mouse.x, mouse.y); gl.uniform1f(U.pr, pr); gl.uniform1f(U.n, A < .8 ? 7 : 16); gl.uniform1f(U.isF, i === 0 ? 1 : 0);
    gl.uniform1fv(U['L[0]'], L); gl.uniform1f(U.cap, lights.cap); gl.uniform1f(U.lamp, lights.lamp); gl.uniform1f(U.door, lights.door); gl.uniform1f(U.amb, lights.amb);
    gl.uniform1f(U.px, small ? 14 : 300); gl.uniform1f(U.sc, small ? 928 : 1500); gl.uniform1f(U.dim, 1);
    gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function glow(t) {
    for (let i = 0; i < 9; i++) L[i] = curve(t - start[i]);
    lights.cap = curve(t - 1.62); lights.lamp = ease(map(t, 1.75, 2.35)); lights.door = ease(map(t, 1.95, 2.7)); lights.amb = mix(.2, 1, ease(map(t, .3, 2.4)));
    intro = map(t, 1.15, 3.0);
    if (!introOn && t > 1.75) { introOn = true; document.documentElement.classList.add('lit'); }
  }

  /* если кадры идут редко, убавляем чёткость; не помогло, значит так работает сам экран, возвращаем */
  let slow = 0, frames = 0, was = 0, fixed = false;
  function watch(dt) {
    if (fixed || ++frames < 12) return; slow = slow ? slow * .92 + dt * .08 : dt; if (frames < 45) return;
    if (was && slow > was * .86) { q = 1; fixed = true; return fit(); }
    if (slow > .026 && q > .5) { was = slow; q *= .72; slow = frames = 0; fit(); }
  }
  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let busy = false;
    if (ready.facade && born < 4) { if (!born) born = .0001; born += calm ? 9 : dt; glow(calm ? 9 : born); if (born < 3.2) busy = true; else born = 9; }
    if (blink) { blink.t += dt; const v = blink.t < .05 ? .25 : blink.t < .1 ? .8 : blink.t < .16 ? .35 : 1; L[blink.i] = v; if (v === 1) blink = null; else busy = true; }
    const k = 1 - Math.pow(.0009, dt); P += (goal - P) * (calm ? 1 : k); if (Math.abs(goal - P) > .0002) busy = true; else P = goal;
    mouse.x += (mouse.tx - mouse.x) * k * .5; mouse.y += (mouse.ty - mouse.y) * k * .5; if (Math.hypot(mouse.tx - mouse.x, mouse.ty - mouse.y) > .004) busy = true;
    if (gl) draw(); else flat(); captions();
    if (busy) { if (gl) watch(dt); kick(); }
  }
  function kick() { if (!raf && !dead) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } }

  /* подписи сцен */
  const caps = [...root.querySelectorAll('[data-in]')].map(e => ({ e, a: +e.dataset.in, b: +e.dataset.out })), hero = root.querySelector('.hero'), shade = root.querySelector('.shade'), floor = root.querySelector('.floor i');
  function captions() {
    const h = map(P, .03, .13); hero.style.opacity = 1 - h; hero.style.transform = `translate3d(0,${-h * 60}px,0)`; hero.style.visibility = h >= 1 ? 'hidden' : ''; shade.style.opacity = 1 - h * .62;
    for (const c of caps) { const i = ease(map(P, c.a, c.a + .05)), o = c.b > 1 ? 0 : ease(map(P, c.b, c.b + .05)), v = i * (1 - o); c.e.style.opacity = v; c.e.style.transform = `translate3d(0,${(1 - i) * 46 - o * 46}px,0)`; c.e.style.visibility = v <= 0 ? 'hidden' : 'visible'; }
    if (floor) floor.style.transform = `translateY(${-50 * ease(map(P, .30, .44))}%)`;
  }

  /* без WebGL: те же фото обычными картинками */
  let pics;
  function flat() { if (!pics) { pics = list.map(l => { const i = new Image(); i.src = `img/${file(l.k)}.webp`; i.alt = ''; i.className = 'flat'; cv.before(i); return i; }); cv.remove(); } pics.forEach((p, i) => { p.style.opacity = i ? map(P, cuts[i - 1][0], cuts[i - 1][1]) : 1; }); }

  function fit() {
    const r = root.querySelector('.stage').getBoundingClientRect(); W = r.width; H = r.height; A = W / H; const d = Math.min(devicePixelRatio || 1, W < 800 ? 2 : 1.6) * q;
    const w = Math.round(W * d), h = Math.round(H * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } kick();
  }
  function scroll() { const r = root.getBoundingClientRect(), t = r.height - innerHeight; goal = clamp(-r.top / t); dead = r.bottom < -60; if (!dead) kick(); }

  small = innerWidth / innerHeight < .8 || innerWidth < 700;
  try { if (!setup()) gl = null; } catch (e) { console.error(e); gl = null; }
  if (gl) {
    load('facade').catch(() => { ready.facade = true; document.documentElement.classList.add('lit'); }).then(() => load('stairs')).then(() => load('hall')).then(() => load('mugs')).catch(() => {});
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; kick(); });
  } else { ready.facade = true; document.documentElement.classList.add('lit'); }
  setTimeout(() => document.documentElement.classList.add('lit'), 4000);                      // текст появится в любом случае
  addEventListener('resize', () => { fit(); scroll(); }); addEventListener('scroll', scroll, { passive: true });
  if (matchMedia('(hover: hover)').matches && !calm) addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; if (!dead) kick(); }, { passive: true });
  if (!calm) setInterval(() => { if (!dead && P < .2 && born >= 9 && !blink && !document.hidden) { blink = { i: [6, 1, 4, 8][Math.random() * 4 | 0], t: 0 }; kick(); } }, 6500);
  fit(); scroll();
  window.__descent = { get P() { return P; }, set(p) { goal = P = p; kick(); }, skip() { born = 3.1; kick(); }, get ready() { return ready; }, get q() { return q; } };
})();
