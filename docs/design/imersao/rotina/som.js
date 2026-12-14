/* Sons feitos por código. Só toca o que a ficha escolhida poderia ouvir: parede, porta e distância abafam. */
(function () {
  'use strict';
  const C = window.Contas;
  let ctx = null, saida = null, chiado = null;
  const Som = { ligado: true, volume: 0.5 };

  function acordar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    saida = ctx.createGain(); saida.gain.value = Som.ligado ? Som.volume : 0;
    const aperta = ctx.createDynamicsCompressor(); aperta.threshold.value = -14;
    saida.connect(aperta); aperta.connect(ctx.destination);
    chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = chiado.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  Som.definir = (sim) => { Som.ligado = sim; if (sim) acordar(); if (saida) saida.gain.setTargetAtTime(sim ? Som.volume : 0, ctx.currentTime, 0.03); };
  addEventListener('pointerdown', () => { if (Som.ligado) acordar(); }, { capture: true });
  addEventListener('keydown', () => { if (Som.ligado) acordar(); }, { capture: true });

  const envelope = (alvo, v, t, ataque, queda) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + queda); g.connect(alvo); return g; };
  function tom(alvo, f0, f1, v, t, ataque, queda, forma) { const o = ctx.createOscillator(); o.type = forma || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + ataque + queda); o.connect(envelope(alvo, v, t, ataque, queda)); o.start(t); o.stop(t + ataque + queda + 0.05); }
  function ruido(alvo, f, q, v, t, ataque, queda, tipo) { const s = ctx.createBufferSource(); s.buffer = chiado; s.loop = true; const b = ctx.createBiquadFilter(); b.type = tipo || 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(envelope(alvo, v, t, ataque, queda)); s.start(t, Math.random()); s.stop(t + ataque + queda + 0.05); }

  const FAZ = {
    porta: (a, t) => { ruido(a, 420, 3, 0.16, t, 0.02, 0.16); tom(a, 130, 80, 0.2, t + 0.09, 0.005, 0.12); },
    batida: (a, t) => { for (const d of [0, 0.2]) { tom(a, 120, 55, 0.55, t + d, 0.004, 0.16); ruido(a, 500, 1, 0.16, t + d, 0.003, 0.07); } },
    pedra: (a, t) => { for (const [d, v] of [[0, 0.3], [0.13, 0.15], [0.22, 0.07]]) ruido(a, 1700, 5, v, t + d, 0.002, 0.05); },
    tiro: (a, t) => { ruido(a, 900, 0.4, 0.9, t, 0.002, 0.32, 'lowpass'); tom(a, 150, 40, 0.7, t, 0.002, 0.28); ruido(a, 300, 0.6, 0.22, t + 0.1, 0.05, 0.9, 'lowpass'); },
    estouro: (a, t) => { ruido(a, 700, 0.5, 0.6, t, 0.002, 0.24, 'lowpass'); tom(a, 100, 40, 0.6, t, 0.002, 0.25); },
    grito: (a, t) => { for (const f of [1, 1.5, 2.02]) tom(a, 230 * f, 190 * f, 0.1 / f, t, 0.03, 0.3, 'sawtooth'); },
    hm: (a, t) => { tom(a, 150, 185, 0.09, t, 0.05, 0.2, 'triangle'); },
    sino: (a, t) => { for (let i = 0; i < 6; i++) for (const [f, v] of [[440, 0.24], [554, 0.1], [880, 0.12], [1320, 0.05]]) tom(a, f, f * 0.998, v, t + i * 0.75, 0.004, 1.1); },
    passo: (a, t) => { ruido(a, 260, 1.2, 0.07, t, 0.004, 0.06); },
  };

  const ultimo = {};
  /** Toca na tela do jogador `j`. Devolve o volume (0 = ele não ouviria). */
  Som.tocar = (m, e, j) => {
    const agora = performance.now();
    if (agora - (ultimo[e.qual] || 0) < 90) return 0;
    const s = window.Vida.salaEm(m, e.x, e.y);
    if (s && s.secreta && !e.deixado && m.cfg.som.secreta && s !== window.Vida.salaEm(m, j.x, j.y)) return 0;
    if (window.Vida.cenaDe(e.y) !== j.cena) return 0;
    const alc = e.alc || 10, o = C.onda(m.mapa, e.x, e.y, alc, m.cfg.som), k = o.d[C.casa(j.x, j.y)];
    if (k >= alc) return 0;
    const v = Math.pow(1 - k / alc, 1.3);
    if (!ctx || ctx.state !== 'running' || !Som.ligado || !FAZ[e.qual]) return v;
    ultimo[e.qual] = agora;
    const g = ctx.createGain(); g.gain.value = v;
    const pan = ctx.createStereoPanner(); pan.pan.value = Math.max(-0.8, Math.min(0.8, Math.cos(C.ladoDoSom(o, j.x, j.y, e.x, e.y)) * Math.min(1, k / 4)));
    g.connect(pan); pan.connect(saida);
    FAZ[e.qual](g, ctx.currentTime + 0.01);
    setTimeout(() => { g.disconnect(); pan.disconnect(); }, 7000);
    return v;
  };
  window.Som = Som;
})();
