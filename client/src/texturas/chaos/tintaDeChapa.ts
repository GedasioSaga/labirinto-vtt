import { gradiente, limitar01, luzNaInclinacao, LUZ_NO_PLANO, passoSuave } from '../ruido'

/**
 * O PINCEL DAS CHAPAS: o que os chãos de ferro escuro (a chapa remendada, a azulada e a cor de vinho) e o piso
 * manchado dividem. Não é textura: são as contas pequenas que dão a eles a cara de PINTURA, e não de metal de
 * computador.
 *
 * - `criarMapa` / `lerMapa`: um campo largo (mancha de cor, onde a ferrugem pega) guardado numa tabela pequena que
 *   repete com o ladrilho. Campo largo não precisa de conta em cada pixel: a tabela sai uma vez, em poucos ms.
 * - `cerda`: a pincelada. Ruído esticado na direção em que a placa foi pintada, medido nas casas da própria placa.
 * - `ladosDe` / `medirLados`: a chapa é um polígono qualquer; dá a distância até a beira e quais lados olham a luz.
 * - `riscoDe` / `noRisco`: o arranhão de arrasto, reto, fino e afinado nas duas pontas.
 * - `rebite`: a cabeça abaulada, que pega a luz em cima à esquerda, com o anel de sujeira e a sombra curta.
 */

/** Um campo periódico tabelado: `lado` x `lado` amostras do ladrilho. */
export interface Mapa {
  readonly lado: number
  readonly valores: Float32Array
}

/** Tabela o campo `f(u, v)` (que tem de repetir em 1) em `lado` x `lado` amostras, `lado` em potência de 2. */
export function criarMapa(lado: number, f: (u: number, v: number) => number): Mapa {
  const valores = new Float32Array(lado * lado)
  for (let y = 0; y < lado; y += 1) for (let x = 0; x < lado; x += 1) valores[y * lado + x] = f(x / lado, y / lado)
  return { lado, valores }
}

/** O campo em (u, v), entre as quatro amostras em volta, dando a volta no ladrilho. */
export function lerMapa(m: Mapa, u: number, v: number): number {
  const { lado, valores } = m
  const x = u * lado
  const y = v * lado
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const ultimo = lado - 1
  const xa = x0 & ultimo
  const xb = (x0 + 1) & ultimo
  const ya = (y0 & ultimo) * lado
  const yb = ((y0 + 1) & ultimo) * lado
  const cima = valores[ya + xa] + (valores[ya + xb] - valores[ya + xa]) * fx
  const baixo = valores[yb + xa] + (valores[yb + xb] - valores[yb + xa]) * fx
  return cima + (baixo - cima) * fy
}

/** O período da grade das pinceladas: maior que qualquer chapa, então a pincelada não se repete dentro dela. */
const GRADE_DA_CERDA = 64

/**
 * A pincelada em (x, y) casas da chapa: `ao` ciclos por casa ao longo do pincel e `fora` ciclos atravessado. O rumo
 * vem em cosseno e seno, e `sorte` desloca a grade para cada chapa ter a sua. Sai em torno de [-0,7, 0,7].
 */
export function cerda(x: number, y: number, cosseno: number, seno: number, ao: number, fora: number, sorte: number, semente: number): number {
  return gradiente((x * cosseno + y * seno) * ao + sorte * 83, (y * cosseno - x * seno) * fora + sorte * 191, GRADE_DA_CERDA, semente)
}

/** Um lado da chapa: de onde sai, para onde vai (passo de uma casa), o comprimento e o quanto olha para a luz. */
export interface Lado {
  readonly x: number
  readonly y: number
  readonly dx: number
  readonly dy: number
  readonly comprimento: number
  /** 1 = virado para a luz (em cima à esquerda); -1 = de costas. */
  readonly luz: number
}

/** De onde vem a luz das chapas, no plano do chão: mais de cima do que da esquerda. */
const LUZ_X = -0.6
const LUZ_Y = -0.8

/** Os lados de um polígono, dado no sentido do relógio (com o y para baixo): o lado de fora fica à esquerda de quem anda. */
export function ladosDe(pontos: readonly (readonly [number, number])[]): readonly Lado[] {
  return pontos.map(([x, y], k) => {
    const [xb, yb] = pontos[(k + 1) % pontos.length]
    const comprimento = Math.sqrt((xb - x) ** 2 + (yb - y) ** 2)
    const dx = (xb - x) / comprimento
    const dy = (yb - y) / comprimento
    return { x, y, dx, dy, comprimento, luz: dy * LUZ_X - dx * LUZ_Y }
  })
}

