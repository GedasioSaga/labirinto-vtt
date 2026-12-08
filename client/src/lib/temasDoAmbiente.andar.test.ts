/**
 * TEMA SINCRONIZADO (pedido do dono de 07/12/2026: "se um muda o outro muda,
 * só que em configurações tem mais opções"). A barra dos andares e
 * "Configurar > Ambiente" gravam pelo mesmo caminho (`comTemaDoAndar`) e leem
 * o mesmo tema (`temaDoPiso` do andar da tela); "Usar em todos os andares"
 * passa o tema do andar ao mapa e tira o próprio de cada andar.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Stair } from '../types/map'
import { createEmptyMap } from './mapFactory'
import { comTemaDoAndar, comTemaDoAndarEmTodos, temaDoPiso } from './temasDoAmbiente'

/** A escada que leva ao 1º piso: o mapa passa a ter andares (`temPisos`). */
const ESCADA: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 100, y1: 100, x2: 100, y2: 150 }], stepWidth: 50, levaAoPiso: 1 }

function mapa(extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap('tema-andar', 'Torre', 20, 20, 64), ...extra }
}

describe('o tema do andar da tela, o mesmo na barra e no painel', () => {
  it('com andares grava no andar (a barra e o painel no mesmo lugar); sem andares grava no mapa; "Usar em todos" tira os próprios', () => {
    // Com andares: a barra escolhe Tocha no 1º piso, o painel muda a força dele; o térreo e o mapa não mudam.
    const torre = mapa({ stairs: [ESCADA], tema: { id: 'frio' } })
    const pelaBarra = comTemaDoAndar(torre, 1, { id: 'tocha' })
    expect(temaDoPiso(pelaBarra, 1)).toEqual({ id: 'tocha' })
    const peloPainel = comTemaDoAndar(pelaBarra, 1, { id: 'tocha', forca: 0.3 })
    expect(temaDoPiso(peloPainel, 1)).toEqual({ id: 'tocha', forca: 0.3 })
    expect(peloPainel.tema).toEqual({ id: 'frio' })
    expect(temaDoPiso(peloPainel, 0)).toEqual({ id: 'frio' })
    // Normal no painel (que manda `undefined`) é este andar sem tema, não "segue o mapa".
    expect(temaDoPiso(comTemaDoAndar(peloPainel, 0, undefined), 0)).toEqual({ id: 'normal' })

    // "Usar em todos os andares" do 1º piso: o mapa fica com a Tocha a 30%, e nenhum andar com o próprio.
    const todos = comTemaDoAndarEmTodos(peloPainel, 1)
    expect(todos.tema).toEqual({ id: 'tocha', forca: 0.3 })
    expect('temasDosPisos' in todos).toBe(false)
    expect(temaDoPiso(todos, 0)).toEqual({ id: 'tocha', forca: 0.3 })
    expect(comTemaDoAndarEmTodos(todos, 0)).toBe(todos)

    // Sem andares: o tema do mapa, como antes; um próprio que sobrou no térreo sai, para o que se vê ser o gravado.
    const casa = mapa({ temasDosPisos: [{ piso: 0, tema: { id: 'escuro' } }] })
    const comNoite = comTemaDoAndar(casa, 0, { id: 'noite' })
    expect(comNoite.tema).toEqual({ id: 'noite' })
    expect('temasDosPisos' in comNoite).toBe(false)
    expect('tema' in comTemaDoAndar(comNoite, 0, undefined)).toBe(false)
  })
})
