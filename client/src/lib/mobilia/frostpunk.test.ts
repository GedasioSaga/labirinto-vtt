import { describe, expect, it } from 'vitest'
import { claroDoPulso } from '../../pixi/maquinas/luzesDaMaquina'
import { pintadoEm } from '../../regras/lugares/roboDosLugares.testkit'
import { chaoDoMapaComCalor, fontesDeCalor, neveQueSobra } from '../../regras/calor/derrete'
import type { FloorPiece, MapData, Prop, TipoMobilia, Token } from '../../types/map'
import { usaCampoDoFormato71, VERSOES_DO_FORMATO_71 } from '../doMapFile/formato71'
import { buildRegionFromPoints, buildWallFromDraft } from '../drawingFactory'
import { createEmptyMap } from '../mapFactory'
import { criarMovel, ROTULO_MOBILIA } from '../mobilia'
import { acharObjetos } from './doGrupoDoObjeto/busca'
import { versoesDoMovel } from './versoes'

/** AS 13 PEÇAS DO FROSTPUNK: as versões, a busca, o calor que derrete a neve do chão, o pulso do gerador a cada 0,1 s e o formato que o app de antes não abre. */

const PECAS: readonly TipoMobilia[] = [
  'geradorCentral', 'torreDeCalor', 'siloComFaixa', 'tuboGigante', 'portaoDeEngrenagem', 'postoDeCarvao', 'serrariaAVapor', 'trenoAVapor', 'casaDeLata',
  'panelaoDoRefeitorio', 'sinoDeTurno', 'geloPendurado', 'automatoDeQuatroPatas',
]
const GRADE = 50
const AMOSTRA_MS = 100

const chao = (material: string, x = 0): FloorPiece => ({ id: `${material}-${x}`, op: 'add', material, modifiers: {}, shape: { kind: 'poly', points: [{ x, y: 0 }, { x: x + 2000, y: 0 }, { x: x + 2000, y: 2000 }, { x, y: 2000 }] } })
const gerador = (mais: Partial<Prop> = {}): Prop => ({ ...criarMovel('geradorCentral', { x: 1000, y: 1000 }, GRADE, 'gerador'), ...mais })

