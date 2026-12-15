/**
 * CHUVA DE FOGO (mecânica 7, 15/12/2026): a regra e o GRÁFICO DO MOVIMENTO.
 * As pedras são amostradas a cada 0,1 s pela mesma conta que o desenho usa
 * (`pedrasNoInstante`), sem renderizar nada. O desenho do gráfico (SVG e
 * amostras) sai do `e2e/prova-chuva-de-fogo.spec.ts`, pela mesma conta.
 */
import { describe, expect, it } from 'vitest'
import { pointInPolygonInclusive } from '../lib/roomNesting'
import { danoDoCeuNaFicha, pedrasNoInstante, type PedraDeFogo } from './chuvaDeFogo'
import { createEmptyMap } from '../lib/mapFactory'
import type { ChuvaDeFogo, MapData, Region, RegionPoint } from '../types/map'

const G = 50
const LARGURA = 40 * G
const ALTURA = 30 * G
/** Uma casa fechada de 8 x 6 casas no meio do mapa. */
const CASA: RegionPoint[] = [
  { x: 14 * G, y: 10 * G },
  { x: 22 * G, y: 10 * G },
  { x: 22 * G, y: 16 * G },
  { x: 14 * G, y: 16 * G },
]
const VISTA = { x: 0, y: 0, largura: LARGURA, altura: ALTURA }
const dentroDaCasa = (p: RegionPoint): boolean => pointInPolygonInclusive(p, CASA, 0)

const VENTOS: Record<string, readonly [number, number]> = { calmo: [0, 0], leste: [0.8, 0], oeste: [-0.8, 0] }

/** As pedras de 0 a `segundos`, a cada 0,1 s: cada quadro com a lista da hora. */
function amostrar(vento: readonly [number, number], segundos: number, abrigada: (p: RegionPoint) => boolean): Array<{ t: number; pedras: PedraDeFogo[] }> {
  const quadros: Array<{ t: number; pedras: PedraDeFogo[] }> = []
  for (let i = 0; i <= segundos * 10; i += 1) {
    const t = 1000 + i / 10
    quadros.push({ t, pedras: pedrasNoInstante(t, { intensidade: 0.9, vento, grid: G, largura: LARGURA, altura: ALTURA }, VISTA, abrigada).map((p) => ({ ...p })) })
  }
  return quadros
}

/** O quanto cada pedra andou de lado entre dois quadros seguidos dela no ar (px). */
function andadasDeLado(quadros: ReturnType<typeof amostrar>): number[] {
  const antes = new Map<string, PedraDeFogo>()
  const andadas: number[] = []
  for (const { pedras } of quadros) {
    for (const pedra of pedras) {
      const chave = `${pedra.vaga}:${pedra.ciclo}`
      const anterior = antes.get(chave)
      if (pedra.fase === 'caindo' && anterior?.fase === 'caindo') andadas.push(pedra.x - anterior.x)
      antes.set(chave, pedra)
    }
  }
  return andadas
}

function mapaComChuva(fogo: ChuvaDeFogo, regioes: Region[] = []): MapData {
  return { ...createEmptyMap('m', 'M', 40, 30, G), ambiente: { chuvaDeFogo: fogo }, regions: regioes }
}

describe('chuva de fogo: a regra', () => {
  it('nada cai no abrigo: em 8 s de tempestade, nenhuma pedra nasce, cai ou marca dentro da casa', () => {
    const quadros = amostrar(VENTOS.leste, 8, dentroDaCasa)
    const todas = quadros.flatMap((q) => q.pedras)
    expect(todas.length).toBeGreaterThan(500)
    expect(todas.filter((p) => dentroDaCasa({ x: p.alvoX, y: p.alvoY }))).toEqual([])
    // Sem abrigo, a mesma conta põe pedra dentro da casa: o teste acima não passa por falta de pedra ali.
    expect(amostrar(VENTOS.leste, 8, () => false).flatMap((q) => q.pedras).some((p) => dentroDaCasa({ x: p.alvoX, y: p.alvoY }))).toBe(true)
  })

  it('"Dano" desligado não tira vida; ligado, só a céu aberto', () => {
    const casa: Region = { id: 'casa', points: CASA, tag: '', fillColor: '#000', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa', roof: true } as Region['room'] }
    const fora = { x: 3 * G, y: 3 * G }
    const dentro = { x: 18 * G, y: 13 * G }
    const desligado = mapaComChuva({ ligada: true, intensidade: 100, dano: { ligado: false, porTurno: 5 } }, [casa])
    expect(danoDoCeuNaFicha(desligado, fora)).toBe(0)
    const ligado = mapaComChuva({ ligada: true, intensidade: 100, dano: { ligado: true, porTurno: 5 } }, [casa])
    expect(danoDoCeuNaFicha(ligado, fora)).toBe(5)
    expect(danoDoCeuNaFicha(ligado, dentro)).toBe(0)
    expect(danoDoCeuNaFicha({ ...ligado, ambiente: { chuvaDeFogo: { ligada: false, intensidade: 100, dano: { ligado: true, porTurno: 5 } } } }, fora)).toBe(0)
  })
})

describe('chuva de fogo: o gráfico do movimento (0,1 s, sem renderizar)', () => {
  it('a queda inclina com o vento: para a direita no leste, para a esquerda no oeste, reta no calmo', () => {
    const porVento = Object.fromEntries(Object.entries(VENTOS).map(([nome, vento]) => [nome, amostrar(vento, 6, dentroDaCasa)]))
    const leste = andadasDeLado(porVento.leste)
    const oeste = andadasDeLado(porVento.oeste)
    const calmo = andadasDeLado(porVento.calmo)
    expect(leste.length).toBeGreaterThan(100)
    expect(leste.every((dx) => dx > 0)).toBe(true)
    expect(oeste.every((dx) => dx < 0)).toBe(true)
    expect(calmo.every((dx) => dx === 0)).toBe(true)
  })
})
