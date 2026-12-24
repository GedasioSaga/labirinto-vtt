import { expect } from 'vitest'
import { cantos, costasDoDesenho, ehAssento, frentes, meioDoLado, ateAFace, separa } from './aceiteNoMundo.testkit'
import { contarComuns, percorrer, semDefeito, semFaltaNaRegua, type Tamanho } from './aceiteDaCarga.testkit'
import { TEMPLO } from './modelos/trabalho'
import { GRADE_DE_PROVA } from './salasDeProva.fixture'

/*
 * O ACEITE DA ARRUMAÇÃO DO TEMPLO (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/templo.md` que se
 * medem no MUNDO: o altar de costas para a parede do fundo e no meio dela (TE-1), a frente dele livre (TE-2), os bancos
 * em dois blocos, um de cada lado do corredor (TE-3, TE-5), todos virados para o altar (TE-3), nada sobreposto e toda peça
 * e porta com caminho. Mais a régua do Mobiliar por tamanho (antes: 68,8%, 62,5% e 12,5% sem falta).
 */

const SALAS: readonly Tamanho[] = [[6, 8], [8, 11], [10, 14]]
const EM_L: Tamanho = [12, 11]
const NAVES: readonly string[] = ['base', 'nave']
/** TE-1: o altar fica no meio da parede, ou no eixo da porta que está a até 1,1 dele. */
const FORA_DO_MEIO = 1.2
/** TE-5: do altar à porta, meio corredor por onde se anda. */
const MEIO_CORREDOR = 0.5
const SEM_FALTA_NA_REGUA = 0.95

/** Põe o altar no eixo e os bancos em dois blocos virados para ele, com o corredor livre, e passa na régua. */
export function aceiteDoTemplo(): void {
  const defeitos = { ...semDefeito(), semAltar: 0, altarSolto: 0, altarForaDoMeio: 0, corredorTapado: 0, bancoDeCostas: 0 }
  /**
   * A sala rasa (a porta na parede comprida da 6x8) não leva fileiras: sai o santuário de bancos nas paredes (TE-10). E a
   * fileira que o caminho de outra porta corta fica de um lado só.
   */
  const naves = { deDoisBlocos: 0, deUmBloco: 0, semFileira: 0 }
  for (const variante of NAVES)
    percorrer(TEMPLO, variante, SALAS, null, (c) => {
      contarComuns(c, defeitos)
      const altar = c.pecas.find((p) => p.tipo === 'altar')
      if (altar === undefined) {
        defeitos.semAltar += 1
        return
      }
      const costas = costasDoDesenho(altar)
      const [x, y] = [altar.x / GRADE_DE_PROVA, altar.y / GRADE_DE_PROVA]
      const aoLongo = { x: -costas.y, y: costas.x }
      const noEixo = (px: number, py: number): number => (px / GRADE_DE_PROVA - x) * aoLongo.x + (py / GRADE_DE_PROVA - y) * aoLongo.y
      // O fundo tem a cruz e a passagem por trás: até 2 casas da parede (TE-1).
      if (ateAFace(meioDoLado(altar, costas), c.sala.mapa.walls) > 2) defeitos.altarSolto += 1
      const meio = { x: 3 + c.w / 2, y: 2 + c.h / 2 }
      if (Math.abs((meio.x - x) * aoLongo.x + (meio.y - y) * aoLongo.y) > FORA_DO_MEIO) defeitos.altarForaDoMeio += 1
      const bancos = c.firmes.filter((p) => ehAssento(p) && p.tipo !== 'bancoDePedra')
      const p = (ao: number, para: number): { x: number; y: number } => ({ x: x + aoLongo.x * ao - costas.x * para, y: y + aoLongo.y * ao - costas.y * para })
      const corredor = [p(-MEIO_CORREDOR, 0.6), p(MEIO_CORREDOR, 0.6), p(MEIO_CORREDOR, 4), p(-MEIO_CORREDOR, 4)]
      if (c.firmes.some((q) => q !== altar && !separa(corredor, cantos(q)))) defeitos.corredorTapado += 1
      for (const b of bancos) if (!frentes(b).some((f) => f.x * (x - b.x / GRADE_DE_PROVA) + f.y * (y - b.y / GRADE_DE_PROVA) > 0)) defeitos.bancoDeCostas += 1
      const lados = bancos.map((b) => noEixo(b.x, b.y))
      if (lados.length === 0) naves.semFileira += 1
      else if (lados.some((l) => l < -0.5) && lados.some((l) => l > 0.5)) naves.deDoisBlocos += 1
      else naves.deUmBloco += 1
    })
  // Na sala em L o meio não é um só: ali vale o que vale para todo cômodo.
  percorrer(TEMPLO, 'base', [], EM_L, (c) => contarComuns(c, defeitos))
  expect(defeitos).toEqual(Object.fromEntries(Object.keys(defeitos).map((k) => [k, 0])))
  expect(naves.deDoisBlocos / (naves.deDoisBlocos + naves.deUmBloco), 'naves com os dois blocos').toBeGreaterThanOrEqual(0.9)
  expect(naves.semFileira / (naves.deDoisBlocos + naves.deUmBloco + naves.semFileira), 'salas sem fileira').toBeLessThanOrEqual(0.2)
  for (const t of SALAS) expect(semFaltaNaRegua('templo', t), `${t.join('x')} sem falta na régua`).toBeGreaterThanOrEqual(SEM_FALTA_NA_REGUA)
}
