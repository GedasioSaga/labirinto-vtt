/**
 * MOVER ROSTOS NA TEIA: cada gesto é um passo do Desfazer, o que uma janela move
 * aparece na outra, e desfazer aqui não tira do lugar quem se moveu lá. O disco
 * é de mentira, as janelas são duas cópias da loja, e os dados, inventados.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Teia } from '../../lib/preparo/tipos'

// A primeira importação da loja, numa máquina ocupada, passa dos 5 s de costume.
vi.setConfig({ testTimeout: 30_000 })

let teia = ''
const demora = () => new Promise<void>((pronto) => setTimeout(pronto, 15))
vi.mock('../../lib/preparo/disco', () => ({
  lerIndiceDoPreparo: async () => ({ estado: 'novo' }),
  listarNoPreparo: async () => [],
  lerTempo: async () => ({ estado: 'novo' }),
  lerTeia: async () => {
    await demora()
    return { estado: 'ok', valor: JSON.parse(teia) as Teia, aviso: null }
  },
  gravarTeia: async (nova: Teia) => {
    const texto = JSON.stringify(nova)
    await demora()
    teia = texto
  },
}))
vi.mock('../../lib/preparo/ligacoes', () => ({ lerLigacoes: async () => ({ estado: 'novo' }), ligacoesVazias: () => ({ formato: 1, ligacoes: [] }) }))
vi.mock('../midia', () => ({ prepararMidia: async () => null }))

async function abrirJanela() {
  vi.resetModules()
  const [{ usePreludio }, { definirAvisoDeMudanca }, { relerTeia, useLugaresDaTeia }, passos] = [await import('./preludio'), await import('../janela/mudancas'), await import('./teia'), await import('./mudarLugares')]
  await Promise.all([usePreludio.getState().carregar(), vi.advanceTimersByTimeAsync(500)])
  await Promise.all([relerTeia(), vi.advanceTimersByTimeAsync(500)])
  const onde = () => Object.fromEntries([...useLugaresDaTeia.getState().lugares].map(([id, { x, y }]) => [id, `${x},${y}`]))
  return { usePreludio, definirAvisoDeMudanca, onde, mover: (mudanca: Record<string, [number, number]>, junto?: string) => void passos.moverNaTeia(new Map(Object.entries(mudanca).map(([id, [x, y]]) => [id, { x, y }])), junto), andar: passos.andarNaTeia }
}
const assentar = () => vi.advanceTimersByTimeAsync(400)
const noDisco = () => Object.fromEntries(Object.entries((JSON.parse(teia) as Teia).posicoes ?? {}).map(([id, { x, y }]) => [id, `${x},${y}`]))

beforeEach(() => {
  vi.useFakeTimers()
  teia = JSON.stringify({ formato: 1, porEscopo: {}, posicoes: { ana: { x: 0, y: 0 }, bia: { x: 200, y: 0 }, caio: { x: 400, y: 0 } } })
})
afterEach(() => void vi.useRealTimers())

it('cada gesto volta de uma vez, a outra janela acompanha, e quem ela moveu fica onde ela pôs', async () => {
  const [daqui, dela] = [await abrirJanela(), await abrirJanela()]
  daqui.definirAvisoDeMudanca((mudanca) => void setTimeout(() => void dela.usePreludio.getState().relerDoDisco(mudanca), 5))
  dela.definirAvisoDeMudanca((mudanca) => void setTimeout(() => void daqui.usePreludio.getState().relerDoDisco(mudanca), 5))

  daqui.mover({ ana: [0, 90] })
  await assentar()
  daqui.mover({ ana: [50, 90], bia: [250, 0.4] })
  await assentar()
  dela.mover({ caio: [400, 300] })
  await assentar()
  const todos = { ana: '50,90', bia: '250,0', caio: '400,300' }
  expect([daqui.onde(), dela.onde(), noDisco()]).toEqual([todos, todos, todos])

  daqui.andar('antes')
  await assentar()
  expect([daqui.onde(), dela.onde()]).toEqual(Array(2).fill({ ana: '0,90', bia: '200,0', caio: '400,300' }))
  daqui.andar('depois')
  await assentar()
  expect(dela.onde()).toEqual(todos)

  // A outra janela move a Ana: desfazer aqui volta só a Bia, e o passo de antes, que era só da Ana, não leva a lugar nenhum.
  dela.mover({ ana: [-300, 0] })
  await assentar()
  expect([...(daqui.andar('antes')?.keys() ?? [])]).toEqual(['bia'])
  await assentar()
  expect([daqui.onde(), noDisco()]).toEqual(Array(2).fill({ ana: '-300,0', bia: '200,0', caio: '400,300' }))
  expect(daqui.andar('antes')).toBeNull()
})

it('as setas seguidas num rosto são um passo só; depois de uma pausa começa outro', async () => {
  const janela = await abrirJanela()
  for (const x of [24, 48, 72]) {
    janela.mover({ ana: [x, 0] }, 'setas ana')
    await vi.advanceTimersByTimeAsync(100)
  }
  await vi.advanceTimersByTimeAsync(2000)
  janela.mover({ ana: [96, 0] }, 'setas ana')
  await assentar()
  janela.andar('antes')
  expect(janela.onde().ana).toBe('72,0')
  janela.andar('antes')
  expect(janela.onde().ana).toBe('0,0')
})
