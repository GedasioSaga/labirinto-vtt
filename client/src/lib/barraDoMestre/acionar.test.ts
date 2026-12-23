import { describe, expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { acionarDaBarra, type MeiosDaBarra } from './acionar'
import type { MundoDaBarra } from './alvo'
import type { AcaoDaBarra } from './tipos'

/** Um programa com um de cada: o som, a cena, o personagem e, no mapa da cena, a alavanca e a ficha. */
function programa(vazio = false) {
  const mapa: MapData = {
    ...createEmptyMap('m1', 'Doca', 1000, 1000, 50),
    pins: vazio ? [] : [{ id: 'a1', kind: 'alavanca', x: 0, y: 0, nome: 'Comporta', description: '', image: null }],
    tokens: vazio ? [] : [{ id: 't1', characterId: null, name: 'Guarda', x: 0, y: 0, size: 1, image: null }],
  }
  const chamadas: string[] = []
  const mundo: MundoDaBarra = {
    som: (id) => (!vazio && id === 's1' ? { nome: 'Trovão', musica: false } : null),
    cena: (id) => (id === 'doca' || (!vazio && id === 'farol') ? { nome: id === 'doca' ? 'Doca' : 'Farol' } : null),
    personagem: (id) => (!vazio && id === 'p1' ? { nome: 'Nara' } : null),
    mapa: () => mapa,
  }
  const anotar = (nome: string) => (...ids: unknown[]) => void chamadas.push([nome, ...ids].join(' '))
  const meios: MeiosDaBarra = {
    tocarSom: (id) => (anotar('som')(id), true),
    irACena: anotar('cena'),
    abrirPersonagem: anotar('ficha'),
    irAPeca: (...ids) => (anotar('peca')(...ids), true),
    acionar: (...ids) => (anotar('acionar')(...ids), { frase: 'Abriu a Comporta.' }),
    rolar: (pedido, escondida) => void chamadas.push(`rolar ${pedido.count}d${pedido.sides}+${pedido.modifier} ${escondida ? 'escondida' : 'à vista'}`),
  }
  return { mundo, meios, chamadas }
}

const CASAS: [AcaoDaBarra, string][] = [
  [{ tipo: 'som', somId: 's1' }, 'som s1'],
  [{ tipo: 'cena', cenaId: 'farol' }, 'cena farol'],
  [{ tipo: 'personagem', personagemId: 'p1' }, 'ficha p1'],
  [{ tipo: 'peca', cenaId: 'doca', peca: 'ficha', id: 't1' }, 'peca doca ficha t1'],
  [{ tipo: 'automacao', cenaId: 'doca', onde: 'pino', id: 'a1' }, 'acionar doca pino a1'],
  [{ tipo: 'rolagem', formula: '2d6+3', escondida: true }, 'rolar 2d6+3 escondida'],
]

describe('clicar numa casa da barra de atalhos', () => {
  it('cada tipo chama o seu caminho, com o id da casa, e o alvo apagado diz por quê sem chamar nada', () => {
    for (const [acao, esperada] of CASAS) {
      const { mundo, meios, chamadas } = programa()
      expect(acionarDaBarra({ nome: 'x', acao }, mundo, meios).ok).toBe(true)
      expect(chamadas).toEqual([esperada])
    }

    const { mundo, meios, chamadas } = programa(true)
    const avisos = CASAS.slice(0, 5).map(([acao]) => acionarDaBarra({ nome: 'Antigo', acao }, mundo, meios))
    expect(avisos.map((r) => (r.ok ? 'fez' : r.aviso))).toEqual([
      'Antigo: Este som saiu da biblioteca.',
      'Antigo: Esta cena saiu da aventura.',
      'Antigo: Este personagem foi apagado.',
      'Antigo: Esta peça saiu do mapa.',
      'Antigo: Esta peça saiu do mapa.',
    ])
    expect(chamadas).toEqual([])

    // Sala fechada: a rolagem não some em silêncio.
    const semMesa = acionarDaBarra({ nome: '', acao: { tipo: 'rolagem', formula: '1d20' } }, mundo, { ...meios, rolar: null })
    expect(semMesa).toEqual({ ok: false, aviso: 'Abra a mesa online para rolar os dados.' })
  })
})
