import type { Container, Ticker } from 'pixi.js'

/**
 * D4 (plano de unificação do combate, 10/11/2026): o IMPACTO NA FICHA do
 * mapa, o mesmo módulo no editor do mestre (`PixiCanvas.tsx`) e na tela do
 * jogador (`PlayerView.tsx`). Quem desenha as fichas registra uma busca
 * (tokenId -> o invólucro da ficha, `TokensRenderer.involucroDe`) e o relógio
 * da tela; os efeitos da batalha (`EfeitosDaBatalha.tsx`, DOM) pedem:
 *
 *   recuarFicha  a ficha atingida recua ~10 px (na direção do golpe) em 90 ms
 *                e volta em 180 ms (o clarão de ~90 ms é do DOM, por cima);
 *   tombarFicha  a ficha que caiu tomba 12° em 320 ms e fica esmaecida até
 *                levantar (`levantarFicha`, `levantarTodas`);
 *   acertarCaidas  quem a tela sabe que está no chão (a página recarregada, a
 *                cura, o Desfazer), sem animação. `porCaidasNasTelas` repete isso
 *                na ficha que o desenho acabou de criar.
 *
 * Mexe só no `pivot`, na `rotation` e no `tint` do invólucro: o desenho das
 * fichas escreve a posição e o alpha dele a cada quadro, e nenhum dos três.
 * Movimento reduzido: sem recuo nem giro; a queda só esmaece.
 *
 * O `EfeitosDaBatalha` também entra no site do Lobby, que não leva o motor de
 * desenho: daqui só saem TIPOS do Pixi. O clarão desenhado mora em `claraoNaFicha.ts`.
 */

export type BuscaDaFicha = (tokenId: string) => Container | null
type Relogio = Pick<Ticker, 'add' | 'remove'>

interface TelaDasFichas {
  buscar: BuscaDaFicha
  relogio: Relogio
}

const telas = new Set<TelaDasFichas>()
const caidas = new Set<string>()
/** Os desenhos já deitados: o que nasce depois (a página recarregada, o zoom que refaz a ficha) ainda não está aqui. */
const deitados = new WeakSet<Container>()
/** Movimento reduzido: a queda só esmaece. */
let semGiro = false

const RECUO_PX = 10
const RECUO_IDA_MS = 90
const RECUO_VOLTA_MS = 180
const TOMBO_RAD = (12 * Math.PI) / 180
const TOMBO_MS = 320
/** A ficha caída: o disco escurece (o tint multiplica), sem sumir. */
const TINTA_DA_CAIDA = 0x8a8a8a
const SEM_TINTA = 0xffffff

/** O recuo que vale em cada ficha: o golpe novo toma o lugar do que ainda voltava. */
const recuoDaVez = new WeakMap<Container, number>()

/** Saída forte (a mesma intenção da `cubic-bezier(0.23, 1, 0.32, 1)` do DOM). */
const saida = (t: number) => 1 - Math.pow(1 - t, 5)

/** Registra as fichas de uma tela. Devolve o "desregistrar" (chame ao desmontar). */
export function registrarFichasDoImpacto(buscar: BuscaDaFicha, relogio: Relogio): () => void {
  const tela: TelaDasFichas = { buscar, relogio }
  telas.add(tela)
  return () => {
    telas.delete(tela)
  }
}

/** A escala da tela no invólucro (o zoom do mapa): 10 px na tela, não no mundo. */
function escalaNaTela(ficha: Container): number {
  const pai = ficha.parent
  if (pai === null) return 1
  const { a, b } = pai.worldTransform
  return Math.hypot(a, b) || 1
}

/** Toca `passo(0..1)` no relógio da tela por `ms`; termina chamando `passo(1)`. */
export function tocar(relogio: Relogio, ms: number, passo: (t: number) => void, fim?: () => void) {
  const inicio = performance.now()
  const quadro = () => {
    const t = Math.min(1, (performance.now() - inicio) / ms)
    passo(t)
    if (t >= 1) {
      relogio.remove(quadro)
      fim?.()
    }
  }
  relogio.add(quadro)
}

/**
 * A ficha atingida recua. `direcao` = de onde veio o golpe para o alvo (px da
 * tela, qualquer tamanho); `null` = para a direita.
 */
