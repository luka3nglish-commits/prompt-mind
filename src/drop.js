{
const d = document, body = d.body, win = window, byId = i => d.getElementById(i);
const header = d.querySelector('.mast header'), sheet = d.querySelector('.band .in'), orb = d.querySelector('.orb'), cv = orb.querySelector('canvas');
const home = d.querySelector('.slot-mast'), wslot = d.querySelector('.slot-work'), dslot = d.querySelector('.slot-done');
const wideQ = win.matchMedia('(min-width:900px)'), stillQ = win.matchMedia('(prefers-reduced-motion:reduce)');

/* what the drop does at each stage: swell, grain, pace, loose droplets, resting phase */
const LOOK = {
  idle:  {amp: .175, rough: .058, speed: .62, drop: 1,   at: 2.2},
  typed: {amp: .135, rough: .034, speed: .52, drop: .82, at: 6.4},
  look:  {amp: .170, rough: .030, speed: 1.9, drop: .80, at: 9.1},
  write: {amp: .105, rough: .010, speed: 1.5, drop: .4,  at: 12.7},
  check: {amp: .046, rough: 0,    speed: 1.0, drop: .06, at: 15.3},
  done:  {amp: 0,    rough: 0,    speed: .3,  drop: 0,   at: 18},
};
const FILL = s => s === dslot ? .84 : .70;
// data-stage on <body> is what the drop and the styles follow: idle, typed, look, write, check, done
const read = () => {
  const n = [...d.querySelectorAll('#prog li')].findIndex(l => l.classList.contains('on'));
  return !byId('work').hidden ? ['look', 'write', 'check'][Math.max(0, n)] : !byId('res').hidden ? 'done' : byId('want').value.trim() ? 'typed' : 'idle';
};
let stage = body.dataset.stage = read(), where = home, gl = null, U = {}, raf = 0, seen = true, last = 0, clock = 0, phase = 2.2, rip = 0, odd = 0, fill = 0, top = -9, low = -9, asleep = false;
const now = {...LOOK[stage]};

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 uRes;uniform float uT,uAmp,uRough,uRip,uClock,uFill,uBound,uSway,uTop,uLead;uniform vec4 uD0,uD1,uD2;
const vec3 COB=vec3(.078,.251,1.),DEEP=vec3(.02,.09,.62),INK=vec3(.02,.04,.141),ICE=vec3(.91,.94,1.),CORAL=vec3(1.,.357,.227);
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float map(vec3 p){
 float d=length(p)-1.;
 if(uAmp>.001){vec3 q=p*1.75;q+=.62*sin(q.yzx*1.35+vec3(uT,-uT*.8,uT*.6));d+=uAmp*1.55*sin(q.x+uT*.7)*sin(q.y-uT*.9)*sin(q.z+uT*.5);}
 if(uRough>.001){vec3 r=vec3(dot(p,vec3(.36,.48,-.8)),dot(p,vec3(-.8,.6,0.)),dot(p,vec3(.48,.64,.6)))*4.4;r+=.5*sin(r.zxy*.9+uT);d+=uRough*sin(r.x-uT*1.3)*sin(r.y+uT*1.1)*sin(r.z+uT*.9);}
 if(uRip>.002){float k=length(p-vec3(-.3,.34,.89));d+=uRip*.030*sin(k*17.-uClock*11.)*exp(-k*1.25);}
 d=smin(d,length(p-uD0.xyz)-uD0.w,.3);d=smin(d,length(p-uD1.xyz)-uD1.w,.26);d=smin(d,length(p-uD2.xyz)-uD2.w,.22);
 return d;}
float panel(vec3 r,vec3 c,vec2 h,float s){c=normalize(c);float k=dot(r,c);if(k<=0.)return 0.;vec3 u=normalize(cross(vec3(0.,1.,0.),c)),v=cross(c,u);
 vec2 q=abs(vec2(dot(r,u),dot(r,v))/k)-h+.05;return 1.-smoothstep(-s,s,length(max(q,0.))+min(max(q.x,q.y),0.)-.05);}
/* a studio around the drop: cobalt sky, a two pane window, strip lights, a hard ice horizon, an ink floor and a coral tube */
vec3 env(vec3 r){
 float c=cos(uSway),s=sin(uSway);r.xz=mat2(c,-s,s,c)*r.xz;
 float h=r.y-.12*r.x+.030*sin(r.x*3.1+r.z*2.)-.015;
 vec3 col=mix(COB,vec3(.66,.74,.98),smoothstep(.04,.17,h));
 col=mix(col,DEEP,smoothstep(.36,.20,h));
 col=mix(col,mix(vec3(.93,.95,1.),vec3(.30,.34,.50),smoothstep(.47,.80,h)),smoothstep(.455,.47,h));
 col=mix(col,INK,(smoothstep(.585,.60,h)-smoothstep(.64,.655,h))*.9);
 col=mix(col,mix(vec3(.20,.37,1.),vec3(.62,.75,1.),smoothstep(.88,1.02,h)),smoothstep(.875,.895,h));
 col=mix(col,ICE,smoothstep(.962,.978,h));
 col=mix(col,INK,(smoothstep(.29,.305,h)-smoothstep(.405,.42,h))*.95);
 col=mix(col,vec3(.62,.74,1.),(smoothstep(.205,.215,h)-smoothstep(.232,.242,h))*.75);
 col=mix(col,ICE,smoothstep(.16,.012,h)*step(-.01,h));
 vec3 ground=mix(INK,DEEP,smoothstep(-.46,-.80,h));
 ground=mix(ground,vec3(.16,.36,1.),smoothstep(-.72,-.88,h));
 ground=mix(ground,vec3(.90,.93,1.),smoothstep(-.93,-.99,h));
 ground=mix(ground,vec3(.40,.55,1.),(smoothstep(-.215,-.20,h)-smoothstep(-.175,-.16,h))*.85);
 ground=mix(ground,INK,(smoothstep(-.70,-.715,h)-smoothstep(-.60,-.615,h))*.9);
 col=mix(col,ground,smoothstep(.006,-.010,h));
 col=mix(col,mix(vec3(.5,.55,.68),vec3(1.),smoothstep(-.5,.5,r.y)),panel(r,vec3(-.42,-.12,.90),vec2(.075,.42),.008));
 col=mix(col,INK,panel(r,vec3(-.96,-.10,.26),vec2(.12,.55),.03));
 col=mix(col,INK,panel(r,vec3(.60,.14,-.79),vec2(.30,.95),.04));
 /* a low bounce card on the floor */
 col=mix(col,mix(ICE,vec3(1.),smoothstep(-.55,-.95,r.y)),panel(r,vec3(-.16,-.78,.60),vec2(.50,.055),.012));
 /* a tall silver card on the near left: the neutral grey to white sweep that says metal and not glass */
 col=mix(col,mix(vec3(.34,.37,.47),vec3(.97,.98,1.),smoothstep(-.45,.50,r.y)),panel(r,vec3(-.80,-.02,.60),vec2(.17,.52),.012));
 vec3 lamp=mix(vec3(.70,.81,1.),vec3(1.),smoothstep(.45,.76,r.y));
 float win=panel(r,vec3(-.55,.58,.60),vec2(.44,.27),.014)*(1.-panel(r,vec3(-.49,.60,.63),vec2(.020,.9),.006));
 col=mix(col,lamp,win);
 col=mix(col,mix(vec3(.50,.64,1.),vec3(1.),smoothstep(-.1,.55,r.y)),panel(r,vec3(.90,.22,.37),vec2(.10,.60),.016));
 col=mix(col,ICE,panel(r,vec3(.10,.92,-.36),vec2(.55,.12),.012));
 col=mix(col,vec3(1.),panel(r,vec3(.42,.80,.43),vec2(.13,.045),.012));
 col=mix(col,vec3(.80,.87,1.),panel(r,vec3(-.82,.30,-.48),vec2(.055,.62),.02));
 /* the one warm lamp: a glow held in a dark surround, so it never muddies against the cobalt */
 vec3 lc=normalize(vec3(.70,-.40,.60)),lu=normalize(cross(vec3(0.,1.,0.),lc)),lv=cross(lc,lu);
 float lk=dot(r,lc);
 if(lk>0.){vec2 q=vec2(dot(r,lu),dot(r,lv))/lk;float g=length(q/vec2(.52,.21));
  col=mix(col,INK,(1.-smoothstep(1.05,1.75,g))*.92);
  col=mix(col,CORAL,1.-smoothstep(.30,1.18,g));
  col=mix(col,vec3(1.,.80,.64),1.-smoothstep(.0,.55,g));}
 col=mix(col,CORAL,panel(r,vec3(-.78,-.30,-.54),vec2(.10,.55),.03));
 return col;}
void main(){
 float mn=min(uRes.x,uRes.y),sc=2.04/uFill;
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/mn*sc;
 vec3 ro=vec3(0.,0.,5.),rd=normalize(vec3(uv,-5.));
 float b=dot(ro,rd),c=dot(ro,ro)-uBound*uBound,disc=b*b-c;
 if(disc<0.){gl_FragColor=vec4(0.);return;}
 disc=sqrt(disc);
 float t=-b-disc,far=-b+disc,px=sc/mn,best=1e3,bt=t,hit=0.;
 float relax=mix(.96,.56,clamp((uAmp+uRough+uRip*.04)*7.,0.,1.));
 for(int i=0;i<80;i++){
  float h=map(ro+rd*t);
  if(h<best){best=h;bt=t;}
  if(h<px*.25){hit=1.;break;}
  t+=max(h*relax,px*.45);
  if(t>far)break;
 }
 float a=hit>0.?1.:1.-smoothstep(0.,px*1.25,best);
 if(a<=0.){gl_FragColor=vec4(0.);return;}
 vec3 p=ro+rd*(hit>0.?t:bt);
 vec2 e=vec2(1.,-1.)*.0025;
 vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
 vec3 rf=reflect(rd,n);
 vec3 col=env(rf);
 float ndv=clamp(dot(n,-rd),0.,1.),ao=clamp(map(p+n*.24)/.24,0.,1.);
 col*=mix(.34,1.,smoothstep(.1,1.,ao));
 col*=vec3(.95,.97,1.);
 float f=pow(1.-ndv,4.);
 col=mix(col,mix(INK,ICE,smoothstep(-.20,.60,n.y)),f*.72);
 /* behind the words the drop is held down so white type always reads: 3.5 to 1 behind the title, 4.5 to 1 behind the small print */
 vec3 lin=pow(max(col,0.),vec3(2.2)),deep=vec3(.0004,.003,.18);
 float over=smoothstep(uTop+.15,uTop+.03,uv.y),under=smoothstep(uLead+.07,uLead,uv.y);
 float grey=smoothstep(.15,.6,min(lin.r,min(lin.g,lin.b))/max(max(lin.r,max(lin.g,lin.b)),.001));
 lin*=mix(vec3(1.),vec3(.10,.30,1.),max(over,under)*grey);
 float lit=dot(lin,vec3(.2126,.7152,.0722));
 float held=mix(1.,clamp((.215-.015)/max(lit-.015,.001),0.,1.),over);
 held=min(held,mix(1.,clamp((.15-.015)/max(lit-.015,.001),0.,1.),under));
 col=pow(mix(deep,lin,held),vec3(.4545));
 gl_FragColor=vec4(col*a,a);
}`;

// Compiles without holding up the page where the browser can: the baked still stands in until the drop is ready.
function setup() {
  const g = cv.getContext('webgl', {alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance'});
  if (!g) return;
  const high = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT);
  if (!high || !high.precision) return;
  const par = g.getExtension('KHR_parallel_shader_compile'), prog = g.createProgram();
  for (const [type, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
    const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(prog, s);
  }
  g.linkProgram(prog);
  (function wait() {
    if (asleep || g.isContextLost()) return;
    if (par && !g.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) return setTimeout(wait, 60);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return;
    g.useProgram(prog);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const at = g.getAttribLocation(prog, 'p'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    for (const n of ['uRes', 'uT', 'uAmp', 'uRough', 'uRip', 'uClock', 'uFill', 'uBound', 'uSway', 'uTop', 'uLead', 'uD0', 'uD1', 'uD2']) U[n] = g.getUniformLocation(prog, n);
    gl = g; orb.classList.add('gl'); resize();
    setTimeout(() => { if (gl && !asleep && !gl.isContextLost()) where.classList.add('has-gl'); }, 560);
    if (stillQ.matches) settle(); else run();
  })();
}

function draw() {
  if (!gl || gl.isContextLost() || !cv.width) return;
  gl.viewport(0, 0, cv.width, cv.height);
  const k = now.drop, t = phase * .42;
  let bound = 1.03 + now.amp * 1.55 + now.rough + rip * .04;
  // loose droplets circle the drop and are drawn back into it as the prompt comes together.
  // Each one leaves at its own point, so none of them is ever left as a speck. In the masthead they keep above the title.
  const high = where === home && !fill;
  [[.185, 1.22, 2.55, 1, .05], [.12, 1.30, .55, -.8, .30], [.078, 1.33, 4.25, 1.3, .76]].forEach(([r, far, a0, way, from], i) => {
    const a = a0 + t * .55 * way, near = Math.min(1, k * 1.15), dist = .3 + (far - .3) * near;
    let rad = r * Math.max(0, Math.min(1, (k - from) * 4)); if (rad < .05) rad = 0;
    const x = rad ? Math.cos(a) * dist : 0, y = rad ? (high ? .64 + .30 * Math.sin(a) : Math.sin(a) * .86) * dist : 0, z = rad ? Math.sin(a * 1.6 + i * 2) * .34 : 0;
    gl.uniform4f(U['uD' + i], x, y, z, rad || .001);
    if (rad) bound = Math.max(bound, Math.hypot(x, y, z) + rad + .12);
  });
  gl.uniform2f(U.uRes, cv.width, cv.height);
  gl.uniform1f(U.uT, phase); gl.uniform1f(U.uAmp, now.amp); gl.uniform1f(U.uRough, now.rough); gl.uniform1f(U.uRip, rip);
  gl.uniform1f(U.uClock, clock % 100); gl.uniform1f(U.uFill, fill || FILL(where)); gl.uniform1f(U.uBound, bound);
  gl.uniform1f(U.uSway, stillQ.matches ? .05 : .26 * Math.sin(clock * .23));
  gl.uniform1f(U.uTop, where === home && !fill ? top : -9);
  gl.uniform1f(U.uLead, where === home && !fill ? low : -9);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function resize() {
  const w = orb.offsetWidth, h = orb.offsetHeight;
  if (!w || !h) return;
  const dpr = Math.min(win.devicePixelRatio || 1, 2) * sharp, s = dpr * Math.min(1, 820 / (Math.max(w, h) * dpr));
  const W = Math.round(w * s), H = Math.round(h * s);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  // where the title starts, in the drop's own units, so it can dim what sits behind the letters
  if (where === home && !(orb.getAnimations && orb.getAnimations().length)) {
    const o = orb.getBoundingClientRect(), units = y => (o.top + o.height / 2 - y) / Math.min(o.width, o.height) * 2.04 / FILL(home);
    top = units(header.firstElementChild.getBoundingClientRect().top); low = units(header.lastElementChild.getBoundingClientRect().top - 6);
  }
  draw();
}

/* Slow device: draw the drop smaller. If that does not help, the drop was not what was slow, so give it its sharpness back.
   Still crawling after that: leave the still picture in its place. */
let sharp = 1, held = [], before = 0, tuned = false;
function pace(gap) {
  if (gap > 400) { held = []; return; } // the page was asleep
  if (held.push(gap) < 45) return;
  const mid = held.sort((a, b) => a - b)[22]; held = [];
  if (mid > 80) { stop(); asleep = true; orb.classList.remove('gl'); where.classList.remove('has-gl'); return; }
  if (tuned) return;
  if (before && mid > before * .85) { sharp = Math.min(1, sharp / .7); tuned = true; resize(); }
  else if (mid > 22 && sharp > .4) { before = mid; sharp *= .7; resize(); }
  else if (before) tuned = true;
}

function frame(ms) {
  raf = 0;
  if (last) pace(ms - last);
  if (asleep) return;
  const dt = Math.min(.05, last ? (ms - last) / 1000 : .016); last = ms;
  const to = LOOK[stage], k = 1 - Math.exp(-dt * 2.6);
  for (const n of ['amp', 'rough', 'speed', 'drop']) now[n] += (to[n] - now[n]) * k;
  if (stage === 'done' && now.amp < .002) now.amp = now.rough = now.drop = 0;
  clock += dt; phase += dt * now.speed; rip *= Math.exp(-dt * 2.3); if (rip < .004) rip = 0;
  // the finished sphere only turns its reflections, so half the frames will do
  if (stage !== 'done' || now.amp || rip || (odd ^= 1)) draw();
  run();
}
function run() { if (!raf && gl && !asleep && seen && !d.hidden && !stillQ.matches) raf = requestAnimationFrame(frame); }
function stop() { cancelAnimationFrame(raf); raf = 0; last = 0; }
function settle() { Object.assign(now, LOOK[stage]); phase = LOOK[stage].at; rip = 0; draw(); }

function move(to) {
  if (where === to) return;
  where.classList.remove('has-gl'); to.append(orb); where = to;
  if (gl && !asleep) to.classList.add('has-gl');
  orb.getAnimations?.().forEach(a => a.cancel());
  if (to === dslot) rip = 1.1;
  resize();
  if (stillQ.matches || !orb.animate) return;
  orb.animate([{opacity: 0, transform: 'scale(.6)'}, {opacity: 1, transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)'});
}
function place() {
  const working = stage === 'look' || stage === 'write' || stage === 'check';
  move(stage === 'done' ? dslot : working && !wideQ.matches ? wslot : home);
}

function follow() {
  const s = read(); if (s === stage) return;
  stage = body.dataset.stage = s; place(); resize();
  if (stillQ.matches) settle(); else run();
  if (stage === 'done') win.dispatchEvent(new Event('resize'));
}
for (const id of ['work', 'res']) new MutationObserver(follow).observe(byId(id), {attributes: true, attributeFilter: ['hidden']});
new MutationObserver(follow).observe(byId('prog'), {childList: true});
byId('want').addEventListener('input', follow);
d.fonts?.ready.then(() => resize());
byId('want').addEventListener('input', () => { rip = Math.min(1.1, rip + .42); });
// copying the prompt, or saying it worked, sends one ripple through the bead
for (const id of ['copy', 'worked']) byId(id).addEventListener('click', () => { rip = 1.1; run(); dslot.classList.toggle('again'); });
const stick = () => body.classList.toggle('stick', sheet.offsetHeight + 36 <= win.innerHeight + 1);
new ResizeObserver(stick).observe(sheet); win.addEventListener('resize', () => { stick(); resize(); });
wideQ.addEventListener('change', () => { place(); resize(); });
new ResizeObserver(() => resize()).observe(orb);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(); else stop(); }).observe(orb);
d.addEventListener('visibilitychange', () => { if (d.hidden) stop(); else run(); });
stillQ.addEventListener('change', () => { stop(); if (stillQ.matches) settle(); else run(); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); orb.classList.remove('gl'); where.classList.remove('has-gl'); });
cv.addEventListener('webglcontextrestored', () => { gl = null; setup(); });

place();
try { setup(); } catch {}
}
