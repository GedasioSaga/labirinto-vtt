/**
 * POÇA QUE PINGA vista de cima (29/12/2026): a água parada no fundo da pedra, com a beira molhada, o reflexo do teto e a pedrinha que o pingo
 * foi fazendo. A parada e a com musgo moram em `versoes/pocaQuePingaVersoes.ts`. Material: nenhum.
 *
 * O anel que abre e some é a luz que anda (`corre: 'pinga'` em `luzesDosModernos.ts`): tem chave e força, e o centro dele é `PINGO`.
 */
import { LUZ_X, LUZ_Y } from '../../../carimbos/pintados/_folha'
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { tinta } from './apoioDaLoja'
import { dentro } from './apoioDaTransmissao'
import { MUSGO, porPedrinhas, roida, tonsDaPedra } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { elipse, uniao, type Forma } from './formas'
import { ruido } from './motor'
import { naTela } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'

/** Onde o pingo bate, em px a partir do meio da peça de 1,8 x 1,4 casa. */
export const PINGO = { x: -6, y: -3 } as const

const [FUNDA, RASA, REFLEXO, MOLHADO]: readonly Rgb[] = [[0x3e, 0x5c, 0x66], [0x74, 0x94, 0x96], [0xd2, 0xe4, 0xe4], [0x4a, 0x46, 0x44]]
const AGUA: Forma = roida(uniao(uniao(elipse(-10, -2, 30, 24), elipse(19, 5, 22, 19)), elipse(2, 12, 20, 14)), 2.6, 5)
const BEIRA = 6

interface DaPoca {
  readonly aneis: boolean
  readonly musgo?: boolean
}

export const pocaDe = ({ aneis, musgo = false }: DaPoca): MontarMovel => naPegada(1.8, 1.4, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const comBeira: Forma = { b: [AGUA.b[0] - BEIRA, AGUA.b[1] - BEIRA, AGUA.b[2] + BEIRA, AGUA.b[3] + BEIRA], d: (x, y) => AGUA.d(x, y) - BEIRA }
  // O piso molhado em volta: mancha escura que some.
  o.chapa(comBeira, 0.2, MOLHADO, 2, { camada: 0, bisel: 0, contorno: 0, pincel: (x, y, s) => { s[5] = 0.5 * dentro(AGUA.d(x, y) - 1.4 - ruido(x * 0.2, y * 0.2) * 2.6, BEIRA * 0.8) } })
  o.chapa(AGUA, 0.4, FUNDA, 3, {
    camada: 0, bisel: 0, contorno: 0.44,
    pincel: (x, y, s) => {
      const d = -AGUA.d(x, y)
      const fundo = Math.min(1, d / 15 + ruido(x * 0.06, y * 0.06) * 0.24)
      const [tx, ty] = naTela(x, y, q)
      let tom = misturar(RASA, FUNDA, fundo)
      // O reflexo do teto: duas faixas tortas, do lado da luz.
      const faixa = tx * LUZ_X + ty * LUZ_Y + ruido(x * 0.07, y * 0.12) * 9
      tom = misturar(tom, REFLEXO, dentro(Math.abs(faixa - 14) - 2.6, 1.4) * 0.62 * Math.min(1, d / 5) + dentro(Math.abs(faixa - 6) - 0.9, 1) * 0.4 * Math.min(1, d / 5))
      if (aneis) {
        const r = Math.hypot(x - PINGO.x, (y - PINGO.y) * 1.08)
        const onda = Math.min(Math.abs(r - 6.4), Math.abs(r - 13.6) * 1.1)
        tom = misturar(tom, REFLEXO, dentro(onda - 0.35, 0.9) * (r < 10 ? 0.62 : 0.36))
      }
      tinta(s, tom)
      s[3] = dentro(d - 1.6) * -0.2
    },
  })
  if (musgo) {
    for (const [i, [x, y, rx, ry]] of ([[-34, 13, 14, 9], [31, -13, 13, 9], [14, 27, 16, 7], [-24, -23, 11, 7]] as const).entries()) {
      const forma = roida(elipse(x, y, rx, ry), 2.2, 20 + i)
      o.sombra(forma, 1.6, 0.18)
      o.bloco(forma, 0.4, 2.6, MUSGO, 20 + i, { camada: 1, bisel: 1.4, contorno: 0.36, pincel: (px, py, s) => { s[3] += ruido(px * 0.6, py * 0.6) * 0.34 + ruido(px * 0.15, py * 0.15) * 0.2 } })
    }
  }
  porPedrinhas(o, q, [[-41, -6, 4.6], [38, 20, 4.8], [-31, 24, 3.8], [28, -17, 3.6], [43, 9, 3], [-20, 30, 2.8]], tonsDaPedra({ classe: 'pedra', rgb: [0x92, 0x8c, 0x84] }), 40, 2)
})

export const montarPocaQuePinga = pocaDe({ aneis: true })
