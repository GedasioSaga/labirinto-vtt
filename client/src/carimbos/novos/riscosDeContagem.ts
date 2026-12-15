import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { fita, LUZ_X, LUZ_Y, sorteio, type Ponto } from './_beiraMole'

/**
 * Riscos de contagem: os dias contados por quem esteve preso, riscados no chão
 * de pedra ou de chapa com um prego ou uma lasca. De quatro a sete grupos de
 * quatro traços cortados por um quinto na diagonal, em fileiras que quebram
 * para caber no quadro, tortos como sai à mão, e o último grupo pela metade. O risco tira a crosta
 * escura e mostra o claro de baixo: os grupos mais antigos já apagaram um
 * pouco (um ou outro traço gasto se partiu), e os mais novos ainda têm a beira
 * funda, um fio escuro do lado de onde vem a luz.
 *
 * Rente ao chão: sem sombra. O giro é o rumo em que a contagem corre: no 0 a
 * fileira vai para a direita (junto da parede de cima ou de baixo), no 90 ela
 * desce (junto da da esquerda ou da direita), no 180 volta e no 270 sobe. Os
 * traços ficam sempre em pé na tela: deitados e achatados, os quatro de um
 * grupo se juntavam numa escadinha que não se lê como conta. A luz não gira.
 */

/** O claro que o risco mostra e o fundo dele, a parede do sulco que fica na sombra. */
const RISCO: Rgb = [133, 117, 98]
const FUNDO_DO_RISCO: Rgb = [40, 32, 31]

/** O chão visto de cima e um pouco de frente: o rumo da contagem anda achatado nele. */
const ACHATA = 0.62
/** O meio do bloco, na tela: o meio do quadro. */
const MEIO_Y = -0.45
/**
 * As medidas na tela, em unidades. No mapa, 1 unidade vale de 0,67 a 1,2 casa
 * (0,8 no meio): o traço tem uns 0,23 casa de alto e o grupo, 0,15 de largo.
 */
const ALTO = 0.29
const ENTRE_TRACOS = 0.062
const LARGO = 3 * ENTRE_TRACOS
/** Quanto o quinto passa dos quatro, de cada lado. */
const SOBRA_DO_QUINTO = 0.035
/** O vão de um grupo ao seguinte na fileira e de uma fileira à outra. */
const VAO_NA_FILEIRA = 0.09
const VAO_ENTRE_FILEIRAS = 0.09
/** O maior bloco que cabe no quadro (1,5 x 1,5), com folga para o tremido e o fio escuro. */
const LARGURA_DO_BLOCO = 1.3
const ALTURA_DO_BLOCO = 1.18
/** A meia largura do traço no corpo, em unidades. */
const MEIA_LARGURA = 0.0135
/** O quanto o fio escuro do sulco sai para o lado da luz. */
const FUNDO_ANDA = 0.011
/** Os trechos de cada traço, da entrada do prego à saída. */
const PASSOS = 7
/** A força do claro no grupo mais novo e quanto ela cai até o mais antigo. */
const FORCA = 0.7
const APAGA = 0.24

interface Traco {
  /** O meio do traço na tela, do começo ao fim. */
  readonly caminho: readonly Ponto[]
  readonly largura: number
  readonly grupo: number
}

/**
 * Um traço de (x0, y0) andando (dx, dy), com a barriga `curva` e a mão
 * tremida. O traço gasto se parte em dois no meio.
 */
function riscar(s: number, j: number, x0: number, y0: number, dx: number, dy: number, curva: number, partido: boolean): Ponto[][] {
  const n = Math.hypot(dx, dy) || 1
  const pedacos: readonly (readonly [number, number])[] = partido ? [[0, 0.44], [0.56, 1]] : [[0, 1]]
  return pedacos.map(([t0, t1]) =>
    Array.from({ length: PASSOS + 1 }, (_, p) => {
      const t = t0 + ((t1 - t0) * p) / PASSOS
      const barriga = curva * Math.sin(Math.PI * t) + (sorteio(s, j * 16 + p) - 0.5) * 0.006
      return { x: x0 + dx * t - (dy / n) * barriga, y: y0 + dy * t + (dx / n) * barriga }
    }),
  )
}

/**
 * O meio de cada grupo na tela. A fileira corre no rumo do giro, achatado no
 * chão, e a seguinte vem ao lado; o passo é o menor que não deixa um grupo
 * encostar no outro, seja a fileira deitada, em pé ou na diagonal. Começa com
 * uma fileira só e abre outra enquanto o bloco não couber no quadro (em pé,
 * quatro grupos já não cabem numa coluna).
 */
