import { describe, expect, it, vi } from 'vitest'
import { Container, Texture, Ticker } from 'pixi.js'
import { comecarTelhadoDeForma } from '../texturas/formasDoTelhado/pintor'
import type { ImagemDoTelhado } from '../texturas/telhado'
import type { Region } from '../types/map'
import type { TelhadoDaSala } from '../types/mapa/telhados'
import { telhadosDaCena } from './sombra/telhadosDaCena'
import { createTelhadosRenderer, type TelhadoParaDesenhar, type TexturaDoTelhado } from './telhadosRenderer'

// O gradiente da neve e o do brilho pedem um canvas de verdade, que o jsdom não tem.
vi.mock('./telhados/climaDosTelhados', () => ({ brilhoDoTelhado: () => 0xffffff, neveDoTelhado: () => 0xffffff, tintaMolhada: () => 0xffffff }))

/**
 * A FORMA DO TELHADO NO RENDERER (30/12/2026): com `telhado` na sala a pintura sai em fatias, com os mesmos bytes de pintar
 * de uma vez, e trocar a forma repinta uma vez só. Sem o campo nada muda: a telha segue numa tarefa só, com a mesma chave.
 * O que vai por cima (a neve, as janelas acesas, a fumaça) tem ordem fixa, e a janela só dá luz de um telhado à vista.
 */

const SALA = [
  { x: 100, y: 100 },
  { x: 356, y: 100 },
  { x: 356, y: 276 },
  { x: 100, y: 276 },
]
const BARRO = '#8a5a46'
const REGIAO: Region = { id: 'sala', points: SALA, tag: '', fillColor: '#123', fillPattern: 'solid', data: {} }
/** O relógio dos enfeites, que aqui não anda. */
const PARADO = new Ticker()

