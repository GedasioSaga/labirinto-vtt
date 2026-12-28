/**
 * A LUZ DO PÓRTICO DETECTOR (28/12/2026): os dois postes acendem em vermelho e o chão entre eles recebe o clarão. Pulsa uma vez a
 * cada 0,8 s, longe do piscar rápido que faz mal a quem tem fotossensibilidade; com movimento reduzido fica acesa, sem pulsar. Tudo
 * é função do instante: um quadro atrasado não muda o desenho.
 */
import type { Camera } from '../canhao/tintaDoCanhao'
import { PLANTA_DO_PORTICO } from '../../regras/detectorDeMetais'
import type { Prop } from '../../types/map'

const PULSO_S = 0.8
const ACENDE_S = 0.09
const APAGA_S = 0.32
/** O ponto mais fraco do pulso: não chega a apagar. */
const PISO_DO_PULSO = 0.34
/** Sem pulso, a luz parada cansa menos se não for a do pico. */
const FORCA_CALMA = 0.8

const VERMELHO = '255, 42, 32'
const MIOLO = '255, 164, 146'
/** Quanto o poste sobe na tela quando a peça está em 3/4, em casas da planta. */
const POSTE_EM_PE = 1.3

const saida = (u: number): number => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3

/** A força da luz, de 0 a 1, `passou` segundos depois de acender e faltando `falta` para apagar. */
export function forcaDaLuz(passou: number, falta: number, calmo: boolean): number {
  if (passou < 0 || falta <= 0) return 0
  const pulso = calmo ? FORCA_CALMA : PISO_DO_PULSO + (1 - PISO_DO_PULSO) * (0.5 + 0.5 * Math.cos((2 * Math.PI * passou) / PULSO_S))
  return pulso * saida(passou / ACENDE_S) * saida(falta / APAGA_S)
}

/** Um clarão redondo achatado: cheio no meio e nada na beira. */
function clarao(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alfa: number): void {
  if (!(rx > 0) || !(ry > 0)) return
  c.save()
  c.translate(x, y)
  c.scale(1, ry / rx)
  const tinta = c.createRadialGradient(0, 0, 0, 0, 0, rx)
  tinta.addColorStop(0, `rgba(${VERMELHO}, ${alfa})`)
  tinta.addColorStop(0.45, `rgba(${VERMELHO}, ${alfa * 0.42})`)
  tinta.addColorStop(1, `rgba(${VERMELHO}, 0)`)
  c.fillStyle = tinta
  c.fillRect(-rx, -rx, rx * 2, rx * 2)
  c.restore()
}

/** A luz de um pórtico, com `forca` de 0 a 1. `emPe` = a peça está desenhada em 3/4 e sem giro: o poste sobe na tela. */
export function desenharLuz(c: CanvasRenderingContext2D, cam: Camera, portico: Prop, grid: number, forca: number, emPe: boolean): void {
  if (forca <= 0) return
  // Uma casa da planta, em px de tela, em cada direção: o pórtico esticado estica a luz.
  const [ux, uy] = [(portico.width / PLANTA_DO_PORTICO.largura) * cam.escala, (portico.height / PLANTA_DO_PORTICO.altura) * cam.escala]
  const casa = grid * cam.escala
  const meia = PLANTA_DO_PORTICO.altura / 2
  const alto = emPe ? POSTE_EM_PE * ux : 0
  c.save()
  c.translate(cam.x + portico.x * cam.escala, cam.y + portico.y * cam.escala)
  c.rotate(((portico.rotation ?? 0) * Math.PI) / 180)
  const alcance = PLANTA_DO_PORTICO.poste * ux + casa * 0.62
  clarao(c, 0, 0, alcance, alcance * 0.72, 0.46 * forca)
  for (const lado of [-1, 1]) {
    const x = lado * PLANTA_DO_PORTICO.poste * ux
    const [topo, pe] = [-meia * 0.72 * uy - alto, meia * 0.72 * uy]
    clarao(c, x, (topo + pe) / 2, casa * 0.4, (pe - topo) / 2 + casa * 0.32, 0.85 * forca)
    const largura = 0.075 * ux
    c.fillStyle = `rgba(${MIOLO}, ${0.95 * forca})`
    c.beginPath()
    c.roundRect(x - largura / 2, topo, largura, pe - topo, largura / 2)
    c.fill()
  }
  c.restore()
}
