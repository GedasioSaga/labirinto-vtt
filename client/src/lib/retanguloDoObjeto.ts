import type { Prop } from '../types/map'
import { rotationToRadians } from './itemTransform'

/**
 * O RETÂNGULO DO OBJETO, girado e no tamanho do mapa: a conta de quem mede até a beira da peça, e não até o centro. Mora
 * sozinha porque o alcance pelo objeto (`obstaculosDeObjeto.ts`) também a usa, e o `itemNoMapa.ts`, que a reexporta, já
 * chega lá pelos imports dele: importar dali faria um ciclo novo.
 */

type Lugar = Pick<Prop, 'x' | 'y' | 'rotation'>
type Retangulo = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>
interface Ponto {
  x: number
  y: number
}

/** O ponto no sistema do objeto (sem a rotação dele), com o centro na origem. */
function pontoNoObjeto(prop: Lugar, ponto: Ponto): Ponto {
  const angulo = -rotationToRadians(prop.rotation)
  const dx = ponto.x - prop.x
  const dy = ponto.y - prop.y
  return { x: dx * Math.cos(angulo) - dy * Math.sin(angulo), y: dx * Math.sin(angulo) + dy * Math.cos(angulo) }
}

/** O contrário: do sistema do objeto para o mapa. */
export function pontoDoObjetoNoMapa(prop: Lugar, local: Ponto): Ponto {
  const angulo = rotationToRadians(prop.rotation)
  return { x: prop.x + local.x * Math.cos(angulo) - local.y * Math.sin(angulo), y: prop.y + local.x * Math.sin(angulo) + local.y * Math.cos(angulo) }
}

/** O ponto do retângulo do objeto (girado) mais perto de `ponto`; o próprio ponto, se ele está dentro. */
export function pontoMaisPertoDoObjeto(prop: Retangulo, ponto: Ponto): Ponto {
  const local = pontoNoObjeto(prop, ponto)
  return pontoDoObjetoNoMapa(prop, { x: Math.min(Math.max(local.x, -prop.width / 2), prop.width / 2), y: Math.min(Math.max(local.y, -prop.height / 2), prop.height / 2) })
}

/** Distância do ponto ao retângulo do objeto (girado); 0 dentro dele. */
export function distanciaAoObjeto(prop: Retangulo, ponto: Ponto): number {
  const local = pontoNoObjeto(prop, ponto)
  const fora = (valor: number, metade: number): number => Math.max(Math.abs(valor) - metade, 0)
  return Math.hypot(fora(local.x, prop.width / 2), fora(local.y, prop.height / 2))
}
