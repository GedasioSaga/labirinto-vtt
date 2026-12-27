/**
 * A VOLTA DA QUEDA NOS MINIJOGOS (goal de 22/12): a rede da jogadora pisca, a página volta sozinha e continua com a
 * tela do jogo aberta. O que acabou no mestre enquanto ela estava fora tem de chegar na volta, e a tela que cobre o
 * mapa tem de ter saída. Mestre e página de verdade dos dois lados (`mesaComQueda.fixture.ts`).
 */
import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { conteudoVazio } from '../../lib/conteudoDoObjeto'
import { idDoSeloDoPonto } from '../../lib/desafios'
import { buildPin, createEmptyMap } from '../../lib/mapFactory'
import { minigamePadrao } from '../../lib/pins'
import { MINIGAME_ALQUIMIA_PADRAO } from '../../minigames/alquimia/tipos'
import { MINIGAME_ALAVANCA_PADRAO } from '../../minigames/alavanca/tipos'
import { AlavancaOverlay } from '../../minigames/alavanca/tela/AlavancaOverlay'
import { MINIGAME_BOLHA_PADRAO } from '../../minigames/bolha/tipos'
import { BolhaOverlay } from '../../minigames/bolha/tela/BolhaOverlay'
import { MINIGAME_FOGO_PADRAO } from '../../minigames/fogo/tipos'
import { FogoOverlay } from '../../minigames/fogo/tela/FogoOverlay'
import { MINIGAME_PESCA_PADRAO } from '../../minigames/pesca/tipos'
import { MINIGAME_TIRO_PADRAO } from '../../minigames/tiro/tipos'
import type { MinigameDoPino } from '../../minigames/tipos'
import type { HostWorld } from '../../net/hostSession'
import { motorDeMentira } from '../../net/jogoDeMesa.fixture'
import { mapaComObjetoAberto } from '../../net/objetoNoHost'
import type { FogoAlturaNoPlacar, FogoPlacar } from '../../net/protocoloDoFogo'
import { mapaComPuzzle } from '../../net/puzzleNoHost'
import { cooperacaoPadrao } from '../../puzzles/cooperacao/cooperacao'
import { puzzleDoModelo } from '../../puzzles/padroes'
import { VERSAO_DO_PUZZLE, type Puzzle } from '../../puzzles/tipos'
import type { Desafio, MapData, Pin, Prop, Token } from '../../types/map'
import { mesaComQueda, type PaginaDaMesa } from './mesaComQueda.fixture'

const PINO = 'pino-jogo'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })

const objeto = (id: string, mobilia: Prop['mobilia'], extra: Partial<Prop> = {}): Prop => ({ id, src: '', x: 200, y: 240, width: 60, height: 60, linkedMapPath: null, mobilia, ...extra })

/** O salão com a Ana e a Bia encostadas no que o caso põe no mapa. */
function salao(extra: Partial<MapData>): HostWorld {
  return {
    open: {
      sceneId: 's-salao',
      name: 'Salão',
      map: {
        ...createEmptyMap('m-salao', 'Salão', 30, 10, 50),
        floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
        tokens: [ficha('t-ana', 180), ficha('t-bia', 220)],
        ...extra,
      },
    },
    background: [],
  }
}
const pino = (id: string, minigame: MinigameDoPino): Pin => ({ ...buildPin(id, { x: 200, y: 230 }, 'minigame'), minigame })
const comPino = (minigame: MinigameDoPino): HostWorld => salao({ pins: [pino(PINO, minigame)] })
const AS_DUAS = { Ana: 't-ana', Bia: 't-bia' }
type Mesa = ReturnType<typeof mesaComQueda>

/** O que a sessão mandou aplicar vai ao mapa do mestre, como a ponte faz. */
function gravaNoMapa(m: Mesa): void {
  for (const { applyObjetoAberto, applyPuzzle } of m.resultados) {
    if (applyObjetoAberto !== undefined) m.mundo.open.map = mapaComObjetoAberto(m.mundo.open.map, applyObjetoAberto)
    if (applyPuzzle !== undefined) m.mundo.open.map = mapaComPuzzle(m.mundo.open.map, applyPuzzle)
  }
}

