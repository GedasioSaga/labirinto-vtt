/**
 * A MANCHA DE CÉLULAS: uma cor por célula do mapa, em telhas. A cor lisa que se vê antes de o azulejo pintado chegar e o escuro da
 * caverna são assim. Num mapa de 1.000 de lado são 4 milhões de células: numa textura só, cada gesto pintava e mandava à placa 16 MB.
 *
 * Só a telha em que algo mudou é pintada de novo. A de uma cor só é um pixel esticado, e a transparente nem existe. A telha leva uma
 * célula da vizinha de cada lado: a cor continua lisa de uma para a outra, como se fosse uma folha.
 */
import { BufferImageSource, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import type { MedidaDaMalha } from '../regras/caverna/malha'

/** Lado da telha, em células. */
export const LADO_DA_TELHA = 256
const FOLGA = 1

/** Um retângulo de células: `i1` e `j1` já ficam de fora. */
export type CelulasDaMancha = readonly [i0: number, j0: number, i1: number, j1: number]
export interface TintaDasCelulas {
  /** A cor do retângulo inteiro, se for uma só; `null` = são várias, ou não se sabe. É o que poupa as telhas lisas de um mapa enorme. */
  readonly umaSo: (celulas: CelulasDaMancha) => number | null
  /** Escreve em `px`, que chega zerado, fileira por fileira, a cor (RGBA já vezes a opacidade) de cada célula do retângulo. */
  readonly pintar: (px: Uint32Array, celulas: CelulasDaMancha) => void
}

export interface ManchaDeCelulas {
  /** Um por cópia: todas mostram as mesmas telhas. */
  readonly nos: readonly Container[]
  /** `mudou` null = tudo. `lado`: o da célula, na unidade de quem põe o nó no palco. Devolve quantas telhas pintou. */
  readonly pintar: (medida: MedidaDaMalha, lado: number, mudou: readonly CelulasDaMancha[] | null, tinta: TintaDasCelulas) => number
  /** Veste de novo as telhas que já existem: mudou a cor ou a força, e não as células. */
  readonly vestir: () => void
  readonly limpar: () => void
  readonly destruir: () => void
}

interface Telha {
  readonly textura: Texture
  readonly sprites: readonly Sprite[]
}

const texturaDe = (px: Uint32Array, largura: number, altura: number, quadro?: Rectangle): Texture =>
  new Texture({
    source: new BufferImageSource({ resource: new Uint8Array(px.buffer, px.byteOffset, px.byteLength), width: largura, height: altura, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }),
    ...(quadro === undefined ? {} : { frame: quadro }),
  })

/** `copias`: em quantos lugares do palco a mesma mancha aparece. `vestir`: o que cada cópia tem de próprio (a mistura, a cor). */
export function criarManchaDeCelulas(copias = 1, vestir: (sprite: Sprite, copia: number) => void = () => undefined): ManchaDeCelulas {
  const nos = Array.from({ length: copias }, () => new Container())
  const telhas = new Map<number, Telha>()
  let feita: (MedidaDaMalha & { readonly lado: number }) | null = null

  function tirar(chave: number): void {
    const velha = telhas.get(chave)
    if (velha === undefined) return
    telhas.delete(chave)
    for (const sprite of velha.sprites) sprite.destroy()
    velha.textura.destroy(true)
  }
  function limpar(): void {
    for (const chave of [...telhas.keys()]) tirar(chave)
    feita = null
  }

  function por(chave: number, [i0, j0, i1, j1]: CelulasDaMancha, { L, A }: MedidaDaMalha, lado: number, tinta: TintaDasCelulas): void {
    tirar(chave)
    const comFolga: CelulasDaMancha = [Math.max(0, i0 - FOLGA), Math.max(0, j0 - FOLGA), Math.min(L, i1 + FOLGA), Math.min(A, j1 + FOLGA)]
    const [largura, altura] = [comFolga[2] - comFolga[0], comFolga[3] - comFolga[1]]
    const cor = tinta.umaSo(comFolga)
    if (cor === 0) return
    const lisa = cor !== null
    const px = new Uint32Array(lisa ? 0 : largura * altura)
    if (!lisa) tinta.pintar(px, comFolga)
    const [w, h] = [i1 - i0, j1 - j0]
    const textura = lisa ? texturaDe(Uint32Array.of(cor), 1, 1) : texturaDe(px, largura, altura, new Rectangle(i0 - comFolga[0], j0 - comFolga[1], w, h))
    const sprites = nos.map((no, copia) => {
      const sprite = new Sprite(textura)
      sprite.position.set(i0 * lado, j0 * lado)
      sprite.scale.set((lisa ? w : 1) * lado, (lisa ? h : 1) * lado)
      vestir(sprite, copia)
      no.addChild(sprite)
      return sprite
    })
    telhas.set(chave, { textura, sprites })
  }

  return {
    nos,
    pintar({ L, A }, lado, mudou, tinta) {
      const nova = mudou === null || feita === null || feita.L !== L || feita.A !== A || feita.lado !== lado
      if (nova) limpar()
      feita = { L, A, lado }
      let quantas = 0
      const colunas = Math.ceil(L / LADO_DA_TELHA)
      for (let j = 0; j < A; j += LADO_DA_TELHA) {
        for (let i = 0; i < L; i += LADO_DA_TELHA) {
          const dela: CelulasDaMancha = [i, j, Math.min(L, i + LADO_DA_TELHA), Math.min(A, j + LADO_DA_TELHA)]
          if (!nova && mudou !== null && !mudou.some(([i0, j0, i1, j1]) => i0 < dela[2] + FOLGA && i1 > i - FOLGA && j0 < dela[3] + FOLGA && j1 > j - FOLGA)) continue
          por((j / LADO_DA_TELHA) * colunas + i / LADO_DA_TELHA, dela, { L, A }, lado, tinta)
          quantas += 1
        }
      }
      return quantas
    },
    vestir() {
      for (const { sprites } of telhas.values()) sprites.forEach(vestir)
    },
    limpar,
    destruir() {
      limpar()
      for (const no of nos) if (!no.destroyed) no.destroy({ children: true })
    },
  }
}
