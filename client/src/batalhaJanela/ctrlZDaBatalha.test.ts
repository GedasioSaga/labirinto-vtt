/**
 * O CTRL+Z DO MAPA COM A BATALHA LIGADA (pedido do dono de 02/11/2026: o Desfazer na batalha). Uma pilha só, pela hora: volta a
 * última coisa que o MESTRE fez, no mapa ou na batalha. O que o jogador fez no meio (o passo dele e o golpe dele) fica.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CENA_DO_MAPA, entradaDoMapaDoMestre } from '../components/batalha/contratoDoCombate.testkit'
import { bastiao, yume } from '../lib/laboratorio/personas.testkit'
import { fraseDoCtrlZ } from '../regras/batalha/desfazerAUltima'
import { useBatalhaStore } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { desfazerComABatalha, proximoCtrlZ } from './ctrlZDaBatalha'

const JOGADORA = { tipo: 'jogador', playerId: 'jogadora_de_teste', nome: 'Jogadora de Teste' } as const

const lugarDe = (tokenId: string) => {
  const token = useMapStore.getState().map.tokens.find((candidato) => candidato.id === tokenId)
  if (token === undefined) throw new Error(`a ficha ${tokenId} não está no mapa`)
  return { x: token.x, y: token.y }
}
const linhasDePe = () => (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro ?? []).filter((linha) => linha.tipo === 'dano' && linha.desfeita === undefined).map((linha) => linha.autor.tipo)
const avisos = () => useToastStore.getState().toasts.map((aviso) => aviso.text)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => {
  useBatalhaStore.getState().reset()
  vi.useRealTimers()
})

describe('Ctrl+Z do mapa com a batalha ligada', () => {
  it('dois Ctrl+Z voltam o dano do mestre e depois a ficha que ele arrastou; o passo e o golpe da jogadora ficam', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: bastiao.ficha, casa: { col: 5, row: 2 } }], b: [{ ficha: yume.ficha, casa: { col: 9, row: 2 } }] }, { comAsCasas: true })
    const [doBastiao, daYume] = [mapa.token('Bastião'), mapa.token('Yume')]
    const [casaDoBastiao, casaDaYume, hpDaYume, hpDoBastiao] = [lugarDe(doBastiao), lugarDe(daYume), mapa.recurso('Yume', 'hp'), mapa.recurso('Bastião', 'hp')]
    const { grid } = useMapStore.getState().map
    const segundos = (n: number) => vi.advanceTimersByTime(n * 1_000)

    segundos(5)
    useMapStore.getState().moveToken(doBastiao, casaDoBastiao.x + grid, casaDoBastiao.y)
    segundos(5)
    expect(useBatalhaStore.getState().darDano(CENA_DO_MAPA, { tipo: 'mestre' }, daYume, 30)).toBe(true)
    segundos(5)
    // A jogadora anda e bate, depois do mestre: nada disso é do Ctrl+Z dele.
    useMapStore.getState().applyPlayerChange((map) => ({ ...map, tokens: map.tokens.map((token) => (token.id === daYume ? { ...token, y: token.y + grid } : token)) }))
    expect(useBatalhaStore.getState().darDano(CENA_DO_MAPA, JOGADORA, doBastiao, 20)).toBe(true)

    expect(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA))).toMatch(/^Ctrl\+Z desfaz na batalha: .*30/)
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    expect([mapa.recurso('Yume', 'hp'), mapa.recurso('Bastião', 'hp')]).toEqual([hpDaYume, hpDoBastiao - 20])
    expect(lugarDe(doBastiao).x).toBe(casaDoBastiao.x + grid)

    expect(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA))).toBe('Ctrl+Z desfaz no mapa: Bastião andou')
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    expect(lugarDe(doBastiao)).toEqual(casaDoBastiao)
    expect(lugarDe(daYume)).toEqual({ x: casaDaYume.x, y: casaDaYume.y + grid })
    expect(linhasDePe()).toEqual(['jogador'])
    expect(avisos()).toEqual(['Desfeito no mapa: Bastião andou. Ctrl+Y refaz.'])

    // Sem batalha na cena, a tecla segue sendo do mapa.
    expect(desfazerComABatalha('cena_sem_batalha')).toBe(false)
    mapa.fechar()
  })
})
