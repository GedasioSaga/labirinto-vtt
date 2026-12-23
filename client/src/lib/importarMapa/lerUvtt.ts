/**
 * LER O MAPA PRONTO (22/12/2026, item 27): o texto de um `.dd2vtt` ou `.uvtt` (Universal VTT) vira as peças que o programa
 * usa, em casas e com a origem já descontada. Pura: não toca em disco nem em imagem.
 *
 * O formato, conferido num arquivo de exemplo aberto: JSON com `resolution` (origem e tamanho em casas), `line_of_sight` e
 * `objects_line_of_sight` (linhas de pontos), `portals` (`bounds` = as duas pontas, `closed`), `lights` (alcance em casas,
 * cor `aarrggbb`) e `image` em base64. Peça torta fica de fora e é contada; só o que impede o mapa de existir é recusa.
 */
import { ehNumeroFinito, isRecord } from '../fio/validar'
import { MAP_SIDE_MAX } from '../mapFactory'
import { tipoDosBytes } from '../midia'

export interface PontoEmCasas {
  readonly x: number
  readonly y: number
}

export interface PassagemUvtt {
  readonly de: PontoEmCasas
  readonly ate: PontoEmCasas
  readonly fechada: boolean
}

export interface LuzUvtt {
  readonly x: number
  readonly y: number
  readonly alcance: number
  readonly forca: number
  /** `#rrggbb`. */
  readonly cor: string
}

export interface MapaUvtt {
  /** Em casas. */
  readonly largura: number
  readonly altura: number
  readonly linhas: readonly (readonly PontoEmCasas[])[]
  readonly passagens: readonly PassagemUvtt[]
  readonly luzes: readonly LuzUvtt[]
  readonly imagem: Uint8Array
  readonly extensao: 'png' | 'jpg' | 'webp'
  /** Peças tortas que ficaram de fora. */
  readonly ignorados: number
}

export type LeituraDoUvtt = { readonly ok: true; readonly mapa: MapaUvtt } | { readonly ok: false; readonly erro: string }

const NAO_E_MAPA = 'Este arquivo não é um mapa .dd2vtt nem .uvtt: não deu para ler o conteúdo.'
const SEM_TAMANHO = 'Falta o tamanho do mapa neste arquivo.'
const GRADE_TORTA = 'O tamanho da grade deste arquivo está torto.'
const SEM_IMAGEM = 'Este arquivo não traz a imagem do mapa. Exporte de novo com a imagem dentro.'
const IMAGEM_DE_OUTRO_TIPO = 'A imagem deste arquivo não é PNG, JPG nem WebP.'

/** A cor da ferramenta Luz: a de quem veio sem cor que se leia. */
const COR_DE_FABRICA = '#ffaa33'
const ALCANCE_DE_FABRICA = 5
const FORCA_DE_FABRICA = 1
/** Menor que isto, em casas, a passagem é um ponto: não abre nem fecha nada. */
const MENOR_PASSAGEM = 0.05

const recusa = (erro: string): LeituraDoUvtt => ({ ok: false, erro })

/** "900" ou "32,5": o número como se escreve aqui. */
const emTexto = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',')

function lerJson(texto: string): Record<string, unknown> | null {
  try {
    // Alguns programas gravam a marca de ordem dos bytes no começo, e o JSON não a aceita.
    const lido: unknown = JSON.parse(texto.replace(/^\uFEFF/, ''))
    return isRecord(lido) ? lido : null
  } catch {
    return null
  }
}

/** O ponto do arquivo, já contado a partir do canto do mapa. */
function lerPonto(valor: unknown, origem: PontoEmCasas): PontoEmCasas | null {
  if (!isRecord(valor) || !ehNumeroFinito(valor.x) || !ehNumeroFinito(valor.y)) return null
  return { x: valor.x - origem.x, y: valor.y - origem.y }
}

/** Lista ausente vale como vazia: nem todo programa grava as quatro. */
const comoLista = (valor: unknown): readonly unknown[] => (Array.isArray(valor) ? valor : [])