const ALTURA: FogoAlturaNoPlacar = { viva: 80, inicial: 10, vivasNoFim: 8, queimadas: 2 }
const placarDoFogo = (ids: string[]): FogoPlacar => ({
  vitoria: true,
  motivo: 'apagado',
  modo: 'equipe',
  contam: ['rasteiro', 'tronco', 'copa'],
  pontos: 100,
  estrelas: 2,
  florestaViva: 80,
  alturas: { rasteiro: { ...ALTURA }, tronco: { ...ALTURA }, copa: { ...ALTURA } },
  casas: 3,
  tempoS: 40,
  porJogador: ids.map((id) => ({ id, ferramenta: 'areia', pontos: 50, fogoCerto: 1000 })),
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('a volta da queda: o que acabou no mestre chega à tela dela', () => {
  it('bolha sozinha no pino: ela cai no meio e, na volta, sabe que saiu, mesmo com a Bia já jogando no lugar', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_BOLHA_PADRAO, permitida: 'normal' }), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.pedirBolha(PINO)).toBe(true)
    m.escoa()
    expect(ana.conexao.prontoBolha('normal')).toBe(true)
    m.escoa()
    expect(m.s.bolha()?.fase).toBe('jogo')
    ana.cai()
    // Com a única jogadora fora, a partida acabou no mestre: o pino já aceita outra.
    expect(m.pagina('Bia').conexao.pedirBolha(PINO)).toBe(true)
    m.escoa()
    expect(m.s.bolha()?.participantes.map((p) => p.nome)).toEqual(['Bia'])
    ana.volta()
    expect(ana.estado().bolha?.encerrada).toBe('saiu')
  })

  it.each([{ mestreViu: true }, { mestreViu: false }])('fogo em equipe: ela terminou, cai esperando a Bia, e na volta recebe o resultado (o mestre viu a queda: $mestreViu)', (queda) => {
    const m = mesaComQueda(comPino({ ...MINIGAME_FOGO_PADRAO }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    const ids = [m.idDe('Ana'), m.idDe('Bia')]
    m.entrega(m.s.convidarParaFogo(PINO, ids.map((playerId) => ({ playerId, ferramenta: 'areia' })), 'equipe', m.mundo))
    for (const pagina of [ana, bia]) expect(pagina.conexao.prontoFogo('areia')).toBe(true)
    m.escoa()
    m.entrega(m.s.comecarFogo('normal'))
    expect(ana.conexao.fimFogo(353, 7, placarDoFogo(ids))).toBe(true)
    m.escoa()
    ana.cai(queda)
    expect(bia.conexao.fimFogo(353, 7, placarDoFogo(ids))).toBe(true)
    m.escoa()
    expect(bia.estado().fogo?.desfecho?.seu.passou).toBe(true)
    ana.volta()
    expect(ana.estado().fogo?.desfecho).toEqual(bia.estado().fogo?.desfecho)
  })

  it('pesca: quem caiu pescando sabe que saiu, em vez de encher um cesto que o mestre ignora; e pode entrar de novo na mesma pesca', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_PESCA_PADRAO, entrada: 'pino' }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    for (const pagina of [ana, bia]) {
      expect(pagina.conexao.pedirPesca(PINO)).toBe(true)
      m.escoa()
      expect(pagina.conexao.prontoPesca('normal')).toBe(true)
      m.escoa()
    }
    ana.cai()
    ana.volta()
    expect(ana.estado().pesca?.encerrada).toBe('saiu')
    expect(ana.conexao.lancePesca({ lance: 1, resultado: 'escapou' })).toBe(false)
    // De volta à mesma pesca (a Bia segue nela): outra queda, ainda no convite, não repete o "saiu" velho.
    ana.conexao.fecharPesca()
    expect(ana.conexao.pedirPesca(PINO)).toBe(true)
    m.escoa()
    ana.cai()
    ana.volta()
    expect(ana.estado().pesca).toMatchObject({ sessao: bia.estado().pesca?.sessao, lances: [] })
    expect(ana.estado().pesca?.encerrada).toBeUndefined()
  })

  it('dança: a única na pista cai no meio da música e, na volta, sabe que saiu', () => {
    const m = mesaComQueda(comPino(minigamePadrao()), AS_DUAS)
    const ana = m.pagina('Ana')
    m.entrega(m.s.convidarParaDanca(PINO, [m.idDe('Ana')], m.mundo))
    expect(ana.conexao.dancaPronto('expert')).toBe(true)
    m.escoa()
    m.entrega(m.s.comecarDanca())
    ana.cai()
    expect(m.s.danca()?.fase).toBe('fim')
    ana.volta()
    expect(ana.estado().danca?.encerrada).toBe('saiu')
  })

  it.each<{ como: string; sai(ana: PaginaDaMesa, m: Mesa): void; ouve?: 'saiu' | 'fora' }>([
    { como: 'disse "Agora não"', sai: (ana) => ana.conexao.fecharFogo() },
    { como: 'não conseguiu abrir o jogo', sai: (ana) => void ana.conexao.falhouFogo(), ouve: 'fora' },
    { como: 'caiu', sai: (ana) => ana.cai(), ouve: 'saiu' },
    { como: 'foi expulsa', sai: (_ana, m) => m.entrega(m.s.kick('c-Ana-1')) },
  ])('fogo sozinho no pino: quem pediu $como ainda no convite, e o pino aceita a Bia', ({ como, sai, ouve }) => {
    const m = mesaComQueda(comPino({ ...MINIGAME_FOGO_PADRAO }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    expect(ana.conexao.pedirFogo(PINO)).toBe(true)
    m.escoa()
    expect(m.s.fogo()?.fase).toBe('convite')
    sai(ana, m)
    m.escoa()
    expect(bia.conexao.pedirFogo(PINO)).toBe(true)
    m.escoa()
    expect(bia.estado().fogoRecusado).toBeUndefined()
    expect(m.s.fogo()?.participantes.map((p) => p.nome)).toEqual(['Bia'])
    if (como === 'caiu') ana.volta()
    expect(ana.estado().fogo?.encerrada).toBe(ouve)
  })

  it.each<{ como: string; tipo: 'encerrado' | 'subiu'; mestreViu: boolean; acaba(m: Mesa): void }>([
    { como: 'o mestre encerrou', tipo: 'encerrado', mestreViu: true, acaba: (m) => m.entrega(m.s.encerrarAlavanca()) },
    {
      como: 'o tempo acabou, e o mestre nem viu a queda',
      tipo: 'subiu',
      mestreViu: false,
      acaba: (m) => {
        // Só o relógio anda: ela volta na primeira tentativa.
        vi.setSystemTime(Date.now() + 60_000)
        m.entrega(m.s.repassarAlavanca())
      },
    },
  ])('alavanca em dupla: a rodada que acabou com ela fora chega acabada na volta, igual à da Bia ($como)', ({ tipo, mestreViu, acaba }) => {
    const m = mesaComQueda(comPino({ ...MINIGAME_ALAVANCA_PADRAO }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    m.entrega(m.s.convidarParaAlavanca(PINO, [m.idDe('Ana'), m.idDe('Bia')], m.mundo))
    for (const pagina of [ana, bia]) expect(pagina.conexao.prontoAlavanca()).toBe(true)
    m.escoa()
    expect(ana.estado().alavanca?.comecar?.ordem).toHaveLength(2)
    ana.cai({ mestreViu })
    acaba(m)
    expect(bia.estado().alavanca?.fim?.tipo).toBe(tipo)
    ana.volta()
    expect(ana.estado().alavanca?.fim).toEqual(bia.estado().alavanca?.fim)
  })

  it('alavanca: a rodada que começou com ela fora não a deixa no convite', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_ALAVANCA_PADRAO }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    m.entrega(m.s.convidarParaAlavanca(PINO, [m.idDe('Ana'), m.idDe('Bia')], m.mundo))
    expect(ana.conexao.prontoAlavanca()).toBe(true)
    m.escoa()
    ana.cai()
    expect(bia.conexao.prontoAlavanca()).toBe(true)
    m.escoa()
    expect(m.s.alavanca()?.ordem).toEqual([m.idDe('Bia')])
    ana.volta()
    expect(ana.estado().alavanca?.encerrada).toBe('fora')
  })

  it('alavanca sozinha no pino: quem pediu cai ainda no convite, a alavanca fica livre para a Bia, e na volta ela lê que saiu', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_ALAVANCA_PADRAO, entrada: 'pino' }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    expect(ana.conexao.pedirAlavanca(PINO)).toBe(true)
    m.escoa()
    expect(m.s.alavanca()?.fase).toBe('convite')
    ana.cai()
    expect(bia.conexao.pedirAlavanca(PINO)).toBe(true)
    m.escoa()
    expect(bia.estado().alavancaRecusado).toBeUndefined()
    expect(m.s.alavanca()?.participantes.map((p) => p.nome)).toEqual(['Bia'])
    ana.volta()
    expect(ana.estado().alavanca?.encerrada).toBe('saiu')
  })

  it('alavanca sozinha: quem pausa e cai tem 3 minutos para voltar e continuar; depois disso, ela é de quem pedir', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_ALAVANCA_PADRAO, entrada: 'pino' }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    const naAlavanca = (): string[] => (m.s.alavanca()?.participantes ?? []).map((p) => p.nome)
    const biaPede = (): void => {
      expect(bia.conexao.pedirAlavanca(PINO)).toBe(true)
      m.escoa()
    }
    expect(ana.conexao.pedirAlavanca(PINO)).toBe(true)
    m.escoa()
    expect(ana.conexao.prontoAlavanca()).toBe(true)
    m.escoa()
    expect(ana.conexao.pausarAlavanca()).toBe(true)
    m.escoa()
    ana.cai()
    vi.setSystemTime(Date.now() + 170_000)
    biaPede()
    expect(naAlavanca()).toEqual(['Ana'])
    ana.volta()
    expect(ana.conexao.continuarAlavanca()).toBe(true)
    m.escoa()
    expect(m.s.alavanca()?.fase).toBe('contagem')
    // Pausa e cai de novo: o prazo é o desta queda, inteiro.
    expect(ana.conexao.pausarAlavanca()).toBe(true)
    m.escoa()
    ana.cai()
    vi.setSystemTime(Date.now() + 170_000)
    biaPede()
    expect(naAlavanca()).toEqual(['Ana'])
    vi.setSystemTime(Date.now() + 10_000)
    biaPede()
    expect(naAlavanca()).toEqual(['Bia'])
    ana.volta()
    expect(ana.estado().alavanca?.encerrada).toBe('saiu')
  })

  it.each<{ jogo: 'fogo' | 'bolha' | 'alavanca'; minigame: MinigameDoPino; chama(m: Mesa, ids: string[]): void; fecha(ana: PaginaDaMesa): void }>([
    {
      jogo: 'fogo',
      minigame: { ...MINIGAME_FOGO_PADRAO },
      chama: (m, ids) => m.entrega(m.s.convidarParaFogo(PINO, ids.map((playerId) => ({ playerId, ferramenta: 'areia' })), 'equipe', m.mundo)),
      fecha: (ana) => ana.conexao.fecharFogo(),
    },
    { jogo: 'bolha', minigame: { ...MINIGAME_BOLHA_PADRAO }, chama: (m, ids) => m.entrega(m.s.convidarParaBolha(PINO, ids, 'equipe', m.mundo)), fecha: (ana) => ana.conexao.fecharBolha() },
    { jogo: 'alavanca', minigame: { ...MINIGAME_ALAVANCA_PADRAO }, chama: (m, ids) => m.entrega(m.s.convidarParaAlavanca(PINO, ids, m.mundo)), fecha: (ana) => ana.conexao.fecharAlavanca() },
  ])('$jogo chamado pelo mestre: o "Agora não" dado fora do ar vale na volta, na tela dela e no mestre', ({ jogo, minigame, chama, fecha }) => {
    const m = mesaComQueda(comPino(minigame), AS_DUAS)
    const ana = m.pagina('Ana')
    chama(m, [m.idDe('Ana'), m.idDe('Bia')])
    expect(ana.estado()[jogo]).toBeDefined()
    ana.cai()
    fecha(ana)
    ana.volta()
    expect(ana.estado()[jogo]).toBeUndefined()
    expect(m.s[jogo]()?.participantes.map((p) => [p.nome, p.status])).toEqual([['Ana', 'fora'], ['Bia', 'convidado']])
  })

  it('pesca: disse "Agora não" e tocou de novo no pino, e a pesca abre', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_PESCA_PADRAO, entrada: 'pino' }), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.pedirPesca(PINO)).toBe(true)
    m.escoa()
    ana.conexao.fecharPesca()
    m.escoa()
    expect(ana.conexao.pedirPesca(PINO)).toBe(true)
    m.escoa()
    expect(ana.estado().pescaRecusada).toBeUndefined()
    expect(ana.estado().pesca?.convite.pinId).toBe(PINO)
  })

  it('pesca: o mestre guarda o "Agora não", e a conexão nova (a página recarregada) não recebe o convite', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_PESCA_PADRAO }), AS_DUAS)
    const ana = m.pagina('Ana')
    m.entrega(m.s.convidarParaPesca(PINO, [m.idDe('Ana'), m.idDe('Bia')], m.mundo))
    ana.conexao.fecharPesca()
    m.escoa()
    const antes = m.resultados.length
    ana.cai()
    ana.volta()
    expect(m.resultados.slice(antes).flatMap((r) => r.outbound.map(({ msg }) => msg.type))).not.toContain('pesca.convite')
    // Dito fora do ar, o mestre fica sabendo na volta.
    const bia = m.pagina('Bia')
    bia.cai()
    bia.conexao.fecharPesca()
    bia.volta()
    expect(m.s.pesca()[0]?.participantes.map((p) => [p.nome, p.status])).toEqual([['Ana', 'saiu'], ['Bia', 'saiu']])
  })

  it('tiro: disse "Agora não" numa barraca e tocou no pino de outra, e a outra abre; no meio da rodada também', () => {
    const OUTRO = 'pino-jogo-2'
    const barraca: MinigameDoPino = { ...MINIGAME_TIRO_PADRAO, entrada: 'pino', permitida: 'escolha' }
    const m = mesaComQueda(salao({ pins: [pino(PINO, barraca), pino(OUTRO, barraca)] }), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.pedirTiro(PINO)).toBe(true)
    m.escoa()
    ana.conexao.fecharTiro()
    expect(ana.conexao.pedirTiro(OUTRO)).toBe(true)
    m.escoa()
    expect(ana.estado().tiroRecusado).toBeUndefined()
    expect(ana.estado().tiro?.convite.pinId).toBe(OUTRO)
    expect(ana.conexao.prontoTiro('normal')).toBe(true)
    m.escoa()
    // Fechar a tela no meio da rodada larga a barraca: a tentativa foi gasta, e ela não fica presa ali.
    ana.conexao.fecharTiro()
    expect(ana.conexao.pedirTiro(PINO)).toBe(true)
    m.escoa()
    expect(ana.estado().tiroRecusado).toBeUndefined()
    expect(ana.estado().tiro?.convite.pinId).toBe(PINO)
  })

  it.each<{ jogo: 'pesca' | 'tiro' | 'danca'; minigame: MinigameDoPino; fecha(ana: PaginaDaMesa): void; fechaFora: boolean }>(
    [false, true].flatMap((fechaFora) => [
      { jogo: 'pesca' as const, minigame: { ...MINIGAME_PESCA_PADRAO }, fecha: (ana: PaginaDaMesa) => ana.conexao.fecharPesca(), fechaFora },
      { jogo: 'tiro' as const, minigame: { ...MINIGAME_TIRO_PADRAO }, fecha: (ana: PaginaDaMesa) => ana.conexao.fecharTiro(), fechaFora },
      { jogo: 'danca' as const, minigame: minigamePadrao(), fecha: (ana: PaginaDaMesa) => ana.conexao.fecharDanca(), fechaFora },
    ]),
  )('$jogo: a tela que ela fechou não abre sozinha na volta (fechou já fora do ar: $fechaFora)', ({ jogo, minigame, fecha, fechaFora }) => {
    const m = mesaComQueda(comPino(minigame), AS_DUAS)
    const ana = m.pagina('Ana')
    const chamada = [m.idDe('Ana')]
    if (jogo === 'danca') m.entrega(m.s.convidarParaDanca(PINO, chamada, m.mundo))
    else m.entrega(jogo === 'pesca' ? m.s.convidarParaPesca(PINO, chamada, m.mundo) : m.s.convidarParaTiro(PINO, chamada, m.mundo))
    expect(ana.estado()[jogo]).toBeDefined()
    if (!fechaFora) fecha(ana)
    ana.cai()
    if (fechaFora) fecha(ana)
    ana.volta()
    expect(ana.estado()[jogo]).toBeUndefined()
  })

  it('tiro: fechou a barraca e pediu de novo no pino, e a resposta se perdeu na queda: na volta a barraca abre', () => {
    const m = mesaComQueda(comPino({ ...MINIGAME_TIRO_PADRAO, entrada: 'pino' }), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.pedirTiro(PINO)).toBe(true)
    m.escoa()
    ana.conexao.fecharTiro()
    m.fio.msPorMensagem = 200
    expect(ana.conexao.pedirTiro(PINO)).toBe(true)
    m.escoa()
    ana.cai()
    m.fio.msPorMensagem = 0
    ana.volta()
    expect(ana.estado().tiro?.convite.pinId).toBe(PINO)
  })

  it('tiro: as barracas que o mestre encerrou com ela fora chegam encerradas, qualquer que seja a última', () => {
    const OUTRO = 'pino-jogo-2'
    const barraca: MinigameDoPino = { ...MINIGAME_TIRO_PADRAO, entrada: 'pino', tentativas: 1, permitida: 'escolha' }
    const m = mesaComQueda(salao({ pins: [pino(PINO, barraca), pino(OUTRO, barraca)] }), AS_DUAS)
    const ana = m.pagina('Ana')
    // Gasta a tentativa numa barraca e passa para a outra.
    expect(ana.conexao.pedirTiro(OUTRO)).toBe(true)
    m.escoa()
    expect(ana.conexao.prontoTiro('normal')).toBe(true)
    m.escoa()
    expect(ana.conexao.fimTiro({ desfecho: 'desistiu', t: 0, pontos: 0, tiros: 0, acertos: 0, comboMax: 0, derrubados: 0, proibidos: 0, secos: 0, recargas: 0 })).toBe(true)
    expect(ana.conexao.pedirTiro(PINO)).toBe(true)
    m.escoa()
    expect(ana.estado().tiro?.convite.pinId).toBe(PINO)
    ana.cai()
    for (const pinId of [PINO, OUTRO]) m.entrega(m.s.encerrarTiro(pinId))
    ana.volta()
    expect(ana.estado().tiro).toMatchObject({ convite: { pinId: PINO }, encerrada: 'mestre' })
  })
})

