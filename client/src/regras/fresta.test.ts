import { describe, expect, it } from 'vitest'
import { conferirPasso, montarMapaDosBlocos } from '../lib/batalha/blocos'
import { planejarCaminhada } from '../lib/cliqueParaAndar'
import { findTokenPath } from '../lib/collision'
import { createEmptyMap } from '../lib/mapFactory'
import { describeBlockedMove, validateTokenMove, type TokenMoveResult } from '../lib/moveValidation'
import type { DoorState, MapData, Token, Wall } from '../types/map'

// A sala desenhada com o mouse, medida na tela em 27/12/2026: zoom de 174%, cada ponta parando 9 px (a 1ª) e 14 px (a 2ª)
// antes do canto. A ficha entrava pela diagonal nos 8 cantos.

const CASA = 64

function parede(id: string, x1: number, y1: number, x2: number, y2: number, mais: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...mais }
}

const DE_9_PX: Wall[] = [
  parede('norte', 901.1, 192.1, 1146.6, 192.1),
  parede('leste', 1151.7, 197.3, 1151.7, 442.8),
  parede('sul', 1146.6, 448, 901.1, 448),
  parede('oeste', 895.9, 442.8, 895.9, 197.3),
]
const DE_14_PX: Wall[] = [
  parede('norte-2', 1288.3, 192.1, 1528.1, 192.1),
  parede('leste-2', 1536.1, 197.3, 1536.1, 442.8),
  parede('sul-2', 1528.1, 448, 1288.3, 448),
  parede('oeste-2', 1280.3, 442.8, 1280.3, 197.3),
]

/** Os quatro cantos da sala de 4x4 casas que começa em `x` (a linha de cima em y = 192), com o lado de dentro de cada um. */
const cantos = (x: number): readonly { x: number; y: number; dx: number; dy: number }[] => [
  { x, y: 192, dx: 1, dy: 1 },
  { x: x + 256, y: 192, dx: -1, dy: 1 },
  { x: x + 256, y: 448, dx: -1, dy: -1 },
  { x, y: 448, dx: 1, dy: -1 },
]

const FECHADA: DoorState = { open: false, locked: false, kind: 'normal' }
const ABERTA: DoorState = { ...FECHADA, open: true }

/** Uma parede deitada em y = 192, de x = 0 a 640, com o meio (de `largura` px em volta de x = 288, o centro da casa 4) trocado por `trecho`. */
function comVao(largura: number, trecho: Partial<Wall> | null): Wall[] {
  const [de, ate] = [288 - largura / 2, 288 + largura / 2]
  return [parede('a', 0, 192, de, 192), parede('b', ate, 192, 640, 192), ...(trecho === null ? [] : [parede('meio', de, 192, ate, 192, trecho)])]
}

