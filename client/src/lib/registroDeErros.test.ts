import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/**
 * ERROS EM ARQUIVO (0.6.40, item 4): o registro inteiro, do evento da janela à linha
 * no disco. Só o disco, a versão e o canal são de mentira (mensagens inventadas).
 */

const LOG = 'erros/erros.log'
const ANTERIOR = 'erros/erros-anterior.log'
const UM_MINUTO = 60_000

const falso = vi.hoisted(() => ({
  arquivos: new Map<string, string>(),
  tentativas: 0,
  discoFalha: false,
  versao: Promise.resolve('0.6.40'),
  canais: [] as unknown[],
}))

vi.mock('@tauri-apps/plugin-fs', () => ({
  BaseDirectory: { AppData: 14 },
  mkdir: async () => undefined,
  stat: async (caminho: string) => {
    const texto = falso.arquivos.get(caminho)
    if (texto === undefined) throw new Error('não existe')
    return { size: texto.length }
  },
  rename: async (de: string, para: string) => {
    falso.arquivos.set(para, falso.arquivos.get(de) ?? '')
    falso.arquivos.delete(de)
  },
  writeTextFile: async (caminho: string, texto: string, opcoes: { append?: boolean }) => {
    falso.tentativas += 1
    if (falso.discoFalha) {
      // O pior caso: a própria falha do disco reclama no console, que está embrulhado.
      console.error('o disco recusou a gravação')
      throw new Error('disco cheio')
    }
    falso.arquivos.set(caminho, (opcoes.append === true ? (falso.arquivos.get(caminho) ?? '') : '') + texto)
  },
}))
vi.mock('@tauri-apps/api/app', () => ({ getVersion: () => falso.versao }))
vi.mock('../net/visaoDeTeste/canal', () => ({ abrirCanalDoNavegador: () => falso.canais.shift() }))

const desligares: (() => void)[] = []
const warnDeVerdade = vi.fn()
const errorDeVerdade = vi.fn()

/** Cada janela do app carrega o módulo dela: aqui, uma cópia nova por chamada. */
async function ligar(janela: 'main' | 'batalha'): Promise<void> {
  vi.resetModules()
  const { ligarRegistroDeErros } = await import('./registroDeErros')
  desligares.push(ligarRegistroDeErros(janela))
}

function lancar(erro: Error): void {
  window.dispatchEvent(new ErrorEvent('error', { error: erro, message: erro.message }))
}

function recusar(reason: unknown): void {
  window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }))
}

async function linhas(arquivo = LOG): Promise<string[]> {
  await vi.advanceTimersByTimeAsync(0)
  return (falso.arquivos.get(arquivo) ?? '').split('\n').filter((linha) => linha !== '')
}

beforeEach(async () => {
  const { criarParDeCanais } = await vi.importActual<typeof import('../net/visaoDeTeste/canal')>('../net/visaoDeTeste/canal')
  falso.canais = [...criarParDeCanais()]
  falso.arquivos.clear()
  falso.tentativas = 0
  falso.discoFalha = false
  falso.versao = Promise.resolve('0.6.40')
  vi.useFakeTimers({ now: new Date(2026, 11, 14, 1, 30, 5) })
  vi.spyOn(console, 'warn').mockImplementation(warnDeVerdade)
  vi.spyOn(console, 'error').mockImplementation(errorDeVerdade)
})

afterEach(() => {
  for (const desligar of desligares.splice(0).reverse()) desligar()
  vi.restoreAllMocks()
  vi.useRealTimers()
  warnDeVerdade.mockReset()
  errorDeVerdade.mockReset()
})

it('um erro lançado vira uma linha com data, versão e janela, mesmo antes de a versão chegar', async () => {
  let chegou: (versao: string) => void = () => undefined
  falso.versao = new Promise((resolver) => {
    chegou = resolver
  })
  await ligar('main')
  const erro = new TypeError('abrir is not a function')
  erro.stack = 'TypeError: abrir is not a function\n    at Array.map (<anonymous>)\n    at abrirMapa (http://tauri.localhost/assets/main-abc.js:1:2345)\n    at outro (http://tauri.localhost/assets/main-abc.js:9:9)'
  lancar(erro)
  vi.setSystemTime(new Date(2026, 11, 14, 1, 30, 7))
  recusar({ codigo: 'disco', mensagem: 'Não deu para gravar.' })
  expect(await linhas()).toEqual([])

  chegou('0.6.40')
  expect(await linhas()).toEqual([
    '2026-12-14 01:30:05 | 0.6.40 | main | erro | TypeError: abrir is not a function | at abrirMapa (/assets/main-abc.js:1:2345)',
    '2026-12-14 01:30:07 | 0.6.40 | main | promessa | disco: Não deu para gravar. | -',
  ])
})

it('o console embrulhado grava e continua chamando o de verdade, uma vez só', async () => {
  await ligar('main')
  const { ligarRegistroDeErros } = await import('./registroDeErros')
  desligares.push(ligarRegistroDeErros('main'))
  console.warn('atualização: a procura falhou', new Error('sem rede'), { ficha: 'segredo do mestre' })
  expect(warnDeVerdade).toHaveBeenCalledTimes(1)
  const gravadas = await linhas()
  expect(gravadas).toHaveLength(1)
  expect(gravadas[0]).toContain('| console.warn | atualização: a procura falhou Error: sem rede [objeto] | at ')
})

