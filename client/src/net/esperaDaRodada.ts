import { ABERTA_MS, DE_VOLTA_MS, TODOS_PRONTOS_MS } from '../regras/cassino/rodada'

/**
 * A ESPERA DA RODADA: o relógio da venda, igual no painel de keno e no globo de bingo. Parte da primeira cartela, corre mais
 * quando todos os que jogam já têm a deles, e para se todos os donos de cartela caíram. Puro: quem chama diz a hora.
 */

/** Quem está numa peça de rodada agora (`CassinoNoHost.naRodada`). */
export interface LugarNaRodada {
  playerId: string
  sessao: string
  tokenId: string
  mapId: string
  pinId: string
  propId: string | null
  /** O mestre chamou: joga sem precisar encostar. */
  chamada: boolean
  /** Já entrou. A convidada só recebe a mesa, sem as bolas, e não segura ninguém. */
  jogando: boolean
  conectada: boolean
}

export interface RelogioDaVenda {
  /** Quando a rodada fecha mesmo com gente por confirmar. `null` = nenhuma cartela ainda. */
  limite: number | null
  /** Desde quando todos os que jogam já confirmaram. */
  prontosDesde: number | null
  /** Todos os donos de cartela caíram: nada corre. */
  parada: boolean
  naoAntesDe: number
}

/** Ninguém tem cartela ainda. */
export const vendaSemRelogio = (): RelogioDaVenda => ({ limite: null, prontosDesde: null, parada: false, naoAntesDe: 0 })

/** `depoisDeProntos` = quanto a mesa ainda espera com todos prontos. */
export const fechaEm = ({ limite, prontosDesde, parada, naoAntesDe }: RelogioDaVenda, depoisDeProntos = TODOS_PRONTOS_MS): number | null =>
  limite === null || parada ? null : Math.max(naoAntesDe, prontosDesde === null ? limite : Math.min(limite, prontosDesde + depoisDeProntos))

/** Quem está na mesa agora muda o relógio. Chamar de novo, sem nada ter mudado, dá no mesmo. */
export function acertarAVenda(relogio: RelogioDaVenda, agora: number, lugares: readonly LugarNaRodada[], temCartela: (playerId: string) => boolean): void {
  const donos = lugares.filter(({ playerId }) => temCartela(playerId))
  if (donos.length === 0) {
    Object.assign(relogio, vendaSemRelogio())
    return
  }
  relogio.limite ??= agora + ABERTA_MS
  const alguemAqui = donos.some(({ conectada }) => conectada)
  if (alguemAqui && relogio.parada) {
    relogio.naoAntesDe = agora + DE_VOLTA_MS
    relogio.limite = Math.max(relogio.limite, relogio.naoAntesDe)
  }
  relogio.parada = !alguemAqui
  const prontos = lugares.every(({ playerId, jogando, conectada }) => !jogando || !conectada || temCartela(playerId))
  relogio.prontosDesde = prontos ? (relogio.prontosDesde ?? agora) : null
}

/** As mesas são por cena e pino: a cópia de uma cena repete os ids dos pinos. */
export const chaveDaMesa = ({ mapId, pinId }: Pick<LugarNaRodada, 'mapId' | 'pinId'>): string => JSON.stringify([mapId, pinId])
