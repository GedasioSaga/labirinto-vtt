import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BingoAoVivo } from '../net/bingoNoHost'
import type { CassinoAoVivo } from '../net/cassinoNoHost'
import { premioNoAr } from '../regras/cassino/fichas'
import { maquinasAcesas, useCassinoDoMestreStore } from './cassinoDoMestreStore'
import { useToastStore } from './toastStore'

/** O MESTRE LÊ JUNTO COM ELA: o prêmio entra no mapa na puxada, e o painel só o conta quando os rolos dela já pararam. */

const MESA: CassinoAoVivo = { sessao: 's', mapId: 'salao', pinId: 'd1', propId: 'maq', playerId: 'p', nome: 'Ana', status: 'jogando', giros: 0, ultima: null, ultimaMs: 0 }
const loja = () => useCassinoDoMestreStore.getState()
const guardado = () => premioNoAr('ana', 'mentira', loja().escondidas)

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

it('o prêmio grande só aparece para o mestre depois do último rolo, e o giro curto que veio depois não volta atrás', () => {
  loja().trocar([MESA])
  loja().esconder({ de: 'ana', modo: 'mentira', premio: 4_000, poteAntes: 900, ms: 5_000 }, 'cena')
  loja().trocar([{ ...MESA, giros: 1, ultima: 'grande', ultimaMs: 5_000 }])
  vi.advanceTimersByTime(5_000)
  expect([guardado(), loja().vistas.s], 'os rolos dela ainda correm').toEqual([4_000, undefined])
  vi.advanceTimersByTime(400)
  expect([guardado(), loja().vistas.s]).toEqual([0, { giros: 1, ultima: 'grande' }])

  // Ela apressa um giro comprido e puxa outro, curto: o painel fica com o mais novo.
  loja().trocar([{ ...MESA, giros: 2, ultima: 'bom', ultimaMs: 9_000 }])
  loja().trocar([{ ...MESA, giros: 3, ultima: 'nada', ultimaMs: 1_000 }])
  vi.advanceTimersByTime(20_000)
  expect(loja().vistas.s).toEqual({ giros: 3, ultima: 'nada' })
})

it('ela está na cena em que joga, e não na cópia dela, que tem os mesmos ids', () => {
  loja().trocar([MESA])
  expect([...maquinasAcesas(loja(), 'salao')]).toEqual(['maq'])
  expect([...maquinasAcesas(loja(), 'copia')]).toEqual([])
})

it('se o mapa não aceitou a puxada, nada fica escondido', () => {
  const desistir = loja().esconder({ de: 'ana', modo: 'mentira', premio: 50, poteAntes: 0, ms: 5_000 }, 'cena')
  expect(guardado()).toBe(50)
  desistir()
  expect(guardado()).toBe(0)
})

it('"Eu canto": a venda do bingo fechou, e o mestre é avisado uma vez, a não ser que já esteja sentado no globo', () => {
  const globo = (rodada: string, mais: Partial<BingoAoVivo> = {}, sairam: number[] = []): CassinoAoVivo => ({
    ...MESA, pinId: 'b1', bingo: { confirmou: true, sentado: false, mesa: { rodada, fase: 'cantando', naMesa: 1, prontos: 1, preco: 1, vale: { linha: 4, bingo: 12 }, premio: 'linha', sairam, ganhou: {} }, ...mais },
  })
  const avisos = () => useToastStore.getState().toasts.map(({ text }) => text)
  loja().trocar([globo('r1')])
  expect(avisos(), 'a máquina canta').toEqual([])
  loja().trocar([])
  loja().trocar([globo('r2', { cantaDesde: 1 }), { ...globo('r2', { cantaDesde: 1 }), sessao: 's2', playerId: 'q' }])
  expect(avisos()).toEqual(['Bingo: a venda fechou, e é você quem canta. O botão está no painel do globo.'])
  useToastStore.setState({ toasts: [] })
  loja().trocar([globo('r2')])
  loja().trocar([globo('r2', { cantaDesde: 2 }, [7])])
  expect(avisos(), 'a mesma rodada, depois da pausa e da primeira bola').toEqual([])
  loja().trocar([])
  loja().trocar([globo('r3', { cantaDesde: 3, sentado: true })])
  expect(avisos()).toEqual([])
})