it('a falha do disco não vira laço, nem derruba o app', async () => {
  falso.discoFalha = true
  await ligar('main')
  lancar(new Error('o primeiro'))
  await vi.advanceTimersByTimeAsync(UM_MINUTO * 10)
  // O erro, a reclamação do disco e, depois dela, só a contagem de repetidos de cada minuto.
  expect(falso.tentativas).toBeGreaterThanOrEqual(2)
  expect(falso.tentativas).toBeLessThanOrEqual(12)

  falso.discoFalha = false
  lancar(new Error('o disco voltou'))
  expect((await linhas()).some((linha) => linha.includes('Error: o disco voltou'))).toBe(true)
})

it('caminho, endereço, IP e e-mail saem da mensagem', async () => {
  await ligar('main')
  const casos: [string, string][] = [
    ['failed to open file at path: C:\\Users\\Fulano De Tal\\AppData\\Roaming\\app\\maps\\a b.json with error: negado', 'failed to open file at path: [caminho] with error: negado'],
    ['não abriu C:\\Users\\fulano.silva\\x.json (os error 5)', 'não abriu [caminho] (os error 5)'],
    ['Failed to load http://asset.localhost/C%3A%5CUsers%5Cfulano%5Cfundo.png', 'Failed to load [endereço]'],
    ['Failed to fetch dynamically imported module: http://tauri.localhost/assets/livro.js', 'Failed to fetch dynamically imported module: /assets/livro.js'],
    ['sem resposta de 192.168.0.12:7777 nem de fe80::1c2:abcd', 'sem resposta de [ip] nem de [ip]'],
    ['a conta fulano.silva+mesa@exemplo.com.br saiu', 'a conta [e-mail] saiu'],
  ]
  for (const [mensagem] of casos) lancar(new Error(mensagem))
  expect((await linhas()).map((linha) => linha.split(' | ')[4])).toEqual(casos.map(([, limpa]) => `Error: ${limpa}`))
})

it('texto de ficha, código de sala e chave saem da mensagem, que tem teto e uma linha só', async () => {
  await ligar('main')
  const casos: [string, string][] = [
    ['Unexpected token \'F\', ..."ome":"Fu","nota"... is not valid JSON', "Unexpected token 'F', [texto] is not valid JSON"],
    ['o pino "Porta da sala do tesouro" não abre', 'o pino "[texto]" não abre'],
    ["Cannot read properties of undefined (reading 'mapa')", "Cannot read properties of undefined (reading 'mapa')"],
    ['o corpo {"nome":"Fulano"} foi recusado', 'o corpo {[texto]} foi recusado'],
    ['recusado, código: ABC234', 'recusado, código: [código]'],
    ['chave sk_0123456789abcdefghijABCDEFGHIJ recusada\n\n| linha forjada', 'chave [código] recusada / linha forjada'],
  ]
  for (const [mensagem] of casos) lancar(new Error(mensagem))
  lancar(new Error('abc '.repeat(400)))
  const textos = (await linhas()).map((linha) => linha.split(' | ')[4])
  expect(textos.slice(0, casos.length)).toEqual(casos.map(([, limpa]) => `Error: ${limpa}`))
  expect(textos[casos.length]).toHaveLength(300)
})

it('o arquivo no teto gira para um anterior só', async () => {
  falso.arquivos.set(LOG, 'x'.repeat(1024 * 1024))
  falso.arquivos.set(ANTERIOR, 'o mais velho')
  await ligar('main')
  lancar(new Error('depois do teto'))
  expect(await linhas()).toEqual([expect.stringContaining('Error: depois do teto')])
  expect(falso.arquivos.get(ANTERIOR)).toBe('x'.repeat(1024 * 1024))
  expect([...falso.arquivos.keys()].sort()).toEqual([ANTERIOR, LOG])
})

it('o erro da janela extra chega à main, que grava com o nome da janela', async () => {
  await ligar('main')
  await ligar('batalha')
  // As duas cópias ouvem a mesma janela do teste: cada uma registra com o nome dela.
  lancar(new Error('a mesa caiu'))
  const gravadas = await linhas()
  expect(gravadas.map((linha) => linha.split(' | ')[2]).sort()).toEqual(['batalha', 'main'])
  expect(gravadas.every((linha) => linha.startsWith('2026-12-14 01:30:05 | 0.6.40 | ') && linha.includes('Error: a mesa caiu'))).toBe(true)
})

it('repetido em sequência vira uma linha com a contagem', async () => {
  await ligar('main')
  const erro = new Error('a cada quadro')
  for (let vez = 0; vez < 500; vez += 1) lancar(erro)
  expect(await linhas()).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(UM_MINUTO)
  const gravadas = await linhas()
  expect(gravadas).toHaveLength(2)
  expect(gravadas[1]).toMatch(/Error: a cada quadro \| .* \| repetiu mais 499 vezes$/)
})

it('erros diferentes passam do teto do minuto e viram uma linha só', async () => {
  await ligar('main')
  for (let vez = 0; vez < 1000; vez += 1) lancar(new Error(`erro ${vez}`))
  expect(await linhas()).toHaveLength(30)
  await vi.advanceTimersByTimeAsync(UM_MINUTO)
  const gravadas = await linhas()
  expect(gravadas).toHaveLength(31)
  expect(gravadas[30]).toContain('| main | teto | 970 registros a mais neste minuto ficaram de fora')
})
