/** O CHÃO DA RUA DO CONSTRUTOR: o que ele põe no mapa tem textura no programa, e volta com o mesmo nome. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { puxarRua } from '../../../regras/construtor/noBairro'
import { CHAOS } from '../../../regras/construtor/catalogo'
import { abrirDoMapa } from '../../../regras/construtor/combinar'
import { noConstrutor } from '../../../regras/construtor/deHoje'
import { paraHoje } from '../../../regras/construtor/paraHoje'
import { ateOFim } from '../../../regras/construtor/prontas'
import type { MapData } from '../../../types/map'
import { texturaDoCatalogo } from '../../catalogo'

it('cada chão que ele oferece é pintado no mapa e é lido de volta igual', () => {
  const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 60, 60, 50), offFloor: 'free' }
  const aqui = ateOFim(abrirDoMapa(vazio))
  CHAOS.forEach(([chao], k) => puxarRua(aqui.cidade, [[5, 5 + k * 12], [50, 5 + k * 12]], { chao }))
  const { map } = paraHoje(vazio, aqui, aqui.cidade)
  expect(map.floor.map((p) => texturaDoCatalogo(p.material ?? '')?.id)).toEqual(map.floor.map((p) => p.material))
  expect([...ateOFim(noConstrutor(map, [])).cidade.mesa.t.ruas.values()].map((r) => r.chao).sort()).toEqual(CHAOS.map(([chao]) => chao).sort())
})
