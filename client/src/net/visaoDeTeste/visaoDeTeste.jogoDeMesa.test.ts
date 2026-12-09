import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { hostWorldOf, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { MapData, Prop, Token } from '../../types/map'
import { PILHA_DO_EDITOR } from '../avisosDaPonte'
import { JOGO_DE_MESA_REF_DO_MESTRE } from '../protocoloDoJogoDeMesa'
import { criarParDeCanais, type Canal } from './canal'
import type { JanelaDeTeste } from './janela'
import { criarControladorDaVisao, fichasParaTeste, type ControladorDaVisao } from './visaoDeTeste'
import { editorSerializado, janelaSemTela, semAventura } from './visaoDeTeste.fixture'

/**
 * VISÃO DE JOGADOR — os jogos de mesa testados sozinho (docs/design/jogos-de-mesa/PLANO.md). O jogador de teste,
 * encostado na mesa, desafia o mestre como na LAN; o convite e a partida chegam ao mestre pelo estado do controlador
 * (`jogosDeMesa`), e ele responde pela ponte de TESTE. Nada chega às stores do editor; recarregar a janela zera.
 */

const GRADE = 50
const ANA: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 125, y: 125, size: 1, image: null }
const MESA: Prop = { id: 'mesa-1', src: '', x: 175, y: 125, width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'mesa' }

function taverna(): MapData {
  return { ...createEmptyMap('m-taverna', 'Taverna', 10, 10, GRADE), tokens: [ANA], props: [MESA] }
}

describe('Visão de jogador — jogos de mesa contra o mestre', () => {
  let controlador: ControladorDaVisao | null = null

  afterEach(() => {
    controlador?.fechar()
    vi.restoreAllMocks()
    useToastStore.setState({ toasts: [] })
  })

  it('o jogador de teste desafia o mestre; o mestre vê o convite, aceita pela ponte de teste e a partida começa nos dois lados', async () => {
    useToastStore.setState({ toasts: [] })
    semAventura()
    useMapStore.getState().loadMap(taverna())
    let canalDaJanela: Canal | null = null
    let sessaoAberta: string | null = null
    const visao = criarControladorDaVisao({
      getMap: () => useMapStore.getState().map,
      getWorld: () => hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map),
      avisos: PILHA_DO_EDITOR,
      abrirCanal: () => {
        const [doHost, daJanela] = criarParDeCanais()
        canalDaJanela = daJanela
        return doHost
      },
      criarJanela: (): JanelaDeTeste => ({
        abrir: async (sessao) => {
          sessaoAberta = sessao
        },
        fechar: async () => {},
        mostrar: async () => true,
        desligar: () => {},
      }),
    })
    controlador = visao
    visao.definirFichas(fichasParaTeste(useMapStore.getState().map.tokens, new Map()), null)
    const antes = editorSerializado()

    visao.abrir(ANA.id)
    await vi.waitFor(() => expect(sessaoAberta).not.toBeNull())
    if (sessaoAberta === null || canalDaJanela === null) throw new Error('a janela não abriu')
    const canal: Canal = canalDaJanela
    const sessao: string = sessaoAberta
    const janela = janelaSemTela(canal, sessao, 'jogar')
    await vi.waitFor(() => expect(janela.conexao().getState().status).toBe('playing'))
    const conexao = janela.conexao()

    expect(conexao.desafiarNaMesa(MESA.id, 'damas', [JOGO_DE_MESA_REF_DO_MESTRE])).toBe(true)
    await vi.waitFor(() => expect(visao.estado().jogosDeMesa?.convites).toMatchObject([{ propId: MESA.id, jogo: 'damas', lugarDoMestre: 1 }]))
    const convite = visao.estado().jogosDeMesa?.convites[0]?.convite ?? ''

    visao.ponte()?.responderConviteDeMesa(convite, true)
    await vi.waitFor(() => expect(visao.estado().jogosDeMesa?.partidas).toMatchObject([{ partida: convite, lugarDoMestre: 1, vez: 0, acabou: false }]))
    await vi.waitFor(() => expect(conexao.getState().jogoDeMesa).toMatchObject({ partida: { partida: convite, lugar: 0 } }))
    // Nada do jogo chegou às stores do editor.
    expect(editorSerializado()).toBe(antes)

    // Recarregar a janela é uma geração nova: a partida morava na ponte que saiu.
    canal.enviar({ de: 'janela', tipo: 'ola', sessao })
    await vi.waitFor(() => expect(visao.estado().jogosDeMesa).toBeUndefined())
  })
})
