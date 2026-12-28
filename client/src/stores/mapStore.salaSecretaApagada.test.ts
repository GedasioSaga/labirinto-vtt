import { beforeEach, describe, expect, it } from 'vitest'
import { objetoAberto, objetoReposto } from '../lib/conteudoDoObjeto'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { novoPersonagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { comPincelada } from '../regras/gas'
import type { Drawing, MapData, Pin, Prop, Region, RegionPoint, Stair, Token, Trilho } from '../types/map'
import { createHostSession } from '../net/hostSession'
import { useAdventureStore } from './adventureStore'
import { useDonosDasFichasStore } from './donosDasFichasStore'
import { ligarMemoriaDaMesa } from './mapa/oQueAMesaViu'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * O QUE SAI E DEIXA O SEGREDO PARA TRÁS (caça de bugs, rodada 2, 23/12/2026): a sala secreta apagada, a mesa com a ponta
 * nela e o barril reposto. O que a jogadora não recebia por causa do que saiu continua fora da tela dela, com aviso e num
 * Ctrl+Z só.
 */

const G = 64
const loja = () => useMapStore.getState()
const mapa = (): MapData => loja().map
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const sala = (id: string, x: number, y: number, l: number, a: number, resto: Partial<Region> = {}): Region => ({
  id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id },
  points: [casa(x, y), casa(x + l, y), casa(x + l, y + a), casa(x, y + a)], ...resto,
})
const ficha = (id: string, x: number, y: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, ...casa(x, y), size: 1, image: null, ...resto })
const movel = (tipo: 'mesa' | 'barril' | 'pratos', id: string, x: number, y: number, resto: Partial<Prop> = {}): Prop => ({ ...criarMovel(tipo, casa(x, y), G, id), ...resto })
const avisos = (): string[] => useToastStore.getState().toasts.map((aviso) => aviso.text)

/** Tudo o que a jogadora recebe, pelo id do mestre ou, no que vai com id opaco, pela quantidade. */
function chegam(): string[] {
  const dela = filterMapForPlayer(mapa(), 'p1', { p1: ['lara'] }, 1600).map
  const comId = [...dela.props, ...dela.pins, ...dela.tokens, ...dela.stairs, ...dela.drawings, ...dela.regions].map((item) => item.id)
  const semId = { poca: dela.pocas, gas: dela.gas?.gases, plataforma: dela.plataformasVistas }
  return [...comId, ...Object.entries(semId).flatMap(([nome, lista]) => (lista ?? []).map(() => nome))].sort()
}

const LARA = ficha('lara', 5, 9)
const pino: Pin = { id: 'carta', ...casa(6, 3), kind: 'exclamacao', description: 'O tesouro', image: null }
const escada: Stair = { id: 'escada', shape: 'straight', segments: [{ x1: 7 * G, y1: 3 * G, x2: 7 * G, y2: 5 * G }], stepWidth: G, direction: 'down' }
const risco: Drawing = { id: 'risco', kind: 'line', x1: 3 * G, y1: 5 * G, x2: 5 * G, y2: 5 * G, color: '#fff', width: 3 }

