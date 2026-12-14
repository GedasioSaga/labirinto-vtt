/*
 * Os dois mapas. O do mestre mostra tudo: até onde o som da sala chega e por onde ele passa.
 * O do jogador lê só o que saiu do mestre (`App.chegou`) e o que a ficha dele já viu.
 */
(function () {
  'use strict';
  const { el, ic, telaViva, Movimento } = window.UI;
  const { L, A, SALAS, PORTAS, MOVEIS, sala, salaEm, centroDaPorta } = window.Mina;
  const O = window.Ouvir, Sons = window.Sons, Som = window.Som, Arte = window.Arte, App = window.App;
  const AZUL = [143, 184, 234];
  /** Onde o nome e a plaquinha do som cabem sem tapar os móveis. */
  const NOME = { ferraria: [3.6, 4.2], deposito: [3.5, 7.9], cisterna: [3.5, 11.7], galeria: [9, 11.2], entrada: [14, 16], refeitorio: [14.6, 2.5], secreta: [14.8, 9.75] };
  const LAMPIOES = MOVEIS.filter((o) => o.tipo === 'lampiao' || o.tipo === 'fornalha');

  const Telas = {};

  /** Guarda o mapa parado no tamanho certo. */
  function parado(comSecreta) { let c = null, esc = 0; return (escala) => { const e = Math.max(10, Math.min(72, Math.round(escala))); if (e !== esc) { c = Arte.mapaParado(e, comSecreta); esc = e; } return c; }; }
  const doMestre = parado(true), doJogador = parado(false);

  function camera(t, sup = 0) {
    const cam = { x: L / 2, y: A / 2, e: 20 }, meio = () => (t.h + sup) / 2;
    cam.mundo = (px, py) => [(px - t.w / 2) / cam.e + cam.x, (py - meio()) / cam.e + cam.y];
    cam.naTela = (x, y) => [(x - cam.x) * cam.e + t.w / 2, (y - cam.y) * cam.e + meio()];
    cam.aplicar = (g) => g.setTransform(cam.e * t.dpr, 0, 0, cam.e * t.dpr, (t.w / 2 - cam.x * cam.e) * t.dpr, (meio() - cam.y * cam.e) * t.dpr);
    return cam;
  }
  const portaEm = (x, y, quais) => quais.find((p) => { const [a, b] = centroDaPorta(p); return Math.abs(a - x) < (p.dir === 'h' ? 0.62 : 0.45) && Math.abs(b - y) < (p.dir === 'v' ? 0.62 : 0.45); });
  /** A folha da porta gira até o lugar; sem movimento, já aparece no lugar. */
  function giro(guarda, id, aberta, dt) { const alvo = aberta ? 1 : 0; let k = guarda.get(id) ?? alvo; k = Movimento.reduzido ? alvo : k + (alvo - k) * (1 - Math.exp(-dt * 16)); if (Math.abs(alvo - k) < 0.004) k = alvo; guarda.set(id, k); return k; }
  const luzes = (g, f) => { for (const o of LAMPIOES) Arte.brilho(g, o.x + o.w / 2, o.y + 0.5, 3.2, f); };

  // ================================================================== O MESTRE
  /** Altura das duas linhas de botões em cima do mapa. */
  const TOPO = 82;
  let mt, mc, mv, dica, pilCena, pilSalas, voce, caixaPergunta, saida;
  const mPortas = new Map();
  let mArrasto = null, campo = null, campoDe = '';

  function montarMestre(caixa) {
    const canvas = el('canvas.mapa', { tabIndex: 0, role: 'application', 'aria-label': 'Mapa do mestre. Clique numa sala para abrir a ficha dela, numa porta para abrir ou fechar. Arraste as fichas.' });
    dica = el('div.dica', { 'aria-hidden': 'true' });
    const pilula = (icone, classe, aoNome) => { const nome = el('button.pilula__nome', { aoClicar: aoNome }, ic(icone), el('span')), bt = el('button.pilula__bt'); return { no: el('div.pilula' + classe, null, nome, bt), nome, bt }; };
    pilCena = pilula('nota', '.pilula--cena', () => App.abrirPagina(App.soando('mao') ? 'sons' : 'cena')); pilCena.bt.addEventListener('click', () => (App.soando('mao') ? App.soltarMao() : App.pausarCena()));
    pilSalas = pilula('onda', '.pilula--sala', () => App.abrirPagina('cena')); pilSalas.bt.addEventListener('click', () => App.calarSalas(!App.estado().calar));
    const opcoes = ['cena', 'ficha', 'nada'], botoes = opcoes.map((o) => el('button.gr-seg__op', { role: 'radio', aoClicar: () => App.ouvirNaMesa(o) }));
    const grupo = el('div.gr-seg', { role: 'radiogroup', 'aria-label': 'O que você, mestre, ouve' }, ...botoes); window.UI.setasNoGrupo(grupo, botoes);
    voce = { no: el('div.pilula.pilula--voce', { title: 'Só muda a sua caixa de som. Os jogadores seguem ouvindo o deles.' }, el('span.pilula__nome', null, ic('ouvido'), 'Você ouve'), grupo), opcoes, botoes };
    caixaPergunta = el('div.pergunta');
    mv = el('div.vidro.vidro--mapa', null, canvas, el('div.barra', null, pilCena.no, pilSalas.no, el('span.barra__dobra'), voce.no), dica, caixaPergunta);
    caixa.append(mv);
    mt = telaViva(canvas, () => { mc.e = Math.min(mt.w / (L + 0.7), (mt.h - TOPO) / (A + 0.7)); Telas.perguntar(); });
    mc = camera(mt, TOPO - 2);
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.timeStamp === fechou) return; dica.classList.remove('visivel');
      const [x, y] = ponto(mt, mc, ev), j = fichaEm(x, y);
      if (j) { mArrasto = { j, dx: j.x - x, dy: j.y - y, x: ev.clientX, y: ev.clientY, em: [j.x, j.y] }; j.rota = null; canvas.setPointerCapture(ev.pointerId); document.documentElement.classList.add('arrastando'); return; }
      const p = portaEm(x, y, PORTAS); if (p) { App.mexerPorta(p.id); return; }
      const s = salaEm(x, y); if (s) App.escolherSala(s.id);
    });
    canvas.addEventListener('pointermove', (ev) => {
      const [x, y] = ponto(mt, mc, ev);
      if (mArrasto) { if (!mArrasto.andou && Math.hypot(ev.clientX - mArrasto.x, ev.clientY - mArrasto.y) < 4) return; mArrasto.andou = true; const j = mArrasto.j, em = mArrasto.em = [Math.max(0.3, Math.min(L - 0.3, x + mArrasto.dx)), Math.max(0.3, Math.min(A - 0.3, y + mArrasto.dy))];
        // Passar com a ficha por cima da sala secreta não conta: só vale se você soltar lá dentro.
        if (!salaEm(...em).secreta || App.conhece(j)) [j.x, j.y] = em; return; }
      apontar(ev, x, y);
    });
    const soltar = () => { if (!mArrasto) return; const j = mArrasto.j; if (!mArrasto.andou) { mArrasto = null; document.documentElement.classList.remove('arrastando'); if (App.jog !== j.id) App.verJogador(j.id); window.UI.recado('Você acompanha a ' + j.nome + '.'); return; } j.x = Math.floor(mArrasto.em[0]) + 0.5; j.y = Math.floor(mArrasto.em[1]) + 0.5; mArrasto = null; document.documentElement.classList.remove('arrastando'); App.mudou(); const s = App.salaDe(j); window.UI.recado(j.nome + ' está ' + s.naNome + '. ' + (!App.cfg(App.sala).som ? '' : sala(App.sala).secreta ? App.frase(App.sala) : Sons.um(App.cfg(App.sala).som).nome + ': ' + App.comoOuve(j, App.sala) + '.')); };
    canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
    canvas.addEventListener('pointerleave', () => dica.classList.remove('visivel'));
  }
  const ponto = (t, c, ev) => { const r = t.canvas.getBoundingClientRect(); return c.mundo(ev.clientX - r.left, ev.clientY - r.top); };
  const fichaEm = (x, y) => [...App.estado().jogadores].reverse().find((j) => Math.hypot(j.x - x, j.y - y) < Math.max(0.5, 12 / mc.e));
  function apontar(ev, x, y) {
    const j = fichaEm(x, y), p = !j && portaEm(x, y, PORTAS), s = !j && !p && salaEm(x, y), e = App.estado();
    mt.canvas.style.cursor = j ? 'grab' : p || s ? 'pointer' : 'default';
    const t = j ? (j.id === App.jog ? 'Arraste a ' + j.nome : 'Clique: acompanhar a ' + j.nome + '. Arraste: mover.') : p ? (p.secreta && !App.sabem().length ? 'Passagem secreta: revelar…' : (e.portas[p.id].aberta ? 'Fechar' : 'Abrir') + ' a porta ' + p.nome) : '';
    dica.classList.toggle('visivel', !!t); if (!t) return;
    if (dica.textContent !== t) dica.textContent = t;
    const r = mv.getBoundingClientRect(), w = dica.offsetWidth; dica.style.transform = 'translate(' + Math.round(Math.max(6, Math.min(r.width - w - 6, ev.clientX - r.left - w / 2))) + 'px,' + Math.round(Math.max(44, ev.clientY - r.top - 40)) + 'px)';
  }

  // ------------------------------------------------------------------ revelar a passagem: o primeiro clique só pergunta
  let fechou = 0;
  /** A pergunta abre ao lado da passagem, nunca em cima dela: o segundo clique de um clique duplo não cai num botão. */
  Telas.perguntar = () => {
    if (!caixaPergunta) return; const abre = App.revelando === 'mapa';
    if (!abre) { caixaPergunta.replaceChildren(); return; }
    if (!caixaPergunta.firstChild) { caixaPergunta.append(App.painel.pergunta()); caixaPergunta.firstChild.focus({ preventScroll: true }); dica.classList.remove('visivel'); }
    const [px, py] = mc.naTela(...centroDaPorta(PORTAS.find((p) => p.secreta))), no = caixaPergunta.firstChild;
    no.style.left = Math.round(Math.min(mt.w - no.offsetWidth - 6, px + 16)) + 'px'; no.style.top = Math.round(Math.max(TOPO, Math.min(mt.h - no.offsetHeight - 6, py - no.offsetHeight / 2))) + 'px';
  };
  // Clicar fora cancela e não faz mais nada: o clique não abre porta nem troca de sala por baixo da pergunta.
  document.addEventListener('pointerdown', (ev) => { if (App.revelando && !ev.target.closest('.revelar')) { if (ev.target.closest('canvas')) fechou = ev.timeStamp; App.cancelarRevelar(); } }, true);

  /** A plaquinha com o nome do som, do tamanho da letra na tela. */
  function placa(g, txt, icone, x, y, px, viva, cor) {
    const t = g.getTransform(), X = x * t.a + t.e, Y = y * t.d + t.f; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = "600 " + Math.round(px) + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; const w = g.measureText(txt).width, h = px * 1.75, l = w + px * (icone ? 2.5 : 1.2);
    g.fillStyle = 'rgba(20,17,13,.88)'; g.strokeStyle = cor || (viva ? 'rgba(143,184,234,.85)' : 'rgba(236,234,228,.25)'); g.lineWidth = Math.max(1, px * 0.09); Arte.caixa(g, X - l / 2, Y - h / 2, l, h, h / 2); g.fill(); g.stroke();
    if (icone) Arte.icone(g, icone, X - l / 2 + px * 1.1, Y, px * 1.25, viva ? '#8fb8ea' : '#a9a7a0', 2); g.fillStyle = viva ? '#eceae4' : '#a9a7a0'; g.textBaseline = 'middle'; g.fillText(txt, X - l / 2 + px * (icone ? 1.9 : 0.6), Y + px * 0.04); g.restore();
  }

  function desenharMestre(dt) {
    const e = App.estado(), g = mt.ctx; if (!mt.w) return;
    const esc = mc.e * mt.dpr, calmo = Movimento.reduzido, px = Math.max(11 * mt.dpr, Math.min(15 * mt.dpr, esc * 0.44));
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    mc.aplicar(g); g.imageSmoothingQuality = 'high'; g.drawImage(doMestre(esc), 0, 0, L, A); luzes(g, 0.16);
    const sec = sala('secreta').r;
    const ninguem = !App.sabem().length, alguemNao = App.naoSabem().length > 0;
    if (alguemNao) { if (ninguem) { g.fillStyle = 'rgba(96,70,140,.26)'; g.fillRect(sec[0], sec[1], sec[2] - sec[0], sec[3] - sec[1]); } g.strokeStyle = 'rgba(201,165,255,.7)'; g.lineWidth = 0.07; g.setLineDash([0.3, 0.2]); g.strokeRect(sec[0] + 0.25, sec[1] + 0.25, sec[2] - sec[0] - 0.5, sec[3] - sec[1] - 0.5); g.setLineDash([]); }

    // o som da sala escolhida: até onde chega, por onde passa
    const s = sala(App.sala), k = App.cfg(), toque = App.soando('sala:' + s.id), vivo = k.som && k.ligado && (!e.calar || App.soa('sala:' + s.id)), j = App.jogador(), oculta = s.secreta && !App.conhece(j), onda = App.onda(s.id, j);
    if (vivo) {
      const chave = App.sala + App.versao + oculta + [k.volume, k.alcance, k.abafa, k.longe, k.longeVolume, k.vaza, k.vazaAte, k.vazaVolume].join();
      if (chave !== campoDe) { campo = Arte.campo(k, onda, oculta); campoDe = chave; }
      Arte.ondas(g, campo, App.tempo, { cor: AZUL, calmo, desde: k.modo === 'semParar' ? undefined : toque ? toque.desde : 99 });
    }
    g.strokeStyle = Arte.LATAO; g.lineWidth = Math.max(0.07, 2 / mc.e); g.strokeRect(s.r[0] + 0.2, s.r[1] + 0.2, s.r[2] - s.r[0] - 0.4, s.r[3] - s.r[1] - 0.4);

    for (const p of PORTAS) { const q = giro(mPortas, p.id, e.portas[p.id].aberta, dt); Arte.porta(g, p.secreta && !ninguem ? { ...p, secreta: false } : p, q); }
    for (const q of SALAS) {
      const [x, y] = NOME[q.id], c = e.salas[q.id], presa = q.secreta && alguemNao, soa = App.salaViva(q.id);
      Arte.escrever(g, q.nome, x, y, px * 1.08, '#f4efe2', 'rgba(0,0,0,.8)', 600);
      if (c.som) placa(g, Sons.um(c.som).nome, presa && !c.vaza ? 'cadeado' : Sons.um(c.som).parte === 'musicas' ? 'nota' : 'onda', x, y + (px * 1.75) / esc + (q.id === 'secreta' ? 1.15 : 0), px * 0.92, soa, presa ? 'rgba(201,165,255,.75)' : null);
    }
    if (vivo) trilha(g, j, s, k, oculta, onda, px);
    for (const q of e.jogadores) { const [x, y] = mArrasto && mArrasto.j === q ? mArrasto.em : [q.x, q.y]; if (q.id === App.jog) { g.strokeStyle = '#fff'; g.lineWidth = 0.07; Arte.bola(g, x, y, 0.62); g.stroke(); } Arte.ficha(g, q, x, y, esc); Arte.escrever(g, q.nome, x, y + 0.62 + (px * 0.6) / esc, px, '#dbe8ff', 'rgba(0,0,0,.85)', 600); }
  }

  /** A linha pontilhada do caminho do som até o jogador da direita, com as casas contadas. */
  function trilha(g, j, s, k, oculta, onda, px) {
    const aqui = App.salaDe(j); if (!aqui || aqui.id === s.id) return;
    let pts, txt, chegou;
    if (oculta) {
      const d = O.ateAParede(s.id, j.x, j.y); if (!k.vaza || d >= k.vazaAte) return;
      pts = [[Math.max(s.r[0], Math.min(s.r[2], j.x)), Math.max(s.r[1], Math.min(s.r[3], j.y))], [j.x, j.y]]; txt = 'pela parede'; chegou = true;
    } else {
      const c = O.chega(k, onda, j.x, j.y); if (!c || !c.no) return;
      pts = O.caminho(c, j.x, j.y); chegou = c.d < k.alcance; txt = App.casas(c.d) + (c.n ? ', ' + c.n + (c.n === 1 ? ' porta' : ' portas') : '') + (chegou ? '' : ': longe demais');
    }
    g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([0.05, 0.32]); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 0.24; g.stroke(); g.strokeStyle = chegou ? '#cfe2fb' : '#b9b5ab'; g.lineWidth = 0.14; g.stroke(); g.setLineDash([]);
    let tot = 0; for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (tot < 1.6) { if (oculta) placa(g, txt, null, Math.max(1.5, j.x - 2.1), j.y, px * 0.92, true, 'rgba(207,226,251,.7)'); return; }
    let meio = tot / 2, m = pts[0]; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (meio <= d) { const q = d ? meio / d : 0; m = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q]; break; } meio -= d; }
    placa(g, txt, null, m[0], m[1], px * 0.92, chegou, chegou ? 'rgba(207,226,251,.7)' : 'rgba(236,234,228,.35)');
  }

  // ------------------------------------------------------------------ o que sai e o que fica
  function montarSaida(caixa) {
    const linha = (icone, classe) => { const rot = el('b'), txt = el('span'); return { no: el('p.saida__linha' + classe, null, ic(icone), rot, txt), rot, txt }; };
    saida = { vai: linha('lado', '.saida__linha--vai'), fica: linha('cadeado', ''), voce: linha('ouvido', '.saida__linha--voce') };
    caixa.append(saida.vai.no, saida.fica.no, saida.voce.no);
  }
  const por = (no, t) => { if (no.textContent !== t) no.textContent = t; };
  /** "Marteladas, Viola (longe)": os que ficam pelo mesmo motivo vão juntos, e a lista comprida se resume. */
  function juntos(l) { const g = new Map(); for (const q of l) g.set(q.porque, [...(g.get(q.porque) || []), q.nome]); return [...g].map(([porque, nomes]) => (nomes.length > 3 ? nomes.slice(0, 2).join(', ') + ' e mais ' + (nomes.length - 2) : nomes.join(', ')) + ' (' + porque + ')'); }
  /** Lido da própria caixa de som, não da conta: se ela calar, a linha diz. */
  function ouvindo() {
    const s = Som.agora(), ordem = App.doMestre().vai.salas.map((q) => q.chave), peso = (c) => (c === 'mao' ? 0 : c === 'musica' ? 1 : c[0] === 'e' ? 2 : 3 + ordem.indexOf(c)); if (s.motivo) return 'nada: ' + s.motivo;
    const l = s.itens.sort((a, b) => peso(a.chave) - peso(b.chave)).map((q) => Sons.doCodigo(q.som).nome + (q.chave === 'mao' ? ' (sua mão)' : ''));
    if (s.porta) l.push(App.doMestre().porta ? App.doMestre().porta.nome : 'Porta'); if (s.prova) l.unshift(Sons.um(s.prova).nome + ' (só você)');
    return l.length ? l.join('  ·  ') : 'nada';
  }
  function atualizarMestre() {
    const e = App.estado(), j = App.jogador(), p = App.doMestre(), v = p.vai, mao = App.soando('mao');
    const bt = (q, icone, rot) => { if (q.bt.dataset.rot !== rot) { q.bt.dataset.rot = rot; q.bt.replaceChildren(ic(icone)); q.bt.title = rot; q.bt.setAttribute('aria-label', rot); } };
    const c = e.cena;
    por(pilCena.nome.lastChild, mao ? 'Sua mão: ' + Sons.um(mao.som).nome : 'Da cena: ' + (e.cenaParada ? 'pausada' : !c.musica || !c.musicaLigada ? 'sem música' : Sons.um(c.musica).nome));
    pilCena.no.classList.toggle('pilula--mao', !!mao);
    if (mao) bt(pilCena, 'parar', 'Parar o que você tocou'); else bt(pilCena, e.cenaParada ? 'tocar' : 'pausa', e.cenaParada ? 'A cena volta a tocar para todos: música e efeitos' : 'Pausar a cena para todos: música e efeitos');
    const n = SALAS.filter((s) => App.salaViva(s.id)).length;
    por(pilSalas.nome.lastChild, 'Das salas: ' + (n ? n + ' soando' : e.calar ? 'pausadas' : 'quietas')); bt(pilSalas, e.calar ? 'tocar' : 'pausa', e.calar ? 'Salas voltam a tocar para todos' : 'Pausar todas as salas, para todos');
    const nome = (q) => Sons.doCodigo(q.som).nome, daCena = (p) => [...(p.mao ? [nome(p.mao) + ' (sua mão)'] : []), ...(p.musica ? [nome(p.musica)] : []), ...p.efeitos.map(nome)], som = p.porta;
    const vai = [...daCena(v), ...v.salas.map((q) => nome(q) + (p.nomes[q.chave] ? '' : ' (como "' + q.texto + '")')), ...(som && !som.porque ? [som.nome + ' (' + (som.item ? '' : 'já soou ') + O.palavra(som.volume) + (som.abafado ? ', abafada' : '') + ')'] : [])];
    const fica = juntos([...(som && som.porque ? [som] : []), ...p.ficam]);
    por(saida.vai.rot, 'Sai para a ' + j.nome); por(saida.vai.txt, vai.length ? vai.join('  ·  ') : 'nada');
    por(saida.fica.rot, 'Fica com você'); por(saida.fica.txt, fica.length ? fica.join('  ·  ') : 'nada');
    por(saida.voce.rot, 'Você ouve'); por(saida.voce.txt, ouvindo());
    voce.botoes.forEach((b, i) => { const sim = voce.opcoes[i] === App.ouco; por(b, ['Só a cena', 'O que a ' + j.nome + ' ouve', 'Nada'][i]); b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; });
  }

  // ================================================================== O JOGADOR
  let jt, jc, jAviso, jLegenda, jOuvir, jTrilhas, jAbas, jLeg, jTit;
  const jPortas = new Map(), mem = {};
  let luz = null, masc = null, velho = null, jArrasto = null, legenda = null, trilhas = new Map(), mira = null;

  function montarJogador(caixa) {
    const canvas = el('canvas.mapa', { tabIndex: 0, role: 'application', 'aria-label': 'Mapa do jogador. Use as setas para andar, ou clique e arraste no chão. Clique numa porta perto para abrir.' });
    jAviso = el('p.pp-aviso', { role: 'status' }); jLegenda = el('div.legenda', { role: 'status', 'aria-label': 'Sons que chegam' });
    jOuvir = el('button.pp-ouvir', { aoClicar: () => Som.acordar() }, ic('som'), 'Toque para ouvir');
    jAbas = App.estado().jogadores.map((j) => el('button.gr-seg__op', { role: 'radio', aoClicar: () => App.verJogador(j.id) }, el('i.bolinha', { estilo: { background: j.cor } }), j.nome));
    const abas = el('div.gr-seg', { role: 'radiogroup', 'aria-label': 'De quem é a tela' }, ...jAbas); window.UI.setasNoGrupo(abas, jAbas);
    jLeg = el('button.pp-escrever', { title: 'Opção do jogador, para quem joga sem som', aoClicar: () => { App.legenda = !App.legenda; Telas.lento(); } }, ic('lapis'), 'Escrever os sons');
    jTit = el('h3'); jTrilhas = { cena: el('div.trilhas'), sala: el('div.trilhas') };
    const grupo = (rot, classe, no) => el('div.ouve__grupo' + classe, null, el('span.ouve__rot', null, rot), no);
    const ouve = el('section.ouve', { 'aria-label': 'O que o jogador ouve' }, el('div.ouve__cab', null, jTit, el('span.ouve__chave', null, el('i'), 'abafado'), el('small', null, 'só neste protótipo')), grupo('Da cena', '.ouve__grupo--cena', jTrilhas.cena), grupo('Das salas', '.ouve__grupo--sala', jTrilhas.sala), el('div.ouve__eixo', null, el('span', null, 'há ' + App.GUARDA + ' s'), el('span', null, 'agora')));
    ouve.addEventListener('pointermove', (ev) => { const c = ouve.querySelector('.trilha:not([hidden]) canvas'); if (!c) return; const r = c.getBoundingClientRect(), q = (ev.clientX - r.left) / r.width; mira = q >= 0 && q <= 1 ? (1 - q) * App.GUARDA : null; });
    ouve.addEventListener('pointerleave', () => { mira = null; });
    caixa.append(el('div.tela__cab', null, el('h2', null, 'Tela do jogador'), el('small', null, 'ande com as setas ou arraste no chão'), el('span.solta'), abas), el('div.vidro.vidro--jogador', null, canvas, jOuvir, el('div.pp-canto', null, jLegenda, jLeg), jAviso), ouve);
    jt = telaViva(canvas, () => { luz = null; }); jc = camera(jt);
    document.addEventListener('som-acordou', () => { jOuvir.hidden = true; });
    const alvo = (ev, primeiro) => {
      const [x, y] = ponto(jt, jc, ev), j = App.jogador();
      if (primeiro) { const p = portaEm(x, y, PORTAS.filter((q) => jPortas.has(j.id + q.id))); if (p) { const [a, b] = centroDaPorta(p); if (Math.hypot(a - j.x, b - j.y) > 1.9) dizer('Chegue mais perto da porta.'); else App.mexerPorta(p.id, j); return false; } }
      const casa = Math.floor(x) + ',' + Math.floor(y); if (jArrasto && jArrasto.casa === casa) return true; jArrasto = { casa };
      if (!mem[j.id] || !mem[j.id].vistas.has(casa)) { if (primeiro) dizer('Você ainda não viu esse lugar.'); return true; }
      const r = App.irPara(j, x, y); if (r) dizer(r); return true;
    };
    canvas.addEventListener('pointerdown', (ev) => { if (ev.button !== 0 || ev.timeStamp === fechou) return; jArrasto = null; if (alvo(ev, true)) canvas.setPointerCapture(ev.pointerId); });
    canvas.addEventListener('pointermove', (ev) => { if (jArrasto && ev.buttons) { alvo(ev, false); return; } const [x, y] = ponto(jt, jc, ev), j = App.jogador(); canvas.style.cursor = portaEm(x, y, PORTAS.filter((q) => jPortas.has(j.id + q.id))) ? 'pointer' : Math.hypot(x - j.x, y - j.y) < 0.6 ? 'grab' : 'default'; });
    const fim = () => { jArrasto = null; }; canvas.addEventListener('pointerup', fim); canvas.addEventListener('pointercancel', fim);
    canvas.addEventListener('keydown', (ev) => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[ev.key]; if (!d) return; ev.preventDefault(); App.soltarRoteiro(); const r = App.passoDe(App.jogador(), d[0], d[1]); if (r) dizer(r); });
  }
  let relogio = 0;
  function dizer(t) { jAviso.textContent = t; jAviso.classList.add('visivel'); clearTimeout(relogio); relogio = setTimeout(() => jAviso.classList.remove('visivel'), 2400); }

  /** O que a ficha enxerga agora, somado ao que ela já viu. */
  function olhar(j) {
    const e = App.estado(), conhece = App.vePassagem(j);
    const m = mem[j.id] || (mem[j.id] = { c: Arte.nova(L * 14, A * 14), vistas: new Set(), chave: '', versao: 0, portas: new Map() });
    const chave = j.x.toFixed(2) + j.y.toFixed(2) + conhece + PORTAS.map((p) => +e.portas[p.id].aberta).join('');
    if (chave === m.chave) return m;
    m.chave = chave; m.versao += 1; m.conhece = conhece; m.pts = Arte.visao(j.x, j.y, 15, e.portas, conhece);
    const g = m.c.getContext('2d'); g.setTransform(14, 0, 0, 14, 0, 0); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.18; g.lineJoin = 'round'; Arte.poligono(g, m.pts); g.fill(); g.stroke();
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (!m.vistas.has(x + ',' + y) && Arte.dentroDo(m.pts, x + 0.5, y + 0.5)) m.vistas.add(x + ',' + y);
    for (const p of PORTAS) {
      if (p.secreta && !conhece) { m.portas.delete(p.id); continue; }
      const [a, b] = centroDaPorta(p), dx = p.dir === 'v' ? (j.x > a ? 0.22 : -0.22) : 0, dy = p.dir === 'h' ? (j.y > b ? 0.22 : -0.22) : 0;
      if (Arte.dentroDo(m.pts, a + dx, b + dy)) { m.portas.set(p.id, { aberta: e.portas[p.id].aberta, vendo: true }); e.viu[j.id].add(p.id); } else if (m.portas.has(p.id)) m.portas.get(p.id).vendo = false;
    }
    return m;
  }

  function desenharJogador(dt) {
    const j = App.jogador(), v = App.chegou[j.id], g = jt.ctx; if (!jt.w || !v) return;
    const calmo = Movimento.reduzido, m = olhar(j);
    jc.e = Math.max(20, Math.min(46, Math.min(jt.w / 14, jt.h / 11)));
    const meiaL = jt.w / jc.e / 2, meiaA = jt.h / jc.e / 2, preso = (q, meia, total) => (total + 2 <= meia * 2 ? total / 2 : Math.max(meia - 1, Math.min(total - meia + 1, q)));
    const ax = preso(j.x, meiaL, L), ay = preso(j.y, meiaA, A), longe = Math.hypot(jc.x - ax, jc.y - ay) > 6, f = calmo || longe ? 1 : 1 - Math.exp(-dt * 8); jc.x += (ax - jc.x) * f; jc.y += (ay - jc.y) * f;
    const esc = jc.e * jt.dpr, mapa = (m.conhece ? doMestre : doJogador)(esc), W = g.canvas.width, H = g.canvas.height;
    if (!luz || luz.width !== W || luz.height !== H) { luz = Arte.nova(W, H); masc = Arte.nova(W, H); velho = Arte.nova(W, H); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, W, H);

    // o que já viu, apagado
    const vg = velho.getContext('2d'); vg.globalCompositeOperation = 'source-over'; vg.setTransform(1, 0, 0, 1, 0, 0); vg.clearRect(0, 0, W, H); jc.aplicar(vg); vg.drawImage(mapa, 0, 0, L, A); vg.globalCompositeOperation = 'destination-in'; vg.drawImage(m.c, 0, 0, L, A);
    g.globalAlpha = 0.3; g.drawImage(velho, 0, 0); g.globalAlpha = 1;
    // o que vê agora
    const lg = luz.getContext('2d'); lg.globalCompositeOperation = 'source-over'; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, W, H); jc.aplicar(lg); lg.drawImage(mapa, 0, 0, L, A); luzes(lg, 0.2);
    const mg = masc.getContext('2d'); mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, W, H); jc.aplicar(mg); Arte.poligono(mg, m.pts); mg.fillStyle = mg.strokeStyle = '#fff'; mg.lineJoin = 'round'; mg.lineWidth = 0.18; mg.fill(); mg.stroke();
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'destination-in'; lg.drawImage(masc, 0, 0); g.drawImage(luz, 0, 0);
    jc.aplicar(g);

    for (const p of PORTAS) { const q = m.portas.get(p.id), c = j.id + p.id; if (!q) { jPortas.delete(c); continue; } g.globalAlpha = q.vendo ? 1 : 0.4; Arte.porta(g, { ...p, secreta: false }, giro(jPortas, c, q.aberta, dt)); g.globalAlpha = 1; }
    const px = Math.max(12 * jt.dpr, Math.min(15 * jt.dpr, esc * 0.42));
    if (j.rota) { const [x, y] = j.rota[j.rota.length - 1]; g.strokeStyle = 'rgba(159,196,255,.75)'; g.lineWidth = 0.07; Arte.bola(g, x, y, 0.3); g.stroke(); }
    for (const q of App.estado().jogadores) if (q !== j && Arte.dentroDo(m.pts, q.x, q.y)) { Arte.ficha(g, q, q.x, q.y, esc); Arte.escrever(g, q.nome, q.x, q.y + 0.62 + (px * 0.6) / esc, px, '#dbe8ff', 'rgba(0,0,0,.85)', 600); }
    // de que lado chega cada som: um arco por lado, o mais forte manda
    const lados = new Map(); for (const s of v.salas) if (s.lado !== null && (!lados.has(s.lado) || lados.get(s.lado).volume < s.volume)) lados.set(s.lado, s);
    for (const [l, s] of lados) Arte.arcos(g, j.x, j.y, l, s.volume, s.abafado, App.tempo, calmo);
    Arte.ficha(g, j, j.x, j.y, esc);
  }

  // ------------------------------------------------------------------ as letras na tela dele
  const desc = (s) => O.palavra(s.volume) + (s.abafado ? ', abafado' : '') + (s.lado !== null ? ', ' + O.ROSA[s.lado] : '');
  /** Um aviso por vez: fica o mais forte, e ele só cede o lugar depois de dar tempo de ler. */
  const LER = 2.2;
  function legendar(v) {
    const todos = App.legenda ? [...v.salas, ...(v.porta ? [v.porta] : [])].sort((a, b) => b.volume - a.volume) : [], agora = App.tempo;
    const mesmo = legenda && todos.find((s) => s.chave === legenda.chave), lido = !legenda || agora - legenda.desde > LER;
    if (legenda && (!App.legenda || (lido && mesmo !== todos[0]))) { legenda.no.remove(); legenda = null; }
    const s = legenda ? mesmo : todos[0]; if (!s) return;
    if (!legenda) { const seta = ic('lado'), roda = ic('onda'), nome = el('b'), txt = el('span'); legenda = { chave: s.chave, desde: agora, no: el('p.legenda__um', null, seta, roda, nome, txt), seta, roda, nome, txt }; jLegenda.append(legenda.no); }
    const n = legenda; por(n.nome, s.texto); por(n.txt, desc(s)); n.seta.style.display = s.lado === null ? 'none' : ''; n.roda.style.display = s.lado === null ? '' : 'none'; n.seta.style.transform = 'rotate(' + (s.lado || 0) * 45 + 'deg)';
  }

  const COR = { cena: '#c98a2e', mao: '#c98a2e', sala: '#5b93d6' };
  /** Uma faixa por som: os últimos segundos, com o mesmo tamanho para todos. Listrado é abafado. */
  function riscar(l, n) {
    const c = n.canvas, w = Math.round(c.clientWidth * 2), h = 40; if (!w) return; if (c.width !== w) { c.width = w; c.height = h; }
    const g = c.getContext('2d'), agora = App.estado().t, X = (t) => w - ((agora - t) / App.GUARDA) * w, Y = (v) => h - 2 - Math.pow(v, 0.6) * (h - 6); g.clearRect(0, 0, w, h);
    g.fillStyle = COR[l.grupo];
    // um pedaço por trecho igual: cheio quando chega limpo, listrado quando chega abafado
    const p = l.pontos; let i = 0;
    while (i < p.length) {
      let f = i; while (f + 1 < p.length && p[f + 1][0] - p[f][0] <= 0.6 && p[f + 1][2] === p[i][2]) f++;
      const fim = f + 1 < p.length && p[f + 1][0] - p[f][0] <= 0.6 ? X(p[f + 1][0]) : X(p[f][0]); g.beginPath(); g.moveTo(X(p[i][0]), h); for (let k = i; k <= f; k++) g.lineTo(X(p[k][0]), Y(p[k][1])); g.lineTo(fim, Y(p[f][1])); g.lineTo(fim, h); g.closePath();
      if (p[i][2]) { g.globalAlpha = 0.16; g.fill(); g.save(); g.clip(); g.globalAlpha = 0.5; const passo = 10, x0 = X(p[i][0]), giro = (agora / App.GUARDA) * w; for (let x = Math.floor((x0 + giro) / passo) * passo - giro; x < fim; x += passo) g.fillRect(x, 0, passo / 2, h); g.restore(); } else { g.globalAlpha = 0.42; g.fill(); }
      i = f + 1;
    }
    g.globalAlpha = 1; g.strokeStyle = COR[l.grupo]; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); let solto = true; l.pontos.forEach(([t, v], i) => { const pausa = i && t - l.pontos[i - 1][0] > 0.6; if (solto || pausa) { g.moveTo(X(t), Y(v)); solto = false; } else g.lineTo(X(t), Y(v)); }); g.stroke();
    g.fillStyle = 'rgba(236,234,228,.14)'; g.fillRect(0, h - 2, w, 2);
    if (mira !== null) { g.fillStyle = 'rgba(236,234,228,.7)'; g.fillRect(w - (mira / App.GUARDA) * w - 1, 0, 2, h); }
  }
  function trilhar() {
    const h = App.historia[App.jog], agora = App.estado().t;
    for (const [k, n] of trilhas) if (!h.has(k) || n.de !== App.jog) { n.no.remove(); trilhas.delete(k); }
    for (const l of h.values()) {
      let n = trilhas.get(l.chave); if (!n) { const nome = el('b'), le = el('small'), canvas = el('canvas', { 'aria-hidden': 'true' }), txt = el('output'); n = { de: App.jog, no: el('div.trilha', null, el('span.trilha__nome', null, nome, le), canvas, txt), nome, le, canvas, txt }; trilhas.set(l.chave, n); jTrilhas[l.grupo === 'sala' ? 'sala' : 'cena'].append(n.no); }
      por(n.nome, l.nome); por(n.le, l.texto.toLowerCase().includes(l.nome.toLowerCase()) ? '' : l.texto); let q = l.pontos[l.pontos.length - 1];
      if (mira !== null) q = l.pontos.reduce((m, p) => (Math.abs(p[0] - (agora - mira)) < Math.abs(m[0] - (agora - mira)) ? p : m), q || [0, 0, 0]);
      const fora = !q || Math.abs(q[0] - (agora - (mira || 0))) > 0.7; por(n.txt, fora || q[1] === 0 ? 'silêncio' : O.palavra(q[1]) + (q[2] ? ', abafado' : '')); n.no.classList.toggle('trilha--quieta', fora || q[1] === 0); riscar(l, n);
    }
    // O painel não muda de altura: passou do que cabe, sai da lista o som calado há mais tempo.
    const alta = innerHeight >= 800, ultimo = (l) => { for (let i = l.pontos.length - 1; i >= 0; i--) if (l.pontos[i][1] > 0) return l.pontos[i][0]; return -1; };
    for (const [grupo, cabem] of [['cena', alta ? 3 : 2], ['sala', alta ? 4 : 3]]) [...h.values()].filter((l) => (l.grupo === 'sala') === (grupo === 'sala')).sort((a, b) => ultimo(b) - ultimo(a)).forEach((l, i) => { trilhas.get(l.chave).no.hidden = i >= cabem; });
    jTrilhas.sala.classList.toggle('trilhas--vazia', !jTrilhas.sala.childElementCount); jTrilhas.cena.classList.toggle('trilhas--vazia', !jTrilhas.cena.childElementCount);
  }

  // ================================================================== juntas
  Telas.montar = () => {
    montarMestre(document.getElementById('mestre')); montarSaida(document.getElementById('saida')); montarJogador(document.getElementById('jogador'));
    Telas.trocou(); lembrar();
  };
  /** A Ana chegou pela Entrada e a Bia atravessou a Galeria: já conhecem esse chão. */
  function lembrar() {
    const e = App.estado(), [a, b] = e.jogadores; for (const k of Object.keys(mem)) delete mem[k];
    const passou = (j, lista) => { const g = { x: j.x, y: j.y }; for (const [x, y] of lista) { j.x = x; j.y = y; olhar(j); } Object.assign(j, g); olhar(j); };
    passou(a, [[9.5, 16.5], [13.5, 16.5], [9.5, 10.5], [9.5, 2.5]]); passou(b, [[9.5, 16.5], [9.5, 4.5]]);
    jPortas.clear();
  }
  Telas.lembrar = lembrar;
  Telas.trocou = () => { jc.x = App.jogador().x; jc.y = App.jogador().y; jAbas.forEach((b, i) => { const sim = App.estado().jogadores[i].id === App.jog; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; }); por(jTit, 'O que a ' + App.jogador().nome + ' ouve'); if (legenda) { legenda.no.remove(); legenda = null; } Telas.lento(); };
  Telas.lento = () => {
    atualizarMestre(); legendar(App.chegou[App.jog]); trilhar(); jLeg.setAttribute('aria-pressed', String(App.legenda));
    for (const b of document.querySelectorAll('#situacoes button')) b.setAttribute('aria-pressed', String(b.dataset.id === App.situacao));
  };
  // Todas as fichas olham, não só a da tela aberta: é assim que o mestre sabe que porta cada uma já viu.
  Telas.desenhar = (dt) => { for (const j of App.estado().jogadores) olhar(j); desenharMestre(dt); desenharJogador(dt); };
  App.telas = Telas;
})();
