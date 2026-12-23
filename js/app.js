/* Кабинки, меню под лампой, отзывы, бронь */
(() => {
  const B = window.BAR, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], doc = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = () => innerWidth <= 760;
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
  const pick = { place: 'black', day: 0, date: '', hour: null, num: 4, food: new Map() };

  /* время в баре (Москва) */
  const now = () => new Date(Date.now() + 3 * 36e5), H = () => now().getUTCHours();
  const isOpen = () => H() >= B.open && H() < B.close;
  function status() { const o = isOpen(), s = $('.status'); s.classList.toggle('on', o); $('b', s).textContent = o ? `Открыто до ${B.close}:00` : `Откроемся в ${B.open}:00`; }
  status(); setInterval(status, 6e4);
  if (B.demo) { $('.demo').hidden = false; $('.form .btn.big').after(el('p', 'demo-note', 'Пример сайта. Сообщение придёт в настоящий бар')); }

  /* заголовки загораются, как вывеска */
  $$('[data-spark]').forEach(h => { const t = h.textContent; h.setAttribute('aria-label', t); h.innerHTML = t.split(' ').map(w => `<span aria-hidden="true">${[...w].map(c => `<i style="--d:${(Math.random() * .55).toFixed(2)}s">${c}</i>`).join('')}</span>`).join(' '); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('go'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -18% 0px' });
  $$('[data-spark]').forEach(h => io.observe(h));

  /* переход жалюзи: рейки закрываются, под ними меняется место, рейки открываются */
  const blinds = $('.blinds'); let moving = false, later = '';
  function go(id) {
    const t = document.getElementById(id); if (!t) return; if (moving) { later = id; return; } const y = id === 'top' ? 0 : t.getBoundingClientRect().top + scrollY, far = Math.abs(y - scrollY) > innerHeight * .6;
    const land = () => { scrollTo({ top: y, behavior: 'instant' }); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); };
    if (calm || !far || !Element.prototype.animate) return land();
    moving = true; const n = phone() ? 6 : 14; blinds.innerHTML = '<i></i>'.repeat(n); blinds.style.visibility = 'visible'; const it = [...blinds.children], o = { duration: 290, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' };
    const run = (a, b, side) => Promise.race([new Promise(r => setTimeout(r, 620)), Promise.all(it.map((e, i) => { e.style.transformOrigin = side + ' 50%'; return e.animate([{ transform: `scaleX(${a})` }, { transform: `scaleX(${b})` }], { ...o, delay: i * (phone() ? 26 : 13) }).finished; }))]);
    run(0, 1, '0').then(() => { land(); return new Promise(r => setTimeout(r, 60)); }).then(() => run(1, 0, '100%')).finally(() => { blinds.style.visibility = ''; blinds.innerHTML = ''; moving = false; if (later) { const n = later; later = ''; go(n); } });
  }
  document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(a.getAttribute('href').slice(1)); } });

  /* кабинки */
  const slats = $('.slats');
  B.places.forEach((p, i) => {
    const s = el('div', 'slat' + (i ? '' : ' open'), `<img alt="${p.full}" loading="lazy" style="object-position:${p.pos}" srcset="img/${p.img}-m.webp 1000w, img/${p.img}.webp 1800w" sizes="(max-width:760px) 130vw, 72vw" src="img/${p.img}-m.webp"><b class="v" aria-hidden="true">${p.name}</b><div class="inf"><div><b>${p.name}</b><p>${p.text}</p></div><button class="btn" type="button">Занять</button></div>`);
    s.setAttribute('role', 'listitem'); s.tabIndex = i ? 0 : -1; s.setAttribute('aria-label', p.full);
    const open = () => { if (s.classList.contains('open')) return; $$('.slat', slats).forEach(x => { x.classList.toggle('open', x === s); x.tabIndex = x === s ? -1 : 0; }); };
    let w; s.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') w = setTimeout(open, 130); }); s.addEventListener('pointerleave', () => clearTimeout(w));
    s.addEventListener('click', open); s.addEventListener('keydown', e => { if (e.target === s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); $('button', s).focus({ preventScroll: true }); } });
    $('button', s).addEventListener('click', e => { e.stopPropagation(); pick.place = p.id; sync('p1'); go('book'); });
    slats.append(s);
  });

  /* меню */
  const rows = $('.rows'), flat = [];
  B.menu.forEach(g => {
    const b = el('div', 'grp'); b.append(el('h3', '', g.title));
    g.items.forEach(m => {
      const r = el(m.bar ? 'div' : 'button', 'row' + (m.bar ? ' bar' : ''), `<span class="nm">${m.n}</span><span class="w">${[m.w, m.price ? m.price + ' ₽' : ''].filter(Boolean).join(' · ')}</span>${m.bar ? '' : '<i class="add"></i>'}${m.d ? `<span class="d"><span>${m.d}</span></span>` : ''}`);
      if (!m.bar) { r.type = 'button'; r.setAttribute('aria-pressed', 'false'); r.addEventListener('click', () => { const on = !pick.food.has(m.n); on ? pick.food.set(m.n, 1) : pick.food.delete(m.n); r.setAttribute('aria-pressed', on); light(flat.findIndex(f => f.r === r), true); sync('p4'); if (on) swing(1); }); }
      r.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; light(flat.findIndex(f => f.r === r)); } });
      r.addEventListener('focus', () => { if (r.matches(':focus-visible')) light(flat.findIndex(f => f.r === r)); });
      flat.push({ r, m }); b.append(r);
    });
    rows.append(b);
  });
  $('.note').textContent = `Отметьте закуски, и бар узнает о них вместе с бронью. Цены подскажут в баре, обслуживание ${B.service}%. Фото блюд для примера.`;

  /* лампа: моргнула, блюдо сменилось, качнулась */
  const box = $('.lampbox'), sw = $('.swing'), plate = $('.dish'), pics = {}, say = $('.say'); let cur = -1, shown = '', hover = false, seen = false, sway = 1, tick;
  const url = n => `img/d/${n}${phone() || innerWidth * devicePixelRatio < 1500 ? '-s' : ''}.webp`;
  const pic = n => { if (!pics[n]) { const i = pics[n] = new Image(); i.alt = ''; i.src = url(n); plate.append(i); } return pics[n]; };
  function swing(k) { if (calm || !sw.animate) return; sway = -sway; sw.animate([0, 1.5, -1.05, .65, -.34, .14, 0].map(a => ({ transform: `rotate(${a * sway * k}deg)`, easing: 'ease-in-out' })), { duration: 2300 }); }
  function light(i, force) {
    if (i < 0 || (i === cur && !force)) return; if (cur >= 0) flat[cur].r.classList.remove('act'); cur = i; const { r, m } = flat[i]; r.classList.add('act');
    const q = m.q ? `«${m.q[0]}»<small>${m.q[1]}</small>` : ''; say.classList.toggle('on', !!q); if (q) say.innerHTML = q;
if (m.i === shown || !seen) return; shown = m.i; const p = pic(m.i), put = () => {
      if (shown !== m.i) return; box.classList.add('dark');
      setTimeout(() => { if (shown !== m.i) return; for (const k in pics) pics[k].classList.toggle('on', k === m.i); box.classList.remove('dark'); }, 90);
    };
    p.decode().then(put, () => p.complete ? put() : p.addEventListener('load', put, { once: true })); swing(.55);
  }
  function spot() {
    if (!seen || hover) return; const y = phone() ? innerHeight * .60 : innerHeight * .50; let b = -1, d = 1e9;
    flat.forEach(({ r }, i) => { const q = r.getBoundingClientRect(), k = Math.abs(q.top + 24 - y); if (k < d) { d = k; b = i; } }); light(b);
  }
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { const c = cur; cur = -1; if (c >= 0) light(c); else spot(); [...new Set(flat.map(f => f.m.i))].forEach((n, i) => setTimeout(() => pic(n), 300 + i * 120)); } }, { rootMargin: '30% 0px' }).observe($('#menu'));

  /* отзывы: бирдекели падают на стол */
  $('.score strong').textContent = B.rating; $('.score span').textContent = `${B.votes} ${plural(B.votes, 'оценка', 'оценки', 'оценок')} в 2ГИС`;
  const mats = $('.mats'); [-7, 4, -3, 8, -5].forEach((r, i) => { const v = B.reviews[i]; if (!v) return; const w = el('div', 'matw off', `<div class="mat"><b>${v.t}</b><span>${v.a}</span></div>`); w.style.setProperty('--r', r + 'deg'); w.style.setProperty('--y', [10, -18, 14, -10, 20][i] + 'px'); w.style.transitionDelay = i * 95 + 'ms'; mats.append(w); });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { $$('.matw').forEach(m => m.classList.remove('off')); setTimeout(() => $$('.matw').forEach(m => m.style.transitionDelay = ''), 1600); o.disconnect(); } }, { threshold: .25 }).observe(mats);

  /* бронь */
  const form = $('.form'), P = n => $('.' + n), days = ['Сегодня', 'Завтра', 'Другой день'];
  const chip = (box, t, on, act) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', on); b.addEventListener('click', act); box.append(b); return b; };
  const press = (box, i) => [...box.children].forEach((c, k) => c.setAttribute('aria-pressed', k === i));
  const cp = $('.f-place .chips'), cd = $('.f-day .chips'), ch = $('.hours'), di = $('.f-day input'), out = $('.step output');
  B.places.forEach(p => chip(cp, p.name, false, () => { pick.place = p.id; sync('p1'); }));
  const iso = d => d.toISOString().slice(0, 10), plus = n => { const d = now(); d.setUTCDate(d.getUTCDate() + n); return d; };
  di.min = iso(plus(0)); di.max = iso(plus(60));
  const last = B.close - 1, lateToday = () => H() >= last;
  days.forEach((t, i) => chip(cd, t, false, () => { pick.day = i; di.hidden = i !== 2; if (i === 2) { if (!pick.date) pick.date = iso(plus(2)); di.value = pick.date; } hours(); sync('p2'); }));
  di.addEventListener('change', () => { if (di.value) { pick.date = di.value; hours(); sync('p2'); } });
  for (let h = B.open; h <= last; h++) chip(ch, h + ':00', false, () => { pick.hour = h; sync('p2'); }).dataset.h = h;
  const same = () => pick.day === 0 || (pick.day === 2 && pick.date === iso(plus(0)));
  function hours() { [...ch.children].forEach(b => { b.disabled = same() && +b.dataset.h <= H(); }); const ok = [...ch.children].filter(b => !b.disabled).map(b => +b.dataset.h); if (!ok.includes(pick.hour)) pick.hour = ok.includes(20) ? 20 : ok[0]; }
  if (lateToday()) { pick.day = 1; cd.children[0].disabled = true; di.min = iso(plus(1)); }
  const [less, more] = $$('.step button'); less.onclick = () => { pick.num = Math.max(1, pick.num - 1); sync('p3'); }; more.onclick = () => { pick.num = Math.min(30, pick.num + 1); sync('p3'); };
  const dayText = () => pick.day < 2 ? days[pick.day].toLowerCase() : new Date(pick.date + 'T12:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const guests = () => `${pick.num} ${plural(pick.num, 'гость', 'гостя', 'гостей')}`, place = () => B.places.find(p => p.id === pick.place);
  function text() { const f = [...pick.food.keys()]; return `Здравствуйте! Хочу забронировать стол в Black Room.\n${place().full}, ${dayText()}, ${pick.hour}:00, ${guests()}.${f.length ? `\nК приходу на стол: ${f.join(', ')}.` : ''}`; }
  function set(n, t) { const e = P(n); if (e.dataset.t === t) return; e.dataset.t = t; if (n === 'p4') { e.textContent = t; return; } e.innerHTML = ''; const s = el('span', calm ? '' : 'swap'); s.textContent = t; e.append(s); }
  function sync() {
    press(cp, B.places.findIndex(p => p.id === pick.place)); press(cd, pick.day); [...ch.children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.h === pick.hour)); out.textContent = pick.num;
    set('p1', place().full); set('p2', `${dayText()}, ${pick.hour}:00`); set('p3', guests()); const f = [...pick.food.keys()]; set('p4', f.length ? 'К приходу: ' + f.join(', ') : '');
    $('.alt .tg').href = `https://t.me/${B.phone}?text=${encodeURIComponent(text())}`; $('.dock .btn').textContent = f.length ? `Забронировать · ${f.length}` : 'Забронировать';
  }
  form.addEventListener('submit', e => { e.preventDefault(); open(`https://wa.me/${B.phone.slice(1)}?text=${encodeURIComponent(text())}`, '_blank', 'noopener'); });
  $$('.alt .tel, .dock .call').forEach(a => { a.href = 'tel:' + B.phone; }); hours(); sync();
  const pl = $('.plaque'); if (matchMedia('(hover: hover)').matches && !calm) $('#book').addEventListener('pointermove', e => { const r = pl.getBoundingClientRect(); pl.style.setProperty('--ry', ((e.clientX - r.left - r.width / 2) / innerWidth * 22).toFixed(2) + 'deg'); pl.style.setProperty('--rx', (-(e.clientY - r.top - r.height / 2) / innerHeight * 14).toFixed(2) + 'deg'); }, { passive: true });

  /* финал */
  $('.r1').href = B.route2gis; $('.r2').href = B.routeYandex;
  $('.neon').addEventListener('click', e => { const n = e.currentTarget, off = n.classList.toggle('off'); n.classList.remove('go'); if (!off) { void n.offsetWidth; n.classList.add('go'); } });
  $('.fine').innerHTML = `${B.name}, Каспийск, ${B.address}, этаж&nbsp;0. Каждый день с ${B.open}:00 до ${B.close}:00. <a href="tel:${B.phone}">${B.phoneText}</a>${B.demo ? '<br>Демо-сайт, предложение заведению. Фото бара из карточки 2ГИС, фото блюд с Unsplash для примера.' : ''}`;

  /* прокрутка: кружка наливается, панель появляется */
  let q = false; const book = $('#book');
  function onScroll() {
    q = false; const y = scrollY, r = book.getBoundingClientRect(); doc.classList.toggle('in', y > innerHeight * .55); doc.classList.toggle('atbook', r.top < innerHeight * .72);
    doc.style.setProperty('--f', Math.min(1, Math.max(0, y / Math.max(1, y + r.top - innerHeight * .7))).toFixed(3)); spot();
  }
  addEventListener('scroll', () => { hover = false; if (!q) { q = true; requestAnimationFrame(onScroll); } }, { passive: true }); addEventListener('resize', onScroll); onScroll();
  if (location.hash.length > 1) setTimeout(() => { const t = document.getElementById(location.hash.slice(1)); if (t) scrollTo({ top: t.getBoundingClientRect().top + scrollY, behavior: 'instant' }); }, 60);
})();
