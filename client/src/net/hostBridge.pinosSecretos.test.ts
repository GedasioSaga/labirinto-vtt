import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { automacaoNoApp } from '../doApp/automacaoNoApp'
import { ficha, sala } from '../lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../lib/mapFactory'
import { pessoasDasFichas } from '../components/pinos/pessoas'
import { FAZERES, listaDaFrase, type Fazer } from '../regras/pinos/frases'
import { moldeDaIntencao, pinoDoMolde } from '../regras/pinos/molde'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Pin } from '../types/map'
import type { FraseDoPino, QuandoDoPino, RegraDoPino } from '../types/mapa/pinosDeIntencao'
import { createHostBridge } from './hostBridge'
import type { HostWorld } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

/**
 * O PINO NOVO GUARDA SEGREDO (31/12/2026). Duas mesas iguais para as jogadoras: uma só com os pinos que elas podem ver, a outra com um pino de cada
 * situação que o mestre esconde. Cada tela (duas jogadoras e a TV) tem de receber as MESMAS mensagens, na mesma ordem, nas duas mesas: ao entrar,
 * andar, tocar e anotar. Depois uma delas acha o pino escondido, e só a tela dela muda; recarregar a página mantém o achado e o lido.
 */
const SALA = { code: 'P1N0S0', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
/** O que só o mestre escreve. Se um pedaço disto sair numa mensagem, vazou. */
const SO_DO_MESTRE = 'SEGREDO-DO-MESTRE'
const [FORMATO_DA_TV, ANA, BIA] = ['c-tv', 'c-ana', 'c-bia']

const pino = (id: string, x: number, y: number, regra: RegraDoPino = {}, resto: Partial<Pin> = {}): Pin => {
  const molde = pinoDoMolde(moldeDaIntencao('algo'), id, { x, y })
  return { ...molde, nome: `Nome de ${id}`, description: `Texto de ${id}`, regra: { ...molde.regra, lembrete: SO_DO_MESTRE, ...regra }, ...resto }
}

/** À vista das duas: um comum, o trancado por item, o que só mostra o nome depois de aberto e um que nenhuma delas abre. */
const VISTOS: Pin[] = [
  pino('placa', 200, 200),
  pino('cofre', 300, 200, { pedeItem: SO_DO_MESTRE }, { description: SO_DO_MESTRE }),
  pino('mudo', 250, 150, {}, { nome: SO_DO_MESTRE, description: 'Uma carta', estilo: { intencao: 'emboscada', forma: 'papel', material: 'madeira', icone: 'carta', semNome: true } }),
  pino('fechado', 220, 180),
]
/** Na mesa das iscas, o que ninguém abriu e o trancado são lojas: até abrir, isso é segredo do mestre. */
const VISTOS_COM_LOJA = VISTOS.map((pin): Pin => (pin.id === 'fechado' || pin.id === 'cofre' ? { ...pin, loja: [{ id: 'm', nome: SO_DO_MESTRE, preco: '10' }], vitrine: {} } : pin))
/** Um de cada jeito de esconder, quase todos ao lado delas. */
const ISCAS: Pin[] = [
  pino('so-meu', 210, 260, {}, { secret: true }),
  pino('escondido', 600, 200, { escondido: { casas: 2 } }),
  pino('armadilha', 700, 300, { escondido: { casas: 0 } }),
  pino('de-outra', 230, 260, { soPara: ['ninguem'] }),
  pino('pede-pericia', 260, 260, { pedeTer: 'Arrombar' }),
  pino('gasto', 280, 260, { depois: 'some' }, { mesa: { usado: true } }),
  pino('camada-fechada', 310, 260, { grupo: 'segredos' }),
  pino('oculto', 330, 260, {}, { hidden: true }),
  pino('na-zona', 850, 100),
  pino('na-sala-secreta', 1100, 100),
  pino('sob-o-telhado', 1300, 100),
  pino('noutro-piso', 240, 240, {}, { piso: 1 }),
]

function mesa(comIscas: boolean): MapData {
  const quadro = (x0: number, x1: number) => [{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: 200 }, { x: x0, y: 200 }]
  const daCasa = sala('casa', 1200, 1400)
  const map: MapData = {
    ...createEmptyMap('m-pinos', 'Praça', 40, 20, 50),
    tokens: [ficha('ana', 150, 200), ficha('bia', 150, 300)],
    regions: [{ ...sala('cofre-secreto', 1000, 1200), secret: true }, { ...daCasa, room: daCasa.room === undefined ? undefined : { ...daCasa.room, roof: true } }],
    concealZones: [{ id: 'zona', name: SO_DO_MESTRE, points: quadro(800, 900), revealed: false }],
    pins: comIscas ? [ISCAS[0], ISCAS[1], ...VISTOS_COM_LOJA, ...ISCAS.slice(2)] : VISTOS,
    trilhasDePinos: [{ id: 't', nome: 'O rastro', cor: '#b3542e', mostrar: 'fio', passos: [{ pinId: 'placa', n: 1 }, ...(comIscas ? ISCAS.map(({ id }, i) => ({ pinId: id, n: i + 2 })) : [])] }],
  }
  return comIscas ? { ...map, pinosDoMapa: { grupos: { segredos: { semEles: true } } } } : map
}

type Mensagem = { type: string; [campo: string]: unknown }

async function abrirMesa(comIscas: boolean, mapa: MapData = mesa(comIscas)) {
  let sorteio = 0
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => `00000000-0000-4000-8000-${String((sorteio += 1)).padStart(12, '0')}`)
  vi.setSystemTime(new Date('2026-12-31T12:00:00Z'))
  useMapStore.getState().loadMap(mapa)
  const recebidas = new Map<string, Mensagem[]>()
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_start_room') return SALA
    if (cmd === 'net_send') {
      const { clientId, msg }: { clientId: string; msg: Mensagem } = JSON.parse(JSON.stringify(args))
      recebidas.set(clientId, [...(recebidas.get(clientId) ?? []), msg])
    }
    return undefined
  })
  const listen = vi.fn(async (nome: string, handler: (event: { payload: unknown }) => void) => {
    ouvintes.set(nome, handler)
    return () => undefined
  })
  const mundo = (): HostWorld => ({ open: { sceneId: 'c1', name: 'Praça', map: useMapStore.getState().map }, background: [] })
  const bridge = createHostBridge({ invoke, listen, getMap: () => useMapStore.getState().map, getWorld: mundo, redeDosSons: false, ...hostPlayerChanges, ...automacaoNoApp })
  await bridge.start()
  const passar = async (ms = 300) => {
    await vi.advanceTimersByTimeAsync(ms)
  }
  const manda = async (clientId: string, msg: unknown) => {
    ouvintes.get('net:message')?.({ payload: { clientId, msg } })
    await passar()
  }
  const entrar = async (clientId: string, name: string, tokenId: string) => {
    await manda(clientId, { type: 'join', code: SALA.code, name })
    const jogadora = bridge.players().find((p) => p.name === name)
    if (jogadora === undefined) throw new Error(`${name} deveria ter entrado`)
    bridge.assignToken(jogadora.playerId, tokenId)
    await passar()
  }
  const levar = async (tokenId: string, x: number, y: number) => {
    useMapStore.setState(({ map }) => ({ map: { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) } }))
    bridge.notifyMapChanged()
    await passar()
  }
  return {
    bridge, manda, entrar, levar,
    de: (clientId: string): Mensagem[] => recebidas.get(clientId) ?? [],
    /** O que saiu para esta tela desde a última vez. */
    colher: (clientId: string): Mensagem[] => {
      const lista = recebidas.get(clientId) ?? []
      recebidas.set(clientId, [])
      return lista
    },
  }
}

