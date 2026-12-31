import { Graphics, type Container } from 'pixi.js'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { prediosComGente, prediosDoMapa, prediosNoMonumento, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import type { MapData } from '../../types/map'

/**
 * O TELHADO ABERTO (P57): o buraco na faixa dos telhados, no contorno de cada prédio em que há uma ficha. É uma máscara ao contrário: o
 * telhado não se repinta, e o chão de dentro já está no andar do quintal. Sem ninguém dentro, máscara nenhuma.
 */
const NENHUM: readonly PredioDaObra[] = []
let vistos: { readonly do: readonly unknown[]; readonly predios: readonly PredioDaObra[] } = { do: [], predios: NENHUM }

/** Os prédios de telhado aberto na tela do mestre: os que têm uma ficha dentro e o do cartão, com a chave Ver por dentro. O mesmo mapa devolve a MESMA lista. */
export function prediosAMostra(map: MapData, piso: number): readonly PredioDaObra[] {
  if (piso !== 0 || map.cidade?.obras === undefined) return NENHUM
  const { escolhido, verPorDentro } = useFerramentaDoBairro.getState()
  const olhado = verPorDentro && escolhido?.tipo === 'monumento' ? map.cidade.monumentos?.find((m) => m.id === escolhido.id) : undefined
  const agora = [map.cidade.obras, map.tokens, olhado]
  if (agora.every((v, i) => v === vistos.do[i])) return vistos.predios
  const comGente = prediosComGente(prediosDoMapa(map), map.tokens.filter((t) => pisoDe(t) === 0))
  const predios = olhado === undefined ? comGente : [...new Set([...comGente, ...prediosNoMonumento(map, olhado)])]
  const mesmos = predios.length === vistos.predios.length && predios.every((p, i) => p === vistos.predios[i])
  vistos = { do: agora, predios: mesmos ? vistos.predios : predios }
  return vistos.predios
}

export interface TelhadosAbertos {
  abrir: (predios: readonly PredioDaObra[]) => void
}

export function criarTelhadosAbertos(telhados: Container): TelhadosAbertos {
  const buraco = new Graphics({ label: 'telhadosAbertos', eventMode: 'none' })
  telhados.addChild(buraco)
  let abertos: readonly PredioDaObra[] = []
  return {
    abrir(predios) {
      if (predios.length === abertos.length && predios.every((p, i) => p === abertos[i])) return
      abertos = predios
      buraco.clear()
      for (const { contornos } of predios) for (const c of contornos) buraco.poly(c.flatMap((p) => [p.x, p.y])).fill(0xffffff)
      if (predios.length === 0) telhados.mask = null
      else telhados.setMask({ mask: buraco, inverse: true })
    },
  }
}