describe('a fresta entre duas paredes', () => {
  it('a sala desenhada à mão não deixa passar pelo canto, em qualquer tamanho de casa; ponta solta, quina, vão e porta estreita passam', () => {
    for (const escala of [1, 0.5]) {
      const casa = CASA * escala
      const reduzir = (w: Wall): Wall => ({ ...w, x1: w.x1 * escala, y1: w.y1 * escala, x2: w.x2 * escala, y2: w.y2 * escala })
      const passa = (de: [number, number], ate: [number, number], paredes: readonly Wall[]): boolean =>
        findTokenPath({ x: de[0] * escala, y: de[1] * escala }, { x: ate[0] * escala, y: ate[1] * escala }, paredes.map(reduzir), casa) !== null
      const entram: string[] = []
      for (const [sala, x0] of [[DE_9_PX, 896], [DE_14_PX, 1280]] as const) {
        for (const { x, y, dx, dy } of cantos(x0)) {
          if (passa([x - dx * 32, y - dy * 32], [x + dx * 32, y + dy * 32], sala)) entram.push(`${x},${y}`)
        }
      }
      expect(entram, `casa de ${casa} px`).toEqual([])

      expect(passa([32, 96], [96, 32], [parede('solta', 64, 0, 64, 64)]), 'rente à ponta solta').toBe(true)
      expect(passa([864, 224], [928, 160], DE_9_PX), 'por fora da quina').toBe(true)
      expect(passa([288, 160], [288, 224], comVao(10, null)), 'vão de 10 px').toBe(false)
      expect(passa([288, 160], [288, 224], comVao(32, null)), 'vão de meia casa').toBe(true)
      expect(passa([288, 160], [288, 224], comVao(64, null)), 'vão de 1 casa').toBe(true)
      expect(passa([288, 160], [288, 224], comVao(16, { door: ABERTA })), 'porta aberta de 16 px').toBe(true)
      expect(passa([288, 160], [288, 224], comVao(16, { blocksMove: false })), 'trecho que deixa passar').toBe(true)
      const deTraves = parede('de traves', 288, 192, 288, 256, { door: ABERTA })
      expect(passa([284, 160], [284, 224], [...comVao(16, null), deTraves]), 'vão de 16 px com uma porta aberta que só termina nele').toBe(false)
    }
  })

  it('a jogadora de fora não entra; quem já está dentro da sala sem porta sai e não volta; na batalha o vão também segura', () => {
    const [norte, leste, sul, oeste] = DE_9_PX
    if (norte === undefined || leste === undefined || sul === undefined || oeste === undefined) throw new Error('a sala tem 4 paredes')
    const FORA = { x: 864, y: 160 }
    const DENTRO = { x: 928, y: 224 }
    const andar = (walls: Wall[], de: { x: number; y: number }, para: { x: number; y: number }): TokenMoveResult => {
      const ficha: Token = { id: 't', characterId: null, name: 't', x: de.x, y: de.y, size: 1, image: null }
      const map: MapData = { ...createEmptyMap('m', 'M', 40, 20, CASA), tokens: [ficha], walls }
      return validateTokenMove(map, { playerId: 'p', tokenId: 't', ...para }, { p: ['t'] })
    }
    const recusa = { ok: false, reason: 'wall' }

    expect(andar(DE_9_PX, FORA, DENTRO)).toEqual(recusa)
    expect(andar(DE_9_PX, DENTRO, FORA)).toEqual({ ok: true, ...FORA })

    // A porta do lado sul: a saída é ela. A secreta conta como parede, senão a recusa diria que há porta ali.
    const comPorta = (door: DoorState): Wall[] => [norte, leste, oeste, parede('sul-a', 1146.6, 448, 1056, 448), parede('porta', 1056, 448, 992, 448, { door }), parede('sul-b', 992, 448, 901.1, 448)]
    expect(andar(comPorta(FECHADA), DENTRO, FORA)).toEqual(recusa)
    expect(andar(comPorta({ ...FECHADA, secret: true }), DENTRO, FORA)).toEqual({ ok: true, ...FORA })

    // O mapa todo murado também é um lugar sem porta: a sala dá para ele, e ele não dá para a sala.
    const muro = [parede('m1', 64, 64, 2496, 64), parede('m2', 2496, 64, 2496, 1216), parede('m3', 2496, 1216, 64, 1216), parede('m4', 64, 1216, 64, 64)]
    expect(andar([...DE_9_PX, ...muro], DENTRO, FORA)).toEqual({ ok: true, ...FORA })
    expect(andar([...DE_9_PX, ...muro], FORA, DENTRO)).toEqual(recusa)

    // Masmorra: o lugar em volta tem portas (e uma trancada, para o depósito menor) e nenhuma dá para a sala. Ela sai mesmo assim.
    const TRANCADA: DoorState = { ...FECHADA, locked: true }
    const deposito = [parede('d1', 1600, 64, 1600, 608), parede('d2', 1600, 608, 1600, 672, { door: TRANCADA }), parede('d3', 1600, 672, 1600, 1216)]
    expect(andar([...DE_9_PX, ...muro, ...deposito], DENTRO, FORA)).toEqual({ ok: true, ...FORA })

    // Casa de dois cômodos com porta só na divisa: nenhuma dá para a rua, e dos dois se sai pelo canto.
    const doisComodos = (door: DoorState): Wall[] => [
      parede('n', 901, 192, 1403, 192), parede('l', 1408, 197, 1408, 443), parede('s', 1403, 448, 901, 448), parede('o', 896, 443, 896, 197),
      parede('d1', 1152, 192, 1152, 288), parede('d2', 1152, 288, 1152, 352, { door }), parede('d3', 1152, 352, 1152, 448),
    ]
    const [NO_OUTRO, FORA_DO_OUTRO] = [{ x: 1376, y: 224 }, { x: 1440, y: 160 }]
    for (const door of [FECHADA, ABERTA, TRANCADA]) {
      expect(andar(doisComodos(door), DENTRO, FORA)).toEqual({ ok: true, ...FORA })
      expect(andar(doisComodos(door), NO_OUTRO, FORA_DO_OUTRO)).toEqual({ ok: true, ...FORA_DO_OUTRO })
      expect(andar(doisComodos(door), FORA_DO_OUTRO, NO_OUTRO)).toEqual(recusa)
    }

    // A sala que usa a beira do mapa como parede.
    const naBeira = [parede('l', 256, 0, 256, 251), parede('s', 251, 256, 0, 256)]
    expect(andar(naBeira, { x: 224, y: 224 }, { x: 288, y: 288 })).toEqual({ ok: true, x: 288, y: 288 })
    expect(andar(naBeira, { x: 288, y: 288 }, { x: 224, y: 224 })).toEqual(recusa)

    // O losango: a parede a 45 graus passa pelo meio exato das casinhas, e a sala não pode se ler como rua por isso.
    const losango = [parede('a', 805, 485, 955, 635), parede('b', 955, 645, 805, 795), parede('c', 795, 795, 645, 645), parede('d', 645, 635, 795, 485)]
    const [NO_LOSANGO, ACIMA_DELE] = [{ x: 800, y: 544 }, { x: 800, y: 448 }]
    expect(andar(losango, NO_LOSANGO, ACIMA_DELE)).toEqual({ ok: true, ...ACIMA_DELE })
    expect(andar(losango, ACIMA_DELE, NO_LOSANGO)).toEqual(recusa)

    // A saída não leva a outra sala: na mesma quina há uma com porta, e quem sai da sem porta vai para a rua.
    const [de, ate] = [{ x: 1120, y: 416 }, { x: 1184, y: 480 }]
    for (const [door, lado] of [[TRANCADA, 256], [TRANCADA, 384], [FECHADA, 384]] as const) {
      const [x, y] = [1152 + lado, 448 + lado]
      const outraSala = [
        parede('n', 1158, 448, x, 448), parede('l1', x, 448, x, 512), parede('l2', x, 512, x, 576, { door }), parede('l3', x, 576, x, y),
        parede('s', x, y, 1152, y), parede('o', 1152, y, 1152, 454),
      ]
      expect(andar([...DE_9_PX, ...outraSala], de, ate), `sala de ${lado} px`).toEqual(recusa)
      expect(andar([...DE_9_PX, ...outraSala], DENTRO, FORA)).toEqual({ ok: true, ...FORA })
    }

    // O CLIQUE PARA ANDAR sai pela mesma fresta, para a casa ao lado e para longe, e o host aceita cada trecho.
    const clicar = (walls: Wall[], de: { x: number; y: number }, para: { x: number; y: number }): string => {
      const ficha: Token = { id: 't', characterId: null, name: 't', x: de.x, y: de.y, size: 1, image: null }
      const map: MapData = { ...createEmptyMap('m', 'M', 40, 20, CASA), tokens: [ficha], walls }
      const tudo = [{ x: 0, y: 0 }, { x: 2560, y: 0 }, { x: 2560, y: 1280 }, { x: 0, y: 1280 }]
      const plano = planejarCaminhada(map, ficha, para, { explored: undefined, vision: [tudo], concealed: [] })
      if (plano.tipo === 'aviso') return plano.motivo
      let aqui = de
      for (const trecho of plano.trechos) {
        const passo = andar(walls, aqui, trecho)
        if (!passo.ok) return `o host recusou ${trecho.x},${trecho.y}: ${passo.reason}`
        aqui = { x: passo.x, y: passo.y }
      }
      return `${aqui.x},${aqui.y}`
    }
    const NO_MEIO = { x: 1056, y: 352 }
    const LONGE = { x: 480, y: 800 }
    for (const sala of [DE_9_PX, doisComodos(FECHADA)]) {
      expect(clicar(sala, DENTRO, FORA)).toBe('864,160')
      expect(clicar(sala, NO_MEIO, LONGE)).toBe('480,800')
      expect(clicar(sala, FORA, DENTRO)).toBe('caminho_desconhecido')
    }
    expect(clicar(comPorta(FECHADA), DENTRO, FORA)).toBe('caminho_desconhecido')

    // Parada em cima da fresta, anda para os dois lados.
    const NA_FRESTA = { x: 898.5, y: 194.7 }
    for (const para of [FORA, DENTRO]) expect(andar(DE_9_PX, NA_FRESTA, para)).toEqual({ ok: true, ...para })

    // O arrasto do mestre para, e o aviso sabe que foi a fresta.
    const doMestre = describeBlockedMove(FORA, DENTRO, DE_9_PX, CASA)
    expect(doMestre).toMatchObject({ reason: 'fresta', opensPath: false })
    expect(['norte', 'oeste']).toContain(doMestre?.wallId)

    // MODO BATALHA: o passo reto pelo vão não encosta em parede nenhuma.
    const passo = (largura: number): string => conferirPasso(montarMapaDosBlocos(comVao(largura, null), CASA, 10, 10), { col: 4, row: 2 }, { col: 4, row: 3 })
    expect(passo(10)).toBe('parede')
    expect(passo(64)).toBe('livre')
  })
})
