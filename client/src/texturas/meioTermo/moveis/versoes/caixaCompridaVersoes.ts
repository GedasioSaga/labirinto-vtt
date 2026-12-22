/**
 * As outras versões da CAIXA COMPRIDA (a de partida, fechada, está em `caixaComprida.ts`): a TAMPA ARRASTADA, a VAZIA e a
 * que guarda ARMAS na palha. As três têm a mesma caixa por baixo: quatro tábuas em pé, vistas pela espessura (uma linha
 * clara em volta), e o lado de dentro descendo.
 *
 * O que se lê de longe é o que há no vão. Na arrastada, o escuro numa ponta só e a tampa fora do esquadro: alguém esteve
 * aqui. Na vazia, o fundo limpo, com uma tábua da tampa esquecida atravessada; é a sombra dela que mostra a fundura. Na
 * das armas, a palha clara com os riscos de aço deitados ao comprido, que é como se guarda espada.
 *
 * A tampa arrastada continua dentro da pegada: a caixa é que encolhe para dar o lugar.
 */
import { hash } from '../../../ruido'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { barra, caixa, dentroDe } from '../formas'
import type { Cena, MaterialDaPeca } from '../motor'
import { camaDePalha, dentroDoCaixote, ESCURO_DO_CAIXOTE, fioDePalha, levada, porNoLugar, prego, sombraNoChao, type Por } from '../apoioDosCaixotes'
import { ADAGA, espada, ESPADA, ESPADA_LARGA, machado, type Arsenal } from '../apoioDasArmas'
import { alca, caixaNaPegada, SAI_A_ALCA, tampaDeTabuas, type CaixaDeTabuas } from '../caixaComprida'
import type { VersoesDesenhadas } from '.'

/** A espessura da parede e o quanto ela desce, vista de cima (px do protótipo). */
const PAREDE = 2.6
const FUNDURA = 4.4

/** A caixa sem tampa: a sombra, as alças, o lado de dentro, o que ela guarda e as quatro beiras por cima. */
function caixaAberta(c: ContextoDoMovel, cena: Cena, q: CaixaDeTabuas, guarda: (por: Por, ia: number, ib: number) => void): Por {
  const { a, b, mad, sem } = q
  sombraNoChao(cena, levada(caixa(-a, -b, a, b, 0.6), q), q.topo, true)
  alca(c, cena, q, -1)
  alca(c, cena, q, 1)
  const por = porNoLugar(c, cena, q)
  const [ia, ib] = [a - PAREDE, b - PAREDE]
  dentroDoCaixote(por, ia, ib, FUNDURA, mad, 1.06, sem + 100, q.ang)
  guarda(por, ia, ib)
  const beira = (x0: number, y0: number, x1: number, y1: number, dePe: boolean, k: number): void => {
    por(caixa(x0, y0, x1, y1, 0.5), mad, { eixo: dePe ? QUARTO : 0, tabua: 0, bisel: 0.8, contorno: 0.2, tom: 1.06 + 0.08 * hash(k, sem, 1021), semente: sem + k, projeta: { dist: 2.6, forca: 0.42, suave: 1.2 } })
  }
  beira(-a + PAREDE, -b + 0.5, -a + PAREDE * 2, b - 0.5, true, 5)
  beira(a - PAREDE * 2, -b + 0.5, a - PAREDE, b - 0.5, true, 6)
  beira(-a, -b, a, -b + PAREDE, false, 1)
  beira(-a, b - PAREDE, a, b, false, 2)
  beira(-a, -b + PAREDE, -a + PAREDE, b - PAREDE, true, 3)
  beira(a - PAREDE, -b + PAREDE, a, b - PAREDE, true, 4)
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const d of [1.3, 4]) prego(por, sx * (a - d), sy * (b - PAREDE / 2), 0.62)
  return por
}

// ---------- a tampa arrastada ----------

/** Até quanto a tampa escorrega e entorta (px e rad): com menos que isso, de longe ela lia como a caixa fechada. */
const ESCORREGA = 18
const ENTORTA = 0.16

