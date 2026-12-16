import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, Region, Wall } from '../../types/map'
import { CUSTOS_DO_SOM, custoAte, ondaDoBarulho, ondaDoBarulhoNaCena, OUVIDO, type OuvidoDoGuarda, quemOuviu, reacaoAoBarulho, suspeitaPeloBarulho } from './onda'
import { alcanceDoPasso, casasQueContam, FALTA_DO_ARRASTO_ATE_CASAS } from './passo'

/**
 * A ONDA DO BARULHO (R3.1): a tabela do `DESENHO.md` §3 virando teste. Um corredor de 30 × 10 casas de 50 px; a
 * origem na casa (2, 5) e quem ouve na (8, 5), 6 casas em linha reta. No meio, na linha x = 300 px, de cima a baixo,
 * o que muda é a peça: nada, parede, porta fechada, aberta, trancada ou secreta.
 */
const GRID = 50
const ORIGEM = { x: 2.5 * GRID, y: 5.5 * GRID }
const OUVINTE = { x: 8.5 * GRID, y: 5.5 * GRID }
const DENTRO = { x: 4.5 * GRID, y: 5.5 * GRID }

function peca(door: Wall['door'], blocksMove = true): Wall {
  return { id: 'meio', x1: 300, y1: 0, x2: 300, y2: 500, blocksLight: true, blocksMove, door }
}
const porta = (open: boolean, extra: { locked?: boolean; secret?: boolean } = {}): Wall['door'] => ({ open, locked: extra.locked === true, kind: 'normal', ...(extra.secret === true ? { secret: true } : {}) })

function corredor(walls: Wall[], regions: Region[] = []): MapData {
  return { ...createEmptyMap('m-onda', 'Corredor', 30, 10, GRID), walls, regions }
}

const custoAteOOuvinte = (walls: Wall[]): number => custoAte(ondaDoBarulho(corredor(walls), ORIGEM, 30), OUVINTE, GRID)

describe('a onda do barulho: casa livre 1, porta fechada mais 4, parede mais 8', () => {
  it.each([
    ['casa livre', [], 6],
    ['parede', [peca(null)], 6 + CUSTOS_DO_SOM.parede],
    ['porta fechada', [peca(porta(false))], 6 + CUSTOS_DO_SOM.porta],
    ['porta trancada', [peca(porta(false, { locked: true }))], 6 + CUSTOS_DO_SOM.porta],
    ['porta aberta', [peca(porta(true))], 6],
    ['porta secreta (conta como parede)', [peca(porta(false, { secret: true }))], 6 + CUSTOS_DO_SOM.parede],
  ] as const)('%s: o som chega com o custo da tabela', (_caso, walls, custo) => {
    expect(custoAteOOuvinte([...walls])).toBeCloseTo(custo, 5)
  })

  it('os números são opção: a cena que põe a parede em 3 cobra 3; passou do alcance, ninguém ouve', () => {
    const map = corredor([peca(null)])
    expect(custoAte(ondaDoBarulho(map, ORIGEM, 30, 0, { porta: 2, parede: 3 }), OUVINTE, GRID)).toBeCloseTo(9, 5)
    // Alcance 14: a parede (6 + 8 = 14) já é o limite, e quem está do outro lado não ouve.
    expect(quemOuviu(ondaDoBarulho(map, ORIGEM, 14), [{ id: 'tome', ...OUVINTE }], GRID)).toEqual([])
    const ouviram = quemOuviu(ondaDoBarulho(map, ORIGEM, 30), [{ id: 'tome', ...OUVINTE }], GRID)
    // Ouve claro até a metade do alcance: 14 de 30 é claro.
    expect(ouviram).toEqual([{ id: 'tome', custo: expect.closeTo(14, 5), claro: true }])
  })
})

