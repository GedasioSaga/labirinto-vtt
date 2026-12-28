/**
 * A IMAGEM NO CHAT (23/12/2026, pedido do dono): a regra que o mestre e a página do jogador fazem igual. A linha do chat
 * leva só duas referências da mídia da mesa (`midia:<id>`, `lib/midia.ts`), a miniatura e a grande: a história da conversa
 * continua leve, e cada tela busca o arquivo quando precisa dele, pelo caminho dos itens, retratos e documentos.
 *
 * Medido em 23/12/2026 (seis fotos de 3840x2400 cortadas em pé, no Chromium): 1600 px em WebP 0,85 dá de 25 a 137 KB, e a
 * miniatura de 320 px, de 3 a 10 KB. A 1600 px um retrato ocupa a altura inteira de uma tela 1440p sem ampliar.
 */
import { isRecord } from '../lib/fio/validar'
import { bytesDoCabecalho } from '../lib/imagem/cabecalhoDaImagem'
import { ehRefDeMidia } from '../lib/midia'

/** O que a linha do chat leva. As duas referências são de arquivos que o MESTRE gerou, nunca do que chegou da rede. */
export interface ImagemDoChat {
  /** A que abre na tela toda. */
  grande: string
  /** A que aparece na conversa. */
  mini: string
  largura: number
  altura: number
  /** O texto da linha é o da página antiga (`TEXTO_SEM_LEGENDA`), não uma legenda: a página nova não o mostra. */
  semLegenda?: true
}

/** Página antiga não conhece a imagem e mostra só o texto: ele nunca pode ficar vazio (a linha vazia é recusada). */
export const TEXTO_SEM_LEGENDA = '(mandou uma imagem)'

export const LADO_DA_GRANDE = 1600
export const LADO_DA_MINIATURA = 320
/** O arquivo de onde a pessoa parte, antes de reduzir: a foto de celular e o print de tela 4K cabem. */
export const ORIGEM_MAX_BYTES = 25 * 1024 * 1024
/** Acima disto, só decodificar já trava o aparelho (64 megapixels = 256 MB na memória). */
export const ORIGEM_MAX_PIXELS = 64_000_000
/** O que viaja da página do jogador ao mestre, já reduzido. */
export const ENVIO_MAX_BYTES = 400 * 1024
/** Folga sobre `LADO_DA_GRANDE`: quem manda mais que isto não é a página. */
export const ENVIO_MAX_LADO = 2048

/**
 * Cada pedaço cabe numa mensagem do jogador (o servidor corta em 64 KB, `PLAYER_MESSAGE_MAX_BYTES`), com sobra para o resto do
 * JSON. Múltiplo de 4: cada pedaço é base64 inteiro.
 */
export const PEDACO_CARACTERES = 45_000
export const PEDACOS_MAX = Math.ceil(Math.ceil(ENVIO_MAX_BYTES / 3) * 4 / PEDACO_CARACTERES)

/** O RITMO, por jogador: quatro seguidas e, depois, uma a cada 15 s. */
export const IMAGENS_SEGUIDAS = 4
export const DESCANSO_POR_IMAGEM_MS = 15_000

/** Onde a imagem vai: os canais em que o jogador já escreve. `mestre` = o sussurro a ele. */
export const DESTINOS_DA_IMAGEM = ['cena', 'global', 'mestre'] as const
export type DestinoDaImagem = (typeof DESTINOS_DA_IMAGEM)[number]

export function ehDestinoDaImagem(value: unknown): value is DestinoDaImagem {
  return DESTINOS_DA_IMAGEM.some((destino) => destino === value)
}

/** Por que a imagem não entrou na conversa. */
export const RECUSAS_DA_IMAGEM = ['desligado', 'ritmo', 'grande', 'tipo', 'estragada', 'sem_ficha', 'sem_cena', 'mudou_de_cena', 'falhou'] as const
export type RecusaDaImagem = (typeof RECUSAS_DA_IMAGEM)[number]

const FRASES: Record<Exclude<RecusaDaImagem, 'ritmo'>, string> = {
  desligado: 'O mestre desligou as imagens dos jogadores.',
  grande: 'Essa imagem é grande demais para a mesa. Escolha uma menor.',
  tipo: 'Só PNG, JPG, WebP ou GIF.',
  estragada: 'Não deu para abrir essa imagem. Tente outra, ou copie de novo.',
  sem_ficha: 'Você está sem ficha agora: as imagens voltam quando o mestre te der uma.',
  sem_cena: 'Sua ficha não está em cena nenhuma. Mande no Global.',
  mudou_de_cena: 'Você trocou de cena antes de a imagem chegar, e ela não saiu. Confira o destino e mande de novo.',
  falhou: 'O mestre não conseguiu guardar a imagem. Tente de novo.',
}

export function fraseDaRecusa(recusa: RecusaDaImagem, esperaMs = DESCANSO_POR_IMAGEM_MS): string {
  if (recusa !== 'ritmo') return FRASES[recusa]
  const segundos = Math.max(1, Math.ceil(esperaMs / 1000))
  return `Muitas imagens seguidas. Dá para mandar outra em ${segundos} ${segundos === 1 ? 'segundo' : 'segundos'}.`
}

