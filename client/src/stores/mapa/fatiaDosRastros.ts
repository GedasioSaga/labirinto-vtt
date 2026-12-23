/** Fatia da store do mapa: a configuração dos RASTROS da cena (`types/mapa/rastros.ts`) e a ficha que não deixa rastro, com desfazer. */
import type { Token } from '../../types/map'
import type { RastrosDoMapa } from '../../types/mapa/rastros'
import { limitarNaFaixa } from '../../regras/faixa'
import { CASAS_MOLHADAS, limitarDuracao, limitarLimiar, rastrosNovos } from '../../regras/rastros'
import type { ContextoDaStore } from './contexto'

export interface AcoesDosRastros {
  /** Muda a configuração (o mapa sem ela nasce com a de fábrica). `juntar`: o arrasto de um deslizante é um passo só. */
  mudarRastros: (mudanca: Partial<RastrosDoMapa>, juntar?: string) => void
  /** As fichas que não deixam rastro (o fantasma, quem voa), num passo só do Ctrl+Z. */
  marcarSemRastro: (tokenIds: readonly string[], sem: boolean) => void
  /** Só estas fichas deixam rastro nesta cena, de jogador ou não: liga os rastros em "Todos" e tira o das outras, num passo só do Ctrl+Z. */
  soEstasDeixamRastro: (tokenIds: readonly string[]) => void
}

function comLimites(rastros: RastrosDoMapa): RastrosDoMapa {
  const limitado: RastrosDoMapa = { ...rastros, duracaoMin: limitarDuracao(rastros.duracaoMin) }
  if (rastros.sangue !== undefined) limitado.sangue = { ...rastros.sangue, limiarDaVida: limitarLimiar(rastros.sangue.limiarDaVida) }
  if (rastros.casasMolhadas !== undefined) limitado.casasMolhadas = limitarNaFaixa(rastros.casasMolhadas, CASAS_MOLHADAS)
  return limitado
}

function semRastroEm(token: Token, sem: boolean): Token {
  if (sem) return { ...token, semRastro: true }
  const deixa = { ...token }
  delete deixa.semRastro
  return deixa
}

export function criarFatiaDosRastros(ctx: ContextoDaStore): AcoesDosRastros {
  const { get, withHistory } = ctx
  return {
    mudarRastros: (mudanca, juntar) => {
      withHistory((m) => ({ ...m, rastros: comLimites({ ...(m.rastros ?? rastrosNovos()), ...mudanca }) }), juntar)
    },
    marcarSemRastro: (tokenIds, sem) => {
      const muda = (t: Token): boolean => tokenIds.includes(t.id) && (t.semRastro === true) !== sem
      if (!get().map.tokens.some(muda)) return
      withHistory((m) => ({ ...m, tokens: m.tokens.map((t) => (muda(t) ? semRastroEm(t, sem) : t)) }))
    },
    soEstasDeixamRastro: (tokenIds) => {
      if (!get().map.tokens.some((t) => tokenIds.includes(t.id))) return
      withHistory((m) => ({
        ...m,
        rastros: { ...(m.rastros ?? rastrosNovos()), ligado: true, quem: 'todos' },
        tokens: m.tokens.map((t) => semRastroEm(t, !tokenIds.includes(t.id))),
      }))
    },
  }
}
