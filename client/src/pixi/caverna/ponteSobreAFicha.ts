/**
 * A PONTE DA CAVERNA POR CIMA DE QUEM PASSA EMBAIXO: a ponte é pintada no azulejo da rocha, abaixo das fichas, e só o pedaço que cobre
 * cada ficha é pintado de novo, solto, na faixa das pontes por cima. A mesma peça no editor e na tela da jogadora.
 */
import { BufferImageSource, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { relevoDoAndar } from '../../regras/relevo/dePe'
import type { CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import { tintaDaCaverna } from '../../texturas/caverna/cores'
import { pintarPassagemAvulsa } from '../../texturas/caverna/ligacoes'
import { PX } from '../../texturas/caverna/pintorDaRocha'
import type { MapData } from '../../types/map'
import { quemPassaEmbaixo } from '../relevo/relevoDoMapa'

export interface PonteSobreAFicha {
  readonly no: Container
  /** `piso: null` = o recorte da jogadora, que só tem o andar dela. `caverna: null` = nenhuma. `true` = o desenho mudou. */
  atualizar: (map: MapData, piso: number | null, caverna: Pick<CavernaParaPintar, 'grade' | 'aparencia' | 'passagens'> | null) => boolean
}

export function criarPonteSobreAFicha(): PonteSobreAFicha {
  const no = new Container({ label: 'pontesDaCavernaPorCima' })
  let desenhado = ''
  return {
    no,
    atualizar(map, piso, caverna) {
      const pontes = caverna?.passagens.filter((l) => l.que !== 'escada' && l.que !== 'rampa') ?? []
      const r = pontes.length === 0 ? undefined : relevoDoAndar(map, piso ?? 0)
      const daCaverna = new Set(pontes.map((l) => l.id))
      const embaixo = r === undefined ? [] : quemPassaEmbaixo(map, r, piso).filter((quem) => daCaverna.has(quem.ponte))
      const agora = embaixo.length === 0 ? '' : JSON.stringify([embaixo, pontes, caverna?.aparencia, map.id])
      if (agora === desenhado) return false
      desenhado = agora
      for (const filho of [...no.children]) filho.destroy({ children: true, texture: true, textureSource: true })
      if (caverna === null || r === undefined) return true
      no.scale.set(caverna.grade)
      const tinta = tintaDaCaverna(caverna.aparencia)
      const escala = r.grade / caverna.grade
      // A jogadora descobre a ponte aos pedaços, e cada pedaço da mesma ponte acusa a mesma ficha.
      const vistos = new Set<string>()
      for (const { ponte, x, y, raio } of embaixo) {
        const chave = `${ponte}|${x}|${y}`
        if (vistos.has(chave)) continue
        vistos.add(chave)
        const [cx, cy, alcance] = [x * escala, y * escala, raio * escala]
        const [pedaco, recorte] = [new Container(), new Graphics().circle(cx, cy, alcance).fill(0xffffff)]
        for (const l of pontes) {
          if (l.id !== ponte) continue
          const { px, L, A, passo, x: x0, y: y0 } = pintarPassagemAvulsa(l, tinta, [cx, cy], alcance, PX)
          const peca = new Sprite(new Texture({ source: new BufferImageSource({ resource: px, width: L, height: A, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) }))
          peca.position.set(x0, y0)
          peca.scale.set(passo)
          pedaco.addChild(peca)
        }
        pedaco.addChild(recorte)
        pedaco.mask = recorte
        no.addChild(pedaco)
      }
      return true
    },
  }
}
