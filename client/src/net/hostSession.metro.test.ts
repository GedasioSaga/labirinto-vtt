/**
 * O METRÔ E A ESTAÇÃO NO FIO (28/12/2026): a jogadora recebe só o pedaço de plataforma que conhece, e o nome da estação só com a placa à
 * vista; a estação que ela não pode ver não muda mensagem nenhuma. No metrô parado se entra e se sai pela porta aberta, e só do lado dela.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { posicionar } from '../regras/ferrovia/composicao'
import type { PortasAbertas } from '../regras/ferrovia/estacao'
import { comAParteAVista, quemEstaEmCima, type TremNaCena } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import type { MapData, Region, Token, Trilho } from '../types/map'
import type { Estacao } from '../types/mapa/estacoes'
import type { Trem } from '../types/mapa/trens'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage, PlayerMessage } from './protocol'
import { parseTremDoMestre } from './protocoloDoTrem'

const G = 50
/** Oito casas. */
const RAIO = 400
const NOME = 'Estação Aurora'
const linha = (extra: Partial<Trilho> = {}): Trilho => ({ id: 'linha_do_metro', nome: 'Linha 2', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 64 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })), ...extra })
/** O meio dela na casa 31, com a plataforma embaixo da linha, das casas 7,25 a 9,25. */
const ESTACAO: Estacao = { id: 'estacao_aurora', nome: NOME, trilho: 'linha_do_metro', pos: 30, lado: 1, esperaS: 12, plataforma: 40 }
const METRO: Trem = {
  id: 'metro_da_linha_2',
  nome: 'Composição azul',
  trilho: 'linha_do_metro',
  pos: 0,
  sentido: 1,
  velocidade: 6,
  vagoes: [{ id: 'v_ponta', tipo: 'metroPonta' }, { id: 'v_meio', tipo: 'metro' }, { id: 'v_cauda', tipo: 'metroCauda' }],
}
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })
const faixa = (x1: number, y1: number, x2: number, y2: number) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => ({ x: x * G, y: y * G }))

function mapa(ana: Token, estacoes: Estacao[], extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap('m', 'Mapa', 70, 20, G), trilhos: [linha()], tokens: [ana], ...(estacoes.length === 0 ? {} : { estacoes }), ...extra }
}

/** O metrô com o truque da frente a `s` casas do começo da linha. */
function metroEm(map: MapData, s: number, portas: PortasAbertas, andando: boolean): TremNaCena {
  const percurso = percursoDoTrem(map.trilhos, METRO.trilho, G)
  if (percurso === null) throw new Error('sem percurso')
  const parado = { trem: METRO, piso: 0, andando, quando: Math.round(s * 1000), carros: comAParteAVista(percurso, posicionar(percurso, METRO.vagoes, s * G, 1, G)) }
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, G), portas }
}

/** Tudo o que o cliente da Ana recebe, da entrada à primeira cena, e a sessão para o que vier depois. */
function mesa(map: MapData, metro?: { s: number; portas: PortasAbertas; andando?: boolean }) {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: 'TR12AB', visionRadius: RAIO, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: () => 0.5 })
  const mundo = (daVez: MapData): HostWorld => ({
    open: { sceneId: null, name: 'Mapa', map: metro === undefined ? daVez : { ...daVez, trens: [METRO] }, ...(metro === undefined ? {} : { trens: [metroEm(daVez, metro.s, metro.portas, metro.andando === true)] }) },
    background: [],
  })
  const entrada = s.handleMessage('c1', { type: 'join', code: 'TR12AB', name: 'Ana' }, mundo(map)).outbound
  const [welcome] = entrada.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.handleMessage('c1', { type: 'view.patches' }, mundo(map))
  s.assignToken(welcome.playerId, 'ana')
  const fio = [...entrada, ...s.broadcast(mundo(map)).outbound, ...s.tremAndou(mundo(map)).outbound].map((o) => o.msg)
  return {
    fio,
    /** O que ela recebe quando o mapa muda para este. */
    depois: (novo: MapData): HostMessage[] => s.broadcast(mundo(novo)).outbound.map((o) => o.msg),
    manda: (msg: PlayerMessage) => {
      agora += 1000
      const { outbound, applyMove } = s.handleMessage('c1', msg, mundo(map))
      return { respostas: outbound.map((o) => o.msg), applyMove }
    },
  }
}

