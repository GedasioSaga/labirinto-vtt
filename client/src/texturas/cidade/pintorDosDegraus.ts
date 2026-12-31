/**
 * OS DEGRAUS da cidade em terraços (P66), com a conta do protótipo: a encosta de pedra no pé de cada muralha que segura um chão mais alto que o
 * de fora, e a sombra larga que ela joga no terraço de baixo. É só desenho: quem anda não sobe nem desce.
 */
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, sorte, suave, type Ponto } from '../../regras/cidade/contas'
import { PORTAO, TORRE } from '../../regras/cidade/modelos'
import type { PecaDoMuro } from '../../types/mapa/cidade'
import type { Azulejo } from './pintor'
import type { FerramentasDoPintor } from './pintorDaMuralha'

/** A encosta sai do muro e desce em talude, em casas. */
const TALUDE = 3.4
const PEDRA = [139, 130, 118] as const // as const: os três canais
const FORCA_DA_SOMBRA = 0.5
/** Quanto a sombra do degrau passa da altura dele. */
const ALONGA = 1.3
/** Altura e comprimento de cada bloco de pedra. */
const [FIADA, BLOCO] = [0.8, 1.7]
const LONGE = 99

/** Até onde a peça com este degrau pinta, em casas: quem repinta por caixa usa esta folga. */
export const folgaDoDegrau = (altura: number): number => Math.abs(altura) * ALONGA + TALUDE + 2

interface Trecho {
  readonly a: Ponto
  readonly b: Ponto
  readonly u: Ponto
  readonly r: number
  readonly alto: number
  /** 1 = o chão mais baixo fica à esquerda de quem anda de `a` para `b`, na tela. */
  readonly fora: number
  readonly s: number
  /** No portão passa a rua: ele só faz sombra. */
  readonly portao: boolean
}

export interface PintorDosDegraus {
  trocar: (muro: readonly PecaDoMuro[]) => void
  temAqui: (T: Azulejo) => boolean
  pintarEncosta: (T: Azulejo) => void
  sombrear: (T: Azulejo) => void
}

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]

export function criarPintorDosDegraus({ lado, cadaPixel, por, escurecer, ruido }: Pick<FerramentasDoPintor, 'lado' | 'cadaPixel' | 'por' | 'escurecer' | 'ruido'>): PintorDosDegraus {
  let trechos = new Blocos<Trecho>(16)
  /** Os rascunhos só nascem no primeiro degrau: são 1,3 MB. */
  let rascunho: { readonly longe: Float32Array; readonly alto: Float32Array; readonly rumoX: Float32Array; readonly rumoY: Float32Array; readonly aoLongo: Float32Array } | null = null
  const rascunhos = () => (rascunho ??= { longe: new Float32Array(lado * lado), alto: new Float32Array(lado * lado), rumoX: new Float32Array(lado * lado), rumoY: new Float32Array(lado * lado), aoLongo: new Float32Array(lado * lado) })

  function trocar(muro: readonly PecaDoMuro[]): void {
    trechos = new Blocos(16)
    for (const [tipo, x, y, giro, comp, largura, altura = 0] of muro) {
      if (altura === 0 || tipo === TORRE) continue
      const u: Ponto = [Math.cos(giro), Math.sin(giro)]
      const [a, b]: readonly [Ponto, Ponto] = [[x - (u[0] * comp) / 2, y - (u[1] * comp) / 2], [x + (u[0] * comp) / 2, y + (u[1] * comp) / 2]]
      trechos.por(caixaDosPontos([a, b], folgaDoDegrau(altura)), { a, b, u, r: largura / 2, alto: Math.abs(altura), fora: Math.sign(altura), s: a[0] * u[0] + a[1] * u[1], portao: tipo === PORTAO })
    }
  }

  /** De cada pixel até o muro mais perto, contado só para fora dele: negativo é o lado de dentro, e no portão a encosta não entra. */
  function medir(T: Azulejo, comPortao: boolean): void {
    const { longe, alto, rumoX, rumoY, aoLongo } = rascunhos()
    longe.fill(LONGE)
    for (const { a, b, u: [ux, uy], r, alto: h, fora, s, portao } of trechos.perto(T.caixa)) {
      cadaPixel(T, caixaDosPontos([a, b], h * ALONGA + TALUDE + 1), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) - r
        if (d >= Math.abs(longe[q])) return
        const lado = ((y - a[1]) * ux - (x - a[0]) * uy) * fora
        longe[q] = lado > 0 && (comPortao || !portao) ? d : -Math.max(0.01, d)
        alto[q] = h
        rumoX[q] = -uy * fora
        rumoY[q] = ux * fora
        aoLongo[q] = s + entre((x - a[0]) * ux + (y - a[1]) * uy, 0, comprimento(b[0] - a[0], b[1] - a[1]))
      })
    }
  }

  function pintarEncosta(T: Azulejo): void {
    medir(T, false)
    const { longe, rumoX, rumoY, aoLongo } = rascunhos()
    cadaPixel(T, T.caixa, (q, x, y) => {
      const d = longe[q]
      if (d < -0.4 || d > TALUDE + 1) return
      const fim = TALUDE + ruido(x * 0.5, y * 0.5) * 0.9 + ruido(x * 1.9, y * 1.9) * 0.35
      const cobre = 1 - suave(fim - 0.5, fim, d)
      if (cobre <= 0) return
      const fiada = Math.floor(d / FIADA)
      const k = aoLongo[q] / BLOCO + (fiada % 2) * 0.5
      const junta = Math.min(k - Math.floor(k), 1 - (k - Math.floor(k)), (d / FIADA - fiada) * 0.6)
      const daLuz = -(rumoX[q] * SX + rumoY[q] * SY)
      const luz = (0.86 + sorte(17, fiada, Math.floor(k)) * 0.16 + daLuz * 0.2 - 0.12 * (1 - d / TALUDE)) * (1 - 0.22 * (1 - suave(0, 0.1 + T.passo, junta)) * entre(1.5 - T.passo * 3, 0, 1)) + ruido(x * 2.3, y * 2.3) * 0.1
      por(q, PEDRA[0] * luz, PEDRA[1] * luz, PEDRA[2] * luz, cobre)
    })
  }

  /** Por cima dos telhados do terraço de baixo: comprida do lado que dá as costas para o sol. */
  function sombrear(T: Azulejo): void {
    medir(T, true)
    const { longe, alto, rumoX, rumoY } = rascunhos()
    for (let q = 0; q < longe.length; q += 1) {
      const d = longe[q]
      if (d < 0 || d === LONGE) continue
      const comprida = alto[q] * (rumoX[q] * SX + rumoY[q] * SY)
      const f = comprida > 0.4 ? (1 - suave(comprida * 0.72, comprida + 0.6, d)) * FORCA_DA_SOMBRA : 0
      const forca = Math.max(f, (1 - suave(0, 1.6, d)) * 0.3)
      if (forca > 0.01) escurecer(q, forca)
    }
  }

  return { trocar, temAqui: (T) => trechos.perto(T.caixa).length > 0, pintarEncosta, sombrear }
}
