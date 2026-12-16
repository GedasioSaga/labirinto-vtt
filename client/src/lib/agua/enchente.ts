/**
 * A SALA QUE INUNDA (6a, 15/12/2026, `docs/planos/mecanicas-novas/PLANO.md`): a regra pura da água que sobe numa
 * sala. O nível no instante (com pausa e esvaziar), a frente que anda da origem, a água que barra acima do limiar e
 * o que o jogador recebe. A mesma conta serve o mestre (`Agua.enchente`) e o jogador (`RecorteDaAgua.enchente`): os
 * dois passam por `nivelNoInstante`, no relógio de parede e contados do mesmo instante (o `em` do pacote).
 */
import type { Agua, EnchenteDaAgua, RecorteDaAgua, RecorteDaEnchente } from '../../types/mapa/chaoEAgua'
import type { MapData, RegionPoint } from '../../types/map'

/** Os limites do que o mestre escolhe. */
export const SEGUNDOS_DA_ENCHENTE = { min: 10, max: 1800, padrao: 60 } as const
export const LIMIAR_BARRA_PADRAO = 80
/** A água que o mestre põe na sala: seca, e sobe até a sala cheia. */
export const NIVEL_DE_PARTIDA_PADRAO = 0
export const ATE_PADRAO = 100
/** O nível vai de 0 a `NIVEL_MAXIMO`. */
export const NIVEL_MAXIMO = 100
/**
 * O `em` do pacote vale se o relógio da jogadora concorda com o do mestre até aqui (a rede mais a folga); mais longe,
 * o relógio de um dos dois está errado e a conta volta à chegada do pacote.
 */
const RELOGIO_CONFIAVEL_MS = 5_000
/** Até este nível a água ainda se espalha pela sala (a frente anda); dele em diante, cobre tudo e só escurece. */
export const NIVEL_QUE_COBRE = 40

/** O que basta para andar o nível: de onde, para onde, quão rápido e desde quando (`null` = parado). */
export interface SubidaDaAgua {
  base: number
  alvo: number
  porSegundo: number
  desde: number | null
}

/** A trava do nível (0 a `NIVEL_MAXIMO`; o que não é número vira 0): a regra, a store e a leitura do arquivo. */
export const nivelValido = (v: number): number => Math.min(NIVEL_MAXIMO, Math.max(0, Number.isFinite(v) ? v : 0))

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

/**
 * A subida do jogador: o nível do pacote, andando desde o instante dele (`em`, o relógio do mestre), como a do mestre.
 * Contar da chegada (`chegou`) atrasava a jogadora pela rede e recomeçava a conta a cada reenvio; a chegada só vale
 * para o pacote sem `em` (mestre antigo) ou com o relógio de um dos dois errado.
 */
export function subidaDoRecorte(r: RecorteDaEnchente, chegou: number): SubidaDaAgua {
  const em = r.em !== undefined && Number.isFinite(r.em) && Math.abs(chegou - r.em) <= RELOGIO_CONFIAVEL_MS ? r.em : chegou
  return { base: nivelValido(r.nivel), alvo: nivelValido(r.alvo), porSegundo: Math.max(0, r.porSegundo), desde: r.correndo === true ? em : null }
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

/** Da origem ao canto mais longe da casa: do meio dela, mais meia diagonal. */
const MEIA_DIAGONAL_DA_CASA = Math.SQRT1_2

/**
 * A distância da origem ao ponto conhecido mais longe da água (px): a jogadora mede a sala pelo que conhece, nunca
 * pela forma, e com a sala inteira à vista dá o `raioMaximo` do mestre (a mesma frente). A beira conhecida vale ponto a
 * ponto. A casa da beira fica de fora: o ponto da parede de baixo ou da direita cai na casa de FORA da sala
 * (`recorteDaArea` põe a casa pelo `floor`), e medir até o canto dela punha a frente da jogadora 28% adiantada.
 */
export function raioDoRecorte(origem: RegionPoint, recorte: Pick<RecorteDaAgua, 'celula' | 'celulas' | 'margens'>): number {
  const c = recorte.celula
  if (!(c > 0)) return 0
  let r = 0
  const daBeira = new Set<string>()
  for (const m of recorte.margens ?? []) {
    for (let i = 0; i + 1 < m.length; i += 2) {
      r = Math.max(r, Math.hypot(m[i] - origem.x, m[i + 1] - origem.y))
      daBeira.add(`${Math.floor(m[i] / c)},${Math.floor(m[i + 1] / c)}`)
    }
  }
  for (const chave of recorte.celulas ?? []) {
    if (daBeira.has(chave)) continue
    const [col, lin] = chave.split(',').map(Number)
    if (col === undefined || lin === undefined || !Number.isFinite(col) || !Number.isFinite(lin)) continue
    r = Math.max(r, Math.hypot((col + 0.5) * c - origem.x, (lin + 0.5) * c - origem.y) + c * MEIA_DIAGONAL_DA_CASA)
  }
  return r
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
  if (correndo) {
    saida.correndo = true
    saida.em = agora
  }
  if (origemConhecida) saida.origem = { x: origem.x, y: origem.y }
  return saida
}

// ---------- o lago preso à sala ----------

function mesmosPontos(a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean {
  return a.length === b.length && a.every((p, i) => p.x === b[i]?.x && p.y === b[i]?.y)
}

/**
 * O lago que enche segue a sala dele (`enchente.sala`): a sala movida, girada ou mudada leva a água junto, e o ralo anda
 * com o meio da sala. Quem chama compara o mapa de agora (`antes`) com o novo (a store, no mesmo lugar das paredes
 * presas): sem sala trocada, o mesmo mapa volta, sem conta.
 */
export function comLagosPresosAsSalas(antes: Pick<MapData, 'regions'>, depois: MapData): MapData {
  const aguas = depois.aguas
  if (antes.regions === depois.regions || aguas === undefined || !aguas.some((a) => a.enchente !== undefined)) return depois
  let mudou = false
  const novas = aguas.map((agua) => {
    const e = agua.enchente
    const sala = e === undefined ? undefined : depois.regions.find((r) => r.id === e.sala)
    if (e === undefined || sala === undefined || mesmosPontos(sala.points, agua.pontos)) return agua
    mudou = true
    const pontos = sala.points.map((p) => ({ x: p.x, y: p.y }))
    if (e.ralo === undefined) return { ...agua, pontos }
    const de = meioDosPontos(agua.pontos)
    const para = meioDosPontos(pontos)
    return { ...agua, pontos, enchente: { ...e, ralo: { x: e.ralo.x + para.x - de.x, y: e.ralo.y + para.y - de.y } } }
  })
  return mudou ? { ...depois, aguas: novas } : depois
}
