import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import type { BingoMesaMessage, FotoDoBingo, GritoNaTela } from '../../../net/protocoloDoBingo'
import type { CassinoMaquinaMessage } from '../../../net/protocoloDoCassino'
import { createPlayerConnection, type SocketLike } from '../../../player/playerConnection'
import type { CartelaDoBingo } from '../../../regras/cassino/bingo/cartela'
import { vaoMs, vooMs } from '../../../regras/cassino/bingo/ritmo'
import { duracaoDaFesta } from '../../../regras/cassino/festa'
import { CassinoOverlay, type MestreNaPeca } from '../tela/CassinoOverlay'

/**
 * A TELA DO BINGO ligada à conexão de verdade, com o mestre na mão do teste: o que ela conta e quando, o que o dedo marca, e o
 * que cada grito dá. A casa nunca aponta o número que passou sem marca.
 */

const CONTA = { saldo: 100, modo: 'mentira', cotacao: 10, bolsa: 0, pilha: 0, pote: 0 } as const
const GLOBO: CassinoMaquinaMessage = { type: 'cassino.maquina', sessao: 's', pinId: 'b1', tokenId: 'ana', peca: 'bingo', npc: 'Globo de bingo', fala: '', apostaMinima: 2, conta: CONTA, vez: 0, balcaoAqui: true, som: 0, festa: 0 }
/** Por coluna, como o mestre manda; a primeira fileira da primeira é 1, 16, 31, 46 e 61. O 1 está nas duas. */
const CARTELAS: readonly CartelaDoBingo[] = [
  [1, 2, 3, 4, 5, 16, 17, 18, 19, 20, 31, 32, 0, 34, 35, 46, 47, 48, 49, 50, 61, 62, 63, 64, 65],
  [1, 7, 8, 9, 10, 21, 22, 23, 24, 25, 36, 37, 0, 39, 40, 51, 52, 53, 54, 55, 66, 67, 68, 69, 70],
]
const VOO_MS = vooMs(vaoMs('linha', 1, 'normal'))

const foto = (mais: Partial<FotoDoBingo> = {}, horas: Pick<BingoMesaMessage, 'desdeMs' | 'faltaMs' | 'conta'> = { desdeMs: 0 }): BingoMesaMessage => ({
  type: 'bingo.mesa', sessao: 's', ...horas,
  mesa: { rodada: 'r1', fase: 'cantando', naMesa: 2, prontos: 2, preco: 2, vale: { linha: 9, bingo: 27 }, premio: 'linha', sairam: [], ganhou: {}, ...mais },
})
const comigo = { minhas: CARTELAS, sorte: 1, meu: { custo: 4 } }

class Fio implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  saiu: Record<string, unknown>[] = []
  send(texto: string): void {
    this.saiu.push(JSON.parse(texto) as Record<string, unknown>)
  }
  close(): void {
    this.readyState = 3
  }
  recebe(msg: object): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))
  }
}

