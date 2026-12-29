import { CanvasSource, Rectangle, Texture } from 'pixi.js'
import { CARAS_DO_FIGURANTE, lerAparencia } from '../../lib/vida/gente/aparencia'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { LugarDaGente } from '../../types/mapa/vida'
import { desenharBoneco, desenharBonecoDeitado, desenharBonecoSentado } from './desenhoDoBoneco'

/**
 * O BONECO DA GENTE DE FUNDO: o figurante do protótipo aprovado (`docs/design/imersao/rotina/arte.js`, `figurante`),
 * com a arte final do R1.3 (o desenho mora em `desenhoDoBoneco.ts`). Nunca um disco: o conselho pediu gente que se
 * lê como gente até em 10 px.
 *
 * As texturas nascem por LUGAR e por TAMANHO NA TELA: um atlas de 8 roupas x 5 peles, uma célula por cara, pintado no
 * tamanho em que o boneco aparece (o pixel inteiro mais perto de 0,9 casa na tela, `degrauDoCarimbo`). Assim a textura
 * cai 1:1 na tela, sem mipmap, como o carimbo do protótipo (`arte.js`, `figurante`: `tam = round(esc * 0.9)`): a volta 3
 * do conselho achou o boneco borrado com o atlas de 64 px reduzido pelo mipmap. A camada pede o tamanho do zoom de
 * agora; cada lugar guarda os últimos 4 tamanhos. O lugar e a cara saem da aparência do fio (`lib/vida/gente/aparencia.ts`).
 * Com zona (Cidade viva, parte 6, fatia e), o padrão também sai do fio, e o atlas é por lugar e padrão. Na cena moderna, o
 * atlas é outro: o da roupa de hoje (`trajeDeHoje.ts`).
 */

/** O boneco ocupa 0,9 casa; o ponto da ficha (0,45 ; 0,47) é o meio da casa, como no protótipo. */
export const LADO_DO_BONECO_CASAS = 0.9
export const ANCORA_X = 0.45 / LADO_DO_BONECO_CASAS
export const ANCORA_Y = 0.47 / LADO_DO_BONECO_CASAS
const COLUNAS_DO_ATLAS = 8
/** O carimbo vai de 10 px (abaixo disso o boneco é um ponto) a 192 px na tela (o atlas, então, tem 1.536 x 960). */
const MENOR_CARIMBO_PX = 10
const MAIOR_CARIMBO_PX = 192
/** Quantos tamanhos cada lugar (e a marca) guarda: o do zoom de agora e os últimos, para ir e voltar sem repintar. */
const TAMANHOS_GUARDADOS = 4

/** O lado do carimbo, em px do aparelho, para um lado na tela: o pixel inteiro mais perto, entre 10 e 192. */
export function degrauDoCarimbo(ladoNaTelaPx: number): number {
  if (!Number.isFinite(ladoNaTelaPx)) return MENOR_CARIMBO_PX
  return Math.min(MAIOR_CARIMBO_PX, Math.max(MENOR_CARIMBO_PX, Math.round(ladoNaTelaPx)))
}

/** A marca "?" e "!" sobre a cabeça: 1 casa de largo, de 1,4 a 0,4 casa acima do meio da ficha. */
export const LADO_DA_MARCA_CASAS = 1
const TOPO_DA_MARCA = -1.4
export const ANCORA_Y_DA_MARCA = -TOPO_DA_MARCA / LADO_DA_MARCA_CASAS
/** O que `desenharMarca` pinta de fato nela (o círculo com o contorno e o bico), em casas do meio da ficha: o balão da fala não o tapa. */
export const MARCA_DESENHADA_CASAS = { meiaLargura: 0.4, topo: -1.38, pe: -0.5 } as const
const LATAO = '#f3ba66'
const BRASA = '#e2645a'
const TINTA_ESCURA = '#15110c'

export type SinalDaMarca = '?' | '!'

/** Em pé, sentado (Cidade viva, C4) ou deitado na cama (o morador, 26/12/2026). */
export type PosturaDoBoneco = 'emPe' | 'sentado' | 'deitado'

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

/**
 * Os 40 bonecos de um lugar (com o padrão da zona, na paleta dele), num atlas só, com a célula de `px` px. Sem canvas
 * (teste), todos são `Texture.WHITE`.
 */
function atlasDoLugar(lugar: LugarDaGente, padrao: PadraoDaZona | undefined, px: number, postura: PosturaDoBoneco, moderno: boolean): readonly Texture[] {
  const linhas = Math.ceil(CARAS_DO_FIGURANTE / COLUNAS_DO_ATLAS)
  const atlas = novaTela(COLUNAS_DO_ATLAS * px, linhas * px)
  if (atlas === null) return Array.from({ length: CARAS_DO_FIGURANTE }, () => Texture.WHITE)
  const escala = px / LADO_DO_BONECO_CASAS
  const { q, tela } = atlas
  for (let cara = 0; cara < CARAS_DO_FIGURANTE; cara += 1) {
    q.save()
    q.translate((cara % COLUNAS_DO_ATLAS) * px, Math.floor(cara / COLUNAS_DO_ATLAS) * px)
    q.scale(escala, escala)
    q.translate(0.45, 0.47)
    if (postura === 'sentado') desenharBonecoSentado(q, lugar, cara, padrao, moderno)
    else if (postura === 'deitado') desenharBonecoDeitado(q, lugar, cara, padrao, moderno)
    else desenharBoneco(q, lugar, cara, true, padrao, moderno)
    q.restore()
  }
  // Sem mipmap: a célula já tem o tamanho da tela. O mipmap tirava a média do atlas de 64 px e borrava o contorno.
  const fonte = new CanvasSource({ resource: tela, scaleMode: 'linear', autoGenerateMipmaps: false })
  return Array.from(
    { length: CARAS_DO_FIGURANTE },
    (_, cara) => new Texture({ source: fonte, frame: new Rectangle((cara % COLUNAS_DO_ATLAS) * px, Math.floor(cara / COLUNAS_DO_ATLAS) * px, px, px) }),
  )
}

