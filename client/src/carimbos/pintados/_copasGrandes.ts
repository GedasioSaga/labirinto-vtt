/**
 * A COPA GRANDE (não é carimbo): a árvore velha e larga vista do alto, uma massa só de seis a oito lóbulos emendados. É o
 * esqueleto das duas peças da família, a verde e a nevada: a mesma árvore em duas estações.
 *
 * São três andares de folhas: as do fundo, que sobram na beira de baixo; a massa, em tom médio; e as manchas de sol, no
 * lado de cada lóbulo que olha para a luz. No miolo, um rasgo fundo com um galho em forquilha. Aqui se decide ONDE cada
 * folha cai e quanta luz pega. A cor é de cada peça, a ordem das camadas mora em `_copasGrandesPintor.ts` e a pintura da
 * folha, em `_copasGrandesTela.ts`.
 */
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido } from '../../texturas/meioTermo/moveis/motor'
import { passoSuave } from '../../texturas/ruido'
import { ramo, trechosDoRamo, type Ramo, type Trecho } from './_copasAbertasGalhos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA, type Folha } from './_folha'

// ---------- os planos: árvores escritas à mão ----------

/** 0 = o lóbulo mais baixo, 2 = o mais alto. */
type Andar = 0 | 1 | 2

/** O centro e o raio, em frações do raio da copa, e o andar. */
type LobuloDoPlano = readonly [x: number, y: number, raio: number, andar: Andar]

/** Um rasgo da massa: a linha do meio, a meia largura e o lado em que o galho que o atravessa se divide. */
interface RasgoDoPlano {
  readonly meio: readonly [Ponto, Ponto, Ponto]
  readonly largo: number
  readonly forquilha: -1 | 1
}

export interface Plano {
  readonly lobulos: readonly LobuloDoPlano[]
  readonly rasgos?: readonly RasgoDoPlano[]
  /** O tronco que o vão deixa ver e aonde vai cada galho mestre. */
  readonly tronco?: { readonly em: Ponto; readonly galhos: readonly Ponto[] }
  /** A sombra da copa no chão do vão: centro, raio e quanto dela é beira macia (de 0 a 1). */
  readonly vao?: { readonly em: Ponto; readonly raio: number; readonly suave: number }
}

// ---------- a árvore no mapa ----------

export interface Lobulo {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly andar: Andar
}

export interface Rasgo {
  readonly pontos: readonly Ponto[]
  readonly largo: number
  /** O lado da forquilha: 1 ou -1. */
  readonly lado: number
}

export interface FolhaPosta {
  readonly folha: Folha
  /** O meio dela. */
  readonly x: number
  readonly y: number
  /** O degrau na escada de tons: 0 é o vinco entre as folhas, 6 a que pega sol em cheio. */
  readonly tom: number
  /** Está numa mancha de sol. */
  readonly noSol: boolean
  /** Está na beira do lóbulo: é ela que faz a sombra larga dele nos de baixo. */
  readonly naBeira: boolean
  readonly semente: number
}

export interface Arvore {
  readonly raio: number
  /** Do mais baixo para o mais alto. */
  readonly lobulos: readonly Lobulo[]
  /** As folhas do andar do fundo: as que ficam embaixo dos galhos e as que caem por cima deles. */
  readonly sobOsGalhos: readonly FolhaPosta[]
  readonly doFundo: readonly FolhaPosta[]
  /** As folhas da massa, por lóbulo, cada lista de baixo para cima. */
  readonly daMassa: readonly (readonly FolhaPosta[])[]
  readonly galhos: readonly Trecho[]
  readonly tronco: Ponto
  readonly rasgos: readonly Rasgo[]
  readonly vao: { readonly em: Ponto; readonly raio: number; readonly suave: number } | undefined
}

