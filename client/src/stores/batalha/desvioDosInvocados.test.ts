/**
 * L2 parte 2 (laboratório de mecânicas §3.2, "Reação": "Sozinho, d20 + N = o host rola na hora"): o desvio sozinho do
 * invocado valia só na Arena (o relógio do boneco lia `reacaoDosInvocados`); no MAPA o golpe nele ficava esperando a
 * caixa REAÇÃO do mestre. Agora a loja da mesa de verdade (`useBatalhaStore`) rola sozinha: o d20 + 5 da peça e, em
 * seguida, a melhor defesa. Caminho real (aventura, mapa e batalha de verdade, pela mesa do contrato); só o relógio é
 * de mentira. Dados inventados; 1 teste.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pedidoDeInvocacao } from '../../components/batalha/dadosDaInvocacao'
import { pedidoDoGolpe } from '../../components/batalha/MiraDoGolpe'
import { entradaDoMapaDoMestre } from '../../components/batalha/contratoDoCombate.testkit'
import { pedidosDaVez } from '../../components/batalha/pedidosDaVez'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { OPCAO_PRINCIPAL } from '../../lib/batalha/invocacao'
import { camposComTextoGerado } from '../../lib/batalha/mecanica/textoGerado'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { useAdventureStore } from '../adventureStore'
import { useBatalhaStore } from '../batalhaStore'
import { useMapStore } from '../mapStore'
import { ATRASO_DO_DESVIO_MS } from './desvioDosInvocados'

const MESTRE = { tipo: 'mestre' } as const

function cartaoDe(id: string, nome: string, mecanica: MecanicaGuardada): CartaoDaFicha {
  return { id, nome, campos: camposComTextoGerado({}, mecanica, SISTEMA_ONE_PIECE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

/** A peça v8 com "desvia sozinho, d20 + 5" (1x1, 1 por uso, vida fixa). */
const SENTINELA = cartaoDe('cart_sentinela_do_desvio', 'Sentinela de Teste', {
  versao: 8,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Sentinela', vida: 200, dano: 20, casas: 2, max: 1, concentracao: 0, ultra: false, carga: 3, reage: { mod: 5 } }],
})

const GOLPE = cartaoDe('cart_golpe_do_desvio', 'Golpe do Desvio', {
  versao: 7,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  dano: { base: { fixo: 40 } },
})

const INVOCADORA: Personagem = ficha('Invocadora do Desvio', { agilidade: 80, espirito: 30 }, { hp: 500, sp: 100, escudo: 0 }, { habilidades: [SENTINELA] })
const ALGOZ: Personagem = { ...ficha('Algoz do Desvio', { agilidade: 10 }, { hp: 600, sp: 60, escudo: 0 }, { habilidades: [GOLPE] }), tipo: 'npc' }

afterEach(() => {
  vi.useRealTimers()
  useBatalhaStore.getState().reset()
})

describe('o desvio sozinho do invocado no mapa', () => {
  it('o golpe na Sentinela rola o d20 + 5 dela sozinho e a defesa sai, sem a caixa REAÇÃO do mestre', () => {
    vi.useFakeTimers()
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: INVOCADORA, casa: { col: 3, row: 3 } }], b: [{ ficha: ALGOZ, casa: { col: 9, row: 3 } }] })
    const [cena] = Object.keys(useBatalhaStore.getState().cenas)
    if (cena === undefined) throw new Error('a batalha do mapa não ligou')
    // A cena da batalha é a aberta (o invocado nasce no mapa que está na tela).
    useAdventureStore.setState({ activeSceneId: cena })
    const turnos = () => {
      const agora = useBatalhaStore.getState().cenas[cena]?.turnos
      if (agora === undefined) throw new Error('a batalha do mapa desligou')
      return agora
    }

    mapa.vezDe(INVOCADORA.nome)
    expect(pedidosDaVez(useBatalhaStore, cena, MESTRE).invocar?.(pedidoDeInvocacao(mapa.token(INVOCADORA.nome), SENTINELA.id, OPCAO_PRINCIPAL, null, null))).toBe(true)
    const [pendente] = turnos().invocacoes ?? []
    if (pendente === undefined) throw new Error('a invocação não ficou esperando o mestre')
    // O clique do mestre na casa (4, 3), colada na dona.
    const casa = useMapStore.getState().map.grid
    const sentinela = useBatalhaStore.getState().colocarInvocado(cena, pendente.id, { x: 4.5 * casa, y: 3.5 * casa })
    if (sentinela === null) throw new Error('a Sentinela não nasceu no mapa')

    mapa.vezDe(ALGOZ.nome)
    const golpe = mapa.golpe(ALGOZ.nome, GOLPE.id)
    expect(mapa.agir(ALGOZ.nome, pedidoDoGolpe(golpe, { alvos: [{ tokenId: sentinela, dano: golpe.dano.valor }], surpresa: false, perfurante: golpe.perfurante, perfuracao: null, custo: null, acao: null, selo: null })).ok).toBe(true)
    const alvoNaSentinela = () => (turnos().golpes ?? []).flatMap((pendenteDoGolpe) => pendenteDoGolpe.alvos).find((alvo) => alvo.tokenId === sentinela)
    // Antes do atraso, o golpe espera: ninguém rolou ainda.
    expect(alvoNaSentinela()?.rolagem).toBeUndefined()

    // 1º passo: o d20 + 5 da peça.
    vi.advanceTimersByTime(ATRASO_DO_DESVIO_MS)
    const rolagem = alvoNaSentinela()?.rolagem
    expect(rolagem?.modificador).toBe(5)
    expect((rolagem?.total ?? 0) - (rolagem?.d20 ?? 0)).toBe(5)

    // 2º passo: a melhor defesa sai e o golpe fecha (o alvo some dos pendentes ou ganha o dano final).
    vi.advanceTimersByTime(ATRASO_DO_DESVIO_MS)
    const depois = alvoNaSentinela()
    expect(depois === undefined || depois.danoFinal !== undefined).toBe(true)
    expect((useBatalhaStore.getState().cenas[cena]?.registro ?? []).some((linha) => linha.texto.includes('Sentinela'))).toBe(true)
  })
})
