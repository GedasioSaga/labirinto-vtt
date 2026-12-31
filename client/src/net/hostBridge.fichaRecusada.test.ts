/**
 * O LOBBY RECUSOU A FICHA (28/12/2026): o baú se grava ANTES da resposta. A
 * jogadora que venceu não pode ler que levou a Poção se a ficha dela não a
 * guardou: ela lê por quê, o baú segue fechado, e a tentativa seguinte, com a
 * ficha aceita, entrega tudo uma vez só.
 */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { armadilhaPadrao } from '../lib/conteudoDoObjeto'
import { itemParaDar } from '../lib/itemParaDar'
import { applyItemChange } from '../lib/items'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { recadoDoCanhao } from '../components/canhao/rotulosDoCanhao'
import { documentoNovo } from '../documentos/biblioteca'
import { MINIGAME_ALQUIMIA_PADRAO } from '../minigames/alquimia/tipos'
import { textoDoDesfecho } from '../minigames/danca/tela/textos'
import { MINIGAME_PADRAO } from '../minigames/danca/tipos'
import { compraNoticeText } from '../player/compraNotice'
import { textoDaRecusaDaAlquimia } from '../player/estadoDaAlquimia'
import { itemNoticeText } from '../player/itemNotice'
import { LeituraDoDocumento } from '../player/PlayerDocumentos'
import { createPlayerConnection, type PlayerConnection, type SocketLike } from '../player/playerConnection'
import { ITENS_DE_FABRICA } from '../regras/alquimia/itens'
import { INGREDIENTES, RECEITAS } from '../regras/alquimia/tabela'
import type { SavedTable } from '../lib/savedTable'
import { useDocumentosStore } from '../stores/documentosStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Prop, Token } from '../types/map'
import { createHostBridge } from './hostBridge'
import type { TiroDaJogadora } from './canhaoNoHost'
import type { AppliedItems, HostWorld } from './hostSession'
import type { AppliedObjetoAberto } from './objetoNoHost'
import { parseObjetoHostMessage, type ObjetoHostMessage } from './protocoloDoObjeto'

const SALA = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const ANA: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), id: 'p_ana', recursos: { hp: 60 } }
const BONECA: Token = { id: 't_ana', characterId: ANA.id, name: 'Ana', x: 180, y: 200, size: 1, image: null }
const BAU: Prop = {
  id: 'o_bau',
  src: '',
  x: 220,
  y: 180,
  width: 40,
  height: 40,
  linkedMapPath: null,
  mobilia: 'bau',
  conteudo: { itens: [{ item: { nome: 'Poção de cura', itemId: 'item_pocao' }, quantidade: 1 }], moedas: 35, armadilha: armadilhaPadrao('cobra') },
}

async function mesa() {
  const mapa: MapData = { ...createEmptyMap('m_armazem', 'Armazém', 1000, 1000, 40), props: [BAU], tokens: [BONECA] }
  const mundo = (): HostWorld => ({ open: { sceneId: 's_armazem', name: 'Armazém', map: mapa }, background: [], rpg: { sistema: SISTEMA_ONE_PIECE, personagens: [ANA] } })
  const ouvintes = new Map<string, (evento: { payload: unknown }) => void>()
  const invoke = vi.fn(async (comando: string, _args?: unknown) => (comando === 'net_start_room' ? SALA : undefined))
  const applyObjetoAberto = vi.fn((_aberto: AppliedObjetoAberto): boolean => true)
  const ponte = createHostBridge({
    invoke,
    listen: vi.fn(async (nome: string, ouvinte: (evento: { payload: unknown }) => void) => {
      ouvintes.set(nome, ouvinte)
      return vi.fn()
    }),
    getMap: () => mapa,
    getWorld: mundo,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    applyObjetoAberto,
    onPlayersChange: vi.fn(),
    now: () => 0,
  })
  const manda = (msg: unknown) => {
    const ouvinte = ouvintes.get('net:message')
    if (ouvinte === undefined) throw new Error('a sala não abriu')
    ouvinte({ payload: { clientId: 'c1', msg } })
  }
  await ponte.start()
  manda({ type: 'join', code: SALA.code, name: 'Ana' })
  const jogadora = ponte.players().find(({ name }) => name === 'Ana')
  if (jogadora === undefined) throw new Error('a Ana não entrou')
  ponte.assignToken(jogadora.playerId, BONECA.id)
  /** As respostas do baú que ela leu, na ordem. */
  const respostas = (): ObjetoHostMessage[] =>
    invoke.mock.calls.flatMap(([comando, args]) => {
      if (comando !== 'net_send' || typeof args !== 'object' || args === null || !('msg' in args)) return []
      const lida = parseObjetoHostMessage(args.msg)
      return lida === null ? [] : [lida]
    })
  return { manda, respostas, applyObjetoAberto }
}

