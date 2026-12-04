/**
 * L1 do laboratório de mecânicas (docs/design/laboratorio-de-mecanicas/PLANO.md §6; o print #89 de 29/11/2026: "A
 * Arena de testes está muito bugada"): a Arena como mesa completa. Antes, a mesa da Arena não movia ninguém (o
 * empurrão saía "sem mapa: o mestre move"), não levava companion e não lia as condições criadas do mestre (a criada
 * virava um selo só com o nome). Personas do laboratório (`lib/laboratorio/personas.testkit.ts`), nada do dono.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { CASA_DA_ARENA, casaSobOPonto, casasDoJudge, casasDoNomeAcimaDoJudge, type CasaDaArena } from '../../lib/arena/grade'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { AUTOR_DA_ARENA } from '../../lib/arena/estadoDaArena'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import type { Efeito, MecanicaV1 } from '../../lib/batalha/mecanica/modelo'
import type { PedidoDeAcao, SeloDaBatalha } from '../../lib/batalha/combate'
import type { LadoDaMira } from '../../lib/batalha/area'
import { bastiao, bastiaoDoResgate, bastiaoSentinela, cleriga, comAs, comDano, CONDICOES_DO_LABORATORIO, copiaIlusoria, FERIDA_ABERTA, geomante, geomanteDaMuralha, geomanteDoVortice, mira, passivaComGatilho, presa, rosa, rosaDoRicochete, ricocheteGuiado, rosaGuiada, sombra, tecnica, yume, yumeSubstituta, lyraDaRuna, type PersonaDoLaboratorio } from '../../lib/laboratorio/personas.testkit'
import { armadilhasVistas } from '../../lib/batalha/zona'
import { paraJson } from '../../lib/nuvem/json'
import type { CarriedItem } from '../../types/map'
import type { CartaoDaFicha } from '../../lib/personagem'
import { zonasNoMapa } from '../../pixi/drawZonas'
import { batalhaDaArena, useArenaStore } from '../../stores/arenaStore'
import { useBatalhaStore } from '../../stores/batalhaStore'
import { useCondicoesPropriasStore } from '../../stores/condicoesPropriasStore'
import { useMapStore } from '../../stores/mapStore'
import { CENA_DO_MAPA, entradaDaArena, entradaDoMapaDoJogador, entradaDoMapaDoMestre, pedidoDaTela, usar, type EntradaDoContrato } from '../batalha/contratoDoCombate.testkit'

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

/** O Desfazer da última linha que deslocou alguém (a reversão "empurrao" serve para empurrão, puxão e "leva quem usa"). */
function desfazerODeslocamento(): void {
  const linha = cena().registro.filter((candidata) => JSON.stringify(candidata.reversao).includes('"empurrao"')).pop()
  if (linha === undefined) throw new Error('o deslocamento não entrou no registro')
  expect(batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linha.id, AUTOR_DA_ARENA)).toBe(true)
}

/** A vaga da mochila com as peças da técnica `cartao` como efeito (o item virado técnica). */
function vagaDoItem(id: string, nome: string, cartao: CartaoDaFicha): CarriedItem {
  const pecas = paraJson(cartao.mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error(`${nome} não virou peças`)
  return { id, nome, quantidade: 3, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
}

/** Um golpe de 5 que não erra, com alcance 6 (o alvo longe, para ver o caminho), e o Mover pedido. */
function comMover(mover: Extract<Efeito, { tipo: 'mover' }>): (golpe: MecanicaV1) => MecanicaV1 {
  return (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 6 }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 5), efeitos: [mover] })
}

/** Sobras da L1: o puxão (o alvo anda na direção de quem usa) e o "leva quem usa" (quem usa anda até o alvo). */
const PUXAO = tecnica('Puxão de Pedra', geomante.ficha, comMover({ tipo: 'mover', quem: 'alvo', rumo: 'perto', casas: 5 }))
const INVESTIDA = tecnica('Investida de Pedra', geomante.ficha, comMover({ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 5 }))
const GEOMANTE_QUE_PUXA = comAs(geomante.ficha, [PUXAO, INVESTIDA])

