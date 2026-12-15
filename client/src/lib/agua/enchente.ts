/**
 * A SALA QUE INUNDA (6a, 15/12/2026, `docs/planos/mecanicas-novas/PLANO.md`): a regra pura da água que sobe numa
 * sala. O nível no instante (com pausa e esvaziar), a frente que anda da origem, a água que barra acima do limiar e
 * o que o jogador recebe. A mesma conta serve o mestre (`Agua.enchente`, relógio de parede) e o jogador
 * (`RecorteDaAgua.enchente`, contado da chegada do pacote): os dois passam por `nivelNoInstante`.
 */
import type { Agua, EnchenteDaAgua, RecorteDaEnchente } from '../../types/mapa/chaoEAgua'
import type { RegionPoint } from '../../types/map'

/** Os limites do que o mestre escolhe. */
export const SEGUNDOS_DA_ENCHENTE = { min: 10, max: 1800, padrao: 60 } as const
export const LIMIAR_LENTO_PADRAO = 40
export const LIMIAR_BARRA_PADRAO = 80
/** Até este nível a água ainda se espalha pela sala (a frente anda); dele em diante, cobre tudo e só escurece. */
export const NIVEL_QUE_COBRE = 40

/** O que basta para andar o nível: de onde, para onde, quão rápido e desde quando (`null` = parado). */
export interface SubidaDaAgua {
  base: number
  alvo: number
  porSegundo: number
  desde: number | null
}

const nivelValido = (v: number): number => Math.min(100, Math.max(0, Number.isFinite(v) ? v : 0))

export function segundosValidos(v: number): number {
  if (!Number.isFinite(v)) return SEGUNDOS_DA_ENCHENTE.padrao
  return Math.min(SEGUNDOS_DA_ENCHENTE.max, Math.max(SEGUNDOS_DA_ENCHENTE.min, v))
}

export function limiarBarraDa(e: Pick<EnchenteDaAgua, 'limiarBarra'>): number {
  return nivelValido(e.limiarBarra ?? LIMIAR_BARRA_PADRAO)
}

/** Quanto o nível anda por segundo: a distância de `de` a `ate` no tempo escolhido (no mínimo 1 ponto, para o Esvaziar andar). */
export function porSegundoDa(e: Pick<EnchenteDaAgua, 'de' | 'ate' | 'segundos'>): number {
  return Math.max(1, Math.abs(nivelValido(e.ate) - nivelValido(e.de))) / segundosValidos(e.segundos)
}

/** A subida do mestre: do nível guardado (ou `de`) para `ate`, ou para 0 no Esvaziar. */
export function subidaDaEnchente(e: EnchenteDaAgua): SubidaDaAgua {
  return {
    base: nivelValido(e.nivelGuardado ?? e.de),
    alvo: e.esvaziando === true ? 0 : nivelValido(e.ate),
    porSegundo: porSegundoDa(e),
    desde: e.desde ?? null,
  }
}

/** A subida do jogador: o nível do pacote, andando desde `chegou` (o relógio da tela dele). */
export function subidaDoRecorte(r: RecorteDaEnchente, chegou: number): SubidaDaAgua {
  return { base: nivelValido(r.nivel), alvo: nivelValido(r.alvo), porSegundo: Math.max(0, r.porSegundo), desde: r.correndo === true ? chegou : null }
}

/** O nível (0 a 100) no instante `agora` (ms): parado na base, ou andando para o alvo sem passar dele. */
export function nivelNoInstante(s: SubidaDaAgua, agora: number): number {
  if (s.desde === null) return s.base
  const andou = (s.porSegundo * Math.max(0, agora - s.desde)) / 1000
  return s.alvo >= s.base ? Math.min(s.alvo, s.base + andou) : Math.max(s.alvo, s.base - andou)
}

/** O nível ainda anda no instante `agora`? */
export function andando(s: SubidaDaAgua, agora: number): boolean {
  return s.desde !== null && nivelNoInstante(s, agora) !== s.alvo
}

export function nivelDaEnchente(e: EnchenteDaAgua, agora: number): number {
  return nivelNoInstante(subidaDaEnchente(e), agora)
}

/** Quanto falta (ms) para o nível chegar ao alvo; parado ou já lá: 0. */
export function msParaOAlvo(s: SubidaDaAgua, agora: number): number {
  if (s.desde === null || s.porSegundo <= 0) return 0
  return (Math.abs(s.alvo - nivelNoInstante(s, agora)) / s.porSegundo) * 1000
}

// ---------- a frente ----------

