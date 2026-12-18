/*
 * O LIVRO DO MESTRE com a aba nova, "População", entre Docs e Roteiros. Ela é da campanha, não do mapa.
 * A página Cena mantém o cartão "Gente de fundo" da sala: atalho para o MESMO dado do bairro (um dado, duas portas).
 */
(function () {
  'use strict';
  const C = window.Cidade, Censo = window.Censo, P = window.Predio, App = window.App;
  const { el, ic, faixa, escolha, liga, lista, cartao, botaoQuePergunta } = window.UI;
  const qtd = (n, um, dois) => n.toLocaleString('pt-BR') + ' ' + (n === 1 ? um : dois);
  const PALETAS = {
    terra: { nome: 'Terra', cores: ['#9a5b45', '#a88a46', '#6f7d48', '#8a4c58', '#b07a3e'] }, mar: { nome: 'Mar', cores: ['#4f6f93', '#3f5f70', '#7a8a8c', '#4e7f7a', '#5d5a52'] },
    claro: { nome: 'Pano claro', cores: ['#d6cdb6', '#a39a86', '#6b5d86', '#8e8a7c'] }, farda: { nome: 'Farda', cores: ['#8a3f37', '#6a4a36', '#7a3a34', '#5f5a4a'] },
    nobre: { nome: 'Nobre', cores: ['#6b4a8a', '#2f4f6f', '#8a2f3f', '#b08d3a', '#3f5f4f'] }, remendo: { nome: 'Remendo', cores: ['#7a6a52', '#6a5a48', '#8a7a62', '#5a5048', '#7b6d5e'] },
  };
  const ALTURAS = [[0.6, 'Baixa'], [0.8, 'Média'], [1, 'Alta']];
  const nomeDaAltura = (v) => (ALTURAS.find(([q]) => q === v) || [0, 'Média'])[1].toLowerCase();
  const TETOS = ['#8a5a46', '#6a3f33', '#656b72', '#606a50', '#4a5868', '#35373b'];

  const Livro = { vivos: [] };
  const abertos = { populacao: new Set(['estab', 'bairros']), cena: new Set(['gente', 'predio']) };
  let corpo, topo, livroNo, nosDosCartoes = {};
  const marcas = {};
  const MARCAS = [['ficha', 'ficha', 'Ficha'], ['cena', 'cena', 'Cena'], ['docs', 'docs', 'Docs'], ['populacao', 'populacao', 'População'], ['roteiros', 'roteiro', 'Roteiros'], ['acervo', 'acervo', 'Acervo']];
  const VIVAS = new Set(['cena', 'populacao']);

  Livro.montar = (caixa) => {
    const marca = ([id, icone, nome]) => (marcas[id] = VIVAS.has(id)
      ? el('button.lombada__marca', { 'aria-pressed': 'false', aoClicar: () => App.abrirPagina(id) }, ic(icone), nome)
      : el('button.lombada__marca', { disabled: true, 'aria-disabled': 'true', title: nome + ': fora deste protótipo' }, ic(icone), nome));
    topo = el('div.pagina__topo'); corpo = el('div.pagina__corpo.rola');
    livroNo = el('div.livro', null, el('nav.lombada', { 'aria-label': 'Livro do mestre' }, ...MARCAS.map(marca)), el('div.pagina', null, topo, corpo));
    caixa.append(livroNo);
  };
  const marcar = () => { for (const k in marcas) { const sim = k === App.pagina; marcas[k].classList.toggle('lombada__marca--aberta', sim); if (VIVAS.has(k)) marcas[k].setAttribute('aria-pressed', String(sim)); } };
  const cabeca = (titulo, sub) => { topo.replaceChildren(el('h3', null, titulo), el('p', null, sub)); return topo.lastChild; };
  function cartoes(pagina, itens) {
    const cs = itens.map((i) => cartao({ ...i, aberto: abertos[pagina].has(i.id), aoAbrir: (id, sim) => { if (sim) abertos[pagina].add(id); else abertos[pagina].delete(id); } }));
    itens.forEach((i, k) => { nosDosCartoes[i.id] = cs[k].no; });
    corpo.append(...cs.map((c) => c.no)); Livro.vivos.push(...cs);
  }
  Livro.refazer = () => {
    const rola = corpo.scrollTop; Livro.vivos = []; corpo.replaceChildren();
    (App.pagina === 'cena' ? paginaCena : paginaPopulacao)();
    marcar(); Livro.atualizar(); corpo.scrollTop = rola;
  };
  /** O painel segue a sala: abre o cartão dela no topo da página. */
  Livro.seguir = (id) => { App.sel = id; abertos.populacao.add('estab'); abertos.cena.add('gente'); Livro.refazer(); corpo.scrollTop = 0; };
  /** Abre um cartão e rola a página até ele (as situações Feira e Incêndio mostram os Eventos). */
  Livro.abrirCartao = (id) => { abertos[App.pagina].add(id); Livro.refazer(); const no = nosDosCartoes[id]; if (no) corpo.scrollTop = no.offsetTop - corpo.offsetTop - 8; };
  Livro.atualizar = () => { for (const v of Livro.vivos) v.atualizar(); };
  Livro.vivo = () => { if (!document.activeElement || !corpo.contains(document.activeElement) || document.activeElement.type === 'button') Livro.atualizar(); };
  const vivo = (no, atualizar) => ({ no, atualizar });
  /** "Agora": quantas pessoas a área tem nesta hora e quantas estão na tela. As mesmas contas do mapa. */
  function agoraDe(sala) {
    const e = sala._ef || C.efetivo(App.cid, sala, App.hora), n = App.sim.fig.filter((f) => App.cid.areas[f.ai] === sala && !f.sai).length;
    if (e.fechado) return 'Agora (' + C.HORAS[App.hora] + '): ' + e.porque.join('. ') + '.';
    const aberto = sala.tipo === 'rua' || (window.Mapa.corte[sala.id] && window.Mapa.corte[sala.id].alvo === 1);
    return 'Agora (' + C.HORAS[App.hora] + '): ' + qtd(e.alvo, 'pessoa', 'pessoas') + ' aqui, ' + n + ' na tela' + (aberto ? '.' : ' (prédio fechado: o número fica no telhado).') + (e.porque.length ? ' ' + e.porque.join('. ') + '.' : '');
  }
  const texto = (rotulo, ler, gravar, linhas, ajuda) => {
    const id = window.UI.novoId(), campo = el(linhas ? 'textarea.gr-entrada' : 'input.gr-entrada', { id, maxlength: linhas ? '240' : '60', rows: linhas ? String(linhas) : undefined });
    campo.value = ler(); campo.addEventListener('input', () => gravar(campo.value));
    return el('div.gr-campo', null, el('label.gr-campo__rot', { for: id }, rotulo), campo, ajuda ? el('p.gr-nota', null, ajuda) : null);
  };
  const areasDoBairro = (b) => App.cid.areas.filter((a) => a.bairro === b);
  const pctHora = (alvo, mexe) => C.PERIODOS.map((p) => faixa(C.HORAS[p], { min: 0, max: 100, passo: 10, formato: (v) => (v ? v + '% da lotação' : 'ninguém'), ler: () => alvo()[p], gravar: (v) => { alvo()[p] = v; mexe(); } }));

  // ================================================================== POPULAÇÃO (da campanha)
  function paginaPopulacao() {
    const cid = App.cid, censo = App.censo;
    cabeca('População', 'Vila do Vau: da campanha, vale em todos os mapas dela');
    const b = cid.bairros[App.pincel];
    // ---- bairros e o pincel
    const pastilhas = Object.values(cid.bairros).map((q) => {
      const n = el('small');
      const bt = el('button.bairro', { role: 'radio', aoClicar: () => App.armarPincel(q.id) }, el('span.bairro__cor', { estilo: { background: q.cor } }), el('span.bairro__txt', null, el('b', null, q.nome), n));
      return vivo(bt, () => { bt.setAttribute('aria-checked', String(App.pincel === q.id)); bt.classList.toggle('bairro--armado', App.pincel === q.id && App.ferramenta === 'pincel'); n.textContent = qtd(areasDoBairro(q.id).length, 'área', 'áreas') + ' · ' + qtd(censo.moradores[q.id], 'morador', 'moradores'); });
    });
    const grade = el('div.bairros', { role: 'radiogroup', 'aria-label': 'Bairro do pincel' }, ...pastilhas.map((p) => p.no));
    window.UI.setasNoGrupo(grade, pastilhas.map((p) => p.no));
    const armado = el('p.gr-nota');
    const roupa = escolha('Roupa', Object.entries(PALETAS).map(([id, q]) => ({ valor: id, rotulo: q.nome })), { classe: '.gr-seg--quebra', ler: () => (Object.entries(PALETAS).find(([, q]) => q.cores.join() === b.roupas.join()) || ['?'])[0], gravar: (v) => { b.roupas = PALETAS[v].cores.slice(); App.mexeuNaVista(); } });
    const tinta = el('div.roupas', { 'aria-hidden': 'true' });
    const faz = escolha('O que fazem', Object.entries(C.FAZEM).map(([k, r]) => ({ valor: k, rotulo: r })), { classe: '.gr-seg--quebra', ler: () => b.faz, gravar: (v) => { b.faz = v; App.regraMudou(); } });
    const areas = el('div.gr-linha');
    const corpoBairros = [
      vivo(grade, () => pastilhas.forEach((p) => p.atualizar())),
      vivo(armado, () => { armado.textContent = App.ferramenta === 'pincel' ? 'Pincel de ' + b.nome + ' armado: clique ou arraste nas salas e ruas do mapa. Esc solta.' : 'Escolha um bairro para armar o pincel (B). Casas na rua aberta: ferramenta Casas (C).'; armado.classList.toggle('gr-nota--viva', App.ferramenta === 'pincel'); }),
      el('h4.subtitulo', null, 'Uma pincelada de ' + b.nome + ' define'),
      vivo(el('div.gr-campo', null, roupa.no, tinta), () => { roupa.atualizar(); tinta.replaceChildren(...b.roupas.map((c) => el('i', { estilo: { background: c } }))); }),
      faz, ...pctHora(() => b.pct, App.mexeuNaVista),
      vivo(areas, () => { const k = areasDoBairro(b.id).map((a) => a.id).join(); if (areas.k === k) return; areas.k = k; areas.replaceChildren(...areasDoBairro(b.id).map((a) => el('button.gr-chip.gr-chip--p', { aoClicar: () => { App.selecionar(a.id); window.Mapa.irPara((a.r[0] + a.r[2]) / 2, (a.r[1] + a.r[3]) / 2, 32); } }, a.nome)), ...(areasDoBairro(b.id).length ? [] : [el('p.gr-nota', null, 'Nenhuma área pintada ainda.')])); }),
      el('p.gr-nota', null, 'Um dado, duas portas: o cartão "Gente de fundo" de cada sala, na página Cena, mostra e muda este mesmo bairro.'),
    ];
    // ---- estabelecimento da sala escolhida
    const sel = App.sel && C.porId(cid, App.sel);
    const cartaoEstab = { id: 'estab', icone: 'balcao', rotulo: 'Estabelecimento', resumo: () => (sel && sel.estab ? sel.estab.nome : sel ? sel.nome : 'escolha um prédio'), corpo: corpoDoEstab(sel) };
    // ---- censo
    const conta = el('div.censo__conta'), listaNo = el('div.censo__lista'), disco = el('p.gr-nota');
    const corpoCenso = [
      vivo(conta, () => { const t = Censo.total(censo).toLocaleString('pt-BR') + ' moradores', c = Censo.quantosConsultados(censo) + ' com nome guardado'; if (conta.k === t + c) return; conta.k = t + c; conta.replaceChildren(el('b', null, t), el('span', null, c)); }),
      el('p.gr-nota', null, 'Ninguém tem nome até você falar com ele: clique num figurante do mapa. O mesmo lugar devolve sempre a mesma pessoa, e só quem ganhou nome fica guardado (os donos já vêm com nome).'),
      vivo(listaNo, () => {
        const fs = Object.values(censo.consultados).sort((x, y) => (y.vista - x.vista) || (y.desde - x.desde)), k = fs.map((f) => f.id + f.memorias.map((m) => m.sessao + m.texto).join()).join('|') + censo.sessao;
        if (listaNo.k === k) return; listaNo.k = k;
        listaNo.replaceChildren(...(fs.length ? fs.slice(0, 12).map((f) => {
          const p = Censo.pessoa(censo, f.bairro, f.n), m = Censo.memoriaDaSessao(censo, p.id) || (Censo.lembrancas(censo, p.id)[0] || {}).texto;
          return el('div.censo__um', null, el('span.censo__cor', { estilo: { background: (cid.bairros[f.bairro] || cid.proprio).cor } }), el('span.censo__txt', null, el('b', null, p.nome), el('small', null, p.oficio + ' · ' + (cid.bairros[f.bairro] || { nome: '?' }).nome), m ? el('small.censo__lembra', null, 'Lembra: ' + m) : null), el('button.gr-bt.gr-bt--p', { title: 'Achar ' + p.primeiro + ' no mapa', aoClicar: () => { if (!window.Mapa.acharPessoa(f)) App.recado(p.primeiro + ' aparece quando ' + ((C.porId(cid, f.area) || { nome: 'a área dela' }).nome) + ' estiver à vista.', ''); } }, 'Achar'));
        }) : [el('p.vazio-p', null, 'Ninguém com nome ainda: clique num figurante.')]));
      }),
      vivo(disco, () => { disco.textContent = 'Sessão ' + censo.sessao + '. No arquivo da campanha: ' + Censo.salvar(censo).length.toLocaleString('pt-BR') + ' bytes, só quem tem nome e as memórias.'; }),
    ];
    // ---- eventos de um botão
    const corpoEventos = Object.values(cid.eventos).flatMap((e) => {
      const chave = liga(e.nome, { ler: () => e.liga, gravar: (v) => { e.liga = v; App.regraMudou({ chao: e.id === 'feira' || e.id === 'festa' }); App.recado(e.nome + (v ? ' ligado: ' + e.ajuda : ' desligado: tudo volta ao que o bairro diz.'), v && e.id === 'incendio' ? 'ruim' : ''); }, ajuda: e.ajuda });
      const valor = faixa('Quanto', { min: e.min, max: e.max, passo: e.passo, formato: e.formato, ler: () => e.valor, gravar: (v) => { e.valor = v; App.mexeuNaVista(); } });
      const itens = [chave, vivo(valor.no, () => { valor.no.hidden = !e.liga; valor.atualizar(); })];
      if (e.id === 'incendio') { const onde = lista('Onde', cid.areas.filter((a) => a.tipo === 'sala').map((a) => ({ valor: a.id, rotulo: a.nome })), { ler: () => e.onde, gravar: (v) => { e.onde = v; App.regraMudou(); } }); itens.push(vivo(onde.no, () => { onde.no.hidden = !e.liga; onde.atualizar(); })); }
      return [vivo(el('div.evento', null, ...itens.map((i) => i.no)), () => itens.forEach((i) => i.atualizar()))];
    });
    const cartaoBairros = { id: 'bairros', icone: 'pincel', rotulo: 'Bairros', resumo: () => b.nome + (App.ferramenta === 'pincel' ? ' armado' : ''), corpo: corpoBairros };
    cartoes('populacao', [
      ...(sel && sel.estab ? [cartaoEstab, cartaoBairros] : [cartaoBairros, cartaoEstab]),
      { id: 'censo', icone: 'grupo', rotulo: 'Censo', resumo: () => Censo.quantosConsultados(censo) + ' com nome', corpo: corpoCenso },
      { id: 'eventos', icone: 'sino', rotulo: 'Eventos', resumo: () => { const n = Object.values(cid.eventos).filter((e) => e.liga).length; return n ? qtd(n, 'ligado', 'ligados') : 'nenhum'; }, corpo: [el('p.gr-nota', null, 'Cada evento só mexe nos controles que já existem: lotação, % por hora e o que fazem.'), ...corpoEventos] },
    ]);
    const bt = el('button.gr-bt.gr-bt--largo.gr-bt--primario', { aoClicar: () => window.Lista.abrir(bt) }, ic('lista'), 'Abrir a lista da cidade');
    corpo.append(bt);
  }

  function listaDeEstab() {
    return el('div.gr-linha', null, ...App.cid.areas.filter((a) => a.estab).map((a) => el('button.gr-chip.gr-chip--p', { aoClicar: () => { App.selecionar(a.id); window.Mapa.irPara((a.r[0] + a.r[2]) / 2, a.r[1], 30); } }, ic(C.FUNCOES[a.estab.funcao].icone), a.estab.nome)));
  }
  function corpoDoEstab(sel) {
    if (!sel) return [el('p.gr-nota', null, 'Clique num prédio do mapa. Os que já têm função:'), listaDeEstab()];
    if (sel.tipo === 'rua') return [el('p.gr-nota', null, sel.nome + ' é rua aberta: não tem função. Os prédios com função:'), listaDeEstab()];
    const funcoes = [{ valor: '', rotulo: 'Sem função (casa)' }, ...Object.entries(C.FUNCOES).map(([k, f]) => ({ valor: k, rotulo: f.nome }))];
    const funcao = lista('Função', funcoes, { ler: () => (sel.estab ? sel.estab.funcao : ''), gravar: (v) => { if (!v) sel.estab = null; else if (sel.estab) sel.estab.funcao = v; else { sel.estab = C.estab(v, sel.nome, {}); if (!sel.gente) sel.gente = 'pouca'; } P.esquecer(); App.regraMudou(); Livro.refazer(); } });
    if (!sel.estab) return [el('p.gr-nota', null, sel.nome + ' ainda não tem função. Dê uma e ele vira estabelecimento: dono, horário, equipe, fila, preço e boato.'), funcao];
    const e = sel.estab, censo = App.censo, b = sel.bairro || 'mercado';
    const donoNo = el('div.dono');
    const puxarDono = (passo) => { e.vagaDono = (e.vagaDono || 0) + passo; const { pessoa } = Censo.consultar(censo, b, Censo.moradorDaVaga(censo, b, sel.id + '-dono', e.vagaDono)); e.dono = pessoa.id; App.censoMudou(); App.recado(e.nome + ': ' + pessoa.nome + ' é o dono agora. Saiu do censo do bairro e ficou guardado.', 'bom'); };
    const leitura = C.leituraDe(sel);
    const sug = C.equipeSugerida(sel);
    const equipeBt = el('button.gr-bt.gr-bt--largo');
    return [
      vivo(el('div.gr-dupla', null, funcao.no, texto('Nome', () => e.nome, (v) => { e.nome = v.trim() || sel.nome; })), () => funcao.atualizar()),
      vivo(donoNo, () => { const k = e.dono || ''; if (donoNo.k === k) return; donoNo.k = k; const [bb, n] = (e.dono || '').split(':'), p = e.dono && Censo.pessoa(censo, bb, Number(n)); donoNo.replaceChildren(el('span.dono__ic', null, ic('coroa')), el('span.dono__txt', null, el('small', null, 'Dono'), el('b', null, p ? p.nome + ', ' + p.oficio : 'ninguém ainda')), el('button.gr-bt.gr-bt--p', { aoClicar: () => puxarDono(p ? 1 : 0) }, p ? 'Outro' : 'Puxar do censo')); }),
      vivo(el('p.gr-nota.agora'), function () { this.no.textContent = agoraDe(sel); }),
      el('h4.subtitulo', null, 'Horário: quanto enche em cada hora'),
      ...C.PERIODOS.map((p) => faixa(C.HORAS[p], { min: 0, max: 100, passo: 10, formato: (v) => (v ? v + '% da lotação' : 'fechado'), ler: () => e.horario[p], gravar: (v) => { e.horario[p] = v; App.mexeuNaVista(); } })),
      liga('Fila no balcão', { ler: () => e.fila.liga, gravar: (v) => { e.fila.liga = v; App.regraMudou(); } }),
      vivo(faixa('Fila de até', { min: 2, max: 16, formato: (v) => qtd(v, 'pessoa', 'pessoas'), ler: () => e.fila.max, gravar: (v) => { e.fila.max = v; App.regraMudou(); } }).no, function () { this.no.hidden = !e.fila.liga; }),
      texto('Boato', () => e.boato, (v) => { e.boato = v; }, 2, 'O que se ouve aqui. Aparece na lista da cidade.'),
      texto('Preço', () => e.preco, (v) => { e.preco = v; }, 2),
      el('h4.subtitulo', null, 'Os móveis dizem o que a gente faz aqui'),
      ...(leitura.length ? leitura.map((q) => liga(C.NOME_DO_MOVEL[q.tipo] + (q.n > 1 ? ' (' + q.n + ')' : '') + ': ' + C.FAZEM[q.faz].toLowerCase(), { ler: () => e.leitura[q.tipo] !== false, gravar: (v) => { e.leitura[q.tipo] = v; App.regraMudou(); } })) : [el('p.gr-nota', null, 'Nenhum móvel que diga algo. A gente faz o que o bairro manda.')]),
      el('h4.subtitulo', null, 'Equipe (Rotina de NPC)'),
      el('p.gr-nota', null, sug.length ? 'Os móveis sugerem: ' + sug.map((s) => C.JEITOS[s.jeito] + ' (' + s.onde.toLowerCase() + ')').join(', ') + '.' : 'Nenhum móvel sugere jeito. A equipe vira Morador.'),
      faixa('Quantos', { min: 0, max: 6, formato: (v) => qtd(v, 'pessoa', 'pessoas'), ler: () => e.equipe, gravar: (v) => { e.equipe = v; } }),
      vivo(equipeBt, () => { equipeBt.replaceChildren(ic(e.posta ? 'lixo' : 'pessoa'), e.posta ? 'Tirar a equipe do mapa' : 'Pôr a equipe no mapa'); equipeBt.disabled = !e.posta && e.equipe === 0; equipeBt.onclick = () => (e.posta ? App.tirarEquipe(sel) : App.porEquipe(sel)); }),
      liga('Placa na fachada', { ler: () => e.placa, gravar: (v) => { e.placa = v; } }),
    ];
  }

  // ================================================================== CENA: o cartão de hoje e o prédio
  function paginaCena() {
    const cid = App.cid, sel = App.sel && C.porId(cid, App.sel);
    cabeca('Cena', 'Vila do Vau, o bairro do cais');
    const ef = cid.efeitos;
    const efeitos = [
      liga('Altura por andar', { ler: () => ef.altura.liga, gravar: (v) => { ef.altura.liga = v; P.esquecer(); }, ajuda: () => (ef.altura.liga ? 'A fachada sobe com os andares.' : 'Desligado: só o telhado de cima, como hoje.') }),
      (() => { const alt = escolha('Altura de cada andar', ALTURAS.map(([v, r]) => ({ valor: v, rotulo: r })), { ler: () => ef.altura.valor, gravar: (v) => { ef.altura.valor = v; P.esquecer(); } }); return vivo(alt.no, () => { alt.no.hidden = !ef.altura.liga; alt.atualizar(); }); })(),
      liga('Sombra', { ler: () => ef.sombra.liga, gravar: (v) => { ef.sombra.liga = v; } }),
      vivo(faixa('Comprimento', { min: 20, max: 200, passo: 10, formato: (v) => (v === 100 ? 'normal' : v + '% do normal'), ler: () => ef.sombra.valor, gravar: (v) => { ef.sombra.valor = v; } }).no, function () { this.no.hidden = !ef.sombra.liga; }),
      liga('Janelas acesas à noite', { ler: () => ef.janelas.liga, gravar: (v) => { ef.janelas.liga = v; P.esquecer(); } }),
      vivo(faixa('Acesas', { min: 0, max: 100, passo: 5, formato: (v) => v + '% das janelas', ler: () => ef.janelas.valor, gravar: (v) => { ef.janelas.valor = v; P.esquecer(); } }).no, function () { this.no.hidden = !ef.janelas.liga; }),
      liga('Corte ao entrar', { ler: () => ef.corte.liga, gravar: (v) => { ef.corte.liga = v; }, ajuda: () => (ef.corte.liga ? 'Telhado e fachada somem num corte suave.' : 'Desligado: troca seca.') }),
      vivo(faixa('Dura', { min: 120, max: 800, passo: 20, formato: (v) => v + ' ms', ler: () => ef.corte.valor, gravar: (v) => { ef.corte.valor = v; } }).no, function () { this.no.hidden = !ef.corte.liga; }),
      liga('Figurante que entra abre o prédio', { ler: () => ef.figurante.liga, gravar: (v) => { ef.figurante.liga = v; }, ajuda: 'Desligado de saída: com gente entrando toda hora, o prédio pisca.' }),
      vivo(faixa('Fica aberto por', { min: 1, max: 10, formato: (v) => v + ' s', ler: () => ef.figurante.valor, gravar: (v) => { ef.figurante.valor = v; } }).no, function () { this.no.hidden = !ef.figurante.liga; }),
    ];
    if (!sel) {
      corpo.append(el('div.vazio', null, ic('seta'), el('p', null, 'Clique num prédio ou numa rua do mapa para ver a gente de fundo e o prédio.')));
      cartoes('cena', [{ id: 'efeitos', icone: 'regua', rotulo: 'Prédios nesta cena', corpo: efeitos }]);
      return;
    }
    const fonte = C.fonteDe(cid, sel), bairro = sel.bairro && cid.bairros[sel.bairro];
    const agora = el('p.gr-nota');
    const gente = [
      escolha('Quantos', [{ valor: null, rotulo: 'Nenhuma' }, ...Object.keys(C.QUANTOS).map((k) => ({ valor: k, rotulo: C.NOME_QUANTOS[k] + ' ' + C.QUANTOS[k] }))], { ler: () => sel.gente, gravar: (v) => { sel.gente = v; App.mexeuNaVista(); } }),
      el('p.fonte', null, el('span.fonte__cor', { estilo: { background: fonte.cor } }), bairro ? 'O resto vem do bairro ' + bairro.nome + ': mudar aqui muda nas ' + areasDoBairro(sel.bairro).length + ' áreas dele, e na aba População.' : 'Sem bairro: vale só para ' + sel.nome + '.'),
    ];
    if (sel.estab) {
      gente.push(el('p.gr-nota', null, 'Dentro de ' + sel.estab.nome + ', o que fazem vem dos móveis e a % da hora vem do horário do estabelecimento.'));
      gente.push(...C.PERIODOS.map((p) => faixa(C.HORAS[p], { min: 0, max: 100, passo: 10, formato: (v) => (v ? v + '% da lotação' : 'fechado'), ler: () => sel.estab.horario[p], gravar: (v) => { sel.estab.horario[p] = v; App.mexeuNaVista(); } })));
      gente.push(el('button.gr-bt.gr-bt--p', { aoClicar: () => { abertos.populacao.add('estab'); App.abrirPagina('populacao'); } }, ic('populacao'), 'Abrir o estabelecimento'));
    } else {
      gente.push(escolha('O que fazem', Object.entries(C.FAZEM).map(([k, r]) => ({ valor: k, rotulo: r })), { classe: '.gr-seg--quebra', ler: () => fonte.faz, gravar: (v) => { fonte.faz = v; App.regraMudou(); } }));
      gente.push(...pctHora(() => fonte.pct, App.mexeuNaVista));
    }
    gente.push(vivo(agora, () => { agora.textContent = agoraDe(sel); }));
    const itens = [{ id: 'gente', icone: 'grupo', rotulo: 'Gente de fundo', resumo: () => (sel.gente ? C.NOME_QUANTOS[sel.gente] + ' ' + C.QUANTOS[sel.gente] : 'nenhuma') + (bairro ? ' · ' + bairro.nome : ''), corpo: gente }];
    if (sel.tipo === 'sala') {
      const andares = faixa('Andares', { min: 1, max: C.ANDARES_MAX, formato: (v) => qtd(v, 'andar', 'andares'), ler: () => sel.andares, gravar: (v) => { sel.andares = v; P.esquecer(); } });
      itens.push({ id: 'predio', icone: 'predio', rotulo: 'Prédio', resumo: () => C.VARIACOES[sel.variacao].nome + ', ' + qtd(sel.andares, 'andar', 'andares'), corpo: [
        liga('Ver dentro', { ler: () => sel.verDentro, gravar: (v) => { sel.verDentro = v; }, ajuda: () => (sel.verDentro ? 'Aberto para você. A jogadora na rua continua vendo o prédio fechado.' : 'Abre sozinho quando uma ficha entra.') }),
        escolha('Jeito', Object.entries(C.VARIACOES).map(([k, v]) => ({ valor: k, rotulo: v.nome })), { classe: '.gr-seg--quebra', ler: () => sel.variacao, gravar: (v) => { sel.variacao = v; sel.andares = C.VARIACOES[v].andares; P.esquecer(); andares.atualizar(); } }),
        andares,
        lista('Parede', [{ valor: 'reboco', rotulo: 'Reboco' }, { valor: 'pedra', rotulo: 'Pedra' }, { valor: 'enxaimel', rotulo: 'Enxaimel (madeira e reboco)' }, { valor: 'madeira', rotulo: 'Tábua' }], { ler: () => sel.parede, gravar: (v) => { sel.parede = v; sel.corParede = null; P.esquecer(); } }),
        vivo(el('div.gr-campo', null, el('span.gr-campo__rot', null, 'Telhado'), el('div.tetos', { role: 'radiogroup', 'aria-label': 'Cor do telhado' }, ...TETOS.map((t) => el('button.tetos__cor', { role: 'radio', 'aria-label': 'Telhado ' + t, estilo: { background: t }, aoClicar: () => { sel.teto = t; P.esquecer(); Livro.atualizar(); } })))), function () { [...this.no.querySelectorAll('.tetos__cor')].forEach((q, i) => q.setAttribute('aria-checked', String(TETOS[i] === sel.teto))); }),
      ] });
    }
    itens.push({ id: 'efeitos', icone: 'regua', rotulo: 'Prédios nesta cena', resumo: () => (ef.altura.liga ? 'andar de altura ' + nomeDaAltura(ef.altura.valor) : 'como hoje'), corpo: efeitos });
    cartoes('cena', itens);
  }

  App.livro = Livro;
})();
