import { type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { sorteio, type Grade } from './_beiraMole'
import { gomosDeNuvem, LADO_DOS_GOMOS } from './_gomosDeNuvem'
import { macio, naRampa, pintarForca, pintarLuz } from './_nuvemEmTons'

/**
 * Nuvem de fumaça escura: a irmã da nuvem rosa, para o pé das construções altas e os andares de baixo. O mesmo volume e o mesmo
 * jeito de pintar: 11 calombos redondos de tamanhos bem desiguais, fundidos num volume só e pintados de trás para a
 * frente; a beira de cada um é cortada em gomos por um ruído dobrado, nunca por um círculo, e a luz é alisada um passo
 * da grade, para uma massa passar à outra sem vinco. O alto é cinza-violeta (#5a4c58), o meio #3a2f3a e o fundo das
 * dobras #1d161d. Força 0,85 no miolo.
 *
 * Terceira crítica de 15/12 (a mesma forma nova da rosa, com outra semente):
 * - o volume tem uns 5 x 3,5 casas: uma torre de calombos mais alta no meio, ombros dos lados e a fileira de baixo
 *   FUNDIDA no corpo, sem dobra deitada no meio;
 * - embaixo não há mais linha de desfiado: cada calombo de baixo solta os seus fiapos (`FIAPOS`), de 0,2 a 0,6 casa,
 *   que saem da barriga com a força e o tom dela e se desfazem em alfa;
 * - os vãos (`VAOS`) são um ou dois vãos de verdade entre calombos, de 0,3 a 0,5 casa, de beira macia;
 * - o fio de luz rosada (#7c535d) é um fio contínuo (`FIO`) no contorno de cima da nuvem inteira, da largura de um
 *   passo da grade para dentro da beira, mais forte nos calombos altos do meio e sumindo para os lados e para baixo
 *   (antes saía em pintas soltas, uma por calombo, e a 35% sobre o mar escuro a nuvem sumia).
 *
 * A luz vem de cima, da esquerda, e não gira: o giro só troca o desenho (são 8 nuvens diferentes, e nenhuma é igual a
 * uma rosa). Vai FORA da construção, nunca no chão de um andar. Sem sombra.
 */

const FUNDO: Rgb = [29, 22, 29]
const MEIO: Rgb = [58, 47, 58]
const TOPO: Rgb = [90, 76, 88]
/** O resto da luz do céu, só no fio da beira de cima. */
const CEU: Rgb = [124, 83, 93]

/** Da dobra mais funda ao fio de luz: o corpo para no topo (#5a4c58), só o fio chega ao rosado. */
const RAMPA: readonly (readonly [onde: number, cor: Rgb])[] = [
  [0, FUNDO],
  [0.4, MEIO],
  [0.8, TOPO],
  [1, CEU],
]
/** O corpo nunca passa do topo (#5a4c58): acima dele a rampa já é o rosado do fio. */
const TETO_DO_CORPO = 0.8
/**
 * Abaixo de LUZ_DE fica a cor de FUNDO, já posta com a força: quase nenhum ponto da nuvem é mais escuro que isso, e
 * os tons que cobririam a nuvem inteira um por cima do outro eram pintura jogada fora. Os 13 tons ficam na faixa que
 * aparece, no mesmo passo dos 15 de antes (a nuvem mais alta tem mais pixels: sem isso passava do tempo da folha).
 */
const LUZ_DE = 0.12
const TONS = 13
/** A cor que a força põe: a do tom mais fundo que ainda aparece (o fundo cheio quase não aparecia). */
const BASE: Rgb = naRampa(RAMPA, 0.15)

/** O quanto a nuvem tapa do que está embaixo, no miolo. */
const FORCA_DO_MIOLO = 0.85
const QUANTOS_DEGRAUS = 8
const DEGRAUS = Array.from({ length: QUANTOS_DEGRAUS }, (_, k): readonly [number, number] => [(k + 0.5) / QUANTOS_DEGRAUS, (FORCA_DO_MIOLO * (k + 1)) / QUANTOS_DEGRAUS])

/** A grade em que a nuvem é lida (vai até um pouco abaixo da ponta dos fiapos). */
const X0 = -0.738
const Y0 = -0.99
const PASSO = 0.018
const COLUNAS = 83
const LINHAS = 63

/** As contas da beira e da luz são em casas de uma nuvem de 5 x 3,5: quantas cabem numa unidade do desenho. */
const CASAS_POR_UNIDADE = 3.5
/** Uma casa do mapa em unidades do desenho, no tamanho padrão (a folha mede uns 4,2 casas por unidade). */
const CASA = 0.24

/** Um calombo: centro e raios em unidades, giro em radianos. Os de trás vêm primeiro. */
type Calombo = readonly [x: number, y: number, rx: number, ry: number, giro: number]

/** A camada do calombo: 0 os de cima (a torre), 1 o corpo do meio, 2 a fileira de baixo, fundida no corpo. */
type Camada = 0 | 1 | 2

/** Um fiapo: a raiz (dentro do calombo de baixo), o rumo (unitário), o comprimento, a meia largura na raiz e a curva. */
interface Fiapo {
  readonly x: number
  readonly y: number
  readonly dx: number
  readonly dy: number
  readonly comprimento: number
  readonly largura: number
  readonly curva: number
}

/**
 * Um vão: o espaço entre três lóbulos redondos (os centros e os raios, em unidades), fechado por fora por um círculo
 * (`raio`) que corta as pontas. Três lados curvos para dentro, as beiras dos lóbulos, e cantos rombudos: lê como o
 * vão entre três calombos, nunca como furo redondo nem como triângulo.
 */
interface Vao {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly lobulos: readonly (readonly [x: number, y: number, r: number])[]
}

interface Feitio {
  readonly calombos: readonly Calombo[]
  readonly camadas: readonly Camada[]
  readonly fiapos: readonly Fiapo[]
  readonly vaos: readonly Vao[]
}

/** O tom dos fiapos: o do meio, sem o fundo das dobras (que fazia o vinco escuro na beira de baixo). */
const TOM_DOS_FIAPOS = 0.3
/** A luz pela altura na nuvem, espalhada pela altura toda (5 x 3,5): o terço de cima chega ao #5a4c58, sem degrau deitado. */
const ALTURA = { meio: [-0.3, -0.62] as const, somaDoMeio: 0.11, topo: [-0.56, -0.84] as const, somaDoTopo: 0.16 }
/**
 * O fio de luz rosada, lido da nuvem inteira já montada: o primeiro passo da grade para dentro da beira (onde a nuvem
 * já tapa metade) que olha para cima (e um nada para a esquerda, de onde vem a luz) e tem céu aberto acima, até
 * `ceu` passos. Mais forte no alto (`altura`, em y) e no meio (`meio`, em |x|): some para os lados e para baixo.
 */
const FIO = { dentro: 0.5, ceu: 9, altura: [-0.3, -0.72] as const, meio: [0.6, 0.28] as const, forca: 1 } as const
/** A crista dos calombos é bem mais baixa que na rosa: o claro da beira de cima é o fio. */
const CRISTA_DOS_CALOMBOS = 0.25
/**
 * O ventre de cada calombo: de um pouco acima do meio para baixo ele escurece. Fundo só na fileira de baixo (é a
 * barriga da nuvem); nos de cima e no corpo do meio ele é raso, senão a barriga deles fazia a dobra deitada.
 */
const VENTRE = { de: -0.15, ate: 0.5, quanto: [0.26, 0.3, 0.5] as const } as const
/** A fileira de baixo, fundida: a beira de cima é macia como a de baixo e a crista é só um resto. */
const FUNDIDA = { crista: 0.2 } as const
/**
 * Os fiapos: quantos por calombo de baixo (os dois grandes e os dois miúdos), quanto eles se abrem pela barriga
 * (radianos em volta do "para baixo"), onde fica a raiz (em raios do calombo, sorteada: dentro da parte que já tapa,
 * para o fiapo sair dele, e cada um a uma altura), o comprimento à vista (casas, de 0,2 a 0,6), a meia largura na raiz
 * (casas), a largura na ponta (em partes da raiz) e a curva (em comprimentos). O alfa cai depressa para a ponta e a
 * beira de través é toda macia: com beira dura o fiapo lia como dente, e cheio até a ponta, como perna. Na escura
 * eles são mais largos e somem mais cedo (`some`): escuros sobre o mar rosado, finos liam como pingo escorrendo.
 */
const FIAPOS = { porCalombo: [3, 3, 1, 1] as const, abre: 1.4, raiz: [0.5, 0.72] as const, comprimento: [0.2, 0.6] as const, largura: [0.1, 0.16] as const, ponta: 0.7, curva: 0.5, some: 1.7 } as const
/**
 * Os vãos: as costuras em que podem abrir (pares de calombos, pela ordem em `montarFeitio`); o tamanho (casas: o
 * círculo de fora, e com ele os lóbulos: o vão fica de 0,3 a 0,5 casa); a distância e o raio dos lóbulos (em raios do
 * círculo); a beira (casas: a rampa inteira; o alfa vai de 90% a 10% em 0,6 dela, uns 0,1 casa) e o quanto os gomos
 * a recortam.
 */
const VAOS = { costuras: [[4, 6], [6, 5], [7, 8], [4, 7], [5, 8]] as const, tamanho: [0.22, 0.29] as const, longe: 2.05, lobulo: 1.33, beira: 0.16, gomos: 0.1 } as const
/** Onde a nuvem já rareia (a barriga de baixo, meio transparente), o tom vai ao dos fiapos: sem faixa funda na beira de baixo. */
const RAREIA = [-0.44, -0.2] as const

/** Os 11 calombos, os fiapos dos de baixo e os vãos. */
function montarFeitio(s: number): Feitio {
  const lado = sorteio(s, 1) < 0.5 ? -1 : 1
  const solto = (i: number, quanto: number): number => (sorteio(s, i) - 0.5) * quanto
  const um = (i: number, x: number, y: number, rx: number, ry: number): Calombo => {
    const escala = 1 + solto(i + 4, 0.3)
    return [lado * x + solto(i, 0.1), y + solto(i + 1, 0.07), rx * escala, ry * escala, solto(i + 2, 0.7)]
  }
  const calombos: Calombo[] = [
    // A torre: o mais alto no meio, uma coroa de lado e os dois ombros.
    um(10, 0.04, -0.66, 0.24, 0.22),
    um(20, -0.14, -0.7, 0.15, 0.13),
    um(30, -0.25, -0.56, 0.2, 0.17),
    um(40, 0.27, -0.57, 0.2, 0.18),
    // O corpo do meio.
    um(50, -0.4, -0.42, 0.21, 0.18),
    um(60, 0.41, -0.41, 0.2, 0.17),
    um(70, 0.02, -0.44, 0.32, 0.25),
    // A fileira de baixo, fundida no corpo.
    um(80, -0.25, -0.23, 0.27, 0.19),
    um(90, 0.21, -0.22, 0.29, 0.19),
    um(100, -0.5, -0.29, 0.12, 0.1),
    um(110, 0.5, -0.28, 0.11, 0.09),
  ]
  const camadas: Camada[] = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2]
  const fiapos: Fiapo[] = []
  FIAPOS.porCalombo.forEach((quantos, n) => {
    const [cx, cy, rx, ry, giro] = calombos[7 + n]
    const c = Math.cos(giro)
    const d = Math.sin(giro)
    for (let f = 0; f < quantos; f += 1) {
      const i = 200 + n * 10 + f
      // Pela barriga, fora de passo: nada de fiapos em fila, à mesma distância um do outro.
      const meio = quantos === 1 ? solto(i + 5, 0.6) : (f / (quantos - 1) - 0.5) * FIAPOS.abre + solto(i, 0.45)
      const angulo = Math.PI / 2 + meio
      // A raiz fica para dentro da barriga do calombo, na parte que já tapa: o fiapo sai dele, não do nada.
      const raiz = FIAPOS.raiz[0] + (FIAPOS.raiz[1] - FIAPOS.raiz[0]) * sorteio(s, i + 6)
      const ex = Math.cos(angulo) * rx * raiz
      const ey = Math.sin(angulo) * ry * raiz
      const rumoX = Math.cos(angulo) * 0.6 + solto(i + 1, 0.4)
      const comprimento = (FIAPOS.comprimento[0] + (FIAPOS.comprimento[1] - FIAPOS.comprimento[0]) * sorteio(s, i + 2)) * CASA + ry * (0.8 - raiz)
      fiapos.push({
        x: cx + ex * c - ey * d,
        y: cy + ex * d + ey * c,
        dx: rumoX / Math.hypot(rumoX, 1),
        dy: 1 / Math.hypot(rumoX, 1),
        comprimento,
        largura: (FIAPOS.largura[0] + (FIAPOS.largura[1] - FIAPOS.largura[0]) * sorteio(s, i + 3)) * CASA,
        curva: solto(i + 4, FIAPOS.curva * 2),
      })
    }
  })
  // Um vão em toda nuvem, e um segundo em umas metade delas, cada um numa costura diferente.
  const quantosVaos = sorteio(s, 160) < 0.5 ? 2 : 1
  const primeira = Math.floor(sorteio(s, 161) * VAOS.costuras.length)
  const vaos: Vao[] = []
  for (let v = 0; v < quantosVaos; v += 1) {
    const [a, b] = VAOS.costuras[(primeira + v * 2) % VAOS.costuras.length]
    const [ax, ay, arx, ary] = calombos[a]
    const [bx, by, brx, bry] = calombos[b]
    const ra = Math.sqrt(arx * ary)
    const rb = Math.sqrt(brx * bry)
    const t = ra / (ra + rb) + solto(170 + v, 0.12)
    const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t]
    // Três lóbulos em volta, um nada fora de passo e de raios desiguais: o vão sai torto, cada lado com a sua curva.
    const raio = (VAOS.tamanho[0] + (VAOS.tamanho[1] - VAOS.tamanho[0]) * sorteio(s, 172 + v)) * CASA
    const rumo = Math.atan2(by - ay, bx - ax) + solto(174 + v, 0.5)
    const lobulos = [0, 1, 2].map((k): readonly [number, number, number] => {
      const angulo = rumo + (k * Math.PI * 2) / 3 + solto(185 + v * 5 + k, 0.5)
      return [x + Math.cos(angulo) * raio * VAOS.longe, y + Math.sin(angulo) * raio * VAOS.longe, raio * (VAOS.lobulo + solto(180 + v * 5 + k, 0.16))]
    })
    vaos.push({ x, y, raio, lobulos })
  }
  return { calombos, camadas, fiapos, vaos }
}

