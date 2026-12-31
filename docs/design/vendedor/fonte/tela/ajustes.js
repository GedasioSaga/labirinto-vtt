// OS AJUSTES DO MESTRE, em abas: o lugar, a coisa escolhida, o mundo, as pessoas e as regras. Os controles acompanham o mundo sem serem
// refeitos: refazer uma faixa no meio do arrasto soltaria a mão dele.
import { CATEGORIAS } from '../conta/catalogo.js'
import { CENARIOS } from '../conta/cenarios.js'
import { ESCOLHAS, GRUPOS, deFabrica, igualAFabrica, tudoLigado } from '../conta/escolhas.js'
import { JEITOS, degrauDaAmizade } from '../conta/jeitos.js'
import { CENAS } from '../conta/loja.js'
import { animoDe } from '../conta/pechincha.js'
import { dividaDe, livres, mercadoria } from '../conta/perguntas.js'
import { corteDaLoja, precoDaEtiqueta } from '../conta/precos.js'
import { foto, guardarImagem, pintura } from './fotos.js'
import { botao, el, icone, trocar } from './nucleo.js'

const ABAS = [['lugar', 'Lugar'], ['coisa', 'Coisa'], ['mundo', 'Mundo'], ['pessoas', 'Pessoas'], ['regras', 'Regras']]
const HUMORES = { boa: 'de bom humor', calma: 'tranquila', fria: 'sem paciência', azeda: 'azeda' }
const EXPOR = [['sozinho', 'Sozinha', 'A loja escolhe: recorte fica em pé, foto ganha moldura.'], ['pe', 'Em pé', ''], ['moldura', 'Na moldura', '']]
/** Quem serve de medida para "o que ela vê": a primeira da fila. */
const DE_EXEMPLO = 'garoa'
const [MINI_W, MINI_H] = [144, 68]

