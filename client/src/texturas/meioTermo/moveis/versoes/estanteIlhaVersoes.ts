/**
 * As VERSÕES da estante de meio de sala (22/12/2026, item 16 do goal): a 1ª, inteira, é o desenho de `../estanteIlha.ts`.
 *
 * - QUADRADA: a de 2 por 2, para o meio de uma sala pequena ou o cruzamento de dois corredores. O tampo não é de tábua
 *   corrida: são quatro abas que se encontram na diagonal, com a rosa dos ventos de marchetaria no meio. Numa pegada
 *   comprida ela continua certa (as abas viram um telhado de quatro águas), mas nasceu para o quadrado.
 * - COM FALHAS E TEIAS: metade dos livros foi embora, o pó cobriu o tampo e o livro que ficou nele, e as aranhas tomaram
 *   os cantos da moldura.
 * - DESABADA NO MEIO: o tampo partiu num corte torto. As duas metades ficam em pé, uma arriada para cada lado; entre
 *   elas, o vão preto com as tábuas partidas e os livros que caíram.
 * - QUEIMADA NUMA PONTA: o fogo comeu a ponta da direita em bocados redondos, com o fio de cinza na beira. A madeira vai
 *   do chamuscado ao carvão rachado, os livros viram tocos, e no lugar do que queimou ficam a cinza e a fuligem. Fria:
 *   não acende.
 */
import { hash, type Rgb } from '../../../ruido'
import {
  arrumar, CAPA, deitada, emGradeFina, ESCURO_DA_ESTANTE, levarCena, livroAbertoNoChao, livroNoChao, livroNoTampo, poeira, porTeias, quebraDasTabuas, sombraDaEstante,
  teiaDeCanto, VAO_ESCURO, vaoComLivros, type Livro, type Prateleira,
} from '../apoioDasEstantes'
import { folhaSolta, liso, tingir, traco, type Risco } from '../apoioDosLivrosEPapeis'
import { pedacoNoChao } from '../apoioDosMoveisGastos'
import { emGrade } from '../apoioDasTeias'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { fileiraDaIlha, ilhaNaPegada, porIlha, posteDaIlha, tampoDaIlha, type Ilha } from '../estanteIlha'
import { carvoes, CARVAO, CINZA_FRIA, fuligemNoChao, monteDeCinza } from '../fogueiraApagada'
import { caixa, poligono, type Forma, type Ponto } from '../formas'
import { passo } from '../fossoDeArena'
import { ruido, type Cena } from '../motor'
import type { VersoesDesenhadas } from '.'

/** Onde a moldura do tampo acaba (px da beira dele): os cantos em que a aranha prende o fio. */
const DENTRO_DA_MOLDURA = 10.4

const montarQuadrada: MontarMovel = (c, cena) => {
  porIlha(c, cena, { envelope: true, sem: 6930 })
}

// ---------- com falhas e teias ----------

const montarComFalhas: MontarMovel = (c, cena) => {
  const pele = poeira(c, 0.46, 3.1)
  const ilha = porIlha(c, cena, { cheia: 0.4, pele, sem: 6260 })
  livroNoTampo(c, cena, { x: -c.hw * 0.2, y: c.hh * 0.04, ang: 1.2, a: 5.4, b: 7.6, capa: CAPA.vinho, gravado: 'losango', sem: 6281 })
  const [a, b] = [ilha.hw - ilha.franja, ilha.hh - ilha.franja]
  const [x0, y0] = [a - DENTRO_DA_MOLDURA * 0.5, b - DENTRO_DA_MOLDURA * 0.5]
  const longe = Math.min(46, a * 0.7)
  porTeias(c, cena, [
    ...teiaDeCanto([-x0, -y0], [-x0 + longe, -y0], [-x0 + 2, y0 * 0.62], 31, 6, 5),
    ...teiaDeCanto([x0, y0], [x0 - longe * 0.8, y0], [x0, -y0 * 0.7], 47, 5, 4),
    // A teia que atravessa a falha, da beira do tampo ao poste.
    ...teiaDeCanto([-a, b], [-a + longe * 0.62, b + 1], [-a + 1, ilha.hh - 0.8], 53, 4, 3),
  ], [-c.hw, -c.hh, c.hw, c.hh], 61)
}