/** O gomo da tabela de nuvem no ponto (i, j) da grade, lido de um lugar próprio de cada uso. */
function gomoEm(gomos: Float32Array, i: number, j: number, pula: number): number {
  return gomos[((j + pula) % LADO_DOS_GOMOS) * LADO_DOS_GOMOS + ((i + pula * 3) % LADO_DOS_GOMOS)]
}

/**
 * Alisa a luz numa janela de 3 x 3 pontos da grade (só entre pontos com nuvem): a beira de um calombo nítido punha
 * todos os tons no mesmo risco, e o fundo vazava ali entre eles como um fio escuro (o vinco). E estica a luz dois
 * pontos para fora da nuvem (e para dentro dos vãos): a força recorta, e a beira fica da cor de dentro, sem fio escuro.
 */
function alisarLuz(luz: Float32Array): Float32Array {
  const saida = new Float32Array(luz)
  for (let j = 1; j + 1 < LINHAS; j += 1) {
    for (let i = 1; i + 1 < COLUNAS; i += 1) {
      const a = j * COLUNAS + i
      if (luz[a] < 0) continue
      let soma = 0
      let peso = 0
      for (let dj = -1; dj <= 1; dj += 1) {
        for (let di = -1; di <= 1; di += 1) {
          const v = luz[a + dj * COLUNAS + di]
          if (v < 0) continue
          const p = di === 0 && dj === 0 ? 2 : 1
          soma += v * p
          peso += p
        }
      }
      saida[a] = soma / peso
    }
  }
  for (let vez = 0; vez < 2; vez += 1) {
    const antes = new Float32Array(saida)
    for (let j = 1; j + 1 < LINHAS; j += 1) {
      for (let i = 1; i + 1 < COLUNAS; i += 1) {
        const a = j * COLUNAS + i
        if (antes[a] >= 0) continue
        let soma = 0
        let quantos = 0
        for (const v of [antes[a - 1], antes[a + 1], antes[a - COLUNAS], antes[a + COLUNAS]]) {
          if (v < 0) continue
          soma += v
          quantos += 1
        }
        if (quantos > 0) saida[a] = soma / quantos
      }
    }
  }
  return saida
}

