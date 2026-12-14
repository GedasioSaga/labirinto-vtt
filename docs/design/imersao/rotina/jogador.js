/*
 * A tela do jogador. Só desenha o que está em `j.vista` (gente.js monta). O que o mestre sabe a mais não chega aqui.
 * O chão é o mapa parado SEM a porta secreta, recortado pelo que a ficha já viu.
 */
(function () {
  'use strict';
  const { el, ic, telaViva, Movimento } = window.UI;
  const V = window.Vida, G = window.Gente, C = window.Contas, Arte = window.Arte, App = window.App;
  const { L, A } = window.Forte;
  const TAU = Math.PI * 2;

  const Jogador = {};
  let t, cam, aviso, acoes, porque, folego, abas, vidro, fimNo, rumo;
  const cache = window.Camera.cacheDoMapa(false);
  const portas = new Map();
  let mem = null, memDe = '', memNova = 0, mascara = null, luzida = null, escuros = {}, arrasto = null, mira = null, pulso = 0;

  Jogador.montar = (caixa) => {
    const canvas = el('canvas.mapa', { tabIndex: 0, role: 'application', 'aria-label': 'Mapa do jogador. Arraste a ficha, clique no chão ou use as setas para andar.' });
    vidro = el('div.vidro.vidro--jogador', null, canvas);
    aviso = window.UI.el('p.pp-aviso', { role: 'status' });
    porque = el('p.pp-porque', { role: 'status', hidden: true });
    folego = el('div.pp-folego', { hidden: true }, el('span', null, 'Fôlego'), el('i', null, el('b')));
    acoes = el('div.pp-acoes');
    fimNo = el('div.pp-fim', { role: 'dialog', 'aria-label': 'Fim da travessia', hidden: true });
    rumo = el('p.pp-rumo', { hidden: true }, ic('rumo'), el('span'));
    vidro.append(rumo, porque, el('div.pp-baixo', null, folego, acoes), aviso, fimNo);
    abas = el('div.gr-seg', { role: 'group', 'aria-label': 'De quem é a tela' });
    caixa.append(el('div.tela__cab', null, el('h2', null, 'Tela do jogador'), abas), vidro);
    t = telaViva(canvas, () => { mascara = null; luzida = null; if (App.m && !Jogador.pronto) { Jogador.pronto = true; Jogador.centrar(); } });
    cam = window.Camera.criarCamera(t);
    Jogador.canvas = canvas; Jogador.cam = cam;
    canvas.addEventListener('pointerdown', apertar); canvas.addEventListener('pointermove', mover); canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', () => { arrasto = null; });
    canvas.addEventListener('pointerleave', () => { if (!arrasto) mira = null; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); Jogador.zoom = Math.max(0.7, Math.min(1.7, (Jogador.zoom || 1) * Math.exp(-e.deltaY * 0.0015))); }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      if (e.key === 'Escape' && App.jogando === 'pedra') { App.jogando = null; e.stopPropagation(); return; }
      if (!d) return; e.preventDefault(); const j = App.jogador(); if (!j.mov) andar(j.x + d[0], j.y + d[1]);
    });
  };
  /**
   * Chegou, ou o mestre prendeu a Ana ou abriu a batalha: a tela do jogador diz como foi, e a do mestre fica aberta.
   * Alcançar sozinho nunca chega aqui. "Viram a Ana" conta as vezes que "Te viram" apareceu nesta tela.
   */
  Jogador.mostrarFim = (q, placar) => {
    const vistas = q.vistas === 0 ? 'Ninguém viu a Ana.' : q.vistas === 1 ? 'Viram a Ana 1 vez.' : 'Viram a Ana ' + q.vistas + ' vezes.';
    const deNovo = el('button.gr-bt.gr-bt--primario', { aoClicar: App.deNovo }, ic('inicio'), 'De novo');
    const quem = q.por ? q.por.nome : 'O guarda', segundos = q.seg === 1 ? '1 segundo. ' : q.seg + ' segundos. ';
    const como = q.fim === 'chegou' ? 'Em ' + segundos : (q.como === 'luta' ? quem + ' a alcançou e começou a luta, em ' : quem + ' a prendeu em ') + segundos;
    const escapou = q.escapou ? (q.escapou === 1 ? ' Escapou 1 vez.' : ' Escapou ' + q.escapou + ' vezes.') : '';
    fimNo.dataset.fim = q.fim;
    fimNo.replaceChildren(el('h3', null, q.fim === 'chegou' ? 'Ana chegou' : 'Ana foi pega'), el('p', null, como + vistas + escapou), el('p.pp-fim__placar', null, 'Até agora: chegou ' + placar.chegou + ', pega ' + placar.pega + '.'), el('div.gr-linha', null, deNovo, el('button.gr-bt', { aoClicar: () => { fimNo.hidden = true; vidro.classList.remove('vidro--fim'); t.canvas.focus({ preventScroll: true, focusVisible: false }); } }, 'Ver o mapa')));
    fimNo.hidden = false; vidro.classList.add('vidro--fim'); aviso.classList.remove('visivel'); deNovo.focus({ preventScroll: true, focusVisible: false });
  };
  Jogador.limpar = () => { porque.n = undefined; fimNo.hidden = true; vidro.classList.remove('vidro--fim'); mem = null; memDe = ''; escuros = {}; portas.clear(); arrasto = null; };
  Jogador.centrar = () => { const j = App.jogador(); cam.x = j.x; cam.y = j.y; };
  const ponto = (e) => { const r = t.canvas.getBoundingClientRect(); return cam.mundo(e.clientX - r.left, e.clientY - r.top); };
  let relogio = 0;
  function dizer(txt) { if (!txt) return; aviso.textContent = txt; aviso.classList.add('visivel'); clearTimeout(relogio); relogio = setTimeout(() => aviso.classList.remove('visivel'), 2400); }
  Jogador.dizer = dizer;

  function andar(x, y) { App.soltarRoteiro(); const j = App.jogador(); j.lembra = false; const r = V.moverJogador(App.m, j, x, y); if (!r.ok) dizer(r.porque); else App.mexeu = true; return r; }
  function apertar(e) {
    if (e.button !== 0) return;
    const [x, y] = ponto(e), j = App.jogador();
    t.canvas.setPointerCapture(e.pointerId);
    if (App.jogando === 'pedra') { App.soltarRoteiro(); const r = V.jogarPedra(App.m, j, x, y); if (r.ok) App.jogando = null; else dizer(r.porque); return; }
    const p = portaPerto(x, y);
    if (p && Math.hypot((p.dir === 'v' ? p.x : p.x + 0.5) - j.x, (p.dir === 'v' ? p.y + 0.5 : p.y) - j.y) <= 1.8) { App.soltarRoteiro(); const r = V.portaDoJogador(App.m, j, p.i); if (!r.ok) dizer(r.porque); return; }
    arrasto = { na: Math.hypot(x - j.x, y - j.y) < 0.8, x, y, porta: p, x0: x, y0: y }; prever(x, y);
  }
  function mover(e) {
    const [x, y] = ponto(e), j = App.jogador(); mira = { x, y };
    if (arrasto) { prever(x, y); return; }
    t.canvas.style.cursor = App.jogando === 'pedra' ? 'crosshair' : Math.hypot(x - j.x, y - j.y) < 0.6 ? 'grab' : portaPerto(x, y) ? 'pointer' : 'default';
  }
  /** Dá para ir aonde já viu. E à sala da chegada, porque o contorno dela está na tela: a porta abre quando a ficha passa. */
  const conhece = (x, y) => { const m = App.m, j = App.jogador(); if (!C.dentro(x, y)) return false; const s = m.meta && m.mapa.salas.find((q) => q.id === m.meta); return !!j.explorado[C.casa(x, y)] || (!!s && x > s.r[0] && x < s.r[2] && y > s.r[1] && y < s.r[3]); };
  function prever(x, y) { arrasto.x = x; arrasto.y = y; const j = App.jogador(), k = C.dentro(x, y) ? C.casa(x, y) : -1; if (k === arrasto.k) return; arrasto.k = k; arrasto.c = conhece(x, y) ? V.caminhoDoJogador(App.m, j, x, y) : null; }
  function soltar() { if (!arrasto) return; const q = arrasto; arrasto = null; if (q.porta && Math.hypot(q.x - q.x0, q.y - q.y0) < 0.5) { ateAPorta(q.porta); return; } if (!q.c) { const j = App.jogador(); if (Math.hypot(q.x - j.x, q.y - j.y) > 0.6) dizer(conhece(q.x, q.y) ? 'Não dá para chegar aí.' : 'Você ainda não viu esse lugar. Porta fechada abre com um clique.'); return; } if (q.c.d > 0.3) andar(q.x, q.y); }
  /** Clicar numa porta de longe leva até ela. O clique seguinte abre. */
  function ateAPorta(p) {
    const j = App.jogador(), lados = p.dir === 'v' ? [[p.x - 0.5, p.y + 0.5], [p.x + 0.5, p.y + 0.5]] : [[p.x + 0.5, p.y - 0.5], [p.x + 0.5, p.y + 0.5]];
    const c = lados.filter(([x, y]) => j.explorado[C.casa(x, y)]).map(([x, y]) => ({ x, y, c: V.caminhoDoJogador(App.m, j, x, y) })).filter((q) => q.c).sort((a, b) => a.c.d - b.c.d)[0];
    if (c) andar(c.x, c.y); else dizer('Não dá para chegar aí.');
  }
  const portaPerto = (x, y) => (App.jogador().vista ? App.jogador().vista.portas : []).find((p) => Math.hypot((p.dir === 'v' ? p.x : p.x + 0.5) - x, (p.dir === 'v' ? p.y + 0.5 : p.y) - y) < 0.45);

  // ------------------------------------------------------------------ botões de baixo
  const bts = {};
  function botao(id, icone, rot, faz, mais) {
    let b = bts[id]; const cara = rot + icone + JSON.stringify(mais || {});
    if (!b || b.cara !== cara) { const n = el('button.pp-bt', { disabled: !!(mais && mais.parado), 'aria-pressed': mais && mais.ligado !== undefined ? String(mais.ligado) : undefined, aoClicar: () => bts[id].faz() }, ic(icone), el('span', null, rot)); n.cara = cara; if (b && b.parentNode) { const tinha = document.activeElement === b; b.replaceWith(n); if (tinha) n.focus(); } b = bts[id] = n; }
    b.faz = faz; return b;
  }
  function botoes() {
    const m = App.m, j = App.jogador(), v = j.vista, lista = [];
    const vai = (f) => () => { App.soltarRoteiro(); const r = f(); if (r && !r.ok) dizer(r.porque); App.mexeu = true; };
    if (j.escondido) lista.push(botao('sair', 'olho', 'Sair do esconderijo', vai(() => { V.sairDoEsconderijo(m, j); })));
    else {
      const o = m.mapa.moveis.filter((q) => q.esconde && V.aoAlcance(m, j, q, 1.2))[0];
      if (o) lista.push(botao('esc', 'esconder', 'Esconder: ' + o.nome, vai(() => V.esconder(m, j, o.id))));
      else if (m.cfg.furtividade && !App.jogo) lista.push(botao('pede', 'esconder', j.deixado ? 'Escondida' : m.avisos.has('pede' + j.id) ? 'Pedido feito' : 'Pedir para se esconder', vai(() => App.pedirEsconder(j)), { parado: j.deixado || m.avisos.has('pede' + j.id) }));
      const espera = Math.ceil(j.pedraEm - m.tj);
      lista.push(botao('pedra', 'pedra', espera > 0 ? 'Pedra: ' + espera + ' s' : App.jogando === 'pedra' ? 'Clique onde cai' : 'Jogar pedra', () => { App.jogando = App.jogando === 'pedra' ? null : 'pedra'; }, { parado: espera > 0, ligado: App.jogando === 'pedra' }));
      if (!m.sinoCortado && V.aoAlcance(m, j, m.mapa.movelPorId.get('sino'), 1.6)) lista.push(botao('corda', 'tesoura', 'Cortar a corda', vai(() => V.cortarCorda(m, j))));
    }
    if (v && (v.periodo === 'N' || j.cena === 'cisterna' || j.lanterna)) lista.push(botao('lant', 'lanterna', 'Lanterna', () => { j.lanterna = !j.lanterna; j.chaveVisao = ''; }, { ligado: j.lanterna }));
    if (lista.length !== acoes.children.length || lista.some((b, i) => acoes.children[i] !== b)) acoes.replaceChildren(...lista);
  }
  Jogador.lento = () => {
    const m = App.m, j = App.jogador(), v = j.vista; if (!v) return;
    botoes();
    const chave = m.jogadores.map((q) => q.id).join() + App.jog;
    if (abas.chave !== chave) { abas.chave = chave; abas.replaceChildren(...m.jogadores.map((q) => el('button.gr-seg__op', { 'aria-checked': String(q.id === App.jog), aoClicar: () => App.verJogador(q.id) }, el('i.bolinha', { estilo: { background: q.cor } }), q.nome))); }
    // dentro da sala da chegada, quanto falta. A conta usa só o que esta tela mostra
    const falta = m.meta && !j.chegou && typeof j.dentroDesde === 'number' ? Math.ceil(window.Robo.SEG_DENTRO - (m.t - j.dentroDesde)) : 0;
    const dizPorque = v.eu.segurado ? 'Um guarda prendeu você. Só o mestre solta.' : v.alcancada ? v.alcancada + ' te alcançou…' : v.porque || (falta > 0 ? 'No Comando. Fique mais ' + (falta === 1 ? '1 segundo.' : falta + ' segundos.') : null);
    // cada "Te viram" é uma vez nova na tela, mesmo com a frase igual à de antes: a faixa entra de novo
    const nova = !!v.porque && !v.alcancada && !v.eu.segurado && v.porqueN !== porque.n;
    if (nova) { porque.n = v.porqueN; porque.hidden = true; void porque.offsetWidth; }
    porque.hidden = !dizPorque; porque.classList.toggle('pp-porque--calmo', !v.eu.segurado && !v.alcancada && !v.porque); if (dizPorque && porque.textContent !== dizPorque) porque.textContent = dizPorque;
    folego.hidden = v.folego === undefined; if (v.folego !== undefined) folego.querySelector('b').style.transform = 'scaleX(' + v.folego + ')';
    vidro.classList.toggle('fugindo', v.perseguido);
  };

  // ------------------------------------------------------------------ desenhar
  /** O que já viu fica guardado, apagado: recorta o mapa pela máscara das casas exploradas. */
  function memoria(j, parado, agora) {
    const chave = App.vezes + j.id + parado.width;
    if (chave === memDe && (!j.novoExplorado || agora - memNova < 90)) return;
    memDe = chave; memNova = agora; j.novoExplorado = false;
    const w = Math.round(parado.width / 2), h = Math.round(parado.height / 2);
    if (!mem || mem.width !== w) mem = Arte.nova(w, h);
    const p = Arte.nova(L, A), q = p.getContext('2d'), img = q.createImageData(L, A);
    for (let i = 0; i < L * A; i++) if (j.explorado[i]) img.data[i * 4 + 3] = 255;
    q.putImageData(img, 0, 0);
    const g = mem.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.drawImage(p, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.drawImage(parado, 0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }

  Jogador.desenhar = (alfa, dt) => {
    const m = App.m, j = App.jogador(), v = j.vista, g = t.ctx; if (!t.w || !v) return;
    const calmo = Movimento.reduzido, tempo = App.tempo, agora = performance.now();
    const salto = Math.hypot(j.x - j.px, j.y - j.py) > 3, ex = salto ? j.x : j.px + (j.x - j.px) * alfa, ey = salto ? j.y : j.py + (j.y - j.py) * alfa;
    const alvoE = Math.max(18, Math.min(44, Math.min(t.w / 15, t.h / 15))) * (Jogador.zoom || 1);
    cam.e += (alvoE - cam.e) * (calmo ? 1 : 1 - Math.exp(-dt * 10));
    if (Math.hypot(cam.x - ex, cam.y - ey) > 12 || calmo) { cam.x = ex; cam.y = ey; } else { const k = 1 - Math.exp(-dt * 7); cam.x += (ex - cam.x) * k; cam.y += (ey - cam.y) * k; }
    const e = cam.e * t.dpr, parado = cache.pegar(m.mapa, e);
    memoria(j, parado, agora);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    cam.aplicar(g); g.imageSmoothingQuality = 'low';
    const r = window.Forte.CENAS[j.cena];
    g.save(); g.beginPath(); g.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); g.clip(); g.globalAlpha = v.periodo === 'N' ? 0.2 : 0.3; g.drawImage(mem, 0, 0, L, A); g.restore();

    // o que a ficha enxerga agora, com a luz da hora
    if (!luzida || luzida.width !== g.canvas.width || luzida.height !== g.canvas.height) { luzida = Arte.nova(g.canvas.width, g.canvas.height); mascara = Arte.nova(g.canvas.width, g.canvas.height); }
    const lg = luzida.getContext('2d'); lg.globalCompositeOperation = 'source-over'; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, luzida.width, luzida.height); cam.aplicar(lg);
    lg.save(); lg.beginPath(); lg.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); lg.clip();
    lg.drawImage(parado, 0, 0, L, A);
    const ch = v.periodo; if (!escuros[ch]) escuros[ch] = Arte.escuro(m.mapa, m.luz[ch], ch, 1.24);
    lg.drawImage(escuros[ch], 0, 0, L, A);
    if (ch !== 'D' || j.cena === 'cisterna') { for (const o of m.mapa.moveis) if (o.tipo === 'lampiao' || o.tipo === 'fornalha') Arte.brilho(lg, o.x + o.w / 2, o.y + 0.5, 3.6, ch === 'N' ? 0.4 : 0.18); Arte.brilho(lg, ex, ey, j.lanterna ? 7 : 4, j.lanterna ? 0.55 : 0.16); }
    for (const f of v.fichas) if (f.luz) Arte.brilho(lg, f.x, f.y, 3.6, 0.4);
    lg.restore();
    const mg = mascara.getContext('2d'); mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, mascara.width, mascara.height); cam.aplicar(mg);
    const pts = C.leque(m.mapa, ex, ey, 14, 0, TAU, 200); mg.beginPath(); for (let i = 0; i < pts.length; i += 2) mg[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); mg.closePath(); mg.fillStyle = mg.strokeStyle = '#fff'; mg.lineJoin = 'round'; mg.lineWidth = 0.34; mg.fill(); mg.stroke();
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'destination-in'; lg.drawImage(mascara, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(luzida, 0, 0); cam.aplicar(g);

    for (const p of v.portas) { const alvo = p.aberta ? 1 : 0; let k = portas.get(p.i) ?? alvo; k = calmo ? alvo : k + (alvo - k) * (1 - Math.exp(-dt * 16)); portas.set(p.i, k); g.globalAlpha = p.lembrada ? 0.35 : 1; Arte.porta(g, p, { quanto: k }); g.globalAlpha = 1; }
    if (v.alarme) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(214,40,32,' + (calmo ? 0.14 : 0.1 + 0.08 * Math.sin(tempo * 5)) + ')'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); }

    chegada(g, m, e, j);
    const px = (o) => o.px + (o.x - o.px) * alfa, py = (o) => o.py + (o.y - o.py) * alfa;
    const eu = { vx: ex, vy: ey, fixo: true };
    for (const f of [...v.fichas, ...v.colegas]) { f.vx = px(f); f.vy = py(f); }
    Arte.separar([eu, ...v.fichas, ...v.colegas]);
    if (v.furtividade) olhares(g, m, v, pts);
    for (const f of v.figurantes) { f.anda = Math.abs(f.x - f.px) + Math.abs(f.y - f.py) > 0.01 && !calmo; Arte.figurante(g, f, px(f), py(f), e, tempo); }
    const pxl = t.dpr, nomes = [], evita = [], T = g.getTransform(), nome = (txt, x, y, cor, quem) => nomes.push({ id: 'ver:' + (quem || txt), txt, x, y, r: 0.56, cor });
    for (const f of v.fichas) if (f.marca || f.fala || f.grau) { const X = f.vx * T.a + T.e, Y = f.vy * T.d + T.f, w = T.a * 0.6; if (f.fala && !f.marca) { f.baixo = Arte.balaoEmbaixo(f, f.fala, [eu, ...v.fichas, ...v.colegas]); evita.push(Arte.medidaDoBalao(g, f.fala, f.vx, f.vy, e, f.baixo).caixa); } else evita.push([X - w, Y - T.a * 1.6, X + w, Y - T.a * 0.5, 60]); }
    if (!j.escondido) nome(j.deixado ? j.nome + ', escondida' : j.nome, ex, ey, '#dbe8ff', j.nome);
    for (const f of v.fichas) { Arte.ficha(g, f, f.vx, f.vy, e, {}); if (!f.deitado) nome(f.nome, f.vx, f.vy, '#f4efe2'); if (f.grau) medidor(g, f.vx, f.vy, f.grau); }
    for (const c of v.colegas) { Arte.ficha(g, { ...c, ang: 0 }, c.vx, c.vy, e, {}); nome(c.nome, c.vx, c.vy, '#dbe8ff'); }
    for (const s of v.silhuetas) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.07; g.setLineDash([0.18, 0.14]); Arte.bola(g, s.x, s.y, 0.42); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill(); Arte.escrever(g, 'acha que está aqui', s.x, s.y - 0.75, Math.max(10.5 * pxl, e * 0.34), '#fff', 'rgba(0,0,0,.8)', 500); }

    if (arrasto && arrasto.c) caminho(g, m, j, e);
    else if (j.mov) { g.strokeStyle = 'rgba(160,200,255,.6)'; g.lineWidth = 0.08; g.setLineDash([0.2, 0.2]); g.beginPath(); g.moveTo(ex, ey); for (let i = j.mov.i; i < j.mov.pts.length; i++) g.lineTo(j.mov.pts[i][0], j.mov.pts[i][1]); g.stroke(); g.setLineDash([]); }
    if (App.jogando === 'pedra') { g.strokeStyle = 'rgba(243,186,102,.85)'; g.lineWidth = 0.07; g.setLineDash([0.3, 0.2]); Arte.bola(g, ex, ey, 6); g.stroke(); g.setLineDash([]); if (mira) { const ok = Math.hypot(mira.x - j.x, mira.y - j.y) <= 6 && C.dentro(mira.x, mira.y) && C.veReto(m.mapa, j.x, j.y, mira.x, mira.y); g.strokeStyle = ok ? Arte.LATAO : 'rgba(226,100,90,.9)'; Arte.bola(g, mira.x, mira.y, 0.35); g.stroke(); } }
    pedras(g, j, tempo, calmo);

    if (j.escondido) { const o = m.mapa.movelPorId.get(j.escondido); g.strokeStyle = j.cor; g.lineWidth = 0.1; g.setLineDash([0.25, 0.16]); Arte.caixa(g, o.x - 0.12, o.y - 0.12, o.w + 0.24, o.h + 0.24, 0.2); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.7; Arte.ficha(g, j, o.x + o.w / 2, o.y + o.h / 2, e * 0.8, {}); g.globalAlpha = 1; nome(j.nome + ', escondida', o.x + o.w / 2, o.y + o.h / 2 + 0.2, '#dbe8ff', j.nome); } else { if (App.convite('ana')) Arte.chamar(g, ex, ey, tempo, calmo || m.tj > Arte.CHAMA_POR); if (j.deixado) g.globalAlpha = 0.55; Arte.ficha(g, j, ex, ey, e, {}); g.globalAlpha = 1; }
    evita.push([0, g.canvas.height - (v.folego === undefined ? 56 : 92) * pxl, g.canvas.width, g.canvas.height, 40]); // os botões de baixo e a barra do fôlego
    Arte.rotulos(g, nomes, Math.max(11 * pxl, Math.min(14 * pxl, e * 0.42)), evita);
    for (const f of v.fichas) { if (f.marca) Arte.marca(g, f.marca, f.vx, f.vy, e, 1, true); else if (f.fala) Arte.balao(g, f.fala, f.vx, f.vy, e, 1, f.baixo); }
    for (const s of v.sons) somNaTela(g, s, ex, ey, m.tj, calmo);
    if (v.luta) Arte.escrever(g, 'Luta por perto', cam.x, cam.y - t.h / cam.e / 2 + 0.9, 13 * pxl, '#ffb5a6', 'rgba(0,0,0,.85)', 700);
  };

  /**
   * Para onde o guarda olha. O leque perde força com a distância e some aos poucos: mostra o lado, não onde o olhar acaba.
   * Só aparece no chão que a própria ficha enxerga.
   */
  const OLHAR = 5.5;
  function olhares(g, m, v, meus) {
    const lista = v.fichas.filter((f) => f.leque); if (!lista.length) return;
    g.save(); g.beginPath(); for (let i = 0; i < meus.length; i += 2) g[i ? 'lineTo' : 'moveTo'](meus[i], meus[i + 1]); g.closePath(); g.clip();
    for (const f of lista) {
      const q = C.leque(m.mapa, f.x, f.y, OLHAR, f.ang, (f.leque * Math.PI) / 180, 28), cor = f.marca === '!' ? '240,110,90' : '255,240,205', forte = f.marca === '!' ? 0.46 : 0.36;
      const luz = g.createRadialGradient(f.vx, f.vy, 0.3, f.vx, f.vy, OLHAR); for (const [onde, k] of [[0, 1], [0.3, 0.72], [0.6, 0.32], [0.82, 0.09], [1, 0]]) luz.addColorStop(onde, 'rgba(' + cor + ',' + (forte * k).toFixed(3) + ')');
      g.beginPath(); g.moveTo(f.vx, f.vy); for (let i = 0; i < q.length - 2; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); g.fillStyle = luz; g.fill();
    }
    g.restore();
  }
  /** Para onde ir. O contorno da sala, no chão. Quando ela está fora da tela, uma placa no canto aponta o lado. */
  let rumoAntes = '';
  function chegada(g, m, e, j) {
    const s = m.meta && !j.chegou ? m.mapa.salas.find((q) => q.id === m.meta) : null, aqui = s && V.cenaDe(s.r[1]) === j.cena;
    if (aqui) { g.save(); g.strokeStyle = Arte.LATAO; g.lineWidth = 0.09; g.setLineDash([0.4, 0.28]); Arte.caixa(g, s.r[0] + 0.15, s.r[1] + 0.15, s.r[2] - s.r[0] - 0.3, s.r[3] - s.r[1] - 0.3, 0.25); g.stroke(); g.restore(); Arte.escrever(g, s.nome, (s.r[0] + s.r[2]) / 2, s.r[3] - 0.75, Math.max(12 * t.dpr, Math.min(15 * t.dpr, e * 0.42)), '#f6d9a6', 'rgba(0,0,0,.85)', 600); }
    const cx = s ? (s.r[0] + s.r[2]) / 2 : 0, cy = s ? (s.r[1] + s.r[3]) / 2 : 0, longe = !!s && (!aqui || Math.abs(cx - cam.x) > t.w / cam.e / 2 - 1.5 || Math.abs(s.r[3] - 0.75 - cam.y) > t.h / cam.e / 2 - 0.5); // o nome escrito na sala já está na tela? Então a placa sai
    const giro = longe && aqui ? Math.round((Math.atan2(cy - j.y, cx - j.x) * 180) / Math.PI) : null, chave = longe + '/' + giro; if (chave === rumoAntes) return; rumoAntes = chave;
    rumo.hidden = !longe; vidro.classList.toggle('vidro--rumo', longe); if (!longe) return;
    rumo.firstChild.style.display = giro === null ? 'none' : ''; if (giro !== null) rumo.firstChild.style.transform = 'rotate(' + giro + 'deg)';
    rumo.lastChild.textContent = giro === null ? s.nome + ', lá em cima' : s.nome;
  }
  /** Quatro degraus em volta do guarda: o quanto ele desconfia DE VOCÊ. */
  function medidor(g, x, y, grau) { for (let i = 0; i < 4; i++) { const a = -TAU / 4 + (i - 2) * 0.62 + 0.06; g.beginPath(); g.arc(x, y, 0.64, a, a + 0.5); g.lineWidth = 0.17; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke(); g.lineWidth = 0.11; g.strokeStyle = i < grau ? (grau === 4 ? Arte.BRASA : Arte.LATAO) : 'rgba(255,255,255,.28)'; g.stroke(); } }
  /** O barulho chega como um lado, nunca como um ponto. */
  function somNaTela(g, s, x, y, t0, calmo) { const i = t0 - s.t, some = Math.min(1, (5 - i) / 1.2), cor = s.tipo === 'alarme' || s.tipo === 'tiro' || s.tipo === 'grito' ? '255,130,108' : '255,214,140'; for (let k = 0; k < 3; k++) { const a = calmo ? 1 : Math.max(0, Math.min(1, i * 5 - k * 0.6)); g.strokeStyle = 'rgba(' + cor + ',' + (0.35 + s.forte * 0.6) * some * a * (1 - k * 0.22) + ')'; g.lineWidth = 0.12; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, 1.5 + k * 0.34, s.ang - 0.3 - k * 0.04, s.ang + 0.3 + k * 0.04); g.stroke(); } }
  /** O caminho do arrasto e o anel do passo: até onde vai soar, sem contar parede. */
  function caminho(g, m, j, e) {
    const c = arrasto.c, resta = V.folegoQueResta(m, j); let d = 0, x = c.ox, y = c.oy, fim = [x, y];
    g.lineWidth = 0.13; g.lineCap = 'round';
    for (const p of c.pts) { const q = Math.hypot(p[0] - x, p[1] - y), corre = Math.max(0, Math.min(q, resta - d)), k = q ? corre / q : 1, mx = x + (p[0] - x) * k, my = y + (p[1] - y) * k; g.strokeStyle = '#9fc4ff'; g.setLineDash([]); if (corre > 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.stroke(); } if (k < 1) { g.strokeStyle = 'rgba(159,196,255,.5)'; g.setLineDash([0.12, 0.24]); g.beginPath(); g.moveTo(mx, my); g.lineTo(p[0], p[1]); g.stroke(); } d += q; [x, y] = p; fim = p; }
    g.setLineDash([]); g.fillStyle = '#9fc4ff'; Arte.bola(g, fim[0], fim[1], 0.2); g.fill();
    let txt = V.casas(c.d);
    if (m.cfg.furtividade && m.cfg.barulhos.passo.modo) { const s = V.alcanceDoPasso(m, j, Math.min(c.d, 9)); g.fillStyle = 'rgba(159,196,255,.09)'; g.strokeStyle = 'rgba(159,196,255,.65)'; g.lineWidth = 0.06; Arte.bola(g, fim[0], fim[1], s); g.fill(); g.stroke(); txt += ' · soa até ' + s; }
    if (c.d > resta + 0.2) txt += ' · falta fôlego';
    Arte.escrever(g, txt, fim[0], fim[1] - 0.85, Math.max(12 * t.dpr, e * 0.4), '#e6f0ff', 'rgba(0,0,0,.85)', 600);
  }
  function pedras(g, j, tempo, calmo) { const p = App.pedra; if (!p) return; const k = ((tempo - p.em) * App.vel) / 0.35; if (k >= 1 || calmo) { App.pedra = null; return; } const x = p.x0 + (p.x - p.x0) * k, y = p.y0 + (p.y - p.y0) * k - Math.sin(k * Math.PI) * 0.9; if (p.jog !== j.id) return; g.fillStyle = '#cfc8ba'; g.strokeStyle = '#15110c'; g.lineWidth = 0.05; Arte.bola(g, x, y, 0.16); g.fill(); g.stroke(); }
  window.TelaDoJogador = Jogador;
})();