describe('o metrô e a estação no fio da jogadora', () => {
  it('a estação que ela não pode ver não muda nada; da que ela vê vai a plataforma, e o nome só com a placa', () => {
    const naPlaca = ficha('ana', 31, 11)
    const sala: Region = { id: 'cofre', points: faixa(8, 7, 54, 10), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre' }, secret: true }
    const zona = { id: 'z', name: 'Subsolo', points: faixa(8, 7, 54, 10), revealed: false }
    const escondidas: Record<string, [Token, Estacao, Partial<MapData>]> = {
      'a oculta': [naPlaca, { ...ESTACAO, secret: true }, {}],
      'a da linha oculta': [naPlaca, ESTACAO, { trilhos: [linha({ secret: true })] }],
      'a do túnel': [naPlaca, ESTACAO, { trilhos: [linha({ trechos: [{ jeito: 'tunel', de: 21, ate: 45 }] })] }],
      'a da zona oculta': [naPlaca, ESTACAO, { concealZones: [zona] }],
      'a da sala secreta': [naPlaca, ESTACAO, { regions: [sala] }],
      'a que está longe': [ficha('ana', 5, 15), ESTACAO, {}],
      'a de linha de mina': [naPlaca, ESTACAO, { trilhos: [linha({ tipo: 'mina', bitola: 0.6 })] }],
    }
    for (const [caso, [ana, estacao, extra]] of Object.entries(escondidas)) {
      const fio = mesa(mapa(ana, [estacao], extra)).fio
      expect(fio, caso).toEqual(mesa(mapa(ana, [], extra)).fio)
      expect(JSON.stringify(fio), caso).not.toContain('estacoes')
    }

    // Da ponta da plataforma, só o pedaço que ela enxerga, sem o nome; andando até a placa, o nome vem. Nem a linha, nem o id, nem a espera.
    const naBeirada = mesa(mapa(ficha('ana', 11, 11), [ESTACAO]))
    const daBeirada = JSON.stringify(naBeirada.fio)
    expect(daBeirada).toContain('"fatias":[[')
    expect(daBeirada).not.toContain(NOME)
    const naTela = [...naBeirada.fio].reverse().find((m) => m.type === 'snapshot')
    const fatias = naTela?.type === 'snapshot' ? (naTela.map.estacoesVistas?.fatias ?? []) : []
    expect(fatias.length).toBeGreaterThan(5)
    // Nada além do que ela enxerga, mais meio pedaço.
    expect(Math.max(...fatias.map(([x]) => x))).toBeLessThan(11 * G + RAIO + G)
    const chegou = JSON.stringify(naBeirada.depois(mapa(naPlaca, [ESTACAO])))
    expect(chegou).toContain(NOME)
    for (const segredo of [ESTACAO.id, 'esperaS', '"estacoes"', 'linha_do_metro', '"lado"']) expect(daBeirada + chegou, segredo).not.toContain(segredo)
  })

  it('ela entra e sai pela porta aberta e do lado dela; a fechada não deixa passar nem andando, e a porta aberta chega à página', () => {
    // O carro da frente parado com ela embaixo, do lado direito de quem olha para a frente dele.
    const fora = mapa(ficha('ana', 30, 8), [])
    const dentro = mapa(ficha('ana', 30, 6), [])
    const vista = (fio: readonly HostMessage[]) => fio.flatMap((m) => (m.type === 'trem.vista' ? [m] : [])).at(-1)
    const entrar = (portas: PortasAbertas, andando = false) => {
      const sala = mesa(fora, { s: 32, portas, andando })
      const n = vista(sala.fio)?.v.find(([, x]) => Math.abs(x - 30 * 64) < 4 * 64)?.[0] ?? 0
      return { ...sala, ...sala.manda({ type: 'trem.subir', tokenId: 'ana', n }) }
    }
    expect(entrar(0).respostas).toEqual([{ type: 'trem.recusa', reason: 'portas' }])
    expect(entrar(2).respostas, 'a porta abriu do outro lado').toEqual([{ type: 'trem.recusa', reason: 'portas' }])
    expect(entrar(1, true).respostas).toEqual([{ type: 'trem.recusa', reason: 'andando' }])
    for (const portas of [1, 3] as const) expect(Math.abs((entrar(portas).applyMove?.y ?? Infinity) - 6 * G), `portas ${portas}`).toBeLessThan(G)

    // A página lê o oitavo número, e só com porta aberta ele vai.
    const lidas = [0, 1, 2, 3].map((portas) => {
      const [m] = entrar(portas as PortasAbertas).fio.flatMap((msg) => (msg.type === 'trem.vista' ? [msg] : [])) // os quatro valores do tipo
      const lida = parseTremDoMestre(JSON.parse(JSON.stringify(m)))
      return lida?.type === 'trem.vista' ? [lida.v[0].length, lida.v[0][7]] : null
    })
    expect(lidas).toEqual([[7, undefined], [8, 1], [8, 2], [8, 3]])

    const sair = (portas: PortasAbertas) => mesa(dentro, { s: 32, portas }).manda({ type: 'trem.descer', tokenId: 'ana' })
    expect(sair(0).respostas).toEqual([{ type: 'trem.recusa', reason: 'portas' }])
    expect((sair(1).applyMove?.y ?? 0) - 6 * G, 'sai do lado que abriu').toBeGreaterThan(G)
    expect((sair(2).applyMove?.y ?? Infinity) - 6 * G, 'sai do lado que abriu').toBeLessThan(-G)

    // Andando com a ficha: pela parede fechada, não; pela porta, sim; de um lugar a outro dentro do carro, sempre.
    const passo = (map: MapData, portas: PortasAbertas, x: number, y: number) => mesa(map, { s: 32, portas }).manda({ type: 'token.move', reqId: 'r1', tokenId: 'ana', x: x * G, y: y * G })
    const recusa = [{ type: 'token.move.rejected', reqId: 'r1', reason: 'trem_portas' }]
    expect(passo(fora, 0, 30, 6).respostas).toEqual(recusa)
    expect(passo(dentro, 2, 30, 8).respostas).toEqual(recusa)
    expect(passo(fora, 1, 30, 6).applyMove).toMatchObject({ tokenId: 'ana', y: 6 * G })
    expect(passo(dentro, 1, 30, 8).applyMove).toMatchObject({ tokenId: 'ana', y: 8 * G })
    expect(passo(dentro, 0, 28, 6).applyMove).toMatchObject({ tokenId: 'ana', x: 28 * G })
  })
})