/**
 * O fio de luz rosada: em cada ponto da beira de cima da nuvem (ver `FIO`), quanto ele acende. A beira é o ponto que
 * já tapa metade com um vizinho que não tapa (assim o fio corre sem buraco por todo o contorno); para onde ela olha
 * sai da nuvem vista de longe (uma janela de 5 x 6 pontos), não do gomo miúdo: senão só a ponta de cada gomo
 * acendia, e o fio virava contas soltas.
 */
function lerFio(cobre: Float32Array): Float32Array {
  const fio = new Float32Array(cobre.length)
  for (let j = 3; j + 3 < LINHAS; j += 1) {
    const y = Y0 + j * PASSO
    const alto = macio(FIO.altura[0], FIO.altura[1], y)
    if (alto <= 0) continue
    for (let i = 2; i + 2 < COLUNAS; i += 1) {
      const a = j * COLUNAS + i
      if (cobre[a] < FIO.dentro) continue
      const fora = Math.min(cobre[a - 1], cobre[a + 1], cobre[a - COLUNAS], cobre[a + COLUNAS], cobre[a - COLUNAS - 1], cobre[a - COLUNAS + 1])
      if (fora >= FIO.dentro) continue
      let gx = 0
      let gy = 0
      for (let d = 1; d <= 3; d += 1) {
        for (let e = -2; e <= 2; e += 1) {
          gy += cobre[a + d * COLUNAS + e] - cobre[a - d * COLUNAS + e]
          if (d <= 2) gx += cobre[a + e * COLUNAS + d] - cobre[a + e * COLUNAS - d]
        }
      }
      const g = Math.hypot(gx, gy)
      if (g <= 0) continue
      const virado = macio(-0.1, 0.55, (gy * 0.92 + gx * 0.38) / g)
      if (virado <= 0) continue
      // Céu aberto acima: o fundo de um vão (com nuvem logo acima) não acende.
      let ceu = true
      for (let k = 2; k <= FIO.ceu && j - k >= 0; k += 1) {
        if (cobre[a - k * COLUNAS] >= 0.4) {
          ceu = false
          break
        }
      }
      if (!ceu) continue
      fio[a] = macio(FIO.dentro, 0.05, fora) * virado * alto * macio(FIO.meio[0], FIO.meio[1], Math.abs(X0 + i * PASSO))
    }
  }
  return fio
}

