/**
 * FRASCOS DE POÇÃO vistos de cima (22/12/2026, item 16 do goal, família "Comes, bebes e frascos"): os quatro vidrinhos
 * que alguém deixou juntos na mesa do alquimista, no criado-mudo do doente ou no chão da masmorra. Um BALÃO turquesa, um
 * QUADRADO âmbar, um redondo vermelho e um TUBINHO verde, desencontrados, com a rolha no meio e a etiqueta de papel
 * amarrada no gargalo do maior.
 *
 * Quem lê "frasco" de cima é a rolha clara no meio do líquido colorido, com a meia-lua branca do vidro do lado da luz e
 * a mancha de cor que atravessa e cai na mesa (`apoioDosComesEBebes.ts`). Todos redondos e do mesmo tamanho, viravam
 * botões (ou olhos): por isso cada um tem a forma e a medida dele.
 *
 * A 25% de zoom (uns 7 px) sobram quatro pingos de cor, turquesa, âmbar, vermelho e verde; a rolha, o reflexo e a
 * etiqueta somem.
 *
 * Sem material: vidro, líquido e cortiça são de cor fixa (a cor É o frasco). Medidas na pegada de partida (0,45 x 0,35
 * casa); maior ou menor, os frascos crescem por igual. O giro só serve para o reflexo. As outras versões estão em
 * `versoes/frascosDeRemedioVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { caixa, cadeia, elipse, type Ponto } from './formas'
import { ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { porNoLugar, type Lugar } from './apoioDosCaixotes'
import { liso, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { AMBAR, emPe, ESCURO_DO_VIDRO, luzNoChao, TURQUESA, VERDE, VERMELHO, type EmPe } from './apoioDosComesEBebes'

/** A pegada de partida (px do protótipo): 0,45 x 0,35 casa. */
export const PEGADA_DOS_FRASCOS: Ponto = [25.2, 19.6]

/** A altura do frasco (px): 0,1 casa. */
const Z_DO_FRASCO = 5.6

/** O que muda de um frasco para o outro; o resto sai do tamanho. */
export type Frasco = Omit<EmPe, 'z'>

/** O frasco redondo de raio `r`. */
export const redondo = (r: number): Pick<EmPe, 'corpo' | 'fundo'> => ({ corpo: elipse(0, 0, r, r), fundo: r })
/** O frasco quadrado de meio lado `a`, de quina arredondada. */
export const quadrado = (a: number): Pick<EmPe, 'corpo' | 'fundo'> => ({ corpo: caixa(-a, -a, a, a, a * 0.36), fundo: a })

/** Uma turma de frascos: primeiro a luz que cada um larga no chão, depois os frascos, do mais longe da luz ao mais perto. */
export function turmaDeFrascos(c: ContextoDoMovel, cena: Cena, frascos: readonly Frasco[]): void {
  for (const q of frascos) luzNoChao(c, cena, q.x, q.y, q.fundo, q.liquido)
  for (const q of frascos) emPe(c, cena, { ...q, z: Z_DO_FRASCO })
}

const BARBANTE: Rgb = [0xb0, 0x90, 0x62]
const PAPEL_DA_ETIQUETA: Rgb = [0xe6, 0xda, 0xbc]
const TINTA_DA_ETIQUETA: Rgb = [0x7a, 0x62, 0x4c]

/** A etiqueta de papel amarrada no gargalo: o barbante e o papelzinho com uma linha escrita. */
function etiqueta(c: ContextoDoMovel, cena: Cena, doGargalo: Ponto, lugar: Lugar, sem: number): void {
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const furo: Ponto = [lugar.x - co * 1.7, lugar.y - si * 1.7]
  const meio: Ponto = [(doGargalo[0] + furo[0]) / 2 + 0.7, (doGargalo[1] + furo[1]) / 2 + 0.3]
  cena.partes.push(c.peca(cadeia([doGargalo, meio, furo], 0.34), liso(BARBANTE), { tabua: 0, bisel: 0, contorno: 0.1, semente: sem, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } }))
  porNoLugar(c, cena, lugar)(caixa(-2.4, -1.35, 2.4, 1.35, 0.5), liso(PAPEL_DA_ETIQUETA), {
    tabua: 0,
    bisel: 0,
    contorno: 0.18,
    semente: sem + 1,
    projeta: { dist: 0.7, forca: 0.36, suave: 0.5 },
    textura: noLugar(lugar, (px, py, s, escala) => {
      s[3] += ruido(px * 0.6 + sem, py * 0.6) * 0.06
      if (px > -0.6 && px < 1.7) tingir(s, TINTA_DA_ETIQUETA, 0.75 * traco(py, 0.36, escala))
    }),
  })
}

const OS_QUATRO: readonly Frasco[] = [
  { x: 0.7, y: 5.2, ang: 0, ...redondo(4.2), liquido: VERMELHO, gargalo: 1.75, tampa: 'rolha', sem: 9620 },
  { x: 8.8, y: 4.5, ang: 0, ...redondo(3.2), liquido: VERDE, gargalo: 1.6, tampa: 'rolha', sem: 9630 },
  { x: 5.4, y: -4.1, ang: 0.3, ...quadrado(4.2), liquido: AMBAR, gargalo: 1.75, tampa: 'rolha', sem: 9610 },
  { x: -5.6, y: -3.2, ang: 0, ...redondo(5.6), liquido: TURQUESA, gargalo: 2, tampa: 'rolha', sem: 9600 },
]

export const montarFrascosDeRemedio: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DOS_FRASCOS, (cena) => {
    cena.corDoPiso = ESCURO_DO_VIDRO
    turmaDeFrascos(c, cena, OS_QUATRO)
    etiqueta(c, cena, [-7, -1.4], { x: -8.7, y: 5.4, ang: 1.9 }, 9640)
  })
}
