import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { buildRoomFromDraft } from '../../lib/drawingFactory'
import type { MapData, Wall } from '../../types/map'
import { alcasDoTraco, curvaPorPontos, saidaDaCorda, type Ponto } from './conta'
import {
  abrirVaoNaCurva, alcasDaParede, apagarTrechoDaCurva, comCurvasInteiras, comMaisUmPonto, comPontaDaCurva, comQuantoCurva, curvarParede, endireitarACurva, linhaDaParede,
  pedacosDaParede, porPortaNaCurva, quantoCurva, semPortaNaCurva,
} from './noMapa'

/** A CURVA DA PAREDE e as trocas dela no mapa. As situações da jogadora moram em `lib/nevoa/paredeCurva.jogadora.test.ts`. */

const CASA = 64
const PORTA = { open: false, locked: false, kind: 'normal' } as const

const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({
  id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, wallKind: 'exterior', thickness: 'medium', lineStyle: 'straight',
})
const mapaCom = (...walls: Wall[]): MapData => ({ ...createEmptyMap('m', 'Mapa', 40, 40, CASA), walls })
const mapaComSala = (): MapData => {
  const { region, walls } = buildRoomFromDraft('sala', ['norte', 'leste', 'sul', 'oeste'], { x: 640, y: 640 }, { x: 1280, y: 1024 })
  return { ...createEmptyMap('m', 'Mapa', 40, 40, CASA), regions: [region], walls }
}
const longe = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y)
/** De ponta a ponta sem buraco: cada pedaço começa onde o anterior acaba. */
const semBuraco = (walls: readonly Wall[]): boolean => walls.slice(1).every((w, i) => w.x1 === walls[i].x2 && w.y1 === walls[i].y2)
/** Todo pedaço da Sala em cima do lado que ele diz ser. */
const presasNoContorno = (map: MapData): boolean => {
  const { points } = map.regions[0]
  return map.walls.every((w) => {
    if (w.regionEdgeIndex === undefined) return false
    const a = points[w.regionEdgeIndex]
    const b = points[(w.regionEdgeIndex + 1) % points.length]
    return [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }].every((p) => Math.abs(saidaDaCorda(a, b, p)) < 0.51 && longe(p, a) <= longe(a, b) + 0.51 && longe(p, b) <= longe(a, b) + 0.51)
  })
}

describe('a conta da curva', () => {
  it.each([
    ['sem alça, é a reta', [], false, 2],
    ['a alça em cima da corda, é a reta', [{ x: 320, y: 0 }], false, 2],
    ['barriga rasa, poucos pedaços', [{ x: 320, y: 20 }], false, 9],
    ['barriga funda, mais pedaços', [{ x: 320, y: 300 }], false, 40],
    ['arco de círculo, com o Shift', [{ x: 320, y: 320 }], true, 40],
    ['três alças, no teto de 64', [{ x: 100, y: 500 }, { x: 320, y: -500 }, { x: 540, y: 500 }], false, 66],
  ])('%s', (_nome, alcas: Ponto[], arco, noMaximo) => {
    const { pontos, alcas: marcadas } = curvaPorPontos({ x: 0, y: 0 }, alcas, { x: 640, y: 0 }, CASA, arco)
    expect(pontos[0]).toEqual({ x: 0, y: 0 })
    expect(pontos.at(-1)).toEqual({ x: 640, y: 0 })
    expect(pontos.length).toBeLessThanOrEqual(noMaximo)
    expect(marcadas.map((i) => pontos[i])).toEqual(pontos.length === 2 ? [] : alcas)
  })

  it('o arco do Shift fica todo no círculo dos três pontos', () => {
    const { pontos } = curvaPorPontos({ x: 0, y: 0 }, [{ x: 320, y: 320 }], { x: 640, y: 0 }, CASA, true)
    for (const p of pontos) expect(longe(p, { x: 320, y: 0 })).toBeCloseTo(320, 1)
  })

  it('o traço à mão vira poucas alças que não se afastam dele', () => {
    const traco = Array.from({ length: 200 }, (_, i) => ({ x: i * 6, y: Math.sin(i / 25) * 150 + Math.sin(i * 1.7) * 2 }))
    const alcas = alcasDoTraco(traco, CASA / 6, CASA)
    expect(alcas.length).toBeLessThanOrEqual(8)
    const { pontos } = curvaPorPontos(traco[0], alcas, traco[199], CASA)
    for (const p of traco) expect(Math.min(...pontos.map((q) => longe(p, q)))).toBeLessThan(CASA / 2)
  })
})

