import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { ateAFace, barra, cantos, contarChegada, costasDoDesenho, faixaAtras, meioDoLado, portasDaSemente, separa } from './aceiteNoMundo.testkit'
import { mobiliarSala } from './aplicar'
import { arranjar, type QuantidadeDoInterior } from './arranjo'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import { ESTABULO } from './modelos/anexos'
import { conferirSala } from './regua/faltas'
import { formaDeL, GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'

/*
 * O ACEITE DA ARRUMAÇÃO DO ESTÁBULO (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/estabulo.md`
 * que se medem com as peças de hoje, no MUNDO: a baia de costas na parede com 1 casa livre na frente (ES-1, ES-2), as
 * baias que a área pede (ES-3), o feno na metade longe da porta (ES-7), o cocho (ES-10), nada sobreposto e toda peça e
 * porta com caminho. Mais a régua do Mobiliar por tamanho (antes: 97,5%, 75% e 1,3% sem falta).
 */

const SEMENTES = 40
const SALAS: readonly (readonly [number, number])[] = [[6, 5], [8, 6], [11, 8]]
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const QUANTIDADES: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']
/** ES-3: as baias do catálogo (cada uma são 2) na sala de 11x8, com a Média. */
const BAIAS_DA_GRANDE = 3
const SEM_FALTA_NA_REGUA = 0.95
const PORTA_CONHECIDA = 1

/** A 2ª porta sai de `s % 3` (`portasDaSemente`): a quantidade anda noutro passo, para as duas se cruzarem. */
const quantidadeDa = (s: number): QuantidadeDoInterior => QUANTIDADES[(s + Math.floor(s / 3)) % 3]
const sala = (s: number, w: number, h: number, emL: boolean): SalaDeProva =>
  salaDeProva({ nome: `${w}x${h}`, pontos: emL ? formaDeL(w, h) : retangulo(w, h), portas: emL ? [{ aresta: 5, casa: 1 + (s % 3) }] : portasDaSemente(s, w, h) }, { material: 'madeira', thickness: 'medium' })

const doTipo = (pecas: readonly PecaPosta[], tipo: string): PecaPosta[] => pecas.filter((p) => p.tipo === tipo)

describe('a arrumação do estábulo', () => {
  it('põe as baias em fila de costas na parede com o corredor livre, o feno longe da porta, e passa na régua', { timeout: 120_000 }, () => {
    const defeitos: Record<string, number> = { semBaia: 0, baiaSolta: 0, frenteTapada: 0, poucasBaias: 0, sobreposta: 0, portaSemCaminho: 0, semChegada: 0 }
    /** O que falta quando a sala não tem lugar (duas portas em 30 casas): conta por sala, e não chega a 1 em 20. */
    const cara: Record<string, number> = { semFeno: 0, fenoNaPorta: 0, semCocho: 0 }
    const jeitos = new Set<string>()
    for (let s = 1; s <= SEMENTES; s += 1) {
      for (const [w, h, emL] of [...SALAS.map(([a, b]) => [a, b, false] as const), [10, 9, true] as const]) {
        const p = sala(s, w, h, emL)
        const grade = gradeDaSala(p.mapa, 'sala')
        if (grade === null) throw new Error(`sem grade: ${p.nome}`)
        const quantidade = quantidadeDa(s)
        const { pecas } = arranjar(grade, ESTABULO, { semente: s, epoca: 'medieval', padrao: PADROES[Math.floor(s / 3) % 3], quantidade, enfeites: false })
        const baias = doTipo(pecas, 'baiaDeCavalo')
        const firmes = pecas.filter(barra)
        if (baias.length === 0) defeitos.semBaia += 1
        for (const b of baias) {
          const costas = costasDoDesenho(b)
          if (ateAFace(meioDoLado(b, costas), p.mapa.walls) > 0.3) defeitos.baiaSolta += 1
          const corredor = faixaAtras(b, { x: -costas.x, y: -costas.y })
          if (firmes.some((q) => q !== b && !separa(corredor, cantos(q)))) defeitos.frenteTapada += 1
        }
        if (w === 11 && quantidade !== 'pouca' && baias.length < BAIAS_DA_GRANDE) defeitos.poucasBaias += 1
        const feno = doTipo(pecas, 'feno')
        if (feno.length === 0) cara.semFeno += 1
        const porta = grade.portas[0].ancora
        const entrada = { x: (porta % grade.colunas) + 0.5 + grade.quadro.origem.x / GRADE_DE_PROVA, y: Math.floor(porta / grade.colunas) + 0.5 + grade.quadro.origem.y / GRADE_DE_PROVA }
        // Na sala em L o canto de sobra pode ser o do braço da porta.
        if (!emL && feno.length > 0 && Math.max(...feno.map((f) => Math.hypot(f.x / GRADE_DE_PROVA - entrada.x, f.y / GRADE_DE_PROVA - entrada.y))) < Math.min(w, h) / 2 - 1) cara.fenoNaPorta += 1
        if (doTipo(pecas, 'cocho').length === 0) cara.semCocho += 1
        firmes.forEach((q, i) => {
          if (firmes.slice(i + 1).some((r) => !separa(cantos(q), cantos(r)))) defeitos.sobreposta += 1
        })
        const chegada = contarChegada(grade, pecas)
        defeitos.portaSemCaminho += chegada.portaSemCaminho
        defeitos.semChegada += chegada.semChegada
        if (w === 11) jeitos.add(baias.map((b) => ((b.giro % 360) + 360) % 360).sort((a, b) => a - b).join())
      }
    }
    // LIMITE CONHECIDO: na 6x5 de duas portas em paredes vizinhas a baia com o corredor não cabe, a arrumação devolve
    // `null` e a sala sai peça a peça, com a porta que já ficava sem caminho.
    expect(defeitos).toEqual({ ...Object.fromEntries(Object.keys(defeitos).map((k) => [k, 0])), portaSemCaminho: PORTA_CONHECIDA })
    for (const [nome, quantas] of Object.entries(cara)) expect(quantas, nome).toBeLessThanOrEqual((SEMENTES * 4) / 20)
    // Uma fila, duas frente a frente, o cotovelo, e cada um deles em mais de uma parede.
    expect(jeitos.size).toBeGreaterThanOrEqual(6)

    for (const [w, h] of SALAS) {
      let boas = 0
      for (let s = 1; s <= SEMENTES; s += 1) {
        const p = sala(s, w, h, false)
        const mapa = { ...createEmptyMap('m', 'Prova', (w + 7) * GRADE_DE_PROVA, (h + 5) * GRADE_DE_PROVA, GRADE_DE_PROVA), regions: p.mapa.regions, walls: p.mapa.walls }
        let n = 0
        const r = mobiliarSala(mapa, { salaId: 'sala', modeloId: 'estabulo', modo: 'trocar', vez: s, opcoes: { epoca: 'medieval', padrao: PADROES[Math.floor(s / 3) % 3], quantidade: quantidadeDa(s) } }, () => `p${(n += 1)}`)
        if (conferirSala({ mapa: r.map, salaId: 'sala', modelo: 'estabulo', epoca: 'medieval' })?.length === 0) boas += 1
      }
      expect(boas / SEMENTES, `${w}x${h} sem falta na régua`).toBeGreaterThanOrEqual(SEM_FALTA_NA_REGUA)
    }
  })
})
