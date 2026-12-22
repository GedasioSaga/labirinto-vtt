/**
 * CASTIÇAL DE TRÊS VELAS visto de cima (22/12/2026, família "Fogo e vela" do item 16 do goal): a barra de latão com três
 * pratinhos em linha e uma vela em cada. Este, o de partida, é o DE PAREDE: a chapa fica na beira de cima da pegada,
 * encostada na parede, e dela saem a haste e os dois braços em voluta que seguram a barra. Vai dos dois lados da porta, do
 * altar e da lareira.
 *
 * A 25% de zoom sobram três chamas em fila em cima de um risco dourado. O candelabro de chão é a roda de cinco braços; a
 * vela no pires é uma só.
 *
 * O perigo daqui é o semáforo: três discos iguais numa barra. O que o desfaz: o pratinho tem a beira em gomos, cada vela
 * tem uma altura e escorre para um lado, a chama sai do disco, e as volutas entre os pratos mostram que é ferragem.
 *
 * As outras versões (de mesa, de pé, tombado) estão em `versoes/casticalDeTresVelasVersoes.ts`. Um lugar de material, o
 * metal (de partida, latão). A variante 1, a dos móveis que acendem, apaga as velas.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, caixa, capsula, dentroDe, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type OpcoesDaPeca } from './motor'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_LATAO } from './lampiaoDeMesa'
import { clarao, fogoDaVela, toco, type Vela } from './apoioDoFogoEVela'

/** A medida de partida (px do protótipo): 0,7 x 0,3 casa. */
export const PEGADA_DO_CASTICAL: Ponto = [39.2, 16.8]
/** A altura de partida, a da sombra: meia casa (28 px). */
export const ALTURA_DO_CASTICAL = 28

const VOLTA = Math.PI * 2
/** Brilho do latão velho: com o de partida do motor (0,42) ele estourava em amarelo-limão e lia como ouro novo. */
const BRILHO_DO_LATAO = 0.15
/** O latão um nada mais fechado que o material, no tom do lampião de mesa. */
const TOM_DO_LATAO = 0.92

/** Uma peça de metal do castiçal, com o brilho e o contorno da casa. */
export function ferragem(c: ContextoDoMovel, cena: Cena, forma: Forma, sem: number, o: OpcoesDaPeca): void {
  cena.partes.push(c.peca(forma, c.m.metal, { tabua: 0, contorno: 0.18, metal: BRILHO_DO_LATAO, ...o, tom: (o.tom ?? 1) * TOM_DO_LATAO, semente: sem }))
}

/** A curva de Bézier em pontos: o arame das volutas. */
export function voluta(a: Ponto, b: Ponto, d: Ponto, e: Ponto, n = 12): Ponto[] {
  return Array.from({ length: n + 1 }, (_, i): Ponto => {
    const t = i / n
    const u = 1 - t
    const em = (q: 0 | 1): number => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * d[q] + t * t * t * e[q]
    return [em(0), em(1)]
  })
}

/** O disco de beira em gomos: a do pratinho. `fundo`: quanto cada gomo entra, em fração do raio. */
function discoEmGomos(x: number, y: number, r: number, gomos: number, fundo: number): Forma {
  const n = gomos * 6
  return poligono(Array.from({ length: n }, (_, i): Ponto => {
    const a = (i / n) * VOLTA
    const k = r * (1 - fundo + fundo * Math.abs(Math.cos((a * gomos) / 2)))
    return [x + Math.cos(a) * k, y + Math.sin(a) * k]
  }))
}

/** Uma vareta roliça. `sobe`: a que altura ela passa do que está embaixo (px da sombra que projeta). */
export function vareta(c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto[], m: number, tom: number, sem: number, sobe = 1.2): void {
  ferragem(c, cena, cadeia(pontos, m), sem, { bisel: m, tom, projeta: { dist: sobe, forca: 0.32, suave: 0.8 } })
}

/** A bolinha da ponta das barras. */
export function bolinha(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  ferragem(c, cena, elipse(x, y, r, r), sem, { bisel: r * 0.8, tom: 0.96, projeta: { dist: 0.8, forca: 0.3, suave: 0.7 } })
}

export interface Copo extends Vela {
  /** O raio do pratinho que apara a cera (px) e os gomos da beira dele. */
  readonly prato: number
  readonly gomos: number
}

/** O pratinho de aparar cera: a beira em gomos, virada para cima, e o fundo mais baixo e mais escuro. */
function pratinho(c: ContextoDoMovel, cena: Cena, { x, y, prato: r, gomos }: Copo, sobe: number, sem: number): void {
  ferragem(c, cena, discoEmGomos(x, y, r, gomos, 0.13), sem, { bisel: r * 0.24, tom: 1.04, projeta: { dist: sobe, forca: 0.36, suave: 1 } })
  ferragem(c, cena, elipse(x, y, r * 0.72, r * 0.72), sem + 1, { bisel: 0, contorno: 0.08, tom: 0.76, metal: 0.05, recesso: { k: 1, forca: 0.26 } })
}