type Mesa = Awaited<ReturnType<typeof abrirMesa>>

async function jogarAteAnotar(mesaDeAgora: Mesa): Promise<void> {
  await mesaDeAgora.manda(FORMATO_DA_TV, { type: 'join', code: SALA.code, name: 'TV', role: 'table' })
  await mesaDeAgora.entrar(ANA, 'Ana', 'ana')
  await mesaDeAgora.entrar(BIA, 'Bia', 'bia')
  await mesaDeAgora.levar('ana', 200, 250)
  await mesaDeAgora.manda(ANA, { type: 'pino.tocar', pinId: 'placa' })
  await mesaDeAgora.manda(ANA, { type: 'pino.notar', pinId: 'placa', nota: 'Voltar com a chave' })
  await mesaDeAgora.manda(ANA, { type: 'pino.tocar', pinId: 'cofre' })
  // Pedir para entrar numa loja que ela ainda não sabe que existe: a resposta é a de um pino que não é loja.
  for (const pinId of ['fechado', 'cofre']) await mesaDeAgora.manda(ANA, { type: 'loja.entrar', pinId })
  // A página antiga conta o toque como "li a pista".
  await mesaDeAgora.manda(BIA, { type: 'clue.read', pinId: 'mudo' })
  // Um pedido sobre um pino que ela não tem morre calado: a resposta diria que ele existe.
  await mesaDeAgora.manda(BIA, { type: 'pino.tocar', pinId: 'escondido' })
  await mesaDeAgora.levar('bia', 250, 320)
}