describe('L1: a Arena como mesa completa', () => {
  it('a Onda Sísmica (Mover longe 2) leva o Bastião 2 casas na grade 12x8 e o Desfazer o devolve; o Lamaçal (zona) chega ao palco', () => {
    const arena = entradaDaArena({ a: [{ ficha: geomante.ficha, casa: { col: 4, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 5, row: 3 } }] })
    arena.vezDe('Geomante')
    expect(usar(arena, 'Geomante', idDe(geomante, 'Onda Sísmica'), ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(casaDe('Bastião')).toEqual({ col: 7, row: 3 })

    // O Desfazer da linha do golpe devolve o Bastião à casa de antes.
    desfazerODeslocamento()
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

    // A Presa: token no palco, colada na Mira, com carta na ordem; nenhuma ficha embaixo do Judge, nem na linha logo
    // acima da cabeça dele (sobras da L1, o print L1-03: os chifres encostavam no nome da Mira).
    expect(distancia(casaDe('Presa'), casaDe('Mira'))).toBe(1)
    expect(cena().turnos.cartas.some((carta) => carta.nome === 'Presa')).toBe(true)
    const judge = cena().judge
    if (judge === undefined || judge === null) throw new Error('o Judge não entrou')
    const corpo = casasDoJudge(judge)
    const tiradas = [...corpo, ...casasDoNomeAcimaDoJudge(judge)]
    for (const token of useArenaStore.getState().sessao?.tokens ?? []) expect(tiradas.some((casa) => casa.col === casaSobOPonto(token).col && casa.row === casaSobOPonto(token).row)).toBe(false)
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

  it('o puxão (Mover perto 5) traz o Bastião até colar no Geomante e o "leva quem usa" leva o Geomante até colar no Bastião; o Desfazer volta cada um', () => {
    const arena = entradaDaArena({ a: [{ ficha: GEOMANTE_QUE_PUXA, casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 7, row: 3 } }] })
    arena.vezDe('Geomante')
    expect(usar(arena, 'Geomante', PUXAO.id, ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    // 5 casas pedidas, 4 andadas: a 5ª é a do Geomante, e o puxado para colado nele.
    expect(casaDe('Bastião')).toEqual({ col: 3, row: 3 })
    expect(casaDe('Geomante')).toEqual({ col: 2, row: 3 })
    desfazerODeslocamento()
    expect(casaDe('Bastião')).toEqual({ col: 7, row: 3 })

    // Na vez seguinte, quem anda é quem usa: o Geomante vai até o Bastião e para colado; o Bastião fica onde estava.
    arena.passarAVez()
    arena.vezDe('Geomante')
    expect(usar(arena, 'Geomante', INVESTIDA.id, ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(casaDe('Geomante')).toEqual({ col: 6, row: 3 })
    expect(casaDe('Bastião')).toEqual({ col: 7, row: 3 })
    desfazerODeslocamento()
    expect(casaDe('Geomante')).toEqual({ col: 2, row: 3 })
  })
})

/**
 * L7 do laboratório (MOV, PLANO.md §6 L7, teste 1): os rumos novos do Mover na Arena, cada um com o Desfazer da linha do
 * golpe. A troca são 2 deslocamentos com 1 Desfazer; a casa escolhida e o centro do Vórtice vêm da mira (o `ponto`).
 */
describe('L7 (MOV): troca de lugar, casa escolhida, Vórtice e Resgate', () => {
  it('a Substituição da Yume troca de lugar com a cópia e o Salto Ilusório a leva até a casa escolhida; o Desfazer volta os dois', () => {
    const arena = entradaDaArena({ a: [{ ficha: yumeSubstituta.ficha, casa: { col: 2, row: 3 } }, { ficha: copiaIlusoria.ficha, casa: { col: 7, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 10, row: 6 } }] })
    arena.vezDe('Yume Substituta')
    expect(usar(arena, 'Yume Substituta', idDe(yumeSubstituta, 'Substituição'), ['Cópia Ilusória'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect([casaDe('Yume Substituta'), casaDe('Cópia Ilusória')]).toEqual([{ col: 7, row: 3 }, { col: 2, row: 3 }])
    desfazerODeslocamento()
    expect([casaDe('Yume Substituta'), casaDe('Cópia Ilusória')]).toEqual([{ col: 2, row: 3 }, { col: 7, row: 3 }])

    arena.passarAVez()
    arena.vezDe('Yume Substituta')
    const salto = { ...pedidoDaTela(arena, 'Yume Substituta', idDe(yumeSubstituta, 'Salto Ilusório'), []), ponto: { col: 5, row: 5 } }
    expect(arena.agir('Yume Substituta', salto)).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(casaDe('Yume Substituta')).toEqual({ col: 5, row: 5 })
    desfazerODeslocamento()
    expect(casaDe('Yume Substituta')).toEqual({ col: 2, row: 3 })
  })

  it('o Vórtice do Geomante puxa os 3 do raio para o centro e o Resgate do Bastião puxa a Clériga; o Desfazer volta todos', () => {
    const arena = entradaDaArena({
      a: [{ ficha: geomanteDoVortice.ficha, casa: { col: 2, row: 4 } }, { ficha: bastiaoDoResgate.ficha, casa: { col: 2, row: 7 } }, { ficha: cleriga.ficha, casa: { col: 7, row: 7 } }],
      b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 2 } }, { ficha: yume.ficha, casa: { col: 6, row: 4 } }, { ficha: sombra.ficha, casa: { col: 8, row: 6 } }],
    })
    arena.vezDe('Geomante do Vórtice')
    const noCentro = { ...pedidoDaTela(arena, 'Geomante do Vórtice', idDe(geomanteDoVortice, 'Vórtice'), ['Bastião', 'Yume', 'Sombra']), ponto: { col: 8, row: 4 } }
    expect(arena.agir('Geomante do Vórtice', noCentro)).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    // Os 3 param colados no centro (8,4), cada um pelo lado de onde veio.
    expect([casaDe('Bastião'), casaDe('Yume'), casaDe('Sombra')]).toEqual([{ col: 8, row: 3 }, { col: 7, row: 4 }, { col: 8, row: 5 }])
    desfazerODeslocamento()
    expect([casaDe('Bastião'), casaDe('Yume'), casaDe('Sombra')]).toEqual([{ col: 8, row: 2 }, { col: 6, row: 4 }, { col: 8, row: 6 }])

    arena.vezDe('Bastião do Resgate')
    expect(usar(arena, 'Bastião do Resgate', idDe(bastiaoDoResgate, 'Resgate'), ['Clériga'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(casaDe('Clériga')).toEqual({ col: 3, row: 7 })
    desfazerODeslocamento()
    expect(casaDe('Clériga')).toEqual({ col: 7, row: 7 })
  })
})

/**
 * L7 (MOV) no mapa da aventura (a (l) da "Ficou da L7c"): a mesma troca e o mesmo salto pela mesa do mestre com as casas
 * (`stores/mesaDaAventura.ts`, `deslocarToken`), com o Desfazer. A casa é lida do token no mapa, não da batalha.
 */
describe('L7 (MOV) no mapa da aventura: a troca de lugar e a casa escolhida pela mesa do mestre', () => {
  it('a Substituição troca a Yume com a cópia e o Salto Ilusório a leva até a casa escolhida, no mapa; o Desfazer volta os dois', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: yumeSubstituta.ficha, casa: { col: 2, row: 3 } }, { ficha: copiaIlusoria.ficha, casa: { col: 7, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 10, row: 6 } }] }, { comAsCasas: true })
    const casaNoMapa = (nome: string): CasaDaArena => {
      const { tokens, grid } = useMapStore.getState().map
      const token = tokens.find((candidato) => candidato.id === mapa.token(nome))
      if (token === undefined) throw new Error(`${nome} não está no mapa`)
      return { col: Math.floor(token.x / grid), row: Math.floor(token.y / grid) }
    }
    const desfazerNoMapa = (): void => {
      const linha = (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro ?? []).filter((candidata) => JSON.stringify(candidata.reversao).includes('"empurrao"')).pop()
      if (linha === undefined) throw new Error('o deslocamento não entrou no registro do mapa')
      expect(useBatalhaStore.getState().desfazer(CENA_DO_MAPA, linha.id, { tipo: 'mestre' })).toBe(true)
    }
    mapa.vezDe('Yume Substituta')
    expect(usar(mapa, 'Yume Substituta', idDe(yumeSubstituta, 'Substituição'), ['Cópia Ilusória'])).toEqual({ ok: true, tela: null })
    mapa.ninguemReage()
    expect([casaNoMapa('Yume Substituta'), casaNoMapa('Cópia Ilusória')]).toEqual([{ col: 7, row: 3 }, { col: 2, row: 3 }])
    desfazerNoMapa()
    expect([casaNoMapa('Yume Substituta'), casaNoMapa('Cópia Ilusória')]).toEqual([{ col: 2, row: 3 }, { col: 7, row: 3 }])

    mapa.passarAVez()
    mapa.vezDe('Yume Substituta')
    const salto = { ...pedidoDaTela(mapa, 'Yume Substituta', idDe(yumeSubstituta, 'Salto Ilusório'), []), ponto: { col: 5, row: 5 } }
    expect(mapa.agir('Yume Substituta', salto)).toEqual({ ok: true, tela: null })
    mapa.ninguemReage()
    expect(casaNoMapa('Yume Substituta')).toEqual({ col: 5, row: 5 })
    desfazerNoMapa()
    expect(casaNoMapa('Yume Substituta')).toEqual({ col: 2, row: 3 })
    mapa.fechar()
  })
})

/**
 * L7d (m) da "Ficou da L7c" (a sobra nº 6 da AGR): no mapa da aventura o agarrado vai junto. O Bastião segura a Sombra (o
 * Agarrado com "arrasta", posto por ele); ele anda 3 casas no mapa, como o passo do jogador aceito pelo host (o mapa muda e o
 * caminho soma), e a Sombra anda pelo Mover da mesa até colar nele, com a linha "arrastou" e o Desfazer.
 */
describe('L7d (m): o agarrado vai junto no mapa da aventura', () => {
  it('o Bastião anda 3 casas e a Sombra agarrada vai até colar nele; o Desfazer a devolve; sem o Agarrado, ninguém vai junto', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: bastiao.ficha, casa: { col: 2, row: 3 } }], b: [{ ficha: sombra.ficha, casa: { col: 3, row: 3 } }] }, { comAsCasas: true })
    const casaNoMapa = (nome: string): CasaDaArena => {
      const { tokens, grid } = useMapStore.getState().map
      const token = tokens.find((candidato) => candidato.id === mapa.token(nome))
      if (token === undefined) throw new Error(`${nome} não está no mapa`)
      return { col: Math.floor(token.x / grid), row: Math.floor(token.y / grid) }
    }
    /** O passo do Bastião como o host o aceita: o mapa muda e o caminho soma; depois, quem ele segura vai junto. */
    const bastiaoAnda = (ate: CasaDaArena): void => {
      const { grid, tokens } = useMapStore.getState().map
      const token = tokens.find((candidato) => candidato.id === mapa.token('Bastião'))
      if (token === undefined) throw new Error('o Bastião não está no mapa')
      const de = casaNoMapa('Bastião')
      useMapStore.getState().setTokenPosition(token.id, token.x + (ate.col - de.col) * grid, token.y + (ate.row - de.row) * grid)
      const casas = Array.from({ length: Math.abs(ate.row - de.row) }, (_, indice) => ({ col: de.col, row: de.row + Math.sign(ate.row - de.row) * (indice + 1) }))
      useBatalhaStore.getState().somarCaminho(CENA_DO_MAPA, token.id, casas.length, casas)
      useBatalhaStore.getState().arrastarOsAgarrados(CENA_DO_MAPA, token.id, casas.length, { tipo: 'mestre' })
    }
    const turnos = useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.turnos
    const doBastiao = turnos?.cartas.find((carta) => carta.tokenId === mapa.token('Bastião'))?.personagemId
    if (turnos === undefined || doBastiao === undefined || doBastiao === null) throw new Error('a batalha do mapa sem o Bastião')
    const agarrado: SeloDaBatalha = { id: 'selo_l7d_agarrado', tokenId: mapa.token('Sombra'), nome: 'Agarrado', turnos: null, total: null, posPor: doBastiao, regras: { condId: 'cond_l7d_agarrado', tipo: 'negativa', deNovo: 'renova', agarra: { arrasta: true } } }
    useBatalhaStore.setState((estado) => ({ cenas: { ...estado.cenas, [CENA_DO_MAPA]: { ...estado.cenas[CENA_DO_MAPA], turnos: { ...turnos, selos: [...(turnos.selos ?? []), agarrado] } } } }))

    bastiaoAnda({ col: 2, row: 6 })
    expect(casaNoMapa('Bastião')).toEqual({ col: 2, row: 6 })
    expect(distancia(casaNoMapa('Sombra'), casaNoMapa('Bastião'))).toBe(1)
    const linha = (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro ?? []).find((candidata) => candidata.texto === 'Bastião arrastou Sombra')
    expect(linha?.texto).toBe('Bastião arrastou Sombra')
    expect(linha === undefined ? false : useBatalhaStore.getState().desfazer(CENA_DO_MAPA, linha.id, { tipo: 'mestre' })).toBe(true)
    expect(casaNoMapa('Sombra')).toEqual({ col: 3, row: 3 })

    // Sem o Agarrado (o selo saiu): o Bastião volta e a Sombra fica onde está.
    const semOSelo = useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.turnos
    if (semOSelo === undefined) throw new Error('a batalha do mapa acabou')
    useBatalhaStore.setState((estado) => ({ cenas: { ...estado.cenas, [CENA_DO_MAPA]: { ...estado.cenas[CENA_DO_MAPA], turnos: { ...semOSelo, selos: (semOSelo.selos ?? []).filter((selo) => selo.id !== agarrado.id) } } } }))
    bastiaoAnda({ col: 2, row: 3 })
    expect(casaNoMapa('Sombra')).toEqual({ col: 3, row: 3 })
    mapa.fechar()
  })
})