/** O que cada folha pergunta à árvore antes de cair. */
interface Terreno {
  readonly semente: number
  readonly raio: number
  /** O tamanho dela diante da copa em que as medidas abaixo foram tomadas. */
  readonly porte: number
  readonly lobulos: readonly Lobulo[]
  readonly rasgos: readonly Rasgo[]
}

/** O raio da copa em que as medidas abaixo foram tomadas (px): a de 5,5 casas. */
const RAIO_DAS_MEDIDAS = 154

// ---------- o rasgo ----------

/** O rasgo mais perto: quantos px faltam até a beira dele (negativo = dentro) e para que lado ele fica. */
interface Beira {
  readonly longe: number
  readonly rumo: number
}
const SEM_RASGO: Beira = { longe: 999, rumo: 0 }

/** Largo no meio e fino nas pontas: a meia largura do rasgo, em fração da maior, a `t` (0 a 1) do comprimento dele. */
function larguraDoRasgo(t: number): number {
  return 0.3 + 0.7 * Math.sin(Math.PI * t)
}

function beiraDoRasgo(rasgos: readonly Rasgo[], x: number, y: number): Beira {
  let melhor = SEM_RASGO
  for (const { pontos, largo } of rasgos) {
    for (let i = 1; i < pontos.length; i += 1) {
      const [ax, ay] = pontos[i - 1]
      const dx = pontos[i][0] - ax
      const dy = pontos[i][1] - ay
      const h = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
      const px = ax + dx * h - x
      const py = ay + dy * h - y
      const longe = Math.hypot(px, py) - largo * larguraDoRasgo((i - 1 + h) / (pontos.length - 1)) + ruido(x * 0.11, y * 0.11) * 5
      if (longe < melhor.longe) melhor = { longe, rumo: Math.atan2(py, px) }
    }
  }
  return melhor
}

/** O ponto da linha do meio do rasgo a `t` (0 a 1) do comprimento dela. */
function noMeioDoRasgo({ pontos }: Rasgo, t: number): Ponto {
  const trechos = pontos.length - 1
  const i = Math.min(trechos - 1, Math.floor(t * trechos))
  const h = t * trechos - i
  return [pontos[i][0] + (pontos[i + 1][0] - pontos[i][0]) * h, pontos[i][1] + (pontos[i + 1][1] - pontos[i][1]) * h]
}

// ---------- a folha solta ----------

/** Um acaso de 0 a 1 para cada par (peça, pergunta): sempre o mesmo. */
type Sorte = (i: number, k: number) => number

/** O comprimento da folha e a largura dela, em fração do comprimento. */
const COMPRIMENTO = 19.5
const LARGURA = 0.62

/** Uma folha com o meio em (x, y). */
function folhaEm(x: number, y: number, rumo: number, comprimento: number, sorte: (k: number) => number): Folha {
  return {
    x: x - Math.cos(rumo) * comprimento * 0.5,
    y: y - Math.sin(rumo) * comprimento * 0.5,
    rumo,
    comprimento,
    largura: comprimento * (LARGURA - 0.07 + 0.14 * sorte(8)),
    curva: (sorte(9) - 0.5) * 0.36,
    bojo: 0.18,
    cheia: 0.3,
  }
}

/** O ponto da folha a `t` (0 = o pé, 1 = a ponta) do comprimento. */
function naFolha(f: Folha, t: number): Ponto {
  return [f.x + Math.cos(f.rumo) * f.comprimento * t, f.y + Math.sin(f.rumo) * f.comprimento * t]
}

/** A folha puxada para trás, pelo rumo dela, o tanto que a ponta passou do lugar. */
function recuada(folha: Folha, passa: number): Folha {
  return passa <= 0 ? folha : { ...folha, x: folha.x - Math.cos(folha.rumo) * passa, y: folha.y - Math.sin(folha.rumo) * passa }
}

/** Quanto a ponta da folha entra no rasgo (px): mais, e ela o tapa. */
const ENTRA_NO_RASGO = 5

