import { geradorDaSemente, METAS_COM_RELOGIO } from '../../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura } from '../../lib/fechaduras/tipos'
import type { MetasDoTipo } from '../tipos'

/**
 * SELO RÚNICO (docs/design/fechaduras/PLANO.md, tipo 5; porta de pedra antiga):
 * a regra pura do jogo, determinística pela semente (sem DOM).
 *
 * O selo tem anéis de pedra concêntricos (3, 4 ou 5), cada um com 8 runas. Em
 * cada anel há uma runa do selo (ᛟ). O selo abre quando a ᛟ de TODOS os anéis
 * fica sob a marca de cima, formando a coluna. Cada giro anda um passo (1/8 de
 * volta) para um lado.
 *
 * A regra que o jogador descobre girando: a pedra é antiga e os anéis estão
 * presos uns aos outros. Fácil: girar um anel arrasta o de fora junto. Normal:
 * arrasta o de fora junto e o de dentro ao contrário. Difícil: o mesmo, e o
 * anel de fora ainda arrasta o de dentro de todos (a pedra fecha o círculo). A
 * tela não conta a regra: mostra o vizinho se mexendo.
 *
 * Sempre há solução: o embaralhamento sai da própria solução (uma busca em
 * largura a partir do selo aberto, `tabelaDeDistancias`), e a semente escolhe
 * um estado a tantos giros dela. Nada quebra: só o relógio faz falhar, e ele
 * começa no primeiro giro.
 */

export const METAS: MetasDoTipo = METAS_COM_RELOGIO

/** Runas em cada anel (passos de 45°). */
export const RUNAS_POR_ANEL = 8

/** 1 = horário (para a direita), -1 = anti-horário. */
export type Sentido = 1 | -1

/** Quanto o vizinho anda quando um anel gira um passo: 1 = junto, -1 = ao contrário, 0 = não anda. */
export type Arrasto = -1 | 0 | 1

export interface ConfigDasRunas {
  aneis: number
  /** O anel de fora do que gira. */
  arrastaFora: Arrasto
  /** O anel de dentro do que gira. */
  arrastaDentro: Arrasto
  /** Girar o anel de FORA arrasta o de DENTRO (a pedra fecha o círculo); 0 = não. */
  fecha: Arrasto
  /** A solução mais curta pede de `distanciaMin` a `distanciaMax` giros. */
  distanciaMin: number
  distanciaMax: number
  /** O relógio da tentativa (o mesmo "em até" das metas do plano). */
  limiteMs: number
}

/** Os números de cada dificuldade, ajustados pelo robô que joga como gente (logica.test.ts). */
export const CONFIG_DAS_RUNAS: Readonly<Record<DificuldadeDaFechadura, ConfigDasRunas>> = {
  facil: { aneis: 3, arrastaFora: 1, arrastaDentro: 0, fecha: 0, distanciaMin: 4, distanciaMax: 6, limiteMs: 45_000 },
  normal: { aneis: 4, arrastaFora: 1, arrastaDentro: -1, fecha: 0, distanciaMin: 3, distanciaMax: 4, limiteMs: 60_000 },
  dificil: { aneis: 5, arrastaFora: 1, arrastaDentro: -1, fecha: 1, distanciaMin: 4, distanciaMax: 6, limiteMs: 90_000 },
}

export type FaseDasRunas = 'parado' | 'jogando' | 'aberta' | 'falhou'

export interface PartidaDasRunas {
  config: ConfigDasRunas
  /**
   * O giro de cada anel em passos, sem dar a volta (0 = de dentro). A ᛟ do anel
   * está sob a marca quando `posicoes[i]` é múltiplo de 8. A tela desenha
   * `posicoes[i] * 45°`, então o giro nunca salta de 315° para 0°.
   */
  posicoes: readonly number[]
  tempoMs: number
  comecou: boolean
  fase: FaseDasRunas
  /** Quantos giros o jogador deu. */
  giros: number
  motivo: 'tempo' | null
}