/** L7d (p): o Bastião Sentinela com a Sentinela que deixa qualquer ação fora da vez (o Golpe de Escudo, corpo a corpo). */
const SENTINELA_DE_QUALQUER = comAs(
  { ...bastiaoSentinela.ficha, abas: { ...bastiaoSentinela.ficha.abas, [ABA_DAS_TECNICAS]: (bastiaoSentinela.ficha.abas[ABA_DAS_TECNICAS] ?? []).filter((cartao) => cartao.nome !== 'Sentinela') } },
  [passivaComGatilho('Sentinela', bastiaoSentinela.ficha, { quando: 'inimigoSai', n: 1, vezes: 'umaPorRodada', efeitos: [{ tipo: 'foraDaVez', acao: 'qualquer', deGraca: true }] })],
)

describe('L7d (p): o ataque de oportunidade no mapa da aventura não cai no "Fora do alcance"', () => {
  it('a Sombra foge 3 casas do Bastião Sentinela no mapa; o Golpe de Escudo (corpo a corpo) fora da vez a alcança da casa de onde ela saiu, sem a confirmação', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: SENTINELA_DE_QUALQUER, casa: { col: 5, row: 2 } }], b: [{ ficha: sombra.ficha, casa: { col: 6, row: 2 } }] }, { comAsCasas: true })
    mapa.vezDe('Sombra')
    const sombraId = mapa.token('Sombra')
    const { tokens, grid } = useMapStore.getState().map
    const token = tokens.find((candidato) => candidato.id === sombraId)
    if (token === undefined) throw new Error('a Sombra não está no mapa')
    // O passo dela como o host o aceita: o mapa muda e o caminho soma (o "perto" dispara pelo caminho).
    useMapStore.getState().setTokenPosition(sombraId, token.x + 3 * grid, token.y)
    const caminho = [{ col: 6, row: 2 }, { col: 7, row: 2 }, { col: 8, row: 2 }, { col: 9, row: 2 }]
    useBatalhaStore.getState().somarCaminho(CENA_DO_MAPA, sombraId, 3, caminho)
    const contra = (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.turnos.contras ?? [])[0]
    expect([contra?.oportunidade, contra?.tokenId]).toEqual([sombraId, mapa.token('Bastião Sentinela')])
    const escudo = (SENTINELA_DE_QUALQUER.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.nome === 'Golpe de Escudo')
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: escudo?.id ?? '', armaId: null, alvos: [{ tokenId: sombraId, dano: 40 }], surpresa: false, perfurante: false, custo: null, acao: null, contraDe: contra?.golpeId ?? '' }
    expect(useBatalhaStore.getState().motivoDoAgir(CENA_DO_MAPA, { tipo: 'mestre' }, null, pedido)).toBeNull()
    const antes = mapa.recurso('Sombra', 'hp')
    expect(useBatalhaStore.getState().agir(CENA_DO_MAPA, { tipo: 'mestre' }, null, pedido)).toBe(true)
    mapa.ninguemReage()
    expect(mapa.recurso('Sombra', 'hp')).toBeLessThan(antes)
    // A linha não diz "fora do alcance": ninguém confirmou nada.
    expect((useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro ?? []).some((linha) => linha.texto.includes('fora do alcance'))).toBe(false)
    mapa.fechar()
  })
})

/** O lado da mira da Muralha nos testes: a linha de 3 para o sul. */
const SUL: LadoDaMira = 'sul'

/** O centro da casa da Arena em px (o ponto que o arrasto do palco manda para `moverFicha`). */
const pontoDaCasa = (casa: CasaDaArena) => ({ x: (casa.col + 0.5) * CASA_DA_ARENA, y: (casa.row + 0.5) * CASA_DA_ARENA })
const andarAte = (nome: string, casa: CasaDaArena): boolean => useArenaStore.getState().moverFicha(tokenDe(nome).id, pontoDaCasa(casa).x, pontoDaCasa(casa).y)

