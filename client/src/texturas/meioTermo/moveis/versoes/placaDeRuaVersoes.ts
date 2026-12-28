/** As versões da PLACA COM NOME DE RUA (28/12/2026): a 1ª, no poste, é o desenho de `../placaDeRua.ts`. */
import type { Rgb } from '../../../ruido'
import { ACO, comObra, tinta } from '../apoioDaLoja'
import { G } from '../contexto'
import { caixa, elipse, poligono } from '../formas'
import { ruido } from '../motor'
import { FACE_NO_POSTE, MEIA_CHAPA, PEGADA_DA_PLACA, porChapa, porHaste, Y_DA_CHAPA } from '../placaDeRua'
import type { VersoesDesenhadas } from '.'

/** Rente à parede: a mesma da linha dela em `lib/mobilia/letreiros.ts`. */
export const FACE_NA_PAREDE = 0.5 * G
/** O quanto a torta pende (rad): o mesmo giro da linha dela. */
export const PENDE = 0.14
const FERRUGEM: Rgb = [0x9a, 0x6c, 0x4c]

export const versoesDaPlacaDeRua = {
  // Parafusada na parede, pelos quatro cantos.
  naParede: (c, cena) => comObra(c, cena, PEGADA_DA_PLACA, (o) => {
    porChapa(o, c.m.pintura, FACE_NA_PAREDE)
    for (const x of [-MEIA_CHAPA[0] + 5.4, MEIA_CHAPA[0] - 5.4]) for (const y of [-MEIA_CHAPA[1] + 5.4, MEIA_CHAPA[1] - 5.4]) o.bloco(elipse(x, y, 1.3, 1.3), FACE_NA_PAREDE, FACE_NA_PAREDE + 1, ACO, 5, { camada: 3 })
  }),
  // Alguém bateu: a chapa pende, com a quina dobrada e a ferrugem na beira.
  torta: (c, cena) => comObra(c, cena, PEGADA_DA_PLACA, (o, _a, b) => {
    porHaste(o.em(2, 0), b - 6, FACE_NO_POSTE + 3)
    const placa = o.em(0, Y_DA_CHAPA + 0.6, PENDE)
    const [mx, my] = [MEIA_CHAPA[0] - 2, MEIA_CHAPA[1] - 3]
    porChapa(placa, c.m.pintura, FACE_NO_POSTE, poligono([[-mx, -my], [mx - 9, -my], [mx, -my + 8], [mx, my], [-mx, my]]), (x, y, s) => {
      const perto = mx - Math.abs(x)
      if (perto + ruido(x * 0.3, y * 0.3) * 6 < 3.4 || my - Math.abs(y) + ruido(x * 0.2, 4) * 4 < 0.9) tinta(s, FERRUGEM)
      if (Math.abs(x - 26 + y * 0.5) < 0.8) s[3] -= 0.16
      else if (Math.abs(x - 28 + y * 0.5) < 1.2) s[3] += 0.12
    })
    placa.bloco(poligono([[mx - 9, -my], [mx, -my + 8], [mx - 8, -my + 7]]), FACE_NO_POSTE, FACE_NO_POSTE + 1.6, ACO, 12, { camada: 3 })
    o.bloco(caixa(-1.4, b - 14, 5.4, b - 5, 0.8), FACE_NO_POSTE - 1.4, FACE_NO_POSTE + 1, ACO, 5, { camada: 3 })
  }),
} as const satisfies VersoesDesenhadas
