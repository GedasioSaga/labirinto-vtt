import { comCanhaoNaPeca } from '../../regras/canhao'
import type { CanhaoDoObjeto } from '../../types/mapa/objetos'
import type { ContextoDaStore } from './contexto'

/** "CANHÃO QUE ATIRA" (ideia 18): o que a ficha do objeto grava na peça. O dano do tiro é da ficha (`stores/danoDoCanhao.ts`). */
export interface AcoesDoCanhao {
  /** Troca o canhão da peça (`undefined` tira). `arrasto` junta os passos de um controle deslizante num só desfazer. */
  darCanhaoAPeca: (id: string, canhao: CanhaoDoObjeto | undefined, arrasto?: string) => void
}

export function criarFatiaDoCanhao(ctx: ContextoDaStore): AcoesDoCanhao {
  return {
    darCanhaoAPeca: (id, canhao, arrasto) => {
      ctx.passoSeMudou((map) => comCanhaoNaPeca(map, id, canhao), arrasto === undefined ? undefined : `canhao-${arrasto}-${id}`)
    },
  }
}
