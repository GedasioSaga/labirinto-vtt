/**
 * QUANDO A MESA CONHECE UMA CASA POR DENTRO (P31), nas stores de verdade: a cada tela que sai, a ponte pede as marcas. O mestre
 * abriu uma casa e a porta dela segue trancada; aqui se confere, por jeito de a ficha chegar ou passar, se a marca entra.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { segurarNoArrasto } from '../pixi/canvas/ponteiro/arrastoDaFicha'
import { casasAbertas } from '../regras/cidade/abertas'
import { cantosNoMundo, casaPorDentro, comACasaAberta } from '../regras/cidade/abrirCasa'
import { mapaDeUmBairro } from '../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../regras/cidade/modelos'
import { semAventura } from '../net/visaoDeTeste/visaoDeTeste.fixture'
import { ligarSinalDeGesto, useMapStore } from '../stores/mapStore'
import type { MapData, RegionPoint, Token } from '../types/map'
import { casasNoApp } from './casasNoApp'

const G = 50
/** Ana e Bia jogam, o lobo é a companheira que a Bia levou, e o Zeca é do mestre. */
const DA_MESA = new Set(['ana', 'bia', 'lobo'])

let contador = 0
const id = (): string => `n-${(contador += 1)}`

describe('a casa que só o mestre abriu e a ficha', () => {
  const bairro = mapaDeUmBairro(5, { aperto: 1, tamanho: 0 }, G)
  const [casa] = [...(bairro.cidade?.casas ?? [])].sort((a, b) => Math.hypot(a[X] - 30, a[Y] - 25) - Math.hypot(b[X] - 30, b[Y] - 25))
  const comCasa = comACasaAberta(bairro, casa, casaPorDentro({ c: casa, grade: G, grid: G, epoca: 'medieval' }, id), id)
  const dentro: RegionPoint = { x: casa[X] * G, y: casa[Y] * G }
  const [, , direita, esquerda] = cantosNoMundo(casa, G)
  /** Na linha que entra pela frente: `vezes` 1 é a parede da frente; -1, a de trás. */
  const naLinha = (vezes: number): RegionPoint => ({ x: dentro.x + ((direita.x + esquerda.x) / 2 - dentro.x) * vezes, y: dentro.y + ((direita.y + esquerda.y) / 2 - dentro.y) * vezes })
  const [NA_FRENTE, ATRAS] = [naLinha(3), naLinha(-3)]
  const ficha = (quem: string, { x, y }: RegionPoint, extra: Partial<Token> = {}): Token => ({ id: quem, characterId: null, name: quem, x, y, size: 1, image: null, ...extra })

  let noGesto = false
  let desligar = (): void => undefined
  const loja = () => useMapStore.getState()
  const conhecida = (): boolean => casasAbertas(loja().map).some((a) => a.c[N] === casa[N] && a.mostrada === true)
  /** Uma tela sai para a mesa. Sai também no meio do arrasto: a de outra jogadora, a do relógio. */
  const tela = (): void => casasNoApp.marcarVistas(() => DA_MESA)
  const abrirCena = (tokens: Token[], map: MapData = comCasa): void => {
    segurarNoArrasto([])
    loja().loadMap({ ...map, tokens })
    tela()
  }
  const arrastar = (passos: readonly (() => void)[], soltar: () => void = () => undefined): void => {
    const antes = loja().map
    noGesto = true
    for (const passo of passos) {
      passo()
      tela()
    }
    soltar()
    loja().commitDragHistory(antes)
    noGesto = false
    segurarNoArrasto([])
    tela()
  }
  const comCtrl = (quem: string, { x, y }: RegionPoint) => () => loja().moveTokenLive(quem, x, y, true)

  beforeEach(() => {
    semAventura()
    desligar = ligarSinalDeGesto(() => noGesto)
  })
  afterEach(() => {
    noGesto = false
    segurarNoArrasto([])
    desligar()
  })

  it('passar por cima não conta: só o lugar onde a ficha é solta', () => {
    const ana = ficha('ana', NA_FRENTE)
    const bia = ficha('bia', naLinha(4))
    const passar = (quem: string) => [comCtrl(quem, naLinha(0.5)), comCtrl(quem, dentro), comCtrl(quem, ATRAS)]
    const casos: Record<string, () => void> = {
      'com o Ctrl, e a outra jogadora na rua': () => {
        abrirCena([ana, bia])
        arrastar(passar('ana'))
      },
      'a ficha de duas casas': () => {
        abrirCena([{ ...ana, size: 2 }])
        arrastar(passar('ana'))
      },
      'a companheira': () => {
        abrirCena([ana, ficha('lobo', naLinha(4))])
        arrastar(passar('lobo'))
      },
      'a bordo de um veículo': () => {
        abrirCena([ficha('carroca', NA_FRENTE, { size: 2, veiculo: { lugares: 4, passageiros: ['ana'] } }), ana])
        arrastar(passar('carroca'))
        // O veículo atravessa com o Ctrl; quem vai a bordo é segurada pela parede e desce na rua.
        expect(loja().map.tokens.map(({ id: quem, x, y }) => ({ quem, x, y }))).toEqual([{ quem: 'carroca', ...ATRAS }, { quem: 'ana', ...NA_FRENTE }])
      },
      'o arrasto de várias': () => {
        abrirCena([ana, bia])
        loja().setSelection([{ kind: 'token', id: 'ana' }, { kind: 'token', id: 'bia' }])
        arrastar([-0.5, -2, -1.5, -2].map((vezes) => () => loja().moveSelectionLive((NA_FRENTE.x - dentro.x) * (vezes / 3), (NA_FRENTE.y - dentro.y) * (vezes / 3))))
      },
      'desistir com o Esc lá dentro': () => {
        abrirCena([ana])
        const antes = loja().map
        arrastar([comCtrl('ana', dentro)], () => loja().cancelDragLive(antes))
      },
      'o NPC do mestre solto lá dentro': () => {
        abrirCena([ana, ficha('zeca', NA_FRENTE)])
        arrastar([comCtrl('zeca', dentro)])
      },
      'casa que ninguém abriu': () => {
        abrirCena([ana], bairro)
        arrastar([comCtrl('ana', dentro)])
      },
    }
    for (const [caso, fazer] of Object.entries(casos)) {
      fazer()
      expect(conhecida(), caso).toBe(false)
    }
  })

  it('a ficha que fica lá dentro, e a porta aberta, mostram a casa', () => {
    const ana = ficha('ana', NA_FRENTE)
    const casos: Record<string, () => void> = {
      'solta lá dentro': () => {
        abrirCena([ana])
        arrastar([comCtrl('ana', ATRAS), comCtrl('ana', dentro)])
        // Ela viu: desfazer o arrasto não apaga o que já foi para a tela dela.
        loja().undo()
        expect(loja().map.tokens[0]).toMatchObject(NA_FRENTE)
      },
      'a ficha de duas casas solta lá dentro': () => {
        abrirCena([{ ...ana, size: 2 }])
        arrastar([comCtrl('ana', dentro)])
      },
      'a companheira solta lá dentro': () => {
        abrirCena([ana, ficha('lobo', ATRAS)])
        arrastar([comCtrl('lobo', dentro)])
      },
      'posta lá de uma vez (Reunir, Mandar para…)': () => {
        abrirCena([ana])
        loja().applyPlayerChange((m) => ({ ...m, tokens: m.tokens.map((t) => ({ ...t, ...dentro })) }))
        tela()
      },
      'aberta com ela já em cima do telhado': () => {
        abrirCena([{ ...ana, ...dentro }], bairro)
        loja().loadMap({ ...comCasa, tokens: loja().map.tokens })
        tela()
      },
      'a porta da rua aberta': () => {
        abrirCena([ana])
        loja().abrirPortaDaCasa(casa[N])
        tela()
      },
    }
    for (const [caso, fazer] of Object.entries(casos)) {
      fazer()
      expect(conhecida(), caso).toBe(true)
    }
  })
})
