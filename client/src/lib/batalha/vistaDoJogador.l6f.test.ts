// @vitest-environment node
/**
 * L6f DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6e" (a)): o caído erguido pelo PJ
 * entra no bando dele (`comErguidosEmDia`, dentro de `comBandosEmDia`), e na vez do bando o recorte da jogadora traz o
 * comando do erguido, como o do invocado que o dono comanda; o fio o lê. Sem a marca do Erguer, nada muda.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha } from './combate'
import { comBandosEmDia, idDoBando } from './invocacao'
import { turnosVazios } from './turnos'
import { traduzirCondicao } from '../condicoes/traducao'
import { brakka, ERGUIDO, rosa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'

const ROSA = 'p_rosa'
const BRAKKA = 'p_brakka'
const personagens = [
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const }, // as const: o literal do tipo da ficha, não conversão
  { ...brakka.ficha, id: BRAKKA, tipo: 'npc' as const }, // as const: idem
]
const cartas = [ROSA, BRAKKA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

function erguidoPelaRosa(marcado: boolean): SeloDaBatalha {
  const montada = { id: 'cond_erguido', nome: ERGUIDO.nome, tipo: ERGUIDO.tipo, pecas: ERGUIDO.pecas, prazo: ERGUIDO.prazo, saidas: ERGUIDO.saidas }
  const traduzido = traduzirCondicao(montada, { quemPos: { personagemId: ROSA } })
  return {
    id: 'selo_erguido',
    tokenId: `tok_${BRAKKA}`,
    nome: traduzido.nome,
    turnos: null,
    total: null,
    ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }),
    ...(traduzido.posPor === undefined ? {} : { posPor: traduzido.posPor }),
    ...(marcado ? { erguido: { blocos: 4 } } : {}),
  }
}

/** A jogadora da Rosa (a Bia), que vê as duas fichas. */
const daBia: ContextoDoJogador = {
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map([[`tok_${ROSA}`, 'Rosa'], [`tok_${BRAKKA}`, 'Brakka']]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
}

function naVezDoBando(marcado: boolean) {
  const turnos = comBandosEmDia({ ...turnosVazios(), cartas, vez: `carta_${ROSA}`, selos: [erguidoPelaRosa(marcado)] }, () => 'Bando de Rosa')
  return { turnos, vista: vistaParaJogador({ turnos: { ...turnos, vez: idDoBando(`tok_${ROSA}`) }, registro: [], regras: null }, daBia) }
}

describe('L6f (a): o erguido pelo PJ no bando dele, na tela da jogadora', () => {
  it('o Brakka erguido pela Rosa sai das cartas, entra no bando dela, e a Bia o comanda na vez do bando (o fio lê)', () => {
    const { turnos, vista } = naVezDoBando(true)
    expect(turnos.cartas.map((carta) => carta.id)).toEqual([`carta_${ROSA}`, idDoBando(`tok_${ROSA}`)])
    expect(vista.comando?.membros.map((membro) => membro.tokenId)).toEqual([`tok_${BRAKKA}`])
    expect(vista.comando?.membros[0]?.acoes.blocos.limite).toBe(4)
    expect(lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))?.comando?.membros.map((membro) => membro.tokenId)).toEqual([`tok_${BRAKKA}`])
  })

  it('sem a marca do Erguer (o Encantar, ou selo de antes), o Brakka segue com a carta própria', () => {
    const { turnos } = naVezDoBando(false)
    expect(turnos.cartas.map((carta) => carta.id)).toEqual([`carta_${ROSA}`, `carta_${BRAKKA}`])
    expect(turnos.invocados ?? []).toEqual([])
  })
})
