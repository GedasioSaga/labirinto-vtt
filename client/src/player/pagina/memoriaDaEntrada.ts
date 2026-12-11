// A entrada na mesa (`main.tsx`): onde o aparelho guarda a última entrada e o resume, o socket espelhado e os textos das recusas.

import type { Notice } from './tipos'
import { type StorageLike, type SocketLike, RESUME_STORAGE_KEY } from '../playerConnection'
import { JOIN_CODE_LENGTH, NAME_MAX_LENGTH } from '../../net/protocol'
import { isRecord } from '../../lib/fio/validar'

export const REASON_TEXT: Record<string, string> = {
  bad_code: 'Código da mesa online incorreto. Confira com o mestre e tente de novo.',
  not_joined: 'O mestre não reconheceu a entrada. Tente entrar de novo.',
  already_joined: 'Esta conexão já entrou na mesa online.',
  // CONTAS DOS JOGADORES: nome errado e PIN errado são a mesma frase (o mestre não diz qual).
  account_required: 'Esta mesa online só aceita jogadores com conta. Peça ao mestre o seu nome e PIN.',
  account_invalid: 'Nome ou PIN incorretos. Confira com o mestre e tente de novo.',
  account_locked: 'Muitas tentativas com esse nome. Espere um pouco e tente de novo.',
  account_device: 'Este aparelho não está mais lembrado. Entre com o seu nome e PIN.',
  account_unavailable: 'Esta mesa online não aceita entrar com conta. Entre só com o nome.',
  invalid_message: 'O mestre recusou uma mensagem inválida.',
  connection_lost: 'A conexão com o mestre caiu.',
}

export const JOIN_NOTICE: Notice = { text: 'O código da mesa online vem do mestre.', tone: 'info' }

function sessionStorageOrNull(): StorageLike | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** Ajustes do painel sobrevivem a fechar a aba; o acesso pode lançar (site bloqueado). */
export function localStorageOrNull(): StorageLike | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Onde mora o resume do mestre: no APARELHO (`localStorage`), e não na aba.
 * Na aba, reabrir o QR numa aba nova (o celular descartou a velha, o link veio
 * de novo pelo grupo) não achava o resume e a Ana virava "Ana (2)", sem ficha
 * e sem o explorado. Lê também o da aba (`sessionStorage`), onde a versão
 * anterior guardava: quem atualiza o app no meio da mesa não perde a volta.
 * Gravar leva para o aparelho; apagar apaga dos dois. Qualquer acesso pode
 * lançar (site bloqueado) — quem chama já trata.
 */
export function resumeStorageOrNull(): StorageLike | null {
  const device = localStorageOrNull()
  const tab = sessionStorageOrNull()
  if (device === null) return tab
  return {
    // Aba sem storage de sessão é caso legítimo (bloqueado): só não há o que ler lá.
    getItem: (key) => device.getItem(key) ?? tab?.getItem(key) ?? null,
    setItem: (key, value) => {
      device.setItem(key, value)
      tab?.removeItem(key)
    },
    removeItem: (key) => {
      device.removeItem(key)
      tab?.removeItem(key)
    },
  }
}

