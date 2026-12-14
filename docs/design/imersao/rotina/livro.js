/* O livro do mestre, com as três páginas que a rotina usa: Ficha (o dia dele), Cena e Acervo (a gaveta Vida). */
(function () {
  'use strict';
  const { el, ic, faixa, escolha, liga, lista, cartao } = window.UI;
  const V = window.Vida, G = window.Gente, App = window.App;
  const seg = (n) => (n === 0 ? 'nunca' : n + ' s');
  const qtd = (n, um, dois) => n + ' ' + (n === 1 ? um : dois);
  const TEMPOS = [15, 30, 60, 120, 300, 600, 900, 1800], tempo = (s) => (s < 60 ? s + ' s' : s / 60 + ' min');
  const virgula = (n) => String(n).replace('.', ',');
  const HORAS = { D: 'Dia', T: 'Tarde', N: 'Noite' };

  const Livro = { vivos: [] };
  const abertos = { ficha: new Set(['dia', 'guarda']), cena: new Set(['furt']), acervo: new Set(['jeitos', 'meus', 'gente2', 'alarme2']) };
  let corpo, topo, livroNo;
  const marcas = {};

  Livro.montar = (caixa) => {
    const marca = (id, icone, nome) => (marcas[id] = el('button.lombada__marca', { 'aria-pressed': 'false', aoClicar: () => { if (Livro.aberto() && App.pagina === id) { Livro.recolher(true); return; } Livro.recolher(false); App.abrirPagina(id); } }, ic(icone), nome));
    const some = el('button.lombada__marca.lombada__some', { title: 'Recolher o livro', 'aria-label': 'Recolher o livro', aoClicar: () => Livro.recolher(Livro.aberto()) }, ic('recolher'));
    topo = el('div.pagina__topo'); corpo = el('div.pagina__corpo.rola');
    livroNo = el('div.livro', null, el('nav.lombada', { 'aria-label': 'Livro do mestre' }, marca('ficha', 'ficha', 'Ficha'), marca('cena', 'cena', 'Cena'), marca('acervo', 'acervo', 'Acervo'), some), el('div.pagina', null, topo, corpo));
    Livro.aberto = () => !livroNo.classList.contains('livro--fechado');
    Livro.recolher = (sim) => { livroNo.classList.toggle('livro--fechado', sim); some.replaceChildren(ic(sim ? 'abrir' : 'recolher')); some.title = sim ? 'Abrir o livro' : 'Recolher o livro'; some.setAttribute('aria-label', some.title); Livro.marcar(); };
    caixa.append(livroNo);
  };
  Livro.marcar = () => { for (const k in marcas) { const sim = k === App.pagina && Livro.aberto(); marcas[k].classList.toggle('lombada__marca--aberta', sim); marcas[k].setAttribute('aria-pressed', String(sim)); } };
  App.livroAberto = (id) => App.pagina === 'cena' && Livro.aberto() && abertos.cena.has(id);

  const cabeca = (titulo, sub) => { topo.replaceChildren(el('h3', null, titulo), el('p', null, sub)); return topo.lastChild; };
  /** `umSo`: a Cena abre um cartão por vez, para não virar rolagem sem fim. */
  function cartoes(pagina, itens, umSo) {
    const cs = itens.map((i) => cartao({ ...i, aberto: abertos[pagina].has(i.id), aoAbrir: (id, sim) => { if (sim && umSo) abertos[pagina].clear(); if (sim) abertos[pagina].add(id); else abertos[pagina].delete(id); if (umSo) Livro.refazer('cab-' + id); } }));
    corpo.append(...cs.map((c) => c.no)); Livro.vivos.push(...cs);
  }
  Livro.refazer = (foco) => {
    const rola = corpo.scrollTop; Livro.vivos = []; corpo.replaceChildren();
    ({ ficha: paginaFicha, cena: paginaCena, acervo: paginaAcervo })[App.pagina]();
    Livro.marcar(); Livro.atualizar(); corpo.scrollTop = rola;
    if (foco) { const f = document.getElementById(foco); if (f) { f.focus({ preventScroll: true, focusVisible: false }); f.scrollIntoView({ block: 'nearest' }); } }
  };
  Livro.topo = () => { corpo.scrollTop = 0; };
  Livro.atualizar = () => { for (const v of Livro.vivos) v.atualizar(); };

  // ================================================================== FICHA: o dia dele
  function paginaFicha() {
    const m = App.m, a = App.sel && V.acharNpc(m, App.sel);
    if (!a) {
      cabeca('Ficha', 'Ninguém escolhido');
      corpo.append(el('div.vazio', null, ic('seta'), el('p', null, 'Clique num boneco do mapa para ver e mudar o dia dele.'), el('button.gr-bt', { aoClicar: () => App.abrirPagina('acervo') }, ic('acervo'), 'Pôr gente nova')));
      return;
    }
    const sub = cabeca(a.nome, '');
    Livro.vivos.push({ atualizar: () => { const t = a.vivo ? (a.meuJeito || V.JEITOS[a.jeito].nome) + ': ' + window.UI.minusculo(V.agoraTxt(m, a)) : 'Sem rotina: não faz nada sozinho'; if (sub.textContent !== t) sub.textContent = t; sub.classList.toggle('viva', !!a.problema || (a.vivo && a.estado !== 'rotina' && a.estado !== 'volta')); } });
    if (!a.vivo) {
      corpo.append(el('section.gr-ficha', null, el('p.gr-nota', null, 'Quem é ' + a.nome + '? Escolha um jeito e ele passa a viver.'), el('div.jeitos', null, ...Object.entries(V.JEITOS).map(([id, j]) => el('button.jeito', { aoClicar: () => App.darVida(a, id) }, el('span.jeito__bola', { estilo: { background: j.cor } }, ic(App.ICONE_JEITO[id])), el('span.jeito__txt', null, el('b', null, j.nome))))), el('button.gr-bt.gr-bt--largo', { aoClicar: () => App.tirarFicha(a) }, ic('lixo'), 'Apagar a ficha')));
      return;
    }
    // a mão do mestre, sempre no alto
    const mao = el('div.faixa-mao', null, ic('mao'), el('span', null, 'Na sua mão'), el('button.gr-bt.gr-bt--p.gr-bt--primario', { aoClicar: () => { V.devolver(m, a); Livro.atualizar(); } }, 'Devolver'));
    const parado = el('div.faixa-mao', null, ic('pausa'), el('span', null, 'Parado'), el('button.gr-bt.gr-bt--p.gr-bt--primario', { aoClicar: () => { V.seguir(m, a); Livro.atualizar(); } }, 'Fazer ' + V.oNome(a) + ' andar'));
    const presaTxt = el('span'), soltaBt = el('button.gr-bt.gr-bt--p.gr-bt--primario', { aoClicar: () => { const j = V.segurando(m, a); if (j) V.soltarFicha(m, j); Livro.atualizar(); } }), presa = el('div.faixa-mao', null, ic('mao'), presaTxt, soltaBt);
    corpo.append(presa, mao, parado);
    Livro.vivos.push({ atualizar: () => { const j = V.segurando(m, a); presa.hidden = !j; if (j && presaTxt.textContent !== 'Prendeu ' + V.oNome(j)) { presaTxt.textContent = 'Prendeu ' + V.oNome(j); soltaBt.textContent = 'Soltar ' + V.oNome(j); } mao.hidden = !a.mao; parado.hidden = !a.parado || a.mao; } });

    const opJeito = [...Object.entries(V.JEITOS).map(([id, j]) => ({ valor: id, rotulo: j.nome })), ...m.meusJeitos.map((j) => ({ valor: j.id, rotulo: j.nome + ' (seu)' }))];
    const jeito = lista('Jeito', opJeito, { ler: () => (a.meuJeito && (m.meusJeitos.find((j) => j.nome === a.meuJeito) || {}).id) || a.jeito, gravar: (v) => App.darVida(a, v) });
    const linha = (p) => {
      const q = a.dia[p];
      const faz = el('select.gr-entrada.gr-entrada--p', { 'aria-label': 'O que faz: ' + (a.dia.umaSo ? 'o dia todo' : HORAS[p]) }, ...Object.entries(V.FAZ).map(([id, n]) => el('option', { value: id }, n)));
      faz.value = q.faz;
      faz.addEventListener('change', () => { const volta = App.retrato(a), r = V.palpite(m, a, faz.value); a.dia[p] = { faz: faz.value, onde: r.onde }; if (r.onde.t === 'ronda') r.onde.palpite = true; a.linhaKey = ''; const txt = a.nome + ', ' + (a.dia.umaSo ? 'o dia todo' : HORAS[p].toLowerCase()) + ': ' + V.FAZ[faz.value].toLowerCase() + ', ' + V.ondeTxt(m, r.onde) + '.' + (r.achou ? '' : ' Não achei lugar melhor por perto.'); App.contarJunto(txt); window.UI.Desfazer.guardar('o que faz', txt, volta); Livro.refazer(); });
      const onde = el('button.onde', { title: 'Mudar no mapa', 'aria-label': 'Onde: ' + V.ondeTxt(m, q.onde) + '. Mudar no mapa', aoClicar: () => App.modoOnde(a, p) }, el('span', null, V.ondeTxt(m, q.onde)), ic('lapis'));
      const no = el('div.dia__linha', null, el('span.dia__hora', { title: a.dia.umaSo ? 'O dia todo' : HORAS[p] }, a.dia.umaSo ? ic('relogio') : ic({ D: 'dia', T: 'tarde', N: 'noite' }[p])), faz, onde);
      Livro.vivos.push({ atualizar: () => no.classList.toggle('dia__linha--agora', a.dia.umaSo || p === m.periodo) });
      return no;
    };
    const linhas = el('div.dia', null, ...(a.dia.umaSo ? ['D'] : V.PERIODOS).map(linha));
    const umaSo = liga('Sempre igual, o dia todo', { ler: () => a.dia.umaSo === true, gravar: (v) => { a.dia.umaSo = v; a.linhaKey = ''; setTimeout(() => Livro.refazer(), 0); } });
    // "Sempre igual" e o teste do boneco ficam em Ajustes, que abre fechado: não aparecem no primeiro olhar
    const itens = [{ id: 'dia', icone: 'relogio', rotulo: 'O dia dele', corpo: [jeito, linhas] }];

    if (a.jeito === 'guarda') {
      const susp = el('div.suspeitas');
      const suspeitas = { no: susp, atualizar: () => { const t = m.jogadores.map((j) => [j, Math.round(a.susp[j.id] || 0)]), k = t.map((q) => q[1]).join(); if (k === susp.k) return; susp.k = k; susp.replaceChildren(...t.map(([j, v]) => el('div.suspeita', null, el('span', null, j.nome), el('i', null, el('b', { estilo: { transform: 'scaleX(' + v / 100 + ')', background: v >= 99 ? 'var(--ember)' : 'var(--brass)' } })), el('output', null, String(v))))); } };
      itens.push({ id: 'guarda', icone: 'escudo', rotulo: 'Como guarda', resumo: () => ({ distraido: 'Distraído', normal: 'Normal', esperto: 'Esperto' })[a.conf.atencao], corpo: [
        escolha('Atenção', [{ valor: 'distraido', rotulo: 'Distraído' }, { valor: 'normal', rotulo: 'Normal' }, { valor: 'esperto', rotulo: 'Esperto' }], { ler: () => a.conf.atencao, gravar: (v) => { a.conf.atencao = v; mostrarTeste(a); } }),
        lista('Estranha quem', [{ valor: 'todos', rotulo: 'Qualquer jogador' }, { valor: 'proibida', rotulo: 'Só em área proibida' }, { valor: 'noite', rotulo: 'Só de noite' }, { valor: 'ninguem', rotulo: 'Ninguém' }], { ler: () => a.conf.estranha, gravar: (v) => { a.conf.estranha = v; } }),
        aoFlagrar(a),
        { no: el('div.gr-campo', null, el('span.gr-campo__rot', null, 'Suspeita agora'), susp), atualizar: suspeitas.atualizar },
      ] });
    }
    const aj = [umaSo, faixa('Anda', { min: 0.5, max: 5, passo: 0.5, formato: (v) => virgula(v) + ' casas/s', ler: () => a.conf.vel, gravar: (v) => { a.conf.vel = v; } })];
    if (a.jeito === 'guarda') aj.push(faixa('Alcance dos olhos', { min: 2, max: 14, formato: (v) => v + ' casas', ler: () => a.conf.alcance, gravar: (v) => { a.conf.alcance = v; mostrarTeste(a); } }), faixa('Abertura dos olhos', { min: 40, max: 360, passo: 10, formato: (v) => v + ' graus', ler: () => a.conf.abertura, gravar: (v) => { a.conf.abertura = v; } }), testeDoBoneco(a));
    aj.push(faixa('Ouvido', { min: 0, max: 200, passo: 10, formato: (v) => (v === 0 ? 'surdo' : v + '%'), ler: () => a.conf.ouvido, gravar: (v) => { a.conf.ouvido = v; } }));
    aj.push(liga('Tem a chave das portas', { ler: () => a.conf.chave === true, gravar: (v) => { a.conf.chave = v; } }));
    if (a.jeito !== 'guarda') aj.push(lista('Com susto', [{ valor: 'naoliga', rotulo: 'Não liga' }, { valor: 'curioso', rotulo: 'Curioso: olha mais' }, { valor: 'normal', rotulo: 'Normal' }, { valor: 'medroso', rotulo: 'Medroso: foge' }], { ler: () => a.conf.susto, gravar: (v) => { a.conf.susto = v; } }), escolha('Vida miúda', [{ valor: 'quieto', rotulo: 'Quieto' }, { valor: 'normal', rotulo: 'Normal' }, { valor: 'agitado', rotulo: 'Agitado' }], { ler: () => a.conf.miuda, gravar: (v) => { a.conf.miuda = v; } }));
    if (a.jeito === 'bicho') aj.push(escolha('Com jogador', [{ valor: 'segue', rotulo: 'Segue' }, { valor: 'foge', rotulo: 'Foge' }, { valor: 'ignora', rotulo: 'Ignora' }], { ler: () => a.conf.bicho, gravar: (v) => { a.conf.bicho = v; } }));
    if (a.jeito === 'trabalhador' || a.jeito === 'morador') { const id = window.UI.novoId(), campo = el('textarea.gr-entrada', { id, maxlength: '240', rows: '3', placeholder: 'Vazio mostra só "..."' }); campo.value = a.conf.dizer || ''; campo.addEventListener('input', () => { a.conf.dizer = campo.value.trim(); a.iFrase = -1; }); aj.push(el('div.gr-campo', null, el('label.gr-campo__rot', { for: id }, 'Quando conversa, diz'), campo, el('p.gr-nota', null, 'Uma fala por vez, na ordem. Separe com /.'))); }
    aj.push(el('button.gr-bt.gr-bt--largo', { aoClicar: () => App.guardarJeito(a) }, ic('acervo'), 'Guardar como meu jeito'));
    itens.push({ id: 'ajustes', icone: 'regua', rotulo: 'Ajustes', resumo: () => virgula(a.conf.vel) + ' casas/s', corpo: aj });
    cartoes('ficha', itens);
    // parar e esquecer moram no botão direito. Aqui só o que apaga, longe do resto
    corpo.append(el('div.ficha__fim', null, el('button.gr-bt.gr-bt--p', { aoClicar: () => App.tirarFicha(a) }, ic('lixo'), 'Apagar a ficha')));
  }

  /** Com a Furtividade desligada a escolha não vale nada: fica travada, e diz por quê. */
  function aoFlagrar(a) {
    const l = lista('Ao flagrar', [{ valor: 'corre', rotulo: 'Corre atrás' }, { valor: 'pergunta', rotulo: 'Me pergunta antes' }, { valor: 'alarme', rotulo: 'Vai tocar o alarme' }, { valor: 'avisa', rotulo: 'Só olha e me avisa' }], { ler: () => a.conf.flagrar, gravar: (v) => { a.conf.flagrar = v; } });
    const nota = el('p.gr-nota', null, 'Furtividade desligada na Cena: ele só olha e avisa você.'); l.no.append(nota);
    return { no: l.no, atualizar: () => { const sim = App.m.cfg.furtividade; l.campo.disabled = !sim; nota.hidden = sim; } };
  }

  /** "Testar com um boneco": quanto tempo alguém leva para ser visto, com os números de agora. */
  let testeNo = null;
  function testeDoBoneco(a) {
    testeNo = el('div.teste', { hidden: !a.testou });
    const b = el('button.gr-bt.gr-bt--p.gr-bt--largo', { 'aria-expanded': String(!!a.testou), aoClicar: () => { a.testou = !a.testou; testeNo.hidden = !a.testou; b.setAttribute('aria-expanded', String(!!a.testou)); mostrarTeste(a); if (a.testou) testeNo.scrollIntoView({ block: 'nearest' }); } }, 'Testar com um boneco');
    mostrarTeste(a);
    return el('div.gr-campo', null, b, testeNo);
  }
  function mostrarTeste(a) {
    if (!testeNo || !a.testou) return;
    const r = V.testarComBoneco(App.m, a), W = 210, H = 66, x = (d) => W - (d / a.conf.alcance) * (W - 8) - 4, y = (v) => H - 4 - (v / 100) * (H - 12);
    const num = (n) => n.toFixed(1).replace('.', ',');
    const d = r.linha.filter((_, i) => i % 4 === 0 || i === r.linha.length - 1).map((p, i) => (i ? 'L' : 'M') + x(p[1]).toFixed(1) + ' ' + y(p[2]).toFixed(1)).join(' ');
    testeNo.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Suspeita subindo enquanto o boneco chega perto"><path d="M4 ' + y(30) + 'H' + (W - 4) + '" stroke="rgba(243,186,102,.45)" stroke-dasharray="3 3"/><path d="M4 ' + y(100) + 'H' + (W - 4) + '" stroke="rgba(226,100,90,.6)" stroke-dasharray="3 3"/><text x="6" y="' + (y(30) - 3) + '">?</text><text x="6" y="' + (y(100) + 11) + '">!</text><path d="' + d + '" fill="none" stroke="#f3ba66" stroke-width="2" stroke-linejoin="round"/></svg>';
    testeNo.append(el('div.teste__eixo', null, el('span', null, 'a ' + a.conf.alcance + ' casas'), el('span', null, 'cara a cara')), el('p.gr-nota', null, 'Andando de frente: ' + (r.est === null ? 'nem estranha.' : 'estranha em ' + num(r.est) + ' s') + (r.flagra === null ? (r.est === null ? '' : ' e não chega a flagrar.') : ' e flagra em ' + num(r.flagra) + ' s, a ' + V.casas(Math.max(1, r.casas)) + '.')));
  }

  // ================================================================== CENA
  function paginaCena() {
    const m = App.m, c = m.cfg, fol = c.folego;
    cabeca('Cena', m.mapa.cenas.forte.nome);
    const casasFol = faixa('Anda até', { min: 2, max: 12, formato: (v) => v + ' casas', ler: () => fol.casas, gravar: (v) => { fol.casas = v; } }), segFol = faixa('A cada', { min: 1, max: 6, formato: seg, ler: () => fol.seg, gravar: (v) => { fol.seg = v; } });
    const detalhe = el('div.gr-campo', null, casasFol.no, segFol.no);
    const someEm = faixa('A borda some em', { min: 1, max: 10, formato: seg, ler: () => c.perigo.seg, gravar: (v) => { c.perigo.seg = v; } });
    // sem furtividade estes controles não mudam nada: somem, em vez de prometer
    const soComFurtividade = (q) => ({ no: q.no, atualizar: () => { q.no.hidden = !c.furtividade; q.atualizar(); } });
    const furt = [
      liga('Furtividade nesta cena', { ler: () => c.furtividade, gravar: (v) => { V.definirFurtividade(m, v); }, ajuda: () => (c.furtividade ? 'O jogador vê até onde soa o passo dele, o olhar do guarda e quando foi visto.' : 'Guarda só olha e avisa você. Ninguém corre atrás de jogador. Barulho ele ainda vai ver.') }),
      soComFurtividade(liga('Contar ao jogador como foi visto', { ler: () => c.dizComo, gravar: (v) => { c.dizComo = v; }, ajuda: () => (c.dizComo ? 'Ele lê "Te viram: a 4 casas, no claro, correndo."' : 'Ele lê só "Te viram".') })),
      soComFurtividade(escolha('Fôlego do jogador', [{ valor: 'nunca', rotulo: 'Desligado' }, { valor: 'perseguido', rotulo: 'Ao fugir' }, { valor: 'sempre', rotulo: 'Sempre' }], { ler: () => fol.quando, gravar: (v) => { fol.quando = v; detalhe.hidden = v === 'nunca'; } })),
      { no: detalhe, atualizar: () => { detalhe.hidden = fol.quando === 'nunca' || !c.furtividade; casasFol.atualizar(); segFol.atualizar(); } },
      soComFurtividade(liga('Borda vermelha na tela do jogador', { ler: () => c.perigo.borda, gravar: (v) => { c.perigo.borda = v; }, ajuda: 'Acende quando ele vê quem corre atrás dele. Some no mesmo tempo, o guarda desistindo ou não.' })),
      { no: someEm.no, atualizar: () => { someEm.no.hidden = !c.furtividade || !c.perigo.borda; someEm.atualizar(); } },
      soComFurtividade(liga('Só flagra quem podia vê-lo', { ler: () => c.soFlagraQuemVe, gravar: (v) => { c.soFlagraQuemVe = v; }, ajuda: 'Guarda fora da tela do jogador para em 99 e vem olhar.' })),
      escolha('Avisos no canto', [{ valor: 'poucos', rotulo: 'Só o importante' }, { valor: 'todos', rotulo: 'Todos' }], { ler: () => c.avisos, gravar: (v) => { c.avisos = v; } }),
    ];
    const MODOS = [{ valor: 0, rotulo: 'Não', dica: 'Desligado' }, { valor: 1, rotulo: 'Me avisa', dica: 'Só me avisa' }, { valor: 2, rotulo: 'Ouvem', dica: 'Os NPCs ouvem' }];
    const barulhos = Object.values(c.barulhos).map((b) => {
      const modo = escolha(b.nome, MODOS, { ler: () => b.modo, gravar: (v) => { b.modo = v; }, mostrarRotulo: false });
      const numero = (rot, ler, gravar) => { const c = el('input.gr-entrada.gr-entrada--n', { type: 'number', min: '0', max: '60', value: String(ler()), 'aria-label': rot + ': alcance em casas' }); c.addEventListener('input', () => gravar(Math.max(0, Math.min(60, Number(c.value) || 0)))); return c; };
      if (Array.isArray(b.alc)) return { no: el('div.barulho', null, el('span.barulho__nome', null, b.nome), el('span.barulho__casas', null, 'casas'), el('div.barulho__tres', null, ...['Devagar', 'Andando', 'Correndo'].map((r, i) => el('label', null, r, numero(b.nome + ' ' + r.toLowerCase(), () => b.alc[i], (v) => { b.alc[i] = v; })))), modo.no), atualizar: modo.atualizar };
      return { no: el('div.barulho', null, el('span.barulho__nome', null, b.nome), el('span.barulho__casas', null, numero(b.nome, () => b.alc, (v) => { b.alc = v; }), 'casas'), modo.no), atualizar: modo.atualizar };
    });
    barulhos.push(faixa('Porta fechada segura', { min: 0, max: 20, formato: (v) => v + ' casas', ler: () => c.som.porta, gravar: (v) => { c.som.porta = v; } }), faixa('Parede segura', { min: 0, max: 30, formato: (v) => v + ' casas', ler: () => c.som.parede, gravar: (v) => { c.som.parede = v; } }), liga('Sala secreta: só avisa você', { ler: () => c.som.secreta, gravar: (v) => { c.som.secreta = v; }, ajuda: 'Barulho lá de dentro não vira o rosto de ninguém até você deixar.' }));

    const gente = [], salas = m.mapa.salas.filter((s) => !s.secreta && s.id !== 'escada');
    for (const q of m.gente) {
      const n = el('output');
      gente.push({ no: el('div.gente', null, el('div.gente__cab', null, el('b', null, (salas.find((s) => s.id === q.sala) || { nome: 'Sala' }).nome), n, el('button.gr-bt.gr-bt--ico.gr-bt--p', { title: 'Tirar esta gente', 'aria-label': 'Tirar esta gente', aoClicar: () => App.tirarGente(q) }, ic('lixo'))),
        escolha('Quantos', Object.keys(G.QUANTOS).map((k) => ({ valor: k, rotulo: G.NOME_QUANTOS[k] + ' ' + G.QUANTOS[k] })), { ler: () => q.nivel, gravar: (v) => { q.nivel = v; G.ajustar(m, false); } }).no,
        escolha('O que fazem', Object.entries(G.FAZEM).map(([k, r]) => ({ valor: k, rotulo: r })), { classe: '.gr-seg--quebra', ler: () => q.faz, gravar: (v) => { q.faz = v; for (const f of m.fig) if (f.g === q.id && f.est === 'anda') { f.alvo = null; f.cam = null; f.espera = m.t + Math.random() * 1.5; } } }).no,
        ...V.PERIODOS.map((p) => faixa(HORAS[p], { min: 0, max: 100, passo: 10, formato: (v) => v + '%', ler: () => q.pct[p], gravar: (v) => { q.pct[p] = v; if (p === m.periodo) G.ajustar(m, false); } }).no)),
      atualizar: () => { n.textContent = qtd(m.fig.filter((f) => f.g === q.id && f.est !== 'sai').length, 'pessoa', 'pessoas'); } });
    }
    gente.push(lista('Pôr gente em', [{ valor: '', rotulo: 'Escolha a sala' }, ...salas.map((s) => ({ valor: s.id, rotulo: s.nome }))], { ler: () => '', gravar: (v) => { if (v) { App.porGente(v, 'media'); Livro.refazer(); } } }),
      faixa('Voltam do susto em', { min: 5, max: 180, passo: 5, formato: seg, ler: () => c.gente.volta, gravar: (v) => { c.gente.volta = v; } }), faixa('Assusta a partir de', { min: 6, max: 60, passo: 2, formato: (v) => 'barulho ' + v, ler: () => c.gente.susto, gravar: (v) => { c.gente.susto = v; } }));

    const proib = el('div.gr-linha', null, ...m.mapa.salas.filter((s) => s.id !== 'estrada').map((s) => { const b = el('button.gr-chip.gr-chip--p', { 'aria-pressed': String(m.proibidas.has(s.id)), aoClicar: () => { if (m.proibidas.has(s.id)) m.proibidas.delete(s.id); else m.proibidas.add(s.id); b.setAttribute('aria-pressed', String(m.proibidas.has(s.id))); } }, s.nome); return b; }));
    const dec = (v) => virgula(v) + ' s';
    cartoes('cena', [
      { id: 'furt', icone: 'esconder', rotulo: 'Furtividade', resumo: () => (c.furtividade ? 'Ligada' : 'Desligada'), corpo: furt },
      { id: 'barulhos', icone: 'onda', rotulo: 'Barulhos', resumo: () => Object.values(c.barulhos).filter((b) => b.modo === 2).length + ' ouvidos', corpo: barulhos },
      { id: 'gente', icone: 'grupo', rotulo: 'Gente', resumo: () => qtd(m.fig.length, 'figurante', 'figurantes'), corpo: gente },
      { id: 'proibidas', icone: 'perigo', rotulo: 'Áreas proibidas', resumo: () => String(m.proibidas.size), corpo: [el('p.gr-nota', null, 'Para os guardas que só estranham ali.'), proib, lista('Guarda novo estranha', [{ valor: 'todos', rotulo: 'Qualquer jogador' }, { valor: 'proibida', rotulo: 'Só em área proibida' }, { valor: 'noite', rotulo: 'Só de noite' }, { valor: 'ninguem', rotulo: 'Ninguém' }], { ler: () => c.estranhaNova, gravar: (v) => { c.estranhaNova = v; } })] },
      { id: 'alarme', icone: 'sino', rotulo: 'Alarme', resumo: () => ({ calmo: 'Calmo', atento: 'Atento', cacada: 'Caçada' })[m.nivel], corpo: [
        escolha('Como está a cena', [{ valor: 'calmo', rotulo: 'Calmo' }, { valor: 'atento', rotulo: 'Atento' }, { valor: 'cacada', rotulo: 'Caçada' }], { ler: () => m.nivel, gravar: (v) => { V.mudarNivel(m, v); if (v !== 'cacada') V.contar(m, v === 'calmo' ? 'A cena está calma.' : 'A cena está atenta: suspeita mais rápida.'); } }),
        liga('Caçada começa sozinha', { ler: () => c.alarme.sozinha, gravar: (v) => { c.alarme.sozinha = v; }, ajuda: 'Desligado, o programa pergunta a você.' }),
        faixa('Toca por', { min: 3, max: 30, formato: seg, ler: () => c.alarme.seg, gravar: (v) => { c.alarme.seg = v; } }),
        faixa('Caçada dura', { min: 20, max: 300, passo: 10, formato: seg, ler: () => c.alarme.cacada, gravar: (v) => { c.alarme.cacada = v; } }),
        faixa('Atento dura', { min: 20, max: 300, passo: 10, formato: seg, ler: () => c.alarme.atento, gravar: (v) => { c.alarme.atento = v; } }),
      ] },
      { id: 'hora', icone: 'relogio', rotulo: 'A hora', resumo: () => (c.horaSozinha.liga ? 'a cada ' + tempo(c.horaSozinha.seg) : 'você muda'), corpo: [
        liga('Passar sozinha', { ler: () => c.horaSozinha.liga, gravar: (v) => { c.horaSozinha.liga = v; m.diaDeAmostra = false; m.desdeHora = m.t; } }),
        faixa('A cada', { min: 0, max: TEMPOS.length - 1, formato: (v) => tempo(TEMPOS[v]), ler: () => Math.max(0, TEMPOS.indexOf(c.horaSozinha.seg)), gravar: (v) => { c.horaSozinha.seg = TEMPOS[v]; m.desdeHora = m.t; } }),
        faixa('Cada um sai com atraso de até', { min: 0, max: 30, formato: (v) => v + ' s', ler: () => c.atraso, gravar: (v) => { c.atraso = v; } }),
      ] },
      { id: 'mao', icone: 'mao', rotulo: 'Luta e sua mão', resumo: () => (c.devolver ? 'devolve sozinho' : ''), corpo: [
        escolha('Na luta, os NPCs', [{ valor: 'param', rotulo: 'Param' }, { valor: 'continuam', rotulo: 'Continuam' }, { valor: 'fogem', rotulo: 'Fogem' }], { ler: () => c.naLuta, gravar: (v) => { c.naLuta = v; } }),
        escolha('Devolver sozinho', [{ valor: 0, rotulo: 'Nunca' }, { valor: 30, rotulo: '30 s' }, { valor: 120, rotulo: '2 min' }], { ler: () => c.devolver, gravar: (v) => { c.devolver = v; } }),
      ] },
      { id: 'avancado', icone: 'regua', rotulo: 'Avançado', resumo: () => 'do guarda', corpo: [
        el('p.gr-nota', null, 'Valem para todos os guardas da cena. Já vêm prontos para jogar.'),
        faixa('Corre a', { min: 2, max: 8, passo: 0.5, formato: (v) => virgula(v) + ' casas/s', ler: () => c.guarda.corre, gravar: (v) => { c.guarda.corre = v; } }),
        faixa('Grita antes de correr', { min: 0, max: 5, passo: 0.5, formato: dec, ler: () => c.guarda.flagra, gravar: (v) => { c.guarda.flagra = v; } }),
        faixa('Perde de vista em', { min: 1, max: 8, formato: seg, ler: () => c.guarda.semVer, gravar: (v) => { c.guarda.semVer = v; } }),
        faixa('Procura por', { min: 5, max: 60, passo: 5, formato: seg, ler: () => c.guarda.tempoProcura, gravar: (v) => { c.guarda.tempoProcura = v; } }),
        faixa('Procura num raio de', { min: 2, max: 14, formato: (v) => v + ' casas', ler: () => c.guarda.raioProcura, gravar: (v) => { c.guarda.raioProcura = v; } }),
        faixa('Vai longe do posto até', { min: 5, max: 45, formato: (v) => v + ' casas', ler: () => c.guarda.longe, gravar: (v) => { c.guarda.longe = v; } }),
        faixa('Vizinhos que atendem o grito', { min: 0, max: 6, ler: () => c.guarda.vizinhos, gravar: (v) => { c.guarda.vizinhos = v; } }),
        faixa('Parado na vista, flagra em', { min: 0.5, max: 10, passo: 0.5, formato: dec, ler: () => c.susp.perto, gravar: (v) => { c.susp.perto = v; } }),
        faixa('Cada passo de perto soma', { min: 0, max: 40, ler: () => c.susp.passoPerto, gravar: (v) => { c.susp.passoPerto = v; } }),
        faixa('Esquece, por segundo', { min: 1, max: 40, ler: () => c.susp.cai, gravar: (v) => { c.susp.cai = v; } }),
      ] },
    ], true);
  }

  // ================================================================== ACERVO: a gaveta Vida
  function paginaAcervo() {
    const m = App.m;
    cabeca('Acervo', 'Vida: arraste para o mapa');
    const pega = (item, cor, icone, nome, sub) => {
      const b = el('button.jeito', { 'data-jeito': item.chave, title: 'Arraste para o mapa, ou clique aqui e depois no mapa', aoClicar: () => App.armar(item) }, el('span.jeito__bola', { estilo: { background: cor } }, ic(icone)), el('span.jeito__txt', null, el('b', null, nome), el('small', null, sub)));
      App.arrastavel(b, item, cor, icone);
      Livro.vivos.push({ atualizar: () => b.classList.toggle('jeito--armado', !!App.modo && App.modo.tipo === 'soltar' && App.modo.item.chave === item.chave) });
      return b;
    };
    const DIZ = { guarda: 'ronda, vê e investiga', trabalhador: 'bancada, conversa, cama', vendedor: 'atende no balcão', morador: 'passeia e conversa', bicho: 'vaga, segue ou foge' };
    cartoes('acervo', [
      { id: 'jeitos', icone: 'pessoa', rotulo: 'Jeitos', resumo: () => 'ficha ou chão', corpo: [el('div.jeitos', null, ...Object.entries(V.JEITOS).map(([id, j]) => pega({ chave: id, jeito: id, nome: j.nome }, j.cor, App.ICONE_JEITO[id], j.nome, DIZ[id])))] },
      { id: 'meus', icone: 'acervo', rotulo: 'Meus jeitos', resumo: () => String(m.meusJeitos.length), corpo: [m.meusJeitos.length ? el('div.jeitos', null, ...m.meusJeitos.map((j) => pega({ chave: j.id, jeito: j.id, nome: j.nome }, V.JEITOS[j.base].cor, App.ICONE_JEITO[j.base], j.nome, 'igual a um ' + V.JEITOS[j.base].nome.toLowerCase() + ' que você ajustou'))) : el('p.gr-nota', null, 'Ajuste um boneco e use "Guardar como meu jeito", na ficha dele.')] },
      { id: 'gente2', icone: 'grupo', rotulo: 'Gente', resumo: () => 'numa sala', corpo: [el('div.jeitos', null, ...Object.keys(G.QUANTOS).map((k) => pega({ chave: 'g' + k, gente: k, nome: 'Gente' }, '#8d7f6c', 'grupo', G.NOME_QUANTOS[k], G.QUANTOS[k] + ' figurantes')))] },
      { id: 'alarme2', icone: 'sino', rotulo: 'Alarme', resumo: () => 'numa sala', corpo: [el('div.jeitos', null, pega({ chave: 'alarme', alarme: true, nome: 'Alarme' }, '#c1473f', 'sino', 'Alarme', 'som e luz vermelha'))] },
    ]);
  }

  App.livro = Livro;
})();