/**
 * L7 do laboratório (MUR, PLANO.md §6 L7, teste 2): a Muralha de Pedra (linha de 3, 2 rodadas) do Geomante. As casas
 * viram parede: o Bastião não anda nelas, o empurrão da Onda Sísmica bate nelas, e depois de 2 rodadas ela some e ele
 * passa. A Muralha Alta ("passagem e visão") tapa o tiro da Rosa; a de Pedra, não.
 */
describe('L7 (MUR): a Muralha barra o andar, o empurrão e, a Alta, a mira', () => {
  it('a Muralha de Pedra (linha 3 ao sul) barra o andar e o empurrão por 2 rodadas; depois o Bastião passa', () => {
    const arena = entradaDaArena({ a: [{ ficha: geomanteDaMuralha.ficha, casa: { col: 6, row: 0 } }, { ficha: geomante.ficha, casa: { col: 4, row: 2 } }], b: [{ ficha: bastiao.ficha, casa: { col: 5, row: 2 } }] })
    arena.vezDe('Geomante da Muralha')
    const ergue = { ...pedidoDaTela(arena, 'Geomante da Muralha', idDe(geomanteDaMuralha, 'Muralha de Pedra'), []), direcao: SUL }
    expect(arena.agir('Geomante da Muralha', ergue)).toEqual({ ok: true, tela: null })
    expect((cena().turnos.zonas ?? []).flatMap((zona) => zona.muralha?.casas ?? [])).toEqual([{ col: 6, row: 1 }, { col: 6, row: 2 }, { col: 6, row: 3 }])

    // O empurrão da Onda Sísmica (longe 2, para o leste) bate na Muralha: o Bastião fica onde estava.
    arena.vezDe('Geomante')
    expect(usar(arena, 'Geomante', idDe(geomante, 'Onda Sísmica'), ['Bastião'])).toEqual({ ok: true, tela: null })
    arena.ninguemReage()
    expect(casaDe('Bastião')).toEqual({ col: 5, row: 2 })

    // O Bastião não anda na casa da Muralha.
    arena.vezDe('Bastião')
    expect(andarAte('Bastião', { col: 6, row: 2 })).toBe(false)
    expect(casaDe('Bastião')).toEqual({ col: 5, row: 2 })

    // 2 rodadas depois, no começo da vez do Geomante da Muralha, ela some e o Bastião passa.
    arena.passarAVez()
    arena.vezDe('Geomante da Muralha')
    arena.passarAVez()
    arena.vezDe('Geomante da Muralha')
    expect(cena().turnos.zonas ?? []).toEqual([])
    arena.vezDe('Bastião')
    expect(andarAte('Bastião', { col: 6, row: 2 })).toBe(true)
    expect(casaDe('Bastião')).toEqual({ col: 6, row: 2 })
  })

  it('a Muralha mirada na diagonal fica na diagonal (a zona no chão guarda a diagonal da linha), sem a casa ocupada', () => {
    const arena = entradaDaArena({ a: [{ ficha: geomanteDaMuralha.ficha, casa: { col: 6, row: 0 } }], b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 2 } }] })
    arena.vezDe('Geomante da Muralha')
    const sudeste: LadoDaMira = 'sudeste'
    const ergue = { ...pedidoDaTela(arena, 'Geomante da Muralha', idDe(geomanteDaMuralha, 'Muralha de Pedra'), []), direcao: sudeste }
    expect(arena.agir('Geomante da Muralha', ergue)).toEqual({ ok: true, tela: null })
    // A linha de 3 para o sudeste: (7,1), (8,2) e (9,3); a do Bastião (8,2) não vira parede.
    expect((cena().turnos.zonas ?? []).flatMap((zona) => zona.muralha?.casas ?? [])).toEqual([{ col: 7, row: 1 }, { col: 9, row: 3 }])
  })

  it('a Muralha Alta (passagem e visão) tapa o tiro da Rosa; a Muralha de Pedra (só passagem) deixa passar', () => {
    const arena = entradaDaArena({ a: [{ ficha: geomanteDaMuralha.ficha, casa: { col: 6, row: 2 } }], b: [{ ficha: rosa.ficha, casa: { col: 6, row: 7 } }] })
    arena.vezDe('Geomante da Muralha')
    const alta = { ...pedidoDaTela(arena, 'Geomante da Muralha', idDe(geomanteDaMuralha, 'Muralha Alta'), []), direcao: SUL }
    expect(arena.agir('Geomante da Muralha', alta)).toEqual({ ok: true, tela: null })
    arena.vezDe('Rosa')
    expect(usar(arena, 'Rosa', idDe(rosa, 'Tiro Certeiro'), ['Geomante da Muralha']).ok).toBe(false)

    // A de Pedra no lugar da Alta: o tiro passa.
    const linha = cena().registro.filter((candidata) => JSON.stringify(candidata.reversao).includes('"zona"')).pop()
    if (linha === undefined) throw new Error('a Muralha Alta não entrou no registro')
    expect(batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linha.id, AUTOR_DA_ARENA)).toBe(true)
    arena.vezDe('Geomante da Muralha')
    const pedra = { ...pedidoDaTela(arena, 'Geomante da Muralha', idDe(geomanteDaMuralha, 'Muralha de Pedra'), []), direcao: SUL }
    expect(arena.agir('Geomante da Muralha', pedra)).toEqual({ ok: true, tela: null })
    arena.vezDe('Rosa')
    expect(usar(arena, 'Rosa', idDe(rosa, 'Tiro Certeiro'), ['Geomante da Muralha'])).toEqual({ ok: true, tela: null })
  })
})

/**
 * L7 do laboratório (PER, PLANO.md §6 L7, teste 3): a Sentinela do Bastião (Dispara sozinha "quando um inimigo foge de perto
 * (até 1 casa)", 1 vez por rodada, Age fora da vez só com o Atacar, de graça). A Sombra colada nele anda para longe: a vez
 * dela espera o ataque de oportunidade, que alcança a Sombra lá longe; ela volta e foge de novo na mesma rodada: nada.
 */