/** O que a beira da chapa diz de um ponto, em casas: a mais perto, a que olha a luz e a que está de costas. */
export interface MedidaDosLados {
  borda: number
  /** Distância até a beira clara mais perto e o quanto ela olha para a luz. */
  clara: number
  quantoClara: number
  escura: number
  quantoEscura: number
}

/** Mede o ponto (px, py), que está dentro da chapa, contra os lados dela. Escreve em `saida`. */
export function medirLados(lados: readonly Lado[], px: number, py: number, saida: MedidaDosLados): void {
  saida.borda = 9
  saida.clara = 9
  saida.quantoClara = 0
  saida.escura = 9
  saida.quantoEscura = 0
  for (let k = 0; k < lados.length; k += 1) {
    const l = lados[k]
    const ex = px - l.x
    const ey = py - l.y
    const ao = ex * l.dx + ey * l.dy
    let d = Math.abs(ey * l.dx - ex * l.dy)
    if (ao < 0) d = Math.sqrt(ex * ex + ey * ey)
    else if (ao > l.comprimento) d = Math.sqrt(d * d + (ao - l.comprimento) ** 2)
    if (d < saida.borda) saida.borda = d
    if (l.luz > 0) {
      if (d < saida.clara) {
        saida.clara = d
        saida.quantoClara = l.luz
      }
    } else if (d < saida.escura) {
      saida.escura = d
      saida.quantoEscura = -l.luz
    }
  }
}

/** Um arranhão: de onde sai, para onde vai (passo de uma casa), o comprimento e a meia largura no meio dele. */
export interface Risco {
  readonly x: number
  readonly y: number
  readonly dx: number
  readonly dy: number
  readonly comprimento: number
  readonly largo: number
}

export function riscoDe(xa: number, ya: number, xb: number, yb: number, largo: number): Risco {
  const comprimento = Math.sqrt((xb - xa) ** 2 + (yb - ya) ** 2)
  return { x: xa, y: ya, dx: (xb - xa) / comprimento, dy: (yb - ya) / comprimento, comprimento, largo }
}

/** Quanto o arranhão marca o ponto: 1 no fio, 0 fora; some nas duas pontas. */
export function noRisco(r: Risco, px: number, py: number): number {
  const ex = px - r.x
  const ey = py - r.y
  const ao = ex * r.dx + ey * r.dy
  if (ao <= 0 || ao >= r.comprimento) return 0
  const fora = Math.abs(ey * r.dx - ex * r.dy)
  if (fora >= r.largo) return 0
  const t = ao / r.comprimento
  const cheio = limitar01(6 * t * (1 - t))
  return passoSuave(r.largo, r.largo * 0.25, fora) * cheio
}

/** O que o rebite faz com o ponto: quanto dele é a cabeça (0 a 1) e quanto a luz sobe ou desce. */
export interface MarcaDoRebite {
  cabeca: number
  luz: number
}

/** A sombra curta da cabeça (em raios, para baixo à direita) e o anel de sujeira em volta dela. */
const SOMBRA_DO_REBITE = 0.42
const ANEL_DO_REBITE = { ate: 1.5, escuro: 0.16 } as const

/**
 * O rebite de raio `raio` visto em (dx, dy) do centro (tudo em casas), com a borda macia `macio`. A cabeça desce para
 * fora: a luz pega em cima à esquerda e morre embaixo à direita. Escreve em `saida` (a conta roda em todo pixel).
 */
export function rebite(dx: number, dy: number, raio: number, macio: number, abaulado: number, saida: MarcaDoRebite): void {
  const d = Math.sqrt(dx * dx + dy * dy)
  saida.cabeca = 0
  saida.luz = 0
  if (d > raio * 1.7) return
  const cabeca = passoSuave(raio + macio, raio - macio, d)
  const sx = dx - raio * SOMBRA_DO_REBITE
  const sy = dy - raio * SOMBRA_DO_REBITE
  const sombra = passoSuave(raio * 1.12 + macio, raio * 0.8, Math.sqrt(sx * sx + sy * sy)) * (1 - cabeca)
  const anel = passoSuave(raio * ANEL_DO_REBITE.ate, raio, d) * (1 - cabeca)
  let brilho = 0
  if (cabeca > 0 && d > 0) {
    const inclinacao = (abaulado * limitar01(d / raio)) / d
    brilho = luzNaInclinacao(-dx * inclinacao, -dy * inclinacao) - LUZ_NO_PLANO
  }
  saida.cabeca = cabeca
  saida.luz = cabeca * brilho - 0.3 * sombra - ANEL_DO_REBITE.escuro * anel
}
