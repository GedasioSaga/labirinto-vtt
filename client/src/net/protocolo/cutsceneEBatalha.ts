/** A abertura da batalha, a largada combinada da cutscene e a cutscene em vídeo: as mensagens e os leitores (saíram do `protocol.ts`, Fase 3). */

// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { isRecord } from '../../lib/fio/validar'
import { ehIdDeVideo } from '../../lib/midia'

/** Teto do id da transição de batalha e do texto dela, em caracteres. */
export const BATALHA_TRANSICAO_MAX = 64
export const BATALHA_TEXTO_MAX = 40

/**
 * MODO BATALHA (B4): a abertura da batalha que o jogador e a tela da mesa tocam (ver `HostMessage`).
 * `texto` ausente = abertura sem nome (a cena do pacote não põe mais "Royals" no lugar, desde
 * 28/10/2026). Vazio nunca vai no fio: `textoCurto` o recusa e derrubaria o aviso inteiro no
 * jogador, inclusive no de versão antiga.
 */
export interface BatalhaIniciadaMessage {
  type: 'batalha.iniciada'
  transicao?: string
  texto?: string
  /** LARGADA COMBINADA: o número deste preparo (ver `CutsceneTocarMessage`). Ausente = toca ao ficar pronta. */
  preparo?: number
  /**
   * LARGADA COMBINADA: de quanto em quanto tempo (ms) a tela que ainda carrega manda
   * `cutscene.carregando`. Ausente = mestre que não ouve a batida (versão anterior): a tela não manda.
   */
  batidaMs?: number
}

/** A batida `cutscene.carregando` que o mestre pode pedir: nem rajada, nem tão rara que pareça tela muda. */
export const BATIDA_DE_CUTSCENE_MIN_MS = 250
export const BATIDA_DE_CUTSCENE_MAX_MS = 2000

/**
 * LARGADA COMBINADA da abertura (09/11/2026, "deixe tudo carregado primeiro para aí sim tocar"):
 * com `preparo` no `batalha.iniciada`, quem recebe prepara a cena, responde `cutscene.pronta` e só
 * toca no `cutscene.tocar` do mesmo número (ou no teto dele, se a ordem não chegar). A conta mora
 * em `transicoes/largada.ts`. Aditivo: jogador antigo ignora o campo e a ordem, e toca ao receber;
 * mestre antigo não manda `preparo`, e o jogador novo toca assim que estiver pronto.
 */
export interface CutsceneTocarMessage {
  type: 'cutscene.tocar'
  preparo: number
}

/**
 * Do jogador (ou da TV) ao mestre: a cena do `preparo` está carregada aqui. FORA da união
 * `PlayerMessage`, como o `som.falhou`: a ponte do mestre lê antes (`lerCutscenePronta`) e a
 * sessão nunca a vê.
 */
export interface CutsceneProntaMessage {
  type: 'cutscene.pronta'
  preparo: number
}

function ehPreparoDeCutscene(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/** Valida a ordem de tocar que o jogador (ou a TV) recebe. */
export function lerCutsceneTocar(value: unknown): CutsceneTocarMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.tocar' || !ehPreparoDeCutscene(value.preparo)) return null
  return { type: 'cutscene.tocar', preparo: value.preparo }
}

/** Valida o "pronta" que chega ao mestre (e o que o jogador manda, antes de sair). */
export function lerCutscenePronta(value: unknown): CutsceneProntaMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.pronta' || !ehPreparoDeCutscene(value.preparo)) return null
  return { type: 'cutscene.pronta', preparo: value.preparo }
}

/**
 * Do jogador (ou da TV) ao mestre, a cada `batidaMs` enquanto a cena do `preparo` carrega: "estou
 * viva, ainda não pronta". A mesa espera a tela viva até um teto maior que o da tela muda
 * (`transicoes/largada.ts`). FORA da união `PlayerMessage`, como o `cutscene.pronta`. Só sai para
 * o mestre que pediu a batida (`batidaMs` no `batalha.iniciada`).
 */
