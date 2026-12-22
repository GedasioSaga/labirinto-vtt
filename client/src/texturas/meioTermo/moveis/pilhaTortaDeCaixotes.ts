/**
 * PILHA TORTA DE CAIXOTES (22/12/2026, item 16 do goal, família "Caixas e caixotes"): o monte de caixotes jogados um
 * por cima do outro, visto de cima. Enche canto de armazém, cais, beco e acampamento.
 *
 * O que diz "pilha" e não "caixotes lado a lado": cada um tem o giro dele e cobre metade do vizinho, sem vão entre os
 * dois; o de baixo é mais escuro e leva a sombra do de cima; e a sombra no chão sai da altura de cada um. A 25% de
 * zoom sobram os quadrados tortos em degraus de claro e escuro e os X das tampas. A pilha de caixas do catálogo é um
 * arranjo só, de caixotes retos; esta nasce torta e tem cinco montes diferentes.
 *
 * Aqui ficam o TRIO EM ESTRELA (o desenho de partida) e quem monta um monte a partir da lista das coisas dele; os
 * outros quatro (o monte de quina, a torre torta, o dos dois barris e o saqueado) estão em
 * `versoes/pilhaTortaDeCaixotesVersoes.ts`. As posições são frações da meia pegada e os tamanhos, do menor meio lado: a
 * pilha esticada afasta os caixotes. Materiais: `madeira` e `madeiraEscura`, porque caixote de pilha não vem todo da
 * mesma tábua; os aros dos barris, a palha e os pregos são fixos.
 */
import type { Cena } from './motor'
import { caixa, dentroDe } from './formas'
import { materialDaPeca, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import {
  barrilDeCima, caixoteDeTravessas, caixoteFechado, corpoDoCaixote, dentroDoCaixote, ESCURO_DO_CAIXOTE, ferroAzulado, larguraDaMoldura, levada, madeiraCrua, moldura, porNoLugar,
  prego, sombraNoChao, sombraNoDeBaixo, tufoDePalha, type Caixote,
} from './apoioDosCaixotes'

/** Onde uma coisa do monte fica e a altura dela. */
interface NoMonte {
  /** O meio, em frações da meia pegada, e o giro (rad). */
  readonly x: number
  readonly y: number
  readonly ang?: number
  /** O meio lado (ou o raio), em fração do menor meio lado da pegada. */
  readonly meio: number
  /** A altura do alto dela e o degrau até o que está embaixo, em casas (degrau 0 = está no chão). */
  readonly topo: number
  readonly degrau?: number
  /** O tom: os de baixo do monte, mais escuros. */
  readonly tom: number
  /** Da madeira escura do monte (sem isto, da clara). */
  readonly escura?: boolean
}

/**
 * Uma coisa do monte: o caixote de tampa em cruz, o de travessas, o aberto (`palha`: com o recheio dentro), a tampa
 * arrancada (`falta`: a tábua que se soltou dela), o barril em pé e a palha derramada no chão.
 */
export type Coisa = NoMonte & ({ readonly tipo: 'cruz' | 'travessas' | 'barril' | 'palha' } | { readonly tipo: 'aberto'; readonly palha?: boolean } | { readonly tipo: 'tampa'; readonly falta: number })

const ARO_DO_BARRIL = ferroAzulado(materialDaPeca('ferro'))
/** O quanto o fundo do caixote aberto fica para dentro da boca, em fração do meio lado. */
const FUNDURA = 0.24
/** A grossura da tampa solta (px do protótipo): é a sombra curta dela que diz que está deitada. */
const GROSSURA_DA_TAMPA = 2.6

function caixoteAberto(c: ContextoDoMovel, cena: Cena, q: Caixote, comPalha: boolean): void {
  const por = corpoDoCaixote(c, cena, q)
  const m = larguraDaMoldura(q)
  const [ia, ib] = [q.a - m, q.b - m]
  dentroDoCaixote(por, ia + 0.4, ib + 0.4, q.a * FUNDURA, q.mad, q.tom, q.sem + 10, q.ang)
  if (comPalha) {
    const boca = caixa(-ia, -ib, ia, ib)
    tufoDePalha((forma, mat, o) => por(dentroDe(forma, boca), mat, o), -ia * 0.1, ib * 0.36, ia * 0.76, ib * 0.5, 16, q.sem + 40, 0.92)
  }
  moldura(por, q.a, q.b, m, q.mad, q.tom * 1.03, q.sem + 30)
}

/** A tampa arrancada: as tábuas (menos a que faltou) presas nas duas travessas, com os pregos para fora. */
function tampaSolta(c: ContextoDoMovel, cena: Cena, q: Caixote, falta: number): void {
  const por = porNoLugar(c, cena, q)
  const { a, b, mad, tom, sem } = q
  const TABUAS = 4
  const larg = (2 * b) / TABUAS
  // Por baixo da tampa atravessada no alto o chão não pega luz: sem isto, ele aparecia claro pelas frestas.
  if (q.degrau > 0) por(caixa(-a + 2, -b + 0.6, a - 2, b - 0.6), { classe: 'liso', rgb: ESCURO_DO_CAIXOTE }, { bisel: 0, contorno: 0, alfa: 0.8 })
  const naAltura = q.degrau > 0 ? sombraNoDeBaixo(q.degrau) : { dist: GROSSURA_DA_TAMPA * 0.5, forca: 0.36, suave: 0.9 }
  for (let i = 0; i < TABUAS; i += 1) {
    if (i === falta) continue
    // As pontas não acabam juntas: a tampa foi arrancada na marra.
    const sobra = ((i * 7 + sem) % 5) * 0.5
    const tabua = caixa(-a + sobra, -b + i * larg + 0.3, a - ((i * 3 + sem) % 4) * 0.6, -b + (i + 1) * larg - 0.3, 0.5)
    sombraNoChao(cena, levada(tabua, q), q.topo, q.degrau === 0)
    por(tabua, mad, { tabua: 0, bisel: 0.9, contorno: 0.18, tom: tom * (i % 2 === 0 ? 0.96 : 1.04), semente: sem + i, projeta: naAltura })
  }
  for (const lado of [-1, 1]) {
    const x = lado * a * 0.6
    por(caixa(x - 2.6, -b - 0.4, x + 2.6, b + 0.4, 0.5), mad, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.2, tom: tom * 1.05, semente: sem + 8 + lado, projeta: { dist: 1.4, forca: 0.36, suave: 0.8 } })
    for (const fy of [-0.75, -0.25, 0.25, 0.75]) prego(por, x, fy * b)
  }
}