describe('as peças do frostpunk', () => {
  it('têm 3 versões ou mais, a busca acha todas, e o calor de cada gerador só derrete a neve, dura o que a ficha manda e pulsa sem pular', () => {
    const itens = PECAS.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: '' }))
    for (const tipo of PECAS) expect(versoesDoMovel(tipo)?.opcoes.length ?? 0, tipo).toBeGreaterThanOrEqual(3)
    expect(acharObjetos(itens, 'frostpunk').map(({ tipo }) => tipo).sort()).toEqual([...PECAS].sort())

    const neve = [chao('neve')]
    const visto = (props: Prop[], floor: FloorPiece[], x = 1000) => pintadoEm(chaoDoMapaComCalor({ props, grid: GRADE }, floor))(x, 1000)
    expect(visto([gerador()], neve)).toBe('neve-derretida')
    // A chapa posta por cima da neve continua por cima, e onde não há neve nada muda.
    expect(visto([gerador()], [chao('neve'), chao('chapa-xadrez')])).toBe('chapa-xadrez')
    expect(chaoDoMapaComCalor({ props: [gerador()], grid: GRADE }, [chao('terra-arada')])).toHaveLength(1)
    // Outro pedaço da mesma neve, posto antes ou depois, não desliga o calor daqui.
    for (const floor of [[chao('neve'), chao('neve', 4000)], [chao('neve', 4000), chao('neve')]]) expect([visto([gerador()], floor), visto([gerador()], floor, 5000)]).toEqual(['neve-derretida', 'neve'])
    // Dez geradores são dez manchas.
    const dez = Array.from({ length: 10 }, (_nada, i) => gerador({ id: `g${i}`, x: 1000 + i * 2000, efeitos: { calor: { valor: 6 } } }))
    expect(dez.map(({ x }) => visto(dez, dez.map((_g, i) => chao('neve', i * 2000)), x))).toEqual(dez.map(() => 'neve-derretida'))
    for (const semCalor of [{ efeitos: { calor: { desligado: true } } }, { mobiliaVersao: 'congelado' }, { mobiliaVersao: 'destruido' }, { hidden: true }] satisfies Partial<Prop>[]) {
      expect(chaoDoMapaComCalor({ props: [gerador(semCalor)], grid: GRADE }, neve), JSON.stringify(semCalor)).toBe(neve)
    }
    const [longe, perto] = [18, 6].map((valor) => fontesDeCalor([gerador({ efeitos: { calor: { valor } } })], GRADE))
    expect(longe[0].raio - perto[0].raio).toBeCloseTo(12 * GRADE, 6)
    expect(neveQueSobra(perto, 1000, 1000)).toBe(0)
    expect(neveQueSobra(perto, 1000 + perto[0].raio, 1000)).toBe(1)

    const claros = Array.from({ length: 120 }, (_nada, i) => claroDoPulso(i * AMOSTRA_MS, 0.3))
    expect(Math.min(...claros)).toBeGreaterThanOrEqual(0.5)
    expect(Math.max(...claros)).toBeLessThanOrEqual(1)
    expect(Math.max(...claros) - Math.min(...claros)).toBeGreaterThan(0.4)
    for (const [i, claro] of claros.slice(1).entries()) expect(Math.abs(claro - claros[i])).toBeLessThan(0.06)
  })

  it('o app de antes não apaga nada disto: a peça, a versão gelada, a parede e a neve do telhado pedem o formato 71, no mapa e no corpo de um pino', () => {
    const vazio = createEmptyMap('m', 'M', 20, 20, GRADE)
    const com = (muda: Partial<MapData>): boolean => usaCampoDoFormato71({ ...vazio, ...muda })
    const objeto = (tipo: TipoMobilia, mobiliaVersao?: string) => ({ ...criarMovel(tipo, { x: 100, y: 100 }, GRADE, 'o'), mobiliaVersao })
    for (const tipo of PECAS) expect(com({ props: [objeto(tipo)] }), tipo).toBe(true)
    // Object.keys devolve string: as chaves da tabela são tipos de peça.
    for (const tipo of Object.keys(VERSOES_DO_FORMATO_71) as TipoMobilia[]) {
      expect(com({ props: [objeto(tipo)] }), `${tipo} de sempre`).toBe(false)
      for (const versao of VERSOES_DO_FORMATO_71[tipo] ?? []) {
        expect(versoesDoMovel(tipo)?.opcoes.map((o) => o.id), tipo).toContain(versao)
        expect(com({ props: [objeto(tipo, versao)] }), `${tipo} ${versao}`).toBe(true)
      }
    }
    const pino = { corpo: { objeto: objeto('trenoAVapor') } } as unknown as Token // `as`: o formato só lê o corpo do pino.
    expect(com({ tokens: [pino] })).toBe(true)
    const parede = buildWallFromDraft('p', { x: 0, y: 0 }, { x: 100, y: 0 })
    expect(com({ walls: [parede] })).toBe(false)
    for (const material of ['ferro-com-gelo', 'madeira-com-neve', 'tijolo-congelado', 'vidro-embacado', 'muralha-de-gelo'] as const) expect(com({ walls: [{ ...parede, material }] }), material).toBe(true)
    const sala = buildRegionFromPoints('s', [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }])
    const comTelhado = (neve?: number): MapData['regions'] => [{ ...sala, room: { shape: 'polygon', name: 'Casa', telhado: { forma: 'duasAguas', ...(neve === undefined ? {} : { neve }) } } }]
    expect(com({ regions: comTelhado() })).toBe(false)
    expect(com({ regions: comTelhado(40) })).toBe(true)
  })
})
