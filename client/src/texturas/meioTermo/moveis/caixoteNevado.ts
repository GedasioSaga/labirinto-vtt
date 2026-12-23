/**
 * CAIXOTE E BARRIL COM NEVE (22/12/2026, item 16 do goal, família "Caixas e caixotes"): a carga esquecida no inverno,
 * vista de cima. É o caixote e o barril que já existem, na mesma medida e na mesma madeira crua, com um punhado de neve
 * encostado num canto só.
 *
 * REFEITO em 23/12/2026, depois do conselho. A peça é feita para o chão de neve, e lá ela sumia: a madeira gasta tem o
 * cinza da rocha e a placa branca cobria a metade, então o caixote virava mais uma pedra nevada. Agora quem fala é a
 * madeira: duas ripas da moldura e uma travessa sempre inteiras, a neve em menos de um terço da tampa e sempre um dedo
 * para DENTRO da beira. No chão branco é esse filete de madeira que fecha o quadrado.
 *
 * O que diz "neve" e não "tinta branca" são os três degraus dela: o fio azul que sai do lado de baixo, a beira que cai
 * e o alto claro, com a tampa afundada marcando de leve por baixo.
 *
 * Aqui ficam o CAIXOTE (o desenho de partida) e quem deita a neve; o caixote quebrado, o barril e o trio (dois caixotes
 * e um barril) estão em `versoes/caixoteNevadoVersoes.ts`. Material: `madeira`; a neve e o aro do barril são fixos.
 */
import type { Rgb } from '../../ruido'
import { caixa, dentroDe, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixoteFechado, larguraDaMoldura, levada, madeiraCrua, mancha, porNoLugar, type Caixote, type Lugar, type Por } from './apoioDosCaixotes'
import { TOM_DA_NEVE_NA_SOMBRA } from './bonecoDeNeve'

/** A altura do caixote, em casas, e os meios lados dele em fração da meia pegada. */
const ALTURA_DO_NEVADO = 0.5
const NA_PEGADA = 0.93
/** O escuro da carga na neve: frio, para a madeira na sombra não avermelhar do lado do branco. */
export const ESCURO_DO_FRIO: Rgb = [0x46, 0x43, 0x42]

const liso = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })
/** Os degraus da neve: o fio na sombra, a beira que cai, o alto, e a cova de leve onde a tampa afunda. */
export const NEVE_NA_SOMBRA = liso(TOM_DA_NEVE_NA_SOMBRA)
const BEIRA_DA_NEVE = liso([0xcd, 0xd8, 0xe3])
const ALTO_DA_NEVE = liso([0xe8, 0xed, 0xf1])
const COVA_DA_NEVE = liso([0xc2, 0xce, 0xdb])

/** O quanto o fio azul sai por baixo da placa, para baixo à direita (px do protótipo). */
const FIO_AZUL: Lugar = { x: 1.05, y: 0.9, ang: 0 }
const GROSSURA_DA_PLACA = 2.6

/** O alto da neve: o grão de cristal e as ondas largas que o vento deixa. */
const texDoAlto: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += ruido(x * 1.1 + 3.1, y * 1.1 + 7.7) * 0.03 + ruido(x * 0.17 + 1.7, y * 0.17 + 9.3) * 0.08
}

/** Deita uma placa de neve em cima do que já está pintado. `cova`: a parte de baixo dela que é funda (o vão da tampa). */
export function deitarNeve(c: ContextoDoMovel, cena: Cena, placa: Forma, sem: number, grossura = GROSSURA_DA_PLACA, cova?: Forma): void {
  const por: Por = porNoLugar(c, cena, { x: 0, y: 0, ang: 0 })
  // O alto encosta na beira do lado da luz e se afasta dela do lado da sombra.
  const alto: Forma = { b: placa.b, d: (x, y) => placa.d(x + grossura * 0.3, y + grossura * 0.26) + grossura * 0.5 }
  por(levada(placa, FIO_AZUL), NEVE_NA_SOMBRA, { bisel: 0, contorno: 0.06, projeta: { dist: grossura * 0.7, forca: 0.36, suave: 1.2 } })
  por(placa, BEIRA_DA_NEVE, { bisel: 0, contorno: 0, semente: sem })
  por(alto, ALTO_DA_NEVE, { bisel: 0, contorno: 0, suave: grossura * 0.8, textura: texDoAlto, semente: sem + 1 })
  if (cova !== undefined) por(dentroDe(cova, alto), COVA_DA_NEVE, { bisel: 0, contorno: 0, alfa: 0.4, suave: 3 })
}

/** O filete de madeira que a neve sempre deixa na beira do caixote (px do protótipo). */
const FILETE = 1.9

/** A neve de um caixote fechado, no lugar dele: os pontos são frações dos meios lados, e ela nunca chega à beira. */
export function neveNoCaixote(c: ContextoDoMovel, cena: Cena, q: Caixote, pontos: readonly Ponto[], sem: number, grossura = GROSSURA_DA_PLACA): void {
  const placa = mancha(pontos.map(([x, y]): Ponto => [x * q.a, y * q.b]))
  const tampa = caixa(-q.a + FILETE, -q.b + FILETE, q.a - FILETE, q.b - FILETE, FILETE)
  const m = larguraDaMoldura(q)
  deitarNeve(c, cena, levada(dentroDe(placa, tampa), q), sem, grossura, levada(caixa(-q.a + m, -q.b + m, q.a - m, q.b - m), q))
}

/**
 * O punhado de neve: o canto de cima à esquerda, de onde vem o vento, e um dedo de cada ripa vizinha. A frente dele
 * corre em barras e para antes da travessa que sobe para a direita: ela, a ripa de baixo e a da direita ficam inteiras.
 */
export const NO_CANTO: readonly Ponto[] = [
  [-0.95, -0.98], [-0.5, -0.94], [-0.1, -0.98], [0.26, -0.94], [0.42, -0.86], [0.36, -0.73], [0.12, -0.68], [0.02, -0.52], [-0.18, -0.48], [-0.26, -0.3],
  [-0.46, -0.24], [-0.5, -0.04], [-0.66, 0.02], [-0.72, 0.22], [-0.85, 0.3], [-0.95, 0.2], [-0.98, -0.1], [-0.94, -0.5],
]

/** O caixote do tamanho da pegada, no chão. */
export function caixoteInteiro(c: ContextoDoMovel): Caixote {
  return { x: 0, y: 0, ang: 0, a: c.hw * NA_PEGADA, b: c.hh * NA_PEGADA, topo: c.g * ALTURA_DO_NEVADO, degrau: 0, mad: madeiraCrua(c.m.madeira), tom: 1, sem: 300 }
}

export const montarCaixoteNevado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const q = caixoteInteiro(c)
  caixoteFechado(c, cena, q)
  neveNoCaixote(c, cena, q, NO_CANTO, 340)
}
