/**
 * AS JANELAS E AS PORTAS DE UMA FACE da fachada, em casas (Cidade viva, A2). Puro: só a conta de onde cada vão cai, com os
 * números do protótipo aprovado (`docs/design/imersao/populacao/predio.js`, `fachada`). x cresce ao longo da face, da ponta oeste
 * para a leste; y desce do topo da parede ao chão. Quem pinta é `pintarFachada.ts`.
 */

/** Cada janela pede esta largura de parede. */
const LARGURA_POR_JANELA = 1.4
/** Face mais estreita que isto (o lado de uma sala redonda, um degrau da planta) sai lisa. */
export const FACE_COM_JANELA = 1.1
/** No térreo, a janela a menos disto do meio da porta não cabe. */
const LONGE_DA_PORTA = 0.95
/** Fração do andar: a altura da janela e onde o topo dela fica, contado do piso para cima. */
const ALTO_DA_JANELA = 0.46
const TOPO_DA_JANELA = 0.72
const LARGURA_MAXIMA_DA_JANELA = 0.5
const LARGURA_POR_ANDAR = 0.55
const ALTO_DA_PORTA_POR_ANDAR = 0.8
const ALTO_MAXIMO_DA_PORTA = 0.82
/** A porta desenhada, por mais larga que seja a do mapa: um portão de 3 casas não vira uma folha só de 3 casas. */
const LARGURA_MAXIMA_DA_FOLHA = 1.6
/** O vão do mapa vai de batente a batente; a folha pintada deixa isto de cada lado. */
const FOLGA_DO_BATENTE = 0.1

/** Uma porta do mapa nesta face, ao longo dela, em casas. */
export interface PortaNaFace {
  readonly de: number
  readonly ate: number
  /** A cor própria da porta no mapa, `#rrggbb`; `null` = a madeira de sempre. */
  readonly cor: string | null
}

export interface FaceComVaos {
  readonly largura: number
  readonly altura: number
  /** Casas por andar; 0 = a altura está desligada na cena, e não há parede para furar. */
  readonly porAndar: number
  readonly portas: readonly PortaNaFace[]
  /**
   * Só a torre do templo: os andares do corpo na frente dela, que não têm janela própria. O último trecho dela é o do sino.
   */
  readonly andaresTapados?: number
}

export interface Vao {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
}

export interface VaosDaFace {
  readonly janelas: readonly Vao[]
  readonly portas: readonly (Vao & { readonly cor: string | null })[]
  readonly sino: Vao | null
}

export function vaosDaFace({ largura, altura, porAndar, portas, andaresTapados }: FaceComVaos): VaosDaFace {
  if (!(porAndar > 0 && altura > 0 && largura > 0)) return { janelas: [], portas: [], sino: null }
  const alturaDaPorta = Math.min(ALTO_DA_PORTA_POR_ANDAR * porAndar, ALTO_MAXIMO_DA_PORTA)
  const pintadas = portas.map(({ de, ate, cor }) => {
    const folha = Math.min(Math.max(0, ate - de) - 2 * FOLGA_DO_BATENTE, LARGURA_MAXIMA_DA_FOLHA)
    return { x: (de + ate) / 2 - folha / 2, y: altura - alturaDaPorta, largura: folha, altura: alturaDaPorta, cor }
  }).filter((p) => p.largura > 0)
  const daTorre = andaresTapados !== undefined
  const janelas: Vao[] = []
  if (largura >= FACE_COM_JANELA) {
    const quantas = Math.max(1, Math.floor(largura / LARGURA_POR_JANELA))
    const passo = largura / quantas
    const alto = ALTO_DA_JANELA * porAndar
    const largo = Math.min(LARGURA_MAXIMA_DA_JANELA, LARGURA_POR_ANDAR * porAndar)
    // Na torre, só o andar logo acima do corpo: o resto é o sino.
    const primeiro = andaresTapados ?? 0
    const ultimo = daTorre ? primeiro + 1 : Math.round(altura / porAndar)
    for (let andar = primeiro; andar < ultimo; andar += 1) {
      const y = altura - andar * porAndar - TOPO_DA_JANELA * porAndar
      for (let i = 0; i < quantas; i += 1) {
        const meio = passo * (i + 0.5)
        if (andar === 0 && portas.some((p) => Math.abs(meio - (p.de + p.ate) / 2) < LONGE_DA_PORTA)) continue
        janelas.push({ x: meio - largo / 2, y, largura: largo, altura: alto })
      }
    }
  }
  const sino = daTorre ? { x: largura / 2 - 0.35, y: 0.42 * porAndar, largura: 0.7, altura: 0.95 * porAndar } : null
  return { janelas, portas: pintadas, sino }
}
