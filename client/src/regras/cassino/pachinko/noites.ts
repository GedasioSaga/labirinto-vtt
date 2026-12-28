/**
 * AS NOITES NO PACHINKO, que o painel do mestre diz ao lado do nível. Aqui a mão conta: quem acha a força boa e a segura ganha mais.
 * Por isso jogam três robôs que erram como gente, com semente fixa, e a noite se joga pela tabela de fluxo, sem mover bola nenhuma.
 * Só do mestre, como `casa.ts`.
 */
import { criarSorteio, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { NivelDoCassino } from '../niveis'
import { GIROS_DA_NOITE } from '../noites'
import { CHANCE_DO_NIVEL, CHANCE_DO_QUASE, fluxoDaForca, type FluxoDaForca } from './casa'
import { PASSOS_POR_SEGUNDO } from './fisica'
import { ABERTO, aberturasDaFesta, ABRE_EM, BOLAS_POR_ABERTURA, BOLAS_POR_APOSTA, FORCA_MAXIMA, PARADAS, A_VISTA, REABRE_EM, RESERVAS_MAX, SUSPENSE, type RegrasDoPachinko } from './maquina'

export const MAOS = ['boa', 'media', 'ruim'] as const
export type Mao = (typeof MAOS)[number]

interface JeitoDaMao {
  /** Até quanto erra a força boa, para um lado ou para o outro. */
  erra: number
  /** Quanto a mão treme de uma bola para a outra. */
  treme: number
  /** Para de lançar com os giros guardados cheios. */
  espera: boolean
}
const JEITO: Readonly<Record<Mao, JeitoDaMao>> = {
  boa: { erra: 5, treme: 4, espera: true },
  media: { erra: 25, treme: 5, espera: false },
  ruim: { erra: 60, treme: 12, espera: false },
}
/** Ninguém vê e reage antes disto; e cada um demora um pouco mais, ao acaso. */
const REACAO_S = 0.25
const ERRO_DA_REACAO_S = 0.2

export interface NoiteNoPachinko {
  nivel: NivelDoCassino
  regras: RegrasDoPachinko
  fluxo: readonly FluxoDaForca[]
  mao: Mao
  /** A aposta e as fichas com que ela chega. */
  valor: number
  fichas: number
}

export interface MedidaDasNoites {
  /** De cada 100 fichas em bolas, quantas voltam. */
  devolve: number
  /** De cada 100 noites, quantas acabam com mais fichas do que ela trouxe. */
  lucro: number
  /** De cada 100 bolas, quantas entram na boca do meio. */
  meio: number
  /** Quantas bolas na boca do meio para um 777. */
  umEm: number
}

/** A força que mais rende, sem contar com a festa: a boca do meio dá as fichas e os giros. */
export function forcaBoa(fluxo: readonly FluxoDaForca[]): number {
  let [melhor, quanto] = [0, -1]
  for (let forca = 0; forca <= FORCA_MAXIMA; forca++) {
    const { meio } = fluxoDaForca(fluxo, forca)
    if (meio > quanto) [melhor, quanto] = [forca, meio]
  }
  return melhor
}

const segundos = (passos: number): number => passos / PASSOS_POR_SEGUNDO
const GIRO_S = segundos(PARADAS[2] + A_VISTA)
/** Semente fixa: a mesma escolha dá sempre o mesmo número. */
const SEMENTE = 27_12

interface Contagem {
  bolas: number
  pagas: number
  meio: number
  grandes: number
  noLucro: number
  noites: number
}

/** Uma noite inteira, bola por bola, no relógio da máquina. A festa que começou acaba, mesmo depois da última aposta. */
function umaNoite({ nivel, regras, fluxo, mao, valor, fichas }: NoiteNoPachinko, boa: number, sorteio: Sorteio, conta: Contagem): void {
  const { erra, treme, espera } = JEITO[mao]
  const chance = CHANCE_DO_NIVEL[nivel]
  const ritmo = regras.ritmo / 100
  const mira = Math.min(FORCA_MAXIMA, Math.max(0, boa + (sorteio() * 2 - 1) * erra))
  const trouxe = fichas * BOLAS_POR_APOSTA
  let [quintos, lancadas, reservas, giroAcaba, agora] = [trouxe, 0, 0, -1, 0]
  /** Desde quando ela já pode saber que os giros guardados encheram. */
  let cheioDesde = Infinity
  let festa: { faltam: number; entraram: number; abre: number } | null = null
  let resultado: 'nada' | 'grande' | 'curta' = 'nada'
  for (;;) {
    agora += ritmo
    if (giroAcaba >= 0 && agora >= giroAcaba) {
      giroAcaba = -1
      if (resultado !== 'nada') festa = { faltam: aberturasDaFesta(resultado, regras.aberturas), entraram: 0, abre: agora + segundos(ABRE_EM) }
    }
    if (giroAcaba < 0 && festa === null && reservas > 0) {
      reservas--
      cheioDesde = Infinity
      const sorte = sorteio()
      resultado = sorte < chance.grande ? 'grande' : sorte < chance.grande + chance.curta ? 'curta' : 'nada'
      if (resultado === 'grande') conta.grandes++
      giroAcaba = agora + GIRO_S + (resultado !== 'nada' || sorteio() < CHANCE_DO_QUASE ? segundos(SUSPENSE) : 0)
    }
    if (festa !== null && (festa.entraram >= BOLAS_POR_ABERTURA || agora >= festa.abre + segundos(ABERTO))) festa = festa.faltam === 1 ? null : { faltam: festa.faltam - 1, entraram: 0, abre: agora + segundos(REABRE_EM) }
    const parada = reservas === 0 && giroAcaba < 0 && festa === null
    const semBola = quintos < valor || (lancadas >= GIROS_DA_NOITE * BOLAS_POR_APOSTA && festa === null)
    if (semBola && parada) break
    if (semBola || (espera && festa === null && agora >= cheioDesde)) continue
    quintos -= valor
    lancadas++
    conta.bolas++
    const cai = fluxoDaForca(fluxo, mira + (sorteio() * 2 - 1) * treme)
    const onde = sorteio() * 100
    let ganhou = 0
    if (onde < cai.meio) {
      ganhou = regras.meio
      conta.meio++
      if (reservas < RESERVAS_MAX) reservas++
      if (reservas === RESERVAS_MAX && cheioDesde === Infinity) cheioDesde = agora + REACAO_S + sorteio() * ERRO_DA_REACAO_S
    } else if (onde < cai.meio + cai.lados) ganhou = regras.lados
    else if (festa !== null && agora >= festa.abre && onde < cai.meio + cai.lados + cai.portao) {
      ganhou = regras.portao
      festa.entraram++
    }
    quintos += ganhou * valor
    conta.pagas += ganhou
  }
  conta.noites++
  if (quintos > trouxe) conta.noLucro++
}

/** Joga aos poucos, para caber nas folgas da tela: cada chamada joga mais `quantas` noites. */
export function jogarNoitesNoPachinko(noite: NoiteNoPachinko): (quantas: number) => MedidaDasNoites {
  const sorteio = criarSorteio(SEMENTE)
  const boa = forcaBoa(noite.fluxo)
  const conta: Contagem = { bolas: 0, pagas: 0, meio: 0, grandes: 0, noLucro: 0, noites: 0 }
  return (quantas) => {
    for (let jogadas = 0; jogadas < quantas; jogadas++) umaNoite(noite, boa, sorteio, conta)
    const { bolas, pagas, meio, grandes, noLucro, noites } = conta
    return { devolve: bolas === 0 ? 0 : (pagas / bolas) * 100, lucro: (noLucro / noites) * 100, meio: bolas === 0 ? 0 : (meio / bolas) * 100, umEm: grandes === 0 ? Infinity : meio / grandes }
  }
}
