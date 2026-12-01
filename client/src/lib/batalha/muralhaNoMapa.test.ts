import { describe, expect, it } from 'vitest'
import { alvosDaOrdem, type MesaDoMestre } from '../../components/batalha/mesaDoMestre'
import { createHostSession, type HostResult, type HostWorld } from '../../net/hostSession'
import { parseBatalhaEstado, type MiraNaMesaNoFio } from '../../net/protocoloDaBatalha'
import { mirasNoChao } from '../../stores/batalha/miraNaMesa'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import type { Casa } from './area'
import type { BloqueioDaZona, ZonaDaBatalha } from './combate'
import { ficha as fichaDoLivro, sistema } from './fichasDaFatiaB.testkit'
import { previaDoPassoEmBatalha } from './previaDoPasso'
import type { BatalhaEmTurnos, PonteDaBatalha } from './ponte'
import { novaCarta, turnosVazios, type TurnosDaCena } from './turnos'
import { vistaParaJogador } from './vistaDoJogador'

/**
 * L7 (MUR) no MAPA DA AVENTURA (Ficou da L7b, item h): a Muralha que já barra na Arena e no treino barra também
 * aqui. O passo do jogador pela LAN (o host confere), o arrasto do mestre, a mira do mestre e a do jogador. Dados
 * inventados; 20 x 20 casas de 50 px, a Ana no centro da casa (4,4).
 */

const GRADE = 50
const CENA = 'cena-muralha'
const CODIGO = 'MURA07'

function token(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: id, x, y, size: 1, image: null }
}

function centro(casa: Casa): { x: number; y: number } {
  return { x: casa.col * GRADE + GRADE / 2, y: casa.row * GRADE + GRADE / 2 }
}

/** A Muralha de pé: as `casas` viram parede até a rodada 99 (`bloqueia` = só a passagem, ou a passagem e a visão). */
function muralha(casas: readonly Casa[], bloqueia: BloqueioDaZona): ZonaDaBatalha {
  return {
    id: 'zona-muralha',
    nome: 'Muralha de Pedra',
    donoTokenId: 'geomante',
    donoPersonagemId: null,
    forma: { tipo: 'linha', alcance: casas.length },
    longe: false,
    origem: null,
    direcao: 'sul',
    ateRodada: 99,
    pegas: [],
    dentro: [],
    muralha: { casas, visao: bloqueia === 'visao' },
  }
}

/** A coluna 6, das linhas 2 a 6: entre a Ana (4,4) e a casa (8,4), com folga para dar a volta por cima ou por baixo. */
const COLUNA_6: readonly Casa[] = [2, 3, 4, 5, 6].map((row) => ({ col: 6, row }))

function mapaDaAventura(): MapData {
  return { ...createEmptyMap('mapa-muralha', 'Pátio', 20, 20, GRADE), tokens: [token('ana', 225, 225), token('geomante', 125, 625)] }
}

/** A mesa com a batalha ligada; a cena da batalha lê as zonas de `zonas()` (trocar a lista = a Muralha acabar). */
function mesaComMuralha(zonas: () => readonly ZonaDaBatalha[] | undefined) {
  const mundo: HostWorld = { open: { sceneId: CENA, name: 'Pátio', map: mapaDaAventura() }, background: [] }
  const cena = (): BatalhaEmTurnos => {
    const lista = zonas()
    const turnos: TurnosDaCena = lista === undefined ? turnosVazios('d20') : { ...turnosVazios('d20'), zonas: lista }
    return { turnos, registro: [], regras: null }
  }
  const nada = (): boolean => false
  const ponte: PonteDaBatalha = {
    cena: (sceneKey) => (sceneKey === CENA ? cena() : null),
    passarVez: nada,
    desfazer: nada,
    registrarAjuste: () => undefined,
    agir: nada,
    reagir: nada,
    darDano: nada,
    escolherArmas: nada,
    zerarCarga: nada,
  }
  let ids = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 1_000, randomId: () => `id-${(ids += 1)}`, getBatalha: () => true, ponteDaBatalha: ponte })
  const welcome = s.handleMessage('c1', { type: 'join', code: CODIGO, name: 'Ana' }, mundo).outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('join não devolveu welcome')
  s.assignToken(welcome.playerId, 'ana')
  s.broadcast(mundo)
  const pedir = (reqId: string, casa: Casa): HostResult => s.handleMessage('c1', { type: 'token.move', reqId, tokenId: 'ana', ...centro(casa) }, mundo)
  return { pedir }
}

function resposta(r: HostResult) {
  return r.outbound.find((o) => o.clientId === 'c1')?.msg
}

describe('L7 (MUR) no mapa da aventura: o passo do jogador pela LAN', () => {
  it('o host recusa entrar na casa da Muralha, e o passo que a atravessaria dá a volta (como a parede)', () => {
    const { pedir } = mesaComMuralha(() => [muralha(COLUNA_6, 'passagem')])
    expect(resposta(pedir('entra', { col: 6, row: 4 }))).toEqual({ type: 'token.move.rejected', reqId: 'entra', reason: 'wall' })
    const atravessa = resposta(pedir('atravessa', { col: 8, row: 4 }))
    expect(atravessa).toMatchObject({ type: 'token.move.accepted', reqId: 'atravessa', ...centro({ col: 8, row: 4 }) })
    // Reto seriam 4 blocos; a volta pela ponta da Muralha custa mais.
    expect(atravessa?.type === 'token.move.accepted' ? atravessa.blocos : 0).toBeGreaterThan(4)
  })

  it('quando a Muralha acaba, o mesmo passo passa de novo', () => {
    let zonas: readonly ZonaDaBatalha[] | undefined = [muralha(COLUNA_6, 'visao')]
    const { pedir } = mesaComMuralha(() => zonas)
    expect(resposta(pedir('antes', { col: 6, row: 4 }))).toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
    zonas = undefined
    expect(resposta(pedir('depois', { col: 6, row: 4 }))).toEqual({ type: 'token.move.accepted', reqId: 'depois', ...centro({ col: 6, row: 4 }), blocos: 2 })
  })
})

