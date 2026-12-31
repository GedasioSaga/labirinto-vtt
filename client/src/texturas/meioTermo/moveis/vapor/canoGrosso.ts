/**
 * O CANO GROSSO (29/12/2026, o céu steampunk): o tubo largo de quase uma casa que se liga pela grade. Reto, cotovelo, T, cruz, válvula, registro,
 * junta vazando e boca aberta.
 *
 * ENCOSTAR SEM EMENDA: o tubo chega à beira da casa liso, com a mesma grossura, a mesma luz e a mesma sombra em toda ponta. Por isso a luz dele é
 * PARELHA (o lombo claro no meio, os dois lados iguais): a luz de través do resto da mobília mudaria de lado entre o cano deitado e o cano em pé, e
 * a emenda apareceria. As luvas ficam sempre para dentro, e o tubo é cortado rente (`cortadoNaBeira`), sem chanfro nem contorno na ponta. A prova é
 * a coluna de pixels da beira, igual nas oito formas (`lib/mobilia/steampunk.test.ts`).
 *
 * ESTICAR: o reto ganha uma luva por casa; as outras formas completam com cano reto até a beira.
 */
import { misturar } from '../../../ruido'
import { ACO, type Obra, type Pincel } from '../apoioDaLoja'
import { OLEO_GROSSO, porPocaDeOleo } from '../dieselpunk/apoio'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { G, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { barra, cadeia, caixa, elipse, uniao, type Caixa, type Forma, type Ponto } from '../formas'
import type { MaterialDaPeca } from '../motor'
import { AGUA_VIVA, FULIGEM, naCupula, naMedida, porManometro, porRachadura, porRebites, porRegistro, porSombraEmCima, rebitesEmRoda, rebitesNaReta, VERMELHO_DO_REGISTRO, type VersaoDaMaquina, type VersoesDaMaquina } from './apoio'

/** O raio do tubo: 0,72 de casa de grossura. */
const R = 20
const ALTO = 34
/** Quanto a luva sai do tubo e a meia largura dela. */
const [FOLGA_DA_LUVA, MEIA_LUVA] = [3, 4]
/** O tubo passa da beira antes do corte, para a ponta não ter chanfro. */
const SOBRA = 14

/** Uma ponta do cano na beira da casa e o rumo dela para dentro. */
interface Ponta { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number }
interface Tracado { readonly caminhos: readonly (readonly Ponto[])[]; readonly pontas: readonly Ponta[] }

/** Fora da beira não há nada, e quem chega perto dela não sente: o motor não põe chanfro, contorno nem desfoque no corte. */
const LONGE = 99
const cortadoNaBeira = (f: Forma, pontas: readonly Ponta[]): Forma => ({
  // A caixa também para no corte: o que sobra para fora não é pintado, e a imagem não cresce à toa.
  b: pontas.reduce<Caixa>(([x0, y0, x1, y1], { x, y, dx, dy }) => [dx > 0 ? Math.max(x0, x) : x0, dy > 0 ? Math.max(y0, y) : y0, dx < 0 ? Math.min(x1, x) : x1, dy < 0 ? Math.min(y1, y) : y1], f.b),
  d: (x, y) => (pontas.some((p) => (x - p.x) * p.dx + (y - p.y) * p.dy < 0) ? LONGE : f.d(x, y)),
})
const tuboDe = ({ caminhos }: Tracado, r: number): Forma => caminhos.map((c) => cadeia(c, r)).reduce((soma, f) => uniao(soma, f))

/** A luz parelha do tubo: só a distância ao eixo manda. */
function luzParelha(eixo: Forma, r: number, reflexo = 34): Pincel {
  return (x, y, s, _z, topo) => {
    if (!topo) return
    const q = Math.min(1, Math.max(0, (eixo.d(x, y) + r) / r))
    s[3] += 0.5 * (Math.sqrt(1 - q * q) - 1) + 0.05
    const claro = reflexo * Math.exp(-((q / 0.2) ** 2))
    s[0] += claro
    s[1] += claro
    s[2] += claro * 0.86
  }
}

/** Alonga cada caminho além da beira, no rumo da ponta. */
const paraFora = ({ x, y, dx, dy }: Ponta): Ponto => [x - dx * SOBRA, y - dy * SOBRA]

function porTubo(o: Obra, t: Tracado, cor: MaterialDaPeca): void {
  const forma = cortadoNaBeira(tuboDe(t, R), t.pontas)
  o.bloco(forma, 0, ALTO, cor, 2, { camada: 2, bisel: 1, contorno: 0.46, pincel: luzParelha(tuboDe(t, R), R) })
}

/** A luva atravessada no cano, no ponto `x`, `y`, com o cano no rumo `ang`. */
function porLuva(o: Obra, x: number, y: number, ang: number, cor: MaterialDaPeca, n: number, meia = MEIA_LUVA): void {
  const q = o.em(x, y, ang)
  const r = R + FOLGA_DA_LUVA
  q.bloco(caixa(-meia, -r, meia, r, 1.2), 0, ALTO + 3, cor, n, { camada: 3, bisel: 1, contorno: 0.5, metal: 0.24, pincel: luzParelha(caixa(-LONGE, -r, LONGE, r), r, 40) })
  porRebites(q, rebitesNaReta([0, -r * 0.7], [0, r * 0.7], 4, 1.3), ALTO + 3, cor, n + 1, 3)
}

/** O tampo redondo aparafusado do cruzamento. */
function porTampao(o: Obra, cor: MaterialDaPeca, n: number): void {
  porSombraEmCima(o, elipse(2, 2.6, 15, 15), ALTO, n, 3, 0.26)
  o.bloco(elipse(0, 0, 14, 14), ALTO - 2, ALTO + 4, cor, n + 1, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.34, pincel: naCupula(0, 0, 16, 16, undefined, 0.36) })
  porRebites(o, rebitesEmRoda(0, 0, 10.6, 8, 1.4), ALTO + 4, cor, n + 2, 4)
}

