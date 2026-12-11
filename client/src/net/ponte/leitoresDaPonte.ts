/**
 * O que a ponte do mestre (`hostBridge.ts`) lê do Rust (o `clientId`, a
 * sala aberta, o túnel) e do `join` (a credencial da conta). Sem estado.
 */
import type { HostSession } from '../hostSession'
import type { JoinMessage } from '../protocol'
import { isRecord } from '../../lib/fio/validar'
import type { RoomInfo } from './tiposDaPonte'

/**
 * CONTAS: com o que o `join` pede para entrar — o aparelho lembrado, o PIN (e
 * o rótulo do aparelho novo) ou o bilhete do Lobby ("Entrar na mesa agora").
 */
export type AccountCredential = { kind: 'device'; device: string } | { kind: 'pin'; pin: string; deviceLabel: string } | { kind: 'ticket'; ticket: string }

/** `null` = `join` só pelo nome (ou resume), sem conta. */
export function accountCredentialOf(msg: JoinMessage): AccountCredential | null {
  if (msg.ticket !== undefined) return { kind: 'ticket', ticket: msg.ticket }
  if (msg.device !== undefined) return { kind: 'device', device: msg.device }
  if (msg.pin === undefined) return null
  // Sem rótulo é caso de verdade (jogador antigo): a lista do mestre mostra "Aparelho".
  return { kind: 'pin', pin: msg.pin, deviceLabel: msg.deviceLabel ?? '' }
}

/** Id de conexão do Rust (hoje um contador decimal); o padrão aceita folga sem abrir para lixo. */
export const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

/** A conexão já entrou na sala: tela da mesa aceita ou jogador com assento. */
export function entrouNaSala(room: HostSession, clientId: string): boolean {
  return room.isTable(clientId) || room.listPlayers().some((p) => p.clientId === clientId)
}

export function parseClientId(value: unknown): string | null {
  return typeof value === 'string' && CLIENT_ID_PATTERN.test(value) ? value : null
}

export function parseRoomInfo(value: unknown): RoomInfo | null {
  if (!isRecord(value)) return null
  const { code, urls, qrSvg } = value
  if (typeof code !== 'string' || typeof qrSvg !== 'string') return null
  if (!Array.isArray(urls) || !urls.every((u): u is string => typeof u === 'string')) return null
  return { code, urls, qrSvg }
}

/** Só `https://`: o link vai para a tela e para o QR; qualquer outra coisa é lixo. */
export function parseTunnelLink(value: unknown): { url: string; qrSvg: string } | null {
  if (!isRecord(value)) return null
  const { url, qrSvg } = value
  if (typeof url !== 'string' || !url.startsWith('https://') || typeof qrSvg !== 'string') return null
  return { url, qrSvg }
}

export type TunnelEvent =
  | { state: 'downloading'; progress: number }
  | { state: 'connecting' }
  | { state: 'ready'; url: string; qrSvg: string }
  | { state: 'closed'; reason: 'stopped' | 'exited' }
  | { state: 'error'; message: string }

export function parseTunnelEvent(value: unknown): TunnelEvent | null {
  if (!isRecord(value)) return null
  switch (value.state) {
    case 'downloading': {
      const { progress } = value
      if (typeof progress !== 'number' || !Number.isFinite(progress)) return null
      return { state: 'downloading', progress: Math.min(1, Math.max(0, progress)) }
    }
    case 'connecting':
      return { state: 'connecting' }
    case 'ready': {
      const link = parseTunnelLink(value)
      return link === null ? null : { state: 'ready', ...link }
    }
    case 'closed':
      return value.reason === 'stopped' || value.reason === 'exited' ? { state: 'closed', reason: value.reason } : null
    case 'error':
      return typeof value.message === 'string' ? { state: 'error', message: value.message } : null
    default:
      return null
  }
}
