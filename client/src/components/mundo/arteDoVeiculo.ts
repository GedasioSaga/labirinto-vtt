/**
 * O DESENHO DO VEÍCULO para o mapa do mundo: o mesmo da cena, visto de cima, numa imagem pequena que vai dentro do mapa. A ficha redonda usa a
 * imagem dela. O pintor dos móveis só baixa aqui, quando o mestre viaja com um veículo.
 */
import { convertFileSrc } from '@tauri-apps/api/core'
import { ARTE_MAXIMA } from '../../regras/mundo/veiculoNaViagem'
import { frenteDoObjeto } from '../../regras/veiculo/corpo'
import type { Prop, Token } from '../../types/map'

const LADO = 192, LADO_DO_DISCO = 128
/** Do melhor para o mais leve: fica a primeira que cabe. */
const TENTATIVAS: readonly [number, number][] = [[1, 0.86], [1, 0.7], [0.7, 0.7], [0.5, 0.6]]
export interface ArteDoVeiculo { arte: string; frente: number; disco?: true }

function papel(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h))
  const g = c.getContext('2d')
  if (!g) throw new Error('A tela não deu um papel para desenhar.')
  return { c, g }
}
function emTexto(c: HTMLCanvasElement): string | null {
  for (const [e, q] of TENTATIVAS) {
    const menor = papel(c.width * e, c.height * e)
    menor.g.drawImage(c, 0, 0, menor.c.width, menor.c.height)
    const arte = menor.c.toDataURL('image/webp', q)
    if (arte.length <= ARTE_MAXIMA) return arte
  }
  return null
}
async function daPeca(objeto: Prop): Promise<string | null> {
  const [{ chaveDoMovel }, { pintarMovel }, { G }] = await Promise.all([import('../../pixi/moveis/chaveDoMovel'), import('../../texturas/meioTermo/moveis'), import('../../texturas/meioTermo/moveis/contexto')])
  const chave = chaveDoMovel({ ...objeto, rotation: 0 }, 1, 1)
  if (!chave) return null
  const { limites: { W, H }, pixels } = pintarMovel(chave.desenho, LADO / (Math.max(chave.desenho.casasW, chave.desenho.casasH) * G)), { c, g } = papel(W, H)
  g.putImageData(new ImageData(new Uint8ClampedArray(pixels), W, H), 0, 0)
  return emTexto(c)
}
async function doDisco(caminho: string): Promise<string | null> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = caminho.startsWith('data:') ? caminho : convertFileSrc(caminho)
  await img.decode()
  const { c, g } = papel(LADO_DO_DISCO, LADO_DO_DISCO), e = Math.max(LADO_DO_DISCO / img.naturalWidth, LADO_DO_DISCO / img.naturalHeight), w = img.naturalWidth * e, h = img.naturalHeight * e
  g.beginPath(); g.arc(LADO_DO_DISCO / 2, LADO_DO_DISCO / 2, LADO_DO_DISCO / 2, 0, 6.29); g.clip()
  g.drawImage(img, (LADO_DO_DISCO - w) / 2, (LADO_DO_DISCO - h) / 2, w, h)
  return emTexto(c)
}
/** `null` = este veículo não tem desenho que sirva, e o grupo segue como bandeira. */
export async function arteDoVeiculo({ corpo, image }: Pick<Token, 'corpo' | 'image'>): Promise<ArteDoVeiculo | null> {
  try {
    if (corpo) { const arte = await daPeca(corpo.objeto); return arte ? { arte, frente: frenteDoObjeto(corpo.objeto) } : null }
    const arte = image ? await doDisco(image) : null
    return arte ? { arte, frente: 0, disco: true } : null
  } catch {
    // Imagem que sumiu do disco: a viagem continua, com a bandeira.
    return null
  }
}
