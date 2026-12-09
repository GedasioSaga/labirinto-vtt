/**
 * ALAVANCA LIGADA A UMA ÁGUA (pedido de 08/12/2026: "vou envolver isso com
 * algumas válvulas"): a alavanca liga a uma porta OU a uma água. Puxar troca o
 * nível da água (Baixa <-> Alta); escolher uma ligação solta a outra; solta,
 * não move nada.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, Pin } from '../types/map'
import { leverWaterOptions, ligacaoDaAlavanca, ligarAlavanca, pullLever } from './lever'
import { buildPin, createEmptyMap, updatePin } from './mapFactory'

const LAGO: Agua = { id: 'lago-1', tipo: 'lago', pontos: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }], cor: '#4b87a8', barra: true }
const RIO: Agua = { id: 'rio-1', tipo: 'rio', pontos: [{ x: 0, y: 300 }, { x: 400, y: 300 }], cor: '#4b87a8', nome: 'Rio Grande' }
const valvula = (extra: Partial<Pin> = {}): Pin => ({ ...buildPin('valvula', { x: 200, y: 200 }, 'alavanca'), aguaLigada: 'lago-1', ...extra })
const mapa = (pins: Pin[] = [valvula()]): MapData => ({ ...createEmptyMap('m', 'M', 1000, 1000, 40), aguas: [LAGO, RIO], pins })
const nivelDoLago = (map: MapData): Agua['nivel'] => map.aguas?.find((a) => a.id === 'lago-1')?.nivel

describe('alavanca ligada a uma água', () => {
  it('puxar sobe a água baixa, puxar de novo baixa; solta ou ligada a água apagada não muda o mapa', () => {
    const subiu = pullLever(mapa(), 'valvula')
    expect(nivelDoLago(subiu)).toBe('alta')
    const baixou = pullLever(subiu, 'valvula')
    expect(baixou.aguas?.find((a) => a.id === 'lago-1')).not.toHaveProperty('nivel')
    // A outra água não muda.
    expect(subiu.aguas?.find((a) => a.id === 'rio-1')).toBe(RIO)
    const solta = mapa([valvula({ aguaLigada: undefined })])
    expect(pullLever(solta, 'valvula')).toBe(solta)
    const apagada = mapa([valvula({ aguaLigada: 'nao-existe' })])
    expect(pullLever(apagada, 'valvula')).toBe(apagada)
  })

  it('"Liga a": portas e depois águas; escolher a água solta a porta, e o contrário', () => {
    expect(leverWaterOptions(mapa(), 0)).toEqual([
      { id: 'agua:lago-1', label: 'Lago 1' },
      { id: 'agua:rio-1', label: 'Rio Grande' },
    ])
    expect(ligarAlavanca('agua:lago-1')).toEqual({ portaLigada: undefined, aguaLigada: 'lago-1' })
    expect(ligarAlavanca('porta-norte')).toEqual({ portaLigada: 'porta-norte', aguaLigada: undefined })
    expect(ligarAlavanca(null)).toEqual({ portaLigada: undefined, aguaLigada: undefined })
    expect(ligacaoDaAlavanca({ aguaLigada: 'lago-1' })).toBe('agua:lago-1')
    expect(ligacaoDaAlavanca({ portaLigada: 'porta-norte' })).toBe('porta-norte')
    expect(ligacaoDaAlavanca({})).toBeNull()
  })

  it('"Liga a" lista só as águas do piso do pino (09/12/2026)', () => {
    const deCima: Agua = { ...LAGO, id: 'lago-de-cima', piso: 1 }
    const comAndar: MapData = { ...mapa(), aguas: [LAGO, RIO, deCima] }
    expect(leverWaterOptions(comAndar, 0).map((o) => o.id)).toEqual(['agua:lago-1', 'agua:rio-1'])
    expect(leverWaterOptions(comAndar, 1)).toEqual([{ id: 'agua:lago-de-cima', label: 'Lago 1' }])
  })

  it('o painel grava a escolha: ligar à água fica no pino, e trocar para a porta solta a água (achado pela jornada F10)', () => {
    const solta = mapa([valvula({ aguaLigada: undefined })])
    const naAgua = updatePin(solta, 'valvula', ligarAlavanca('agua:lago-1'))
    expect(naAgua).not.toBe(solta)
    expect(naAgua.pins[0]?.aguaLigada).toBe('lago-1')
    const naPorta = updatePin(naAgua, 'valvula', ligarAlavanca('porta-norte'))
    expect(naPorta.pins[0]).toMatchObject({ portaLigada: 'porta-norte', aguaLigada: undefined })
    expect(updatePin(naPorta, 'valvula', ligarAlavanca('porta-norte'))).toBe(naPorta)
  })
})