/** `aarrggbb` (o opaco vem na frente), `rrggbb`, com ou sem `#`. */
function lerCor(valor: unknown): string {
  const digitos = typeof valor === 'string' ? valor.trim().replace(/^#/, '').toLowerCase() : ''
  if (/^[0-9a-f]{8}$/.test(digitos)) return `#${digitos.slice(2)}`
  return /^[0-9a-f]{6}$/.test(digitos) ? `#${digitos}` : COR_DE_FABRICA
}

function lerImagem(valor: unknown): Pick<MapaUvtt, 'imagem' | 'extensao'> | string {
  if (typeof valor !== 'string' || valor.trim() === '') return SEM_IMAGEM
  // Alguns programas gravam a imagem como data: URL inteiro.
  const base64 = valor.startsWith('data:') ? valor.slice(valor.indexOf(',') + 1) : valor
  try {
    const imagem = Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0))
    const extensao = tipoDosBytes(imagem)
    return extensao === null || extensao === 'gif' ? IMAGEM_DE_OUTRO_TIPO : { imagem, extensao }
  } catch {
    return IMAGEM_DE_OUTRO_TIPO
  }
}

/** Lê cada peça da lista e separa as que serviram; as outras só contam. */
function lerCada<T>(lista: readonly unknown[], ler: (valor: unknown) => T | null): { boas: T[]; tortas: number } {
  const boas = lista.map(ler).filter((peca): peca is T => peca !== null)
  return { boas, tortas: lista.length - boas.length }
}

export function lerUvtt(texto: string): LeituraDoUvtt {
  const dados = lerJson(texto)
  if (dados === null || (dados.resolution === undefined && dados.image === undefined && dados.line_of_sight === undefined)) return recusa(NAO_E_MAPA)

  const resolucao = isRecord(dados.resolution) ? dados.resolution : {}
  const tamanho = isRecord(resolucao.map_size) ? resolucao.map_size : {}
  const { x: largura, y: altura } = tamanho
  if (!ehNumeroFinito(largura) || !ehNumeroFinito(altura) || largura <= 0 || altura <= 0) return recusa(SEM_TAMANHO)
  if (!ehNumeroFinito(resolucao.pixels_per_grid) || resolucao.pixels_per_grid <= 0) return recusa(GRADE_TORTA)
  if (largura > MAP_SIDE_MAX || altura > MAP_SIDE_MAX) {
    return recusa(`Este mapa tem ${emTexto(largura)} × ${emTexto(altura)} casas. O limite é ${MAP_SIDE_MAX} de cada lado.`)
  }
  const imagem = lerImagem(dados.image)
  if (typeof imagem === 'string') return recusa(imagem)

  const origem = lerPonto(resolucao.map_origin, { x: 0, y: 0 }) ?? { x: 0, y: 0 }
  const linhas = lerCada([...comoLista(dados.line_of_sight), ...comoLista(dados.objects_line_of_sight)], (valor) => {
    const pontos = lerCada(comoLista(valor), (p) => lerPonto(p, origem))
    return pontos.tortas === 0 && pontos.boas.length >= 2 ? pontos.boas : null
  })
  const passagens = lerCada(comoLista(dados.portals), (valor): PassagemUvtt | null => {
    const [de, ate] = comoLista(isRecord(valor) ? valor.bounds : undefined).map((p) => lerPonto(p, origem))
    if (!isRecord(valor) || de === undefined || de === null || ate === undefined || ate === null) return null
    if (Math.hypot(ate.x - de.x, ate.y - de.y) < MENOR_PASSAGEM) return null
    return { de, ate, fechada: valor.closed !== false }
  })
  const luzes = lerCada(comoLista(dados.lights), (valor): LuzUvtt | null => {
    const lugar = isRecord(valor) ? lerPonto(valor.position, origem) : null
    if (!isRecord(valor) || lugar === null) return null
    return {
      ...lugar,
      alcance: ehNumeroFinito(valor.range) && valor.range > 0 ? valor.range : ALCANCE_DE_FABRICA,
      forca: ehNumeroFinito(valor.intensity) ? valor.intensity : FORCA_DE_FABRICA,
      cor: lerCor(valor.color),
    }
  })

  return {
    ok: true,
    mapa: {
      largura,
      altura,
      linhas: linhas.boas,
      passagens: passagens.boas,
      luzes: luzes.boas,
      ...imagem,
      ignorados: linhas.tortas + passagens.tortas + luzes.tortas,
    },
  }
}