describe('L7 (PER): o golpe em quem foge de perto', () => {
  it('a Sombra foge de perto do Bastião Sentinela: ele ganha o Atacar fora da vez nela, 1 vez por rodada', () => {
    const arena = entradaDaArena({ a: [{ ficha: bastiaoSentinela.ficha, casa: { col: 5, row: 2 } }], b: [{ ficha: sombra.ficha, casa: { col: 6, row: 2 } }] })
    arena.vezDe('Sombra')
    const sombraId = arena.token('Sombra')
    expect(andarAte('Sombra', { col: 9, row: 2 })).toBe(true)
    const contras = cena().turnos.contras ?? []
    expect(contras.map((contra) => [contra.tokenId, contra.oportunidade, contra.so, contra.origem])).toEqual([[arena.token('Bastião Sentinela'), sombraId, 'atacar', 'Sentinela']])
    expect(cena().registro.some((linha) => linha.texto.includes('Sentinela (Inimigo sai de perto (até 1 casa))'))).toBe(true)

    // O Atacar sai fora da vez na Sombra, 3 casas longe (alcança da casa de onde ela saiu), de graça.
    const antes = arena.recurso('Sombra', 'hp')
    const golpeId = contras[0]?.golpeId ?? ''
    expect(batalhaDaArena.getState().agir(CENA_DA_ARENA, AUTOR_DA_ARENA, null, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: sombraId, dano: 20 }], surpresa: false, perfurante: false, contraDe: golpeId })).toBe(true)
    arena.ninguemReage()
    expect(arena.recurso('Sombra', 'hp')).toBeLessThan(antes)

    // Na mesma rodada, a Sombra volta para perto e foge de novo: a Sentinela já disparou nesta rodada.
    expect(andarAte('Sombra', { col: 6, row: 3 })).toBe(true)
    expect(andarAte('Sombra', { col: 9, row: 3 })).toBe(true)
    expect(cena().turnos.contras ?? []).toEqual([])
  })

  it('a Sentinela de "quando um inimigo chega perto (até 1 casa)": a Sombra anda até colar no Bastião e o Atacar fora da vez sai nela', () => {
    const arena = entradaDaArena({ a: [{ ficha: SENTINELA_QUE_ESPERA, casa: { col: 5, row: 2 } }], b: [{ ficha: sombra.ficha, casa: { col: 9, row: 2 } }] })
    arena.vezDe('Sombra')
    const sombraId = arena.token('Sombra')
    expect(andarAte('Sombra', { col: 6, row: 2 })).toBe(true)
    const contras = cena().turnos.contras ?? []
    expect(contras.map((contra) => [contra.tokenId, contra.oportunidade, contra.so, contra.origem])).toEqual([[arena.token('Bastião Sentinela'), sombraId, 'atacar', 'Sentinela']])
    expect(cena().registro.some((linha) => linha.texto.includes('Sentinela (Inimigo entra perto (até 1 casa))'))).toBe(true)
    const antes = arena.recurso('Sombra', 'hp')
    const golpeId = contras[0]?.golpeId ?? ''
    expect(batalhaDaArena.getState().agir(CENA_DA_ARENA, AUTOR_DA_ARENA, null, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: sombraId, dano: 20 }], surpresa: false, perfurante: false, contraDe: golpeId })).toBe(true)
    arena.ninguemReage()
    expect(arena.recurso('Sombra', 'hp')).toBeLessThan(antes)
  })
})

/** L7 (PER), o "chega perto": o Bastião Sentinela com a Sentinela trocada por "quando um inimigo chega perto (até 1 casa)". */
const SENTINELA_QUE_ESPERA = comAs(
  { ...bastiaoSentinela.ficha, abas: { ...bastiaoSentinela.ficha.abas, [ABA_DAS_TECNICAS]: (bastiaoSentinela.ficha.abas[ABA_DAS_TECNICAS] ?? []).filter((cartao) => cartao.nome !== 'Sentinela') } },
  [passivaComGatilho('Sentinela', bastiaoSentinela.ficha, { quando: 'inimigoEntra', n: 1, vezes: 'umaPorRodada', efeitos: [{ tipo: 'foraDaVez', acao: 'atacar', deGraca: true }] })],
)

/** L8 (SAL) com K = 2: o Ricochete da Rosa com 2 saltos (o raio que salta de inimigo em inimigo). */
const RICOCHETE_DUPLO = tecnica('Ricochete Duplo', rosaDoRicochete.ficha, (golpe) => {
  const dano = comDano(golpe, 40)
  return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 2, paraSeErrar: true } } } }) }
})

/** L8 (ARM): a Runa da Lyra com 2 disparos e CD 1 (quem pisa sempre passa no teste e toma a metade: exatamente 25). */
const RUNA_DUPLA = tecnica('Runa Dupla', lyraDaRuna.ficha, (golpe) => ({
  ...golpe,
  custos: [],
  alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: 6 },
  teste: { tipo: 'naoErra' },
  dano: comDano(golpe, 50),
  efeitos: [{ tipo: 'zona', rodadas: 3, presa: 'chao', pegas: [], armadilha: { quem: 'inimigos', disparos: 2, teste: { atributo: 'agilidade', cd: { fixo: 1 } } } }],
}))

describe('L8 (SAL): o 2º golpe que salta', () => {
  const NOMES = ['Bastião', 'Yume', 'Sombra'] as const

  it('o Ricochete da Rosa salta para o mais perto do alvo com a metade e a reação dele; o Desfazer volta os dois; com "para se errar", para', () => {
    // O Bastião é o alvo; a Yume está a 2 casas dele e a Sombra a 3 (as duas no alcance do salto): salta para a Yume.
    const arena = entradaDaArena({ a: [{ ficha: rosaDoRicochete.ficha, casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 3 } }, { ficha: yume.ficha, casa: { col: 10, row: 3 } }, { ficha: sombra.ficha, casa: { col: 8, row: 6 } }] })
    const nomeDe = new Map<string, string>(NOMES.map((nome) => [tokenDe(nome).id, nome]))
    const vidas = () => NOMES.map((nome) => arena.recurso(nome, 'hp'))
    /** Os golpes esperando reação: o nome e, de cada alvo, o nome e o dano que chega. */
    const esperando = () => (cena().turnos.golpes ?? []).map((golpe) => [golpe.nome, golpe.alvos.map((alvo) => [nomeDe.get(alvo.tokenId), alvo.dano])])
    const antes = vidas()
    arena.vezDe('Rosa do Ricochete')
    expect(usar(arena, 'Rosa do Ricochete', idDe(rosaDoRicochete, 'Ricochete'), ['Bastião'])).toEqual({ ok: true, tela: null })
    // Cada um espera a própria reação: o tiro no Bastião (40) e o salto na Yume (a metade).
    expect(esperando()).toEqual([['Ricochete', [['Bastião', 40]]], ['Ricochete (1º salto)', [['Yume', 20]]]])
    const linhaDoTiro = (cena().turnos.golpes ?? []).find((golpe) => golpe.nome === 'Ricochete')?.linhaId
    arena.ninguemReage()
    expect(vidas().map((vida, indice) => (antes[indice] ?? vida) - vida)).toEqual([40, 20, 0])
    // O Desfazer da linha do tiro desfaz o salto junto.
    expect(linhaDoTiro === undefined ? false : batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linhaDoTiro, AUTOR_DA_ARENA)).toBe(true)
    expect(vidas()).toEqual(antes)

    // "Para se errar": o Bastião passa sem dano e o salto não sai (some dos que esperam, e a linha dele diz).
    arena.vezDe('Rosa do Ricochete')
    expect(usar(arena, 'Rosa do Ricochete', idDe(rosaDoRicochete, 'Ricochete'), ['Bastião'])).toEqual({ ok: true, tela: null })
    const tiro = (cena().turnos.golpes ?? []).find((golpe) => golpe.nome === 'Ricochete')
    expect(tiro === undefined ? false : batalhaDaArena.getState().reagir(CENA_DA_ARENA, AUTOR_DA_ARENA, { tipo: 'semDano', golpeId: tiro.id, tokenId: tokenDe('Bastião').id })).toBe(true)
    expect(esperando()).toEqual([])
    expect(cena().registro.some((candidata) => candidata.texto === 'Ricochete (1º salto): não saiu (Bastião não foi acertado)')).toBe(true)
    expect(vidas()).toEqual(antes)
  })

  it('no mapa da aventura (a mesa do mestre, o host lança), o mesmo Ricochete salta para a Yume com a metade', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: rosaDoRicochete.ficha, casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 3 } }, { ficha: yume.ficha, casa: { col: 10, row: 3 } }, { ficha: sombra.ficha, casa: { col: 8, row: 6 } }] }, { comAsCasas: true })
    const antes = NOMES.map((nome) => mapa.recurso(nome, 'hp'))
    mapa.vezDe('Rosa do Ricochete')
    expect(usar(mapa, 'Rosa do Ricochete', idDe(rosaDoRicochete, 'Ricochete'), ['Bastião'])).toEqual({ ok: true, tela: null })
    mapa.ninguemReage()
    expect(NOMES.map((nome, indice) => (antes[indice] ?? 0) - mapa.recurso(nome, 'hp'))).toEqual([40, 20, 0])
    mapa.fechar()
  })

  it('com K = 2, o Ricochete Duplo salta do Bastião para a Yume e dela para a Sombra: 40, 20 e 10, cada salto com a linha e a reação do alvo dele', () => {
    // Em linha, 2 casas entre um e outro: a Sombra está a 4 do Bastião (fora das 3 do salto), então o 2º salto sai da Yume.
    const arena = entradaDaArena({ a: [{ ficha: comAs(rosaDoRicochete.ficha, [RICOCHETE_DUPLO]), casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 6, row: 3 } }, { ficha: yume.ficha, casa: { col: 8, row: 3 } }, { ficha: sombra.ficha, casa: { col: 10, row: 3 } }] })
    const nomeDe = new Map<string, string>(NOMES.map((nome) => [tokenDe(nome).id, nome]))
    const antes = NOMES.map((nome) => arena.recurso(nome, 'hp'))
    arena.vezDe('Rosa do Ricochete')
    expect(usar(arena, 'Rosa do Ricochete', RICOCHETE_DUPLO.id, ['Bastião'])).toEqual({ ok: true, tela: null })
    // Cada golpe espera a reação do próprio alvo: o tiro, o 1º salto e o 2º.
    expect((cena().turnos.golpes ?? []).map((golpe) => [golpe.nome, golpe.alvos.map((alvo) => [nomeDe.get(alvo.tokenId), alvo.dano])])).toEqual([
      ['Ricochete Duplo', [['Bastião', 40]]],
      ['Ricochete Duplo (1º salto)', [['Yume', 20]]],
      ['Ricochete Duplo (2º salto)', [['Sombra', 10]]],
    ])
    arena.ninguemReage()
    expect(NOMES.map((nome, indice) => (antes[indice] ?? 0) - arena.recurso(nome, 'hp'))).toEqual([40, 20, 10])
    // Uma linha por salto, cada uma com a reação do alvo dele.
    expect(cena().registro.map((linha) => linha.texto).filter((texto) => texto.includes('salto)'))).toEqual([
      'Rosa do Ricochete usa Ricochete Duplo (1º salto) em Yume: 20 · não reagiu, recebeu 20',
      'Rosa do Ricochete usa Ricochete Duplo (2º salto) em Sombra: 10 · não reagiu, recebeu 10',
    ])
  })
})