export type EventoDasRunas = 'girou' | 'arrastou' | 'alinhou' | 'desalinhou' | 'abriu' | 'falhou'

export interface PassoDasRunas {
  partida: PartidaDasRunas
  eventos: EventoDasRunas[]
  /** Os anéis que andaram neste giro (o que girou primeiro). */
  movidos: number[]
}

export const modulo = (n: number): number => ((n % RUNAS_POR_ANEL) + RUNAS_POR_ANEL) % RUNAS_POR_ANEL

/** Quantos passos o anel `alvo` anda quando o anel `girado` gira um passo para a direita. */
export function efeito(config: ConfigDasRunas, girado: number, alvo: number): number {
  if (alvo === girado) return 1
  if (alvo === girado + 1) return config.arrastaFora
  if (alvo === girado - 1) return config.arrastaDentro
  if (girado === config.aneis - 1 && alvo === 0) return config.fecha
  return 0
}

/** Onde cada anel fica depois de girar `anel` para `sentido`, só a regra (o robô e a busca usam). */
export function aplicarGiro(config: ConfigDasRunas, posicoes: readonly number[], anel: number, sentido: Sentido): number[] {
  return posicoes.map((p, j) => p + sentido * efeito(config, anel, j))
}

export function alinhado(posicao: number): boolean {
  return modulo(posicao) === 0
}

export function quantosAlinhados(posicoes: readonly number[]): number {
  return posicoes.filter(alinhado).length
}

// ------------------------------------------------------------------ a busca a partir da solução

/** O estado como um número (os anéis em base 8). */
export function codigoDe(posicoes: readonly number[]): number {
  return posicoes.reduce<number>((codigo, p, i) => codigo + modulo(p) * RUNAS_POR_ANEL ** i, 0)
}

function posicoesDe(codigo: number, aneis: number): number[] {
  return Array.from({ length: aneis }, (_, i) => Math.floor(codigo / RUNAS_POR_ANEL ** i) % RUNAS_POR_ANEL)
}

const tabelas = new Map<string, Int8Array>()

/**
 * Quantos giros, no mínimo, separam cada estado do selo aberto: uma busca em
 * largura que SAI DA SOLUÇÃO (todos em 0). -1 = inalcançável (nunca é
 * escolhido). No máximo 8^5 = 32.768 estados; feita uma vez por dificuldade.
 */
export function tabelaDeDistancias(config: ConfigDasRunas): Int8Array {
  const chave = `${config.aneis}:${config.arrastaFora}:${config.arrastaDentro}:${config.fecha}`
  const guardada = tabelas.get(chave)
  if (guardada !== undefined) return guardada
  const total = RUNAS_POR_ANEL ** config.aneis
  const distancia = new Int8Array(total).fill(-1)
  const fila = new Int32Array(total)
  let inicio = 0
  let fim = 0
  distancia[0] = 0
  fila[fim++] = 0
  while (inicio < fim) {
    const codigo = fila[inicio++]
    const posicoes = posicoesDe(codigo, config.aneis)
    for (let anel = 0; anel < config.aneis; anel++) {
      for (const sentido of [1, -1] as const) {
        const vizinho = codigoDe(aplicarGiro(config, posicoes, anel, sentido))
        if (distancia[vizinho] !== -1) continue
        distancia[vizinho] = distancia[codigo] + 1
        fila[fim++] = vizinho
      }
    }
  }
  tabelas.set(chave, distancia)
  return distancia
}

/** Quantos giros faltam, no mínimo, para abrir. */
export function distanciaDaSolucao(partida: PartidaDasRunas): number {
  return tabelaDeDistancias(partida.config)[codigoDe(partida.posicoes)]
}

export interface Giro {
  anel: number
  sentido: Sentido
}

