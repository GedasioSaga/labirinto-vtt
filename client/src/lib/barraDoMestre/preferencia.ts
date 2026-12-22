/**
 * A PREFERÊNCIA DA BARRA DE ATALHOS (22/12/2026, item 45): ligada, travada e a página à vista. É do computador do mestre
 * (localStorage); o que está em cada casa é da aventura (`Adventure.barra`).
 */
import { isRecord } from '../fio/validar'
import { PAGINAS_DA_BARRA } from './tipos'

export interface PreferenciaDaBarra {
  ligada: boolean
  /** Travada, nada entra, sai nem muda de casa. */
  travada: boolean
  /** 0 a 4. */
  pagina: number
}

/** Nasce desligada: quem não usa a barra não perde o pé do mapa. */
export const PREFERENCIA_DA_BARRA_PADRAO: PreferenciaDaBarra = { ligada: false, travada: false, pagina: 0 }
export const CHAVE_DA_BARRA = 'lb-barra-do-mestre'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
export type ArmazemDaBarra = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: cada campo torto volta ao padrão, e nada lança. */
export function lerPreferenciaDaBarra(armazem: ArmazemDaBarra | null): PreferenciaDaBarra {
  let dado: unknown = null
  try {
    dado = JSON.parse(armazem?.getItem(CHAVE_DA_BARRA) ?? 'null')
  } catch {
    // JSON quebrado ou storage bloqueado: vale o padrão.
  }
  if (!isRecord(dado)) return { ...PREFERENCIA_DA_BARRA_PADRAO }
  const { ligada, travada, pagina } = dado
  const paginaBoa = typeof pagina === 'number' && Number.isInteger(pagina) && pagina >= 0 && pagina < PAGINAS_DA_BARRA
  return { ligada: ligada === true, travada: travada === true, pagina: paginaBoa ? pagina : 0 }
}

export function gravarPreferenciaDaBarra(armazem: ArmazemDaBarra | null, { ligada, travada, pagina }: PreferenciaDaBarra): void {
  try {
    armazem?.setItem(CHAVE_DA_BARRA, JSON.stringify({ ligada, travada, pagina }))
  } catch {
    // Storage cheio ou bloqueado: a escolha vale só enquanto o app estiver aberto.
  }
}
