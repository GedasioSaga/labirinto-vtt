/**
 * O robô do pôquer. Ele lê só a visão do lugar dele: as cartas dos outros ele imagina, sorteando mãos que combinem com
 * o que cada um apostou à vista de todos, e compara a chance de ganhar com o preço do pote. O nível muda quantos
 * finais ele imagina, quanto ele lê dos outros e de quanto em quanto se engana. O baralho é o mesmo para todos.
 */

import type { RoboDoJogo } from '../../../lib/jogosDeMesa/contrato.ts'
import type { LancePoquer } from './estado.ts'
import { jeitoDe, NOMES_DOS_ROBOS_DO_POQUER, type Jeito } from './jeitos.ts'
import { CARTAS_DO_BARALHO, categoriaDoValor, naipeDoNumero, numeroDaCarta, valorDosNumeros } from './maos.ts'
import { fatiaDoTudoOuNada, fatiaParaJogar } from './preFlop.ts'
import type { JogadorVisto, VisaoPoquer } from './visao.ts'

/** Gente leva um quarto de segundo só para reagir. */
const REACAO_MS = 250
const PENSA_MIN_MS = 650
const PENSA_MAX_MS = 2600
/** Entre as mãos ele só confirma que viu. */
const LE_O_FIM_MS = 900
/** Sem pessoa na mão, ninguém espera por eles. */
const SO_ROBOS_MS = 50

interface Nivel {
  sorteios: number
  /** De quanto em quanto ele se engana. */
  erro: number
  /** Olha quem entrou, quem aumentou, as apostas da mão e o costume de cada um; sem isto, joga só pelas próprias cartas. */
  leOsOutros: boolean
  blefe: number
  /** Quanto ele paga a mais do que devia. */
  frouxo: number
}

const NIVEIS: readonly Nivel[] = [
  { sorteios: 120, erro: 0.2, leOsOutros: false, blefe: 0.02, frouxo: 0.06 },
  { sorteios: 300, erro: 0.08, leOsOutros: false, blefe: 0.08, frouxo: 0.01 },
  { sorteios: 600, erro: 0.04, leOsOutros: true, blefe: 0.16, frouxo: 0 },
  { sorteios: 800, erro: 0, leOsOutros: true, blefe: 0.2, frouxo: 0 },
]

/** Abaixo disto, em cegas, é tudo ou nada. */
const PILHA_CURTA = 12
/** Que fatia das mãos ele abre, pelo número de gente que ainda fala depois dele. */
const ABRE = [0.2, 0.46, 0.42, 0.28, 0.21, 0.17, 0.15, 0.13, 0.12] as const
const ABRE_A_DOIS = 0.8
/** Que fatia ele empurra com 10 cegas, também por quem fala depois. */
const EMPURRA = [0.2, 0.58, 0.38, 0.28, 0.22, 0.18, 0.15, 0.13, 0.12] as const
/** O costume de quem ainda não se conhece, e quantas mãos ele pesa contra o que se viu. */
const COSTUME = { entra: 0.34, aumenta: 0.2, peso: 12 } as const
/** Quanto pesa, na conta, a mão que não fez nada e mesmo assim apostou ou pagou. */
const NADA = { apostou: 0.32, pagou: 0.5, projeto: 0.75 } as const
const TENTATIVAS = 10

/** O que ele supõe de um adversário. */
interface Rival {
  /** A mão dele está entre as `ate` melhores para entrar. */
  ate: number
  apostas: number
  pagou: number
}

type Vontade = { quer: 'largar' | 'seguir' | 'tudo' } | { quer: 'apostar'; para: number }

const LARGAR: Vontade = { quer: 'largar' }
const SEGUIR: Vontade = { quer: 'seguir' }
const TUDO: Vontade = { quer: 'tudo' }
const entre = (valor: number, menor: number, maior: number): number => Math.min(maior, Math.max(menor, valor))
const segue = (j: JogadorVisto): boolean => j.situacao === 'joga' || j.situacao === 'tudo'
const doLado = (tabela: readonly number[], atras: number): number => tabela[Math.min(atras, tabela.length - 1)]

