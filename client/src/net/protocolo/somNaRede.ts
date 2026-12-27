/** Os sons ao vivo no fio: as mensagens do mestre, o `som.falhou` do jogador e os leitores (saíram do `protocol.ts`, Fase 3). */

import { ehIdDeAudio } from '../../lib/midia'
import { ehVideoDoYoutube, PARTES_DOS_SONS, type ParteDosSons, type VideoDoYoutube } from '../../lib/sons/biblioteca'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehNumeroFinito as isFiniteNumber, isRecord } from '../../lib/fio/validar'

// ───────────────────────────────────────────────────────────────────────────
// SONS AO VIVO (Sistema 4, fatia F4; `docs/planos/sons-ao-vivo-2026-10-23.md`)
// ───────────────────────────────────────────────────────────────────────────

/** Instância de um toque: id opaco, curto e sem nada que vire caminho ou HTML. */
const FORMA_DA_INSTANCIA_DE_SOM = /^[A-Za-z0-9_-]{1,80}$/
/** Teto do `deslocamentoS` (uma semana): o loop longo continua cabendo, o número absurdo não. */
export const SOM_DESLOCAMENTO_MAX_S = 7 * 24 * 60 * 60
/** Teto do fade do `som.parar`: o padrão do motor é 150 ms. */
export const SOM_FADE_MAX_MS = 10_000
/** Quantos áudios um `som.precarregar` leva no máximo (os favoritos pequenos). */
export const SOM_PRECARGA_MAX = 32

/**
 * A fonte como atravessa a rede: só o id do áudio guardado (`<sha256>.<ext>`,
 * o mesmo nome que `/sons/<id>` serve). Nunca o nome do efeito, a pasta, a
 * `ref` do disco do mestre ou um caminho. YouTube (F6): só o id de 11
 * caracteres do vídeo e o trecho em segundos; nunca o link colado nem o nome.
 * O áudio do YouTube não passa pelo servidor da sala: cada aparelho abre o
 * player dele. Jogador antigo recusa o `som.tocar` com YouTube inteiro (fonte
 * de tipo que ele não conhece) e segue com o resto.
 *
 * Arquivo com trecho (29/10/2026): `inicioS` e `fimS`, de A até B, na mesma
 * forma do YouTube; ausentes = o som inteiro (o `som.tocar` de antes, sem
 * campo novo). O jogador de antes desta versão monta a fonte só com `tipo` e
 * `midia` e ignora o resto (`parseFonteDeSomNaRede` dele): toca o som
 * inteiro, sem quebrar.
 */
export type FonteDeSomNaRede = { tipo: 'arquivo'; midia: string; inicioS?: number; fimS?: number } | { tipo: 'youtube'; video: VideoDoYoutube; inicioS?: number; fimS?: number }

/**
 * Toca `fonte` como `instancia`; a mesma instância tocando antes é trocada por
 * esta. `deslocamentoS`: o loop pego no meio (quem entrou depois), contado de
 * A quando a fonte tem trecho; no loop, o jogador dá a volta pelo tamanho do
 * trecho (o arquivo inteiro, sem trecho). O nome do efeito NÃO vai: não estraga surpresa.
 *
 * `parte` (23/12/2026): de que parte da aba Sons o mestre tocou, para o jogador
 * regular a música ambiente e os efeitos em separado (`regras/canaisDeSom.ts`).
 * Só uma de duas palavras fixas; nunca o nome da pasta nem do som. Ausente = o
 * mestre até a 0.6.58, e o jogador deduz. A página de antes ignora o campo.
 */
export interface SomTocarMessage {
  type: 'som.tocar'
  instancia: string
  fonte: FonteDeSomNaRede
  volume: number
  loop: boolean
  parte?: ParteDosSons
  deslocamentoS?: number
}

export interface SomPararMessage {
  type: 'som.parar'
  instancia: string
  fadeMs?: number
}

export interface SomPararTudoMessage {
  type: 'som.pararTudo'
}

export interface SomVolumeMessage {
  type: 'som.volume'
  instancia: string
  volume: number
}

/** Traz os bytes antes do clique (os favoritos pequenos, ao receber o mapa: F5). Desde 27/12/2026, só os que já tocaram na sala. */
export interface SomPrecarregarMessage {
  type: 'som.precarregar'
  midias: string[]
}

/** Do mestre ao jogador e à tela da mesa. Nunca no sentido contrário. */
export type SomHostMessage = SomTocarMessage | SomPararMessage | SomPararTudoMessage | SomVolumeMessage | SomPrecarregarMessage

/** Por que o som não tocou no aparelho: lista fechada (a do motor, `lib/sons/aoVivo/motor.ts`). */
export const MOTIVOS_DA_FALHA_DO_SOM = ['sem-gesto', 'atrasado', 'nao-carregou', 'fonte-invalida', 'fonte-sem-suporte', 'limite-de-loops', 'youtube-bloqueado', 'youtube-indisponivel'] as const
export type MotivoDaFalhaDoSom = (typeof MOTIVOS_DA_FALHA_DO_SOM)[number]

/**
 * Do jogador (ou da TV) ao mestre: aquele toque não soou aqui. O "não tocou
 * para N" do botão. FORA da união `PlayerMessage` de propósito: a sessão nunca
 * a vê (a ponte do mestre lê antes, com `parseSomFalhou`), e a `routeMessage`
 * da sessão cobre a união inteira.
 */
export interface SomFalhouMessage {
  type: 'som.falhou'
  instancia: string
  motivo: MotivoDaFalhaDoSom
}

export function ehInstanciaDeSom(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DA_INSTANCIA_DE_SOM.test(value)
}

function ehVolumeDeSom(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1
}

