/**
 * O DESLIZE DA ESTÁTUA NO MAPA (01/12, a sobra (a) das "Estátuas no mapa"):
 * empurrada ou puxada, a estátua não pula para a casa nova; ela desliza até lá
 * em `DESLIZE_DA_ESTATUA_MS`, na curva de uma pedra pesada (custa a sair do
 * lugar e para firme, sem passar do ponto), e a ficha que empurra anda junto,
 * na mesma curva e no mesmo relógio (`player/tokenGlide.ts`, `curva`).
 *
 * Puro, sem Pixi: quem desenha (a tela do jogador, `player/estatuasDeslizando.ts`,
 * e o editor do mestre, `pixi/PixiCanvas.tsx`) pergunta a cada redesenho "quem
 * andou uma casa?" e, a cada quadro do deslize, "quanto falta?". Parado, nada
 * disto roda: o custo por quadro existe só durante os 240 ms.
 */

/** Duração do deslize: a do passo da ficha (`TOKEN_GLIDE_MS`), dentro do teto de 250 ms. */
export const DESLIZE_DA_ESTATUA_MS = 240

/**
 * A curva da pedra pesada: o ease-in-out forte da casa para movimento na tela,
 * `cubic-bezier(0.77, 0, 0.175, 1)` (skill `animate`). Custa a sair do lugar
 * (o peso) e assenta firme. Os dois pontos de controle com y em [0, 1]
 * garantem que ela nunca passa do ponto nem volta.
 */
export const CURVA_DE_PESO: readonly [number, number, number, number] = [0.77, 0, 0.175, 1]

/** Um ponto do mapa, em px de mundo. */
export interface PontoDoDeslize {
  x: number
  y: number
}

/** Uma estátua deslizando agora: de onde, para onde e desde quando (no relógio de `performance.now()`). */
export interface DeslizeDaEstatua {
  de: PontoDoDeslize
  para: PontoDoDeslize
  inicio: number
  /** Emendado num deslize em curso (outro empurrão antes de assentar): velocidade constante, sem frear e arrancar de novo. */
  linear?: true
}

const bezier = (a: number, b: number, s: number): number => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s
const derivada = (a: number, b: number, s: number): number => 3 * (1 - s) * (1 - s) * a + 6 * (1 - s) * s * (b - a) + 3 * s * s * (1 - b)

/** A curva de peso em `t` (0 a 1 do tempo): quanto do caminho já foi (0 a 1). */
export function curvaDePeso(t: number): number {
  if (!(t > 0)) return 0
  if (t >= 1) return 1
  const [x1, y1, x2, y2] = CURVA_DE_PESO
  // Acha o parâmetro s com x(s) = t: Newton, e a bisseção quando a derivada some.
  let s = t
  for (let i = 0; i < 8; i += 1) {
    const erro = bezier(x1, x2, s) - t
    if (Math.abs(erro) < 1e-6) return bezier(y1, y2, s)
    const d = derivada(x1, x2, s)
    if (Math.abs(d) < 1e-6) break
    s -= erro / d
  }
  let baixo = 0
  let alto = 1
  s = t
  for (let i = 0; i < 30; i += 1) {
    const x = bezier(x1, x2, s)
    if (Math.abs(x - t) < 1e-6) break
    if (x < t) baixo = s
    else alto = s
    s = (baixo + alto) / 2
  }
  return bezier(y1, y2, s)
}

/** Onde a estátua está em `agora`; `fim` quando já chegou (e aí está exatamente em `para`). */
export function posicaoNoDeslize(deslize: DeslizeDaEstatua, agora: number): PontoDoDeslize & { fim: boolean } {
  const passou = agora - deslize.inicio
  if (passou >= DESLIZE_DA_ESTATUA_MS) return { x: deslize.para.x, y: deslize.para.y, fim: true }
  const t = Math.max(0, passou) / DESLIZE_DA_ESTATUA_MS
  const k = deslize.linear ? t : curvaDePeso(t)
  return { x: deslize.de.x + (deslize.para.x - deslize.de.x) * k, y: deslize.de.y + (deslize.para.y - deslize.de.y) * k, fim: false }
}

/** Meio px: o arredondamento de quem grava a posição não conta como passo nem como desvio. */
const FOLGA_PX = 0.5

/** De `de` a `para` é exatamente uma casa de lado (nunca na diagonal), como o empurrão anda? */
export function umaCasaDeLado(de: PontoDoDeslize, para: PontoDoDeslize, grade: number): boolean {
  if (!(grade > 0)) return false
  const dx = Math.abs(para.x - de.x)
  const dy = Math.abs(para.y - de.y)
  return (Math.abs(dx - grade) <= FOLGA_PX && dy <= FOLGA_PX) || (Math.abs(dy - grade) <= FOLGA_PX && dx <= FOLGA_PX)
}

