/*
 * O som, todo por código: cada som é uma lista de camadas (tom ou chiado, com filtro e envelope).
 * A mesma receita toca na página e grava o arquivo de prova.
 */
(function () {
  'use strict';

  const C = window.Contas;
  const { limitar } = C;
  /** Volume da página em 70 % deixa o pico do estouro pouco abaixo do teto. */
  const GANHO = 1.25;

  const tom = (forma, hzIni, hzFim, duracao, pico, extra) => Object.assign({ fonte: 'osc', forma, hzIni, hzFim, duracao, pico, inicio: 0, ataque: 0.002, sustentar: 0 }, extra);
  const chiado = (tipo, hzIni, hzFim, duracao, pico, extra) => Object.assign({ fonte: 'ruido', filtro: { tipo, hzIni, hzFim, q: 0.8 }, duracao, pico, inicio: 0, ataque: 0.002, sustentar: 0 }, extra);

  /** O estouro de um cano. `g` = tamanho: maior é mais grave e mais comprido. */
  const estouro = (g, f) => [
    chiado('highpass', 2200, 900, 0.05, 0.42 * f),
    chiado('lowpass', 1900 / g, 130 / g, 0.42 * g, 0.95 * f),
    tom('sine', 128 / g, 34 / Math.sqrt(g), 0.4 * g, 0.95 * f),
    tom('triangle', 210 / g, 70 / g, 0.16 * g, 0.35 * f),
    chiado('lowpass', 420 / g, 90 / g, 1.25 * g, 0.24 * f, { ataque: 0.05, inicio: 0.04 }),
  ];
  /** Onde a bala cai: o baque, a terra subindo e as pedras voltando para o chão. */
  const queda = (g, f) => [
    chiado('lowpass', 1300 / g, 100 / g, 0.5 * g, 0.9 * f),
    tom('sine', 92 / g, 30 / Math.sqrt(g), 0.5 * g, 0.95 * f),
    chiado('bandpass', 700 / g, 320 / g, 0.5 * g, 0.3 * f, { inicio: 0.05, ataque: 0.04 }),
    ...[0.16, 0.24, 0.29, 0.37, 0.46, 0.52, 0.63, 0.78].map((t, i) => chiado('bandpass', 1500 + ((i * 617) % 1500), 900, 0.05, 0.1 * f * (1 - i * 0.08), { inicio: t * Math.sqrt(g) })),
  ];

  const SONS = {
    muralha: estouro(1, 1), morteiro: estouro(0.85, 0.8).concat([tom('sine', 310, 150, 0.12, 0.3)]), gigante: estouro(1.9, 1.15), orgao: estouro(0.62, 0.5), antiaereo: estouro(0.42, 0.42),
    cai: queda(1, 0.9), caiGrande: queda(1.8, 1.15), caiMiudo: [chiado('lowpass', 1800, 400, 0.14, 0.32), tom('sine', 240, 90, 0.1, 0.22)],
    jato: [chiado('bandpass', 420, 620, 1.35, 0.55, { ataque: 0.12, sustentar: 0.85 }), chiado('lowpass', 260, 180, 1.5, 0.6, { ataque: 0.08, sustentar: 0.9 }), chiado('highpass', 3400, 2600, 1.2, 0.07, { ataque: 0.1, sustentar: 0.8 }), chiado('lowpass', 900, 90, 0.3, 0.5)],
    assobio: [tom('sine', 1380, 520, 0.95, 0.085, { ataque: 0.35, sustentar: 0.5 }), chiado('bandpass', 1700, 700, 0.95, 0.035, { ataque: 0.4, sustentar: 0.5 })],
    dente: [chiado('bandpass', 2300, 1700, 0.022, 0.3), tom('triangle', 340, 240, 0.02, 0.12)],
    denteGrosso: [chiado('bandpass', 1200, 800, 0.035, 0.36), tom('triangle', 170, 110, 0.04, 0.24)],
    assenta: [tom('triangle', 190, 92, 0.13, 0.46), chiado('bandpass', 950, 600, 0.06, 0.4), tom('sine', 640, 610, 0.18, 0.06)],
    fechou: [tom('sine', 880, 880, 0.06, 0.12), tom('sine', 1320, 1320, 0.09, 0.12, { inicio: 0.06 })],
    gatilho: [chiado('bandpass', 1900, 1200, 0.03, 0.42), tom('square', 130, 80, 0.03, 0.12)],
    recusa: [tom('triangle', 170, 130, 0.09, 0.22), tom('triangle', 140, 104, 0.11, 0.22, { inicio: 0.1 })],
    pronto: [chiado('bandpass', 800, 500, 0.06, 0.4), tom('triangle', 240, 130, 0.14, 0.34), tom('sine', 720, 700, 0.22, 0.08, { inicio: 0.05 }), chiado('bandpass', 1500, 1100, 0.03, 0.3, { inicio: 0.09 })],
    longeNoEscuro: [chiado('lowpass', 260, 70, 0.7, 0.75, { ataque: 0.02 }), tom('sine', 66, 34, 0.55, 0.8)],
    quebra: [chiado('lowpass', 2400, 260, 0.5, 0.5), ...[0.05, 0.12, 0.17, 0.26, 0.33, 0.41, 0.55, 0.7].map((t, i) => chiado('bandpass', 700 + ((i * 431) % 1100), 420, 0.08, 0.26 * (1 - i * 0.09), { inicio: t }))],
    aviso: [tom('triangle', 392, 392, 0.12, 0.3), tom('triangle', 311, 311, 0.2, 0.3, { inicio: 0.15 })],
    cai_gente: [tom('triangle', 220, 98, 0.26, 0.24), chiado('lowpass', 600, 180, 0.18, 0.3, { inicio: 0.06 })],
  };

  const chiados = new WeakMap();
  function ruidoDe(ctx) {
    let b = chiados.get(ctx);
    if (!b) { b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0); const r = C.sorteio(99); for (let i = 0; i < d.length; i += 1) d[i] = r() * 2 - 1; chiados.set(ctx, b); }
    return b;
  }

  function camada(ctx, destino, p, quando, op, n) {
    const t0 = quando + p.inicio; const fim = t0 + p.duracao; const g = ctx.createGain(); const vol = p.pico * op.vol;
    let fonte;
    if (p.fonte === 'osc') { fonte = ctx.createOscillator(); fonte.type = p.forma; fonte.frequency.setValueAtTime(p.hzIni * op.afina, t0); fonte.frequency.exponentialRampToValueAtTime(Math.max(20, p.hzFim * op.afina), fim); fonte.connect(g); } else {
      fonte = ctx.createBufferSource(); fonte.buffer = ruidoDe(ctx); fonte.loop = true;
      const f = ctx.createBiquadFilter(); f.type = p.filtro.tipo; f.Q.value = p.filtro.q; f.frequency.setValueAtTime(p.filtro.hzIni * op.afina, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, p.filtro.hzFim * op.afina), fim);
      fonte.connect(f); f.connect(g);
    }
    // começa e acaba em silêncio: sem estalo na emenda
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + p.ataque);
    if (p.sustentar > 0) g.gain.setValueAtTime(Math.max(0.0002, vol), t0 + p.ataque + (p.duracao - p.ataque) * p.sustentar);
    g.gain.exponentialRampToValueAtTime(0.0001, fim); g.gain.setValueAtTime(0, fim + 0.001);
    g.connect(destino);
    if (p.fonte === 'osc') fonte.start(t0); else fonte.start(t0, (n * 0.37) % 1.6);
    fonte.stop(fim + 0.02);
  }

  /** Um som na hora marcada. `longe` em casas: mais longe, mais baixo e mais abafado. */
  function agendar(ctx, destino, nome, quando, opcoes) {
    const op = Object.assign({ vol: 1, longe: 0, lado: 0, afina: 1 }, opcoes);
    const corta = ctx.createBiquadFilter(); corta.type = 'lowpass'; corta.frequency.value = limitar(16000 / (1 + op.longe * 0.28), 700, 16000);
    const pan = ctx.createStereoPanner(); pan.pan.value = limitar(op.lado, -0.8, 0.8);
    const g = ctx.createGain(); g.gain.value = op.vol / (1 + op.longe / 20);
    corta.connect(g); g.connect(pan); pan.connect(destino);
    SONS[nome].forEach((p, i) => camada(ctx, corta, p, quando, { vol: 1, afina: op.afina }, i + nome.length));
  }

  /** A saída: aperta os picos e segura o teto, para o estouro encher sem estalar. */
  function mesa(ctx, volume) {
    const entra = ctx.createGain(); entra.gain.value = 1.1;
    const aperta = ctx.createDynamicsCompressor(); aperta.threshold.value = -16; aperta.ratio.value = 5; aperta.attack.value = 0.003; aperta.release.value = 0.18; aperta.knee.value = 10;
    const teto = ctx.createWaveShaper(); const curva = new Float32Array(2049); for (let i = 0; i < 2049; i += 1) { const x = (i / 1024 - 1) * 1.6; curva[i] = Math.tanh(x) * 0.86; } teto.curve = curva;
    const sai = ctx.createGain(); sai.gain.value = volume * GANHO;
    entra.connect(aperta); aperta.connect(teto); teto.connect(sai); sai.connect(ctx.destination);
    return { entra, sai };
  }

  /** As horas em que cada dente da mira passa, tiradas da própria curva do giro: som e desenho andam juntos. */
  function dentesDoGiro(dura) {
    const horas = []; let antes = Math.floor(C.entrada(0, dura).giro / 24);
    for (let t = 0.004; t <= dura; t += 0.004) { const k = Math.floor(C.entrada(t, dura).giro / 24); if (k !== antes) { if (!horas.length || t - horas[horas.length - 1] > 0.028) horas.push(t); antes = k; } }
    return horas;
  }

  /* ---------------------------------------------------------------- ao vivo */

  let ctx = null; let saida = null; let volume = 0.7; let ligado = true; let vozes = 0; let desde = 0;
  /** Abrir a placa de som custa uns 200 ms: acontece com a página ainda abrindo, e não no primeiro clique. */
  function preparar() {
    if (ctx) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); saida = mesa(ctx, ligado ? volume : 0); ruidoDe(ctx);
  }
  function acordar() { preparar(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function ajustar(v, sim) { volume = v; ligado = sim; if (ctx) saida.sai.gain.setTargetAtTime(sim ? v * GANHO : 0, ctx.currentTime, 0.02); }
  function tocar(nome, op, atraso) {
    if (!ctx || !ligado || ctx.state !== 'running') return;
    const agora = ctx.currentTime;
    if (agora - desde > 0.1) { desde = agora; vozes = 0; }
    vozes += 1; if (vozes > 9) return;
    agendar(ctx, saida.entra, nome, agora + 0.005 + (atraso || 0), op);
  }

  /**
   * O que uma tela ouve de um evento. `ouvido` = onde está quem ouve; `meu` = o canhão é de quem está nesta tela.
   */
  function evento(m, e, ouvido, meu, toca) {
    // sem lugar, o som vem do escuro: sempre da mesma distância e do meio, para não apontar de onde
    const longe = !ouvido ? 6 : e.x !== undefined ? C.dist(ouvido.x, ouvido.y, e.x, e.y) : 14;
    const lado = ouvido && e.x !== undefined ? (e.x - ouvido.x) / 16 : 0;
    const op = { longe, lado };
    const cfg = e.canhao ? m.canhoes.find((c) => c.id === e.canhao).cfg : null;
    const grosso = cfg && cfg.forma === 'arco' && cfg.area > 3;
    switch (e.tipo) {
      case 'pegou': if (meu) { if (!m.calmo) for (const h of dentesDoGiro(cfg.mao.entrada)) toca(grosso ? 'denteGrosso' : 'dente', { vol: 0.5 + 0.4 * (h / cfg.mao.entrada) }, h); else toca('assenta', {}, 0); } break;
      case 'assentou': if (meu) toca('assenta', { afina: grosso ? 0.66 : 1 }, 0); break;
      case 'fechou': if (meu) toca('fechou', { afina: grosso ? 0.75 : 1 }, 0); break;
      case 'grudou': if (meu) toca('fechou', { afina: 1.25, vol: 0.7 }, 0); break;
      case 'clicou': if (meu) toca('gatilho', {}, 0); break;
      case 'recusa': if (meu) toca('recusa', {}, 0); break;
      case 'pronto': if (meu) toca('pronto', { afina: grosso ? 0.7 : 1 }, 0); break;
      case 'tiro': case 'tiroNoEscuro':
        if (e.modelo === 'orgao') for (let i = 0; i < 5; i += 1) toca('orgao', { longe, lado, vol: 0.8, afina: 1 + ((i * 7) % 5) * 0.05 }, i * 0.062);
        else if (e.modelo === 'antiaereo') for (let i = 0; i < 3; i += 1) toca('antiaereo', { longe, lado }, i * 0.1);
        else toca(e.modelo, op, 0);
        if ((e.modelo === 'morteiro' || e.modelo === 'gigante') && e.tipo === 'tiro' && !m.batalha) toca('assobio', { vol: e.modelo === 'gigante' ? 1.3 : 1, afina: e.modelo === 'gigante' ? 0.72 : 1 }, Math.max(0, e.voo - 0.95));
        break;
      case 'impacto': if (e.miuda) { if (e.parede || e.pegou) toca('caiMiudo', { longe, lado, vol: 0.5 }, 0); } else toca(e.modelo === 'antiaereo' ? 'caiMiudo' : e.r > 3 ? 'caiGrande' : 'cai', op, 0); break;
      case 'baqueNoEscuro': toca('longeNoEscuro', { lado, vol: e.modelo === 'gigante' ? 1.2 : e.modelo === 'antiaereo' || e.modelo === 'orgao' ? 0.45 : 0.85 }, 0); break;
      case 'quebrou': toca('quebra', op, 0.02); break;
      case 'caiu': toca('cai_gente', op, 0.05); break;
      default:
    }
  }

  window.Som = { preparar, acordar, ajustar, tocar, evento, agendar, mesa, dentesDoGiro, SONS, estado: () => ({ ligado, volume, tocando: ctx ? ctx.state : 'parado' }) };
})();
