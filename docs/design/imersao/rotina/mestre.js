/* A tela do mestre: o mapa inteiro, o nome de todo mundo, a mão dele, os avisos no canto, a barra do relógio e a lista de quem faz o quê. */
(function () {
  'use strict';
  const { el, ic, telaViva, Movimento } = window.UI;
  const V = window.Vida, G = window.Gente, C = window.Contas, Arte = window.Arte, App = window.App;
  const { L, CENAS } = window.Forte;
  const TAU = Math.PI * 2;
  const COR_HORA = { D: '#ffd67a', T: '#f09a5c', N: '#9db4f0' };

  // ------------------------------------------------------------------ câmera (serve às duas telas)
  function criarCamera(t, sup = 0, inf = 0) {
    // `sup` e `inf`: a faixa que a barra e as ferramentas cobrem; o mapa inteiro cabe entre elas
    const meio = () => (t.h + sup - inf) / 2, alto = () => t.h - sup - inf;
    const cam = { x: 15, y: 17, e: 16, ax: null, ay: 0, ae: 0 };
    cam.tela = (x, y) => [(x - cam.x) * cam.e + t.w / 2, (y - cam.y) * cam.e + meio()];
    cam.mundo = (px, py) => [(px - t.w / 2) / cam.e + cam.x, (py - meio()) / cam.e + cam.y];
    cam.cabe = (r, folga) => Math.min(t.w / (r.x1 - r.x0 + folga), alto() / (r.y1 - r.y0 + folga));
    cam.aplicar = (g) => g.setTransform(cam.e * t.dpr, 0, 0, cam.e * t.dpr, (t.w / 2 - cam.x * cam.e) * t.dpr, (meio() - cam.y * cam.e) * t.dpr);
    cam.prender = (r) => { const mx = t.w / cam.e / 2, my = alto() / cam.e / 2, p = (v, a, b, m) => (b - a <= m * 2 ? (a + b) / 2 : Math.max(a + m, Math.min(b - m, v))); cam.x = p(cam.x, r.x0 - 0.6, r.x1 + 0.6, mx); cam.y = p(cam.y, r.y0 - 0.6, r.y1 + 0.6, my); };
    cam.ir = (x, y, e) => { if (Movimento.reduzido) { cam.x = x; cam.y = y; cam.e = e; cam.ax = null; } else { cam.ax = x; cam.ay = y; cam.ae = e; } };
    cam.andar = (dt) => { if (cam.ax === null) return; const k = 1 - Math.exp(-dt * 9); cam.x += (cam.ax - cam.x) * k; cam.y += (cam.ay - cam.y) * k; cam.e += (cam.ae - cam.e) * k; if (Math.abs(cam.ax - cam.x) < 0.01 && Math.abs(cam.ay - cam.y) < 0.01 && Math.abs(cam.ae - cam.e) < 0.02) { cam.x = cam.ax; cam.y = cam.ay; cam.e = cam.ae; cam.ax = null; } };
    return cam;
  }

  /** Guarda o mapa parado do tamanho certo; enquanto o zoom corre, estica o que já tem. */
  function cacheDoMapa(doMestre) {
    let c = null, esc = 0, versao = -1, quer = 0, desde = 0;
    return {
      pegar(mapa, escala) {
        const e = Math.max(8, Math.min(64, Math.round(escala)));
        const v = mapa.moveis.length * 1000 + (mapa.portas.filter((p) => p.quebrada).length);
        if (!c || versao !== v || mapa !== this.mapa) { c = Arte.mapaParado(mapa, e, doMestre); esc = e; versao = v; this.mapa = mapa; return c; }
        if (e !== esc) { if (quer !== e) { quer = e; desde = performance.now(); } else if (performance.now() - desde > 120) { c = Arte.mapaParado(mapa, e, doMestre); esc = e; } }
        return c;
      },
    };
  }
  window.Camera = { criarCamera, cacheDoMapa };

  // ------------------------------------------------------------------ a tela
  const Mestre = {};
  let t, cam, vidro, dica, avisosNo, barra, modoNo, menuNo, ferramentas, legenda;
  const cache = cacheDoMapa(true);
  const portas = new Map();
  let mouse = null, arrasto = null, cena = 'forte', escuros = {};

  Mestre.montar = (caixa) => {
    const canvas = el('canvas.mapa', { tabIndex: 0, role: 'application', 'aria-label': 'Mapa do mestre. Clique num boneco para abrir a ficha dele.' });
    dica = el('div.dica', { 'aria-hidden': 'true' });
    avisosNo = el('div.avisos', { role: 'log', 'aria-label': 'Avisos para o mestre' });
    modoNo = el('div.modo', { role: 'status', hidden: true });
    barra = montarBarra();
    ferramentas = montarFerramentas();
    legenda = montarLegenda();
    vidro = el('div.vidro.vidro--mapa', null, canvas, barra.no, legenda, modoNo, avisosNo, ferramentas.no, dica);
    caixa.append(vidro);
    t = telaViva(canvas, () => { if (!Mestre.pronto) { Mestre.pronto = true; Mestre.tudo(true); } else cam.prender(CENAS[cena]); });
    cam = criarCamera(t, 44, 54);
    Mestre.canvas = canvas; Mestre.cam = cam;
    canvas.addEventListener('pointerdown', apertar);
    canvas.addEventListener('pointermove', mover);
    canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', () => { arrasto = null; });
    canvas.addEventListener('pointerleave', () => { mouse = null; dica.classList.remove('visivel'); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [px, py] = ponto(e), antes = cam.mundo(px, py); cam.ax = null; const min = cam.cabe(CENAS[cena], 1.4); cam.e = Math.max(min, Math.min(60, cam.e * Math.exp(-e.deltaY * 0.0016))); const d = cam.mundo(px, py); cam.x += antes[0] - d[0]; cam.y += antes[1] - d[1]; cam.prender(CENAS[cena]); fecharMenu(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (App.modo) return; const [px, py] = ponto(e); abrirMenu(e, cam.mundo(px, py), true); });
    document.addEventListener('pointerdown', (e) => { if (menuNo && !menuNo.contains(e.target)) fecharMenu(); }, true);
    document.addEventListener('keydown', teclas);
  };
  const ponto = (e) => { const r = t.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  Mestre.mundoDe = (e) => { const r = t.canvas.getBoundingClientRect(); if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) return null; const [x, y] = cam.mundo(e.clientX - r.left, e.clientY - r.top), c = CENAS[cena]; return x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1 ? [x, y] : null; };
  Mestre.cena = () => cena;
  Mestre.mostrarCena = (id, seco) => { if (cena === id) return; cena = id; Mestre.tudo(seco); barra.atualizar(); };
  Mestre.tudo = (seco) => { const r = CENAS[cena], e = cam.cabe(r, 1.4); const x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2; if (seco) { cam.ax = null; cam.x = x; cam.y = y; cam.e = e; } else cam.ir(x, y, e); };
  /** Enquadra o que interessa, sem sair da cena. */
  Mestre.olhar = (pts, seco) => {
    const c = V.cenaDe(pts[0].y); if (c !== cena) { cena = c; barra.atualizar(); }
    const r = CENAS[cena], xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), q = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const e = Math.max(cam.cabe(r, 1.4), Math.min(34, cam.cabe(q, 13))), g = { x: cam.x, y: cam.y, e: cam.e };
    cam.e = e; cam.x = (q.x0 + q.x1) / 2; cam.y = (q.y0 + q.y1) / 2; cam.prender(r);
    const alvo = [cam.x, cam.y, cam.e];
    if (seco) { cam.ax = null; return; }
    cam.x = g.x; cam.y = g.y; cam.e = g.e; cam.ir(...alvo);
  };
  Mestre.limparCache = () => { escuros = {}; portas.clear(); fecharMenu(); };

  // ------------------------------------------------------------------ o que está embaixo do ponteiro
  function achar(x, y) {
    // vale onde a ficha está DESENHADA: duas no mesmo ponto abrem um pouco, e o clique é da mais perto
    const m = App.m, longe = (o) => Math.hypot((o.vx ?? o.x) - x, (o.vy ?? o.y) - (o.deitado ? 0.45 : 0) - y);
    const folga = Math.max(0.5, 11 / cam.e);
    const [uma] = [...m.jogadores.map((j) => ({ j })), ...m.npcs.filter((a) => !a.fora).map((a) => ({ a }))].filter((q) => (q.j || q.a).cena === cena && longe(q.j || q.a) < folga).sort((p, q) => longe(p.j || p.a) - longe(q.j || q.a)); if (uma) return uma;
    const f = m.fig.filter((q) => q.cena === cena && Math.hypot(q.x - x, q.y - y) < 0.36)[0]; if (f) return { f };
    const p = m.mapa.portas.filter((q) => Math.hypot((q.dir === 'v' ? q.x : q.x + 0.5) - x, (q.dir === 'v' ? q.y + 0.5 : q.y) - y) < 0.5)[0]; if (p) return { p };
    const o = m.mapa.moveis.filter((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h)[0]; if (o) return { o };
    return {};
  }

  function apertar(e) {
    if (e.button !== 0 || (arrasto && arrasto.tipo)) return;
    fecharMenu();
    const [px, py] = ponto(e), [x, y] = cam.mundo(px, py);
    t.canvas.setPointerCapture(e.pointerId);
    if (App.modo && App.modo.tipo === 'ronda') { const i = App.modo.pts.findIndex((p) => Math.hypot(p.x - x, p.y - y) < Math.max(0.5, 10 / cam.e)); if (i >= 0) { App.modo.sel = i; arrasto = { tipo: 'ponto', i, px, py, andou: false }; return; } }
    if (App.modo) { arrasto = { tipo: 'clique', px, py, x, y }; return; }
    const q = achar(x, y);
    arrasto = { tipo: q.a ? 'npc' : q.j ? 'jog' : 'mapa', q, px, py, cx: cam.x, cy: cam.y, andou: false };
  }
  function mover(e) {
    const [px, py] = ponto(e), [x, y] = cam.mundo(px, py);
    mouse = { px, py, x, y };
    if (!arrasto) { const q = App.modo ? {} : achar(x, y); t.canvas.style.cursor = App.modo ? 'crosshair' : q.a || q.j ? 'grab' : q.p || q.f || (q.o && q.o.alarme) ? 'pointer' : 'default'; mostrarDica(q, px, py); return; }
    dica.classList.remove('visivel');
    if (!arrasto.andou && Math.hypot(px - arrasto.px, py - arrasto.py) < 5) return;
    arrasto.andou = true;
    const m = App.m;
    if (arrasto.tipo === 'ponto') { const c = V.casaLivrePerto(m, x, y, 1); if (c) { const p = App.modo.pts[arrasto.i]; p.x = c.x; p.y = c.y; App.modo.palpite = false; App.modo.gravar(); } } else if (arrasto.tipo === 'mapa' || arrasto.tipo === 'clique') { if (arrasto.tipo === 'clique') { arrasto.tipo = 'mapa'; arrasto.cx = cam.x; arrasto.cy = cam.y; } cam.ax = null; cam.x = arrasto.cx - (px - arrasto.px) / cam.e; cam.y = arrasto.cy - (py - arrasto.py) / cam.e; cam.prender(CENAS[cena]); t.canvas.style.cursor = 'grabbing'; } else if (arrasto.tipo === 'npc') { const a = arrasto.q.a; if (a.vivo) V.pegar(m, a); App.selecionar(a.id); V.porNoChao(m, a, x, y); t.canvas.style.cursor = 'grabbing'; } else if (arrasto.tipo === 'jog') { const j = arrasto.q.j; App.soltarRoteiro(j); const c = V.casaLivrePerto(m, x, y, 2); if (c && !j.segurado) { if (j.escondido) V.sairDoEsconderijo(m, j); j.mov = null; j.x = j.px = c.x; j.y = j.py = c.y; j.cena = V.cenaDe(c.y); } }
  }
  function soltar(e) {
    if (!arrasto) return;
    const q = arrasto, [px, py] = ponto(e), [x, y] = cam.mundo(px, py); arrasto = null;
    t.canvas.style.cursor = 'default';
    if (q.andou) { if (q.tipo === 'npc') App.selecionar(q.q.a.id, true); if (q.tipo === 'npc' && !q.q.a.vivo) App.recado(q.q.a.nome + ' não tem rotina: fica onde você puser.'); if (q.tipo === 'jog' && q.q.j.segurado) App.recado(V.acharNpc(App.m, q.q.j.segurado).nome + ' prendeu ' + V.oNome(q.q.j) + '. Solte antes: botão direito nela.', 'ruim'); return; }
    if (q.tipo === 'clique') { App.modo.clicar(x, y); return; }
    if (q.tipo === 'ponto') return;
    if (q.q.a) App.selecionar(q.q.a.id, true);
    else if (q.q.j) App.verJogador(q.q.j.id);
    else if (q.q.p || q.q.f || (q.q.o && q.q.o.alarme)) abrirMenu(e, [x, y], false);
    else App.selecionar(null);
  }
  function teclas(e) {
    if (e.target.matches('input, select, textarea') || App.coberta()) return;
    if (e.key === 'Escape') { if (menuNo) { fecharMenu(); t.canvas.focus(); } else if (App.modo) App.sairDoModo(); else if (App.fecharJanelas) App.fecharJanelas(); return; }
    if (e.key === 'Enter' && App.modo && !e.target.matches('button')) { App.sairDoModo(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && App.modo && App.modo.tipo === 'ronda') { e.preventDefault(); App.modo.apagar(App.modo.sel ?? App.modo.pts.length - 1); return; }
    if (e.key.toLowerCase() === 'p' && e.shiftKey) { App.pausar(); return; }
  }

  function mostrarDica(q, px, py) {
    let txt = '';
    if (document.body.classList.contains('arrastando')) q = {}; // trazendo um jeito do Acervo, a dica só atrapalha
    if (q.a) txt = q.a.nome + (q.a.vivo ? ': ' + window.UI.minusculo(V.agoraTxt(App.m, q.a)) : ': sem rotina. Arraste um jeito até aqui.');
    else if (q.j) txt = q.j.nome + (q.j.escondido ? ', escondida' : '') + (q.j.segurado ? ': um guarda prendeu. Botão direito solta.' : '. Arraste para pôr em outro lugar.');
    else if (q.p) txt = q.p.secreta ? 'Porta secreta: só você vê.' : q.p.nome.replace(/^./, (c) => c.toUpperCase()) + (q.p.trancada ? ', trancada' : q.p.aberta ? ', aberta' : '');
    else if (q.f) txt = 'Figurante. Clique para virar ficha.';
    else if (q.o && q.o.alarme) txt = q.o.nome.replace(/^./, (c) => c.toUpperCase());
    dica.textContent = txt; dica.classList.toggle('visivel', txt !== '');
    if (txt) { const w = dica.offsetWidth; dica.style.transform = 'translate(' + Math.round(Math.max(4, Math.min(t.w - w - 4, px - w / 2))) + 'px,' + Math.round(py > t.h - 60 ? py - 40 : py + 20) + 'px)'; }
  }

  // ------------------------------------------------------------------ menu do botão direito
  function fecharMenu() { if (menuNo) { menuNo.remove(); menuNo = null; } }
  function abrirMenu(e, [x, y], direito) {
    fecharMenu(); dica.classList.remove('visivel');
    const m = App.m, q = achar(x, y), itens = [], sel = App.sel && V.acharNpc(m, App.sel);
    let titulo = '';
    const por = (rot, faz, icone, mais) => itens.push({ rot, faz, icone, ...mais });
    if (q.a) {
      const a = q.a; titulo = a.nome; App.selecionar(a.id, true);
      if (!a.vivo) for (const [id, j] of Object.entries(V.JEITOS)) por('Dar vida: ' + j.nome, () => App.darVida(a, id), App.ICONE_JEITO[id]);
      else {
        if (a.mao) por('Devolver', () => V.devolver(m, a), 'mao');
        else { por(a.nome + ' esquece', () => V.esquecer(m, a), 'esconder'); if (a.parado) por('Fazer ' + V.oNome(a) + ' andar', () => V.seguir(m, a), 'tocar'); else por('Parar ' + V.oNome(a), () => V.parar(m, a), 'pausa'); }
        const presa = V.segurando(m, a); if (presa) por('Soltar ' + V.oNome(presa), () => V.soltarFicha(m, presa), 'mao');
        if (a.jeito === 'guarda' && !a.mao) por('Mandar ver um lugar', () => App.modoMandar(a), 'seta');
        por('Tirar a rotina', () => App.tirarVida(a), 'x');
      }
    } else if (q.j) {
      const j = q.j; titulo = j.nome;
      if (j.segurado) por('Soltar ' + V.oNome(j), () => V.soltarFicha(m, j), 'mao');
      if (j.escondido) por('Tirar do esconderijo', () => { App.soltarRoteiro(j); V.sairDoEsconderijo(m, j); }, 'olho');
      else if (!j.segurado) por(j.deixado ? 'Deixar os guardas verem' : 'Esconder dos guardas', () => { j.deixado = !j.deixado; if (j.deixado) j.mov = null; V.contar(m, j.deixado ? 'Guarda nenhum vê ' + j.nome + ' até ela se mexer.' : 'Os guardas podem ver ' + j.nome + '.', 'bom'); }, j.deixado ? 'olho' : 'esconder');
      if (j.id !== App.jog) por('Ver a tela dela', () => App.verJogador(j.id), 'ficha');
    } else if (q.f) { titulo = 'Figurante'; por('Virar ficha', () => { const a = G.virarFicha(m, q.f); App.selecionar(a.id, true); }, 'pessoa'); } else if (q.p) {
      const p = q.p; titulo = p.nome.replace(/^./, (c) => c.toUpperCase());
      if (p.secreta) por('Fica fechada neste protótipo', null, 'esconder', { parado: true });
      else if (p.quebrada) por('Consertar', () => { p.quebrada = false; p.aberta = false; m.mapa.versao++; }, 'martelo');
      else { por(p.aberta ? 'Fechar' : 'Abrir', () => { p.aberta = !p.aberta; p.abriuNpc = 0; if (p.aberta) p.trancada = false; m.mapa.versao++; V.som(m, 'porta', p.x, p.y, 8); }, 'ficha'); por(p.trancada ? 'Destrancar' : 'Trancar', () => { p.trancada = !p.trancada; if (p.trancada) p.aberta = false; m.mapa.versao++; V.som(m, 'porta', p.x, p.y, 6); }, 'ficha'); }
    } else if (q.o && q.o.alarme) {
      titulo = q.o.nome.replace(/^./, (c) => c.toUpperCase());
      por('Tocar', () => App.tocar(q.o.id), 'sino');
      if (q.o.id === 'sino') por(m.sinoCortado ? 'Consertar a corda' : 'Cortar a corda', () => { m.sinoCortado = !m.sinoCortado; for (const a of m.npcs) a.sabeCorda = false; V.contar(m, m.sinoCortado ? 'A corda do sino está cortada.' : 'A corda do sino está inteira.'); }, 'tesoura');
      else por('Tirar daqui', () => { m.mapa.moveis = m.mapa.moveis.filter((o) => o !== q.o); m.mapa.movelPorId.delete(q.o.id); }, 'lixo');
    } else if (direito) {
      const s = V.salaEm(m, x, y); if (!s) return; titulo = s.nome;
      if (sel && sel.vivo && sel.jeito === 'guarda') por('Mandar ' + sel.nome + ' ver aqui', () => V.mandarVer(m, sel, x, y), 'seta');
      por('Fazer barulho aqui', () => App.ruido(x, y), 'onda');
      por(m.batalha ? 'Terminar a luta' : 'Começar uma luta aqui', () => (m.batalha ? V.terminarLuta(m) : V.comecarLuta(m, x, y)), 'espadas');
      por(m.proibidas.has(s.id) ? 'Liberar esta área' : 'Tornar área proibida', () => { if (m.proibidas.has(s.id)) m.proibidas.delete(s.id); else m.proibidas.add(s.id); V.contar(m, s.nome + (m.proibidas.has(s.id) ? ': área proibida.' : ': área livre.')); }, 'perigo');
    }
    if (!itens.length) return;
    menuNo = el('div.menu', { role: 'menu', 'aria-label': titulo }, el('p.menu__tit', null, titulo), ...itens.map((i) => el('button.menu__item', { role: 'menuitem', disabled: i.parado === true, aoClicar: () => { fecharMenu(); i.faz(); App.livro.atualizar(); t.canvas.focus({ preventScroll: true }); } }, ic(i.icone), i.rot)));
    vidro.append(menuNo);
    const [px, py] = ponto(e), w = menuNo.offsetWidth, h = menuNo.offsetHeight, fx = px + w + 8 > t.w, fy = py + h + 8 > t.h;
    menuNo.style.left = Math.max(6, fx ? px - w : px) + 'px'; menuNo.style.top = Math.max(6, fy ? py - h : py) + 'px';
    menuNo.style.transformOrigin = (fx ? 'right ' : 'left ') + (fy ? 'bottom' : 'top');
    const bs = [...menuNo.querySelectorAll('button:not(:disabled)')];
    if (bs[0]) bs[0].focus({ preventScroll: true, focusVisible: false });
    menuNo.addEventListener('keydown', (k) => { const d = k.key === 'ArrowDown' ? 1 : k.key === 'ArrowUp' ? -1 : 0; if (d) { k.preventDefault(); bs[(bs.indexOf(document.activeElement) + d + bs.length) % bs.length].focus(); } });
  }

  // ------------------------------------------------------------------ a barra do relógio
  function montarBarra() {
    const cenaBt = {}, horaBt = {};
    const cenas = el('div.gr-seg', { role: 'group', 'aria-label': 'Cena na tela' }, ...Object.values(CENAS).map((c) => (cenaBt[c.id] = el('button.gr-seg__op', { aoClicar: () => Mestre.mostrarCena(c.id) }, c.id === 'forte' ? 'Forte' : 'Cisterna'))));
    const horas = el('div.gr-seg.relogio', { role: 'group', 'aria-label': 'Hora da sessão' }, ...V.PERIODOS.map((p) => (horaBt[p] = el('button.gr-seg__op', { title: V.NOME_HORA[p], aoClicar: () => pedirHora(p) }, ic({ D: 'dia', T: 'tarde', N: 'noite' }[p]), el('span', null, V.NOME_HORA[p]), el('i.relogio__corre', { 'aria-hidden': 'true' })))));
    const vivosTxt = el('span'), nivel = el('span.nivel');
    const quem = el('button.gr-bt.quem', { 'aria-expanded': 'false', aoClicar: () => abrirLista() }, ic('pessoa'), vivosTxt, nivel);
    const pausa = el('button.gr-bt.gr-bt--ico', { 'aria-pressed': 'false', aoClicar: () => App.pausar() }, ic('pausa'));
    const no = el('div.barra', null, cenas, horas, quem, pausa);
    let janela = null, antes = '';
    const fechar = () => { if (janela) { janela.remove(); janela = null; quem.setAttribute('aria-expanded', 'false'); } };
    App.fecharJanelas = fechar;
    /** A janelinha cresce do botão que a abriu, não do meio dela. */
    const nascerDe = (bt) => { const b = bt.getBoundingClientRect(), v = vidro.getBoundingClientRect(); janela.style.transformOrigin = Math.round(b.left + b.width / 2 - v.left - (janela.offsetLeft - janela.offsetWidth / 2)) + 'px top'; };
    document.addEventListener('pointerdown', (e) => { if (janela && !janela.contains(e.target) && !no.contains(e.target)) fechar(); }, true);
    function pedirHora(p) {
      const m = App.m; fechar();
      if (p === m.periodo) return;
      const v = V.previsao(m, p);
      const txt = v.mudam === 0 ? 'ninguém muda de lugar.' : (v.mudam === 1 ? '1 vai' : v.mudam + ' vão') + ' mudar de lugar.';
      const ruim = [v.sem ? (v.sem === 1 ? '1 não acha caminho: ' : v.sem + ' não acham caminho: ') + v.detalhe.join(', ') + '.' : '', v.falta ? (v.falta === 1 ? '1 pessoa dorme no chão, sem cama.' : v.falta + ' pessoas dormem no chão, sem cama.') : ''].filter(Boolean).join(' ');
      janela = el('div.janelinha.janelinha--hora', { role: 'dialog', 'aria-label': 'Mudar a hora' }, el('p', null, el('b', null, V.NOME_HORA[p] + ': '), txt), ruim ? el('p.gr-nota.gr-nota--ruim', null, ruim) : null,
        el('div.gr-linha', null, el('button.gr-bt.gr-bt--primario', { aoClicar: () => { fechar(); V.mudarHora(m, p, false); App.livro.atualizar(); } }, 'Ir andando'), el('button.gr-bt', { aoClicar: () => { fechar(); V.mudarHora(m, p, true); App.livro.atualizar(); } }, 'Já estar lá')));
      vidro.append(janela); nascerDe(horaBt[p]); janela.querySelector('button').focus({ preventScroll: true, focusVisible: false });
    }
    Mestre.pedirHora = pedirHora; Mestre.ocupado = () => !!janela || !!menuNo || !!arrasto;
    function abrirLista() {
      if (janela) { fechar(); return; }
      const corpo = el('div.lista.rola');
      janela = el('div.janelinha.janelinha--lista', { role: 'dialog', 'aria-label': 'Quem faz o quê' }, el('div.janelinha__cab', null, el('h3', null, 'Quem faz o quê'), window.UI.botaoQuePergunta('button.gr-bt.gr-bt--p', 'Devolver todos', () => { const n = App.m.npcs.filter((a) => a.mao).length; return n ? 'Devolver ' + (n === 1 ? '1 à rotina?' : n + ' à rotina?') : 'Ninguém na sua mão'; }, () => { for (const a of App.m.npcs) if (a.mao) V.devolver(App.m, a); }), window.UI.botaoQuePergunta('button.gr-bt.gr-bt--p', 'Todos esquecem', () => V.efeitoDeEsquecer(App.m), () => V.todosEsquecem(App.m))), corpo);
      janela.encher = () => {
        const m = App.m, ordem = (a) => (a.problema || a.estado !== 'rotina' ? 0 : a.mao ? 1 : 2);
        const linhas = [...m.npcs].filter((a) => a.vivo).sort((p, q) => ordem(p) - ordem(q) || p.nome.localeCompare(q.nome));
        const chave = linhas.map((a) => a.id + V.agoraTxt(m, a) + a.mao + a.cena).join('|'); if (chave === corpo.chave) return; corpo.chave = chave;
        const foco = document.activeElement && document.activeElement.dataset.npc;
        corpo.replaceChildren(...linhas.map((a) => { const b = el('button.lista__um', { 'data-npc': a.id, aoClicar: () => { fechar(); App.selecionar(a.id, true); Mestre.olhar([a, a]); } }, el('span.lista__bola', { estilo: { background: a.cor } }, a.letra), el('span.lista__nome', null, a.nome), el('span.lista__oque' + (a.problema || a.estado !== 'rotina' ? '.lista__oque--viva' : ''), null, V.agoraTxt(m, a) + (a.cena === 'cisterna' ? ' · cisterna' : ''))); return b; }));
        if (foco) { const b = corpo.querySelector('[data-npc="' + foco + '"]'); if (b) b.focus(); }
      };
      vidro.append(janela); janela.encher(); nascerDe(quem); quem.setAttribute('aria-expanded', 'true');
    }
    const atualizar = () => {
      const h = App.m.cfg.horaSozinha, quanto = h.liga ? Math.min(1, (App.m.t - App.m.desdeHora) / h.seg) : 0;
      for (const k in horaBt) horaBt[k].lastChild.style.transform = 'scaleX(' + (k === App.m.periodo ? quanto : 0).toFixed(3) + ')';
      const m = App.m, vivos = m.npcs.filter((a) => a.vivo), alerta = vivos.filter((a) => a.jeito === 'guarda' && !a.mao && a.estado !== 'rotina' && a.estado !== 'volta').length, mao = vivos.filter((a) => a.mao).length;
      if (janela && janela.encher) janela.encher();
      const chave = [cena, m.periodo, vivos.length, alerta, mao, m.pausado, m.nivel].join(); if (chave === antes) return; antes = chave;
      for (const k in cenaBt) cenaBt[k].setAttribute('aria-checked', String(k === cena));
      for (const k in horaBt) horaBt[k].setAttribute('aria-checked', String(k === m.periodo));
      vivosTxt.textContent = alerta ? alerta + (alerta === 1 ? ' alerta' : ' alertas') : mao ? mao + ' na mão' : vivos.length + ' com rotina';
      quem.title = 'Quem faz o quê: ' + vivos.length + ' com rotina, ' + alerta + ' em alerta, ' + mao + ' na sua mão'; quem.setAttribute('aria-label', quem.title);
      nivel.textContent = { calmo: '', atento: 'Atento', cacada: 'Caçada' }[m.nivel]; nivel.dataset.n = m.nivel; nivel.hidden = m.nivel === 'calmo';
      pausa.replaceChildren(ic(m.pausado ? 'tocar' : 'pausa')); pausa.setAttribute('aria-pressed', String(m.pausado)); pausa.title = m.pausado ? 'Fazer os NPCs andarem (Shift+P)' : 'Pausar os NPCs (Shift+P)'; pausa.setAttribute('aria-label', pausa.title);
    };
    return { no, atualizar };
  }

  function montarFerramentas() {
    let alc = 12;
    const bt = (icone, rot, faz) => el('button.ferr', { title: rot, aoClicar: faz }, ic(icone), el('span', null, rot));
    const ruido = bt('onda', 'Barulho', () => (App.modo && App.modo.tipo === 'ruido' ? App.sairDoModo() : App.modoRuido(() => alc)));
    const alcs = el('div.gr-seg.ferr__alc', { role: 'radiogroup', 'aria-label': 'Alcance do barulho, em casas' });
    const abs = [6, 12, 24, 60].map((n) => el('button.gr-seg__op', { role: 'radio', 'aria-checked': String(n === alc), aoClicar: () => { alc = n; abs.forEach((b, i) => b.setAttribute('aria-checked', String([6, 12, 24, 60][i] === n))); } }, String(n)));
    alcs.append(...abs, el('span.ferr__un', null, 'casas')); window.UI.setasNoGrupo(alcs, abs);
    const sino = bt('sino', 'Alarme', () => App.tocar());
    const luta = bt('espadas', 'Luta', () => (App.m.batalha ? V.terminarLuta(App.m) : App.modoLuta()));
    const tudo = bt('inteiro', 'Ver tudo', () => Mestre.tudo());
    const no = el('div.ferramentas', { role: 'toolbar', 'aria-label': 'Ferramentas do mestre' }, ruido, sino, luta, tudo);
    // com um modo aberto, a faixa dele ocupa o lugar das ferramentas e não cobre o mapa
    return { no, alcs, atualizar: () => { no.hidden = !!App.modo; const b = !!App.m.batalha; luta.setAttribute('aria-pressed', String(b || (!!App.modo && App.modo.tipo === 'luta'))); luta.lastChild.textContent = b ? 'Fim da luta' : 'Luta'; sino.setAttribute('aria-pressed', String(!!App.m.alarme)); } };
  }

  /**
   * A legenda: o que a cor, a hachura e a figura pequena querem dizer. Fica no canto de cima, longe das ferramentas.
   * Um clique recolhe até "Legenda", outro abre de novo.
   */
  function montarLegenda() {
    const svg = (corpo) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.classList.add('legenda__sinal'); s.innerHTML = corpo; return s; };
    const cores = el('span.legenda__cores', { 'aria-hidden': 'true' }, ...Object.values(V.JEITOS).map((j) => el('i', { estilo: { background: j.cor } })));
    const hachura = el('span.legenda__hachura', { 'aria-hidden': 'true' });
    const gente = svg('<ellipse cx="10" cy="17.6" rx="5.6" ry="1.4" fill="rgba(0,0,0,.4)"/><path d="M4.2 17.8C4 12 6.3 10.2 10 10.2s6 1.8 5.8 7.6z" fill="#5f7f55" stroke="#0c0a08" stroke-width="1"/><circle cx="10" cy="6.4" r="3" fill="#c99a6d" stroke="#0c0a08" stroke-width=".9"/><path d="M7 6.3a3 3 0 0 1 6 0c-1.2-.9-3.6-1-6 0z" fill="#3a2c22"/>');
    const linha = (sinal, txt) => el('span.legenda__linha', null, sinal, el('span', null, txt));
    const corpo = el('span.legenda__corpo', null, linha(cores, 'A cor diz o jeito'), linha(hachura, 'Área proibida'), linha(gente, 'Figurante'));
    const no = el('button.legenda', { 'aria-expanded': 'true', title: 'Recolher a legenda' }, el('span.legenda__tit', null, 'Legenda'), corpo);
    no.addEventListener('click', () => { const sim = no.getAttribute('aria-expanded') !== 'true'; no.setAttribute('aria-expanded', String(sim)); no.title = sim ? 'Recolher a legenda' : 'Abrir a legenda'; });
    return no;
  }

  Mestre.mostrarModo = () => {
    const q = App.modo; modoNo.hidden = !q; ferramentas.atualizar();
    if (!q) return;
    modoNo.replaceChildren(el('span', null, q.txt), q.tipo === 'ruido' ? ferramentas.alcs : '', el('button.gr-bt.gr-bt--p.gr-bt--primario', { aoClicar: () => App.sairDoModo() }, q.fim || 'Pronto'));
  };

  // ------------------------------------------------------------------ avisos no canto
  const nosDeAviso = new Map();
  /** O texto e os botões de um aviso. Só troca o nó quando a frase muda: botão não some embaixo do ponteiro. */
  function corpoDoAviso(a) {
    const atual = () => App.m.avisos.get(a.chave) || a;
    const fazer = (b, i) => () => {
      if (b.mostrar) App.avisosAbertos = true;
      else if (b.pergunta) b.faz();
      else if (b.ver) { const n = V.acharNpc(App.m, atual().npc); if (n) { App.selecionar(n.id, true); Mestre.olhar([n, n]); } } else { const k = atual().botoes[i]; if (k) k.faz(); App.livro.atualizar(); }
    };
    const no = el('div.aviso__um' + (V.decide(a) ? '.aviso__um--decide' : a.curto ? '.aviso__um--curto' : ''), null, el('p', null, a.texto), a.botoes.length ? el('div.aviso__bts', null, ...a.botoes.map((b, i) => { const cls = 'button.gr-bt.gr-bt--p' + (b.forte ? '.gr-bt--primario' : ''); return b.pergunta ? window.UI.botaoQuePergunta(cls, b.rot, b.pergunta, fazer(b, i)) : el(cls, { aoClicar: fazer(b, i) }, b.rot); })) : null);
    no.cara = cara(a); return no;
  }
  const cara = (a) => (a.curto ? '- ' : '') + a.texto + a.botoes.map((b) => b.rot).join();
  const LINHAS = 3;
  let tampado = [];
  function avisos() {
    const m = App.m, lista = V.avisosNaTela(m, App.avisosAbertos), vivos = new Set();
    if (App.avisosAbertos && lista.length <= 3) App.avisosAbertos = false;
    for (const a of lista) {
      vivos.add(a.chave);
      let no = nosDeAviso.get(a.chave);
      if (!no) { no = el('div.aviso'); no.filhos = new Map(); nosDeAviso.set(a.chave, no); avisosNo.append(no); }
      no.dataset.tom = a.tom || '';
      // com vários guardas, quem não pede decisão vira uma linha só. O resto dos botões dele volta quando ele fica sozinho
      const curta = (l) => (a.linhas.length > 1 && !V.decide(l) ? { ...l, curto: true, botoes: l.botoes.filter((b) => b.ver) } : l);
      const linhas = a.linhas && a.linhas.length ? a.linhas.slice(0, App.avisosAbertos ? 99 : LINHAS).map(curta) : [a], sobra = a.linhas ? a.linhas.length - linhas.length : 0;
      if (sobra) linhas.push({ chave: 'sobra', texto: 'E mais ' + sobra + (sobra === 1 ? ' guarda alerta.' : ' guardas alertas.'), botoes: [{ rot: 'Mostrar', mostrar: true }] });
      if (a.linhas && a.linhas.length > 1) linhas.push({ chave: 'todos', texto: '', botoes: [{ rot: 'Todos esquecem', pergunta: () => V.efeitoDeEsquecer(App.m), faz: () => V.todosEsquecem(App.m) }] });
      const ordem = linhas.map((l) => { const antes = no.filhos.get(l.chave); if (antes && antes.cara === cara(l)) return antes; const novo = corpoDoAviso(l); no.filhos.set(l.chave, novo); return novo; });
      const chaves = new Set(linhas.map((l) => l.chave)); for (const k of no.filhos.keys()) if (!chaves.has(k)) no.filhos.delete(k);
      if (ordem.length !== no.children.length || ordem.some((n, i) => no.children[i] !== n)) no.replaceChildren(...ordem);
    }
    for (const [k, no] of nosDeAviso) if (!vivos.has(k)) { nosDeAviso.delete(k); no.remove(); }
    // onde os cartões estão agora, para nenhum nome ficar atrás deles
    tampado = [...nosDeAviso.values()].map((no) => { const x = avisosNo.offsetLeft + no.offsetLeft, y = avisosNo.offsetTop + no.offsetTop; return [x, y, x + no.offsetWidth, y + no.offsetHeight].map((v) => v * t.dpr).concat(40); });
  }
  /** O que existe no mapa e não vai para a tela do jogador. Mora aqui, do lado do mestre: o jogador não lê isto. */
  const naoVe = document.getElementById('nao-ve');
  function contarNaoVe() {
    const j = App.jogador(), n = G.naoFoi(App.m, j), um = (q, s, p) => q + ' ' + (q === 1 ? s : p), coberta = App.coberta();
    const txt = coberta ? '' : 'A ' + j.nome + ' não vê: ' + um(n.fichas, 'ficha', 'fichas') + ', ' + um(n.figurantes, 'figurante', 'figurantes') + ', 1 sala secreta';
    if (naoVe.textContent !== txt) { naoVe.textContent = txt; naoVe.title = txt; }
  }
  /** Onde a legenda está, lida junto com os cartões (fora do desenho de cada quadro): nome nenhum fica atrás dela. */
  let caixaDaLegenda = [0, 0, 0, 0, 0];
  const medirLegenda = () => { const d = t.dpr, l = legenda; caixaDaLegenda = [l.offsetLeft * d, l.offsetTop * d, (l.offsetLeft + l.offsetWidth) * d, (l.offsetTop + l.offsetHeight) * d, 40]; };
  Mestre.lento = () => { avisos(); barra.atualizar(); ferramentas.atualizar(); contarNaoVe(); medirLegenda(); };

  // ------------------------------------------------------------------ desenhar
  const corDe = (a) => (a.estado === 'flagrou' || a.estado === 'corre' || a.estado === 'alcancou' || a.estado === 'sino' || a.estado === 'puxando' || a.estado === 'porta' ? Arte.BRASA : a.estado !== 'rotina' && a.estado !== 'volta' ? Arte.LATAO : '#ffffff');
  const ladoDaBandeira = () => Math.max(0.64, 15 / cam.e);
  function bandeira(g, x, y, letra, cor, e, forte) { const s = ladoDaBandeira(); g.save(); g.globalAlpha = forte ? 1 : 0.6; g.strokeStyle = '#15110c'; g.lineWidth = 0.05; g.fillStyle = cor; Arte.caixa(g, x - s / 2, y - s / 2, s, s, s / 4); g.fill(); g.stroke(); g.restore(); Arte.escrever(g, letra, x, y + 0.01, Math.max(10, e * 0.44), '#15110c', null, 800); }
  function ondeDe(onde) { if (onde.t === 'movel') { const o = App.m.mapa.movelPorId.get(onde.id); return o ? { x: o.x + o.w / 2, y: o.y + o.h / 2 } : null; } if (onde.t === 'sala') { const r = App.m.mapa.salas.find((s) => s.id === onde.id).r; return { x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2 }; } if (onde.t === 'ronda') return onde.pts[0]; return onde; }

  Mestre.desenhar = (alfa, dt) => {
    const m = App.m, g = t.ctx; if (!t.w) return;
    cam.andar(dt);
    const e = cam.e * t.dpr, tempo = App.tempo, calmo = Movimento.reduzido, r = CENAS[cena];
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    cam.aplicar(g);
    g.save(); g.beginPath(); g.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); g.clip();
    g.imageSmoothingQuality = 'low';
    g.drawImage(cache.pegar(m.mapa, e), 0, 0, L, m.mapa.A);
    for (const p of m.mapa.portas) { if (V.cenaDe(p.y) !== cena) continue; let k = portas.get(p.i) ?? (p.aberta ? 1 : 0); const alvo = p.aberta ? 1 : 0; k = calmo ? alvo : k + (alvo - k) * (1 - Math.exp(-dt * 16)); portas.set(p.i, k); Arte.porta(g, p, { quanto: k }); }
    const ch = m.periodo; if (!escuros[ch]) escuros[ch] = Arte.escuro(m.mapa, m.luz[ch], ch, 0.62);
    g.drawImage(escuros[ch], 0, 0, L, m.mapa.A);
    if (ch !== 'D' || cena === 'cisterna') for (const o of m.mapa.moveis) if (o.tipo === 'lampiao' || o.tipo === 'fornalha') Arte.brilho(g, o.x + o.w / 2, o.y + 0.5, 3.2, ch === 'N' ? 0.34 : 0.16);
    const evita = nomesDasSalas(g, m, e);
    areas(g, m, e, tempo);
    if (m.alarme && m.alarme.cena === cena) { const k = calmo ? 0.6 : 0.35 + 0.35 * Math.sin(tempo * 5); const q = g.createRadialGradient(m.alarme.x, m.alarme.y, 0, m.alarme.x, m.alarme.y, 11); q.addColorStop(0, 'rgba(230,50,40,' + k + ')'); q.addColorStop(1, 'rgba(230,50,40,0)'); g.fillStyle = q; g.fillRect(r.x0, r.y0, 30, 46); }
    for (const o of m.ondas) if (o.cena === cena) Arte.onda(g, o, m.tj, calmo, o.tipo === 'passo' ? '#9fc4ff' : o.tipo === 'grito' || o.tipo === 'luta' || o.tipo === 'tiro' ? '#ff9a7d' : '#ffcf7a');
    cones(g, m, alfa);
    const sel = App.sel && V.acharNpc(m, App.sel);
    if (sel && sel.vivo && !App.modo) lugares(g, m, sel, e);
    const px = (o) => o.px + (o.x - o.px) * alfa, py = (o) => o.py + (o.y - o.py) * alfa;
    const aqui = [];
    for (const a of m.npcs) {
      if (a.fora || a.cena !== cena) continue;
      a.vx = px(a); a.vy = py(a); aqui.push(a);
      if (a.agindo && !calmo && !a.deitado && V.linhaAgora(m, a).faz === 'trabalha' && !a.reacao && !m.pausado) { const k = Math.max(0, Math.sin(tempo * 4.2 + a.hx)) * 0.07; a.vx += Math.cos(a.ang) * k; a.vy += Math.sin(a.ang) * k; }
    }
    for (const j of m.jogadores) if (j.cena === cena) { j.vx = px(j); j.vy = py(j); aqui.push(j); }
    Arte.separar(aqui);
    for (const f of m.fig) if (f.cena === cena) { f.anda = Math.abs(f.x - f.px) + Math.abs(f.y - f.py) > 0.01 && !calmo; f.baixo = f.est === 'encolhe'; Arte.figurante(g, f, px(f), py(f), e, tempo); }
    for (const a of m.npcs) {
      if (a.fora || a.cena !== cena) continue;
      let x = a.vx, y = a.vy;
      if (App.sel === a.id) { g.strokeStyle = Arte.LATAO; g.lineWidth = 0.09; Arte.bola(g, x, a.deitado ? y - 0.45 : y, 0.6); g.stroke(); }
      if (a.estado === 'porta' && a.bateu && m.t - a.bateu < 0.16 && !calmo) { x += Math.cos(a.ang) * 0.1; y += Math.sin(a.ang) * 0.1; }
      Arte.ficha(g, a, x, y, e, { apagado: !a.vivo });
      const v = a.mv || 0;
      if (a.jeito === 'guarda' && v > 2 && a.vivo && !a.deitado) { g.lineWidth = 0.13; g.strokeStyle = 'rgba(0,0,0,.55)'; Arte.bola(g, x, y, 0.63); g.stroke(); g.strokeStyle = v >= 99 ? Arte.BRASA : v >= 30 ? Arte.LATAO : '#f3e8cd'; g.beginPath(); g.arc(x, y, 0.63, -TAU / 4, -TAU / 4 + (TAU * Math.min(100, v)) / 100); g.stroke(); }
      if (a.mao) bandeirinhaDaMao(g, x, y, e);
      if (a.id === 'novato' && App.convite('novato')) Arte.chamar(g, x, y, tempo, calmo || m.tj > Arte.CHAMA_POR);
    }
    for (const j of m.jogadores) {
      if (j.cena !== cena) continue;
      const x = j.vx, y = j.vy;
      if (j.escondido) { g.strokeStyle = j.cor; g.lineWidth = 0.1; g.setLineDash([0.22, 0.16]); Arte.bola(g, x, y, 0.62); g.stroke(); g.setLineDash([]); g.save(); g.globalAlpha = 0.75; Arte.ficha(g, j, x, y, e * 0.8, {}); g.restore(); } else { if (j.lanterna) Arte.brilho(g, x, y, 4, 0.4); Arte.ficha(g, j, x, y, e, {}); }
      if (j.mov) { g.strokeStyle = 'rgba(160,200,255,.7)'; g.lineWidth = 0.08; g.setLineDash([0.2, 0.2]); g.beginPath(); g.moveTo(x, y); for (let i = j.mov.i; i < j.mov.pts.length; i++) g.lineTo(j.mov.pts[i][0], j.mov.pts[i][1]); g.stroke(); g.setLineDash([]); }
    }
    if (m.batalha && m.batalha.cena === cena) { g.strokeStyle = Arte.BRASA; g.lineWidth = 0.1; g.setLineDash([0.4, 0.25]); Arte.bola(g, m.batalha.x, m.batalha.y, 1.7); g.stroke(); g.setLineDash([]); Arte.escrever(g, 'Luta', m.batalha.x, m.batalha.y - 2.05, Math.max(11 * t.dpr, e * 0.55), '#ffb5a6', 'rgba(0,0,0,.8)', 700); }
    nomes(g, m, e, evita);
    for (const a of m.npcs) {
      if (a.fora || a.cena !== cena) continue;
      const x = a.vx, y = a.vy;
      if (a.marca) Arte.marca(g, a.marca.s, x, y, e, m.t - a.marca.desde, calmo);
      else if (a.fala && a.fala.ate > m.t) Arte.balao(g, a.fala.txt, x, y, e, Math.min(1, (a.fala.ate - m.t) / 0.2), Arte.balaoEmbaixo(a, a.fala.txt, m.npcs));
    }
    if (App.modo) desenharModo(g, m, e);
    g.restore();
  };

  /** Todo mundo tem nome no mapa do mestre, em qualquer zoom. Quem decide o lugar de cada um é o `Arte.rotulos`. */
  function nomes(g, m, e, evita) {
    const px = Math.max(11 * t.dpr, Math.min(14 * t.dpr, e * 0.42)), itens = [], T = g.getTransform();
    const por = (a, mais) => itens.push({ id: a.id, txt: a.nome, x: a.vx, y: a.deitado ? a.vy - 0.45 : a.vy, r: 0.5, cor: '#f4efe2', ...mais });
    for (const j of m.jogadores) if (j.cena === cena) por(j, { cor: '#b9d3ff', forte: true });
    const daCena = m.npcs.filter((a) => !a.fora && a.cena === cena);
    for (const a of daCena) if (a.vivo && a.jeito === 'guarda') por(a, { cor: a.estado === 'rotina' || a.estado === 'volta' ? '#f4efe2' : '#ffd7a0', forte: App.sel === a.id });
    for (const a of daCena) if (!(a.vivo && a.jeito === 'guarda')) por(a, { forte: App.sel === a.id || !a.vivo, sub: a.vivo ? null : ['sem rotina: arraste', 'um jeito até aqui'] });
    // a marca, o balão e a faixa das ferramentas também ocupam lugar
    const caixas = [...evita], raio = T.a, ar = 7 * t.dpr; // em volta da marca sobra um respiro, para frase nenhuma encostar nela
    for (const a of daCena) { const X = a.vx * T.a + T.e, Y = a.vy * T.d + T.f; if (a.marca) caixas.push([X - raio * 0.45 - ar, Y - raio * 1.45 - ar, X + raio * 0.45 + ar, Y - raio * 0.5, 60]); else if (a.fala && a.fala.ate > m.t) caixas.push(Arte.medidaDoBalao(g, a.fala.txt, a.vx, a.vy, e, Arte.balaoEmbaixo(a, a.fala.txt, daCena)).caixa); }
    caixas.push(...tampado, [0, 0, g.canvas.width, 44 * t.dpr, 40], [0, g.canvas.height - 50 * t.dpr, g.canvas.width, g.canvas.height, 40], caixaDaLegenda);
    // ficha inteira embaixo de um cartão não deixa o nome escapando pela borda
    const sob = (q) => { const X = q.x * T.a + T.e, Y = q.y * T.d + T.f; return tampado.some((c) => X > c[0] && X < c[2] && Y > c[1] && Y < c[3]); };
    Mestre.caixasDosNomes = Arte.rotulos(g, itens.filter((q) => !sob(q)), px, caixas);
  }

  /** Escreve o nome de cada sala e devolve onde escreveu, para os nomes das fichas desviarem. */
  function nomesDasSalas(g, m, e) { const caixas = [], T = g.getTransform(); if (cam.e < 9.5) return caixas; g.save(); g.globalAlpha = 0.55; for (const s of m.mapa.salas) { if (s.id === 'patio' || V.cenaDe(s.r[1]) !== cena) continue; const x = (s.r[0] + s.r[2]) / 2, y = s.id === 'estrada' ? 33.45 : s.r[3] - 0.5, px = Math.max((cam.e < 12 ? 9 : 10) * t.dpr, Math.min(14 * t.dpr, e * 0.42)); Arte.escrever(g, s.nome, x, y, px, s.secreta ? '#d9c0ff' : '#efe7d4', 'rgba(0,0,0,.65)', 500); const w = Arte.medir(g, s.nome, Math.round(px), 500) / 2; caixas.push([x * T.a + T.e - w, y * T.d + T.f - px * 0.55, x * T.a + T.e + w, y * T.d + T.f + px * 0.55, 12]); } g.restore(); return caixas; }
  /** A sala de verdade, casa por casa: o pátio não é um retângulo. */
  const formas = new Map();
  function forma(m, s) {
    let f = formas.get(s.id); if (f) return f;
    const W = window.Forte.L, A = m.mapa.A, n = m.mapa.salas.indexOf(s) + 1, e = (x, y) => x >= 0 && y >= 0 && x < W && y < A && m.mapa.sala[y * W + x] === n;
    f = { chao: new Path2D(), borda: new Path2D() };
    for (let y = 0; y < A; y++) for (let x = 0; x < W; x++) { if (!e(x, y)) continue; f.chao.rect(x, y, 1, 1); const b = (x0, y0, x1, y1) => { f.borda.moveTo(x0, y0); f.borda.lineTo(x1, y1); }; if (!e(x - 1, y)) b(x, y, x, y + 1); if (!e(x + 1, y)) b(x + 1, y, x + 1, y + 1); if (!e(x, y - 1)) b(x, y, x + 1, y); if (!e(x, y + 1)) b(x, y + 1, x + 1, y + 1); }
    formas.set(s.id, f); return f;
  }
  function areas(g, m, e, tempo) {
    const sel = App.sel && V.acharNpc(m, App.sel), ver = App.livroAberto('proibidas') || (sel && sel.conf && sel.conf.estranha === 'proibida' && App.pagina === 'ficha');
    const faixa = (s, cor) => { const r = s.r, f = forma(m, s); g.save(); g.clip(f.chao); g.strokeStyle = cor; g.lineWidth = 0.16; g.globalAlpha = 0.5; for (let k = r[0] + r[1] - 30; k < r[2] + r[3]; k += 0.9) { g.beginPath(); g.moveTo(k - r[1] + 0, r[1]); g.lineTo(k - r[3], r[3]); g.stroke(); } g.restore(); g.strokeStyle = cor; g.lineWidth = 0.16; g.stroke(f.borda); };
    if (ver) for (const s of m.mapa.salas) if (m.proibidas.has(s.id) && V.cenaDe(s.r[1]) === cena) faixa(s, 'rgba(226,100,90,.8)');
    if (App.livroAberto('gente')) for (const q of m.gente) { const s = m.mapa.salas.find((k) => k.id === q.sala); if (V.cenaDe(s.r[1]) === cena) { const f = forma(m, s); g.fillStyle = 'rgba(243,186,102,.09)'; g.fill(f.chao); g.strokeStyle = 'rgba(243,186,102,.75)'; g.lineWidth = 0.14; g.stroke(f.borda); } }
    if (App.alvoDeSolta) { const q = App.alvoDeSolta; if (q.sala) { g.fillStyle = 'rgba(243,186,102,.22)'; g.fill(forma(m, q.sala).chao); } else { g.strokeStyle = Arte.LATAO; g.lineWidth = 0.1; g.fillStyle = 'rgba(243,186,102,.25)'; Arte.bola(g, q.x, q.y, q.ficha ? 0.75 : 0.5); g.fill(); g.stroke(); } }
  }
  function cones(g, m, alfa) {
    for (const a of m.npcs) {
      if (!a.vivo || a.jeito !== 'guarda' || a.deitado || a.fora || a.cena !== cena || a.mao) continue;
      const x = a.px + (a.x - a.px) * alfa, y = a.py + (a.y - a.py) * alfa, ab = (a.conf.abertura * Math.PI) / 180, cor = corDe(a), pts = C.leque(m.mapa, x, y, a.conf.alcance, a.ang, ab, 36);
      g.beginPath(); g.moveTo(x, y); for (let i = 0; i < pts.length - 2; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath();
      g.globalAlpha = cor === '#ffffff' ? 0.13 : 0.2; g.fillStyle = cor; g.fill(); g.globalAlpha = cor === '#ffffff' ? 0.3 : 0.5; g.strokeStyle = cor; g.lineWidth = 0.05; g.stroke();
      const p2 = C.leque(m.mapa, x, y, a.conf.alcance / 2, a.ang, ab, 18); g.beginPath(); g.moveTo(x, y); for (let i = 0; i < p2.length - 2; i += 2) g.lineTo(p2[i], p2[i + 1]); g.closePath(); g.globalAlpha = 0.1; g.fill(); g.globalAlpha = 1;
    }
  }
  function ronda(g, pts, e, sel, vivo) {
    g.strokeStyle = 'rgba(243,186,102,.9)'; g.lineWidth = 0.1; g.setLineDash([0.3, 0.2]); g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); if (pts.length > 2) g.closePath(); g.stroke(); g.setLineDash([]);
    pts.forEach((p, i) => { g.fillStyle = i === sel ? '#fff3d6' : Arte.LATAO; g.strokeStyle = '#15110c'; g.lineWidth = 0.06; Arte.bola(g, p.x, p.y, vivo ? 0.42 : 0.3); g.fill(); g.stroke(); Arte.escrever(g, String(i + 1), p.x, p.y + 0.01, Math.max(9.5, e * (vivo ? 0.5 : 0.38)), '#15110c', null, 800); });
  }
  function lugares(g, m, a, e) {
    const l = V.linhaAgora(m, a);
    const ocup = new Map(), lugar = (p) => { const o = a.dia[p].onde, c = o.t === 'ronda' ? null : ondeDe(o); return c ? Math.round(c.x) + ',' + Math.round(c.y) : p; };
    // o mesmo lugar nas três horas vira uma bandeira só
    const sempre = a.dia.umaSo || (lugar('D') === lugar('T') && lugar('T') === lugar('N'));
    for (const p of sempre ? [m.periodo] : V.PERIODOS) {
      const q = a.dia[a.dia.umaSo ? 'D' : p], forte = sempre || p === m.periodo;
      if (q.onde.t === 'ronda') { if (forte) ronda(g, q.onde.pts, e, -1, false); continue; }
      const c = ondeDe(q.onde); if (!c || V.cenaDe(c.y) !== cena) continue;
      const k = Math.round(c.x) + ',' + Math.round(c.y), n = ocup.get(k) || 0; ocup.set(k, n + 1);
      if (forte && l === q && q.faz !== 'vaga') { g.strokeStyle = 'rgba(243,186,102,.6)'; g.lineWidth = 0.08; g.setLineDash([0.24, 0.2]); g.beginPath(); g.moveTo(a.vx ?? a.x, a.vy ?? a.y); g.lineTo(c.x, c.y); g.stroke(); g.setLineDash([]); }
      if (sempre && Math.hypot(a.x - c.x, a.y - c.y) < 1.1) continue;
      const la = ladoDaBandeira(); bandeira(g, c.x + 0.5 + la / 2 + n * la * 1.1, c.y - 0.5 - la / 2, sempre ? '•' : p, sempre ? Arte.LATAO : COR_HORA[p], e, sempre || forte);
    }
    if (a.lista && a.estado === 'procura') a.lista.forEach((p, i) => { if (i < a.iL) return; g.fillStyle = 'rgba(243,186,102,.75)'; Arte.bola(g, p.x, p.y, 0.2); g.fill(); });
  }
  function bandeirinhaDaMao(g, x, y, e) { g.save(); g.fillStyle = '#f3ba66'; g.strokeStyle = '#15110c'; g.lineWidth = 0.06; Arte.bola(g, x + 0.46, y - 0.46, 0.3); g.fill(); g.stroke(); g.translate(x + 0.46 - 0.21, y - 0.46 - 0.22); g.scale(0.0175, 0.0175); g.strokeStyle = '#15110c'; g.lineWidth = 2.4; g.lineJoin = g.lineCap = 'round'; g.stroke(MAO); g.restore(); }
  const MAO = new Path2D('M8 12V6.2a1.3 1.3 0 0 1 2.6 0V11 M10.6 10.5V4.8a1.3 1.3 0 0 1 2.6 0v5.7 M13.2 10.7V6a1.3 1.3 0 0 1 2.6 0v6 M15.8 11.5V8.4a1.3 1.3 0 0 1 2.6 0v5.3c0 3.8-2.2 6.3-5.6 6.3-2.6 0-4-1-5.4-3.4L5 13.4c-.6-1.2.8-2.2 1.8-1.3L8 13.4');
  function desenharModo(g, m, e) {
    const q = App.modo;
    if (q.tipo === 'ronda') ronda(g, q.pts, e, q.sel, true);
    if (q.serve) for (const o of m.mapa.moveis) if (q.serve(o) && V.cenaDe(o.y) === cena) { const em = mouse && mouse.x >= o.x && mouse.x < o.x + o.w && mouse.y >= o.y && mouse.y < o.y + o.h; g.fillStyle = em ? 'rgba(243,186,102,.45)' : 'rgba(243,186,102,.16)'; g.strokeStyle = Arte.LATAO; g.lineWidth = em ? 0.14 : 0.08; Arte.caixa(g, o.x - 0.05, o.y - 0.05, o.w + 0.1, o.h + 0.1, 0.15); g.fill(); g.stroke(); }
    if (!mouse) return;
    const c = C.dentro(mouse.x, mouse.y) ? V.salaEm(m, mouse.x, mouse.y) : null;
    if (q.sala && c) { g.fillStyle = 'rgba(243,186,102,.2)'; g.fill(forma(m, c).chao); }
    if (q.raio) { g.strokeStyle = 'rgba(255,207,122,.8)'; g.lineWidth = 0.08; Arte.bola(g, mouse.x, mouse.y, q.raio()); g.stroke(); }
    if (!q.sala) { g.fillStyle = 'rgba(243,186,102,.8)'; Arte.bola(g, mouse.x, mouse.y, 0.16); g.fill(); }
  }
  window.Mestre = Mestre;
})();
