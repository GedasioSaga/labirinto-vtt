/**
 * SOM PELA PORTA (ideia 7), os ARCOS em volta da ficha dela (protótipo, fotos 2, 3, 4, 5 e 8): voltados para o lado de
 * onde o som chega e mais arcos com mais volume (`arcosDoSom` de `regras/somPelaPorta.ts`). Lê só o lado e o volume do
 * `somPelaPorta` que ela já recebeu: nada de sala. O som que vaza pela parede da sala secreta vem sem lado e não ganha
 * arco (foto 6), só a frase embaixo do mapa.
 *
 * O desenho mora numa camada da tela (acima do mundo e da névoa), como o pulso da própria ficha, e segue a ficha pelo
 * `world.toGlobal`. Parado, nada redesenha: o relógio só refaz quando a ficha, a câmera ou a lista mudam (o desenho
 * sob pedido, `pixi/desenhoSobPedido.ts`, continua dormindo). Sem pulsar, de propósito: o pulso desenharia todo quadro.
 * `data-arcos-do-som` no host do canvas diz o que está desenhado ("lado:arcos", "a" no fim = abafado), para a prova.
 */
import { Graphics, type Application, type Container, type Ticker } from 'pixi.js'
import { arcosDoSom, type ArcoDoSom } from '../../regras/somPelaPorta'
import type { SomPelaPortaNoFio } from '../../net/protocoloDoSomPelaPorta'
import type { Scene } from './cena'

/** O azul do protótipo (`Arte.arcos`). */
const COR_DOS_ARCOS = 0x8fb8ea
/** Meia abertura de cada arco, em radianos (o protótipo abre 1 rad). */
const MEIA_ABERTURA = 0.5
/** Folga entre a borda da ficha e o 1º arco, e entre os arcos, em casas (0,78 e 0,26 casa no protótipo, ficha de 0,5). */
const FOLGA_DO_PRIMEIRO = 0.28
const ENTRE_ARCOS = 0.26
const ESPESSURA_EM_CASAS = 0.11
const ESPESSURA_MINIMA_PX = 2
/** O abafado sai tracejado: traço e vão, em radianos. */
const TRACO = 0.16
const VAO = 0.12
const ALFA_CLARO = 0.95
const ALFA_ABAFADO = 0.6

export interface ArcosDoSomNaCena {
  /** A lista que chegou, as fichas dela e a grade do mapa. Chamar a cada tela nova; a mesma lista não refaz nada. */
  mostrar(lista: readonly SomPelaPortaNoFio[] | undefined, fichas: readonly string[], grade: number): void
  destruir(): void
}

interface ContextoDosArcos {
  app: Pick<Application, 'stage'> & { ticker: Pick<Ticker, 'add' | 'remove'> }
  world: Container
  scene: Pick<Scene, 'tokenViews' | 'camera'>
  /** Fica logo acima desta camada da tela (o pulso da própria ficha). */
  acimaDe: Container
  el: HTMLElement
}

function desenharArco(g: Graphics, x: number, y: number, raio: number, inicio: number, fim: number, abafado: boolean): void {
  if (!abafado) {
    g.moveTo(x + raio * Math.cos(inicio), y + raio * Math.sin(inicio)).arc(x, y, raio, inicio, fim)
    return
  }
  for (let a = inicio; a < fim; a += TRACO + VAO) {
    const ate = Math.min(fim, a + TRACO)
    g.moveTo(x + raio * Math.cos(a), y + raio * Math.sin(a)).arc(x, y, raio, a, ate)
  }
}

export function criarArcosDoSomNaCena(ctx: ContextoDosArcos): ArcosDoSomNaCena {
  const camada = new Graphics()
  camada.label = 'arcosDoSom'
  camada.eventMode = 'none'
  ctx.app.stage.addChildAt(camada, ctx.app.stage.getChildIndex(ctx.acimaDe) + 1)
  let arcos: ArcoDoSom[] = []
  let fichas: readonly string[] = []
  let grade = 0
  let ultimaLista: readonly SomPelaPortaNoFio[] | undefined
  /** O que foi desenhado por último: igual, o quadro não é refeito. */
  let desenhado = ''

  const redesenhar = (): void => {
    const pontos: { x: number; y: number; raio: number }[] = []
    if (arcos.length > 0) {
      for (const id of fichas) {
        const view = ctx.scene.tokenViews.get(id)
        if (view === undefined || !view.wrapper.visible) continue
        const at = ctx.world.toGlobal(view.wrapper.position)
        pontos.push({ x: at.x, y: at.y, raio: view.radius * ctx.scene.camera.scale })
      }
    }
    const escala = ctx.scene.camera.scale
    const chave = `${pontos.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.raio.toFixed(1)}`).join(';')}|${escala}|${grade}|${arcos.map((a) => `${a.lado}${a.arcos}${a.abafado ? 'a' : ''}`).join(',')}`
    if (chave === desenhado) return
    desenhado = chave
    camada.clear()
    if (pontos.length === 0) return
    const casa = grade * escala
    for (const arco of arcos) {
      const meio = (arco.lado * Math.PI) / 4 - Math.PI / 2
      for (const p of pontos) {
        for (let i = 0; i < arco.arcos; i++) desenharArco(camada, p.x, p.y, p.raio + casa * (FOLGA_DO_PRIMEIRO + i * ENTRE_ARCOS), meio - MEIA_ABERTURA, meio + MEIA_ABERTURA, arco.abafado)
      }
      camada.stroke({ width: Math.max(ESPESSURA_MINIMA_PX, casa * ESPESSURA_EM_CASAS), color: COR_DOS_ARCOS, alpha: arco.abafado ? ALFA_ABAFADO : ALFA_CLARO, cap: 'round' })
    }
  }

  ctx.app.ticker.add(redesenhar)
  return {
    mostrar(lista, minhas, g) {
      fichas = minhas
      grade = g
      if (lista === ultimaLista) return
      ultimaLista = lista
      arcos = arcosDoSom(lista ?? [])
      ctx.el.dataset.arcosDoSom = arcos.map((a) => `${a.lado}:${a.arcos}${a.abafado ? 'a' : ''}`).join(' ')
    },
    destruir() {
      ctx.app.ticker.remove(redesenhar)
      delete ctx.el.dataset.arcosDoSom
      camada.destroy()
    },
  }
}
