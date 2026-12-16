/** Fatia da store do mapa: a configuração dos RASTROS da cena (`types/mapa/rastros.ts`) e a ficha que não deixa rastro, com desfazer. */
import type { Token } from '../../types/map'
import type { RastrosDoMapa } from '../../types/mapa/rastros'
import { limitarNaFaixa } from '../../regras/faixa'
import { CASAS_MOLHADAS, limitarDuracao, limitarLimiar, rastrosNovos } from '../../regras/rastros'
import type { ContextoDaStore } from './contexto'

export interface AcoesDosRastros {
  /** Muda a configuração (o mapa sem ela nasce com a de fábrica). `juntar`: o arrasto de um deslizante é um passo só. */
  mudarRastros: (mudanca: Partial<RastrosDoMapa>, juntar?: string) => void
  /** A ficha que não deixa rastro (o fantasma, quem voa), com desfazer. */
  marcarSemRastro: (tokenId: string, sem: boolean) => void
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
    marcarSemRastro: (tokenId, sem) => {
      const ficha = get().map.tokens.find((t) => t.id === tokenId)
      if (ficha === undefined || (ficha.semRastro === true) === sem) return
      withHistory((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === tokenId ? semRastroEm(t, sem) : t)) }))
    },
  }
}
