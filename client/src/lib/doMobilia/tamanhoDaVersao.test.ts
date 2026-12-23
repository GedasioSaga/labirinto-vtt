/**
 * O TAMANHO DA VERSÃO (23/12/2026, item 16 do goal): a pilha de três caixas e o trio na neve têm pegada própria. Trocar
 * a versão leva a pegada de fábrica de uma para a de fábrica da outra, no mesmo centro; a que o mestre esticou fica.
 */
import { describe, expect, it } from 'vitest'
import { efeitoDeVersao } from '../../regras/automacao/efeitos/versaoDoObjeto'
import { novoMundo } from '../../regras/automacao/mundo'
import type { MapData, Prop } from '../../types/map'
import { trocarVersaoDoMovel } from '../fabricaDoMapa/objetos'
import { createEmptyMap } from '../mapFactory'
import { criarMovel, movelComOutroTipo } from '../mobilia'

const GRADE = 64
const CENTRO = { x: 640, y: 480 }

const caixa = (): Prop => criarMovel('caixaReforcada', CENTRO, GRADE, 'caixa')
const mapaCom = (prop: Prop): MapData => ({ ...createEmptyMap('armazem', 'Armazém', 1280, 960, GRADE), props: [prop] })

/** A pegada do único objeto do mapa, em casas, e o centro dele. */
function noMapa({ props: [prop] }: MapData): { casas: number[]; x: number; y: number } {
  const emCasas = (px: number): number => Math.round((px / GRADE) * 1000) / 1000
  return { casas: [emCasas(prop.width), emCasas(prop.height)], x: prop.x, y: prop.y }
}

describe('o tamanho da versão', () => {
  it('sem esticar, a pilha abre na pegada dela, no mesmo centro, e voltar para a fechada devolve o mapa de antes', () => {
    const antes = mapaCom(caixa())
    const pilha = trocarVersaoDoMovel(antes, 'caixa', 'pilha')
    expect(noMapa(pilha)).toEqual({ casas: [1.6, 1.3], ...CENTRO })
    expect(noMapa(trocarVersaoDoMovel(pilha, 'caixa', 'aberta'))).toEqual({ casas: [0.9, 0.9], ...CENTRO })
    expect(trocarVersaoDoMovel(pilha, 'caixa', 'fechada')).toEqual(antes)
  })

  it('a que o mestre esticou fica do tamanho dele, na ida e na volta', () => {
    const esticada = trocarVersaoDoMovel(mapaCom({ ...caixa(), width: GRADE * 2 }), 'caixa', 'pilha')
    expect(noMapa(esticada).casas).toEqual([2, 0.9])
    const pilha = trocarVersaoDoMovel(mapaCom(caixa()), 'caixa', 'pilha')
    expect(noMapa(pilha).casas).toEqual([1.6, 1.3])
    const maior = mapaCom({ ...pilha.props[0], height: GRADE * 2 })
    expect(noMapa(trocarVersaoDoMovel(maior, 'caixa', 'fechada')).casas).toEqual([1.6, 2])
  })

  it('a alavanca que troca a versão e o Tipo que mantém a versão seguem a mesma conta', () => {
    const antes = novoMundo(mapaCom(caixa()), 0)
    const efeito = { tipo: 'versao', ligado: true, alvo: 'caixa', valor: 'pilha' } as const
    const ida = efeitoDeVersao.aplicar({ sentido: 'ida', indice: 0, efeito, atrasoS: 0 }, antes)
    expect(noMapa(ida.mapa)).toEqual({ casas: [1.6, 1.3], ...CENTRO })
    const volta = efeitoDeVersao.aplicar({ sentido: 'volta', indice: 0, efeito, atrasoS: 0, como: 'antes', antes: 'fechada' }, ida)
    expect(volta.mapa).toEqual(antes.mapa)
    const trocada = movelComOutroTipo({ ...criarMovel('barril', CENTRO, GRADE, 'barril'), mobiliaVersao: 'trio' }, 'caixoteNevado', GRADE)
    expect(noMapa(mapaCom(trocada)).casas).toEqual([1.6, 1.4])
  })
})
