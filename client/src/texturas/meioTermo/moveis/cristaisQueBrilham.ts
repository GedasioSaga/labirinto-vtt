/**
 * CRISTAIS QUE BRILHAM vistos de cima (29/12/2026): o feixe de cristais de seis faces que sai da rocha, os do meio mais altos e os da beira
 * tombados para fora. A cor é a versão (`versoes/cristaisQueBrilhamVersoes.ts`), e a rocha do pé, o material `pedra`.
 *
 * O brilho tem chave e força na ficha (`luzesDosModernos.ts`): aqui é só a pedra.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import { contornoDaPedra, porCristal, porPedrinhas, porRocha, tonsDaPedra, type CorQueBrilha, type Cristal } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { AZUL_DA_GRUTA } from './oQueNasceNaCaverna'
import { quartosDoGiro } from './pipaDeitada'

/** Do fundo para a frente: quem está mais ao sul cobre quem está atrás. */
const FEIXE: readonly Cristal[] = [
  { x: -9, y: -13, rumo: 250, anda: 10, raio: 6.2, alto: 34 },
  { x: 11, y: -12, rumo: 305, anda: 11, raio: 5.4, alto: 30 },
  { x: 0, y: -2, rumo: 262, anda: 5, raio: 8.6, alto: 52 },
  { x: -18, y: -1, rumo: 188, anda: 14, raio: 6.4, alto: 32 },
  { x: 17, y: 1, rumo: 350, anda: 15, raio: 7, alto: 36 },
  { x: -8, y: 11, rumo: 128, anda: 9, raio: 5.6, alto: 26 },
  { x: 8, y: 13, rumo: 62, anda: 8, raio: 4.8, alto: 20 },
]

export const cristaisDe = (cores: CorQueBrilha): MontarMovel => naPegada(1.4, 1.2, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = tonsDaPedra(c.m.pedra)
  porRocha(o, q, { forma: contornoDaPedra(0, 1, 32, 26, 6, 10), alto: 11, saia: 13, escada, semente: 5, miudo: 2.2 })
  FEIXE.forEach((cristal, i) => porCristal(o, q, cristal, cores, 20 + i, 3))
  porPedrinhas(o, q, [[-33, 17, 3.6], [31, 20, 4], [-27, 24, 2.8]], escada, 40)
  for (const [i, [x, y, rumo]] of ([[33, 11, 20], [-20, 25, 130]] as const).entries()) porCristal(o, q, { x, y, rumo, anda: 5, raio: 2.6, alto: 11 }, cores, 50 + i, 3)
})

export const montarCristaisQueBrilham = cristaisDe(AZUL_DA_GRUTA)
