// Audio-Engine: Eingang (Gerät / System-Loopback), FFT, Bänder, Beat-Erkennung.

class AudioEngine {
  constructor() {
    this.fftSize = 2048;
    this.ctx = null;
    this.stream = null;
    this.analyser = null;
    this.state = 'idle';   // idle | starting | ok | off | error
    this.error = '';
    this.label = '';
    this.sampleRate = 48000;
    this.freqDb = new Float32Array(this.fftSize / 2).fill(-140);
    this.wave = new Float32Array(this.fftSize);
    this.peakDb = { bass: -40, mid: -45, high: -50, spec: -40 };
    this.wavePeak = 0.05;
    this.bassAvg = 0;
    this.midAvg = 0;
    this.lastBeat = 0;
    this.lastSnare = 0;
    this.intervals = [];
    this.nextTestBeat = 0;
    this.tapPending = false;
    this.synth = 0;        // synthetische Bass-Hüllkurve (Tap / Testbeat)
    this.dt = 1 / 60;
    this.gainDb = 0;
    this.autoGain = true;
    this.bandCache = new Map();
    this.bandOut = new Map();
    this.waveOut = new Map();
    this.startToken = 0;
    this.bpmRange = [70, 180];
    this.bassDbFast = -80;
    this.bassDbRef = -40;
    // Kick-Erkennung (Transienten im Kick-Band, unabhängig von der Lautstärke)
    this.kHist = [];       // letzte Bilder des Kick-Bands je Frequenz-Bin: { t, v: dB[] }
    this.kPeak = -60;      // langsamer Spitzenwert des Kick-Bands (Auto-Gain)
    this.kMean = 0;        // gleitender Mittelwert des Flusses zwischen den Kicks (dB)
    this.kDev = 1;         // gleitende Streuung des Flusses zwischen den Kicks (dB)
    this.kArmed = true;    // nach einer Kick erst wieder auslösen, wenn der Anstieg abgeklungen ist
    this.kRise = 0;        // letzter Fluss (für Tests/Diagnose)
    this.kickCfg = null;   // nur für Tests: Parameter überschreiben
    this.kHitAvg = 0;      // typische Stärke (Fluss) der erkannten Kicks
    this.out = {
      bass: 0, mid: 0, high: 0, level: 0,
      beat: false, beatEnv: 0, snare: false, snareEnv: 0,
      beatCount: 0, snareCount: 0, bpm: 0, calm: 0,
    };
  }

