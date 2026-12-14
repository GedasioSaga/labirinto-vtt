/* O livro do mestre, com as três páginas que o som usa: Ficha (o som da sala), Cena e Sons (a biblioteca do programa). */
(function () {
  'use strict';
  const { el, ic, faixa, escolha, liga, cartao, novoId } = window.UI;
  const { SALAS, sala } = window.Mina;
  const O = window.Ouvir, Sons = window.Sons, Som = window.Som, App = window.App;
  const pct = (v) => Math.round(v * 100) + '%';

  const Painel = { vivos: [] };
  let abertos = {};
  const fechadas = new Set(), favoritos = new Set();
  let corpo, topo, busca = '', aba = 'musicas', soFavoritos = false;
  const marcas = {};

  Painel.montar = (caixa) => {
    const marca = (id, icone, nome) => (marcas[id] = el('button.lombada__marca', { aoClicar: () => App.abrirPagina(id) }, ic(icone), nome));
    topo = el('div.pagina__topo'); corpo = el('div.pagina__corpo.rola');
    caixa.append(el('div.livro', null, el('nav.lombada', { 'aria-label': 'Livro do mestre' }, marca('ficha', 'sala', 'Ficha'), marca('cena', 'cena', 'Cena'), marca('sons', 'nota', 'Sons')), el('div.pagina', null, topo, corpo)));
  };
  const cabeca = (titulo, sub) => { const p = el('p', null, sub); topo.replaceChildren(el('h3', null, titulo), p); return p; };
  function cartoes(pagina, itens) {
    const cs = itens.filter(Boolean).map((i) => cartao({ ...i, aberto: abertos[pagina].has(i.id), aoAbrir: (id, sim) => { if (sim) abertos[pagina].add(id); else abertos[pagina].delete(id); } }));
    corpo.append(...cs.map((c) => c.no)); Painel.vivos.push(...cs);
  }
  Painel.refazer = () => {
    const rola = corpo.scrollTop, foco = document.activeElement && corpo.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    Painel.vivos = []; corpo.replaceChildren();
    ({ ficha: paginaFicha, cena: paginaCena, sons: paginaSons })[App.pagina]();
    for (const k in marcas) { const sim = k === App.pagina; marcas[k].classList.toggle('lombada__marca--aberta', sim); marcas[k].setAttribute('aria-pressed', String(sim)); }
    Painel.atualizar(); corpo.scrollTop = rola;
    const volta = foco && corpo.querySelector('[data-foco="' + foco + '"]'); if (volta) volta.focus({ preventScroll: true });
  };
  /** Cartões todos abertos, como na primeira vez. */
  Painel.esquecer = () => { fechadas.clear(); favoritos.clear(); for (const s of Sons.LISTA) if (s.favorito) favoritos.add(s.id); Painel.recomecar(); };
  Painel.recomecar = () => { abertos = { ficha: new Set(['som', 'secreta']), cena: new Set(['musica', 'efeitos', 'salas', 'portas']) }; busca = ''; soFavoritos = false; Painel.refazer(); };
  Painel.topo = () => { corpo.scrollTop = 0; };
  Painel.atualizar = () => { for (const v of Painel.vivos) v.atualizar(); };
  Painel.prepararBusca = (qual) => { aba = qual; busca = ''; soFavoritos = false; };
  /** Troca o texto só quando muda: não recria nada a cada quadro. */
  const vivo = (no, fn) => ({ no, atualizar: () => { const t = fn(); if (no.textContent !== t) no.textContent = t; } });

  // ------------------------------------------------------------------ peças do som
  /** A linha da biblioteca, com a mesma cara da página Sons do programa. */
  function linhaDoSom(id, { aoClicar, dica, nota, chave, acoes = [], foco }) {
    const s = Sons.um(id), barra = el('span.lb-efeito__barra'); let ate = 0;
    const b = el('button.lb-efeito__tocar', { title: dica, 'aria-label': dica, 'data-foco': foco, aoClicar, estilo: { paddingRight: 6 + acoes.length * 36 + 'px' } },
      el('span.lb-efeito__selo', null, el('span.lb-efeito__icone', null, ic(s.parte === 'musicas' ? 'nota' : 'onda')), s.atalho ? el('span.lb-efeito__tecla', null, String(s.atalho)) : null),
      el('span.lb-efeito__nome', null, s.nome, nota ? el('small', null, nota) : null), el('span.lb-efeito__trilho', null, barra));
    const no = el('div.lb-efeito', null, b, el('div.lb-efeito__acoes', null, ...acoes));
    return { no, atualizar: () => { const c = chave(), t = c && App.soa(c); no.classList.toggle('lb-efeito--tocando', !!t); const q = t ? (t.desde % s.dur) / s.dur : 0; barra.style.transition = q < ate ? 'none' : ''; ate = q; barra.style.transform = 'scaleX(' + q + ')'; for (const a of acoes) if (a.atualizar) a.atualizar(); } };
  }
  const acao = (icone, dica, aoClicar, classe = '', foco) => el('button.lb-efeito__acao' + classe, { title: dica, 'aria-label': dica, 'data-foco': foco, aoClicar }, ic(icone));
  /** Fone de ouvido: só no computador do mestre, sem mandar a ninguém. */
  function ouvirSo(id) {
    const b = acao('ouvido', 'Ouvir só no seu computador', () => Som.provar(id, () => b.atualizar()));
    b.atualizar = () => b.setAttribute('aria-pressed', String(Som.provando() === id));
    return b;
  }

  /** "de 3 a 8 segundos", com quanto falta e o botão que adianta. */
  function deVez(q, chave) {
    const numero = (rot, campo) => { const n = el('input.gr-entrada.gr-entrada--n', { type: 'number', min: '1', max: '600', value: String(q[campo]), 'aria-label': rot + ', em segundos' }); n.addEventListener('input', () => { const v = Math.max(1, Math.min(600, Math.round(Number(n.value) || 1))); q[campo] = v; App.sortearDeNovo(chave()); }); n.addEventListener('change', () => { if (q.ate < q.de) { if (campo === 'de') q.ate = q.de; else q.de = q.ate; } de.value = String(q.de); ate.value = String(q.ate); }); return n; };
    const de = numero('De', 'de'), ate = numero('Até', 'ate'), falta = el('span.vez__falta'), tocar = el('button.gr-bt.gr-bt--p', { aoClicar: () => App.tocarAgora(chave()) }, 'Tocar agora');
    const no = el('div.vez', null, el('span.vez__linha', null, 'De', de, 'a', ate, 'segundos'), falta, tocar);
    return { no, atualizar: () => { const c = chave(), f = App.falta(c), t = !q.ligado ? 'Desligado' : App.soa(c) ? 'Tocando agora' : App.pausado(c) || (f === null ? '' : 'Toca em ' + Math.ceil(f) + ' s'); tocar.disabled = !q.ligado; if (falta.textContent !== t) falta.textContent = t; } };
  }

  // ================================================================== FICHA: o som da sala
  function paginaFicha() {
    const id = App.sala, s = sala(id), k = App.cfg(id), chave = () => 'sala:' + id, sabem = App.sabem(), naoSabem = App.naoSabem(), fechada = s.secreta && !sabem.length;
    const sub = cabeca(s.nome, '');
    Painel.vivos.push({ atualizar: () => { const t = App.salaViva(id), txt = (s.secreta ? (!naoSabem.length ? 'Sala revelada' : sabem.length ? 'Secreta para ' + App.paraQuem(naoSabem) : 'Sala secreta') : 'Sala') + (!k.som ? ', em silêncio' : !k.ligado ? ', som desligado' : t ? ', soando agora' : fechada && !k.vaza ? ', calada para quem está fora' : ', quieta agora'); if (sub.textContent !== txt) sub.textContent = txt; sub.classList.toggle('viva', t); } });

    if (!k.som) {
      cartoes('ficha', [{ id: 'som', icone: 'onda', rotulo: 'Som da sala', corpo: [el('p.gr-nota', null, 'Esta sala não tem som próprio. Aqui só se ouve a música da cena e o que chega pelas portas.'), el('button.gr-bt.gr-bt--largo.gr-bt--primario', { 'data-foco': 'trocar', aoClicar: () => App.pedirSom({ tipo: 'sala', id }) }, ic('mais'), 'Escolher um som')] }]);
      return;
    }

    const vez = deVez(k, chave), longeV = faixa('Volume de longe', { min: 5, max: 60, passo: 5, formato: (v) => v + '%', ler: () => Math.round(k.longeVolume * 100), gravar: (v) => { k.longeVolume = v / 100; App.mexeuNaSala(id); } });
    const longe = escolha('Quem está longe', [{ valor: false, rotulo: 'Não ouve' }, { valor: true, rotulo: 'Ouve baixinho' }], { ler: () => k.longe, gravar: (v) => { k.longe = v; App.mexeuNaSala(id); } });
    const abafa = faixa('Porta fechada abafa', { min: 0, max: 100, passo: 5, formato: (v) => (v === 0 ? 'nada' : v === 100 ? 'tudo' : v + '%'), ler: () => Math.round(k.abafa * 100), gravar: (v) => { k.abafa = v / 100; App.mexeuNaSala(id); } });
    const idTexto = novoId(), texto = el('input.gr-entrada', { id: idTexto, maxlength: '40', value: k.texto }); texto.addEventListener('input', () => { k.texto = texto.value.trim(); App.mudou(); });

    const volume = faixa('Volume', { min: 0, max: 100, passo: 5, formato: (v) => v + '%', ler: () => Math.round(k.volume * 100), gravar: (v) => { k.volume = v / 100; App.mexeuNaSala(id); } });
    const som = [
      linhaDoSom(k.som, { dica: 'Trocar o som', nota: 'clique para trocar', foco: 'trocar', chave, aoClicar: () => App.pedirSom({ tipo: 'sala', id }), acoes: [ouvirSo(k.som), acao('x', 'Tirar o som da sala', () => App.tirarSom(id))] }),
      quemOuve(id),
      liga('Ligado', { ler: () => k.ligado, gravar: (v) => { k.ligado = v; App.mexeuNaSala(id, v ? 'Som da sala ligado.' : 'Som da sala desligado.'); } }),
      !fechada && volume,
      escolha('Toca', [{ valor: 'semParar', rotulo: 'Sem parar' }, { valor: 'deVez', rotulo: 'De vez em quando' }], { ler: () => k.modo, gravar: (v) => { k.modo = v; App.sortearDeNovo(chave()); App.mexeuNaSala(id, v === 'deVez' ? 'Agora toca de vez em quando.' : 'Agora toca sem parar.'); } }),
      { no: vez.no, atualizar: () => { vez.no.hidden = k.modo !== 'deVez'; vez.atualizar(); } },
    ].filter(Boolean);
    const pelaPorta = [
      faixa('Chega até', { min: 1, max: 30, formato: (v) => App.casas(v) + ' fora da sala', ler: () => k.alcance, gravar: (v) => { k.alcance = v; App.mexeuNaSala(id); } }),
      abafa,
      longe, { no: longeV.no, atualizar: () => { longeV.no.hidden = !k.longe; longeV.atualizar(); } },
      el('div.gr-campo', null, el('label.gr-campo__rot', { for: idTexto }, 'O jogador lê'), texto),
    ];

    cartoes('ficha', [
      { id: 'som', icone: 'onda', rotulo: 'Som da sala', resumo: () => (!k.ligado ? 'desligado' : fechada ? '' : pct(k.volume)), corpo: fechada ? som : [...som, ...pelaPorta] },
      s.secreta && { id: 'secreta', icone: 'cadeado', rotulo: 'Sala secreta', resumo: () => (!naoSabem.length ? 'revelada' : k.vaza ? 'vazando' : 'calada'), corpo: [...(naoSabem.length ? vazar(id, k) : [el('p.gr-nota', null, 'Todos já acharam. O som dela vale como o de qualquer sala.')]), ...revelar()] },
      // Enquanto ninguém achou a passagem, estes ajustes não valem: ficam recolhidos, para não parecerem os de agora.
      fechada && { id: 'depois', icone: 'porta', rotulo: 'Quando for descoberta', resumo: () => '', corpo: [el('p.gr-nota', null, 'Só valem depois de revelar. O volume é a exceção: ele já pesa no que vaza.'), volume, ...pelaPorta] },
    ]);
  }

  /** Para quem revelar. O primeiro clique só abre esta pergunta; é a resposta que revela. */
  Painel.pergunta = () => {
    const falta = App.naoSabem(), todos = falta.length === App.estado().jogadores.length;
    return el('div.revelar', { role: 'group', tabIndex: -1, 'aria-label': 'Revelar a passagem para quem?' },
      el('p.revelar__tit', null, 'Revelar para quem?'),
      ...(falta.length > 1 ? [el('button.gr-bt.gr-bt--p', { aoClicar: () => App.revelarPara(falta) }, 'Para todos')] : []),
      ...falta.map((j) => el('button.gr-bt.gr-bt--p', { aoClicar: () => App.revelarPara([j]) }, el('i.bolinha', { estilo: { background: j.cor } }), (todos ? 'Só para a ' : 'Para a ') + j.nome)),
      el('button.gr-bt.gr-bt--p.revelar__nao', { aoClicar: App.cancelarRevelar }, 'Cancelar'));
  };
  function revelar() {
    const sabem = App.sabem(), falta = App.naoSabem(), l = [];
    if (sabem.length && falta.length) l.push(el('p.gr-nota', null, App.juntar(sabem) + ' já achou. ' + App.juntar(falta) + ' não sabe que existe.'));
    if (falta.length) l.push(App.revelando === 'ficha' ? Painel.pergunta() : el('button.gr-bt.gr-bt--largo', { 'data-foco': 'revelar', aoClicar: () => App.pedirRevelar('ficha') }, ic('porta'), 'Revelar a passagem' + (sabem.length ? ' para ' + App.paraQuem(falta) : '') + '…'));
    if (sabem.length) l.push(el('button.gr-bt.gr-bt--largo', { 'data-foco': 'esconder', aoClicar: App.esconderDeNovo }, ic('cadeado'), 'Esconder de novo'));
    return l;
  }

  /** O que a sala secreta deixa escapar, só por ordem do mestre. */
  function vazar(id, k) {
    const idT = novoId(), texto = el('input.gr-entrada', { id: idT, maxlength: '40', value: k.vazaTexto }); texto.addEventListener('input', () => { k.vazaTexto = texto.value.trim(); App.mudou(); });
    const ate = faixa('Até', { min: 1, max: 8, formato: (v) => App.casas(v) + ' da parede', ler: () => k.vazaAte, gravar: (v) => { k.vazaAte = v; App.mexeuNaSala(id); } });
    const vol = faixa('Volume do que vaza', { min: 5, max: 100, passo: 5, formato: (v) => v + '%', ler: () => Math.round(k.vazaVolume * 100), gravar: (v) => { k.vazaVolume = v / 100; App.mexeuNaSala(id); } }), parte = el('p.gr-nota');
    // O aviso fica à vista antes e depois de ligar: o texto esconde o nome, o ouvido não.
    const aviso = el('p.gr-nota.gr-nota--aviso'), avisar = () => 'Vaza o próprio som da sala, abafado. Dá para reconhecer "' + Sons.um(k.som).nome + '" de ouvido, mesmo lendo "' + (k.vazaTexto || '…') + '".';
    const mais = el('div.gr-campo.junto', null, ate.no, vol.no, parte, el('div.gr-campo', null, el('label.gr-campo__rot', { for: idT }, 'O jogador lê'), texto));
    return [
      el('p.gr-nota', null, 'Fica calada se a sala está escondida dos jogadores ou se a passagem secreta ainda não foi achada: basta uma das duas. Nem a música abaixa.'),
      liga('Deixar vazar pela parede', { ler: () => k.vaza, gravar: (v) => { k.vaza = v; App.mexeuNaSala(id, v ? 'O som vaza pela parede.' : 'Parou de vazar.'); }, ajuda: () => (k.vaza ? 'Quem chega perto da parede ouve, sem saber de que lado vem.' : '') }),
      vivo(aviso, avisar),
      { no: mais, atualizar: () => { mais.hidden = !k.vaza; ate.atualizar(); vol.atualizar(); const t = 'É uma parte do volume da sala, que está em ' + pct(k.volume) + '.'; if (parte.textContent !== t) parte.textContent = t; } },
    ];
  }

  function quemOuve(id) {
    const linhas = App.estado().jogadores.map((j) => { const b = el('b'), o = el('output'), d = el('small'); return { j, b, o, d, no: el('div.ouvinte', null, el('span.ouvinte__nome', null, el('i.bolinha', { estilo: { background: j.cor } }), j.nome), el('i.medidor', null, b), o, d) }; });
    const porque = (c) => {
      if (!c) return '';
      if (c.porque === 'sala secreta') return c.vaza ? 'longe da parede' : 'não sabe da sala: não recebe nada';
      if (c.porque === 'desligado' || c.porque === 'você pausou') return c.porque;
      if (c.dentro) return 'dentro da sala';
      if (c.vaza) return 'pela parede';
      if (c.longe) return 'de longe';
      if (!c.d) return 'não há caminho';
      return 'a ' + App.casas(c.d) + (c.n ? ', ' + c.n + (c.n === 1 ? ' porta fechada' : ' portas fechadas') : ', caminho livre') + (c.d >= App.cfg(id).alcance ? ': longe demais' : c.fundo ? ': no fundo, há sons mais fortes' : '');
    };
    return { no: el('div.ouvintes', { role: 'group', 'aria-label': 'Quem ouve agora' }, el('span.gr-campo__rot', null, 'Quem ouve agora'), ...linhas.map((l) => l.no)), atualizar: () => { for (const l of linhas) { const c = App.doMestre(l.j.id).conta[id], mudo = !c || (c.porque && c.porque !== 'entre toques'), v = mudo || !c.volume ? 0 : c.volume; l.b.style.transform = 'scaleX(' + v + ')'; l.b.classList.toggle('abafado', !mudo && !!c.abafado); const t = mudo ? 'não ouve' : O.palavra(v) + (c.abafado ? ', abafado' : ''), q = porque(c); if (l.o.textContent !== t) l.o.textContent = t; if (l.d.textContent !== q) l.d.textContent = q; } } };
  }

  // ================================================================== CENA
  function paginaCena() {
    const e = App.estado(), c = e.cena;
    cabeca('Cena', 'Mina velha');
    const pausa = el('button.gr-bt.gr-bt--largo', { 'data-foco': 'pausa', aoClicar: App.pausarCena });
    const sozinha = liga('Começa sozinha ao abrir', { ler: () => c.sozinha, gravar: (v) => { c.sozinha = v; } });
    corpo.append(el('div.mando', null, pausa, sozinha.no, el('button.gr-bt.gr-bt--p', { 'data-foco': 'abrir', aoClicar: App.abrirCena }, 'Abrir a cena de novo')));
    Painel.vivos.push(sozinha, { atualizar: () => { const t = e.cenaParada ? 'Tocar música e efeitos' : 'Pausar música e efeitos'; if (pausa.textContent !== t) pausa.replaceChildren(ic(e.cenaParada ? 'tocar' : 'pausa'), t); } });
    const musica = [
      c.musica ? linhaDoSom(c.musica, { dica: 'Trocar a música da cena', nota: 'clique para trocar', foco: 'musica', chave: () => 'musica', aoClicar: () => App.pedirSom({ tipo: 'musica' }), acoes: [ouvirSo(c.musica)] }) : el('button.gr-bt.gr-bt--largo', { aoClicar: () => App.pedirSom({ tipo: 'musica' }) }, 'Escolher uma música'),
      liga('Ligada', { ler: () => c.musicaLigada, gravar: (v) => { c.musicaLigada = v; App.mudou(); } }),
      faixa('Volume', { min: 0, max: 100, passo: 5, formato: (v) => v + '%', ler: () => Math.round(c.volume * 100), gravar: (v) => { c.volume = v / 100; App.mudou(); } }),
      faixa('Abaixa quando uma sala soa perto', { min: 0, max: 100, passo: 5, formato: (v) => (v === 0 ? 'nada' : v === 100 ? 'some' : v + '%'), ler: () => Math.round(c.abaixa * 100), gravar: (v) => { c.abaixa = v / 100; App.mudou(); } }),
      liga('Cala na sala que tem música própria', { ler: () => c.cede, gravar: (v) => { c.cede = v; App.mudou(); } }),
    ];
    const efeitos = c.efeitos.map((q) => {
      const chave = () => 'efeito:' + q.id, linha = linhaDoSom(q.som, { dica: 'Tocar agora: ' + Sons.um(q.som).nome, chave, aoClicar: () => App.tocarAgora(chave()), acoes: [ouvirSo(q.som), acao('x', 'Tirar da cena', () => { c.efeitos.splice(c.efeitos.indexOf(q), 1); App.mudou(); Painel.refazer(); })] });
      const v = faixa('Volume', { min: 0, max: 100, passo: 5, formato: (x) => x + '%', ler: () => Math.round(q.volume * 100), gravar: (x) => { q.volume = x / 100; App.mudou(); } }), vez = deVez(q, chave), l = liga('Ligado', { ler: () => q.ligado, gravar: (x) => { q.ligado = x; App.mudou(); } });
      const mais = el('div.gr-campo.junto', null, vez.no, v.no);
      return { no: el('div.efeito', null, linha.no, l.no, mais), atualizar: () => { linha.atualizar(); vez.atualizar(); v.atualizar(); l.atualizar(); mais.hidden = !q.ligado; } };
    });
    efeitos.push(el('button.gr-bt.gr-bt--largo', { 'data-foco': 'mais', aoClicar: () => App.pedirSom({ tipo: 'efeito' }) }, ic('mais'), 'Acrescentar um efeito'));

    const calar = el('button.gr-bt.gr-bt--largo', { 'data-foco': 'calar', aoClicar: () => App.calarSalas(!e.calar) });
    const salas = SALAS.map((s) => {
      const k = e.salas[s.id], nota = el('small');
      const abre = el('button.sala-linha__nome', { aoClicar: () => App.escolherSala(s.id) }, el('span', null, s.nome), nota);
      const l = k.som ? liga('Som da sala: ' + s.nome, { ler: () => k.ligado, gravar: (v) => { k.ligado = v; App.mexeuNaSala(s.id); } }) : null; if (l) l.no.classList.add('gr-liga--so');
      return { no: el('div.sala-linha', null, abre, l ? l.no : null), atualizar: () => { const t = !k.som ? 'sem som' : Sons.um(k.som).nome + (s.secreta && App.naoSabem().length ? (k.vaza ? ', vazando' : App.sabem().length ? ', secreta para ' + App.paraQuem(App.naoSabem()) : ', secreta e calada') : ''); if (nota.textContent !== t) nota.textContent = t; if (l) l.atualizar(); } };
    });
    salas.push(escolha('Sons de sala na frente ao mesmo tempo', [1, 2, 3, 9].map((n) => ({ valor: n, rotulo: n === 9 ? 'Todos' : String(n) })), { ler: () => c.destaque, gravar: (v) => { c.destaque = v; App.mudou(); } }), el('p.gr-nota', null, 'Os outros ficam bem no fundo.'));
    salas.push({ no: calar, atualizar: () => { const t = e.calar ? 'Salas voltam a tocar' : 'Pausar as salas para todos'; if (calar.textContent !== t) calar.replaceChildren(ic(e.calar ? 'tocar' : 'pausa'), t); } });
    const q = c.portas, portas = [
      liga('Ligado', { ler: () => q.ligado, gravar: (v) => { q.ligado = v; App.mudou(); } }),
      liga('Portas que o jogador ainda não viu também soam', { ler: () => q.naoVistas, gravar: (v) => { q.naoVistas = v; App.mudou(); }, ajuda: () => (q.naoVistas ? 'Ele ouve a porta e de que lado ela está, mesmo sem saber dela. A passagem secreta segue calada.' : 'A porta que a ficha nunca viu fica só com você.') }),
      faixa('Volume', { min: 0, max: 100, passo: 5, formato: (v) => v + '%', ler: () => Math.round(q.volume * 100), gravar: (v) => { q.volume = v / 100; App.mudou(); } }),
      faixa('Chega até', { min: 1, max: 30, formato: (v) => App.casas(v), ler: () => q.alcance, gravar: (v) => { q.alcance = v; App.mudou(); } }),
      faixa('Porta fechada abafa', { min: 0, max: 100, passo: 5, formato: (v) => (v === 0 ? 'nada' : v === 100 ? 'tudo' : v + '%'), ler: () => Math.round(q.abafa * 100), gravar: (v) => { q.abafa = v / 100; App.mudou(); } }),
    ];

    cartoes('cena', [
      { id: 'musica', icone: 'nota', rotulo: 'Música da cena', resumo: () => (e.cenaParada ? 'pausada' : !c.musicaLigada ? 'desligada' : pct(c.volume)), corpo: [el('p.gr-nota', null, 'Todos ouvem, onde estiverem.'), ...musica] },
      { id: 'efeitos', icone: 'relogio', rotulo: 'De vez em quando', resumo: () => (e.cenaParada ? 'pausados' : String(c.efeitos.filter((q) => q.ligado).length)), corpo: [el('p.gr-nota', null, 'Todos ouvem. A hora de cada toque é sorteada.'), ...efeitos] },
      { id: 'salas', icone: 'sala', rotulo: 'Salas com som', resumo: () => (e.calar ? 'pausadas' : String(Object.values(e.salas).filter((k) => k.som && k.ligado).length)), corpo: [el('p.gr-nota', null, 'Só ouve quem está perto, pela porta.'), ...salas] },
      { id: 'portas', icone: 'porta', rotulo: 'Som das portas', resumo: () => (q.ligado ? pct(q.volume) : 'desligado'), corpo: [el('p.gr-nota', null, 'Anda pelo mesmo caminho do som das salas.'), ...portas] },
    ]);
  }

  // ================================================================== SONS: a biblioteca
  const limpo = (t) => t.normalize('NFD').replace(/[^a-zA-Z0-9 ]/g, '').toLowerCase();
  function paginaSons() {
    const a = App.escolhendo;
    cabeca('Sons', 'Músicas e efeitos de todas as aventuras');
    if (a) corpo.append(el('div.faixa-mao', null, el('span', null, a.tipo === 'sala' ? 'Escolha o som: ' + sala(a.id).nome : a.tipo === 'musica' ? 'Escolha a música da cena' : 'Escolha o efeito da cena'), el('button.gr-bt.gr-bt--p', { aoClicar: () => App.abrirPagina(a.tipo === 'sala' ? 'ficha' : 'cena') }, 'Cancelar')));
    else {
      const parar = el('button.gr-bt.gr-bt--p', { 'data-foco': 'parar', aoClicar: () => (App.tudoParado() ? App.automatico() : App.pararTudo()) }), n = el('span');
      corpo.append(el('div.sons__vivo', null, n, parar));
      Painel.vivos.push({ atualizar: () => { const q = Object.keys(App.estado().tocando).filter(App.soa).length, t = q ? q + ' tocando agora' : 'Nada tocando', b = App.tudoParado() ? 'Voltar ao automático' : 'Parar tudo'; if (n.textContent !== t) n.textContent = t; if (parar.textContent !== b) parar.textContent = b; } });
    }
    const abas = [['musicas', 'Músicas'], ['efeitos', 'Efeitos sonoros']].map(([id, nome]) => el('button.gr-seg__op', { role: 'tab', 'aria-selected': String(aba === id), 'aria-checked': String(aba === id), 'data-foco': 'aba-' + id, aoClicar: () => { aba = id; Painel.refazer(); } }, nome, el('small', null, String(Sons.LISTA.filter((s) => s.parte === id).length))));
    const campo = el('input.gr-entrada', { type: 'search', 'data-foco': 'busca', placeholder: 'Buscar em ' + (aba === 'musicas' ? 'músicas' : 'efeitos'), 'aria-label': 'Buscar som', value: busca }), lista = el('div.sons__lista');
    const fav = el('button.gr-chip.gr-chip--p', { 'aria-pressed': String(soFavoritos), aoClicar: () => { soFavoritos = !soFavoritos; fav.setAttribute('aria-pressed', String(soFavoritos)); listar(); } }, ic('estrela'), 'Favoritos');
    campo.addEventListener('input', () => { busca = campo.value; listar(); });
    corpo.append(el('div.gr-seg', { role: 'tablist', 'aria-label': 'Parte da biblioteca' }, ...abas), el('div.sons__ferramentas', null, el('div.sons__busca', null, ic('busca'), campo), fav), lista);
    let linhas = [];
    Painel.vivos.push({ atualizar: () => { for (const l of linhas) l.atualizar(); } });
    function listar() {
      const q = limpo(busca), todos = Sons.LISTA.filter((s) => s.parte === aba && (!soFavoritos || favoritos.has(s.id)) && (!q || limpo(s.nome + ' ' + s.categoria).includes(q)));
      linhas = []; lista.replaceChildren();
      if (!todos.length) { lista.append(el('p.cat__vazia', null, soFavoritos && !q ? 'Nenhum favorito aqui. A estrela fica em cada som.' : 'Nada com esse nome.')); return; }
      for (const cat of [...new Set(todos.map((s) => s.categoria))]) {
        const meus = todos.filter((s) => s.categoria === cat), fechada = fechadas.has(cat);
        lista.append(el('button.cat__abrir' + (fechada ? '.cat__abrir--fechada' : ''), { 'aria-expanded': String(!fechada), aoClicar: () => { if (fechada) fechadas.delete(cat); else fechadas.add(cat); listar(); } }, ic('baixo'), el('span', null, cat), el('small', null, String(meus.length))));
        if (fechada) continue;
        for (const s of meus) {
          const estrela = acao('estrela', favoritos.has(s.id) ? 'Tirar dos favoritos' : 'Marcar como favorito', () => { if (favoritos.has(s.id)) favoritos.delete(s.id); else favoritos.add(s.id); listar(); }, '.lb-efeito__acao--favorito'); estrela.setAttribute('aria-pressed', String(favoritos.has(s.id)));
          const l = linhaDoSom(s.id, { dica: a ? 'Usar ' + s.nome : 'Tocar ' + s.nome + ' para todos', foco: 'som-' + s.id, chave: () => { const m = App.soando('mao'); return !a && m && m.som === s.id ? 'mao' : null; }, aoClicar: () => (a ? App.usarSom(s.id) : App.tocarMao(s.id)), acoes: [ouvirSo(s.id), estrela] });
          l.atualizar(); linhas.push(l); lista.append(l.no);
        }
      }
    }
    listar();
    corpo.append(el('p.gr-nota', null, a ? 'Clique para usar. O ouvido toca só no seu computador.' : 'Clique para tocar para todos, na hora. As teclas 1 a 9 também tocam.'));
  }

  App.painel = Painel;
})();
