import { comCanhaoNaPeca } from '../../regras/canhao'
import type { MapData } from '../../types/map'
import type { CanhaoDoObjeto } from '../../types/mapa/objetos'
import type { ContextoDaStore } from './contexto'

/** O dano de um tiro numa ficha: positivo tira vida, negativo devolve (o "Desfazer o tiro"). */
export interface DanoDoTiro {
  readonly id: string
  readonly dano: number
}

/** "CANHÃO QUE ATIRA" (ideia 18): o que a ficha do objeto grava na peça, e o dano que o MESTRE aplica, com Ctrl+Z. */
export interface AcoesDoCanhao {
  /** Troca o canhão da peça (`undefined` tira). `arrasto` junta os passos de um controle deslizante num só desfazer. */
  darCanhaoAPeca: (id: string, canhao: CanhaoDoObjeto | undefined, arrasto?: string) => void
  /** O "Aplicar" da carta do tiro: tira (ou devolve) a vida da barra de cada ficha, num passo só. Sem barra, nada. */
  aplicarDanoDoCanhao: (danos: readonly DanoDoTiro[]) => void
}

/** O mapa com a vida das fichas mexida, entre 0 e a cheia. Ficha sem barra de vida fica igual. */
export function comDanoDoCanhao(map: MapData, danos: readonly DanoDoTiro[]): MapData {
  const porId = new Map(danos.map((d) => [d.id, d.dano]))
  let mudou = false
  const tokens = map.tokens.map((t) => {
    const dano = porId.get(t.id)
    if (dano === undefined || dano === 0 || t.health == null) return t
    const current = Math.min(Math.max(t.health.current - dano, 0), t.health.max)
    if (current === t.health.current) return t
    mudou = true
    return { ...t, health: { ...t.health, current } }
  })
  return mudou ? { ...map, tokens } : map
}

export function criarFatiaDoCanhao(ctx: ContextoDaStore): AcoesDoCanhao {
  return {
    darCanhaoAPeca: (id, canhao, arrasto) => {
      ctx.passoSeMudou((map) => comCanhaoNaPeca(map, id, canhao), arrasto === undefined ? undefined : `canhao-${arrasto}-${id}`)
    },
    aplicarDanoDoCanhao: (danos) => {
      ctx.passoSeMudou((map) => comDanoDoCanhao(map, danos))
    },
  }
}