/** O cofre secreto com o que o mestre pôs à mão nele, e um banco e um guarda do lado de fora. */
const COFRE: MapData = {
  ...createEmptyMap('m-cofre', 'Cofre', 20, 12, G),
  // A parede do pátio que corre na beira do cofre é do pátio: não conta como sobra da sala secreta.
  walls: [{ id: 'beira', x1: 8 * G, y1: 2 * G, x2: 8 * G, y2: 3 * G, blocksLight: false, blocksMove: false, door: null }],
  regions: [sala('cofre', 2, 2, 6, 4, { secret: true }), sala('alcova', 6, 4, 1, 1), sala('patio', 10, 2, 4, 4)],
  // O Bento está em cima do muro do cofre: ainda é fora, e ninguém o descobriu.
  tokens: [LARA, ficha('guarda', 4, 4), ficha('vigia', 12, 9), ficha('bento', 2, 5, { playerCharacter: true })],
  props: [movel('mesa', 'mesa', 3, 3), movel('mesa', 'na-beira', 8.3, 4), movel('mesa', 'banco', 12, 7)],
  pins: [pino],
  stairs: [escada],
  drawings: [risco],
  pocas: [{ id: 'sangue', ...casa(5, 3), raio: 0.6, liquido: 'sangue' }],
  gas: comPincelada(undefined, { casas: [[3, 4], [4, 4], [5, 4]], piso: 0, cor: '#66aa66', modo: 'pincel' }, { casa: G, largura: 20 * G, altura: 12 * G }, () => 'g') ?? undefined,
  plataformas: [{ id: 'elevador', ...casa(3, 4), largura: G, altura: G, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira' }],
}

beforeEach(() => {
  useToastStore.setState({ toasts: [] })
  useDonosDasFichasStore.setState({ posse: {} })
  useAdventureStore.setState({ adventure: null })
  ligarMemoriaDaMesa(null)
})

describe('o que estava escondido só pelo que saiu', () => {
  it('apagar a sala secreta deixa secreto o que o mestre pôs dentro dela, por qualquer caminho, com aviso e Ctrl+Z', () => {
    const caminhos: Readonly<Record<string, () => void>> = {
      borracha: () => loja().removeRegion('cofre'),
      delete: () => {
        loja().setSelection([{ kind: 'region', id: 'cofre' }])
        loja().removeSelected()
      },
      'delete de vários': () => {
        loja().setSelection([{ kind: 'prop', id: 'banco' }, { kind: 'region', id: 'cofre' }])
        loja().removeSelected()
      },
    }
    for (const [nome, apagar] of Object.entries(caminhos)) {
      loja().loadMap(COFRE)
      const antes = chegam()
      expect({ nome, antes }).toEqual({ nome, antes: ['banco', 'lara', 'patio', 'vigia'] })
      apagar()
      // A ficha de jogador nunca vira secreta: o dono dela a perderia da tela.
      expect({ nome, depois: chegam() }).toEqual({ nome, depois: [...antes.filter((id) => id !== 'banco' || !nome.includes('vários')), 'bento'].sort() })
      expect({ nome, avisos: avisos() }).toEqual({ nome, avisos: ['10 itens viraram secretos: estavam escondidos dos jogadores só pelo que saiu. Ctrl+Z desfaz.'] })
      expect(loja().past).toHaveLength(1)
      loja().undo()
      expect(mapa()).toEqual(COFRE)
      useToastStore.setState({ toasts: [] })
    }
    // A luz não tem a chave de secreto: o aviso diz que ela ficou à vista.
    loja().loadMap({ ...COFRE, lights: [{ id: 'vela', ...casa(4, 5), radius: 90, color: '#ffcc88', intensity: 0.8 }] })
    loja().removeRegion('cofre')
    expect(avisos()[0]).toContain('fica à vista: cubra com uma Zona oculta.')
    useToastStore.setState({ toasts: [] })
    // OS TRILHOS, pela régua do recorte: o que ela recebia continua igual. A que morava lá vira secreta; a que terminava lá é partida na
    // entrada, com o resto secreto; a que só atravessa, mesmo com quase toda ela lá dentro, fica como está.
    const linha = (id: string, pontos: readonly (readonly [number, number])[], resto: Partial<Trilho> = {}): Trilho => ({ id, pontos: pontos.map(([x, y]) => casa(x, y)), tipo: 'mina', bitola: 0.6, ...resto })
    const comTrilhos: MapData = {
      ...COFRE,
      trilhos: [
        linha('termina', [[17, 4], [13, 4], [10, 4], [7, 4], [4, 4]]),
        linha('atravessa', [[5, 1], [5, 2.4], [5, 3], [5, 5], [5, 5.6], [5, 7]]),
        linha('mora', [[3, 3], [4, 3.2], [6.5, 3]]),
      ],
    }
    const trilhosDela = () => filterMapForPlayer(mapa(), 'p1', { p1: ['lara'] }, 1600).map.trilhosVistos
    loja().loadMap(comTrilhos)
    const vistos = trilhosDela()
    expect(vistos?.length).toBeGreaterThan(0)
    loja().removeRegion('cofre')
    expect(trilhosDela()).toEqual(vistos)
    const partida = mapa().trilhos?.find((x) => x.id === 'termina')
    expect(partida?.secret).toBeUndefined()
    expect(partida?.pontos.at(-1)?.x).toBeGreaterThanOrEqual(8 * G)
    const sobra = mapa().trilhos?.find((x) => !['termina', 'atravessa', 'mora'].includes(x.id))
    expect(sobra).toMatchObject({ secret: true, tipo: 'mina', bitola: 0.6 })
    // Para o trem a linha segue ligada, e o fim dela é o mesmo.
    expect([sobra?.pontos[0], sobra?.pontos.at(-1)]).toEqual([partida?.pontos.at(-1), casa(4, 4)])
    expect(mapa().trilhos?.find((x) => x.id === 'mora')?.secret).toBe(true)
    expect(mapa().trilhos?.find((x) => x.id === 'atravessa')).toEqual(comTrilhos.trilhos?.[1])
    expect(avisos()).toEqual(['12 itens viraram secretos: estavam escondidos dos jogadores só pelo que saiu. Ctrl+Z desfaz.'])
    loja().undo()
    expect(mapa()).toEqual(comTrilhos)
    useToastStore.setState({ toasts: [] })
    // A ponte que morava lá, na linha que só atravessa, não tem como ficar oculta sozinha: o aviso conta.
    loja().loadMap({ ...COFRE, trilhos: [linha('atravessa', [[5, 1], [5, 3], [5, 5], [5, 7]], { trechos: [{ jeito: 'ponte', de: 1, ate: 2 }] })] })
    loja().removeRegion('cofre')
    expect(avisos()[0]).toContain('ponte ou túnel do trilho')
    useToastStore.setState({ toasts: [] })
    // Quem está no andar de cima vê a plataforma e a escada que chegam lá: escondê-las aqui as tiraria da tela dele.
    loja().loadMap({ ...COFRE, tokens: [...COFRE.tokens, ficha('alto', 12, 9, { piso: 1, playerCharacter: true })], stairs: [{ ...escada, levaAoPiso: 1 }] })
    loja().removeRegion('cofre')
    expect([mapa().plataformas?.[0].secret, mapa().stairs[0].secret]).toEqual([undefined, undefined])
    expect(avisos()[0]).toContain('O que havia de escada para outro andar e plataforma na sala secreta fica à vista')
    useToastStore.setState({ toasts: [] })
    // A sala comum sai como sempre: nada vira secreto, e ninguém é avisado.
    loja().loadMap({ ...COFRE, regions: [sala('cofre', 2, 2, 6, 4)] })
    loja().removeRegion('cofre')
    expect([mapa().props, mapa().tokens, avisos()]).toEqual([COFRE.props, COFRE.tokens, []])
  })

  it('a mesa com só a ponta na sala secreta (ou na zona oculta) sai, e o prato travado do lado de fora não aparece', () => {
    const mesa = movel('mesa', 'mesa', 5, 5, { width: 4 * G, height: 2 * G })
    const prato = movel('pratos', 'prato', 6.4, 5, { width: 0.3 * G, height: 0.3 * G, locked: true })
    const base: MapData = { ...createEmptyMap('m-ponta', 'Ponta', 20, 12, G), tokens: [LARA], props: [mesa, prato] }
    const copa = sala('copa', 1, 2, 9, 6)
    const naSala: MapData = { ...base, regions: [copa, sala('nicho', 1, 3, 3, 4, { secret: true })] }
    const naZona: MapData = { ...base, regions: [copa], concealZones: [{ id: 'z', name: 'Nicho', revealed: false, points: sala('z', 1, 3, 3, 4).points }] }
    const saidas: readonly (() => void)[] = [() => loja().removeProp('mesa'), () => loja().mobiliarSala({ salaId: 'copa', modeloId: 'quarto', modo: 'trocar', vez: 1 }, 'interior:copa:1')]
    for (const cena of [naSala, naZona]) {
      for (const tirar of saidas) {
        useToastStore.setState({ toasts: [] })
        loja().loadMap(cena)
        expect(chegam()).not.toContain('prato')
        tirar()
        expect(mapa().props.find((p) => p.id === 'prato')?.secret).toBe(true)
        expect(chegam()).not.toContain('prato')
        expect(avisos()).toContain('1 item virou secreto: estava escondido dos jogadores só pelo que saiu. Ctrl+Z desfaz.')
      }
    }
  })

  it('a ficha ligada à ficha de um jogador nunca vira secreta, nem a sem marca; a do guarda, sim', () => {
    const [kane, capanga] = [{ ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Kane'), id: 'pj-kane' }, { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Capanga'), id: 'npc-capanga' }]
    useAdventureStore.setState({ adventure: { version: 1, id: 'adv', name: 'A', startSceneId: 's', scenes: [], personagens: [kane, capanga] } })
    const fichas = [ficha('kane', 2, 5, { characterId: 'pj-kane' }), ficha('capanga', 4, 4, { characterId: 'npc-capanga' }), ficha('sem-a-ficha', 5, 4, { characterId: 'pj-de-outra-aventura' })]
    loja().loadMap({ ...COFRE, tokens: [LARA, ...fichas] })
    loja().removeRegion('cofre')
    expect(mapa().tokens.filter((t) => t.secret === true).map((t) => t.id)).toEqual(['capanga'])
    expect(chegam()).toEqual(expect.arrayContaining(['kane', 'sem-a-ficha']))
  })

  it('a sala que um jogador já descobriu sai sem esconder nada do que ele via, e o aviso diz isso', () => {
    const doCofre = ['guarda', 'mesa', 'carta', 'escada', 'risco', 'poca', 'gas', 'plataforma']
    const aviso = 'Um jogador já conhecia a sala secreta: o que estava nela não virou secreto, e agora todos podem ver. Ctrl+Z desfaz.'
    const laraEm = (x: number, y: number): MapData => ({ ...COFRE, tokens: COFRE.tokens.map((t) => (t.id === 'lara' ? { ...t, ...casa(x, y) } : t)) })
    // A Lara está dentro agora: o guarda, a mesa e a carta estão na tela dela.
    useDonosDasFichasStore.setState({ posse: { p1: ['lara'] } })
    loja().loadMap(laraEm(5, 5))
    expect(chegam()).toEqual(expect.arrayContaining(doCofre))
    loja().removeRegion('cofre')
    expect(chegam()).toEqual(expect.arrayContaining(doCofre))
    expect(avisos()).toEqual([aviso])

    // Ela entrou, viu e saiu: quem lembra é a sessão. Outro jogador, que nunca entrou, não conta.
    const sessao = createHostSession({ code: 'COFRE1', visionRadius: 1600 })
    for (const [cliente, nome, fichaDele] of [['c0', 'Bento', 'bento'], ['c1', 'Lara', 'lara']]) {
      const entrou = sessao.handleMessage(cliente, { type: 'join', code: 'COFRE1', name: nome }, COFRE).outbound[0]?.msg
      if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
      sessao.assignToken(entrou.playerId, fichaDele)
    }
    ligarMemoriaDaMesa((map) => sessao.vistoPelosJogadores(map))
    sessao.broadcast(COFRE)
    expect([...sessao.vistoPelosJogadores(COFRE).salas]).toEqual([])
    sessao.broadcast(laraEm(5, 5))
    useToastStore.setState({ toasts: [] })
    loja().loadMap(COFRE)
    loja().removeRegion('cofre')
    expect(chegam()).toEqual(expect.arrayContaining(doCofre))
    expect(avisos()).toEqual([aviso])
  })

  it('o prato travado da mesa que está inteira na sala secreta continua dela: aparece quando a sala é revelada', () => {
    const cena: MapData = {
      ...COFRE,
      props: [movel('mesa', 'mesa', 4, 4), movel('pratos', 'prato', 4, 4, { width: 0.3 * G, height: 0.3 * G, locked: true })],
    }
    const trocas: readonly (() => void)[] = [() => loja().removeProp('mesa'), () => loja().updateProp('mesa', { mobilia: 'tapete' })]
    for (const trocar of trocas) {
      loja().loadMap(cena)
      trocar()
      expect(chegam()).not.toContain('prato')
      loja().setItemSecret('region', 'cofre', false)
      expect(chegam()).toContain('prato')
    }
  })

  it('quebrar e "Fechar e repor" o barril várias vezes não puxa para o meio o que está em cima dele', () => {
    const barril = movel('barril', 'barril', 5, 5)
    const prato = movel('pratos', 'prato', 5.25, 5.2, { width: 0.2 * G, height: 0.2 * G })
    loja().loadMap({ ...createEmptyMap('m-barril', 'Barril', 20, 12, G), props: [barril, prato] })
    const onde = (id: string): Prop => mapa().props.filter((p) => p.id === id)[0]
    for (let volta = 0; volta < 5; volta += 1) {
      // A jogadora quebra pela sessão: o mapa muda fora do Ctrl+Z, sem mexer no que está em cima.
      loja().loadMap({ ...mapa(), props: mapa().props.map((p) => (p.id === 'barril' ? objetoAberto(p, 'Lara', 1) : p)) })
      expect(onde('barril').width).toBeGreaterThan(barril.width)
      const { conteudo, mobilia, width, height } = objetoReposto(onde('barril'))
      loja().updateProp('barril', { conteudo, mobilia, width, height })
    }
    expect(onde('barril').width).toBe(barril.width)
    expect([onde('prato').x, onde('prato').y]).toEqual([prato.x, prato.y])
  })
})
