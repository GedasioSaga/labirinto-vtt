/**
 * L1 do laboratório de mecânicas (docs/design/laboratorio-de-mecanicas/PLANO.md §6; o print #89 de 29/11/2026: "A
 * Arena de testes está muito bugada"): a Arena como mesa completa. Antes, a mesa da Arena não movia ninguém (o
 * empurrão saía "sem mapa: o mestre move"), não levava companion e não lia as condições criadas do mestre (a criada
 * virava um selo só com o nome). Personas do laboratório (`lib/laboratorio/personas.testkit.ts`), nada do dono.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { CASA_DA_ARENA, casaSobOPonto, casasDoJudge, type CasaDaArena } from '../../lib/arena/grade'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { AUTOR_DA_ARENA } from '../../lib/arena/estadoDaArena'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import { bastiao, CONDICOES_DO_LABORATORIO, FERIDA_ABERTA, geomante, mira, presa, type PersonaDoLaboratorio } from '../../lib/laboratorio/personas.testkit'
import { zonasNoMapa } from '../../pixi/drawZonas'
import { batalhaDaArena, useArenaStore } from '../../stores/arenaStore'
import { useCondicoesPropriasStore } from '../../stores/condicoesPropriasStore'
import { entradaDaArena, usar } from '../batalha/contratoDoCombate.testkit'

afterEach(() => {
  useArenaStore.getState().sair()
  useCondicoesPropriasStore.setState({ catalogo: [] })
})

function idDe(persona: PersonaDoLaboratorio, nome: string): string {
  const cartao = (persona.ficha.abas[ABA_DAS_TECNICAS] ?? []).find((candidato) => candidato.nome === nome)
  if (cartao === undefined) throw new Error(`${persona.ficha.nome} sem a técnica ${nome}`)
  return cartao.id
}

function cena() {
  const atual = batalhaDaArena.getState().cenas[CENA_DA_ARENA]
  if (atual === undefined) throw new Error('a batalha da Arena não ligou')
  return atual
}

function tokenDe(nome: string) {
  const token = useArenaStore.getState().sessao?.tokens.find((candidato) => candidato.name === nome)
  if (token === undefined) throw new Error(`${nome} não está no palco`)
  return token
}

const casaDe = (nome: string): CasaDaArena => casaSobOPonto(tokenDe(nome))
const distancia = (a: CasaDaArena, b: CasaDaArena): number => Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row))

describe('L1: a Arena como mesa completa', () => {
  it('a Onda Sísmica (Mover longe 2) leva o Bastião 2 casas na grade 12x8 e o Desfazer o devolve; o Lamaçal (zona) chega ao palco', () => {
    const arena = entradaDaArena({ a: [{ ficha: geomante.ficha, casa: { col: 4, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 5, row: 3 } }] })
    arena.vezDe('Geomante')
    expect(usar(arena, 'Geomante', idDe(geomante, 'Onda Sísmica'), ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(casaDe('Bastião')).toEqual({ col: 7, row: 3 })

    // O Desfazer da linha do golpe devolve o Bastião à casa de antes.
    const linha = cena().registro.filter((candidata) => JSON.stringify(candidata.reversao).includes('"empurrao"')).pop()
    if (linha === undefined) throw new Error('o empurrão não entrou no registro')
    expect(batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linha.id, AUTOR_DA_ARENA)).toBe(true)
    expect(casaDe('Bastião')).toEqual({ col: 5, row: 3 })

    // O Lamaçal na vez seguinte do Geomante: a zona nasce e o palco tem as casas dela para pintar (a conta do `drawZonas`).
    arena.passarAVez()
    arena.vezDe('Geomante')
    expect(usar(arena, 'Geomante', idDe(geomante, 'Lamaçal'), ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    const zonas = cena().turnos.zonas ?? []
    expect(zonas).toHaveLength(1)
    const noPalco = zonasNoMapa(zonas, useArenaStore.getState().sessao?.tokens ?? [], CASA_DA_ARENA)
    expect(noPalco.flatMap((zona) => zona.casas).some((casa) => casa.col === 5 && casa.row === 3)).toBe(true)
    expect(arena.selos('Bastião')).toContain('Lento')
  })

  it('a Presa nasce colada na Mira e fora do corpo do Judge; a Ferida Aberta do catálogo (Efeito na vez 5) tira 5 no começo da vez do Bastião; ficha de verdade nenhuma muda', () => {
    useCondicoesPropriasStore.setState({ catalogo: CONDICOES_DO_LABORATORIO })
    const reais = structuredClone([mira.ficha, presa.ficha, bastiao.ficha])
    const arena = entradaDaArena({ a: [{ ficha: mira.ficha, casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 3, row: 3 } }] }, [presa.ficha])

    // A Presa: token no palco, colada na Mira, com carta na ordem; nenhuma ficha embaixo do Judge.
    expect(distancia(casaDe('Presa'), casaDe('Mira'))).toBe(1)
    expect(cena().turnos.cartas.some((carta) => carta.nome === 'Presa')).toBe(true)
    const judge = cena().judge
    if (judge === undefined || judge === null) throw new Error('o Judge não entrou')
    const corpo = casasDoJudge(judge)
    for (const token of useArenaStore.getState().sessao?.tokens ?? []) expect(corpo.some((casa) => casa.col === casaSobOPonto(token).col && casa.row === casaSobOPonto(token).row)).toBe(false)
    expect(corpo.every((casa) => casa.row >= 0)).toBe(true)

    // A condição criada do catálogo, posta pela técnica, faz o que as peças dela dizem.
    arena.vezDe('Mira')
    expect(usar(arena, 'Mira', idDe(mira, 'Comando: Morder'), ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    // O selo sai com os turnos dele ("Ferida Aberta 3").
    expect(arena.selos('Bastião')).toContain(`${FERIDA_ABERTA.nome} 3`)
    const antes = arena.recurso('Bastião', 'hp')
    arena.vezDe('Bastião')
    const carta = cena().turnos.cartas.find((candidata) => candidata.nome === 'Bastião' && candidata.extra === undefined)
    if (carta === undefined || carta.personagemId === null) throw new Error('sem a carta do Bastião')
    const lembrete = (cena().turnos.combate?.[carta.personagemId]?.lembretes ?? []).find((candidato) => candidato.chave.endsWith(':sangra'))
    if (lembrete === undefined) throw new Error('a Ferida Aberta não pediu o Aplicar no começo da vez')
    expect(arena.passiva('Bastião', { tipo: 'lembrete', tokenId: carta.tokenId, cartaoId: lembrete.cartaoId, aplicar: true })).toBe(true)
    expect(arena.recurso('Bastião', 'hp')).toBe(antes - 5)

    // Nada saiu das cópias: as fichas de verdade e o catálogo do mestre estão como entraram.
    expect([mira.ficha, presa.ficha, bastiao.ficha]).toEqual(reais)
    expect(useCondicoesPropriasStore.getState().catalogo).toEqual(CONDICOES_DO_LABORATORIO)
  })
})
