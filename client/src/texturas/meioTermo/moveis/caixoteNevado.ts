/**
 * CAIXOTE E BARRIL COM NEVE (22/12/2026, item 16 do goal, família "Caixas e caixotes"): a carga esquecida no inverno,
 * vista de cima. É o caixote e o barril que já existem, na mesma medida, com a madeira gasta e uma placa de neve torta
 * que cobre de um canto até a metade da tampa.
 *
 * O que diz "neve" e não "tinta branca" são os três degraus dela: o fio azul que sai do lado de baixo, a beira que cai
 * e o alto claro, com a tampa afundada marcando de leve por baixo. O que diz "caixote" é a metade que ficou de fora,
 * com a travessa à mostra. A 25% de zoom sobra a mancha clara cortando o quadrado escuro na diagonal.
 *
 * Aqui ficam o CAIXOTE (o desenho de partida) e quem deita a neve; o caixote quebrado, o barril e o trio (dois caixotes
 * e um barril) estão em `versoes/caixoteNevadoVersoes.ts`. Material: `madeira`; a neve e o aro do barril são fixos.
 */
import type { Rgb } from '../../ruido'
import { caixa, dentroDe, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixoteFechado, larguraDaMoldura, levada, mancha, porNoLugar, type Caixote, type Lugar, type Por } from './apoioDosCaixotes'
import { TOM_DA_NEVE_NA_SOMBRA } from './bonecoDeNeve'

/** A altura do caixote, em casas, e os meios lados dele em fração da meia pegada (a neve passa um nada da beira). */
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

/** Uma placa num caixote, no lugar dele: os pontos são frações dos meios lados. */
export function placaNoLugar(pontos: readonly Ponto[], q: Caixote): Forma {
  return levada(mancha(pontos.map(([x, y]): Ponto => [x * q.a, y * q.b])), q)
}

/** O vão da tampa de um caixote fechado, no lugar dele. */
export function vaoDaTampa(q: Caixote): Forma {
  const m = larguraDaMoldura(q)
  return levada(caixa(-q.a + m, -q.b + m, q.a - m, q.b - m), q)
}

/** A placa grande: do canto de cima à esquerda até a metade da tampa, com a beira em barras de tamanhos diferentes. */
export const DO_CANTO_A_METADE: readonly Ponto[] = [
  [-1.03, -1.03], [-0.45, -1.05], [0.2, -1.03], [0.66, -1.05], [0.88, -0.96], [0.84, -0.76], [0.6, -0.7], [0.5, -0.5], [0.52, -0.26], [0.34, -0.12],
  [0.06, -0.14], [-0.1, 0.04], [-0.08, 0.32], [-0.26, 0.48], [-0.54, 0.42], [-0.66, 0.58], [-0.66, 0.84], [-0.82, 0.99], [-1.02, 0.92], [-1.05, 0.3], [-1.04, -0.4],
]
/** O que o vento juntou do outro lado, no canto de dentro da moldura. */
const NO_CANTO_DE_DENTRO: readonly Ponto[] = [[0.06, 0.69], [0.2, 0.63], [0.38, 0.63], [0.52, 0.57], [0.6, 0.44], [0.62, 0.24], [0.69, 0.16], [0.7, 0.5], [0.7, 0.7], [0.4, 0.71]]

/** O caixote de madeira gasta do tamanho da pegada, no chão. */
export function caixoteGasto(c: ContextoDoMovel): Caixote {
  return { x: 0, y: 0, ang: 0, a: c.hw * NA_PEGADA, b: c.hh * NA_PEGADA, topo: c.g * ALTURA_DO_NEVADO, degrau: 0, mad: c.m.madeira, tom: 1, sem: 300 }
}

export const montarCaixoteNevado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const q = caixoteGasto(c)
  caixoteFechado(c, cena, q)
  deitarNeve(c, cena, placaNoLugar(NO_CANTO_DE_DENTRO, q), 344, 1.5)
  deitarNeve(c, cena, placaNoLugar(DO_CANTO_A_METADE, q), 340, GROSSURA_DA_PLACA, vaoDaTampa(q))
}