export function recuarFicha(tokenId: string, direcao: { x: number; y: number } | null, reduzido: boolean) {
  if (reduzido) return
  const comprimento = direcao === null ? 0 : Math.hypot(direcao.x, direcao.y)
  const ux = comprimento > 0 && direcao !== null ? direcao.x / comprimento : 1
  const uy = comprimento > 0 && direcao !== null ? direcao.y / comprimento : 0
  for (const tela of telas) {
    const ficha = tela.buscar(tokenId)
    if (ficha === null || ficha.destroyed) continue
    const escala = escalaNaTela(ficha)
    const dx = (RECUO_PX * ux) / escala
    const dy = (RECUO_PX * uy) / escala
    const vez = (recuoDaVez.get(ficha) ?? 0) + 1
    recuoDaVez.set(ficha, vez)
    // O pivot ao contrário empurra o desenho para o lado do recuo.
    const por = (k: number) => {
      if (!ficha.destroyed && recuoDaVez.get(ficha) === vez) ficha.pivot.set(-dx * k, -dy * k)
    }
    tocar(tela.relogio, RECUO_IDA_MS, (t) => por(saida(t)), () =>
      tocar(tela.relogio, RECUO_VOLTA_MS, (t) => por(1 - saida(t))),
    )
  }
}

/** A ficha em cada tela que a mostra agora, com o relógio da tela. */
export function fichaNasTelas(tokenId: string): { ficha: Container; relogio: Relogio }[] {
  return [...telas].flatMap(({ buscar, relogio }) => {
    const ficha = buscar(tokenId)
    return ficha === null || ficha.destroyed ? [] : [{ ficha, relogio }]
  })
}

/** A ficha caiu: tomba 12° e fica esmaecida até levantar. */
export function tombarFicha(tokenId: string, reduzido: boolean) {
  caidas.add(tokenId)
  semGiro = reduzido
  for (const tela of telas) {
    const ficha = tela.buscar(tokenId)
    if (ficha === null || ficha.destroyed) continue
    ficha.tint = TINTA_DA_CAIDA
    deitados.add(ficha)
    if (reduzido) continue
    const de = ficha.rotation
    tocar(tela.relogio, TOMBO_MS, (t) => {
      if (!ficha.destroyed && caidas.has(tokenId)) ficha.rotation = de + (TOMBO_RAD - de) * saida(t)
    })
  }
}

/** A ficha voltou (curada, ou é a vez dela): de pé e com a cor de volta, na hora. */
export function levantarFicha(tokenId: string) {
  if (!caidas.delete(tokenId)) return
  for (const tela of telas) {
    const ficha = tela.buscar(tokenId)
    if (ficha === null || ficha.destroyed) continue
    ficha.rotation = 0
    ficha.tint = SEM_TINTA
    deitados.delete(ficha)
  }
}

/** Deita, sem animação, o desenho de quem já caiu. Chame depois de desenhar as fichas: sai na hora quando ninguém caiu. */
export function porCaidasNasTelas() {
  if (caidas.size === 0) return
  for (const tokenId of caidas) {
    for (const { ficha } of fichaNasTelas(tokenId)) {
      if (deitados.has(ficha)) continue
      deitados.add(ficha)
      ficha.tint = TINTA_DA_CAIDA
      if (!semGiro) ficha.rotation = TOMBO_RAD
    }
  }
}

/** Quem a tela sabe que está sem vida e sem quem o segure. */
export interface NoChao {
  /** Deitados no mapa. */
  deitadas: readonly string[]
  /** A ficha da vez, sem vida: de pé se já estava assim quando a vez chegou, no chão se caiu nela. `null` = a da vez tem vida. */
  daVez: string | null
  /** Quem tem carta na luta. */
  naLuta: readonly string[]
  /** Quem está fora da luta e esta tela sabe que tem vida. */
  foraDePe: readonly string[]
}

/**
 * Quem saiu de `deitadas` levanta, quem entrou deita na hora. A da vez fica como está, e quem deixou a luta caído também, até
 * voltar a ter vida ou a batalha acabar (`levantarTodas`).
 */
export function acertarCaidas({ deitadas, daVez, naLuta, foraDePe }: NoChao, reduzido: boolean) {
  const devem = new Set(deitadas)
  const podeLevantar = new Set([...naLuta, ...foraDePe])
  for (const tokenId of [...caidas]) if (podeLevantar.has(tokenId) && !devem.has(tokenId) && tokenId !== daVez) levantarFicha(tokenId)
  for (const tokenId of devem) caidas.add(tokenId)
  semGiro = reduzido
  porCaidasNasTelas()
}

/** A batalha acabou: todas de pé. */
export function levantarTodas() {
  for (const tokenId of [...caidas]) levantarFicha(tokenId)
}
