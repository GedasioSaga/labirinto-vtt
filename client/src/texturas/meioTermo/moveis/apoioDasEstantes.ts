/**
 * APOIO DAS ESTANTES QUE EMENDAM (22/12/2026, item 16 do goal): a estante de meio de sala, a de quina e a curva são a
 * MESMA estante vista de cima, e por isso uma encosta na outra sem mudar de cara: a mesma madeira, a mesma moldura no
 * tampo e a mesma fileira de livros saindo por baixo dele. Não é um objeto: não tem registro nem ficha.
 *
 * A RÉGUA é o que faz a mesma pintura servir na reta, na quina e no arco: ela lê um ponto do móvel e devolve quanto ele
 * anda ao longo da estante, quanto entra na sala e de que lado vem a luz ali. A moldura, as tábuas e os livros são
 * pintados nessas duas medidas, então o filete dobra na meia-esquadria e a tábua acompanha a curva sem conta nova.
 *
 * O LIVRO é visto do alto: a lombada colorida para fora, arredondada, com o filete dourado, e no fundo, já na sombra do
 * tampo, o miolo creme. Uma fileira inteira é UMA peça com textura própria: um retângulo por livro custava dez vezes
 * mais. As capas vão em coleções de dois a cinco volumes iguais: cada livro de uma cor virava confete a 64 px por casa.
 *
 * A ponta que EMENDA é cortada a seco, sem chanfro nem contorno, com meio montante: o vizinho traz a outra metade. Dela para
 * lá a estante "continua": o tampo sombreia o livro da ponta como se o do vizinho estivesse lá, e a sombra no chão passa
 * de uma peça para a outra num degradê (cada uma com a sua sombra inteira, a junta saía com um borrão em dobro).
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { levada, type Lugar } from './apoioDosCaixotes'
import { emGrade, fioFrouxo, formaDaTrama, SEDA, tecerTrama, texturaDaTrama, type FioDeTeia } from './apoioDasTeias'
import { rumoDaSombra } from './apoioDasTorresECabana'
import type { ContextoDoMovel } from './contexto'
import { passo } from './fossoDeArena'
import type { Caixa, Forma, Ponto } from './formas'
import { livroAbertoNaMesa, paginaDeTexto, PEGADA_DO_LIVRO } from './livroAberto'
import { contato, ruido, SUAVE_DO_CONTATO, type Cena, type MaterialDaPeca, type Peca, type Projecao, type Sombra, type Textura } from './motor'
import { livroFechado, type LivroFechado } from './pilhaDeLivros'

// ---------- as medidas ----------

/** O fundo da estante corrida, da parede à beira da prateleira (px do protótipo): 0,6 casa. */
export const FUNDO = 33.6
/** A franja de livros que passa do tampo (px): 0,15 casa. */
export const FRANJA = 8.4
/** A altura da estante, em casas: a sombra no chão e a frente da 3/4. */
export const ALTURA = 1.2
/** Um vão entre montantes a cada tanto (px). */
const VAO = 50
const MEIO_MONTANTE = 1.2
/** A beira de madeira da prateleira, na frente das lombadas (px). */
const LABIO = 1.4
/** Quanto a ponta que emenda passa da pegada (px): fecha a junta com o vizinho sem aparecer. */
const FOLGA_DA_EMENDA = 0.35
const LONGE = 9

// ---------- as cores ----------

/** O escuro em que o pixel escuro demais é levantado: o marrom apagado do vão, e não o avermelhado da nogueira. */
export const ESCURO_DA_ESTANTE: Rgb = [0x4a, 0x40, 0x39]
/** O vão sem livro. */
export const VAO_ESCURO: Rgb = [0x3a, 0x34, 0x31]
/** O pó de anos. */
export const PO: Rgb = [0xa6, 0x9a, 0x86]
const CLARO_DA_MADEIRA: Rgb = [0xf2, 0xba, 0x82]
const FOLHAS: Rgb = [0xd6, 0xca, 0xae]
/** O filete da lombada: ouro velho nas capas escuras, marrom nas claras. */
const OURO: Rgb = [0xd6, 0xbd, 0x84]
const OURO_NO_CLARO: Rgb = [0x7a, 0x54, 0x3a]

const VINHO: Rgb = [0x8f, 0x4a, 0x49]
const AZUL: Rgb = [0x43, 0x60, 0x8a]
const MUSGO: Rgb = [0x6f, 0x7d, 0x4b]
const OCRE: Rgb = [0xb2, 0x90, 0x4f]
const COURO: Rgb = [0x8c, 0x5e, 0x42]
const PETROLEO: Rgb = [0x4e, 0x6a, 0x6c]
const PERGAMINHO: Rgb = [0xe2, 0xd8, 0xbd]
/** As capas e até onde vai o sorteio de cada uma: as claras são poucas, senão a fileira pisca. */
const CAPAS: readonly (readonly [Rgb, number])[] = [
  [VINHO, 0.2],
  [AZUL, 0.39],
  [MUSGO, 0.57],
  [OCRE, 0.71],
  [COURO, 0.85],
  [PETROLEO, 0.93],
  [PERGAMINHO, 1],
]

/** O lugar de cada cor na lista das capas, para o livro que o desenho escolhe a dedo. */
export const CAPA = { vinho: 0, azul: 1, musgo: 2, ocre: 3, couro: 4, petroleo: 5 } as const

export interface MadeiraDaEstante {
  readonly mat: MaterialDaPeca
  /** O aro de fora do tampo, a gola entre os filetes, o campo de tábuas e o filete. */
  readonly aro: Rgb
  readonly gola: Rgb
  readonly campo: Rgb
  readonly filete: Rgb
}

export function madeiraDaEstante(m: MaterialDaPeca): MadeiraDaEstante {
  const vezes = (k: number): Rgb => [Math.min(236, m.rgb[0] * k), Math.min(236, m.rgb[1] * k), Math.min(236, m.rgb[2] * k)]
  return { mat: m, aro: vezes(1.16), gola: vezes(0.98), campo: vezes(0.97), filete: misturar(m.rgb, CLARO_DA_MADEIRA, 0.54) }
}

function cor(s: Float32Array, c: Rgb): void {
  s[0] = c[0]
  s[1] = c[1]
  s[2] = c[2]
}

function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

// ---------- a régua ----------

/**
 * O que a régua leu por último: ao longo da estante, da parede para a sala (px), quanto falta para a ponta que emenda
 * (negativo = já passou dela) e a luz nos dois rumos.
 */
const LIDO: { ao: number; para: number; dentro: number; readonly luz: [number, number] } = { ao: 0, para: 0, dentro: 0, luz: [0, 0] }
/** Quanto falta para a ponta quando nenhuma emenda. */
const SEM_PONTA = 1e3

/** Lê o ponto (x, y) do móvel e deixa a leitura em `LIDO`: uma por pixel, sem criar nada. */
type Regua = (x: number, y: number) => void
/** Uma medida do ponto (x, y) do móvel, em px. */
type Medida = (x: number, y: number) => number

