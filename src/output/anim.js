// The Wall Control – animierte Bilder (GIF, WebP, APNG) in fertige Einzelbilder zerlegen
// © oDerPaul – MIT-Lizenz
//
// Ein <img> spielt GIFs auf einem Canvas nicht ab. Deshalb werden alle Bilder einmal beim Laden dekodiert, verkleinert
// und als ImageBitmap gehalten; pro Frame kostet das Abspielen dann praktisch nichts.
(function () {
  const TYPES = { gif: 'image/gif', webp: 'image/webp', apng: 'image/png' };

  function typeOf(url) {
    const d = /^data:(image\/(?:gif|webp|apng))/i.exec(url || '');
    if (d) return d[1].toLowerCase().replace('apng', 'png');
    const e = /\.(gif|webp|apng)$/i.exec(url || '');
    return e ? TYPES[e[1].toLowerCase()] : '';
  }

  async function bytes(url) {
    if (url.startsWith('data:')) {                         // ohne fetch – die CSP der App erlaubt keine data:-Verbindungen
      const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      return b;
    }
    const r = await fetch(url);
    return new Uint8Array(await r.arrayBuffer());
  }

  // Render-Loop nicht ausbremsen: nach ein paar Millisekunden Arbeit auf das nächste Bild warten
  const breather = () => {
    let t0 = performance.now();
    return async () => {
      if (performance.now() - t0 < 5) return;
      await new Promise(requestAnimationFrame);
      t0 = performance.now();
    };
  };

  // opts: maxPx = längste Kante · maxPixels = Obergrenze über alle Bilder zusammen
  //       edit(data, w, h) = Pixel bearbeiten (Freistellen …), liefert die Grenzen des Inhalts → gemeinsamer Zuschnitt
  // → { frames, ends (ms, aufsteigend), total, w, h, bytes } oder null, wenn das Bild nicht animiert ist
  async function decode(url, { maxPx = 384, maxPixels = 24e6, edit = null } = {}) {
    const dec = new ImageDecoder({ data: await bytes(url), type: typeOf(url), preferAnimation: true });
    const bitmaps = [];
    try {
      await dec.tracks.ready;
      await dec.completed;
      const n = dec.tracks.selectedTrack.frameCount;
      if (n < 2) return null;
      const rest = breather();
      const ends = [], raws = [];
      let w = 0, h = 0, total = 0, cv = null, cx = null, box = null;
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        if (!w) {
          const iw = image.displayWidth, ih = image.displayHeight;
          const k = Math.min(1, maxPx / Math.max(iw, ih), Math.sqrt(maxPixels / (n * iw * ih)));
          w = Math.max(1, Math.round(iw * k)); h = Math.max(1, Math.round(ih * k));
          cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          cx = cv.getContext('2d', { willReadFrequently: !!edit });
          cx.imageSmoothingQuality = 'medium';
        }
        const ms = (image.duration || 0) / 1000;
        total += ms > 10 ? ms : 100;                       // wie im Browser: „0 ms“ bedeutet 100 ms
        ends.push(total);
        cx.clearRect(0, 0, w, h);
        cx.drawImage(image, 0, 0, w, h);
        image.close();
        if (edit) {
          const id = cx.getImageData(0, 0, w, h), b = edit(id.data, w, h);
          if (b) box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b;
          raws.push(id);
        } else bitmaps.push(await createImageBitmap(cv));
        await rest();
      }
      const [x0, y0, x1, y1] = box || [0, 0, w - 1, h - 1];
      w = x1 - x0 + 1; h = y1 - y0 + 1;
      for (let i = 0; i < raws.length; i++) {
        bitmaps.push(await createImageBitmap(raws[i], x0, y0, w, h));
        raws[i] = null;
        await rest();
      }
      return { frames: bitmaps, ends, total, w, h, bytes: n * w * h * 4 };
    } catch (e) {
      bitmaps.forEach((b) => b.close());
      throw e;
    } finally {
      dec.close();
    }
  }

  let queue = Promise.resolve();
  window.AnimImage = {
    can: (url) => typeof ImageDecoder === 'function' && !!typeOf(url),
    // immer nur eine Datei gleichzeitig, damit die Wand beim Laden flüssig bleibt
    load(url, opts) {
      const p = queue.then(() => decode(url, opts));
      queue = p.catch(() => {});
      return p;
    },
    // Bildnummer zum Zeitpunkt ms (Endlosschleife)
    at(an, ms) {
      const t = ms % an.total;
      let lo = 0, hi = an.ends.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (an.ends[m] > t) hi = m; else lo = m + 1; }
      return lo;
    },
    close(an) { an.frames.forEach((b) => b.close()); },
  };
})();
