import { describe, expect, it } from 'vitest'
import { movelQueMexe } from '../../texturas/meioTermo/moveis/pecasQueMexem'
import type { TipoMobilia } from '../../types/map'
import { ROTULO_MOBILIA } from '../mobilia'
import { lugarDaPeca } from './animadores'
import { acharObjetos } from './doGrupoDoObjeto/busca'
import { efeitoEmVigor } from './efeitosDaPeca'
import { versoesDoMovel } from './versoes'

/** AS 16 PEÇAS DO DIESELPUNK: as versões, a busca, e o movimento da esteira e da prensa amostrado a cada 0,1 s. */

const PECAS: readonly TipoMobilia[] = [
  'chamineDeFabrica', 'turbogerador', 'motorADiesel', 'esteiraDeCarga', 'prensaHidraulica', 'fornoDeFundicao', 'ponteRolante', 'letreiroDeco',
  'sirene', 'relogioDePonto', 'bombaDePetroleo', 'bombaDeGasolina', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'aviaoAHelice',
]
/** Quem procura uma fábrica ou uma usina não quer estas três no meio: elas só vêm por "dieselpunk" e pelo nome. */
const DE_GUERRA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['meiaLagarta', 'tanqueDeGuerra', 'aviaoAHelice'])
const AMOSTRA_MS = 100
const DESLIGADO = { desligado: true } as const // as const: a chave só guarda o `true`

describe('as peças do dieselpunk', () => {
  it('têm 3 versões ou mais, a busca acha todas pelas palavras do tema, e a esteira e a prensa andam sem pular', () => {
    const itens = PECAS.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: '' }))
    for (const tipo of PECAS) expect(versoesDoMovel(tipo)?.opcoes.length ?? 0, tipo).toBeGreaterThanOrEqual(3)
    const achadas = (palavra: string): TipoMobilia[] => acharObjetos(itens, palavra).map(({ tipo }) => tipo).sort()
    expect(achadas('dieselpunk')).toEqual([...PECAS].sort())
    for (const palavra of ['fábrica', 'usina']) expect(achadas(palavra), palavra).toEqual(PECAS.filter((tipo) => !DE_GUERRA.has(tipo)).sort())

    const daEsteira = movelQueMexe('esteiraDeCarga', undefined)?.pecas.map((p) => p.animacao).filter((a) => a.animador === 'passa') ?? []
    expect(daEsteira.length).toBeGreaterThan(0)
    for (const a of daEsteira) {
      const caminho = Math.abs(a.curso?.x ?? 0)
      const amostras = Array.from({ length: (a.periodoMs * 3) / AMOSTRA_MS }, (_, i) => lugarDaPeca(a, 1, i * AMOSTRA_MS, false).dx)
      const passos = amostras.slice(1).map((x, i) => Math.abs(x - amostras[i]))
      // A volta ao começo acontece embaixo da tampa, uma vez por período; fora dela o passo é sempre o mesmo.
      const voltas = passos.filter((p) => p > caminho / 2).length
      expect(voltas).toBeLessThanOrEqual(3)
      for (const p of passos.filter((q) => q <= caminho / 2)) expect(p).toBeCloseTo((caminho * AMOSTRA_MS) / a.periodoMs, 6)
    }

    const doMartelo = movelQueMexe('prensaHidraulica', undefined)?.pecas.map((p) => p.animacao).find((a) => a.curso?.batida === true)
    if (doMartelo === undefined) throw new Error('a prensa não tem a peça que bate')
    const fundo = Math.hypot(doMartelo.curso?.x ?? 0, doMartelo.curso?.y ?? 0)
    const alturas = Array.from({ length: (doMartelo.periodoMs * 4) / AMOSTRA_MS }, (_, i) => {
      const { dx, dy } = lugarDaPeca(doMartelo, 1, i * AMOSTRA_MS, false)
      return Math.hypot(dx, dy) / fundo
    })
    const pancadas = alturas.filter((h, i) => h > 0.95 && (i === 0 || alturas[i - 1] <= 0.95)).length
    expect(pancadas, 'uma pancada por período').toBe(4)
    expect(Math.max(...alturas)).toBeLessThanOrEqual(1.0001)

    for (const mobilia of ['esteiraDeCarga', 'prensaHidraulica'] as const) {
      const nomes = (['giro', 'balanco'] as const).filter((nome) => efeitoEmVigor({ mobilia }, nome) !== null)
      expect(nomes.length, mobilia).toBeGreaterThan(0)
      for (const nome of nomes) expect(efeitoEmVigor({ mobilia, efeitos: { [nome]: DESLIGADO } }, nome)?.ligado, `${mobilia} ${nome} desligado`).toBe(false)
    }
    for (const parada of ['parada', 'travada']) expect(movelQueMexe(parada === 'parada' ? 'esteiraDeCarga' : 'prensaHidraulica', parada), parada).toBeNull()
  })
})