type PorCima = (o: Obra, a: number, b: number, c: ContextoDoMovel) => void
type TracadoNaPegada = (a: number, b: number) => Tracado

/** O montador de uma forma: a sombra cortada na beira, o tubo e o que vem em cima. */
const canoDe = (tracado: TracadoNaPegada, porCima: PorCima): MontarMovel => (c, cena) => {
  naPegada(1, 1, (o, a, b) => { porTubo(o, tracado(a, b), c.m.cano); porCima(o, a, b, c) })(c, cena)
  const k = Math.min(c.hw, c.hh) / (G / 2)
  const t = tracado(c.hw / k, c.hh / k)
  // A sombra dos dois lados do tubo, também parelha e sem rumo: ela não muda quando a peça gira.
  const forma = cortadoNaBeira(tuboDe(t, R + 3), t.pontas)
  cena.sombras.push({ forma: { b: [forma.b[0] * k, forma.b[1] * k, forma.b[2] * k, forma.b[3] * k], d: (x, y) => forma.d(x / k, y / k) * k }, z: 0, forca: 0.3, suave: 4 * k })
}

const oeste = (a: number): Ponta => ({ x: -a, y: 0, dx: 1, dy: 0 })
const leste = (a: number): Ponta => ({ x: a, y: 0, dx: -1, dy: 0 })
const norte = (b: number): Ponta => ({ x: 0, y: -b, dx: 0, dy: 1 })
const sul = (b: number): Ponta => ({ x: 0, y: b, dx: 0, dy: -1 })
const entre = (p: Ponta, q: Ponta): Tracado => ({ caminhos: [[paraFora(p), paraFora(q)]], pontas: [p, q] })

const reto: TracadoNaPegada = (a) => entre(oeste(a), leste(a))
const RAIO_DA_CURVA = 26
const cotovelo: TracadoNaPegada = (a, b) => {
  const [p, q] = [oeste(a), sul(b)]
  const volta = Array.from({ length: 13 }, (_, i): Ponto => { const ang = -Math.PI / 2 + (i * Math.PI) / 24; return [-RAIO_DA_CURVA + Math.cos(ang) * RAIO_DA_CURVA, RAIO_DA_CURVA + Math.sin(ang) * RAIO_DA_CURVA] })
  return { caminhos: [[paraFora(p), ...volta, paraFora(q)]], pontas: [p, q] }
}
const emT: TracadoNaPegada = (a, b) => ({ caminhos: [...entre(oeste(a), leste(a)).caminhos, [[0, 0], paraFora(sul(b))]], pontas: [oeste(a), leste(a), sul(b)] })
const cruz: TracadoNaPegada = (a, b) => ({ caminhos: [...entre(oeste(a), leste(a)).caminhos, ...entre(norte(b), sul(b)).caminhos], pontas: [oeste(a), leste(a), norte(b), sul(b)] })
/** Onde a boca aberta acaba. */
const FIM_DA_BOCA = 8
const boca: TracadoNaPegada = (a) => entre(oeste(a), leste(a - G / 2 + FIM_DA_BOCA))

/** As luvas do reto: uma por casa, no meio dela. `menosNoMeio` = a do meio dá lugar à peça que mora ali. */
function porLuvasDoReto(o: Obra, a: number, cor: MaterialDaPeca, menosNoMeio = false): void {
  const casas = Math.max(1, Math.round((2 * a) / G))
  for (let i = 0; i < casas; i += 1) { const x = -a + ((i + 0.5) * 2 * a) / casas; if (!menosNoMeio || Math.abs(x) > G / 2) porLuva(o, x, 0, 0, cor, 10 + i * 3) }
}

const parado = (inteira: MontarMovel, vapor: VersaoDaMaquina['vapor'] = null): VersaoDaMaquina => ({ inteira, mexe: null, vapor })
const NADA: PorCima = () => {}