function foraDoRasgo({ rasgos, porte }: Terreno, folha: Folha): Folha {
  const [x, y] = naFolha(folha, 1)
  return recuada(folha, -beiraDoRasgo(rasgos, x, y).longe - ENTRA_NO_RASGO * porte)
}

/** A ponta mais comprida encosta no raio da copa, nunca passa dele. */
function dentroDaCopa({ raio }: Terreno, folha: Folha): Folha {
  const [x, y] = naFolha(folha, 1)
  return recuada(folha, Math.hypot(x, y) - raio + 3)
}

function aVolta(angulo: number): number {
  return angulo - Math.round(angulo / VOLTA) * VOLTA
}

// ---------- o lóbulo ----------

/** Quanto o rumo (x, y) olha para a luz. */
function paraALuz(x: number, y: number): number {
  return x * LUZ_X + y * LUZ_Y
}

/** A que distância do centro do lóbulo o ponto está, em raios dele. */
function noLobulo(l: Lobulo, x: number, y: number): number {
  return Math.hypot(x - l.x, y - l.y) / l.raio
}

/** De 0 a 1, quanto o ponto está na sombra de um lóbulo mais alto: colado nele, do lado de lá da luz. */
function sombraDe(l: Lobulo, x: number, y: number): number {
  const longe = Math.hypot(x - l.x, y - l.y) || 1
  return passoSuave(1.24, 0.88, longe / l.raio) * passoSuave(-0.15, 0.6, -paraALuz(x - l.x, y - l.y) / longe)
}

/** O acaso das folhas da massa de um lóbulo, e as três ondas da beira dele, que a massa e o fundo seguem juntos. */
function sorteDoLobulo(semente: number, numero: number): { sorte: Sorte; ondas: readonly number[] } {
  const sorte = sorteioDaPeca(semente, 9100 + numero * 41)
  return { sorte, ondas: [sorte(1, 1) * VOLTA, sorte(2, 1) * VOLTA, sorte(3, 1) * VOLTA] }
}

/** Quanto a beira do lóbulo entra ou sai do círculo naquele ângulo. */
function torto(ondas: readonly number[], a: number): number {
  return 1 + 0.09 * Math.sin(2 * a + ondas[0]) + 0.07 * Math.sin(3 * a + ondas[1]) + 0.05 * Math.sin(5 * a + ondas[2])
}

// ---------- a massa ----------

/** Quanto chão cada folha da massa cobre (px²): menos, e os vãos somem; mais, e o fundo aparece. */
const CHAO_DA_FOLHA = 96
/** O ângulo que espalha folhas sem formar roda nem fila. */
const ANGULO_DE_OURO = 2.39996
/** A folha bem dentro de um lóbulo que vai por cima (fração do raio dele) não entra. */
const ESCONDIDA = 0.74
/** A luz a partir da qual a folha entra na mancha de sol. */
const SOL = 0.34
/** O tamanho das ondas do vento e das manchas largas de tom: quanto anda o ruído por px. */
const PASSO_DO_VENTO = 0.026
const PASSO_DA_MANCHA = 0.017
const LUZ_DO_ANDAR = [-0.14, 0, 0.12] as const
/** Quanta luz a folha perde na sombra de um lóbulo mais alto: sem isto o lado escuro da copa virava um tapete. */
const NA_SOMBRA = 1.05