describe('a sala secreta segura o som até "Deixar ouvirem"', () => {
  /** A sala secreta é a metade de cá (até x = 300), com a PORTA ABERTA para o corredor: o que segura é a regra. */
  const cofre: Region = { id: 'r-cofre', points: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 500 }, { x: 0, y: 500 }], tag: '', fillColor: '#000', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre' }, secret: true }
  const map = corredor([peca(porta(true))], [cofre])
  const ouvintes = [
    { id: 'fora', ...OUVINTE },
    { id: 'dentro', ...DENTRO },
  ]

  it('ninguém de fora ouve, quem está dentro ouve, e a mancha para na parede; luta de 18 casas também não vaza', () => {
    for (const alcance of [12, 18]) {
      const { onda, presa } = ondaDoBarulhoNaCena({ map, origem: ORIGEM, alcance })
      expect(presa?.id).toBe('r-cofre')
      expect(quemOuviu(onda, ouvintes, GRID).map((q) => q.id)).toEqual(['dentro'])
      // A mancha: nenhuma casa com o meio fora da sala tem som.
      for (let i = 0; i < onda.custo.length; i += 1) {
        const coluna = onda.coluna + (i % onda.largura)
        if (coluna >= 6) expect(onda.custo[i]).toBe(Number.POSITIVE_INFINITY)
      }
    }
  })

  it('"Deixar ouvirem" (ou a sala que não segura) solta o som: quem está fora ouve pela porta aberta', () => {
    const deixado = ondaDoBarulhoNaCena({ map, origem: ORIGEM, alcance: 12, deixado: true })
    expect(deixado.presa).toBeNull()
    expect(quemOuviu(deixado.onda, ouvintes, GRID).map((q) => q.id)).toEqual(['dentro', 'fora'])
    const solta = ondaDoBarulhoNaCena({ map, origem: ORIGEM, alcance: 12, secretaSegura: false })
    expect(quemOuviu(solta.onda, ouvintes, GRID).map((q) => q.id)).toEqual(['dentro', 'fora'])
  })
})

describe('barulho só chama; no terceiro no mesmo lugar o guarda não vai e fica arisco', () => {
  it('três barulhos claros no mesmo lugar: vai, vai, arisco; um quarto em outro lugar, vai de novo', () => {
    let ouvidos: OuvidoDoGuarda[] = []
    const reacoes: string[] = []
    for (const [t, ponto] of [[0, ORIGEM], [20_000, ORIGEM], [40_000, { x: ORIGEM.x + 40, y: ORIGEM.y }], [60_000, OUVINTE]] as const) {
      const r = reacaoAoBarulho(ouvidos, ponto, t, true, true, GRID)
      reacoes.push(r.reacao)
      ouvidos = r.ouvidos
    }
    expect(reacoes).toEqual(['vai', 'vai', 'arisco', 'vai'])
    // Passados 120 s, ele esquece: o mesmo lugar volta a chamá-lo.
    expect(reacaoAoBarulho(ouvidos, ORIGEM, 40_000 + OUVIDO.memoriaMs, true, true, GRID).reacao).toBe('vai')
  })

  it('de longe só olha (a não ser logo depois de outro de longe); outro guarda já foi: este só olha; barulho nunca leva a 100', () => {
    expect(reacaoAoBarulho([], ORIGEM, 0, false, true, GRID).reacao).toBe('olha')
    const longe = reacaoAoBarulho([], ORIGEM, 0, false, true, GRID).ouvidos
    expect(reacaoAoBarulho(longe, ORIGEM, 5_000, false, true, GRID)).toMatchObject({ reacao: 'vai', claro: true })
    expect(reacaoAoBarulho([], ORIGEM, 0, true, false, GRID).reacao).toBe('olha')
    expect([suspeitaPeloBarulho(0, true), suspeitaPeloBarulho(0, false), suspeitaPeloBarulho(98, true), suspeitaPeloBarulho(99, true)]).toEqual([60, 40, 98, 99])
  })
})

describe('o anel do passo', () => {
  it('parado não faz barulho; até 3 casas em 3 s, 1; até 8, 3; mais, 7', () => {
    expect([0, 1, 3, 3.1, 8, 8.1, 20].map(alcanceDoPasso)).toEqual([0, 1, 1, 3, 3, 7, 7])
  })

  it('conta o arrasto que ainda vai andar (o `passosEm` do protótipo): andou 3 e faltam 6 soa como correr; a falta para em 9', () => {
    // O fôlego segura em 5 casas a cada 3 s: só as andadas nunca passam de "andando".
    expect(alcanceDoPasso(casasQueContam(3, 0))).toBe(1)
    expect(alcanceDoPasso(casasQueContam(3, 6))).toBe(7)
    expect(alcanceDoPasso(casasQueContam(1, 1.5))).toBe(1)
    expect(casasQueContam(1, 50)).toBe(1 + FALTA_DO_ARRASTO_ATE_CASAS)
    expect(casasQueContam(2, -1)).toBe(2)
  })
})
