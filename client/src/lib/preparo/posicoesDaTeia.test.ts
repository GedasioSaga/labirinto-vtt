/**
 * A TEIA sem tela: onde cada rosto fica na parede. Abrir de novo não embaralha,
 * ninguém cobre ninguém, e quem já tem lugar não sai dele. Dados inventados.
 */
import { describe, expect, it } from 'vitest'
import { arrumarTeia, cobre, type FioDaTeia } from './posicoesDaTeia'

/** Uma teia de tamanho de campanha velha: gente em grupos, com alguns fios entre eles. */
function campanhaGrande(rostos: number, fios: number): { ids: string[]; fios: FioDaTeia[] } {
  const ids = Array.from({ length: rostos }, (_, indice) => `v${indice}`)
  const lista = Array.from({ length: fios }, (_, indice): FioDaTeia => ({ de: `v${indice % rostos}`, para: `v${(indice * 7 + 3 + Math.floor(indice / rostos) * 11) % rostos}` }))
  return { ids, fios: lista.filter((fio) => fio.de !== fio.para) }
}

describe('posições da Teia', () => {
  it('a mesma teia dá sempre as mesmas posições, em qualquer ordem, e nenhum rosto cobre outro', () => {
    const { ids, fios } = campanhaGrande(200, 300)
    const uma = arrumarTeia(ids, fios, new Map())
    const outra = arrumarTeia([...ids].reverse(), [...fios].reverse(), new Map())
    expect([...outra].sort()).toEqual([...uma].sort())
    const pontos = [...uma.values()]
    expect(pontos).toHaveLength(200)
    expect(pontos.flatMap((a, i) => pontos.slice(i + 1).filter((b) => cobre(a, b)))).toEqual([])
  })

  it('quem já tem lugar fica exatamente nele; quem chega entra perto de quem se ligou a ele', () => {
    const { ids, fios } = campanhaGrande(40, 45)
    const antes = arrumarTeia(ids, fios, new Map())
    const depois = arrumarTeia([...ids, 'nova', 'sozinha'], [...fios, { de: 'nova', para: 'v5' }], antes)
    for (const [id, ponto] of antes) expect(depois.get(id)).toEqual(ponto)
    const nova = depois.get('nova')
    const dela = antes.get('v5')
    if (nova === undefined || dela === undefined) throw new Error('faltou um rosto')
    expect(Math.hypot(nova.x - dela.x, nova.y - dela.y)).toBeLessThan(600)
    expect([...antes.values()].filter((ponto) => cobre(ponto, nova))).toEqual([])
    expect(depois.has('sozinha')).toBe(true)
  })
})
