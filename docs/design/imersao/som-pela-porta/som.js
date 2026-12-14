/*
 * O alto-falante. Só conhece o pacote que chegou: não lê mapa, sala nem configuração do mestre.
 * Cada som passa por: som -> filtro (abafado) -> volume -> lado -> saída.
 */
(function () {
  'use strict';
  const Som = { ligado: true, volume: 0.7, pronto: false };
  let ctx = null, saida = null, aperta = null, fim = null, prova = null, ultimaPorta = 0, portaAte = 0;
  const feitos = new Map(), canais = new Map();

  /** A trava da saída: deixa passar igual até 0,6 e dobra devagar até 0,89. No volume máximo nada estala. */
  function trava() {
    const FOLGA = 8, JOELHO = 0.6, TETO = 0.89, n = 8193, curva = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * FOLGA, a = Math.abs(x); curva[i] = Math.sign(x) * (a <= JOELHO ? a : JOELHO + (TETO - JOELHO) * Math.tanh((a - JOELHO) / (TETO - JOELHO))); }
    const entra = ctx.createGain(), dobra = ctx.createWaveShaper(); entra.gain.value = 1 / FOLGA; dobra.curve = curva; entra.connect(dobra); return { entra, dobra };
  }
  /** O navegador só deixa tocar depois de um clique ou tecla. */
  Som.acordar = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new AudioContext();
    saida = ctx.createGain(); saida.gain.value = Som.ligado ? Som.volume * Som.volume * 3.2 : 0;
    aperta = ctx.createDynamicsCompressor(); aperta.threshold.value = -9; aperta.ratio.value = 8; aperta.attack.value = 0.004; aperta.release.value = 0.2;
    fim = ctx.createAnalyser(); fim.fftSize = 2048;
    const t = trava(); saida.connect(aperta); aperta.connect(t.entra); t.dobra.connect(fim); fim.connect(ctx.destination);
    Som.pronto = true;
    document.dispatchEvent(new Event('som-acordou'));
  };
  const cheio = () => (Som.ligado ? Som.volume * Som.volume * 3.2 : 0);
  const acertar = () => { if (saida) saida.gain.setTargetAtTime(cheio() * (prova ? 0.2 : 1), ctx.currentTime, 0.05); };
  Som.definir = (ligado, volume) => { Som.ligado = ligado; Som.volume = volume; acertar(); };
  const pegar = (id) => { if (!feitos.has(id)) feitos.set(id, window.Sons.fazer(id).then((b) => { feitos.set(id, b); return b; })); const b = feitos.get(id); return b instanceof AudioBuffer ? b : null; };
  /** Um de cada vez, para a página não engasgar. */
  Som.preparar = async (ids) => { for (const id of ids) { pegar(id); await feitos.get(id); await new Promise((r) => setTimeout(r, 30)); } };

  function soltar(c, seg) {
    const t = ctx.currentTime, { fonte, g } = c.voz; c.voz = null;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, seg / 4);
    fonte.stop(t + seg * 1.5); fonte.onended = () => { fonte.disconnect(); g.disconnect(); };
  }
  /** A música da cena sai e volta devagar; o resto é rápido. */
  function fechar(chave, c) { const seg = chave === 'musica' ? 1.4 : 0.35; if (c.voz) soltar(c, seg); canais.delete(chave); setTimeout(() => { c.f.disconnect(); c.v.disconnect(); c.p.disconnect(); }, seg * 1500 + 300); }

  function comecar(c, item, b) {
    const t = ctx.currentTime, fonte = ctx.createBufferSource(), g = ctx.createGain(), atras = Math.max(0, item.desde);
    if (!item.loop && atras > b.duration - 0.05) { c.vez = item.vez; return; }
    fonte.buffer = b; fonte.loop = item.loop; fonte.connect(g); g.connect(c.f);
    const sobe = atras > 0.15 ? (item.chave === 'musica' ? 1.2 : 0.25) : 0.012;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + sobe);
    fonte.start(t, atras % b.duration);
    c.voz = { fonte, g }; c.som = item.som; c.vez = item.vez;
    fonte.onended = () => { fonte.disconnect(); g.disconnect(); if (c.voz && c.voz.fonte === fonte) c.voz = null; };
  }

  /** Aplica o que chegou. O que não veio no pacote cala e é desligado. */
  Som.aplicar = (pacote) => {
    if (!ctx || ctx.state !== 'running') return;
    const itens = [pacote.musica, ...pacote.efeitos, ...pacote.salas, pacote.mao].filter(Boolean), t = ctx.currentTime;
    const vieram = new Set(itens.map((i) => i.chave));
    for (const [chave, c] of [...canais]) if (!vieram.has(chave)) fechar(chave, c);
    for (const item of itens) {
      const b = pegar(window.Sons.doCodigo(item.som).id); if (!b) continue;
      let c = canais.get(item.chave);
      if (!c) {
        c = { f: ctx.createBiquadFilter(), v: ctx.createGain(), p: ctx.createStereoPanner(), voz: null, som: null, vez: -1, fundo: item.fundo, trocou: -9 };
        c.f.type = 'lowpass'; c.f.Q.value = 0.3; c.f.frequency.value = item.corte; c.v.gain.value = item.volume;
        c.f.connect(c.v); c.v.connect(c.p); c.p.connect(saida); canais.set(item.chave, c);
      }
      c.f.frequency.setTargetAtTime(item.corte, t, 0.07);
      // Passar para o fundo (ou voltar para a frente) é devagar; porta e passo da ficha respondem na hora.
      if (c.fundo !== item.fundo) { c.fundo = item.fundo; c.trocou = t; }
      c.v.gain.setTargetAtTime(item.volume, t, item.chave === 'musica' ? 0.28 : t - c.trocou < 1.2 ? 0.32 : 0.07);
      c.p.pan.setTargetAtTime(item.lado === null || item.lado === undefined ? 0 : Math.sin((item.lado * Math.PI) / 4) * 0.65, t, 0.12);
      if (c.vez !== item.vez || c.som !== item.som) { if (c.voz) soltar(c, 0.3); comecar(c, item, b); }
    }
    if (pacote.porta && pacote.porta.vez !== ultimaPorta) { ultimaPorta = pacote.porta.vez; ranger(pacote.porta); }
  };
  Som.portas = 0;
  /** O que sai desta caixa de som agora, lido da própria caixa. `motivo` = por que não sai nada. */
  Som.agora = () => {
    const motivo = !Som.ligado ? 'este computador está calado' : !Som.volume ? 'o volume deste computador está no zero' : !ctx || ctx.state !== 'running' ? 'clique na página para ligar o som' : '';
    if (motivo) return { motivo, itens: [], porta: false, prova: null };
    return { motivo, itens: [...canais].filter(([, c]) => c.voz).map(([chave, c]) => ({ chave, som: c.som })), porta: ctx.currentTime < portaAte, prova: prova && prova.id };
  };

  /** O mestre ouve um som da biblioteca só no computador dele. Clicar de novo para. */
  Som.provar = async (id, aoMudar) => {
    const antes = prova && prova.id; if (prova) { const p = prova; prova = null; p.g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); p.fonte.stop(ctx.currentTime + 0.25); p.aoMudar(); }
    if (antes !== id && ctx) {
      pegar(id); const b = await feitos.get(id), g = ctx.createGain(), fonte = ctx.createBufferSource(), eu = { id, g, fonte, aoMudar }, seg = Math.min(8, b.duration), t = ctx.currentTime;
      fonte.buffer = b; fonte.connect(g); g.connect(aperta); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(Math.max(cheio(), 0.3), t + 0.02); g.gain.setTargetAtTime(0, t + seg - 0.4, 0.1);
      prova = eu; fonte.start(); fonte.stop(t + seg); fonte.onended = () => { g.disconnect(); if (prova === eu) { prova = null; acertar(); aoMudar(); } };
    }
    acertar(); aoMudar();
  };
  Som.provando = () => prova && prova.id;

  /** A porta no mapa já tem som no programa: o trinco e a dobradiça, ou o baque. Aqui ela passa pelo mesmo abafado e pelo mesmo lado dos outros. */
  function ranger({ abre, volume, corte, lado }) {
    Som.portas += 1; portaAte = ctx.currentTime + (abre ? 0.5 : 0.35);
    const t = ctx.currentTime + 0.01, para = ctx.createGain(), f0 = ctx.createBiquadFilter(), p0 = ctx.createStereoPanner(); para.gain.value = volume * 0.9; f0.type = 'lowpass'; f0.Q.value = 0.3; f0.frequency.value = corte; p0.pan.value = lado === null ? 0 : Math.sin((lado * Math.PI) / 4) * 0.65; para.connect(f0); f0.connect(p0); p0.connect(saida);
    const env = (v, q, cai) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(v, q + 0.004); g.gain.setTargetAtTime(0, q + 0.004, cai / 3); g.connect(para); return g; };
    const tom = (f0, f1, v, q, cai, forma) => { const o = ctx.createOscillator(); o.type = forma || 'sine'; o.frequency.setValueAtTime(f0, q); o.frequency.exponentialRampToValueAtTime(f1, q + cai); o.connect(env(v, q, cai)); o.start(q); o.stop(q + cai * 2); };
    if (abre) { tom(1900, 1500, 0.1, t, 0.03); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 1.8; f.connect(env(0.9, t + 0.04, 0.3)); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.35); o.connect(f); o.start(t); o.stop(t + 0.7); }
    else { tom(120, 55, 0.7, t, 0.2); tom(380, 300, 0.4, t, 0.07); tom(2100, 1900, 0.08, t + 0.05, 0.03); }
    setTimeout(() => p0.disconnect(), 1500);
  }

  /** Quanto está saindo agora, de verdade (0 a 1): para a prova, não para a tela. */
  Som.medir = () => { if (!fim) return 0; const d = new Float32Array(fim.fftSize); fim.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length); };
  Som.canais = () => [...canais.keys()];
  for (const tipo of ['pointerup', 'keydown']) addEventListener(tipo, () => { if (Som.ligado) Som.acordar(); }, { capture: true, passive: true });
  window.Som = Som;
})();
