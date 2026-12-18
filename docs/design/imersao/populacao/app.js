/*
 * O protótipo da POPULAÇÃO: o estado, a barra do mapa, as ferramentas, o pincel (com desfazer), a sessão
 * e as situações prontas. Um dado só: o bairro pintado é o mesmo que o cartão "Gente de fundo" da sala mostra.
 */
(function () {
  'use strict';
  const C = window.Cidade, Censo = window.Censo, G = window.Gente;
  const { el, ic, botaoQuePergunta, recado, Desfazer, Movimento, setasNoGrupo } = window.UI;
  const COR_DO_JEITO = { guarda: '#7f97b5', trabalhador: '#c08a4f', vendedor: '#d6b45a', morador: '#8fae7d', bicho: '#a58f7a' };
  const POR_CASA = 6;

  const App = { hora: 'D', modo: 'mestre', ferramenta: 'olhar', pincel: 'mercado', sel: 'taverna', verBairros: false, pagina: 'populacao' };
  window.App = App;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  App.iniciar = () => {
    App.cid = C.criar();
    App.censo = Censo.criar('vila-do-vau');
    App.sim = G.criar(App.censo, 7);
    App.bia = { id: 'bia', nome: 'Bia', letra: 'B', cor: '#d9776a', x: 15.5, y: 21.6, ang: -Math.PI / 2, jogadora: true };
    App.sim.fichas.push(App.bia);
    // cada estabelecimento já nasce com dono: uma pessoa do censo, escolhida pelo mestre ao montar a cidade
    for (const s of App.cid.areas) if (s.estab) { const b = s.bairro || 'mercado'; s.estab.dono = Censo.consultar(App.censo, b, Censo.moradorDaVaga(App.censo, b, s.id + '-dono', 0)).pessoa.id; }
    App.inicial = { pincel: App.fotoDoPincel(), andares: App.cid.areas.map((a) => a.andares) };
    window.Mapa.montar(document.getElementById('mestre'));
    montarBarra(); montarFerramentas(); montarTopo(); montarSituacoes(); montarGuia();
    App.livro.montar(document.getElementById('livro'));
    window.Lista.montar(document.getElementById('lista-cidade'));
    App.abrirPagina('populacao');
    recado('Pinte bairros sobre as salas, dê função aos prédios e clique num figurante para falar com ele.', '');
    document.addEventListener('keydown', atalhos);
  };

  // ------------------------------------------------------------------ mudanças, num lugar só
  App.mexeuNaVista = () => G.mexeu(App.sim, false);
  App.censoMudou = () => { App.livro.atualizar(); atualizarTopo(); };
  App.recado = recado;
  App.abrirPagina = (id) => { App.pagina = id; App.livro.refazer(); };
  App.selecionar = (id) => { App.sel = id; App.livro.refazer(); };
  /** Uma ficha entrou numa sala (ou o mestre a soltou lá): o painel passa a mostrar essa sala. */
  App.seguirSala = (id) => App.livro.seguir(id);
  /** Mudou regra de gente (bairro, evento, estabelecimento): todo mundo repensa o que faz. `chao`: os móveis mudaram. */
  App.regraMudou = (op) => {
    if (op && op.chao) { C.refazerGrade(App.cid); window.Mapa.refazerChao(); }
    if (op && op.tinta) window.Mapa.refazerTinta();
    G.mexeu(App.sim, true);
    App.livro.atualizar();
  };

  // ------------------------------------------------------------------ o pincel de bairro e o pincel livre de casas
  App.fotoDoPincel = () => ({ bairros: App.cid.areas.map((a) => a.bairro), gente: App.cid.areas.map((a) => a.gente), casas: new Set(App.cid.casas), moradores: { ...App.censo.moradores } });
  function restaurar(foto) {
    App.cid.areas.forEach((a, i) => { a.bairro = foto.bairros[i]; a.gente = foto.gente[i]; });
    App.cid.casas = new Set(foto.casas); App.censo.moradores = { ...foto.moradores };
    C.refazerGrade(App.cid); window.Mapa.refazerTinta(); window.Mapa.refazerCasas(); G.mexeu(App.sim, true); App.livro.refazer(); atualizarTopo();
  }
  /** Pintar área vazia (sem lotação) dá a ela a lotação Média: é assim que a cidade em branco ganha gente. */
  App.pintarArea = (a, bairro) => { if (a.bairro === bairro) return; a.bairro = bairro; if (bairro && !a.gente) a.gente = 'media'; window.Mapa.refazerTinta(); G.mexeu(App.sim, true); };
  App.porCasa = (k, por) => {
    const area = App.cid.areas[App.cid.area[k]], b = area && area.bairro;
    if (por) App.cid.casas.add(k); else App.cid.casas.delete(k);
    if (b) App.censo.moradores[b] = Math.max(0, App.censo.moradores[b] + (por ? POR_CASA : -POR_CASA));
    C.refazerGrade(App.cid); window.Mapa.refazerCasas(); G.mexeu(App.sim, true); atualizarTopo();
  };
  App.fecharPincelada = (antes, tocou) => {
    if (!tocou.size) return;
    const n = tocou.size, f = App.ferramenta, b = App.cid.bairros[App.pincel];
    const txt = f === 'casas' ? 'Pôs ' + n + (n === 1 ? ' casa' : ' casas') + ' na rua: +' + n * POR_CASA + ' moradores no bairro dela.'
      : f === 'borracha' ? 'Tirou ' + n + (n === 1 ? ' coisa' : ' coisas') + ' do mapa: área sem bairro volta a ter a gente só dela.'
        : 'Pintou ' + n + (n === 1 ? ' área' : ' áreas') + ' de ' + b.nome + ': roupa, o que fazem e % por hora do ' + b.nome + '.' + (App.cid.areas.some((a, i) => !antes.gente[i] && a.gente) ? ' Quem estava vazio ganhou lotação Média.' : '');
    Desfazer.guardar(f === 'casas' ? 'casas' : 'pincel', txt, () => { restaurar(antes); return 'Desfeito: o mapa voltou como estava.'; });
    App.livro.refazer();
  };

  // ------------------------------------------------------------------ a equipe do estabelecimento vira ficha (gente do censo)
  App.porEquipe = (sala) => {
    App.tirarEquipe(sala, true);
    const e = sala.estab, sug = C.equipeSugerida(sala), b = sala.bairro || 'mercado';
    const quem = [];
    for (let i = 0; i < e.equipe; i++) {
      const s = sug[i % Math.max(1, sug.length)] || { jeito: 'morador', movel: null, onde: 'salão' };
      const n = Censo.moradorDaVaga(App.censo, b, sala.id + '-equipe', i), { pessoa } = Censo.consultar(App.censo, b, n);
      const p = ladoDoMovel(sala, s.movel, i);
      App.sim.fichas.push({ id: 'eq-' + sala.id + '-' + i, nome: pessoa.primeiro, letra: pessoa.primeiro.charAt(0), cor: COR_DO_JEITO[s.jeito], x: p.x, y: p.y, ang: Math.PI / 2, equipe: sala.id, jeito: s.jeito, idCenso: pessoa.id });
      if (i === 0 && !e.dono) e.dono = pessoa.id; // o dono escolhido continua dono
      quem.push(pessoa.primeiro + ' (' + C.JEITOS[s.jeito].toLowerCase() + ')');
    }
    e.posta = true;
    recado(sala.nome + ': ' + quem.join(', ') + '. Gente do censo, agora com ficha.', 'bom');
    App.censoMudou(); App.livro.refazer();
  };
  App.tirarEquipe = (sala, quieto) => { App.sim.fichas = App.sim.fichas.filter((a) => a.equipe !== sala.id); sala.estab.posta = false; if (!quieto) { recado(sala.nome + ': a equipe saiu do mapa. Continua no censo.', ''); App.livro.refazer(); } };
  function ladoDoMovel(sala, o, i) {
    const cid = App.cid, ok = (x, y) => { const k = C.casa(x, y); return C.andavel(cid, k) && cid.areas[cid.area[k]] === sala && !App.sim.fichas.some((a) => Math.hypot(a.x - x, a.y - y) < 0.6); };
    if (o) for (const [dx, dy] of [[o.w + 0.5, 0.5], [-0.5, 0.5], [o.w / 2, o.h + 0.5], [o.w + 0.5, o.h + 0.5], [-0.5, o.h + 0.5]]) if (ok(o.x + dx, o.y + dy)) return { x: o.x + dx, y: o.y + dy };
    const p = C.pontoLivre(cid, sala, App.sim.rnd);
    return p || { x: sala.porta + 0.5, y: sala.r[3] - 1.5 + i * 0 };
  }

  // ------------------------------------------------------------------ a sessão
  App.proximaSessao = () => {
    const voltam = Censo.encerrarSessao(App.censo), sim = App.sim;
    sim.fig = []; sim.filas.clear(); sim.vistasAntes = new Set(); window.Mapa.fecharCartao(); G.mexeu(sim, false);
    const nomes = Object.values(App.censo.consultados).filter((f) => f.memorias.length).slice(0, 3).map((f) => Censo.pessoa(App.censo, f.bairro, f.n).primeiro);
    recado('Sessão ' + App.censo.sessao + ' começou. ' + (voltam ? nomes.join(', ') + (voltam > 3 ? ' e mais ' + (voltam - 3) : '') + ' ' + (voltam === 1 ? 'volta e lembra' : 'voltam e lembram') + ' do grupo.' : 'Ninguém tinha memória do grupo para levar.'), 'bom');
    atualizarTopo(); App.livro.refazer();
  };

  // ------------------------------------------------------------------ topo: sessão, desfazer, menos movimento
  let sessaoNo;
  function montarTopo() {
    document.getElementById('desfazer').addEventListener('click', () => Desfazer.fazer());
    const mm = document.getElementById('menos-movimento');
    const marca = () => mm.setAttribute('aria-pressed', String(Movimento.reduzido));
    mm.addEventListener('click', () => { Movimento.definir(!Movimento.reduzido); marca(); }); marca();
    document.getElementById('de-novo').addEventListener('click', () => location.reload());
    sessaoNo = el('span.sessao__n');
    const bt = botaoQuePergunta('button.gr-bt.gr-bt--p', 'Encerrar sessão', () => 'Encerrar a sessão ' + App.censo.sessao + '?', () => App.proximaSessao(), 'proxima');
    document.getElementById('sessao').append(sessaoNo, bt);
    atualizarTopo();
  }
  function atualizarTopo() {
    if (!sessaoNo) return;
    sessaoNo.textContent = 'Sessão ' + App.censo.sessao + ' · ' + Censo.total(App.censo).toLocaleString('pt-BR') + ' moradores · ' + Censo.quantosConsultados(App.censo) + ' com nome';
  }

  // ------------------------------------------------------------------ a barra em cima do mapa
  function seg(rotulo, opcoes, ler, gravar, classe) {
    const botoes = opcoes.map((o) => el('button.gr-seg__op', { role: 'radio', title: o.dica, aoClicar: () => { gravar(o.valor); atualizar(); } }, o.icone ? ic(o.icone) : null, el('span', null, o.rotulo)));
    const no = el('div.gr-seg' + (classe || ''), { role: 'radiogroup', 'aria-label': rotulo }, ...botoes);
    const atualizar = () => { const v = ler(); botoes.forEach((b, i) => { const sim = opcoes[i].valor === v; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; }); };
    setasNoGrupo(no, botoes); atualizar();
    return { no, atualizar };
  }
  let barraVivos = [], orcNo, orcBarra, orcN, orcSub;
  App.mudarHora = (h) => { App.hora = h; window.Predio.esquecer(); G.mexeu(App.sim, true); App.livro.atualizar(); for (const v of barraVivos) v.atualizar(); };
  App.mudarModo = (m) => {
    App.modo = m; window.Mapa.fecharCartao();
    if (m === 'jogadora') { App.ferramenta = 'olhar'; if (window.Lista.aberta()) window.Lista.fechar(); App.mostrarGuia(false); recado('Tela da Bia, sem o painel do mestre: ela vê só em volta dela e os prédios fechados. Clique na rua para ela andar; entre numa porta para abrir o prédio.', ''); }
    else window.Mapa.enquadrar();
    document.body.classList.toggle('na-rua', m === 'jogadora');
    G.mexeu(App.sim, false); for (const v of barraVivos) v.atualizar(); atualizarFerramentas();
  };
  function montarBarra() {
    const { barra } = window.Mapa.nos();
    const hora = seg('Hora do dia', [{ valor: 'D', rotulo: 'Dia', icone: 'dia' }, { valor: 'T', rotulo: 'Tarde', icone: 'tarde' }, { valor: 'N', rotulo: 'Noite', icone: 'noite' }], () => App.hora, App.mudarHora, '.relogio');
    const modo = seg('De quem é a tela', [{ valor: 'mestre', rotulo: 'Mestre', icone: 'olho', dica: 'O mestre vê tudo, os bairros e quantos há dentro de cada prédio' }, { valor: 'jogadora', rotulo: 'Jogadora na rua', icone: 'pessoa', dica: 'Como a Bia vê o bairro de fora' }], () => App.modo, App.mudarModo);
    orcN = el('b'); orcSub = el('small'); orcBarra = el('b');
    orcNo = el('div.orcamento', { role: 'status', title: 'Só aparece na tela quem está à vista, até 80. Quem está em prédio fechado ou fora da vista continua contado na cidade.' }, el('span.orcamento__n', null, orcN), el('i', { 'aria-hidden': 'true' }, orcBarra), orcSub);
    const zoom = el('div.zoom', null,
      el('button.gr-bt.gr-bt--ico', { title: 'Afastar (-)', 'aria-label': 'Afastar', aoClicar: () => window.Mapa.zoom(0.8) }, ic('menos')),
      el('button.gr-bt.gr-bt--ico', { title: 'Aproximar (+)', 'aria-label': 'Aproximar', aoClicar: () => window.Mapa.zoom(1.25) }, ic('mais')),
      el('button.gr-bt.gr-bt--ico', { title: 'A cidade inteira', 'aria-label': 'Ver a cidade inteira', aoClicar: () => window.Mapa.enquadrar() }, ic('inteiro')));
    barra.append(hora.no, modo.no, orcNo, zoom);
    barraVivos = [hora, modo, { atualizar: () => { zoom.hidden = App.modo === 'jogadora'; } }];
  }
  let ultimo = 0;
  App.aCadaQuadro = () => {
    const agora = performance.now(); if (agora - ultimo < 250 || !orcNo) return; ultimo = agora;
    const sim = App.sim, bonecos = sim.fig.filter((f) => !f.sai && !f.some).length;
    const naCidade = App.cid.areas.reduce((s, a) => s + (a._ef ? a._ef.alvo : 0), 0), numero = Math.max(0, naCidade - bonecos), cheio = sim.desejado > C.TETO_CENA;
    const fmt = (n) => n.toLocaleString('pt-BR');
    orcN.replaceChildren(el('b', null, fmt(bonecos)), ' na tela (máx. ' + C.TETO_CENA + ') · ', el('b', null, fmt(naCidade)), ' na cidade');
    orcSub.textContent = cheio ? 'Os outros ' + fmt(numero) + ' não aparecem: ' + fmt(sim.comoNumero) + ' à vista (teto cheio) e o resto em prédio fechado ou fora da vista'
      : numero ? 'Os outros ' + fmt(numero) + ' estão em prédio fechado ou fora da vista' : 'Todos estão na tela';
    orcBarra.style.transform = 'scaleX(' + Math.min(1, bonecos / C.TETO_CENA) + ')';
    orcNo.classList.toggle('orcamento--cheio', cheio && App.modo === 'mestre');
    App.livro.vivo();
  };

  // ------------------------------------------------------------------ as ferramentas de baixo
  let ferrNos = {}, paleta, verBt;
  const FERR = [{ id: 'olhar', icone: 'seta', nome: 'Olhar', tecla: 'V', dica: 'Clique num figurante para falar; num prédio para escolher. Arraste para andar.' }, { id: 'pincel', icone: 'pincel', nome: 'Bairro', tecla: 'B', dica: 'Pincel de bairro: clique ou arraste sobre salas e ruas' }, { id: 'casas', icone: 'casa', nome: 'Casas', tecla: 'C', dica: 'Pincel livre de casas: só na rua aberta, onde não há sala' }, { id: 'borracha', icone: 'borracha', nome: 'Borracha', tecla: 'E', dica: 'Tira o bairro da área, ou a casa da rua' }];
  App.usarFerramenta = (id) => { App.ferramenta = id; window.Mapa.fecharCartao(); atualizarFerramentas(); App.livro.atualizar(); };
  App.armarPincel = (b) => { App.pincel = b; App.usarFerramenta('pincel'); App.livro.refazer(); };
  function montarFerramentas() {
    const { roda } = window.Mapa.nos();
    for (const f of FERR) roda.append(ferrNos[f.id] = el('button.ferr', { 'aria-pressed': 'false', title: f.dica + ' (' + f.tecla + ')', aoClicar: () => App.usarFerramenta(f.id) }, ic(f.icone), el('span', null, f.nome)));
    paleta = el('div.paleta', { role: 'radiogroup', 'aria-label': 'Bairro do pincel' });
    const pastilhas = Object.values(App.cid.bairros).map((b) => el('button.paleta__cor', { role: 'radio', title: b.nome, 'aria-label': b.nome, estilo: { background: b.cor }, aoClicar: () => App.armarPincel(b.id) }));
    paleta.append(...pastilhas); setasNoGrupo(paleta, pastilhas);
    verBt = el('button.gr-chip.gr-chip--p', { 'aria-pressed': 'false', aoClicar: () => { App.verBairros = !App.verBairros; atualizarFerramentas(); } }, 'Ver bairros');
    roda.append(el('span.ferr__sep', { 'aria-hidden': 'true' }), paleta, verBt);
    atualizarFerramentas();
  }
  function atualizarFerramentas() {
    const { roda } = window.Mapa.nos();
    roda.hidden = App.modo === 'jogadora';
    for (const f of FERR) ferrNos[f.id].setAttribute('aria-pressed', String(App.ferramenta === f.id));
    [...paleta.children].forEach((b, i) => { const sim = Object.keys(App.cid.bairros)[i] === App.pincel; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; });
    paleta.classList.toggle('paleta--viva', App.ferramenta === 'pincel');
    verBt.setAttribute('aria-pressed', String(App.verBairros));
  }

  function atalhos(ev) {
    const alvo = ev.target, digitando = alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT');
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !digitando) { if (Desfazer.fazer()) ev.preventDefault(); return; }
    if (digitando || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape') { if (window.Lista.aberta()) return; if (window.Mapa.cartaoAberto()) window.Mapa.fecharCartao(); else if (App.ferramenta !== 'olhar') App.usarFerramenta('olhar'); return; }
    if (App.modo !== 'mestre') return;
    const f = FERR.find((q) => q.tecla.toLowerCase() === ev.key.toLowerCase());
    if (f) { App.usarFerramenta(f.id); ev.preventDefault(); }
  }

  // ------------------------------------------------------------------ situações prontas
  function zerarEventos() { for (const e of Object.values(App.cid.eventos)) e.liga = false; }
  function irParaArea(id, esc) { const a = C.porId(App.cid, id); window.Mapa.irPara((a.r[0] + a.r[2]) / 2, (a.r[1] + a.r[3]) / 2 - 1, esc); }
  function voltarAoComeco() {
    restaurar(App.inicial.pincel); App.cid.areas.forEach((a, i) => { a.andares = App.inicial.andares[i]; a.verDentro = false; });
    App.cid.efeitos.altura.liga = true; window.Predio.esquecer();
  }
  function porBia(x, y) { const b = App.bia; b.x = x; b.y = y; b.alvo = null; b.cam = null; }
  const SITUACOES = [
    { nome: 'A cidade inteira', fazer: () => { App.mudarModo('mestre'); App.mudarHora('D'); zerarEventos(); voltarAoComeco(); App.regraMudou({ chao: true }); porBia(15.5, 21.6); window.Mapa.enquadrar(); App.abrirPagina('populacao'); recado('Vila do Vau: 12 prédios, a praça do mercado e o cais. Cada um tem a altura dos andares dele.', ''); } },
    { nome: 'Taverna por dentro', fazer: () => { App.mudarModo('mestre'); const t = C.porId(App.cid, 'taverna'); t.verDentro = true; App.abrirPagina('populacao'); App.seguirSala('taverna'); irParaArea('taverna', 46); recado('O Caneco Torto aberto: a fachada desceu até o toco de parede e o telhado sumiu. Balcão vira fila; mesas, gente sentada.', ''); } },
    { nome: 'Bia entra na taverna', fazer: async () => { App.mudarModo('mestre'); App.mudarHora('T'); App.abrirPagina('populacao'); porBia(15.5, 22.2); irParaArea('taverna', 44); await espera(300); G.mandar(App.sim, App.cid, App.bia, 15.5, 17.6); recado('A Bia entra no Caneco Torto: com uma ficha lá dentro o prédio abre sozinho, e o painel passa a mostrar o Caneco.', ''); } },
    { nome: 'Prédio de 8 andares no meio da rua', fazer: () => {
      App.mudarModo('mestre'); App.mudarHora('D'); zerarEventos(); App.regraMudou();
      const t = C.porId(App.cid, 'torre'); t.andares = 8; t.verDentro = false; App.cid.efeitos.altura.liga = true; window.Predio.esquecer();
      porBia(42.5, 22.3); App.abrirPagina('cena'); App.selecionar('torre'); window.Mapa.irPara(42.5, 21, 30);
      recado('A Torre do Vigia subiu para 8 andares e a Bia está na rua, atrás dela: a torre fica translúcida e a ficha ganha um anel. Arraste a Bia para sair de trás.', '');
    } },
    { nome: 'Cidade em branco', fazer: () => {
      App.mudarModo('mestre'); App.mudarHora('D'); zerarEventos(); voltarAoComeco();
      for (const a of App.cid.areas) { a.bairro = null; a.gente = null; }
      porBia(15.5, 21.6); App.sel = null;
      App.cid.casas = new Set(); window.Mapa.refazerCasas(); App.regraMudou({ chao: true, tinta: true }); window.Mapa.enquadrar();
      App.abrirPagina('populacao'); App.armarPincel('mercado');
      recado('Cidade em branco: nenhum bairro e ninguém na rua. Com o pincel armado, pinte uma rua ou um prédio: quem estava vazio ganha lotação Média e a gente aparece.', '');
    } },
    { nome: 'Noite', fazer: () => { App.mudarModo('mestre'); App.mudarHora('N'); window.Mapa.enquadrar(); recado('De noite as janelas acendem (55% delas), os lampiões brilham e a taverna enche: o horário dela manda lá dentro.', ''); } },
    { nome: 'Feira', fazer: () => { App.mudarModo('mestre'); App.mudarHora('D'); zerarEventos(); App.cid.eventos.feira.liga = true; App.regraMudou({ chao: true }); App.abrirPagina('populacao'); App.livro.abrirCartao('eventos'); irParaArea('praca', 34); recado('Feira ligada: o Mercado ganha +50% de gente e, na rua, todo mundo faz fila nas barracas.', ''); } },
    { nome: 'Incêndio', fazer: () => { App.mudarModo('mestre'); App.mudarHora('T'); zerarEventos(); App.cid.eventos.incendio.liga = true; App.regraMudou({ chao: true }); App.abrirPagina('populacao'); App.livro.abrirCartao('eventos'); irParaArea('armazem', 30); recado('Incêndio no Armazém Ferraz: o prédio esvazia e as ruas em volta param para assistir.', 'ruim'); } },
    { nome: 'Jogadora na rua', fazer: () => { porBia(15.5, 21.6); App.mudarModo('jogadora'); } },
    { nome: 'Como é hoje', fazer: () => { App.mudarModo('mestre'); const a = App.cid.efeitos.altura; a.liga = !a.liga; window.Predio.esquecer(); App.livro.refazer(); recado(a.liga ? 'Prédios de volta: fachada com andares.' : 'Como é hoje: só o telhado visto de cima, cada sala uma casa térrea. Clique de novo para voltar.', ''); } },
    { nome: 'Próxima sessão', fazer: demoDaSessao },
  ];
  async function demoDaSessao() {
    App.mudarModo('mestre'); App.mudarHora('D'); irParaArea('praca', 34);
    await espera(700);
    const naPraca = App.sim.fig.filter((f) => App.cid.areas[f.ai].id === 'praca' && !f.sai);
    const f = naPraca.sort((a, b) => Math.hypot(a.x - 28, a.y - 16) - Math.hypot(b.x - 28, b.y - 16))[0];
    if (!f) { recado('Ninguém na praça agora para conversar.', 'ruim'); return; }
    window.Mapa.falarCom(f); Censo.lembrar(App.censo, f.idCenso, 'Vocês pagaram a rodada'); App.censoMudou();
    await espera(1400);
    App.proximaSessao();
    await espera(900);
    const volta = App.sim.fig.find((q) => q.idCenso === f.idCenso);
    if (volta) window.Mapa.falarCom(volta);
  }
  function montarSituacoes() {
    const caixa = document.getElementById('situacoes');
    App.guiaBt = el('button.gr-chip.gr-chip--p', { 'aria-pressed': 'true', aoClicar: () => App.mostrarGuia(App.guiaNo.hidden) }, ic('lista'), 'Como testar');
    caixa.append(App.guiaBt, ...SITUACOES.map((s) => el('button.gr-chip', { aoClicar: () => { App.mostrarGuia(false); s.fazer(); } }, s.nome)));
  }
  // ------------------------------------------------------------------ o roteiro para o dono jogar
  const PASSOS = [
    ['Taverna por dentro', ': o Caneco Torto abre e o painel mostra dono, horário, fila e boato.'],
    ['Arraste a ficha da Bia', ' (o disco B) para dentro de outro prédio: ele abre e o painel vai junto. Ctrl+Z desfaz.'],
    ['Clique num figurante', ' na praça, escolha o que ele vai lembrar e aperte Encerrar sessão: ele volta lembrando.'],
    ['Cidade em branco', ': com o pincel armado, pinte a praça e uma rua. A gente aparece.'],
    ['Ligue a Feira e o Incêndio', ' (Eventos, na aba População) e troque Dia, Tarde e Noite.'],
  ];
  function montarGuia() {
    App.guiaNo = el('aside.guia', { 'aria-label': 'Como testar' },
      el('div.guia__cab', null, el('h2', null, 'Como testar'), el('button.gr-bt.gr-bt--ico.gr-bt--p', { title: 'Fechar', 'aria-label': 'Fechar o roteiro', aoClicar: () => App.mostrarGuia(false) }, ic('x'))),
      el('ol.guia__passos', null, ...PASSOS.map(([b, t]) => el('li', null, el('b', null, b), t))),
      el('h3', null, 'Depois de jogar, conte'),
      el('ul.guia__perguntas', null, el('li', null, 'Foi justo ou deu raiva? Em que momento?'), el('li', null, 'Algo lento, rápido ou estranho?'), el('li', null, 'Algo cansou?')),
      el('p.guia__prox', null, 'Próxima peça, se você quiser: ver o andar de cima por dentro. Hoje o corte mostra só o térreo. Você decide.'));
    window.Mapa.nos().vidro.append(App.guiaNo);
  }
  App.mostrarGuia = (sim) => { App.guiaNo.hidden = !sim; App.guiaBt.setAttribute('aria-pressed', String(sim)); };
  App.COR_DO_JEITO = COR_DO_JEITO;
})();
