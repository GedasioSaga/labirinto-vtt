import { Graphics } from 'pixi.js'
import type { RuaNoPintor } from '../../texturas/cidade/pintor'
import type { ChaoDaRua } from '../../regras/cidade/ruas'

/** O tom de cada chão de rua já calçado, medido no azulejo do pintor: a pedra entra por cima e a cor não pula. */
const TINTA_DA_RUA: Readonly<Record<ChaoDaRua, number>> = { paralelepipedo: 0x938b7f, cascalho: 0xa99879, 'terra-batida': 0xab9e6f, lajotas: 0xaaa395 }

/** As ruas do pintor num tom liso, em casas da grade: o que se vê na hora, até a pedra chegar por cima. */
export function ruasLisas(ruas: readonly RuaNoPintor[]): Graphics {
  const g = new Graphics()
  for (const { linha, largura, pintada } of ruas) {
    if (pintada === undefined) continue
    g.poly(linha.map(([x, y]) => ({ x, y })), false)
    g.stroke({ width: largura, color: TINTA_DA_RUA[pintada], join: 'round', cap: 'round' })
  }
  return g
}