export interface Trecho {
  readonly regua: Regua
  /** A faixa do trecho entre `v0` e `v1` px da parede; na ponta que emenda quem corta é a textura. */
  readonly faixa: (v0: number, v1: number) => Forma
  /** O corpo até `v1` px da parede, para a sombra: sem o corte da meia-esquadria e sem fim na ponta que emenda. */
  readonly corpo: (v1: number) => Forma
  /** Quanto falta do ponto até a ponta que emenda (px); negativo = passou dela. */
  readonly dentro: Medida
  /** Onde o trecho começa e acaba a `v` px da parede. */
  readonly ini: (v: number) => number
  readonly fim: (v: number) => number
  readonly em: (ao: number, v: number) => Ponto
  /** As pontas que emendam noutra peça (e não noutro trecho desta). */
  readonly solta: readonly [boolean, boolean]
}

function caixaDosPontos(pontos: readonly Ponto[]): Caixa {
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/**
 * Um trecho reto, da ponta `de` à ponta `ate` da linha da parede, com a sala à direita de quem anda. `vira` = quanto a
 * linha da parede vira em cada ponta (rad): 0 é a ponta que emenda.
 */
function trechoReto(de: Ponto, ate: Ponto, vira: readonly [number, number], luz: Ponto): Trecho {
  const L = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  const [dx, dy] = [(ate[0] - de[0]) / L, (ate[1] - de[1]) / L]
  const [nx, ny] = [-dy, dx]
  const [t0, t1] = [Math.tan(vira[0] / 2), Math.tan(vira[1] / 2)]
  const [c0, c1] = [Math.cos(vira[0] / 2), Math.cos(vira[1] / 2)]
  const solta: readonly [boolean, boolean] = [vira[0] === 0, vira[1] === 0]
  const [luzAo, luzPara] = [luz[0] * dx + luz[1] * dy, luz[0] * nx + luz[1] * ny]
  const em = (ao: number, v: number): Ponto => [de[0] + dx * ao + nx * v, de[1] + dy * ao + ny * v]
  const ini = (v: number): number => v * t0
  const fim = (v: number): number => L - v * t1
  const falta = (ao: number): number => Math.min(solta[0] ? ao : SEM_PONTA, solta[1] ? L - ao : SEM_PONTA)
  return {
    solta,
    em,
    ini,
    fim,
    dentro: (x, y) => falta((x - de[0]) * dx + (y - de[1]) * dy),
    regua: (x, y) => {
      const [rx, ry] = [x - de[0], y - de[1]]
      LIDO.ao = rx * dx + ry * dy
      LIDO.para = rx * nx + ry * ny
      LIDO.dentro = falta(LIDO.ao)
      LIDO.luz[0] = luzAo
      LIDO.luz[1] = luzPara
    },
    faixa: (v0, v1) => {
      const [f0, f1] = [solta[0] ? FOLGA_DA_EMENDA : 0, solta[1] ? FOLGA_DA_EMENDA : 0]
      return {
        b: caixaDosPontos([em(ini(v0) - f0, v0), em(fim(v0) + f1, v0), em(fim(v1) + f1, v1), em(ini(v1) - f0, v1)]),
        d: (x, y) => {
          const rx = x - de[0]
          const ry = y - de[1]
          const ao = rx * dx + ry * dy
          const para = rx * nx + ry * ny
          let d = v0 - para > para - v1 ? v0 - para : para - v1
          if (!solta[0]) d = Math.max(d, (para * t0 - ao) * c0)
          if (!solta[1]) d = Math.max(d, (ao - L + para * t1) * c1)
          return d
        },
      }
    },
    corpo: (v1) => ({
      b: caixaDosPontos([em(0, 0), em(L, 0), em(L, v1), em(0, v1)]),
      d: (x, y) => {
        const rx = x - de[0]
        const ry = y - de[1]
        const ao = rx * dx + ry * dy
        const para = rx * nx + ry * ny
        return Math.max(solta[0] ? -SEM_PONTA : -ao, solta[1] ? -SEM_PONTA : ao - L, -para, para - v1)
      },
    }),
  }
}

/** Os trechos retos que seguem a linha da parede, com a sala à direita de quem anda por ela. */
export function trechosNaParede(parede: readonly Ponto[], giro: number): Trecho[] {
  const luz = luzNaCoisa(giro, 0)
  const rumo = (i: number): number => Math.atan2(parede[i + 1][1] - parede[i][1], parede[i + 1][0] - parede[i][0])
  const vira = (i: number): number => {
    const a = rumo(i) - rumo(i - 1)
    return a - 2 * Math.PI * Math.round(a / (2 * Math.PI))
  }
  const n = parede.length - 1
  return Array.from({ length: n }, (_, i) => trechoReto(parede[i], parede[i + 1], [i === 0 ? 0 : vira(i), i === n - 1 ? 0 : vira(i + 1)], luz))
}

export interface Arco {
  /** O centro da sala redonda, o raio da parede e a meia abertura (rad), em volta do alto do arco. */
  readonly cx: number
  readonly cy: number
  readonly raio: number
  readonly meio: number
}

/** O trecho que acompanha a parede redonda; `medida` = a que distância da parede o px da régua vale 1 px (a fileira). */
export function trechoEmArco({ cx, cy, raio, meio }: Arco, medida: number, giro: number): Trecho {
  const [lx, ly] = luzNaCoisa(giro, 0)
  const [seno, cosseno] = [Math.sin(meio), Math.cos(meio)]
  const naFileira = raio - medida
  const em = (ao: number, v: number): Ponto => {
    const a = ao / naFileira - meio
    return [cx + Math.sin(a) * (raio - v), cy - Math.cos(a) * (raio - v)]
  }
  const dentro = (x: number, y: number): number => (cy - y) * seno - Math.abs(x - cx) * cosseno
  /** O anel entre `v0` e `v1` px da parede; `folga` = quanto ele passa das cabeceiras (sem ela, dá a volta toda). */
  const anel = (v0: number, v1: number, folga?: number): Forma => {
    const passa = folga ?? 0
    const pe = raio - cosseno * (raio - v1)
    // O meio da caixa cai em cima do anel: é por ele que a vista de 3/4 acha a altura da peça, e o arco desce pelos lados.
    const alto = Math.max(0, Math.min(v0, v0 + v1 - pe))
    return {
      b: [cx - seno * (raio - v0) - passa, cy - raio + alto, cx + seno * (raio - v0) + passa, cy - raio + pe + passa],
      d: (x, y) => {
        const dx = x - cx
        const dy = cy - y
        const r = Math.sqrt(dx * dx + dy * dy)
        return Math.max(raio - v1 - r, r - raio + v0, folga === undefined ? -SEM_PONTA : -dentro(x, y) - folga)
      },
    }
  }
  return {
    solta: [true, true],
    em,
    ini: () => 0,
    fim: () => 2 * meio * naFileira,
    dentro,
    regua: (x, y) => {
      const dx = x - cx
      const alto = cy - y
      const r = Math.sqrt(dx * dx + alto * alto) || 1e-6
      const [co, si] = [alto / r, dx / r]
      LIDO.ao = (Math.atan2(dx, alto) + meio) * naFileira
      LIDO.para = raio - r
      LIDO.dentro = SEM_PONTA
      LIDO.luz[0] = lx * co + ly * si
      LIDO.luz[1] = ly * co - lx * si
    },
    faixa: (v0, v1) => anel(v0, v1, 0.25),
    corpo: (v1) => anel(0, v1),
  }
}

/** O corte da ponta que emenda, no alfa: 1 dentro da peça, 0 dali para lá. */
const corteDaEmenda = (escala: number): number => limitar((LIDO.dentro + FOLGA_DA_EMENDA) * escala + 0.5, 0, 1)

// ---------- a madeira do tampo ----------

/** O sorteio de cada tábua, em tabela: o veio lê um por pixel. */
const DA_TABUA = Float64Array.from({ length: 128 }, (_, i) => hash(i, 17, 811))

/**
 * O veio, com sorteio próprio: o do motor muda de tom com a semente do móvel, e a emenda aparecia. `mancha` = quanto a
 * mancha larga entra: junto da ponta que emenda ela some, e o risco fino, nos últimos px, também, para as duas peças
 * chegarem na junta no mesmo tom.
 */
function veio(ao: number, de: number, tabua: number, mancha = 1): number {
  const h = DA_TABUA[tabua & 127]
  const larga = ruido(ao * 0.018 + h * 31, de * 0.24 + tabua * 9)
  const onda = Math.sin(ao * 0.021 + h * 61) * 4.6 + Math.sin(ao * 0.057 + h * 17) * 1.9 + larga * 3
  return larga * 0.15 * mancha + Math.min(1, mancha * 6) * (Math.sin((de + onda) * 3.1) * 0.03 + ruido(ao * 0.34, de * 2.3) * 0.055)
}

/** Os dois filetes: a que distância da beira ficam e a meia largura (px). */
const FILETES = [
  { em: 5.7, meia: 0.8 },
  { em: 9.6, meia: 0.52 },
] as const
/** Onde a moldura acaba e o campo de tábuas começa (px da beira). */
const FIM_DA_MOLDURA = 10.4
/** O tampo de medida cheia (px): mais raso que isto, a moldura encolhe junto. */
const TAMPO_CHEIO = 25.2
const LARGURA_DA_TABUA = 6.6
/** A tábua de trás, contra a parede (px). */
const COSTAS = 2.2

/**
 * A moldura do tampo a `e` px da beira: o aro que sobe para dentro, o filete claro, a gola quase rasa e o filete fino.
 * Pinta a cor e devolve quanto a madeira sobe ali, no rumo de dentro. `k` = a escala da moldura. A gola que descia
 * de verdade fazia do tampo um cocho vazio: escura no alto e clara no pé.
 */
function moldura(e: number, ao: number, k: number, m: MadeiraDaEstante, s: Float32Array, escala: number, mancha = 1): number {
  const q = e / k
  const noAro = q < FILETES[0].em
  cor(s, noAro ? m.aro : m.gola)
  s[3] += veio(ao, e, noAro ? 61 : 62, mancha)
  let sobe = noAro ? 0.2 : -0.06
  for (const f of FILETES) {
    const d = (q - f.em) * k
    const meia = f.meia * k
    s[3] -= 0.24 * traco(Math.abs(d) - meia - 0.34, 0.34, escala)
    const cobre = traco(d, meia, escala)
    if (cobre <= 0) continue
    tingir(s, m.filete, 0.94 * cobre)
    s[3] *= 1 - 0.6 * cobre
    sobe += (inclinacaoDoRolo(d / meia) * 0.42 - sobe) * cobre
  }
  return sobe
}

type Campo = (ao: number, de: number, s: Float32Array, escala: number, mancha?: number) => void

/** O campo do tampo: `n` tábuas em `larga` px, com a fresta entre elas e a emenda de topo de vez em quando. */
function campoDeTabuas(larga: number, n: number, m: MadeiraDaEstante, sem: number): Campo {
  const tabua = larga / n
  const tabuas = Array.from({ length: n }, (_, j) => ({ tom: (hash(j, sem, 821) - 0.5) * 0.13, L: 124 + 70 * hash(j, sem, 822), fase: hash(j, sem, 823) }))
  return (ao, de, s, escala, mancha = 1) => {
    const j = limitar(Math.floor(de / tabua), 0, n - 1)
    const dentro = de - j * tabua
    const { tom, L, fase } = tabuas[j]
    cor(s, m.campo)
    s[3] += veio(ao, de, j + sem, mancha) + tom
    const fresta = Math.min(j > 0 ? dentro : LONGE, j < n - 1 ? tabua - dentro : LONGE)
    if (fresta < 1) s[3] -= 0.32 * traco(fresta, 0.36, escala)
    const u = ao / L + fase
    const topo = (u - Math.floor(u)) * L
    if (topo < 1 || L - topo < 1) s[3] -= 0.24 * mancha * traco(Math.min(topo, L - topo), 0.32, escala)
  }
}

/** Até onde, a contar da ponta que emenda, a mancha larga do veio some (px). */
const ALCANCE_DA_EMENDA = 20

/**
 * A sombra que a moldura faz no campo, `d` px para dentro do lado virado para a luz na força `paraLuz` (de -1 a 1). Curta e
 * leve: o tampo é plano, e o filete sobe só um fio.
 */
function sombraDaMoldura(d: number, paraLuz: number): number {
  return paraLuz <= 0 || d > 6 ? 0 : 0.1 * paraLuz * Math.exp(-(d < 0 ? 0 : d) / 1.2)
}

const tabuasEm = (larga: number): number => Math.max(1, Math.round(larga / LARGURA_DA_TABUA))

export interface TampoDaParede {
  readonly trecho: Trecho
  /** Da parede à beira de cima dos livros (px). */
  readonly fundo: number
  readonly m: MadeiraDaEstante
  readonly sem: number
  /** A tábua de través em cada ponta (px): a quina marcada da curva. Sem ela a ponta emenda. */
  readonly cabeceira?: number
  readonly pele?: Risco
}

/** O tampo encostado na parede: moldura só na frente, tábuas ao longo, a tábua de trás e, se tiver, as cabeceiras. */
export function texturaDoTampoNaParede({ trecho, fundo, m, sem, cabeceira = 0, pele }: TampoDaParede): Textura {
  const k = Math.min(1, fundo / TAMPO_CHEIO)
  const [fimDaMoldura, costas] = [FIM_DA_MOLDURA * k, COSTAS * k]
  const larga = fundo - fimDaMoldura - costas
  const campo = campoDeTabuas(larga, tabuasEm(larga), m, sem)
  const comprido = trecho.fim(0)
  const [emenda0, emenda1] = trecho.solta.map((s) => s && cabeceira === 0)
  return (_u, _v, x, y, _p, s, escala) => {
    trecho.regua(x, y)
    const { ao, para, luz } = LIDO
    const e = fundo - para
    const daPonta = cabeceira > 0 ? Math.min(ao, comprido - ao) : LONGE
    const mancha = (emenda0 ? passo(0, ALCANCE_DA_EMENDA, ao) : 1) * (emenda1 ? passo(0, ALCANCE_DA_EMENDA, comprido - ao) : 1)
    if (daPonta < cabeceira) {
      cor(s, m.aro)
      s[3] += veio(para, ao, 64) + claridade(luz, (ao < comprido / 2 ? 1 : -1) * 0.2, 0)
    } else if (e < fimDaMoldura) s[3] += claridade(luz, 0, -moldura(e, ao, k, m, s, escala, mancha))
    else {
      if (para < costas) {
        cor(s, m.gola)
        s[3] += veio(ao, para, 63, mancha) - 0.06
      } else {
        campo(ao, para - costas, s, escala, mancha)
        s[3] -= sombraDaMoldura(e - fimDaMoldura, luz[1])
      }
      s[3] -= 0.26 * traco(para - costas, 0.32, escala)
    }
    if (cabeceira > 0) s[3] -= 0.34 * traco(daPonta - cabeceira, 0.36, escala)
    s[5] = corteDaEmenda(escala)
    pele?.(x, y, s, escala)
  }
}

export interface TampoDeIlha {
  /** O meio e os meios lados do tampo (px). */
  readonly x: number
  readonly y: number
  readonly a: number
  readonly b: number
  readonly m: MadeiraDaEstante
  readonly giro: number
  readonly sem: number
  /** O tampo em quatro abas que se encontram na diagonal, com a estrela de marchetaria no meio. */
  readonly envelope?: boolean
  readonly pele?: Risco
}

/** O tampo solto na sala: a moldura dá a volta inteira, com a meia-esquadria nos quatro cantos. */
export function texturaDoTampoDeIlha({ x: cx, y: cy, a, b, m, giro, sem, envelope = false, pele }: TampoDeIlha): Textura {
  const luz = luzNaCoisa(giro, 0)
  const k = Math.min(1, Math.min(a, b) / 16)
  const fimDaMoldura = FIM_DA_MOLDURA * k
  const deitado = a >= b
  const larga = 2 * ((deitado ? b : a) - fimDaMoldura)
  const campo = campoDeTabuas(larga, Math.max(2, tabuasEm(larga)), m, sem)
  const estrela = envelope ? marchetaria(m, Math.min(a, b) * 0.62) : null
  return (_u, _v, px, py, _p, s, escala) => {
    const [x, y] = [px - cx, py - cy]
    const dx = a - Math.abs(x)
    const dy = b - Math.abs(y)
    const deLado = dx < dy
    const e = deLado ? dx : dy
    const naDiagonal = traco((dx - dy) * 0.707, 0.34, escala)
    if (e < fimDaMoldura) {
      const sobe = moldura(e, deLado ? y : x, k, m, s, escala)
      s[3] += deLado ? claridade(luz, x < 0 ? sobe : -sobe, 0) : claridade(luz, 0, y < 0 ? sobe : -sobe)
      s[3] -= 0.26 * naDiagonal
    } else {
      if (envelope) {
        cor(s, m.campo)
        s[3] += veio(deLado ? y : x, e, deLado ? 71 : 72) * 1.3 + (deLado ? (x < 0 ? 0.05 : -0.06) : y < 0 ? 0.02 : -0.02) - 0.3 * naDiagonal
        estrela?.(x, y, s, escala)
      } else campo(deitado ? x : y, (deitado ? y : x) + larga / 2, s, escala)
      const [doLado, doAlto] = [dx - fimDaMoldura, dy - fimDaMoldura]
      s[3] -= sombraDaMoldura(doLado, x < 0 ? -luz[0] : luz[0]) + sombraDaMoldura(doAlto, y < 0 ? -luz[1] : luz[1])
    }
    pele?.(px, py, s, escala)
  }
}

/** Uma ponta da estrela: até onde vai (fração do raio), a meia largura na cintura e onde a cintura fica. */
const PONTAS_DA_ESTRELA = [
  { giro: Math.PI / 4, longe: 0.66, larga: 0.15, cintura: 0.2 },
  { giro: 0, longe: 1, larga: 0.17, cintura: 0.24 },
] as const

/** A rosa dos ventos embutida na madeira: oito pontas de duas cores, dentro de um fio claro. */
function marchetaria(m: MadeiraDaEstante, raio: number): Risco {
  const escura = misturar(m.campo, [0x2c, 0x1c, 0x14], 0.42)
  const clara = misturar(m.filete, [0xe6, 0xd2, 0xaa], 0.3)
  return (x, y, s, escala) => {
    const longe = Math.sqrt(x * x + y * y)
    if (longe > raio + 4) return
    const fio = longe - raio - 2
    tingir(s, escura, 0.8 * traco(Math.abs(fio) - 1, 0.4, escala))
    tingir(s, clara, 0.95 * traco(fio, 0.7, escala))
    if (fio < 0) tingir(s, escura, 0.42)
    const rumo = Math.atan2(y, x)
    for (const { giro, longe: ate, larga, cintura } of PONTAS_DA_ESTRELA) {
      const da = rumo - giro
      const daPonta = da - (Math.PI / 2) * Math.round(da / (Math.PI / 2))
      const [ao, de] = [(longe * Math.cos(daPonta)) / raio, (longe * Math.sin(daPonta)) / raio]
      const meia = ao < cintura ? (larga * ao) / cintura : (larga * (ate - ao)) / (ate - cintura)
      const cobre = limitar((meia - Math.abs(de)) * raio * 0.95 * escala + 0.5, 0, 1)
      if (cobre <= 0) continue
      const lado = limitar(de * raio * escala + 0.5, 0, 1)
      tingir(s, clara, cobre * (1 - lado))
      tingir(s, escura, cobre * lado)
      s[3] *= 1 - 0.5 * cobre
    }
  }
}

// ---------- os livros ----------

export interface Livro {
  readonly x0: number
  readonly x1: number
  /** Quanto a lombada fica para dentro da beira da prateleira (px). */
  readonly recuo: number
  readonly cor: Rgb
  readonly luz: number
  readonly filetes: number
  /** Em pé; tombado no vizinho, mostrando a capa; deitado, com a capa para cima; ou o montante da estante. */
  readonly jeito: 'emPe' | 'tombado' | 'deitado' | 'montante'
}

/** Uma prateleira vista do alto: o comprido dela e a largura do montante em cada ponta (0 = a ponta dá num poste). */
export interface Prateleira {
  readonly comprida: number
  readonly pontas: readonly [number, number]
}

const LOMBADA_FINA = 2.3
const LOMBADA_GROSSA = 4.5
const ENTRE_LIVROS = 0.28
const RECUO_MAXIMO = 1.5
const LARGURA_DO_DEITADO = 11
const LARGURA_DO_TOMBADO = 6.4

const montante = (x0: number, x1: number): Livro => ({ x0, x1, recuo: 0, cor: VAO_ESCURO, luz: 0, filetes: 0, jeito: 'montante' })

function capaSorteada(t: number): number {
  return Math.max(0, CAPAS.findIndex(([, ate]) => t <= ate))
}

/** Os vãos de uma prateleira, de montante a montante; `encher` põe os livros de cada um, da esquerda para a direita. */
export function arrumar({ comprida, pontas }: Prateleira, encher: (livros: Livro[], de: number, ate: number, vao: number) => void): Livro[] {
  const livros: Livro[] = []
  const n = Math.max(1, Math.round(comprida / VAO))
  const larga = comprida / n
  // Na ponta que emenda o montante passa da peça: a metade que falta é a do vizinho, e a luz dele fecha igual.
  if (pontas[0] > 0) livros.push(montante(-1, pontas[0]))
  for (let v = 0; v < n; v += 1) {
    const de = v === 0 ? pontas[0] : v * larga + MEIO_MONTANTE
    const ate = v === n - 1 ? comprida - pontas[1] : (v + 1) * larga - MEIO_MONTANTE
    encher(livros, de + ENTRE_LIVROS, ate - ENTRE_LIVROS, v)
    if (v < n - 1) livros.push(montante((v + 1) * larga - MEIO_MONTANTE, (v + 1) * larga + MEIO_MONTANTE))
  }
  if (pontas[1] > 0) livros.push(montante(comprida - pontas[1], comprida + 1))
  return livros
}

export function livroEm(x0: number, larga: number, jeito: Livro['jeito'], sorteio: number, sem: number): Livro {
  const qual = capaSorteada(hash(sorteio, 3, sem))
  return { x0, x1: x0 + larga, recuo: RECUO_MAXIMO * hash(sorteio, 7, sem), cor: CAPAS[qual][0], luz: 0.17 * hash(sorteio, 8, sem) - 0.13, filetes: larga > 2.8 ? 1 + Math.round(hash(sorteio, 9, sem)) : 0, jeito }
}

/**
 * Um vão com livro. Cheio (`cheia` = 1): coleções de volumes iguais e uns avulsos, e, de vez em quando, uma falha com o
 * livro que tombou nela ou um deitado na ponta. Com menos, os buracos entre uma coleção e outra crescem.
 */
export function vaoComLivros(sem: number, cheia = 1): (livros: Livro[], de: number, ate: number, vao: number) => void {
  return (livros, de, ate, vao) => {
    const semente = sem + vao * 31
    const sorte = (i: number, j: number): number => hash(i, j, semente)
    const feitio = sorte(0, 1)
    const deitado = cheia === 1 && feitio > 0.72 && ate - de > 26
    const limite = deitado ? ate - LARGURA_DO_DEITADO - 1.6 : ate
    let falha = cheia === 1 && feitio < 0.56 ? de + (limite - de) * (0.24 + 0.46 * sorte(0, 2)) : Infinity
    let x = de
    let antes = -1
    for (let i = 1; x < limite - LOMBADA_FINA; i += 1) {
      const sorteada = capaSorteada(sorte(i, 3))
      const qual = sorteada === antes ? (sorteada + 1) % CAPAS.length : sorteada
      antes = qual
      const volumes = sorte(i, 4) < 0.4 ? 1 : 2 + Math.floor(sorte(i, 5) * 3.99)
      const larga = LOMBADA_FINA + (LOMBADA_GROSSA - LOMBADA_FINA) * sorte(i, 6) * (volumes > 1 ? 0.72 : 1)
      const recuo = RECUO_MAXIMO * sorte(i, 7)
      const luz = 0.17 * sorte(i, 8) - 0.13
      const filetes = larga > 2.9 ? (sorte(i, 9) < 0.5 ? 2 : 1) : sorte(i, 9) < 0.4 ? 1 : 0
      for (let v = 0; v < volumes && x < limite - 1.4; v += 1) {
        const ateOnde = Math.min(limite, x + larga)
        livros.push({ x0: x, x1: ateOnde, recuo: recuo + 0.3 * sorte(i, 20 + v), cor: CAPAS[qual][0], luz, filetes, jeito: 'emPe' })
        x = ateOnde + ENTRE_LIVROS
      }
      const buraco = cheia === 1 ? x > falha : sorte(i, 11) > cheia
      if (!buraco) continue
      falha = Infinity
      if (x + LARGURA_DO_TOMBADO < limite && (cheia === 1 || sorte(i, 12) < 0.4)) {
        livros.push(livroEm(x, LARGURA_DO_TOMBADO, 'tombado', i + 40, semente))
        x += LARGURA_DO_TOMBADO
      }
      x += cheia === 1 ? 2.6 + 4 * sorte(i, 13) : 5 + 20 * sorte(i, 13)
    }
    if (deitado) livros.push(livroEm(ate - LARGURA_DO_DEITADO, LARGURA_DO_DEITADO, 'deitado', 50, semente))
  }
}

/** Um vão quase vazio: só os livros da lista, cada um no lugar dele (fração do vão) e do jeito dele. */
export function vaoEsquecido(sem: number, ficaram: Readonly<Record<number, readonly (readonly [number, 'emPe' | 'tombado' | 'deitado'])[]>>): (livros: Livro[], de: number, ate: number, vao: number) => void {
  return (livros, de, ate, vao) => {
    for (const [i, [onde, jeito]] of (ficaram[vao] ?? []).entries()) {
      const larga = jeito === 'deitado' ? LARGURA_DO_DEITADO : jeito === 'tombado' ? LARGURA_DO_TOMBADO : 3.4
      livros.push(livroEm(Math.min(ate - larga, de + (ate - de) * onde), larga, jeito, i + vao * 7, sem))
    }
  }
}

/** O canal mais claro a que um livro chega: daqui para cima o pergaminho vira papel sulfite. */
const CANAL_MAIS_CLARO = 236

/** A cor e a luz do livro no ponto, antes de ele ser posto sobre o fundo do vão. */
const TINTA = new Float32Array(4)

/** Pinta em `TINTA` o livro no ponto: `ao` da ponta dele, `f` px para fora do tampo, `fim` = onde a lombada acaba. */
function pintarLivro(q: Livro, ao: number, f: number, fim: number, m: MadeiraDaEstante, escala: number): void {
  const larga = q.x1 - q.x0
  const doLado = Math.min(ao, larga - ao)
  const lado = (ao / larga) * 2 - 1
  const daPonta = fim - f
  cor(TINTA, q.jeito === 'montante' ? m.aro : q.cor)
  let luz = q.luz
  let gx = 0
  let gy = daPonta < 1.8 ? -0.7 * (1 - daPonta / 1.8) : 0
  const filete = q.cor[0] + q.cor[1] + q.cor[2] > 520 ? OURO_NO_CLARO : OURO
  if (q.jeito === 'montante') {
    gx = inclinacaoDoRolo(lado * 0.7) * 0.34
    gy = 0
  } else if (q.jeito === 'emPe') {
    gx = inclinacaoDoRolo(lado * 0.84) * 0.5
    for (let i = 0; i < q.filetes; i += 1) tingir(TINTA, filete, 0.62 * traco(daPonta - 1.9 - i * 1.9, 0.3, escala))
    // O miolo, no fundo: as folhas entre as duas capas.
    const folhas = limitar((2.4 - f) * escala + 0.5, 0, 1) * limitar((doLado - 0.5) * escala + 0.5, 0, 1)
    tingir(TINTA, FOLHAS, folhas)
    luz -= 0.2 * folhas
    gx *= 1 - folhas
  } else if (q.jeito === 'deitado') {
    if (doLado < 0.9) gx = (ao < larga / 2 ? 0.5 : -0.5) * (1 - doLado / 0.9)
    tingir(TINTA, filete, 0.72 * traco(Math.min(doLado, daPonta - 1) - 1.6, 0.3, escala))
    luz += 0.03
  } else {
    // O tombado: o fio de folhas do alto, apoiado no vizinho, e a capa inteira, que desce até a prateleira.
    tingir(TINTA, FOLHAS, 0.8 * traco(ao - 1.3, 0.62, escala))
    if (ao > 2) gx = -0.24
    luz -= 0.08 + 0.12 * passo(larga - 1.4, larga, ao)
    tingir(TINTA, filete, 0.5 * traco(Math.min(larga - ao, daPonta - 0.6) - 1.5, 0.28, escala) * passo(2.4, 3.2, ao))
  }
  const claro = Math.max(TINTA[0], TINTA[1], TINTA[2])
  TINTA[3] = limitar(luz + claridade(LIDO.luz, gx, gy), -0.42, Math.min(0.13, (CANAL_MAIS_CLARO - claro) / (claro + 22)))
}

export interface Fileira {
  readonly trecho: Pick<Trecho, 'regua'>
  /** Onde a fileira começa na régua do trecho, a que distância da parede o tampo acaba e a largura da franja (px). */
  readonly ao: number
  readonly tampo: number
  readonly franja: number
  readonly comprida: number
  readonly livros: readonly Livro[]
  readonly m: MadeiraDaEstante
  readonly pele?: Risco
}

/** A fileira vista do alto: a prateleira escura, os livros por cima dela e o lábio de madeira na beira. */
export function texturaDaFileira({ trecho, ao: comeco, tampo, franja, comprida, livros, m, pele }: Fileira): Textura {
  const beira = franja - LABIO
  const fundo = misturar(VAO_ESCURO, m.campo, 0.2)
  // De 1 em 1 px, o primeiro livro que ainda não acabou ali: cada pixel olha só os vizinhos dele.
  const primeiro = Array.from({ length: Math.max(1, Math.ceil(comprida) + 2) }, (_, i) => {
    const j = livros.findIndex((q) => q.x1 + 1 > i - 1)
    return j < 0 ? livros.length : j
  })
  return (_u, _v, x, y, _p, s, escala) => {
    trecho.regua(x, y)
    const ao = LIDO.ao - comeco
    const f = LIDO.para - tampo
    cor(s, fundo)
    s[3] += 0.26 * passo(0, beira, f) - 0.16 + ruido(ao * 0.24, f * 0.7) * 0.1
    const labio = limitar((f - beira) * escala + 0.5, 0, 1)
    if (labio > 0) {
      tingir(s, m.aro, labio)
      s[3] += (veio(ao, f, 65) - 0.02 - s[3]) * labio
    }
    for (let i = primeiro[limitar(Math.floor(ao) + 1, 0, primeiro.length - 1)]; i < livros.length; i += 1) {
      const q = livros[i]
      if (q.x0 - 0.5 > ao) break
      const fim = q.jeito === 'montante' ? franja - 0.3 : beira - q.recuo
      const cobre = limitar(Math.min(ao - q.x0, q.x1 - ao) * escala + 0.5, 0, 1) * limitar((fim - f) * escala + 0.5, 0, 1)
      if (cobre <= 0) continue
      pintarLivro(q, limitar(ao - q.x0, 0, q.x1 - q.x0), f, fim, m, escala)
      for (let k = 0; k < 4; k += 1) s[k] += (TINTA[k] - s[k]) * cobre
    }
    // Debaixo da beira do tampo a luz não chega inteira.
    s[3] -= 0.24 * Math.exp(-(f < 0 ? 0 : f) / 1.3)
    s[5] = corteDaEmenda(escala)
    pele?.(x, y, s, escala)
  }
}

// ---------- a montagem ----------

/** A força do contato no pé. */
const FORCA_DO_PE = 0.34

/** A sombra do tampo nos livros, que ficam uns dedos abaixo dele. */
export const SOMBRA_DO_TAMPO: Projecao = { dist: 2.9, forca: 0.4, suave: 1.2 }

/**
 * O corpo da estante no chão: o contato no pé, a sombra da altura dela e, sem força, a altura que a vista de 3/4 lê.
 * `dentro` = quanto falta até a ponta que emenda: ali o corpo segue sem fim, e a sombra é que passa para a do vizinho.
 * `noAlto` = a parte do corpo que chega nessa altura, quando não é ele inteiro (o degrau).
 */
export function sombraDaEstante(c: ContextoDoMovel, cena: Cena, corpo: Forma, altura = ALTURA, dentro?: Medida, noAlto?: Forma): void {
  const z = altura * c.g
  const alto: Forma = noAlto ?? (dentro === undefined ? corpo : { b: corpo.b, d: (x, y) => Math.max(corpo.d(x, y), -dentro(x, y)) })
  cena.sombras.push(
    dentro === undefined ? contato(corpo, FORCA_DO_PE) : sombraNaGrade(c.giro, corpo, 0, SUAVE_DO_CONTATO, FORCA_DO_PE, dentro),
    sombraNaGrade(c.giro, corpo, z, BORRAO_NO_PE + BORRAO_POR_ALTURA * z, Math.max(0.16, 0.34 - 0.0022 * z), dentro),
    { forma: alto, z, suave: 0, forca: 0 },
  )
}

/** O borrão da sombra rente ao pé, quanto ele cresce por px de altura e o passo do arrasto (px): os do motor. */
const BORRAO_NO_PE = 0.8
const BORRAO_POR_ALTURA = 0.09
const PASSO_DO_ARRASTO = 2.5
/** Quanto, para cada lado da ponta, a sombra de uma peça leva para passar para a da vizinha (px). */
const MEIA_PASSAGEM = 7
/** O avesso de `passo(0, 1, k)`. */
const avessoDoPasso = (y: number): number => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3)

