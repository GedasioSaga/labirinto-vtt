import { describe, expect, it } from 'vitest'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { ateAFace, barra, cantos, contarChegada, distancia, portasDaSemente, separa } from './aceiteNoMundo.testkit'
import { mobiliarSala } from './aplicar'
import { arranjar, type QuantidadeDoInterior } from './arranjo'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import { QUINTAL } from './modelos/anexos'
import { conferirSala } from './regua/faltas'
import { formaDeL, GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'

/*
 * O ACEITE DA ARRUMAÇÃO DO QUINTAL (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/quintal.md` que
 * se medem com as peças de hoje, no MUNDO: o poço ao pé do muro e nunca no meio (QU-2), a horta num bloco só no canto
 * (QU-3), nada em cima do que está plantado, o jardim com a peça do meio e os canteiros em volta (QU-10, QU-11), os quatro
 * quintais, nada sobreposto e toda peça e porta com caminho. Mais a régua do Mobiliar (antes já passava em 99,3%: aqui
 * o que melhora é a sala dizer o que é).
 */

const SEMENTES = 40
const SALAS: readonly (readonly [number, number])[] = [[6, 5], [8, 6], [11, 8]]
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const QUANTIDADES: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']
const SEM_FALTA_NA_REGUA = 0.97
/** O que vai no meio do jardim. */
const DO_MEIO: ReadonlySet<string> = new Set(['chafariz', 'estatua', 'relogioDeSol', 'laranjeiraEmCanteiro'])

const quantidadeDa = (s: number): QuantidadeDoInterior => QUANTIDADES[(s + Math.floor(s / 3)) % 3]
const sala = (s: number, w: number, h: number, emL: boolean): SalaDeProva =>
  salaDeProva({ nome: `${w}x${h}`, pontos: emL ? formaDeL(w, h) : retangulo(w, h), portas: emL ? [{ aresta: 5, casa: 1 + (s % 3) }] : portasDaSemente(s, w, h) }, { material: 'madeira', thickness: 'medium' })

/** Qual dos quatro quintais saiu, pelas peças. */
function qualQuintal(pecas: readonly PecaPosta[]): string {
  const tem = (tipo: string): boolean => pecas.some((p) => p.tipo === tipo)
  if (tem('churrasqueira')) return 'gramado'
  if (!tem('poco')) return pecas.filter((p) => p.tipo === 'canteiroDeFlores').length > 1 ? 'jardim' : 'nenhum'
  return tem('cerca') || tem('espantalho') ? 'horta' : 'patio'
}

describe('a arrumação do quintal', () => {
  it('põe o poço no muro, a horta em bloco no canto e o jardim em cruz, com o plantado livre, e passa na régua', { timeout: 120_000 }, () => {
    const defeitos: Record<string, number> = { pocoNoMeio: 0, hortaPartida: 0, hortaLongeDoMuro: 0, emCimaDoPlantado: 0, jardimSemMeio: 0, sobreposta: 0, portaSemCaminho: 0, semChegada: 0 }
    const quintais = new Map<string, number>()
    for (let s = 1; s <= SEMENTES; s += 1) {
      for (const [w, h, emL] of [...SALAS.map(([a, b]) => [a, b, false] as const), [10, 9, true] as const]) {
        const p = sala(s, w, h, emL)
        const grade = gradeDaSala(p.mapa, 'sala')
        if (grade === null) throw new Error(`sem grade: ${p.nome}`)
        for (const epoca of EPOCAS) {
          const { pecas } = arranjar(grade, QUINTAL, { semente: s, epoca, padrao: PADROES[Math.floor(s / 3) % 3], quantidade: quantidadeDa(s), enfeites: false })
          const meio = { x: 3 + w / 2, y: 2 + h / 2 }
          const firmes = pecas.filter(barra)
          const plantado = pecas.filter((q) => ehMovelDoChao(q.tipo))
          const qual = qualQuintal(pecas)
          quintais.set(qual, (quintais.get(qual) ?? 0) + 1)
          for (const q of pecas) if (q.tipo === 'poco' && !emL && Math.hypot(q.x / GRADE_DE_PROVA - meio.x, q.y / GRADE_DE_PROVA - meio.y) < 1.4) defeitos.pocoNoMeio += 1
          const hortas = pecas.filter((q) => q.tipo === 'horta')
          if (hortas.length > 1 && hortas.some((q) => !hortas.some((r) => r !== q && distancia(cantos(q), cantos(r)) <= 0.3))) defeitos.hortaPartida += 1
          if (hortas.length > 0 && Math.min(...hortas.flatMap((q) => cantos(q).map((c) => ateAFace(c, p.mapa.walls)))) > 0.3) defeitos.hortaLongeDoMuro += 1
          if (plantado.some((q) => firmes.some((r) => !separa(cantos(q), cantos(r))))) defeitos.emCimaDoPlantado += 1
          if (qual === 'jardim' && !emL && !pecas.some((q) => DO_MEIO.has(q.tipo) && Math.hypot(q.x / GRADE_DE_PROVA - meio.x, q.y / GRADE_DE_PROVA - meio.y) < 0.6)) defeitos.jardimSemMeio += 1
          firmes.forEach((q, i) => {
            if (firmes.slice(i + 1).some((r) => !separa(cantos(q), cantos(r)))) defeitos.sobreposta += 1
          })
          const chegada = contarChegada(grade, pecas)
          defeitos.portaSemCaminho += chegada.portaSemCaminho
          defeitos.semChegada += chegada.semChegada
        }
      }
    }
    expect(defeitos).toEqual(Object.fromEntries(Object.keys(defeitos).map((k) => [k, 0])))
    // Os quatro quintais saem, e nenhum toma mais da metade das salas.
    const total = SEMENTES * 4 * EPOCAS.length
    for (const qual of ['patio', 'horta', 'jardim', 'gramado']) {
      expect((quintais.get(qual) ?? 0) / total, qual).toBeGreaterThanOrEqual(0.1)
      expect((quintais.get(qual) ?? 0) / total, qual).toBeLessThanOrEqual(0.5)
    }

    for (const [w, h] of SALAS) {
      let boas = 0
      for (let s = 1; s <= SEMENTES; s += 1) {
        const p = sala(s, w, h, false)
        const epoca = EPOCAS[s % 2]
        const mapa = { ...createEmptyMap('m', 'Prova', (w + 7) * GRADE_DE_PROVA, (h + 5) * GRADE_DE_PROVA, GRADE_DE_PROVA), regions: p.mapa.regions, walls: p.mapa.walls }
        let n = 0
        const r = mobiliarSala(mapa, { salaId: 'sala', modeloId: 'quintal', modo: 'trocar', vez: s, opcoes: { epoca, padrao: PADROES[Math.floor(s / 3) % 3], quantidade: quantidadeDa(s) } }, () => `p${(n += 1)}`)
        if (conferirSala({ mapa: r.map, salaId: 'sala', modelo: 'quintal', epoca })?.length === 0) boas += 1
      }
      expect(boas / SEMENTES, `${w}x${h} sem falta na régua`).toBeGreaterThanOrEqual(SEM_FALTA_NA_REGUA)
    }
  })
})