/** Um caminho mais curto até abrir, a partir de `posicoes` (desce a tabela um giro por vez). */
export function acharSolucao(config: ConfigDasRunas, posicoes: readonly number[]): Giro[] {
  const tabela = tabelaDeDistancias(config)
  const caminho: Giro[] = []
  let atual = [...posicoes]
  let falta = tabela[codigoDe(atual)]
  while (falta > 0) {
    let achou = false
    for (let anel = 0; anel < config.aneis && !achou; anel++) {
      for (const sentido of [1, -1] as const) {
        const depois = aplicarGiro(config, atual, anel, sentido)
        if (tabela[codigoDe(depois)] === falta - 1) {
          caminho.push({ anel, sentido })
          atual = depois
          falta -= 1
          achou = true
          break
        }
      }
    }
    if (!achou) return caminho
  }
  return caminho
}

// ------------------------------------------------------------------ a partida

export function criarPartida(fechadura: Fechadura, semente: number): PartidaDasRunas {
  const config = CONFIG_DAS_RUNAS[fechadura.dificuldade]
  const tabela = tabelaDeDistancias(config)
  const sortear = geradorDaSemente(semente)
  const naFaixa: number[] = []
  const semNenhumAlinhado: number[] = []
  for (let codigo = 0; codigo < tabela.length; codigo++) {
    const d = tabela[codigo]
    if (d < config.distanciaMin || d > config.distanciaMax) continue
    naFaixa.push(codigo)
    if (quantosAlinhados(posicoesDe(codigo, config.aneis)) === 0) semNenhumAlinhado.push(codigo)
  }
  // Começa sem nenhuma ᛟ na marca sempre que dá: a coluna é o que o jogador monta.
  const escolhas = semNenhumAlinhado.length > 0 ? semNenhumAlinhado : naFaixa
  const codigo = escolhas[Math.floor(sortear() * escolhas.length)] ?? 1
  return { config, posicoes: posicoesDe(codigo, config.aneis), tempoMs: 0, comecou: false, fase: 'parado', giros: 0, motivo: null }
}

export function terminou(partida: PartidaDasRunas): boolean {
  return partida.fase === 'aberta' || partida.fase === 'falhou'
}

/** Gira um anel um passo. Liga o relógio no primeiro giro. Depois do fim, nada acontece. */
export function girar(partida: PartidaDasRunas, anel: number, sentido: Sentido): PassoDasRunas {
  if (terminou(partida) || anel < 0 || anel >= partida.config.aneis) return { partida, eventos: [], movidos: [] }
  const antes = partida.posicoes
  const posicoes = aplicarGiro(partida.config, antes, anel, sentido)
  const movidos = [anel, ...posicoes.map((p, j) => (j !== anel && p !== antes[j] ? j : -1)).filter((j) => j >= 0)]
  const eventos: EventoDasRunas[] = ['girou']
  if (movidos.length > 1) eventos.push('arrastou')
  if (movidos.some((j) => alinhado(posicoes[j]) && !alinhado(antes[j]))) eventos.push('alinhou')
  if (movidos.some((j) => !alinhado(posicoes[j]) && alinhado(antes[j]))) eventos.push('desalinhou')
  const abriu = quantosAlinhados(posicoes) === posicoes.length
  if (abriu) eventos.push('abriu')
  return {
    partida: { ...partida, posicoes, comecou: true, fase: abriu ? 'aberta' : 'jogando', giros: partida.giros + 1 },
    eventos,
    movidos,
  }
}

/** Anda o relógio. Parado antes do primeiro giro e depois do fim. */
export function avancar(partida: PartidaDasRunas, ms: number): PassoDasRunas {
  if (!partida.comecou || terminou(partida) || ms <= 0) return { partida, eventos: [], movidos: [] }
  const tempoMs = Math.min(partida.config.limiteMs, partida.tempoMs + ms)
  if (tempoMs >= partida.config.limiteMs) return { partida: { ...partida, tempoMs, fase: 'falhou', motivo: 'tempo' }, eventos: ['falhou'], movidos: [] }
  return { partida: { ...partida, tempoMs }, eventos: [], movidos: [] }
}
