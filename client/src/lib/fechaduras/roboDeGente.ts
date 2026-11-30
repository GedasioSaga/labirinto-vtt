import type { DificuldadeDaFechadura } from './tipos'

/**
 * O ROBÔ QUE JOGA COMO GENTE (regra global `~/.claude/rules/teste-de-jogos.md`,
 * camada 1; PLANO das fechaduras, "Metas"). O robô de cada tipo
 * (`fechaduras/<tipo>/robo.ts`) joga a lógica pura do tipo pedindo a este
 * ajudante QUANDO reagir e SE errar: reação de ~250 ms com variação, nunca
 * abaixo do piso de gente, erro aleatório e mira com ruído. Tudo sai da
 * semente: a mesma semente dá a mesma partida.
 */

/** Reação média de gente olhando para a tela, em ms. */
export const REACAO_MEDIA_MS = 250
/** Desvio da reação, em ms. */
export const VARIACAO_DA_REACAO_MS = 50
/** Ninguém reage mais rápido que isto: o robô de reação zero passa em nível impossível para gente. */
export const REACAO_MINIMA_MS = 150
/** Chance base de errar uma decisão. */
export const CHANCE_DE_ERRO_PADRAO = 0.12

export interface OpcoesDoRobo {
  semente: number
  reacaoMs?: number
  variacaoMs?: number
  chanceDeErro?: number
}

export interface RoboDeGente {
  /** 0 (inclusive) a 1 (exclusive), da semente. */
  sortear: () => number
  /** O atraso desta reação, em ms: ~`reacaoMs` com variação, nunca abaixo de `REACAO_MINIMA_MS`. */
  reacao: () => number
  /** Errou esta decisão? `fator` multiplica a chance (2 = o dobro). */
  errou: (fator?: number) => boolean
  /** `valor` com ruído de mira (normal, desvio `amplitude`). */
  comRuido: (valor: number, amplitude: number) => number
}

/** Gerador pequeno e determinístico (mulberry32): mesma semente, mesma sequência, em qualquer máquina. */
export function geradorDaSemente(semente: number): () => number {
  let estado = semente >>> 0
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Normal padrão pelo método de Box-Muller, com o `u1` longe de zero. */
function normalPadrao(sortear: () => number): number {
  const u1 = Math.max(sortear(), Number.EPSILON)
  const u2 = sortear()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

export function criarRoboDeGente(opcoes: OpcoesDoRobo): RoboDeGente {
  const sortear = geradorDaSemente(opcoes.semente)
  const media = opcoes.reacaoMs ?? REACAO_MEDIA_MS
  const variacao = opcoes.variacaoMs ?? VARIACAO_DA_REACAO_MS
  const chance = opcoes.chanceDeErro ?? CHANCE_DE_ERRO_PADRAO
  return {
    sortear,
    reacao: () => Math.max(REACAO_MINIMA_MS, media + normalPadrao(sortear) * variacao),
    errou: (fator = 1) => sortear() < Math.min(1, chance * fator),
    comRuido: (valor, amplitude) => valor + normalPadrao(sortear) * amplitude,
  }
}

// ------------------------------------------------------------------ partidas e metas

/** Uma partida do robô, sem tela. `segundos` = tempo de jogo até abrir ou desistir. */
export interface PartidaDoRobo {
  venceu: boolean
  segundos: number
  /** Ações que ele fez (toques, giros, dígitos). */
  passos: number
  erros: number
}

export interface ResumoDasPartidas {
  partidas: number
  /** Abriu dentro do tempo / partidas. */
  taxa: number
  /** Média de segundos das que abriram dentro do tempo; 0 = nenhuma. */
  segundosMedios: number
  passosMedios: number
  errosMedios: number
}

/** O resumo de muitas partidas: só conta como abrir quem abriu em até `ateS` segundos. */
export function resumirPartidas(partidas: readonly PartidaDoRobo[], ateS: number): ResumoDasPartidas {
  const n = partidas.length
  const abriram = partidas.filter((p) => p.venceu && p.segundos <= ateS)
  const media = (lista: readonly number[]): number => (lista.length === 0 ? 0 : lista.reduce((soma, v) => soma + v, 0) / lista.length)
  return {
    partidas: n,
    taxa: n === 0 ? 0 : abriram.length / n,
    segundosMedios: media(abriram.map((p) => p.segundos)),
    passosMedios: media(partidas.map((p) => p.passos)),
    errosMedios: media(partidas.map((p) => p.erros)),
  }
}

export interface MetaDeDificuldade {
  taxaMin: number
  taxaMax: number
  ateS: number
}

/** As metas dos tipos com relógio (Lock pick, Cofre, Runas, Arrombar), escritas antes de codar. */
export const METAS_COM_RELOGIO: Readonly<Record<DificuldadeDaFechadura, MetaDeDificuldade>> = {
  facil: { taxaMin: 0.9, taxaMax: 1, ateS: 45 },
  normal: { taxaMin: 0.6, taxaMax: 0.8, ateS: 60 },
  dificil: { taxaMin: 0.25, taxaMax: 0.45, ateS: 90 },
}

/** Partidas por dificuldade na prova do robô. */
export const PARTIDAS_DA_PROVA = 200

export function confereMeta(resumo: ResumoDasPartidas, dificuldade: DificuldadeDaFechadura): { ok: boolean; texto: string } {
  const meta = METAS_COM_RELOGIO[dificuldade]
  const ok = resumo.taxa >= meta.taxaMin && resumo.taxa <= meta.taxaMax
  const pct = (v: number): string => `${Math.round(v * 100)}%`
  return { ok, texto: `${dificuldade}: abriu ${pct(resumo.taxa)} em até ${meta.ateS} s (meta ${pct(meta.taxaMin)} a ${pct(meta.taxaMax)})` }
}

/** Joga `n` partidas com sementes seguidas a partir de `sementeBase`. */
export function jogarPartidas(n: number, sementeBase: number, jogar: (robo: RoboDeGente, semente: number) => PartidaDoRobo): PartidaDoRobo[] {
  return Array.from({ length: n }, (_, i) => jogar(criarRoboDeGente({ semente: sementeBase + i }), sementeBase + i))
}