/** As folhas de um lóbulo, de baixo para cima. */
function folhasDaMassa(t: Terreno, l: Lobulo, numero: number): FolhaPosta[] {
  const { semente, raio, porte, rasgos } = t
  const { sorte, ondas } = sorteDoLobulo(semente, numero)
  const porCima = t.lobulos.slice(numero + 1)
  const onda = (x: number, y: number, passo: number, dx: number, dy: number): number => ruido(x * (passo / porte) + dx, y * (passo / porte) + dy) * 2
  const n = Math.round((Math.PI * l.raio * l.raio) / (CHAO_DA_FOLHA * porte * porte))
  const postas: { alto: number; posta: FolhaPosta }[] = []
  for (let i = 0; i < n; i += 1) {
    const q = Math.sqrt((i + 0.5) / n)
    const a = i * ANGULO_DE_OURO + ondas[0] + (sorte(i, 3) - 0.5) * 0.6
    const longe = l.raio * torto(ondas, a) * q * 0.96
    const x = l.x + Math.cos(a) * longe
    const y = l.y + Math.sin(a) * longe
    if (porCima.some((outro) => noLobulo(outro, x, y) < ESCONDIDA)) continue
    const beira = beiraDoRasgo(rasgos, x, y)
    if (beira.longe < 0) continue

    // A folha cai para fora do lóbulo, mas as vizinhas viram juntas para um lado: só para fora, ele lia como dália.
    const solta = sorte(i, 4) - 0.5
    let rumo = a + (onda(x, y, PASSO_DO_VENTO, semente * 5.3, 130) * 1.9 + solta * 1.7) * (1 - 0.6 * q * q)
    // A da beira do rasgo se debruça nele.
    const debruca = Math.min(1, Math.max(0, 1 - beira.longe / (14 * porte)) * 1.7)
    rumo += aVolta(beira.rumo + solta * 1.1 - rumo) * debruca

    const virada = paraALuz(Math.cos(a), Math.sin(a)) * q
    const mancha = onda(x, y, PASSO_DA_MANCHA, semente * 9.7 + 40, 70)
    const naSombra = Math.max(0, ...porCima.map((outro) => sombraDe(outro, x, y)))
    const luz = 0.66 * virada + (0.4 * paraALuz(x, y)) / raio + 0.45 * mancha + LUZ_DO_ANDAR[l.andar] + (sorte(i, 6) - 0.5) * 0.18 - NA_SOMBRA * naSombra
    const noSol = luz > SOL && beira.longe > 5 * porte
    const tom = 2.7 + 1.75 * Math.max(-1, luz) + 1.3 * passoSuave(SOL - 0.16, SOL + 0.4, luz) + (sorte(i, 10) - 0.5) * 0.5

    const comprimento = COMPRIMENTO * porte * (0.8 + 0.42 * sorte(i, 7)) * (noSol ? 1.06 : 1)
    const folha = foraDoRasgo(t, folhaEm(x, y, rumo, comprimento, (k) => sorte(i, k)))
    const [fx, fy] = naFolha(folha, 0.5)
    postas.push({
      alto: 0.42 * (1 - q * q) + 0.35 * virada + 0.7 * sorte(i, 5) + (noSol ? 0.3 : 0),
      posta: { folha, x: fx, y: fy, tom, noSol, naBeira: q > 0.84 || debruca > 0.6, semente: numero * 200 + i },
    })
  }
  return postas.sort((p, r) => p.alto - r.alto).map(({ posta }) => posta)
}

// ---------- o fundo ----------

/** Quanto anda, de um ramo do fundo ao outro, na beira (px). */
const ENTRE_OS_DO_FUNDO = 13
/** Quanto o andar do fundo escorrega para longe da luz (px). */
const ESCORREGA = 5
/** As folhas de um ramo, da mais baixa para a mais alta: o quanto cada uma abre do rumo dele (radianos) e o tamanho. */
const LEQUE = [[1.25, 0.8], [-1.2, 0.8], [0.62, 0.94], [-0.6, 0.94], [0, 1.06]] as const
/** A chance de faltar uma das duas de baixo: o ramo inteiro igual nos dois lados lia como estampa. */
const FALTA = 0.42