export const canoGrosso: VersoesDaMaquina = {
  reto: parado(canoDe(reto, (o, a, _b, { m }) => porLuvasDoReto(o, a, m.cano))),
  cotovelo: parado(canoDe(cotovelo, (o, _a, _b, { m }) => { const meio = -Math.PI / 4; porLuva(o, -RAIO_DA_CURVA + Math.cos(meio) * RAIO_DA_CURVA, RAIO_DA_CURVA + Math.sin(meio) * RAIO_DA_CURVA, Math.PI / 4, m.cano, 10) })),
  juncaoEmT: parado(canoDe(emT, (o, _a, _b, { m }) => porTampao(o, m.cano, 10))),
  cruz: parado(canoDe(cruz, (o, _a, _b, { m }) => porTampao(o, m.cano, 10))),
  comValvula: parado(canoDe(reto, (o, a, _b, { m }) => {
    porLuvasDoReto(o, a, m.cano, true)
    for (const lado of [-1, 1]) porLuva(o, lado * 15, 0, 0, m.cano, 20 + lado * 3, 3)
    o.bloco(elipse(0, 0, 13, 25), 0, ALTO + 6, m.cano, 30, { camada: 4, bisel: 1.6, contorno: 0.52, metal: 0.3, pincel: naCupula(0, 0, 13, 25, undefined, 0.44) })
    porSombraEmCima(o, elipse(3, 5, 17, 17), ALTO + 6, 33, 5, 0.3)
    porRegistro(o, 0, 0, 17, ALTO + 14, 34)
  })),
  comRegistro: parado(canoDe(reto, (o, a, _b, { m }) => {
    porLuvasDoReto(o, a, m.cano, true)
    porLuva(o, -14, 0, 0, m.cano, 20)
    porManometro(o, 13, -3, 9.4, ALTO + 5, 24, -0.9)
    porSombraEmCima(o, barra(-10, 4, 4, 22, 5), ALTO, 30, 4)
    const q = o.em(-14, 0, 0.95)
    q.bloco(uniao(barra(0, 0, 25, 0, 5), elipse(25, 0, 4.4, 4.4)), ALTO + 5, ALTO + 9, VERMELHO_DO_REGISTRO, 32, { camada: 6, bisel: 1.4, contorno: 0.52, metal: 0.2 })
    q.bloco(elipse(0, 0, 4.4, 4.4), ALTO + 6, ALTO + 13, ACO, 34, { camada: 6, bisel: 1.6, contorno: 0.48, metal: 0.4 })
  })),
  // O dieselpunk (31/12/2026): o fio de óleo que escorre da luva e a poça embaixo.
  vazandoOleo: parado(canoDe(reto, (o, a, _b, { m }) => {
    porPocaDeOleo(o, 3, 25, 12, 8)
    porLuvasDoReto(o, a, m.cano)
    o.chapa(uniao(barra(6, 2, 6, 22, 4.6), elipse(6, 3, 9, 4.6)), ALTO + 3.4, OLEO_GROSSO, 20, { camada: 4, contorno: 0.3, pincel: (x, _y, s) => { if (Math.abs(x - 5) < 1) s[3] += 0.34 } })
  })),
  juntaVazando: parado(canoDe(reto, (o, a, _b, { m }) => {
    o.chapa(uniao(elipse(4, 26, 15, 6), elipse(-8, 24, 9, 4)), 0.3, AGUA_VIVA, 8, { camada: 1, alfa: 0.44, contorno: 0.2, suave: 1.2 })
    porLuvasDoReto(o, a, m.cano, true)
    porLuva(o, 0, 0, 0, m.cano, 20, 8)
    porRachadura(o, [[-2, -24], [3, -14], [-3, -5], [4, 5], [-1, 14], [2, 24]], ALTO + 4, 24, { camada: 4, r: 1.7, fundo: misturar(FULIGEM, [0, 0, 0], 0.2) })
  }), naMedida(1, 1).versao(NADA, { vapor: { x: 0, y: -2 } }).vapor),
  bocaAberta: parado(canoDe(boca, (o, a, _b, { m }) => {
    const x = a - G / 2 + FIM_DA_BOCA
    const r = R + 4
    o.chapa(elipse(x + 9, 0, 8, r - 4), ALTO / 2, FULIGEM, 10, { camada: 2, contorno: 0.54, pincel: (px, _y, s) => { s[3] -= 0.12 - 0.02 * Math.max(0, px - x - 8) } })
    o.bloco(caixa(x - 4, -r, x + 7, r, 2.4), 0, ALTO + 4, m.cano, 12, { camada: 3, bisel: 1.6, contorno: 0.52, metal: 0.28, pincel: luzParelha(caixa(-LONGE, -r, LONGE, r), r, 40) })
    porRebites(o, rebitesNaReta([x, -r * 0.72], [x, r * 0.72], 5, 1.4), ALTO + 4, m.cano, 14, 3)
    for (let i = 1; i * G < 2 * a - G / 2; i += 1) porLuva(o, -a + (i - 0.5) * G, 0, 0, m.cano, 20 + i * 3)
  })),
}
