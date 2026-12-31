/**
 * AS VERSÕES DA MARINHA em peças que já existiam (31/12/2026): o beliche da tropa, a mesa de guerra com os navios, o sino de alarme, as caixas de
 * munição de bordo, as balas no berço de ferro e o alvo de tiro. A 1ª versão de cada peça continua a de sempre. A técnica é a do desenho de cada
 * uma, porque o perfil da vista 3/4 é do tipo; o que o mestre escolhe na ficha (cobertor, madeira, bronze) ainda tinge a versão.
 */
import { misturar, type Rgb } from '../../../ruido'
import { montarCavaleteDoAlvo } from '../alvoDeArcoEFlecha'
import { naPegada } from '../apoioDaCasaEDoHospital'
import type { Obra } from '../apoioDaLoja'
import { LATAO, porHaste } from '../apoioDaTransmissao'
import { montarBeliche } from '../beliche'
import { ESTENCIL, LATA, montarCaixasDeMunicao, VERDE } from '../caixasDeMunicao'
import { BURACO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { caixa, elipse, poligono, uniao, type Forma } from '../formas'
import { ALTO, porMesaComMapa } from '../mesaDeMapas'
import type { MaterialDaPeca } from '../motor'
import { montarPilhaDeBalasDeCanhao } from '../pilhaDeBalasDeCanhao'
import { montarSinoNoSuporte } from '../sinoNoSuporte'
import type { VersoesDesenhadas } from '.'

const AZUL_DA_MARINHA: Rgb = [0x3e, 0x5a, 0x7c]
const CINZA_DE_BORDO: Rgb = [0x8c, 0x98, 0xa0]
const BRANCO: Rgb = [0xec, 0xea, 0xe0]
const VERMELHO: Rgb = [0xa8, 0x4a, 0x42]
const PRETO: Rgb = [0x34, 0x36, 0x38]
const ESCURO_AZULADO: Rgb = [0x3c, 0x44, 0x4c]
const liso = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })
const metal = (rgb: Rgb): MaterialDaPeca => ({ classe: 'metal', rgb })
/** O material da ficha com a tinta da versão por cima: a escolha do mestre continua aparecendo. */
const pintado = (de: MaterialDaPeca, tinta: Rgb, quanto: number): MaterialDaPeca => ({ ...de, rgb: misturar(de.rgb, tinta, quanto) })
/** O mesmo contexto, com cada tinta fixa do desenho trocada pela da versão. */
const comTintas = (c: ContextoDoMovel, trocas: ReadonlyMap<MaterialDaPeca, MaterialDaPeca>): ContextoDoMovel => ({ ...c, peca: (forma, mat, o) => c.peca(forma, trocas.get(mat) ?? mat, o) })

/** O beliche da tropa: a estrutura pintada de cinza, o cobertor azul com a listra branca e o gorro em cima do travesseiro. */
const belicheDaTropa: MontarMovel = (c, cena) => {
  montarBeliche({ ...c, m: { ...c.m, estrutura: pintado(c.m.estrutura, CINZA_DE_BORDO, 0.7), cobertor: pintado(c.m.cobertor, AZUL_DA_MARINHA, 0.78) } }, cena)
  const { hw, hh, h, peca: P } = c
  const escura = pintado(c.m.cobertor, AZUL_DA_MARINHA, 0.9)
  for (const [i, y] of [0.6, 0.67].entries()) cena.partes.push(P(caixa(-hw * 0.88, -hh + y * h, hw * 0.88, -hh + (y + 0.03) * h, 0.4), liso(BRANCO), { bisel: 0.4, contorno: 0.1, alfa: 0.86, semente: 571 + i }))
  const y = -hh + 0.13 * h
  cena.partes.push(P(elipse(3, y, 7.4, 7), liso(BRANCO), { bisel: 2.6, contorno: 0.34, semente: 575, projeta: { dist: 1.6, forca: 0.34 } }))
  cena.partes.push(P(elipse(3, y, 4.6, 4.3), liso(BRANCO), { bisel: 1.6, contorno: 0.22, tom: 1.06, semente: 576 }))
  cena.partes.push(P(caixa(-1.6, y + 4.6, 7.6, y + 6.8, 1), escura, { bisel: 0.6, contorno: 0.2, semente: 577 }))
}

