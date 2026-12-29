/** As versões da LUMINÁRIA DE CHÃO (28/12/2026): a 1ª, de cúpula, é o desenho de `../luminariaDeChao.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada, porTorneado } from '../apoioDaCasaEDoHospital'
import { ACO, ARAME } from '../apoioDaLoja'
import { caixa, capsula, elipse } from '../formas'
import { porCupula } from '../luminariaDeChao'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const MARMORE: Rgb = [0xce, 0xca, 0xc0]
const PE_DE_MADEIRA: Rgb = [0x9c, 0x74, 0x50]
/** Quantos pedaços fazem o arco. */
const PEDACOS = 26

export const versoesDaLuminariaDeChao = {
  // O bloco de mármore de um lado, o arco de aço e a cúpula de metal pendendo do outro.
  arco: naPegada(1.3, 0.5, (o, a) => {
    const [pe, luz] = [-a + 9, a - 13]
    o.sombra(caixa(pe - 8, -8, pe + 8, 8, 2), 6)
    o.sombra(capsula(pe, 0, luz, 0, 1.2), 56, 0.16, true)
    o.sombra(elipse(luz, 0, 11.4, 11.4), 48, 0.2, true)
    o.bloco(caixa(pe - 8, -8, pe + 8, 8, 2), 0, 6, MARMORE, 1, { bisel: 1.6, contorno: 0.4, pincel: (x, y, s) => { s[3] += Math.abs(ruido(x * 0.14 + y * 0.1, y * 0.12)) < 0.06 ? -0.14 : 0 } })
    let antes: readonly [number, number] = [pe, 6]
    for (let i = 1; i <= PEDACOS; i += 1) {
      const t = i / PEDACOS
      const agora = [pe + (luz - pe) * (1 - Math.cos(t * Math.PI * 0.5)), 6 + 66 * Math.sin(t * Math.PI * 0.82)] as const
      o.bloco(capsula(antes[0], 0, agora[0], 0, 1.4), Math.min(antes[1], agora[1]), Math.max(antes[1], agora[1]) + 0.6, ACO, 10 + i, { camada: 4, contorno: 0.14 })
      antes = agora
    }
    porTorneado(o, luz, 0, [42, 54], (t) => 11.8 * Math.sqrt(1 - t * t * 0.86), ARAME, 50, { camada: 5 })
    o.chapa(elipse(luz - 3.4, -3.8, 3.2, 2), 54.6, [0xe4, 0xe8, 0xe8], 52, { camada: 6, alfa: 0.7, contorno: 0 })
    o.bloco(elipse(luz, 0, 2.4, 2.4), 53, 57, ACO, 53, { camada: 6 })
  }),
  tripe: naPegada(0.6, 0.6, (o) => {
    const pes = [[-12.6, 11.4], [12.6, 11.4], [0, -13.8]] as const
    for (const [i, [x, y]] of pes.entries()) {
      o.sombra(capsula(0, 0, x, y, 1.4), 20, 0.18)
      for (let p = 0; p < 12; p += 1) {
        const [t, ate] = [p / 12, (p + 1) / 12]
        o.bloco(capsula(x * (1 - t), y * (1 - t), x * (1 - ate), y * (1 - ate), 1.5), 44 * t, 44 * ate + 1, PE_DE_MADEIRA, 1 + i, { contorno: 0.12 })
      }
    }
    o.sombra(elipse(0, 0, 11, 11), 42, 0.2, true)
    porCupula(o, 0, 0, [42, 62], 12, 20)
  }),
} as const satisfies VersoesDesenhadas
