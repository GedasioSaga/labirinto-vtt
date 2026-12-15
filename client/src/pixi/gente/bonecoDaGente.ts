import { CanvasSource, Rectangle, Texture } from 'pixi.js'
import { CARAS_DO_FIGURANTE, lerAparencia } from '../../lib/vida/gente/aparencia'
import type { LugarDaGente } from '../../types/mapa/vida'
import { desenharBoneco } from './desenhoDoBoneco'

/**
 * O BONECO DA GENTE DE FUNDO: o figurante do protótipo aprovado (`docs/design/imersao/rotina/arte.js`, `figurante`),
 * com a arte final do R1.3 (o desenho mora em `desenhoDoBoneco.ts`). Nunca um disco: o conselho pediu gente que se
 * lê como gente até em 10 px.
 *
 * As texturas nascem uma vez por LUGAR, na primeira pessoa daquele lugar que aparece: um atlas de 8 roupas x 5 peles
 * (512 x 320), uma célula por cara. Todo boneco é um sprite de um atlas: o mestre e a jogadora reaproveitam as mesmas
 * texturas, e o Pixi junta tudo em poucos lotes. O lugar e a cara saem da aparência do fio (`lib/vida/gente/aparencia.ts`).
 */

/** O boneco ocupa 0,9 casa; o ponto da ficha (0,45 ; 0,47) é o meio da casa, como no protótipo. */
export const LADO_DO_BONECO_CASAS = 0.9
export const ANCORA_X = 0.45 / LADO_DO_BONECO_CASAS
export const ANCORA_Y = 0.47 / LADO_DO_BONECO_CASAS
/** Pixels de cada célula do atlas: nítido até uns 70 px por casa na tela. */
const PX_DO_CARIMBO = 64
const COLUNAS_DO_ATLAS = 8

/** A marca "?" e "!" sobre a cabeça: 1 casa de largo, de 1,4 a 0,4 casa acima do meio da ficha. */
export const LADO_DA_MARCA_CASAS = 1
const TOPO_DA_MARCA = -1.4
export const ANCORA_Y_DA_MARCA = -TOPO_DA_MARCA / LADO_DA_MARCA_CASAS
const LATAO = '#f3ba66'
const BRASA = '#e2645a'
const TINTA_ESCURA = '#15110c'

export type SinalDaMarca = '?' | '!'

/** A marca do protótipo (`arte.js`, `marca`): o bico, a bola de latão (ou brasa) e o sinal, com a origem no meio da ficha. */
function desenharMarca(q: CanvasRenderingContext2D, sinal: SinalDaMarca): void {
  q.fillStyle = sinal === '!' ? BRASA : LATAO
  q.strokeStyle = TINTA_ESCURA
  q.lineWidth = 0.07
  q.beginPath()
  q.moveTo(-0.13, -0.72)
  q.lineTo(0, -0.5)
  q.lineTo(0.13, -0.72)
  q.closePath()
  q.fill()
  q.beginPath()
  q.arc(0, -0.98, 0.36, 0, Math.PI * 2)
  q.fill()
  q.stroke()
  q.fillStyle = TINTA_ESCURA
  q.font = "800 0.6px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"
  q.textAlign = 'center'
  q.textBaseline = 'middle'
  q.fillText(sinal, 0, -0.97)
}

/** Um canvas 2D; sem documento (teste em node) ou sem contexto (jsdom), `null`. */
function novaTela(largura: number, altura: number): { tela: HTMLCanvasElement; q: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  const q = tela.getContext('2d')
  return q === null ? null : { tela, q }
}

/** Os 40 bonecos de um lugar, num atlas só. Sem canvas (teste), todos são `Texture.WHITE`. */
function atlasDoLugar(lugar: LugarDaGente): readonly Texture[] {
  const linhas = Math.ceil(CARAS_DO_FIGURANTE / COLUNAS_DO_ATLAS)
  const atlas = novaTela(COLUNAS_DO_ATLAS * PX_DO_CARIMBO, linhas * PX_DO_CARIMBO)
  if (atlas === null) return Array.from({ length: CARAS_DO_FIGURANTE }, () => Texture.WHITE)
  const escala = PX_DO_CARIMBO / LADO_DO_BONECO_CASAS
  const { q, tela } = atlas
  for (let cara = 0; cara < CARAS_DO_FIGURANTE; cara += 1) {
    q.save()
    q.translate((cara % COLUNAS_DO_ATLAS) * PX_DO_CARIMBO, Math.floor(cara / COLUNAS_DO_ATLAS) * PX_DO_CARIMBO)
    q.scale(escala, escala)
    q.translate(0.45, 0.47)
    desenharBoneco(q, lugar, cara)
    q.restore()
  }
  const fonte = new CanvasSource({ resource: tela, scaleMode: 'linear', autoGenerateMipmaps: true })
  return Array.from(
    { length: CARAS_DO_FIGURANTE },
    (_, cara) =>
      new Texture({ source: fonte, frame: new Rectangle((cara % COLUNAS_DO_ATLAS) * PX_DO_CARIMBO, Math.floor(cara / COLUNAS_DO_ATLAS) * PX_DO_CARIMBO, PX_DO_CARIMBO, PX_DO_CARIMBO) }),
  )
}

const atlasProntos = new Map<LugarDaGente, readonly Texture[]>()
let marcasProntas: Readonly<Record<SinalDaMarca, Texture>> | null = null

/** A textura do boneco de uma aparência do fio (o atlas do lugar nasce na primeira vez). */
export function texturaDoBoneco(aparencia: number): Texture {
  const { lugar, cara } = lerAparencia(aparencia)
  let atlas = atlasProntos.get(lugar)
  if (atlas === undefined) {
    atlas = atlasDoLugar(lugar)
    atlasProntos.set(lugar, atlas)
  }
  return atlas[cara] ?? Texture.WHITE
}

/** As marcas "?" e "!", feitas na primeira vez. Sem canvas (teste), `Texture.WHITE`. */
export function texturasDasMarcas(): Readonly<Record<SinalDaMarca, Texture>> {
  if (marcasProntas !== null) return marcasProntas
  const marcasTela = novaTela(PX_DO_CARIMBO * 2, PX_DO_CARIMBO)
  if (marcasTela === null) {
    marcasProntas = { '?': Texture.WHITE, '!': Texture.WHITE }
    return marcasProntas
  }
  const sinais: readonly SinalDaMarca[] = ['?', '!']
  sinais.forEach((sinal, i) => {
    const { q } = marcasTela
    q.save()
    q.translate(i * PX_DO_CARIMBO, 0)
    q.scale(PX_DO_CARIMBO / LADO_DA_MARCA_CASAS, PX_DO_CARIMBO / LADO_DA_MARCA_CASAS)
    q.translate(0.5, -TOPO_DA_MARCA)
    desenharMarca(q, sinal)
    q.restore()
  })
  const fonte = new CanvasSource({ resource: marcasTela.tela, scaleMode: 'linear', autoGenerateMipmaps: true })
  marcasProntas = {
    '?': new Texture({ source: fonte, frame: new Rectangle(0, 0, PX_DO_CARIMBO, PX_DO_CARIMBO) }),
    '!': new Texture({ source: fonte, frame: new Rectangle(PX_DO_CARIMBO, 0, PX_DO_CARIMBO, PX_DO_CARIMBO) }),
  }
  return marcasProntas
}

/** O lado do carimbo em pixels de textura (para a escala do sprite). */
export const PX_DA_TEXTURA = PX_DO_CARIMBO
