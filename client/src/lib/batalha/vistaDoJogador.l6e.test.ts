// @vitest-environment node
/**
 * L6e DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6d" (g2)): na vez do PJ encantado
 * por outro, o recorte que o jogador recebe pela LAN diz que é a vez da ficha dele, mas que o mestre a comanda
 * (`vezDoMestre`), e o leitor do fio (`lerEstadoParaJogador`) deixa o campo passar. Sem o selo, a vez volta a ser dele.
 */
import { describe, expect, it, vi } from 'vitest'
import type { SeloDaBatalha } from './combate'
import { turnosVazios } from './turnos'
import { traduzirCondicao } from '../condicoes/traducao'
import { ENCANTADO, rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'

const YUME = 'p_yume'
const ROSA = 'p_rosa'
const personagens = [
  { ...yume.ficha, id: YUME, tipo: 'npc' as const }, // as const: o literal do tipo da ficha, não conversão
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const }, // as const: idem
]
const cartas = [YUME, ROSA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

function encantadaPelaYume(): SeloDaBatalha {
  const montada = { id: 'cond_encantado', nome: ENCANTADO.nome, tipo: ENCANTADO.tipo, pecas: ENCANTADO.pecas, prazo: ENCANTADO.prazo, saidas: ENCANTADO.saidas }
  const traduzido = traduzirCondicao(montada, { quemPos: { personagemId: YUME } })
  const turnos = traduzido.turnos ?? null
  return { id: 'selo_encantado', tokenId: `tok_${ROSA}`, nome: traduzido.nome, turnos, total: turnos, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }), ...(traduzido.posPor === undefined ? {} : { posPor: traduzido.posPor }) }
}

/** A jogadora da Rosa (a Bia), que vê as duas fichas. */
const daBia: ContextoDoJogador = {
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map([[`tok_${YUME}`, 'Yume'], [`tok_${ROSA}`, 'Rosa']]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
}

const naVezDaRosa = (selos: SeloDaBatalha[]) => vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${ROSA}`, selos }, registro: [], regras: null }, daBia)

describe('L6e (g2): o "mestre comanda" no recorte do PJ encantado', () => {
  it('a vez da Rosa encantada pela Yume chega à Bia como do mestre, e o fio a lê; sem o selo, é a vez dela', () => {
    const encantada = naVezDaRosa([encantadaPelaYume()])
    expect({ minhaVez: encantada.minhaVez, vezDoMestre: encantada.vezDoMestre }).toEqual({ minhaVez: false, vezDoMestre: true })
    expect(lerEstadoParaJogador(JSON.parse(JSON.stringify(encantada)))?.vezDoMestre).toBe(true)
    const livre = naVezDaRosa([])
    expect({ minhaVez: livre.minhaVez, vezDoMestre: livre.vezDoMestre }).toEqual({ minhaVez: true, vezDoMestre: undefined })
  })

  it('L6e (g): o "só mira quem pôs" do selo do Provocado passa pelo fio até a mira da jogadora', () => {
    const vista = naVezDaRosa([])
    const soMira = { tokenId: `tok_${YUME}`, nome: 'Yume' }
    const cartas = vista.cartas.map((carta) => (carta.tokenId === `tok_${ROSA}` ? { ...carta, selos: [{ nome: 'Provocado', turnos: 2, soMira }] } : carta))
    const lido = lerEstadoParaJogador(JSON.parse(JSON.stringify({ ...vista, cartas })))
    expect(lido?.cartas.find((carta) => carta.tokenId === `tok_${ROSA}`)?.selos?.[0]?.soMira).toEqual(soMira)
  })

  it('o fio tira o "mestre comanda" junto da vez dele (forjado), com aviso, e o recorte chega (Fase 2 da arrumação)', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const valido = JSON.parse(JSON.stringify(naVezDaRosa([])))
    const lido = lerEstadoParaJogador({ ...valido, vezDoMestre: true })
    expect(lido).toEqual(lerEstadoParaJogador(valido))
    expect(lido?.vezDoMestre).toBeUndefined()
    expect(aviso.mock.calls.some((chamada) => String(chamada[0]).includes('"vezDoMestre"'))).toBe(true)
    aviso.mockRestore()
  })
})