/** Um ramo: de três a cinco folhas em leque, do mesmo pé. */
function folhasDoRamo(x: number, y: number, rumo: number, porte: number, numero: number, sorte: Sorte): Folha[] {
  return LEQUE.flatMap(([abre, tamanho], k): Folha[] => {
    if (k < 2 && sorte(numero + k, 31) < FALTA) return []
    const para = rumo + abre + (sorte(numero + k, 32) - 0.5) * 0.4
    const comprimento = COMPRIMENTO * porte * tamanho * (0.92 + 0.16 * sorte(numero + k, 33))
    const adiante = comprimento * (0.36 + 0.1 * sorte(numero + k, 34))
    return [folhaEm(x + Math.cos(para) * adiante, y + Math.sin(para) * adiante, para, comprimento, (n) => sorte(numero + k, n))]
  })
}

function postaNoFundo(t: Terreno, solta: Folha, tom: number, semente: number): FolhaPosta {
  const folha = dentroDaCopa(t, solta)
  const [x, y] = naFolha(folha, 0.5)
  return { folha, x, y, tom, noSol: false, naBeira: false, semente }
}

/** Os ramos que sobram em volta de um lóbulo, mais compridos embaixo e à direita. */
function folhasDaBeira(t: Terreno, l: Lobulo, numero: number): FolhaPosta[] {
  const { porte, lobulos, rasgos } = t
  const sorte = sorteioDaPeca(t.semente, 9900 + numero * 43)
  const { ondas } = sorteDoLobulo(t.semente, numero)
  const n = Math.round((VOLTA * l.raio) / (ENTRE_OS_DO_FUNDO * porte))
  return Array.from({ length: n }, (_, i): FolhaPosta[] => {
    const a = ((i + (sorte(i, 1) - 0.5) * 0.7) / n) * VOLTA
    const longe = l.raio * torto(ondas, a) * 0.95 + porte * (3 * sorte(i, 2) - 2.5 * paraALuz(Math.cos(a), Math.sin(a)) - 3)
    const x = l.x + Math.cos(a) * longe - LUZ_X * ESCORREGA * porte
    const y = l.y + Math.sin(a) * longe - LUZ_Y * ESCORREGA * porte
    if (lobulos.some((outro) => outro !== l && noLobulo(outro, x, y) < 0.8) || beiraDoRasgo(rasgos, x, y).longe < 6 * porte) return []
    const doRamo = 5000 + numero * 200 + i * 6
    const ramoSolto = folhasDoRamo(x, y, a + (sorte(i, 4) - 0.5) * 0.9, porte * (0.98 + 0.26 * sorte(i, 3)), doRamo, sorte)
    return ramoSolto.map((solta, k) => postaNoFundo(t, solta, 0.8 * sorte(i, 5) + 0.3 * sorte(i, 20 + k), doRamo + k))
  }).flat()
}

/** As folhas do rasgo: umas poucas fundas, no escuro atrás do galho, e outras miúdas debruçadas da beira por cima dele. */
function folhasDoRasgo(t: Terreno, rasgo: Rasgo, numero: number): { sob: FolhaPosta[]; porCima: FolhaPosta[] } {
  const { largo } = rasgo
  const sorte = sorteioDaPeca(t.semente, 10700 + numero * 47)
  const solta = (x: number, y: number, rumo: number, tamanho: number, i: number): Folha => folhaEm(x, y, rumo, COMPRIMENTO * t.porte * tamanho, (k) => sorte(i, k))
  const sob = Array.from({ length: 9 }, (_, i) => {
    const [x, y] = noMeioDoRasgo(rasgo, sorte(i, 1))
    const numeroDela = 900 + numero * 40 + i
    return postaNoFundo(t, solta(x + (sorte(i, 2) - 0.5) * largo * 2, y + (sorte(i, 3) - 0.5) * largo * 2, sorte(i, 4) * VOLTA, 0.78, numeroDela), -0.4 + 0.7 * sorte(i, 5), 5000 + numeroDela)
  })
  const porCima = Array.from({ length: 10 }, (_, i) => {
    const onde = (i + 0.7 * sorte(i, 11)) / 10
    const [x, y] = noMeioDoRasgo(rasgo, onde)
    const [xa, ya] = noMeioDoRasgo(rasgo, Math.max(0, onde - 0.05))
    const [xx, yy] = noMeioDoRasgo(rasgo, Math.min(1, onde + 0.05))
    const fora = Math.atan2(yy - ya, xx - xa) + ((i % 2 === 0 ? 1 : -1) * Math.PI) / 2
    const longe = largo * larguraDoRasgo(onde) * 1.12
    const numeroDela = 1200 + numero * 40 + i
    return postaNoFundo(t, solta(x + Math.cos(fora) * longe, y + Math.sin(fora) * longe, fora + Math.PI + (sorte(i, 12) - 0.5) * 1.5, 0.76 + 0.16 * sorte(i, 13), numeroDela), 0.5 + 0.8 * sorte(i, 14), 5000 + numeroDela)
  })
  return { sob, porCima }
}