describe('hostBridge: a ficha recusada pelo Lobby', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
  })

  it('o baú vencido com a ficha recusada: ela lê por quê e nunca o que havia dentro; tentando de novo com a ficha aceita, leva tudo uma vez', async () => {
    const m = await mesa()
    m.manda({ type: 'objeto.abrir', propId: BAU.id })
    const jogo = m.respostas().at(-1)
    if (jogo?.type !== 'objeto.jogo') throw new Error('o baú não abriu o jogo')
    const venceu = { type: 'objeto.venceu', sessao: jogo.sessao, propId: BAU.id }

    m.applyObjetoAberto.mockReturnValueOnce(false)
    m.manda(venceu)
    expect(m.respostas().slice(1)).toEqual([{ type: 'objeto.recusado', propId: BAU.id, motivo: 'indisponivel', texto: 'O Lobby não aceitou guardar isto na sua ficha, então nada mudou. Avise o mestre e tente de novo.' }])
    expect(useToastStore.getState().toasts.map(({ text }) => text).join(' '), 'o mestre não lê que ela abriu').not.toContain('abriu o Baú')

    m.manda(venceu)
    const desfecho = m.respostas().at(-1)
    expect(desfecho?.type === 'objeto.desfecho' ? [desfecho.desfecho.moedas, desfecho.desfecho.itens] : desfecho).toEqual([35, [{ nome: 'Poção de cura', quantidade: 1 }]])
    expect(m.applyObjetoAberto).toHaveBeenCalledTimes(2)

    // A mesma vitória de novo (a página que voltou de uma queda): a mesma resposta, sem gravar outra vez.
    m.manda(venceu)
    expect(m.respostas().at(-1)).toEqual(desfecho)
    expect(m.applyObjetoAberto).toHaveBeenCalledTimes(2)
  })
})

/**
 * OS GESTOS DE ITEM (29/12/2026): a ficha se grava antes, em todos. A página de verdade de um lado, a mesa do outro: com a ficha
 * recusada ninguém lê que deu certo e nada muda de lugar; o mesmo gesto depois, com a ficha aceita, entrega uma vez só.
 */
const RECUSADA = 'O Lobby não aceitou guardar isto na sua ficha, então nada mudou. Avise o mestre e tente de novo.'

const boneco = (id: string, name: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x, y, size: 1, image: null, ...extra })

/** A Ana encostada em tudo: no colega Bruno, na Zulmira (do mestre), na banca e na chave do chão. */
const feira = (): MapData => ({
  ...createEmptyMap('m_feira', 'Feira', 1000, 1000, 40),
  tokens: [
    boneco('t_ana', 'Ana', 180, 220, { moedas: 50, mochila: [{ id: 'v_faca', nome: 'Faca' }] }),
    boneco('t_bruno', 'Bruno', 220, 220, { moedas: 0 }),
    boneco('t_zulmira', 'Zulmira', 140, 220, { npc: true }),
  ],
  pins: [
    { ...buildPin('banca', { x: 180, y: 180 }, 'exclamacao'), loja: [{ id: 'xarope', nome: 'Xarope', preco: '2 moedas', estoque: 3 }] },
    { ...buildPin('chave', { x: 180, y: 260 }, 'exclamacao'), item: { nome: 'Chave' } },
    { ...buildPin('moeda', { x: 220, y: 260 }, 'exclamacao'), item: { nome: 'Medalha', livre: true } },
  ],
})

const CARTA = { ...documentoNovo(1, 'doc_carta'), titulo: 'Carta do porto', paginas: [{ texto: 'O barco sai cedo.', imagem: null }] }

const comOPapel = (mapa: MapData): MapData => ({
  ...mapa,
  tokens: mapa.tokens.map((ficha) => (ficha.id === 't_ana' ? { ...ficha, characterId: ANA.id } : ficha)),
  documentos: [{ id: 'papel_1', docId: CARTA.id, lugar: { tipo: 'ponto', x: 180, y: 220 }, depois: 'some' }],
})

