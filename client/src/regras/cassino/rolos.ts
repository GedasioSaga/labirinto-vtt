/**
 * OS ROLOS DO CASSINO, no que é só do mestre: o peso de cada símbolo em cada rolo por nível, o sorteio de uma puxada e a
 * vantagem da casa. A página do jogador nunca importa este arquivo, e nada daqui vai no fio (`net/protocoloDoCassino.ts`).
 *
 * HONESTO: cada rolo é uma fita, e o sorteio escolhe onde ela para, com a mesma chance para toda parada. O vidro mostra os
 * três vizinhos da fita. O quase-prêmio, então, só aparece quando a fita parou mesmo ali. O nível troca a fita, e nunca a
 * tabela de prêmios que ela lê na frente da máquina.
 */
import { sortearInteiro, type Sorteio } from '../../lib/jogosDeMesa/sorteio'
import {
  ALTURA_DA_JANELA,
  custoDaAposta,
  FRENTE_DA_MAQUINA,
  GIROS_GRATIS,
  GRANDE_VEZES,
  GRATIS_PAGA,
  pagaNaLinha,
  ROLOS_PARA_ABRIR,
  TESOUROS,
  type Aposta,
  type GanhoNaLinha,
  type Giro,
  type MaquinaDoCassino,
  type Rodada,
  type SimboloDoCassino,
} from './maquinas'

export const NIVEIS_DO_CASSINO = ['amigavel', 'normal', 'cassino', 'impiedoso'] as const
export type NivelDoCassino = (typeof NIVEIS_DO_CASSINO)[number]
export const NIVEL_DE_FABRICA: NivelDoCassino = 'cassino'

/** O prêmio que cresce guarda esta parte de cada aposta. Em centésimos de ficha, para a aposta de 1 não se perder na conta. */
const PARTE_DO_POTE = 0.02
export const CENTESIMOS = 100

/** A chance de cada tesouro de `TESOUROS`, na mesma ordem. */
const CHANCE_DO_TESOURO = [0.5, 0.3, 0.15, 0.05] as const

/** Quantas vezes cada símbolo está em cada rolo. As linhas seguem `ORDEM`. */
type Pesos = readonly (readonly number[])[]

const ORDEM: Readonly<Record<MaquinaDoCassino, readonly SimboloDoCassino[]>> = {
  antigo: ['cereja', 'limao', 'sino', 'ferradura', 'bar', 'sete'],
  moderno: ['cereja', 'limao', 'sino', 'bar', 'diamante', 'sete', 'estrela'],
  pirata: ['moeda', 'garrafa', 'ancora', 'papagaio', 'bussola', 'caveira', 'mapa', 'bau'],
}

/** Achados por busca com as metas do plano; a prova é `robo.test.ts`. O símbolo do prêmio grande é igual em todo nível: 1 em 5.461. */
const PESOS: Readonly<Record<MaquinaDoCassino, Readonly<Record<NivelDoCassino, Pesos>>>> = {
  antigo: {
    amigavel: [[4, 14, 15], [21, 15, 22], [14, 12, 16], [12, 12, 6], [9, 8, 1], [4, 3, 4]],
    normal: [[13, 20, 20], [17, 20, 15], [9, 11, 7], [8, 9, 5], [13, 1, 13], [4, 3, 4]],
    cassino: [[10, 22, 22], [12, 21, 21], [13, 11, 1], [15, 4, 1], [10, 3, 15], [4, 3, 4]],
    impiedoso: [[10, 33, 29], [21, 5, 18], [14, 10, 1], [1, 12, 1], [14, 1, 11], [4, 3, 4]],
  },
  moderno: {
    amigavel: [[11, 8, 16, 17, 17], [9, 8, 9, 9, 10], [7, 9, 6, 6, 4], [4, 4, 6, 5, 3], [6, 8, 2, 1, 2], [9, 9, 8, 9, 8], [2, 2, 1, 1, 4]],
    normal: [[8, 9, 10, 7, 7], [10, 8, 10, 5, 6], [10, 10, 3, 6, 8], [8, 4, 6, 9, 7], [2, 7, 8, 9, 7], [9, 9, 8, 9, 8], [1, 1, 3, 3, 5]],
    cassino: [[10, 7, 12, 7, 2], [10, 10, 9, 1, 7], [7, 6, 10, 2, 5], [8, 6, 2, 7, 8], [3, 8, 6, 20, 16], [9, 9, 8, 9, 8], [1, 2, 1, 2, 2]],
    impiedoso: [[22, 23, 1, 1, 8], [2, 12, 12, 1, 7], [12, 1, 3, 8, 6], [1, 1, 13, 11, 5], [1, 1, 10, 17, 7], [9, 9, 8, 9, 8], [1, 1, 1, 1, 7]],
  },
  pirata: {
    amigavel: [[9, 13, 4, 6, 15], [12, 2, 9, 6, 4], [9, 4, 7, 7, 7], [4, 16, 9, 17, 10], [1, 2, 8, 1, 1], [9, 9, 8, 8, 8], [2, 1, 1, 1, 1], [2, 1, 2, 2, 2]],
    normal: [[6, 13, 11, 6, 8], [7, 10, 5, 9, 10], [12, 1, 10, 7, 6], [6, 5, 8, 10, 7], [4, 7, 3, 4, 6], [9, 9, 8, 9, 8], [2, 1, 1, 1, 1], [2, 2, 2, 2, 2]],
    cassino: [[11, 11, 12, 12, 12], [10, 9, 10, 9, 9], [6, 7, 7, 6, 6], [5, 5, 4, 5, 5], [4, 4, 4, 3, 4], [9, 9, 8, 9, 8], [2, 2, 2, 3, 3], [1, 1, 1, 1, 1]],
    impiedoso: [[13, 13, 18, 6, 16], [2, 7, 9, 9, 9], [10, 7, 1, 8, 2], [9, 7, 1, 11, 5], [2, 3, 8, 2, 6], [9, 9, 9, 9, 8], [2, 1, 1, 2, 1], [1, 1, 1, 1, 1]],
  },
}