/** Perto da margem da arte tudo se apaga: nenhuma crista é cortada em linha reta. */
function longeDaMargem(x: number, y: number): number {
  return macio(0.73, 0.66, Math.abs(x)) * macio(-0.975, -0.91, y) * macio(0.2, 0.1, y)
}

/**
 * Soma os fiapos ao que a nuvem tapa: cada um é uma língua que afina e se desfaz em alfa até a ponta. Começa com a
 * força e o tom que o corpo tem na raiz, e só daí vai ao tom dos fiapos: sai da barriga sem costura (cheio desde a
 * raiz, ficava mais forte que a barriga já rala e lia como dente pendurado).
 */
function somarFiapos(fiapos: readonly Fiapo[], tom: Float32Array, cobre: Float32Array): void {
  for (const f of fiapos) {
    const raiz = Math.round((f.y - Y0) / PASSO) * COLUNAS + Math.round((f.x - X0) / PASSO)
    const forcaDaRaiz = cobre[raiz] ?? 0
    const tomDaRaiz = tom[raiz] ?? TOM_DOS_FIAPOS
    const alcance = f.comprimento + f.largura + Math.abs(f.curva) * f.comprimento
    const i0 = Math.max(0, Math.floor((Math.min(f.x, f.x + f.dx * f.comprimento) - alcance - X0) / PASSO))
    const i1 = Math.min(COLUNAS - 1, Math.ceil((Math.max(f.x, f.x + f.dx * f.comprimento) + alcance - X0) / PASSO))
    const j0 = Math.max(0, Math.floor((f.y - f.largura - Y0) / PASSO))
    const j1 = Math.min(LINHAS - 1, Math.ceil((f.y + f.dy * f.comprimento + f.largura - Y0) / PASSO))
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const px = X0 + i * PASSO - f.x
        const py = Y0 + j * PASSO - f.y
        const ao = px * f.dx + py * f.dy
        if (ao < 0 || ao > f.comprimento) continue
        const t = ao / f.comprimento
        const deLado = py * f.dx - px * f.dy - f.curva * f.comprimento * t * t
        const largura = f.largura * (1 - (1 - FIAPOS.ponta) * t)
        // Macia de través (sem beira), afinando e sumindo depressa para a ponta: o fiapo se desfaz.
        const tapa = macio(largura, 0, Math.abs(deLado)) * (1 - t) ** FIAPOS.some * forcaDaRaiz
        if (tapa <= 0) continue
        const a = j * COLUNAS + i
        const junto = cobre[a] + tapa * (1 - cobre[a])
        const tomDoFiapo = tomDaRaiz + (TOM_DOS_FIAPOS - tomDaRaiz) * Math.min(1, t * 3)
        tom[a] = (tom[a] * cobre[a] + tomDoFiapo * tapa * (1 - cobre[a])) / junto
        cobre[a] = junto
      }
    }
  }
}