describe('L8c: o salto que quem usa escolhe e o Desfazer da reação que o parou', () => {
  const NOMES = ['Bastião', 'Yume', 'Sombra', 'Clériga'] as const
  // O Bastião é o alvo; a Yume a 2 casas dele, a Sombra a 3 e a Clériga a 5 (fora das 3 do salto).
  const LADO_B = [
    { ficha: bastiao.ficha, casa: { col: 8, row: 3 } },
    { ficha: yume.ficha, casa: { col: 10, row: 3 } },
    { ficha: sombra.ficha, casa: { col: 8, row: 6 } },
    { ficha: cleriga.ficha, casa: { col: 13, row: 8 } },
  ]

  it('na Arena e no mapa da aventura, o Ricochete Guiado salta para a Sombra escolhida (não a Yume, mais perto); o host recusa o salto fora das casas, o repetido e o a mais', () => {
    const lados = { a: [{ ficha: rosaGuiada.ficha, casa: { col: 2, row: 3 } }], b: LADO_B }
    for (const criar of [() => entradaDaArena(lados), () => entradaDoMapaDoMestre(lados, { comAsCasas: true })]) {
      const entrada = criar()
      const pedido = (saltos: readonly string[]) => ({ ...pedidoDaTela(entrada, 'Rosa Guiada', idDe(rosaGuiada, 'Ricochete Guiado'), ['Bastião']), saltos: saltos.map((nome) => entrada.token(nome)) })
      const antes = NOMES.map((nome) => entrada.recurso(nome, 'hp'))
      entrada.vezDe('Rosa Guiada')
      const recusas = [['Clériga'], ['Bastião'], ['Sombra', 'Yume']].map((saltos) => entrada.agir('Rosa Guiada', pedido(saltos)).ok)
      expect([...recusas, entrada.agir('Rosa Guiada', pedido(['Sombra'])).ok]).toEqual([false, false, false, true])
      entrada.ninguemReage()
      expect(NOMES.map((nome, indice) => (antes[indice] ?? 0) - entrada.recurso(nome, 'hp'))).toEqual([40, 0, 20, 0])
      entrada.fechar()
    }
  })

  it('L8e: o item virado técnica com "quem usa escolhe" (a Pedra Guiada) leva os saltos no pedido e o host salta na Sombra escolhida', () => {
    const pecas = paraJson(ricocheteGuiado(rosaGuiada.ficha).mecanica)
    if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Ricochete Guiado não virou peças')
    const pedra: CarriedItem = { id: 'vaga_pedra_guiada', nome: 'Pedra Guiada', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
    const lados = { a: [{ ficha: { ...rosaGuiada.ficha, mochila: [pedra] }, casa: { col: 2, row: 3 } }], b: LADO_B }
    // L8f (a): a Arena e o mapa da aventura, como o L8c.
    for (const criar of [() => entradaDaArena(lados), () => entradaDoMapaDoMestre(lados, { comAsCasas: true })]) {
      const entrada = criar()
      const antes = NOMES.map((nome) => entrada.recurso(nome, 'hp'))
      entrada.vezDe('Rosa Guiada')
      const pedido: PedidoDeAcao = { tipo: 'item', vagaId: pedra.id, alvos: [{ tokenId: entrada.token('Bastião'), dano: null }], saltos: [entrada.token('Sombra')] }
      expect(entrada.agir('Rosa Guiada', pedido), entrada.nome).toEqual({ ok: true, tela: null })
      entrada.ninguemReage()
      expect(NOMES.map((nome, indice) => (antes[indice] ?? 0) - entrada.recurso(nome, 'hp')), `${entrada.nome}: o salto deveria cair na Sombra escolhida, não na Yume mais perto`).toEqual([40, 0, 20, 0])
      entrada.fechar()
    }
  })

  /**
   * L8h (PLANO.md §6 L8, "Ficou da L8g" (a) e (b); decisão 34 (c)): o item segue a técnica montada. O "Ajustar" da mira do
   * MESTRE (o número de cada alvo e a Surpresa, em `daMira`) vale no item como na técnica; o pedido sem a mira (o do robô,
   * com o dano cru) e o da jogadora pela LAN seguem com o dano das peças (40).
   */
  it('L8h: o número e a Surpresa do mestre valem no item como na técnica; o pedido sem a mira e o da jogadora seguem as peças', () => {
    const pedra = tecnica('Pedra Pesada', rosa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, dano: comDano(golpe, 40) }))
    const vaga = vagaDoItem('vaga_pedra_pesada', 'Pedra Pesada', pedra)
    const lados = (daJogadora: boolean) => ({ a: [{ ficha: { ...comAs(rosa.ficha, [pedra]), tipo: 'jogador' as const, mochila: [vaga] }, casa: { col: 2, row: 3 }, ...(daJogadora ? { daJogadora: true as const } : {}) }], b: [{ ficha: yume.ficha, casa: { col: 6, row: 3 } }] }) // as const: os literais do tipo da ficha e da marca, não conversão
    const perdaDaYume = (entrada: EntradaDoContrato, pedido: (entrada: EntradaDoContrato) => PedidoDeAcao): number => {
      const antes = entrada.recurso('Yume', 'hp')
      entrada.vezDe('Rosa')
      expect(entrada.agir('Rosa', pedido(entrada)), entrada.nome).toEqual({ ok: true, tela: null })
      entrada.ninguemReage()
      const perda = antes - entrada.recurso('Yume', 'hp')
      entrada.fechar()
      return perda
    }
    const ajustados = (entrada: EntradaDoContrato) => [{ tokenId: entrada.token('Yume'), dano: 70 }]
    const daTecnica = (entrada: EntradaDoContrato): PedidoDeAcao => {
      const pedido = pedidoDaTela(entrada, 'Rosa', pedra.id, ['Yume'])
      if (pedido.tipo !== 'habilidade') throw new Error('a Pedra Pesada não saiu como técnica')
      return { ...pedido, alvos: ajustados(entrada), surpresa: true }
    }
    const doItem = (comAMira: boolean) => (entrada: EntradaDoContrato): PedidoDeAcao => ({ tipo: 'item', vagaId: vaga.id, alvos: ajustados(entrada), ...(comAMira ? { daMira: { surpresa: true, perfurante: false } } : {}) })
    for (const [nome, criar] of [['Arena', () => entradaDaArena(lados(false))], ['mapa (mestre)', () => entradaDoMapaDoMestre(lados(false), { comAsCasas: true })]] as const) { // as const: as duplas [nome, criar], não conversão
      const tecnicaDoMestre = perdaDaYume(criar(), daTecnica)
      expect([perdaDaYume(criar(), doItem(true)), perdaDaYume(criar(), doItem(false))], `${nome}: o item do mestre com a mira tira o mesmo que a técnica (70 com Surpresa); sem a mira, as peças`).toEqual([tecnicaDoMestre, 40])
      expect(tecnicaDoMestre, nome).toBeGreaterThan(40)
    }
    expect(perdaDaYume(entradaDoMapaDoJogador(lados(true)), doItem(true)), 'o "Ajustar" da jogadora no item: o host não ouve').toBe(40)
  })

  it('L8h (b): o item com o dano pela vida do alvo (20% da vida) tira 90 da Yume (450), do mestre e da jogadora pela LAN', () => {
    const pedra = tecnica('Pedra da Vida', rosa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, ...(golpe.dano === undefined ? {} : { dano: { ...golpe.dano, base: { formula: '20% da vida do alvo' } } }) }))
    const vaga = vagaDoItem('vaga_pedra_da_vida', 'Pedra da Vida', pedra)
    const lados = (daJogadora: boolean) => ({ a: [{ ficha: { ...rosa.ficha, tipo: 'jogador' as const, mochila: [vaga] }, casa: { col: 2, row: 3 }, ...(daJogadora ? { daJogadora: true as const } : {}) }], b: [{ ficha: yume.ficha, casa: { col: 6, row: 3 } }] }) // as const: idem
    // Uma entrada de cada vez (as três dividem as stores): montar, usar e fechar.
    const perdas = [() => entradaDaArena(lados(false)), () => entradaDoMapaDoMestre(lados(false), { comAsCasas: true }), () => entradaDoMapaDoJogador(lados(true))].map((criar) => {
      const entrada = criar()
      const antes = entrada.recurso('Yume', 'hp')
      entrada.vezDe('Rosa')
      // A mira manda 0 no dano pela vida (o jogador não vê a vida do alvo); quem faz a conta é o host.
      expect(entrada.agir('Rosa', { tipo: 'item', vagaId: vaga.id, alvos: [{ tokenId: entrada.token('Yume'), dano: 0 }] }), entrada.nome).toEqual({ ok: true, tela: null })
      entrada.ninguemReage()
      const perda = [entrada.nome, antes - entrada.recurso('Yume', 'hp')]
      entrada.fechar()
      return perda
    })
    expect(perdas).toEqual([['Arena', 90], ['mapa (mestre)', 90], ['mapa (jogador)', 90]])
  })

  it('o Desfazer do "passou sem dano" que parou o salto devolve o salto aos que esperam, e a linha dele volta a esperar', () => {
    const arena = entradaDaArena({ a: [{ ficha: rosaDoRicochete.ficha, casa: { col: 2, row: 3 } }], b: LADO_B.slice(0, 3) })
    const nomeDe = new Map<string, string>(NOMES.slice(0, 3).map((nome) => [tokenDe(nome).id, nome]))
    const esperando = () => (cena().turnos.golpes ?? []).map((golpe) => [golpe.nome, golpe.alvos.map((alvo) => [nomeDe.get(alvo.tokenId), alvo.dano])])
    arena.vezDe('Rosa do Ricochete')
    expect(usar(arena, 'Rosa do Ricochete', idDe(rosaDoRicochete, 'Ricochete'), ['Bastião'])).toEqual({ ok: true, tela: null })
    const tiro = (cena().turnos.golpes ?? []).find((golpe) => golpe.nome === 'Ricochete')
    expect(tiro === undefined ? false : batalhaDaArena.getState().reagir(CENA_DA_ARENA, AUTOR_DA_ARENA, { tipo: 'semDano', golpeId: tiro.id, tokenId: tokenDe('Bastião').id })).toBe(true)
    const passou = cena().registro.find((linha) => linha.texto === 'Bastião passou sem dano')
    expect(passou === undefined ? false : batalhaDaArena.getState().desfazer(CENA_DA_ARENA, passou.id, AUTOR_DA_ARENA)).toBe(true)
    expect([esperando(), cena().registro.some((linha) => linha.texto.includes('não saiu'))]).toEqual([[['Ricochete', [['Bastião', 40]]], ['Ricochete (1º salto)', [['Yume', 20]]]], false])
  })
})