/** De cada 100 noites (60 puxadas da aposta mínima), quantas terminam no lucro. Medido por `robo.test.ts`, e dito ao mestre no painel. */
export const NOITES_NO_LUCRO: Readonly<Record<MaquinaDoCassino, Readonly<Record<NivelDoCassino, number>>>> = {
  antigo: { amigavel: 35, normal: 26, cassino: 18, impiedoso: 9 },
  moderno: { amigavel: 34, normal: 25, cassino: 18, impiedoso: 10 },
  pirata: { amigavel: 30, normal: 26, cassino: 19, impiedoso: 10 },
}

/** Os símbolos espalhados por igual na fita: o que aparece mais vezes nunca fica todo junto. */
function montarFita(maquina: MaquinaDoCassino, pesos: Pesos, rolo: number): SimboloDoCassino[] {
  const ordem = ORDEM[maquina]
  const total = pesos.reduce((soma, linha) => soma + linha[rolo], 0)
  const postos = pesos.map(() => 0)
  return Array.from({ length: total }, (_, casa) => {
    let escolhido = 0
    let maior = -Infinity
    pesos.forEach((linha, i) => {
      const falta = postos[i] < linha[rolo] ? (linha[rolo] * (casa + 1)) / total - postos[i] : -Infinity
      if (falta > maior) [escolhido, maior] = [i, falta]
    })
    postos[escolhido]++
    return ordem[escolhido]
  })
}

const fitas = new Map<string, readonly (readonly SimboloDoCassino[])[]>()

function fitasDe(maquina: MaquinaDoCassino, nivel: NivelDoCassino): readonly (readonly SimboloDoCassino[])[] {
  const chave = `${maquina}/${nivel}`
  let prontas = fitas.get(chave)
  if (prontas === undefined) {
    const pesos = PESOS[maquina][nivel]
    prontas = Array.from({ length: FRENTE_DA_MAQUINA[maquina].rolos }, (_, rolo) => montarFita(maquina, pesos, rolo))
    fitas.set(chave, prontas)
  }
  return prontas
}

function pararOsRolos(maquina: MaquinaDoCassino, nivel: NivelDoCassino, sorteio: Sorteio): SimboloDoCassino[][] {
  return fitasDe(maquina, nivel).map((fita) => {
    const parada = sortearInteiro(sorteio, fita.length)
    return Array.from({ length: ALTURA_DA_JANELA }, (_, i) => fita[(parada + i) % fita.length])
  })
}

function rolosCom(janela: readonly (readonly SimboloDoCassino[])[], simbolo: SimboloDoCassino): number {
  return janela.filter((rolo) => rolo.includes(simbolo)).length
}

function lerAsLinhas(maquina: MaquinaDoCassino, janela: SimboloDoCassino[][], { valor, linhas }: Aposta, gratis: boolean): Rodada {
  const { linhas: todas, grande, rolos } = FRENTE_DA_MAQUINA[maquina]
  const ganhos: GanhoNaLinha[] = []
  let premio = 0
  for (let linha = 0; linha < linhas; linha++) {
    const paga = pagaNaLinha(maquina, janela.map((rolo, i) => rolo[todas[linha][i]]))
    if (paga === null) continue
    const ehGrande = paga.simbolo === grande && paga.quantos === rolos && linha === 0
    const vezes = ehGrande ? GRANDE_VEZES : paga.vezes * (gratis ? GRATIS_PAGA : 1)
    premio += vezes * valor
    ganhos.push({ linha, simbolo: paga.simbolo, quantos: paga.quantos, valor: vezes * valor, ...(ehGrande ? { grande: true as const } : {}) })
  }
  return { janela, ganhos, premio, ...(gratis ? { gratis: true as const } : {}) }
}

/**
 * Uma puxada inteira. `pote` é o que as apostas da mesa juntaram, em centésimos de ficha; volta como fica depois desta. A parte
 * desta aposta entra antes do sorteio, e o prêmio grande leva as fichas inteiras: a fração começa o próximo.
 */