const arrastada: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIXOTE
  const inteira = caixaNaPegada(c, 1130)
  const anda = Math.min(ESCORREGA, c.hw * 0.26)
  const a = (2 * c.hw - SAI_A_ALCA - 1.3 - anda) / 2
  const b = c.hh - 5.2
  const q: CaixaDeTabuas = { ...inteira, x: -c.hw + SAI_A_ALCA + a, y: 1.8, a, b }
  caixaAberta(c, cena, q, (por, ia, ib) => {
    for (let i = 0; i < 9; i += 1) fioDePalha(por, -ia + 6 + 11 * hash(i, 1131, 1), (hash(i, 1131, 2) - 0.5) * 1.3 * ib, 5 + 4 * hash(i, 1131, 3), 0.5 + 2 * hash(i, 1131, 4), 0.86)
  })
  const ang = Math.min(ENTORTA, (c.hh - b - 0.5) / a)
  tampaDeTabuas(c, cena, { ...q, x: q.x + anda, y: -0.3, ang, sem: 1140 }, 11, 1)
}

// ---------- a vazia ----------

const vazia: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIXOTE
  const q = caixaNaPegada(c, 1160)
  const por = caixaAberta(c, cena, q, (doFundo, ia, ib) => {
    // O resto de palha varrido para um canto.
    for (let i = 0; i < 14; i += 1) {
      const t = hash(i, 1161, 1)
      fioDePalha(doFundo, -ia + 5.5 + 17 * t * t, ib - 5.6 - 8 * hash(i, 1161, 2) * (1 - 0.5 * t), 4.4 + 4 * hash(i, 1161, 3), (hash(i, 1161, 4) - 0.5) * 1.7 - 0.3, 0.84 + 0.2 * hash(i, 1161, 5))
    }
  })
  // A tábua que sobrou da tampa, atravessada de beira a beira.
  const x = q.a * 0.46
  const beirada = caixa(-q.a, -q.b + 0.4, q.a, q.b - 0.4)
  const tabua = dentroDe(barra(x - 5, -q.b - 3, x + 4.4, q.b + 3, 7.4), beirada)
  por(tabua, q.mad, { eixo: Math.atan2(2 * q.b + 6, 9.4), tabua: 0, bisel: 0.9, contorno: 0.2, tom: 0.98, semente: 1170, projeta: { dist: 4.6, forca: 0.46, suave: 1.6 } })
  for (const lado of [-1, 1]) for (const d of [-1.6, 1.5]) prego(por, x - 0.3 + lado * 3.9 + d, lado * (q.b - 1.7), 0.74)
}

// ---------- a das armas ----------

/** O latão das guardas, um degrau abaixo do da família: em cima da palha clara ele estourava. */
const LATAO_FOSCO: MaterialDaPeca = { classe: 'metal', rgb: [0xa0, 0x80, 0x48] }

const armas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIXOTE
  const q = caixaNaPegada(c, 1190)
  caixaAberta(c, cena, q, (por, ia, ib) => {
    camaDePalha(por, [-ia + 0.6, -ib + 0.6, ia - 0.6, ib - 0.6], 1191, 0.93)
    const naPalha: Arsenal = { c, cena, metal: LATAO_FOSCO, cabo: { classe: 'madeira', rgb: [0x7c, 0x57, 0x40] }, emCima: true }
    // As armas têm o tamanho delas; na caixa curta elas encolhem até caber.
    const k = Math.min(1, ia / 42)
    espada(naPalha, { x: -16 * k, y: -ib * 0.52, ang: 0.05, k }, ESPADA, 1200)
    espada(naPalha, { x: -13.4 * k, y: ib * 0.24, ang: Math.PI - 0.09, k }, ESPADA_LARGA, 1210)
    espada(naPalha, { x: 25.4 * k, y: -ib * 0.58, ang: Math.PI + 0.1, k: k * 0.94 }, ADAGA, 1220)
    machado(naPalha, { x: 17.4 * k, y: ib * 0.52, ang: -0.04, k: k * 0.84 }, 1230)
    for (let i = 0; i < 13; i += 1) fioDePalha(por, (hash(i, 1192, 1) - 0.5) * 1.8 * ia, (hash(i, 1192, 2) - 0.5) * 1.6 * ib, 7 + 5 * hash(i, 1192, 3), 0.6 + 1.9 * hash(i, 1192, 4), 0.9 + 0.1 * hash(i, 1192, 5))
  })
}

export const versoesDaCaixaComprida: VersoesDesenhadas = { arrastada, vazia, armas }
