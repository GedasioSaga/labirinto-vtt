import { describe, expect, it } from 'vitest'
import { LUZ_POR_PERIODO, ambienteDoPeriodo } from '../../lib/periodo'
import { createEmptyMap } from '../../lib/mapFactory'
import { tintaComAtmosfera } from '../../pixi/atmosfera/tinta'
import { criarLuzesDaCena } from '../../pixi/cidade/luzesDaCena'
import { canais, type Tinta } from '../../pixi/luz/partePura'
import type { MapData } from '../../types/map'
import type { IdDaAtmosfera } from '../../types/mapa/atmosfera'
import { numerosNaTela } from '../atmosfera/receitas'
import { gravarQuintal, type PecaDoQuintal } from '../cidade/blocoDoQuintal'
import { FABRICA_DO_IMPERIO } from '../cidade/imperio/estilos'
import { luzesDoImperio } from '../cidade/imperio/luzesDoImperio'
import { cidadeErguida } from '../cidade/mar/mar.testkit'
import { escolhasLidas } from '../cidade/pronta/escolhas'
import { casasDaComum, casasNaCidade } from '../cidade/pronta/planta'
import { corNaHora } from './corDaHora'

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
    // O jardim que gira encolhe um pouco para caber, e o caminho de 3,96 casas dele segue aceso; o de 3, não.
    const caminho = (w: number): PecaDoQuintal => ({ tipo: 'piso', f: 0, x: 8, y: 8, giro: 0, w, d: 9, piso: 'marmore', lados: 15, camada: 0 })
    expect([3.96, 3].map((w) => luzesDoImperio([], gravarQuintal([caminho(w)])).length)).toEqual([1, 0])
  })

  it('com uma atmosfera ligada, o dourado não dobra, as luzes não estouram e a noite não apaga; sem a cor da hora as duas se multiplicam como antes', () => {
    const com = (periodo: 'tarde' | 'noite', pronta: IdDaAtmosfera, corDaHora: number): { readonly canais: readonly number[]; readonly daHora: readonly number[]; readonly luz: number } => {
      const daHora: Tinta = { periodo, rgb: Number.parseInt(corNaHora(periodo, '#000000', 1).slice(1), 16), alfa: periodo === 'tarde' ? 0.6 : 0.85, fatorDaLuz: LUZ_POR_PERIODO[periodo] }
      const junta = tintaComAtmosfera(daHora, periodo, { numeros: () => numerosNaTela({ pronta, ajustes: {} }), escuro: () => false }, 1, corDaHora)
      return { canais: canais(junta?.rgb ?? 0), daHora: canais(daHora.rgb).map((v) => 255 - (255 - v) * daHora.alfa), luz: junta?.fatorDaLuz ?? 0 }
    }
    const dourada = com('tarde', 'entardecer', 1)
    expect(longe(dourada.canais, dourada.daHora)).toBeLessThan(25)
    expect(dourada.luz).toBeLessThan(LUZ_POR_PERIODO.tarde + 0.1)
    expect(com('tarde', 'entardecer', 0).canais[2]).toBeLessThan(dourada.canais[2] - 40)
    const aurora = com('noite', 'aurora', 1)
    expect(longe(aurora.canais, aurora.daHora)).toBeLessThan(5)
    expect(aurora.luz).toBe(1)
  })
})