/** O sorteio dos finais imaginados: rápido, e semeado pelo acaso da partida. */
function sorteador(semente: number): (n: number) => number {
  let s = semente | 1
  return (n) => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) % n
  }
}

const baralho = new Uint8Array(CARTAS_DO_BARALHO)
const meuFinal = new Uint8Array(7)
const finalDele = new Uint8Array(7)

/** Quanto a mão imaginada combina com quem apostou assim: sem nada na mão, a aposta fica menos provável. */
function combina(rival: Rival, naMesa: number, categoriaDaMesa: number): number {
  if (naMesa === 0 || (rival.apostas === 0 && rival.pagou === 0)) return 1
  const fez = categoriaDoValor(valorDosNumeros(finalDele, naMesa + 2)) - categoriaDaMesa
  if (fez > 1) return 1
  // Um par só aguenta uma aposta; três já pedem mais.
  if (fez === 1) return rival.apostas > 1 ? 0.7 ** (rival.apostas - 1) : 1
  const naipe = naipeDoNumero(finalDele[naMesa])
  let doNaipe = 0
  if (naMesa < 5 && naipe === naipeDoNumero(finalDele[naMesa + 1])) for (let i = 0; i < naMesa; i += 1) if (naipeDoNumero(finalDele[i]) === naipe) doNaipe += 1
  if (doNaipe >= 2) return NADA.projeto
  return NADA.apostou ** rival.apostas * NADA.pagou ** rival.pagou
}

/** A parte do pote que é dele, na média dos finais imaginados. */
function chanceDeGanhar(minhas: readonly number[], mesa: readonly number[], rivais: readonly Rival[], sorteios: number, sorteia: (n: number) => number): number {
  let restam = 0
  for (let carta = 0; carta < CARTAS_DO_BARALHO; carta += 1) {
    if (minhas.includes(carta) || mesa.includes(carta)) continue
    baralho[restam] = carta
    restam += 1
  }
  const naMesa = mesa.length
  const categoriaDaMesa = naMesa === 0 ? 0 : categoriaDoValor(valorDosNumeros(mesa, naMesa))
  const tira = (posicao: number): void => {
    const outra = posicao + sorteia(restam - posicao)
    const carta = baralho[posicao]
    baralho[posicao] = baralho[outra]
    baralho[outra] = carta
  }
  let ganho = 0
  let total = 0
  for (let i = 0; i < naMesa; i += 1) meuFinal[i] = finalDele[i] = mesa[i]
  for (let n = 0; n < sorteios; n += 1) {
    let peso = 1
    let usadas = 0
    for (const rival of rivais) {
      for (let tentativa = 0; tentativa < TENTATIVAS; tentativa += 1) {
        tira(usadas)
        tira(usadas + 1)
        if (rival.ate >= 1 || fatiaParaJogar(baralho[usadas], baralho[usadas + 1]) <= rival.ate) break
      }
      finalDele[naMesa] = baralho[usadas]
      finalDele[naMesa + 1] = baralho[usadas + 1]
      peso *= combina(rival, naMesa, categoriaDaMesa)
      usadas += 2
    }
    for (let i = naMesa; i < 5; i += 1) {
      tira(usadas)
      meuFinal[i] = finalDele[i] = baralho[usadas]
      usadas += 1
    }
    meuFinal[5] = minhas[0]
    meuFinal[6] = minhas[1]
    const meu = valorDosNumeros(meuFinal, 7)
    let parte = 1
    for (let r = 0; r < rivais.length; r += 1) {
      finalDele[5] = baralho[r * 2]
      finalDele[6] = baralho[r * 2 + 1]
      const dele = valorDosNumeros(finalDele, 7)
      if (dele > meu) {
        parte = 0
        break
      }
      if (dele === meu) parte += 1
    }
    total += peso
    if (parte > 0) ganho += peso / parte
  }
  return total === 0 ? 0 : ganho / total
}