/**
 * Abre os vãos: o quanto a nuvem tapa cai a zero no espaço que os três lóbulos de cada vão deixam no meio, numa beira
 * de uns 0,1 casa recortada pelos gomos. O tom fica como estava (sem fio escuro em volta).
 */
function abrirVaos(vaos: readonly Vao[], gomos: Float32Array, cobre: Float32Array, s: number): void {
  const beira = (VAOS.beira * CASA) / 2
  vaos.forEach((v, n) => {
    const pula = Math.floor(sorteio(s, 400 + n) * LADO_DOS_GOMOS)
    const alcance = v.raio + beira * 2 + VAOS.gomos * CASA
    const i0 = Math.max(0, Math.floor((v.x - alcance - X0) / PASSO))
    const i1 = Math.min(COLUNAS - 1, Math.ceil((v.x + alcance - X0) / PASSO))
    const j0 = Math.max(0, Math.floor((v.y - alcance - Y0) / PASSO))
    const j1 = Math.min(LINHAS - 1, Math.ceil((v.y + alcance - Y0) / PASSO))
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const x = X0 + i * PASSO
        const y = Y0 + j * PASSO
        // Quanto falta para sair do vão: para dentro do lóbulo mais perto ou para fora do círculo (positivo é o vão).
        let fora = v.raio - Math.hypot(x - v.x, y - v.y)
        for (const [lx, ly, r] of v.lobulos) fora = Math.min(fora, Math.hypot(x - lx, y - ly) - r)
        const abre = macio(-beira, beira, fora + gomoEm(gomos, i, j, pula) * VAOS.gomos * CASA)
        if (abre > 0) cobre[j * COLUNAS + i] *= 1 - abre
      }
    }
  })
}