// ---------- os galhos ----------

/** A meia grossura do tronco visto de cima (px na copa de 5,5 casas). */
const GROSSURA_DO_TRONCO = 13
/** A casca só muda de faixa perto do tronco; no rasgo ele não aparece, e o "tronco" fica longe. */
const SEM_TRONCO: Ponto = [1e4, 1e4]

/** O galho que atravessa o rasgo ao comprido e o que sai dele. O mestre acompanha a curva do rasgo: reto, ele sumia debaixo das folhas. */
function forquilhaNoRasgo({ pontos: [de, meio, ate], lado }: Rasgo, raio: number): Ramo[] {
  const dx = ate[0] - de[0]
  const dy = ate[1] - de[1]
  const sobra = 0.32
  const pe: Ponto = [de[0] - dx * sobra, de[1] - dy * sobra]
  const ponta: Ponto = [ate[0] + dx * sobra, ate[1] + dy * sobra]
  const cx = (1 + 2 * sobra) * dx
  const cy = (1 + 2 * sobra) * dy
  const arco = ((meio[0] - (de[0] + ate[0]) / 2) * -cy + (meio[1] - (de[1] + ate[1]) / 2) * cx) / (cx * cx + cy * cy)
  const mestre = ramo(pe, ponta, { raioNoPe: raio * 0.031, raioNaPonta: raio * 0.014, arco, volteio: 0.03 })
  const i = Math.round(mestre.pontos.length * 0.4)
  const [x, y] = mestre.pontos[i]
  const rumo = Math.atan2(mestre.pontos[i + 1][1] - y, mestre.pontos[i + 1][0] - x) + lado * 0.72
  const longe = raio * 0.3
  const solto = ramo([x, y], [x + Math.cos(rumo) * longe, y + Math.sin(rumo) * longe], { raioNoPe: raio * 0.018, raioNaPonta: raio * 0.009, arco: -lado * 0.1, volteio: 0.04 })
  return [mestre, solto]
}

/** Um dos galhos grossos que saem do tronco à vista. */
function galhoMestre({ semente, porte }: Terreno, tronco: Ponto, ate: Ponto, numero: number): Ramo {
  const sorte = sorteioDaPeca(semente, 11300 + numero * 53)
  const lado = numero % 2 === 0 ? 1 : -1
  return ramo(tronco, ate, { raioNoPe: porte * (8.5 + 1.5 * sorte(0, 1)), raioNaPonta: porte * 3.2, arco: lado * (0.07 + 0.07 * sorte(0, 2)), volteio: 0.05 })
}

// ---------- a árvore ----------