/**
 * A sombra da estante, arrastada do pé ao alto e lida de uma grade de 1 em 1 px. O motor faz esse arrasto com vinte contas
 * da forma por PIXEL de chão, e a do L ou a do arco eram dois terços do tempo da peça: aqui a mesma conta sai uma vez por
 * px do protótipo, com o borrão que também cresce do pé ao alto.
 */
function sombraNaGrade(giro: number, corpo: Forma, z: number, suave: number, forca: number, dentro?: Medida): Sombra {
  const [dx, dy] = rumoDaSombra(giro, z)
  const passos = Math.max(1, Math.ceil(z / PASSO_DO_ARRASTO))
  const noPe = z > 0 ? BORRAO_NO_PE : suave
  const [x0, y0, x1, y1] = corpo.b
  const b: Caixa = [x0 + Math.min(0, dx), y0 + Math.min(0, dy), x1 + Math.max(0, dx), y1 + Math.max(0, dy)]
  const folga = 2 * suave + 1
  const d = emGrade((x, y) => {
    let k = -1
    for (let j = passos; j >= 0 && k < 1; j -= 1) {
      const t = j / passos
      k = Math.max(k, 0.5 - corpo.d(x - dx * t, y - dy * t) / (2 * (noPe + (suave - noPe) * t)))
    }
    k = Math.min(k, 1)
    if (dentro !== undefined && k > 0) k = avessoDoPasso(passo(0, 1, k) * passo(-MEIA_PASSAGEM, MEIA_PASSAGEM, dentro(x, y)))
    return (0.5 - k) * 2 * suave
  }, [Math.floor(b[0] - folga), Math.floor(b[1] - folga), b[2] + folga, b[3] + folga])
  return { forma: { b, d }, z: 0, suave, forca }
}

