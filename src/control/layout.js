// Ansicht des Control-Fensters: Zoom, Farbdesign, Uhr/CPU und frei sortierbare, in der Höhe anpassbare Bereiche.
// © oDerPaul – MIT-Lizenz
//
// Aufbau von <main>:  .zone.top (volle Breite) · .cols > .col (Spalten) · .zone.bottom (volle Breite)
// Gespeichert wird je Spaltenzahl ein eigenes Layout, damit Zoom oder ein schmaleres Fenster nichts zerstören.
window.Layout = (function () {
  const MIN_COL = 296, GAP = 12, MIN_H = 120, MAX_COLS = 6;
  const WIDE = ['logos'];                        // ab Werk unten in voller Breite
  const THEMES = [['blue', 'Blau / Lila'], ['matrix', 'Matrix'], ['gray', 'Grau / Schwarz']];
  const VIEW = { zoom: 1, theme: 'blue', clock: false, cpu: true, lock: false };
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;

  let store, main, top, cols, bottom, cards, view, lay, count = 0, drag = null, stopDrag = null;

  // ------------------------------------------------------------ Gespeicherte Daten prüfen
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const cleanZoom = (z) => Math.round(Math.min(1.25, Math.max(0.75, +z || 1)) * 20) / 20;
  function cleanView(v) {
    const r = { ...VIEW, ...(isObj(v) ? v : {}) };
    r.zoom = cleanZoom(r.zoom);
    if (!THEMES.some(([id]) => id === r.theme)) r.theme = VIEW.theme;
    return r;
  }
  function cleanLayout(l) {
    const r = { last: 0, n: {}, h: {} };
    if (!isObj(l)) return r;
    const list = (a) => (Array.isArray(a) ? a.filter((k) => cards.has(k)) : []);
    for (const [n, p] of Object.entries(isObj(l.n) ? l.n : {})) {
      if (+n >= 1 && +n <= MAX_COLS && isObj(p) && Array.isArray(p.cols) && p.cols.length === +n) r.n[n] = { top: list(p.top), cols: p.cols.map(list), bottom: list(p.bottom) };
    }
    r.last = r.n[l.last] ? +l.last : +Object.keys(r.n)[0] || 0;
    for (const [k, h] of Object.entries(isObj(l.h) ? l.h : {})) if (cards.has(k) && h >= MIN_H) r.h[k] = Math.round(h);
    return r;
  }

  // ------------------------------------------------------------ Spalten füllen
  const shown = (el) => el.offsetParent !== null;
  const keys = (box) => [...box.children].filter((c) => c.dataset.sec).map((c) => c.dataset.sec);
  const colCount = () => {
    const cs = getComputedStyle(main);
    const w = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return Math.max(1, Math.min(MAX_COLS, Math.floor((w + GAP) / (MIN_COL + GAP))));
  };
  // Nur wirklich verschobene Bereiche anfassen (schont Fokus und Scroll-Positionen)
  function fill(box, list) {
    let at = box.firstElementChild;
    for (const k of list) {
      const c = cards.get(k);
      if (at === c) at = at.nextElementSibling; else box.insertBefore(c, at);
    }
  }
  // Bereiche der Reihe nach in die jeweils kürzeste Spalte legen → keine Lücken
  function balance(list, n) {
    const hs = list.map((k) => [k, shown(cards.get(k)) ? cards.get(k).offsetHeight + GAP : 0]);
    const out = Array.from({ length: n }, () => []), sum = new Array(n).fill(0);
    for (const [k, h] of hs) {
      const i = sum.indexOf(Math.min(...sum));
      out[i].push(k);
      sum[i] += h;
    }
    return out;
  }
  function apply() {
    count = colCount();
    while (cols.children.length < count) cols.append(Object.assign(document.createElement('div'), { className: 'col' }));
    const all = [...cards.keys()];
    let plan = lay.n[count];
    if (!plan) {
      // Noch nie für diese Spaltenzahl sortiert: Reihenfolge aus dem letzten eigenen Layout ableiten
      const src = lay.n[lay.last], order = [];
      const p = { top: src ? src.top : [], bottom: src ? src.bottom : WIDE };
      if (src) for (let r = 0; src.cols.some((c) => c[r]); r++) src.cols.forEach((c) => c[r] && order.push(c[r]));
      const seen = new Set([...p.top, ...p.bottom, ...order]);
      order.push(...all.filter((k) => !seen.has(k)));
      fill(top, p.top); fill(bottom, p.bottom);
      while (cols.children.length > count) { cols.firstElementChild.append(...cols.lastElementChild.children); cols.lastElementChild.remove(); }
      order.forEach((k) => { const c = cards.get(k); if (!cols.contains(c)) cols.firstElementChild.append(c); });
      plan = { ...p, cols: balance(order, count) };
    } else {
      const seen = new Set([...plan.top, ...plan.bottom, ...plan.cols.flat()]);
      const rest = all.filter((k) => !seen.has(k));          // z. B. neue Bereiche nach einem Update
      if (rest.length) plan = { ...plan, cols: plan.cols.map((c, i) => (i === count - 1 ? [...c, ...rest] : c)) };
    }
    fill(top, plan.top);
    plan.cols.forEach((c, i) => fill(cols.children[i], c));
    fill(bottom, plan.bottom);
    while (cols.children.length > count) cols.lastElementChild.remove();
  }
  function save() { store.set('layout', JSON.parse(JSON.stringify(lay))); }
  function saveOrder() {
    lay.n[count] = { top: keys(top), cols: [...cols.children].map(keys), bottom: keys(bottom) };
    lay.last = count;
    save();
  }

  // ------------------------------------------------------------ Ziehen (Maus, Touch, Stift)
  // Gemeinsame Verwaltung: genau ein Zeiger, sauberes Ende auch bei Abbruch durch das System
  function track(e, el, move, done) {
    if (e.button > 0 || drag || view.lock) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const id = e.pointerId;
    const onMove = (ev) => { if (ev.pointerId === id) move(ev); };
    const end = (ok) => {
      for (const [t, fn] of evs) el.removeEventListener(t, fn);
      drag = null; stopDrag = null;
      done(ok);
      if (count !== colCount()) apply();
    };
    const evs = [['pointermove', onMove], ['pointerup', (ev) => { if (ev.pointerId === id) end(true); }],
      ['pointercancel', () => end(false)], ['lostpointercapture', () => end(false)]];
    for (const [t, fn] of evs) el.addEventListener(t, fn);
    drag = el;
    stopDrag = () => end(false);
  }

  const ghost = Object.assign(document.createElement('div'), { className: 'dragghost' });
  const line = Object.assign(document.createElement('div'), { className: 'dropline' });
  function place(el, x, y, w) {                              // Bildschirm- → gezoomte Koordinaten
    const z = view.zoom;
    el.style.left = x / z + 'px'; el.style.top = y / z + 'px';
    if (w != null) el.style.width = w / z + 'px';
  }
  function findDrop(x, y, card) {
    const cr = cols.getBoundingClientRect();
    let box;
    // Kopfleiste = oben in voller Breite, unterhalb der Spalten = unten in voller Breite
    if (y < main.getBoundingClientRect().top || y < cr.top - GAP * view.zoom) box = top;
    else if (y > cr.bottom) box = bottom;
    else box = [...cols.children].reduce((a, c) => { const r = c.getBoundingClientRect(), d = Math.max(r.left - x, x - r.right, 0); return d < a.d ? { d, c } : a; }, { d: Infinity }).c;
    const list = [...box.children].filter((c) => c !== card && shown(c));
    const next = list.find((c) => { const r = c.getBoundingClientRect(); return y < r.top + Math.min(r.height / 2, 120); });
    const br = box.getBoundingClientRect(), g = GAP * view.zoom / 2;
    const prev = next ? null : list[list.length - 1];
    const ly = next ? next.getBoundingClientRect().top - g : prev ? prev.getBoundingClientRect().bottom + g : br.top + g;
    return { box, next: next || null, x: br.left, y: ly, w: br.width };
  }
  function startMove(e, card, handle) {
    const sx = e.clientX, sy = e.clientY;
    const name = card.querySelector(':scope > h2').firstChild.textContent.trim() || 'Bereich';
    let x = sx, y = sy, on = false, drop = null, raf = 0;
    const frame = () => {                                    // am Rand automatisch weiterscrollen
      const r = main.getBoundingClientRect(), E = 70;
      const v = y < r.top + E ? (y - r.top - E) / E : y > r.bottom - E ? (y - r.bottom + E) / E : 0;
      if (v) main.scrollTop += Math.max(-1.5, Math.min(1.5, v)) * 16;
      drop = findDrop(x, y, card);
      ghost.textContent = name + (drop.box.classList.contains('zone') ? ' · volle Breite' : '');
      place(ghost, x + 12, y - 14);
      place(line, drop.x, Math.max(r.top, Math.min(r.bottom - 4, drop.y - 2)), drop.w);
      raf = requestAnimationFrame(frame);
    };
    track(e, handle, (ev) => {
      x = ev.clientX; y = ev.clientY;
      if (on || Math.hypot(x - sx, y - sy) < 7) return;
      on = true;
      document.body.append(ghost, line);
      main.classList.add('dragging');
      card.classList.add('moving');
      frame();
    }, (ok) => {
      cancelAnimationFrame(raf);
      ghost.remove(); line.remove();
      main.classList.remove('dragging');
      card.classList.remove('moving');
      if (!ok || !drop) return;
      drop.box.insertBefore(card, drop.next);
      saveOrder();
      card.scrollIntoView({ block: 'nearest' });
    });
  }

  // ------------------------------------------------------------ Höhe
  function applyHeight(card) {
    const h = lay.h[card.dataset.sec];
    card.classList.toggle('sized', !!h);
    card.style.maxHeight = h ? h + 'px' : '';
  }
  function startSize(e, card, grip) {
    const key = card.dataset.sec, y0 = e.clientY, h0 = card.offsetHeight, before = lay.h[key];
    let full = 0, moved = false;
    track(e, grip, (ev) => {
      if (!moved) {
        if (Math.abs(ev.clientY - y0) < 4) return;
        moved = true;
        card.classList.add('sized');
        card.style.maxHeight = 'none';
        full = card.offsetHeight;                            // ganze Höhe mit allen Einträgen
      }
      lay.h[key] = Math.round(Math.max(MIN_H, Math.min(full, h0 + (ev.clientY - y0) / view.zoom)));
      card.style.maxHeight = lay.h[key] + 'px';
    }, (ok) => {
      const now = performance.now();
      let change = ok && moved;
      if (!ok) { if (before) lay.h[key] = before; else delete lay.h[key]; }
      else if (moved && lay.h[key] >= full - 6) lay.h[key] = 9999;                 // ganz aufgezogen: wächst mit
      else if (!moved && now - (grip._tap || 0) < 400) { delete lay.h[key]; change = true; }   // Doppeltipp = automatisch
      grip._tap = change ? 0 : now;
      applyHeight(card);
      if (change) save();
    });
  }

  // ------------------------------------------------------------ Ansicht: Zoom, Farben, Uhr, CPU
  let clockTimer = 0;
  function tickClock() {
    clearTimeout(clockTimer);
    if (!view.clock) return;
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    $('stClock').textContent = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    clockTimer = setTimeout(tickClock, 1005 - d.getMilliseconds());
  }
  function applyView() {
    document.body.style.zoom = view.zoom;
    root.style.setProperty('--z', view.zoom);
    root.dataset.theme = view.theme;
    root.classList.toggle('locked', view.lock);
    $('clock').hidden = !view.clock;
    $('cpu').hidden = !view.cpu;
    $('vZoom').value = Math.round(view.zoom * 100);
    $('vZoomOut').textContent = Math.round(view.zoom * 100) + ' %';
    $('vClock').checked = view.clock; $('vCpu').checked = view.cpu; $('vLock').checked = view.lock;
    $('vThemes').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.theme === view.theme));
    tickClock();
  }
  function setView(patch) {
    if (stopDrag) stopDrag();
    view = cleanView({ ...view, ...patch });
    applyView();
    store.set('view', { ...view });
  }
  const zoomBy = (d) => setView({ zoom: view.zoom + d });

  function initView(canZoom) {
    const box = $('view');
    const show = (on) => { box.hidden = !on; $('btnView').classList.toggle('on', on); };
    $('btnView').onclick = () => show(box.hidden);
    $('vClose').onclick = () => show(false);
    document.addEventListener('pointerdown', (e) => { if (!box.hidden && !box.contains(e.target) && !$('btnView').contains(e.target)) show(false); });
    for (const [id, name] of THEMES) {
      const b = document.createElement('button');
      b.dataset.theme = id;
      b.innerHTML = `<span><i></i><i></i><i></i></span>${name}`;
      b.onclick = () => setView({ theme: id });
      $('vThemes').append(b);
    }
    $('vZoomBox').hidden = !canZoom;
    $('vZoom').addEventListener('input', (e) => setView({ zoom: e.target.value / 100 }));
    $('vMinus').onclick = () => zoomBy(-0.05);
    $('vPlus').onclick = () => zoomBy(0.05);
    $('vZoomOut').onclick = () => setView({ zoom: 1 });
    $('vClock').onchange = (e) => setView({ clock: e.target.checked });
    $('vCpu').onchange = (e) => setView({ cpu: e.target.checked });
    $('vLock').onchange = (e) => setView({ lock: e.target.checked });
    const all = () => [...cards.keys()];
    $('vFold').onclick = () => store.foldAll(all(), true);
    $('vUnfold').onclick = () => store.foldAll(all(), false);
    // Zurücksetzen nur nach zweitem Tippen
    const rs = $('vReset'), txt = rs.textContent;
    let armed = 0;
    const disarm = () => { clearTimeout(armed); armed = 0; rs.textContent = txt; rs.classList.remove('danger'); };
    rs.onclick = () => {
      if (!armed) { rs.textContent = 'Wirklich zurücksetzen?'; rs.classList.add('danger'); armed = setTimeout(disarm, 3500); return; }
      disarm();
      lay = cleanLayout(null);
      save();
      cards.forEach(applyHeight);
      store.foldAll(all(), false);
      apply();
      main.scrollTop = 0;
    };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (stopDrag) stopDrag(); else if (!box.hidden) show(false); }
      if (!canZoom || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === '+' || e.key === '=') zoomBy(0.05);
      else if (e.key === '-') zoomBy(-0.05);
      else if (e.key === '0') setView({ zoom: 1 });
      else return;
      e.preventDefault();
    });
    let acc = 0;
    window.addEventListener('wheel', (e) => {
      if (!e.ctrlKey || !canZoom) return;
      e.preventDefault();
      acc += e.deltaY;
      if (Math.abs(acc) >= 60) { zoomBy(acc > 0 ? -0.05 : 0.05); acc = 0; }
    }, { passive: false });
  }

  return {
    // CPU-Auslastung des ganzen Rechners (kommt 1× pro Sekunde aus dem Hauptprozess)
    cpu(d) {
      const v = Math.round(d.cpu);
      $('stCpu').textContent = v + ' %';
      $('stCpu').className = v >= 85 ? 'hot' : v >= 60 ? 'warm' : 'good';
      $('cpu').title = `CPU-Auslastung des ganzen Rechners: ${v} %\ndavon The Wall Control: ${Math.round(d.app)} %\ngrün unter 60 % · gelb ab 60 % · rot ab 85 %`;
    },
    // Sichtbare Bereiche haben sich geändert (Wand ↔ Decke): ohne eigenes Layout neu verteilen
    refresh() { if (cards && !drag && !lay.last) apply(); },
    init(s) {
      store = s;
      main = document.querySelector('main');
      cards = new Map([...main.querySelectorAll(':scope > section.card[data-sec]')].map((c) => [c.dataset.sec, c]));
      view = cleanView(store.get('view'));
      lay = cleanLayout(store.get('layout'));
      const div = (cls) => Object.assign(document.createElement('div'), { className: cls });
      top = div('zone top'); cols = div('cols'); bottom = div('zone bottom');
      cols.append(div('col'));
      cards.forEach((c) => cols.firstChild.append(c));
      main.append(top, cols, bottom);
      cards.forEach((card) => {
        const h = card.querySelector(':scope > h2');
        const mv = Object.assign(document.createElement('span'), { className: 'mv', title: 'Ziehen = verschieben (auf der Kopfleiste oder ganz unten ablegen = volle Breite)' });
        mv.addEventListener('pointerdown', (e) => startMove(e, card, mv));
        mv.addEventListener('click', (e) => e.stopPropagation());     // nicht einklappen
        h.append(mv);
        const grip = div('grip'), g = document.createElement('i');
        g.title = 'Ziehen = Höhe ändern · Doppelklick = automatisch';
        g.addEventListener('pointerdown', (e) => startSize(e, card, g));
        grip.append(g);
        card.append(grip);
        // Touch: kein nachgereichter Klick auf das, was nach dem Verschieben unter dem Finger liegt
        for (const el of [mv, g]) el.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
        applyHeight(card);
      });
      // Ältere Android-WebViews rechnen gezoomte Koordinaten anders → dort keinen Zoom anbieten
      const canZoom = 'currentCSSZoom' in Element.prototype;
      if (!canZoom) view.zoom = 1;
      initView(canZoom);
      applyView();
      apply();
      main.scrollTop = 0;                        // das Einsortieren verschiebt sonst die Startansicht
      new ResizeObserver(() => requestAnimationFrame(() => { if (!drag && colCount() !== count) apply(); })).observe(main);
    },
  };
})();
