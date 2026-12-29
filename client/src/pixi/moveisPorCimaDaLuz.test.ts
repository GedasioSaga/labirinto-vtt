import { Container, Graphics } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { criarMovel } from '../lib/mobilia'
import type { Prop, TipoMobilia } from '../types/map'
import { andaresDaLuz, sincronizarPorAndar } from './moveisPorCimaDaLuz'

/*
 * O NOME DA PLACA E QUEM ESTÁ NA FRENTE DELA (28/12/2026): na tela da jogadora a letra saía por cima do objeto que tapa a
 * placa. Vermelho antes, com um desenho só: o caixote depois da placa ficava embaixo do nome.
 */

const movel = (tipo: TipoMobilia, id: string, x: number, y: number): Prop => criarMovel(tipo, { x, y }, 50, id)
const placa = movel('placaDeRua', 'placa', 300, 300)
const naFrente = movel('caixa', 'naFrente', 305, 310)
const longe = movel('caixa', 'longe', 700, 300)

/** O nó das luzes com uma luz por peça que brilha, e o que cada desenho pintou. */
function cena(): { no: Container; mostra: (props: readonly Prop[]) => readonly string[] } {
  const no = new Container()
  const luzes = new Map<string, Container>()
  const pintados = new Map<Container, string>()
  const chamas = {
    colocar: (prop: { id: string; mobilia?: string }) => {
      if (prop.mobilia !== 'placaDeRua') return null
      const luz = luzes.get(prop.id) ?? new Container({ label: `luz ${prop.id}` })
      luzes.set(prop.id, luz)
      return luz
    },
    podar: (ids: ReadonlySet<string>) => {
      for (const [id, luz] of luzes) if (!ids.has(id)) { luz.destroy(); luzes.delete(id) }
    },
  }
  const pintar = (desenho: Graphics, lista: readonly Prop[]): number => {
    pintados.set(desenho, lista.map((p) => p.id).join('+'))
    return lista.length
  }
  return {
    no,
    mostra: (props) => {
      sincronizarPorAndar(chamas, no, andaresDaLuz(props, undefined), { tela: { cameraScale: 1 }, pintar })
      return no.children.map((c) => (c instanceof Graphics ? (pintados.get(c) ?? '?') : c.label))
    },
  }
}

describe('o que fica por cima da luz', () => {
  it('o objeto na frente da placa cobre o nome; o de trás e o de longe, não', () => {
    const { mostra } = cena()
    expect(mostra([placa, naFrente, longe])).toEqual(['luz placa', 'naFrente'])
    // Atrás da placa, ou sem encostar nela: a tela é a de antes, sem desenho a mais.
    expect(mostra([naFrente, placa, longe])).toEqual(['luz placa'])
    expect(andaresDaLuz([naFrente, placa, longe], undefined)).toHaveLength(1)
    // O encanamento comum, um por cima do outro, é um desenho só: brilha a versão que solta vapor, e não o tipo dela.
    const canos = Array.from({ length: 6 }, (_, i) => movel('cano', `cano ${i}`, 300 + i * 40, 300))
    expect(andaresDaLuz(canos, undefined)).toHaveLength(1)
    expect(andaresDaLuz(canos.map((cano, i) => (i === 2 ? { ...cano, mobiliaVersao: 'juntaVazando' } : cano)), undefined)).toHaveLength(2)
  })

  it('quem está na frente do que subiu sobe junto, e uma segunda placa por cima acende por cima', () => {
    const { mostra } = cena()
    const segunda = movel('placaDeRua', 'segunda', 306, 312)
    const porUltimo = movel('caixa', 'porUltimo', 320, 330)
    expect(mostra([placa, naFrente, segunda, porUltimo, longe])).toEqual(['luz placa', 'naFrente+segunda', 'luz segunda', 'porUltimo'])
    // Tirou o que estava na frente: os desenhos de cima somem.
    expect(mostra([placa, longe])).toEqual(['luz placa'])
  })

  it('na vista 3/4 conta o que a peça sobe: o armário ao sul tapa a placa que a pegada dele não toca', () => {
    const armario = movel('estanteDeLivros', 'armario', 300, 345)
    const separados = placa.y + placa.height / 2 < armario.y - armario.height / 2
    expect(separados).toBe(true)
    expect(andaresDaLuz([armario, placa], 'tres-quartos').map((andar) => andar.map((p) => p.id))).toEqual([['placa'], ['armario']])
  })
})
