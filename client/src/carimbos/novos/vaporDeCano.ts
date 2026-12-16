import { type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { fundir, LUZ_X, LUZ_Y, ondular, sorteio, type Grade } from './_beiraMole'
import { macio, naRampa, pintarForca, pintarLuz } from './_nuvemEmTons'

/**
 * Vapor de cano: o jato que escapa de uma junta frouxa. Sai de um PONTO, com
 * largura quase zero, e abre CONTÍNUO num cone de uns 25 graus (quarta crítica de
 * 16/12: o cabo estreito que estrangulava antes de uma cabeça redonda lia como
 * casquinha de sorvete): a largura cresce por igual da junta até o fim, sem
 * pescoço. Na boca, três ROLINHOS separados, desiguais, abertos para fora do
 * jato, cada um com a meia-volta clara por cima (o vapor que se enrola) e o miolo
 * um tom mais escuro. O alfa cai de 0,5 na junta até zero na ponta dos rolinhos.
 *
 * Branco-rosado, translúcido: tapa metade do piso no eixo da junta e cai a zero
 * na beira e na ponta, sem linha (o fio escuro em volta lia como uma lesma, crítica
 * de 15/12). Fica na camada do chão, sem sombra: o cano (objeto) passa por cima
 * da junta, e a ficha do jogador continua legível por cima do vapor.
 *
 * O giro é para onde o jato vai: 0 para a direita, 90 para baixo. O jato fica
 * no meio do quadro, então a junta muda de lugar com o giro: ela fica `ATRAS`
 * unidades antes do meio do quadro, contra o rumo do giro.
 */

/** Do fundo da dobra à crista: o rosado do céu na sombra, o branco do vapor na luz. */
const SOMBRA: Rgb = [128, 108, 132]
const MEIO_TOM: Rgb = [178, 158, 178]
const VAPOR: Rgb = [209, 189, 205]
const CLARO: Rgb = [224, 212, 222]

const RAMPA: readonly (readonly [onde: number, cor: Rgb])[] = [
  [0, SOMBRA],
  [0.4, MEIO_TOM],
  [0.72, VAPOR],
  [1, CLARO],
]
/**
 * Abaixo de LUZ_DE fica a cor de FUNDO, já posta com a força: o vapor quase nunca é mais escuro que isso,
 * e os tons que cobririam o jato inteiro um por cima do outro seriam pintura jogada fora.
 */
const LUZ_DE = 0.24
const FUNDO: Rgb = naRampa(RAMPA, 0.26)
const TONS = 10

/** O quanto o vapor tapa o piso, no mais cheio (na junta). */
const FORCA = 0.5
/** Degraus finos: com o vapor rareando devagar, degraus largos desenhavam anéis em volta dos rolinhos. */
const QUANTOS_DEGRAUS = 14
const DEGRAUS = Array.from({ length: QUANTOS_DEGRAUS }, (_, k): readonly [number, number] => [(k + 0.5) / QUANTOS_DEGRAUS, (FORCA * (k + 1)) / QUANTOS_DEGRAUS])

/** O meio do quadro, onde fica o meio do jato; da junta até ele; o comprimento do cone. */
const MEIO = { x: 0, y: -0.45 } as const
const ATRAS = 0.6
const CONE = 0.86
/**
 * O raio do cone na junta (quase zero) e o quanto ele abre até o fim: 0,19 de raio a 0,86 de comprimento são os
 * ~25 graus de abertura, com o meio na metade da largura do fim.
 */
const BOCA = 0.006
const ABRE = 0.19
/** Reto: o cone abre por igual, da junta até o fim (abaixo de 1 ele abria logo e seguia de lados retos, uma lança). */
const ABERTURA = 1
/** O tremor da beira do cone, em fração do raio: pouco, para ele não estrangular em lugar nenhum. */
const TREMOR = 0.1
/** O alfa ao longo do jato: cheio na junta, caindo devagar no cone e chegando a zero na ponta dos rolinhos. */
const CAI = 5
/** O quanto dois volumes vizinhos se fundem. */
const LIGA = 0.06
/**
 * Os rolinhos: `quantos`, espalhados pela metade de fora do cone (a partir de `de` do comprimento dele) e um pouco
 * além, em lados alternados, saindo pela beira (`fora`, em fração do raio do cone ali) e crescendo para a ponta.
 * Raio de `raio` (unidades) e crista `alto` vezes o raio, acima do cone (senão somem dentro dele). Com 2,4 casas de
 * quadro (1 unidade = 1,6 casa), cada um tem de 0,2 a 0,45 casa de largura. Nunca uma fileira de calombos iguais na
 * ponta de um corpo comprido: isso parecia uma luva, ou os dedos de uma pegada.
 */
const LEQUE = { raio: [0.08, 0.11] as const, alto: 1 } as const
/**
 * Os três rolinhos da boca (quarta crítica de 16/12: os de antes se fundiam num bolo só, de beira lisa e sem giro):
 * separados, cada um de um terço a metade da largura do fim do cone, saindo pela beira dele para fora do jato. Onde
 * cada um fica, no rumo do jato (em comprimentos do cone) e de lado (em raios do cone ali): um de cada lado, o de
 * trás um pouco antes, e o terceiro adiante da ponta.
 */
const BOCA_DOS_ROLINHOS: readonly (readonly [ao: number, lado: number])[] = [
  [0.96, 0.75],
  [1.03, 0.8],
  [1.07, 0.1],
]
/** Os tamanhos dos rolinhos, do menor ao maior, repartidos em ordem sorteada: nunca dois iguais. */
const TAMANHOS = [0, 0.55, 1] as const
/** A meia-volta clara (em raios do rolinho, de onde a onde) e o quanto ela clareia; o quanto o miolo escurece. */
const MEIA_VOLTA = { de: 0.42, cheia: 0.66, ate: 0.95, luz: 0.42 } as const
const MIOLO_ESCURO = 0.16
/** Nada passa desta distância do meio do quadro. */
const ALCANCE = 0.72

/** A grade em que o volume é lido: o quadro inteiro. */
const X0 = -0.75
const Y0 = -1.2
const PASSO = 0.02
const COLUNAS = 76
const LINHAS = 76

/** Um rolinho: o centro (no rumo do jato e de lado) e o raio. */
interface Rolinho {
  readonly ao: number
  readonly lado: number
  readonly r: number
}

interface Jato {
  readonly jx: number
  readonly jy: number
  readonly c: number
  readonly s: number
  /** O quanto o cone entorta para um lado até a ponta. */
  readonly curva: number
  readonly rolinhos: readonly Rolinho[]
  /** Até onde vai o vapor, no rumo do jato: a ponta do rolinho mais adiante (onde o alfa chega a zero). */
  readonly fim: number
}

function montarJato(giro: number, semente: number): Jato {
  const solto = (i: number, quanto: number): number => (sorteio(semente, i) - 0.5) * quanto
  const curva = solto(1, 0.1)
  const ordem = [0, 1, 2].sort((a, b) => sorteio(semente, 30 + a) - sorteio(semente, 30 + b))
  // O primeiro lado é sorteado; os dois de lado ficam um de cada lado.
  const primeiro = sorteio(semente, 2) < 0.5 ? -1 : 1
  const rolinhos: Rolinho[] = BOCA_DOS_ROLINHOS.map(([onde, deLado], k): Rolinho => {
    const ao = CONE * (onde + solto(20 + k, 0.06))
    const t = Math.min(1, ao / CONE)
    const doCone = BOCA + ABRE * t ** ABERTURA
    const lado = k === 2 ? (sorteio(semente, 3) < 0.5 ? -1 : 1) : k === 0 ? primeiro : -primeiro
    return {
      ao,
      lado: curva * t * t + lado * (deLado + solto(40 + k, 0.2)) * doCone,
      r: LEQUE.raio[0] + (LEQUE.raio[1] - LEQUE.raio[0]) * TAMANHOS[ordem[k]],
    }
  })
  const fim = Math.max(...rolinhos.map((r) => r.ao + r.r))
  return { jx: MEIO.x - Math.cos(giro) * ATRAS, jy: MEIO.y - Math.sin(giro) * ATRAS, c: Math.cos(giro), s: Math.sin(giro), curva, rolinhos, fim }
}

/** A força ao longo do jato: 1 na junta, caindo devagar pelo cone e chegando a zero na ponta dos rolinhos. */
function forcaNoRumo(j: Jato, ao: number): number {
  return 1 - Math.min(1, Math.max(0, ao / j.fim)) ** CAI
}

/** A altura do cone em (ao, lado): o raio dele ali menos a distância até o eixo. */
function alturaDoCone(j: Jato, ao: number, lado: number, semente: number): number {
  const t = Math.min(1, Math.max(0, ao / CONE))
  const eixo = j.curva * t * t + ondular(t * 4, 2.5, semente + 22) * 0.03 * t
  const raio = BOCA + ABRE * t ** ABERTURA * (1 + TREMOR * ondular(t * 6, 1.5, semente + 21))
  return raio - Math.hypot(ao - t * CONE, lado - eixo)
}

/** A força (o quanto tapa) e a luz em cada ponto da grade. */
function lerCampos(j: Jato, semente: number): { readonly forca: Grade; readonly luz: Grade } {
  const total = COLUNAS * LINHAS
  const alto = new Float32Array(total)
  const dobra = new Float32Array(total)
  const rumo = new Float32Array(total)
  const doRolinho = new Float32Array(total)
  const voltaClara = new Float32Array(total)
  const mioloEscuro = new Float32Array(total)
  for (let n = 0; n < total; n += 1) {
    const x = X0 + (n % COLUNAS) * PASSO
    const y = Y0 + Math.floor(n / COLUNAS) * PASSO
    const dx = x - j.jx
    const dy = y - j.jy
    const aoReto = dx * j.c + dy * j.s
    const ladoReto = dy * j.c - dx * j.s
    rumo[n] = aoReto
    // Longe do jato não há vapor nem conta a fazer (a folga cobre a beira mole e o tremor).
    if (aoReto < -0.15 || aoReto > CONE + 0.5 || Math.abs(ladoReto) > 0.68) {
      alto[n] = -1
      continue
    }
    // O vapor treme: a beira é empurrada por um sopro miúdo.
    const ao = aoReto + ondular(x * 9, y * 9, semente + 31) * 0.012
    const lado = ladoReto + ondular(x * 9 + 5, y * 9, semente + 32) * 0.012
    const cone = alturaDoCone(j, ao, lado, semente)
    let h = cone
    let primeira = cone
    let segunda = -1
    let rolinho = -1
    for (const r of j.rolinhos) {
      const da = ao - r.ao
      const dl = lado - r.lado
      const a = LEQUE.alto * (r.r - (da * da + dl * dl) / r.r)
      if (a > h - LIGA) h = -fundir(-h, -a, LIGA)
      if (a > primeira) [primeira, segunda] = [a, primeira]
      else if (a > segunda) segunda = a
      if (a <= rolinho) continue
      rolinho = a
      // O rolinho de cima manda no tom: a meia-volta clara do lado da luz (no rumo da tela, cima à esquerda) e o
      // miolo um tom abaixo; é o que faz cada um ler como vapor que se enrola, e não como bola chapada.
      const d = Math.hypot(da, dl) / r.r
      const sx = da * j.c - dl * j.s
      const sy = da * j.s + dl * j.c
      const paraALuz = -(sx * LUZ_X + sy * LUZ_Y) / (Math.hypot(sx, sy) || 1)
      voltaClara[n] = macio(MEIA_VOLTA.de, MEIA_VOLTA.cheia, d) * macio(1, MEIA_VOLTA.ate, d) * macio(-0.15, 0.55, paraALuz)
      mioloEscuro[n] = macio(0.5, 0.1, d)
    }
    alto[n] = h
    // A dobra entre dois volumes: onde o segundo quase alcança o primeiro.
    dobra[n] = macio(0.035, 0, primeira - segunda) * macio(-0.03, 0.01, segunda)
    // O quanto o ponto está dentro de um rolinho: cheio do miolo até perto da beira, que é mole.
    doRolinho[n] = macio(-0.03, 0.04, rolinho)
  }
  const forca = new Float32Array(total)
  const luz = new Float32Array(total).fill(-1)
  for (let jj = 1; jj + 1 < LINHAS; jj += 1) {
    for (let i = 1; i + 1 < COLUNAS; i += 1) {
      const n = jj * COLUNAS + i
      const x = X0 + i * PASSO
      const y = Y0 + jj * PASSO
      const h = alto[n]
      // Sem beira dura: o cone é cheio na largura toda e só a faixa de fora (um terço do raio) rareia até zero, para
      // a largura que se vê crescer por igual da junta até o fim, sem pescoço.
      const t = Math.min(1, Math.max(0, rumo[n] / CONE))
      const raio = BOCA + ABRE * t ** ABERTURA
      const cobre = macio(-0.025, 0.015 + raio * 0.3, h)
      if (cobre <= 0 && doRolinho[n] <= 0) continue
      // Alfa 0,5 na junta caindo até zero na ponta dos rolinhos (a força cheia da folha é 0,5).
      const perto = macio(ALCANCE + 0.02, ALCANCE - 0.06, Math.hypot(x - MEIO.x, y - MEIO.y))
      const f = Math.max(cobre, doRolinho[n]) * forcaNoRumo(j, rumo[n]) * perto
      forca[n] = f + ondular(x * 29 + y * 7, y * 31, semente + 33) * 0.25 * f * (1 - f)
      const gx = (alto[n + 1] - alto[n - 1]) / (2 * PASSO)
      const gy = (alto[n + COLUNAS] - alto[n - COLUNAS]) / (2 * PASSO)
      const sobe = gx * LUZ_X + gy * LUZ_Y
      const inclina = Math.sqrt(gx * gx + gy * gy)
      const aceso = macio(-0.6, 1, (sobe * 0.7 + 0.5) / Math.sqrt(inclina * inclina + 1))
      // O fio de vapor com pressão, perto da junta, é o mais claro.
      const pressao = macio(0.3, 0, rumo[n]) * macio(-0.02, 0.02, h) * 0.07
      // O rolinho: a meia-volta clara por cima e o miolo um tom abaixo; a dobra separa um volume do outro.
      const enrola = voltaClara[n] * MEIA_VOLTA.luz - mioloEscuro[n] * MIOLO_ESCURO
      luz[n] = (0.34 - LUZ_DE + aceso * 0.18 + doRolinho[n] * (0.06 + enrola) + pressao - dobra[n] * 0.08 + ondular(x * 15 + y * 8, y * 21, semente + 34) * 0.03) / (1 - LUZ_DE)
    }
  }
  estenderALuz(luz)
  const grade = { x0: X0, y0: Y0, passo: PASSO, colunas: COLUNAS, linhas: LINHAS }
  return { forca: { ...grade, valores: forca }, luz: { ...grade, valores: luz } }
}

/**
 * Leva a luz da beira dois pontos para fora: sem isso, entre o último ponto aceso e o primeiro apagado a luz caía para
 * o tom de fundo, e o jato ganhava um aro escuro (a lesma da crítica de 15/12).
 */
function estenderALuz(luz: Float32Array): void {
  for (let vez = 0; vez < 2; vez += 1) {
    const antes = luz.slice()
    for (let jj = 1; jj + 1 < LINHAS; jj += 1) {
      for (let i = 1; i + 1 < COLUNAS; i += 1) {
        const n = jj * COLUNAS + i
        if (antes[n] >= 0) continue
        let soma = 0
        let quantos = 0
        for (const v of [antes[n - 1], antes[n + 1], antes[n - COLUNAS], antes[n + COLUNAS]]) {
          if (v < 0) continue
          soma += v
          quantos += 1
        }
        if (quantos > 0) luz[n] = soma / quantos
      }
    }
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const { forca, luz } = lerCampos(montarJato(giro, semente), semente)
  pintarForca(g, forca, FUNDO, DEGRAUS)
  pintarLuz(g, luz, TONS, (t) => naRampa(RAMPA, LUZ_DE + (1 - LUZ_DE) * t))
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'vapor-de-cano',
  nome: 'Vapor de cano',
  tamanho: 26,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [FUNDO, MEIO_TOM, VAPOR, CLARO]