/** A imagem de uma linha, da rede ou do disco: forma torta vira `undefined`, e a linha fica só com o texto. */
export function lerImagemDoChat(value: unknown): ImagemDoChat | undefined {
  if (!isRecord(value)) return undefined
  const { grande, mini, largura, altura, semLegenda } = value
  if (!ehRefDeMidia(grande) || !ehRefDeMidia(mini) || !ehLado(largura) || !ehLado(altura)) return undefined
  return { grande, mini, largura, altura, ...(semLegenda === true ? { semLegenda } : {}) }
}

function ehLado(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= ENVIO_MAX_LADO
}

/**
 * "Mostrar esta imagem" (28/12/2026): `abrir` diz à página que esta linha sobe grande agora. Só vale na linha do mestre, com
 * imagem, e só no envelope de quem está na mesa: a linha guardada não a leva, e quem volta não vê a imagem pular de novo.
 */
export function lerAbrir(doMestre: boolean, imagem: ImagemDoChat | undefined, value: unknown): { abrir?: true } {
  return doMestre && imagem !== undefined && value === true ? { abrir: true } : {}
}

/** O pedaço da imagem que aparece, em fração do arquivo (0 a 1), como o quadro do Prelúdio o corta. */
export interface RecorteDaImagem {
  x: number
  y: number
  largura: number
  altura: number
  /** O corte em círculo: o canto fica transparente. */
  redondo?: true
}

/** Menos que isto não é um corte, é um número torto. */
const RECORTE_MIN = 0.001
/** A soma de duas frações passa de 1 na última casa. */
const FOLGA_DA_FRACAO = 1e-6

/** Torto vira `null`: quem pediu um corte não pode receber a imagem inteira, que mostra o que ele tirou. */
export function lerRecorteDaImagem(value: unknown): RecorteDaImagem | null {
  if (!isRecord(value)) return null
  const { x, y, largura, altura, redondo } = value
  if (!ehFracao(x) || !ehFracao(y) || !ehFracao(largura) || !ehFracao(altura)) return null
  if (largura < RECORTE_MIN || altura < RECORTE_MIN || x + largura > 1 + FOLGA_DA_FRACAO || y + altura > 1 + FOLGA_DA_FRACAO) return null
  return { x, y, largura, altura, ...(redondo === true ? { redondo } : {}) }
}

function ehFracao(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1
}

/** O texto da linha: a legenda, ou o recado que a página antiga mostra no lugar da imagem. */
export function textoDaImagem(legenda: string, imagem: ImagemDoChat): { text: string; imagem: ImagemDoChat } {
  const { semLegenda: _antes, ...resto } = imagem
  return legenda === '' ? { text: TEXTO_SEM_LEGENDA, imagem: { ...resto, semLegenda: true } } : { text: legenda, imagem: resto }
}

/**
 * O que chegou da rede, conferido pelos BYTES e antes de decodificar: assinatura de um dos quatro formatos (SVG é texto e
 * nunca passa), peso e as medidas escritas no cabeçalho. `null` = pode decodificar.
 */
export function recusaDosBytes(bytes: Uint8Array): RecusaDaImagem | null {
  if (bytes.length > ENVIO_MAX_BYTES) return 'grande'
  const cabecalho = bytesDoCabecalho(bytes)
  if (cabecalho === null) return 'tipo'
  if (cabecalho.medidas === null) return 'estragada'
  const { largura, altura } = cabecalho.medidas
  return largura > ENVIO_MAX_LADO || altura > ENVIO_MAX_LADO ? 'grande' : null
}

/** O mesmo, para o arquivo que a própria pessoa escolheu: teto maior, porque ele ainda vai ser reduzido. */
export function recusaDaOrigem(bytes: Uint8Array): RecusaDaImagem | null {
  if (bytes.length > ORIGEM_MAX_BYTES) return 'grande'
  const cabecalho = bytesDoCabecalho(bytes)
  if (cabecalho === null) return 'tipo'
  if (cabecalho.medidas === null) return 'estragada'
  return cabecalho.medidas.largura * cabecalho.medidas.altura > ORIGEM_MAX_PIXELS ? 'grande' : null
}

/**
 * A vez de mandar. `ritmo` é o relógio guardado por jogador (`undefined` = nunca mandou); devolve o próximo relógio, ou
 * quanto falta para a próxima. Relógio muito à frente = o da máquina voltou: recomeça.
 */
export function vezDaImagem(ritmo: number | undefined, agora: number): { ritmo: number } | { esperaMs: number } {
  const janela = IMAGENS_SEGUIDAS * DESCANSO_POR_IMAGEM_MS
  const inicio = ritmo !== undefined && ritmo > agora && ritmo - agora <= janela ? ritmo : agora
  const adiantado = inicio - agora - (IMAGENS_SEGUIDAS - 1) * DESCANSO_POR_IMAGEM_MS
  return adiantado > 0 ? { esperaMs: adiantado } : { ritmo: inicio + DESCANSO_POR_IMAGEM_MS }
}