/** Que mãos ele imagina em cada um que ainda disputa. */
function rivaisDe(v: VisaoPoquer, eu: number, nivel: Nivel): Rival[] {
  const alguemAumentou = v.jogadores.some((j) => j.nestaMao.aumentos > 0)
  return v.jogadores.flatMap((j, lugar): Rival[] => {
    if (lugar === eu || !segue(j)) return []
    if (!nivel.leOsOutros) return [{ ate: 1, apostas: 0, pagou: 0 }]
    const costume = (fez: number, comum: number): number => (fez + comum * COSTUME.peso) / (j.historico.maos + COSTUME.peso)
    const { aumentos, entrou, apostas, pagou } = j.nestaMao
    const aumenta = costume(j.historico.aumentou, COSTUME.aumenta)
    const entra = Math.max(aumenta, costume(j.historico.entrou, COSTUME.entra))
    // Quem só pagou a cega não disse nada; o segundo aumento diz muito.
    const ate = aumentos > 1 ? aumenta * 0.4 : aumentos === 1 ? aumenta : entrou ? entra * (alguemAumentou ? 0.85 : 1.15) : 1
    return [{ ate: entre(ate, 0.03, 1), apostas, pagou }]
  })
}

/** Quantos ainda falam depois dele, antes da mesa, se ninguém aumentar. */
function atrasDe(v: VisaoPoquer, eu: number): number {
  const naMao = (l: number): boolean => v.jogadores[l].temCartas
  const depoisDe = (l: number): number => {
    let proximo = (l + 1) % v.lugares
    while (!naMao(proximo) && proximo !== l) proximo = (proximo + 1) % v.lugares
    return proximo
  }
  const aDois = v.jogadores.filter((j) => j.temCartas).length === 2
  const cegaMaior = depoisDe(aDois ? v.botao : depoisDe(v.botao))
  let atras = 0
  for (let l = eu; l !== cegaMaior; ) {
    l = depoisDe(l)
    if (v.jogadores[l].situacao === 'joga') atras += 1
  }
  return atras
}

interface Cena {
  v: VisaoPoquer
  eu: number
  jogador: JogadorVisto
  minhas: number[]
  nivel: Nivel
  jeito: Jeito
  acaso: () => number
  /** Quanto custa seguir; 0 = pode passar. */
  preco: number
  sorteia: (n: number) => number
}

const chanceNaCena = (c: Cena, rivais: readonly Rival[]): number => chanceDeGanhar(c.minhas, c.v.mesa.map(numeroDaCarta), rivais, c.nivel.sorteios, c.sorteia)

/** O que falta de certeza para pôr no jogo uma parte grande da pilha: num torneio, quem cai não volta. */
const receio = (c: Cena): number => 0.05 * entre(c.preco / Math.max(1, c.jogador.fichas), 0, 1) * (c.v.jogadores.filter((j) => j.colocacao === null).length > 2 ? 1 : 0.2)