/** Um navio de miniatura em cima do mapa. */
function porNavio(o: Obra, x: number, y: number, ang: number, cor: Rgb, n: number, tamanho = 1): void {
  const q = o.em(x, y, ang)
  const t = (v: number): number => v * tamanho
  q.bloco(poligono([[t(-10), t(-3.4)], [t(5), t(-3.4)], [t(11), 0], [t(5), t(3.4)], [t(-10), t(3.4)]]), ALTO + 1, ALTO + 5, metal(cor), n, { camada: 5, bisel: 1.2, contorno: 0.46 })
  q.bloco(caixa(t(-6), t(-2), t(1), t(2), 0.8), ALTO + 5, ALTO + 8, metal(BRANCO), n + 1, { camada: 6, bisel: 0.8, contorno: 0.4 })
  q.bloco(elipse(t(-2.6), 0, t(1.5), t(1.5)), ALTO + 8, ALTO + 11, metal(cor), n + 2, { camada: 7, bisel: 0.7, contorno: 0.4 })
}

/** A mesa de guerra: a carta do mar com as duas frotas de miniatura, a rota riscada, as marcas de alvo e o rodo de empurrar os navios. */
export const mesaDeGuerra: MontarMovel = naPegada(3.6, 2, (o, a, b, c) => {
  porMesaComMapa(o, a, b, c.m.madeira, LATAO)
  for (const [i, [x, y]] of ([[-0.5, 0.36], [-0.36, 0.2], [-0.2, 0.08], [-0.02, 0.06], [0.16, 0.1]] as const).entries()) o.em(x * a, y * b, -0.5 + i * 0.12).chapa(caixa(-4, -0.9, 4, 0.9, 0.5), ALTO + 0.7, VERMELHO, 40 + i, { camada: 4, contorno: 0, bisel: 0 })
  for (const [i, ang] of [0.8, -0.8].entries()) o.em(0.36 * a, 0.16 * b, ang).chapa(caixa(-5, -1, 5, 1, 0.5), ALTO + 0.8, VERMELHO, 46 + i, { camada: 4, contorno: 0, bisel: 0 })
  porNavio(o, -0.62 * a, 0.44 * b, -0.6, AZUL_DA_MARINHA, 50, 1.2)
  porNavio(o, -0.44 * a, 0.58 * b, -0.5, AZUL_DA_MARINHA, 54)
  porNavio(o, -0.68 * a, 0.12 * b, -0.7, AZUL_DA_MARINHA, 58)
  porNavio(o, 0.62 * a, 0.2 * b, 2.7, VERMELHO, 62, 1.1)
  porNavio(o, 0.68 * a, 0.52 * b, 2.9, VERMELHO, 66)
  // O rodo, deitado na beira: o cabo comprido e a pá.
  porHaste(o, [-0.2 * a, -0.56 * b], [-0.78 * a, -0.44 * b], 1.3, ALTO + 1.6, 70, [0x9a, 0x74, 0x4c], 5)
  o.em(-0.2 * a, -0.56 * b, -0.12).bloco(caixa(-2, -6, 2, 6, 0.8), ALTO + 0.8, ALTO + 4, metal(LATAO), 72, { camada: 6, contorno: 0.44 })
})

/** O sino de alarme: a armação pintada de branco com a base azul e as duas pontas da trave vermelhas. */
const sinoDeAlarme: MontarMovel = (c, cena) => {
  montarSinoNoSuporte({ ...c, m: { ...c.m, madeira: pintado(c.m.madeira, BRANCO, 0.82) } }, cena)
  const { hw, hh, peca: P } = c
  for (const lado of [-1, 1]) {
    cena.partes.push(P(caixa(lado * hw * 0.8 - 4.4, -4.2, lado * hw * 0.8 + 4.4, 4.2, 0.8), liso(VERMELHO), { bisel: 1.4, contorno: 0.3, semente: 7591 + lado, projeta: { dist: 1.2, forca: 0.34 } }))
    for (const y of [-0.8, 0.8]) cena.partes.push(P(caixa(lado * hw * 0.8 - 3, y * hh - 3, lado * hw * 0.8 + 3, y * hh + 1.6, 0.6), liso(AZUL_DA_MARINHA), { bisel: 0.8, contorno: 0.24, semente: 7594 + lado }))
  }
}