/** Monta o monte, na ordem da lista: do que está no chão para o do alto. */
export function montarMonte(c: ContextoDoMovel, cena: Cena, coisas: readonly Coisa[]): void {
  cena.corDoPiso = ESCURO_DO_CAIXOTE
  const R = Math.min(c.hw, c.hh)
  coisas.forEach((coisa, i) => {
    const mad = madeiraCrua(coisa.escura === true ? c.m.madeiraEscura : c.m.madeira)
    const meio = coisa.meio * R
    const q: Caixote = {
      x: coisa.x * c.hw,
      y: coisa.y * c.hh,
      ang: coisa.ang ?? 0,
      a: meio,
      b: meio,
      topo: coisa.topo * c.g,
      degrau: (coisa.degrau ?? 0) * c.g,
      mad,
      tom: coisa.tom,
      sem: 1000 + i * 50,
    }
    switch (coisa.tipo) {
      case 'cruz':
        caixoteFechado(c, cena, q)
        return
      case 'travessas':
        caixoteDeTravessas(c, cena, q)
        return
      case 'aberto':
        caixoteAberto(c, cena, q, coisa.palha === true)
        return
      case 'tampa':
        tampaSolta(c, cena, q, coisa.falta)
        return
      case 'barril':
        barrilDeCima(c, cena, { ...q, raio: meio, aro: ARO_DO_BARRIL })
        return
      case 'palha':
        tufoDePalha(porNoLugar(c, cena, q), 0, 0, meio, meio * 0.62, 20, q.sem, coisa.tom)
    }
  })
}

/** Dois no chão, cada um para o seu lado, e o terceiro de quina por cima dos dois. */
const TRIO: readonly Coisa[] = [
  { tipo: 'cruz', x: -0.44, y: 0.34, ang: -0.2, meio: 0.51, topo: 0.5, tom: 0.84, escura: true },
  { tipo: 'travessas', x: 0.42, y: 0.27, ang: 0.32, meio: 0.51, topo: 0.62, degrau: 0.12, tom: 0.92 },
  { tipo: 'cruz', x: -0.03, y: -0.32, ang: 0.74, meio: 0.47, topo: 1, degrau: 0.42, tom: 1.03 },
]

export const montarPilhaTortaDeCaixotes: MontarMovel = (c, cena) => montarMonte(c, cena, TRIO)
