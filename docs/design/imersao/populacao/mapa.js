/*
 * A MESA: o mapa do bairro, de cima e um pouco de frente. Câmera (roda aproxima, arrastar anda), pincéis,
 * o clique no figurante ("falo com aquele ali"), o corte dos prédios e a vista da jogadora na rua.
 */
(function () {
  'use strict';
  const C = window.Cidade, P = window.Predio, Ar = window.Arte, G = window.Gente, Censo = window.Censo;
  const { el, ic } = window.UI;
  const App = window.App;
  const VISTA_JOGADORA = 11, ESC_MAX = 64, ESC_JOGADORA = 40;
  const ESCURO = { D: null, T: 'rgba(120,58,18,.16)', N: 'rgba(10,14,34,.56)' };

  const Mapa = { cam: { x: C.L / 2, y: C.A / 2, esc: 24 }, corte: {}, abertoAte: {}, quadros: [], hover: null };
  let tela, ctx, W = 0, H = 0, dpr = 1, chao = null, tinta = null, casasPredio = [], vidro, dica, cartaoNo, barraNo, rodaNo;

  Mapa.montar = (caixa) => {
    tela = el('canvas.mapa', { tabindex: '0', role: 'application', 'aria-label': 'Mapa do bairro. Roda aproxima, arrastar anda, arraste uma ficha para movê-la, clique num figurante para falar com ele, clique num prédio para escolher.' });
    dica = el('div.dica', { 'aria-hidden': 'true' });
    barraNo = el('div.barra'); rodaNo = el('div.ferramentas', { role: 'toolbar', 'aria-label': 'Ferramentas do mapa' });
    vidro = el('div.vidro.vidro--mapa', null, tela, dica, barraNo, rodaNo);
    caixa.append(vidro);
    ctx = tela.getContext('2d');
    new ResizeObserver(medir).observe(tela);
    ligarPonteiro();
    Mapa.refazerChao();
    requestAnimationFrame(quadro);
  };
  function medir() {
    const q = tela.getBoundingClientRect(); if (q.width < 2) return;
    dpr = Math.min(2, window.devicePixelRatio || 1); W = q.width; H = q.height;
    tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
    if (!Mapa.enquadrado) { Mapa.enquadrar(); Mapa.enquadrado = true; }
  }
  const escMin = () => Math.min(W / (C.L + 2), H / (C.A + 2)) * 0.98;
  Mapa.enquadrar = () => { Mapa.cam = { x: C.L / 2, y: C.A / 2 - 1, esc: escMin() }; App.mexeuNaVista(); };
  Mapa.irPara = (x, y, esc) => { Mapa.cam = { x, y, esc: Math.max(escMin(), Math.min(ESC_MAX, esc || Math.max(Mapa.cam.esc, 34))) }; App.mexeuNaVista(); };
  const mundo = (X, Y) => ({ x: (X - W / 2) / Mapa.cam.esc + Mapa.cam.x, y: (Y - H / 2) / Mapa.cam.esc + Mapa.cam.y });
  const naTela = (x, y) => ({ X: (x - Mapa.cam.x) * Mapa.cam.esc + W / 2, Y: (y - Mapa.cam.y) * Mapa.cam.esc + H / 2 });
  const visivel = () => { const e = Mapa.cam.esc; return [Mapa.cam.x - W / 2 / e, Mapa.cam.y - H / 2 / e, Mapa.cam.x + W / 2 / e, Mapa.cam.y + H / 2 / e]; };
  const cruza = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  /** O chão parado e a tinta dos bairros: refeitos só quando a grade, um evento ou o pincel mudam. */
  Mapa.refazerChao = () => { chao = Ar.chao(App.cid); Mapa.refazerTinta(); Mapa.refazerCasas(); };
  Mapa.refazerTinta = () => {
    const q = 8; tinta = Ar.nova(C.L * q, C.A * q); const g = tinta.getContext('2d'); g.scale(q, q);
    for (const a of App.cid.areas) {
      if (!a.bairro) continue; const b = App.cid.bairros[a.bairro], [x0, y0, x1, y1] = a.r;
      g.fillStyle = b.cor; g.globalAlpha = a.tipo === 'rua' ? 0.24 : 0.3; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.globalAlpha = 0.9; g.strokeStyle = b.cor; g.lineWidth = 0.12; g.setLineDash([0.35, 0.2]); g.strokeRect(x0 + 0.08, y0 + 0.08, x1 - x0 - 0.16, y1 - y0 - 0.16); g.setLineDash([]);
    }
  };
  Mapa.refazerCasas = () => {
    casasPredio = [...App.cid.casas].map((k) => {
      const x = k % C.L, y = (k / C.L) | 0, r = Ar.sorteio(k * 13 + 7);
      return { id: 'casa' + k, k, r: [x, y, x + 1, y + 1], porta: x, andares: 1, variacao: 'casa', parede: r() < 0.5 ? 'madeira' : 'reboco', corParede: r() < 0.5 ? '#c9b89a' : null, teto: ['#d6b56a', '#b39a5e', '#9a8155', '#7d7a5a'][Math.floor(r() * 4)], modelo: 'palha', casinha: true, bairro: null };
    });
  };

  // ------------------------------------------------------------------ o que está à vista (decide quem vira boneco)
  function vistaAtual() {
    const v = visivel(), bia = App.bia, dentro = G.salaDe(App.cid, bia.x, bia.y);
    const jog = App.modo === 'jogadora';
    return {
      hora: App.hora,
      aVista: (a) => {
        if (a.tipo === 'sala') { const c = Mapa.corte[a.id]; return !!c && c.alvo === 1 && cruza(a.r, v) && (!jog || dentro === a); }
        if (jog) return !dentro && cruza(a.r, [bia.x - VISTA_JOGADORA, bia.y - VISTA_JOGADORA, bia.x + VISTA_JOGADORA, bia.y + VISTA_JOGADORA]) && cruza(a.r, v);
        return cruza(a.r, v);
      },
      prioridade: (a) => -Math.hypot((a.r[0] + a.r[2]) / 2 - Mapa.cam.x, (a.r[1] + a.r[3]) / 2 - Mapa.cam.y),
    };
  }
  /** Quem abre o prédio: o mestre ("ver dentro"), uma ficha lá dentro ou, se ligado, um figurante que acabou de entrar. */
  function atualizarCortes(dt) {
    const cid = App.cid, ef = cid.efeitos, dentro = G.salaDe(cid, App.bia.x, App.bia.y), t = App.sim.t;
    if (dentro !== Mapa.salaDaBia) { Mapa.salaDaBia = dentro; if (dentro && App.modo === 'mestre' && !Mapa.arrastando) App.seguirSala(dentro.id); }
    for (const id of App.sim.entradas) if (ef.figurante.liga) Mapa.abertoAte[id] = t + ef.figurante.valor;
    App.sim.entradas.length = 0;
    for (const s of cid.areas) {
      if (s.tipo !== 'sala') continue;
      const c = Mapa.corte[s.id] || (Mapa.corte[s.id] = { k: 0, alvo: 0 });
      const aberto = App.modo === 'jogadora' ? dentro === s : s.verDentro || dentro === s || (Mapa.abertoAte[s.id] || 0) > t;
      c.alvo = aberto ? 1 : 0;
      if (!ef.corte.liga) c.k = c.alvo;
      // Decaimento rumo ao alvo: ease-out nas duas direções e interrompível (retoma de onde está). Chega a ~98% no valor do efeito.
      else { c.k += (c.alvo - c.k) * (1 - Math.exp((-dt * 4000) / ef.corte.valor)); if (Math.abs(c.alvo - c.k) < 0.004) c.k = c.alvo; }
    }
  }

  // ------------------------------------------------------------------ o quadro
  let antes = 0;
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(0.05, antes ? (agora - antes) / 1000 : 0.016);
    if (antes) Mapa.quadros.push(agora - antes);
    if (Mapa.quadros.length > 600) Mapa.quadros.shift();
    antes = agora;
    if (!W) return;
    if (App.modo === 'jogadora') { const e = Math.max(escMin(), ESC_JOGADORA); Mapa.cam.x += (App.bia.x - Mapa.cam.x) * Math.min(1, dt * 6); Mapa.cam.y += (App.bia.y - 1 - Mapa.cam.y) * Math.min(1, dt * 6); Mapa.cam.esc = e; }
    atualizarCortes(dt);
    G.passo(App.sim, App.cid, vistaAtual(), dt);
    desenhar(agora / 1000);
    App.aCadaQuadro();
  }
  function predios() {
    const ss = App.cid.areas.filter((a) => a.tipo === 'sala');
    return ss.concat(casasPredio);
  }
  /** Atrás de um prédio fechado (mais perto da câmera), o boneco some para a jogadora; para o mestre vira silhueta. */
  function cobre(b, x, y) {
    if (b.r[3] <= y + 0.05) return false; const c = Mapa.corte[b.id]; if (c && c.k > 0.5) return false;
    const q = P.caixaDe(App.cid, b); return x > q[0] - 0.3 && x < q[2] + 0.3 && y - 0.3 > q[1] && y - 0.9 < q[3] && !(x >= b.r[0] && x < b.r[2] && y >= b.r[1] && y < b.r[3]);
  }
  const tampado = (x, y, lista) => lista.some((b) => cobre(b, x, y));
  /** A ficha nunca some: o prédio que está na frente dela fica translúcido (com um véu que entra em ~150 ms). */
  const VEU = 0.36, veus = new Map();
  function veuDe(b, fichas) {
    const alvo = fichas.some((a) => cobre(b, a.x, a.y)) ? VEU : 1, atual = veus.has(b.id) ? veus.get(b.id) : 1;
    const novo = window.UI.Movimento.reduzido ? alvo : atual + (alvo - atual) * 0.28;
    const v = Math.abs(novo - alvo) < 0.01 ? alvo : novo; veus.set(b.id, v); return v;
  }
  function desenhar(t) {
    const g = ctx, e = Mapa.cam.esc, cid = App.cid, jog = App.modo === 'jogadora', hora = App.hora, reduzido = window.UI.Movimento.reduzido;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1a1d17'; g.fillRect(0, 0, tela.width, tela.height);
    g.setTransform(dpr * e, 0, 0, dpr * e, dpr * (W / 2 - Mapa.cam.x * e), dpr * (H / 2 - Mapa.cam.y * e));
    g.imageSmoothingEnabled = true;
    g.drawImage(chao, 0, 0, C.L, C.A);
    const verTinta = !jog && (App.verBairros || App.ferramenta === 'pincel' || App.ferramenta === 'borracha');
    if (verTinta) g.drawImage(tinta, 0, 0, C.L, C.A);
    const lista = predios();
    for (const b of lista) P.sombra(g, cid, b, hora);
    // ordem de profundidade: quem tem o pé mais embaixo é desenhado por cima
    const itens = [];
    for (const b of lista) itens.push({ y: b.r[3] - 0.001, b });
    const bia = App.bia, dentroBia = G.salaDe(cid, bia.x, bia.y), v = visivel();
    for (const f of App.sim.fig) {
      if (f.x < v[0] - 1 || f.x > v[2] + 1 || f.y < v[1] - 1 || f.y > v[3] + 2) continue;
      if (jog && (Math.hypot(f.x - bia.x, f.y - bia.y) > VISTA_JOGADORA || tampado(f.x, f.y, lista))) continue;
      itens.push({ y: f.y, f });
    }
    const fichas = App.sim.fichas.filter((a) => !jog || a === bia || G.salaDe(cid, a.x, a.y) === dentroBia);
    for (const a of fichas) itens.push({ y: a.y, a });
    itens.sort((p, q) => p.y - q.y);
    Mapa.vistos = itens.reduce((n, i) => n + (i.f ? 1 : 0), 0);
    const acesas = [];
    for (const it of itens) {
      if (it.b) { const c = Mapa.corte[it.b.id]; acesas.push(...P.desenhar(g, cid, it.b, c ? c.k : 0, { hora, reduzido, alfa: veuDe(it.b, fichas), tinta: verTinta && it.b.bairro && !it.b.casinha ? cid.bairros[it.b.bairro].cor : null })); }
      else if (it.f) Ar.figurante(g, it.f, it.f.x, it.f.y, e, t, it.f.alfa);
      else Ar.ficha(g, it.a, it.a.x, it.a.y, e);
    }
    // a ficha atrás de um prédio ganha um anel tracejado por cima de tudo, para o olho achar
    for (const a of fichas) if (tampado(a.x, a.y, lista) || Mapa.arrastando === a) { g.save(); g.strokeStyle = '#fff4dc'; g.lineWidth = 0.07; g.setLineDash([0.16, 0.11]); g.beginPath(); g.arc(a.x, a.y - 0.25, 0.62, 0, Math.PI * 2); g.stroke(); g.restore(); }
    // silhuetas para o mestre: quem está atrás de um prédio continua achável
    if (!jog) { g.strokeStyle = 'rgba(236,234,228,.5)'; g.lineWidth = 0.06; for (const f of App.sim.fig) if (tampado(f.x, f.y, lista)) { g.beginPath(); g.arc(f.x, f.y - 0.4, 0.2, 0, Math.PI * 2); g.stroke(); } }
    // eventos por cima de tudo
    const ev = cid.eventos;
    if (ev.festa.liga) bandeirinhas(g, t, reduzido);
    if (ev.incendio.liga) { const s = C.porId(cid, ev.incendio.onde); if (s) P.fogo(g, cid, s, t, reduzido); }
    // a luz da hora
    if (ESCURO[hora]) {
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ESCURO[hora]; g.fillRect(0, 0, tela.width, tela.height); g.restore();
      for (const a of cid.areas) for (const o of C.moveisDe(cid, a)) if (o.tipo === 'lampiao') Ar.brilho(g, o.x + 0.5, o.y + 0.5, hora === 'N' ? 3.4 : 2, hora === 'N' ? 0.62 : 0.3);
      for (const s of cid.areas) if (s.tipo === 'sala' && Mapa.corte[s.id] && Mapa.corte[s.id].k > 0.5) for (const o of s.moveis) if (o.tipo === 'fornalha') Ar.brilho(g, o.x + o.w / 2, o.y + o.h / 2, 3.2, 0.7);
      if (hora === 'N') for (const [x, y, w, h] of acesas) { g.fillStyle = '#ffd38a'; g.fillRect(x, y, w, h); Ar.brilho(g, x + w / 2, y + h / 2, 1.1, 0.5); }
    }
    if (jog) neblina(g, bia);
    else rotulos(g, lista, t);
  }
  function bandeirinhas(g, t, reduzido) {
    const cores = ['#b5553f', '#c9a54a', '#5a7f9a', '#6f8a4e', '#8a5a7a'];
    for (const y0 of [13.25, 19.6]) for (let x = 21.3, i = 0; x < 34.8; x += 0.55, i++) {
      const y = y0 + Math.sin(((x - 21.3) / 13.5) * Math.PI) * 0.45, mexe = reduzido ? 0 : Math.sin(t * 3 + i) * 0.04;
      g.fillStyle = cores[i % cores.length]; g.beginPath(); g.moveTo(x - 0.2, y); g.lineTo(x + 0.2, y); g.lineTo(x + mexe, y + 0.38); g.closePath(); g.fill();
    }
  }
  /** A jogadora vê em volta dela; o resto escurece, como a névoa do programa. */
  function neblina(g, bia) {
    const p = naTela(bia.x, bia.y), r = VISTA_JOGADORA * Mapa.cam.esc;
    g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const q = g.createRadialGradient(p.X, p.Y, r * 0.75, p.X, p.Y, r * 1.05); q.addColorStop(0, 'rgba(8,8,10,0)'); q.addColorStop(1, 'rgba(8,8,10,.86)');
    g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore();
  }
  /** Para o mestre: quantos estão dentro de cada prédio fechado (número, não boneco), o nome do escolhido e a pessoa da conversa. */
  function rotulos(g, lista, t) {
    const cid = App.cid, e = Mapa.cam.esc;
    g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = "600 12px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const s of cid.areas) {
      if (s.tipo !== 'sala' || !s._ef) continue;
      const c = Mapa.corte[s.id]; if (c && c.k > 0.5) continue;
      const n = s._ef.alvo, topo = P.topo(cid, s), p = naTela(topo.x, topo.y);
      if (!s.gente) continue; // sala sem gente de fundo não tem número no telhado
      const txt = s._ef.fechado ? 'fechado' : n + ' dentro', w = g.measureText(txt).width + 16;
      g.fillStyle = 'rgba(20,17,13,.82)'; g.beginPath(); g.roundRect(p.X - w / 2, p.Y - 10, w, 20, 10); g.fill();
      g.fillStyle = s._ef.fechado ? '#a9a7a0' : '#eceae4'; g.fillText(txt, p.X, p.Y + 0.5);
    }
    if (App.verBairros || App.ferramenta === 'pincel') for (const a of cid.areas) {
      if (a.tipo !== 'rua' || !a.bairro) continue;
      const b = cid.bairros[a.bairro], p = naTela((a.r[0] + a.r[2]) / 2, a.r[1] + 0.9), txt = a.nome + ' · ' + b.nome, w = g.measureText(txt).width + 18;
      g.fillStyle = 'rgba(20,17,13,.78)'; g.beginPath(); g.roundRect(p.X - w / 2, p.Y - 10, w, 20, 10); g.fill();
      g.fillStyle = b.cor; g.beginPath(); g.arc(p.X - w / 2 + 9, p.Y, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#eceae4'; g.fillText(txt, p.X + 4, p.Y + 0.5);
    }
    const sel = App.sel && C.porId(cid, App.sel);
    if (sel) {
      const q = sel.tipo === 'sala' && !(Mapa.corte[sel.id] && Mapa.corte[sel.id].k > 0.5) ? P.caixaDe(cid, sel) : sel.r, a = naTela(q[0], q[1]), b = naTela(q[2], q[3]);
      g.strokeStyle = '#f3ba66'; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(a.X - 3, a.Y - 3, b.X - a.X + 6, b.Y - a.Y + 6); g.setLineDash([]);
    }
    // quem já está no censo ganha um anel de latão; quem está conversando agora, o anel cheio
    for (const f of App.sim.fig) {
      const conhecido = App.censo.consultados[f.idCenso], falando = Mapa.falando === f;
      if (!conhecido && !falando) continue;
      const p = naTela(f.x, f.y - 0.95);
      g.fillStyle = falando ? '#f3ba66' : 'rgba(20,17,13,.85)'; g.strokeStyle = '#f3ba66'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.X, p.Y, Math.max(4, e * 0.12), 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.restore();
  }

  // ------------------------------------------------------------------ apontar e clicar
  function figuranteEm(x, y) {
    let melhor = null, d = 0.5;
    for (const f of App.sim.fig) { const q = Math.hypot(f.x - x, f.y - 0.35 - y); if (q < d && f.alfa > 0.3 && !f.sai) { d = q; melhor = f; } }
    return melhor;
  }
  /** A ficha embaixo do ponteiro (o disco é desenhado 0,25 acima do pé). Ficha vence prédio e figurante. */
  function fichaEm(x, y) {
    let melhor = null, d = 0.62;
    for (const a of App.sim.fichas) { const q = Math.hypot(a.x - x, a.y - 0.25 - y); if (q < d) { d = q; melhor = a; } }
    return melhor;
  }
  function predioEm(x, y) {
    let melhor = null;
    for (const s of App.cid.areas) {
      if (s.tipo !== 'sala') continue;
      const aberto = Mapa.corte[s.id] && Mapa.corte[s.id].k > 0.5, q = aberto ? s.r : P.caixaDe(App.cid, s);
      if (x >= q[0] && x < q[2] && y >= q[1] && y < q[3] && (!melhor || s.r[3] > melhor.r[3])) melhor = s;
    }
    if (melhor) return melhor;
    const k = C.casa(x, y), i = k >= 0 ? App.cid.area[k] : -1;
    return i >= 0 ? App.cid.areas[i] : null;
  }
  /** O pincel livre só pinta casa na rua aberta, longe da porta. Devolve o motivo quando não pode. */
  function casaPode(x, y) {
    const k = C.casa(x, y); if (k < 0) return 'Fora do mapa';
    const i = App.cid.area[k];
    if (i < 0) return 'Só na rua aberta';
    if (App.cid.areas[i].tipo === 'sala') return 'Aqui é sala: pinte o bairro com o Pincel';
    if (App.cid.casas.has(k)) return null;
    if (App.cid.bloq[k]) return 'Já tem algo aqui';
    for (const s of App.cid.areas) if (s.tipo === 'sala' && Math.abs(s.porta - Math.floor(x)) <= 1 && Math.floor(y) - s.r[3] >= 0 && Math.floor(y) - s.r[3] <= 1) return 'Na frente da porta, não';
    return null;
  }
  let gesto = null;
  function ligarPonteiro() {
    tela.addEventListener('pointerdown', (ev) => {
      if (ev.button === 2) return;
      tela.focus({ preventScroll: true });
      tela.setPointerCapture(ev.pointerId);
      const p = mundo(ev.offsetX, ev.offsetY);
      const ficha = App.modo === 'mestre' && App.ferramenta === 'olhar' && ev.button === 0 ? fichaEm(p.x, p.y) : null;
      gesto = { X: ev.offsetX, Y: ev.offsetY, cam: { ...Mapa.cam }, mexeu: false, pinta: !ficha && App.ferramenta !== 'olhar' && App.modo === 'mestre' && ev.button === 0, antes: App.fotoDoPincel(), tocou: new Set() };
      if (ficha) { gesto.ficha = ficha; gesto.de = { x: ficha.x, y: ficha.y }; gesto.dx = ficha.x - p.x; gesto.dy = ficha.y - p.y; ficha.alvo = null; ficha.cam = null; }
      if (gesto.pinta) pintar(p, gesto);
    });
    tela.addEventListener('pointermove', (ev) => {
      const p = mundo(ev.offsetX, ev.offsetY);
      if (gesto) {
        const dx = ev.offsetX - gesto.X, dy = ev.offsetY - gesto.Y;
        if (Math.hypot(dx, dy) > 4) gesto.mexeu = true;
        if (gesto.pinta) { pintar(p, gesto); mostrarDica(ev, p); return; }
        if (gesto.ficha) { if (gesto.mexeu) arrastarFicha(gesto, p); return; }
        if (gesto.mexeu && App.modo === 'mestre') { Mapa.cam.x = gesto.cam.x - dx / Mapa.cam.esc; Mapa.cam.y = gesto.cam.y - dy / Mapa.cam.esc; App.mexeuNaVista(); tela.style.cursor = 'grabbing'; }
        return;
      }
      mostrarDica(ev, p);
    });
    const fim = (ev) => {
      if (!gesto) return;
      const p = mundo(ev.offsetX, ev.offsetY), g0 = gesto; gesto = null; tela.style.cursor = '';
      if (g0.pinta) { App.fecharPincelada(g0.antes, g0.tocou); return; }
      if (g0.ficha) { soltarFicha(g0); return; }
      if (g0.mexeu) return;
      clicar(p, ev);
    };
    tela.addEventListener('pointerup', fim);
    tela.addEventListener('pointercancel', () => { gesto = null; });
    tela.addEventListener('pointerleave', () => { dica.classList.remove('visivel'); Mapa.hover = null; });
    tela.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      if (App.modo === 'jogadora') return;
      if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY) && !ev.ctrlKey) { Mapa.cam.x += ev.deltaX / Mapa.cam.esc; App.mexeuNaVista(); return; }
      const antes = mundo(ev.offsetX, ev.offsetY), f = Math.exp(-ev.deltaY * 0.0015);
      Mapa.cam.esc = Math.max(escMin(), Math.min(ESC_MAX, Mapa.cam.esc * f));
      const depois = mundo(ev.offsetX, ev.offsetY);
      Mapa.cam.x += antes.x - depois.x; Mapa.cam.y += antes.y - depois.y; App.mexeuNaVista();
    }, { passive: false });
    tela.addEventListener('contextmenu', (ev) => ev.preventDefault());
    tela.addEventListener('keydown', (ev) => {
      const passo = 60 / Mapa.cam.esc, mov = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key];
      if (mov && App.modo === 'mestre') { ev.preventDefault(); Mapa.cam.x += mov[0]; Mapa.cam.y += mov[1]; App.mexeuNaVista(); }
      else if (ev.key === '+' || ev.key === '=') { Mapa.zoom(1.25); } else if (ev.key === '-') { Mapa.zoom(0.8); }
    });
  }
  function arrastarFicha(g0, p) {
    const a = g0.ficha, x = p.x + g0.dx, y = p.y + g0.dy, k = C.casa(x, y);
    Mapa.arrastando = a; tela.style.cursor = 'grabbing'; dica.classList.remove('visivel');
    if (!C.andavel(App.cid, k)) return; // parede, móvel ou água: a ficha espera no último lugar bom
    a.x = x; a.y = y;
  }
  function soltarFicha(g0) {
    const a = g0.ficha, de = g0.de; Mapa.arrastando = null;
    if (!g0.mexeu) { App.recado(a.nome + ': arraste para mover a ficha. Dentro de um prédio, ele abre.', ''); return; }
    const sala = G.salaDe(App.cid, a.x, a.y);
    window.UI.Desfazer.guardar('ficha', 'Moveu ' + a.nome + (sala ? ' para dentro de ' + sala.nome : '') + '.', () => { a.x = de.x; a.y = de.y; a.alvo = null; a.cam = null; return a.nome + ' voltou para onde estava.'; });
    if (sala) App.seguirSala(sala.id);
  }
  Mapa.zoom = (k) => { if (App.modo === 'jogadora') return; Mapa.cam.esc = Math.max(escMin(), Math.min(ESC_MAX, Mapa.cam.esc * k)); App.mexeuNaVista(); };
  function pintar(p, gesto) {
    const ferr = App.ferramenta;
    if (ferr === 'casas') {
      const k = C.casa(p.x, p.y); if (k < 0 || gesto.tocou.has(k)) return;
      if (casaPode(p.x, p.y) || App.cid.casas.has(k)) return;
      gesto.tocou.add(k); App.porCasa(k, true);
      return;
    }
    const k = C.casa(p.x, p.y);
    if (ferr === 'borracha' && k >= 0 && App.cid.casas.has(k)) { if (!gesto.tocou.has(k)) { gesto.tocou.add(k); App.porCasa(k, false); } return; }
    const a = predioEm(p.x, p.y); if (!a || gesto.tocou.has(a.id)) return;
    gesto.tocou.add(a.id); App.pintarArea(a, ferr === 'borracha' ? null : App.pincel);
  }
  function clicar(p) {
    if (App.modo === 'jogadora') { if (!G.mandar(App.sim, App.cid, App.bia, p.x, p.y)) App.recado('A Bia não chega ali: não há caminho pela rua nem por porta.', 'ruim'); return; }
    const f = figuranteEm(p.x, p.y);
    if (f) { Mapa.falarCom(f); return; }
    Mapa.fecharCartao();
    const a = predioEm(p.x, p.y);
    App.selecionar(a ? a.id : null);
  }
  function mostrarDica(ev, p) {
    let txt = '';
    if (App.modo === 'jogadora') txt = 'Clique para a Bia andar';
    else if (App.ferramenta === 'casas') { const k = C.casa(p.x, p.y), nao = k >= 0 && App.cid.casas.has(k) ? 'Já tem casa aqui' : casaPode(p.x, p.y); txt = nao || 'Pôr casa (+6 moradores no bairro)'; dica.dataset.tom = nao ? 'ruim' : ''; }
    else {
      dica.dataset.tom = '';
      const fi = App.ferramenta === 'olhar' && fichaEm(p.x, p.y);
      tela.style.cursor = fi ? 'grab' : '';
      const f = !fi && App.ferramenta === 'olhar' && figuranteEm(p.x, p.y);
      const a = !f && !fi && predioEm(p.x, p.y);
      if (fi) txt = 'Arrastar ' + fi.nome;
      else if (f) txt = App.censo.consultados[f.idCenso] ? 'Falar de novo (já tem nome)' : 'Falar com esta pessoa';
      else if (a && App.ferramenta === 'pincel') txt = 'Pintar ' + a.nome + ' de ' + App.cid.bairros[App.pincel].nome;
      else if (a && App.ferramenta === 'borracha') txt = a.bairro ? 'Tirar ' + a.nome + ' do bairro ' + App.cid.bairros[a.bairro].nome : a.nome + ' já está sem bairro';
      else if (a) txt = a.nome + (a.bairro ? ' · ' + App.cid.bairros[a.bairro].nome : ' · sem bairro');
      Mapa.hover = a ? a.id : null;
    }
    if (!txt) { dica.classList.remove('visivel'); return; }
    dica.textContent = txt; dica.style.transform = 'translate(' + Math.round(ev.offsetX + 14) + 'px,' + Math.round(ev.offsetY + 16) + 'px)'; dica.classList.add('visivel');
  }

  // ------------------------------------------------------------------ "falo com aquele ali"
  Mapa.falando = null;
  Mapa.falarCom = (f) => {
    const area = App.cid.areas[f.ai], r = Censo.consultar(App.censo, f.bairro, f.n);
    r.ficha.area = area.id; r.ficha.vaga = f.vaga;
    Mapa.falando = f;
    montarCartao(f, r);
    if (r.nova) App.recado(r.pessoa.primeiro + ' ganhou nome e ficou guardado: ' + Censo.quantosConsultados(App.censo) + ' com nome, de ' + Censo.total(App.censo).toLocaleString('pt-BR') + ' moradores.', 'bom');
    App.censoMudou();
  };
  Mapa.fecharCartao = () => { if (cartaoNo) { cartaoNo.remove(); cartaoNo = null; } Mapa.falando = null; };
  function montarCartao(f, r) {
    Mapa.fecharCartao(); Mapa.falando = f;
    const p = r.pessoa, ficha = r.ficha, cid = App.cid, area = cid.areas[f.ai];
    const rosto = el('canvas.pessoa__rosto', { width: '192', height: '192', role: 'img', 'aria-label': 'Rosto de ' + p.nome });
    Ar.retrato(rosto, p, f.roupa, (cid.bairros[p.bairro] || cid.proprio).cor);
    const lembra = Censo.lembrancas(App.censo, p.id);
    const id = window.UI.novoId(), campo = el('input.gr-entrada', { id, maxlength: String(Censo.MEMORIA_MAX), placeholder: 'Ex.: vocês pagaram a rodada', value: Censo.memoriaDaSessao(App.censo, p.id) });
    campo.addEventListener('input', () => { Censo.lembrar(App.censo, p.id, campo.value); App.censoMudou(); });
    const atalho = (t) => el('button.gr-chip.gr-chip--p', { aoClicar: () => { campo.value = t; Censo.lembrar(App.censo, p.id, t); App.censoMudou(); campo.focus(); } }, t);
    const fechar = el('button.gr-bt.gr-bt--ico.gr-bt--p', { title: 'Fechar (Esc)', 'aria-label': 'Fechar', aoClicar: () => { Mapa.fecharCartao(); tela.focus(); } }, ic('x'));
    const selo = r.nova ? el('span.pessoa__selo.pessoa__selo--novo', null, 'Ganhou nome agora: fica guardado') : el('span.pessoa__selo', null, 'Tem nome desde a sessão ' + ficha.desde);
    cartaoNo = el('section.pessoa', { role: 'dialog', 'aria-label': 'Conversa com ' + p.nome },
      el('div.pessoa__cab', null, rosto, el('div.pessoa__quem', null, el('h3', null, p.nome), el('p', null, cap(p.oficio) + ', ' + p.idade + ' anos'), selo), fechar),
      el('dl.pessoa__dados', null, el('dt', null, 'Mora'), el('dd', null, p.casa), el('dt', null, 'Bairro'), el('dd', null, (cid.bairros[p.bairro] || { nome: 'sem bairro' }).nome + ', visto em ' + area.nome), el('dt', null, 'Jeito'), el('dd', null, cap(p.traco))),
      lembra.length ? el('div.pessoa__lembra', null, ...lembra.map((m) => el('p', null, ic('relogio'), el('span', null, 'Lembra: ' + minusc(m.texto) + ' (sessão ' + m.sessao + ')')))) : null,
      el('div.gr-campo', null, el('label.gr-campo__rot', { for: id }, 'O que vai lembrar desta sessão'), campo, el('div.gr-linha', null, atalho('Vocês pagaram a rodada'), atalho('Vocês foram grossos'), atalho('Vocês salvaram o gato dela'))),
      el('div.pessoa__fim', null, el('button.gr-bt.gr-bt--p', { aoClicar: () => { Censo.esquecer(App.censo, p.id); Mapa.fecharCartao(); App.censoMudou(); App.recado(p.nome + ' saiu do censo. Se alguém falar com essa vaga de novo, ela volta como gente nova, sem memória.', ''); } }, ic('lixo'), 'Tirar do censo'), el('small', null, 'Sessão ' + App.censo.sessao)));
    cartaoNo.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); Mapa.fecharCartao(); tela.focus(); } });
    vidro.append(cartaoNo);
    const s = naTela(f.x, f.y), cw = 320, ch = cartaoNo.offsetHeight || 380;
    const x = s.X + 24 + cw > W ? s.X - cw - 24 : s.X + 24, y = Math.max(54, Math.min(H - ch - 64, s.Y - ch / 2));
    cartaoNo.style.left = Math.max(8, x) + 'px'; cartaoNo.style.top = y + 'px';
    cartaoNo.style.transformOrigin = (x < s.X ? 'right' : 'left') + ' center';
    fechar.focus({ preventScroll: true });
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const minusc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  Mapa.cartaoAberto = () => !!cartaoNo;

  /** Acha a pessoa do censo no mapa: se ela é boneco agora, abre a conversa; se não, mostra a área onde ela aparece. */
  Mapa.acharPessoa = (ficha) => {
    const f = App.sim.fig.find((q) => q.idCenso === ficha.id);
    if (f) { Mapa.irPara(f.x, f.y, 40); setTimeout(() => Mapa.falarCom(f), 60); return true; }
    const a = ficha.area && C.porId(App.cid, ficha.area);
    if (a) { Mapa.irPara((a.r[0] + a.r[2]) / 2, (a.r[1] + a.r[3]) / 2, 30); App.selecionar(a.id); }
    return false;
  };

  Mapa.nos = () => ({ barra: barraNo, roda: rodaNo, vidro, tela });
  Mapa.p95 = () => { const q = [...Mapa.quadros].sort((a, b) => a - b); return q.length ? q[Math.floor(q.length * 0.95)] : 0; };
  window.Mapa = Mapa;
})();