export interface CutsceneCarregandoMessage {
  type: 'cutscene.carregando'
  preparo: number
}

/** Valida o "carregando" que chega ao mestre (e o que o jogador manda, antes de sair). */
export function lerCutsceneCarregando(value: unknown): CutsceneCarregandoMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.carregando' || !ehPreparoDeCutscene(value.preparo)) return null
  return { type: 'cutscene.carregando', preparo: value.preparo }
}

/**
 * AQUECER PELA INTENÇÃO (09/11/2026): o mestre escolheu a abertura e ainda não confirmou. Quem
 * recebe baixa e pré-compila a cena com a página ociosa (`transicoes/aquecimento.ts`), para o
 * preparo de verdade caber folgado no prazo da largada. Não toca nada. Jogador antigo ignora.
 */
export interface CutsceneAquecerMessage {
  type: 'cutscene.aquecer'
  /** Id da abertura de batalha, como o `transicao` do `batalha.iniciada`. */
  abertura: string
}

/** Valida o pedido de aquecer (mestre e jogador usam o mesmo). */
export function lerCutsceneAquecer(value: unknown): CutsceneAquecerMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.aquecer' || !textoCurto(value.abertura, BATALHA_TRANSICAO_MAX)) return null
  return { type: 'cutscene.aquecer', abertura: value.abertura }
}

/**
 * CUTSCENE EM VÍDEO (14/11/2026). O mestre dispara um vídeo (mp4/webm da mídia da mesa, servido
 * por `/media/<id>` com `Range`); cada tela (jogador e TV) baixa o arquivo INTEIRO, avisa o
 * andamento (`cutscene.video.progresso`) e, no fim, `cutscene.video.pronta`. O vídeo só toca no
 * `cutscene.video.tocar`, quando todas ficaram prontas ou o mestre largou ("Tocar agora"); sem
 * prazo (`transicoes/largada.ts`, `combinarLargadaSemPrazo`). Quem entra com o vídeo já tocando
 * recebe o `preparar` com `jaLargou` e assiste do início assim que baixar. O jogador não pula; o
 * mestre para para todos (`cutscene.video.parar`). Jogador antigo ignora as três.
 */
export interface CutsceneVideoPrepararMessage {
  type: 'cutscene.video.preparar'
  /** O número desta exibição: as respostas e as ordens só valem para ele. */
  exibicao: number
  /** `<sha256>.<mp4|webm>`, o id da mídia da mesa. */
  video: string
  /** Sempre `CUTSCENE_SEM_TITULO`: o `preparar` chega minutos antes do vídeo, e o nome dele contaria o que vem. */
  titulo: string
  /** A mesa já largou: baixar e tocar do início, sem esperar ordem. */
  jaLargou?: boolean
}

export interface CutsceneVideoTocarMessage {
  type: 'cutscene.video.tocar'
  exibicao: number
}

export interface CutsceneVideoPararMessage {
  type: 'cutscene.video.parar'
  exibicao: number
}

/** Do jogador (e da TV) ao mestre: quanto do vídeo já chegou (0 a 100) ou que a baixa falhou de vez. FORA da `PlayerMessage`. */
export interface CutsceneVideoProgressoMessage {
  type: 'cutscene.video.progresso'
  exibicao: number
  pct: number
  falhou?: boolean
}

/** O vídeo inteiro chegou a esta tela. FORA da `PlayerMessage`. */
export interface CutsceneVideoProntaMessage {
  type: 'cutscene.video.pronta'
  exibicao: number
}

/** O vídeo terminou nesta tela (chegou ao fim). FORA da `PlayerMessage`. */
export interface CutsceneVideoFimMessage {
  type: 'cutscene.video.fim'
  exibicao: number
}

export type CutsceneVideoDoJogador = CutsceneVideoProgressoMessage | CutsceneVideoProntaMessage | CutsceneVideoFimMessage

/** Título do vídeo na mesa e na Galeria, em caracteres. */
export const CUTSCENE_TITULO_MAX = 80

