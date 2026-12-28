import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'
import { criarPachinkoNoHost, type SaidaDoPachinko } from '../../../net/pachinkoNoHost'
import type { CassinoMaquinaMessage, CassinoMotivoDaRecusa } from '../../../net/protocoloDoCassino'
import { createPlayerConnection, type SocketLike } from '../../../player/playerConnection'
import { maquinaVazia } from '../../../regras/cassino/pachinko/maquina'
import { escolhasDoPachinko } from '../../../regras/cassino/pachinko/opcoes'
import type { Token } from '../../../types/map'
import type { ContaDoCassino } from '../../../types/mapa/cassino'
import { CassinoOverlay } from '../tela/CassinoOverlay'
import { cassinoDaPeca } from '../tipos'
import { criarPintura } from './pintura'

/**
 * A TELA DO PACHINKO ligada à conexão de verdade, com a máquina do mestre (`pachinkoNoHost`) do outro lado do fio: o que ela mostra
 * só muda quando a bola cai nesta tela, a mesa para sem o mestre, e a página que não bate com ele volta à foto dele.
 */

const SALDO = 100
const APOSTA = 2
const CONTA = { saldo: SALDO, modo: 'mentira', cotacao: 10, bolsa: 0, pilha: 0, pote: 0 } as const
const MAQUINA: CassinoMaquinaMessage = { type: 'cassino.maquina', sessao: 's', pinId: 'p', tokenId: 'ana', peca: 'pachinko', npc: 'Máquina de pachinko', fala: '', apostaMinima: APOSTA, conta: CONTA, vez: 0, balcaoAqui: true, som: 0, festa: 100, premio: { nome: 'Ficha de ouro' } }
const LUGAR = { playerId: 'ana', sessao: 's', tokenId: 'ana', mapId: 'm', pinId: 'p', propId: null, chamada: false, jogando: true, conectada: true } as const
const ANA: Token = { id: 'ana', characterId: null, name: 'ana', x: 0, y: 0, size: 1, image: null }
const QUADRO_MS = 16

class Fio implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  aoSair: (msg: Record<string, unknown>) => void = () => undefined
  send(texto: string): void {
    this.aoSair(JSON.parse(texto) as Record<string, unknown>)
  }
  close(): void {
    this.readyState = 3
  }
  recebe(msg: object): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))
  }
}

/** O canvas que só anota o que foi escrito nele: os três números se leem daí. */
function papel(escritos: string[]): CanvasRenderingContext2D {
  const degrade = { addColorStop: () => undefined }
  const alvo: Record<string, unknown> = {
    canvas: { width: 480, height: 560 }, fillText: (texto: string) => escritos.push(texto), createLinearGradient: () => degrade, createRadialGradient: () => degrade,
  }
  return new Proxy(alvo, { get: (deles, qual) => (typeof qual === 'string' && qual in deles ? deles[qual] : () => undefined), set: () => true }) as unknown as CanvasRenderingContext2D
}

