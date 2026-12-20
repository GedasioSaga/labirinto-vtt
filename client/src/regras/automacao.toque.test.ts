/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia f: as provas que faltavam do toque (`regras/automacao/toque.ts`). O passo com
 * atraso roda depois, sobre o mundo DAQUELA hora, e grava a marca na lista do mapa; o Desfazer (`planoDoDesfazer`)
 * volta tudo o que a ida fez, de baixo para cima e na hora.
 *
 * A torre de `lib/__fixtures__/hazardTower.ts` (grade 50): a porta entre B e C nasce fechada; o cofre é outra porta.
 */
import { describe, expect, it } from 'vitest'
import { porta, torre } from '../lib/__fixtures__/hazardTower'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData, Prop } from '../types/map'
import { automacaoNoMapa, novoMundo, planoDoDesfazer, planoDoToque, rodarPassoAtrasado, rodarToque, type PlanoDoToque } from './automacao'

const ONDE = { tipo: 'objeto' as const, id: 'alavanca' }
const LISTA: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  soDePerto: true,
  deNovo: 'volta',
  travaS: 2,
  efeitos: [
    { tipo: 'porta', ligado: true, alvo: 'porta-bc', valor: 'abrir' },
    { tipo: 'porta', ligado: true, alvo: 'porta-cofre', valor: 'abrir', atrasoS: 5 },
    { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: 'Uma grade range ao longe.' },
  ],
}

function mapa(lista: AutomacaoDoAcionavel = LISTA): MapData {
  const base = torre()
  const alavanca: Prop = { id: 'alavanca', src: '', x: 250, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'alavancaDeParede', automacao: lista }
  return { ...base, walls: [...base.walls, porta('porta-cofre', 1250, false)], props: [alavanca] }
}

const aberta = (m: MapData, id: string) => m.walls.find((w) => w.id === id)?.door?.open
const comPortaFechada = (m: MapData, id: string): MapData => ({ ...m, walls: m.walls.map((w) => (w.id === id && w.door !== null ? { ...w, door: { ...w.door, open: false } } : w)) })

/** O plano do mestre (força): a lista roda sem as conferências do jogador. */
function planoDe(lista: AutomacaoDoAcionavel): PlanoDoToque {
  const plano = planoDoToque(lista, { origem: 'mestre', estados: [], mochila: [], perto: true, agoraMs: 0 })
  if ('recusa' in plano) throw new Error(`a lista recusou: ${plano.recusa}`)
  return plano
}

/** A ida de agora e, 5 s depois, o passo com atraso sobre o mundo daquela hora (`mudarNoMeio` = o mestre mexeu antes). */
function idaEAtraso(mudarNoMeio: (m: MapData) => MapData = (m) => m) {
  const agora = rodarToque(ONDE, LISTA, planoDe(LISTA), novoMundo(mapa(), 0))
  const passo = agora.depois[0]
  if (passo === undefined) throw new Error('o passo com atraso não saiu')
  return { agora, passo, depois: rodarPassoAtrasado(ONDE, passo, novoMundo(mudarNoMeio(agora.mundo.mapa), 5_000)) }
}

describe('rodarPassoAtrasado: o passo com atraso', () => {
  it('sai em "depois" e roda sobre o mundo daquela hora: o que o mestre mudou no meio fica, e o antes vai à lista', () => {
    const { agora, passo, depois } = idaEAtraso((m) => comPortaFechada(m, 'porta-bc'))
    expect([aberta(agora.mundo.mapa, 'porta-bc'), aberta(agora.mundo.mapa, 'porta-cofre')], 'na hora, só a porta B-C').toEqual([true, false])
    expect([passo.indice, passo.atrasoS], 'o cofre espera 5 s').toEqual([1, 5])
    expect([aberta(depois.mapa, 'porta-cofre'), aberta(depois.mapa, 'porta-bc')], 'o cofre abre; a B-C que o mestre fechou no meio fica fechada').toEqual([true, false])
    const lista = automacaoNoMapa(depois.mapa, ONDE)
    expect(lista?.puxada).toBe(true)
    expect(lista?.efeitos.map((e) => e.antes), 'cada efeito que rodou guardou o antes, o atrasado inclusive').toEqual(['fechada', 'fechada', ''])
  })

  it('o efeito que o mestre trocou nesse meio não roda, e o acionável que sumiu não faz nada', () => {
    const { agora, passo } = idaEAtraso()
    const lista = automacaoNoMapa(agora.mundo.mapa, ONDE)
    if (lista === undefined) throw new Error('a lista sumiu do mapa')
    const outroAlvo: EfeitoDaAutomacao = { tipo: 'porta', ligado: true, alvo: 'porta-ab', valor: 'abrir', atrasoS: 5 }
    const trocada = novoMundo({ ...agora.mundo.mapa, props: agora.mundo.mapa.props.map((p) => ({ ...p, automacao: { ...lista, efeitos: lista.efeitos.map((e, i) => (i === 1 ? outroAlvo : e)) } })) }, 5_000)
    expect(rodarPassoAtrasado(ONDE, passo, trocada), 'outro alvo na posição: o mundo fica o mesmo').toBe(trocada)
    const semAlavanca = novoMundo({ ...agora.mundo.mapa, props: [] }, 5_000)
    expect(rodarPassoAtrasado(ONDE, passo, semAlavanca)).toBe(semAlavanca)
  })
})

describe('planoDoDesfazer: o Desfazer da lista', () => {
  it('volta tudo o que a ida fez, de baixo para cima e na hora; o mundo e a lista ficam como antes da ida', () => {
    const { depois } = idaEAtraso()
    const lista = automacaoNoMapa(depois.mapa, ONDE)
    if (lista === undefined) throw new Error('a lista sumiu do mapa')
    const volta = planoDoDesfazer(lista)
    expect(volta?.sentido).toBe('volta')
    expect(volta?.passos.map((p) => [p.indice, p.atrasoS]), 'o cofre primeiro, os dois na hora; o aviso não volta').toEqual([[1, 0], [0, 0]])
    if (volta === null) throw new Error('nada a desfazer')
    const desfeito = rodarToque(ONDE, lista, volta, novoMundo(depois.mapa, 6_000))
    expect(desfeito.depois).toEqual([])
    expect([aberta(desfeito.mundo.mapa, 'porta-bc'), aberta(desfeito.mundo.mapa, 'porta-cofre')]).toEqual([false, false])
    expect(automacaoNoMapa(desfeito.mundo.mapa, ONDE), 'sem a marca da puxada e sem os antes: a lista que o mestre montou').toEqual(LISTA)
  })

  it('sem nada a desfazer, null: a lista nunca puxada, e a que só tem o que não volta (aviso, esteira, "uma vez só")', () => {
    expect(planoDoDesfazer(LISTA)).toBeNull()
    const soOQueNaoVolta: AutomacaoDoAcionavel = {
      ...LISTA,
      puxada: true,
      efeitos: [
        { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: 'Range.', antes: '' },
        { tipo: 'esteira', ligado: true, alvo: 'sala-a', valor: 'avancar', rodadas: 3, cadaS: 6, antes: '' },
        { tipo: 'porta', ligado: true, alvo: 'porta-bc', valor: 'abrir', umaVezSo: true, usado: true, antes: 'fechada' },
      ],
    }
    expect(planoDoDesfazer(soOQueNaoVolta)).toBeNull()
  })
})
