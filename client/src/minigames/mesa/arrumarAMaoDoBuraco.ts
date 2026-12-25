import { caraDe, type Carta } from '../../lib/jogosDeMesa/cartas'
import { lerCartaFrancesa, NAIPES, VALORES } from '../../lib/jogosDeMesa/frances'
import { fazPapelDeOutra, passosParaBaixar, type PassoDeBaixar } from '../../lib/jogosDeMesa/jogosDoBuraco'
import type { LanceBuraco } from '../../lib/jogosDeMesa/buraco'
import { postosDoLeque, type PostoNoLeque } from './leque'

/**
 * A mão do Buraco, como conta pura: as ordens (por naipe, por sequência ou a de quem joga), o que as cartas marcadas
 * podem fazer e os lances que levam até lá. O host só aceita lance pequeno, então baixar cinco cartas vira três lances
 * em fila, cada um achado na lista que veio com o estado da hora.
 */

export interface PostoNaMao extends PostoNoLeque {
  fileira: 0 | 1
}

/** Menos que isto à vista e o número da carta se perde debaixo da vizinha. */
const CANTO_MINIMO_PX = 22
/** O que a fileira de trás mostra: o número e o naipe. */
const DEGRAU_DA_FILEIRA_PX = 40
/** Duas fileiras quase retas: com o arco inteiro, a da frente taparia o canto das pontas da de trás. */
const ARCO_DAS_FILEIRAS = 0.3

/** Uma fileira enquanto o canto de cada carta aparece; na mesa estreita com a mão cheia, duas. */
export function postosDaMao(cartas: number, largura: number, larguraDaCarta: number): PostoNaMao[] {
  const uma = postosDoLeque(cartas, largura, larguraDaCarta)
  const [primeira, segunda] = uma
  if (primeira === undefined || segunda === undefined || segunda.x - primeira.x >= CANTO_MINIMO_PX) return uma.map((p) => ({ ...p, fileira: 0 }))
  const fileira = (quantas: number, qual: 0 | 1): PostoNaMao[] =>
    postosDoLeque(quantas, largura, larguraDaCarta).map((p) => ({ x: p.x, y: p.y * ARCO_DAS_FILEIRAS + qual * DEGRAU_DA_FILEIRA_PX, giro: p.giro * ARCO_DAS_FILEIRAS, fileira: qual }))
  const atras = Math.ceil(cartas / 2)
  return [...fileira(atras, 0), ...fileira(cartas - atras, 1)]
}

/** Antes de qual carta da mão entra o que foi largado no ponto (`x`, `y`) dela. */
export function ondeEntraNaMao(postos: readonly PostoNaMao[], x: number, y: number, larguraDaCarta: number): number {
  const qual = postos.some((p) => p.fileira === 1) && y >= DEGRAU_DA_FILEIRA_PX ? 1 : 0
  const onde = postos.findIndex((p) => p.fileira === qual && x < p.x + larguraDaCarta / 3)
  if (onde >= 0) return onde
  return postos.filter((p) => p.fileira <= qual).length
}

export type OrdemDaMao = 'naipe' | 'sequencia' | 'minha'

const pesoDoNaipe = (carta: Carta): number => {
  const { naipe } = lerCartaFrancesa(carta)
  return naipe === null ? NAIPES.length : NAIPES.indexOf(naipe)
}
const pesoDoValor = (carta: Carta): number => {
  const { valor } = lerCartaFrancesa(carta)
  return valor === null ? VALORES.length : VALORES.indexOf(valor)
}
const porNaipe = (a: Carta, b: Carta): number => pesoDoNaipe(a) - pesoDoNaipe(b) || pesoDoValor(a) - pesoDoValor(b) || a.localeCompare(b)

