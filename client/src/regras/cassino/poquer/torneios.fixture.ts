/**
 * Torneios de mentira para medir os robôs do pôquer: cinco deles contra um jogador-modelo, sem tela, sem rede e sem
 * espera. Os modelos jogam como gente: poucas contas, manias e um lance trocado de vez em quando.
 */

import { sortearLugar, sorteioDaSemente } from '../../../lib/jogosDeMesa/cartas.ts'
import { atalhosDoAumento, type LancePoquer } from './estado.ts'
import { NOMES_DOS_ROBOS_DO_POQUER } from './jeitos.ts'
import { categoriaDoValor, NOMES_DAS_MAOS, numeroDaCarta, valorDosNumeros } from './maos.ts'
import { poquer } from './partida.ts'
import { fatiaParaJogar } from './preFlop.ts'
import { roboDoPoquer } from './robo.ts'
import type { VisaoPoquer } from './visao.ts'

export type Jogador = (visao: VisaoPoquer, lances: readonly LancePoquer[], acaso: () => number) => number

export function acasoDe(semente: number): () => number {
  let sorteio = sorteioDaSemente(semente)
  return () => {
    const feito = sortearLugar(1_000_000, sorteio)
    sorteio = feito.sorteio
    return feito.lugar / 1_000_000
  }
}

const onde = (lances: readonly LancePoquer[], tipo: LancePoquer['tipo']): number => lances.findIndex((l) => l.tipo === tipo)
/** Passar, se der; senão pagar. */
const seguir = (lances: readonly LancePoquer[]): number => Math.max(0, onde(lances, 'passar') >= 0 ? onde(lances, 'passar') : onde(lances, 'pagar'))
/** Passar, se der; senão largar. */
const largar = (lances: readonly LancePoquer[]): number => Math.max(0, onde(lances, 'passar') >= 0 ? onde(lances, 'passar') : onde(lances, 'desistir'))
function aumentarPara(lances: readonly LancePoquer[], para: number): number {
  const i = lances.findIndex((l) => l.tipo === 'aumentar' && l.para >= para)
  if (i >= 0) return i
  return lances.at(-1)?.tipo === 'aumentar' ? lances.length - 1 : seguir(lances)
}

/** O que a mão dele tem a mais que a mesa: 0 = nada, 1 = um par, 2 = dois pares, e daí para cima. */
function fezNaMesa(v: VisaoPoquer): number {
  const minha = NOMES_DAS_MAOS.findIndex((nome) => nome === v.minhaForca?.nome)
  return minha - categoriaDoValor(valorDosNumeros(v.mesa.map(numeroDaCarta), v.mesa.length))
}

interface Costume {
  entra: number
  aumenta: number
  erro: number
  /** Até que fração do pote ele paga com um par. */
  comUmPar: number
  /** E sem nada, para ver se vem. */
  semNada: number
}

const deCostume = ({ entra, aumenta, erro, comUmPar, semNada }: Costume): Jogador => (v, lances, acaso) => {
  if (v.meuLugar === null) return 0
  const eu = v.jogadores[v.meuLugar]
  const pagar = lances.find((l) => l.tipo === 'pagar')
  const preco = pagar?.tipo === 'pagar' ? pagar.valor : 0
  // O lance trocado não é jogar a pilha fora sem olhar: é seguir ou largar na hora errada.
  if (acaso() < erro) return acaso() < 0.5 ? seguir(lances) : largar(lances)
  const atalhos = atalhosDoAumento({ aposta: v.aposta, minimo: v.minimo, pote: v.pote, naRua: eu.naRua, fichas: eu.fichas })
  if (v.mesa.length === 0) {
    const [a, b] = v.minhaMao.map(numeroDaCarta)
    const fatia = fatiaParaJogar(a, b)
    const curto = eu.fichas < v.cegas.maior * 8
    if (fatia <= aumenta) return aumentarPara(lances, curto ? atalhos.tudo : v.aposta * 3)
    if (fatia <= entra) return preco > eu.fichas * 0.3 && fatia > aumenta * 2 ? largar(lances) : seguir(lances)
    return largar(lances)
  }
  const fez = fezNaMesa(v)
  if (fez >= 2) return aumentarPara(lances, fez >= 3 ? atalhos.pote : atalhos.meioPote)
  if (fez === 1) return preco === 0 && acaso() < 0.4 ? aumentarPara(lances, atalhos.meioPote) : preco <= v.pote * comUmPar ? seguir(lances) : largar(lances)
  return preco <= v.pote * semNada ? seguir(lances) : largar(lances)
}

/** Entra em 35% das mãos, paga demais e erra uma em dez. */
export const comum: Jogador = deCostume({ entra: 0.35, aumenta: 0.08, erro: 0.1, comUmPar: 0.75, semNada: 0.2 })
/** Paga quase tudo, para ver. */
export const iniciante: Jogador = deCostume({ entra: 0.8, aumenta: 0.03, erro: 0.1, comUmPar: 2, semNada: 0.6 })
export const sempreTudo: Jogador = (_v, lances) => aumentarPara(lances, Number.POSITIVE_INFINITY)

export interface FimDoTorneio {
  /** A colocação do lugar 0, o do modelo. */
  colocacao: number
  maos: number
  /** Quantas vezes o modelo teve de escolher. */
  escolhas: number
}

/** Um torneio de seis: `modelo` no lugar 0 (ausente = mais um robô) e cinco robôs do nível pedido. */
export function torneio(semente: number, nivel: number, modelo?: Jogador, depoisDoRobo?: (visao: VisaoPoquer, lances: readonly LancePoquer[], ms: number) => void): FimDoTorneio {
  const acaso = acasoDe(semente * 7919 + 13)
  // Os apelidos rodam entre os torneios, para nenhuma mania ficar sempre à esquerda do modelo.
  const nomes = Array.from({ length: 6 }, (_, i) => NOMES_DOS_ROBOS_DO_POQUER[(semente + i) % NOMES_DOS_ROBOS_DO_POQUER.length])
  let e = poquer.comecar(6, semente, { nivel })
  let escolhas = 0
  for (let passo = 0; poquer.vez(e) !== null; passo += 1) {
    if (passo > 200_000) throw new Error(`o torneio ${semente} não anda`)
    if (e.fase !== 'apostando') {
      e = poquer.relogio?.acabou(e) ?? e
      continue
    }
    const lugar = e.vezDe
    const lances = poquer.lancesValidos(e, lugar)
    const visao = poquer.visaoDoLugar(e, lugar)
    let qual: number
    if (lugar === 0 && modelo !== undefined) {
      escolhas += 1
      qual = modelo(visao, lances, acaso)
    } else {
      const antes = performance.now()
      qual = roboDoPoquer.escolher(visao, lances, acaso, nomes[lugar])
      depoisDoRobo?.(visao, lances, performance.now() - antes)
    }
    const resposta = poquer.jogar(e, lugar, lances[qual])
    if (!resposta.ok) throw new Error(resposta.motivo)
    e = resposta.estado
    // Caiu o modelo, o resto não muda a conta.
    const colocacao = e.jogadores[0].colocacao
    if (modelo !== undefined && colocacao !== null) return { colocacao, maos: e.mao, escolhas }
  }
  return { colocacao: e.jogadores[0].colocacao ?? 6, maos: e.mao, escolhas }
}