  async start(deviceId) {
    const token = ++this.startToken;
    await this.stop();
    if (deviceId === '__none__') {
      this.state = 'off';
      this.label = 'Kein Audio';
      return;
    }
    this.state = 'starting';
    this.error = '';
    try {
      let stream;
      const proc = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      const platform = (window.bridge && window.bridge.platform) || 'win32';
      let monitorLabel = '';
      if (deviceId === '__loopback__' && platform !== 'win32') {
        // Linux: System-Sound = „Monitor of …“-Quelle von PulseAudio/PipeWire (falls vorhanden), sonst Standard-Eingang.
        // Android/Web: kein Loopback möglich → Standard-Mikrofon.
        const mon = platform === 'linux' ? await AudioEngine.findMonitor() : null;
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { ...proc, channelCount: { ideal: 2 }, ...(mon ? { deviceId: { exact: mon.deviceId } } : {}) }, video: false,
        });
        monitorLabel = mon ? 'System-Sound (' + mon.label + ')' : '';
      } else if (deviceId === '__loopback__') {
        stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true });
        // Video wird nicht gebraucht – sofort beenden, spart CPU/GPU
        for (const t of stream.getVideoTracks()) { t.stop(); stream.removeTrack(t); }
        if (!stream.getAudioTracks().length) throw new Error('Kein System-Sound (Loopback) verfügbar');
      } else {
        const audio = { ...proc, channelCount: { ideal: 2 } };
        if (deviceId && deviceId !== 'default') audio.deviceId = { exact: deviceId };
        stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
      }
      if (token !== this.startToken) { stream.getTracks().forEach((t) => t.stop()); return; }

      this.stream = stream;
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.sampleRate = this.ctx.sampleRate;
      const src = this.ctx.createMediaStreamSource(stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      this.analyser.smoothingTimeConstant = 0;
      this.analyser.minDecibels = -140;
      this.analyser.maxDecibels = 0;
      // Mit stummem Gain an destination hängen, damit der Graph sicher verarbeitet wird
      const mute = this.ctx.createGain();
      mute.gain.value = 0;
      src.connect(this.analyser);
      this.analyser.connect(mute);
      mute.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') await this.ctx.resume();

      this.bandCache.clear();
      const track = stream.getAudioTracks()[0];
      this.label = monitorLabel || (deviceId === '__loopback__' && platform === 'win32' ? 'System-Sound (Loopback)' : (track.label || 'Audio-Eingang'));
      track.addEventListener('ended', () => {
        if (this.stream === stream) { this.state = 'error'; this.error = 'Audioquelle wurde beendet'; }
      });
      this.state = 'ok';
    } catch (e) {
      if (token !== this.startToken) return;
      this.state = 'error';
      this.error = (e && e.message) || String(e);
      console.warn('Audio-Start fehlgeschlagen:', this.error);
    }
  }

  async stop() {
    const { stream, ctx } = this;
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
    this.freqDb.fill(-140);
    this.wave.fill(0);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (ctx) { try { await ctx.close(); } catch (_) {} }
  }

  tap() { this.tapPending = true; }

  // Linux: PulseAudio/PipeWire stellen den Ausgang als „Monitor of …“-Eingang bereit.
  // Gerätenamen gibt es erst nach einer Freigabe → ggf. kurz den Standard-Eingang öffnen.
  static async findMonitor() {
    const find = async () => (await navigator.mediaDevices.enumerateDevices())
      .find((d) => d.kind === 'audioinput' && /^monitor of|\.monitor$/i.test(d.label || ''));
    try {
      let m = await find();
      if (!m) {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        s.getTracks().forEach((t) => t.stop());
        m = await find();
      }
      return m || null;
    } catch (_) { return null; }
  }

  // ---------------------------------------------------------------- Analyse
  binRange(f0, f1) {
    const key = f0 + ':' + f1 + ':' + this.sampleRate;
    let r = this.bandCache.get(key);
    if (!r) {
      const hz = this.sampleRate / this.fftSize;
      const n = this.fftSize / 2;
      const lo = Math.max(1, Math.min(n - 1, Math.floor(f0 / hz)));
      const hi = Math.max(lo + 1, Math.min(n, Math.ceil(f1 / hz)));
      r = [lo, hi];
      this.bandCache.set(key, r);
    }
    return r;
  }

  bandPower(f0, f1) {
    const [lo, hi] = this.binRange(f0, f1);
    const d = this.freqDb;
    let sum = 0;
    for (let i = lo; i < hi; i++) sum += Math.pow(10, d[i] / 10);
    return sum / (hi - lo);
  }

  normDb(db, key, manualCeil) {
    const range = 36;
    let ceil = manualCeil;
    if (this.autoGain) {
      let pk = Math.max(db, this.peakDb[key] - 4 * this.dt);
      pk = Math.max(pk, -55);
      this.peakDb[key] = pk;
      ceil = pk;
    }
    let v = (db + this.gainDb - (ceil - range)) / range;
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    return v * v;
  }

  // Kick = schneller Anstieg im Kick-Band (40–160 Hz), je Frequenz-Bin gemessen (spektraler Fluss): Jedes Bin vergleicht sich
  // mit seinem Minimum der letzten 90 ms, gemittelt wird über alle Bins. Ein stehender Subbass oder ein Offbeat-Bass
  // trifft nur ein, zwei Bins – die Kick mit ihrem Tonhöhen-Abfall (150 → 50 Hz) dagegen alle.
  // Die Schwelle führt sich selbst nach: Mittelwert + k × Streuung des Flusses zwischen den Kicks (die Kicks selbst zählen
  // nicht mit). In dB ist das unabhängig von der Lautstärke. Dazu ein Auto-Gain-Tor: Viel leiser als die letzten Kicks
  // (Nachhall, Hi-Hats im Break) zählt nicht. sens 0…100: 0 = nur sehr deutliche Kicks · 100 = auch schwache
  detectKick(now, sens) {
    const c = { k: 3.3, minRise: 3.9, gate: 27, decay: 1, ...(this.kickCfg || {}) };
    const q = Math.min(1, Math.max(0, (Number.isFinite(sens) ? sens : 50) / 100)) - 0.5;   // −0,5 … +0,5
    const k = c.k - 2.4 * q, minRise = c.minRise - 3 * q, gate = c.gate + 14 * q;
    const [lo, hi] = this.binRange(40, 160), n = hi - lo, d = this.freqDb, h = this.kHist;
    let cur = h.length > 8 ? h.shift() : null;
    if (!cur || cur.v.length !== n) cur = { t: 0, v: new Float32Array(n) };
    let flux = 0, pow = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.max(-100, d[lo + i]);          // Stille nicht als riesigen Anstieg werten
      let mn = v;
      for (let j = 0; j < h.length; j++) if (now - h[j].t <= 90 && h[j].v[i] < mn) mn = h[j].v[i];
      flux += Math.min(24, v - mn);
      pow += Math.pow(10, v / 10);
      cur.v[i] = v;
    }
    cur.t = now;
    h.push(cur);
    flux /= n;
    const lvl = 10 * Math.log10(pow / n + 1e-14);
    this.kRise = flux;
    this.kPeak = Math.max(lvl, this.kPeak - c.decay * this.dt / 1.5, -100);
    const thr = Math.max(minRise, this.kMean + k * this.kDev);
    // Kandidat: über der Schwelle, nicht viel leiser als die letzten Kicks (Tor) und nicht viel schwächer als eine typische
    // Kick (verzerrte Bässe zwischen den Kicks erzeugen kleinere Anstiege)
    this.kHitAvg *= Math.exp(-this.dt / 1.5 / 8);
    const hit = this.kArmed && flux > thr && lvl > this.kPeak - gate && flux > this.kHitAvg * 0.45;
    if (hit) this.kArmed = false;
    else if (flux < thr * 0.5) this.kArmed = true;
    if (this.kArmed && !hit && flux < thr) {          // Hintergrund-Statistik nur zwischen den Kicks (~1,5 s)
      const w = 1 - Math.exp(-this.dt / 1.5 / 1.5);
      this.kMean += (flux - this.kMean) * w;
      this.kDev += (Math.abs(flux - this.kMean) - this.kDev) * w;
      this.kDev = Math.max(0.3, this.kDev);
    }
    return hit;
  }

  // ext: Audio-Daten vom LAN-Master ({ bass, mid, high, calm, bpm, beat, snare }) statt eigener Analyse
  update(dt, now, s, ext) {
    this.dt = dt;
    this.gainDb = s.gain;
    this.autoGain = s.autoGain;
    const a = this.out;
    a.beat = false;
    a.snare = false;
    if (ext) return this.external(dt, now, s, ext);

    let bassE = 0, midE = 0, bassN = 0, midN = 0, highN = 0;
    if (this.state === 'ok' && this.analyser) {
      this.analyser.getFloatFrequencyData(this.freqDb);
      this.analyser.getFloatTimeDomainData(this.wave);
      bassE = this.bandPower(25, 150);
      midE = this.bandPower(150, 2500);
      const highE = this.bandPower(2500, 14000);
      bassN = this.normDb(10 * Math.log10(bassE + 1e-14), 'bass', -12);
      midN = this.normDb(10 * Math.log10(midE + 1e-14), 'mid', -20);
      highN = this.normDb(10 * Math.log10(highE + 1e-14), 'high', -28);
    }

    // Synthetische Beats (Tap-Button / Testbeat)
    let synthBeat = false;
    if (this.tapPending) { synthBeat = true; this.tapPending = false; }
    if (s.testBeat) {
      const iv = 60000 / 128;
      if (now >= this.nextTestBeat) {
        synthBeat = true;
        this.nextTestBeat = (now - this.nextTestBeat > iv * 2) ? now + iv : this.nextTestBeat + iv;
      }
    }
    if (synthBeat) this.synth = 1;
    else this.synth *= Math.exp(-dt / 0.18);
    if (this.synth > bassN) bassN = this.synth;
    if (s.testBeat && this.state !== 'ok') {
      midN = Math.max(midN, 0.25 + 0.2 * Math.sin(now / 300));
      highN = Math.max(highN, 0.2 + 0.2 * Math.sin(now / 170));
    }

    // Hüllkurven – Attack/Decay kommen aus dem Genre-Profil (frei nachregelbar)
    const att = 1 - Math.pow(1 - (0.3 + ((s.attack != null ? s.attack : 0.7)) * 0.69), dt * 60);
    const rel = 1 - Math.pow(1 - (0.04 + (1 - s.smoothing) * 0.3), dt * 60);
    const relB = 1 - Math.pow(1 - (0.03 + (1 - ((s.bassRelease != null ? s.bassRelease : 0.5))) * 0.4), dt * 60);
    const env = (cur, t, r) => cur + (t - cur) * (t > cur ? att : r);
    a.bass = env(a.bass, bassN, relB);
    a.mid = env(a.mid, midN, rel);
    a.high = env(a.high, highN, rel);
    a.level = (a.bass + a.mid + a.high) / 3;

    // Kick-Erkennung: Transienten im Kick-Band mit selbst nachgeführter Schwelle (s.o.)
    const k = 1 - Math.exp(-dt / 1.0);
    let beat = synthBeat;
    let kick = this.state === 'ok' && !!this.analyser && this.detectKick(now, s.kickSens);
    // Tempo-Sperre: Steht das Tempo, zählt nichts früher als 0,6 Beats nach der letzten Kick (Offbeat-Bass, Hi-Hats) –
    // außer es ist deutlich stärker als eine typische Kick. Drum & Bass (synkopiert) sperrt nur kurz.
    if (kick && a.bpm > 0) {
      const lock = (s.kickLock != null ? s.kickLock : 0.6) * 60000 / a.bpm;
      if (now - this.lastBeat < lock && this.kRise < this.kHitAvg * 1.6) kick = false;
    }
    if (!beat && kick && !s.noKick && now - this.lastBeat > (s.minBeatMs || 220)) beat = true;
    if (kick && beat) this.kHitAvg = this.kHitAvg ? this.kHitAvg + (this.kRise - this.kHitAvg) * 0.2 : this.kRise;
    this.bassAvg += (bassE - this.bassAvg) * k;

    // Snare / Breakbeat-Spitzen (eigene Schwelle, Mitten)
    let snare = false;
    if (midE > 0 && midE > this.midAvg * (s.snareThreshold || 1.75) && midN > 0.12 && now - this.lastSnare > 110) snare = true;
    this.midAvg += (midE - this.midAvg) * k;
    if (s.testBeat && this.state !== 'ok' && synthBeat && (a.beatCount % 2 === 1)) snare = true;

    this.beatOut(dt, now, s, beat, snare);

    // Break-/Buildup-Erkennung über Roh-Pegel (unabhängig vom Auto-Gain)
    const bassDb = bassE > 0 ? 10 * Math.log10(bassE + 1e-14) : -120;
    this.bassDbFast += (bassDb - this.bassDbFast) * (1 - Math.exp(-dt / 0.5));
    const up = this.bassDbFast > this.bassDbRef;
    this.bassDbRef += (this.bassDbFast - this.bassDbRef) * (1 - Math.exp(-dt / (up ? 1.0 : 25)));
    const sinceKick = now - this.lastBeat;
    const quiet = sinceKick > 1600 || this.bassDbFast < this.bassDbRef - 12;
    if (!s.breakDetect) a.calm = 0;
    else if (beat && bassN > 0.3) a.calm = 0;                 // Drop → sofort volle Energie
    else {
      const target = quiet ? 1 : 0;
      const tau = target > a.calm ? 1.5 : 0.25;
      a.calm += (target - a.calm) * (1 - Math.exp(-dt / tau));
    }
    return a;
  }

  // Kick/Snare ausgeben: Hüllkurven, Zähler, BPM
  beatOut(dt, now, s, beat, snare) {
    const a = this.out;
    const beatTau = Math.max(0.03, (s.beatDecay || 160) / 1000);
    if (beat) {
      const iv = now - this.lastBeat;
      if (iv > 150 && iv < 1500) {
        this.intervals.push(iv);
        if (this.intervals.length > 12) this.intervals.shift();
      }
      this.lastBeat = now;
      a.beat = true;
      a.beatCount++;
      a.beatEnv = 1;
    } else {
      a.beatEnv *= Math.exp(-dt / beatTau);
    }
    if (snare) {
      this.lastSnare = now;
      a.snare = true;
      a.snareCount++;
      a.snareEnv = 1;
    } else {
      a.snareEnv *= Math.exp(-dt / (beatTau * 0.8));
    }
    if (now - this.lastBeat > 3000) this.intervals.length = 0;
    if (this.intervals.length >= 4) {
      const sorted = [...this.intervals].sort((x, y) => x - y);
      let bpm = 60000 / sorted[sorted.length >> 1];
      // Halb-/Doppel-Tempo in den Genre-Bereich falten
      const [lo, hi] = this.bpmRange;
      while (bpm < lo && bpm * 2 <= hi * 1.05) bpm *= 2;
      while (bpm > hi * 1.05 && bpm / 2 >= lo * 0.95) bpm /= 2;
      a.bpm = Math.round(bpm);
    } else {
      a.bpm = 0;
    }
  }

  // Slave ohne eigenes Audiosignal: Pegel, Break und BPM kommen fertig vom Master, Kicks über dessen Zähler
  external(dt, now, s, e) {
    const a = this.out;
    const lim = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
    // Pakete kommen ~50× pro Sekunde: kurz nachglätten, damit 60 FPS keine Treppen zeigen
    const f = 1 - Math.exp(-dt / 0.02);
    a.bass += (lim(e.bass) - a.bass) * f;
    a.mid += (lim(e.mid) - a.mid) * f;
    a.high += (lim(e.high) - a.high) * f;
    a.level = (a.bass + a.mid + a.high) / 3;
    a.calm = s.breakDetect ? lim(e.calm) : 0;
    this.synth *= Math.exp(-dt / 0.18);
    this.beatOut(dt, now, s, !!e.beat, !!e.snare);
    if (e.bpm > 0) a.bpm = Math.round(e.bpm);
    return a;
  }

  // n logarithmische Bänder 0..1 (für Equalizer)
  getBands(n) {
    let out = this.bandOut.get(n);
    if (!out) { out = new Float32Array(n); this.bandOut.set(n, out); }
    const fMin = 30, fMax = Math.min(16000, this.sampleRate / 2);
    if (this.state !== 'ok') {
      for (let i = 0; i < n; i++) {
        const x = i / Math.max(1, n - 1);
        out[i] = this.synth * (1 - x * 0.8) * (0.7 + 0.3 * Math.sin(i * 1.7 + performance.now() / 120)) +
                 this.out.mid * 0.5 * Math.exp(-Math.pow((x - 0.5) * 4, 2));
      }
      return out;
    }
    const range = 36;
    let maxDb = -140;
    const dbs = new Array(n);
    for (let i = 0; i < n; i++) {
      const f0 = fMin * Math.pow(fMax / fMin, i / n);
      const f1 = fMin * Math.pow(fMax / fMin, (i + 1) / n);
      const fc = Math.sqrt(f0 * f1);
      const db = 10 * Math.log10(this.bandPower(f0, f1) + 1e-14) + 3 * Math.log2(fc / 1000); // Pink-Tilt
      dbs[i] = db;
      if (db > maxDb) maxDb = db;
    }
    let ceil = -10;
    if (this.autoGain) {
      this.peakDb.spec = Math.max(-50, maxDb, this.peakDb.spec - 4 * this.dt);
      ceil = this.peakDb.spec;
    }
    for (let i = 0; i < n; i++) {
      let v = (dbs[i] + this.gainDb - (ceil - range)) / range;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      out[i] = Math.pow(v, 1.5);
    }
    return out;
  }

  // n Wellenform-Punkte -1..1 (getriggert, geglättet)
  getWave(n) {
    let out = this.waveOut.get(n);
    if (!out) { out = new Float32Array(n); this.waveOut.set(n, out); }
    if (this.state !== 'ok') {
      const t = performance.now() / 1000;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        out[i] = (this.synth * 0.8 + this.out.mid * 0.2) * Math.sin(x * Math.PI * 6 + t * 3) * Math.sin(x * Math.PI);
      }
      return out;
    }
    const w = this.wave;
    const half = w.length >> 1;
    let start = 0;
    for (let i = 1; i < half; i++) {
      if (w[i - 1] < 0 && w[i] >= 0) { start = i; break; }
    }
    let peak = 0;
    const step = half / n;
    for (let i = 0; i < n; i++) {
      const a = start + Math.floor(i * step), b = start + Math.floor((i + 1) * step);
      let sum = 0;
      for (let j = a; j < b; j++) sum += w[j];
      const v = sum / Math.max(1, b - a);
      out[i] = v;
      const av = Math.abs(v);
      if (av > peak) peak = av;
    }
    const gainLin = Math.pow(10, this.gainDb / 20);
    let scale;
    if (this.autoGain) {
      this.wavePeak = Math.max(peak, this.wavePeak * Math.exp(-this.dt / 3), 0.01);
      scale = (0.9 / this.wavePeak) * gainLin;
    } else {
      scale = 2.5 * gainLin;
    }
    for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, out[i] * scale));
    return out;
  }
}

window.AudioEngine = AudioEngine;
