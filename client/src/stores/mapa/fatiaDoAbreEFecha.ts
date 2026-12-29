import { passagemFechada } from '../../regras/abreEFecha/estado'
import { comPassagemConsertada, comPassagemNoMapa, comRegrasDaPassagem } from '../../regras/abreEFecha/trocar'
import type { AbreEFecha } from '../../types/map'
import type { ContextoDaStore } from './contexto'

/**
 * A GRADE, A JAULA E O PORTÃO QUE ABREM E FECHAM (26/12/2026; regra em `regras/abreEFecha/`): o que a ficha e o menu do objeto fazem.
 * Cada ação é um passo do Ctrl+Z, com o empurrão junto; o arrasto de um deslizante é um passo só.
 */
export interface AcoesDoAbreEFecha {
  /** Abre a peça fechada e fecha a aberta. A ponte que espera esvaziar para subir desiste. */
  moverPassagem: (propId: string) => void
  /** Muda as regras da peça; `undefined` num campo volta ao de fábrica. */
  mudarPassagem: (propId: string, troca: Partial<AbreEFecha>, arrasto?: string) => void
  /** A arrombada volta a fechar. */
  consertarPassagem: (propId: string) => void
}

export function criarFatiaDoAbreEFecha(ctx: ContextoDaStore): AcoesDoAbreEFecha {
  return {
    moverPassagem: (propId) => {
      ctx.passoSeMudou((map) => {
        const prop = map.props.find((p) => p.id === propId)
        return prop === undefined ? map : comPassagemNoMapa(map, propId, passagemFechada(prop) || prop.abreEFecha?.espera === true)
      })
    },
    mudarPassagem: (propId, troca, arrasto) => {
      ctx.passoSeMudou((map) => comRegrasDaPassagem(map, propId, troca), arrasto === undefined ? undefined : `passagem-${arrasto}-${propId}`)
    },
    consertarPassagem: (propId) => {
      ctx.passoSeMudou((map) => comPassagemConsertada(map, propId))
    },
  }
}
