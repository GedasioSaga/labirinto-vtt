/**
 * O CHÃO NA PRÉVIA DO TAMANHO (29/12/2026): a miniatura pinta a peça de Chão na cor lisa dela, mesmo com material ou textura por cima. Aqui
 * o piso vira uma grade de amostras, e cada trecho igual sai na cor média do que o mestre vê ali. A textura importada pelo mestre é
 * uma imagem: quem chama lê a cor dela (`corDaImportada.ts`).
 */
import { texturaDoCatalogo } from '../../texturas/catalogo'
import type { MapData, RegionPoint } from '../../types/map'
import { contextoDeCamadas } from '../camadas/consulta'
import { consultaDoChaoPintado } from '../chaoPintado'
import { pieceBounds, pieceDistance } from '../floorSdf'
import { MATERIAIS_DO_CHAO } from '../terrenoDoChao'
import { mapaDoPiso } from '../pisos'

/** Um traço por cor, em px de mundo. */
export interface TrechoDoChao {
  readonly d: string
  readonly color: string
}

/** Amostras por lado, no máximo: a prévia tem poucas centenas de pixels. */
const AMOSTRAS = 120
/** Amostras por lado do ladrilho, para a cor média da textura. */
const LADO_DA_MEDIA = 8

const medias = new Map<string, string>()

/** A cor média do ladrilho. `null` = o catálogo não a tem. */
function corMedia(id: string): string | null {
  const guardada = medias.get(id)
  if (guardada !== undefined) return guardada
  const textura = texturaDoCatalogo(id)
  if (textura === null) return null
  const soma = [0, 0, 0]
  for (let i = 0; i < LADO_DA_MEDIA * LADO_DA_MEDIA; i += 1) {
    const cor = textura.cor(((i % LADO_DA_MEDIA) + 0.5) / LADO_DA_MEDIA, (Math.floor(i / LADO_DA_MEDIA) + 0.5) / LADO_DA_MEDIA)
    soma[0] += (cor >> 16) & 255
    soma[1] += (cor >> 8) & 255
    soma[2] += cor & 255
  }
  const media = `#${soma.map((canal) => Math.round(canal / (LADO_DA_MEDIA * LADO_DA_MEDIA)).toString(16).padStart(2, '0')).join('')}`
  medias.set(id, media)
  return media
}

/** `null` = importada que ainda não foi lida: o chão fica na cor da miniatura. */
const corDoChao = (id: string, importadas: ReadonlyMap<string, string>): string | null => importadas.get(id) ?? MATERIAIS_DO_CHAO.find((material) => material.textura === id)?.amostra ?? corMedia(id)

/** Que textura o ponto mostra: a do material da peça de Chão que o cobre, que fica por cima, senão a pintada. */
function texturaNoPonto(map: MapData): (p: RegionPoint) => string | null {
  const { mestreVe } = contextoDeCamadas(map)
  const pecas = mestreVe('chao') ? map.floor.filter((peca) => peca.hidden !== true).map((peca) => ({ peca, caixa: pieceBounds(peca) })) : []
  const pintada = consultaDoChaoPintado(mestreVe('terreno') ? map.texturas : undefined, map.regions, map.drawings)
  return (p) => {
    for (let i = pecas.length - 1; i >= 0; i -= 1) {
      const { peca, caixa } = pecas[i]
      if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY || pieceDistance(peca, p.x, p.y) > 0) continue
      return (peca.op === 'add' ? peca.material : undefined) ?? pintada(p)
    }
    return pintada(p)
  }
}

const SEM_IMPORTADAS: ReadonlyMap<string, string> = new Map()

/** O chão do piso com material ou textura, nas cores dele. O liso não entra: a cor da miniatura já é a certa. `importadas`: a cor de cada textura do mestre, pelo id. */
export function chaoDaPrevia(cena: MapData, piso: number, importadas = SEM_IMPORTADAS): TrechoDoChao[] {
  const map = mapaDoPiso(cena, piso)
  if (map.texturas === undefined && !map.floor.some((peca) => peca.material !== undefined)) return []
  // O passo cabe um número inteiro de vezes na casa (ou o contrário): o chão que segue a grade sai com a beira no lugar.
  const casas = Math.max(map.width, map.height)
  const passo = casas <= AMOSTRAS ? map.grid / Math.floor(AMOSTRAS / casas) : map.grid * Math.ceil(casas / AMOSTRAS)
  const [colunas, linhas] = [Math.ceil((map.width * map.grid) / passo), Math.ceil((map.height * map.grid) / passo)]
  const textura = texturaNoPonto(map)
  const trechos = new Map<string, string>()
  const fechar = (cor: string | null, de: number, ate: number, linha: number): void => {
    if (cor === null) return
    const largura = (ate - de) * passo
    trechos.set(cor, `${trechos.get(cor) ?? ''}M${de * passo} ${linha * passo}h${largura}v${passo}h${-largura}z`)
  }
  for (let linha = 0; linha < linhas; linha += 1) {
    let [cor, de]: [string | null, number] = [null, 0]
    for (let coluna = 0; coluna < colunas; coluna += 1) {
      const id = textura({ x: (coluna + 0.5) * passo, y: (linha + 0.5) * passo })
      const aqui = id === null ? null : corDoChao(id, importadas)
      if (aqui === cor) continue
      fechar(cor, de, coluna, linha)
      ;[cor, de] = [aqui, coluna]
    }
    fechar(cor, de, colunas, linha)
  }
  return [...trechos].map(([color, d]) => ({ color, d }))
}
