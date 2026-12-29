/**
 * O PAINEL: a barra de cima, as ferramentas e o cartão do que está escolhido. As peças `gr-` são as do programa.
 * Cada controle chama a mesa e se acerta sozinho quando a caverna muda; o cartão só se refaz quando muda de assunto,
 * para o controle deslizante não perder a alça no meio do gesto.
 */
import { AGUA, ALTO, CHAO, FUNDO, LAVA, MAIS_ALTO, NOME_DO_NIVEL } from './caverna.js'
import { CAVERNAS } from './cavernaPronta.js'
import { comprimento } from './contas.js'
import { ROCHAS } from './cores.js'
import { LARGURAS_DO_TUNEL, LARGURA_DA_FICHA, LIGACOES, LUZES } from './gestos.js'

/** [id, nome, tecla, desenho] */
const FERRAMENTAS = [
  ['mover', 'Mover', '1', 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8'],
  ['cavar', 'Cavar', '2', 'M4.5 9C8 4.5 15 3.5 19.5 6M13 5.6 5.5 20.5M9.5 4.6c2 .2 5 1.6 6.6 3.2'],
  ['encher', 'Encher', '3', 'M3.5 19.5 6 12l4-1.5 2.5 3 .5 6zM13 19.5l-.5-6 2-6 4 .5 2.5 6-1 5.500z'],
  ['salao', 'Salão', '4', 'M6 7c2.5-3 8-3.500 11-1.500S21 12 19 16s-6 4.500-10 3.500S3 15 3.500 12 4.500 8.500 6 7zM11 11.500l2-1 1.500 2-1.500 1.500-2-.5z'],
  ['tunel', 'Túnel', '5', 'M3 8c5 0 5 4.500 9 4.500S17 5 21 5M3 14c4 0 5 5 10 5s4-7.500 8-7.500'],
  ['nivel', 'Níveis', '6', 'M3 20h5v-5h5v-5h5V5h3M3 20v-2M12 4 9.500 6.500M12 4l2.500 2.500M12 4v4'],
  ['abismo', 'Abismo', '7', 'M3 6h4l1.500 4h2L12 20l1.500-10h2L17 6h4M8 6h8'],
  ['ponte', 'Ponte', '8', 'M3 9c5 3 13 3 18 0M3 14c5 3 13 3 18 0M3 6v10M21 6v10M8 11v5M12 11.500v5M16 11v5'],
  ['agua', 'Água', '9', 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0'],
  ['luz', 'Luz', 'L', 'M12 3c3 3.500 4.500 5.500 4.500 8a4.500 4.500 0 0 1-9 0c0-1.500.700-2.500 1.500-3.500.500 1 1 1.500 1.800 1.700C10.500 7 11 5 12 3zM12 15.500V21M9.500 21h5'],
  ['apagar', 'Apagar', 'X', 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20'],
]
const DICAS = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto. Clique numa ponte, numa luz ou num objeto para mexer nele.',
  cavar: 'Arraste na rocha: ela abre na hora. Segure Alt para encher. As teclas [ e ] mudam o pincel.',
  encher: 'Arraste para devolver a rocha. As teclas [ e ] mudam o pincel.',
  salao: 'Contorne o tamanho do salão e solte. Clicar ponto a ponto também vale.',
  tunel: 'Puxe de um lugar a outro: o túnel faz a curva e se alarga sozinho.',
  nivel: 'Pinte um andar mais alto ou mais fundo. Só se passa de um a outro por rampa, escada ou ponte.',
  abismo: 'Pinte o buraco: ele desce em degraus até o preto.',
  ponte: 'Arraste de uma ponta à outra. Tábua, ponte e arco passam por cima; escada e rampa mudam de andar.',
  agua: 'Pinte água ou lava. No abismo ela aparece lá no fundo.',
  luz: 'Clique num lugar já cavado para pôr a luz.',
  apagar: 'Clique numa ponte, numa luz, num objeto ou numa poça.',
}
const NOMES_DOS_OBJETOS = { escora: 'Escora de mina', trilho: 'Trilho', carrinho: 'Carrinho de mina', minerio: 'Pilha de minério', ouro: 'Ouro', barril: 'Barril', caixa: 'Caixa', cristalao: 'Cristal deitado', roseta: 'Cristais' }

const quadrados = (v) => `${v.toLocaleString('pt-BR')} ${v === 1 ? 'quadrado' : 'quadrados'}`
const porCento = (v) => `${Math.round(v * 100)}%`

function el(nome, props = {}, ...filhos) {
  const e = document.createElement(nome)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k in e && k !== 'list') e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...filhos.flat().filter((f) => f !== null))
  return e
}