/** O poste do canto: o quadro de madeira e o topo dele, um degrau acima. */
export function poste(c: ContextoDoMovel, cena: Cena, forma: Forma, m: MadeiraDaEstante, pele?: Risco): void {
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    s[3] += veio(x * 0.7 + y * 0.7, x - y, 66)
    pele?.(x, y, s, escala)
  }
  const recuada: Forma = { b: forma.b, d: (x, y) => forma.d(x, y) + 1.7 }
  cena.partes.push(c.peca(forma, liso(m.gola), { tabua: 0, bisel: 0.9, contorno: 0.16, textura }))
  cena.partes.push(c.peca(recuada, liso(m.aro), { tabua: 0, bisel: 0.9, contorno: 0.12, textura, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } }))
}

/** A forma crescida `r` px para fora, com as quinas redondas. */
export function crescida(f: Forma, r: number): Forma {
  return { b: [f.b[0] - r, f.b[1] - r, f.b[2] + r, f.b[3] + r], d: (x, y) => f.d(x, y) - r }
}

export interface Corrida {
  readonly trechos: readonly Trecho[]
  readonly fundo: number
  readonly franja: number
  readonly m: MadeiraDaEstante
  readonly livros: (prateleira: Prateleira, trecho: number) => readonly Livro[]
  readonly pele?: Risco
  /** O tampo de um trecho que não acaba inteiro. */
  readonly tampo?: (trecho: number, inteiro: Forma) => Forma
  /** A fileira de um trecho que não acaba inteira, e o que se vê por baixo do tampo onde ele quebrou. */
  readonly fileira?: (trecho: number, inteira: Forma) => Forma
  readonly debaixoDoTampo?: () => void
  readonly cabeceira?: number
  /** A sombra que o corpo inteiro faz no que está embaixo dele (o degrau da estante). */
  readonly noDeBaixo?: Projecao
}