/** Põe o plano no mapa: espelha, gira, escala e espalha as folhas. `semente` escolhe o desenho. */
export function crescerArvore(plano: Plano, semente: number, giro: number, raio: number, espelho = false): Arvore {
  const porte = raio / RAIO_DAS_MEDIDAS
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const noMapa = ([x, y]: Ponto): Ponto => {
    const v = espelho ? -y : y
    return [(x * co - v * si) * raio, (x * si + v * co) * raio]
  }
  const lobulos = plano.lobulos
    .map(([px, py, r, andar]): Lobulo => {
      const [x, y] = noMapa([px, py])
      return { x, y, raio: r * raio, andar }
    })
    .sort((a, b) => a.andar - b.andar || paraALuz(a.x, a.y) - paraALuz(b.x, b.y))
  const rasgos = (plano.rasgos ?? []).map(({ meio, largo, forquilha }): Rasgo => ({ pontos: meio.map(noMapa), largo: largo * raio, lado: espelho ? -forquilha : forquilha }))
  const terreno: Terreno = { semente, raio, porte, lobulos, rasgos }

  const dosRasgos = rasgos.map((rasgo, i) => folhasDoRasgo(terreno, rasgo, i))
  const { tronco: aVista, vao } = plano
  const tronco = aVista === undefined ? SEM_TRONCO : noMapa(aVista.em)
  const ramos = [...rasgos.flatMap((rasgo) => forquilhaNoRasgo(rasgo, raio)), ...(aVista?.galhos ?? []).map((ate, i) => galhoMestre(terreno, tronco, noMapa(ate), i))]
  // O corpo do tronco é sempre o galho de número zero: a casca dos vizinhos se fecha nele.
  const corpo = aVista === undefined ? [] : trechosDoRamo({ pontos: [tronco, [tronco[0] + 0.01, tronco[1]]], raios: [GROSSURA_DO_TRONCO * porte, GROSSURA_DO_TRONCO * porte] }, 0)

  return {
    raio,
    lobulos,
    sobOsGalhos: dosRasgos.flatMap(({ sob }) => sob),
    doFundo: [...lobulos.flatMap((l, i) => folhasDaBeira(terreno, l, i)), ...dosRasgos.flatMap(({ porCima }) => porCima)],
    daMassa: lobulos.map((l, i) => folhasDaMassa(terreno, l, i)),
    galhos: [...corpo, ...ramos.flatMap((r, i) => trechosDoRamo(r, i + 1))],
    tronco,
    rasgos,
    vao: vao === undefined ? undefined : { em: noMapa(vao.em), raio: vao.raio * raio, suave: vao.suave },
  }
}

// ---------- as árvores escritas à mão ----------

/** As fechadas: uma massa com um rasgo só. Cada uma ainda sai espelhada, e dá as oito. */
export const FECHADAS: readonly Plano[] = [
  // Larga, de sete lóbulos em volta de um miolo alto.
  {
    lobulos: [[0.56, 0.14, 0.29, 0], [0.2, 0.5, 0.32, 1], [-0.36, 0.42, 0.31, 0], [-0.58, -0.04, 0.28, 1], [-0.32, -0.42, 0.33, 1], [0.22, -0.46, 0.34, 1], [0.56, -0.24, 0.24, 0], [0.02, -0.02, 0.36, 2]],
    rasgos: [{ meio: [[-0.36, 0.1], [-0.12, 0.25], [0.18, 0.27]], largo: 0.15, forquilha: 1 }],
  },
  // Comprida.
  {
    lobulos: [[0.58, -0.02, 0.28, 1], [0.34, 0.36, 0.28, 0], [-0.1, 0.42, 0.31, 1], [-0.52, 0.26, 0.27, 0], [-0.56, -0.18, 0.3, 1], [-0.16, -0.38, 0.34, 2], [0.32, -0.36, 0.28, 0], [0.12, 0.02, 0.32, 2]],
    rasgos: [{ meio: [[-0.42, -0.02], [-0.24, 0.12], [-0.04, 0.2]], largo: 0.15, forquilha: 1 }],
  },
  // Com uma baía de um lado.
  {
    lobulos: [[0.46, -0.4, 0.3, 1], [0.02, -0.34, 0.29, 0], [-0.44, -0.42, 0.28, 1], [-0.6, 0.02, 0.27, 0], [-0.32, 0.3, 0.34, 2], [0.1, 0.52, 0.32, 1], [0.5, 0.3, 0.32, 1], [0.3, -0.04, 0.3, 2]],
    rasgos: [{ meio: [[-0.28, -0.14], [-0.06, -0.02], [0.06, 0.2]], largo: 0.15, forquilha: -1 }],
  },
  // Cheia, de poucos lóbulos grandes.
  {
    lobulos: [[0.42, -0.34, 0.35, 1], [-0.22, -0.46, 0.35, 1], [-0.5, 0.06, 0.35, 0], [-0.14, 0.46, 0.36, 1], [0.44, 0.32, 0.33, 0], [-0.04, -0.02, 0.34, 2]],
    rasgos: [{ meio: [[0.1, -0.06], [0.24, 0.13], [0.2, 0.36]], largo: 0.15, forquilha: -1 }],
  },
]