describe('a tela do pachinko', () => {
  let raiz: Root
  let largar: (() => void) | undefined
  let escritos: string[]
  let fechou: string | undefined

  const naPagina = async () => {
    const fio = new Fio()
    const mandou: Record<string, unknown>[] = []
    const mestre = { mudo: false, mexer: (msg: object): object => msg, dado: criarSorteio(2812), naoLanca: null as CassinoMotivoDaRecusa | null }
    const maquina = criarPachinkoNoHost({ agora: () => performance.now(), sorteio: () => mestre.dado(), conexaoDe: () => 'tela', quemJoga: () => [LUGAR] })
    const peca = { minigame: { ...cassinoDaPeca('pachinko'), apostaMinima: APOSTA }, cassino: { contas: [{ de: 'ana', nome: 'ana', mentira: SALDO } as ContaDoCassino] }, token: ANA }
    const responde = (saidas: readonly SaidaDoPachinko[]) => saidas.forEach(({ msg }) => fio.recebe(mestre.mexer(msg)))
    fio.aoSair = (msg) => {
      mandou.push(msg)
      if (mestre.mudo || typeof msg.type !== 'string' || !msg.type.startsWith('pachinko.')) return
      maquina.acertar(LUGAR, peca)
      if (msg.type === 'pachinko.ver') maquina.ver('ana', 's')
      const saidas = msg.type === 'pachinko.andar' ? maquina.andar('ana', msg as unknown as Parameters<typeof maquina.andar>[1], mestre.naoLanca) : []
      responde([...maquina.fotosQueMudaram(), ...(typeof saidas === 'string' ? [] : saidas)])
      if (typeof saidas === 'string') fio.recebe({ type: 'cassino.recusado', pinId: 'p', motivo: saidas })
    }
    const pagina = createPlayerConnection({ url: 'ws://host/ws', code: 'PR12AB', name: 'Ana', storage: null, createSocket: () => fio })
    largar = () => pagina.close()
    let [emBatalha, perguntando] = [false, false]
    const acoes = { ...pagina, fecharCassino: (porque?: string) => void (fechou = porque ?? '') }
    const mostrar = () => {
      const { cassino } = pagina.getState()
      if (cassino !== undefined) raiz.render(<CassinoOverlay cassino={perguntando ? { ...cassino, perguntando } : cassino} acoes={acoes} emBatalha={emBatalha} />)
    }
    pagina.subscribe(mostrar)
    const passar = async (ms: number) => {
      for (let passou = 0; passou < ms; passou += QUADRO_MS) await act(async () => void (await vi.advanceTimersByTimeAsync(QUADRO_MS)))
    }
    await act(async () => {
      fio.readyState = 1
      fio.onopen?.(new Event('open'))
      fio.recebe({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
      fio.recebe({ type: 'snapshot', rev: 1, map: createEmptyMap('m', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
      fio.recebe(MAQUINA)
      maquina.acertar(LUGAR, peca)
      responde(maquina.fotosQueMudaram())
    })
    await passar(QUADRO_MS)
    return {
      mestre, mandou, passar,
      diz: (msg: object) => act(async () => fio.recebe(msg)),
      tecla: (key: string, mais: KeyboardEventInit = {}) => act(async () => void document.querySelector('.pk')?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...mais }))),
      lutar: () => act(async () => { emBatalha = true; mostrar() }),
      convidar: (sim = true) => act(async () => { perguntando = sim; mostrar() }),
      /** A conta dela no mapa do mestre muda, e a página ouve. */
      conta: (nova: Partial<ContaDoCassino>) => act(async () => {
        peca.cassino = { contas: [{ de: 'ana', nome: 'ana', ...nova }] }
        maquina.acertar(LUGAR, peca)
        responde(maquina.fotosQueMudaram())
      }),
      /** O mestre apaga a máquina do mapa no meio do jogo. */
      apagar: () => act(async () => {
        maquina.semPeca(LUGAR)
        responde(maquina.fotosQueMudaram())
        fio.recebe({ type: 'cassino.recusado', pinId: 'p', motivo: 'sumiu' })
      }),
      pedidos: () => mandou.filter(({ type }) => type === 'pachinko.andar'),
    }
  }
  const texto = (seletor: string): string => document.querySelector(`.pk ${seletor}`)?.textContent ?? ''
  const recado = (): string => texto('.cas-recado')
  /** O botão das fichas: `null` = não está na tela; `true` = em destaque. */
  const pegarFichas = (): boolean | null => [...document.querySelectorAll('.cas-mesa .cas-acao')].find((botao) => botao.textContent === 'Pegar fichas')?.classList.contains('forte') ?? null
  const saldo = (): number => Number(texto('.cas-saldo strong'))
  const bolas = (): number => Number(texto('.pk-bolas').replace(/\D/g, ''))
  /** Os três números do último quadro. */
  const numeros = (): string => escritos.filter((escrito) => /^[1-9?]$/.test(escrito)).slice(-3).join('')

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    ;[escritos, fechou] = [[], undefined]
    // `getContext` devolve um tipo para cada nome, e o espião só conhece o último: aqui todo canvas é o de papel.
    vi.spyOn(HTMLCanvasElement.prototype as unknown as { getContext: () => CanvasRenderingContext2D }, 'getContext').mockImplementation(() => papel(escritos))
    vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockReturnValue(480)
    // O jsdom não anima.
    Reflect.set(Element.prototype, 'animate', () => ({ cancel: () => undefined }))
    window.localStorage.clear()
    const caixa = document.createElement('div')
    document.body.append(caixa)
    raiz = createRoot(caixa)
  })

  afterEach(async () => {
    await act(async () => raiz.unmount())
    largar?.()
    largar = undefined
    document.body.replaceChildren()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    Reflect.deleteProperty(Element.prototype, 'animate')
  })

  it('espaço lança e para, as setas mudam a força; o saldo e os três números só mudam quando a bola cai nesta tela', async () => {
    const m = await naPagina()
    expect([saldo(), bolas()]).toEqual([SALDO, (SALDO * 5) / APOSTA])
    const parada = numeros()
    m.mestre.dado = () => 0
    await m.tecla('ArrowRight')
    await m.tecla('ArrowRight', { shiftKey: true })
    expect(texto('.pk-manopla text')).toBe('56')
    await m.tecla(' ')
    await m.passar(100)
    expect(m.pedidos()[0]).toMatchObject({ n: 1, forca: 56, valor: APOSTA })
    expect([saldo(), bolas()], 'a primeira bola saiu').toEqual([SALDO - 1, 249])
    await m.diz({ type: 'pachinko.pago', sessao: 's', conta: { ...CONTA, saldo: 9_999 } })
    expect(saldo(), 'a conta que o mestre já fez não aparece antes da bola').toBe(SALDO - 1)
    expect(document.querySelector('.cas-aposta button')?.hasAttribute('disabled'), 'a aposta trava com bola na mesa').toBe(true)

    const vistos = new Set<string>()
    for (let i = 0; i < 400 && !numeros().startsWith('77'); i++) {
      await m.passar(100)
      vistos.add(numeros())
    }
    await m.passar(1_000)
    expect(numeros(), 'dois iguais, e o terceiro ainda gira').toBe('77?')
    expect([...vistos].filter((visto) => visto.includes('?')), 'nenhum número antes de parar').toEqual(expect.arrayContaining(['???', '7??']))
    expect(document.querySelector('.cas-placa'), 'a tela ainda não festeja').toBeNull()
    // O mapa do mestre pode gravar o prêmio antes de o terceiro número parar aqui.
    await m.diz({ type: 'pachinko.pago', sessao: 's', conta: CONTA, levouOPremio: true })
    m.mestre.dado = criarSorteio(5)
    await m.passar(3_600)
    expect([texto('.pk-agora strong'), document.querySelector('.cas-placa strong')?.textContent]).toEqual(['Hora da festa!', 'Hora da festa!'])
    expect(document.querySelector('.cas-placa__valor'), 'sem valor na abertura').toBeNull()
    expect(texto('.pk-agora span')).toBe('abertura 1 de 6')
    // A festa acaba com giros esperando: o próximo começa no mesmo instante, e a placa do que ela rendeu fica assim mesmo.
    for (let i = 0; i < 1_500 && texto('.pk-agora strong') === 'Hora da festa!'; i++) await m.passar(100)
    await m.passar(300)
    expect(texto('.pk-agora strong')).toBe('Os números giram')
    expect([document.querySelector('.cas-placa strong')?.textContent, document.querySelector('.cas-placa__valor')?.textContent]).toEqual(['A festa rendeu', expect.stringMatching(/^\+[1-9]\d+$/)])
    expect(document.querySelector('.cas-placa__fichas')?.textContent).toBe('fichas e Ficha de ouro na mochila')

    await m.tecla(' ')
    await m.passar(600)
    const pedidos = m.pedidos().length
    await m.passar(1_800)
    expect(m.pedidos().slice(pedidos).every(({ forca }) => forca === null), 'parou de lançar, e o que está na mesa continua').toBe(true)

    escritos.length = 0
    await m.convidar()
    expect([numeros(), document.querySelector('.cas-convite') !== null], 'no convite a máquina já aparece inteira').toEqual([parada, true])
  })

  it('sem resposta a mesa para e diz por quê; com um trecho mexido no caminho ela pede a foto e volta à conta do mestre; apagada, não pede mais nada', async () => {
    const m = await naPagina()
    await m.tecla(' ')
    await m.passar(2_000)
    m.mestre.mudo = true
    await m.passar(1_200)
    const parada = [saldo(), bolas()]
    expect(texto('.cas-recado')).toBe('')
    await m.passar(1_500)
    expect(texto('.cas-recado')).toBe('Esperando o mestre.')
    expect([saldo(), bolas()], 'sem o mestre nada anda').toEqual(parada)
    m.mestre.mudo = false
    await m.passar(1_200)
    expect(texto('.cas-recado')).toBe('')
    expect(bolas()).toBeLessThan(parada[1])

    m.mestre.mexer = (msg) => ('quintos' in msg ? { ...msg, quintos: 1_000_000 } : msg)
    await m.passar(1_300)
    m.mestre.mexer = (msg) => msg
    expect(m.mandou.some(({ type }) => type === 'pachinko.ver'), 'a conta não bate: pede a foto').toBe(true)
    await m.passar(1_500)
    expect(saldo(), 'voltou à conta do mestre').toBeLessThanOrEqual(SALDO)

    const prender = (): Element | null => document.querySelector('.pk-prender')
    expect(prender()?.textContent, 'ainda lançava').toBe('Soltar a manopla')
    await m.apagar()
    await m.passar(QUADRO_MS)
    expect([recado(), prender()?.hasAttribute('disabled'), prender()?.classList.contains('forte')]).toEqual(['O mestre tirou esta peça do mapa. Suas fichas estão guardadas: pode sair.', true, false])
    const pedidos = m.pedidos().length
    await m.tecla(' ')
    await m.passar(3_000)
    expect(m.pedidos(), 'nem com a barra de espaço').toHaveLength(pedidos)
  })

  it('a recusa solta a manopla e diz o que houve; a batalha para de lançar e tira a máquina da frente, com a frase do que ficou caindo', async () => {
    const m = await naPagina()
    await m.tecla(' ')
    await m.passar(1_500)
    expect(texto('.pk-prender')).toBe('Soltar a manopla')
    await m.diz({ type: 'cassino.recusado', pinId: 'p', motivo: 'longe' })
    expect([texto('.pk-prender'), texto('.cas-recado')]).toEqual(['Prender a manopla', 'Chegue mais perto para jogar. Nada foi gasto.'])
    await m.passar(700)
    const lancadas = m.pedidos().filter(({ forca }) => forca !== null).length
    await m.passar(1_000)
    expect(m.pedidos().filter(({ forca }) => forca !== null), 'as bolas no ar continuam, e nenhuma nova sai').toHaveLength(lancadas)

    await m.tecla(' ')
    await m.passar(1_200)
    expect(texto('.cas-recado'), 'voltou a lançar: a recusa saiu').toBe('')
    await m.lutar()
    const naBatalha = m.pedidos().filter(({ forca }) => forca !== null).length
    await m.passar(1_300)
    expect([m.pedidos().filter(({ forca }) => forca !== null).length, fechou]).toEqual([naBatalha, undefined])
    await m.passar(200)
    expect(fechou).toBe('A batalha começou, e você saiu do pachinko. As bolas que ainda caíam valem do mesmo jeito.')
  })

  it('a festa guardada espera por ela: no convite, sem fichas para uma bola e na pausa; e "acabaram" só se diz quando nem a menor aposta dá', async () => {
    const m = await naPagina()
    await m.conta({ mentira: 3 })
    for (const _ of [1, 2, 3]) await m.tecla('+')
    await m.passar(QUADRO_MS)
    expect([recado(), pegarFichas(), bolas()], 'ainda dá na aposta menor').toEqual(['Faltam fichas para esta aposta. Baixe a aposta.', false, 0])
    await m.conta({ mentira: 0 })
    await m.passar(QUADRO_MS)
    expect([recado(), pegarFichas()]).toEqual(['Suas fichas acabaram.', true])

    // Começou com 12 aberturas, e o mestre baixou o número da máquina para 6 no meio.
    const festa = { tipo: 'grande', aberturas: 9, entraram: 0, valor: APOSTA * 10, de: 12, ganhou: 85 } as const
    await m.convidar()
    await m.conta({ mentira: SALDO, pachinko: { mentira: { festa } } })
    await m.passar(3_000)
    expect(m.pedidos(), 'o convite ainda está na tela').toEqual([])

    await m.conta({ mentira: 3, pachinko: { mentira: { festa } } })
    await m.convidar(false)
    await m.passar(25_000)
    expect([numeros(), texto('.pk-agora p')], 'os três que abriram a festa, e o que ela já pagou').toEqual(['777', '0 de 6 bolas no portão. Já rendeu 17 fichas.'])
    expect([m.pedidos().length, texto('.pk-agora span'), recado(), pegarFichas()], 'o tempo de uma abertura inteira').toEqual([0, 'abertura 4 de 12', 'Faltam fichas para mais uma bola. Pegue fichas: a festa espera por você.', true])

    await m.conta({ mentira: SALDO, pachinko: { mentira: { festa } } })
    m.mestre.naoLanca = 'pausa'
    await m.passar(5_000)
    expect([m.pedidos().length, recado()], 'pergunta uma vez, e espera').toEqual([1, 'O mestre pausou a cena. Espere ele retomar. Nada foi gasto. A festa espera por você.'])
    m.mestre.naoLanca = null
    await m.tecla(' ')
    await m.passar(3_000)
    expect([texto('.pk-agora span'), recado(), saldo() < SALDO]).toEqual(['abertura 4 de 12', 'Acerte o portão aberto, embaixo da mesa.', true])
  })

  it('o prego que acende e o clarão da boca têm a força da faísca, e somem com as animações reduzidas', () => {
    const estado = maquinaVazia(escolhasDoPachinko(), 1, 100)
    /** Quantas formas o quadro pinta depois da batida e da bola que caiu na boca. */
    const formas = (faisca: number, calmo: boolean, houve = true): number => {
      let cheias = 0
      const c = new Proxy(papel([]), { get: (deles, qual) => (qual === 'fill' ? () => void cheias++ : Reflect.get(deles, qual) as unknown) })
      const pintura = criarPintura()
      const efeitos = { rastro: 100, faisca, tique: 100, suspense: 100 }
      if (houve) {
        pintura.aconteceu({ tipo: 'bateu', onde: 'prego', forca: 100, x: 78, y: 92, prego: 0 }, 1_000, efeitos, 1)
        pintura.aconteceu({ tipo: 'entrou', boca: 'meio', ganhou: 3 }, 1_000, efeitos, 1)
      }
      pintura.desenhar({ c, k: 1, agora: 1_010, estado, numeros: { parados: [3, 7, 5], passo: null }, efeitos, calmo })
      return cheias
    }
    const parada = formas(100, false, false)
    expect([formas(100, false), formas(0, false), formas(100, true)]).toEqual([parada + 2, parada, parada])
  })
})
