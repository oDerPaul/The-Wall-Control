// The Wall Control – Clip-/Meme-Overlays (GIF, WebP, MP4, WebM, Bilder) über Visual und Logo
// © oDerPaul – MIT-Lizenz
//
// Halten und An/Aus laufen über das Momentary-System in output.js (Herzschlag, Blackout = Not-Aus), One-Shots über fire().
// Freistellen, Einfärben und Pixel-Look rechnet ein Shader pro Bild – Regler wirken deshalb sofort, auch bei Videos.
(function () {
  const BUDGET = 400e6;         // Speicher für dekodierte GIFs insgesamt (Bytes), danach werden ungenutzte verworfen
  const OUT_FADE = 0.06;        // weiches Ende in Sekunden

  // ------------------------------------------------------------ Shader
  const VS = `#version 300 es
    out vec2 uv;
    void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const FS = `#version 300 es
    precision highp float;
    in vec2 uv; out vec4 o;
    uniform sampler2D tex;
    uniform vec4 key;      // rgb + an/aus
    uniform vec2 edge;     // Toleranz, Weichheit
    uniform float luma;
    uniform vec4 tint;     // rgb + Stärke
    void main() {
      vec4 t = texture(tex, uv);                       // Textur ist mit Alpha vormultipliziert
      float a = t.a;
      vec3 c = a > 0.0 ? t.rgb / a : vec3(0.0);
      if (key.a > 0.5) {
        float d = distance(c, key.rgb) * 0.57735;
        float f = clamp((d - edge.x) / edge.y, 0.0, 1.0);
        a *= f * f * (3.0 - 2.0 * f);
        // Farbsaum von Green-/Bluescreens an den Kanten entfernen
        float s = smoothstep(edge.x, edge.x * 2.0 + edge.y, d);
        if (key.g > max(key.r, key.b) + 0.2) c.g = mix(min(c.g, max(c.r, c.b)), c.g, s);
        if (key.b > max(key.r, key.g) + 0.2) c.b = mix(min(c.b, max(c.r, c.g)), c.b, s);
      }
      if (luma > 0.5) {
        float m = max(c.r, max(c.g, c.b)) * 255.0;
        a = min(a, m < 24.0 ? 0.0 : min(1.0, (m - 24.0) * 1.6 / 255.0));
      }
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, tint.rgb * min(1.0, l * 1.4), tint.a);
      o = vec4(c * a, a);
    }`;

  class Shader {
    constructor() {
      this.cv = document.createElement('canvas');
      const gl = this.gl = this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
      if (!gl) throw new Error('WebGL nicht verfügbar');
      const prog = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(prog, sh);
      }
      gl.linkProgram(prog);
      gl.useProgram(prog);
      this.u = Object.fromEntries(['key', 'edge', 'luma', 'tint'].map((n) => [n, gl.getUniformLocation(prog, n)]));
      gl.bindVertexArray(gl.createVertexArray());
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    get lost() { return this.gl.isContextLost(); }
    run(src, sw, w, h, c, col) {
      const { gl, u, cv } = this;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      const mip = sw > w * 2;                              // stark verkleinert → sauber mitteln statt flimmern
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      const k = parseInt(c.key.color.slice(1), 16);
      gl.uniform4f(u.key, (k >> 16 & 255) / 255, (k >> 8 & 255) / 255, (k & 255) / 255, c.key.on ? 1 : 0);
      gl.uniform2f(u.edge, c.key.tol * 0.75, Math.max(0.004, c.key.soft * 0.35));   // gleiche Skala wie bei den Logos
      gl.uniform1f(u.luma, c.luma ? 1 : 0);
      gl.uniform4f(u.tint, col[0] / 255, col[1] / 255, col[2] / 255, c.tint);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return cv;
    }
  }
  let shader = null, shaderFail = false;
  function getShader() {
    if (shaderFail) return null;
    if (shader && shader.lost) shader = null;              // Grafiktreiber neu gestartet
    if (!shader) { try { shader = new Shader(); } catch (e) { shaderFail = true; console.error('Clip-Shader:', e); } }
    return shader;
  }

  // Pixel-Look: 160 … 14 Pixel auf der langen Seite, später hart vergrößert. Erst nach dem Freistellen, sonst gibt es grüne Ränder
  const small = document.createElement('canvas'), sx = small.getContext('2d');
  function pixelate(src, n) {
    const k = Math.min(1, n / Math.max(src.width, src.height));
    small.width = Math.max(1, Math.round(src.width * k));
    small.height = Math.max(1, Math.round(src.height * k));
    sx.imageSmoothingQuality = 'medium';
    sx.drawImage(src, 0, 0, small.width, small.height);
    return small;
  }

  // ------------------------------------------------------------ Clips
  const clips = new Map();      // id → Zustand
  let order = 0;

  const ready = (s) => (s.video ? s.video.readyState >= 2 && !s.video.seeking : !!(s.an || s.img));

  function load(s) {
    const c = s.cfg;
    const fail = () => { s.loading = false; s.error = `Clip „${s.cfg.name}“ konnte nicht geladen werden`; stop(s); };
    if (c.kind === 'video') {
      const v = s.video = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto' });
      v.addEventListener('error', () => { if (v.getAttribute('src')) fail(); });
      v.addEventListener('ended', () => {                  // feuert nur bei One-Shots, sonst läuft die Schleife
        if (!s.playing) return;
        if (--s.left > 0) { v.currentTime = 0; v.play().catch(() => {}); } else stop(s);
      });
      v.src = c.url;
      return;
    }
    s.loading = true;
    const still = () => new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = c.url;
    }).then((im) => { s.loading = false; if (!s.gone) s.img = im; });
    if (!AnimImage.can(c.url)) { still().catch(fail); return; }
    AnimImage.load(c.url, { maxPx: 512, maxPixels: 12e6 }).then((an) => {
      if (!an) return still();
      s.loading = false;
      if (s.gone) { AnimImage.close(an); return undefined; }
      s.an = an;
      makeRoom(s);
      return undefined;
    }).catch(() => still()).catch(fail);
  }
  const used = () => [...clips.values()].reduce((n, s) => n + (s.an ? s.an.bytes : 0), 0);
  function makeRoom(keep) {
    const idle = [...clips.values()].filter((s) => s.an && s !== keep && !s.playing).sort((a, b) => a.order - b.order);
    while (used() > BUDGET && idle.length) drop(idle.shift());
  }
  function drop(s) {
    if (s.an) { AnimImage.close(s.an); s.an = null; }
    s.img = null;
    if (s.video) { s.video.pause(); s.video.removeAttribute('src'); s.video.load(); s.video = null; }
  }

  function start(s, shot) {
    if (s.error) return;
    s.playing = true; s.ending = false; s.shot = shot;
    s.t = 0; s.env = 1; s.wait = 0; s.order = ++order;
    s.left = shot ? s.cfg.loops : Infinity;
    if (!s.video && !s.an && !s.img && !s.loading) load(s);
    if (s.video) {
      s.video.loop = !shot;
      if (s.video.currentTime > 0.001) s.video.currentTime = 0;
      s.video.play().catch(() => {});
    }
  }
  function stop(s) { if (s.playing) s.ending = true; }
  function finish(s) {
    s.playing = s.ending = false;
    if (s.video) { s.video.pause(); s.video.currentTime = 0; }   // Anfang schon bereithalten → nächster Start ohne Verzögerung
  }

  window.Clips = {
    sync(items) {
      const ids = new Set();
      for (const c of items || []) {
        ids.add(c.id);
        let s = clips.get(c.id);
        if (s && s.cfg.url !== c.url) { s.gone = true; drop(s); s = null; }
        if (s) s.cfg = c;
        else {
          s = { cfg: c, held: false, playing: false, order: 0, error: '' };
          clips.set(c.id, s);
          if (used() < BUDGET) load(s);                    // vorab laden, damit der erste Druck sofort sitzt
        }
      }
      for (const [id, s] of clips) if (!ids.has(id)) { s.gone = true; drop(s); clips.delete(id); }
    },
    fire(id) { const s = clips.get(id); if (s) start(s, true); },
    // ids = alle Clips, die gerade gehalten werden oder eingerastet sind
    hold(ids) {
      for (const [id, s] of clips) {
        const on = ids.has(id);
        if (on && !s.held) start(s, false);
        else if (!on && s.held && !s.shot) stop(s);
        s.held = on;
      }
    },
    update(dt) {
      for (const s of clips.values()) {
        if (!s.playing) continue;
        if (s.ending) { s.env -= dt / OUT_FADE; if (s.env <= 0) finish(s); continue; }
        if (!ready(s)) { s.wait += dt; if (s.shot && s.wait > 3) stop(s); continue; }   // lädt noch
        s.t += dt;
        if (!s.shot) continue;
        if (s.an && s.t * 1000 >= s.an.total * s.cfg.loops) stop(s);
        else if (s.img && s.t >= s.cfg.dur) stop(s);
      }
    },
    draw(ctx, W, H, a, color) {
      const list = [...clips.values()].filter((s) => s.playing && ready(s)).sort((p, q) => p.order - q.order);
      if (!list.length) return;
      ctx.globalCompositeOperation = 'source-over';
      for (const s of list) {
        const c = s.cfg;
        let src, sw, sh;
        if (s.video) { src = s.video; sw = src.videoWidth; sh = src.videoHeight; }
        else if (s.an) {
          const ms = s.shot ? Math.min(s.t * 1000, s.an.total * c.loops - 1) : s.t * 1000;   // Ausblenden auf dem letzten Bild
          src = s.an.frames[AnimImage.at(s.an, ms)]; sw = s.an.w; sh = s.an.h;
        } else { src = s.img; sw = src.naturalWidth || 512; sh = src.naturalHeight || 512; }
        if (!sw || !sh) continue;
        const k = (c.fit === 'cover' ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * c.size;
        let w = sw * k, h = sh * k;
        if (c.key.on || c.luma || c.tint > 0.01 || c.pixel > 0.01) {
          // in Zielgröße rechnen, aber nie größer als das Original
          const long = Math.max(w, h), px = Math.min(long, 1280, Math.max(sw, sh));
          const g = getShader();
          if (g) {
            try {
              src = g.run(src, sw, Math.max(1, Math.round(w / long * px)), Math.max(1, Math.round(h / long * px)), c, window.Ceiling.kit.rgb(color));
              if (c.pixel > 0.01) src = pixelate(src, 160 * Math.pow(0.0875, c.pixel));
            } catch (e) { s.error = `Clip „${c.name}“: ${e.message}`; stop(s); continue; }
          }
        }
        const b = 1 + c.bounce * (0.35 * a.bass + 0.1 * a.beatEnv);
        w *= b; h *= b;
        ctx.globalAlpha = Math.max(0, s.env);
        ctx.imageSmoothingEnabled = c.pixel <= 0.01;
        ctx.drawImage(src, W / 2 + c.x * W / 2 - w / 2, H / 2 - c.y * H / 2 - h / 2, w, h);
      }
      ctx.globalAlpha = 1;
    },
    clear() { for (const s of clips.values()) if (s.playing) { s.held = false; finish(s); } },
    get active() { return [...clips.values()].filter((s) => s.playing && !s.ending).map((s) => s.cfg.id); },
    get error() { const s = [...clips.values()].find((x) => x.error); return s ? s.error : ''; },
  };
})();
