/** A LEMBRANÇA DA CIDADE depois de um Sorteio novo (P45): a casa que ela vê tira a velha que estava no lugar; a que ela não viu não muda nada. */
import { describe, expect, it } from 'vitest'
import { comBairro } from '../../regras/cidade/cidadeGrande.testkit'
import { retangulosSeTocam, type Ponto } from '../../regras/cidade/contas'
import { cantosDoLugar, lugarDaVista } from '../../regras/cidade/modelos'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaVista } from '../../types/mapa/cidade'
import { createEmptyMap } from '../mapFactory'
import { cidadeInteira, cidadeParaJogador } from './cidadeParaJogador'

const G = 64
const CONTORNO: readonly Ponto[] = [[8, 8], [50, 8], [50, 44], [8, 44]]
const comSemente = (semente: number): MapData => comBairro(createEmptyMap('sorteio', 'Sorteio', 64, 60, G), CONTORNO, semente)
const casasDe = ({ cidade }: MapData): ReadonlyMap<string, CasaVista> => {
  if (cidade === undefined) throw new Error('o bairro nasceu sem casa')
  return cidadeInteira(cidade).casas
}

const antes = casasDe(comSemente(3))
const sorteado = comSemente(4)
const agora = casasDe(sorteado)
const entra = (a: CasaVista, b: CasaVista): boolean => retangulosSeTocam(cantosDoLugar(lugarDaVista(a), -0.2), cantosDoLugar(lugarDaVista(b), -0.2))

/** O que ela tem na tela depois do sorteio, lembrando o bairro velho inteiro. */
function naTela(aVista: (p: RegionPoint) => boolean): readonly CasaVista[] {
  const nada = new Map<string, never>()
  const lembranca = { walls: nada, floor: nada, regions: nada, drawings: nada, markers: nada, lines: nada, stairs: nada, pins: nada, casas: antes }
  const { noRecorte } = cidadeParaJogador({ map: sorteado, lembranca, rings: [], pintadas: [{ minX: 0, minY: 0, maxX: 64 * G, maxY: 60 * G }], aVista, aVistaComoChao: aVista, explorado: () => false, exploradoComoChao: () => false, onde: undefined, fichas: [], naSecreta: () => false, telhadosAVista: true, terrenoAVista: true })
  return noRecorte.casasVistas ?? []
}

describe('a casa velha embaixo da nova', () => {
  const sumidas = [...antes.values()].filter((c) => !agora.has(c.id))
  const nova = [...agora.values()].find((c) => sumidas.some((velha) => entra(c, velha)))
  if (nova === undefined) throw new Error('o sorteio não pôs casa em cima de casa')

  it('ela vê um canto da nova: as velhas que ela cobre saem, as outras ficam', () => {
    const [cantoX, cantoY] = cantosDoLugar(lugarDaVista(nova), 0.15)[0]
    const tela = naTela((p) => Math.hypot(p.x - cantoX * G, p.y - cantoY * G) < 1)
    const cobertas = sumidas.filter((velha) => entra(nova, velha))
    expect(cobertas.length).toBeGreaterThan(0)
    expect(new Set(tela)).toEqual(new Set([...[...antes.values()].filter((c) => !cobertas.includes(c)), nova]))
  })

  it('ela não viu a nova: nada muda, nem quantas casas há', () => {
    expect(naTela(() => false)).toEqual([...antes.values()])
  })
})
