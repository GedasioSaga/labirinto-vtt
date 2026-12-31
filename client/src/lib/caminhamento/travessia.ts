/**
 * QUEM ANDA SOZINHO SEM SER FICHA ATRAVESSA A PONTE DO RELEVO (31/12/2026): o morador e a gente da rua. A rede deles é plana e a ponte fica fechada
 * nela (`regras/relevo/paredes.ts`), então cada um vai a pé até a ponta, atravessa em linha reta sem perguntar às paredes, e segue pela rede do outro
 * lado. Puro: recebe as pontes já em px.
 */
import type { Point } from '../../pixi/world'
import { distancia, type PassagemNoCaminho } from './passagens'

/** Mora no figurante, da sessão: nunca vai ao arquivo nem à jogadora. */
export interface TravessiaDaPonte {
  /** O id da ponte. */
  readonly id: string
  /** Onde ele volta a andar pela rede. */
  readonly sai: Point
  /** `false` = ainda anda até a ponta. */
  readonly nela: boolean
}

/** Quanto a ponta recua para o chão, em casas: em cima dela a beira do barranco fica perto demais para um corpo. */
const RECUOS = [0, 0.5, 1, 1.5]

/** As pontes com cada ponta num lugar em que um corpo cabe, na linha da própria ponte. A que não tem chão livre num dos lados fica de fora. */
export function pontasLivres(passagens: readonly PassagemNoCaminho[], grid: number, livre: (p: Point) => boolean): PassagemNoCaminho[] {
  const recuar = (de: Point, contra: Point): Point | undefined => {
    const d = distancia(de, contra)
    if (d === 0) return undefined
    return RECUOS.map((k) => ({ x: de.x + ((de.x - contra.x) / d) * k * grid, y: de.y + ((de.y - contra.y) / d) * k * grid })).find(livre)
  }
  return passagens.flatMap(({ id, a, b }) => {
    const [daqui, dali] = [recuar(a, b), recuar(b, a)]
    return daqui === undefined || dali === undefined ? [] : [{ id, a: daqui, b: dali }]
  })
}

/** Um passo em cima da ponte. */
export function passoNaPonte(de: Point, sai: Point, passo: number): { readonly para: Point; readonly chegou: boolean } {
  const falta = distancia(de, sai)
  if (falta <= passo) return { para: { x: sai.x, y: sai.y }, chegou: true }
  return { para: { x: de.x + ((sai.x - de.x) / falta) * passo, y: de.y + ((sai.y - de.y) / falta) * passo }, chegou: false }
}
