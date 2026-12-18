import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { mobiliarSala } from './aplicar'
import { gradeDaSala } from './gradeDaSala'
import { modeloDeInterior } from './modelos'
import { AJUSTES_PADRAO, type ReceitaDoArranjo } from './meusArranjos'
import { pedidoDaReceita } from './receita'
import { retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { variantesQueServem } from './variantes'

/*
 * "MEUS ARRANJOS" (18/12/2026): a receita guardada numa sala e aplicada em outra de outro tamanho dá o mesmo modelo e
 * a mesma versão, quando a versão serve; quando não serve, cai como hoje (uma das que servem) e o pedido diz que caiu.
 */

/** O Quarto "Casal com lareira" (Q1: medieval, médio ou rico, sala mínima 4x4), na vez 3, com os ajustes de fábrica. */
const RECEITA: ReceitaDoArranjo = { modeloId: 'quarto', variante: 'casalComLareira', vez: 3, epoca: 'medieval', padrao: 'medio', ajustes: AJUSTES_PADRAO }

function mapaDa(sala: SalaDeProva): MapData {
  return { ...createEmptyMap('m', 'M', 30, 30, sala.mapa.grid), regions: sala.mapa.regions, walls: sala.mapa.walls }
}

/** A receita na sala: as versões que servem (a mesma conta da tela, `versoesDaSala`), o pedido e o mobiliar. */
function aplicarNa(sala: SalaDeProva) {
  const map = mapaDa(sala)
  const grade = gradeDaSala(map, sala.salaId)
  const modelo = modeloDeInterior(RECEITA.modeloId)
  if (grade === null || modelo === undefined) throw new Error(`sem grade ou modelo na ${sala.nome}`)
  const servem = variantesQueServem(grade, modelo, RECEITA.epoca, RECEITA.padrao).map((v) => v.id)
  const { pedido, versaoCaiu } = pedidoDaReceita(RECEITA, { salaId: sala.salaId, modo: 'trocar' }, servem)
  let n = 0
  const resultado = mobiliarSala(map, pedido, () => `movel-${(n += 1)}`)
  return { servem, pedido, versaoCaiu, resultado }
}

describe('Meus arranjos: a receita em outra sala', () => {
  it('na 6x5 e na 9x7 dá o Quarto na mesma versão; na 3x3, onde ela não serve, cai para uma que serve', () => {
    const pequena = aplicarNa(salaDeProva({ nome: '6x5', pontos: retangulo(6, 5), portas: [{ aresta: 2, casa: 2 }] }))
    const grande = aplicarNa(salaDeProva({ nome: '9x7', pontos: retangulo(9, 7), portas: [{ aresta: 2, casa: 4 }, { aresta: 1, casa: 3 }] }))
    const casos: ReadonlyArray<readonly [string, ReturnType<typeof aplicarNa>]> = [['6x5', pequena], ['9x7', grande]]
    for (const [nome, r] of casos) {
      expect(r.versaoCaiu, `${nome}: a versão serve`).toBe(false)
      expect(r.pedido.modeloId, nome).toBe('quarto')
      expect(r.resultado.recusa, nome).toBeUndefined()
      expect(r.resultado.variante, `${nome}: a mesma versão`).toBe('casalComLareira')
      expect(r.resultado.vez, `${nome}: a mesma vez`).toBe(3)
      expect(r.resultado.postos.length, `${nome}: pôs móveis`).toBeGreaterThan(0)
    }

    const minuscula = aplicarNa(salaDeProva({ nome: '3x3', pontos: retangulo(3, 3), portas: [{ aresta: 2, casa: 1 }] }))
    expect(minuscula.servem, 'o Q1 pede 4x4').not.toContain('casalComLareira')
    expect(minuscula.versaoCaiu).toBe(true)
    expect(minuscula.pedido.opcoes?.variante, 'o pedido vai sem a versão').toBeUndefined()
    expect(minuscula.resultado.recusa).toBeUndefined()
    expect(minuscula.servem, 'caiu para uma que serve').toContain(minuscula.resultado.variante)
  })
})