describe('L7 (MUR) no mapa da aventura: a prévia do passo na tela do jogador', () => {
  it('conta a Muralha que o host mandou como o host: entrar não dá, e o caminho dá a volta', () => {
    const muralhas = [{ casas: COLUNA_6, visao: false }]
    expect(previaDoPassoEmBatalha(mapaDaAventura(), 'ana', centro({ col: 6, row: 4 }), muralhas)).toEqual({ ok: false, reason: 'wall' })
    const volta = previaDoPassoEmBatalha(mapaDaAventura(), 'ana', centro({ col: 8, row: 4 }), muralhas)
    expect(volta.ok ? volta.blocos : 0).toBeGreaterThan(4)
  })
})

describe('L7 (MUR) no mapa da aventura: o arrasto do mestre', () => {
  it('a Muralha segura a ficha como a parede; sem ela (ou com o Ctrl, atravessar), a ficha passa', () => {
    useMapStore.setState({ map: mapaDaAventura() })
    const destino = centro({ col: 8, row: 4 })
    useMapStore.getState().moveTokenLive('ana', destino.x, destino.y, false, COLUNA_6)
    expect(useMapStore.getState().map.tokens.find((t) => t.id === 'ana')).toMatchObject({ x: 225, y: 225 })
    useMapStore.getState().moveTokenLive('ana', destino.x, destino.y, true, COLUNA_6)
    expect(useMapStore.getState().map.tokens.find((t) => t.id === 'ana')).toMatchObject(destino)
  })
})

describe('L7 (MUR) no mapa da aventura: a mira', () => {
  it('do mestre: a "passagem e visão" vira parede na conta das casas; a "só passagem" não', () => {
    const geomante = fichaDoLivro('Geomante de Teste', { forca: 10 }, { hp: 40, sp: 0, escudo: 0 }, {})
    const alvo = fichaDoLivro('Alvo de Teste', { forca: 10 }, { hp: 40, sp: 0, escudo: 0 }, {})
    const doGeomante = novaCarta('ana', geomante.id, geomante.nome)
    const doAlvo = novaCarta('alvo', alvo.id, alvo.nome)
    const mapa = { ...mapaDaAventura(), tokens: [token('ana', 225, 225), token('alvo', 425, 225)] }
    const segmentos = (bloqueia: BloqueioDaZona | null): number => {
      const turnos: TurnosDaCena = { ...turnosVazios('d20'), cartas: [doGeomante, doAlvo], vez: doGeomante.id, ...(bloqueia === null ? {} : { zonas: [muralha(COLUNA_6, bloqueia)] }) }
      const mesa: MesaDoMestre = { cena: { turnos }, fichas: mapa.tokens, tamanhoDaCasa: GRADE, mapa, personagens: [geomante, alvo], equipes: undefined, sistema, rotulos: new Map() }
      return alvosDaOrdem(mesa, turnos.cartas, doGeomante)[1]?.naGrade?.mapa?.segmentos.length ?? -1
    }
    const semMuralha = segmentos(null)
    expect(semMuralha).toBeGreaterThanOrEqual(0)
    // 5 casas x 4 bordas.
    expect(segmentos('visao')).toBe(semMuralha + 20)
    expect(segmentos('passagem')).toBe(semMuralha)
  })

  it('do jogador: a Muralha vai no estado dele pelo fio, e a mira que chega ao chão dele não atravessa a "passagem e visão"', () => {
    const turnos: TurnosDaCena = { ...turnosVazios('d20'), zonas: [muralha(COLUNA_6, 'visao')] }
    const ctx = { playerId: 'p1', meusTokens: new Set(['ana']), tokensNoRecorte: new Map([['ana', 'Ana']]), meusPersonagens: new Set<string>(), aliados: new Set<string>(), equipes: undefined, personagens: [], sistema }
    const estado = vistaParaJogador({ turnos, registro: [], regras: null }, ctx)
    const lido = parseBatalhaEstado(JSON.parse(JSON.stringify({ type: 'batalha.estado', estado })))
    const muralhas = lido?.estado?.muralhas ?? []
    expect(muralhas).toEqual([{ casas: COLUNA_6, visao: true }])
    const mira: MiraNaMesaNoFio = { tokenId: 'ana', forma: { tipo: 'linha', ate: 6 }, cor: 'azul', acendeQuemUsa: false, direcao: 'leste' }
    const semMuralha = mirasNoChao([mira], mapaDaAventura())[0]?.mapa?.segmentos.length ?? -1
    expect(mirasNoChao([mira], mapaDaAventura(), muralhas)[0]?.mapa?.segmentos.length).toBe(semMuralha + 20)
    expect(mirasNoChao([mira], mapaDaAventura(), [{ casas: COLUNA_6, visao: false }])[0]?.mapa?.segmentos.length).toBe(semMuralha)
  })
})
