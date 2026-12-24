/** Fatia da store do mapa: a configuração dos RASTROS da cena (`types/mapa/rastros.ts`) e o rastro de cada ficha, com desfazer. */
import type { RastrosDoMapa } from '../../types/mapa/rastros'
import { limitarNaFaixa } from '../../regras/faixa'
import { CASAS_MOLHADAS, comRastro, limitarDuracao, limitarLimiar, rastroDaFicha, rastrosNovos, type RastroDaFicha } from '../../regras/rastros'
import type { ContextoDaStore } from './contexto'

export interface AcoesDosRastros {
  /** Muda a configuração (o mapa sem ela nasce com a de fábrica). `juntar`: o arrasto de um deslizante é um passo só. */
  mudarRastros: (mudanca: Partial<RastrosDoMapa>, juntar?: string) => void
  /**
   * O rastro destas fichas ("Segue a cena", "Sempre deixa", "Nunca deixa"), num passo só do Ctrl+Z. "Sempre deixa" com
   * os rastros da cena desligados liga a cena só para as escolhidas: ninguém mais passa a deixar rastro por causa delas.
   */
  mudarRastroDasFichas: (tokenIds: readonly string[], rastro: RastroDaFicha) => void
  /** Só estas fichas deixam rastro nesta cena, de jogador ou não: elas "Sempre deixam", as outras "Nunca", num passo só do Ctrl+Z. */
  soEstasDeixamRastro: (tokenIds: readonly string[]) => void
}

function comLimites(rastros: RastrosDoMapa): RastrosDoMapa {
  const limitado: RastrosDoMapa = { ...rastros, duracaoMin: limitarDuracao(rastros.duracaoMin) }
  if (rastros.sangue !== undefined) limitado.sangue = { ...rastros.sangue, limiarDaVida: limitarLimiar(rastros.sangue.limiarDaVida) }
  if (rastros.casasMolhadas !== undefined) limitado.casasMolhadas = limitarNaFaixa(rastros.casasMolhadas, CASAS_MOLHADAS)
  return limitado
}

export function criarFatiaDosRastros(ctx: ContextoDaStore): AcoesDosRastros {
  const { get, withHistory } = ctx
  return {
    mudarRastros: (mudanca, juntar) => {
      withHistory((m) => ({ ...m, rastros: comLimites({ ...(m.rastros ?? rastrosNovos()), ...mudanca }) }), juntar)
    },
    mudarRastroDasFichas: (tokenIds, rastro) => {
      const { map } = get()
      const mudam = new Set(map.tokens.filter((t) => tokenIds.includes(t.id) && rastroDaFicha(t) !== rastro).map((t) => t.id))
      const ligaACena = rastro === 'sempre' && map.rastros?.ligado !== true && map.tokens.some((t) => tokenIds.includes(t.id))
      if (mudam.size === 0 && !ligaACena) return
      withHistory((m) => ({
        ...m,
        ...(ligaACena ? { rastros: { ...(m.rastros ?? rastrosNovos()), ligado: true, quem: 'escolhidas' as const } } : {}),
        tokens: m.tokens.map((t) => (mudam.has(t.id) ? comRastro(t, rastro) : t)),
      }))
    },
    soEstasDeixamRastro: (tokenIds) => {
      if (!get().map.tokens.some((t) => tokenIds.includes(t.id))) return
      withHistory((m) => ({
        ...m,
        rastros: { ...(m.rastros ?? rastrosNovos()), ligado: true },
        tokens: m.tokens.map((t) => comRastro(t, tokenIds.includes(t.id) ? 'sempre' : 'nunca')),
      }))
    },
  }
}