export function girar(maquina: MaquinaDoCassino, nivel: NivelDoCassino, aposta: Aposta, pote: number, sorteio: Sorteio): { giro: Giro; pote: number } {
  let guardado = pote + Math.round(custoDaAposta(maquina, aposta) * PARTE_DO_POTE * CENTESIMOS)
  const primeira = lerAsLinhas(maquina, pararOsRolos(maquina, nivel, sorteio), aposta, false)
  const rodadas = [primeira]
  let tesouro: Giro['tesouro']
  if (maquina === 'pirata') {
    if (rolosCom(primeira.janela, 'mapa') >= ROLOS_PARA_ABRIR) {
      for (let i = 0; i < GIROS_GRATIS; i++) rodadas.push(lerAsLinhas(maquina, pararOsRolos(maquina, nivel, sorteio), aposta, true))
    }
    if (rolosCom(primeira.janela, 'bau') >= ROLOS_PARA_ABRIR) {
      const vezes = sortearTesouro(sorteio)
      tesouro = { vezes, valor: vezes * aposta.valor }
    }
  }
  const saiuOGrande = rodadas.some(({ ganhos }) => ganhos.some((ganho) => ganho.grande === true))
  const doPote = saiuOGrande ? Math.floor(guardado / CENTESIMOS) : 0
  guardado -= doPote * CENTESIMOS
  const premio = rodadas.reduce((soma, rodada) => soma + rodada.premio, 0) + (tesouro?.valor ?? 0) + doPote
  return { giro: { rodadas, premio, ...(tesouro === undefined ? {} : { tesouro }), ...(saiuOGrande ? { grande: { doPote } } : {}) }, pote: guardado }
}

function sortearTesouro(sorteio: Sorteio): number {
  let resto = sorteio()
  const qual = CHANCE_DO_TESOURO.findIndex((chance) => (resto -= chance) < 0)
  return TESOUROS[qual === -1 ? 0 : qual]
}

/** Quanto a máquina devolve de cada ficha apostada, em média, pela conta e não por sorteio: o painel do mestre lê daqui a vantagem da casa. */
export function devolucaoMedia(maquina: MaquinaDoCassino, nivel: NivelDoCassino): number {
  const chave = `${maquina}/${nivel}`
  let media = medias.get(chave)
  if (media === undefined) medias.set(chave, (media = contarADevolucao(maquina, nivel)))
  return media
}

const medias = new Map<string, number>()

function contarADevolucao(maquina: MaquinaDoCassino, nivel: NivelDoCassino): number {
  const { linhas, grande } = FRENTE_DA_MAQUINA[maquina]
  const chances = fitasDe(maquina, nivel).map((fita) => ORDEM[maquina].map((simbolo) => [simbolo, fita.filter((s) => s === simbolo).length / fita.length] as const))
  let [porLinha, chanceDoGrande] = [0, 1]
  const descer = (rolo: number, chance: number, simbolos: SimboloDoCassino[]) => {
    if (rolo === chances.length) {
      porLinha += chance * (pagaNaLinha(maquina, simbolos)?.vezes ?? 0)
      return
    }
    for (const [simbolo, dele] of chances[rolo]) descer(rolo + 1, chance * dele, [...simbolos, simbolo])
  }
  descer(0, 1, [])
  if (maquina !== 'pirata') return porLinha + PARTE_DO_POTE
  for (const rolo of chances) chanceDoGrande *= rolo.find(([simbolo]) => simbolo === grande)?.[1] ?? 0
  // Do pirata: cinco linhas, o prêmio grande só na do meio, os giros grátis em dobro (menos o grande) e o baú.
  const doGrande = chanceDoGrande * GRANDE_VEZES
  const semOGrande = porLinha * linhas.length - chanceDoGrande * (pagaNaLinha(maquina, chances.map(() => grande))?.vezes ?? 0)
  const gratis = chanceDeTres(maquina, nivel, 'mapa') * GIROS_GRATIS
  const tesouro = chanceDeTres(maquina, nivel, 'bau') * TESOUROS.reduce((soma, vezes, i) => soma + vezes * CHANCE_DO_TESOURO[i], 0)
  return semOGrande * (1 + gratis * GRATIS_PAGA) + doGrande * (1 + gratis) + tesouro + PARTE_DO_POTE
}

/** A chance de o símbolo aparecer em três rolos ou mais, em qualquer altura do vidro. */
function chanceDeTres(maquina: MaquinaDoCassino, nivel: NivelDoCassino, simbolo: SimboloDoCassino): number {
  const noVidro = fitasDe(maquina, nivel).map((fita) => fita.filter((_, i) => Array.from({ length: ALTURA_DA_JANELA }, (_v, a) => fita[(i + a) % fita.length]).includes(simbolo)).length / fita.length)
  let quantos = [1]
  for (const chance of noVidro) {
    quantos = Array.from({ length: quantos.length + 1 }, (_, n) => (quantos[n] ?? 0) * (1 - chance) + (quantos[n - 1] ?? 0) * chance)
  }
  return quantos.slice(ROLOS_PARA_ABRIR).reduce((soma, chance) => soma + chance, 0)
}