describe('o mestre fecha o programa e reabre a mesa com ela no meio de um jogo', () => {
  const chamada = (convida: (m: Mesa, ids: string[]) => Parameters<Mesa['entrega']>[0]) => (m: Mesa): void => m.entrega(convida(m, [m.idDe('Ana')]))
  const pede = (pedir: (ana: PaginaDaMesa) => boolean) => (m: Mesa): void => {
    expect(pedir(m.pagina('Ana'))).toBe(true)
    m.escoa()
  }
  type NaTela = 'danca' | 'fogo' | 'bolha' | 'alavanca' | 'pesca' | 'tiro' | 'alquimia' | 'objeto' | 'jogoDeMesa'
  const noBau: Partial<MapData> = { props: [objeto('bau-1', 'bau', { conteudo: { ...conteudoVazio(), moedas: 5 } }), objeto('mesa-1', 'mesaDeJogo')] }

  it.each<{ jogo: NaTela; nome: string; mundo: HostWorld; abre(m: Mesa): void }>([
    { jogo: 'danca', nome: 'a dança', mundo: comPino(minigamePadrao()), abre: chamada((m, ids) => m.s.convidarParaDanca(PINO, ids, m.mundo)) },
    { jogo: 'fogo', nome: 'o incêndio', mundo: comPino({ ...MINIGAME_FOGO_PADRAO }), abre: chamada((m, ids) => m.s.convidarParaFogo(PINO, ids.map((playerId) => ({ playerId, ferramenta: 'areia' })), 'equipe', m.mundo)) },
    { jogo: 'bolha', nome: 'o jogo da bolha', mundo: comPino({ ...MINIGAME_BOLHA_PADRAO }), abre: chamada((m, ids) => m.s.convidarParaBolha(PINO, ids, 'equipe', m.mundo)) },
    { jogo: 'alavanca', nome: 'a alavanca', mundo: comPino({ ...MINIGAME_ALAVANCA_PADRAO }), abre: chamada((m, ids) => m.s.convidarParaAlavanca(PINO, ids, m.mundo)) },
    { jogo: 'pesca', nome: 'a pesca', mundo: comPino({ ...MINIGAME_PESCA_PADRAO, entrada: 'pino' }), abre: pede((ana) => ana.conexao.pedirPesca(PINO)) },
    { jogo: 'tiro', nome: 'a barraca de tiro', mundo: comPino({ ...MINIGAME_TIRO_PADRAO, entrada: 'pino' }), abre: pede((ana) => ana.conexao.pedirTiro(PINO)) },
    { jogo: 'alquimia', nome: 'a mesa de alquimia', mundo: comPino({ ...MINIGAME_ALQUIMIA_PADRAO }), abre: pede((ana) => ana.conexao.pedirAlquimia(PINO)) },
    { jogo: 'objeto', nome: 'a fechadura', mundo: salao(noBau), abre: pede((ana) => ana.conexao.abrirObjeto('bau-1')) },
    { jogo: 'jogoDeMesa', nome: 'o jogo de mesa', mundo: salao(noBau), abre: pede((ana) => ana.conexao.abrirMesaDeJogo('mesa-1')) },
  ])('$nome: sai da tela com o aviso, e dá para abrir de novo', ({ jogo, nome, mundo, abre }) => {
    const m = mesaComQueda(mundo, AS_DUAS, { jogosDeMesa: { damas: motorDeMentira } })
    const ana = m.pagina('Ana')
    const aberto = () => (jogo === 'jogoDeMesa' ? ana.estado().jogoDeMesa?.mesa : ana.estado()[jogo])
    abre(m)
    expect(aberto()).toBeDefined()
    // Só a rede caiu: o mestre ainda tem o jogo, e nenhum aviso aparece.
    ana.cai()
    ana.volta()
    expect(ana.estado().jogoPerdido).toBeUndefined()
    m.reabre()
    ana.volta()
    expect(aberto()).toBeUndefined()
    expect(ana.estado().status).toBe('playing')
    expect(ana.estado().jogoPerdido?.texto).toContain(`O mestre reabriu a mesa, e ${nome} parou`)
    abre(m)
    expect(aberto()).toBeDefined()
    m.passa(10_000)
    expect(ana.estado().jogoPerdido).toBeUndefined()
  })

  it('o que já tinha acabado fica na tela para ela ler, sem aviso', () => {
    const m = mesaComQueda(salao(noBau), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.abrirObjeto('bau-1')).toBe(true)
    m.escoa()
    ana.conexao.venceuObjeto()
    m.escoa()
    m.reabre()
    ana.volta()
    expect(ana.estado().objeto?.desfecho?.moedas).toBe(5)
    expect(ana.estado().jogoPerdido).toBeUndefined()
  })
})