/** O que cada um carrega e o que ficou no chão e na banca: o que uma recusa não pode mexer. */
const ondeEsta = (mapa: MapData) => ({
  carregam: mapa.tokens.map(({ name, moedas, mochila }) => `${name}: ${(mochila ?? []).map((item) => item.nome).join(', ')} e ${moedas ?? 0}`),
  noChao: mapa.pins.map(({ id, loja }) => `${id} ${loja?.[0].estoque ?? ''}`.trim()),
  caidos: mapa.props.length,
})

/**
 * `papel`: a ficha de personagem da Ana, encostada num papel que ela pode guardar. `arruma`: o que mais há na feira. `deOntem`: a
 * mesa guardada que se retoma, e se o Lobby recusa a primeira ficha.
 */
async function feiraNaMesa(papel = false, arruma = (mapa: MapData): MapData => mapa, deOntem: { mesa: SavedTable | null; recusa: boolean } = { mesa: null, recusa: false }) {
  let mapa = arruma(papel ? comOPapel(feira()) : feira())
  let agora = 0
  const tiros: TiroDaJogadora[] = []
  const recusar = { proxima: deOntem.recusa }
  let guardada = deOntem.mesa
  const ouvintes = new Map<string, (evento: { payload: unknown }) => void>()
  const telas = new Map<string, (msg: unknown) => void>()
  const applyItems = vi.fn((change: AppliedItems): boolean => {
    if (recusar.proxima) {
      recusar.proxima = false
      return false
    }
    mapa = applyItemChange(mapa, change)
    return true
  })
  const ponte = createHostBridge({
    invoke: vi.fn(async (comando: string, args?: unknown) => {
      if (comando === 'net_send' && typeof args === 'object' && args !== null && 'msg' in args && 'clientId' in args) telas.get(String(args.clientId))?.(args.msg)
      return comando === 'net_start_room' ? SALA : undefined
    }),
    listen: vi.fn(async (nome: string, ouvinte: (evento: { payload: unknown }) => void) => {
      ouvintes.set(nome, ouvinte)
      return vi.fn()
    }),
    getMap: () => mapa,
    getWorld: (): HostWorld => ({ open: { sceneId: 's_feira', name: 'Feira', map: mapa }, background: [], ...(papel ? { rpg: { sistema: SISTEMA_ONE_PIECE, personagens: [ANA] } } : {}) }),
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    applyItems,
    applyDocumento: () => {
      const aceita = !recusar.proxima
      recusar.proxima = false
      return aceita
    },
    canhao: { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: (tiro) => void tiros.push(tiro), sorte: () => 0.5 },
    onPlayersChange: vi.fn(),
    loadTable: () => guardada,
    saveTable: (table) => {
      guardada = table
    },
    now: () => agora,
  })
  await ponte.start({ resume: guardada !== null })

  /** A página de `nome`: o que ela manda chega à mesa, e o que a mesa manda chega a ela. */
  const senta = (clientId: string, nome: string, tokenId: string) => {
    const manda = (msg: unknown) => ouvintes.get('net:message')?.({ payload: { clientId, msg } })
    const fio: SocketLike = {
      readyState: 1,
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
      close: () => {},
      send: (dados: string) => {
        const msg: unknown = JSON.parse(dados)
        // Sem dizer que sabe ler o pacote comprimido: a prova lê o fio na mesma volta.
        manda(typeof msg === 'object' && msg !== null && 'type' in msg && msg.type === 'join' ? { type: 'join', code: SALA.code, name: nome } : msg)
      },
    }
    // Na volta seguinte, como no fio: a página termina o gesto antes de ler a resposta.
    telas.set(clientId, (msg) => queueMicrotask(() => fio.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))))
    const pagina = createPlayerConnection({ url: 'ws://mesa/ws', code: SALA.code, name: nome, storage: null, createSocket: () => fio })
    fio.onopen?.(new Event('open'))
    const jogador = ponte.players().find(({ name }) => name === nome)
    if (jogador === undefined) throw new Error(`${nome} não entrou`)
    ponte.assignToken(jogador.playerId, tokenId)
    return { pagina, manda, playerId: jogador.playerId }
  }
  const ana = senta('c1', 'Ana', 't_ana')
  const bruno = senta('c2', 'Bruno', 't_bruno')
  await umaVolta()

  /** Tudo o que esta página diz agora sobre item, compra e troca. */
  const lido = (pagina: PlayerConnection): string => {
    const { item, compra, troca } = pagina.getState()
    return [item && itemNoticeText(item), compra && compraNoticeText(compra), troca && (troca.phase === 'ficha_recusada' ? RECUSADA : troca.phase)].filter(Boolean).join(' | ')
  }
  const toque = (rotulo: string) => {
    const acao = useToastStore.getState().toasts.flatMap(({ actions }) => actions ?? []).find(({ label }) => label === rotulo)
    if (acao === undefined) throw new Error(`o mestre não tem "${rotulo}"`)
    acao.run()
  }
  return {
    ana,
    bruno,
    ponte,
    recusar,
    applyItems,
    tiros,
    toque,
    lido,
    ondeEsta: () => ondeEsta(mapa),
    guardada: () => guardada,
    /** Passa a janela de um pedido por vez. */
    espera: () => {
      agora += 60_000
    },
  }
}