interface Nuvem {
  readonly forca: Grade
  readonly luz: Grade
}

/** Colunas e linhas (de, até, inclusive) da grade onde um calombo pode aparecer. */
type Janela = readonly [i0: number, i1: number, j0: number, j1: number]

/** A janela de um calombo: além de `1 + 0,34 / tamanho` raios o campo dele fica abaixo de zero mesmo com o maior gomo. */
function janelaDoCalombo([cx, cy, rx, ry]: Calombo): Janela {
  const r = Math.max(rx, ry) * (1 + 0.34 / (Math.sqrt(rx * ry) * CASAS_POR_UNIDADE)) + PASSO * 2
  return [
    Math.max(0, Math.floor((cx - r - X0) / PASSO)),
    Math.min(COLUNAS - 1, Math.ceil((cx + r - X0) / PASSO)),
    Math.max(0, Math.floor((cy - r - Y0) / PASSO)),
    Math.min(LINHAS - 1, Math.ceil((cy + r - Y0) / PASSO)),
  ]
}

/** Pinta os calombos, um por cima do outro, em duas grades: o quanto tapa e o tom. */
function lerNuvem(s: number): Nuvem {
  const n = COLUNAS * LINHAS
  const tom = new Float32Array(n)
  const cobre = new Float32Array(n)
  const campo = new Float32Array(n)
  const { calombos, camadas, fiapos, vaos } = montarFeitio(s)
  const gomos = gomosDeNuvem()
  /**
   * O campo de um calombo na janela dele: positivo é dentro. Fora da janela o campo não chega a zero nem com o gomo
   * mais alto (0,3), então nem é lido: a conta da nuvem mais alta não fica mais cara que a da baixa.
   */
  const lerCampo = ([cx, cy, rx, ry, giro]: Calombo, sorte: number, [i0, i1, j0, j1]: Janela): void => {
    const c = Math.cos(giro)
    const d = Math.sin(giro)
    const tamanho = Math.sqrt(rx * ry) * CASAS_POR_UNIDADE
    const pula = Math.floor(sorte * LADO_DOS_GOMOS * LADO_DOS_GOMOS)
    for (let j = j0; j <= j1; j += 1) {
      const linha = ((j + Math.floor(pula / LADO_DOS_GOMOS)) % LADO_DOS_GOMOS) * LADO_DOS_GOMOS
      for (let i = i0; i <= i1; i += 1) {
        const x = X0 + i * PASSO - cx
        const y = Y0 + j * PASSO - cy
        const ao = (x * c + y * d) / rx
        const fora = (y * c - x * d) / ry
        campo[j * COLUNAS + i] = (1 - Math.sqrt(ao * ao + fora * fora)) * tamanho + gomos[linha + ((i + pula) % LADO_DOS_GOMOS)]
      }
    }
  }
  calombos.forEach((calombo, k) => {
    const [cx, cy, rx, ry] = calombo
    const fundida = camadas[k] === 2
    const janela = janelaDoCalombo(calombo)
    lerCampo(calombo, sorteio(s, 300 + k), janela)
    for (let j = Math.max(1, janela[2] + 1); j < Math.min(LINHAS - 1, janela[3]); j += 1) {
      for (let i = Math.max(1, janela[0] + 1); i < Math.min(COLUNAS - 1, janela[1]); i += 1) {
        const a = j * COLUNAS + i
        const f = campo[a]
        if (f <= -0.02) continue
        const x = X0 + i * PASSO
        const y = Y0 + j * PASSO
        const contra = campo[a - COLUNAS - 1]
        const favor = campo[a + COLUNAS + 1]
        const olhaParaALuz = macio(-0.16, 0.14, favor - contra)
        // Embaixo a beira é macia dos dois lados, e a fileira de baixo é macia em volta toda: ela se funde no corpo.
        const baixo = fundida ? 1 : macio(-0.5, -0.28, y)
        const dentro = macio(-0.02, 0.4 - 0.36 * olhaParaALuz * (1 - baixo), f)
        const crista = Math.min(1, Math.max(0, (f - contra) * 3 + 0.1)) * macio(0.55, 0, f) * (fundida ? FUNDIDA.crista : 1) * CRISTA_DOS_CALOMBOS
        const costas = Math.min(1, Math.max(0, (f - favor) * 2.4))
        const lado = -((x - cx) * 0.62 + (y - cy) * 0.78) / Math.sqrt(rx * ry)
        const ventre = macio(VENTRE.de, VENTRE.ate, (y - cy) / ry)
        const alto = macio(ALTURA.meio[0], ALTURA.meio[1], y) * ALTURA.somaDoMeio + macio(ALTURA.topo[0], ALTURA.topo[1], y) * ALTURA.somaDoTopo
        const corpo = 0.36 + macio(0, -0.8, y) * 0.12 + alto + lado * 0.2 + (favor - contra) * 0.3 + crista * 0.55 - costas * 0.2 * (1 - baixo) - ventre * VENTRE.quanto[camadas[k]] * (1 - 0.5 * baixo)
        const junto = dentro + cobre[a] * (1 - dentro)
        tom[a] = (corpo * dentro + tom[a] * cobre[a] * (1 - dentro)) / junto
        cobre[a] = junto
      }
    }
  })
  somarFiapos(fiapos, tom, cobre)
  abrirVaos(vaos, gomos, cobre, s)
  const forca = new Float32Array(n)
  const luz = new Float32Array(n).fill(-1)
  for (let j = 0; j < LINHAS; j += 1) {
    for (let i = 0; i < COLUNAS; i += 1) {
      const a = j * COLUNAS + i
      if (cobre[a] <= 0) continue
      const y = Y0 + j * PASSO
      forca[a] = cobre[a] * longeDaMargem(X0 + i * PASSO, y)
      const tomDaBeira = tom[a] + (TOM_DOS_FIAPOS - tom[a]) * (1 - cobre[a]) * macio(RAREIA[0], RAREIA[1], y)
      luz[a] = Math.max(0, (Math.min(TETO_DO_CORPO, tomDaBeira) - LUZ_DE) / (1 - LUZ_DE))
    }
  }
  const fio = lerFio(cobre)
  const alisada = alisarLuz(luz)
  for (let a = 0; a < n; a += 1) if (alisada[a] >= 0) alisada[a] += (1 - alisada[a]) * fio[a] * FIO.forca
  const grade = { x0: X0, y0: Y0, passo: PASSO, colunas: COLUNAS, linhas: LINHAS }
  return { forca: { ...grade, valores: forca }, luz: { ...grade, valores: alisada } }
}

/** Desloca a semente: as escuras não repetem o desenho das rosas. */
const OUTRA_NUVEM = 7919

function desenhar(g: CanvasRenderingContext2D, _giro: number, semente: number): void {
  const { forca, luz } = lerNuvem(semente + OUTRA_NUVEM)
  pintarForca(g, forca, BASE, DEGRAUS)
  pintarLuz(g, luz, TONS, (t) => naRampa(RAMPA, LUZ_DE + (1 - LUZ_DE) * t))
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'nuvem-de-fumaca-escura',
  nome: 'Nuvem de fumaça escura',
  // 5 x 3,5 casas no tamanho padrão (terceira crítica de 15/12: a de antes ocupava 4,8 x 2,6).
  tamanho: 26,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [BASE, MEIO, TOPO, CEU]