/** O que cada tela guarda entre um redesenho e outro: onde viu cada estátua e quem desliza. */
export interface RastroDasEstatuas {
  /** O mapa do último redesenho: trocou de mapa (de cena), nada desliza. */
  mapaId: string | null
  /** Onde cada estátua estava no último redesenho. */
  posicoes: Map<string, PontoDoDeslize>
  /** As que deslizam agora, por id. Parada, a estátua não tem entrada. */
  deslizes: Map<string, DeslizeDaEstatua>
}

export function criarRastroDasEstatuas(): RastroDasEstatuas {
  return { mapaId: null, posicoes: new Map(), deslizes: new Map() }
}

export interface ComoAcompanhar {
  grade: number
  mapaId: string
  agora: number
  /** Esta estátua pode deslizar agora? (movimento reduzido, a mão do mestre: não). */
  animar: (id: string) => boolean
}

/**
 * Um redesenho: as estátuas como estão agora. A que andou uma casa de lado
 * começa a deslizar de onde estava desenhada (no meio de outro deslize, de
 * onde ele está, sem voltar); a que andou de outro jeito, ou não pode
 * animar, vai direto. Devolve os ids que começaram a deslizar agora.
 */
export function acompanharEstatuas(rastro: RastroDasEstatuas, estatuas: readonly { id: string; x: number; y: number }[], como: ComoAcompanhar): string[] {
  const { grade, mapaId, agora, animar } = como
  if (rastro.mapaId !== mapaId) {
    rastro.mapaId = mapaId
    rastro.posicoes.clear()
    rastro.deslizes.clear()
  }
  const comecaram: string[] = []
  const vistas = new Set<string>()
  for (const { id, x, y } of estatuas) {
    vistas.add(id)
    const antes = rastro.posicoes.get(id)
    rastro.posicoes.set(id, { x, y })
    if (antes === undefined || (Math.abs(antes.x - x) <= FOLGA_PX && Math.abs(antes.y - y) <= FOLGA_PX)) continue
    const emCurso = rastro.deslizes.get(id)
    if (!umaCasaDeLado(antes, { x, y }, grade) || !animar(id)) {
      rastro.deslizes.delete(id)
      continue
    }
    const emenda = emCurso === undefined ? null : posicaoNoDeslize(emCurso, agora)
    const de = emenda !== null && !emenda.fim ? emenda : antes
    rastro.deslizes.set(id, { de: { x: de.x, y: de.y }, para: { x, y }, inicio: agora, ...(de === emenda ? { linear: true as const } : {}) })
    comecaram.push(id)
  }
  for (const id of rastro.posicoes.keys()) {
    if (vistas.has(id)) continue
    rastro.posicoes.delete(id)
    rastro.deslizes.delete(id)
  }
  return comecaram
}

/** Um quadro: quanto cada estátua em deslize está fora do lugar final (`dx`, `dy`), e as que chegaram saem. */
export function avancarDeslizes(rastro: RastroDasEstatuas, agora: number): { emCurso: { id: string; dx: number; dy: number }[]; chegaram: string[] } {
  const emCurso: { id: string; dx: number; dy: number }[] = []
  const chegaram: string[] = []
  for (const [id, deslize] of rastro.deslizes) {
    const onde = posicaoNoDeslize(deslize, agora)
    if (onde.fim) {
      rastro.deslizes.delete(id)
      chegaram.push(id)
      continue
    }
    emCurso.push({ id, dx: onde.x - deslize.para.x, dy: onde.y - deslize.para.y })
  }
  return { emCurso, chegaram }
}

/**
 * QUEM EMPURRA ACOMPANHA: a ficha que deu o mesmo passo de uma estátua que
 * começou a deslizar, e foi parar encostada nela (atrás, empurrando; na
 * frente, puxando), desliza na curva da pedra. `de` = onde a ficha estava desenhada.
 */
export function deslizeQueAFichaAcompanha(rastro: RastroDasEstatuas, de: PontoDoDeslize | null, para: PontoDoDeslize, grade: number): DeslizeDaEstatua | null {
  if (de === null || rastro.deslizes.size === 0 || !umaCasaDeLado(de, para, grade)) return null
  const px = para.x - de.x
  const py = para.y - de.y
  for (const deslize of rastro.deslizes.values()) {
    const sx = deslize.para.x - deslize.de.x
    const sy = deslize.para.y - deslize.de.y
    if (Math.abs(sx - px) > FOLGA_PX || Math.abs(sy - py) > FOLGA_PX) continue
    const atras = Math.abs(deslize.para.x - px - para.x) <= FOLGA_PX && Math.abs(deslize.para.y - py - para.y) <= FOLGA_PX
    const naFrente = Math.abs(deslize.para.x + px - para.x) <= FOLGA_PX && Math.abs(deslize.para.y + py - para.y) <= FOLGA_PX
    if (atras || naFrente) return deslize
  }
  return null
}