/** O que está no fio chega. */
const umaVolta = () => new Promise((pronto) => setTimeout(pronto, 0))

type Feira = Awaited<ReturnType<typeof feiraNaMesa>>
const OFERTA = { de: 'Zulmira', dou: { itens: ['Mapa'], moedas: 0 }, peco: { itemIds: ['v_faca'], moedas: 3 } }

/** O gesto inteiro, do toque dela ao do mestre. O que devolve é a resposta que a mochila espera, quando é por ali que ela lê. */
const GESTOS: ReadonlyArray<[gesto: string, faz: (m: Feira) => Promise<string | null | void> | void]> = [
  [
    'Vender',
    (m) => {
      m.ana.pagina.buy('banca', 'xarope')
      m.toque('Vender')
    },
  ],
  [
    'Aceitar a contraproposta',
    async (m) => {
      m.ponte.proposeTrade(m.ana.playerId, 't_ana', OFERTA)
      await umaVolta()
      m.ana.pagina.counterTrade([], 5)
      m.toque('Aceitar')
    },
  ],
  [
    'ela aceita a oferta',
    async (m) => {
      m.ponte.proposeTrade(m.ana.playerId, 't_ana', OFERTA)
      await umaVolta()
      m.ana.pagina.answerTrade(true)
    },
  ],
  [
    'Aceitar o pedido ao NPC',
    (m) => {
      m.ana.manda({ type: 'troca.dar', reqId: 'r1', tokenId: 't_ana', vagaId: 'v_faca', quantidade: 1, paraTokenId: 't_zulmira' })
      m.toque('Aceitar')
    },
  ],
  [
    'pegar com "Deixar"',
    (m) => {
      m.ana.pagina.takePin('chave')
      m.toque('Deixar')
    },
  ],
  ['pegar direto do chão', (m) => void m.ana.pagina.takePin('moeda')],
  ['Dar a…', (m) => void m.ana.pagina.giveItem('v_faca', 't_bruno')],
  ['Pagar a…', (m) => void m.ana.pagina.giveCoins('t_bruno', 4)],
  ['largar pela mochila', (m) => m.ana.pagina.pedirNaMochila({ type: 'mochila.largar', tokenId: 't_ana', vagaId: 'v_faca', quantidade: 1 })],
]