function antesDaMesa(c: Cena): Vontade {
  const { v, eu, jogador, jeito, nivel, acaso, preco } = c
  const cega = v.cegas.maior
  const outros = v.jogadores.filter((j, l) => l !== eu && segue(j))
  const aumentos = v.jogadores.reduce((soma, j) => soma + j.nestaMao.aumentos, 0)
  const soPagaram = outros.filter((j) => j.nestaMao.entrou && j.nestaMao.aumentos === 0).length
  const fatia = fatiaParaJogar(c.minhas[0], c.minhas[1])
  const pilha = Math.min(jogador.fichas + jogador.naRua, Math.max(...outros.map((j) => j.fichas + j.naRua))) / cega
  const atras = atrasDe(v, eu)
  const aDois = v.jogadores.filter((j) => j.temCartas).length === 2

  if (aumentos === 0) {
    if (pilha <= PILHA_CURTA) {
      const empurra = doLado(EMPURRA, atras) * Math.sqrt(10 / Math.max(2, pilha)) * jeito.entrada * (soPagaram > 0 ? 0.7 : 1)
      return fatiaDoTudoOuNada(c.minhas[0], c.minhas[1]) <= entre(empurra, 0, 0.95) ? TUDO : LARGAR
    }
    const abre = (aDois && atras === 1 ? ABRE_A_DOIS : doLado(ABRE, atras)) * jeito.entrada * (soPagaram > 0 ? 0.6 : 1)
    if (fatia <= abre) return { quer: 'apostar', para: Math.round(cega * (2.3 + soPagaram + acaso() * (nivel.leOsOutros ? 0.4 : 2))) }
    // Entrar barato: com outros já dentro, ou pela metade que falta da cega menor.
    if (preco > 0 && preco <= cega && fatia <= (soPagaram > 0 ? 0.4 : atras === 1 ? 0.75 : nivel.leOsOutros ? 0 : 0.35) * jeito.entrada) return SEGUIR
    return LARGAR
  }

  const rivais = rivaisDe(v, eu, nivel)
  const doAumento = Math.min(...rivais.map((r) => r.ate))
  const chance = chanceNaCena(c, rivais)
  const precoJusto = preco / (v.pote + preco) + receio(c) - jeito.paga - nivel.frouxo
  const caro = preco >= 0.3 * jogador.fichas || pilha <= PILHA_CURTA
  if (caro) return chance >= precoJusto + 0.02 ? TUDO : LARGAR
  if (fatia <= Math.max(0.018, doAumento * 0.22 * jeito.aposta) / aumentos) return aumentos > 1 ? TUDO : { quer: 'apostar', para: v.aposta * 3 + soPagaram * cega }
  if (aumentos === 1 && soPagaram === 0 && fatia <= doAumento * 1.2 && acaso() < nivel.blefe * jeito.blefe * 0.5) return { quer: 'apostar', para: Math.round(v.aposta * 2.7) }
  // Pagar para ver a mesa: parte da chance se perde por falar antes ou por largar no caminho.
  const rende = chance * (atras === 0 && preco <= cega * 1.6 ? 0.95 : 0.87)
  return rende >= precoJusto && fatia <= Math.max(0.3, doAumento * 1.4) * jeito.entrada ? SEGUIR : LARGAR
}

/** Aposta de uma fração do pote; se quase não sobra pilha, vai tudo. */
function apostaDe(c: Cena, fracao: number): Vontade {
  const { v, jogador, preco } = c
  const para = v.aposta + (v.pote + preco) * fracao
  return para - jogador.naRua >= 0.65 * jogador.fichas ? TUDO : { quer: 'apostar', para }
}

function comAMesa(c: Cena): Vontade {
  const { v, eu, jogador, jeito, nivel, acaso, preco } = c
  const rivais = rivaisDe(v, eu, nivel)
  const chance = chanceNaCena(c, rivais)
  const justa = 1 / (rivais.length + 1)
  // 0 = a parte dele; 1 = ganha sempre.
  const forca = (chance - justa) / (1 - justa)
  const fracao = entre(0.38 + forca * 0.45 * jeito.aposta + (acaso() - 0.5) * 0.2, 0.33, 1)
  const alguemResponde = v.jogadores.some((j, l) => l !== eu && j.situacao === 'joga')
  // O blefe só compensa na proporção da aposta: quem paga mais caro para ver larga mais.
  const blefa = alguemResponde && rivais.length <= 2 && acaso() < ((nivel.blefe * jeito.blefe * 3 * fracao) / (1 + fracao)) / rivais.length
  if (preco === 0) {
    if (alguemResponde && forca >= 0.2 / jeito.aposta) return acaso() < 0.9 ? apostaDe(c, fracao) : SEGUIR
    return blefa && forca < -0.1 && (v.mesa.length < 5 || forca < -0.5) ? apostaDe(c, fracao) : SEGUIR
  }
  const jaAumentaram = Math.max(0, ...rivais.map((r) => r.apostas)) > 1
  if (alguemResponde && forca >= (jaAumentaram ? 0.75 : 0.55) / jeito.aposta) return apostaDe(c, fracao)
  const precoJusto = preco / (v.pote + preco) + receio(c) - jeito.paga - nivel.frouxo
  if (chance >= precoJusto + 0.01) return SEGUIR
  if (blefa && forca < 0 && v.mesa.length < 5 && preco < jogador.fichas * 0.12 && acaso() < 0.3) return apostaDe(c, fracao)
  return LARGAR
}