describe('a parede curva no mapa', () => {
  const reta = mapaCom(parede('a', 0, 0, 640, 0), parede('vizinha', 640, 0, 640, 400))
  const curva = curvarParede(reta, 'a', [{ x: 320, y: 160 }])

  it('curvar passa pela mão, guarda as pontas e o id, e volta a ser a mesma reta', () => {
    const pedacos = pedacosDaParede(curva.walls, 'a')
    expect(pedacos.length).toBeGreaterThan(5)
    expect(pedacos[0]).toMatchObject({ id: 'a', x1: 0, y1: 0 })
    expect(pedacos.at(-1)).toMatchObject({ x2: 640, y2: 0 })
    expect(semBuraco(pedacos)).toBe(true)
    expect(alcasDaParede(pedacos).pontos).toEqual([{ x: 320, y: 160 }])
    expect(quantoCurva(pedacos)).toBe(50)
    expect(curva.walls.find((w) => w.id === 'vizinha')).toBe(reta.walls[1])
    expect(endireitarACurva(curva, 'a')).toEqual(reta)
  })

  it('a régua muda só a barriga; "Mais um ponto" para em três e quase não mexe na forma', () => {
    const doOutroLado = pedacosDaParede(comQuantoCurva(curva, 'a', -25).walls, 'a')
    expect(alcasDaParede(doOutroLado).pontos).toEqual([{ x: 320, y: -80 }])
    const comTres = comMaisUmPonto(comMaisUmPonto(curva, 'a'), 'a')
    expect(alcasDaParede(pedacosDaParede(comTres.walls, 'a')).pontos).toHaveLength(3)
    expect(comMaisUmPonto(comTres, 'a')).toBe(comTres)
    const linha = linhaDaParede(pedacosDaParede(curva.walls, 'a'))
    for (const p of linhaDaParede(pedacosDaParede(comTres.walls, 'a'))) expect(Math.min(...linha.slice(1).map((q, i) => Math.abs(saidaDaCorda(linha[i], q, p)) + (longe(p, q) > longe(linha[i], q) + 1 ? 99 : 0)))).toBeLessThan(CASA / 10)
  })

  it('puxar a ponta gira e estica a curva junto', () => {
    const girada = pedacosDaParede(comPontaDaCurva(curva, 'a', 1, { x: 0, y: 640 }).walls, 'a')
    expect(alcasDaParede(girada).pontos).toEqual([{ x: -160, y: 320 }])
  })

  it('a porta entra reta, do tamanho certo, sem buraco; tirada, a curva volta a ser uma só', () => {
    const comPorta = porPortaNaCurva(curva, 'a', { x: 200, y: 160 }, 64, PORTA)
    const pedacos = pedacosDaParede(comPorta.walls, 'a')
    const porta = pedacos.find((w) => w.door !== null)
    expect(semBuraco(pedacos)).toBe(true)
    expect(porta === undefined ? 0 : longe({ x: porta.x1, y: porta.y1 }, { x: porta.x2, y: porta.y2 })).toBeCloseTo(64, 1)
    const recurvada = pedacosDaParede(curvarParede(comPorta, 'a', [{ x: 320, y: 60 }]).walls, 'a')
    expect(recurvada.filter((w) => w.door !== null)).toHaveLength(1)
    expect(semBuraco(recurvada)).toBe(true)
    const semEla = pedacosDaParede(semPortaNaCurva(comPorta, porta?.id ?? '').walls, 'a')
    expect(semEla.every((w) => w.door === null) && semBuraco(semEla)).toBe(true)
    expect(semEla.at(-1)).toMatchObject({ x2: 640, y2: 0 })
  })

  it('o vão e a borracha deixam duas paredes, cada uma por si', () => {
    for (const aberta of [abrirVaoNaCurva(curva, 'a', { x: 320, y: 160 }, 64), apagarTrechoDaCurva(curva, 'a', { x: 320, y: 160 }, 32)]) {
      const daEsquerda = pedacosDaParede(aberta.walls, 'a')
      const daDireita = aberta.walls.filter((w) => w.id !== 'vizinha' && !daEsquerda.includes(w))
      expect(daEsquerda.length).toBeGreaterThan(1)
      expect(new Set(daDireita.map((w) => w.curva?.id)).size).toBe(1)
      expect(daDireita[0].curva?.id).not.toBe(daEsquerda[0].curva?.id)
      const fim = daEsquerda[daEsquerda.length - 1]
      expect(longe({ x: fim.x2, y: fim.y2 }, { x: daDireita[0].x1, y: daDireita[0].y1 })).toBeCloseTo(64, -0.5)
    }
  })

  it('o que muda num pedaço vale para a parede inteira, e a porta só acompanha o desenho', () => {
    const comPorta = porPortaNaCurva(curva, 'a', { x: 200, y: 160 }, 64, PORTA)
    const pintada = { ...comPorta, walls: comPorta.walls.map((w) => (w.id === 'a' ? { ...w, color: '#123456', janela: true } : w)) }
    const pedacos = pedacosDaParede(comCurvasInteiras(comPorta, pintada).walls, 'a')
    expect(pedacos.every((w) => w.color === '#123456' && (w.janela === true) === (w.door === null))).toBe(true)
    const deVolta = { ...pintada, walls: comCurvasInteiras(comPorta, pintada).walls.map((w) => (w.id === 'a' ? { ...comPorta.walls[0], x1: w.x1 } : w)) }
    expect(comCurvasInteiras({ ...comPorta, walls: comCurvasInteiras(comPorta, pintada).walls }, deVolta).walls.some((w) => 'color' in w || 'janela' in w)).toBe(false)
  })
})

