import { describe, expect, it } from 'vitest'
import type { Prop } from '../../types/map'
import { EPOCAS, mobiliada, type SalaMobiliada } from './comodosDaMesa.testkit'
import { GRADE_DE_PROVA as G } from './salasDeProva.fixture'
import { modeloPeloNome } from './sugestao'

/*
 * A SALA DE RÁDIO DO MOBILIAR (29/12/2026): o nome da sala leva a ela, e ela sai com o que o operador usa: a bancada, a
 * cadeira virada para a bancada e o radar, nas duas épocas, da sala pobre à rica e da vazia à cheia.
 */

const RIQUEZAS = ['pobre', 'medio', 'rico'] as const
const QUANTIDADES = ['pouca', 'media', 'cheia'] as const
const TAMANHOS: readonly (readonly [number, number])[] = [[7, 5], [9, 7]]

/** A cadeira olha para a bancada, diante dela e ao alcance da mão: a frente da cadeira é o lado de baixo dela, girado. */
function cadeiraNaBancada(sala: SalaMobiliada): boolean {
  const bancadas = sala.moveis.filter((m) => m.mobilia === 'bancadaDeRadio')
  const olhaPara = (cadeira: Prop, bancada: Prop): boolean => {
    const giro = ((cadeira.rotation ?? 0) * Math.PI) / 180
    const [dx, dy] = [bancada.x - cadeira.x, bancada.y - cadeira.y]
    const aFrente = -Math.sin(giro) * dx + Math.cos(giro) * dy
    const deLado = Math.cos(giro) * dx + Math.sin(giro) * dy
    return aFrente > 0 && aFrente <= 1.6 * G && Math.abs(deLado) <= bancada.width / 2
  }
  return sala.moveis.some((m) => m.mobilia === 'cadeiraGiratoria' && bancadas.some((b) => olhaPara(m, b)))
}

describe('a Sala de rádio do Mobiliar (29/12/2026)', () => {
  it('o nome leva ao modelo: rádio, transmissão, comunicações e telégrafo; radiologia segue no hospital e o que guarda, no depósito', () => {
    for (const nome of ['Sala de rádio', 'Rádio do quartel', 'Sala de transmissão', 'Central de Comunicações', 'Telégrafo', 'Escritório da rádio']) expect(modeloPeloNome(nome), nome).toBe('salaDeRadio')
    for (const nome of ['Radiologia', 'Sala de radioterapia']) expect(modeloPeloNome(nome), nome).toBe('hospital')
    for (const nome of ['Depósito de rádios', 'Armazém da transmissora']) expect(modeloPeloNome(nome), nome).toBe('deposito')
  })

  it('9 em 10 salas têm a bancada, a cadeira virada para ela e o radar, e nenhuma falta na régua', { timeout: 120_000 }, () => {
    const salas: { onde: string; sala: SalaMobiliada }[] = []
    for (const epoca of EPOCAS) {
      for (const padrao of RIQUEZAS) {
        for (const quantidade of QUANTIDADES) {
          for (const [largura, altura] of TAMANHOS) {
            for (const semente of [1, 2, 3]) {
              salas.push({ onde: `${epoca} ${padrao} ${quantidade} ${largura}x${altura} semente ${semente}`, sala: mobiliada({ modelo: 'salaDeRadio', semente, epoca, largura, altura, opcoes: { padrao, quantidade } }) })
            }
          }
        }
      }
    }
    const ruins = (vale: (sala: SalaMobiliada) => boolean): string[] => salas.filter(({ sala }) => !vale(sala)).map(({ onde, sala }) => `${onde}: ${sala.faltas.map((f) => f.regra).join(',')}`)
    const tem = (tipo: string) => (sala: SalaMobiliada): boolean => sala.moveis.some((m) => m.mobilia === tipo)
    const teto = salas.length / 10
    for (const [nome, vale] of [['a bancada', tem('bancadaDeRadio')], ['a cadeira virada para a bancada', cadeiraNaBancada], ['o radar', tem('radarDeParede')], ['zero falta', (s: SalaMobiliada) => s.faltas.length === 0]] as const) {
      const fora = ruins(vale)
      expect(fora.length, `${nome}: ${fora.slice(0, 12).join(' | ')}`).toBeLessThanOrEqual(teto)
    }
    // As duas versões da sala: a cadeira de couro e o arquivo de madeira, nas duas épocas.
    const cadeiras = salas.flatMap(({ sala }) => sala.moveis.filter((m) => m.mobilia === 'cadeiraGiratoria'))
    expect(new Set(cadeiras.map((c) => c.mobiliaVersao))).toEqual(new Set(['deCouro']))
  })
})