/** O engano de gente: passa quando devia apostar, e paga o que não devia pagar. */
function engano(c: Cena): Vontade {
  return c.preco > c.jogador.fichas * 0.35 && c.acaso() < 0.7 ? LARGAR : SEGUIR
}

/** A posição do lance que mais se parece com o que ele quer. */
function achar(lances: readonly LancePoquer[], vontade: Vontade): number {
  const onde = (tipo: LancePoquer['tipo']): number => lances.findIndex((l) => l.tipo === tipo)
  const passar = onde('passar')
  if (vontade.quer === 'largar') return passar >= 0 ? passar : onde('desistir')
  const seguir = passar >= 0 ? passar : onde('pagar')
  if (vontade.quer === 'seguir') return seguir
  // Tudo na mesa: sem alvo, vale o maior aumento da lista.
  const alvo = vontade.quer === 'apostar' ? vontade.para : null
  let melhor = -1
  let distancia = Number.POSITIVE_INFINITY
  lances.forEach((l, i) => {
    if (l.tipo !== 'aumentar') return
    const longe = alvo === null ? -l.para : Math.abs(l.para - alvo)
    if (longe < distancia) {
      distancia = longe
      melhor = i
    }
  })
  return melhor >= 0 ? melhor : seguir
}

function escolher(v: VisaoPoquer, lances: readonly LancePoquer[], acaso: () => number, nome?: string): number {
  const eu = v.meuLugar
  if (eu === null || v.fase !== 'apostando') return Math.max(0, lances.findIndex((l) => l.tipo === 'proxima'))
  const pagar = lances.find((l) => l.tipo === 'pagar')
  const nivel = NIVEIS[v.opcoes.nivel] ?? NIVEIS[2]
  const cena: Cena = {
    v,
    eu,
    jogador: v.jogadores[eu],
    minhas: v.minhaMao.map(numeroDaCarta),
    nivel,
    jeito: jeitoDe(nome),
    acaso,
    preco: pagar?.tipo === 'pagar' ? pagar.valor : 0,
    sorteia: sorteador(Math.floor(acaso() * 0x7fffffff)),
  }
  const vontade = acaso() < nivel.erro ? engano(cena) : v.mesa.length === 0 ? antesDaMesa(cena) : comAMesa(cena)
  return Math.max(0, achar(lances, vontade))
}

/** Não lê as cartas dele: a demora não pode contar a mão. */
function espera(v: VisaoPoquer, acaso: () => number, soRobos = false): number {
  if (soRobos) return REACAO_MS + SO_ROBOS_MS
  if (v.fase !== 'apostando') return REACAO_MS + LE_O_FIM_MS + acaso() * LE_O_FIM_MS
  return REACAO_MS + PENSA_MIN_MS + acaso() * (PENSA_MAX_MS - PENSA_MIN_MS)
}

export const roboDoPoquer: RoboDoJogo<LancePoquer, VisaoPoquer> = { nomes: NOMES_DOS_ROBOS_DO_POQUER, espera, escolher }