describe('a volta da queda: jogo de mesa', () => {
  /** A Ana desafia a Bia para uma partida de damas (com o motor de mentira). */
  function desafio() {
    const m = mesaComQueda(salao({ props: [objeto('mesa-1', 'mesaDeJogo')] }), AS_DUAS, { jogosDeMesa: { damas: motorDeMentira } })
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    expect(ana.conexao.abrirMesaDeJogo('mesa-1')).toBe(true)
    m.escoa()
    const refs = (ana.estado().jogoDeMesa?.mesa?.convidaveis ?? []).map((c) => c.ref)
    expect(ana.conexao.desafiarNaMesa('mesa-1', 'damas', refs)).toBe(true)
    m.escoa()
    const convite = ana.estado().jogoDeMesa?.convites[0]?.convite
    if (convite === undefined) throw new Error('sem convite')
    return { m, ana, bia, convite }
  }

  it('o desafio que fechou com a queda sai da tela dela, e o aviso não volta numa página que não o tinha', () => {
    const { ana } = desafio()
    ana.cai()
    ana.volta()
    expect(ana.estado().jogoDeMesa).toMatchObject({ convites: [], aviso: 'Ana caiu.' })
    // Outra queda depois: o mesmo fim chega de novo, e a página já não tem o que fechar.
    const antes = ana.estado().jogoDeMesa
    ana.cai()
    ana.volta()
    expect(ana.estado().jogoDeMesa).toBe(antes)
  })

  it('a partida que a Bia abandonou com a Ana fora chega acabada, com o resultado', () => {
    const { m, ana, bia, convite } = desafio()
    expect(bia.conexao.responderConviteDeMesa(convite, true)).toBe(true)
    m.escoa()
    expect(ana.estado().jogoDeMesa?.partida).toMatchObject({ partida: convite, vez: 0 })
    ana.cai()
    expect(bia.conexao.desistirNaMesa(convite)).toBe(true)
    m.escoa()
    ana.volta()
    expect(ana.estado().jogoDeMesa?.partida).toMatchObject({ vez: null, resultado: { vencedores: [0], motivo: 'desistência' } })
  })
})

