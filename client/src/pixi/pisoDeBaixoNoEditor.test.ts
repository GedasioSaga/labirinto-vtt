import type { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData } from '../types/map'
import { BORRAO_EM_CASAS, borraoNaPintura, planoDaPintura } from './andarDeBaixo/plano'
import { criarPisoDeBaixoNoEditor } from './pisoDeBaixoNoEditor'

const todos = (no: Container): Container[] => [no, ...no.children.flatMap(todos)]

describe('pisoDeBaixoNoEditor', () => {
  // Conferido num mapa de 200x200 casas em 23/12/2026: o borrão saía com 1,25 casa em vez de 0,2, e subir de andar deixava
  // 4 texturas de 4096x4096 presas (128 MB viravam 425). O filtro do tamanho do mapa é que as pede, e o Pixi não as devolve.
  it('num mapa grande o borrão tem o mesmo tamanho em casas, e nada do tamanho do mapa passa por filtro nem fica guardado', () => {
    for (const lado of [26, 200]) {
      const plano = planoDaPintura({ width: lado, height: lado, grid: 64 }, false)
      expect(borraoNaPintura(BORRAO_EM_CASAS.alta, 64, plano) / (64 * plano.escala)).toBeCloseTo(BORRAO_EM_CASAS.alta)
    }

    const embaixo = criarPisoDeBaixoNoEditor()
    const mapa: MapData = { ...createEmptyMap('m', 'Mapa', 200, 200, 64), tokens: [{ id: 't', characterId: null, name: 'T', x: 640, y: 640, size: 1, image: null }] }
    for (const modo of ['borrado', 'nitido'] as const) {
      embaixo.atualizar({ mapa, piso: 0, altura: 'alta', modo })
      const nos = todos(embaixo.camada)
      expect(nos.filter((no) => no.isCachedAsTexture)).toEqual([])
      expect(nos.flatMap((no) => no.filters ?? [])).toEqual([])
    }
    embaixo.camada.destroy({ children: true })
  })
})
