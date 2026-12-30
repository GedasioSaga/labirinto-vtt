/**
 * A MARGEM MOLHADA (29/12/2026): o chão escuro de umidade em volta da água que a Caverna pintou, e o torrado em volta da lava. É uma faixa
 * macia por cima do piso e por baixo da água, sem mexer na pintura do chão.
 *
 * O mestre a tira da curva da água; a página da jogadora, só das margens e dos trechos que o recorte trouxe.
 */
import { BufferImageSource, Container, Mesh, MeshGeometry, Texture } from 'pixi.js'
import { areaComSinal } from '../../lib/agua/aneis'
import { larguraDoRio, liquidoDa } from '../../lib/agua/dados'
import { curvaGuardada } from '../../lib/agua/forma'
import type { Agua } from '../../types/map'

/** Até onde a umidade chega, em casas, de 0 a 100 na alça. */
const ALCANCE = { menor: 0.2, maior: 0.95 } as const
/** Quanto a faixa entra por baixo da água, em casas: sem isto sobra um fio de chão seco entre as duas. */
const POR_BAIXO = 0.2
const MOLHADO = { cor: 0x0e151a, alfa: 0.62 } as const
const TORRADO = { cor: 0x1c0d07, alfa: 0.78 } as const
/** O lado de fora de cada ponto é a média dos vizinhos até esta distância, em casas: sem ela a faixa dobra em cada dente do contorno. */
const MACIO = 0.45
const PONTOS_DO_ESFUMADO = 64

