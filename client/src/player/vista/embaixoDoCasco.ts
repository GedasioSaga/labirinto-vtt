import { Graphics, type Container } from 'pixi.js'
import { pontoNoCorpo, temCorpo } from '../../regras/veiculo/corpo'
import { estaNoAr, fichasNoAr } from '../../regras/veiculo/noAr'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import { drawOwnerRing } from '../ownerMarker'

/**
 * EMBAIXO DO CASCO (30/12/2026): a ficha dela no chão, com um dirigível por cima, fica coberta pelo balão. O aro de dona e um disco claro passam
 * por cima do casco e dizem onde ela está. É só da tela dela: ninguém mais recebe, e não é ficha, então não pega o toque.
 */

/** Acima de quem fala e de quem vai a bordo (`fichas.ts`). */
const Z_DO_CONTORNO = 3
const DISCO = { cor: 0xffffff, alfa: 0.15 }

interface FichaNaTela { readonly wrapper: Container; readonly radius: number }

/** As fichas dela que estão no chão com um casco no ar por cima. */
export function embaixoDeUmCasco(map: Pick<MapData, 'tokens' | 'grid'>, minhas: readonly string[]): string[] {
  const noAr = fichasNoAr(map)
  if (noAr.size === 0) return []
  const cascos = map.tokens.filter(temCorpo).filter(estaNoAr)
  return map.tokens
    .filter((t) => minhas.includes(t.id) && !noAr.has(t.id) && !temCorpo(t) && cascos.some((casco) => pisoDe(casco) === pisoDe(t) && pontoNoCorpo(casco, map.grid, t)))
    .map((t) => t.id)
}

export interface EmbaixoDoCasco {
  /** As fichas de agora; a tela inteira ou o remendo acabou de chegar. */
  sincronizar: (camada: Container, map: Pick<MapData, 'tokens' | 'grid'>, minhas: readonly string[]) => void
  /** Um quadro: cada contorno vai onde a ficha está desenhada, no deslize e no zoom. */
  acompanhar: (fichas: ReadonlyMap<string, FichaNaTela>, escala: number) => void
}

export function criarEmbaixoDoCasco(): EmbaixoDoCasco {
  const contornos = new Map<string, { no: Graphics; pintado: string }>()
  return {
    sincronizar(camada, map, minhas) {
      const agora = new Set(embaixoDeUmCasco(map, minhas))
      for (const [id, { no }] of contornos) {
        if (agora.has(id)) continue
        contornos.delete(id)
        no.destroy()
      }
      for (const id of agora) {
        if (contornos.has(id)) continue
        const no = new Graphics({ label: 'embaixo-do-casco', eventMode: 'none', zIndex: Z_DO_CONTORNO })
        camada.addChild(no)
        contornos.set(id, { no, pintado: '' })
      }
    },
    acompanhar(fichas, escala) {
      for (const [id, contorno] of contornos) {
        const ficha = fichas.get(id)
        contorno.no.visible = ficha?.wrapper.visible === true
        if (ficha === undefined) continue
        const pintado = `${ficha.radius}:${escala}`
        if (pintado !== contorno.pintado) {
          contorno.pintado = pintado
          drawOwnerRing(contorno.no, ficha.radius, escala)
          contorno.no.circle(0, 0, ficha.radius).fill({ color: DISCO.cor, alpha: DISCO.alfa })
        }
        contorno.no.position.copyFrom(ficha.wrapper.position)
      }
    },
  }
}
