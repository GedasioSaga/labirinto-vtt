import { describe, expect, it } from 'vitest'
import { Container, Texture } from 'pixi.js'
import { comecarTelhadoDeForma } from '../texturas/formasDoTelhado/pintor'
import type { ImagemDoTelhado } from '../texturas/telhado'
import type { TelhadoDaSala } from '../types/mapa/telhados'
import { createTelhadosRenderer, type TexturaDoTelhado } from './telhadosRenderer'

/**
 * A FORMA DO TELHADO NO RENDERER (30/12/2026): com `telhado` na sala a pintura sai em fatias, com os mesmos bytes de pintar
 * de uma vez, e trocar a forma repinta uma vez só. Sem o campo nada muda: a telha segue numa tarefa só, com a mesma chave.
 */

const SALA = [
  { x: 100, y: 100 },
  { x: 356, y: 100 },
  { x: 356, y: 276 },
  { x: 100, y: 276 },
]
const BARRO = '#8a5a46'

function montar() {
  const tarefas: (() => void)[] = []
  const subidas: ImagemDoTelhado[] = []
  let relogio = 0
  const renderer = createTelhadosRenderer({
    agendar: (tarefa) => tarefas.push(tarefa),
    fatiaMs: 8,
    agoraDaPintura: () => (relogio += 1),
    subirTextura: (imagem): TexturaDoTelhado => {
      subidas.push(imagem)
      return { texture: new Texture(), origemX: imagem.origemX, origemY: imagem.origemY, escala: imagem.escala }
    },
  })
  const camada = new Container()
  return {
    subidas,
    /** Desenha a sala e roda as tarefas; devolve quantas foram. */
    desenhar(telhado?: TelhadoDaSala): number {
      renderer.desenhar([{ id: 'sala', points: SALA, modelo: 'telhas', cor: BARRO, camada, ...(telhado === undefined ? {} : { telhado, giro: 0 }) }], 'mapa', 64)
      let n = 0
      for (let tarefa = tarefas.shift(); tarefa !== undefined; tarefa = tarefas.shift()) {
        tarefa()
        n += 1
      }
      return n
    },
  }
}

describe('a forma do telhado no renderer', () => {
  it('pinta em fatias com os bytes de uma vez, repinta só quando a forma muda, e a sala sem forma segue numa tarefa só', () => {
    const m = montar()
    expect(m.desenhar(), 'sem forma: uma tarefa, como sempre').toBe(1)

    const casaDeVila: TelhadoDaSala = { forma: 'duasAguas', lucarnas: 2 }
    expect(m.desenhar(casaDeVila), 'com forma: uma tarefa por fatia').toBeGreaterThan(5)
    expect(m.subidas).toHaveLength(2)
    const deUmaVez = comecarTelhadoDeForma(SALA, { telhado: casaDeVila, chamine: false }, 'telhas', BARRO, 1, 64, 0)
    deUmaVez.pintarLinhas(Infinity)
    const emFatias = m.subidas[1].pixels
    expect(emFatias.length).toBe(deUmaVez.imagem.pixels.length)
    expect(deUmaVez.imagem.pixels.findIndex((byte, i) => byte !== emFatias[i]), 'os mesmos bytes').toBe(-1)

    // A fumaça e a janela apagada são postas por cima: não repintam nada.
    expect(m.desenhar({ ...casaDeVila, fumaca: true, lucarnasApagadas: true })).toBe(0)
    m.desenhar({ forma: 'pagode' })
    expect(m.subidas).toHaveLength(3)
    expect(m.desenhar(casaDeVila), 'a de antes ainda está guardada').toBe(0)
  })
})
