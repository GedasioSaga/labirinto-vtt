/** AS OBRAS GRANDES no cartão "A cidade": o nível da água, e cada obra com a chave dela e as escolhas embaixo. */
import { FEITIOS_DO_NIVEL, nomeDoNivel } from './nivelDaAgua.js'
import { COM_GRANDES, COM_NIVEL, GRANDES } from './obrasGrandes.js'
import { ESCOLHAS_DAS_ARMAS, armasDaMuralha, armasPostas } from './armas.js'

const DAS_ARMAS_DE_FABRICA = Object.fromEntries(ESCOLHAS_DAS_ARMAS.map((i) => [i.id, i.fabrica]))

const AJUDA = {
  barragem: "Um muro de través no rio, com o lago cheio atrás e o rio baixo na frente",
  porto: "Dois molhes com torre na ponta e a corrente que sobe entre elas",
  bacia: "Uma bacia de cais na cidade, com porta de água na muralha",
  cidadela: "Um morro em degraus com o castelo em cima e a avenida até ele",
  canais: "Seguem as ruas maiores, com ponte em cada cruzamento",
  defesa: "Lisa, em dentes ou em estrela, com vala e barranco",
  mangue: "Braços de água tortos no meio das árvores, fora da cidade",
  vilas: "Casas em volta de um largo, na beira das estradas",
}