describe('a Sala com um lado curvo', () => {
  const sala = mapaComSala()

  it.each(['norte', 'leste', 'sul', 'oeste'])('curvar o lado %s leva o contorno e deixa as outras paredes nos lados delas', (lado) => {
    const [alvo] = pedacosDaParede(sala.walls, lado)
    const meio = { x: (alvo.x1 + alvo.x2) / 2 + 90, y: (alvo.y1 + alvo.y2) / 2 + 90 }
    const curva = curvarParede(sala, lado, [meio])
    const pedacos = pedacosDaParede(curva.walls, lado)
    expect(curva.regions[0].points).toHaveLength(3 + pedacos.length)
    expect(curva.regions[0].points).toContainEqual(meio)
    expect(curva.regions[0].points[0]).toEqual(sala.regions[0].points[0])
    expect(presasNoContorno(curva)).toBe(true)
    expect(curva.regions[0].room?.shape).toBe('polygon')
    const comPorta = porPortaNaCurva(curva, lado, meio, 64, PORTA)
    expect(presasNoContorno(comPorta)).toBe(true)
    const porta = comPorta.walls.find((w) => w.door !== null)
    expect(presasNoContorno(semPortaNaCurva(comPorta, porta?.id ?? ''))).toBe(true)
    // Endireitada, a Sala volta a ser o retângulo de antes, com as alças de canto.
    expect(endireitarACurva(curva, lado)).toEqual(sala)
  })

  it('o vão na curva tira a parede e deixa o chão no contorno', () => {
    const curva = curvarParede(sala, 'norte', [{ x: 960, y: 500 }])
    const aberta = abrirVaoNaCurva(curva, 'norte', { x: 960, y: 500 }, 64)
    expect(presasNoContorno(aberta)).toBe(true)
    expect(aberta.regions[0].points).toContainEqual({ x: 960, y: 500 })
    expect(aberta.regions[0].points.length).toBeGreaterThan(aberta.walls.length)
  })
})