/** A largura do montante na ponta que emenda: o vizinho traz a outra metade. */
const PONTA_DA_EMENDA = MEIO_MONTANTE

/** A estante corrida: a fileira de cada trecho, o poste de cada canto e, por cima, o tampo que dobra na meia-esquadria. */
export function porCorrida(c: ContextoDoMovel, cena: Cena, q: Corrida): void {
  const { trechos, fundo, franja, m, pele, cabeceira } = q
  const tampo = fundo - franja
  for (const [i, t] of trechos.entries()) {
    const [de, ate] = [t.ini(fundo), t.fim(fundo)]
    const ponta = cabeceira ?? PONTA_DA_EMENDA
    const prateleira: Prateleira = { comprida: ate - de, pontas: [t.solta[0] ? ponta : 0, t.solta[1] ? ponta : 0] }
    const textura = texturaDaFileira({ trecho: t, ao: de, tampo, franja, comprida: ate - de, livros: q.livros(prateleira, i), m, pele })
    const inteira = t.faixa(tampo - 1, fundo)
    cena.partes.push(c.peca(q.fileira?.(i, inteira) ?? inteira, liso(m.gola), { tabua: 0, bisel: 0.8, contorno: 0.16, textura, projeta: q.noDeBaixo }))
  }
  for (let i = 1; i < trechos.length; i += 1) {
    const [a, b] = [trechos[i - 1], trechos[i]]
    const canto = quatroCantos([a.em(a.fim(fundo), tampo - 1), b.em(b.ini(fundo), tampo - 1)], a.em(a.fim(tampo - 1), tampo - 1), a.em(a.fim(fundo), fundo))
    poste(c, cena, crescida(canto, 0.4), m, pele)
  }
  q.debaixoDoTampo?.()
  for (const [i, t] of trechos.entries()) {
    const inteiro = t.faixa(0, tampo)
    const textura = texturaDoTampoNaParede({ trecho: t, fundo: tampo, m, sem: 5, cabeceira, pele })
    cena.partes.push(c.peca(q.tampo?.(i, inteiro) ?? inteiro, liso(m.campo), { tabua: 0, bisel: 1.1, contorno: 0.12, textura, projeta: SOMBRA_DO_TAMPO }))
  }
}