describe('a volta da queda: baú', () => {
  it('a fechadura aberta com a rede caída chega ao mestre na volta, uma vez só, e ela vê o que havia dentro', () => {
    const m = mesaComQueda(salao({ props: [objeto('bau-1', 'bau', { conteudo: { ...conteudoVazio(), moedas: 5 } })] }), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.abrirObjeto('bau-1')).toBe(true)
    m.escoa()
    ana.cai()
    // A tela do jogo chama isto uma vez só, no instante em que a fechadura abre.
    ana.conexao.venceuObjeto()
    ana.volta()
    expect(m.resultados.flatMap((r) => r.applyObjetoAberto?.propId ?? [])).toEqual(['bau-1'])
    expect(ana.estado().objeto?.desfecho?.moedas).toBe(5)
    // Com o desfecho na tela, outra queda não manda a vitória de novo.
    ana.cai()
    ana.volta()
    expect(ana.estado().objeto?.recusa).toBeNull()
  })

  it('o mestre abriu para ela e a resposta se perdeu na queda: na volta ela vê o que levou, e nada é dado de novo', () => {
    const m = mesaComQueda(salao({ props: [objeto('barril-1', 'barril', { conteudo: { ...conteudoVazio(), moedas: 5 } })] }), AS_DUAS)
    const ana = m.pagina('Ana')
    expect(ana.conexao.abrirObjeto('barril-1')).toBe(true)
    m.escoa()
    // A resposta sai do mestre e ainda está no fio quando a rede dela cai.
    m.fio.msPorMensagem = 200
    expect(ana.conexao.venceuObjeto()).toBe(true)
    m.escoa()
    gravaNoMapa(m)
    ana.cai()
    m.fio.msPorMensagem = 0
    ana.volta()
    expect(ana.estado().objeto).toMatchObject({ recusa: null, desfecho: { moedas: 5 } })
    expect(m.resultados.filter((r) => r.applyObjetoAberto !== undefined)).toHaveLength(1)
  })
})

