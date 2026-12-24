/** Fatia da store do mapa: a configuração dos RASTROS da cena (`types/mapa/rastros.ts`) e o rastro de cada ficha, com desfazer. */
import type { MapData } from '../../types/map'
import type { RastrosDoMapa } from '../../types/mapa/rastros'
import { limitarNaFaixa } from '../../regras/faixa'
import { CASAS_MOLHADAS, comRastro, limitarDuracao, limitarLimiar, rastroDaFicha, rastrosNovos, type RastroDaFicha } from '../../regras/rastros'
import type { ContextoDaStore } from './contexto'

export interface AcoesDosRastros {
  /** Muda a configuração (o mapa sem ela nasce com a de fábrica). `juntar`: o arrasto de um deslizante é um passo só. */
  mudarRastros: (mudanca: Partial<RastrosDoMapa>, juntar?: string) => void
  /**
   * O rastro destas fichas ("Segue a cena", "Sempre deixa", "Nunca deixa"), num passo só do Ctrl+Z. "Sempre deixa" com
   * os rastros da cena desligados liga a cena só para as escolhidas: ninguém mais passa a deixar rastro por causa delas. Tirada a
   * última, a cena volta ao que era.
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

/** A cena de antes de a primeira escolhida a ligar: desligada e com o `quem` dela, ou sem rastros se nada mais mudou nela. */
function voltarAoQueEra(m: MapData): MapData {
  if (m.rastros?.antesDasEscolhidas === undefined) return m
  const { antesDasEscolhidas, ...config } = m.rastros
  const rastros: RastrosDoMapa = { ...config, ligado: false, quem: antesDasEscolhidas === 'nada' ? 'jogadores' : antesDasEscolhidas }
  if (antesDasEscolhidas !== 'nada' || JSON.stringify(rastros) !== JSON.stringify({ ...rastrosNovos(), ligado: false })) return { ...m, rastros }
  const { rastros: _semNada, ...semRastros } = m
  return semRastros
}

export function criarFatiaDosRastros(ctx: ContextoDaStore): AcoesDosRastros {
  const { get, withHistory } = ctx
  return {
    mudarRastros: (mudanca, juntar) => {
      withHistory((m) => {
        const { antesDasEscolhidas, ...config } = m.rastros ?? rastrosNovos()
        // Mexeu em quem deixa: daqui em diante é escolha do mestre, e não há mais o que devolver.
        const antes = antesDasEscolhidas === undefined || mudanca.quem !== undefined ? {} : { antesDasEscolhidas }
        return { ...m, rastros: comLimites({ ...config, ...antes, ...mudanca }) }
      }, juntar)
    },
    mudarRastroDasFichas: (tokenIds, rastro) => {
      const { map } = get()
      const mudam = new Set(map.tokens.filter((t) => tokenIds.includes(t.id) && rastroDaFicha(t) !== rastro).map((t) => t.id))
      const ligaACena = rastro === 'sempre' && map.rastros?.ligado !== true && map.tokens.some((t) => tokenIds.includes(t.id))
      if (mudam.size === 0 && !ligaACena) return
      withHistory((m) => {
        const tokens = m.tokens.map((t) => (mudam.has(t.id) ? comRastro(t, rastro) : t))
        if (ligaACena) return { ...m, tokens, rastros: { ...(m.rastros ?? rastrosNovos()), ligado: true, quem: 'escolhidas', antesDasEscolhidas: m.rastros?.antesDasEscolhidas ?? m.rastros?.quem ?? 'nada' } }
        const mudado = { ...m, tokens }
        return tokens.some((t) => rastroDaFicha(t) === 'sempre') ? mudado : voltarAoQueEra(mudado)
      })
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
