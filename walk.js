/* Scroll, navigation, sound and the simple view. */
{
const Woods = window.Woods || null; // null: no WebGL, or the forest failed to load
const $ = s => document.querySelector(s), body = document.body;
const secs = [...document.querySelectorAll('main section')], N = secs.length, inner = secs.map(s => s.firstElementChild);
const ids = secs.map(s => s.id), calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => t * t * (3 - 2 * t);
let walking = false, per = 900, cur = 0, at = -1, fits = [], top0 = 64, avail = 600, vw = 0, vh = 0, tween = null;

$('#stops').innerHTML = secs.map(s => `<li><a href="#${s.id}" aria-label="${s.dataset.name}" title="${s.dataset.name}"><i></i></a></li>`).join('');
const dots = [...document.querySelectorAll('#stops a')];
const wave = i => i % 2 ? 4 : -4;
dots.forEach((d, i) => d.firstElementChild.style.translate = `0 ${wave(i)}px`);
$('#line path').setAttribute('d', secs.map((_, i) => { const x = (i + .5) * 100 / N, y = 10 + wave(i) * 20 / 46, p = 10 - wave(i) * 20 / 46, h = 50 / N; return i ? `C${x - h} ${p} ${x - h} ${y} ${x} ${y}` : `M${x} ${y}`; }).join(''));

/* the walk lingers at each stop and moves between them */
const place = s => { const i = Math.floor(s), f = s - i; return i + .05 * f + .95 * ease(clamp((f - .14) / .72)); };
const scrollS = () => clamp(scrollY / per, 0, N - 1);

function measure() {
  vw = innerWidth; vh = innerHeight; per = Math.max(760, vh * 1.25);
  $('#spacer').style.height = per * (N - 1) + vh + 'px';
  top0 = $('header').offsetHeight + 6; avail = vh - top0 - 76;
  fits = inner.map(e => Math.min(1, avail / e.offsetHeight));
}
function setMode(walk, keep = Math.max(0, at)) {
  walking = walk; tween = null; body.classList.toggle('walk', walk);
  $('#plain').setAttribute('aria-pressed', !walk);
  secs.forEach((s, i) => { s.style.cssText = ''; s.classList.remove('here'); for (const li of s.querySelectorAll('.row li')) li.style.transform = ''; });
  if (walk) { measure(); scrollTo(0, keep * per); cur = keep; } else secs[keep].scrollIntoView();
  at = -1; mark(keep); still = -1;
}
function mark(i) {
  if (i === at) return; at = i;
  dots.forEach((d, k) => k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
  const group = { about: '#about', write: '#write', podcasts: '#podcasts' }[ids[i]] || (i > 3 && i < N - 1 ? '#books' : '');
  for (const a of document.querySelectorAll('header nav a')) a.getAttribute('href') === group ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  $('#prev').disabled = i === 0; $('#next').disabled = i === N - 1;
  $('#nextname').textContent = i < N - 1 ? secs[i + 1].dataset.name : 'You made it'; $('#next').setAttribute('aria-label', i < N - 1 ? 'Walk on to ' + secs[i + 1].dataset.name : 'End of the path');
}
function go(i, jump) {
  i = clamp(i, 0, N - 1);
  try { history.replaceState(null, '', '#' + ids[i]); } catch {}
  if (!walking) return secs[i].scrollIntoView({ behavior: calm.matches || jump ? 'auto' : 'smooth' });
  if (jump || calm.matches) { tween = null; scrollTo(0, i * per); cur = i; return; }
  const from = scrollS(); if (Math.abs(from - i) < .01) return;
  tween = { from, to: i, t: 0, dur: Math.min(5.5, 1.5 + Math.abs(i - from) * .75) };
}

/* put each stop on screen where it stands in the woods */
function pose() {
  for (let i = 0; i < N; i++) {
    const s = secs[i], p = Woods.project(i), k = Woods.D / p.d;
    let o = p.d > Woods.D ? ease(clamp((27 - p.d) / 11)) : ease(clamp((p.d - 4.4) / 3));
    if (p.d < .6) o = 0;
    s.style.opacity = o; s.classList.toggle('here', o > .75);
    if (!o) { s.style.transform = 'translate(-300vw,0)'; continue; }
    const sc = k * fits[i], w = inner[i].offsetWidth, h = inner[i].offsetHeight, cx = vw / 2 + p.x, cy = top0 + avail / 2 + (1 - Math.min(k, 1)) * vh * .05;
    s.style.transformOrigin = '0 0'; s.style.transform = `translate(${cx - w * sc / 2}px,${cy - h * sc / 2}px) scale(${sc})`;
    const row = s.querySelector('.row:not(.pods)') || (vw > 600 && s.querySelector('.pods'));
    if (row) { const n = row.children.length; [...row.children].forEach((li, j) => { const side = j - (n - 1) / 2; li.style.transform = `translate(${side * (k - 1) * 70}px,${k < 1 ? Math.abs(side) * (1 - k) * 60 : 0}px) rotate(${side * 1.4}deg)`; }); }
  }
}
let last = 0, still = -1;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (walking) {
    if (tween && tween.y !== undefined && Math.abs(scrollY - tween.y) > 3) tween = null; // the visitor scrolled: let them lead
    if (tween) { tween.t += dt / tween.dur; const t = clamp(tween.t), e = t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2; scrollTo(0, (tween.from + (tween.to - tween.from) * e) * per); tween.y = scrollY; if (t >= 1) tween = null; }
    const want = scrollS(); cur += (want - cur) * (1 - Math.exp(-dt * 7)); if (Math.abs(want - cur) < .0004) cur = want;
    Woods.render(place(cur), dt, true); pose(); mark(Math.round(cur));
  } else if (Woods) {
    let i = secs.findIndex(s => s.getBoundingClientRect().bottom > innerHeight * .5); if (i < 0) i = N - 1;
    mark(i); if (still !== i) { still = i; Woods.render(i, 0, false); }
  }
}

addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const i = ids.indexOf(a.hash.slice(1)); if (i < 0) return; e.preventDefault(); go(i); });
addEventListener('hashchange', () => { const i = ids.indexOf(location.hash.slice(1)); if (i >= 0) go(i); });
$('#prev').onclick = () => go((tween ? tween.to : at) - 1); $('#next').onclick = () => go((tween ? tween.to : at) + 1);
$('#plain').onclick = () => Woods && setMode(!walking);
for (const ev of ['wheel', 'touchstart']) addEventListener(ev, () => tween = null, { passive: true });
addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (!walking) return; const b = tween ? tween.to : at, k = { ArrowRight: b + 1, PageDown: b + 1, ArrowLeft: b - 1, PageUp: b - 1, Home: 0, End: N - 1 }[e.key];
  if (k !== undefined) { e.preventDefault(); go(k); } else if (/Arrow(Up|Down)/.test(e.key)) tween = null; });
