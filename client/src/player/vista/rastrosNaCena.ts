/**
 * RASTROS NA TELA DA JOGADORA (mecânica 1): as marcas no chão que o mestre mandou (já recortadas: só as que ela vê
 * agora, só do piso dela), desenhadas por `pixi/rastrosDoMapa.ts`, o mesmo desenho do mestre. A idade de cada marca
 * conta da chegada da tela (`RastrosRecebidos.recebidoEm`): entre duas telas, a página desbota sozinha.
 * `data-rastros` no canvas conta as desenhadas.
 */
import { Container } from 'pixi.js'
import { criarRastrosDoMapa } from '../../pixi/rastrosDoMapa'
import { marcasDoFio, type RastrosRecebidos } from '../../regras/rastrosNoFio'

/** A faixa `rastrosDoMapa` (`lib/camadas/ordem.ts`): sob a névoa, logo abaixo da gente. */
export function criarFaixaDosRastros(): Container {
  const faixa = new Container()
  faixa.label = 'rastrosDoMapa'
  faixa.eventMode = 'none'
  faixa.interactiveChildren = false
  return faixa
}

export interface RastrosNaCena {
  mostrar(rastros: RastrosRecebidos | undefined, grid: number): void
  destruir(): void
}

const SEM_MARCAS: never[] = []

export function criarRastrosNaCena(ctx: { pai: Container; el: HTMLElement }): RastrosNaCena {
  const desenho = criarRastrosDoMapa({
    pai: ctx.pai,
    aoDesenhar: (quantas, pecas) => {
      ctx.el.dataset.rastros = String(quantas)
      ctx.el.dataset.rastrosPecas = String(pecas)
    },
  })
  let ultimo: RastrosRecebidos | undefined
  let ultimaGrade = 0
  return {
    mostrar(rastros, grid) {
      // A mesma tela (o patch sem rastros guarda o mesmo objeto): nada a refazer, o relógio da camada desbota sozinho.
      if (rastros === ultimo && grid === ultimaGrade) return
      ultimo = rastros
      ultimaGrade = grid
      if (rastros === undefined) desenho.mostrar(SEM_MARCAS, 1, grid)
      else desenho.mostrar(marcasDoFio(rastros.fio, rastros.recebidoEm), rastros.fio.d, grid)
    },
    destruir() {
      desenho.destruir()
    },
  }
}