describe('hostBridge: a ficha recusada em cada gesto de item', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
  })

  it.each(GESTOS)('%s: recusada, ela lê por quê e nada muda; de novo com a ficha aceita, vale uma vez', async (gesto, faz) => {
    const m = await feiraNaMesa()
    const antes = m.ondeEsta()
    const doBruno = m.lido(m.bruno.pagina)

    m.recusar.proxima = true
    const naMochila = await faz(m)
    await umaVolta()
    expect(naMochila ?? m.lido(m.ana.pagina)).toBe(RECUSADA)
    expect(m.lido(m.bruno.pagina), 'o colega não lê que recebeu').toBe(doBruno)
    expect(m.ondeEsta()).toEqual(antes)
    const doMestre = useToastStore.getState().toasts.map(({ text }) => text).join(' ')
    expect(doMestre, 'o mestre não lê que foi feito').not.toMatch(/comprou|deu Faca|pagou|Ana aceitou/)
    if (gesto.includes('oferta') || gesto.includes('contraproposta')) expect(doMestre).toContain('Proponha de novo')

    m.espera()
    expect((await faz(m)) ?? null).toBeNull()
    await umaVolta()
    expect(m.lido(m.ana.pagina)).not.toBe(RECUSADA)
    expect(m.ondeEsta()).not.toEqual(antes)
    expect(m.applyItems).toHaveBeenCalledTimes(2)
  })

  it('o papel do chão: recusada, ela lê o texto e que não ficou guardado; de novo com a ficha aceita, ficou', async () => {
    useDocumentosStore.setState({ documentos: [CARTA] })
    const m = await feiraNaMesa(true)
    const ler = async (): Promise<string> => {
      m.espera()
      m.ana.pagina.lerDocumentoNoMapa('papel_1')
      await umaVolta()
      const aberto = m.ana.pagina.getState().documento
      return aberto === undefined ? 'nada aberto' : renderToString(createElement(LeituraDoDocumento, { aberto, de: null, instant: true, onClose: () => {} }))
    }
    m.recusar.proxima = true
    const recusado = await ler()
    expect(recusado).toContain('O barco sai cedo.')
    expect(recusado).toContain('Não ficou guardado: o Lobby não aceitou a sua ficha. Avise o mestre e leia de novo.')
    expect(await ler()).toContain('Guardado em Documentos')
  })
})

/** Os gestos que gastam mais do que a mochila: o tiro, o preparo e a dança. */
interface JogoComFicha {
  poe: (mapa: MapData) => MapData
  /** Até a hora do gesto, sem ele. */
  ate: (m: Feira) => Promise<void>
  gesto: (m: Feira) => boolean
  /** O que a página dela diz do gesto. */
  leu: (m: Feira) => string
  /** O que ela carrega, e o que o gesto gasta fora da mochila. */
  conta: (m: Feira) => unknown
  valeu: unknown
}

const JOGO = 'pino-jogo'
const [RECEITA] = RECEITAS
const INGREDIENTES_DELA = ITENS_DE_FABRICA.filter(({ id }) => INGREDIENTES.some((ingrediente) => ingrediente.itemId === id && RECEITA.ingredientes.includes(ingrediente.id)))
const PLACAR = { precisao: 0.95, letra: 'S', falhou: false, perfeito: 50, bom: 8, ok: 2, errou: 1, comboMax: 40, segOk: 0, segTotal: 0 } as const
const mochilaDe = (m: Feira, nome: string): string | undefined => m.ondeEsta().carregam.find((linha) => linha.startsWith(nome))
const comAAna = (mapa: MapData, muda: Partial<Token>): MapData['tokens'] => mapa.tokens.map((ficha) => (ficha.id === 't_ana' ? { ...ficha, ...muda } : ficha))