describe('a tela do bingo', () => {
  let raiz: Root
  let largar: (() => void) | undefined
  /** Quem joga é o mestre: só o caso dele o preenche. */
  let mestre: MestreNaPeca | undefined
  const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

  const naPagina = async (...comeco: object[]) => {
    let fio = new Fio()
    const pagina = createPlayerConnection({ url: 'ws://host/ws', code: 'PR12AB', name: 'Ana', storage: null, createSocket: () => (fio = new Fio()) })
    largar?.()
    largar = () => pagina.close()
    const atualizar = () => {
      const { cassino } = pagina.getState()
      if (cassino === undefined) throw new Error('o globo sumiu')
      return act(async () => raiz.render(<CassinoOverlay cassino={cassino} acoes={pagina} mestre={mestre} />))
    }
    const diz = async (...msgs: object[]) => {
      for (const msg of msgs) fio.recebe(msg)
      await atualizar()
    }
    fio.readyState = 1
    fio.onopen?.(new Event('open'))
    fio.recebe({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
    fio.recebe({ type: 'snapshot', rev: 1, map: createEmptyMap('m', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
    await diz(...comeco)
    const mandou = (tipo: string) => fio.saiu.filter(({ type }) => type === tipo)
    return { diz, mandou, atualizar, clica: async (no: HTMLElement | null | undefined) => { await act(async () => no?.click()); await atualizar() } }
  }
  const texto = (seletor: string): string => document.querySelector(`.bg ${seletor}`)?.textContent ?? ''
  const botao = (rotulo: string) => [...document.querySelectorAll<HTMLButtonElement>('.bg button')].find((no) => no.textContent === rotulo)
  const casa = (cartela: number, numero: number) => document.querySelectorAll('.bg-cartela')[cartela].querySelector<HTMLElement>(`[data-n="${numero}"]`)
  const marcadas = () => [...document.querySelectorAll('.bg-cartela')].map((no) => [...no.querySelectorAll('[aria-pressed="true"]')].map((n) => Number(n.textContent)).sort((a, b) => a - b))
  const acesos = () => [...document.querySelectorAll('.bg-quadro [data-saiu]')].map((no) => Number(no.textContent))

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    window.localStorage.clear()
    const caixa = document.createElement('div')
    document.body.append(caixa)
    raiz = createRoot(caixa)
  })

  afterEach(async () => {
    await act(async () => raiz.unmount())
    largar?.()
    largar = undefined
    mestre = undefined
    Reflect.deleteProperty(Element.prototype, 'animate')
    document.body.replaceChildren()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('quem aceita o convite avisa o mestre na hora; a bola só vale quando chega à frente; o dedo marca nas duas cartelas, saída ou não', async () => {
    const { diz, mandou, clica } = await naPagina({ ...GLOBO, convite: true }, foto({ fase: 'aberta' }, {}))
    await clica(botao('Jogar'))
    expect(mandou('cassino.voltar')).toHaveLength(1)

    await clica(document.querySelectorAll<HTMLElement>('.bg-venda [role="radio"]')[1])
    expect(mandou('bingo.cartelas')).toMatchObject([{ rodada: 'r1', quantas: 2, preco: 2 }])
    const { sorte } = mandou('bingo.cartelas')[0]
    await diz(foto({ fase: 'aberta', minhas: CARTELAS, sorte: Number(sorte) }, { faltaMs: 5_000 }))
    expect(texto('.bg-venda [aria-checked="true"]')).toBe('24 fichas')
    await diz(foto({ fase: 'aberta', minhas: CARTELAS, sorte: Number(sorte), parada: true }, {}))
    expect(texto('.cas-rodada strong'), 'na venda, só quem caiu para o relógio').toBe('Esperando quem tem cartela voltar')

    const meu = { minhas: CARTELAS, sorte: Number(sorte), meu: { custo: 4 } }
    await diz(foto({ ...meu, sairam: [1] }))
    expect({ acesos: acesos(), saldo: texto('.cas-saldo strong') }).toEqual({ acesos: [], saldo: '96' })
    await passar(VOO_MS + 20)
    expect({ acesos: acesos(), bola: texto('.bg-bola') }).toEqual({ acesos: [1], bola: 'B1' })
    expect(marcadas(), 'a casa não marca por ela').toEqual([[], []])
    await clica(casa(0, 1))
    await clica(casa(0, 18))
    expect(marcadas()).toEqual([[1, 18], [1]])
    await clica(casa(1, 1))
    expect(marcadas(), 'tocar de novo tira').toEqual([[18], []])
  })

  it('"Marcar sozinho" marca o que chegou à frente e, desligado, deixa as marcas; quem abre a página no meio da rodada volta com o que já saiu', async () => {
    const { diz, mandou, clica } = await naPagina(GLOBO, foto({ ...comigo, sairam: [2, 7] }, { desdeMs: 2_000 }))
    await passar(20)
    expect(marcadas()).toEqual([[2], [7]])
    await diz(foto({ ...comigo, sairam: [2, 7, 16] }))
    await passar(VOO_MS + 20)
    expect(marcadas(), 'a bola nova é com ela').toEqual([[2], [7]])
    await clica(botao('Marco com o dedo'))
    expect(marcadas()).toEqual([[2, 16], [7]])
    await diz(foto({ ...comigo, sairam: [2, 7, 16, 21] }))
    expect(marcadas(), 'ainda voando').toEqual([[2, 16], [7]])
    await passar(VOO_MS + 20)
    expect(marcadas()).toEqual([[2, 16], [7, 21]])
    await clica(botao('Marca sozinho'))
    await diz(foto({ ...comigo, sairam: [2, 7, 16, 21, 3] }))
    await passar(VOO_MS + 20)
    expect(marcadas()).toEqual([[2, 16], [7, 21]])
    expect(mandou('bingo.gritar'), 'ninguém grita por ela').toEqual([])
  })

  it('quem caiu e volta na mesma página, ou pelo convite, acha marcado o que saiu sem ela, e só isso; com o mestre cantando, a tela diz de quem é a vez', async () => {
    const { diz, clica } = await naPagina(GLOBO, foto({ ...comigo, sairam: [] }, {}))
    await diz(foto({ ...comigo, sairam: [2] }))
    await passar(VOO_MS + 20)
    await diz(foto({ ...comigo, sairam: [2, 7] }))
    await passar(VOO_MS + 20)
    await clica(casa(1, 7))
    expect(marcadas(), 'o 2 ela deixou passar').toEqual([[], [7]])

    const volta = { ...GLOBO, volta: true }
    const caida = [2, 7, 1, 16, 31, 46, 3]
    await diz(volta, foto({ ...comigo, sairam: caida }))
    expect({ marcadas: marcadas(), falta: texto('.cas-recado') }, 'a última ainda voa: é com ela').toEqual({ marcadas: [[1, 16, 31, 46], [1, 7]], falta: 'Falta uma!' })
    await passar(VOO_MS + 20)
    await clica(casa(0, 16))
    await diz(foto({ ...comigo, sairam: [...caida, 61] }))
    await passar(VOO_MS + 20)
    expect(marcadas(), 'o que ela tirou não volta, e a bola nova é com ela').toEqual([[1, 31, 46], [1, 7]])
    await diz(volta, foto({ ...comigo, sairam: [...caida, 61, 62] }, { desdeMs: 1_500 }))
    expect(marcadas(), 'uma bola só na queda, e já lida pela sala').toEqual([[1, 31, 46, 62], [1, 7]])

    // Ela saiu com a cartela, e o mestre a chamou: a foto do convite não traz as bolas.
    const pagina = await naPagina({ ...GLOBO, convite: true }, foto({ sairam: [] }, {}))
    await pagina.clica(botao('Jogar'))
    await pagina.diz(foto({ ...comigo, sairam: [1, 16, 31, 46, 61], mestreCanta: true }, { desdeMs: 9_000 }))
    expect({ marcadas: marcadas()[0], pronta: botao('LINHA!')?.dataset.pronta, agora: texto('.cas-rodada strong') }).toEqual({ marcadas: [1, 16, 31, 46, 61], pronta: 'true', agora: 'O mestre canta a próxima' })
  })

  it('o grito: à toa carimba a cartela dela e cala; o dos outros só se lê; tarde não castiga; certo paga a linha na hora, e o bingo no fim', async () => {
    const sairam = [1, 16, 31, 46]
    Reflect.set(Element.prototype, 'animate', () => ({ cancel: () => undefined }))
    const { diz, mandou, clica } = await naPagina({ ...GLOBO, festa: 100 }, foto({ ...comigo, sairam }, { desdeMs: 2_000 }))
    const grito = (mais: Partial<GritoNaTela>): GritoNaTela => ({ n: 1, quem: 'Ana', premio: 'linha', deu: 'toa', ...mais })
    await passar(20)
    await clica(botao('LINHA!'))
    expect(mandou('bingo.gritar')).toMatchObject([{ rodada: 'r1', premio: 'linha' }])
    await diz(foto({ ...comigo, sairam, calada: 3, grito: grito({ seu: true }) }, { desdeMs: 2_200 }))
    expect({ carimbo: texto('.bg-alarme'), botao: botao('LINHA!')?.disabled, recado: texto('.cas-recado') }).toEqual({ carimbo: 'Alarme falso', botao: true, recado: 'Alarme falso: espere 3 bolas para gritar de novo.' })
    await passar(3_000)
    expect(texto('.bg-alarme')).toBe('')

    await diz(foto({ ...comigo, sairam, grito: grito({ n: 2, quem: 'Bia' }) }, { desdeMs: 2_300 }))
    expect({ carimbo: texto('.bg-alarme'), faixa: texto('.bg-faixa'), botao: botao('LINHA!')?.disabled }).toEqual({ carimbo: '', faixa: 'Bia gritou à toa!', botao: false })

    // A barra de espaço grita, e segurar a tecla não grita duas vezes.
    const tela = document.querySelector('.cassino.bg')
    for (const repeat of [false, true]) await act(async () => void tela?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, repeat })))
    expect(mandou('bingo.gritar')).toHaveLength(2)

    const conferindo = { ...comigo, sairam: [...sairam, 61], fase: 'conferindo' as const }
    const lendo = () => ({ faixa: texto('.bg-faixa'), acende: [...document.querySelectorAll('.bg-cartela button[data-acende]')].map((no) => no.textContent), saldo: texto('.cas-saldo strong') })
    await diz(foto({ ...conferindo, ganhou: { linha: { nomes: ['Ana'], bola: 5, seu: true } }, grito: grito({ n: 3, deu: 'certo', seu: true }) }, { desdeMs: 2_000, faltaMs: 3_000 }))
    await passar(20)
    expect(lendo()).toEqual({ faixa: 'Você gritou LINHA!', acende: ['1', '16', '31', '46', '61'], saldo: '96' })
    const linha = { nomes: ['Ana', 'Bia'], bola: 5, seu: true as const }
    await diz(foto({ ...conferindo, ganhou: { linha }, grito: grito({ n: 4, quem: 'Bia', deu: 'certo' }) }, { desdeMs: 2_200, faltaMs: 2_800 }))
    expect(lendo(), 'a Bia empatou: a faixa diz o último grito, e a cartela de quem gritou antes segue acesa').toEqual({ faixa: 'Bia gritou LINHA!', acende: ['1', '16', '31', '46', '61'], saldo: '96' })
    await diz(foto({ ...comigo, sairam: [...sairam, 61], premio: 'bingo', ganhou: { linha }, meu: { custo: 4, linha: 9 }, grito: grito({ n: 5, deu: 'tarde', seu: true }) }, { desdeMs: 5_000 }))
    expect({ saldo: texto('.cas-saldo strong'), recado: texto('.cas-recado'), botao: botao('BINGO!')?.disabled }).toEqual({ saldo: '105', recado: 'Tarde demais: a linha já tinha dono.', botao: false })
    expect(document.querySelector('.cas-chuva'), 'as moedas da linha caem').not.toBeNull()
    await passar(duracaoDaFesta('bom', 0) + 20)
    await passar(300)
    expect(document.querySelector('.cas-chuva'), 'e saem da calha: ali rola a bola e se lê o grito seguinte').toBeNull()

    const doFim = { ...comigo, sairam: [...sairam, 61], fase: 'fim' as const, premio: 'bingo' as const }
    await diz(foto({ ...doFim, ganhou: { linha, bingo: { nomes: ['Ana', 'Bia'], bola: 5 } }, meu: { custo: 4, linha: 9, bingo: 13 }, grito: grito({ n: 6, premio: 'bingo', deu: 'certo', seu: true }) }, { faltaMs: 9_000, conta: { ...CONTA, saldo: 118 } }))
    expect({ saldo: texto('.cas-saldo strong'), recado: texto('.cas-recado') }).toEqual({ saldo: '118', recado: 'Bingo com 5 bolas! Você ganhou 22 fichas.' })
    expect(document.querySelectorAll('.bg-cartela [data-acende]'), 'no bingo só acende a cartela cheia, e não a linha de antes').toHaveLength(0)
  })

  it('com "Eu canto", o Espaço do mestre que tem cartela canta a próxima e nunca grita: nem no respiro nem na conferência, sem o botão', async () => {
    const cantar = vi.fn()
    mestre = { canta: true, cantar, cantaDesde: 0 }
    const { diz, mandou, atualizar, clica } = await naPagina(GLOBO, foto({ ...comigo, sairam: [1, 16, 31, 46], mestreCanta: true }, { desdeMs: 9_000 }))
    await passar(20)
    /** A tecla cai em quem tem o foco; no botão ligado, é o navegador que faz dela um clique. */
    const espaco = async () => {
      const alvo = document.activeElement
      const segue = alvo?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
      if (segue === true && alvo instanceof HTMLButtonElement) await clica(alvo)
      else await atualizar()
    }
    botao('Cantar a próxima')?.focus()
    await espaco()
    expect(cantar).toHaveBeenCalledTimes(1)

    // A bola saiu: o botão espera o respiro, e o foco dele volta para a tela.
    mestre = { canta: true, cantar, cantaDesde: performance.now() + 1_500 }
    await atualizar()
    expect({ desligado: botao('Cantar a próxima')?.disabled, foco: document.activeElement?.className }).toEqual({ desligado: true, foco: 'cassino bg' })
    await espaco()
    expect({ gritos: mandou('bingo.gritar').length, cantadas: cantar.mock.calls.length }, 'no respiro a tecla não faz nada').toEqual({ gritos: 0, cantadas: 1 })
    await passar(1_600)
    await espaco()
    expect({ gritos: mandou('bingo.gritar').length, cantadas: cantar.mock.calls.length }).toEqual({ gritos: 0, cantadas: 2 })
    // Alguém gritou: a mesa confere, e o botão de cantar some enquanto isso.
    mestre = { canta: true }
    await diz(foto({ ...comigo, sairam: [1, 16, 31, 46, 61], fase: 'conferindo', grito: { n: 1, quem: 'Bia', premio: 'linha', deu: 'certo' } }, { desdeMs: 2_000, faltaMs: 3_000 }))
    await passar(20)
    expect(botao('LINHA!')?.disabled, 'ele ainda pode gritar').toBe(false)
    await espaco()
    expect(mandou('bingo.gritar')).toHaveLength(0)
    await clica(botao('LINHA!'))
    expect(mandou('bingo.gritar'), 'o grito dele é no botão').toHaveLength(1)
  })
})