let esfumado: Texture | null = null
/** Cheio encostado na água, e nada do outro lado da faixa. */
function texturaDoEsfumado(): Texture {
  if (esfumado !== null) return esfumado
  const pixels = new Uint8Array(PONTOS_DO_ESFUMADO * 4)
  for (let i = 0; i < PONTOS_DO_ESFUMADO; i += 1) {
    const t = 1 - i / (PONTOS_DO_ESFUMADO - 1)
    pixels.fill(Math.round(t * t * (3 - 2 * t) * 255), i * 4, i * 4 + 4)
  }
  esfumado = new Texture({ source: new BufferImageSource({ resource: pixels, width: PONTOS_DO_ESFUMADO, height: 1, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
  return esfumado
}

/** Uma linha com o lado seco à direita de quem anda nela (a água fica à esquerda). */
interface LinhaDaMargem {
  readonly xy: readonly number[]
  readonly fechada: boolean
}

/** As duas margens de um rio, a partir do meio dele: numa o seco está à direita, e na outra a linha anda ao contrário. */
function margensDoRio(xy: readonly number[], meia: number): LinhaDaMargem[] {
  const n = xy.length / 2
  const [uma, outra]: [number[], number[]] = [[], []]
  for (let k = 0; k < n; k += 1) {
    const [a, b] = [Math.max(0, k - 1), Math.min(n - 1, k + 1)]
    const [dx, dy] = [xy[b * 2] - xy[a * 2], xy[b * 2 + 1] - xy[a * 2 + 1]]
    const comprido = Math.max(1e-6, Math.hypot(dx, dy))
    const [nx, ny] = [(dy / comprido) * meia, (-dx / comprido) * meia]
    uma.push(xy[k * 2] + nx, xy[k * 2 + 1] + ny)
    outra.unshift(xy[k * 2] - nx, xy[k * 2 + 1] - ny)
  }
  return [{ xy: uma, fechada: false }, { xy: outra, fechada: false }]
}

function linhasDaAgua(agua: Agua, grid: number): LinhaDaMargem[] {
  const meia = (larguraDoRio(agua) * grid) / 2
  if (agua.recorte !== undefined) {
    if (agua.tipo === 'rio') return (agua.recorte.trechos ?? []).flatMap(({ pontos }) => margensDoRio(pontos, meia))
    return (agua.recorte.margens ?? []).map((xy) => ({ xy, fechada: false }))
  }
  const xy = curvaGuardada(agua, grid)
  if (agua.tipo === 'rio') return margensDoRio(xy, meia)
  if (areaComSinal(xy) >= 0) return [{ xy, fechada: true }]
  const aoContrario: number[] = []
  for (let k = xy.length - 2; k >= 0; k -= 2) aoContrario.push(xy[k], xy[k + 1])
  return [{ xy: aoContrario, fechada: true }]
}

/** A faixa em triângulos: de um lado a beira, um palmo para dentro da água; do outro, onde o chão já está seco. */
function faixa({ xy, fechada }: LinhaDaMargem, alcance: number, grid: number): MeshGeometry | null {
  const n = xy.length / 2
  if (n < 2) return null
  const lados: { readonly nx: number; readonly ny: number; readonly comprido: number }[] = []
  for (let k = 0; k < n; k += 1) {
    const b = fechada ? (k + 1) % n : Math.min(n - 1, k + 1)
    const [dx, dy] = [xy[b * 2] - xy[k * 2], xy[b * 2 + 1] - xy[k * 2 + 1]]
    const comprido = Math.hypot(dx, dy)
    lados.push(comprido < 1e-6 ? { nx: 0, ny: 0, comprido: 0 } : { nx: dy / comprido, ny: -dx / comprido, comprido })
  }
  const longe = MACIO * grid
  const total = fechada ? n + 1 : n
  const [posicoes, uvs, indices] = [new Float32Array(total * 4), new Float32Array(total * 4), new Uint32Array((total - 1) * 6)]
  for (let k = 0; k < total; k += 1) {
    const q = k % n
    let [sx, sy] = [0, 0]
    for (const passo of [1, -1]) {
      let andou = 0
      for (let d = 0; andou < longe && d < n; d += 1) {
        const i = passo > 0 ? q + d : q - 1 - d
        if (!fechada && (i < 0 || i > n - 2)) break
        const { nx, ny, comprido } = lados[(i + n * 2) % n]
        const peso = comprido * (1 - andou / longe)
        sx += nx * peso
        sy += ny * peso
        andou += comprido
      }
    }
    const tamanho = Math.max(1e-6, Math.hypot(sx, sy))
    const [ux, uy] = [sx / tamanho, sy / tamanho]
    const [x, y, o] = [xy[q * 2], xy[q * 2 + 1], k * 4]
    posicoes.set([x - ux * POR_BAIXO * grid, y - uy * POR_BAIXO * grid, x + ux * alcance, y + uy * alcance], o)
    uvs.set([0, 0.5, 1, 0.5], o)
    if (k > 0) indices.set([o / 2 - 2, o / 2 - 1, o / 2, o / 2 - 1, o / 2 + 1, o / 2], (k - 1) * 6)
  }
  return new MeshGeometry({ positions: posicoes, uvs, indices })
}

export interface MargemMolhada {
  readonly no: Container
  /** Só refaz quando alguma água, ou a grade, mudou. `true` = há margem à mostra. */
  atualizar: (aguas: readonly Agua[], grid: number) => boolean
}

export function criarMargemMolhada(): MargemMolhada {
  const no = new Container({ label: 'margemMolhada' })
  let desenhadas: readonly Agua[] = []
  let gridDeAntes = 0
  return {
    no,
    atualizar(aguas, grid) {
      const com = aguas.filter((a) => (a.margemMolhada ?? 0) > 0)
      if (grid === gridDeAntes && com.length === desenhadas.length && com.every((a, i) => a === desenhadas[i])) return com.length > 0
      desenhadas = com
      gridDeAntes = grid
      for (const velha of no.removeChildren()) velha.destroy()
      for (const agua of com) {
        const forca = (agua.margemMolhada ?? 0) / 100
        const { cor, alfa } = liquidoDa(agua) === 'lava' ? TORRADO : MOLHADO
        for (const linha of linhasDaAgua(agua, grid)) {
          const geometry = faixa(linha, (ALCANCE.menor + (ALCANCE.maior - ALCANCE.menor) * forca) * grid, grid)
          if (geometry === null) continue
          const malha = new Mesh({ geometry, texture: texturaDoEsfumado() })
          malha.tint = cor
          malha.alpha = alfa * (0.4 + 0.6 * forca)
          malha.eventMode = 'none'
          malha.once('destroyed', () => geometry.destroy())
          no.addChild(malha)
        }
      }
      return com.length > 0
    },
  }
}
