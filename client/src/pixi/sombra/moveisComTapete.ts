/**
 * A SOMBRA EM CIMA DO TAPETE na tela da jogadora (22/12/2026, item 1). Lá os móveis de uma camada saem todos num desenho
 * só, e a sombra tem de ficar no MEIO dele: por cima do tapete, embaixo da mesa. Com tapete no nó, o desenho dele fica
 * só com o que mora no chão, e entram dois filhos: a sombra dos tapetes e outro desenho com o resto dos móveis.
 */
import { Graphics } from 'pixi.js'
import { ehMovelDoChao } from '../../lib/mobilia'
import { sombrasNovasLigadas } from '../../lib/sombra'
import type { Prop } from '../../types/map'
import type { SombraDoChao } from './sombraDoChao'

export type PintarMoveis = (desenho: Graphics, itens: readonly Prop[]) => number

export interface MoveisComTapete {
  moveis(no: Graphics, itens: readonly Prop[], pintar: PintarMoveis): number
  destruir(): void
}

export function criarMoveisComTapete(sombra: SombraDoChao): MoveisComTapete {
  /** O desenho dos móveis de cima de cada nó que tem tapete. */
  const deCima = new Map<Graphics, Graphics>()

  function juntar(no: Graphics): void {
    const desenho = deCima.get(no)
    if (desenho === undefined) return
    deCima.delete(no)
    if (sombra.noTapete.parent === no) no.removeChild(sombra.noTapete)
    if (!desenho.destroyed) desenho.destroy()
  }

  return {
    moveis(no, itens, pintar) {
      for (const outro of deCima.keys()) if (outro.destroyed) deCima.delete(outro)
      const doChao = sombrasNovasLigadas() ? itens.filter((p) => ehMovelDoChao(p.mobilia)) : []
      if (doChao.length === 0 || doChao.length === itens.length) {
        juntar(no)
        return pintar(no, itens)
      }
      let desenho = deCima.get(no)
      if (desenho === undefined) {
        desenho = new Graphics()
        desenho.label = 'moveisSobreOTapete'
        deCima.set(no, desenho)
        // O Pixi 8 só avisa contra filho em desenho; a ordem (o desenho, depois os filhos) é a que se quer.
        no.allowChildren = true
        no.addChild(desenho)
      }
      // A sombra é uma só: fica no primeiro nó com tapete, o das camadas de baixo.
      if (sombra.noTapete.parent === null && !sombra.noTapete.destroyed) no.addChildAt(sombra.noTapete, 0)
      return pintar(no, doChao) + pintar(desenho, itens.filter((p) => !ehMovelDoChao(p.mobilia)))
    },
    destruir() {
      for (const no of [...deCima.keys()]) juntar(no)
    },
  }
}