// ---------- desabada ----------

/** Quanto cada metade arria (rad). */
const ARRIADA = 0.021
/** A largura do vão da quebra, a partir do meio (px), e quanto dela a estante curta tem. */
const VAO_DA_QUEBRA = 34
const PARTE_DO_VAO = 0.27

interface Metade {
  /** -1 = a da esquerda, 1 = a da direita. */
  readonly lado: -1 | 1
  /** Até onde a quebra chega na beira de cima e na de baixo, a contar do meio (px). */
  readonly corte: readonly [number, number]
  readonly sem: number
}

/** Uma metade em pé: as fileiras e o poste dela, a prateleira de dentro à vista e o tampo partido em lascas. */
function metadeEmPe(c: ContextoDoMovel, cena: Cena, ilha: Ilha, { lado, corte: [doAlto, dePe], sem }: Metade): void {
  const { hw, hh, franja, m } = ilha
  const [a, b] = [hw - franja, hh - franja]
  const livros = (q: number) => ({ livros: (p: Prateleira): Livro[] => arrumar(p, vaoComLivros(sem + q * 41, 0.86)) })
  const corpo = poligono([[lado * hw, -hh], [lado * doAlto, -hh], [lado * dePe, hh], [lado * hw, hh]])
  sombraDaEstante(c, cena, corpo)
  // De onde a onde vai o que ficou de pé, a contar da ponta esquerda; a linha do lado de cima anda ao contrário.
  const dePeAte = (x: number): readonly [number, number] => (lado < 0 ? [0, a - x] : [a + x, 2 * a])
  const [deCima, deBaixo] = [dePeAte(doAlto + 3), dePeAte(dePe + 3)]
  fileiraDaIlha(c, cena, ilha, 0, { ...livros(0), de: 2 * a - deCima[1], ate: 2 * a - deCima[0] })
  fileiraDaIlha(c, cena, ilha, 2, { ...livros(1), de: deBaixo[0], ate: deBaixo[1] })
  fileiraDaIlha(c, cena, ilha, lado < 0 ? 3 : 1, livros(2))
  for (const sy of [-1, 1] as const) posteDaIlha(c, cena, ilha, lado, sy)
  const quebra = (sai: number, alto: number, folga: number, s: number): Ponto[] =>
    quebraDasTabuas([lado * (doAlto - sai), -b - folga], [lado * (dePe - sai), b + folga], [-lado, 0], alto, s)
  // A prateleira de dentro, que partiu mais adiante: escura, embaixo do tampo.
  const deDentro = emGradeFina(poligono([[lado * (doAlto + 16), -b - 3], ...quebra(4, 14, 3, sem + 3), [lado * (dePe + 16), b + 3]]))
  cena.partes.push(c.peca(deDentro, m.mat, { tabua: 7, bisel: 0.8, contorno: 0.2, tom: 0.56, semente: sem, projeta: { dist: 2, forca: 0.4, suave: 1 } }))
  // Na lasca o chanfro já clareia a madeira: sem segurar o filete ali, a ponta dele estourava.
  const perto = Math.max(doAlto, dePe)
  const pele: Risco = (x, _y, s) => {
    if (s[3] > 0) s[3] *= passo(perto - 6, perto + 14, x * lado)
  }
  tampoDaIlha(c, cena, ilha, { forma: emGradeFina(poligono([[lado * a, -b], ...quebra(0, 17, 0, sem + 7), [lado * a, b]])), pele })
}

/** Os livros do monte: o lugar, o giro, os meios lados (px) e a capa. */
const MONTE: readonly (readonly [number, number, number, number, number, number])[] = [
  [-13, -17, 0.5, 5, 6.8, CAPA.vinho],
  [9, -19, -0.42, 4.4, 6.2, CAPA.musgo],
  [-3, -3, 2.05, 5.2, 7, CAPA.azul],
  [15, -2, 0.95, 4.2, 6, CAPA.ocre],
  [-19, 5, -0.8, 4.6, 6.4, CAPA.couro],
  [3, 19, 1.35, 4.8, 6.8, CAPA.petroleo],
  [-13, 22, 0.24, 4.2, 5.8, CAPA.vinho],
  [18, 17, -0.7, 4.6, 6.2, CAPA.azul],
]

