/**
 * O QUE ENTRA NO MEIO DOS MÓVEIS na tela da jogadora. Lá os móveis de uma camada saem todos num desenho só (`drawPropSilhouettes`), e duas
 * coisas têm de ficar no meio dele:
 *
 * - A SOMBRA EM CIMA DO TAPETE (22/12/2026, item 1): por cima do que mora no chão, embaixo da mesa;
 * - A IMAGEM DO MESTRE na pintura, no tapete e na bandeira (29/12/2026): logo acima da peça dela. O que vem depois na ordem de desenho a
 *   cobre, como no editor (`porLogoAcima`, em `drawProps.ts`): a mesa posta no tapete, e também a mancha de sangue e a placa de pressão,
 *   que são do chão como ele. Num nó por cima de tudo, a imagem escondia dela a pista que o mestre via.
 *
 * Quem precisa disso parte a lista em TRECHOS: o primeiro é o desenho do nó, e os outros são filhos dele, cada um depois da imagem ou da
 * sombra que ele cobre. Sem tapete com sombra e sem imagem há um trecho só, e a tela é a de antes, sem nó a mais.
 */
import { Container, Graphics } from 'pixi.js'
import { ehMovelDoChao } from '../../lib/mobilia'
import { naOrdemDeDesenho } from '../../lib/mobilia/vistaTresQuartos'
import { sombrasNovasLigadas } from '../../lib/sombra'
import type { MapData, Prop } from '../../types/map'
import { imagemMostradaNaPintura } from '../imagemDaPintura'
import type { SombraDoChao } from './sombraDoChao'

export type PintarMoveis = (desenho: Graphics, itens: readonly Prop[]) => number

export interface MoveisComTapete {
  moveis(no: Graphics, itens: readonly Prop[], pintar: PintarMoveis, vistaDosMoveis?: MapData['vistaDosMoveis']): number
  /** Onde vai a imagem do mestre deste objeto: logo acima dele. `null` = ele não saiu por aqui (o nó de sempre, por cima dos móveis). */
  lugarDaImagem(id: string): Container | null
  destruir(): void
}

/** Os móveis que saem juntos num desenho. */
interface Trecho {
  readonly itens: Prop[]
  /** De quem é a imagem que vem logo acima deste desenho: a última peça dele. */
  imagemDe: string | null
  readonly noChao: boolean
}

/** Os trechos na ordem de desenho: cada um acaba na peça que leva imagem e, com `sombraNoMeio`, onde acaba o que mora no chão. */
function emTrechos(naOrdem: readonly Prop[], sombraNoMeio: boolean): Trecho[] {
  const trechos: Trecho[] = []
  for (const prop of naOrdem) {
    const noChao = ehMovelDoChao(prop.mobilia)
    let trecho = trechos.at(-1)
    if (trecho === undefined || trecho.imagemDe !== null || (sombraNoMeio && trecho.noChao !== noChao)) {
      trecho = { itens: [], imagemDe: null, noChao }
      trechos.push(trecho)
    }
    trecho.itens.push(prop)
    if (imagemMostradaNaPintura(prop) !== undefined) trecho.imagemDe = prop.id
  }
  return trechos
}

/** Os filhos de um nó: o desenho de cada trecho depois do primeiro, e o lugar da imagem de cada peça que tem uma. */
interface PartesDoNo {
  readonly desenhos: Graphics[]
  readonly lugares: Map<string, Container>
}

export function criarMoveisComTapete({ noTapete }: Pick<SombraDoChao, 'noTapete'>): MoveisComTapete {
  const partes = new Map<Graphics, PartesDoNo>()

  function soltarSombra(no: Graphics): void {
    if (noTapete.parent === no) no.removeChild(noTapete)
  }

  /** Fica com os `quantos` primeiros desenhos e com as imagens de `ids`; o resto sai. Quem pôs o sprite na imagem é quem o destrói. */
  function podar({ desenhos, lugares }: PartesDoNo, quantos: number, ids: ReadonlySet<string | null>): void {
    for (const sobra of desenhos.splice(quantos)) if (!sobra.destroyed) sobra.destroy()
    for (const [id, lugar] of lugares) {
      if (ids.has(id)) continue
      lugares.delete(id)
      if (!lugar.destroyed) lugar.destroy()
    }
  }

  /** O nó volta a ser um desenho só. */
  function juntar(no: Graphics): void {
    soltarSombra(no)
    const doNo = partes.get(no)
    if (doNo === undefined) return
    partes.delete(no)
    podar(doNo, 0, new Set())
  }

  return {
    moveis(no, itens, pintar, vistaDosMoveis) {
      for (const outro of partes.keys()) if (outro.destroyed) partes.delete(outro)
      const comSombra = sombrasNovasLigadas() && itens.some((p) => ehMovelDoChao(p.mobilia)) && itens.some((p) => !ehMovelDoChao(p.mobilia))
      if (!comSombra && !itens.some((p) => imagemMostradaNaPintura(p) !== undefined)) {
        juntar(no)
        return pintar(no, itens)
      }
      if (!comSombra) soltarSombra(no)
      const trechos = emTrechos(naOrdemDeDesenho(itens, vistaDosMoveis), comSombra)
      const doNo = partes.get(no) ?? { desenhos: [], lugares: new Map<string, Container>() }
      partes.set(no, doNo)
      const { desenhos, lugares } = doNo
      podar(doNo, trechos.length - 1, new Set(trechos.map(({ imagemDe }) => imagemDe)))
      // O Pixi 8 só avisa contra filho em desenho; a ordem (o desenho, depois os filhos) é a que se quer. `addChild` leva o que já é filho para o fim.
      no.allowChildren = true
      return trechos.reduce((pintados, { itens: doTrecho, imagemDe, noChao }, i) => {
        let desenho = no
        if (i > 0) {
          // A sombra é uma só: fica no primeiro nó com tapete, o das camadas de baixo.
          const comecaOResto = comSombra && !noChao && trechos[i - 1].noChao
          if (comecaOResto && !noTapete.destroyed && (noTapete.parent === null || noTapete.parent === no)) no.addChild(noTapete)
          desenhos[i - 1] ??= new Graphics({ label: 'restoDosMoveis' })
          desenho = desenhos[i - 1]
          no.addChild(desenho)
        }
        if (imagemDe !== null) {
          const lugar = lugares.get(imagemDe) ?? new Container({ label: 'imagemDaPeca', eventMode: 'none' })
          lugares.set(imagemDe, lugar)
          no.addChild(lugar)
        }
        return pintados + pintar(desenho, doTrecho)
      }, 0)
    },
    lugarDaImagem(id) {
      for (const { lugares } of partes.values()) {
        const lugar = lugares.get(id)
        if (lugar !== undefined && !lugar.destroyed) return lugar
      }
      return null
    },
    destruir() {
      for (const no of [...partes.keys()]) juntar(no)
    },
  }
}
