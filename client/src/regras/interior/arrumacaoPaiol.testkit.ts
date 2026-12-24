import { expect } from 'vitest'
import { ateAFace, cantos, costasDoDesenho, distancia, meioDoLado, separa } from './aceiteNoMundo.testkit'
import { contarComuns, corredorDaPorta, percorrer, semDefeito, semFaltaNaRegua, type Tamanho } from './aceiteDaCarga.testkit'
import { PAIOL } from './modelos/anexos'

/*
 * O ACEITE DA ARRUMAÇÃO DO PAIOL (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/paiol.md` que se
 * medem no MUNDO: o feno de costas nas paredes e emendado (PA-2), dos dois lados da eira na sala grande (PA-4), a eira
 * livre a partir da porta (PA-1, PA-5), os postes em par (PA-10), nada sobreposto e toda peça e porta com caminho. Mais a
 * régua por tamanho (antes: 98,3%, 97,9% e 83,3% sem falta).
 */

const SALAS: readonly Tamanho[] = [[5, 5], [6, 6], [9, 7]]
const EM_L: Tamanho = [10, 8]
const EMENDA = 0.1
/**
 * LIMITE CONHECIDO: na 9x7 com a porta no meio da parede curta, o feno dos dois lados deixa a eira inteira livre, e ela
 * passa um pouco do vazio que a régua aceita (2 de 48). É o paiol da referência; a régua não foi mexida.
 */
const SEM_FALTA_NA_REGUA = 0.95

/** Emenda o feno nas paredes, dos dois lados da eira na sala grande, com a eira livre, e passa na régua. */
export function aceiteDoPaiol(): void {
  const defeitos = { ...semDefeito(), fenoSolto: 0, eiraTapada: 0, posteSozinho: 0 }
  /** A 2ª porta e o canto cortam o monte: conta por fardo e por sala. */
  const feno = { emendado: 0, sozinho: 0, dosDoisLados: 0, deUmLado: 0, monte: 0, pouco: 0 }
  percorrer(PAIOL, 'base', SALAS, EM_L, (c) => {
    contarComuns(c, defeitos)
    const fardos = c.firmes.filter((p) => p.tipo === 'feno')
    // PA-3: o monte tem 3 fardos ou mais, até na sala de 25 casas.
    if (fardos.length < 3) feno.pouco += 1
    else feno.monte += 1
    for (const f of fardos) {
      if (ateAFace(meioDoLado(f, costasDoDesenho(f)), c.sala.mapa.walls) > 0.3) defeitos.fenoSolto += 1
      if (fardos.some((q) => q !== f && distancia(cantos(f), cantos(q)) <= EMENDA)) feno.emendado += 1
      else feno.sozinho += 1
    }
    const eira = corredorDaPorta(c, 2.2)
    if (c.firmes.some((p) => !separa(eira, cantos(p)))) defeitos.eiraTapada += 1
    if (c.firmes.filter((p) => p.tipo === 'posteDeTora').length % 2 === 1) defeitos.posteSozinho += 1
    if (c.w === 9) {
      const lados = new Set(fardos.map((f) => ((f.giro % 360) + 360) % 360))
      if ([0, 90].some((g) => lados.has(g) && lados.has(g + 180))) feno.dosDoisLados += 1
      else feno.deUmLado += 1
    }
  })
  expect(defeitos).toEqual(Object.fromEntries(Object.keys(defeitos).map((k) => [k, 0])))
  expect(feno.emendado / (feno.emendado + feno.sozinho), 'feno emendado').toBeGreaterThanOrEqual(0.85)
  expect(feno.monte / (feno.monte + feno.pouco), 'salas com o monte de feno').toBeGreaterThanOrEqual(0.95)
  expect(feno.dosDoisLados / (feno.dosDoisLados + feno.deUmLado), 'feno dos dois lados na sala grande').toBeGreaterThanOrEqual(0.8)
  for (const t of SALAS) expect(semFaltaNaRegua('paiol', t), `${t.join('x')} sem falta na régua`).toBeGreaterThanOrEqual(SEM_FALTA_NA_REGUA)
}
