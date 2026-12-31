import { describe, expect, it } from 'vitest'
import { ESTADOS_DA_MEGA, MATERIAIS_DA_MEGA, TAMANHOS_DA_MEGA, TIPOS_DE_MEGA, type EntradaDaMega, type EscolhasDaMega, type TipoDeMega } from '../../types/mapa/megaestruturas'
import { buildRegionFromPoints } from '../../lib/drawingFactory'
import { createEmptyMap } from '../../lib/mapFactory'
import { comOTipoDeMega, LIMITES_DA_MEGA, MEGA_DE_FABRICA } from './escolhas'
import { comAMega, comAMegaRefeita, type MegaPosta } from './montar'
import { plantaDaMega } from './planta'
import { andarNaMega, GRADE, mapaDoMestre } from './robo.testkit'
import { semAMega } from './tirar'

/**
 * O ROBÔ DAS MEGAESTRUTURAS: 40 sementes de cada uma, com o tamanho, os andares, o estado, a entrada, o material, os canhões e as chaminés rodando
 * juntos. A ficha vai da entrada a cada visita e a cada porta de cada andar, por ponte e escada, sem ficar presa; nenhuma peça que barra nasce em
 * outra, numa parede ou no vão; parada ou em ruína, nada dela acende; nada do mestre muda, e tirar devolve o mapa.
 */
const SEMENTES = 40
const da = ([de, ate]: readonly [number, number], s: number): number => de + (s % (ate - de + 1))

function escolhasDaSemente(tipo: TipoDeMega, s: number): EscolhasDaMega {
  const { andares, canhoes, chamines } = LIMITES_DA_MEGA[tipo]
  return {
    ...comOTipoDeMega(MEGA_DE_FABRICA, tipo), semente: 97 * s + 5, tamanho: TAMANHOS_DA_MEGA[s % 3], estado: ESTADOS_DA_MEGA[Math.floor(s / 3) % 4], entrada: (s % 4) as EntradaDaMega, // as: o resto por 4 é uma das quatro
    material: MATERIAIS_DA_MEGA[Math.floor(s / 2) % 3], andares: da(andares, Math.floor(s / 3) + (s % 5)), canhoes: canhoes === null ? 0 : da(canhoes, s), chamines: chamines === null ? 0 : da(chamines, s), ...(tipo === 'barragem' ? { comportas: 2 + (s % 3) } : {}), hora: s % 2 === 0 ? 'dia' : 'noite',
  }
}

describe('as megaestruturas', () => {
  it('cabem, deixam a ficha chegar a toda porta de todo andar e saem sem rastro, em 40 sementes de cada uma', { timeout: 180_000 }, () => {
    const mestre = mapaDoMestre()
    const ruins = TIPOS_DE_MEGA.flatMap((tipo) => Array.from({ length: SEMENTES }, (_, s) => {
      const e = escolhasDaSemente(tipo, s)
      // De 5 em 5 a que se salva e se abre passa pelos quatro estados.
      return andarNaMega(mestre, e, s % 5 === 0).erros.map((erro) => `${tipo} ${e.tamanho} ${e.andares} andares ${e.estado} semente ${e.semente} entrada ${e.entrada}: ${erro}`)
    }).flat())
    expect(ruins).toEqual([])
  })

  it('não nascem por cima do que o mestre tem noutro andar, e o mapa que cresceu volta ao tamanho dele', () => {
    const inteira = (posta: MegaPosta | null): MegaPosta => {
      if (posta === null) throw new Error('não coube')
      return posta
    }
    let n = 0
    const novoId = (): string => `id-${(n += 1)}`
    const quadrado = (piso: number, x: number, y: number) => ({ ...buildRegionFromPoints(`porao${piso}`, [[x, y], [x + 8, y], [x + 8, y + 8], [x, y + 8]].map(([a, b]) => ({ x: a * GRADE, y: b * GRADE }))), piso })
    const longeDe = ({ map, mega }: MegaPosta, id: string): boolean => {
      const pontos = map.regions.find((r) => r.id === id)?.points ?? []
      return pontos.length === 4 && pontos.every((p) => p.x <= mega.x || p.x >= mega.x + mega.largura || p.y <= mega.y || p.y >= mega.y + mega.altura)
    }
    // A masmorra fica embaixo do campo vazio em que ela seria posta, e uma 2ª mais funda, onde só a de três andares chega.
    const doisAndares: EscolhasDaMega = { ...comOTipoDeMega(MEGA_DE_FABRICA, 'barragem'), tamanho: 'pequena', andares: 2 }
    const campo = { ...createEmptyMap('campo', 'Campo', 210, 130, GRADE), regions: [quadrado(-1, 100, 60), quadrado(-2, 30, 60)] }
    const posta = inteira(comAMega(campo, 0, doisAndares, plantaDaMega(doisAndares), { x: 80 * GRADE, y: 64 * GRADE }, novoId))
    expect(longeDe(posta, 'porao-1'), 'a galeria na masmorra').toBe(true)
    expect(longeDe(posta, 'porao-2'), 'o mais fundo não é dela').toBe(false)
    const tres: EscolhasDaMega = { ...doisAndares, andares: 3 }
    expect(longeDe(inteira(comAMegaRefeita(posta.map, posta.mega, tres, plantaDaMega(tres), novoId)), 'porao-2'), 'o andar novo na masmorra').toBe(true)

    const mestre = mapaDoMestre()
    const torre: EscolhasDaMega = { ...MEGA_DE_FABRICA, tamanho: 'pequena' }
    const pequena = inteira(comAMega(mestre, 0, torre, plantaDaMega(torre), { x: 0, y: 0 }, novoId))
    expect(pequena.map.width).toBeGreaterThan(mestre.width)
    const maior: EscolhasDaMega = { ...torre, tamanho: 'media' }
    const refeita = inteira(comAMegaRefeita(pequena.map, pequena.mega, maior, plantaDaMega(maior), novoId))
    expect(refeita.map.width, 'sem a faixa da de antes').toBe(mestre.width + 1 + refeita.mega.largura / GRADE)
    const { width, height } = semAMega(refeita.map, refeita.mega)
    expect([width, height]).toEqual([mestre.width, mestre.height])
  })
})