/** O título que vai no `preparar`. O campo fica no fio porque o jogador de versão antiga recusa a mensagem sem ele. */
export const CUTSCENE_SEM_TITULO = 'Cutscene'
export { ehIdDeVideo }

/** Valida o `preparar` que o jogador recebe (e que o mestre monta antes de mandar). */
export function lerCutsceneVideoPreparar(value: unknown): CutsceneVideoPrepararMessage | null {
  if (!isRecord(value) || value.type !== 'cutscene.video.preparar' || !ehPreparoDeCutscene(value.exibicao)) return null
  if (!ehIdDeVideo(value.video) || !textoCurto(value.titulo, CUTSCENE_TITULO_MAX)) return null
  if (value.jaLargou !== undefined && typeof value.jaLargou !== 'boolean') return null
  return { type: 'cutscene.video.preparar', exibicao: value.exibicao, video: value.video, titulo: value.titulo, ...(value.jaLargou === true ? { jaLargou: true } : {}) }
}

/** Valida a ordem de tocar ou de parar o vídeo (as duas só levam o número da exibição). */
export function lerCutsceneVideoOrdem(value: unknown): CutsceneVideoTocarMessage | CutsceneVideoPararMessage | null {
  if (!isRecord(value) || !ehPreparoDeCutscene(value.exibicao)) return null
  if (value.type === 'cutscene.video.tocar') return { type: 'cutscene.video.tocar', exibicao: value.exibicao }
  if (value.type === 'cutscene.video.parar') return { type: 'cutscene.video.parar', exibicao: value.exibicao }
  return null
}

/** Valida o que a tela manda ao mestre sobre o vídeo (andamento, pronta, fim). */
export function lerCutsceneVideoDoJogador(value: unknown): CutsceneVideoDoJogador | null {
  if (!isRecord(value) || !ehPreparoDeCutscene(value.exibicao)) return null
  const exibicao = value.exibicao
  if (value.type === 'cutscene.video.pronta') return { type: 'cutscene.video.pronta', exibicao }
  if (value.type === 'cutscene.video.fim') return { type: 'cutscene.video.fim', exibicao }
  if (value.type !== 'cutscene.video.progresso') return null
  const pct = value.pct
  if (typeof pct !== 'number' || !Number.isInteger(pct) || pct < 0 || pct > 100) return null
  if (value.falhou !== undefined && typeof value.falhou !== 'boolean') return null
  return { type: 'cutscene.video.progresso', exibicao, pct, ...(value.falhou === true ? { falhou: true } : {}) }
}

/** Texto curto não vazio, sem quebra de linha, até `max` caracteres. */
function textoCurto(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\r\n]/.test(value)
}

/** Valida o aviso de batalha iniciada (mestre e jogador usam o mesmo). Campo torto derruba a mensagem. */
export function lerBatalhaIniciada(value: unknown): BatalhaIniciadaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.iniciada') return null
  if (value.transicao !== undefined && !textoCurto(value.transicao, BATALHA_TRANSICAO_MAX)) return null
  if (value.texto !== undefined && !textoCurto(value.texto, BATALHA_TEXTO_MAX)) return null
  const msg: BatalhaIniciadaMessage = { type: 'batalha.iniciada' }
  if (typeof value.transicao === 'string') msg.transicao = value.transicao
  if (typeof value.texto === 'string') msg.texto = value.texto.trim()
  // O `preparo` só combina a largada, nunca decide se a abertura toca: torto ou sem animação, cai só ele.
  if (msg.transicao !== undefined && ehPreparoDeCutscene(value.preparo)) msg.preparo = value.preparo
  // A batida só existe com o preparo; fora da faixa, cai só ela (a tela fica sem avisar "carregando").
  const batida = value.batidaMs
  if (msg.preparo !== undefined && typeof batida === 'number' && Number.isFinite(batida) && batida >= BATIDA_DE_CUTSCENE_MIN_MS && batida <= BATIDA_DE_CUTSCENE_MAX_MS) msg.batidaMs = batida
  return msg
}