const corpo = (...filhos) => el('div', { className: 'pagina__corpo rola' }, ...filhos)
const nota = (texto) => el('p', { className: 'gr-nota' }, texto)
const botao = (texto, onclick) => el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick }, texto)

function icone(d) {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', 'ic')
  svg.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS(NS, 'path')
  p.setAttribute('d', d)
  svg.append(p)
  return svg
}

export function criarPainel({ mesa, verComo, amostras }) {
  const $ = (id) => document.getElementById(id)
  /** O que o cartão de agora faz para se acertar com a caverna. */
  let acertos = []
  let assunto = null

  const botoes = FERRAMENTAS.map(([id, nome, tecla, d]) => el('button', { type: 'button', className: 'ferr', title: `${nome} (tecla ${tecla})`, onclick: () => mesa.pegar(id) }, icone(d), nome))
  $('ferramentas').append(...botoes)
  $('desfazer').addEventListener('click', mesa.desfazer)
  $('refazer').addEventListener('click', mesa.refazer)
  $('jogadora').addEventListener('click', () => verComo($('jogadora').getAttribute('aria-checked') !== 'true'))
  mesa.escutar(acertar)
  acertar()

  return { ferramentaDaTecla, aoRiscar, mudarPincel }

  function ferramentaDaTecla(tecla) {
    const f = FERRAMENTAS.find(([, , t]) => t === tecla.toUpperCase())
    if (f) mesa.pegar(f[0])
    return Boolean(f)
  }

  function mudarPincel(passo) {
    if (['cavar', 'encher', 'nivel', 'abismo', 'agua'].includes(mesa.ferramenta)) mesa.preparar({ pincel: Math.min(8, Math.max(1, mesa.novo.pincel + passo)) })
  }

  function acertar() {
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(FERRAMENTAS[i][0] === mesa.ferramenta)))
    $('desfazer').disabled = !mesa.podeDesfazer()
    $('refazer').disabled = !mesa.podeRefazer()
    const e = mesa.escolhido
    const agora = e ? `${e.tipo} ${e.id} ${e.x} ${e.y}` : `nada ${mesa.ferramenta} ${mesa.novo.luz} ${mesa.novo.ponte}`
    if (agora !== assunto) {
      const comFoco = $('cartao').contains(document.activeElement) && document.activeElement.getAttribute('data-nome')
      assunto = agora
      acertos = []
      $('cartao').replaceChildren(...cartao())
      for (const f of acertos) f()
      // Trocar o tipo de luz refaz o cartão: o foco do teclado volta para onde estava.
      if (comFoco) $('cartao').querySelector(`[data-nome="${comFoco}"]`)?.focus()
    } else for (const f of acertos) f()
    falar(mesa.recado ? mesa.recado.texto : DICAS[mesa.ferramenta], mesa.recado ? mesa.recado.tom : '')
  }

  function falar(texto, tom = '') {
    if ($('recado').textContent !== texto) $('recado').textContent = texto
    $('recado').dataset.tom = tom
  }

  /** Enquanto ele clica ponto a ponto, a barra de cima diz como terminar. */
  function aoRiscar(ferramenta) {
    if (!ferramenta) acertar()
    else if (ferramenta === 'ponte') falar('Agora clique na outra ponta. Esc desiste.')
    else falar('Clique para pôr mais um ponto. Duplo clique ou Enter termina, Backspace tira o último, Esc desiste.')
  }

  // -------------------------------------------------------------- os cartões

  function cartao() {
    const e = mesa.escolhido
    if (e) return { ligacao: aLigacao, luz: aLuz, objeto: oObjeto, liquido: aPoca }[e.tipo](e.id)
    const daFerramenta = { cavar: comPincel, encher: comPincel, abismo: comPincel, nivel: comPincel, agua: comPincel, salao: oSalaoNovo, tunel: oTunelNovo, ponte: aPonteNova, luz: aLuzNova }[mesa.ferramenta]
    return daFerramenta ? daFerramenta() : aCaverna()
  }

  function cabeca(titulo, frase) {
    const p = el('p')
    acertos.push(() => { p.textContent = frase() })
    return el('header', { className: 'pagina__topo' }, el('h2', {}, titulo), p)
  }

  function aCaverna() {
    const ler = () => mesa.estado.aparencia
    const alca = (rotulo, menos, mais, campo) => faixa(rotulo, menos, mais, () => ler()[campo], (v) => ({ [campo]: v }), (m) => mesa.experimentar('aparencia', 0, m), (m) => mesa.firmar('aparencia', 0, m))
    return [
      cabeca('A caverna', () => `Rocha ${ROCHAS[ler().rocha].nome.toLowerCase()}, ${mesa.estado.largura} x ${mesa.estado.altura} quadrados`),
      corpo(
        rochas(() => ler().rocha, (rocha) => mesa.mudar('aparencia', 0, { rocha })),
        alca('Parede', 'Lisa', 'Enrugada', 'enrugada'),
        alca('Pedra solta', 'Nenhuma', 'Muita', 'pedras'),
        alca('Plantas na beira', 'Nenhuma', 'Muitas', 'plantas'),
        alca('Umidade', 'Seca', 'Molhada', 'umidade'),
        botao('Sorteio novo', mesa.sortear),
        nota('Muda só as dobras da pedra, o cascalho e as plantas. O que você cavou fica igual.'),
        el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, 'Caverna pronta'), el('div', { className: 'lista' }, Object.entries(CAVERNAS).map(([tipo, { nome }]) => botao(nome, () => mesa.cavernaPronta(tipo))))),
        el('div', { className: 'ficha__fim' }, botao('Começar cheio de rocha', mesa.comecarCheio)),
      ),
    ]
  }

  function comPincel() {
    const { ferramenta } = mesa
    const titulo = { cavar: 'Cavar', encher: 'Encher', abismo: 'Abismo', nivel: 'Níveis', agua: 'Água e lava' }[ferramenta]
    const escolha = {
      nivel: () => opcoes('Andar', [[ALTO, 'Alto'], [MAIS_ALTO, 'Mais alto'], [FUNDO, 'Fundo'], [CHAO, 'Chão']], () => mesa.novo.nivel, (nivel) => mesa.preparar({ nivel }), true),
      agua: () => opcoes('Líquido', [[AGUA, 'Água'], [LAVA, 'Lava']], () => mesa.novo.liquido, (liquido) => mesa.preparar({ liquido })),
    }[ferramenta]
    const muda = (m) => mesa.preparar(m)
    return [
      cabeca(titulo, () => 'Vale para a próxima pincelada'),
      corpo(
        escolha ? escolha() : null,
        medida('Pincel', 1, 8, 0.5, quadrados, () => mesa.novo.pincel, (pincel) => ({ pincel }), muda, muda),
        ferramenta === 'cavar' ? daFresta() : null,
        nota(['encher', 'cavar'].includes(ferramenta) ? 'Ctrl+Z desfaz a pincelada inteira de uma vez.' : 'Começando na rocha, ele também cava. Começando no chão, fica só no que já está aberto.'),
      ),
    ]
  }

  /** Só aparece com o pincel mais fino que a ficha. */
  function daFresta() {
    const p = nota('Tão fino, sai só uma fresta: a luz passa, a ficha não.')
    acertos.push(() => { p.hidden = mesa.novo.pincel >= LARGURA_DA_FICHA })
    return p
  }

  function oSalaoNovo() {
    return [cabeca('Salão novo', () => 'Vale para o próximo que você contornar'), corpo(opcoes('Colunas de rocha', [['nenhuma', 'Nenhuma'], ['poucas', 'Poucas'], ['muitas', 'Muitas']], () => mesa.novo.colunas, (colunas) => mesa.preparar({ colunas })), nota('A linha dourada mostra o que vai abrir. Se ele ficar solto, a barra de cima avisa.'))]
  }
  function oTunelNovo() {
    return [cabeca('Túnel novo', () => 'Vale para o próximo que você puxar'), corpo(opcoes('Largura', LARGURAS_DO_TUNEL.map((v, i) => [v, ['Aperto', 'Passagem', 'Galeria'][i]]), () => mesa.novo.tunel, (tunel) => mesa.preparar({ tunel })))]
  }

  function larguraDaPonte(ler, montar, anda, para) {
    return medida('Largura', 0.8, 4, 0.2, quadrados, ler, montar, anda, para)
  }
  function aPonteNova() {
    const { novo } = mesa
    const muda = (larguraDaPonte) => mesa.preparar({ larguraDaPonte: { ...novo.larguraDaPonte, ...larguraDaPonte } })
    return [
      cabeca('Ponte nova', () => `${LIGACOES[novo.ponte].nome}: até ${LIGACOES[novo.ponte].max} quadrados`),
      corpo(
        opcoes('Tipo', Object.entries(LIGACOES).map(([tipo, { nome }]) => [tipo, nome]), () => novo.ponte, (ponte) => mesa.preparar({ ponte }), true),
        larguraDaPonte(() => novo.larguraDaPonte[novo.ponte], (v) => ({ [novo.ponte]: v }), muda, muda),
        nota(LIGACOES[novo.ponte].desnivel[0] ? 'Liga dois andares diferentes.' : 'Quem está embaixo passa por baixo.'),
      ),
    ]
  }
  function aLigacao(id) {
    const ler = () => mesa.estado.ligacoes.find((l) => l.id === id)
    const { a, b, na, nb } = ler()
    return [
      cabeca(LIGACOES[ler().tipo].nome, () => (na === nb ? `${quadrados(Math.round(comprimento(b[0] - a[0], b[1] - a[1])))} de comprimento` : `De ${NOME_DO_NIVEL[na]} para ${NOME_DO_NIVEL[nb]}`)),
      corpo(larguraDaPonte(() => ler().largura, (largura) => ({ largura }), (m) => mesa.experimentar('ligacao', id, m), (m) => mesa.firmar('ligacao', id, m)), fim('Apagar', { tipo: 'ligacao', id })),
    ]
  }

  function aLuzNova() {
    const { novo } = mesa
    const muda = (m) => mesa.preparar({ luzes: { ...novo.luzes, [novo.luz]: { ...novo.luzes[novo.luz], ...m } } })
    return [
      cabeca('Luz nova', () => 'Vale para a próxima que você pôr'),
      corpo(opcoes('Tipo', Object.entries(LUZES).map(([tipo, { nome }]) => [tipo, tipo === 'facho' ? 'Facho' : nome]), () => novo.luz, (luz) => mesa.preparar({ luz }), true), ...daLuz(novo.luz, () => novo.luzes[novo.luz], muda, muda, muda)),
    ]
  }
  function aLuz(id) {
    const ler = () => mesa.estado.luzes.find((l) => l.id === id)
    const { tipo } = ler()
    return [
      cabeca(LUZES[tipo].nome, () => (tipo === 'facho' ? 'Cai de um rombo no teto' : `Alcança ${quadrados(ler().raio)}`)),
      corpo(...daLuz(tipo, ler, (m) => mesa.experimentar('luz', id, m), (m) => mesa.firmar('luz', id, m), (m) => mesa.mudar('luz', id, m)), fim('Apagar a luz', { tipo: 'luz', id })),
    ]
  }
  function daLuz(tipo, ler, anda, para, clica) {
    const forca = medida('Força', 0.2, 1.4, 0.1, porCento, () => ler().forca, (v) => ({ forca: v }), anda, para)
    if (tipo !== 'facho') return [medida('Alcance', 2, 14, 0.5, quadrados, () => ler().raio, (raio) => ({ raio }), anda, para), forca]
    // Na tela o rumo conta em graus, a partir do alto e no sentido do relógio; no dado é um ângulo comum.
    const emGraus = () => (Math.round((ler().giro * 180) / Math.PI / 5) * 5 + 450) % 360
    return [
      opcoes('Vem de onde', [['quente', 'Sol'], ['fria', 'Luar']], () => ler().cor, (cor) => clica({ cor })),
      emRoda(medida('Rumo', 0, 355, 5, (v) => `${v} graus`, emGraus, (v) => ({ giro: ((v - 90) * Math.PI) / 180 }), anda, para)),
      medida('Comprimento', 4, 30, 1, quadrados, () => ler().comprimento, (v) => ({ comprimento: v }), anda, para),
      medida('Largura', 1, 6, 0.2, quadrados, () => ler().raio, (raio) => ({ raio }), anda, para),
      forca,
      liga('Poeira', 'Grãos que descem dentro da luz', () => ler().poeira, (poeira) => clica({ poeira })),
    ]
  }

  function oObjeto(id) {
    const { tipo } = mesa.estado.objetos.find((o) => o.id === id)
    return [cabeca(NOMES_DOS_OBJETOS[tipo.replace(/[0-9]+$/, '')], () => 'Veio com a caverna pronta'), corpo(nota('Aqui no protótipo ele só pode sair. No programa, os objetos são os do catálogo.'), fim('Apagar', { tipo: 'objeto', id }))]
  }
  function aPoca() {
    const e = mesa.escolhido
    return [cabeca('Poça', () => 'Água ou lava ligada até aqui'), corpo(nota('Para mudar o tamanho dela, use Água.'), el('div', { className: 'ficha__fim' }, botao('Secar', () => mesa.apagar(e, { x: e.x, y: e.y }))))]
  }

  function fim(texto, coisa) {
    return el('div', { className: 'ficha__fim' }, botao(texto, () => mesa.apagar(coisa)))
  }

  // -------------------------------------------------------------- os controles

  /** Grupo de uma escolha só: Tab entra, as setas trocam. */
  function grupo(rotulo, itens, ler, muda, montar, classe) {
    const botoesDele = itens.map(([valor, nome], i) => el('button', { type: 'button', role: 'radio', 'data-nome': `${rotulo} ${i}`, onclick: () => valor !== ler() && muda(valor) }, montar(valor, nome)))
    const caixa = el('div', { className: classe, role: 'radiogroup', 'aria-label': rotulo }, botoesDele)
    caixa.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!passo) return
      e.preventDefault()
      e.stopPropagation()
      const i = (botoesDele.indexOf(document.activeElement) + passo + itens.length) % itens.length
      botoesDele[i].focus()
      muda(itens[i][0])
    })
    acertos.push(() => {
      const escolhido = itens.findIndex(([v]) => v === ler())
      botoesDele.forEach((b, i) => {
        b.setAttribute('aria-checked', String(i === escolhido))
        b.tabIndex = i === Math.max(0, escolhido) ? 0 : -1
      })
    })
    return caixa
  }

  function opcoes(rotulo, itens, ler, muda, quebra = false) {
    const caixa = grupo(rotulo, itens, ler, muda, (_, nome) => nome, `gr-seg${quebra ? ' gr-seg--quebra' : ''}`)
    for (const b of caixa.children) b.className = 'gr-seg__op'
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo), caixa)
  }

  function rochas(ler, muda) {
    const itens = Object.entries(ROCHAS).map(([id, { nome }]) => [id, nome])
    const caixa = grupo('Rocha', itens, ler, muda, (id, nome) => [el('img', { src: amostras[id], alt: '' }), nome], 'rochas')
    for (const b of caixa.children) b.className = 'rocha'
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, 'Rocha'), caixa)
  }

  /** Controle deslizante: `anda` durante o gesto, `para` ao soltar. Quem volta ao valor de antes solta sem `change`. */
  function deslizante(rotulo, props, ler, montar, anda, para, dizer) {
    const campo = el('input', { type: 'range', className: 'gr-faixa', 'aria-label': rotulo, ...props })
    campo.addEventListener('input', () => {
      campo.setAttribute('aria-valuetext', dizer(Number(campo.value)))
      anda(montar(Number(campo.value)))
    })
    campo.addEventListener('change', () => para(montar(Number(campo.value))))
    for (const soltou of ['pointerup', 'pointercancel', 'blur']) campo.addEventListener(soltou, mesa.fecharEnsaio)
    acertos.push(() => {
      if (Number(campo.value) !== ler()) campo.value = String(ler())
      campo.setAttribute('aria-valuetext', dizer(ler()))
    })
    return campo
  }

  function faixa(rotulo, menos, mais, ler, montar, anda, para) {
    const valor = el('output')
    acertos.push(() => { valor.textContent = porCento(ler()) })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo, valor), deslizante(rotulo, { min: '0', max: '1', step: '0.05' }, ler, montar, anda, para, (v) => `${porCento(v)} ${mais.toLowerCase()}`), el('p', { className: 'gr-campo__rot', 'aria-hidden': 'true' }, el('span', {}, menos), el('span', {}, mais)))
  }

  function medida(rotulo, min, max, step, dizer, ler, montar, anda, para) {
    const valor = el('output')
    acertos.push(() => { valor.textContent = dizer(ler()) })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo, valor), deslizante(rotulo, { min: String(min), max: String(max), step: String(step) }, ler, montar, anda, para, dizer))
  }

  /** Um ângulo dá a volta: a seta do teclado passa de uma ponta da faixa para a outra. */
  function emRoda(campo) {
    const faixa = campo.querySelector('input')
    faixa.addEventListener('keydown', (e) => {
      const mais = e.key === 'ArrowRight' || e.key === 'ArrowUp'
      if (!mais && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown') return
      const [fim, volta] = mais ? [faixa.max, faixa.min] : [faixa.min, faixa.max]
      if (faixa.value !== fim) return
      e.preventDefault()
      faixa.value = volta
      for (const nome of ['input', 'change']) faixa.dispatchEvent(new Event(nome))
    })
    return campo
  }

  function liga(rotulo, ajuda, ler, muda) {
    const b = el('button', { type: 'button', className: 'gr-liga', role: 'switch', onclick: () => muda(!ler()) }, el('span', { className: 'gr-liga__rot' }, rotulo), el('span', { className: 'gr-liga__trilho', 'aria-hidden': 'true' }), el('span', { className: 'gr-liga__ajuda' }, ajuda))
    acertos.push(() => b.setAttribute('aria-checked', String(ler())))
    return b
  }
}
