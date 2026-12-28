/**
 * A FÍSICA DAS BOLAS, igual no mestre e na página dela. As duas telas têm de chegar ao mesmo número até o último bit, então aqui
 * só entram soma, multiplicação, divisão e raiz, que todo navegador arredonda do mesmo jeito. Seno, cosseno, hypot, potência e
 * exponencial mudam de um navegador para outro e são proibidos neste arquivo (`robo.test.ts` cobra).
 */
import type { Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import { ALTURA, ARCO, LARGURA, quadradoDe, RAIO_DA_BOLA, RAIO_DO_PREGO, SAIDA, type Mesa } from './mesa'

export const PASSOS_POR_SEGUNDO = 240
const DT = 1 / PASSOS_POR_SEGUNDO

const GRAVIDADE = 1500
/** O ar, a cada passo: a bola pesada quase não o sente. */
const AR = 0.9996
/** Quanto da batida volta. */
const QUIQUE = { prego: 0.52, parede: 0.35, arco: 0.25, bola: 0.6 } as const
/** Quanto a batida segura a bola de lado, em parte da força dela: quem raspa quase não perde. */
const ATRITO = { prego: 0.06, parede: 0.03, arco: 0.015 } as const
/** Batida mais fraca que isto não quica: a bola rola. */
const ROLA_ATE = 14
/** Nenhum prego é liso: cada batida entorta a volta um pouco para um lado ou para o outro. */
const DESVIO = 0.12
/** A bola que parou em pé, em cima de um prego ou entre ele e a parede, escorrega para o lado em que pende: nenhuma se equilibra de verdade. */
const ESCORREGA_A = 20
/** A bola que se prendeu num canto vai para o ralo. */
export const VIDA_DA_BOLA = 14 * PASSOS_POR_SEGUNDO

/** Da mola solta à mola toda. */
const SAI_A = 780
const SAI_A_MAIS = 4
const TREMOR_DA_MOLA = 0.03

export interface Bola {
  /** O trecho em que saiu: uma bola por trecho, então serve de nome. */
  n: number
  x: number
  y: number
  vx: number
  vy: number
  /** Há quantos passos está na mesa. */
  idade: number
}

/** O que a física precisa das regras do mestre, em por cento. */
export interface PesoDaBola {
  peso: number
  quique: number
}

export type OndeBateu = 'prego' | 'parede' | 'bola'
/** `forca` = a velocidade da batida; `prego` = qual, para ele acender. */
export type AoBater = (bola: Bola, forca: number, onde: OndeBateu, prego: number) => void

/** A bola que a mola solta. O mais pesado sai mais forte, na medida: cai mais depressa, pelo mesmo caminho. */
export function bolaNova(n: number, forca: number, { peso }: PesoDaBola, sorte: Sorteio): Bola {
  const vy = -(SAI_A + SAI_A_MAIS * forca) * Math.sqrt(peso / 100) * (1 + (sorte() - 0.5) * TREMOR_DA_MOLA)
  return { n, x: SAIDA.x, y: SAIDA.y, vx: 0, vy, idade: 0 }
}

/**
 * A bola volta de uma batida na direção (nx, ny), que sai da parede. Devolve a força dela; zero = já se afastava. Chame-a sempre
 * FORA dos argumentos de `aoBater?.()`: sem quem ouça, o que está lá dentro não roda, e a bola da página passaria pela parede em que a do mestre bate.
 */
function rebater(bola: Bola, nx: number, ny: number, quique: number, atrito: number): number {
  const normal = bola.vx * nx + bola.vy * ny
  if (normal >= 0) return 0
  const [tx, ty] = [-ny, nx]
  const lado = bola.vx * tx + bola.vy * ty
  const volta = -normal < ROLA_ATE ? 0 : -normal * quique
  const segura = atrito * (volta - normal)
  const depois = lado > segura ? lado - segura : lado < -segura ? lado + segura : 0
  bola.vx = nx * volta + tx * depois
  bola.vy = ny * volta + ty * depois
  return -normal
}

/** Gira a velocidade um pouco, sem seno: a volta de `t` é ((1-t²), 2t) / (1+t²). */
function entortar(bola: Bola, t: number): void {
  const [c, s] = [(1 - t * t) / (1 + t * t), (2 * t) / (1 + t * t)]
  const { vx, vy } = bola
  bola.vx = vx * c - vy * s
  bola.vy = vx * s + vy * c
}

function escorregar(bola: Bola, nx: number): void {
  if (bola.vx === 0 && bola.vy === 0) bola.vx = nx < 0 ? -ESCORREGA_A : ESCORREGA_A
}

const DENTRO_DO_ARCO = ARCO.raio - RAIO_DA_BOLA
const ESQUERDA = ARCO.x - DENTRO_DO_ARCO
const DIREITA = ARCO.x + DENTRO_DO_ARCO
const TOCA_O_PREGO = RAIO_DA_BOLA + RAIO_DO_PREGO
const TOCA_A_BOLA = RAIO_DA_BOLA * 2

function noTrilho(bola: Bola, quique: number, aoBater?: AoBater): void {
  if (bola.y < ARCO.y) {
    const [dx, dy] = [bola.x - ARCO.x, bola.y - ARCO.y]
    const aoQuadrado = dx * dx + dy * dy
    if (aoQuadrado <= DENTRO_DO_ARCO * DENTRO_DO_ARCO) return
    const longe = Math.sqrt(aoQuadrado)
    const [nx, ny] = [-dx / longe, -dy / longe]
    bola.x = ARCO.x - nx * DENTRO_DO_ARCO
    bola.y = ARCO.y - ny * DENTRO_DO_ARCO
    const forca = rebater(bola, nx, ny, QUIQUE.arco * quique, ATRITO.arco)
    aoBater?.(bola, forca, 'parede', -1)
    return
  }
  if (bola.x >= ESQUERDA && bola.x <= DIREITA) return
  const nx = bola.x < ESQUERDA ? 1 : -1
  bola.x = nx === 1 ? ESQUERDA : DIREITA
  const forca = rebater(bola, nx, 0, QUIQUE.parede * quique, ATRITO.parede)
  aoBater?.(bola, forca, 'parede', -1)
}

function nosPregos(bola: Bola, { pregos, perto }: Mesa, quique: number, sorte: Sorteio, aoBater?: AoBater): void {
  for (const qual of perto[quadradoDe(bola.x, bola.y)]) {
    const prego = pregos[qual]
    const [dx, dy] = [bola.x - prego.x, bola.y - prego.y]
    const aoQuadrado = dx * dx + dy * dy
    if (aoQuadrado >= TOCA_O_PREGO * TOCA_O_PREGO || aoQuadrado === 0) continue
    const longe = Math.sqrt(aoQuadrado)
    const [nx, ny] = [dx / longe, dy / longe]
    bola.x = prego.x + nx * TOCA_O_PREGO
    bola.y = prego.y + ny * TOCA_O_PREGO
    const forca = rebater(bola, nx, ny, QUIQUE.prego * quique, ATRITO.prego)
    if (forca === 0) continue
    escorregar(bola, nx)
    entortar(bola, (sorte() - 0.5) * DESVIO)
    aoBater?.(bola, forca, 'prego', qual)
  }
}

function nasParedes(bola: Bola, { paredes }: Mesa, quique: number, aoBater?: AoBater): void {
  for (const { x1, y1, x2, y2 } of paredes) {
    const [ex, ey] = [x2 - x1, y2 - y1]
    const t = ((bola.x - x1) * ex + (bola.y - y1) * ey) / (ex * ex + ey * ey)
    const preso = t < 0 ? 0 : t > 1 ? 1 : t
    const [dx, dy] = [bola.x - (x1 + preso * ex), bola.y - (y1 + preso * ey)]
    const aoQuadrado = dx * dx + dy * dy
    if (aoQuadrado >= RAIO_DA_BOLA * RAIO_DA_BOLA || aoQuadrado === 0) continue
    const longe = Math.sqrt(aoQuadrado)
    const [nx, ny] = [dx / longe, dy / longe]
    bola.x += nx * (RAIO_DA_BOLA - longe)
    bola.y += ny * (RAIO_DA_BOLA - longe)
    const forca = rebater(bola, nx, ny, QUIQUE.parede * quique, ATRITO.parede)
    escorregar(bola, nx)
    aoBater?.(bola, forca, 'parede', -1)
  }
}

/** As duas têm o mesmo peso: trocam entre si o que vinha na direção da batida. */
function entreElas(bolas: readonly Bola[], quique: number, aoBater?: AoBater): void {
  for (let i = 0; i < bolas.length; i++) {
    const a = bolas[i]
    for (let j = i + 1; j < bolas.length; j++) {
      const b = bolas[j]
      const dx = b.x - a.x
      if (dx >= TOCA_A_BOLA || dx <= -TOCA_A_BOLA) continue
      const dy = b.y - a.y
      const aoQuadrado = dx * dx + dy * dy
      if (aoQuadrado >= TOCA_A_BOLA * TOCA_A_BOLA || aoQuadrado === 0) continue
      const longe = Math.sqrt(aoQuadrado)
      const [nx, ny, sobra] = [dx / longe, dy / longe, (TOCA_A_BOLA - longe) / 2]
      a.x -= nx * sobra
      a.y -= ny * sobra
      b.x += nx * sobra
      b.y += ny * sobra
      const juntas = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (juntas <= 0) continue
      const troca = (juntas * (1 + QUIQUE.bola * quique)) / 2
      a.vx -= nx * troca
      a.vy -= ny * troca
      b.vx += nx * troca
      b.vy += ny * troca
      aoBater?.(a, juntas, 'bola', -1)
    }
  }
}

/** Um passo de todas as bolas. Mexe nelas no lugar: a máquina roda centenas de passos por segundo. */
export function moverBolas(bolas: readonly Bola[], mesa: Mesa, { peso, quique }: PesoDaBola, sorte: Sorteio, aoBater?: AoBater): void {
  const cai = GRAVIDADE * (peso / 100) * DT
  const volta = quique / 100
  for (const bola of bolas) {
    bola.idade++
    bola.vx *= AR
    bola.vy = (bola.vy + cai) * AR
    bola.x += bola.vx * DT
    bola.y += bola.vy * DT
    nosPregos(bola, mesa, volta, sorte, aoBater)
    nasParedes(bola, mesa, volta, aoBater)
    noTrilho(bola, volta, aoBater)
  }
  if (bolas.length > 1) entreElas(bolas, volta, aoBater)
}

/** Saiu por baixo, ou ficou presa tempo demais. */
export const foiAoRalo = ({ y, idade }: Bola): boolean => y > ALTURA + RAIO_DA_BOLA || idade > VIDA_DA_BOLA

/** Dentro do vidro, com a folga de um passo. Só para as provas. */
export const dentroDaMesa = ({ x, y }: Pick<Bola, 'x' | 'y'>): boolean => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= LARGURA && y >= 0 && y <= ALTURA + RAIO_DA_BOLA * 2
