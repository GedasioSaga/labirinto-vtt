/**
 * BANCADA DE RÁDIO vista de cima (29/12/2026): a mesa comprida de madeira com cantoneiras de latão, encostada na parede, e em cima dela a
 * caixa dos aparelhos: o visor no meio, os mostradores de ponteiro e o alto-falante dos lados. A faixa da frente fica livre: é ali que o
 * mestre (e o Mobiliar) põe o fone, o telégrafo e os papéis.
 *
 * ESTICA pelo comprimento: o visor continua no meio e do mesmo tamanho, e dos lados entram mais módulos de aparelho. O brilho do visor é da
 * luz do objeto (`lib/mobilia/luzesDosModernos.ts`), em `Y_DO_VISOR` e `Z_DO_VISOR`; o texto do mestre cai nele (`letreiros.ts`).
 *
 * Material: `madeira`. A desligada e a de metal moram em `versoes/bancadaDeRadioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { CHAPA, furinhos, LATAO, porBotao, porCantoneiras, porChaves, porMostrador, porVisor, TELA_VERDE } from './apoioDaTransmissao'
import { caixa, elipse } from './formas'
import type { MaterialDaPeca } from './motor'

export const Y_DO_VISOR = -14.6
export const Z_DO_VISOR = 44
const [ALTO_DO_TAMPO, ALTO_DA_CAIXA] = [28, 42]
/** O visor: meia largura e meia altura do vidro. Largo para o texto do mestre se ler no zoom 100%. */
const VIDRO_DO_VISOR = [32, 7.6] as const
/** Do meio da bancada até onde começam os aparelhos dos lados. */
const MEIO_VISOR = 35
/** O comprimento de partida de um módulo de aparelhos, em px. */
const MODULO = 56

export interface DaBancada {
  readonly tampo: Rgb | MaterialDaPeca
  readonly caixa: Rgb | MaterialDaPeca
  readonly metal: Rgb
  readonly ligada: boolean
}

/** Um módulo de aparelhos: dois mostradores e as chaves, ou o alto-falante, os botões e um mostrador. */
function porModulo(o: Obra, x: number, n: number, { ligada, metal }: DaBancada): void {
  const q = o.em(x, 0)
  const z = ALTO_DA_CAIXA
  if (n % 2 === 0) {
    porMostrador(q, -14, -17.4, 6.4, z, n * 20, { rumo: ligada ? -0.9 : -2.7, aro: metal })
    porMostrador(q, 1, -17.4, 6.4, z, n * 20 + 3, { rumo: ligada ? -1.7 : -2.7, aro: metal })
    porMostrador(q, 15.6, -17.4, 6.4, z, n * 20 + 6, { rumo: ligada ? -0.5 : -2.7, aro: metal })
    porChaves(q, [-20, 20], -7.8, z + 0.3, n * 20 + 9)
    return
  }
  q.chapa(elipse(-12.6, -14.6, 8.6, 8.6), z + 0.3, metal, n * 20, { camada: 4, contorno: 0.36 })
  q.chapa(elipse(-12.6, -14.6, 7.2, 7.2), z + 0.6, GRAFITE, n * 20 + 1, { camada: 4, contorno: 0.2, pincel: furinhos(3, 0.8) })
  porMostrador(q, 6, -17.4, 6.4, z, n * 20 + 3, { rumo: ligada ? -2 : -2.7, aro: metal })
  for (const [i, bx] of [1.6, 9.6, 17.6].entries()) porBotao(q, bx, -7.8, 2.4, z, n * 20 + 7 + i, -0.4 - i * 0.9)
  porBotao(q, 17.8, -17.4, 3.6, z, n * 20 + 12, -1.2, metal)
}

export function porBancada(o: Obra, a: number, b: number, d: DaBancada): void {
  const corpo = caixa(-a + 1, -b + 1, a - 1, b - 1.4, 2)
  o.sombra(corpo, ALTO_DO_TAMPO)
  // Os gaveteiros de baixo: só a frente deles aparece, na vista 3/4.
  o.bloco(caixa(-a + 3, -b + 2, a - 3, b - 4, 1), 0, ALTO_DO_TAMPO - 3, d.caixa, 1, {
    camada: 1, frente: 0.82,
    pincel: (x, _y, s, z, topo) => {
      if (topo) return
      if (naRepeticao(x + a, MODULO) < 1.2 || naRepeticao(z, 8.4) < 0.9) s[3] -= 0.24
      else if (Math.abs(naRepeticao(x + a, MODULO) - MODULO / 2) < 5 && Math.abs(naRepeticao(z, 8.4) - 4.8) < 0.9) tinta(s, d.metal)
    },
  })
  o.bloco(corpo, ALTO_DO_TAMPO - 3, ALTO_DO_TAMPO, d.tampo, 2, { camada: 2, bisel: 1.4, contorno: 0.4 })
  o.chapa(caixa(-a + 6, b - 4.4, a - 6, b - 2.8, 0.6), ALTO_DO_TAMPO + 0.2, d.metal, 4, { camada: 3, contorno: 0.3 })
  porCantoneiras(o, a - 1.2, b - 1.6, ALTO_DO_TAMPO + 0.3, 5, 7, d.metal)

  o.bloco(caixa(-a + 2.4, -b + 1.6, a - 2.4, -3.4, 1.6), ALTO_DO_TAMPO, ALTO_DA_CAIXA, d.caixa, 10, { camada: 3, bisel: 1.6, contorno: 0.42 })
  o.chapa(caixa(-a + 4.6, -b + 3.6, a - 4.6, -4.8, 1), ALTO_DA_CAIXA + 0.1, CHAPA, 11, { camada: 3, contorno: 0.3, pincel: (x, _y, s) => { if (Math.abs(naRepeticao(x + a, MODULO) - 1) < 0.5) s[3] -= 0.14 } })
  // A onda fica fraca: o texto do mestre passa por cima dela.
  porVisor(o, 0, Y_DO_VISOR, VIDRO_DO_VISOR, ALTO_DA_CAIXA, 14, { aro: d.metal, onda: d.ligada ? 0.45 : 0, tela: d.ligada ? TELA_VERDE : [0x50, 0x5c, 0x58] })
  const lado = a - MEIO_VISOR - 3
  const quantos = Math.max(1, Math.round(lado / MODULO))
  for (let i = 0; i < quantos; i += 1) {
    const x = MEIO_VISOR + ((i + 0.5) * lado) / quantos
    porModulo(o, -x, 2 + i * 2, d)
    porModulo(o, x, 3 + i * 2, d)
  }
}

/** A madeira da sala escurece um tom na caixa dos aparelhos, para o tampo claro da frente se separar dela. */
const maisFunda = ({ rgb: [r, g, b], ...resto }: MaterialDaPeca): MaterialDaPeca => ({ ...resto, rgb: [r * 0.84, g * 0.84, b * 0.84] })

export const montarBancadaDeRadio = naPegada(3, 1, (o, a, b, c) => porBancada(o, a, b, { tampo: c.m.madeira, caixa: maisFunda(c.m.madeira), metal: LATAO, ligada: true }))
export const montarBancadaDesligada = naPegada(3, 1, (o, a, b, c) => porBancada(o, a, b, { tampo: c.m.madeira, caixa: maisFunda(c.m.madeira), metal: LATAO, ligada: false }))