/** O quadrilátero do poste de canto: os dois pés nas fileiras, a quina do tampo e a quina da prateleira. */
function quatroCantos([p, q]: readonly [Ponto, Ponto], dentro: Ponto, fora: Ponto): Forma {
  const pontos = [dentro, p, fora, q]
  const lados = pontos.map((a, i) => {
    const b = pontos[(i + 1) % 4]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [a[0], a[1], (b[1] - a[1]) / l, -(b[0] - a[0]) / l] as const
  })
  const [ax, ay, nx, ny] = lados[0]
  const sinal = ((p[0] + q[0]) / 2 - ax) * nx + ((p[1] + q[1]) / 2 - ay) * ny < 0 ? 1 : -1
  return {
    b: caixaDosPontos(pontos),
    d: (x, y) => {
      let fora = -Infinity
      for (const l of lados) fora = Math.max(fora, sinal * ((x - l[0]) * l[2] + (y - l[1]) * l[3]))
      return fora
    },
  }
}

/**
 * A quebra do tampo, de `a` a `b`: cada tábua parte num lugar, com duas ou três lascas curtas na ponta. `rumo` = para
 * onde elas apontam (unitário), `alto` = até onde a mais comprida chega (px). Dentes iguais lado a lado liam como serra.
 */
export function quebraDasTabuas(a: Ponto, b: Ponto, rumo: Ponto, alto: number, sem: number): Ponto[] {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / LARGURA_DA_TABUA))
  const em = (t: number, h: number): Ponto => [a[0] + (b[0] - a[0]) * t + rumo[0] * h, a[1] + (b[1] - a[1]) * t + rumo[1] * h]
  const pontos: Ponto[] = []
  for (let k = 0; k < n; k += 1) {
    const sai = alto * 0.62 * hash(k, sem, 981)
    const bicos = hash(k, sem, 982) < 0.45 ? 2 : 3
    for (let i = 0; i < bicos; i += 1) {
      const [de, ate] = [(k + i / bicos) / n, (k + (i + 1) / bicos) / n]
      pontos.push(em(de + 0.04 / n, sai), em(de + (ate - de) * (0.3 + 0.4 * hash(i, k, sem + 7)), sai + alto * (0.1 + 0.3 * hash(i, k, sem))))
    }
    pontos.push(em((k + 0.96) / n, sai))
  }
  return pontos
}

