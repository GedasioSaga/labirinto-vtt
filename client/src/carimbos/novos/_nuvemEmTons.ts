import { css, misturar, type Rgb } from '../embutidos'
import { type Grade } from './_beiraMole'

/**
 * A NUVEM EM TONS: o que a nuvem de gás e a de fumaça têm em comum. Nenhuma das
 * duas é feita de círculos pintados: o volume é um campo só, lido numa grade, e
 * a grade é pintada em degraus, um dentro do outro. São dois campos: a FORÇA (de
 * 0, fora, a 1, o miolo) fecha a nuvem da beira para dentro, e a LUZ (de 0, o
 * fundo da dobra, a 1, a crista) é pintada por cima, do escuro para o claro. Com
 * degraus bastantes a passagem sai macia, e a linha de cada tom tem o feitio do
 * campo, nunca o de um arco.
 *
 * Não é peça: não tem carimbo e não entra em tabela nenhuma.
 */

/** Os lados de um quadradinho da grade: 0 em cima, 1 à direita, 2 embaixo, 3 à esquerda. */
type Lado = 0 | 1 | 2 | 3

/**
 * Para cada jeito de os quatro cantos estarem dentro (1 em cima à esquerda, 2 em
 * cima à direita, 4 embaixo à direita, 8 embaixo à esquerda), por que lado a
 * linha entra e por qual sai. O dentro fica sempre do mesmo lado de quem anda:
 * é isso que faz o buraco sair buraco.
 */
const LIGAS: readonly (readonly Lado[])[] = [[], [0, 3], [1, 0], [1, 3], [2, 1], [0, 3, 2, 1], [2, 0], [2, 3], [3, 2], [0, 2], [1, 0, 3, 2], [1, 2], [3, 1], [0, 1], [3, 0], []]

/** Quanto a linha pode se afastar do ponto que ela pula: um quinto de texel da arte, não se vê. */
const FOLGA_DA_LINHA = 0.0012
/** Quantos pontos seguidos ela pula, no máximo. */
const PULO_MAIOR = 6

/**
 * As linhas fechadas que cercam o que passa de `nivel`: [x0, y0, x1, y1, ...].
 * São retas curtas (a grade é fina e o dente não se vê), bem mais leves que as
 * curvas das manchas. Fora da grade conta como fora.
 */
export function linhasAcima(grade: Grade, nivel: number): number[][] {
  const { x0, y0, passo, colunas, linhas, valores } = grade
  const emPe = colunas * linhas
  const proximo = new Int32Array(emPe * 2).fill(-1)
  for (let j = 0; j + 1 < linhas; j += 1) {
    for (let i = 0; i + 1 < colunas; i += 1) {
      const k = j * colunas + i
      const jeito = (valores[k] > nivel ? 1 : 0) + (valores[k + 1] > nivel ? 2 : 0) + (valores[k + colunas + 1] > nivel ? 4 : 0) + (valores[k + colunas] > nivel ? 8 : 0)
      const ligas = LIGAS[jeito]
      for (let n = 0; n < ligas.length; n += 2) proximo[numeroDoLado(ligas[n], k, colunas, emPe)] = numeroDoLado(ligas[n + 1], k, colunas, emPe)
    }
  }
  const fechadas: number[][] = []
  for (let lado = 0; lado < proximo.length; lado += 1) {
    if (proximo[lado] < 0) continue
    const linha: number[] = []
    let atual = lado
    while (atual >= 0 && proximo[atual] >= 0) {
      const deitado = atual < emPe
      const n = deitado ? atual : atual - emPe
      const a = valores[n]
      const b = valores[deitado ? n + 1 : n + colunas]
      const t = (nivel - a) / (b - a)
      linha.push(x0 + ((n % colunas) + (deitado ? t : 0)) * passo, y0 + (Math.floor(n / colunas) + (deitado ? 0 : t)) * passo)
      const seguinte = proximo[atual]
      proximo[atual] = -1
      atual = seguinte
    }
    if (linha.length > 8) fechadas.push(enxugar(linha))
  }
  return fechadas
}

/** Tira da linha os pontos que já caem em cima da reta entre os vizinhos. */
function enxugar(linha: readonly number[]): number[] {
  const fim = linha.length / 2 - 1
  const enxuta = [linha[0], linha[1]]
  let de = 0
  while (de < fim) {
    let ate = de + 1
    while (ate < fim && ate - de < PULO_MAIOR && cabeNaReta(linha, de, ate + 1)) ate += 1
    enxuta.push(linha[ate * 2], linha[ate * 2 + 1])
    de = ate
  }
  return enxuta
}

function cabeNaReta(linha: readonly number[], de: number, ate: number): boolean {
  const [ax, ay] = [linha[de * 2], linha[de * 2 + 1]]
  const [dx, dy] = [linha[ate * 2] - ax, linha[ate * 2 + 1] - ay]
  const folga = FOLGA_DA_LINHA * Math.sqrt(dx * dx + dy * dy)
  for (let n = de + 1; n < ate; n += 1) if (Math.abs((linha[n * 2] - ax) * dy - (linha[n * 2 + 1] - ay) * dx) > folga) return false
  return true
}

function numeroDoLado(lado: Lado, k: number, colunas: number, emPe: number): number {
  if (lado === 0) return k
  if (lado === 1) return emPe + k + 1
  if (lado === 2) return k + colunas
  return emPe + k
}

/** Enche o que passa de `nivel` na grade com a cor que já está no pincel. */
function encherAcima(g: CanvasRenderingContext2D, grade: Grade, nivel: number): void {
  g.beginPath()
  for (const linha of linhasAcima(grade, nivel)) {
    g.moveTo(linha[0], linha[1])
    for (let n = 2; n < linha.length; n += 2) g.lineTo(linha[n], linha[n + 1])
    g.closePath()
  }
  g.fill()
}

/** Fecha a nuvem da beira para o miolo: `degraus` diz, em cada nível da grade, quanto do piso já está tapado ali (0 a 1). */
export function pintarForca(g: CanvasRenderingContext2D, forca: Grade, cor: Rgb, degraus: readonly (readonly [nivel: number, tapa: number])[]): void {
  let tapado = 0
  for (const [nivel, tapa] of degraus) {
    g.fillStyle = css(cor, (tapa - tapado) / (1 - tapado))
    encherAcima(g, forca, nivel)
    tapado = tapa
  }
}

/** Pinta a luz por cima do que já está pintado, sem mexer na força: `quantos` tons, do escuro para o claro. */
export function pintarLuz(g: CanvasRenderingContext2D, luz: Grade, quantos: number, tom: (t: number) => Rgb): void {
  g.globalCompositeOperation = 'source-atop'
  for (let k = 1; k <= quantos; k += 1) {
    g.fillStyle = css(tom((k + 0.5) / (quantos + 1)))
    encherAcima(g, luz, k / (quantos + 1))
  }
  g.globalCompositeOperation = 'source-over'
}

/** A cor em `t` numa fila de tons, cada um no seu lugar (de 0 a 1, em ordem). */
export function naRampa(rampa: readonly (readonly [onde: number, cor: Rgb])[], t: number): Rgb {
  let k = 0
  while (k + 2 < rampa.length && rampa[k + 1][0] < t) k += 1
  const [de, a] = rampa[k]
  const [ate, b] = rampa[k + 1]
  return misturar(a, b, (t - de) / (ate - de))
}

/** A rampa macia de `a` a `b`: 0 antes, 1 depois (com `a` maior que `b` ela desce). */
export function macio(a: number, b: number, t: number): number {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