describe('L8 (ARM): a armadilha no chão', () => {
  /** O que a Runa tirou: 50, ou 25 para quem passou no teste de Agilidade (o d20 é o de verdade). */
  const DANOS_DA_RUNA = [25, 50]

  it('a Runa Explosiva da Lyra fica no chão sem tirar dano, explode no Bastião que entra e some; o Desfazer a devolve; a escondida só a Lyra vê', () => {
    const arena = entradaDaArena({ a: [{ ficha: lyraDaRuna.ficha, casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 3 } }] })
    const antes = arena.recurso('Bastião', 'hp')
    arena.vezDe('Lyra da Runa')
    const runa = { ...pedidoDaTela(arena, 'Lyra da Runa', idDe(lyraDaRuna, 'Runa Explosiva'), []), ponto: { col: 5, row: 3 } }
    expect(arena.agir('Lyra da Runa', runa)).toEqual({ ok: true, tela: null })
    // No chão, com o dano da técnica (50) e 1 disparo; ninguém tomou dano ainda.
    expect([(cena().turnos.zonas ?? []).map((zona) => [zona.armadilha?.dano, zona.armadilha?.disparos]), arena.recurso('Bastião', 'hp')]).toEqual([[[50, 1]], antes])
    // O mestre leva o Bastião para dentro (6,3): a Runa explode nele e some.
    expect(andarAte('Bastião', { col: 6, row: 3 })).toBe(true)
    const tirou = antes - arena.recurso('Bastião', 'hp')
    const linha = cena().registro.find((candidata) => candidata.texto.includes('pisa na armadilha (Runa Explosiva)'))
    expect([DANOS_DA_RUNA.includes(tirou), linha?.texto.includes('a armadilha some'), cena().turnos.zonas ?? []]).toEqual([true, true, []])
    // O Desfazer da linha devolve a vida e a Runa no chão.
    expect(linha === undefined ? false : batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linha.id, AUTOR_DA_ARENA)).toBe(true)
    expect([arena.recurso('Bastião', 'hp'), (cena().turnos.zonas ?? []).length]).toEqual([antes, 1])

    // A Runa Oculta (escondida) longe do Bastião: o mestre (a Arena) vê as duas; quem não pôs vê só a de antes; a Lyra, as duas.
    // A ação da Lyra já foi na Runa de antes, e o Bastião sai da Runa devolvida (senão ela explode no começo da vez dele).
    expect(andarAte('Bastião', { col: 9, row: 3 })).toBe(true)
    arena.passarAVez()
    arena.vezDe('Lyra da Runa')
    const oculta = { ...pedidoDaTela(arena, 'Lyra da Runa', idDe(lyraDaRuna, 'Runa Oculta'), []), ponto: { col: 3, row: 6 } }
    expect(arena.agir('Lyra da Runa', oculta)).toEqual({ ok: true, tela: null })
    const zonas = cena().turnos.zonas
    const lyra = tokenDe('Lyra da Runa').id
    expect([zonas?.length, armadilhasVistas(zonas, () => false).length, armadilhasVistas(zonas, (tokenId) => tokenId === lyra).length]).toEqual([2, 1, 2])
  })

  it('no mapa da aventura (a mesa do mestre, o host confere), a Runa posta em cima do Bastião explode nele uma vez só', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: lyraDaRuna.ficha, casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 6, row: 3 } }] }, { comAsCasas: true })
    const antes = mapa.recurso('Bastião', 'hp')
    mapa.vezDe('Lyra da Runa')
    const runa = { ...pedidoDaTela(mapa, 'Lyra da Runa', idDe(lyraDaRuna, 'Runa Explosiva'), ['Bastião']), ponto: { col: 6, row: 3 } }
    expect(mapa.agir('Lyra da Runa', runa)).toEqual({ ok: true, tela: null })
    mapa.ninguemReage()
    // O golpe não tira o dano na hora; a Runa nasce com o Bastião dentro e explode nele (50, ou 25 se ele passou).
    expect(DANOS_DA_RUNA.includes(antes - mapa.recurso('Bastião', 'hp'))).toBe(true)
    mapa.fechar()
  })

  it('a Runa Dupla (2 disparos, CD 1) tira exatamente 25 do Bastião que entra e fica com 1 disparo; a vez dele começa dentro: mais 25 e ela some', () => {
    const arena = entradaDaArena({ a: [{ ficha: comAs(lyraDaRuna.ficha, [RUNA_DUPLA]), casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 3 } }] })
    const antes = arena.recurso('Bastião', 'hp')
    const tirou = () => antes - arena.recurso('Bastião', 'hp')
    arena.vezDe('Lyra da Runa')
    const runa = { ...pedidoDaTela(arena, 'Lyra da Runa', RUNA_DUPLA.id, []), ponto: { col: 5, row: 3 } }
    expect(arena.agir('Lyra da Runa', runa)).toEqual({ ok: true, tela: null })
    // O mestre leva o Bastião para dentro: ele passa no teste (CD 1), toma a metade (25, não 50) e a Runa fica com 1 disparo.
    expect(andarAte('Bastião', { col: 6, row: 3 })).toBe(true)
    expect([tirou(), (cena().turnos.zonas ?? []).map((zona) => zona.armadilha?.disparos)]).toEqual([25, [1]])
    // A vez do Bastião começa com ele dentro: o 2º disparo (mais 25) e a Runa some.
    arena.vezDe('Bastião')
    expect([tirou(), cena().turnos.zonas ?? []]).toEqual([50, []])
    expect(cena().registro.filter((linha) => linha.texto.includes('pisa na armadilha (Runa Dupla)')).map((linha) => linha.texto.endsWith('a armadilha some'))).toEqual([false, true])
  })
})