const montarDesabada: MontarMovel = (movel, noMovel) => {
  deitada(movel, noMovel, porDesabada)
}

function porDesabada(c: ContextoDoMovel, cena: Cena): void {
  const vao = Math.min(VAO_DA_QUEBRA, c.hw * PARTE_DO_VAO)
  const pe = ilhaNaPegada(c)
  const arria = (pe.hw - pe.franja) * ARRIADA
  const ilha = ilhaNaPegada(c, arria + 0.3)
  cena.corDoPiso = ESCURO_DA_ESTANTE
  // O vão preto: a base da estante, no escuro, com a beira desfeita no chão.
  const [v, h] = [vao * 1.3, ilha.hh - 2]
  cena.partes.push(c.peca(poligono([[-v, -h], [-v * 0.2, -h + 1.4], [v, -h], [v, h], [v * 0.3, h - 1.6], [-v, h]]), liso(VAO_ESCURO), { tabua: 0, bisel: 0, contorno: 0, suave: 2.4 }))
  const k = Math.min(1, vao / VAO_DA_QUEBRA, c.hh / 33)
  const tabua = (x: number, y: number, ang: number, meio: number, sem: number): void =>
    pedacoNoChao(c, cena, { x: x * k, y: y * k, ang }, { x0: -meio * k, x1: meio * k, y0: -3.1 * k, y1: 3.1 * k, tom: 0.92, sem }, { alto: 5 * k, grossura: 1.4, k, mat: ilha.m.mat })
  tabua(-6, 10, -0.5, 17, 6301)
  tabua(12, -11, 0.72, 15, 6302)
  for (const [i, [x, y, ang, a, b, capa]] of MONTE.entries()) livroNoChao(c, cena, [x * k, y * k, ang, a * k, b * k], capa, 6310 + i * 9)
  livroAbertoNoChao(c, cena, { x: k, y: 7 * k, ang: -0.32 }, 0.56 * k, CAPA.ocre, 6390)
  folhaSolta(c, cena, { x: -20 * k, y: -6 * k, ang: 0.8, a: 3.6 * k, b: 4.8 * k, sem: 6391 })
  folhaSolta(c, cena, { x: 22 * k, y: 8 * k, ang: -0.3, a: 3.4 * k, b: 4.6 * k, sem: 6392 })
  levarCena(cena, { x: 0, y: arria, ang: ARRIADA }, (solta) => metadeEmPe(c, solta, ilha, { lado: -1, corte: [vao * 0.55, vao * 1.02], sem: 6330 }))
  levarCena(cena, { x: 0, y: -arria, ang: ARRIADA }, (solta) => metadeEmPe(c, solta, ilha, { lado: 1, corte: [vao * 1.06, vao * 0.6], sem: 6366 }))
}

// ---------- queimada ----------

const CHAMUSCADO: Rgb = [0x4e, 0x3a, 0x2c]
/** Até onde o fogo chegou, a contar da ponta (px), e que parte da estante curta isso toma. */
const ALCANCE_DO_FOGO = 118
const PARTE_DO_ALCANCE = 0.52

/** A placa de carvão (px): a mais curta, quanto a mais comprida passa dela e a altura, sempre deitada no rumo da tábua. */
const PLACA = { curta: 4.6, sobra: 8, alta: 3.5 } as const