/* tabbing to a link walks to the stop it stands at */
$('#main').addEventListener('focusin', e => { if (!walking || !e.target.matches(':focus-visible')) return; $('#main').scrollTop = $('#main').scrollLeft = 0; const i = secs.indexOf(e.target.closest('section')); if (i >= 0 && Math.abs(scrollS() - i) > .2) go(i, true); });
let rw = innerWidth, rh = innerHeight;
addEventListener('resize', () => { if (!Woods) return; still = -1; if (innerWidth === rw && Math.abs(innerHeight - rh) < 120) return; rw = innerWidth; rh = innerHeight; if (walking) { const k = scrollS(); measure(); scrollTo(0, k * per); } });
calm.addEventListener('change', () => Woods && setMode(!calm.matches));

/* wind, crickets and footsteps, made in the browser; off until asked for */
let ac, out, noise;
$('#sound').onclick = async () => {
  try {
    if (!ac) {
      ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      src.buffer = noise; src.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .12; lfo.frequency.value = .11; lg.gain.value = .06; lfo.connect(lg).connect(g.gain); src.connect(f).connect(g).connect(out); src.start(); lfo.start();
      setInterval(() => { if (document.hidden || !on() || !walking || !(cur < 1.6 || cur > 8.4)) return; for (let k = 0; k < 4; k++) puff(ac.currentTime + k * .07, 4300, 18, .035, .05); }, 1500);
      if (Woods) Woods.onstep = () => { if (on() && walking && ac.currentTime - lastStep > .24) { lastStep = ac.currentTime; puff(ac.currentTime, 700 + Math.random() * 500, .8, .3, .13); } };
    }
    await ac.resume(); const v = !on(); $('#sound').setAttribute('aria-pressed', v); out.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .15);
  } catch { $('#sound').disabled = true; }
};
let lastStep = 0;
const on = () => $('#sound').getAttribute('aria-pressed') === 'true';
function puff(t, freq, q, vol, len) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, len + .05); }

/* start */
const first = Math.max(0, ids.indexOf(location.hash.slice(1)));
if (!Woods) { $('#plain').hidden = $('#sound').hidden = true; mark(first); }
else { try { history.scrollRestoration = 'manual'; } catch {}
  setMode(!calm.matches, first); document.fonts?.ready.then(() => walking && measure()); addEventListener('load', () => walking && measure()); }
requestAnimationFrame(frame);
}