describe('a volta da queda: puzzle', () => {
  const MOLDE = puzzleDoModelo('fonte')
  /** Um lampião em cada ponto; os dois acesos juntos resolvem. */
  const DUAS_ALAVANCAS: Puzzle = { ...MOLDE, encaixes: [], futuro: { ...cooperacaoPadrao(), janela: 30 }, desfecho: { ...MOLDE.desfecho, abrePorta: false } }
  const desafio = (puzzle: Puzzle): Desafio => ({
    id: 'd-coop',
    nome: 'Duas alavancas',
    lugar: { tipo: 'ponto', x: 200, y: 230 },
    minigame: { jogo: 'puzzle', versao: VERSAO_DO_PUZZLE, npc: '', modeloId: null, puzzle },
    outrosLugares: [{ lugar: { tipo: 'ponto', x: 210, y: 230 } }],
  })

  /** A Ana num ponto e a Bia no outro, as duas com a tela do puzzle aberta. */
  function asDuasDentro() {
    const m = mesaComQueda(salao({ desafios: [desafio(DUAS_ALAVANCAS)] }), AS_DUAS)
    const [ana, bia] = [m.pagina('Ana'), m.pagina('Bia')]
    expect(ana.conexao.entrarNoPuzzle('d-coop')).toBe(true)
    expect(bia.conexao.entrarNoPuzzle(idDoSeloDoPonto('d-coop', 1))).toBe(true)
    m.escoa()
    expect(bia.estado().puzzle?.vista.resolvido).toBe(false)
    return { m, ana, bia }
  }
  /** O mestre muda o desafio no editor, e a mudança sai a quem está na sala. */
  function mestreMuda(m: Mesa, novo: Desafio): void {
    m.mundo.open.map = { ...m.mundo.open.map, desafios: [novo] }
    m.entrega(m.s.broadcast(m.mundo))
    m.escoa()
  }
  /** Cada uma aperta o dela; a Ana cai entre os dois, e quem resolve é a Bia. */
  function biaResolveSemAna({ m, ana, bia }: ReturnType<typeof asDuasDentro>): void {
    const aperta = (pagina: PaginaDaMesa, botao: number): void => {
      expect(pagina.conexao.acaoNoPuzzle({ tipo: 'apertar', botao })).toBe(true)
      m.escoa()
      gravaNoMapa(m)
      m.entrega(m.s.broadcast(m.mundo))
      m.escoa()
    }
    aperta(ana, 0)
    ana.cai()
    aperta(bia, 1)
    expect(bia.estado().puzzle?.resolvido).not.toBeNull()
  }

  it('a Bia resolveu com ela fora: na volta vem o cartão de quem resolveu, uma vez só', () => {
    const mesa = asDuasDentro()
    const { ana, bia } = mesa
    biaResolveSemAna(mesa)
    ana.volta()
    expect(ana.estado().puzzle?.vista.resolvido).toBe(true)
    const cartao = ana.estado().puzzle?.resolvido
    expect(cartao).toEqual({ ...bia.estado().puzzle?.resolvido, premio: { itens: [], moedas: 0, documentos: [] } })
    // Outra queda: o mesmo desfecho chega de novo, e o cartão que ela já leu não abre outra vez.
    ana.cai()
    ana.volta()
    expect(ana.estado().puzzle?.resolvido).toBe(cartao)
  })

  it('a Bia resolveu e o mestre zerou com ela fora: na volta o puzzle está por resolver, sem cartão', () => {
    const mesa = asDuasDentro()
    biaResolveSemAna(mesa)
    mestreMuda(mesa.m, desafio(DUAS_ALAVANCAS))
    mesa.ana.volta()
    expect(mesa.ana.estado().puzzle).toMatchObject({ vista: { resolvido: false }, resolvido: null })
  })

  it('o mestre mudou o puzzle antes de notar a queda dela: na volta a tela fecha', () => {
    const { m, ana } = asDuasDentro()
    ana.cai({ mestreViu: false })
    mestreMuda(m, desafio({ ...DUAS_ALAVANCAS, futuro: { ...cooperacaoPadrao(), janela: 3 } }))
    ana.volta()
    expect(ana.estado().puzzle?.fechado).toBe('mudou')
  })
})

