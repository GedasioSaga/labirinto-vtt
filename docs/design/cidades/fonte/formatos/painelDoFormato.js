/**
 * O FORMATO DA CIDADE no cartão "A cidade": os desenhos para escolher, o quadro dos bairros em cima da cidade em miniatura,
 * as cidades prontas de cada formato e o Sortear tudo.
 */
import { paletasDoEstado } from '../cidade.js'
import { sorteioDe } from './sorteio.js'
import { desenhoDoFormato, miniaturaDaCidade } from './desenhos.js'
import { TRACADOS_DO_BAIRRO, caraDoBairro, caraEmTexto, lerCara } from './manchas.js'
import { prontasComObras } from '../grandes/prontasDasGrandes.js'
import { prontasDoTipo } from './prontas.js'
import { sortearTudo } from './sortearTudo.js'

const MAIOR_SORTEIO = 999

export function criarPainelDoFormato({ chaoDoBairro, mesa, acertar, aoAcertar, el, grupo, opcoes, faixa }) {
  /** O bairro que está na mão no quadro: trocar de cartão não solta. */
  let naMao = 0
  let sorteios = 0
  return { formatos, quadroDosBairros, asProntas, comObras, sortear }

  function formatos(item, { ler, clicar }) {
    const nome = el('output')
    const caixa = grupo(item.nome, item.itens, ler, clicar, (id) => desenhoDoFormato(id), 'formatos')
    caixa.dataset.tipo = mesa.tipo().id
    ;[...caixa.children].forEach((b, i) => {
      b.className = 'formato'
      b.append(el('span', {}, item.itens[i][1]))
    })
    aoAcertar(() => { nome.textContent = item.itens.find(([v]) => v === ler())?.[1] ?? '' })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, item.nome, nome), caixa)
  }

  function sortear() {
    const tudo = () => {
      sorteios += 1
      const { id } = mesa.tipo()
      mesa.montarConjunto(id, sortearTudo(id, mesa.estado.semente + sorteios * 7919), 'Tudo sorteado: cada escolha está nos controles. Ctrl+Z traz a cidade de antes.')
    }
    return el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: tudo }, 'Sortear tudo')
  }

  function asProntas() {
    const { id: tipo } = mesa.tipo()
    return fileira(tipo, 'Cidades prontas', prontasDoTipo(tipo).map((p) => ({ ...p, desenho: p.formato })))
  }
  function comObras() {
    const { id: tipo } = mesa.tipo()
    return fileira(tipo, 'Cidades com obras grandes', prontasComObras(tipo))
  }
  function fileira(tipo, titulo, prontas) {
    if (!prontas.length) return []
    const botoes = prontas.map(({ nome, desenho, gosto }) => el('button', { type: 'button', className: 'pronta', onclick: () => mesa.montarConjunto(tipo, gosto, `${nome}, com as escolhas dela nos controles. Ctrl+Z traz a cidade de antes.`) }, desenhoDoFormato(desenho), el('span', {}, nome)))
    const lista = el('div', { className: 'prontas' }, botoes)
    lista.dataset.tipo = tipo
    return [el('section', { className: 'bloco', 'aria-label': titulo }, el('h3', { className: 'bloco__nome' }, titulo), lista)]
  }

  /** A cidade em miniatura com um número em cada bairro, e a cara do que está na mão. */
  function quadroDosBairros() {
    const mapa = el('div', { className: 'miniatura', role: 'group', 'aria-label': 'Escolha um bairro' })
    const titulo = el('p', { className: 'gr-campo__rot' }, el('span'), el('button', { type: 'button', className: 'bloco__voltar', onclick: () => mudar(null) }, 'Voltar ao sorteio'))
    const daqui = paletasDoEstado(mesa.estado)
    // No império cada paleta é a de uma classe: quem mora ali diz a cor do telhado e o jeito das casas.
    const deClasse = Boolean(daqui[0].classe)
    const naCara = (p) => p.classe || p.id
    const tom = (id) => (daqui.find((p) => p.id === id) || daqui[0]).tons[1][1]
    const chave = () => `b${naMao + 1}`
    const pedida = () => lerCara(mesa.estado.jeito?.[chave()])
    const cara = () => caraDoBairro(naMao, mesa.estado.jeito || {}, sorteioDe(mesa.estado.semente).h)
    const jeitoCom = (muda) => ({ jeito: { [chave()]: muda ? caraEmTexto({ ...pedida(), ...muda }) : undefined } })
    const mudar = (muda) => {
      mesa.dizer('Montando a cidade...')
      mesa.mudar('cidade', 0, jeitoCom(muda))
    }
    const cores = grupo(deClasse ? 'Quem mora neste bairro' : 'Cor dos telhados deste bairro', daqui.map((p) => [naCara(p), p.nome]), () => naCara(daqui.find((p) => p.id === mesa.estado.manchas?.[naMao]?.[2]) || daqui[0]), (cor) => mudar({ cor }), (cor) => {
      const i = el('i')
      i.style.background = tom(daqui.find((p) => naCara(p) === cor).id)
      return i
    }, 'cores cores--cinco')
    ;[...cores.children].forEach((b, i) => Object.assign(b, { className: 'cor', title: daqui[i].nome, ariaLabel: daqui[i].nome }))
    const aperto = faixa('Distância entre as casas deste bairro', 'Espaçado', 'Apertado', () => cara().aperto, (v) => jeitoCom({ aperto: Math.round(v * 100) }), () => {}, (m) => mesa.mudar('cidade', 0, m))
    const traca = opcoes('Ruas deste bairro', TRACADOS_DO_BAIRRO, () => cara().traca, (v) => mudar({ traca: v }))
    /** Os bairros do mapa que ficam neste pedaço do quadro: os que têm o número dele mais perto. */
    const doPedaco = () => {
      const { manchas = [], bairros } = mesa.estado
      return bairros.filter((b) => {
        const [x, y] = [0, 1].map((k) => b.contorno.reduce((s, p) => s + p[k], 0) / b.contorno.length)
        const longe = manchas.map(([mx, my]) => (mx - x) ** 2 + (my - y) ** 2)
        return longe.indexOf(Math.min(...longe)) === naMao
      }).map((b) => b.id)
    }
    const ficha = el('div', { className: 'bloco__resto' }, titulo, cores, aperto, traca, chaoDoBairro(doPedaco))
    const nota = el('p', { className: 'gr-nota' }, 'Toque em Sortear as caras, ou mude quantos bairros são, para cada um ganhar a cor, a distância e as ruas dele.')
    const outras = () => {
      mesa.dizer('Montando a cidade...')
      mesa.mudar('cidade', 0, { jeito: { caras: (((mesa.estado.jeito?.caras || 0) * 7 + 13) % MAIOR_SORTEIO) + 1 } })
    }
    let mostrado = null
    aoAcertar(() => {
      const { manchas } = mesa.estado
      for (const e of [mapa, ficha]) e.hidden = !manchas
      nota.hidden = Boolean(manchas)
      if (!manchas) return
      naMao = Math.min(naMao, manchas.length - 1)
      if (mostrado !== mesa.estado) {
        mostrado = mesa.estado
        const tinhaFoco = mapa.contains(document.activeElement)
        mapa.replaceChildren(miniaturaDaCidade(mesa.estado, tom), ...manchas.map(numero))
        if (tinhaFoco) mapa.querySelectorAll('button')[naMao]?.focus()
      }
      mapa.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === naMao)))
      titulo.firstChild.textContent = `Bairro ${naMao + 1}`
      titulo.lastChild.disabled = !mesa.estado.jeito?.[chave()]
    })
    return [mapa, ficha, nota, el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: outras }, 'Sortear as caras')]

    function numero([x, y], k) {
      const b = el('button', { type: 'button', className: 'miniatura__numero', 'aria-label': `Bairro ${k + 1}`, onclick: () => {
        naMao = k
        acertar()
      } }, String(k + 1))
      b.style.left = `${(x / mesa.estado.largura) * 100}%`
      b.style.top = `${(y / mesa.estado.altura) * 100}%`
      return b
    }
  }
}
