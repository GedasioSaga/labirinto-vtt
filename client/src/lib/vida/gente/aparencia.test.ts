import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Region } from '../../../types/map'
import type { AreaDeGente } from '../../../types/mapa/vida'
import { LUGARES_DA_GENTE } from '../../../types/mapa/vida'
import { APARENCIAS_NO_FIO, aparenciaNoFio, lerAparencia } from './aparencia'
import { GRUPO_DO_OBJETO, GRUPOS_DE_OBJETO } from '../../mobilia/gruposDoObjeto'
import { desenhoDasAreas, lugarDaSala, lugarDoGrupo, lugarPeloNome } from './lugar'

/** Uma sala quadrada de 10 casas (40 px) com nome. */
function sala(id: string, nome: string, x0 = 0): Region {
  const p = [
    { x: x0, y: 0 },
    { x: x0 + 400, y: 0 },
    { x: x0 + 400, y: 400 },
    { x: x0, y: 400 },
  ]
  return { id, points: p, tag: '', fillColor: '#000', room: { shape: 'rect', name: nome } } as unknown as Region
}

function objeto(mobilia: string, x: number, y: number): Prop {
  return { id: `${mobilia}-${x}-${y}`, src: '', mobilia, x, y, width: 40, height: 40, linkedMapPath: null } as unknown as Prop
}

function mapa(regions: Region[], props: Prop[], gente: AreaDeGente[] = []): Pick<MapData, 'regions' | 'props' | 'gente'> {
  return { regions, props, gente }
}

describe('a aparência no fio (R1.3)', () => {
  it('ida e volta de toda cara, lugar e passo; 0 a 39 continuam a cara da cidade com o balanço do protótipo', () => {
    for (const lugar of LUGARES_DA_GENTE) {
      for (const forca of [0, 0.5, 1, 1.5]) {
        for (const cara of [0, 17, 39]) {
          const lida = lerAparencia(aparenciaNoFio(cara, { lugar, forcaDoBalanco: forca }))
          expect(lida).toEqual({ cara, lugar, forcaDoBalanco: forca })
        }
      }
    }
    expect(lerAparencia(25)).toEqual({ cara: 25, lugar: 'cidade', forcaDoBalanco: 1 })
    expect(APARENCIAS_NO_FIO).toBe(40 * 7 * 4)
  })

  it('número torto do fio dá a volta e nunca lança', () => {
    for (const n of [-1, APARENCIAS_NO_FIO + 3, 1.7, Number.NaN, Number.POSITIVE_INFINITY]) {
      const lida = lerAparencia(n)
      expect(lida.cara).toBeGreaterThanOrEqual(0)
      expect(lida.cara).toBeLessThan(40)
      expect(LUGARES_DA_GENTE).toContain(lida.lugar)
    }
  })
})

describe('o lugar da sala (roupa do lugar)', () => {
  it('os objetos decidem, com pelo menos 2; empate com a cidade fica com o lugar de cara própria', () => {
    const cais = sala('s1', 'Sala 1')
    expect(lugarDaSala(mapa([cais], [objeto('ancora', 100, 100), objeto('cordasEnroladas', 200, 200), objeto('cadeira', 300, 300)]), 's1')).toBe('porto')
    // Um objeto só não basta; o de fora da sala não conta.
    expect(lugarDaSala(mapa([cais], [objeto('bigorna', 100, 100), objeto('bigorna', 900, 100)]), 's1')).toBe('cidade')
    expect(lugarDaSala(mapa([cais], [objeto('bigorna', 100, 100), objeto('fornalha', 150, 150), objeto('cadeira', 200, 200), objeto('mesa', 250, 250)]), 's1')).toBe('oficina')
    // As categorias de 18/12/2026: todo grupo do Objeto e da Construção tem lugar (só "Outros" não vota), e as peças de
    // um grupo novo votam (duas da "Fábrica e usina" fazem a oficina).
    expect(GRUPOS_DE_OBJETO.filter((g) => g.id !== 'outros' && lugarDoGrupo(g.id) === undefined).map((g) => g.id)).toEqual([])
    const daFabrica = Object.entries(GRUPO_DO_OBJETO).filter(([, g]) => g === 'fabricaEUsina').map(([tipo]) => tipo)
    expect(daFabrica.length).toBeGreaterThan(1)
    expect(lugarDaSala(mapa([cais], daFabrica.slice(0, 2).map((tipo, i) => objeto(tipo, 100 + 100 * i, 100))), 's1')).toBe('oficina')
  })

  it('sem objeto que decida, vale o nome da sala; sem nada, cidade', () => {
    expect(lugarPeloNome('Capela do Forte')).toBe('templo')
    expect(lugarPeloNome('Pátio do QUARTEL')).toBe('militar')
    expect(lugarPeloNome('Cozinha')).toBeNull()
    expect(lugarDaSala(mapa([sala('s1', 'Cais velho')], []), 's1')).toBe('porto')
    expect(lugarDaSala(mapa([sala('s1', 'Sala grande')], []), 's1')).toBe('cidade')
  })

  it('a escolha do mestre vence o mapa; desligada, cidade; o balanço da área vai junto', () => {
    const regions = [sala('s1', 'Cais'), sala('s2', 'Cais', 500)]
    const gente: AreaDeGente[] = [
      { id: 'a', sala: 's1', quantidade: 10, roupaDoLugar: { ligada: true, lugar: 'castelo' }, balanco: { ligado: true, forca: 0.5 } },
      { id: 'b', sala: 's2', quantidade: 10, roupaDoLugar: { ligada: false }, balanco: { ligado: false, forca: 1 } },
      { id: 'c', sala: 's1', quantidade: 10 },
    ]
    const d = desenhoDasAreas(mapa(regions, [], gente))
    expect(d.get('a')).toEqual({ lugar: 'castelo', forcaDoBalanco: 0.5 })
    expect(d.get('b')).toEqual({ lugar: 'cidade', forcaDoBalanco: 0 })
    expect(d.get('c')).toEqual({ lugar: 'porto', forcaDoBalanco: 1 })
  })
})