/** A forma de beira lascada, lida de uma grade de meio px: ela tem uma conta por lasca, e saía inteira a cada pixel. */
export function emGradeFina(f: Forma): Forma {
  const folga = 5
  const d = emGrade((x, y) => f.d(x / 2, y / 2), [Math.floor(f.b[0] - folga) * 2, Math.floor(f.b[1] - folga) * 2, (f.b[2] + folga) * 2, (f.b[3] + folga) * 2])
  return { b: f.b, d: (x, y) => d(x * 2, y * 2) }
}

/** Desenha em volta da origem e leva tudo para o lugar, peças e sombras, girado um pouco (a luz de dentro não é refeita). */
export function levarCena(cena: Cena, lugar: Lugar, desenhar: (solta: Cena) => void): void {
  const solta: Cena = { partes: [], sombras: [] }
  desenhar(solta)
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  for (const s of solta.sombras) cena.sombras.push({ ...s, forma: levada(s.forma, lugar) })
  for (const p of solta.partes) cena.partes.push(pecaNoLugar(p, lugar, co, si))
}

/**
 * Desenha com o comprido deitado: a pegada mais alta que larga recebe o desenho inteiro virado um quarto de volta, com a
 * luz já no giro novo. É para o que acontece AO LONGO da estante, a quebra e o fogo.
 */