/** L8d: a zona da Lyra com a pega COM teste e sem armadilha (Lento por 2 turnos; Agilidade CD 99: quem entra sempre falha). */
const NEVOA_QUE_PRENDE = tecnica('Névoa que Prende', lyraDaRuna.ficha, (golpe) => ({
  ...golpe,
  custos: [],
  alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: 6 },
  teste: { tipo: 'naoErra' },
  efeitos: [{ tipo: 'zona', rodadas: 3, presa: 'chao', pegas: [{ quem: 'inimigos', condicao: { nome: 'Lento', turnos: 2 }, teste: { atributo: 'agilidade', cd: { fixo: 99 } } }] }],
}))

describe('L8d: a zona com pega COM teste testa quem entra andando', () => {
  it('na Arena, o Bastião que o mestre leva para dentro da Névoa testa uma vez e fica Lento; a ponte do mapa no mesmo passo não testa de novo', () => {
    const arena = entradaDaArena({ a: [{ ficha: comAs(lyraDaRuna.ficha, [NEVOA_QUE_PRENDE]), casa: { col: 2, row: 3 } }], b: [{ ficha: bastiao.ficha, casa: { col: 8, row: 3 } }] })
    arena.vezDe('Lyra da Runa')
    const nevoa = { ...pedidoDaTela(arena, 'Lyra da Runa', NEVOA_QUE_PRENDE.id, []), ponto: { col: 5, row: 3 } }
    expect(arena.agir('Lyra da Runa', nevoa)).toEqual({ ok: true, tela: null })
    expect(andarAte('Bastião', { col: 6, row: 3 })).toBe(true)
    const bastiaoId = tokenDe('Bastião').id
    const testesELentos = () => [
      cena().registro.filter((linha) => linha.texto.includes('Bastião na zona (Névoa que Prende)')).length,
      (cena().turnos.selos ?? []).filter((selo) => selo.tokenId === bastiaoId && selo.nome === 'Lento').length,
    ]
    // O andar da Arena (só `somarCaminho`, sem a ponte do mapa) já testou: 1 linha e o Lento.
    expect(testesELentos()).toEqual([1, 1])
    // O app chama o mesmo `recalcularAuras` pela ponte do mapa depois do andar: o Bastião já está no `dentro`, nada rola.
    batalhaDaArena.getState().recalcularAuras(CENA_DA_ARENA)
    expect(testesELentos()).toEqual([1, 1])
  })
})
