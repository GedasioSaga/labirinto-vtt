import { describe, expect, it } from 'vitest'
import { ambienteDoPeriodo } from '../../lib/periodo'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarLuzesDaCena } from '../../pixi/cidade/luzesDaCena'
import type { MapData } from '../../types/map'
import { FABRICA_DO_IMPERIO } from '../cidade/imperio/estilos'
import { cidadeErguida } from '../cidade/mar/mar.testkit'
import { escolhasLidas } from '../cidade/pronta/escolhas'
import { casasDaComum, casasNaCidade } from '../cidade/pronta/planta'

/** A COR DA HORA: a cidade nova tem a tarde e a noite do protótipo; o mapa que já existia, a tinta e as luzes de sempre. */
const escolhas = escolhasLidas({ tipo: 'imperio', imperio: { ...FABRICA_DO_IMPERIO, estilo: 'classico' } })
const erguida = cidadeErguida({ ...escolhas, tamanhoDaPronta: casasNaCidade(escolhas, casasDaComum(escolhas), 7) }, 7)
const capital: MapData = erguida.cidade === undefined ? erguida : { ...erguida, cidade: { ...erguida.cidade, luzes: 0.7 } }
const comACor = (map: MapData, corDaHora: number): MapData => (map.cidade === undefined ? map : { ...map, cidade: { ...map.cidade, corDaHora } })

/** O que sobra de um branco debaixo da tinta deste período. */
function brancoAs(map: MapData, periodo: 'tarde' | 'noite'): number[] {
  const { cor, forca } = ambienteDoPeriodo(map, periodo)
  return [16, 8, 0].map((bits) => Math.round(255 - (255 - ((Number.parseInt(cor.slice(1), 16) >> bits) & 255)) * forca))
}
const longe = (a: readonly number[], b: readonly number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i])))

describe('a cor da hora', () => {
  it('forte dá a tarde e a noite do protótipo, suave dá a tinta de sempre, e a cor que o mestre escolheu para a cena vence', () => {
    const vazio = createEmptyMap('v', 'V', 20, 20, 64)
    for (const periodo of ['tarde', 'noite'] as const) { // as const: os dois períodos com tinta
      expect(ambienteDoPeriodo(capital, periodo)).toEqual(ambienteDoPeriodo(vazio, periodo))
      expect(ambienteDoPeriodo(comACor(capital, 0), periodo)).toEqual(ambienteDoPeriodo(vazio, periodo))
      const dele = { cor: '#336699', forca: 0.4 }
      const doMestre: MapData = { ...comACor(capital, 1), ambientePorPeriodo: { [periodo]: dele } }
      expect(ambienteDoPeriodo(doMestre, periodo).cor).toBe(dele.cor)
    }
    expect(longe(brancoAs(comACor(capital, 1), 'tarde'), [230, 178, 146])).toBeLessThanOrEqual(2)
    expect(longe(brancoAs(comACor(capital, 1), 'noite'), [58, 70, 112])).toBeLessThanOrEqual(2)
  })

  it('as luzes da capital acendem só com ela, e a jogadora acende só as do que já viu', () => {
    const aparece = { telhados: true, chao: true }
    const quantas = (map: MapData): number => criarLuzesDaCena()(map, 1, aparece)?.luzes.length ?? 0
    const forte = comACor(capital, 1)
    expect(quantas(forte) - quantas(capital)).toBeGreaterThan(40)
    // Ela viu a arena e mais nada: três fogos na areia, e nem mais um.
    const arena = capital.cidade?.obras?.find((pilha) => pilha.length > 1 && pilha[0][4] === 39)
    const dela: MapData = { ...capital, cidade: undefined, estiloDasCasas: { corDaHora: 1, luz: 0.7 }, casasVistas: [{ id: 'o', c: [arena?.[0][1] ?? 0, arena?.[0][2] ?? 0, 0, 0, 0, 0], ...(arena === undefined ? {} : { o: arena }) }] }
    expect([arena !== undefined, quantas({ ...dela, floor: [] })]).toEqual([true, 3])
  })
})