/** As caixas de munição de bordo: a tinta azul-cinza do navio, o estêncil branco e as latas cinza. */
const TINTAS_DE_BORDO: ReadonlyMap<MaterialDaPeca, MaterialDaPeca> = new Map([[VERDE, liso([0x56, 0x6c, 0x84])], [ESTENCIL, liso(BRANCO)], [LATA, metal(CINZA_DE_BORDO)]])
const caixasDaMarinha: MontarMovel = (c, cena) => {
  montarCaixasDeMunicao(comTintas(c, TINTAS_DE_BORDO), cena)
  cena.corDoPiso = ESCURO_AZULADO
}

/** As balas no berço: o quadro é de chapa pintada, com a listra branca nas duas vigas compridas. */
const balasNoBerco: MontarMovel = (c, cena) => {
  montarPilhaDeBalasDeCanhao({ ...c, m: { ...c.m, madeira: metal(misturar(c.m.madeira.rgb, AZUL_DA_MARINHA, 0.86)) } }, cena)
  const { hw, hh, peca: P } = c
  const v = Math.min(hw, hh) * 0.17
  for (const lado of [-1, 1]) cena.partes.push(P(caixa(-hw * 0.6, lado * (hh * 0.98 - v / 2) - v * 0.18, hw * 0.6, lado * (hh * 0.98 - v / 2) + v * 0.18, 0.4), liso(BRANCO), { bisel: 0.3, contorno: 0.1, alfa: 0.9, semente: 8191 + lado }))
}

/** O alvo de tiro: o cavalete de sempre com a prancha de papel no lugar da palha, o vulto preto, os anéis brancos e os furos. */
const alvoDeTiro: MontarMovel = (c, cena) => {
  montarCavaleteDoAlvo(c, cena)
  cena.corDoPiso = ESCURO_AZULADO
  const { peca: P } = c
  const k = Math.min(c.w, c.h) / 56
  const por = (forma: Forma, rgb: Rgb, bisel: number, contorno: number, n: number): void => {
    cena.partes.push(P({ b: [forma.b[0] * k, forma.b[1] * k, forma.b[2] * k, forma.b[3] * k], d: (x, y) => forma.d(x / k, y / k) * k }, liso(rgb), { bisel, contorno, semente: n }))
  }
  por(caixa(-17, -24, 17, 13, 1), [0x8c, 0x6c, 0x48], 1.4, 0.32, 960)
  por(caixa(-15.6, -22.6, 15.6, 11.6, 0.6), BRANCO, 0.5, 0.16, 961)
  por(uniao(elipse(0, -13.6, 5.2, 6), uniao(caixa(-11.4, -6.6, 11.4, 11.6, 4.6), caixa(-2.6, -10, 2.6, -4, 1))), PRETO, 0.4, 0.1, 962)
  for (const [i, r] of [8.4, 5, 1.8].entries()) por({ b: [-r - 1, 2.4 - r - 1, r + 1, 2.4 + r + 1], d: (x, y) => (r < 2 ? Math.hypot(x, y - 2.4) - r : Math.abs(Math.hypot(x, y - 2.4) - r) - 0.5) }, BRANCO, 0, 0, 963 + i)
  for (const [i, [x, y]] of ([[-2.6, 0.6], [3.4, 4.8], [1, -2.4], [-6.4, 6.6], [8.6, -14], [2.2, -14.6]] as const).entries()) { por(elipse(x, y, 1.3, 1.3), BRANCO, 0, 0, 970 + i); por(elipse(x, y, 0.8, 0.8), BURACO.rgb, 0, 0, 980 + i) }
}

export const VERSOES_DA_MARINHA_NAS_DE_ANTES = {
  beliche: { daTropa: belicheDaTropa }, sinoNoSuporte: { deAlarme: sinoDeAlarme },
  caixasDeMunicao: { daMarinha: caixasDaMarinha }, pilhaDeBalasDeCanhao: { noBerco: balasNoBerco }, alvoDeArcoEFlecha: { deTiro: alvoDeTiro },
} as const satisfies Readonly<Record<string, VersoesDesenhadas>>
