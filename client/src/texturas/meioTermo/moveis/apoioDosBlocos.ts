/**
 * OS BLOCOS DA PILHA (28/12/2026): o que os veículos leves e os aparelhos de hoje dividem ao desenhar em fatias
 * (`pilhaDeFatias.ts`): o bloco de uma cor só e a pilha levada para um lugar girado. As medidas são em px já na escala.
 */
import type { Rgb } from '../../ruido'
import { lisa } from './apoioDasReferencias'
import { levada, type Lugar } from './apoioDosCaixotes'
import type { Forma } from './formas'
import type { MaterialDaPeca, Textura } from './motor'
import { alturas, type Fatiador } from './pilhaDeFatias'

/** Uma forma de `z0` a `z1` num material só (uma cor vale por liso), com o alto aparado. */
export function bloco(f: Fatiador, forma: Forma, z0: number, z1: number, cor: Rgb | MaterialDaPeca, k: number, semente: number, tex?: Textura): void {
  const mat: MaterialDaPeca = 'classe' in cor ? cor : { classe: 'liso', rgb: cor }
  for (const z of alturas(z0, z1, 1.4 * k)) {
    const topo = z >= z1 - 1e-6
    f.fatia(1, z, forma, mat, topo ? { tabua: 0, bisel: 0.9 * k, contorno: 0.32, textura: tex, semente } : lisa(0.9, tex, semente + 1))
  }
}

/** A mesma pilha com tudo levado para `lugar`: a textura continua a receber o ponto antes de levar. */
export function pilhaNoLugar(f: Fatiador, lugar: Lugar): Fatiador {
  const { x: dx, y: dy, ang } = lugar
  if (dx === 0 && dy === 0 && ang === 0) return f
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return {
    q: f.q,
    fatia(camada, z, forma, mat, o) {
      const { textura } = o
      f.fatia(camada, z, levada(forma, lugar), mat, textura === undefined ? o : { ...o, textura: (u, v, x, y, p, s, escala) => textura(u, v, (x - dx) * co + (y - dy) * si, (y - dy) * co - (x - dx) * si, p, s, escala) })
    },
    fechar: () => f.fechar(),
  }
}