const JOGOS: ReadonlyArray<[jogo: string, JogoComFicha]> = [
  [
    'o tiro do canhão com munição',
    {
      poe: (mapa) => ({
        ...mapa,
        tokens: comAAna(mapa, { x: 140, y: 600 }),
        props: [{ id: 'canhao', src: '', x: 200, y: 600, width: 120, height: 60, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', municao: 'Faca', recarga: 20 } }],
      }),
      ate: async (m) => {
        m.ana.pagina.pegarCanhao('canhao')
        await umaVolta()
        m.espera()
      },
      gesto: (m) => m.ana.pagina.atirarDoCanhao(680, 600, 1),
      leu: (m) => {
        const recado = m.ana.pagina.getState().canhao?.aviso?.recado
        return recado === undefined || 'resultado' in recado ? '' : recadoDoCanhao(recado.porque, recado.faltaS)
      },
      conta: (m) => [mochilaDe(m, 'Ana'), m.tiros.length, m.ana.pagina.getState().canhao?.naMao?.peca],
      valeu: ['Ana:  e 50', 1, 'canhao'],
    },
  ],
  [
    'o frasco do preparo jogado',
    {
      poe: (mapa) => ({
        ...mapa,
        tokens: comAAna(mapa, { mochila: INGREDIENTES_DELA.map((item) => ({ ...itemParaDar(item, []), id: `v_${item.id}` })) }),
        pins: [{ ...buildPin(JOGO, { x: 180, y: 180 }, 'minigame'), minigame: { ...MINIGAME_ALQUIMIA_PADRAO } }],
      }),
      ate: async (m) => {
        m.ana.pagina.pedirAlquimia(JOGO)
        await umaVolta()
        m.ana.pagina.prepararAlquimia({ receita: RECEITA.id })
        await umaVolta()
        m.espera()
      },
      gesto: (m) => m.ana.pagina.fimAlquimia(RECEITA.preparo.map(() => 1)),
      leu: (m) => {
        const { recusa, frasco } = m.ana.pagina.getState().alquimia ?? {}
        return recusa === undefined || frasco !== undefined ? '' : textoDaRecusaDaAlquimia(recusa.motivo)
      },
      conta: (m) => mochilaDe(m, 'Ana'),
      valeu: `Ana: ${RECEITA.nome} e 50`,
    },
  ],
  [
    'o prêmio da dança',
    {
      poe: (mapa) => ({ ...mapa, pins: [{ ...buildPin(JOGO, { x: 180, y: 180 }, 'minigame'), minigame: { ...MINIGAME_PADRAO, notaMin: 'C', premio: { tipo: 'item', texto: 'Chave de latão' } } }] }),
      ate: async (m) => {
        m.ponte.convidarParaDanca(JOGO, [m.ana.playerId, m.bruno.playerId])
        await umaVolta()
        for (const { pagina } of [m.ana, m.bruno]) pagina.dancaPronto('expert')
        m.ponte.comecarDanca()
        await umaVolta()
        m.bruno.pagina.dancaFim(PLACAR)
      },
      gesto: (m) => m.ana.pagina.dancaFim(PLACAR),
      leu: (m) => {
        const desfecho = m.ana.pagina.getState().danca?.desfecho
        // O colega recebe o dele na primeira vez, e o dela não segura ninguém.
        expect(mochilaDe(m, 'Bruno')).toBe('Bruno: Chave de latão e 0')
        return desfecho === undefined ? '' : textoDoDesfecho(desfecho).texto
      },
      conta: (m) => mochilaDe(m, 'Ana'),
      valeu: 'Ana: Faca, Chave de latão e 50',
    },
  ],
]

describe('hostBridge: a ficha recusada no tiro, no preparo e na dança', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
  })

  it.each(JOGOS)('%s: recusado, ela lê por quê e nada se gasta; de novo com a ficha aceita, vale uma vez', async (_jogo, { poe, ate, gesto, leu, conta, valeu }) => {
    const m = await feiraNaMesa(false, poe)
    await ate(m)
    const antes = conta(m)

    m.recusar.proxima = true
    expect(gesto(m)).toBe(true)
    await umaVolta()
    expect(m.recusar.proxima, 'a ficha chegou a ser gravada').toBe(false)
    expect(leu(m)).toBe(RECUSADA)
    expect(conta(m)).toEqual(antes)

    expect(gesto(m)).toBe(true)
    await umaVolta()
    expect(leu(m)).not.toBe(RECUSADA)
    expect(conta(m)).toEqual(valeu)

    gesto(m)
    await umaVolta()
    expect(conta(m), 'uma vez só').toEqual(valeu)
  })

  it('o prêmio da dança que a ficha recusou continua de uma sessão para a outra, e entra uma vez só quando ela volta', async () => {
    const [, danca] = JOGOS[2]
    const ontem = await feiraNaMesa(false, danca.poe)
    await danca.ate(ontem)
    ontem.recusar.proxima = true
    danca.gesto(ontem)
    await umaVolta()
    const recusada = await feiraNaMesa(false, danca.poe, { mesa: ontem.guardada(), recusa: true })
    expect([recusada.recusar.proxima, mochilaDe(recusada, 'Ana')], 'a mesa tentou, e o Lobby recusou outra vez').toEqual([false, 'Ana: Faca e 50'])
    const hoje = await feiraNaMesa(false, danca.poe, { mesa: recusada.guardada(), recusa: false })
    expect(mochilaDe(hoje, 'Ana')).toBe('Ana: Faca, Chave de latão e 50')
    const amanha = await feiraNaMesa(false, danca.poe, { mesa: hoje.guardada(), recusa: false })
    expect(mochilaDe(amanha, 'Ana'), 'já entregue, nada mais entra').toBe('Ana: Faca e 50')
  })
})