/** A madeira e os livros que o fogo pegou, por quanto (0 a 1): chamuscados, depois carvão rachado em placas. */
function queimado(quanto: (x: number, y: number) => number, sem: number): Risco {
  return (x, y, s, escala) => {
    const k = quanto(x, y)
    if (k <= 0) return
    tingir(s, CHAMUSCADO, 0.86 * passo(0, 0.42, k))
    const carvao = passo(0.4, 0.66, k)
    if (carvao <= 0) return
    // O carvão racha em placas de comprimentos desiguais, cada uma arredondada: iguais, elas liam como parede de tijolo.
    const v = y / PLACA.alta + ruido(x * 0.05, y * 0.13 + sem) * 1.9 + ruido(x * 0.21, y * 0.2 + sem) * 0.5
    const j = Math.floor(v)
    const comprida = PLACA.curta + PLACA.sobra * hash(j, 5, sem)
    const u = x / comprida + ruido(x * 0.17 + sem, y * 0.3) * 0.7 + hash(j, 3, sem)
    const i = Math.floor(u)
    const [fu, fv] = [u - i, v - j]
    const daFenda = Math.min(Math.min(fu, 1 - fu) * comprida, Math.min(fv, 1 - fv) * PLACA.alta)
    tingir(s, CARVAO, 0.94 * carvao)
    s[3] = s[3] * (1 - 0.45 * carvao) + carvao * (hash(i, j, sem) * 0.2 + 0.14 * passo(0.2, 1.5, daFenda) - 0.12 - 0.22 * traco(daFenda, 0.3, escala))
  }
}

/** Uma mordida do fogo: o meio dela e o raio (px). */
type Mordida = readonly [number, number, number]

/** A forma comida pelo fogo: o que ele leva sai em bocados redondos, com a beira miúda roída. */
function comida(f: Forma, mordidas: readonly Mordida[], sem: number): Forma {
  return emGradeFina({
    b: f.b,
    d: (x, y) => {
      const roi = ruido(x * 0.4 + sem, y * 0.4) * 1.4 + ruido(x * 0.13, y * 0.13 + sem) * 2.6
      let d = f.d(x, y)
      for (const [mx, my, r] of mordidas) d = Math.max(d, r + roi - Math.hypot(x - mx, y - my))
      return d
    },
  })
}

/** O carvão com o fio de cinza clara na beira do que o fogo comeu: é ele que diz "queimou", e não "quebrou". */
function comCinzaNaBeira(pele: Risco, forma: Forma, quanto: (x: number, y: number) => number, sem: number): Risco {
  return (x, y, s, escala) => {
    pele(x, y, s, escala)
    const daBeira = -forma.d(x, y)
    if (daBeira > 3.4) return
    tingir(s, CINZA_FRIA, 0.46 * passo(2.2, 0.6, daBeira + ruido(x * 0.3 + sem, y * 0.3) * 3) * passo(0.5, 0.72, quanto(x, y)))
  }
}

/** As mordidas no tampo e na prateleira de dentro: quanto antes da ponta (em `u`), a que altura (em meios fundos) e o raio (em `u`). */
const NO_TAMPO = [[-0.16, -0.95, 0.62], [0.12, -0.27, 0.46], [-0.1, 0.32, 0.55], [0.62, 1, 0.72], [0.72, 0.42, 0.3], [0.52, -0.62, 0.27], [1.74, -0.24, 0.2], [1.44, 0.2, 0.12]] as const
const NA_DE_DENTRO = [[-0.52, -0.72, 0.5], [-0.42, 0.06, 0.4], [-0.2, 0.92, 0.56], [-0.06, 0.5, 0.2]] as const

const montarQueimada: MontarMovel = (movel, noMovel) => {
  deitada(movel, noMovel, porQueimada)
}