export function deitada(c: ContextoDoMovel, cena: Cena, desenhar: (c: ContextoDoMovel, cena: Cena) => void): void {
  if (c.h <= c.w) {
    desenhar(c, cena)
    return
  }
  levarCena(cena, { x: 0, y: 0, ang: Math.PI / 2 }, (solta) => {
    desenhar({ ...c, w: c.h, h: c.w, hw: c.hh, hh: c.hw, giro: c.giro + 90 }, solta)
    cena.corDoPiso = solta.corDoPiso
  })
}

function pecaNoLugar(p: Peca, lugar: Lugar, co: number, si: number): Peca {
  const tex = p.tex
  return {
    ...p,
    forma: levada(p.forma, lugar),
    dx: p.dx * co - p.dy * si,
    dy: p.dx * si + p.dy * co,
    eixo: p.eixo + lugar.ang,
    tex: tex === null ? null : (u, v, x, y, q, s, escala) => tex(u, v, (x - lugar.x) * co + (y - lugar.y) * si, (y - lugar.y) * co - (x - lugar.x) * si, q, s, escala),
  }
}

// ---------- o abandono ----------

/** Até onde, a contar da ponta que emenda, o pó some (px): a peça limpa do lado não encosta numa beira de pó. */
const ALCANCE_DO_PO = 30

/**
 * O pó de anos na peça de meios lados `hw` e `hh`: manchas largas, e a madeira mais apagada embaixo delas. `dentro` =
 * quanto falta até a ponta que emenda.
 */
export function poeira({ hw, hh }: Pick<ContextoDoMovel, 'hw' | 'hh'>, forca: number, sem: number, dentro: Medida = () => SEM_PONTA): Risco {
  const mancha = emGrade(
    (x, y) => forca * passo(0, ALCANCE_DO_PO, dentro(x, y)) * limitar(0.55 + ruido(x * 0.045 + sem, y * 0.06) * 1.1 + ruido(x * 0.17, y * 0.17 + sem) * 0.5, 0.1, 1),
    [-hw - 2, -hh - 2, hw + 2, hh + 2],
  )
  return (x, y, s) => {
    const k = mancha(x, y)
    tingir(s, PO, k)
    s[3] *= 1 - 0.55 * k
  }
}

/**
 * A teia de canto: um leque de fios que sai de `canto` e se prende de `de` a `ate`, com as voltas frouxas entre eles.
 * Uma ou outra volta rompeu.
 */
export function teiaDeCanto(canto: Ponto, de: Ponto, ate: Ponto, sem: number, raios = 5, voltas = 4): FioDeTeia[] {
  const [a0, l0] = [Math.atan2(de[1] - canto[1], de[0] - canto[0]), Math.hypot(de[0] - canto[0], de[1] - canto[1])]
  const [a1, l1] = [Math.atan2(ate[1] - canto[1], ate[0] - canto[0]), Math.hypot(ate[0] - canto[0], ate[1] - canto[1])]
  const abre = a1 - a0 - 2 * Math.PI * Math.round((a1 - a0) / (2 * Math.PI))
  const pontas = Array.from({ length: raios }, (_, i): Ponto => {
    const t = i / (raios - 1)
    const longe = (l0 + (l1 - l0) * t) * (1 - 1.1 * t * (1 - t)) * (i === 0 || i === raios - 1 ? 1 : 0.94 + 0.16 * hash(i, 1, sem))
    const a = a0 + abre * (t + (i === 0 || i === raios - 1 ? 0 : (hash(i, 2, sem) - 0.5) * 0.12))
    return [canto[0] + Math.cos(a) * longe, canto[1] + Math.sin(a) * longe]
  })
  const no = (i: number, t: number): Ponto => [canto[0] + (pontas[i][0] - canto[0]) * t, canto[1] + (pontas[i][1] - canto[1]) * t]
  const fios: FioDeTeia[] = pontas.map((p) => ({ pontos: [canto, p], meia: (t) => 0.42 - 0.12 * t, forca: (t) => 0.86 - 0.2 * t }))
  for (let v = 0; v < voltas; v += 1) {
    const altura = 0.24 + (0.68 * v) / Math.max(1, voltas - 1)
    for (let i = 1; i < raios; i += 1) {
      if (hash(i, v, sem + 9) < 0.13) continue
      const [p, q] = [no(i - 1, altura + 0.05 * (hash(i, v, sem) - 0.5)), no(i, altura + 0.05 * (hash(i + 1, v, sem) - 0.5))]
      fios.push({ pontos: fioFrouxo(p, q, (canto[0] - (p[0] + q[0]) / 2) * 0.13, (canto[1] - (p[1] + q[1]) / 2) * 0.13, 4), meia: 0.29, forca: 0.6 })
    }
  }
  return fios
}

/** Põe os fios na cena, por cima de tudo, sem passar do `limite`; `veu` é o pó preso neles. */
export function porTeias(c: ContextoDoMovel, cena: Cena, fios: readonly FioDeTeia[], limite: Caixa, sem: number): void {
  const trama = tecerTrama(fios)
  cena.partes.push(c.peca(formaDaTrama(trama, limite), SEDA, { bisel: 0, contorno: 0, tabua: 0, textura: texturaDaTrama({ trama, giro: c.giro }), semente: sem }))
}

/** A capa de um livro caído: a cor da lombada, um pouco mais funda, porque a capa inteira pega mais luz que ela. */
const capaCaida = (qual: number): Rgb => misturar(CAPAS[qual][0], VAO_ESCURO, 0.16)

/** Um livro largado em cima do tampo: só a sombra curta na madeira, sem sombra no chão. `capa` é o lugar da cor em `CAPA`. */
export function livroNoTampo(c: ContextoDoMovel, cena: Cena, q: Omit<LivroFechado, 'topo' | 'degrau' | 'capa'> & { readonly capa: number }): void {
  const solta: Cena = { partes: [], sombras: [] }
  livroFechado(c, solta, { ...q, capa: CAPAS[q.capa][0], topo: 2.8, degrau: 2.8 })
  cena.partes.push(...solta.partes)
}

/** Um livro fechado caído no chão, com a sombra dele. */
export function livroNoChao(c: ContextoDoMovel, cena: Cena, [x, y, ang, a, b]: readonly [number, number, number, number, number], capa: number, sem: number): void {
  const gravado = (['liso', 'losango', 'medalhao', 'etiqueta'] as const)[Math.floor(hash(1, 5, sem) * 4)]
  livroFechado(c, cena, { x, y, ang, a, b, capa: capaCaida(capa), topo: 3, degrau: 0, gravado, sem })
}

/** O livro que caiu aberto, `k` vezes a medida do livro de mesa. */
export function livroAbertoNoChao(c: ContextoDoMovel, cena: Cena, lugar: Lugar, k: number, capa: number, sem: number): void {
  const [w0, h0] = PEGADA_DO_LIVRO
  levarCena(cena, lugar, (solta) => {
    noTamanho({ ...c, w: w0 * k, h: h0 * k }, solta, PEGADA_DO_LIVRO, (s) => {
      livroAbertoNaMesa(c, s, { capa: capaCaida(capa), riscos: [paginaDeTexto(-1, -6.4, 7, sem), paginaDeTexto(1, -6.4, 7, sem + 3)], sem })
    })
  })
}
