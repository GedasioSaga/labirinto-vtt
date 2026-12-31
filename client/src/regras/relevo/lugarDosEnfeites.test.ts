/** O ACAMPAMENTO NO TOPO: a fogueira, a bandeira e os outros objetos da cena nascem fora das pedras que o relevo pinta. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { BLOCO_DE_ENFEITES, enfeitesDoBloco } from '../../texturas/relevo/enfeites'
import { relevoParaPintar } from '../../texturas/relevo/daMalha'
import { CENAS_PRONTAS, comACenaPronta } from './cenasProntas'
import { relevoDoAndar } from './dePe'
import { CARA_PADRAO, numeroDoMaterial } from './medidas'

const GRID = 64
/** O raio do desenho da pedra de tamanho 1, em quadrados. */
const RAIO_DA_PEDRA = 0.8

it('nenhum objeto da cena pronta fica em cima de pedra', () => {
  for (const cena of CENAS_PRONTAS.filter((c) => c.objetos !== undefined)) {
    for (const [largura, altura] of [[94, 74], [40, 30], [61, 53]]) {
      const { map } = comACenaPronta(createEmptyMap('cena', 'Cena', largura, altura, GRID), 0, cena)
      const relevo = relevoDoAndar(map, 0)
      if (relevo === undefined) throw new Error('a cena tem relevo')
      const { malha } = relevo
      const { sombra, beiraClara, mato } = CARA_PADRAO
      const pintar = relevoParaPintar(malha, { grade: GRID, base: undefined, cara: { sombra, beiraClara, mato, nevoa: 0 }, nevoaDe: 0, reservas: new Uint8Array(malha.L * malha.A), chaoPintado: () => numeroDoMaterial('grama') })
      const blocos = Array.from({ length: Math.ceil(malha.A / 2 / BLOCO_DE_ENFEITES) }, (_, j) => Array.from({ length: Math.ceil(malha.L / 2 / BLOCO_DE_ENFEITES) }, (_v, i) => enfeitesDoBloco(pintar, i, j))).flat(2)
      const pedras = blocos.filter((e) => e.nome.startsWith('pedra'))
      expect(pedras.length).toBeGreaterThan(5)
      const emCima = map.props.filter((p) => pedras.some((e) => {
        const alcance = (Math.max(p.width, p.height) / 2) / GRID + e.tam * RAIO_DA_PEDRA
        return Math.abs(e.x - p.x / GRID) < alcance && Math.abs(e.y - p.y / GRID) < alcance
      }))
      expect(emCima.map((p) => p.mobilia), `${cena.nome} em ${largura} x ${altura}`).toEqual([])
      expect(map.props.length).toBe(cena.objetos?.length)
    }
  }
})
