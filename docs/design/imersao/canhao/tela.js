/*
 * A página: duas telas do mesmo mundo, o mouse, o teclado e o relógio.
 * A tela da jogadora só recebe a lista do que a ficha dela percebe; a do mestre recebe tudo.
 */
(function () {
  'use strict';

  const M = window.Modelos; const C = window.Contas; const R = window.Regras; const D = window.Desenho; const E = window.Efeitos; const Mira = window.Mira; const Som = window.Som; const Painel = window.Painel;
  const { limitar, dist } = C;
  const $ = (id) => document.getElementById(id);
  const pediuCalma = window.matchMedia('(prefers-reduced-motion: reduce)');

  const S = { situacao: 'vista', vista: 'jogadora', painel: true, batalha: false, calmo: pediuCalma.matches, sel: 'grupo', semente: 1, parado: false };
  let m = null; let robo = null; let chaoDia = null; let chaoNoite = null; let contou = null; let ativa = null; let avisouDe = 0;

  const novaTela = (nome, quem) => ({ nome, quem, V: D.novaVista($('mapa-' + nome)), ef: null, rato: null, cursor: null, trava: null, dentro: -1, els: { pegar: $('pegar-' + nome), vez: $('vez-' + nome), barra: $('barra-' + nome), guia: $('guia-' + nome) }, chave: {} });
  const T = { jogadora: novaTela('jogadora', 'lara'), mestre: novaTela('mestre', 'mestre') };
  const lara = () => R.ficha(m, 'lara');
  /** O canhão que a pessoa desta tela tem na mão. O que atira sozinho não é do mestre. */
  const naMao = (t) => m.canhoes.find((c) => c.quem === t.quem && !c.sozinho) || null;

  const painel = Painel.criar($('painel'), () => ({ m, sel: S.sel }), (tipo, v) => {
    if (tipo === 'sel') { S.sel = v; painel.montar(); }
    if (tipo === 'modelo' && S.sel === 'grupo') { T.jogadora.trava = null; T.mestre.trava = null; }
    for (const t of Object.values(T)) t.chave = {};
  });

  /* ---------------------------------------------------------------- começar */

  function comecar(situacao) {
    S.situacao = situacao; S.semente += 1;
    m = R.criarMundo({ situacao, semente: S.semente, calmo: S.calmo, batalha: S.batalha });
    robo = window.Sozinho.criar(S.semente);
    S.sel = M.SITUACOES[situacao].sozinho ? 'inimigo' : 'grupo';
    contou = null; avisouDe = 0;
    for (const t of Object.values(T)) { t.ef = E.novos(t.nome === 'mestre'); t.rato = null; t.cursor = null; t.trava = null; t.V.pronta = false; t.dentro = -1; t.chave = {}; t.V.canvas.classList.remove('mirando'); }
    for (const b of $('situacoes').children) b.setAttribute('aria-pressed', String(b.dataset.s === situacao));
    $('contou').hidden = true;
    desenharCarta(); painel.montar();
  }

  /* ---------------------------------------------------------------- a câmera */

  function caixaDoAlcance(c) {
    const cfg = c.cfg; const meia = Math.min(180, cfg.abertura / 2) * C.GRAU; const b = { x0: c.x - 1.6, x1: c.x + 1.6, y0: c.y - 1.6, y1: c.y + 1.6 };
    const l = c.quem === 'lara' ? lara() : null; if (l) { b.x0 = Math.min(b.x0, l.x - 0.6); b.y0 = Math.min(b.y0, l.y - 0.6); b.y1 = Math.max(b.y1, l.y + 0.9); }
    for (let i = 0; i <= 24; i += 1) { const a = c.frente - meia + (meia * 2 * i) / 24; const x = c.x + Math.cos(a) * cfg.max; const y = c.y + Math.sin(a) * cfg.max; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
    return { x0: Math.max(0, b.x0 - 0.7), x1: Math.min(M.MAPA.w, b.x1 + 0.9), y0: Math.max(0, b.y0 - 0.7), y1: Math.min(M.MAPA.h, b.y1 + 0.9) };
  }
  /** Daqui para a direita tem gente: a carta do mestre pode cobrir o mar e a muralha, nunca o grupo. */
  const POSTO_DO_GRUPO = 3.4;
  /** Parada, a vista mostra o lugar. Com o canhão na mão, abre até caber o alcance inteiro. */
  function alvoDaCamera(t) {
    const V = t.V; const c = naMao(t);
    V.livre = { l: 0, r: 0, t: m.batalha ? 46 : 0, b: c ? 62 : 0 };
    if (t.nome === 'mestre') {
      // a sobra da largura fica à esquerda, no mar: é onde entra a carta do tiro
      const b = { x0: 1.4, x1: 25.7, y0: 0.4, y1: 19.7 }; const z = (V.h - V.livre.t) / (b.y1 - b.y0);
      const carta = $('carta').hidden ? 0 : larguraDaCarta + 16 - (POSTO_DO_GRUPO - b.x0) * z;
      V.livre.b = 0; V.livre.l = limitar(Math.max(carta, V.w - (b.x1 - b.x0) * z), 0, 320);
      return D.enquadrar(V, b, 60);
    }
    if (c) return D.enquadrar(V, caixaDoAlcance(c), 46);
    const b = S.situacao === 'inimigo' ? { x0: 5.5, x1: 25.4, y0: 7, y1: 19.6 } : { x0: 2.2, x1: 17.4, y0: 6.6, y1: 17.8 }; const l = lara();
    const dx = Math.max(0, l.x - b.x1 + 4) + Math.min(0, l.x - b.x0 - 1.4); const dy = Math.max(0, l.y - b.y1 + 2.5) + Math.min(0, l.y - b.y0 - 5.3);
    return D.enquadrar(V, { x0: b.x0 + dx, x1: b.x1 + dx, y0: b.y0 + dy, y1: b.y1 + dy }, 46);
  }

  /* ---------------------------------------------------------------- mirar e atirar */

  function mirar(t, dt) {
    const c = naMao(t);
    t.V.canvas.classList.toggle('mirando', c !== null && t.rato !== null);
    if (!c || !c.mira) { t.trava = null; t.cursor = null; return; }
    const d = direcao();
    if (ativa === t && (d.x || d.y)) {
      t.rato = null; t.trava = null;
      const q = t.cursor || { x: c.mira.x, y: c.mira.y }; const v = Math.max(5, c.cfg.max * 0.45);
      q.x += d.x * v * dt; q.y += d.y * v * dt;
      const r = Math.hypot(q.x - c.x, q.y - c.y); const teto = c.cfg.max + 1; if (r > teto) { q.x = c.x + ((q.x - c.x) * teto) / r; q.y = c.y + ((q.y - c.y) * teto) / r; }
      t.cursor = q;
    }
    const onde = t.trava || (t.rato ? { x: t.V.casaX(t.rato.x), y: t.V.casaY(t.rato.y) } : t.cursor);
    if (!onde) return;
    R.apontar(m, c.id, onde.x, onde.y);
    if (t.trava) {
      // O clique marca o lugar; a peça ainda leva o peso dela até lá, e o tiro sai quando ela chega.
      const p = C.prender(c, t.trava.x, t.trava.y);
      const perto = c.cfg.forma === 'leque' ? Math.abs(C.volta(p.ang - c.mira.ang)) < 0.05 : dist(c.mira.x, c.mira.y, c.x + Math.cos(p.ang) * p.d, c.y + Math.sin(p.ang) * p.d) < 0.3;
      if (perto || c.mira.preso || m.t - t.trava.t > 2.5) { t.trava = null; R.atirar(m, c.id); }
    }
  }
  /** Um clique: se dá, marca o lugar; se não dá, diz por quê na hora. */
  function disparar(t) {
    const c = naMao(t);
    if (!c || !c.mira) return;
    const q = t.rato ? { x: t.V.casaX(t.rato.x), y: t.V.casaY(t.rato.y) } : t.cursor || { x: c.mira.x, y: c.mira.y };
    R.apontar(m, c.id, q.x, q.y);
    if (!c.mira.preso) c.mira.fora = t.rato || t.cursor ? C.prender(c, q.x, q.y).fora : null;
    if (R.impede(m, c)) { R.atirar(m, c.id); return; }
    t.trava = { x: q.x, y: q.y, t: m.t };
  }
  function pegar(t, id) {
    const p = R.pegar(m, id, t.quem);
    if (!p.ok) return p;
    t.rato = null; t.cursor = null; t.trava = null; ativa = t; t.V.canvas.focus({ preventScroll: true });
    return p;
  }
  function pegarDoMestre(c) {
    if (c.sozinho) { c.sozinho = false; R.largar(m, c.id); painel.montar(); }
    const outro = naMao(T.mestre); if (outro) R.largar(m, outro.id);
    R.tomar(m, c.id);
    pegar(T.mestre, c.id); painel.mudou();
  }
  function largar(t) { const c = naMao(t); if (c) { R.largar(m, c.id); t.trava = null; } }

  /* ---------------------------------------------------------------- o que chega */

  const mesaDeSom = (nome, op, atraso) => Som.tocar(nome, op, atraso);
  function escoar() {
    const doMestre = m.eventos; const dela = m.daJogadora; m.eventos = []; m.daJogadora = [];
    const l = lara(); const soMestre = S.vista === 'mestre';
    const euUso = (e) => { const c = m.canhoes.find((q) => q.id === e.canhao); return c && !c.sozinho && (e.quem || c.quem) === 'mestre'; };
    for (const e of doMestre) {
      E.receber(T.mestre.ef, m, e, e.x === undefined ? null : { x: e.x + 10, y: e.y }, euUso(e));
      if (soMestre) Som.evento(m, e, null, euUso(e), mesaDeSom); else if (S.vista === 'dois' && euUso(e) && ['pegou', 'assentou', 'fechou', 'grudou', 'recusa', 'pronto'].includes(e.tipo)) Som.evento(m, e, null, true, mesaDeSom);
      if (e.tipo === 'resultado' || e.tipo === 'desfez') desenharCarta();
      if (e.tipo === 'pendente') esperaDoMestre(e.carta);
      if (['tiro', 'pegou', 'largou', 'caiu', 'desfez'].includes(e.tipo)) painel.mudou();
    }
    for (const e of dela) {
      E.receber(T.jogadora.ef, m, e, l, e.quem === 'lara');
      if (e.tipo === 'desfez') dizer(e.negado ? 'O mestre disse que não valeu.' : 'O mestre desfez o tiro.');
      if (e.tipo === 'tomou') dizer('O mestre pegou o canhão.');
      if (!soMestre) { const c = m.canhoes.find((q) => q.id === e.canhao); Som.evento(m, e, l, c && (e.quem || c.quem) === 'lara', mesaDeSom); }
    }
  }

  /** Só conta para a Lara o que ela viu acontecer. */
  function esperaDoMestre(k) {
    if (!k.viu) return;
    dizer((k.aliado.length ? 'Pegou ' + k.linhas.filter((l) => k.aliado.includes(l.nome)).map((l) => R.ficha(m, l.ficha).de.slice(1)).join(' e ') + '. ' : '') + 'O mestre decide se vale.');
  }
  function dizer(texto) { contou = m.t; $('contou').textContent = texto; $('contou').hidden = false; }

  /* ---------------------------------------------------------------- pintar */

  function pintar(t) {
    const V = t.V; const ctx = V.ctx; const dela = t.nome === 'jogadora'; const ef = t.ef;
    const s = m.calmo ? { x: 0, y: 0 } : C.tremorEm(ef.tremores, m.t);
    V.sx = s.x; V.sy = s.y; V.tremor = s;
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); ctx.fillStyle = '#0c0c0e'; ctx.fillRect(0, 0, V.w, V.h);
    ctx.translate(s.x, s.y);
    D.chaoNaVista(ctx, V, m.noite ? chaoNoite : chaoDia, m.noite);
    const conhece = dela ? (p) => R.jogadoraConhece(m, p) : () => true;
    const meu = naMao(t);
    const alcanceDe = () => {
      if (meu) { const u = m.calmo ? 1 : 1 - Math.pow(1 - limitar(meu.mira.t / 0.28, 0, 1), 3); Mira.alcance(ctx, V, m, meu, conhece, { cresce: 0.9 + 0.1 * u, forca: u * (meu.recarga > 0 ? 0.55 + 0.45 * C.suave(limitar(1 - meu.recarga / 0.5, 0, 1)) : 1), calmo: m.calmo }); } else if (!dela) Mira.alcance(ctx, V, m, R.canhao(m, S.sel), conhece, { cresce: 1, forca: 0.5, calmo: true });
    };
    if (!(dela && m.noite)) alcanceDe();
    if (dela) passosNoChao(ctx, V, meu, conhece);
    E.chao(ctx, V, m, ef);
    D.paredes(ctx, V, m, dela);
    const pode = dela ? pegavel(t) : null;
    for (const c of m.canhoes) if (!dela || R.jogadoraVe(m, c.x, c.y)) D.canhao(ctx, V, m, c, { aceso: dela ? pode && pode.c === c : S.sel === c.id && !meu, prontoEm: ef.prontoEm[c.id], naMao: meu === c || (pode !== null && pode.c === c) });
    if (m.noite) D.luar(ctx, V);
    const daVez = m.batalha ? m.batalha.quem : null;
    for (const f of m.fichas) if (f.caido && (!dela || R.jogadoraVe(m, f.x, f.y))) D.ficha(ctx, V, m, f, op(t, f, daVez));
    for (const f of m.fichas) if (!f.caido && (!dela || R.jogadoraVe(m, f.x, f.y))) D.ficha(ctx, V, m, f, op(t, f, daVez));
    if (dela && lara().alvo && !meu) { const a = lara().alvo; Mira.risco(ctx, '#eceae4', 1.6, (k) => k.arc(V.px(a.x), V.py(a.y), 5, 0, Math.PI * 2), 0.8); }
    E.ar(ctx, V, m, ef);
    if (dela) D.escuro(ctx, V, m);
    E.noAlto(ctx, V, m, ef);
    if (dela && m.noite) alcanceDe();
    E.luzes(ctx, V, m, ef);
    for (const q of m.salvas) if ((dela ? q.quem === 'lara' : q.quem === 'mestre') && (!q.saiu || m.t < q.nominal)) Mira.travado(ctx, V, q);
    const mostra = dela ? meu : meu || m.canhoes.find((c) => c.id === S.sel && c.mira);
    if (mostra && mostra.mira) {
      if (t.trava) Mira.travado(ctx, V, t.trava);
      const preso = mostra.mira.preso && R.ficha(m, mostra.mira.preso);
      Mira.mira(ctx, V, m, mostra, conhece, { fechouEm: ef.fechouEm[mostra.id], recusa: ef.recusa[mostra.id], agora: m.t, grudado: preso ? preso.nome : null });
    }
    if (dela) { passosEscritos(ctx, V, meu); E.ondas(ctx, V, m, ef); }
    E.textos(ctx, V, m, ef);
  }
  /**
   * Na vez da Lara, até onde os passos que sobraram ainda levam, andando reto. Só parede que ela conhece corta o
   * desenho: no escuro a mancha sai lisa e não denuncia nada.
   */
  function passosNoChao(ctx, V, meu, conhece) {
    const l = lara(); if (!m.batalha || m.batalha.quem !== 'lara' || meu || l.caido || l.passos < 0.1) return;
    ctx.save(); ctx.beginPath();
    for (let i = 0; i < 120; i += 1) {
      const a = (i / 120) * Math.PI * 2; const x = l.x + Math.cos(a) * l.passos; const y = l.y + Math.sin(a) * l.passos; const p = C.primeiraParede(m.paredes, l.x, l.y, x, y, conhece);
      const q = p || { x, y }; const px = V.px(Math.max(2.2, q.x)); const py = V.py(q.y); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = 'rgba(122,170,232,0.15)'; ctx.fill(); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(12,12,14,0.55)'; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([7, 6]); ctx.strokeStyle = '#9cc2f2'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();
  }
  function passosEscritos(ctx, V, meu) {
    const l = lara(); if (!m.batalha || m.batalha.quem !== 'lara' || meu || l.caido) return;
    const n = Math.round(l.passos * 10) / 10; const y = Math.min(V.py(l.y) + Math.max(l.passos * V.z, 34) + 2, V.h - 16);
    Mira.pilula(ctx, V.px(l.x), y, n < 0.1 ? 'Sem passos nesta vez' : 'Ainda anda ' + n.toLocaleString('pt-BR') + (n === 1 ? ' casa' : ' casas'), '#bcd6f7');
  }
  const op = (t, f, daVez) => ({ minha: t.nome === 'jogadora' && f.id === 'lara', vida: t.nome === 'mestre' || f.lado === 'grupo', daVez: daVez === f.id, baque: t.ef.baque[f.id], clareia: t.ef.clareia[f.id] });

  /* ---------------------------------------------------------------- por cima do mapa */

  /** O canhão que dá para pegar agora nesta tela, e se não dá, por quê. O mestre pega o que escolheu no mapa. */
  function pegavel(t) {
    if (naMao(t)) return null;
    if (t.nome === 'mestre') return { c: R.canhao(m, S.sel), p: { ok: true } };
    const c = R.canhao(m, 'grupo'); const p = R.podePegar(m, c, 'lara');
    return p.longe ? null : { c, p };
  }
  /** "o morteiro", "o canhão de muralha": o nome do canhão no meio da frase. */
  const oCanhao = (c) => 'o ' + c.cfg.nome[0].toLowerCase() + c.cfg.nome.slice(1);
  function troca(t, nome, chave, faz) { if (t.chave[nome] === chave) return; t.chave[nome] = chave; faz(); }

  function porCima(t) {
    const dela = t.nome === 'jogadora'; const V = t.V; const b = t.els.pegar; const pode = pegavel(t);
    const deOutro = !dela && pode && pode.c.quem !== null && !pode.c.sozinho;
    troca(t, 'pegar', pode ? pode.c.id + pode.p.ok + pode.p.motivo + pode.c.sozinho + pode.c.modelo + deOutro + S.vista : '', () => {
      b.hidden = !pode; if (!pode) return;
      b.className = 'pegar' + (pode.p.ok ? (deOutro ? ' pegar--quieto' : '') : ' pegar--nao'); b.disabled = !pode.p.ok;
      b.textContent = !pode.p.ok ? pode.p.motivo : (deOutro ? 'Tomar ' : 'Pegar ') + oCanhao(pode.c);
      if (pode.p.ok && (dela || S.vista === 'mestre')) { const k = document.createElement('kbd'); k.textContent = 'E'; b.append(k); }
      b.onclick = () => { Som.acordar(); if (dela) pegar(t, 'grupo'); else pegarDoMestre(R.canhao(m, S.sel)); };
      t.larg = b.offsetWidth; t.altu = b.offsetHeight;
    });
    if (pode) { const solto = Math.cos(pode.c.frente) > 0 ? 24 : t.larg - 24; const x = limitar(V.px(pode.c.x) - solto, !dela && !$('carta').hidden ? $('carta').offsetLeft + larguraDaCarta + 8 : 8, V.w - t.larg - 8); const y = limitar(V.py(pode.c.y) + (pode.c.cfg.corpo * 0.75 + 0.45) * V.z, m.batalha ? 48 : 8, V.h - t.altu - 8); const q = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'; if (b.style.transform !== q) b.style.transform = q; }

    const meu = naMao(t); const barra = t.els.barra;
    troca(t, 'barra', meu ? meu.id + meu.modelo + meu.cfg.municao : '', () => {
      barra.hidden = !meu; barra.textContent = ''; if (!meu) return;
      const cab = document.createElement('div'); const n = document.createElement('div'); n.className = 'barra__nome'; n.textContent = meu.cfg.nome; const l = document.createElement('div'); l.className = 'barra__lema'; l.textContent = meu.cfg.lema; cab.append(n, l);
      const balas = document.createElement('div'); balas.className = 'barra__balas'; const conta = document.createElement('span'); conta.className = 'barra__conta';
      if (meu.cfg.municao <= 10) for (let i = 0; i < meu.cfg.municao; i += 1) balas.append(document.createElement('i'));
      const larga = document.createElement('button'); larga.className = 'gr-bt'; larga.type = 'button'; larga.textContent = 'Largar'; const k = document.createElement('kbd'); k.textContent = 'Esc'; larga.append(k); larga.onclick = () => largar(t);
      barra.append(cab, balas, conta, larga); t.balas = balas; t.conta = conta; t.chave.balas = null;
    });
    if (meu) troca(t, 'balas', meu.balas + '/' + meu.cfg.municao, () => { const bs = t.balas.children; for (let i = 0; i < bs.length; i += 1) bs[i].className = i < meu.balas ? '' : 'foi'; t.conta.textContent = bs.length ? '' : meu.balas + ' de ' + meu.cfg.municao; t.balas.setAttribute('aria-label', meu.balas + ' balas'); });

    faixaDaVez(t);
    if (dela) {
      const a = R.chamado(m);
      troca(t, 'corra', a ? a.texto : '', () => { $('corra').hidden = !a; if (a) { $('corra').textContent = a.texto; $('corra').classList.toggle('corra--agora', a.corre); t.placa = { w: $('corra').offsetWidth, h: $('corra').offsetHeight }; } });
      if (a) colarPlaca(V, a, t.placa);
      if (a && avisouDe !== a.salva) { avisouDe = a.salva; if (S.vista !== 'mestre') Som.tocar('aviso'); }
      if (contou && m.t - contou > 6) { contou = null; $('contou').hidden = true; }
    }
    const guia = dela ? guiaDela(pode, meu) : guiaDoMestre(meu);
    troca(t, 'guia', guia, () => { t.els.guia.textContent = guia; });
  }

  /** A placa do aviso fica encostada no círculo, do lado de fora: em cima, ou embaixo quando em cima não cabe. */
  function colarPlaca(V, a, q) {
    const e = $('corra'); const r = Math.max(10, a.r * V.z); const cx = V.px(a.x); const cy = V.py(a.y); const teto = m.batalha ? 50 : 8;
    const emCima = cy - r - q.h - (a.alto ? 22 : 10); const baixo = emCima < teto;
    const x = Math.round(limitar(cx - q.w / 2, 8, V.w - q.w - 8)); const y = Math.round(limitar(baixo ? cy + r + 12 : emCima, teto, V.h - q.h - (naMao(T.jogadora) ? 70 : 8)));
    const onde = 'translate(' + x + 'px,' + y + 'px)'; if (e.style.transform !== onde) e.style.transform = onde;
    const bico = Math.round(limitar(cx - x, 20, q.w - 20)) + 'px'; if (t0Bico !== bico) { t0Bico = bico; e.style.setProperty('--bico', bico); }
    const lado = baixo ? 'baixo' : 'cima'; if (e.dataset.lado !== lado) e.dataset.lado = lado;
  }
  let t0Bico = '';

  /** A linha grande junto do mapa: sempre diz o que fazer agora. */
  const MIRAR = 'Pare o mouse, sem apertar. Quando a mira fechar, clique para atirar.';
  const GRUDAR = 'Leve a mira para perto de quem corre: ela gruda. Quando a mira fechar, clique para atirar.';
  const comoMira = (c, dela) => (c.cfg.acompanha && m.fichas.some((f) => f.anda && !f.caido && f.lado !== c.lado && (!dela || R.jogadoraVe(m, f.x, f.y))) ? GRUDAR : MIRAR);
  const recado = () => { const s = M.SITUACOES[S.situacao]; return (m.batalha && s.luta) || s.recado; };
  const recarrega = (c) => R.faltam(c.espera) + ' para recarregar. Passe a vez.';
  function naVez(c, minha, dela) {
    const b = m.batalha;
    if (c.jato) return 'O jato segue a mira. Passe o fogo por cima do alvo.';
    if (!b) return c.balas <= 0 ? 'Acabou a munição. Esc larga.' : c.recarga > 0 ? 'O canhão está recarregando. Já dá para mirar o próximo.' : comoMira(c, dela);
    if (!minha) return null;
    if (b.agiu) { const a = m.avisos.find((q) => q.parado && q.salva === c.salva); const quem = a && R.quemAntes(m, a.tiro, dela); return a ? 'A bala subiu. Cai ' + R.quandoCai(a.tiro) + (quem ? ': ' + quem : '') + '. Passe a vez.' : 'Tiro dado. Passe a vez.'; }
    if (c.balas <= 0) return 'Acabou a munição. Passe a vez.';
    return c.espera > 0 ? recarrega(c) : comoMira(c, dela);
  }
  function guiaDela(pode, meu) {
    const b = m.batalha;
    if (lara().caido) return 'Lara caiu. Aperte Voltar ao começo.';
    if (meu) return naVez(meu, b && b.quem === 'lara', true) || 'Espere a sua vez.';
    if (S.situacao === 'inimigo' && m.fichas.every((f) => f.lado !== 'inimigo' || f.caido)) return 'Caíram os dois guardas. O canhão deles parou.';
    if (b && b.quem !== 'lara') return 'Espere a sua vez.';
    if (b && b.agiu) return 'Ação gasta. Ande se precisar e passe a vez.';
    if (pode && pode.c.balas > 0 && (b ? pode.c.espera > 0 : pode.c.recarga > 0)) return b ? recarrega(pode.c) : 'O canhão está recarregando.';
    if (b && !pode && lara().passos < 0.1) return 'Os passos desta vez acabaram. Passe a vez.';
    if (pode || S.situacao === 'inimigo') return recado();
    return 'Clique no chão para andar. Chegue perto do canhão para pegar.';
  }
  function guiaDoMestre(meu) {
    if (!meu) return S.painel ? 'Escolha um canhão. Pegue, ou mude no painel.' : 'Escolha um canhão e pegue.';
    const de = m.batalha && R.vezDe(m, R.operador(m, meu));
    return naVez(meu, m.batalha && R.ehAVezDe(m, meu), false) || 'Este tiro gasta a vez ' + de + '. Passe até chegar nela.';
  }

  function faixaDaVez(t) {
    const v = t.els.vez; const dela = t.nome === 'jogadora'; const f = R.faixa(m, dela ? 'lara' : 'mestre');
    troca(t, 'vez', JSON.stringify(f), () => {
      v.hidden = !f; v.textContent = ''; if (!f) return;
      const fila = document.createElement('div'); fila.className = 'vez__fila';
      for (const q of f.fila) { const s = document.createElement('span'); s.textContent = q.letra; s.title = q.nome; s.style.background = q.cor; if (q.agora) s.className = 'agora'; fila.append(s); }
      const tx = document.createElement('span'); const q = document.createElement('b'); q.textContent = f.texto; tx.append('Rodada ' + f.rodada + ', ', q); v.append(fila, tx);
      if (f.passa) { const p = document.createElement('button'); p.type = 'button'; p.className = 'gr-bt gr-bt--p vez__passa' + (f.acabou ? ' gr-bt--primario' : ''); p.textContent = 'Passar a vez'; p.onclick = () => { R.passarVez(m); t.V.canvas.focus({ preventScroll: true }); }; v.append(p); }
    });
  }

  /* ---------------------------------------------------------------- a carta dos tiros, só do mestre */

  let larguraDaCarta = 200;
  const deQuem = (k) => (k.quem === 'mestre' ? (k.canhao === 'inimigo' ? 'Tiro do canhão inimigo' : 'Seu tiro') : 'Tiro de ' + R.ficha(m, k.quem).nome);
  /** Um tiro numa linha: em quem pegou e quanto. */
  function resumoDoTiro(k) {
    const p = k.linhas.filter((l) => l.dano > 0);
    if (k.negado || !p.length) return { texto: k.negado ? 'Não valeu' : k.mexeu ? 'Quebrou porta ou parede' : k.linhas.length ? 'Esquivou' : 'Não pegou ninguém', dano: 0 };
    return { texto: p.length > 1 ? p.length + ' pessoas' : p[0].nome, dano: p.reduce((s, l) => s + l.dano, 0) };
  }

  const SAIDA = { critico: 'crítico, uma vez e meia', esquiva: 'esquivou', metade: 'defendeu, metade', cheio: 'pegou em cheio' };
  /** Em cima, o tiro que espera resposta ou o último; embaixo, os anteriores que ainda dá para desfazer. */
  function desenharCarta() {
    const d = $('carta'); const n = m.pendentes.length; const feitos = m.feitos.slice().reverse(); const k = m.pendentes[0] || feitos.shift();
    // a carta se refaz inteira: quem estava no teclado continua no mesmo botão
    const nomeDe = (b) => b.getAttribute('aria-label') || b.textContent; const foco = d.contains(document.activeElement) ? nomeDe(document.activeElement) : null;
    // a aba aparece também com a tela da Lara aberta: o que pegou no escuro não pode acender o número
    const claros = m.pendentes.filter((q) => !q.noEscuro).length; const selo = $('conta-mestre');
    selo.hidden = claros === 0; selo.textContent = claros; selo.title = claros + (claros > 1 ? ' tiros esperam' : ' tiro espera') + ' a resposta do mestre';
    d.hidden = !k; d.textContent = ''; if (!k) { if (foco) T.mestre.V.canvas.focus({ preventScroll: true }); return; }
    const pede = n > 0; d.classList.toggle('carta--pede', pede);
    const cria = (tag, cl, tx) => { const e = document.createElement(tag); if (cl) e.className = cl; if (tx !== undefined) e.textContent = tx; return e; };
    d.append(cria('h3', '', deQuem(k) + (pede ? ': vale?' : '')));
    if (n > 1) d.append(cria('p', 'carta__fila', 'Mais ' + (n - 1) + (n > 2 ? ' tiros esperando' : ' tiro esperando') + ' depois deste.'));
    if (k.negado) d.append(cria('p', 'gr-nota', 'Não valeu. Ninguém perdeu vida' + (k.mexeu ? ' e a parede voltou.' : '.')));
    else if (!k.linhas.length) d.append(cria('p', 'gr-nota', k.mexeu ? 'Não pegou ninguém, mas quebrou o que estava na frente.' : 'Não pegou ninguém.'));
    else {
      const ul = cria('ul');
      for (const l of k.linhas) {
        const f = R.ficha(m, l.ficha); const li = cria('li'); const cor = cria('i'); cor.style.background = f.cor; const nome = cria('div', '', l.nome);
        if (f.lado === (k.canhao === 'inimigo' ? 'inimigo' : 'grupo')) nome.append(cria('small', 'carta__amigo', 'é do mesmo lado'));
        if (l.saida) nome.append(cria('small', '', (l.dois ? 'dois dados, ' : '') + 'tirou ' + l.total + ': ' + SAIDA[l.saida])); else if (l.vezes > 1) nome.append(cria('small', '', l.vezes + ' tiros'));
        li.append(cor, nome);
        if (pede) { const i = cria('input'); i.type = 'number'; i.min = 0; i.max = 999; i.value = l.dano; i.setAttribute('aria-label', 'Dano em ' + l.nome); i.oninput = () => { l.dano = limitar(Math.round(Number(i.value) || 0), 0, 999); }; li.append(i); } else li.append(cria('b', l.dano ? '' : 'zero', l.dano ? '−' + l.dano : '0'));
        ul.append(li);
      }
      d.append(ul);
    }
    const bts = cria('div', 'carta__bts'); const bt = (tx, cl, faz) => { const b = cria('button', 'gr-bt gr-bt--p ' + cl, tx); b.type = 'button'; b.onclick = faz; bts.append(b); };
    const agir = (faz, q) => () => { faz(m, q); desenharCarta(); };
    if (pede) { bt('Aplicar', 'gr-bt--primario', agir(R.aplicar, k)); bt('Não vale', '', agir(R.negar, k)); } else bt('Desfazer o tiro', '', agir(R.desfazer, k));
    if (k.noEscuro && k.quem === 'lara') {
      d.append(cria('p', 'gr-nota', k.contado ? 'Lara já sabe.' : 'Lara só ouviu o baque. Ela não sabe disso.'));
      if (!k.contado) bt('Contar para Lara', 'gr-bt--latao', () => { k.contado = true; dizer(k.linhas.length && !k.negado ? 'O mestre contou: o tiro pegou alguém.' : k.mexeu && !k.negado ? 'O mestre contou: alguma coisa quebrou.' : 'O mestre contou: não pegou ninguém.'); desenharCarta(); });
    }
    d.append(bts);
    if (feitos.length) {
      const ul = cria('ul', 'carta__antes'); ul.setAttribute('aria-label', 'Tiros anteriores');
      for (const q of feitos) {
        const li = cria('li'); const r = resumoDoTiro(q); const o = cria('div', '', r.texto); if (deQuem(q) !== deQuem(k)) o.append(cria('small', '', deQuem(q)));
        const b = cria('button', 'gr-bt gr-bt--p', 'Desfazer'); b.type = 'button'; b.setAttribute('aria-label', 'Desfazer: ' + deQuem(q) + ', ' + r.texto + (r.dano ? ' −' + r.dano : '')); b.onclick = agir(R.desfazer, q);
        li.append(o, cria('b', '', r.dano ? '−' + r.dano : ''), b); ul.append(li);
      }
      d.append(ul);
    }
    larguraDaCarta = d.offsetWidth || larguraDaCarta;
    if (foco) { const bs = [...d.querySelectorAll('button, input')]; (bs.find((b) => nomeDe(b) === foco) || bs[0]).focus({ preventScroll: true }); }
  }

  /* ---------------------------------------------------------------- mouse e teclado */

  const baixas = new Set();
  const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  function direcao() { let x = 0; let y = 0; for (const k of baixas) { x += DIR[k][0]; y += DIR[k][1]; } const h = Math.hypot(x, y) || 1; return { x: x / h, y: y / h }; }

  function ligarMouse(t) {
    const c = t.V.canvas; const onde = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.addEventListener('pointermove', (e) => { t.rato = onde(e); });
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      Som.acordar(); ativa = t; t.rato = onde(e); c.focus({ preventScroll: true });
      if (naMao(t)) { disparar(t); return; }
      const x = t.V.casaX(t.rato.x); const y = t.V.casaY(t.rato.y);
      const alvo = m.canhoes.find((q) => dist(q.x, q.y, x, y) < q.cfg.corpo * 0.7 + 0.3 && (t.nome === 'mestre' || R.jogadoraVe(m, q.x, q.y)));
      if (t.nome === 'mestre') { if (alvo && alvo.id !== S.sel) { S.sel = alvo.id; painel.montar(); } return; }
      if (alvo && alvo.id === 'grupo' && R.podePegar(m, alvo, 'lara').ok) { pegar(t, 'grupo'); return; }
      andarLara(x, y);
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function andarLara(x, y) {
    const l = lara(); if (l.caido || (m.batalha && m.batalha.quem !== 'lara')) return;
    if (m.batalha && l.passos < 0.1) { dizer('Lara já andou tudo nesta vez.'); return; }
    // na batalha ela vai até onde os passos que sobraram deixam; quem desconta é a regra, a cada casa andada
    const d = Math.max(0.01, dist(l.x, l.y, x, y)); const k = m.batalha ? Math.min(1, l.passos / d) : 1;
    R.irPara(m, l, l.x + (x - l.x) * k, l.y + (y - l.y) * k);
  }

  function ligarTeclado() {
    const emControle = (e) => e.target instanceof Element && e.target.closest('input, button, summary, [role="radiogroup"]') !== null;
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; const t = ativa || (S.vista === 'mestre' ? T.mestre : T.jogadora);
      if (k === 'Escape') { if ($('fingido').open) { $('fingido').open = false; return; } if (naMao(t)) largar(t); else { largar(T.jogadora); largar(T.mestre); } return; }
      if (e.target instanceof Element && e.target.matches('input[type="number"]')) return;
      if (k === 'e' && !e.repeat) { Som.acordar(); if (naMao(t)) largar(t); else if (t.nome === 'mestre') pegarDoMestre(R.canhao(m, S.sel)); else if (R.podePegar(m, R.canhao(m, 'grupo'), 'lara').ok) pegar(T.jogadora, 'grupo'); return; }
      if (emControle(e)) return;
      if (DIR[k]) { e.preventDefault(); baixas.add(k); ativa = t; return; }
      if ((k === ' ' || k === 'Enter') && !e.repeat) { e.preventDefault(); Som.acordar(); ativa = t; disparar(t); }
    });
    window.addEventListener('keyup', (e) => { baixas.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
    window.addEventListener('blur', () => baixas.clear());
  }
  /** Sem canhão na mão, as setas andam com a Lara. */
  function andarNoTeclado() {
    if (ativa !== T.jogadora || naMao(T.jogadora)) return;
    const d = direcao(); if (!d.x && !d.y) return;
    const l = lara(); if (l.caido || (m.batalha && m.batalha.quem !== 'lara')) return; R.irPara(m, l, l.x + d.x * 0.5, l.y + d.y * 0.5);
  }

  /* ---------------------------------------------------------------- o barulho dos dentes ao girar */

  function dentes(t) {
    const c = naMao(t); if (!c || !c.mira || m.calmo) { t.dentro = -1; return; }
    const grosso = c.cfg.forma === 'arco' && c.cfg.area > 3; const k = Math.floor(c.mira.rolou / (grosso ? 3 : 4));
    if (c.mira.t < c.cfg.mao.entrada) { t.dentro = k; return; }
    if (k !== t.dentro && t.dentro !== -1 && m.t - (t.dente || 0) > 0.06) { t.dente = m.t; Som.tocar(grosso ? 'denteGrosso' : 'dente', { vol: grosso ? 0.4 : 0.24, afina: 0.95 + ((k % 3) + 3) % 3 * 0.04 }); }
    t.dentro = k;
  }

  /* ---------------------------------------------------------------- o relógio */

  function quadro(dt) {
    andarNoTeclado();
    const visiveis = S.vista === 'dois' ? [T.jogadora, T.mestre] : [T[S.vista]];
    for (const t of visiveis) mirar(t, dt);
    robo.passo(m, dt);
    R.avancar(m, dt);
    escoar();
    for (const t of Object.values(T)) E.passo(t.ef, m, dt);
    for (const t of visiveis) { if (S.mediu !== true || !t.V.pronta) D.medir(t.V); D.moverVista(t.V, alvoDaCamera(t), dt, m.calmo); dentes(t); pintar(t); porCima(t); }
    S.mediu = true;
  }
  let antes = 0;
  function rodar(agora) {
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0); antes = agora;
    if (!S.parado) quadro(dt);
    requestAnimationFrame(rodar);
  }

  function ligarControles() {
    for (const id of M.ORDEM_DAS_SITUACOES) { const b = document.createElement('button'); b.type = 'button'; b.className = 'gr-chip cena'; b.dataset.s = id; const s = M.SITUACOES[id]; const arma = document.createElement('small'); arma.textContent = s.arma || M.MODELOS[s.modelo].nome; b.append(s.nome, arma); b.onclick = () => { Som.acordar(); comecar(id); }; $('situacoes').append(b); }
    const grupo = (id, faz) => { const bts = [...$(id).children]; const marca = (v) => bts.forEach((b) => { const s = b.dataset.v === v; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1; }); bts.forEach((b) => { b.onclick = () => { marca(b.dataset.v); faz(b.dataset.v); }; }); Painel.setas($(id), bts); return marca; };
    const vistas = grupo('vistas', (v) => { S.vista = v; $('palco').dataset.vista = v; S.mediu = false; ativa = v === 'mestre' ? T.mestre : T.jogadora; for (const t of Object.values(T)) { t.V.pronta = false; t.chave = {}; } });
    const abrePainel = (v) => { S.painel = v; $('palco').dataset.painel = v ? 'aberto' : 'fechado'; $('abre-painel').textContent = v ? 'Fechar o painel' : 'Abrir o painel'; $('abre-painel').setAttribute('aria-expanded', String(v)); S.mediu = false; for (const t of Object.values(T)) { t.V.pronta = false; t.chave = {}; } };
    $('abre-painel').onclick = () => abrePainel(!S.painel);
    document.addEventListener('pointerdown', (e) => { if ($('fingido').open && !$('fingido').contains(e.target)) $('fingido').open = false; });
    const modos = grupo('modos', (v) => { S.batalha = v === 'batalha'; R.ligarBatalha(m, S.batalha); desenharCarta(); for (const t of Object.values(T)) t.chave = {}; painel.montar(); });
    const calma = (v) => { S.calmo = v; if (m) { m.calmo = v; for (const t of Object.values(T)) { t.ef.p.length = 0; t.ef.tremores = []; t.ef.claroes = []; } } $('calmo').setAttribute('aria-checked', String(v)); document.body.classList.toggle('pouco-movimento', v); };
    $('calmo').onclick = () => calma(!S.calmo);
    pediuCalma.addEventListener('change', (e) => calma(e.matches));
    const som = () => Som.ajustar(Number($('volume').value) / 100, $('som').getAttribute('aria-checked') === 'true');
    $('som').onclick = () => { $('som').setAttribute('aria-checked', String($('som').getAttribute('aria-checked') !== 'true')); Som.acordar(); som(); };
    $('volume').oninput = () => { $('som').setAttribute('aria-checked', 'true'); Som.acordar(); som(); };
    $('recomecar').onclick = () => { S.batalha = false; S.vista = 'jogadora'; vistas('jogadora'); modos('livre'); $('palco').dataset.vista = 'jogadora'; abrePainel(true); ativa = T.jogadora; comecar('vista'); };
    vistas('jogadora'); modos('livre'); abrePainel(true); calma(S.calmo); som();
    ligarMouse(T.jogadora); ligarMouse(T.mestre); ligarTeclado();
    new ResizeObserver(() => { S.mediu = false; for (const t of Object.values(T)) { D.medir(t.V); t.V.pronta = false; } }).observe($('palco'));
  }

  D.carregar().then(() => {
    Som.preparar(); E.preparar(); chaoDia = D.pintarChao(false); chaoNoite = D.pintarChao(true); D.aquecer([chaoDia, chaoNoite]);
    for (const t of Object.values(T)) { D.medir(t.V); E.aquecer(t.V.ctx); }
    ativa = T.jogadora; ligarControles(); comecar('vista');
    requestAnimationFrame((t) => { antes = t; rodar(t); ensaiar(t); });
  });

  /**
   * Atrás da capa: passa cada situação uma vez, para a placa de vídeo receber todos os desenhos, e só
   * abre quando os quadros ficam lisos. Assim a demora fica na abertura, e não no primeiro clique.
   */
  function ensaiar(inicio) {
    const fila = [...M.ORDEM_DAS_SITUACOES]; const semente = S.semente - 1; let passou = 0; let ultimo = inicio; let lisos = 0;
    // ensaia com as duas telas abertas; a página abre só na da Lara
    const mostrar = (v) => { S.vista = v; $('palco').dataset.vista = v; S.mediu = false; for (const t of Object.values(T)) t.V.pronta = false; };
    mostrar('dois');
    const passo = (t) => {
      lisos = t - ultimo < 34 ? lisos + 1 : 0; ultimo = t; passou += 1;
      if (fila.length) { if (passou % 2 === 0) comecar(fila.shift()); lisos = 0; }
      else if (lisos >= 10 || t - inicio > 4000) { S.semente = semente; mostrar('jogadora'); comecar('vista'); document.body.dataset.pronta = 'sim'; return; }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  /* Só para as provas: parar o relógio e avançar passo a passo. A página não usa. */
  window.Prova = { S, T, mundo: () => m, quadro, comecar, parar: (v) => { S.parado = v; }, naMao, painel, medir: () => { S.mediu = false; } };
})();
