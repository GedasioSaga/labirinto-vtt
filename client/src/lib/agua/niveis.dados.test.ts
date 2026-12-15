/**
 * ÁGUA ALTA/BAIXA, MARGEM DE PEDRA, LAGO PARADO, ANEL DO RIO E ALAVANCA LIGADA
 * A UMA ÁGUA (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md` §1-2):
 * o disco guarda os campos novos (só fora do padrão, só no tipo em que valem)
 * e a guarda do formato grava `versaoDoFormato` só quando eles aparecem. O
 * recorte do jogador leva o nível e nunca a alavanca ligada.
 */
import { describe, expect, it, vi } from 'vitest'
import type { Agua, MapData, Pin, RegionPoint, Token } from '../../types/map'
import { filterMapForPlayer } from '../fogFilter'
import { buildPin, createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { AVISO_DE_FORMATO_NOVO, avisoDoFormato, VERSAO_DO_FORMATO_DO_MAPA } from '../versaoDoFormato'
import { aguaParaJogador } from './recorte'

const G = 40
const rect = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]
const RIO: Agua = { id: 'rio', tipo: 'rio', pontos: [{ x: 100, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 300 }, { x: 100, y: 100 }], cor: '#4b87a8', nivel: 'alta', beira: 'pedra', anel: true }
const LAGO: Agua = { id: 'lago', tipo: 'lago', pontos: rect(440, 400, 560, 520), cor: '#4b87a8', barra: true, nivel: 'alta', parada: true }
const alavanca = (extra: Partial<Pin> = {}): Pin => ({ ...buildPin('alav', { x: 200, y: 200 }, 'alavanca'), description: 'A válvula.', aguaLigada: 'lago', ...extra })
const ficha: Token = { id: 'heroi', characterId: null, name: 'heroi', x: 180, y: 200, size: 1, image: null }

function mapa(extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap('m', 'M', 1000, 1000, G), offFloor: 'free', tokens: [ficha], aguas: [RIO, LAGO], pins: [alavanca()], ...extra }
}

describe('disco: nível, margem, parada, anel e alavanca ligada à água', () => {
  it('ler, gravar e ler de novo mantém os campos; o número do formato vai só com campo novo; o maior avisa', () => {
    const lido = deserializeMap(serializeMap(mapa()))
    const de = deserializeMap(serializeMap(lido))
    expect(de.aguas?.find((a) => a.id === 'rio')).toMatchObject({ nivel: 'alta', beira: 'pedra', anel: true })
    expect(de.aguas?.find((a) => a.id === 'lago')).toMatchObject({ nivel: 'alta', parada: true, barra: true })
    expect(de.pins.find((p) => p.id === 'alav')?.aguaLigada).toBe('lago')
    // Só campo do formato 1 (a água): grava o 1, mesmo com o app conhecendo o 2 (chuva de fogo).
    expect(JSON.parse(serializeMap(lido)).versaoDoFormato).toBe(1)
    // Fora do tipo em que vale, o campo cai na leitura: margem no lago, parada no rio, anel no lago.
    const torto = JSON.parse(serializeMap(mapa()))
    torto.aguas[1] = { ...torto.aguas[1], beira: 'pedra', anel: true, nivel: 'cheia' }
    torto.aguas[0] = { ...torto.aguas[0], parada: true }
    const lidoTorto = deserializeMap(JSON.stringify(torto))
    expect(lidoTorto.aguas?.[1]).not.toHaveProperty('beira')
    expect(lidoTorto.aguas?.[1]).not.toHaveProperty('anel')
    expect(lidoTorto.aguas?.[1]).not.toHaveProperty('nivel')
    expect(lidoTorto.aguas?.[0]).not.toHaveProperty('parada')
    // Sem campo novo, o arquivo é o de antes: sem o número.
    const antigo = mapa({ aguas: [{ id: 'lago', tipo: 'lago', pontos: rect(440, 400, 560, 520), cor: '#4b87a8' }], pins: [alavanca({ aguaLigada: undefined })] })
    expect(JSON.parse(serializeMap(antigo))).not.toHaveProperty('versaoDoFormato')
    // Porta e água juntas (editado à mão): vale a porta, a alavanca não liga as duas.
    const dois = JSON.parse(serializeMap(mapa()))
    dois.pins[0].portaLigada = 'porta-1'
    expect(deserializeMap(JSON.stringify(dois)).pins[0].aguaLigada).toBeUndefined()
    // Gravado por uma versão mais nova: abre, com o aviso.
    const novo = deserializeMap(JSON.stringify({ ...JSON.parse(serializeMap(mapa())), versaoDoFormato: VERSAO_DO_FORMATO_DO_MAPA + 1 }))
    expect(novo.aguas?.length).toBe(2)
    expect(avisoDoFormato(novo)).toBe(AVISO_DE_FORMATO_NOVO)
    expect(avisoDoFormato(lido)).toBeNull()
  })

  it('o recorte do jogador leva o nível, a margem, a parada e o anel, e nunca a alavanca ligada à água', () => {
    const tudo = (): boolean => true
    const nada = (): boolean => false
    expect(aguaParaJogador(LAGO, G, tudo, nada)).toMatchObject({ nivel: 'alta', parada: true })
    expect(aguaParaJogador(RIO, G, tudo, nada)).toMatchObject({ nivel: 'alta', beira: 'pedra', anel: true })
    const visto = filterMapForPlayer(mapa(), 'p1', { p1: ['heroi'] }, 700)
    const pino = visto.map.pins.find((p) => p.id === 'alav')
    expect(pino?.kind).toBe('alavanca')
    expect(pino !== undefined && 'aguaLigada' in pino).toBe(false)
    expect(JSON.stringify(visto.map.pins)).not.toContain('aguaLigada')
    expect(visto.map.aguas?.find((a) => a.id === 'lago')?.nivel).toBe('alta')
  })
})

describe('aviso do mapa de versão mais nova (09/12/2026)', () => {
  it('sai como aviso comum que fica até a pessoa dispensar, não como erro vermelho', async () => {
    const { useMapStore } = await import('../../stores/mapStore')
    const { useToastStore } = await import('../../stores/toastStore')
    useToastStore.setState({ toasts: [] })
    vi.useFakeTimers()
    try {
      useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 10, 10, G), versaoDoFormato: VERSAO_DO_FORMATO_DO_MAPA + 1 })
      expect(useToastStore.getState().toasts.find((t) => t.text === AVISO_DE_FORMATO_NOVO)?.kind).toBe('info')
      vi.advanceTimersByTime(60_000)
    } finally {
      vi.useRealTimers()
    }
    expect(useToastStore.getState().toasts.some((t) => t.text === AVISO_DE_FORMATO_NOVO), 'fica até dispensar').toBe(true)
    // Teto só contra travamento: quase tudo aqui é importar a store (3,6 s sozinho), e com a máquina cheia passou dos 5 s padrão.
  }, 60_000)
})
