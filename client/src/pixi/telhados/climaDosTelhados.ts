/** As tintas do clima no telhado: a faixa de luz da telha molhada, a manta de neve e o tom da telha encharcada (saíram do `telhadosRenderer.ts`). */
import { FillGradient } from 'pixi.js'
import { AJUSTE_DO_CHAO_MOLHADO } from '../../lib/chaoMolhado'

let gradienteDoBrilho: FillGradient | null = null
let gradienteDaNeve: FillGradient | null = null

/** A faixa de luz na diagonal (a telha molhada pega o céu), no espaço da forma (0 a 1). */
export function brilhoDoTelhado(): FillGradient {
  const { brilho } = AJUSTE_DO_CHAO_MOLHADO.telhado
  gradienteDoBrilho ??= new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
    textureSpace: 'local',
    colorStops: [
      { offset: 0, color: 'rgba(214,228,255,0)' },
      { offset: 0.34, color: 'rgba(214,228,255,0)' },
      { offset: 0.46, color: `rgba(214,228,255,${brilho})` },
      { offset: 0.58, color: 'rgba(214,228,255,0)' },
      { offset: 0.72, color: `rgba(214,228,255,${brilho * 0.4})` },
      { offset: 0.8, color: 'rgba(214,228,255,0)' },
      { offset: 1, color: 'rgba(214,228,255,0)' },
    ],
  })
  return gradienteDoBrilho
}

/** A neve no telhado: mais clara no alto (o lado do sol), sem ser um branco chapado. */
export function neveDoTelhado(): FillGradient {
  gradienteDaNeve ??= new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 0.35, y: 1 },
    textureSpace: 'local',
    colorStops: [
      { offset: 0, color: 'rgba(246,248,252,0.95)' },
      { offset: 0.5, color: 'rgba(236,241,248,0.82)' },
      { offset: 1, color: 'rgba(222,229,240,0.7)' },
    ],
  })
  return gradienteDaNeve
}

/** A tinta da telha molhada no nível `molhado` (0 = sem tinta). */
export function tintaMolhada(molhado: number): number {
  const [r, g, b] = AJUSTE_DO_CHAO_MOLHADO.telhado.tintaMolhada
  const canal = (alvo: number) => Math.round(255 * (1 - (1 - alvo) * Math.min(1, Math.max(0, molhado))))
  return (canal(r) << 16) | (canal(g) << 8) | canal(b)
}
