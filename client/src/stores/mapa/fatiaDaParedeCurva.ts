import { comPiso } from '../../lib/pisos'
import * as mapFactory from '../../lib/mapFactory'
import type { PontaQueCresce } from '../../lib/encostarParede'
import type { Ponto } from '../../regras/paredeCurva/conta'
import { apagarTrechoDaCurva, comMaisUmPonto, comQuantoCurva, curvarParede, endireitarACurva, semOPonto } from '../../regras/paredeCurva/noMapa'
import type { Wall } from '../../types/map'
import type { ContextoDaStore } from './contexto'
import { comFeitioDaFerramenta, comMaterialDaFerramenta } from './escolhasDasFerramentas'

/**
 * A PAREDE CURVA (31/12/2026; regra em `regras/paredeCurva/`): o que as alças, o painel e a ferramenta Parede gravam. Cada ação é um passo do
 * Ctrl+Z; a da alça é ao vivo, e quem fecha o passo é o soltar (`pixi/paredeCurvaGesture.ts`).
 */
export interface AcoesDaParedeCurva {
  /** A parede passando pelas `alcas`, sem passo no desfazer: é a prévia do arrasto. Nenhuma alça a deixa reta. */
  curvarParedeLive: (wallId: string, alcas: readonly Ponto[], arco: boolean) => void
  /** A régua do painel: a mesma curva com mais ou menos barriga. O arrasto da régua junta num passo só. */
  setQuantoCurva: (wallId: string, quanto: number) => void
  porMaisUmPontoDeCurva: (wallId: string) => void
  tirarPontoDeCurva: (wallId: string, indice: number) => void
  voltarParedeAReta: (wallId: string) => void
  /** A parede da ferramenta já nasce curva. `vizinhas`: as paredes que crescem até ela, como em `addWall`. */
  addParedeCurva: (wall: Wall, alcas: readonly Ponto[], arco: boolean, vizinhas?: readonly PontaQueCresce[]) => void
  /** A borracha "Só uma parte" na curva: sai o trecho tocado, e os dois lados continuam curvas. */
  apagarTrechoDaParedeCurva: (wallId: string, centro: Ponto, raio: number) => void
}

export function criarFatiaDaParedeCurva(ctx: ContextoDaStore): AcoesDaParedeCurva {
  return {
    curvarParedeLive: (wallId, alcas, arco) => ctx.set((state) => ({ map: curvarParede(state.map, wallId, alcas, { arco }) })),
    setQuantoCurva: (wallId, quanto) => ctx.passoSeMudou((map) => comQuantoCurva(map, wallId, quanto), `curva-${wallId}`),
    porMaisUmPontoDeCurva: (wallId) => ctx.passoSeMudou((map) => comMaisUmPonto(map, wallId)),
    tirarPontoDeCurva: (wallId, indice) => ctx.passoSeMudou((map) => semOPonto(map, wallId, indice)),
    voltarParedeAReta: (wallId) => ctx.passoSeMudou((map) => endireitarACurva(map, wallId)),
    addParedeCurva: (wall, alcas, arco, vizinhas = []) =>
      ctx.withHistory((map) => {
        const piso = ctx.get().pisoAtivo
        // Solta, mesmo riscada em cima do lado de uma Sala: ligada, a barriga dela mudaria o contorno da Sala sem o mestre pedir.
        const nova = comPiso(comMaterialDaFerramenta(ctx.get(), comFeitioDaFerramenta(map, ctx.get().wallFeitio, wall)), piso)
        return curvarParede(mapFactory.addWall(mapFactory.comPontasMovidas(map, vizinhas), nova), wall.id, alcas, { arco })
      }),
    apagarTrechoDaParedeCurva: (wallId, centro, raio) => ctx.passoSeMudou((map) => apagarTrechoDaCurva(map, wallId, centro, raio)),
  }
}
