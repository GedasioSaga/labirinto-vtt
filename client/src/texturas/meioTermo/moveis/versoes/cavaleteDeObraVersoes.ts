/** As versões do CAVALETE DE OBRA (28/12/2026): a 1ª, listrado, é o desenho de `../cavaleteDeObra.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada, VIDRO } from '../apoioDaCasaEDoHospital'
import { ACO } from '../apoioDaLoja'
import { GRAFITE } from '../apoioDaDelegacia'
import { acaso, faixasDeVies } from '../apoioDoLaboratorioEDaObra'
import { FAROIS, LISTRAS_DE_OBRA, porCavalete, porFarol } from '../cavaleteDeObra'
import { caixa, capsula, poligono, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const AZUL_DA_POLICIA: Rgb = [0x5e, 0x80, 0xa4]
const FAROL_AZUL: Rgb = [0x6a, 0x86, 0xa6]

export const versoesDoCavaleteDeObra = {
  // O da polícia: azul e branco, sem palavra nenhuma.
  dePolicia: naPegada(1.2, 0.5, (o, a) => {
    porCavalete(o, a, AZUL_DA_POLICIA, [0xe2, 0xe2, 0xdc])
    for (const lado of [-1, 1]) porFarol(o, lado * FAROIS.x, FAROIS.y, FAROIS.z, 30 + lado * 3, FAROL_AZUL)
  }),
  // Derrubado: as tábuas no chão, viradas para cima, com um farol solto e os cacos da lente.
  tombado: naPegada(1.2, 0.9, (o, a) => {
    const c = o.em(0, -2, 0.09)
    const listra = faixasDeVies(15, ...LISTRAS_DE_OBRA)
    for (const lado of [-1, 1]) {
      c.sombra(capsula(lado * 27, -19, lado * 27, 17, 1.4), 4, 0.2)
      c.bloco(capsula(lado * 27, -19, lado * 29, 17, 1.3), 0.6, 3.2, ACO, 1 + lado, { contorno: 0.4 })
      c.bloco(capsula(lado * 27, -19, lado * 22, 15, 1.3), 0.6, 3.2, ACO, 4 + lado, { contorno: 0.4 })
    }
    for (const [i, [y0, y1]] of ([[-17, -3], [2, 13]] as const).entries()) {
      const tabua = caixa(-a + 2, y0, a - 2, y1, 0.8)
      c.sombra(tabua, 6)
      c.bloco(tabua, 3.4, 6, [0xde, 0xda, 0xce], 10 + i, { camada: 2, bisel: 0.9, contorno: 0.42, pincel: (x, y, s, _z, topo) => { if (topo) listra(x + a, y1 - y, s) } })
    }
    c.bloco(capsula(20, -20, 24, -19, 1.6), 3, 6, GRAFITE, 20, { camada: 3 })
    porFarol(c, -22, -20.4, 7, 22)
    porFarol(o.em(17, 20), 0, 0, 5, 26)
    for (let i = 0; i < 5; i += 1) o.em(5 + i * 3.4, 19 + (acaso(i * 3) - 0.5) * 7, acaso(i * 5) * 3).chapa(poligono([[-1.8, -1.1], [1.8, -0.6], [0.2, 1.7]] as readonly Ponto[]), 0.6, i % 2 === 0 ? [0xc8, 0x9a, 0x60] : VIDRO, 40 + i, { camada: 3, contorno: 0.46 })
  }),
} as const satisfies VersoesDesenhadas
