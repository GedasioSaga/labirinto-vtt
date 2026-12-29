/**
 * A SOMBRA EM CIMA DO TAPETE na tela da jogadora (22/12/2026, item 1). Lá os móveis de uma camada saem todos num desenho
 * só, e a sombra tem de ficar no MEIO dele: por cima do tapete, embaixo da mesa. Com tapete no nó, o desenho dele fica
 * só com o que mora no chão, e entram dois filhos: a sombra dos tapetes e outro desenho com o resto dos móveis.
 *
 * A IMAGEM DO MESTRE NO TAPETE (29/12/2026) entra no mesmo meio: acima do pano, abaixo da sombra e da mesa. As outras imagens de objeto vão
 * num nó por cima de todos os móveis (`drawPropLooks.ts`), e ali a do tapete tapava a mesa posta em cima dele.
 */
import { Container, Graphics } from 'pixi.js'
import { ehMovelDoChao } from '../../lib/mobilia'
import { sombrasNovasLigadas } from '../../lib/sombra'
import type { Prop } from '../../types/map'
import { imagemMostradaNaPintura } from '../imagemDaPintura'
import type { SombraDoChao } from './sombraDoChao'

export type PintarMoveis = (desenho: Graphics, itens: readonly Prop[]) => number

export interface MoveisComTapete {
  moveis(no: Graphics, itens: readonly Prop[], pintar: PintarMoveis): number
  /** Onde vai a imagem do mestre deste objeto quando ele mora no chão; `null` = no nó de sempre, por cima dos móveis. */
  lugarDaImagem(id: string): Container | null
  destruir(): void
}

export function criarMoveisComTapete(sombra: Pick<SombraDoChao, 'noTapete'>): MoveisComTapete {
  /** O desenho dos móveis de cima de cada nó que tem tapete. */
  const deCima = new Map<Graphics, Graphics>()

  /** O nó das imagens dos tapetes de cada nó que tem alguma, e de quem elas são. */
  const imagens = new Map<Graphics, { readonly lugar: Container; readonly ids: ReadonlySet<string> }>()

  /** Os tapetes com imagem deste nó; sem nenhum, o lugar deles sai. Quem pôs o sprite é quem o destrói. */
  function guardarImagens(no: Graphics, ids: ReadonlySet<string>): void {
    const antes = imagens.get(no)
    if (ids.size === 0) {
      if (antes === undefined) return
      imagens.delete(no)
      if (!antes.lugar.destroyed) antes.lugar.destroy()
      return
    }
    const lugar = antes?.lugar ?? new Container({ label: 'imagensDosTapetes', eventMode: 'none' })
    imagens.set(no, { lugar, ids })
    no.allowChildren = true
    // Embaixo da sombra, que também entra na posição 0: por isso vem depois dela.
    no.addChildAt(lugar, 0)
  }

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
      for (const outro of imagens.keys()) if (outro.destroyed) imagens.delete(outro)
      const noChao = itens.filter((p) => ehMovelDoChao(p.mobilia))
      const comImagem = new Set(noChao.filter((p) => imagemMostradaNaPintura(p) !== undefined).map((p) => p.id))
      const doChao = sombrasNovasLigadas() || comImagem.size > 0 ? noChao : []
      if (doChao.length === 0 || doChao.length === itens.length) {
        juntar(no)
        guardarImagens(no, comImagem)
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
      if (sombrasNovasLigadas() && sombra.noTapete.parent === null && !sombra.noTapete.destroyed) no.addChildAt(sombra.noTapete, 0)
      guardarImagens(no, comImagem)
      return pintar(no, doChao) + pintar(desenho, itens.filter((p) => !ehMovelDoChao(p.mobilia)))
    },
    lugarDaImagem(id) {
      for (const { lugar, ids } of imagens.values()) if (ids.has(id) && !lugar.destroyed) return lugar
      return null
    },
    destruir() {
      for (const no of [...deCima.keys()]) juntar(no)
      for (const no of [...imagens.keys()]) guardarImagens(no, new Set())
    },
  }
}