/** As velas dos pratinhos: o toco, o clarão no metal e a chama. `sobe`: quanto o pratinho fica acima do que está embaixo. */
export function velasNosPratos(c: ContextoDoMovel, cena: Cena, copos: readonly Copo[], sobe: number, acesas: boolean, sem: number): void {
  copos.forEach((q, i) => {
    pratinho(c, cena, q, sobe, sem + i * 20)
    toco(c, cena, q, { acesa: acesas, semSombraNoChao: true, projeta: { dist: 1.1 + q.alta * 0.1, forca: 0.4, suave: 0.8 } }, sem + i * 20 + 4)
  })
  if (acesas) copos.forEach((q, i) => fogoDaVela(c, cena, q, sem + 200 + i * 10))
}

/** A sombra no chão da barra e dos pratinhos, a `alto` px dele. */
export function sombraDosPratos(cena: Cena, copos: readonly Copo[], alto: number): void {
  const [a, b] = [copos[0], copos[copos.length - 1]]
  cena.sombras.push({ forma: capsula(a.x, a.y, b.x, b.y, 1.3), z: alto }, ...copos.map(({ x, y, prato }) => ({ forma: elipse(x, y, prato * 0.94, prato * 0.94), z: alto })))
}

/** O clarão das três chamas no chão, na parede ou na mesa. Vai antes das peças. */
export function claraoDasTres(c: ContextoDoMovel, cena: Cena, y: number, sem: number): void {
  clarao(c, cena, [0, y], 30, 17, 0.6, sem)
}

const COPOS_DA_PAREDE: readonly Copo[] = [
  { x: -12.7, y: 2.5, r: 2.7, alta: 8, escorre: 2.3, prato: 5, gomos: 8 },
  { x: 0, y: 2.9, r: 2.8, alta: 11, escorre: 0.9, derretida: 0.5, prato: 5, gomos: 8 },
  { x: 12.7, y: 2.5, r: 2.6, alta: 5, escorre: 0.2, derretida: 0.75, prato: 5, gomos: 8 },
]

/** A chapa da parede, a haste e os dois braços em voluta que vão até a barra. */
function ferragemDaParede(c: ContextoDoMovel, cena: Cena): void {
  // A parede corta a chapa reta: nada passa da beira de cima da pegada.
  const chapa = dentroDe(uniao(caixa(-9.4, -9.4, 9.4, -6.1, 1), elipse(0, -7, 4.6, 2.7)), caixa(-20, -8.4, 20, 0))
  cena.sombras.push(contato(chapa, 0.24))
  sombraDosPratos(cena, COPOS_DA_PAREDE, ALTURA_DO_CASTICAL * 0.46)
  ferragem(c, cena, chapa, 8701, { bisel: 0.9, tom: 0.88, projeta: { dist: 0.8, forca: 0.26 } })
  ;[-7.4, 7.4].forEach((x, i) => ferragem(c, cena, elipse(x, -7.3, 0.7, 0.7), 8702 + i, { bisel: 0.5, tom: 0.7 }))
  ;[-1, 1].forEach((lado, i) => {
    // O braço sai da chapa, abre para fora e volta por dentro até a barra, com o caracol na ponta.
    vareta(c, cena, voluta([lado * 2, -5.2], [lado * 8.4, -7.6], [lado * 14.8, -4.2], [lado * 12.4, 1.8]), 0.95, 0.96, 8704 + i)
    vareta(c, cena, voluta([lado * 6.2, 2], [lado * 9.4, -2.6], [lado * 5.4, -4.8], [lado * 4.4, -2.2], 9), 0.72, 0.92, 8706 + i)
  })
  vareta(c, cena, [[0, -6.6], [0, 2.4]], 1.5, 0.98, 8708)
  vareta(c, cena, [[-17.2, 2.5], [17.2, 2.5]], 1.1, 1.02, 8709, 1.8)
  bolinha(c, cena, -17.9, 2.5, 1.65, 8710)
  bolinha(c, cena, 17.9, 2.5, 1.65, 8711)
}

export const montarCasticalDeTresVelas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_LATAO
  const acesas = c.variante !== 1
  noTamanho(c, cena, PEGADA_DO_CASTICAL, (alvo) => {
    if (acesas) claraoDasTres(c, alvo, 1, 8700)
    ferragemDaParede(c, alvo)
    velasNosPratos(c, alvo, COPOS_DA_PAREDE, 1.6, acesas, 8720)
  })
}
