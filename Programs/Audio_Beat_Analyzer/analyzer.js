(function (root) {
  "use strict";

  var TARGET_RATE = 22050;
  var MAX_ANALYZE_SECONDS = 180;
  var FRAME_SIZE = 1024;
  var HOP = 256;
  var FRAME_OFFSET = (FRAME_SIZE / 2) / TARGET_RATE;
  var MIN_BPM = 80;
  var MAX_BPM = 210;

  function createFFT(n) {
    var levels = Math.round(Math.log2(n));
    var cos = new Float64Array(n / 2);
    var sin = new Float64Array(n / 2);
    for (var i = 0; i < n / 2; i++) {
      cos[i] = Math.cos((2 * Math.PI * i) / n);
      sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
    var rev = new Uint16Array(n);
    for (var j = 0; j < n; j++) {
      var x = j;
      var r = 0;
      for (var k = 0; k < levels; k++) {
        r = (r << 1) | (x & 1);
        x >>= 1;
      }
      rev[j] = r;
    }
    return function (re, im) {
      for (var a = 0; a < n; a++) {
        var b = rev[a];
        if (b > a) {
          var tr = re[a];
          re[a] = re[b];
          re[b] = tr;
          var ti = im[a];
          im[a] = im[b];
          im[b] = ti;
        }
      }
      for (var size = 2; size <= n; size <<= 1) {
        var half = size >> 1;
        var step = n / size;
        for (var start = 0; start < n; start += size) {
          for (var p = 0, q = 0; p < half; p++, q += step) {
            var i1 = start + p;
            var i2 = i1 + half;
            var c = cos[q];
            var s = sin[q];
            var tre = re[i2] * c + im[i2] * s;
            var tim = im[i2] * c - re[i2] * s;
            re[i2] = re[i1] - tre;
            im[i2] = im[i1] - tim;
            re[i1] += tre;
            im[i1] += tim;
          }
        }
      }
    };
  }

  function buildMono(buffer, maxSeconds, targetRate) {
    var sr = buffer.sampleRate;
    var ch0 = buffer.getChannelData(0);
    var ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
    var ratio = sr / targetRate;
    var n = Math.min(ch0.length, Math.floor(maxSeconds * targetRate));
    var out = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var a = Math.floor(i * ratio);
      var b = Math.min(ch0.length, Math.max(a + 1, Math.floor((i + 1) * ratio)));
      var s = 0;
      for (var j = a; j < b; j++) s += ch0[j] + (ch1 ? ch1[j] : 0);
      out[i] = s / ((b - a) * (ch1 ? 2 : 1));
    }
    return out;
  }

  function computeFlux(mono) {
    var n = mono.length;
    var frameRate = TARGET_RATE / HOP;
    var frames = Math.floor((n - FRAME_SIZE) / HOP) + 1;
    if (frames < 16) return null;
    var hann = new Float32Array(FRAME_SIZE);
    for (var i = 0; i < FRAME_SIZE; i++) {
      hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME_SIZE - 1));
    }
    var fft = createFFT(FRAME_SIZE);
    var re = new Float64Array(FRAME_SIZE);
    var im = new Float64Array(FRAME_SIZE);
    var prev = new Float32Array(FRAME_SIZE / 2);
    var flux = new Float32Array(frames);
    for (var f = 0; f < frames; f++) {
      var off = f * HOP;
      for (var s = 0; s < FRAME_SIZE; s++) {
        re[s] = mono[off + s] * hann[s];
        im[s] = 0;
      }
      fft(re, im);
      var sum = 0;
      for (var k = 1; k < FRAME_SIZE / 2; k++) {
        var mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
        var d = mag - prev[k];
        var hz = (k * TARGET_RATE) / FRAME_SIZE;
        if (d > 0) sum += d / (1 + hz / 250);
        prev[k] = mag;
      }
      flux[f] = sum;
    }
    var prefix = new Float64Array(frames + 1);
    for (var p = 0; p < frames; p++) prefix[p + 1] = prefix[p] + flux[p];
    var half = Math.max(2, Math.round(frameRate * 0.4));
    var odf = new Float32Array(frames);
    for (var t = 0; t < frames; t++) {
      var a = Math.max(0, t - half);
      var b = Math.min(frames, t + half + 1);
      var mean = (prefix[b] - prefix[a]) / (b - a);
      var v = flux[t] - mean;
      odf[t] = v > 0 ? v : 0;
    }
    return { odf: odf, frameRate: frameRate };
  }

  function sampleMean(seq, phase, period) {
    var frames = seq.length;
    var sum = 0;
    var count = 0;
    for (var pos = phase; pos < frames - 1; pos += period) {
      var i = Math.floor(pos);
      var frac = pos - i;
      sum += seq[i] * (1 - frac) + seq[i + 1] * frac;
      count++;
    }
    return count ? sum / count : 0;
  }

  function fftMagnitudes(odf) {
    var size = 1;
    while (size < odf.length) size <<= 1;
    var re = new Float64Array(size);
    var im = new Float64Array(size);
    var last = Math.max(1, odf.length - 1);
    for (var i = 0; i < odf.length; i++) {
      re[i] = odf[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / last));
    }
    for (var a = 1, j = 0; a < size; a++) {
      var bit = size >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (a < j) {
        var tr = re[a];
        re[a] = re[j];
        re[j] = tr;
        var ti = im[a];
        im[a] = im[j];
        im[j] = ti;
      }
    }
    for (var len = 2; len <= size; len <<= 1) {
      var ang = (-2 * Math.PI) / len;
      var wr = Math.cos(ang);
      var wi = Math.sin(ang);
      for (var start = 0; start < size; start += len) {
        var cr = 1;
        var ci = 0;
        var half = len >> 1;
        for (var k = 0; k < half; k++) {
          var i1 = start + k;
          var i2 = i1 + half;
          var xr = re[i2] * cr - im[i2] * ci;
          var xi = re[i2] * ci + im[i2] * cr;
          re[i2] = re[i1] - xr;
          im[i2] = im[i1] - xi;
          re[i1] += xr;
          im[i1] += xi;
          var ncr = cr * wr - ci * wi;
          ci = cr * wi + ci * wr;
          cr = ncr;
        }
      }
    }
    var mag = new Float64Array(size >> 1);
    for (var m = 0; m < mag.length; m++) mag[m] = Math.sqrt(re[m] * re[m] + im[m] * im[m]);
    return { mag: mag, size: size };
  }

  function spectrumAt(spectrum, frameRate, hz) {
    var bin = (hz / frameRate) * spectrum.size;
    var i = Math.floor(bin);
    if (i < 0 || i + 1 >= spectrum.mag.length) return 0;
    var f = bin - i;
    return spectrum.mag[i] * (1 - f) + spectrum.mag[i + 1] * f;
  }

  function buildMaxEnvelope(odf, ref, radius) {
    var n = odf.length;
    var out = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var a = Math.max(0, i - radius);
      var b = Math.min(n - 1, i + radius);
      var peak = 0;
      for (var j = a; j <= b; j++) if (odf[j] > peak) peak = odf[j];
      var v = peak / ref;
      out[i] = v > 1 ? 1 : v;
    }
    return out;
  }

  function beatOccupancy(env, frameRate, bpm, steps) {
    var frames = env.length;
    var period = (60 / bpm) * frameRate;
    if (!isFinite(period) || period <= 2 || period > frames / 2) return 0;
    var phaseSteps = steps || 32;
    var best = 0;
    for (var s = 0; s < phaseSteps; s++) {
      var phase = (s / phaseSteps) * period;
      var sum = 0;
      var count = 0;
      for (var pos = phase; pos < frames - 1; pos += period) {
        var i = Math.floor(pos);
        var f = pos - i;
        sum += env[i] * (1 - f) + env[i + 1] * f;
        count++;
      }
      var v = count ? sum / count : 0;
      if (v > best) best = v;
    }
    return best;
  }

  function combStrength(odf, frameRate, bpm, steps) {
    var frames = odf.length;
    var period = (60 / bpm) * frameRate;
    if (!isFinite(period) || period <= 2 || period > frames / 2) return 0;
    var steps = steps || 64;
    var best = 0;
    for (var s = 0; s < steps; s++) {
      var phase = (s / steps) * period;
      var sum = 0;
      var count = 0;
      for (var pos = phase; pos < frames - 1; pos += period) {
        var i = Math.floor(pos);
        var f = pos - i;
        sum += odf[i] * (1 - f) + odf[i + 1] * f;
        count++;
      }
      var v = count ? sum / count : 0;
      if (v > best) best = v;
    }
    return best;
  }

  function estimateTempo(odf, frameRate) {
    var frames = odf.length;
    if (frames < 32) return null;
    var spectrum = fftMagnitudes(odf);
    var vals = [];
    for (var i = 0; i < frames; i++) if (odf[i] > 0) vals.push(odf[i]);
    if (vals.length < 8) return null;
    vals.sort(function (a, b) { return a - b; });
    var ref = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.9))];
    if (!(ref > 1e-6)) return null;
    var weights = [1, 0.5, 0.25, 0.125];
    var wsum = 1.875;
    var sigma = 1;
    var occPow = 0.45;
    var maxEnv = buildMaxEnvelope(odf, ref, 3);
    function score(bpm) {
      var f = bpm / 60;
      var s = 0;
      for (var h = 0; h < weights.length; h++) {
        var hz = f * (h + 1);
        if (hz >= frameRate / 2) break;
        s += weights[h] * spectrumAt(spectrum, frameRate, hz);
      }
      s /= wsum;
      var occ = beatOccupancy(maxEnv, frameRate, bpm, 32);
      var prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / sigma, 2));
      return s * Math.pow(occ, occPow) * prior;
    }
    var grid = [];
    for (var b = MIN_BPM; b <= MAX_BPM; b += 0.25) grid.push(b);
    var scores = [];
    for (var gi = 0; gi < grid.length; gi++) scores.push(score(grid[gi]));
    var cands = [];
    for (var ci = 0; ci < grid.length; ci++) {
      var left = ci > 0 ? scores[ci - 1] : -Infinity;
      var right = ci < scores.length - 1 ? scores[ci + 1] : -Infinity;
      if (scores[ci] >= left && scores[ci] >= right) cands.push({ bpm: grid[ci], score: scores[ci] });
    }
    cands.sort(function (a, b) { return b.score - a.score; });
    function refine(start) {
      var lo = Math.max(MIN_BPM, start - 0.4);
      var hi = Math.min(MAX_BPM, start + 0.4);
      var stages = [[lo, hi, 0.02, 64], [0, 0, 0.002, 128], [0, 0, 0.0004, 256]];
      var best = start;
      var bestVal = -Infinity;
      var range = [lo, hi];
      for (var si = 0; si < stages.length; si++) {
        var a = range[0];
        var z = range[1];
        var step = stages[si][2];
        var phaseSteps = stages[si][3];
        var localBest = -Infinity;
        var localBpm = best;
        var count = Math.round((z - a) / step);
        for (var q = 0; q <= count; q++) {
          var v = a + q * step;
          if (v < MIN_BPM || v > MAX_BPM) continue;
          var val = combStrength(odf, frameRate, v, phaseSteps);
          if (val > localBest) {
            localBest = val;
            localBpm = v;
          }
        }
        best = localBpm;
        bestVal = localBest;
        range = [Math.max(MIN_BPM, best - step * 2), Math.min(MAX_BPM, best + step * 2)];
      }
      var e = 0.0002;
      var y0 = combStrength(odf, frameRate, best - e, 256);
      var y1 = combStrength(odf, frameRate, best, 256);
      var y2 = combStrength(odf, frameRate, best + e, 256);
      var den = y0 - 2 * y1 + y2;
      if (den < 0) {
        var shift = 0.5 * (y0 - y2) / den;
        if (shift > -1 && shift < 1) best += shift * e;
      }
      return { bpm: Math.max(MIN_BPM, Math.min(MAX_BPM, best)), value: y1 };
    }
    var bestRefined = null;
    var top = cands.slice(0, 3);
    for (var ti = 0; ti < top.length; ti++) {
      var ref1 = refine(top[ti].bpm);
      ref1.score = score(ref1.bpm);
      if (!bestRefined || ref1.score > bestRefined.score) bestRefined = ref1;
    }
    var bestBpm = bestRefined ? bestRefined.bpm : grid[0];
    var lag = (60 / bestBpm) * frameRate;
    var ac = 0;
    if (lag >= 1 && lag < frames - 2) {
      var s1 = 0;
      var s2 = 0;
      var s3 = 0;
      var upto = frames - Math.ceil(lag) - 1;
      for (var q = 0; q < upto; q++) {
        var pos = q + lag;
        var jq = Math.floor(pos);
        var fq = pos - jq;
        var y = odf[jq] * (1 - fq) + odf[jq + 1] * fq;
        var x = odf[q];
        s1 += x * y;
        s2 += x * x;
        s3 += y * y;
      }
      ac = Math.max(0, s1 / (Math.sqrt(s2 * s3) + 1e-12));
    }
    if (!isFinite(bestBpm) || bestBpm <= 0) return null;
    return {
      bpm: Math.round(bestBpm * 100) / 100,
      confidence: Math.max(0, Math.min(1, ac))
    };
  }

  function wrapOffset(sec, period) {
    if (!isFinite(sec) || !isFinite(period) || period <= 0) return 0;
    var t = sec % period;
    if (t < 0) t += period;
    return t;
  }

  function estimateOffset(odf, frameRate, frameOffset, bpm) {
    if (!odf || !odf.length) return null;
    var frames = odf.length;
    var periodFrames = (60 / bpm) * frameRate;
    if (!isFinite(periodFrames) || periodFrames <= 1) return null;
    var steps = 256;
    var bestPhase = 0;
    var bestAvg = -Infinity;
    for (var s = 0; s < steps; s++) {
      var phase = (s / steps) * periodFrames;
      var sum = 0;
      var count = 0;
      for (var pos = phase; pos < frames - 1; pos += periodFrames) {
        var idx = Math.floor(pos);
        var frac = pos - idx;
        sum += odf[idx] * (1 - frac) + odf[idx + 1] * frac;
        count++;
      }
      var avg = count ? sum / count : 0;
      if (avg > bestAvg) {
        bestAvg = avg;
        bestPhase = phase;
      }
    }
    var periodSec = 60 / bpm;
    return {
      offset: wrapOffset(bestPhase / frameRate + frameOffset, periodSec),
      strength: Math.max(0, bestAvg)
    };
  }

  function analyze(buffer) {
    var mono = buildMono(buffer, MAX_ANALYZE_SECONDS, TARGET_RATE);
    var flux = computeFlux(mono);
    if (!flux) return { ok: false, reason: "音频太短，无法分析节拍。" };
    var tempo = estimateTempo(flux.odf, flux.frameRate);
    if (!tempo) return { ok: false, reason: "未能从音频中检测到稳定节拍。" };
    var phase = estimateOffset(flux.odf, flux.frameRate, FRAME_OFFSET, tempo.bpm);
    return {
      ok: true,
      bpm: tempo.bpm,
      confidence: tempo.confidence,
      offset: phase ? phase.offset : 0,
      flux: flux.odf,
      frameRate: flux.frameRate,
      frameOffset: FRAME_OFFSET
    };
  }

  root.RSBeatAnalyzer = {
    analyze: analyze,
    estimateOffset: estimateOffset,
    computeFlux: computeFlux,
    buildMono: buildMono,
    wrapOffset: wrapOffset
  };
})(typeof window !== "undefined" ? window : globalThis);
