/**
 * OS PRÉDIOS NA CENA (Cidade viva, A2 e A3): a ordem pela base com o telhado erguido, o corte que vira no meio sem pular, o nó que
 * espera o telhado do outro desenhista, a troca de mapa e a imagem dos jogadores. Sem GPU: a pintura é um `Texture` vazio e roda quando o teste manda.
 */
import { Container, Texture, Ticker, type Renderer } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useMapStore } from '../../stores/mapStore'
import type { Region } from '../../types/map'
import type { EfeitosDosPredios } from '../../types/mapa/predios'
import { prediosParaDesenhar } from './prediosDaCena'
import { criarPrediosNoEditor } from './prediosNoEditor'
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
    m.passar(16)
    m.passar(CORTE_MS)
    expect(m.no('casa').visible).toBe(false)
    m.passar(1)
    expect(m.ticker.count).toBe(0)
  })

  it('com uma tarefa pesada entre o passo e o primeiro quadro, o corte ainda começa do começo', () => {
    const m = montar()
    m.desenhar([sala('casa', 2, 2)])
    m.renderer.definirEstados(new Map([['casa', 'fechado']]))
    m.renderer.definirEstados(new Map([['casa', 'aberto']]))
    m.passar(100)
    expect(emPe(m.no('casa')), 'a fachada ainda está de pé').toBeGreaterThan(0.6)
    m.passar(CORTE_MS)
    expect(m.no('casa').visible, 'e o corte acaba no tempo dele').toBe(false)
  })

  it('o prédio que saiu da lista espera o telhado ir embora; outro mapa limpa na hora e não destrói o telhado alheio', () => {
    const m = montar()
    m.desenhar([sala('casa', 2, 2), sala('outra', 10, 1)])
    const telhado = new Container()
    m.renderer.camadaDoTelhado('casa')?.addChild(telhado)
    m.desenhar([sala('outra', 10, 1)])
    m.passar(16)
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

  it('na imagem dos jogadores, o prédio da sala secreta some na hora, também quando era o único, e volta inteiro depois dela', () => {
    const [secreta, casa] = [sala('secreta', 2, 2), sala('casa', 10, 1)]
    const map = { ...createEmptyMap('m', 'M', 1000, 1000, G), regions: [secreta, casa], predios: EFEITOS }
    let imagem: { paraJogadores: boolean } | null = null
    const editor = criarPrediosNoEditor({
      sceneState: () => ({ ...useMapStore.getState(), map }),
      imagem: () => imagem,
      escala: () => 1,
      renderer: {} as Renderer, // as: só a subida da textura o usa, e sem canvas não há textura
      relogio: new Ticker(),
      aoMudar: () => undefined,
    })
    const comum = new Container()
    /** Tudo que se vê na camada: o relógio não anda entre o desenho e a foto. */
    const aVista = () => editor.camada.children.filter((c) => c.label.startsWith('predio:') && c.visible && c.alpha > 0).map((c) => c.label)
    const desenhar = (salas: Region[]) => editor.desenhar(salas, () => comum, comum)
    desenhar([secreta, casa])
    for (const daImagem of [[casa], []]) {
      imagem = { paraJogadores: true }
      desenhar(daImagem)
      expect(aVista()).toEqual(daImagem.map((s) => `predio:${s.id}`))
      imagem = null
      desenhar([secreta, casa])
      expect(aVista().sort()).toEqual(['predio:casa', 'predio:secreta'])
      for (const no of editor.camada.children) if (no.label.startsWith('predio:')) expect(emPe(no), 'sem corte pela metade na volta').toBe(1)
    }
    editor.destruir()
  })
})
