/**
 * A NEVE RALA refeita (item 16, 23/12/2026). O conselho da arte reprovou a primeira: num campo de 24 x 24 casas as três formas
 * viravam estampa de camuflagem, com manchas do mesmo tamanho em fileiras. Aqui se mede o desenho e o chão que a tela recebe.
 */
import { describe, expect, it } from 'vitest'
import { texturaDoCatalogo } from '../catalogo'
import { pixelsDoLadrilho } from '../ladrilhos'
import { chaoDe, pintarRegiao } from '../meioTermo/chaoNoMundo.testkit'

const FORMAS = ['neve-rala', 'neve-rala-cheia', 'neve-rala-terra'] as const
/** As cores da peça, sem luz: a terra gelada e a neve. */
const TERRA = [165, 161, 172]
const NEVE = [198, 208, 220]
/** Pontos por casa nas duas medidas. */
const NO_DESENHO = 16
const NO_MAPA = 8
/** Pintar as três leva de 1 a 2 s na máquina livre; com ela cheia, os 5 s do padrão não sobram. */
const FOLGA_DE_TEMPO = 20_000

/** 0 = a cor da terra, 1 = a da neve. */
function quantaNeve(px: Uint8ClampedArray, i: number): number {
  let soma = 0
  let total = 0
  for (let k = 0; k < 3; k += 1) {
    soma += (px[i + k] - TERRA[k]) * (NEVE[k] - TERRA[k])
    total += (NEVE[k] - TERRA[k]) ** 2
  }
  return soma / total
}

/** A distância de cada ponto de dentro até o ponto de fora mais perto, com a volta do ladrilho. Duas idas e vindas bastam. */
function ateFora(dentro: readonly boolean[], lado: number): Float32Array {
  const d = Float32Array.from(dentro, (x) => (x ? lado : 0))
  const volta = (k: number): number => (k + lado) % lado
  for (const s of [-1, 1, -1, 1]) {
    for (let n = 0; n < d.length; n += 1) {
      const i = s < 0 ? n : d.length - 1 - n
      const [x, y] = [i % lado, Math.floor(i / lado)]
      const [linha, outra] = [y * lado, volta(y + s) * lado]
      d[i] = Math.min(d[i], d[linha + volta(x + s)] + 1, d[outra + x] + 1, d[outra + volta(x + s)] + Math.SQRT2, d[outra + volta(x - s)] + Math.SQRT2)
    }
  }
  return d
}

/** Que parte da área das manchas mora em cada grossura, em casas: onde cabe um disco daquele tamanho e não cabe o seguinte. */
function porGrossura(dentro: readonly boolean[], lado: number): number[] {
  const fundo = ateFora(dentro, lado)
  const area = dentro.filter(Boolean).length
  const cabe = [0.25, 0.5, 1, 1.5, 2, 2.75, 3.5].map((grossura) => {
    const raio = (grossura / 2) * NO_DESENHO
    const doMeio = ateFora(Array.from(fundo, (f) => f < raio), lado)
    return dentro.filter((x, i) => x && doMeio[i] < raio + 0.5).length / area
  })
  return [1, ...cabe].map((c, i) => c - (cabe[i] ?? 0))
}

/** A neve de 48 x 48 casas do mapa, um valor por oitavo de casa. No nível 2 a casa tem 16 px, e o pedaço, 16 casas. */
function neveNoMapa(id: string): { readonly lado: number; readonly neve: Float64Array } {
  const { largura, rgba } = pintarRegiao({ ...chaoDe(id), manchas: false }, 0, 0, 3, 3, 2)
  const lado = 48 * NO_MAPA
  const passo = largura / lado
  const neve = new Float64Array(lado * lado)
  for (let y = 0; y < largura; y += 1) {
    for (let x = 0; x < largura; x += 1) neve[Math.floor(y / passo) * lado + Math.floor(x / passo)] += quantaNeve(rgba, (y * largura + x) * 4) / passo ** 2
  }
  return { lado, neve }
}

/** Quanto o mapa se parece com ele mesmo (dx, dy) casas adiante: 1 = igual, 0 = nada a ver. */
function parecido({ lado, neve }: ReturnType<typeof neveNoMapa>, dx: number, dy: number): number {
  const media = neve.reduce((s, n) => s + n, 0) / neve.length
  let [juntos, aqui, la] = [0, 0, 0]
  for (let y = 0; y < lado - dy * NO_MAPA; y += 1) {
    for (let x = 0; x < lado - dx * NO_MAPA; x += 1) {
      const a = neve[y * lado + x] - media
      const b = neve[(y + dy * NO_MAPA) * lado + x + dx * NO_MAPA] - media
      juntos += a * b
      aqui += a * a
      la += b * b
    }
  }
  return juntos / Math.sqrt(aqui * la)
}

describe('Neve rala sem estampa de camuflagem (item 16, conselho da arte)', () => {
  it('as manchas são de tamanhos misturados: menos da metade da área mora numa grossura só', () => {
    // Na primeira era 58% no meio a meio, 51% nos buracos da quase toda neve e 62% nas manchas da quase toda terra.
    for (const id of FORMAS) {
      const textura = texturaDoCatalogo(id)
      if (textura === null) throw new Error(`${id} sumiu do catálogo`)
      const lado = (textura.casas ?? 0) * NO_DESENHO
      const px = pixelsDoLadrilho(textura.cor, lado)
      // O que se vê como mancha é o que há de menos: na quase toda neve, a terra.
      const mancha = Array.from({ length: lado * lado }, (_, i) => quantaNeve(px, i * 4) > 0.5 === (id !== 'neve-rala-cheia'))
      expect(Math.max(...porGrossura(mancha, lado)), id).toBeLessThan(0.48)
    }
  }, FOLGA_DE_TEMPO)

  it('não anda em fileira, e o mapa tem zonas: 8 casas adiante o chão é outro, e há área de quase só neve e de quase só terra', () => {
    for (const id of FORMAS) {
      const mapa = neveNoMapa(id)
      // Na primeira, 8 casas adiante estava a mesma mancha: de 0,65 a 0,74 nas três.
      for (const [dx, dy] of [[8, 0], [0, 8], [8, 8]]) expect(parecido(mapa, dx, dy), `${id} a ${dx}, ${dy}`).toBeLessThan(0.4)
      const zonas: number[] = []
      const janela = 8 * NO_MAPA
      for (let y = 0; y + janela <= mapa.lado; y += janela / 2) {
        for (let x = 0; x + janela <= mapa.lado; x += janela / 2) {
          let soma = 0
          for (let j = 0; j < janela; j += 1) for (let i = 0; i < janela; i += 1) soma += mapa.neve[(y + j) * mapa.lado + x + i]
          zonas.push(soma / janela ** 2)
        }
      }
      // Na primeira, a janela de 8 casas mais nevada passava a menos nevada em 0,30, 0,31 e 0,22.
      expect(Math.max(...zonas) - Math.min(...zonas), `${id}: zonas`).toBeGreaterThan(0.34)
    }
  }, FOLGA_DE_TEMPO)
})