/** As seguidas do mesmo naipe juntas, a mais comprida primeiro; depois as soltas, por valor; o 2 e o curinga no fim. */
function porSequencia(mao: readonly Carta[]): Carta[] {
  const curingas = mao.filter(fazPapelDeOutra).sort(porNaipe)
  let sobram = mao.filter((c) => !fazPapelDeOutra(c)).sort(porNaipe)
  const corridas: Carta[][] = []
  while (sobram.length > 0) {
    let melhor: Carta[] = []
    for (const primeira of sobram) {
      const corrida = [primeira]
      let valor = pesoDoValor(primeira)
      for (;;) {
        // Depois do rei vem o ás.
        const proxima = sobram.find((c) => pesoDoNaipe(c) === pesoDoNaipe(primeira) && pesoDoValor(c) === (valor + 1) % VALORES.length && !corrida.includes(c))
        if (proxima === undefined || valor === VALORES.length) break
        corrida.push(proxima)
        valor = pesoDoValor(proxima) === 0 ? VALORES.length : valor + 1
      }
      if (corrida.length > melhor.length) melhor = corrida
    }
    if (melhor.length < 2) break
    corridas.push(melhor)
    const usadas = melhor
    sobram = sobram.filter((c) => !usadas.includes(c))
  }
  return [...corridas.flat(), ...sobram.sort((a, b) => pesoDoValor(a) - pesoDoValor(b) || pesoDoNaipe(a) - pesoDoNaipe(b)), ...curingas]
}

/** A mão na ordem escolhida. Na ordem dela, a carta nova entra no fim. */
export function maoNaOrdem(mao: readonly Carta[], ordem: OrdemDaMao, minha: readonly Carta[]): Carta[] {
  if (ordem === 'naipe') return [...mao].sort(porNaipe)
  if (ordem === 'sequencia') return porSequencia(mao)
  const seguem = minha.filter((c) => mao.includes(c))
  return [...seguem, ...mao.filter((c) => !seguem.includes(c))]
}

/** As cartas levadas saem de onde estavam e entram antes da posição `onde` da mão. */
export function moverNaMao(mao: readonly Carta[], levadas: readonly Carta[], onde: number): Carta[] {
  const antes = mao.slice(0, onde).filter((c) => !levadas.includes(c))
  const depois = mao.slice(onde).filter((c) => !levadas.includes(c))
  return [...antes, ...mao.filter((c) => levadas.includes(c)), ...depois]
}

/** Um lance que ainda vai sair, pela cara da carta: a lista do host traz uma cópia de cada, e tanto faz qual. */
export type LanceNaFila = { tipo: 'baixar'; caras: string } | { tipo: 'completar'; jogo: number; cara: string }

const caras = (cartas: readonly Carta[]): string => cartas.map(caraDe).sort().join(' ')

/** Os lances que levam as marcadas ao jogo `onde` da dupla (ou a um novo, `null`); `null` = elas não cabem. */
export function lancesParaBaixar(marcadas: readonly Carta[], jogos: readonly (readonly Carta[])[], onde: number | null, comTrinca: boolean): LanceNaFila[] | null {
  const mesa = onde === null ? [] : jogos[onde]
  if (mesa === undefined) return null
  const passos = passosParaBaixar(marcadas, mesa, comTrinca)
  if (passos === null) return null
  const jogo = onde ?? jogos.length
  return passos.map((p: PassoDeBaixar): LanceNaFila => (p.tipo === 'baixar' ? { tipo: 'baixar', caras: caras(p.cartas) } : { tipo: 'completar', jogo, cara: caraDe(p.carta) }))
}

/** Onde o lance da fila está na lista deste estado; `-1` = não vale mais. */
export function acharNaLista(lances: readonly LanceBuraco[], passo: LanceNaFila): number {
  return lances.findIndex((l) =>
    passo.tipo === 'baixar' ? l.tipo === 'baixar' && caras(l.cartas) === passo.caras : l.tipo === 'completar' && l.jogo === passo.jogo && caraDe(l.carta) === passo.cara,
  )
}
