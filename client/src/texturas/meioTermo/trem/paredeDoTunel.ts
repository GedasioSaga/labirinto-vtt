/**
 * A PEDRA DO TÚNEL (28/12/2026): o que a passageira vê em volta do vagão, dentro do morro. Um ladrilho que emenda dos quatro lados: blocos
 * arredondados em tons próximos, com a luz em cima e a sombra embaixo. Sem contorno e sem fileira: rocha cortada não é parede de tijolo.
 */
import { comAlfa, mistura, type Pincel, sorteio } from './comum'

export const CASAS_DA_PEDRA = 8
const PX_POR_CASA = 64
/** A cor de base, que segura o lugar enquanto o ladrilho não fica pronto. */
export const PEDRA = '#473f47'
const LUZ = '#8d7f7b'
const FUNDO = '#271f2a'
const MANCHAS = 40
const BLOCOS = 170

/** Desenha também do outro lado do ladrilho o que passa da borda. */
function emendado(g: Pincel, x: number, y: number, raio: number, desenhar: () => void): void {
  for (const dx of [-CASAS_DA_PEDRA, 0, CASAS_DA_PEDRA]) {
    for (const dy of [-CASAS_DA_PEDRA, 0, CASAS_DA_PEDRA]) {
      const [ex, ey] = [x + dx, y + dy]
      if (ex + raio < 0 || ey + raio < 0 || ex - raio > CASAS_DA_PEDRA || ey - raio > CASAS_DA_PEDRA) continue
      g.save()
      g.translate(ex, ey)
      desenhar()
      g.restore()
    }
  }
}

/** Um bloco de cantos roídos, em volta do zero. */
function bloco(g: Pincel, pontas: readonly (readonly [number, number])[], escala: number, cor: string): void {
  g.beginPath()
  pontas.forEach(([x, y], i) => {
    const [px, py] = pontas[(i + 1) % pontas.length]
    const meio = [((x + px) / 2) * escala, ((y + py) / 2) * escala] as const
    if (i === 0) g.moveTo(...meio)
    else g.quadraticCurveTo(x * escala, y * escala, ...meio)
  })
  const [[x0, y0], [x1, y1]] = pontas
  g.quadraticCurveTo(x0 * escala, y0 * escala, ((x0 + x1) / 2) * escala, ((y0 + y1) / 2) * escala)
  g.fillStyle = cor
  g.fill()
}

/** `null` = sem canvas (teste). */
export function pintarParedeDoTunel(): HTMLCanvasElement | null {
  const tela = document.createElement('canvas')
  tela.width = CASAS_DA_PEDRA * PX_POR_CASA
  tela.height = CASAS_DA_PEDRA * PX_POR_CASA
  const g = tela.getContext('2d')
  if (g === null) return null
  g.scale(PX_POR_CASA, PX_POR_CASA)
  g.fillStyle = PEDRA
  g.fillRect(0, 0, CASAS_DA_PEDRA, CASAS_DA_PEDRA)
  const r = sorteio(7301)
  const lugar = (): [number, number] => [r() * CASAS_DA_PEDRA, r() * CASAS_DA_PEDRA]

  for (let i = 0; i < BLOCOS; i += 1) {
    const [x, y] = lugar()
    const raio = 0.28 + r() * r() * 0.85
    const lados = 6 + Math.floor(r() * 3)
    const giro = r() * 6.3
    const pontas = Array.from({ length: lados }, (_, k) => {
      const [ang, longe] = [giro + (k / lados) * Math.PI * 2, raio * (0.72 + r() * 0.38)]
      return [Math.cos(ang) * longe, Math.sin(ang) * longe] as const
    })
    const tom = r() < 0.5 ? mistura(PEDRA, FUNDO, r() * 0.4) : mistura(PEDRA, LUZ, r() * 0.22)
    emendado(g, x, y, raio * 1.3, () => {
      g.translate(0.05, 0.08)
      bloco(g, pontas, 1.06, comAlfa(FUNDO, 0.42))
      g.translate(-0.05, -0.08)
      bloco(g, pontas, 1, tom)
      g.translate(-raio * 0.1, -raio * 0.14)
      bloco(g, pontas, 0.66, comAlfa(LUZ, 0.13))
    })
  }

  // Por cima, manchas largas: juntam os blocos numa rocha só e tiram a cara de calçada.
  for (let i = 0; i < MANCHAS; i += 1) {
    const [x, y] = lugar()
    const raio = 0.8 + r() * 1.6
    const funda = r() < 0.65
    const cor = funda ? FUNDO : LUZ
    emendado(g, x, y, raio, () => {
      const d = g.createRadialGradient(0, 0, 0, 0, 0, raio)
      d.addColorStop(0, comAlfa(cor, funda ? 0.3 : 0.12))
      d.addColorStop(1, comAlfa(cor, 0))
      g.fillStyle = d
      g.fillRect(-raio, -raio, raio * 2, raio * 2)
    })
  }
  return tela
}
