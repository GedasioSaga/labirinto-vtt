import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'
import { createEmptyMap } from '../../../lib/mapFactory'
import type { CassinoHostMessage, CassinoMaquinaMessage } from '../../../net/protocoloDoCassino'
import type { KenoHostMessage, KenoMesaMessage, MinhaCartela } from '../../../net/protocoloDoKeno'
import { CASSINO_DESISTE_MS, receberDoKeno, textoDaRecusaDoCassino, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import { createPlayerConnection, type SocketLike } from '../../../player/playerConnection'
import { BOLAS, premioDaCartela } from '../../../regras/cassino/keno/cartela'
import { DURACAO_DO_SORTEIO_MS, QUEDAS_MS } from '../../../regras/cassino/keno/ritmo'
import { sortearBolas } from '../../../regras/cassino/keno/sorteio'
import { CassinoOverlay, type AcoesDoCassino } from '../tela/CassinoOverlay'
import { andar, criarGlobo, encenar, lugarDaQueda, noGlobo, PRENDE_MS, RAIO, RITMO, sossegou } from './encenacao'

/**
 * O GLOBO E A TELA DO KENO. O globo é um gráfico do movimento, amostrado a cada 0,1 s, sem desenhar nada. A tela é o que ela conta
 * e quando: o mestre já pagou quando a primeira bola cai, e nada pode dizer isso antes da última.
 */

const QUADRO_MS = 1000 / 60

describe('o globo', () => {
  it('gira com as 80 dentro, e solta as 20 do mestre, na ordem e na hora de cada uma', () => {
    for (const semente of [1, 2, 3]) {
      const bolas = sortearBolas(criarSorteio(semente))
      const globo = criarGlobo(semente)
      expect(sossegou(globo)).toBe(true)
      const pousos: number[] = []
      let amostra = 0
      globo.alvo = RITMO.sorteando
      for (let ms = 0; ms <= DURACAO_DO_SORTEIO_MS; ms += QUADRO_MS) {
        globo.alvo = ms >= PRENDE_MS ? RITMO.ultima : RITMO.sorteando
        andar(globo, QUADRO_MS)
        encenar(globo, ms, bolas)
        globo.saidas.forEach((saida, i) => {
          if (pousos[i] === undefined && lugarDaQueda(saida, i, ms).s === 1) pousos[i] = ms
        })
        if (ms < amostra) continue
        amostra += 100
        const dentro = Array.from({ length: 80 }, (_, i) => i).filter((i) => noGlobo(globo, i))
        expect(dentro).toHaveLength(80 - globo.saidas.length)
        const fora = dentro.filter((i) => Math.hypot(globo.x[i], globo.y[i]) > 1 - RAIO + 1e-9)
        expect(fora, `${semente}: ${ms} ms`).toEqual([])
        const mexem = dentro.filter((i) => Math.hypot(globo.vx[i], globo.vy[i]) > 0.3)
        if (ms > 600 && ms < PRENDE_MS) expect(mexem.length / dentro.length, `${semente}: ${ms} ms`).toBeGreaterThan(0.25)
      }
      expect(globo.saidas.map(({ bola }) => globo.numero[bola])).toEqual(bolas)
      expect([...globo.numero].sort((a, b) => a - b)).toEqual(Array.from({ length: 80 }, (_, i) => i + 1))
      expect(pousos).toHaveLength(BOLAS)
      pousos.forEach((ms, i) => expect(Math.abs(ms - QUEDAS_MS[i]), `bola ${i + 1}`).toBeLessThanOrEqual(50))
    }
  })
})

const NUMEROS = [3, 12, 27, 41, 58, 66, 80]
/** Cinco dela, e a última é uma: só com a 20ª dá para saber quanto ganhou. */
const CAIRAM = [5, 3, 9, 12, 14, 27, 30, 41, 33, 35, 36, 44, 47, 50, 52, 61, 63, 70, 71, 58]
const VALOR = 2
const DOURADA = 3
const GANHO = premioDaCartela({ numeros: NUMEROS, valor: VALOR }, CAIRAM, DOURADA)
const CONTA = { saldo: 100, modo: 'mentira', cotacao: 10, bolsa: 0, pilha: 0, pote: 0 } as const
const PAINEL: CassinoMaquinaMessage = { type: 'cassino.maquina', sessao: 's', pinId: 'k1', tokenId: 'ana', peca: 'keno', npc: 'Painel de keno', fala: '', apostaMinima: 1, dourada: DOURADA, conta: CONTA, vez: 0, balcaoAqui: true, som: 0, festa: 0 }

const mesa = (rodada: string, minha?: MinhaCartela): KenoMesaMessage => ({ type: 'keno.mesa', sessao: 's', rodada, naMesa: 1, prontos: minha === undefined ? 0 : 1, ...(minha === undefined ? {} : { minha, faltaMs: 1_500 }) })

/** O fio da página, com o mestre na mão do teste. */
class Fio implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(): void {}
  close(): void {
    this.readyState = 3
  }
  recebe(msg: object): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))
  }
  abre(): void {
    this.readyState = 1
    this.onopen?.(new Event('open'))
    this.recebe({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
    this.recebe({ type: 'snapshot', rev: 1, map: createEmptyMap('m', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  }
}

describe('a tela dela', () => {
  let raiz: Root
  let cassino: CassinoDoJogador
  let largar: (() => void) | undefined
  const apostar = vi.fn((_cartela: { numeros: readonly number[]; valor: number }) => true)
  const viu = vi.fn()
  const soATela: AcoesDoCassino = { entrarNoCassino: () => undefined, girarNoCassino: () => false, trocarNoCassino: () => false, pilhaDoCassino: () => false, fecharCassino: () => undefined, apostarNoKeno: apostar, tirarDoKeno: () => true, viOKeno: viu }
  let acoes = soATela

  const mostrar = () => act(async () => raiz.render(<CassinoOverlay cassino={cassino} acoes={acoes} />))
  const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
  const chega = async (msg: KenoHostMessage, saldo: number) => {
    const novo = receberDoKeno(cassino, msg, performance.now())
    if (novo === undefined) throw new Error('o painel sumiu')
    cassino = { ...novo, conta: { ...CONTA, saldo } }
    await mostrar()
  }
  /** A tela ligada à conexão de verdade: é a página quem guarda, repete e esquece o que o mestre disse. */
  const naPagina = async () => {
    let fio = new Fio()
    const pagina = createPlayerConnection({ url: 'ws://host/ws', code: 'PR12AB', name: 'Ana', storage: null, createSocket: () => (fio = new Fio()) })
    largar = () => pagina.close()
    acoes = pagina
    const atualizar = async () => {
      const { cassino: agora } = pagina.getState()
      if (agora === undefined) throw new Error('o painel sumiu')
      cassino = agora
      await mostrar()
    }
    const diz = async (...msgs: (KenoHostMessage | CassinoHostMessage)[]) => {
      for (const msg of msgs) fio.recebe(msg)
      await atualizar()
    }
    fio.abre()
    await diz(PAINEL, mesa('r1'))
    return {
      diz,
      toca: async (rotulo: string) => {
        await clicar(botao(rotulo))
        await atualizar()
      },
      espera: async (ms: number) => {
        await passar(ms)
        await atualizar()
      },
      volta: () => fio.abre(),
      aberto: () => pagina.getState().cassino !== undefined,
    }
  }
  const texto = (seletor: string): string => document.querySelector(`.kn ${seletor}`)?.textContent ?? ''
  const botao = (rotulo: string) => [...document.querySelectorAll<HTMLButtonElement>('.kn button')].find((no) => no.textContent === rotulo)
  const clicar = (no: HTMLElement | null | undefined) => act(async () => no?.click())
  const marca = async ({ numeros, valor }: MinhaCartela) => {
    for (const n of numeros) await clicar(document.querySelector<HTMLElement>(`.kn-quadro [data-n="${n}"]`))
    await clicar([...document.querySelectorAll<HTMLElement>('.cas-aposta [role="radio"]')].find((no) => no.textContent === String(valor)))
  }
  const naCartela = (): MinhaCartela => ({ numeros: [...document.querySelectorAll('.kn-quadro [aria-pressed="true"]')].map((no) => Number(no.textContent)), valor: Number(texto('.cas-aposta [aria-checked="true"]')) })
  const acesos = () => [...document.querySelectorAll('.kn-quadro [data-saiu]')].map((no) => Number(no.textContent)).sort((a, b) => a - b)

  beforeEach(async () => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    // Aqui só importa o que está escrito; as bolas têm a prova de cima.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    apostar.mockClear()
    viu.mockClear()
    const caixa = document.createElement('div')
    document.body.append(caixa)
    raiz = createRoot(caixa)
    const { type: _type, conta, vez, ...convite } = PAINEL
    cassino = { sessao: 's', convite, perguntando: false, conta, vez, esperando: false, encenar: false }
    acoes = soATela
    await chega(mesa('r1'), 100)
  })

  afterEach(async () => {
    await act(async () => raiz.unmount())
    largar?.()
    largar = undefined
    document.body.replaceChildren()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('marca, confirma, e o saldo e o recado só contam o prêmio depois da última bola', async () => {
    await marca({ numeros: NUMEROS, valor: VALOR })
    await clicar(botao('Confirmar'))
    expect(apostar).toHaveBeenCalledWith({ numeros: NUMEROS, valor: VALOR })
    await chega(mesa('r1', { numeros: NUMEROS, valor: VALOR }), 100)
    expect(texto('.cas-saldo strong')).toBe('100')
    expect(botao('Tirar a cartela')).toBeDefined()

    const { acertos, premio, douradaDela } = GANHO
    expect([acertos, douradaDela]).toEqual([5, true])
    const depois = 100 - VALOR + premio
    await chega({ type: 'keno.sorteio', sessao: 's', rodada: 'r1', bolas: CAIRAM, dourada: DOURADA, passaramMs: 0, minha: { numeros: NUMEROS, valor: VALOR, acertos, premio, douradaDela: true } }, depois)
    for (let ms = 100; ms < QUEDAS_MS[BOLAS - 1]; ms += 100) {
      await passar(100)
      const jaCairam = QUEDAS_MS.filter((queda) => ms >= queda).length
      expect({ saldo: texto('.cas-saldo strong'), recado: texto('.cas-recado'), acesos: acesos() }, `${ms} ms`).toEqual({ saldo: '98', recado: '', acesos: CAIRAM.slice(0, jaCairam).sort((a, b) => a - b) })
    }
    expect(viu).not.toHaveBeenCalled()
    await passar(DURACAO_DO_SORTEIO_MS - QUEDAS_MS[BOLAS - 1] + 200)
    expect(viu).toHaveBeenCalledWith('r1')
    expect(texto('.cas-saldo strong')).toBe(String(depois))
    expect(texto('.cas-recado')).toBe(`Acertou 5 de 7: ganhou ${premio} fichas, com a dourada.`)
    expect(acesos()).toHaveLength(BOLAS)
    // Os outros ainda veem as bolas: a rodada dela acabou, e a outra só abre com todos.
    expect(texto('.cas-rodada')).toBe('Acertou 5 de 7Os outros ainda estão vendo')
    expect(botao('Repetir a cartela')?.disabled).toBe(true)
    await chega(mesa('r2'), depois)
    expect(botao('Repetir a cartela')?.disabled).toBe(false)
  })

  it('o "Confirmar" se desliga com o pedido no caminho, e o foco volta para a tela: o Esc segue fechando', async () => {
    const { toca, aberto } = await naPagina()
    await marca({ numeros: NUMEROS, valor: VALOR })
    const confirmar = botao('Confirmar')
    confirmar?.focus()
    await toca('Confirmar')
    expect(confirmar?.disabled, 'o mestre ainda não respondeu').toBe(true)
    // O navegador larga o foco do botão desligado na página, fora da tela que ouve as teclas.
    expect(document.activeElement === document.querySelector('.cassino.kn'), 'o foco voltou para a tela').toBe(true)
    await act(async () => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(aberto()).toBe(false)
  })

  it('a cartela que ela tira, ou que a pausa tira, continua marcada como estava, e não vira a da rodada passada', async () => {
    const { diz, toca } = await naPagina()
    const primeira = { numeros: NUMEROS, valor: VALOR }
    await marca(primeira)
    await toca('Confirmar')
    await diz(mesa('r1', primeira), { type: 'keno.sorteio', sessao: 's', rodada: 'r1', bolas: CAIRAM, dourada: DOURADA, passaramMs: DURACAO_DO_SORTEIO_MS, minha: { ...primeira, acertos: GANHO.acertos, premio: GANHO.premio, douradaDela: true } }, mesa('r2'))
    expect(naCartela()).toEqual(primeira)

    const segunda = { numeros: [7, 8], valor: 5 }
    await clicar(botao('Limpar'))
    await marca(segunda)
    await toca('Confirmar')
    await diz(mesa('r2', segunda))
    await toca('Tirar a cartela')
    await diz(mesa('r2'))
    expect(naCartela(), 'ela tirou').toEqual(segunda)
    expect(botao('Confirmar')?.disabled).toBe(false)

    await toca('Confirmar')
    await diz(mesa('r2', segunda), { type: 'cassino.recusado', pinId: 'k1', motivo: 'pausa' }, mesa('r3'))
    expect(naCartela(), 'a pausa tirou').toEqual(segunda)
  })

  it('toda recusa aparece, mesmo igual à de antes; e a cartela que chegou à mesa cala o aviso de que o pedido se perdeu', async () => {
    const { diz, toca, espera, volta } = await naPagina()
    const pausa = { type: 'cassino.recusado', pinId: 'k1', motivo: 'pausa' } as const
    const cartela = { numeros: [7], valor: 1 }
    await marca(cartela)
    for (const vez of [1, 2]) {
      await toca('Confirmar')
      expect(texto('.cas-recado'), `${vez}: ela já leu a de antes`).toBe('')
      await diz(pausa)
      expect(texto('.cas-recado'), `${vez}: recusada`).toBe(textoDaRecusaDoCassino(pausa))
    }
    await toca('Confirmar')
    await diz(mesa('r1', cartela))
    expect(texto('.cas-recado')).toContain('Cartela na mesa')
    await diz(pausa, mesa('r2'))
    expect(texto('.cas-recado'), 'a rodada fechou na pausa').toBe(textoDaRecusaDoCassino(pausa))

    // A cartela chegou ao mestre, e a resposta se perdeu com a conexão.
    await toca('Confirmar')
    await espera(CASSINO_DESISTE_MS)
    expect(texto('.cas-recado')).toBe(textoDaRecusaDoCassino({ motivo: 'semResposta' }))
    volta()
    await diz({ ...PAINEL, volta: true }, mesa('r2', cartela))
    expect(texto('.cas-recado'), 'ela está na mesa, e vai jogar').toBe('Cartela na mesa, valendo 1 ficha. Elas só saem quando a rodada fechar.')
  })

  it('a cartela que chegou tarde é dita uma vez: sai quando ela mexe na cartela, e quando a rodada seguinte acaba', async () => {
    const { diz, toca } = await naPagina()
    const TARDE = 'A rodada fechou antes de a sua cartela chegar. Nada foi cobrado.'
    const semEla = (rodada: string): KenoHostMessage => ({ type: 'keno.sorteio', sessao: 's', rodada, bolas: CAIRAM, dourada: DOURADA, passaramMs: DURACAO_DO_SORTEIO_MS })
    await marca({ numeros: [7], valor: 1 })
    await toca('Confirmar')
    await diz(semEla('r1'), mesa('r2'))
    expect(texto('.cas-recado')).toBe(TARDE)
    await marca({ numeros: [8], valor: 1 })
    expect(texto('.cas-recado'), 'ela já leu').toBe('')

    await toca('Confirmar')
    await diz(mesa('r3'))
    expect(texto('.cas-recado'), 'tarde outra vez').toBe(TARDE)
    await diz(semEla('r3'), mesa('r4'))
    expect(texto('.cas-recado'), 'já é outra rodada').toBe('Você assistiu a esta rodada. Marque a sua cartela para a próxima.')
  })
})
