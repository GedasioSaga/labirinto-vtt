import { comRaloNaPeca, comRaloSugando, ehRalo, lerRaloDoArquivo, raloPadrao } from '../../regras/ralo'
import type { MapData } from '../../types/map'
import type { RaloDoObjeto } from '../../types/mapa/objetos'
import type { ContextoDaStore } from './contexto'

/**
 * O RALO QUE SUGA O GÁS (21/12/2026; regra em `regras/ralo.ts`, plano `docs/planos/ralo-que-suga/PLANO.md` §3): o que
 * a ficha do ralo grava na peça. Cada ação é um passo do Ctrl+Z; o arrasto do alcance junta num passo só.
 */
export interface AcoesDoRalo {
  /** Troca um ou mais campos do ralo da peça (o que falta vem do padrão). `arrasto` junta os passos do deslizante. */
  mudarRalo: (propId: string, troca: Partial<Omit<RaloDoObjeto, 'sugando'>>, arrasto?: string) => void
  /** O "Sugar agora" e o "Parar" da ficha: o mesmo que o evento 'ralo' da lista faz. */
  ligarRalo: (propId: string, sim: boolean) => void
}

/** O mapa com os campos trocados no ralo da peça, passados pela leitura do arquivo (o alcance fica na faixa). */
export function comRaloMudado(map: MapData, propId: string, troca: Partial<Omit<RaloDoObjeto, 'sugando'>>): MapData {
  const prop = map.props.find((p) => p.id === propId)
  if (prop === undefined || !ehRalo(prop)) return map
  const novo = lerRaloDoArquivo({ ...prop, ralo: { ...(prop.ralo ?? raloPadrao()), ...troca } }).ralo
  return comRaloNaPeca(map, propId, novo)
}

export function criarFatiaDoRalo(ctx: ContextoDaStore): AcoesDoRalo {
  return {
    mudarRalo: (propId, troca, arrasto) => {
      ctx.passoSeMudou((map) => comRaloMudado(map, propId, troca), arrasto === undefined ? undefined : `ralo-${arrasto}-${propId}`)
    },
    ligarRalo: (propId, sim) => {
      ctx.passoSeMudou((map) => comRaloSugando(map, propId, sim))
    },
  }
}
