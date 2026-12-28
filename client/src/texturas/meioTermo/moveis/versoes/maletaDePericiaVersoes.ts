/** As versões da MALETA DE PERÍCIA (28/12/2026): a 1ª, aberta e arrumada, é o desenho de `../maletaDePericia.ts`. */
import { liso } from '../apoioDosLivrosEPapeis'
import { pousada, PRETO_FOSCO } from '../apoioDaPericia'
import { G } from '../contexto'
import { anel, caixa, poligono } from '../formas'
import { comMaleta, porFrasco, porLuva, porMaletaAberta, porPincel, porSaquinho, TAMPAS } from '../maletaDePericia'
import type { VersoesDesenhadas } from '.'

export const versoesDaMaletaDePericia = {
  // Fechada, deitada: a tampa lisa com dois frisos, a alça, os dois fechos e as quinas escuras.
  fechada: comMaleta((c, cena) => {
    const corpo = caixa(-16, -9.6, 16, 10.2, 1.9)
    pousada(cena, corpo, 0.13 * G)
    cena.partes.push(
      c.peca(anel(0, 10.6, 5, 2.9, 3.7, 1.7), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.6, contorno: 0.24, semente: 1 }),
      c.peca(corpo, c.m.casca, { tabua: 0, bisel: 1.6, contorno: 0.28, metal: 0.26, semente: 2 }),
    )
    for (const y of [-5.2, 4.6]) cena.partes.push(c.peca(caixa(-14, y - 0.7, 14, y + 0.7, 0.6), c.m.casca, { tabua: 0, bisel: 0.6, contorno: 0.16, luz: 0.06, metal: 0.2, semente: 3 }))
    for (const x of [-9, 9]) cena.partes.push(c.peca(caixa(x - 1.8, 7.8, x + 1.8, 10.9, 0.5), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.6, contorno: 0.24, semente: 4 }))
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [x, y] = [sx * 16, 0.3 + sy * 9.9]
      cena.partes.push(c.peca(poligono([[x, y], [x - sx * 4.2, y], [x - sx * 3.2, y - sy * 1.4], [x - sx * 1.4, y - sy * 3.2], [x, y - sy * 4.2]]), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.6, contorno: 0.22, semente: 5 }))
    }
  }),
  // Alguém mexeu: tudo fora do lugar, uma luva e um saquinho para fora da caixa.
  revirada: comMaleta((c, cena) => {
    porMaletaAberta(c, cena)
    porPincel(c, cena, { x: 1.4, y: 5.6, ang: 2.3 })
    porFrasco(c, cena, -10.4, 4.2, TAMPAS[0])
    porFrasco(c, cena, -4.6, 9.4, TAMPAS[2])
    porSaquinho(c, cena, { x: -9.6, y: 9.6, ang: 0.7 }, 3.2, 3.4)
    porLuva(c, cena, { x: 7.8, y: 4.4, ang: 0.9 })
    porLuva(c, cena, { x: 11, y: 10.2, ang: -0.5 })
    porSaquinho(c, cena, { x: 5.2, y: -2, ang: -0.5 }, 3.2, 3.4)
  }),
} as const satisfies VersoesDesenhadas