describe('a tela que cobre o mapa tem saída depois do placar enviado', () => {
  /** Monta a tela e clica no "Voltar ao mapa" dela. */
  function voltarAoMapa(tela: ReactElement): void {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(''))))
    const raiz = createRoot(document.createElement('div'))
    act(() => raiz.render(tela))
    const botao = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Voltar ao mapa')
    act(() => botao?.click())
    act(() => raiz.unmount())
  }

  it('alavanca: a rodada pausada que ela perdeu mostra só que ela saiu e o "Fechar", sem a pausa por cima', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    const { cena, lugar, fala, dificuldade } = MINIGAME_ALAVANCA_PADRAO
    const eu = { playerId: 'p-ana', nome: 'Ana' }
    const raiz = createRoot(document.createElement('div'))
    act(() =>
      raiz.render(
        <AlavancaOverlay
          playerId="p-ana"
          acoes={{ prontoAlavanca: () => true, giroAlavanca: () => true, pausarAlavanca: () => true, continuarAlavanca: () => true, fecharAlavanca: () => undefined, pedirAlavanca: () => true, ouvirAlavanca: () => () => undefined }}
          alavanca={{
            sessao: 's1',
            convite: { type: 'alavanca.convite', sessao: 's1', pinId: PINO, cena, lugar, fala, dificuldade, tempo: 16, participantes: [eu], sozinho: true, abrePorta: false },
            pronto: true,
            comecar: { type: 'alavanca.comecar', sessao: 's1', dificuldade, tempo: 16, ordem: [eu] },
            estado: { type: 'alavanca.estado', sessao: 's1', fase: 'pausa', participantes: [{ playerId: 'p-ana', status: 'girando' }], pausaPor: 'p-ana' },
            encerrada: 'saiu',
          }}
        />,
      ),
    )
    const botoes = [...document.querySelectorAll('.al-palco button, .al-coluna button')].map((b) => b.textContent)
    const titulo = document.querySelector('#al-enc-titulo')?.textContent
    act(() => raiz.unmount())
    expect({ titulo, botoes }).toEqual({ titulo: 'Você saiu da alavanca', botoes: ['Fechar'] })
  })

  it('bolha e fogo: com o placar enviado e a mesa ainda jogando, "Voltar ao mapa" fecha', () => {
    const fechar = vi.fn()
    const participantes = [{ playerId: 'p-ana', nome: 'Ana' }]
    const { npc, fala, premio, consequencia, cenario } = MINIGAME_BOLHA_PADRAO
    const comuns = { sessao: 's1', pausada: false, fimEnviado: true }
    voltarAoMapa(
      <BolhaOverlay
        playerId="p-ana"
        acoes={{ prontoBolha: () => true, fimBolha: () => true, falhouBolha: () => true, fecharBolha: fechar }}
        bolha={{
          ...comuns,
          pronto: true,
          convite: { sessao: 's1', pinId: PINO, npc, fala, cenario, modo: 'solo', premio, consequencia, participantes },
          comecar: { semente: 1, dificuldade: 'normal', cenario, modo: 'solo', jogadores: [{ id: 'p-ana', nome: 'Ana' }] },
        }}
      />,
    )
    expect(fechar).toHaveBeenCalledTimes(1)
    voltarAoMapa(
      <FogoOverlay
        playerId="p-ana"
        acoes={{ prontoFogo: () => true, entradasFogo: () => true, hashFogo: () => true, fimFogo: () => true, falhouFogo: () => true, ouvirFogo: () => () => undefined, fecharFogo: fechar }}
        fogo={{
          ...comuns,
          pronto: 'areia',
          convite: { sessao: 's1', pinId: PINO, npc, fala, floresta: '', modo: 'solo', premio, consequencia, participantes: [{ playerId: 'p-ana', nome: 'Ana', ferramenta: 'areia' }] },
          comecar: { semente: 1, dificuldade: 'normal', atraso: 3, jogadores: [{ id: 'p-ana', nome: 'Ana', ferramenta: 'areia' }] },
        }}
      />,
    )
    expect(fechar).toHaveBeenCalledTimes(2)
  })
})
