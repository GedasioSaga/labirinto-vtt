import { describe, expect, it } from 'vitest'
import { claroDaLampada, CICLO_MS } from '../../pixi/luzesQueAndam'
import type { Prop } from '../../types/map'
import { usaCampoDoFormato8, type MapaDoFormato8 } from '../doMapFile/formato8'
import { mobiliaParaJogador, propMobiliaFromFile } from '../doMobilia/mudancasDoMovel'
import { criarMovel } from '../mobilia'
import { comAparenciaDoMovel } from '../doMobilia/mudancasDoMovel'
import { lampadasDoTipo } from './luminosos'

const letreiro = (campos: Partial<Prop> = {}): Prop => ({ ...criarMovel('letreiroDeNeon', { x: 0, y: 0 }, 50, 'letreiro'), ...campos })
const lido = (luminoso: unknown, tipo: Prop['mobilia'] = 'letreiroDeNeon'): Prop['luminoso'] =>
  propMobiliaFromFile({ ...letreiro({ mobilia: tipo }), luminoso } as Prop).luminoso // as: o campo torto do disco é o que se testa

describe('as luzes que andam e o letreiro (Cassino, 26/12/2026)', () => {
  it('o texto do mestre fica no mapa e chega à jogadora; o torto some, e o objeto sem o campo é o mesmo de sempre', () => {
    const deSempre = letreiro()
    expect(propMobiliaFromFile(deSempre)).toBe(deSempre)
    expect(mobiliaParaJogador(deSempre)).not.toHaveProperty('luminoso')

    const mudado = comAparenciaDoMovel(comAparenciaDoMovel(deSempre, { luminoso: { texto: 'Ouro Negro' } }), { luminoso: { forca: 0.4 } })
    expect(propMobiliaFromFile(mudado)).toBe(mudado)
    expect(mobiliaParaJogador(mudado).luminoso).toEqual({ texto: 'Ouro Negro', forca: 0.4 })
    const semNada: MapaDoFormato8 = { tokens: [], props: [], walls: [], lights: [], regions: [] }
    expect([deSempre, mudado].map((prop) => usaCampoDoFormato8({ ...semNada, props: [prop] }))).toEqual([false, true])
    // Voltar a como nasce tira o campo do mapa.
    expect(comAparenciaDoMovel(mudado, { luminoso: { texto: 'CASSINO', forca: 0.8 } })).not.toHaveProperty('luminoso')

    expect(lido({ texto: 'x'.repeat(90), forca: 9, desligado: 'sim' })).toEqual({ texto: 'x'.repeat(24), forca: 1 })
    expect([lido('CASSINO'), lido({ texto: 3, forca: Number.NaN }), lido({ texto: 'Bar' }, 'barril')]).toEqual([undefined, undefined, undefined])
    // A máquina tem luzes e não tem letreiro: o texto dela some, o desligado fica.
    expect(lido({ texto: 'Bar', desligado: true }, 'cacaNiquelModerno')).toEqual({ desligado: true })
  })

  it('o emoji de família conta uma letra e sai inteiro; o invisível solto continua virando espaço', () => {
    // Homem, mulher e menina colados pelo ZWJ (0x200d): três pontos que se veem, uma letra só.
    const familia = String.fromCodePoint(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467)
    const [zwj, vira] = [0x200d, 0x202e].map((ponto) => String.fromCodePoint(ponto))
    expect(lido({ texto: `Bar ${familia}` })).toEqual({ texto: `Bar ${familia}` })
    expect(lido({ texto: familia.repeat(30) })).toEqual({ texto: familia.repeat(24) })
    expect(lido({ texto: `B${zwj}ar${vira}!` })).toEqual({ texto: 'B ar !' })
    // Uma letra só com mil acentos não passa: o mapa e a mensagem não crescem sem fim.
    expect(lido({ texto: `a${String.fromCodePoint(0x301).repeat(1000)}b` })).toEqual({ texto: 'b' })
  })

  it('nenhuma lâmpada pisca: cada uma clareia menos de uma vez por segundo, sem salto entre dois quadros', () => {
    const quantas = lampadasDoTipo('letreiroDeNeon')?.pontos.length ?? 0
    expect(quantas).toBeGreaterThan(20)
    for (const lampada of [0, 7, quantas - 1]) {
      const claros = Array.from({ length: 200 }, (_nada, k) => claroDaLampada(lampada, quantas, k * 50))
      const picos = claros.filter((claro, k) => k > 0 && k < 199 && claro > claros[k - 1] && claro >= claros[k + 1]).length
      expect(picos, `lâmpada ${lampada} em 10 s`).toBeLessThanOrEqual(Math.ceil(10_000 / CICLO_MS))
      expect(Math.max(...claros.slice(1).map((claro, k) => Math.abs(claro - claros[k])))).toBeLessThan(0.2)
    }
  })
})