/** Solta as texturas de um atlas que saiu da guarda (a branca do teste fica). */
function soltar(texturas: readonly Texture[]): void {
  const fonte = texturas[0]?.source
  if (fonte === undefined || fonte === Texture.WHITE.source) return
  for (const t of texturas) t.destroy(false)
  fonte.destroy()
}

/**
 * O pronto do tamanho `px`, ou feito agora. A guarda é por ordem de chegada: passou de 4 tamanhos, o mais velho é solto.
 * A camada troca todos os bonecos de tamanho de uma vez, então nenhum sprite fica com o atlas solto.
 */
function guardado<T>(guarda: Map<number, T>, px: number, fazer: () => T, largar: (v: T) => void): T {
  const pronto = guarda.get(px)
  if (pronto !== undefined) return pronto
  const novo = fazer()
  guarda.set(px, novo)
  if (guarda.size > TAMANHOS_GUARDADOS) {
    const [maisVelho] = guarda.keys()
    const velho = maisVelho === undefined ? undefined : guarda.get(maisVelho)
    if (maisVelho !== undefined) guarda.delete(maisVelho)
    if (velho !== undefined) largar(velho)
  }
  return novo
}

/**
 * Os atlas prontos, por LUGAR, PADRÃO da zona e época (a chave é o lugar sozinho sem zona, `lugar|padrão` com zona, e `|hoje` no fim na cena moderna):
 * a gente de uma zona rica e a de uma pobre do mesmo lugar ficam em atlas diferentes, cada um só com as roupas dele.
 */
/** O atlas SENTADO e o DEITADO de cada lugar (e padrão) só nascem quando alguém de lá senta ou deita. */
const atlasProntos: Readonly<Record<PosturaDoBoneco, Map<string, Map<number, readonly Texture[]>>>> = { emPe: new Map(), sentado: new Map(), deitado: new Map() }
const marcasProntas = new Map<number, Readonly<Record<SinalDaMarca, Texture>>>()

/** A textura do boneco de uma aparência do fio, com o lado de `px` px na tela (`degrauDoCarimbo`), na postura dele. */
export function texturaDoBoneco(aparencia: number, px: number, postura: PosturaDoBoneco = 'emPe'): Texture {
  const { lugar, cara, padrao, moderno = false } = lerAparencia(aparencia)
  const prontos = atlasProntos[postura]
  const chave = `${padrao === undefined ? lugar : `${lugar}|${padrao}`}${moderno ? '|hoje' : ''}`
  let doLugar = prontos.get(chave)
  if (doLugar === undefined) {
    doLugar = new Map()
    prontos.set(chave, doLugar)
  }
  const lado = degrauDoCarimbo(px)
  const atlas = guardado(doLugar, lado, () => atlasDoLugar(lugar, padrao, lado, postura, moderno), soltar)
  return atlas[cara] ?? Texture.WHITE
}

/** As marcas "?" e "!" de `px` px de lado na tela. Sem canvas (teste), `Texture.WHITE`. */
export function texturasDasMarcas(px: number): Readonly<Record<SinalDaMarca, Texture>> {
  const lado = degrauDoCarimbo(px)
  return guardado(marcasProntas, lado, () => pintarAsMarcas(lado), (m) => soltar([m['?'], m['!']]))
}

function pintarAsMarcas(px: number): Readonly<Record<SinalDaMarca, Texture>> {
  const marcasTela = novaTela(px * 2, px)
  if (marcasTela === null) return { '?': Texture.WHITE, '!': Texture.WHITE }
  const sinais: readonly SinalDaMarca[] = ['?', '!']
  sinais.forEach((sinal, i) => {
    const { q } = marcasTela
    q.save()
    q.translate(i * px, 0)
    q.scale(px / LADO_DA_MARCA_CASAS, px / LADO_DA_MARCA_CASAS)
    q.translate(0.5, -TOPO_DA_MARCA)
    desenharMarca(q, sinal)
    q.restore()
  })
  const fonte = new CanvasSource({ resource: marcasTela.tela, scaleMode: 'linear', autoGenerateMipmaps: false })
  return {
    '?': new Texture({ source: fonte, frame: new Rectangle(0, 0, px, px) }),
    '!': new Texture({ source: fonte, frame: new Rectangle(px, 0, px, px) }),
  }
}