function montar() {
  const tarefas: (() => void)[] = []
  const subidas: ImagemDoTelhado[] = []
  let relogio = 0
  const renderer = createTelhadosRenderer({
    agendar: (tarefa) => tarefas.push(tarefa),
    fatiaMs: 8,
    agoraDaPintura: () => (relogio += 1),
    vivos: { ticker: { add: () => PARADO, remove: () => PARADO }, reducedMotion: () => true },
    subirTextura: (imagem): TexturaDoTelhado => {
      subidas.push(imagem)
      return { texture: new Texture(), origemX: imagem.origemX, origemY: imagem.origemY, escala: imagem.escala }
    },
  })
  const camada = new Container()
  /** Desenha as salas e roda as tarefas; devolve quantas foram. */
  function desenharTodos(salas: readonly (Partial<TelhadoParaDesenhar> & { id: string })[]): number {
    renderer.desenhar(salas.map((sala) => ({ points: SALA, modelo: 'telhas', cor: BARRO, camada, ...sala })), 'mapa', 64)
    let n = 0
    for (let tarefa = tarefas.shift(); tarefa !== undefined; tarefa = tarefas.shift()) {
      tarefa()
      n += 1
    }
    return n
  }
  /** O corpo do telhado e o que vai por cima dele, de baixo para cima. */
  const nosDoTopo = (em: Container, id: string): Container[] => em.children.find((no) => no.label === `telhado:${id}`)?.children[1]?.children ?? []
  return {
    renderer,
    camada,
    subidas,
    desenharTodos,
    desenhar: (telhado?: TelhadoDaSala): number => desenharTodos([{ id: 'sala', ...(telhado === undefined ? {} : { telhado, giro: 0 }) }]),
    nosDoTopo,
    noTopo: (em: Container, id: string): string[] => nosDoTopo(em, id).map((no) => no.label),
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

  it('ligar só a fumaça não troca o telhado, e a sala sem área não derruba os telhados seguintes', () => {
    const m = montar()
    m.desenharTodos([{ id: 'sala', chamine: true }])
    expect(m.desenharTodos([{ id: 'sala', chamine: true, telhado: { fumaca: true } }]), 'nada a repintar').toBe(0)
    expect(m.noTopo(m.camada, 'sala')).toContain('fumaca')
    const deUmaSala = (telhado?: TelhadoDaSala) => telhadosDaCena([{ ...REGIAO, room: { shape: 'rect', name: '', roof: true, chamine: true, telhado } }], [], () => 1, undefined, 64)[0].altura
    expect(deUmaSala({ fumaca: true, cataVento: true })).toBe(deUmaSala())
    // Mais deitado que o de fábrica nunca faz sombra mais comprida que ele.
    expect(deUmaSala({ inclinacao: 25 })).toBe(deUmaSala())
    expect(deUmaSala({ inclinacao: 50 })).toBeGreaterThan(deUmaSala())

    const naLinha = [0, 50, 200].map((x) => ({ x, y: 40 }))
    m.desenharTodos([{ id: 'riscada', points: naLinha, telhado: { forma: 'pagode' } }, { id: 'boa', telhado: { forma: 'pagode' } }])
    expect(m.camada.children.map((no) => no.label)).toContain('telhado:boa')
  })

  it('só dá luz o telhado à vista: nem o espiado, nem o de dentro, nem o do prédio aberto, nem dentro do prédio espiado', () => {
    const m = montar()
    const [espiados, deDentro, aberto, telhadoEspiado, telhadoAberto] = Array.from({ length: 5 }, () => new Container())
    espiados.addChild(new Container()).addChild(telhadoEspiado)
    aberto.addChild(telhadoAberto)
    aberto.visible = false
    const telhado: TelhadoDaSala = { forma: 'duasAguas', lucarnas: 2 }
    m.desenharTodos([
      { id: 'fora', telhado },
      { id: 'espiado', telhado, camada: espiados },
      { id: 'predioEspiado', telhado, camada: telhadoEspiado },
      { id: 'predioAberto', telhado, camada: telhadoAberto },
      { id: 'dentro', telhado, camada: deDentro },
    ])
    m.renderer.acenderJanelas(1)
    expect(m.renderer.luzesDasJanelas(espiados, deDentro).luzes.map((luz) => luz.id)).toEqual(['janela:fora:0', 'janela:fora:1'])
  })

  it('a neve fica embaixo do que se mexe e do que acende, e a imagem exportada sai com as janelas apagadas', () => {
    const m = montar()
    const telhado: TelhadoDaSala = { forma: 'duasAguas', lucarnas: 1, cataVento: true, fumaca: true }
    m.desenharTodos([{ id: 'sala', chamine: true, telhado }])
    m.renderer.acenderJanelas(1)
    const cobertura = () => ({ chuva: 1, neve: 1 })
    m.renderer.setClima({ niveis: { molhado: 0, neve: 1 }, cobertura })
    m.renderer.setClima({ niveis: { molhado: 1, neve: 1 }, cobertura })
    const DE_CIMA = ['brilhoDaChuva', 'neve', 'janelasAcesas', 'cataVento', 'fumaca']
    expect(m.noTopo(m.camada, 'sala').slice(1), 'nevou com o mapa aberto').toEqual(DE_CIMA)
    // Repintado com a neve já no chão: a mesma ordem.
    m.desenharTodos([{ id: 'sala', chamine: true, telhado: { ...telhado, beiral: 12 } }])
    expect(m.noTopo(m.camada, 'sala').slice(1), 'repintado com neve').toEqual(DE_CIMA)

    const aVista = () => m.nosDoTopo(m.camada, 'sala').filter((no) => no.visible).map((no) => no.label)
    m.renderer.naImagem(true)
    // A imagem redesenha a cena: o telhado vestido de novo também sai apagado.
    m.desenharTodos([{ id: 'sala', chamine: true, telhado: { ...telhado, beiral: 14 } }])
    expect(aVista()).not.toContain('janelasAcesas')
    m.renderer.naImagem(false)
    expect(aVista()).toContain('janelasAcesas')
  })
})