export function socketUrl(): string {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${location.host}/ws`
}

/**
 * O código chega colado do chat: com espaço na frente, quebra de linha no fim,
 * minúsculo ou partido no meio (" GATDFB", "gat dfb"). Só sobrevive [A-Z0-9],
 * no comprimento do código — sem isto o campo parava em 6 caracteres CONTANDO
 * o espaço e engolia a última letra, e a culpa caía no mestre.
 */
export function normalizeJoinCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, JOIN_CODE_LENGTH)
}

/** Nome do host = o que o jogador digitou + sufixo de desempate (" (12)"). */
const HOST_NAME_MAX_LENGTH = NAME_MAX_LENGTH + 8

/**
 * Nome EFETIVO na sala, lido do `welcome`. O mestre renomeia nome repetido
 * ("Ana" -> "Ana (2)") e é o único que sabe disso; sem ler aqui, o jogador
 * acharia a vida toda que os outros o veem como "Ana".
 */
export function welcomeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(data) || data.type !== 'welcome') return null
  const { name } = data
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  return trimmed.length > 0 && trimmed.length <= HOST_NAME_MAX_LENGTH ? trimmed : null
}

/**
 * Espelha o WebSocket real para o `playerConnection` e entrega uma cópia de
 * cada mensagem recebida ao observador. Usa o ponto de injeção que o próprio
 * cliente expõe (`createSocket`): a página precisa do nome com que o mestre
 * registrou o jogador, e o estado do cliente não guarda esse campo.
 */
export function observeSocket(real: WebSocket, observe: (data: unknown) => void): SocketLike {
  const mirror: SocketLike = {
    get readyState() {
      return real.readyState
    },
    send: (data) => real.send(data),
    close: () => real.close(),
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
  }
  real.onopen = (event) => mirror.onopen?.(event)
  real.onmessage = (event) => {
    observe(event.data)
    mirror.onmessage?.(event)
  }
  real.onclose = (event) => mirror.onclose?.(event)
  real.onerror = (event) => mirror.onerror?.(event)
  return mirror
}

export interface LastJoin {
  code: string
  name: string
  /** O último jogo foi com conta (PIN ou aparelho lembrado): o formulário já abre o PIN. */
  conta: boolean
}

const LAST_JOIN_KEY = 'labirinto.ultima-entrada'

const EMPTY_JOIN: LastJoin = { code: '', name: '', conta: false }

/** `#c=ABC123`, `?c=abc123`, `&c=…`: o código dentro de um link, ou o pedaço `#c=` sozinho. */
const CODIGO_NO_LINK = /(?:^|[#?&])c=([a-z0-9]+)/i

/** Tem cara de endereço: esquema (`http://`), `www.` ou o caminho da página do jogador. */
const PARECE_LINK = /:\/\/|^www\.|\/player/i

/**
 * O que vai para o campo de código, venha digitado, colado do chat ou colado
 * como o link inteiro. Link com `c=` entrega só o código; link SEM código
 * devolve `null` e o campo fica como estava — normalizar
 * "http://192.168.0.5:7777/player" dava "HTTP19", um código que não existe e
 * que o mestre recusaria sem o jogador entender por quê.
 */
export function codigoDoTexto(texto: string): string | null {
  const noLink = CODIGO_NO_LINK.exec(texto)?.[1]
  if (noLink !== undefined) return normalizeJoinCode(noLink)
  if (PARECE_LINK.test(texto)) return null
  return normalizeJoinCode(texto)
}

/** Recarregar a página no meio da mesa não pode apagar código e nome já digitados. */
export function readLastJoin(): LastJoin {
  const storage = localStorageOrNull()
  if (!storage) return EMPTY_JOIN
  try {
    const raw = storage.getItem(LAST_JOIN_KEY)
    if (!raw) return EMPTY_JOIN
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return EMPTY_JOIN
    const { code, name, conta } = parsed
    return {
      code: typeof code === 'string' ? normalizeJoinCode(code) : '',
      name: typeof name === 'string' ? name.slice(0, NAME_MAX_LENGTH) : '',
      // Gravado antes de existir o campo = entrou só com o nome.
      conta: conta === true,
    }
  } catch {
    // Storage bloqueado ou conteúdo corrompido: o formulário só começa vazio.
    return EMPTY_JOIN
  }
}

export function rememberLastJoin(value: LastJoin): void {
  const storage = localStorageOrNull()
  if (!storage) return
  try {
    storage.setItem(LAST_JOIN_KEY, JSON.stringify(value))
  } catch {
    // Storage indisponível: só não lembra na próxima abertura.
  }
}

/**
 * Este APARELHO tem uma sessão viva nesta sala para retomar?
 *
 * O `playerConnection` guarda o resume do mestre ao entrar
 * (`RESUME_STORAGE_KEY`, em `resumeStorageOrNull`) e o apaga sozinho quando a
 * sala acaba (expulso, sala encerrada, código recusado). Ele sobrevive a
 * recarregar a página e a abrir o QR numa aba nova — que é exatamente o caso
 * desta volta: o celular descarta a aba ao trocar de app, o dedo esbarra em
 * Atualizar, e o amigo caía no formulário para digitar código e nome outra
 * vez no meio da mesa (e, pior, entrava como "Ana (2)").
 *
 * Só lê o formato que `playerConnection.writeResume` escreve; qualquer outra
 * coisa (storage bloqueado, JSON de outra versão, sala diferente) vale como
 * "não dá para retomar" e o formulário aparece como antes.
 */
export function hasResumeFor(code: string): boolean {
  if (code.length !== JOIN_CODE_LENGTH) return false
  const storage = resumeStorageOrNull()
  if (!storage) return false
  try {
    const raw = storage.getItem(RESUME_STORAGE_KEY)
    if (!raw) return false
    const parsed: unknown = JSON.parse(raw)
    return isRecord(parsed) && parsed.code === code && typeof parsed.token === 'string' && parsed.token.length > 0
  } catch {
    return false
  }
}

/**
 * "Sair da sala" é decisão, não acidente: sem apagar o resume, a próxima
 * abertura voltaria sozinha para a sala de onde ele acabou de sair.
 * Sair não desfaz o `lastJoin` — o formulário continua preenchido para entrar
 * de novo com um toque.
 */
export function forgetResume(): void {
  const storage = resumeStorageOrNull()
  if (!storage) return
  try {
    storage.removeItem(RESUME_STORAGE_KEY)
  } catch {
    // Storage indisponível: não havia resume guardado para esquecer.
  }
}