/** `escolhidas`: as coisas marcadas na vitrine. `esvaziou()`: a loja debaixo delas mudou. */
export function criarAjustes(nucleo, { faz, mudar, tirar, avisar, escolhidas, esvaziou, pintar: repintar }) {
  let aba = 'lugar'
  let fundos = 0
  let seguem = []
  const no = el('aside', { class: 'coluna coluna--lado', 'aria-label': 'Ajustes da loja' })
  const loja = () => nucleo.mundo.loja
  const muda = (x) => faz({ t: 'mudarLoja', ...x })
  const minis = Object.keys(CENARIOS).map((lugar) => [lugar, pintura({ faz: 'miniatura', lugar }, 'lugar__mini', MINI_W, MINI_H)])

  // ------------------------------------------------------------------ peças que acompanham o mundo
  function segue(x, ler, escrever) { const f = () => { if (document.activeElement !== x || x.type === 'range') escrever(x, ler()) }; seguem.push(f); f(); return x }
  const campo = (rotulo, no_) => el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: rotulo }), no_)
  const texto = (rotulo, ler, mudar_, { k = rotulo, max = 40, dica } = {}) => campo(rotulo, segue(el('input', { class: 'gr-texto', maxlength: max, placeholder: dica, k, ao: { change: (e) => mudar_(e.target.value) } }), ler, (n, x) => { n.value = x }))
  const numero = (rotulo, ler, mudar_, max = 99999) => campo(rotulo, segue(el('input', { class: 'gr-texto', type: 'number', min: 0, max, k: rotulo, ao: { change: (e) => mudar_(Number(e.target.value)) } }), ler, (n, x) => { n.value = x }))
  function faixa(rotulo, ler, mudar_, { min, max, passo = 1, sufixo = '', dizer }) {
    const saida = el('output')
    const n = segue(el('input', { type: 'range', class: 'gr-faixa', min, max, step: passo, 'aria-label': rotulo, k: rotulo, ao: { input: (e) => mudar_(Number(e.target.value)) } }), ler, (x, y) => { x.value = y; saida.textContent = dizer ? dizer(y) : `${y}${sufixo}` })
    return el('div', { class: 'gr-campo' }, el('p', { class: 'gr-campo__rot' }, el('span', { texto: rotulo }), saida), n)
  }
  const liga = (rotulo, nota, ler, mudar_) => segue(botao({ class: 'gr-liga', role: 'switch', k: rotulo, ao: { click: (e) => mudar_(e.currentTarget.getAttribute('aria-checked') !== 'true') } }, el('span', { texto: rotulo }), el('i', { class: 'gr-liga__trilho' }), nota && el('span', { class: 'gr-liga__ajuda', texto: nota })), ler, (n, x) => n.setAttribute('aria-checked', String(x)))
  const escolha = (rotulo, opcoes, ler, mudar_) => campo(rotulo, segue(el('select', { class: 'gr-texto', k: rotulo, ao: { change: (e) => mudar_(e.target.value) } }, opcoes.map(([v, t]) => el('option', { value: v, texto: t }))), ler, (n, x) => { n.value = x }))
  const nota = (ler) => segue(el('p', { class: 'gr-nota' }), ler, (n, x) => { n.textContent = x })
  const bloco = (nome, ...dentro) => el('div', { class: 'bloco' }, nome && el('h3', { class: 'bloco__nome', texto: nome }), dentro)
  /** Um botão que abre a escolha de arquivo e devolve a imagem já guardada, pelo nome. */
  function deArquivo(rotulo, k, usar) {
    const a = el('input', { type: 'file', accept: 'image/*', hidden: true, ao: { change: async () => { const [f] = a.files; if (!f) return; const nome = `minha:${++fundos}`; if (await guardarImagem(nome, f)) usar(nome); else avisar(`Não consegui abrir ${f.name} como imagem.`, 'ruim') } } })
    return [a, botao({ class: 'gr-bt', k, ao: { click: () => a.click() } }, icone('subir'), rotulo)]
  }

  // ------------------------------------------------------------------ o lugar
  function abaLugar() {
    const { mundo } = nucleo
    const l = loja()
    return [
      el('div', { class: 'lugares', role: 'group', 'aria-label': 'Cenário' }, minis.map(([lugar, mini]) => botao({ class: 'lugar', k: `lugar-${lugar}`, 'aria-pressed': lugar === l.cenario, ao: { click: () => muda({ cenario: lugar }) } }, mini, el('span', { texto: CENARIOS[lugar].nome })))),
      el('div', { class: 'duas' }, deArquivo('Minha imagem no fundo', 'fundo', (fundo) => muda({ fundo })), l.fundo !== null && botao({ class: 'gr-bt', k: 'semFundo', ao: { click: () => muda({ fundo: null }) } }, 'Tirar a imagem')),
      bloco(null,
        texto('Nome da loja', () => loja().nome, (nome) => muda({ nome }), { dica: 'Pode ficar sem nome' }),
        el('div', { class: 'quem' },
          el('div', { class: 'quem__imagem', title: 'Arraste para cá uma imagem do Acervo, ou solte um arquivo' }, l.quem.imagem ? foto({ imagem: l.quem.imagem, nome: l.quem.nome, tipo: 'curiosidade' }, 62, 62, { modo: 'mini', fora: true }) : el('span', { texto: 'solte uma imagem' })),
          el('div', { class: 'quem__campos' }, texto('Quem vende', () => loja().quem.nome, (dono) => muda({ dono }), { max: 30, dica: 'Só se quiser' }), l.quem.imagem && botao({ class: 'bloco__mais', k: 'semImagem', ao: { click: () => muda({ imagem: null }) } }, 'Tirar a imagem'))),
        el('p', { class: 'gr-nota', texto: 'Aparecem na placa da loja. A imagem é sua: o token ou o retrato de quem já existe na campanha.' })),
      bloco('Como esta loja negocia', el('div', { class: 'gr-seg gr-seg--quebra', role: 'radiogroup', 'aria-label': 'Como esta loja negocia' }, Object.entries(JEITOS).map(([k, j]) => segue(botao({ class: 'gr-seg__op', role: 'radio', k: `jeito-${k}`, ao: { click: () => muda({ jeito: k }) } }, j.nome), () => loja().jeito === k, (n, x) => n.setAttribute('aria-checked', String(x))))),
        nota(() => JEITOS[loja().jeito].nota), faixa('Humor de hoje', () => loja().humor, (humor) => muda({ humor }), { min: 0, max: 100, dizer: (x) => `${x}, ${HUMORES[animoDe(x)]}` }),
        liga('Vender no lance', 'Um lote por vez, à luz de vela, no lugar da bandeja.', () => loja().noLance, (noLance) => muda({ noLance }))),
      bloco('Vitrine', faixa('Coisas por página', () => loja().porPagina, (porPagina) => muda({ porPagina }), { min: 6, max: 60, passo: 2 }),
        el('div', { class: 'duas' }, botao({ class: 'gr-bt', k: 'encherAqui', ao: { click: () => { faz({ t: 'encher' }); avisar('Exemplos na vitrine.') } } }, 'Encher com exemplos'), botao({ class: 'gr-bt gr-bt--sair', k: 'esvaziar', disabled: l.estoque.length === 0, ao: { click: () => { if (!faz({ t: 'esvaziar' }).erro) { esvaziou(); avisar(loja().estoque.length ? 'Ficou só o que está na bandeja ou no lance.' : 'Vitrine vazia. O Desfazer traz de volta.') } } } }, 'Esvaziar'))),
      bloco('Guardar e usar em outra cena',
        el('form', { class: 'junto junto--largo', ao: { submit: (e) => { e.preventDefault(); const c = e.target.elements.modelo; if (!faz({ t: 'guardarModelo', nome: c.value }).erro) { c.value = ''; avisar(`Loja guardada: ${nucleo.mundo.modelos[0].nome}.`) } } } }, el('input', { name: 'modelo', class: 'gr-texto', maxlength: 30, placeholder: 'Nome do modelo', 'aria-label': 'Nome do modelo', k: 'modelo' }), botao({ type: 'submit', class: 'gr-bt', k: 'guardar' }, icone('modelo'), 'Guardar')),
        mundo.modelos.map((x) => el('div', { class: 'modelo' }, el('span', {}, el('b', { texto: x.nome }), el('small', { texto: `${CENARIOS[x.loja.cenario].nome}, ${x.loja.estoque.length} coisas` })), botao({ class: 'gr-bt gr-bt--mini', k: `usa-${x.id}`, ao: { click: () => { faz({ t: 'usarModelo', id: x.id }); esvaziou(); avisar(`${x.nome} montada aqui.`) } } }, 'Usar aqui'), botao({ class: 'gr-bt gr-bt--mini gr-bt--so-ic', k: `apaga-${x.id}`, 'aria-label': `Apagar o modelo ${x.nome}`, ao: { click: () => faz({ t: 'tirarModelo', id: x.id }) } }, icone('lixo')))),
        el('div', { class: 'gr-seg gr-seg--quebra', role: 'radiogroup', 'aria-label': 'Cena' }, Object.entries(CENAS).map(([k, nome]) => botao({ class: 'gr-seg__op', role: 'radio', k: `cena-${k}`, 'aria-checked': k === mundo.cena, ao: { click: () => { faz({ t: 'irParaCena', cena: k }); esvaziou(); avisar(`${nome}. Cada cena guarda a loja dela.`) } } }, nome)))),
    ]
  }

  // ------------------------------------------------------------------ a coisa escolhida
  function abaCoisa() {
    const ids = [...escolhidas]
    if (ids.length === 0) return el('p', { class: 'gr-nota', texto: 'Clique numa coisa da vitrine para mexer nela. O preço e o nome também mudam na própria plaqueta: Enter pula para a próxima.' })
    if (ids.length > 1) return abaVarias(ids)
    const [id] = ids
    const m = () => mercadoria(nucleo.mundo, id)
    const c = (x) => mudar(id, x)
    return [
      el('div', { class: 'coisa-aberta' }, foto(m().coisa, 240, 190, { jeito: m().expor, modo: 'livre', fora: true })),
      texto('Nome da coisa', () => m()?.coisa.nome ?? '', (nome) => c({ nome })),
      el('div', { class: 'duas duas--campos' }, numero('Preço', () => m()?.preco ?? 0, (preco) => c({ preco })), numero('Quantas há', () => m()?.qtd ?? 0, (qtd) => c({ qtd }), 99)),
      nota(() => { const x = m(); if (!x) return ''; const hoje = precoDaEtiqueta(nucleo.mundo, DE_EXEMPLO, x); return `${hoje === x.preco ? '' : `Hoje a etiqueta mostra ${hoje}. `}Na pechincha, a loja desce até ${Math.max(1, Math.ceil(hoje * (1 - corteDaLoja(nucleo.mundo, DE_EXEMPLO))))}.` }),
      liga('Em destaque', 'Maior, no meio da vitrine. Até três por página.', () => m()?.destaque ?? false, (destaque) => c({ destaque })),
      liga('Escondida, debaixo do balcão', 'Só aparece com amizade ou com a senha.', () => m()?.escondida ?? false, (escondida) => c({ escondida })),
      liga('Novidade da semana', 'Uma por vez, com desconto.', () => m()?.novidade ?? false, (novidade) => c({ novidade })),
      el('div', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Como aparece' }), el('div', { class: 'gr-seg', role: 'radiogroup', 'aria-label': 'Como aparece' }, EXPOR.map(([k, nome, dica]) => botao({ class: 'gr-seg__op', role: 'radio', k: `expor-${k}`, title: dica, 'aria-checked': m().expor === k, ao: { click: () => c({ expor: k }) } }, nome)))),
      escolha('Categoria', Object.entries(CATEGORIAS), () => m()?.coisa.tipo ?? 'curiosidade', (tipo) => c({ tipo })),
      texto('Descrição', () => m()?.coisa.texto ?? '', (x) => c({ texto: x }), { max: 200, dica: 'O que ela lê ao olhar de perto' }),
      texto('Defeito que ela pode achar', () => m()?.coisa.defeito ?? '', (defeito) => c({ defeito }), { max: 200, dica: 'Vira argumento na pechincha' }),
      el('div', { class: 'duas' }, loja().noLance && botao({ class: 'gr-bt gr-bt--primario', k: 'lote', ao: { click: () => faz({ t: 'abrirLote', m: id }) } }, icone('martelo'), 'Pôr em leilão'), botao({ class: 'gr-bt gr-bt--sair', k: 'tirar', ao: { click: () => tirar([id]) } }, icone('lixo'), 'Tirar da loja')),
    ]
  }
  function abaVarias(ids) {
    const todas = (x) => () => { for (const m of ids) mudar(m, x) }
    return [
      el('div', { class: 'coisa-aberta coisa-aberta--varias' }, ids.slice(0, 12).map((id) => foto(mercadoria(nucleo.mundo, id).coisa, 56, 56, { modo: 'mini', fora: true }))),
      el('h3', { class: 'bloco__nome', texto: `${ids.length} coisas escolhidas` }),
      el('p', { class: 'gr-nota', texto: 'Arraste uma delas e todas vão junto. O preço das escolhidas muda na barra embaixo da loja.' }),
      escolha('Passar para a prateleira', [['', 'Escolha'], ...loja().prateleiras.map((s) => [s.id, s.nome])], () => '', (prateleira) => faz({ t: 'moverMercadorias', ms: ids, prateleira })),
      el('div', { class: 'duas' }, botao({ class: 'gr-bt', k: 'esconder', ao: { click: todas({ escondida: true }) } }, 'Esconder todas'), botao({ class: 'gr-bt', k: 'mostrar', ao: { click: todas({ escondida: false }) } }, 'Mostrar todas'), botao({ class: 'gr-bt', k: 'molduras', ao: { click: todas({ expor: 'moldura' }) } }, 'Todas na moldura'), botao({ class: 'gr-bt', k: 'sozinhas', ao: { click: todas({ expor: 'sozinho' }) } }, 'Como a loja quiser')),
      botao({ class: 'gr-bt gr-bt--sair', k: 'tirarTodas', ao: { click: () => tirar(ids) } }, icone('lixo'), `Tirar as ${ids.length} da loja`),
    ]
  }

  // ------------------------------------------------------------------ o mundo, as pessoas e as regras
  function abaMundo() {
    const { mundo } = nucleo
    const evento = (id) => loja().eventos.find((e) => e.id === id)
    return [
      el('div', { class: 'dia' }, el('p', {}, 'Dia ', el('b', { texto: String(mundo.dia) })), botao({ class: 'gr-bt gr-bt--primario', k: 'dia', ao: { click: () => { faz({ t: 'passarDia' }); avisar(`Amanheceu o dia ${nucleo.mundo.dia}.`) } } }, icone('sol'), 'Passar o dia')),
      bloco('Notícias que mexem no preço', mundo.loja.eventos.map((e) => el('div', { class: 'noticia' }, liga(e.nome, null, () => evento(e.id).ligado && nucleo.mundo.escolhas.eventos.liga, (ligado) => faz({ t: 'mudarEvento', id: e.id, ligado })), faixa(CATEGORIAS[e.categoria], () => evento(e.id).pct, (pct) => faz({ t: 'mudarEvento', id: e.id, pct }), { min: -60, max: 100, passo: 5, dizer: (x) => `${x > 0 ? '+' : ''}${x}%` })))),
      bloco('Debaixo do balcão', texto('Senha', () => loja().senha, (senha) => muda({ senha })), el('p', { class: 'gr-nota', texto: 'Quem disser a senha no caderno da loja vê o que está escondido.' })),
      bloco('Combinados', mundo.loja.encomendas.length + mundo.loja.fiados.length === 0 && el('p', { class: 'gr-nota', texto: 'Nenhuma encomenda nem conta pendurada.' }),
        mundo.loja.encomendas.map((e) => el('p', { class: 'gr-nota' }, `${mundo.pessoas[e.quem].nome} encomendou ${mercadoria(mundo, e.m).coisa.nome}. `, e.chegou ? 'Já chegou.' : `Chega no dia ${e.chega}.`)), mundo.loja.fiados.map((f) => el('p', { class: 'gr-nota', texto: `${mundo.pessoas[f.quem].nome} deve ${f.valor}, até o dia ${f.vence}.` }))),
    ]
  }
  function abaPessoas() {
    const da = (k) => nucleo.mundo.pessoas[k]
    return Object.keys(nucleo.mundo.pessoas).map((k) => bloco(da(k).nome,
      faixa('Amizade', () => da(k).amizade, (amizade) => faz({ t: 'mudarPessoa', quem: k, amizade }), { min: 0, max: 100, dizer: (x) => `${x}, ${degrauDaAmizade(x).toLowerCase()}` }),
      el('div', { class: 'duas duas--campos' }, numero('Bolsa', () => da(k).bolsa, (bolsa) => faz({ t: 'mudarPessoa', quem: k, bolsa })), numero('Lábia (bônus do dado)', () => da(k).labia, (labia) => faz({ t: 'mudarPessoa', quem: k, labia }), 15)),
      nota(() => (dividaDe(nucleo.mundo, k) ? `Deve ${dividaDe(nucleo.mundo, k)} aqui.` : 'Não deve nada aqui.')),
      botao({ class: 'gr-bt', k: `perdoa-${k}`, ao: { click: () => { faz({ t: 'mudarPessoa', quem: k, libera: true }); avisar(`A loja volta a negociar com ${da(k).nome}.`) } } }, 'Esquecer a briga de hoje')))
  }
  function abaRegras() {
    const e = (chave) => nucleo.mundo.escolhas[chave]
    return [
      el('p', { class: 'gr-nota', texto: 'De fábrica só vem ligado o simples. Ligue o que quiser e mude o valor.' }),
      el('div', { class: 'duas' }, botao({ class: 'gr-bt', k: 'tudo', ao: { click: () => faz({ t: 'trocarEscolhas', escolhas: tudoLigado() }) } }, 'Ligar tudo'), botao({ class: 'gr-bt', k: 'fabrica', disabled: igualAFabrica(nucleo.mundo.escolhas), ao: { click: () => faz({ t: 'trocarEscolhas', escolhas: deFabrica() }) } }, 'Voltar ao de fábrica')),
      GRUPOS.map((g) => bloco(g, ESCOLHAS.filter((x) => x.grupo === g).map((x) => el('div', { class: 'escolha' }, liga(x.nome, x.nota, () => e(x.chave).liga, (l) => faz({ t: 'configurar', chave: x.chave, liga: l })), x.valor && e(x.chave).liga && faixa(x.valor.nome, () => e(x.chave).valor, (valor) => faz({ t: 'configurar', chave: x.chave, valor }), x.valor))))),
    ]
  }

  /** O que, mudando, obriga a refazer a aba. O resto os controles acompanham sozinhos. */
  const FEITIO = {
    lugar: () => [loja().cenario, loja().fundo, loja().quem.imagem, loja().estoque.length === 0, nucleo.mundo.modelos.map((x) => x.id), nucleo.mundo.cena],
    coisa: () => [[...escolhidas], loja().noLance, loja().prateleiras, escolhidas.size === 1 && [...escolhidas].map((id) => { const m = mercadoria(nucleo.mundo, id); return [m.expor, m.coisa.imagem, m.coisa.imagem === null && [m.coisa.nome, m.coisa.tipo], livres(nucleo.mundo, m) < 1] })],
    mundo: () => [nucleo.mundo.dia, loja().eventos.map((e) => e.id), loja().encomendas, loja().fiados, nucleo.mundo.cena],
    pessoas: () => [],
    regras: () => [igualAFabrica(nucleo.mundo.escolhas), Object.values(nucleo.mundo.escolhas).map((e) => e.liga)],
  }
  const FAZ = { lugar: abaLugar, coisa: abaCoisa, mundo: abaMundo, pessoas: abaPessoas, regras: abaRegras }
  function pintar() {
    const rolado = no.querySelector('.lado__corpo')?.scrollTop ?? 0
    const mesma = no.dataset.aba === aba
    const nova = trocar(no, [aba, FEITIO[aba]()], () => {
      seguem = []
      return [el('div', { class: 'abas', role: 'tablist' }, ABAS.map(([id, nome]) => botao({ class: 'aba', role: 'tab', k: `aba-${id}`, 'aria-selected': id === aba, ao: { click: () => { aba = id; repintar() } } }, nome))), el('div', { class: 'rola lado__corpo' }, FAZ[aba]())]
    })
    no.dataset.aba = aba
    if (nova && mesma) no.querySelector('.lado__corpo').scrollTop = rolado
    for (const f of seguem) f()
  }
  return { no, pintar, abrirAba(qual) { aba = qual } }
}