/** A parte da sala que a água já tomou (0 a 1): ela se espalha até `NIVEL_QUE_COBRE`, depois cobre tudo. */
export function coberturaDoNivel(nivel: number): number {
  return Math.min(1, Math.max(0, nivel) / NIVEL_QUE_COBRE)
}

/** A distância da origem ao ponto mais longe da sala (px): onde a frente chega com a sala coberta. */
export function raioMaximo(origem: RegionPoint, pontos: readonly RegionPoint[]): number {
  let r = 0
  for (const p of pontos) r = Math.max(r, Math.hypot(p.x - origem.x, p.y - origem.y))
  return r
}

/** O raio da frente (px) no nível: da origem até a beira mais longe. */
export function raioDaFrente(nivel: number, raioMax: number): number {
  return coberturaDoNivel(nivel) * raioMax
}

/** O meio da sala (a média dos pontos): a origem quando o mestre não pôs ralo. */
export function meioDosPontos(pontos: readonly RegionPoint[]): RegionPoint {
  if (pontos.length === 0) return { x: 0, y: 0 }
  let x = 0
  let y = 0
  for (const p of pontos) {
    x += p.x
    y += p.y
  }
  return { x: x / pontos.length, y: y / pontos.length }
}

export function origemDaEnchente(agua: Pick<Agua, 'pontos' | 'enchente'>): RegionPoint {
  return agua.enchente?.ralo ?? meioDosPontos(agua.pontos)
}

// ---------- a regra do passo ----------

/**
 * A água como ela está no instante: a enchente acima do limiar barra, na Alta (a regra de hoje, `regra.ts`); abaixo,
 * não barra. Água sem enchente volta a mesma.
 */
export function aguaNoInstante(agua: Agua, agora: number): Agua {
  const e = agua.enchente
  if (e === undefined) return agua
  const barra = nivelDaEnchente(e, agora) >= limiarBarraDa(e)
  const saida: Agua = { ...agua }
  delete saida.barra
  delete saida.nivel
  if (barra) {
    saida.barra = true
    saida.nivel = 'alta'
  }
  return saida
}

/** As águas do mapa no instante (a mesma lista se nenhuma enche). */
export function aguasNoInstante(aguas: readonly Agua[] | undefined, agora: number): Agua[] {
  if (aguas === undefined) return []
  return aguas.some((a) => a.enchente !== undefined) ? aguas.map((a) => aguaNoInstante(a, agora)) : [...aguas]
}

// ---------- o que o mestre faz ----------

/** Começar: o nível anda de onde está para `ate`. */
export function comEnchenteComecada(e: EnchenteDaAgua, agora: number): EnchenteDaAgua {
  const { esvaziando: _fora, ...resto } = e
  return { ...resto, nivelGuardado: nivelDaEnchente(e, agora), desde: agora }
}

/** Pausar: grava o nível de agora e para. */
export function comEnchentePausada(e: EnchenteDaAgua, agora: number): EnchenteDaAgua {
  const { desde: _d, esvaziando: _e, ...resto } = e
  return { ...resto, nivelGuardado: nivelDaEnchente(e, agora) }
}

/** Esvaziar: a água desce de onde está até 0, no mesmo passo de subir. */
export function comEnchenteEsvaziando(e: EnchenteDaAgua, agora: number): EnchenteDaAgua {
  return { ...e, nivelGuardado: nivelDaEnchente(e, agora), desde: agora, esvaziando: true }
}

/** A enchente como vai ao arquivo: o nível de agora guardado, sem o relógio. */
export function enchenteParaGravar(e: EnchenteDaAgua, agora: number): EnchenteDaAgua {
  return e.desde === undefined && e.esvaziando === undefined ? e : comEnchentePausada(e, agora)
}

// ---------- o recorte do jogador ----------

/**
 * O que o jogador recebe da enchente, ou `null` (seca e parada: nada a mostrar, e a água que ainda não veio não
 * conta que a sala vai encher). `origemConhecida`: ele conhece a casa da origem.
 */
export function enchenteParaJogador(e: EnchenteDaAgua, origem: RegionPoint, origemConhecida: boolean, agora: number): RecorteDaEnchente | null {
  const s = subidaDaEnchente(e)
  const nivel = nivelNoInstante(s, agora)
  const correndo = andando(s, agora)
  if (nivel <= 0 && !correndo) return null
  const saida: RecorteDaEnchente = { nivel, alvo: s.alvo, porSegundo: s.porSegundo }
  if (correndo) saida.correndo = true
  if (origemConhecida) saida.origem = { x: origem.x, y: origem.y }
  return saida
}
