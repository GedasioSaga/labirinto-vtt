/**
 * OS PRÉDIOS NA CENA (Cidade viva, A2 e A3): a ordem pela base com o telhado erguido, o corte que vira no meio sem pular, o nó que
 * espera o telhado do outro desenhista e a troca de mapa. Sem GPU: a pintura é um `Texture` vazio e roda quando o teste manda.
 */
import { Container, Texture, Ticker } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import type { Region } from '../../types/map'
import type { EfeitosDosPredios } from '../../types/mapa/predios'
import { prediosParaDesenhar } from './prediosDaCena'
import { criarPrediosRenderer } from './prediosRenderer'

const G = 50
const CORTE_MS = 200
const EFEITOS: EfeitosDosPredios = { corte: { ligado: true, valor: CORTE_MS } }

function sala(id: string, y0: number, andares: number): Region {
  const points = [
    { x: 0, y: y0 * G },
    { x: 6 * G, y: y0 * G },
    { x: 6 * G, y: (y0 + 4) * G },
    { x: 0, y: (y0 + 4) * G },
  ]
  return { id, points, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id, roof: true, predio: { andares, jeito: 'sobrado' } } }
}

function montar() {
  const ticker = new Ticker()
  let agora = 1000
  const tarefas: (() => void)[] = []
  const renderer = criarPrediosRenderer({
    movimento: { ticker, reducedMotion: () => false, now: () => agora },
    agendar: (tarefa) => tarefas.push(tarefa),
    pintar: () => new Texture(),
  })
  const camada = new Container()
  return {
    ticker,
    renderer,
    camada,
    desenhar: (salas: Region[], mapa = 'mapa') => renderer.desenhar(prediosParaDesenhar({ walls: [], grid: G }, salas, () => camada), mapa, G, EFEITOS),
    pintarTudo() {
      while (tarefas.length > 0) tarefas.shift()?.()
    },
    passar(ms: number) {
      agora += ms
      ticker.update(agora)
    },
    no(id: string): Container {
      const no = camada.children.find((c) => c.label === `predio:${id}`)
      if (no === undefined) throw new Error(`sem ${id}`)
      return no
    },
  }
}

/** A dobra da primeira face: quanto da fachada está de pé. */
const emPe = (no: Container): number => no.children[0]?.children[0]?.scale.y ?? NaN

describe('os prédios na cena', () => {
  it('quem está mais ao sul fica na frente, o telhado sobe a altura da parede e a pintura igual sai uma vez', () => {
    const m = montar()
    m.desenhar([sala('sul', 10, 3), sala('norte', 2, 1)])
    m.camada.sortChildren()
    expect(m.camada.children.map((c) => c.label)).toEqual(['predio:norte', 'predio:sul'])
    // Média = 0,8 casa por andar: 3 andares erguem o telhado 2,4 casas.
    expect(m.renderer.camadaDoTelhado('sul')?.position.y).toBeCloseTo(-3 * 0.8 * G)
    expect(m.renderer.camadaDoTelhado('casa comum')).toBeNull()
    m.pintarTudo()
    expect(m.renderer.pintadas()).toBe(2)
    m.desenhar([sala('sul', 10, 3), sala('norte', 2, 1)])
    m.pintarTudo()
    expect(m.renderer.pintadas()).toBe(2)
    expect(m.ticker.count, 'o mapa que abre não anima').toBe(0)
  })

  it('o corte vira no meio sem pular; no fim o prédio some e o relógio para', () => {
    const m = montar()
    m.desenhar([sala('casa', 2, 2)])
    m.renderer.definirEstados(new Map([['casa', 'fechado']]))
    m.renderer.definirEstados(new Map([['casa', 'aberto']]))
    m.passar(CORTE_MS / 4)
    const noMeio = emPe(m.no('casa'))
    expect(noMeio).toBeGreaterThan(0)
    expect(noMeio).toBeLessThan(1)
    m.renderer.definirEstados(new Map([['casa', 'fechado']]))
    m.passar(1)
    expect(Math.abs(emPe(m.no('casa')) - noMeio), 'virou de onde estava').toBeLessThan(0.1)
    m.passar(CORTE_MS)
    expect(emPe(m.no('casa'))).toBe(1)
    m.renderer.definirEstados(new Map([['casa', 'aberto']]))
    m.passar(CORTE_MS)
    expect(m.no('casa').visible).toBe(false)
    m.passar(1)
    expect(m.ticker.count).toBe(0)
  })

  it('o prédio que saiu da lista espera o telhado ir embora; outro mapa limpa na hora e não destrói o telhado alheio', () => {
    const m = montar()
    m.desenhar([sala('casa', 2, 2), sala('outra', 10, 1)])
    const telhado = new Container()
    m.renderer.camadaDoTelhado('casa')?.addChild(telhado)
    m.desenhar([sala('outra', 10, 1)])
    m.passar(CORTE_MS * 2)
    expect(m.no('casa').destroyed, 'o telhado dele ainda está sumindo').toBe(false)
    telhado.removeFromParent()
    m.passar(16)
    expect(m.camada.children.map((c) => c.label)).toEqual(['predio:outra'])
    m.renderer.camadaDoTelhado('outra')?.addChild(telhado)
    m.desenhar([], 'outro mapa')
    expect(m.camada.children).toHaveLength(0)
    expect(telhado.destroyed).toBe(false)
  })
})
