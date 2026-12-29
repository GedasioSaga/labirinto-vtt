/**
 * COGUMELOS QUE BRILHAM vistos de cima (29/12/2026): a moita de chapéus de tamanhos diferentes em cima de uma almofada de musgo. As outras
 * cores moram em `versoes/cogumelosQueBrilhamVersoes.ts`. O brilho tem chave e força na ficha. Material: nenhum.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import { MUSGO, porCogumelo, roida, type Cogumelo, type CorQueBrilha } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { elipse, uniao } from './formas'
import { ruido } from './motor'
import { AZUL_DA_GRUTA } from './oQueNasceNaCaverna'
import { quartosDoGiro } from './pipaDeitada'

/** Do fundo para a frente. */
const MOITA: readonly Cogumelo[] = [
  { x: -10, y: -14, raio: 7, alto: 15, pintas: 4 },
  { x: 19, y: -14, raio: 5.4, alto: 11, pintas: 3 },
  { x: 6, y: -8, raio: 10.6, alto: 24, pintas: 6, pe: [1, 3] },
  { x: -23, y: -3, raio: 6.2, alto: 13, pintas: 4 },
  { x: -9, y: 4, raio: 9, alto: 19, pintas: 5, pe: [1, 2] },
  { x: 23, y: 5, raio: 7.4, alto: 15, pintas: 4 },
  { x: 8, y: 14, raio: 6.6, alto: 12, pintas: 4 },
  { x: -21, y: 17, raio: 4.6, alto: 8, pintas: 3 },
  { x: 26, y: 18, raio: 3.8, alto: 6, pintas: 2 },
]

export const cogumelosDe = (cores: CorQueBrilha): MontarMovel => naPegada(1.2, 1, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const musgo = roida(uniao(elipse(-6, 0, 24, 21), elipse(14, 4, 17, 18)), 2.4, 4)
  o.sombra(musgo, 2, 0.2)
  o.bloco(musgo, 0, 2.4, MUSGO, 3, { camada: 1, bisel: 1.4, contorno: 0.36, pincel: (x, y, s) => { s[3] += ruido(x * 0.6, y * 0.6) * 0.34 + ruido(x * 0.14, y * 0.14) * 0.24 } })
  MOITA.forEach((cogumelo, i) => porCogumelo(o, q, cogumelo, cores, 20 + i * 3, 3))
})

export const montarCogumelosQueBrilham = cogumelosDe(AZUL_DA_GRUTA)
