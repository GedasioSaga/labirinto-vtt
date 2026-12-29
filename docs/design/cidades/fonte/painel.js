/**
 * O PAINEL: a barra de cima, as ferramentas e o cartão do que está escolhido. As peças `gr-` são as do programa.
 * Cada controle chama a mesa e se acerta sozinho quando a cidade muda; o cartão só se refaz quando muda de assunto,
 * para o controle deslizante não perder a alça no meio do gesto.
 */
import { PALETAS, estaAberta, lugarDaCasa, tamanhoDaCasa } from './cidade.js'

const FERRAMENTAS = [
  ['mover', 'Mover', 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8'],
  ['bairro', 'Bairro', 'M3 20V11l4.5-4L12 11v9M12 20v-7l4.5-4L21 13v7M3 20h18M6.5 20v-4h2v4M15.5 20v-3h2v3'],
  ['rua', 'Rua', 'M8 3 4 21M16 3l4 18M12 4v3M12 10.5v3M12 17v3'],
  ['muralha', 'Muralha', 'M4 21V8h3v2h3V8h4v2h3V8h3v13zM4 14h16M9 21v-4a3 3 0 0 1 6 0v4'],
  ['apagar', 'Apagar', 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20'],
]
const DICAS = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto. Clique numa casa, numa rua ou na muralha para mexer nela.',
  bairro: 'Contorne um lugar e solte: as casas nascem de frente para as ruas. Clicar ponto a ponto também vale.',
  rua: 'Puxe uma rua. As casas do caminho desbotam e abrem espaço; o resto fica no lugar.',
  muralha: 'Puxe a muralha. Cada quina ganha torre e cada rua que cruza ganha portão.',
  apagar: 'Clique numa casa, numa rua ou na muralha. O lote da casa apagada fica vazio.',
}
const LARGURAS_DA_RUA = [[2, 'Estreita'], [3, 'Média'], [4, 'Larga']]
const CHAOS_DA_RUA = [['paralelepipedo', 'Pedra'], ['cascalho', 'Cascalho'], ['terra-batida', 'Terra'], ['lajotas', 'Laje']]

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

export function criarPainel({ mesa, verComo }) {
  const $ = (id) => document.getElementById(id)
  /** O que o cartão de agora faz para se acertar com a cidade. */
  let acertos = []
  let assunto = null

  const botoes = FERRAMENTAS.map(([id, nome, d], i) => el('button', { type: 'button', className: 'ferr', title: `${nome} (tecla ${i + 1})`, onclick: () => mesa.pegar(id) }, icone(d), nome))
  $('ferramentas').append(...botoes)
  $('desfazer').addEventListener('click', mesa.desfazer)
  $('refazer').addEventListener('click', mesa.refazer)
  $('jogadora').addEventListener('click', () => verComo($('jogadora').getAttribute('aria-checked') !== 'true'))
  mesa.escutar(acertar)
  acertar()

  return { acertar, ferramentaNumero: (n) => FERRAMENTAS[n - 1] && mesa.pegar(FERRAMENTAS[n - 1][0]), aoRiscar }

  function acertar() {
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(FERRAMENTAS[i][0] === mesa.ferramenta)))
    $('desfazer').disabled = !mesa.podeDesfazer()
    $('refazer').disabled = !mesa.podeRefazer()
    const agora = mesa.escolhido ? `${mesa.escolhido.tipo} ${mesa.escolhido.id}` : `nada ${mesa.ferramenta}`
    if (agora !== assunto) {
      assunto = agora
      acertos = []
      $('cartao').replaceChildren(...cartao())
    }
    for (const f of acertos) f()
    falar(mesa.recado ? mesa.recado.texto : DICAS[mesa.ferramenta], mesa.recado ? mesa.recado.tom : '')
  }

  function falar(texto, tom = '') {
    if ($('recado').textContent !== texto) $('recado').textContent = texto
    $('recado').dataset.tom = tom
  }

  /** Enquanto ele clica ponto a ponto, a barra de cima diz como terminar. */
  function aoRiscar(traco) {
    if (traco) falar('Clique para pôr mais uma quina. Duplo clique ou Enter termina, Backspace tira a última, Esc desiste.')
    else acertar()
  }

  // -------------------------------------------------------------- os cartões

  function cartao() {
    const e = mesa.escolhido
    if (!e) return mesa.ferramenta === 'bairro' ? bairroNovo() : mesa.ferramenta === 'rua' ? ruaNova() : mesa.ferramenta === 'muralha' ? muralhaNova() : aCidade()
    return { bairro: oBairro, rua: aRua, muralha: aMuralha, casa: aCasa }[e.tipo](e.id)
  }

  function cabeca(titulo, frase) {
    const p = el('p')
    acertos.push(() => { p.textContent = frase() })
    return el('header', { className: 'pagina__topo' }, el('h2', {}, titulo), p)
  }
  function corpo(...filhos) {
    return el('div', { className: 'pagina__corpo rola' }, ...filhos)
  }
  function quantas(n, uma, muitas) {
    return `${n.toLocaleString('pt-BR')} ${n === 1 ? uma : muitas}`
  }

  function aCidade() {
    return [
      cabeca('A cidade', () => (mesa.estado.casas.length ? `${quantas(mesa.estado.casas.length, 'casa', 'casas')} em ${quantas(mesa.estado.bairros.length, 'bairro', 'bairros')}` : 'Nenhuma casa ainda')),
      corpo(
        el('p', { className: 'gr-nota' }, 'Clique em qualquer coisa do mapa para ver o cartão dela. Dois cliques numa casa abrem e fecham o telhado.'),
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.cidadePronta }, 'Outra cidade pronta'),
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.comecarVazio }, 'Começar vazio'),
        ...encherACidade(),
      ),
    ]
  }

  /** Quantas casas e o botão que enche; enchendo, a barra do que já foi e o Parar. */
  function encherACidade() {
    const mil = (v) => v.toLocaleString('pt-BR')
    const muda = ({ casasDaObra }) => {
      mesa.casasDaObra = casasDaObra
      acertar()
    }
    const quantasCasas = medida('Quantas casas', 1000, mesa.tipo().teto, 1000, mil, () => mesa.casasDaObra, (v) => ({ casasDaObra: v }), muda, muda)
    const encher = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.encherTudo })
    const cheio = el('i')
    const barra = el('div', { className: 'obra__barra', role: 'progressbar', 'aria-label': 'Enchendo a cidade', 'aria-valuemin': '0', 'aria-valuemax': '100' }, cheio)
    const conta = el('p', { className: 'gr-campo__rot' }, 'Enchendo', el('output'))
    const parar = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: mesa.pararAObra }, 'Parar')
    const antes = el('div', { className: 'gr-campo' }, quantasCasas, encher)
    const durante = el('div', { className: 'gr-campo' }, conta, barra, parar)
    acertos.push(() => {
      const obra = mesa.obra()
      const tinhaFoco = document.activeElement === encher || document.activeElement === parar
      antes.hidden = obra !== null
      durante.hidden = obra === null
      encher.textContent = `Encher com ${mil(mesa.casasDaObra)} casas`
      if (obra) {
        const parte = Math.round(obra.parte * 100)
        barra.setAttribute('aria-valuenow', String(parte))
        cheio.style.transform = `scaleX(${obra.parte})`
        conta.lastChild.textContent = `${mil(mesa.estado.casas.length)} de ${mil(obra.casas)}`
      }
      // O botão que tinha o foco some: o que tomou o lugar dele o recebe.
      if (tinhaFoco) (obra ? parar : encher).focus()
    })
    return [antes, durante, el('p', { className: 'gr-nota' }, 'O mapa cresce para caber e os bairros nascem um a um. Um Ctrl+Z traz a cidade de antes.')]
  }

  function bairroNovo() {
    const ler = () => mesa.novo.bairro
    const muda = (m) => {
      if (m.paleta) ler().paleta = m.paleta
      else Object.assign(ler().escolhas, m)
      acertar()
    }
    return [cabeca('Bairro novo', () => 'Vale para o próximo que você contornar'), corpo(...escolhasDoBairro(ler, { anda: muda, para: muda }))]
  }

  function oBairro(id) {
    const ler = () => mesa.estado.bairros.find((b) => b.id === id)
    const casas = () => mesa.estado.casas.filter((c) => lugarDaCasa(c).bairro === id).length
    const vazios = el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.encherVazios(id) })
    acertos.push(() => {
      const n = ler().vazios.length
      vazios.disabled = !n
      vazios.textContent = n ? `Encher os vazios (${n})` : 'Nenhum lote vazio'
    })
    return [
      cabeca('Bairro', () => quantas(casas(), 'casa', 'casas')),
      corpo(
        el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.sortear(id) }, 'Sorteio novo'),
        ...escolhasDoBairro(ler, { anda: (m) => mesa.experimentar('bairro', id, m), para: (m) => mesa.firmar('bairro', id, m), clica: (m) => mesa.mudar('bairro', id, m) }),
        vazios,
        fim('Apagar o bairro', { tipo: 'bairro', id }),
      ),
    ]
  }

  function escolhasDoBairro(ler, { anda, para, clica = para }) {
    return [
      paletas(() => ler().paleta, (paleta) => clica({ paleta })),
      faixa('Distância', 'Espaçado', 'Apertado', () => ler().escolhas.aperto, (v) => ({ aperto: v }), anda, para),
      faixa('Traçado', 'Reto', 'Torto', () => ler().escolhas.torto, (v) => ({ torto: v }), anda, para),
      faixa('Tamanho das casas', 'Pequenas', 'Grandes', () => ler().escolhas.tamanho, (v) => ({ tamanho: v }), anda, para),
      liga('Becos', 'Caminhos de terra pelo meio do quarteirão', () => ler().escolhas.becos, (v) => clica({ becos: v })),
      liga('Pátio', 'Largo calçado onde sobra espaço; sem ele, vira pomar', () => ler().escolhas.patio, (v) => clica({ patio: v })),
    ]
  }

  function ruaNova() {
    const muda = (m) => {
      Object.assign(mesa.novo.rua, m)
      acertar()
    }
    return [cabeca('Rua nova', () => 'Vale para a próxima que você puxar'), corpo(...escolhasDaRua(() => mesa.novo.rua, muda))]
  }
  function aRua(id) {
    const ler = () => mesa.estado.ruas.find((r) => r.id === id)
    return [cabeca(ler().beco ? 'Beco' : 'Rua', () => `${ler().largura.toLocaleString('pt-BR')} quadrados de largura`), corpo(...escolhasDaRua(ler, (m) => mesa.mudar('rua', id, m)), fim(ler().beco ? 'Apagar o beco' : 'Apagar a rua', { tipo: 'rua', id }))]
  }
  function escolhasDaRua(ler, muda) {
    return [
      opcoes('Largura', LARGURAS_DA_RUA, () => ler().largura, (largura) => muda({ largura })),
      opcoes('Chão', CHAOS_DA_RUA, () => ler().chao, (chao) => muda({ chao })),
    ]
  }

  function muralhaNova() {
    const muda = (m) => {
      Object.assign(mesa.novo.muralha, m)
      acertar()
    }
    return [cabeca('Muralha nova', () => 'Vale para a próxima que você puxar'), corpo(...escolhasDaMuralha(() => mesa.novo.muralha, muda, muda))]
  }
  function aMuralha(id) {
    const ler = () => mesa.estado.muralhas.find((m) => m.id === id)
    return [
      cabeca('Muralha', () => (ler().fechada ? 'Dá a volta inteira' : 'Aberta nas pontas')),
      corpo(...escolhasDaMuralha(ler, (m) => mesa.experimentar('muralha', id, m), (m) => mesa.firmar('muralha', id, m)), fim('Apagar a muralha', { tipo: 'muralha', id })),
    ]
  }
  function escolhasDaMuralha(ler, anda, para) {
    return [
      medida('Largura', 1.5, 4, 0.5, (v) => `${v.toLocaleString('pt-BR')} quadrados`, () => ler().largura, (v) => ({ largura: v }), anda, para),
      medida('Torre a cada', 10, 40, 1, (v) => `${v} quadrados`, () => ler().cadaTorre, (v) => ({ cadaTorre: v }), anda, para),
      medida('Torre na quina a partir de', 10, 80, 5, (v) => `${v} graus`, () => ler().quina, (v) => ({ quina: v }), anda, para),
    ]
  }

  function aCasa(n) {
    const ler = () => mesa.estado.casas.find((c) => lugarDaCasa(c).n === n)
    const abre = el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => mesa.abrir(n, !estaAberta(ler())) })
    acertos.push(() => { abre.textContent = estaAberta(ler()) ? 'Fechar o telhado' : 'Abrir esta casa' })
    return [
      cabeca('Casa', () => tamanhoDaCasa(ler()).join(' x ') + ' quadrados'),
      corpo(
        abre,
        el('p', { className: 'gr-nota' }, 'Só você vê os cômodos. Para a jogadora ela continua fechada, igual às outras.'),
        el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.escolher({ tipo: 'bairro', id: lugarDaCasa(ler()).bairro }) }, 'Mexer no bairro dela'),
        fim('Apagar a casa', { tipo: 'casa', id: n }),
      ),
    ]
  }

  function fim(texto, coisa) {
    return el('div', { className: 'ficha__fim' }, el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: () => mesa.apagar(coisa) }, texto))
  }

  // -------------------------------------------------------------- os controles

  /** Grupo de uma escolha só: Tab entra, as setas trocam. */
  function grupo(rotulo, itens, ler, muda, montar, classe) {
    const botoesDele = itens.map(([valor, nome]) => el('button', { type: 'button', role: 'radio', onclick: () => valor !== ler() && muda(valor) }, montar(valor, nome)))
    const caixa = el('div', { className: classe, role: 'radiogroup', 'aria-label': rotulo }, botoesDele)
    caixa.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!passo) return
      e.preventDefault()
      e.stopPropagation()
      const i = (botoesDele.indexOf(document.activeElement) + passo + itens.length) % itens.length
      muda(itens[i][0])
      botoesDele[i].focus()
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

  function opcoes(rotulo, itens, ler, muda) {
    const caixa = grupo(rotulo, itens, ler, muda, (_, nome) => nome, 'gr-seg')
    for (const b of caixa.children) b.className = 'gr-seg__op'
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo), caixa)
  }

  function paletas(ler, muda) {
    const nome = el('output')
    acertos.push(() => { nome.textContent = PALETAS.find((p) => p.id === ler()).nome })
    const amostra = (id) => el('span', { className: 'paleta__cores' }, PALETAS.find((p) => p.id === id).tons.slice(0, 4).map(([, cor]) => {
      const i = el('i')
      i.style.background = cor
      return i
    }))
    const caixa = grupo('Cor dos telhados', PALETAS.map((p) => [p.id, p.nome]), ler, muda, (id) => amostra(id), 'paletas')
    ;[...caixa.children].forEach((b, i) => Object.assign(b, { className: 'paleta', title: PALETAS[i].nome, ariaLabel: PALETAS[i].nome }))
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, 'Cor dos telhados', nome), caixa)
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
    const dizer = (v) => `${Math.round(v * 100)}% ${mais.toLowerCase()}`
    return el('div', { className: 'gr-campo' }, deslizante(rotulo, { min: '0', max: '1', step: '0.05' }, ler, montar, anda, para, dizer), el('p', { className: 'gr-campo__rot', 'aria-hidden': 'true' }, el('span', {}, menos), el('span', {}, mais)))
  }

  function medida(rotulo, min, max, step, dizer, ler, montar, anda, para) {
    const valor = el('output')
    acertos.push(() => { valor.textContent = dizer(ler()) })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo, valor), deslizante(rotulo, { min: String(min), max: String(max), step: String(step) }, ler, montar, anda, para, dizer))
  }

  function liga(rotulo, ajuda, ler, muda) {
    const b = el('button', { type: 'button', className: 'gr-liga', role: 'switch', onclick: () => muda(!ler()) }, el('span', { className: 'gr-liga__rot' }, rotulo), el('span', { className: 'gr-liga__trilho', 'aria-hidden': 'true' }), el('span', { className: 'gr-liga__ajuda' }, ajuda))
    acertos.push(() => b.setAttribute('aria-checked', String(ler())))
    return b
  }
}