export function criarPainelDasGrandes({ mesa, aoAcertar, el, cabeca, corpo, opcoes, medida, liga, fim, bloco }) {
  const quais = () => (mesa.estado.grandes ? mesa.estado.grandes.quais : {})
  return { naCidade, nasMuralhas, naMuralha, oCartao }

  function naCidade() {
    const { id } = mesa.tipo()
    return [...(COM_NIVEL.includes(id) ? [oNivel()] : []), ...(COM_GRANDES.includes(id) ? [asObras(), ...Object.keys(GRANDES).map(aObra)] : [])]
  }

  /** A régua e os quatro nomes dela: o botão leva direto, a alça para no meio do caminho. */
  function oNivel() {
    const ler = () => mesa.estado.nivel || 0
    const muda = (nivel) => ({ nivel })
    const doNome = () => {
      const perto = FEITIOS_DO_NIVEL.find(([v]) => Math.abs(v - ler()) < 0.02)
      return perto ? perto[0] : null
    }
    return el('section', { className: 'bloco', 'aria-label': 'Nível da água' },
      el('h3', { className: 'bloco__nome' }, 'Nível da água'),
      opcoes('Até onde ela vai', FEITIOS_DO_NIVEL, doNome, (v) => mesa.mudar('cidade', 0, muda(v))),
      medida('Régua', -1, 1, 0.05, nomeDoNivel, ler, muda, (m) => mesa.experimentar('cidade', 0, m), (m) => mesa.firmar('cidade', 0, m)),
      el('p', { className: 'gr-nota' }, 'Seca mostra o leito; inundada deixa só telhados e morros de fora.'))
  }

  function asObras() {
    return el('section', { className: 'bloco', 'aria-label': 'Obras grandes' },
      el('h3', { className: 'bloco__nome' }, 'Obras grandes'),
      el('p', { className: 'gr-nota' }, 'Ligue uma e ela acha o lugar. Clique nela no mapa para mudar só ela.'))
  }

  function aObra(id) {
    const { nome } = GRANDES[id]
    const chave = liga(nome, AJUDA[id], () => Boolean(quais()[id]), (ligada) => mesa.mudar('cidade', 0, { grandes: { [id]: { ligada } } }))
    return asEscolhas(id, [chave])
  }

  /** Sem título próprio: na cidade a chave já diz o nome, e no cartão da obra é o cabeçalho. */
  function asEscolhas(id, antes) {
    const muda = (v) => ({ grandes: { [id]: v } })
    return bloco({
      id: `grande-${id}`, nome: GRANDES[id].nome, titulo: false, itens: GRANDES[id].escolhas, antes, vale: () => Boolean(quais()[id]),
      gestos: (item) => {
        const valor = (v) => muda({ [item.id]: v })
        return {
          ler: () => (quais()[id] || {})[item.id] ?? item.fabrica,
          clicar: (v) => mesa.mudar('cidade', 0, valor(v)),
          anda: (v) => mesa.experimentar('cidade', 0, valor(v)),
          para: (v) => mesa.firmar('cidade', 0, valor(v)),
        }
      },
      mudou: () => Object.keys(quais()[id] || {}).length > 0,
      deFabrica: () => mesa.mudar('cidade', 0, muda(Object.fromEntries(GRANDES[id].escolhas.map((i) => [i.id, i.fabrica])))),
      meio: id === 'barragem' ? [romper()] : [],
    })
  }

  /** O que vale para todas as muralhas da cidade. */
  function nasMuralhas() {
    if (!COM_GRANDES.includes(mesa.tipo().id)) return []
    const nota = el('p', { className: 'gr-nota' })
    aoAcertar(() => { nota.textContent = mesa.estado.muralhas.length ? 'Vale para todas. Para mexer numa só, clique nela no mapa.' : 'Esta cidade não tem muralha: puxe uma com a ferramenta Muralha.' })
    return [bloco({
      id: 'armas', nome: 'Em cima das muralhas', itens: ESCOLHAS_DAS_ARMAS, antes: [nota], vale: () => mesa.estado.muralhas.length > 0,
      gestos: gestosDasArmas((id) => (mesa.estado.armas || {})[id], (v, como) => mesa[como]('cidade', 0, { armas: v })),
      mudou: () => Boolean(mesa.estado.armas),
      deFabrica: () => mesa.mudar('cidade', 0, { armas: DAS_ARMAS_DE_FABRICA }),
    })]
  }

  /** O que é só desta muralha, com a chave que faz o clique no mapa pôr e tirar. */
  function naMuralha(id) {
    if (!COM_GRANDES.includes(mesa.tipo().id)) return []
    const dela = () => mesa.estado.muralhas.find((m) => m.id === id) || {}
    const clicando = liga('Pôr e tirar com o clique', 'Cada clique no muro põe ou tira uma arma', () => Boolean(mesa.armando), (v) => {
      mesa.armando = v
      mesa.dizer(v ? 'Clique em cima da muralha: onde há arma ela sai, onde não há ela entra.' : 'O clique voltou a escolher.')
    })
    const conta = el('p', { className: 'gr-nota' })
    aoAcertar(() => {
      const n = dela().p ? armasPostas(mesa.estado, dela()).length : 0
      conta.textContent = n ? `${n} ${n === 1 ? 'arma' : 'armas'} nesta muralha, viradas para ${armasDaMuralha(mesa.estado, dela()).dentro ? 'dentro' : 'fora'}.` : 'Nada em cima dela ainda.'
    })
    return [bloco({
      id: 'armas-da-muralha', nome: 'Em cima dela', itens: ESCOLHAS_DAS_ARMAS, antes: [conta], meio: [clicando],
      gestos: gestosDasArmas((qual) => (dela().p ? armasDaMuralha(mesa.estado, dela())[qual] : undefined), (v, como) => mesa[como]('muralha', id, { armas: v })),
      mudou: () => Boolean(dela().armas),
      deFabrica: () => mesa.mudar('muralha', id, { armas: null }),
    })]
  }
  function gestosDasArmas(valor, manda) {
    return (item) => ({
      ler: () => valor(item.id) ?? item.fabrica,
      clicar: (v) => manda({ [item.id]: v }, 'mudar'),
      anda: (v) => manda({ [item.id]: v }, 'experimentar'),
      para: (v) => manda({ [item.id]: v }, 'firmar'),
    })
  }

  function romper() {
    const botao = el('button', { type: 'button', className: 'gr-bt gr-bt--primario gr-bt--largo', onclick: () => {
      if (quais().barragem.rota) mesa.mudar('cidade', 0, { grandes: { barragem: {} } })
      else mesa.mudar('cidade', 0, { romper: true })
    } })
    aoAcertar(() => { botao.textContent = quais().barragem && quais().barragem.rota ? 'Levantar a barragem de novo' : 'Romper a barragem' })
    return botao
  }

  /** O cartão da obra que ele clicou no mapa. */
  function oCartao(id) {
    return [cabeca(GRANDES[id].nome, () => AJUDA[id]), corpo(asEscolhas(id, []), fim(`Tirar: ${GRANDES[id].nome.toLowerCase()}`, { tipo: 'grande', id }))]
  }
}
