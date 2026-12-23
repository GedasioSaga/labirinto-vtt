/**
 * BANCO EM ARCO (22/12/2026): o banco curvo que abraça a fogueira, a mesa redonda e o canto do jardim. Aqui o de MADEIRA;
 * o curto, o de pedra, o de tronco e o de pedra rachado moram em `versoes/bancoEmArcoVersoes.ts`.
 *
 * DE CIMA é um pedaço de roda: três tábuas curvas, uma atrás da outra, com a fresta entre elas, e uma travessa pregada em
 * cada ponta. A 25% de zoom sobra o arco claro com as duas pontas escuras e a sombra comprida embaixo: é ela que diz que
 * aquilo está no alto, e não pintado no chão.
 *
 * QUATRO FECHAM A RODA: na pegada de partida ele abre 90 graus. O centro da roda fica 1,1 casa abaixo do meio da peça, e
 * os outros três são este girado de 90, 180 e 270 graus em volta dele. A curva sai da pegada (`arcada`): mais comprido
 * que fundo, o banco fica mais reto; mais fundo, mais fechado. Nunca passa da caixa.
 *
 * Pegada: 2,2 x 0,9 casa; quem senta olha para baixo. Materiais: `madeira` e `pedra` (a dos bancos de pedra).
 */
import { caixa, elipse, type Forma } from './formas'
import { contato, type Cena, type MaterialDaPeca } from './motor'
import { G, PREGO, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { ESCURO_DO_GASTO, veioDeAnos } from './apoioDosMoveisGastos'
import { aoLongoDaRoda, madeiraEscura, pedacoDeRoda, veioNoArco, type PedacoDeRoda } from './apoioDasCadeirasEBancos'

/** O alto do assento (casas) e a sobra entre o desenho e a caixa (px). */
const ALTURA = 0.3
const BEIRA = 0.7
/** O fundo do assento, em parte da pegada: 0,6 casa de fábrica. A segunda conta não deixa um banco curto virar um gomo. */
const FUNDO = { daAltura: 2 / 3, daLargura: 0.2727 } as const
/** O fundo de fábrica (px): a medida em que as miudezas (prego, fresta, travessa) foram feitas. */
const FUNDO_DE_FABRICA = 33.6
/** O quanto a roda pode fechar de cada lado (rad): daqui em diante as pontas voltavam uma para a outra. */
const ABRE_NO_MAXIMO = 1.45

/** O banco como pedaço de roda: de que raio a que raio, em volta de que ponto, e quanto abre de cada lado (rad). */
export interface Arcada extends PedacoDeRoda {
  /** O tamanho das miudezas: 1 = o de fábrica. */
  readonly k: number
}

/** O arco que cabe na pegada: as costas encostam em cima, a quina de fora nos lados e a de dentro embaixo. */
export function arcada({ w, h }: Pick<ContextoDoMovel, 'w' | 'h'>): Arcada {
  const meia = w / 2 - BEIRA
  const alto = h - 2 * BEIRA
  const fundo = Math.min(h * FUNDO.daAltura, w * FUNDO.daLargura)
  const altura = (abre: number): number => meia * Math.tan(abre / 2) + fundo * Math.cos(abre)
  // A altura cresce com a abertura: a conta procura a abertura que enche a caixa.
  let [menor, abre] = [0.05, ABRE_NO_MAXIMO]
  for (let i = 0; i < 24; i += 1) {
    const meio = (menor + abre) / 2
    if (altura(meio) < alto) menor = meio
    else abre = meio
  }
  const ate = meia / Math.sin(abre)
  return { cx: 0, cy: ate - altura(abre) / 2, de: ate - fundo, ate, meio: -QUARTO, abre, k: fundo / FUNDO_DE_FABRICA }
}

/** Um pedaço do banco: a fatia do fundo (0 = a frente, 1 = as costas) e do comprimento (-1 = a ponta esquerda, 1 = a direita). */
export function fatia(a: Arcada, deFora: readonly [number, number], doLado: readonly [number, number]): PedacoDeRoda {
  const fundo = a.ate - a.de
  const [de, ate] = [a.de + fundo * deFora[0], a.de + fundo * deFora[1]]
  return { cx: a.cx, cy: a.cy, de, ate, meio: a.meio + (a.abre * (doLado[0] + doLado[1])) / 2, abre: (a.abre * (doLado[1] - doLado[0])) / 2 }
}

/** Um ponto do banco, com o x no rumo de fora: `lado` de -1 a 1 no comprimento, `deFora` de 0 (a frente) a 1 (as costas). */
export function noBanco(a: Arcada, lado: number, deFora: number): Lugar {
  const ang = a.meio + a.abre * lado
  const r = a.de + (a.ate - a.de) * deFora
  return { x: a.cx + Math.cos(ang) * r, y: a.cy + Math.sin(ang) * r, ang }
}

/** A sombra do banco: a comprida, do assento no ar, e a funda, do chão embaixo dele. */
export function sombraDoArco(cena: Cena, assento: Forma, a: Arcada): void {
  cena.sombras.push({ forma: assento, z: ALTURA * G * a.k, solta: true, forca: 0.34 }, { forma: assento, z: 5 * a.k, forca: 0.34, suave: 1.8 })
}

/** Os dois pés: a tábua em pé embaixo de cada ponta, que toca o chão. */
export function contatoDosPes(cena: Cena, a: Arcada, forca = 0.36): void {
  for (const lado of [-0.86, 0.86]) cena.sombras.push(contato(pedacoDeRoda(fatia(a, [0.04, 0.96], [lado - 0.07, lado + 0.07])), forca))
}

export const MADEIRA_DO_ARCO = 0.12

/** As tábuas, das costas para a frente: onde começa e acaba no fundo, onde fica a emenda e o tom de cada pedaço. */
const TABUAS: readonly { readonly fundo: readonly [number, number]; readonly emenda?: number; readonly tons: readonly [number, number] }[] = [
  { fundo: [0.682, 1], emenda: -0.3, tons: [0.94, 1.03] },
  { fundo: [0.342, 0.65], emenda: 0.26, tons: [1.06, 0.97] },
  { fundo: [0, 0.31], tons: [1.05, 1.05] },
]
/** Quanto cada tábua passa ou falta na ponta (parte da abertura), e a fresta da emenda. */
const PONTAS: readonly (readonly [number, number])[] = [[-0.985, 0.972], [-0.97, 0.99], [-0.99, 0.978]]
const FRESTA = 0.007

function porTabuas(c: ContextoDoMovel, cena: Cena, a: Arcada, mat: MaterialDaPeca): void {
  TABUAS.forEach(({ fundo, emenda, tons }, i) => {
    const [de, ate] = PONTAS[i]
    const pedacos: readonly (readonly [number, number])[] = emenda === undefined ? [[de, ate]] : [[de, emenda - FRESTA], [emenda + FRESTA, ate]]
    pedacos.forEach((lado, j) => {
      const roda = fatia(a, fundo, lado)
      const sem = 300 + i * 7 + j
      const meio = (roda.de + roda.ate) / 2
      const longe = roda.abre * meio
      const textura = veioDeAnos({ sem, trincas: 1, de: -longe, ate: longe, meio, m: (roda.ate - roda.de) / 2, dentro: aoLongoDaRoda(roda) })
      cena.partes.push(c.peca(pedacoDeRoda(roda, 0.9 * a.k), mat, { tabua: 0, arco: veioNoArco(roda), bisel: 1.4 * a.k, contorno: 0.16, tom: tons[j], semente: sem, textura }))
      if (emenda !== undefined) porPrego(c, cena, noBanco(a, lado[1 - j] + (j === 0 ? -0.022 : 0.022), (fundo[0] + fundo[1]) / 2), a.k)
    })
  })
}

function porPrego(c: ContextoDoMovel, cena: Cena, { x, y }: Lugar, k: number): void {
  cena.partes.push(c.peca(elipse(x, y, 0.95 * k, 0.95 * k), PREGO, { bisel: 0.8 * k, contorno: 0 }))
}

/** Onde a travessa atravessa (parte da abertura) e a meia largura dela (px). */
const ONDE_ATRAVESSA = 0.875
const MEIA_TRAVESSA = 2.7

/** A travessa de cada ponta, pregada em cima das três tábuas, com um nada de sobra para fora delas. */
function porTravessas(c: ContextoDoMovel, cena: Cena, a: Arcada, mat: MaterialDaPeca): void {
  const { k } = a
  const meio = (a.ate - a.de) / 2
  for (const lado of [-ONDE_ATRAVESSA, ONDE_ATRAVESSA]) {
    const lugar = noBanco(a, lado, 0.5)
    const pau = levada(caixa(-meio + 1.4 * k, -MEIA_TRAVESSA * k, meio - 1.2 * k, MEIA_TRAVESSA * k, 1.1 * k), lugar)
    cena.partes.push(c.peca(pau, mat, { eixo: lugar.ang, tabua: 0, bisel: 1.3 * k, contorno: 0.2, tom: 0.98, semente: lado < 0 ? 330 : 331, projeta: { dist: 1.5 * k, forca: 0.36, suave: 0.9 * k } }))
    for (const { fundo } of TABUAS) porPrego(c, cena, noBanco(a, lado, (fundo[0] + fundo[1]) / 2), k)
  }
}

export const montarBancoEmArco: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_GASTO
  const a = arcada(c)
  sombraDoArco(cena, pedacoDeRoda(fatia(a, [0, 1], [-0.98, 0.98])), a)
  contatoDosPes(cena, a)
  porTabuas(c, cena, a, madeiraEscura(c.m.madeira, MADEIRA_DO_ARCO))
  porTravessas(c, cena, a, madeiraEscura(c.m.madeira, 0.42))
}