/** Em rosca: um anel de lado cheio e lado magro, com o vão de casa e meia fora do centro. */
export const ROSCA: Plano = {
  lobulos: [[-0.5, -0.3, 0.29, 1], [-0.06, -0.57, 0.28, 2], [0.4, -0.46, 0.27, 1], [0.64, -0.06, 0.24, 0], [0.5, 0.38, 0.25, 1], [0.1, 0.58, 0.27, 0], [-0.36, 0.46, 0.3, 1], [-0.6, 0.08, 0.27, 2]],
  tronco: { em: [0.03, 0.06], galhos: [[-0.44, -0.26], [0.04, -0.5], [0.52, -0.2], [0.36, 0.42], [-0.3, 0.4]] },
  vao: { em: [0.05, 0.02], raio: 0.5, suave: 0.3 },
}

/** Em ferradura: aberta para um lado, com as duas pontas mais finas. */
export const FERRADURA: Plano = {
  lobulos: [[0.46, 0.56, 0.2, 0], [0.12, 0.58, 0.27, 1], [-0.3, 0.48, 0.31, 0], [-0.56, 0.1, 0.31, 1], [-0.46, -0.34, 0.31, 2], [-0.04, -0.56, 0.3, 1], [0.36, -0.5, 0.26, 0], [0.62, -0.3, 0.17, 1]],
  tronco: { em: [-0.04, 0.03], galhos: [[-0.44, 0.1], [-0.28, -0.32], [0.16, -0.44], [0.16, 0.46], [-0.24, 0.38]] },
  vao: { em: [-0.12, 0.02], raio: 0.42, suave: 0.9 },
}

/** Em dois braços: um cotovelo com um braço comprido e um curto. O tronco aparece no canto de dentro: sem ele a copa lia como sebe. */
export const DOIS_BRACOS: Plano = {
  lobulos: [[-0.46, 0.4, 0.33, 1], [0, 0.46, 0.3, 2], [0.36, 0.42, 0.27, 1], [0.64, 0.34, 0.21, 0], [-0.5, -0.02, 0.29, 2], [-0.36, -0.38, 0.28, 1], [-0.2, -0.66, 0.2, 0]],
  tronco: { em: [0.03, -0.04], galhos: [[0.42, 0.34], [-0.3, -0.42], [-0.4, 0.3]] },
  vao: { em: [-0.04, 0.01], raio: 0.34, suave: 0.9 },
}

/** Em três lóbulos: um trevo de reentrâncias fundas. */
export const TRES_LOBULOS: Plano = {
  lobulos: [[0.02, -0.5, 0.35, 1], [-0.24, -0.34, 0.2, 0], [0.45, 0.26, 0.36, 1], [0.62, 0, 0.2, 0], [-0.46, 0.28, 0.35, 2], [-0.2, 0.5, 0.21, 0], [0, 0.02, 0.25, 1]],
  rasgos: [{ meio: [[-0.08, -0.16], [0.06, 0.02], [0.05, 0.22]], largo: 0.15, forquilha: -1 }],
}