function ehMotivoDaFalhaDoSom(value: unknown): value is MotivoDaFalhaDoSom {
  return typeof value === 'string' && MOTIVOS_DA_FALHA_DO_SOM.some((motivo) => motivo === value)
}

/** Segundos de um trecho (YouTube ou arquivo): número finito de 0 até o teto do deslocamento. */
function ehSegundoDoTrecho(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= SOM_DESLOCAMENTO_MAX_S
}

/** O trecho de A até B na fonte; `null` = início ou fim torto (ou o fim no início ou antes), e a fonte é recusada inteira. */
function parseTrechoNaRede(value: Record<string, unknown>): { inicioS?: number; fimS?: number } | null {
  const { inicioS, fimS } = value
  if (inicioS !== undefined && !ehSegundoDoTrecho(inicioS)) return null
  if (fimS !== undefined && (!ehSegundoDoTrecho(fimS) || fimS <= (inicioS ?? 0))) return null
  return { ...(inicioS === undefined ? {} : { inicioS }), ...(fimS === undefined ? {} : { fimS }) }
}

/** O YouTube na rede: id conferido (11 caracteres da forma do YouTube) e trecho em segundos; início ou fim torto recusa inteiro. */
function parseFonteDoYoutubeNaRede(value: Record<string, unknown>): FonteDeSomNaRede | null {
  const { video } = value
  if (!ehVideoDoYoutube(video)) return null
  const trecho = parseTrechoNaRede(value)
  return trecho === null ? null : { tipo: 'youtube', video, ...trecho }
}

/** O arquivo na rede: o id do áudio guardado e o trecho, com a mesma regra do YouTube (torto recusa inteiro). */
function parseFonteDeSomNaRede(value: unknown): FonteDeSomNaRede | null {
  if (!isRecord(value)) return null
  if (value.tipo === 'youtube') return parseFonteDoYoutubeNaRede(value)
  const { midia } = value
  if (value.tipo !== 'arquivo' || !ehIdDeAudio(midia)) return null
  const trecho = parseTrechoNaRede(value)
  return trecho === null ? null : { tipo: 'arquivo', midia, ...trecho }
}

/** Uma das duas palavras, ou nada: qualquer outra coisa conta como não mandada, e o som toca do mesmo jeito. */
function lerParteDosSons(value: unknown): ParteDosSons | undefined {
  return PARTES_DOS_SONS.find((parte) => parte === value)
}

function parseSomTocar(value: Record<string, unknown>): SomTocarMessage | null {
  const { instancia, volume, loop, deslocamentoS } = value
  const fonte = parseFonteDeSomNaRede(value.fonte)
  if (!ehInstanciaDeSom(instancia) || fonte === null || !ehVolumeDeSom(volume) || typeof loop !== 'boolean') return null
  const parte = lerParteDosSons(value.parte)
  const msg: SomTocarMessage = { type: 'som.tocar', instancia, fonte, volume, loop, ...(parte === undefined ? {} : { parte }) }
  if (deslocamentoS === undefined) return msg
  // Presente e fora da forma recusa inteiro, como a hora do recado.
  if (!isFiniteNumber(deslocamentoS) || deslocamentoS < 0 || deslocamentoS > SOM_DESLOCAMENTO_MAX_S) return null
  return { ...msg, deslocamentoS }
}

function parseSomParar(value: Record<string, unknown>): SomPararMessage | null {
  const { instancia, fadeMs } = value
  if (!ehInstanciaDeSom(instancia)) return null
  if (fadeMs === undefined) return { type: 'som.parar', instancia }
  if (!isFiniteNumber(fadeMs) || fadeMs < 0 || fadeMs > SOM_FADE_MAX_MS) return null
  return { type: 'som.parar', instancia, fadeMs }
}

function parseSomPrecarregar(value: Record<string, unknown>): SomPrecarregarMessage | null {
  const { midias } = value
  if (!Array.isArray(midias) || midias.length === 0 || midias.length > SOM_PRECARGA_MAX) return null
  const ids: string[] = []
  for (const midia of midias) {
    if (!ehIdDeAudio(midia)) return null
    if (!ids.includes(midia)) ids.push(midia)
  }
  return { type: 'som.precarregar', midias: ids }
}

/**
 * Valida a mensagem de som que o jogador (ou a TV) recebe. O mestre é
 * confiável, mas o que passa daqui vira fetch de `/sons/<id>` e ganho de
 * áudio: forma errada, id torto, volume fora de 0 a 1, NaN, Infinity ou fonte
 * de tipo inesperado recusam a mensagem inteira, sem exceção. Devolve cópia só
 * com os campos conhecidos.
 */
export function parseSomHostMessage(value: unknown): SomHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'som.tocar':
      return parseSomTocar(value)
    case 'som.parar':
      return parseSomParar(value)
    case 'som.pararTudo':
      return { type: 'som.pararTudo' }
    case 'som.volume':
      return ehInstanciaDeSom(value.instancia) && ehVolumeDeSom(value.volume) ? { type: 'som.volume', instancia: value.instancia, volume: value.volume } : null
    case 'som.precarregar':
      return parseSomPrecarregar(value)
    default:
      return null
  }
}

/** Valida o `som.falhou` que chega ao mestre: instância na forma e motivo da lista fechada; o resto cai fora. */
export function parseSomFalhou(value: unknown): SomFalhouMessage | null {
  if (!isRecord(value) || value.type !== 'som.falhou') return null
  const { instancia, motivo } = value
  if (!ehInstanciaDeSom(instancia) || !ehMotivoDaFalhaDoSom(motivo)) return null
  return { type: 'som.falhou', instancia, motivo }
}
