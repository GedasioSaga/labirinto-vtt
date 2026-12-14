/*
 * A biblioteca de mentira: os mesmos campos da de verdade (nome, parte, categoria, repetir, favorito, tecla).
 * Cada som é feito por código na hora, no próprio navegador. Nenhum arquivo é baixado.
 */
(function () {
  'use strict';
  const TAXA = 32000, TAU = Math.PI * 2;

  function sorteio(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hz = (nota) => 440 * Math.pow(2, (nota - 69) / 12);

  /** As ferramentas de um som: tudo toca em `k.para`, a partir de `t`. */
  function bancada(c, rnd) {
    const branco = (seg) => { const b = c.createBuffer(1, Math.round(seg * TAXA), TAXA), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return b; };
    const k = { c, rnd, para: c.destination };
    const curto = branco(1.5);
    k.ganho = (v, alvo) => { const g = c.createGain(); g.gain.value = v; g.connect(alvo || k.para); return g; };
    k.filtro = (tipo, f, q, alvo) => { const b = c.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; b.connect(alvo || k.para); return b; };
    k.envelope = (v, t, sobe, fica, cai, alvo) => { const g = c.createGain(); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + sobe); g.gain.setValueAtTime(v, t + sobe + fica); g.gain.setTargetAtTime(0, t + sobe + fica, cai / 4); g.connect(alvo || k.para); return g; };
    k.tom = (f0, f1, v, t, sobe, cai, forma, alvo, fica) => { const o = c.createOscillator(), fim = t + sobe + (fica || 0) + cai * 1.6; o.type = forma || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sobe + cai * 0.6); o.connect(k.envelope(v, t, sobe, fica || 0, cai, alvo)); o.start(t); o.stop(fim); return o; };
    k.chiado = (tipo, f, q, v, t, sobe, cai, alvo) => { const s = c.createBufferSource(); s.buffer = curto; s.loop = true; s.connect(k.filtro(tipo, f, q, k.envelope(v, t, sobe, 0, cai, alvo))); s.start(t, rnd() * 1.2); s.stop(t + sobe + cai * 1.6); };
    /** Chiado contínuo que emenda certinho no fim do laço. */
    k.sopro = (seg, alvo) => { const s = c.createBufferSource(); s.buffer = branco(seg); s.loop = true; s.connect(alvo); s.start(0); return s; };
    /** Balanço lento com período que cabe no laço: emenda sem salto. */
    k.balanco = (param, centro, quanto, periodo, fase) => { const o = c.createOscillator(), g = c.createGain(); param.value = centro; o.frequency.value = 1 / periodo; g.gain.value = quanto; const atraso = c.createDelay(periodo + 0.01); atraso.delayTime.value = (fase || 0) * periodo; o.connect(atraso); atraso.connect(g); g.connect(param); o.start(0); };
    k.eco = (seg, molhado, seco, grave) => {
      const n = Math.round(seg * TAXA), b = c.createBuffer(2, n, TAXA);
      for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); let y = 0; for (let i = 0; i < n; i++) { const a = (rnd() * 2 - 1) * Math.pow(1 - i / n, 2.6); y += (a - y) * (grave || 0.35); d[i] = y; } }
      const r = c.createConvolver(); r.buffer = b;
      const entra = c.createGain(); entra.connect(k.ganho(seco)); entra.connect(r); r.connect(k.ganho(molhado)); return entra;
    };
    /** Corda dedilhada (Karplus-Strong). */
    k.corda = (nota, v, t, seg, brilho, alvo) => {
      const n = Math.round(seg * TAXA), b = c.createBuffer(1, n, TAXA), d = b.getChannelData(0), per = TAXA / hz(nota), N = Math.floor(per - 0.5), linha = new Float32Array(N);
      let y = 0; for (let i = 0; i < N; i++) { y += (rnd() * 2 - 1 - y) * brilho; linha[i] = y; }
      const fr = per - 0.5 - N, ap = (1 - fr) / (1 + fr); let i = 0, ult = 0, xa = 0, ya = 0;
      for (let s = 0; s < n; s++) { const x = linha[i], m = (x + ult) * 0.4982; ult = x; const s1 = ap * m + xa - ap * ya; xa = m; ya = s1; linha[i] = s1; d[s] = x * Math.min(1, s / 40) * Math.min(1, (n - s) / 1600); i = i + 1 < N ? i + 1 : 0; }
      const f = c.createBufferSource(); f.buffer = b; f.connect(k.ganho(v, alvo)); f.start(t);
    };
    return k;
  }

  // ------------------------------------------------------------------ as receitas. `t` é o começo da volta.
  const FAZ = {
    fundo(k) {
      const r = k.eco(3.4, 0.5, 0.6, 0.16), fe = k.filtro('lowpass', 620, 0.4, r); k.balanco(fe.frequency, 620, 240, 16, 0.2);
      const ac = [[38, 45, 50, 53, 57], [34, 41, 50, 53, 58], [31, 43, 50, 55, 58], [33, 45, 50, 52, 57]];
      const sino = [[3, 74, 0.5], [5.4, 81, 0.3], [11.6, 77, 0.42], [13.8, 72, 0.3], [19.2, 74, 0.45], [21.4, 70, 0.32], [27, 69, 0.46], [29.4, 76, 0.26]];
      const ar = k.filtro('bandpass', 480, 0.7, k.ganho(0.05, r)); k.balanco(ar.frequency, 480, 190, 32, 0.4); k.sopro(32, ar);
      return (t) => {
        ac.forEach((notas, i) => notas.forEach((n, q) => { for (const d of [-0.05, 0.06]) k.tom(hz(n + d), hz(n + d), 0.075 / (1 + q * 0.16), t + i * 8, 2.6, 4.6, q < 2 ? 'triangle' : 'sawtooth', q < 2 ? r : fe, 4.6); }));
        for (const [q, n, v] of sino) { k.tom(hz(n), hz(n), v * 0.16, t + q, 0.012, 3.2, 'sine', r); k.tom(hz(n) * 2.76, hz(n) * 2.76, v * 0.022, t + q, 0.004, 1.1, 'sine', r); }
      };
    },
    viola(k) {
      const r = k.eco(1.1, 0.22, 0.85, 0.4);
      const ac = [[50, 57, 62, 65], [46, 53, 58, 65], [41, 53, 57, 65], [48, 55, 60, 64]], cima = [[69, 67], [65, 62], [69, 72], [67, 64]], ordem = [0, 2, 1, 3, 2, 1, 3, 2], p = 0.3125;
      return (t) => {
        for (let b = 0; b < 8; b++) { const a = ac[b >> 1]; for (let i = 0; i < 8; i++) { const q = t + (b * 8 + i) * p + (k.rnd() - 0.5) * 0.012; k.corda(a[ordem[i]], i === 0 ? 0.62 : 0.32 + k.rnd() * 0.1, q, i === 0 ? 2.4 : 1.5, i === 0 ? 0.35 : 0.5, r); if ((i === 0 || i === 5) && b % 2) k.corda(cima[b >> 1][i ? 1 : 0], 0.5, q, 1.9, 0.62, r); } }
      };
    },
    canto(k) {
      const r = k.eco(3.2, 0.6, 0.5, 0.22), boca = k.ganho(1, r), vogais = [[420, 5, 1], [820, 7, 0.5], [2500, 9, 0.1]].map(([f, q, v]) => k.filtro('bandpass', f, q, k.ganho(v * 2.4, boca)));
      const juntos = k.ganho(1, vogais[0]); juntos.connect(vogais[1]); juntos.connect(vogais[2]);
      const m = [50, 53, 55, 57, 55, 53, 52, 50];
      return (t) => m.forEach((n, i) => { for (const [d, v] of [[0, 0.16], [0.08, 0.12], [-12.06, 0.18], [-7, i % 2 ? 0.08 : 0.1]]) k.tom(hz(n + d), hz(n + d), v, t + i * 3 + k.rnd() * 0.05, 0.5, 1, 'sawtooth', juntos, 2.1); });
    },
    caixinha(k) {
      const r = k.eco(1.4, 0.3, 0.8, 0.5), m = [74, 77, 81, 86, 84, 81, 77, 81, 82, 79, 74, 79, 81, 77, 76, 73, 74, 77, 81, 86, 89, 86, 84, 81, 82, 86, 82, 79, 77, 76, 74, 0];
      return (t) => m.forEach((n, i) => { if (!n) return; const q = t + i * 0.5; for (const [x, v, c] of [[1, 0.3, 1.5], [3.01, 0.09, 0.5], [6.2, 0.04, 0.16]]) k.tom(hz(n) * x, hz(n) * x, v, q, 0.003, c, 'sine', r); k.chiado('bandpass', 4200, 3, 0.02, q, 0.001, 0.02, r); });
    },
    bigorna(k) {
      const r = k.eco(0.9, 0.16, 0.9, 0.5), fogo = k.filtro('lowpass', 420, 0.5, k.ganho(0.16)); k.sopro(7.2, fogo);
      const bate = [[0, 1], [0.5, 0.42], [0.95, 0.36], [1.7, 1], [2.2, 0.42], [2.65, 0.36], [3.4, 1], [4.6, 0.9], [5.1, 0.4], [5.55, 0.32]];
      return (t) => {
        for (const [q, v] of bate) {
          const s = t + q, a = 1 + (k.rnd() - 0.5) * 0.02;
          k.chiado('bandpass', 2600, 0.8, 0.5 * v, s, 0.001, 0.03, r); k.tom(190, 88, 0.75 * v, s, 0.002, 0.17, 'sine', r); k.tom(340, 250, 0.4 * v, s, 0.002, 0.12, 'triangle', r);
          for (const [f, p, c] of [[612, 0.3, 0.7], [1385, 0.26, 0.9], [2230, 0.2, 0.75], [3310, 0.14, 0.5], [4760, 0.08, 0.3]]) k.tom(f * a, f * a, p * v, s, 0.001, c * (0.6 + v * 0.5), 'sine', r);
        }
        k.chiado('lowpass', 900, 0.6, 0.18, t + 6.1, 0.45, 0.5, r);
      };
    },
    vapor(k) {
      const r = k.eco(0.8, 0.2, 0.9, 0.3); for (const [f, v] of [[55, 0.1], [110, 0.12], [165, 0.05], [220, 0.035]]) { const o = k.c.createOscillator(); o.frequency.value = f; o.type = f === 110 ? 'triangle' : 'sine'; o.connect(k.ganho(v, r)); o.start(0); }
      return (t) => { for (let i = 0; i < 8; i++) { const s = t + i * 0.6, f = i % 2 === 0; k.chiado('bandpass', f ? 760 : 1150, 0.7, f ? 0.62 : 0.36, s, 0.03, 0.26, r); k.tom(f ? 96 : 78, 52, f ? 0.6 : 0.36, s, 0.006, 0.2, 'sine', r); if (i % 4 === 3) { k.tom(1240, 1240, 0.07, s + 0.3, 0.001, 0.2, 'sine', r); k.tom(1890, 1890, 0.05, s + 0.3, 0.001, 0.14, 'sine', r); } } };
    },
    goteira(k) {
      const r = k.eco(2.4, 0.75, 0.75, 0.6);
      return (t) => { for (const [q, f, v] of [[0.02, 620, 1], [0.42, 780, 0.35], [1.25, 560, 0.8]]) { k.tom(f, f * 2.1, 0.6 * v, t + q, 0.004, 0.12, 'sine', r); k.tom(f * 2.4, f * 3.4, 0.14 * v, t + q + 0.012, 0.002, 0.05, 'sine', r); k.chiado('highpass', 3000, 0.7, 0.07 * v, t + q, 0.001, 0.012, r); } };
    },
    vento(k) {
      const a = k.filtro('bandpass', 420, 1.6, k.ganho(0.9)), g = k.ganho(1, a), b = k.filtro('bandpass', 900, 9, k.ganho(0.7)), h = k.ganho(1, b);
      k.balanco(a.frequency, 430, 190, 8, 0.1); k.balanco(g.gain, 0.6, 0.38, 16, 0.55); k.balanco(b.frequency, 820, 260, 16 / 3, 0.3); k.balanco(h.gain, 0.4, 0.36, 8, 0.7); k.sopro(16, g); k.sopro(16, h);
      return () => {};
    },
    coracao(k) {
      const r = k.eco(0.9, 0.25, 0.9, 0.12);
      return (t) => { for (let i = 0; i < 4; i++) for (const [q, v] of [[0.02, 1], [0.32, 0.62]]) { const s = t + i + q; k.tom(92, 50, 0.8 * v, s, 0.012, 0.2, 'sine', r); k.tom(176, 104, 0.4 * v, s, 0.008, 0.14, 'triangle', r); k.chiado('lowpass', 300, 0.6, 0.7 * v, s, 0.008, 0.09, r); } };
    },
    fogueira(k) {
      const f = k.filtro('lowpass', 360, 0.4, k.ganho(0.62)), g = k.ganho(1, f); k.balanco(g.gain, 0.8, 0.2, 10 / 3, 0); k.sopro(10, g); k.sopro(10, k.filtro('bandpass', 1500, 0.5, k.ganho(0.05)));
      const estalos = Array.from({ length: 84 }, () => [k.rnd() * 9.9, 1300 + k.rnd() * 3400, Math.pow(k.rnd(), 2.4), 0.004 + k.rnd() * 0.02]);
      return (t) => { for (const [q, h, v, c] of estalos) k.chiado('bandpass', h, 1.6, 0.12 + v * 1.1, t + q, 0.0008, c, k.para); };
    },
    pedra(k) {
      const r = k.eco(2, 0.4, 0.8, 0.3); let q = 0.02, passo = 0.36, v = 1; const l = []; for (let i = 0; i < 11; i++) { l.push([q, v]); q += passo; passo *= 0.82; v *= 0.8; }
      return (t) => { for (const [s, a] of l) { k.tom(150 + k.rnd() * 50, 70, 0.6 * a, t + s, 0.003, 0.12, 'sine', r); k.chiado('bandpass', 500 + k.rnd() * 700, 0.9, 0.7 * a, t + s, 0.002, 0.07, r); } };
    },
    sino(k) {
      const r = k.eco(2.6, 0.3, 0.85, 0.5);
      return (t) => { for (const [x, v, c] of [[0.5, 0.2, 5], [1, 0.36, 4.2], [1.19, 0.2, 3.2], [1.5, 0.13, 2.6], [2, 0.26, 2.4], [2.74, 0.14, 1.5], [3.01, 0.1, 1.2], [4.1, 0.07, 0.7]]) k.tom(233 * x, 233 * x, v, t + 0.01, 0.003, c, 'sine', r); k.chiado('bandpass', 1800, 1, 0.3, t + 0.01, 0.001, 0.03, r); };
    },
  };

  // ------------------------------------------------------------------ a lista, como na página Sons
  const LISTA = [
    { id: 'fundo', nome: 'Fundo da mina', parte: 'musicas', categoria: 'Ambiente', dur: 32, loop: true, favorito: true, canais: 2, alvo: 0.085, texto: 'Música ao longe' },
    { id: 'canto', nome: 'Canto antigo', parte: 'musicas', categoria: 'Ambiente', dur: 24, loop: true, canais: 2, alvo: 0.1, texto: 'Vozes cantando' },
    { id: 'viola', nome: 'Viola', parte: 'musicas', categoria: 'Taverna', dur: 20, loop: true, favorito: true, canais: 1, alvo: 0.12, texto: 'Uma viola' },
    { id: 'caixinha', nome: 'Caixinha de música', parte: 'musicas', categoria: 'Taverna', dur: 16, loop: true, canais: 1, alvo: 0.1, texto: 'Uma caixinha de música' },
    { id: 'bigorna', nome: 'Marteladas', parte: 'efeitos', categoria: 'Oficina', dur: 7.2, loop: true, favorito: true, canais: 1, alvo: 0.12, texto: 'Marteladas' },
    { id: 'vapor', nome: 'Máquina a vapor', parte: 'efeitos', categoria: 'Oficina', dur: 4.8, loop: true, canais: 1, alvo: 0.12, texto: 'Uma máquina bufando' },
    { id: 'fogueira', nome: 'Fogueira', parte: 'efeitos', categoria: 'Natureza', dur: 10, loop: true, canais: 1, alvo: 0.09, texto: 'Fogo estalando' },
    { id: 'goteira', nome: 'Goteira', parte: 'efeitos', categoria: 'Natureza', dur: 3.6, loop: false, canais: 1, alvo: 0.1, texto: 'Água pingando' },
    { id: 'vento', nome: 'Vento no túnel', parte: 'efeitos', categoria: 'Natureza', dur: 16, loop: true, canais: 1, alvo: 0.09, texto: 'Vento' },
    { id: 'pedra', nome: 'Pedra rolando', parte: 'efeitos', categoria: 'Natureza', dur: 3.4, loop: false, canais: 1, alvo: 0.12, texto: 'Uma pedra rolando' },
    { id: 'coracao', nome: 'Coração batendo', parte: 'efeitos', categoria: 'Suspense', dur: 4, loop: true, canais: 1, alvo: 0.16, texto: 'Um coração batendo' },
    { id: 'sino', nome: 'Sino de alarme', parte: 'efeitos', categoria: 'Suspense', dur: 5.5, loop: false, atalho: 1, canais: 1, alvo: 0.13, texto: 'Um sino' },
  ];

  /** Faz o som. O que repete é gravado duas vezes e fica a segunda volta: o fim emenda no começo sem estalo. */
  async function fazer(id) {
    const s = LISTA.find((q) => q.id === id), voltas = s.loop ? 2 : 1;
    const c = new OfflineAudioContext(s.canais, Math.round(s.dur * TAXA) * voltas, TAXA), volta = FAZ[id](bancada(c, sorteio(id.length * 977 + id.charCodeAt(0) * 31)));
    for (let i = 0; i < voltas; i++) volta(i * s.dur);
    const tudo = await c.startRendering(), n = Math.round(s.dur * TAXA), b = new AudioBuffer({ length: n, numberOfChannels: s.canais, sampleRate: TAXA });
    let pico = 0, soma = 0, conta = 0; const jan = Math.round(TAXA * 0.05), maior = [];
    for (let q = 0; q < s.canais; q++) b.copyToChannel(tudo.getChannelData(q).subarray(s.loop ? n : 0), q);
    const d = b.getChannelData(0);
    for (let i = 0; i + jan <= n; i += jan) { let e = 0; for (let k = i; k < i + jan; k++) e += d[k] * d[k]; maior.push(e / jan); }
    const teto = Math.max(...maior); for (const e of maior) if (e > teto * 0.001) { soma += e; conta++; }
    for (let q = 0; q < s.canais; q++) { const w = b.getChannelData(q); for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(w[i])); }
    const k = Math.min(s.alvo / Math.sqrt(soma / Math.max(1, conta)), 0.9 / pico);
    for (let q = 0; q < s.canais; q++) { const w = b.getChannelData(q); for (let i = 0; i < n; i++) w[i] *= k; if (!s.loop) for (let i = 0; i < 1600; i++) w[n - 1 - i] *= i / 1600; }
    return b;
  }

  // O nome do som não viaja: cada um ganha um código sorteado ao abrir a página. Quem lê o pacote não descobre o que é.
  const CODIGO = new Map();
  for (const s of LISTA) { let c; do c = 's' + Math.floor(Math.random() * 36 ** 5).toString(36).padStart(5, '0'); while ([...CODIGO.values()].includes(c)); CODIGO.set(s.id, c); }
  const doCodigo = (c) => LISTA.find((s) => CODIGO.get(s.id) === c);

  window.Sons = { LISTA, fazer, sorteio, um: (id) => LISTA.find((s) => s.id === id), codigo: (id) => CODIGO.get(id), doCodigo };
})();
