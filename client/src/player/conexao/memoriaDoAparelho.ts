/** O que o aparelho lembra entre visitas: a conta (nome e token) e o `resume` da sala. Saiu do `playerConnection.ts`, que reexporta o público. */
import { NAME_MAX_LENGTH } from '../../net/protocol'
import { APARELHO_TOKEN_PADRAO } from '../../lib/contasDosJogadores'
import { isRecord } from '../../lib/fio/validar'
import { RESUME_STORAGE_KEY } from './prazos'
import type { StorageLike } from './opcoes'

/**
 * CONTAS: o aparelho lembrado — o nome da conta e o segredo que o mestre deu
 * (`account.device`). Só o mestre que o deu o reconhece: o storage é da origem
 * da página, que é o computador do mestre.
 */
export const CONTA_STORAGE_KEY = 'labirinto.conta'

interface AparelhoLembrado {
  nome: string
  token: string
}

export function readAparelho(storage: StorageLike | null): AparelhoLembrado | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(CONTA_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || typeof parsed.nome !== 'string' || typeof parsed.token !== 'string') return null
    const nome = parsed.nome.slice(0, NAME_MAX_LENGTH).trim()
    return nome.length > 0 && APARELHO_TOKEN_PADRAO.test(parsed.token) ? { nome, token: parsed.token } : null
  } catch {
    // Storage bloqueado ou conteúdo corrompido: o aparelho entra com nome e PIN.
    return null
  }
}

export function writeAparelho(storage: StorageLike | null, value: AparelhoLembrado | null): void {
  if (!storage) return
  try {
    if (value) storage.setItem(CONTA_STORAGE_KEY, JSON.stringify(value))
    else storage.removeItem(CONTA_STORAGE_KEY)
  } catch {
    // Storage indisponível: da próxima vez, nome e PIN de novo.
  }
}

/** O nome da conta lembrada neste aparelho, sem o segredo (é o que a tela de entrada mostra); `null` = nenhuma. */
export function contaLembrada(storage: StorageLike | null): string | null {
  const lembrado = readAparelho(storage)
  return lembrado === null ? null : lembrado.nome
}

/** "Sair": este aparelho deixa de entrar sozinho. A conta continua no mestre. */
export function esquecerContaLembrada(storage: StorageLike | null): void {
  writeAparelho(storage, null)
}

interface StoredResume {
  code: string
  token: string
}

export function readResume(storage: StorageLike | null, code: string): string | undefined {
  if (!storage) return undefined
  try {
    const raw = storage.getItem(RESUME_STORAGE_KEY)
    if (!raw) return undefined
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed) && parsed.code === code && typeof parsed.token === 'string') return parsed.token
  } catch {
    // Storage bloqueado ou conteúdo corrompido: entra sem resume.
  }
  return undefined
}

export function writeResume(storage: StorageLike | null, value: StoredResume | null): void {
  if (!storage) return
  try {
    if (value) storage.setItem(RESUME_STORAGE_KEY, JSON.stringify(value))
    else storage.removeItem(RESUME_STORAGE_KEY)
  } catch {
    // Storage indisponível: resume só não sobrevive ao reload.
  }
}