describe('os pinos novos e o segredo do mestre', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAdventureStore.getState().reset()
    useToastStore.setState({ toasts: [] })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('com ou sem pinos escondidos, cada tela recebe as mesmas mensagens; quem acha é só quem achou', async () => {
    const semNada = await abrirMesa(false)
    await jogarAteAnotar(semNada)
    const esperado = { tv: semNada.colher(FORMATO_DA_TV), ana: semNada.colher(ANA), bia: semNada.colher(BIA) }
    await semNada.bridge.stop()

    const comIscas = await abrirMesa(true)
    await jogarAteAnotar(comIscas)
    const recebido = { tv: comIscas.colher(FORMATO_DA_TV), ana: comIscas.colher(ANA), bia: comIscas.colher(BIA) }

    // As telas chegaram com os pinos: sem isto, duas listas vazias passariam por iguais.
    expect(JSON.stringify(esperado.ana)).toContain('Texto de placa')
    expect(JSON.stringify(esperado.ana)).toContain('Voltar com a chave')
    expect(esperado.ana.filter(({ type }) => type === 'pino.acontece')).toEqual([
      { type: 'pino.acontece', pinId: 'placa', mostrar: 'cartao' },
      { type: 'pino.acontece', pinId: 'cofre', trancado: 'item' },
    ])
    expect(recebido.tv).toEqual(esperado.tv)
    expect(recebido.ana).toEqual(esperado.ana)
    expect(recebido.bia).toEqual(esperado.bia)

    const tudo = JSON.stringify([recebido.tv, recebido.ana])
    expect(tudo, 'o lembrete, o item pedido e o texto do trancado são do mestre').not.toContain(SO_DO_MESTRE)
    expect(tudo, 'a intenção também').not.toContain('emboscada')
    expect(JSON.stringify(recebido.bia), 'a nota é só dela, e o texto só vai a quem abriu').not.toMatch(/Voltar com a chave|Texto de placa/)

    // ANA CHEGA PERTO do escondido: só ela o acha.
    await comIscas.levar('ana', 560, 200)
    const daAna = comIscas.colher(ANA)
    expect(daAna.filter(({ type }) => type === 'pino.acontece')).toEqual([{ type: 'pino.acontece', pinId: 'escondido', achou: true }])
    expect(JSON.stringify(daAna)).toContain('Nome de escondido')
    expect(JSON.stringify([comIscas.colher(BIA), comIscas.colher(FORMATO_DA_TV)])).not.toContain('escondido')

    // A PÁGINA RECARREGADA: o achado e o lido continuam dela.
    const boasVindas = recebido.ana.find(({ type }) => type === 'welcome')
    await comIscas.manda('c-ana-2', { type: 'join', code: SALA.code, name: 'Ana', resume: boasVindas?.resumeToken })
    const deVolta = JSON.stringify(comIscas.colher('c-ana-2'))
    expect(deVolta).toContain('Nome de escondido')
    expect(deVolta).toContain('Texto de placa')
    expect(deVolta).toContain('Voltar com a chave')
    expect(deVolta).not.toContain('Texto de escondido')
    await comIscas.bridge.stop()
  }, 60_000)

  it('nenhuma porta do cartão passa por cima do que ainda é segredo, e o que ela pode ler chega inteiro', async () => {
    const frase = (id: string, quando: QuandoDoPino, fazeres: Fazer[], resto: Partial<FraseDoPino> = {}): FraseDoPino => ({ id, ligada: true, quando, lista: listaDaFrase(fazeres.map((um) => ({ ...FAZERES[um].novo }))), ...resto })
    const [aoTocar, umMinuto]: [QuandoDoPino, QuandoDoPino] = [{ tipo: 'clicar' }, { tipo: 'minutos', minutos: 1 }]
    const vazio = mesa(false)
    const fichas = [{ ...ficha('ana', 150, 200), characterId: 'personagem-da-ana' }, { ...ficha('bia', 150, 300), characterId: 'personagem-da-bia' }, { ...ficha('guarda', 400, 400), characterId: 'personagem-do-guarda' }]
    const pessoas = pessoasDasFichas(fichas, [{ id: 'personagem-da-ana', nome: 'Ana', tipo: 'jogador' }, { id: 'personagem-da-bia', nome: 'Bia', tipo: 'jogador' }, { id: 'personagem-do-guarda', nome: 'Guarda', tipo: 'npc' }], new Set())
    expect(pessoas.map(({ nome }) => nome)).toEqual(['Ana', 'Bia'])
    const segredo = { nome: SO_DO_MESTRE, description: SO_DO_MESTRE }
    const deAgora = await abrirMesa(false, {
      ...vazio,
      tokens: fichas,
      pins: [
        // O "!" que espera o mestre ler; o "Só eu" e o da camada fechada, com o relógio correndo; o do verbete que ela não conhece.
        pino('calado', 200, 200, { frases: [frase('a', aoTocar, ['cartao', 'diario']), frase('b', umMinuto, ['cartao', 'diario'], { paraTodos: true })] }, { ...segredo, quando: 'mandar' }),
        pino('so-meu', 210, 260, { frases: [frase('a', umMinuto, ['cartao', 'diario', 'som'])] }, { ...segredo, secret: true }),
        pino('camada', 220, 260, { grupo: 'segredos', frases: [frase('a', umMinuto, ['cartao'])] }, segredo),
        pino('do-verbete', 230, 200, { frases: [frase('a', aoTocar, ['cartao', 'diario']), frase('b', umMinuto, ['diario'])] }, { description: SO_DO_MESTRE, fonte: { verbeteId: 'v1', formaId: 'f1', secaoId: 's1', verbete: SO_DO_MESTRE, secao: SO_DO_MESTRE } }),
        // O que ela pode: o de alguns, escolhido pela tela do mestre; o que some depois de lido; a frase que só toca um som.
        pino('da-ana', 240, 200, { soPara: pessoas.slice(0, 1).map(({ ficha: id }) => id) }),
        pino('some', 250, 200, { depois: 'some', frases: [frase('a', aoTocar, ['som'], { lista: listaDaFrase([{ ...FAZERES.som.novo }], true) })] }, { colecao: { nome: 'Mapa rasgado', parte: 1, total: 2 } }),
        pino('do-relogio', 270, 200, { frases: [frase('a', umMinuto, ['som'], { paraTodos: true })] }),
        pino('da-zona', 260, 200, { frases: [frase('a', { tipo: 'entrar', area: 'zona' }, ['aviso', 'cartao'])] }),
      ],
      pinosDoMapa: { grupos: { segredos: { semEles: true } } },
    })
    await deAgora.entrar(ANA, 'Ana', 'ana')
    await deAgora.entrar(BIA, 'Bia', 'bia')
    expect(JSON.stringify(deAgora.colher(ANA))).toContain('"id":"da-ana"')
    expect(JSON.stringify(deAgora.colher(BIA))).not.toContain('da-ana')
    const acontece = (de: Mensagem[]) => de.filter(({ type }) => type === 'pino.acontece')

    await deAgora.manda(ANA, { type: 'pino.tocar', pinId: 'calado' })
    expect(acontece(deAgora.de(ANA))).toEqual([{ type: 'pino.acontece', pinId: 'calado', nada: true }])
    for (const pinId of ['calado', 'do-verbete']) {
      await deAgora.manda(ANA, { type: 'pino.tocar', pinId })
      await deAgora.manda(ANA, { type: 'pino.guardar', pinId })
    }
    const mandou = [deAgora.bridge.mandarNoPino('calado', 'a'), deAgora.bridge.mandarNoPino('so-meu', 'x')]
    expect(mandou).toEqual(['feito', 'falta'])
    // Passa o minuto, com as duas na mesa: a hora de todas as frases de tempo.
    for (let segundos = 0; segundos < 66; segundos += 3) {
      for (const cliente of [ANA, BIA]) await deAgora.manda(cliente, { type: 'ping' })
      await vi.advanceTimersByTimeAsync(3_000)
    }
    deAgora.bridge.notifyMapChanged()
    await vi.advanceTimersByTimeAsync(300)
    const tudo = [...deAgora.colher(ANA), ...deAgora.colher(BIA)]
    expect(JSON.stringify(tudo)).not.toContain(SO_DO_MESTRE)
    const falaram = acontece(tudo).map(({ pinId }) => pinId)
    expect(falaram, 'o relógio falou com as duas').toEqual(expect.arrayContaining(['do-relogio', 'do-relogio']))
    expect(falaram, 'o que é só dele não toca nem som').not.toContain('so-meu')
    expect(falaram, 'nem o da camada fechada').not.toContain('camada')

    // O pino que some leva o cartão inteiro, e a peça da coleção entra no caderno dela.
    await deAgora.manda(ANA, { type: 'pino.tocar', pinId: 'some' })
    const doSome = deAgora.colher(ANA)
    expect(acontece(doSome)[0]).toMatchObject({ pinId: 'some', mostrar: 'cartao', cartao: { nome: 'Nome de some', description: 'Texto de some' } })
    expect(doSome.map(({ type }) => type)).toEqual(expect.arrayContaining(['clue.added', 'colecoes']))
    // Entrar na zona oculta também é entrar numa área.
    await deAgora.levar('ana', 850, 100)
    expect(acontece(deAgora.colher(ANA))).toEqual([expect.objectContaining({ pinId: 'da-zona', mostrar: 'cartao' })])
    await deAgora.bridge.stop()
  }, 60_000)
})