function centrosDosGrupos(giro: number, s: number, grupos: number): Ponto[] {
  const [gx, gy] = [Math.cos(giro), Math.sin(giro) * ACHATA]
  const n = Math.hypot(gx, gy)
  const rumo = { x: gx / n, y: gy / n }
  const lado = { x: -rumo.y, y: rumo.x }
  const caixa = { w: LARGO + 2 * SOBRA_DO_QUINTO, h: ALTO * 1.12 }
  const passo = (d: Ponto, vao: number): number => Math.min((caixa.w + vao) / Math.max(Math.abs(d.x), 1e-6), (caixa.h + vao) / Math.max(Math.abs(d.y), 1e-6))
  const [p, q] = [passo(rumo, VAO_NA_FILEIRA), passo(lado, VAO_ENTRE_FILEIRAS)]
  let soltos: Ponto[] = []
  for (let fileiras = 1; fileiras <= grupos; fileiras += 1) {
    const porFileira = Math.ceil(grupos / fileiras)
    soltos = Array.from({ length: grupos }, (_, k) => {
      const [coluna, fileira] = [k % porFileira, Math.floor(k / porFileira)]
      // Escrito à mão: cada grupo sai um pouco fora da linha.
      const fora = (sorteio(s, 20 + k) - 0.5) * 0.04
      return { x: rumo.x * p * coluna + lado.x * (q * fileira + fora), y: rumo.y * p * coluna + lado.y * (q * fileira + fora) }
    })
    const [xs, ys] = [soltos.map((c) => c.x), soltos.map((c) => c.y)]
    if (Math.max(...xs) - Math.min(...xs) + caixa.w <= LARGURA_DO_BLOCO && Math.max(...ys) - Math.min(...ys) + caixa.h <= ALTURA_DO_BLOCO) break
  }
  const [xs, ys] = [soltos.map((c) => c.x), soltos.map((c) => c.y)]
  const meio = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  return soltos.map((c) => ({ x: c.x - meio.x, y: c.y - meio.y + MEIO_Y }))
}

function montar(giro: number, s: number): { tracos: Traco[]; grupos: number } {
  const grupos = 4 + Math.floor(sorteio(s, 1) * 3.99)
  const noUltimo = 1 + Math.floor(sorteio(s, 2) * 2.99)
  const tracos: Traco[] = []
  centrosDosGrupos(giro, s, grupos).forEach((c, k) => {
    const gasto = 1 - k / (grupos - 1)
    const quantos = k === grupos - 1 ? noUltimo : 4
    const pendeDoGrupo = (sorteio(s, 30 + k) - 0.5) * 0.07
    for (let i = 0; i < quantos; i += 1) {
      const j = 40 + k * 8 + i
      const x = c.x - LARGO / 2 + i * ENTRE_TRACOS + (sorteio(s, j) - 0.5) * 0.018
      const topo = c.y - ALTO / 2 + (sorteio(s, j + 100) - 0.5) * 0.04
      const alto = ALTO * (0.88 + 0.24 * sorteio(s, j + 200))
      const pende = pendeDoGrupo + (sorteio(s, j + 300) - 0.5) * 0.05
      const partido = gasto > 0.5 && sorteio(s, j + 400) < 0.22
      for (const caminho of riscar(s, j, x, topo, pende, alto, (sorteio(s, j + 500) - 0.5) * 0.012, partido)) {
        tracos.push({ caminho, largura: MEIA_LARGURA * (0.85 + 0.3 * sorteio(s, j + 600)), grupo: k })
      }
    }
    if (quantos < 4) return
    // O quinto, de baixo à esquerda para cima à direita, passando um pouco das pontas.
    const j = 40 + k * 8 + 5
    const [x0, y0] = [c.x - LARGO / 2 - SOBRA_DO_QUINTO, c.y + ALTO * (0.18 + 0.1 * sorteio(s, j))]
    const sobe = ALTO * (0.34 + 0.16 * sorteio(s, j + 1))
    for (const caminho of riscar(s, j, x0, y0, LARGO + 2 * SOBRA_DO_QUINTO, -sobe, (sorteio(s, j + 2) - 0.5) * 0.03, false)) {
      tracos.push({ caminho, largura: MEIA_LARGURA * 1.05, grupo: k })
    }
  })
  return { tracos, grupos }
}

/** O traço vira uma fita fina: a ponta de entrada do prego, o corpo e a saída que afina, sempre no mesmo sentido de volta. */
function fitaDoTraco(t: Traco): Ponto[] {
  const contorno = fita(t.caminho, (f) => t.largura * (0.35 + 0.65 * Math.min(1, f * 5)) * (1 - 0.62 * f * f))
  let area = 0
  contorno.forEach((p, k) => {
    const q = contorno[(k + 1) % contorno.length]
    area += p.x * q.y - q.x * p.y
  })
  return area < 0 ? contorno.reverse() : contorno
}

function caminho(g: CanvasRenderingContext2D, poligonos: readonly (readonly Ponto[])[], dx = 0, dy = 0): void {
  g.beginPath()
  for (const p of poligonos) {
    g.moveTo(p[0].x + dx, p[0].y + dy)
    for (let k = 1; k < p.length; k += 1) g.lineTo(p[k].x + dx, p[k].y + dy)
    g.closePath()
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const { tracos, grupos } = montar(giro, semente)
  for (let k = 0; k < grupos; k += 1) {
    const gasto = 1 - k / (grupos - 1)
    const fitas = tracos.filter((t) => t.grupo === k).map(fitaDoTraco)
    // Um caminho só por grupo: onde o quinto cruza os quatro, a tinta não dobra.
    g.fillStyle = css(FUNDO_DO_RISCO, 0.4 * (1 - 0.7 * gasto))
    caminho(g, fitas, -LUZ_X * FUNDO_ANDA, -LUZ_Y * FUNDO_ANDA)
    g.fill()
    g.fillStyle = css(RISCO, FORCA - APAGA * gasto)
    caminho(g, fitas)
    g.fill()
  }
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'riscos-de-contagem',
  nome: 'Riscos de contagem',
  tamanho: 10,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [RISCO, FUNDO_DO_RISCO]