function porQueimada(c: ContextoDoMovel, cena: Cena): void {
  const ilha = ilhaNaPegada(c)
  const { hw, hh, franja } = ilha
  const [a, b] = [hw - franja, hh - franja]
  cena.corDoPiso = ESCURO_DA_ESTANTE
  const alcance = Math.min(ALCANCE_DO_FOGO, c.w * PARTE_DO_ALCANCE)
  const u = Math.min(b, alcance * 0.28)
  const mordidas = (lista: readonly Mordida[]): Mordida[] => lista.map(([antes, y, r]) => [a - antes * u, y * b, r * u])
  const quanto = emGrade((x, y) => (x - hw + alcance) / (alcance * 0.86) + ruido(x * 0.045 + 5, y * 0.07) * 0.5 + ruido(x * 0.16, y * 0.16 + 9) * 0.16, [-hw - 2, -hh - 2, hw + 2, hh + 2])
  const pele = queimado(quanto, 12)
  // Onde a madeira acaba, em cima e embaixo.
  const [fimDeCima, fimDeBaixo] = [a - 0.6 * u, a - 1.44 * u]
  sombraDaEstante(c, cena, poligono([[-hw, -hh], [fimDeCima, -hh], [fimDeBaixo, hh], [-hw, hh]]))
  const ry = Math.min(hh - 1, alcance * 0.28)
  fuligemNoChao(c, cena, { x: hw - ry * 1.1, y: 0, rx: ry * 1.06, ry, sem: 21 }, 0.9)
  monteDeCinza(c, cena, { x: hw - franja * 1.7, y: hh * 0.16, rx: franja * 1.5, ry: hh * 0.62, sem: 23 }, 0.66)
  carvoes(c, cena, [[hw - 7, -hh * 0.44, 3], [hw - 5, hh * 0.3, 2.2], [hw - 14, hh * 0.76, 3.1], [hw - 19, -hh * 0.78, 2.1], [hw - 11, -hh * 0.04, 1.8], [hw - 27, hh * 0.82, 1.9]], 25)
  const semOsQueimados = (de: number, sinal: -1 | 1, sem: number) => (p: Prateleira): Livro[] =>
    arrumar(p, vaoComLivros(sem)).flatMap((q, i) => {
      const x = sinal * (de + (q.x0 + q.x1) / 2 - a)
      const k = quanto(x, 0)
      if (k < 0.5 || q.jeito === 'montante') return [q]
      return hash(i, 4, sem) < 0.3 ? [] : [{ ...q, jeito: 'emPe' as const, filetes: 0, recuo: q.recuo + (k - 0.4) * 5 * (0.4 + hash(i, 5, sem)) }]
    })
  const [deCima, ateBaixo] = [a - fimDeCima, a + fimDeBaixo]
  fileiraDaIlha(c, cena, ilha, 0, { livros: semOsQueimados(deCima, -1, 6420), de: deCima, ate: 2 * a, pele, forma: (f) => comida(f, [[fimDeCima + 1, -hh, 7], [fimDeCima - 1, -b - 1, 4]], 35) })
  fileiraDaIlha(c, cena, ilha, 2, { livros: semOsQueimados(0, 1, 6440), de: 0, ate: ateBaixo, pele, forma: (f) => comida(f, [[fimDeBaixo + 1, hh, 9], [fimDeBaixo - 9, hh + 1, 4]], 37) })
  fileiraDaIlha(c, cena, ilha, 3, { livros: (p) => arrumar(p, vaoComLivros(6460)) })
  for (const sy of [-1, 1] as const) posteDaIlha(c, cena, ilha, -1, sy)
  // A prateleira de dentro, já carvão, aparece pelos furos do tampo e sai um palmo além dele.
  const deDentro = comida(caixa(a - 2.4 * u, -b - 1, a + 0.24 * u, b + 1, 2), mordidas(NA_DE_DENTRO), 27)
  const tabuas: Risco = (x, y, s, escala) => {
    s[3] += ruido(x * 0.12, y * 0.7) * 0.24 - 0.16 - 0.3 * traco(Math.abs(y / 7 - Math.round(y / 7)) * 7, 0.4, escala)
  }
  const peleDeDentro = comCinzaNaBeira(tabuas, deDentro, () => 1, 33)
  cena.partes.push(c.peca(deDentro, liso(CARVAO), { tabua: 0, bisel: 0.9, contorno: 0.16, textura: (_u, _v, x, y, _p, s, escala) => peleDeDentro(x, y, s, escala), projeta: { dist: 1.6, forca: 0.4, suave: 1 } }))
  const forma = comida(caixa(-a, -b, a, b, 0.6), mordidas(NO_TAMPO), 29)
  tampoDaIlha(c, cena, ilha, { forma, pele: comCinzaNaBeira(pele, forma, quanto, 31) })
}

export const versoesDaEstanteIlha: VersoesDesenhadas = {
  quadrada: montarQuadrada,
  comFalhas: montarComFalhas,
  desabada: montarDesabada,
  queimada: montarQueimada,
}
