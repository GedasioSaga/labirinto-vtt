import { describe, expect, it } from 'vitest'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, Prop, Token } from '../../types/map'
import { mobiliarSala, type PedidoDoInterior } from './aplicar'
import { retangulo, salaDeProva, type PortaDeProva } from './salasDeProva.fixture'

// O OUTRO CAMINHO (24/12/2026, conferência do item 17): 25 de 1.500 salas saíam com 0 móvel no 1º clique e a tela dizia
// "nenhum móvel coube", porque o caminho entre as portas reservava todo encosto; e o templo saía com os bancos só de um
// lado. As salas são as da conferência, com a vez em que cada uma saía vazia.

const GRADE = 64

interface Caso {
  readonly modelo: string
  readonly lados: readonly [number, number]
  readonly portas: readonly PortaDeProva[]
  readonly vez: number
  readonly opcoes: PedidoDoInterior['opcoes']
}

const porta = (aresta: number, casa: number): PortaDeProva => ({ aresta, casa })

const VAZIAS: readonly Caso[] = [
  { modelo: 'escritorio', lados: [7, 3], portas: [porta(2, 5), porta(3, 0), porta(3, 2), porta(1, 2)], vez: 165, opcoes: { epoca: 'medieval', padrao: 'medio', quantidade: 'media' } },
  { modelo: 'templo', lados: [4, 8], portas: [porta(0, 0), porta(2, 3), porta(1, 1), porta(3, 7)], vez: 594, opcoes: { epoca: 'medieval', padrao: 'medio', quantidade: 'pouca' } },
  { modelo: 'banheiro', lados: [8, 8], portas: [porta(0, 7), porta(1, 5), porta(2, 5), porta(1, 0)], vez: 703, opcoes: { epoca: 'moderno', padrao: 'medio', quantidade: 'pouca' } },
  { modelo: 'paiol', lados: [7, 8], portas: [porta(2, 1), porta(2, 6), porta(0, 0), porta(1, 1)], vez: 382, opcoes: { epoca: 'moderno', padrao: 'pobre', quantidade: 'cheia' } },
]

function mapaDo(caso: Caso): { map: MapData; salaId: string } {
  const { mapa, salaId } = salaDeProva({ nome: caso.modelo, pontos: retangulo(...caso.lados), portas: caso.portas })
  return { map: { ...createEmptyMap('m-prova', 'Prova', 40, 40, GRADE), ...mapa }, salaId }
}

/** Os móveis de pé que o clique pôs. */
function moveisDe(map: MapData, salaId: string, caso: Caso): Prop[] {
  let n = 0
  const r = mobiliarSala(map, { salaId, modeloId: caso.modelo, modo: 'trocar', vez: caso.vez, opcoes: caso.opcoes }, () => `posto-${(n += 1)}`)
  const postos = new Set(r.postos)
  return r.map.props.filter((p) => postos.has(p.id) && !ehMovelDoChao(p.mobilia))
}

/** A ficha de tamanho 1 no meio do `movel`: onde ele caiu quando ela não estava lá. */
const fichaEm = (movel: Prop, n: number): Token => ({ id: `ficha-${n}`, characterId: null, name: `Ficha ${n}`, x: movel.x, y: movel.y, size: 1, image: null, color: '#ffaa00' })

/** O móvel cobre o ponto? Vale para os móveis destas salas, todos a 0, 90, 180 ou 270 graus. */
function cobre(p: Prop, ponto: { readonly x: number; readonly y: number }): boolean {
  const deitado = Math.round((p.rotation ?? 0) / 90) % 2 !== 0
  const [w, h] = deitado ? [p.height, p.width] : [p.width, p.height]
  return Math.abs(p.x - ponto.x) < w / 2 && Math.abs(p.y - ponto.y) < h / 2
}

describe('Mobiliar acha outro caminho', () => {
  it('a sala com 4 portas não sai vazia, nada cai em cima das fichas dela, e os bancos do templo ficam dos dois lados', () => {
    for (const caso of VAZIAS) {
      const { map, salaId } = mapaDo(caso)
      const nome = `${caso.modelo} ${caso.lados.join('x')}`
      const vazia = moveisDe(map, salaId, caso)
      expect(vazia.length, nome).toBeGreaterThanOrEqual(2)
      const fichas = vazia.slice(0, 2).map(fichaEm)
      const comGente = moveisDe({ ...map, tokens: fichas }, salaId, caso)
      expect(comGente.length, `${nome} com 2 fichas`).toBeGreaterThanOrEqual(1)
      expect(fichas.filter((f) => comGente.some((p) => cobre(p, f))), `${nome}: fichas embaixo de móvel`).toEqual([])
    }
    const templo: Caso = { modelo: 'templo', lados: [7, 14], portas: [porta(0, 0), porta(2, 6)], vez: 1, opcoes: { epoca: 'moderno', padrao: 'medio', quantidade: 'media' } }
    const { map, salaId } = mapaDo(templo)
    const moveis = moveisDe(map, salaId, templo)
    const altar = moveis.find((p) => p.mobilia === 'altar')
    const doLado = (lado: number): number => moveis.filter((p) => p.mobilia === 'bancoCorrido' && Math.sign(p.x - (altar?.x ?? 0)) === lado).length
    expect(altar, 'o altar está na sala').toBeDefined()
    expect(doLado(-1), 'os bancos de um lado').toBeGreaterThanOrEqual(2)
    expect(doLado(1), 'os bancos do outro').toBeGreaterThanOrEqual(2)
  })
})
