import { extintorRecarregado, mapaComExtintorDoMestre } from '../../regras/extintor'
import type { ContextoDaStore } from './contexto'

/** O EXTINTOR NA FICHA DO MESTRE (29/12/2026; regra em `regras/extintor.ts`). Cada ação é um passo do Ctrl+Z, com o fogo e a carga juntos. */
export interface AcoesDoExtintor {
  /** "Usar agora", do meio da peça. `false` = não havia fogo ao alcance, e nada mudou. */
  usarExtintor: (propId: string) => boolean
  recarregarExtintor: (propId: string) => void
}

export function criarFatiaDoExtintor(ctx: ContextoDaStore): AcoesDoExtintor {
  return {
    usarExtintor: (propId) => {
      let apagou = false
      ctx.passoSeMudou((map) => {
        const depois = mapaComExtintorDoMestre(map, propId)
        apagou = depois !== null
        return depois ?? map
      })
      return apagou
    },
    recarregarExtintor: (propId) => {
      ctx.passoSeMudou((map) => {
        const prop = map.props.find(({ id }) => id === propId)
        const cheio = prop === undefined ? undefined : extintorRecarregado(prop, map.grid)
        return cheio === undefined || cheio === prop ? map : { ...map, props: map.props.map((p) => (p.id === propId ? cheio : p)) }
      })
    },
  }
}
