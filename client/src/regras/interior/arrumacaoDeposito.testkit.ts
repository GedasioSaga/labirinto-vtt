import { expect } from 'vitest'
import { ateAFace, cantos, costasDoDesenho, distancia, faixa, meioDoLado, separa } from './aceiteNoMundo.testkit'
import { contarComuns, corredorDaPorta, percorrer, semDefeito, semFaltaNaRegua, type Tamanho } from './aceiteDaCarga.testkit'
import { DEPOSITO } from './modelos/comercio'
import { GRADE_DE_PROVA } from './salasDeProva.fixture'

/*
 * O ACEITE DA ARRUMAÇÃO DO DEPÓSITO (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/deposito.md`
 * que se medem no MUNDO: as prateleiras de costas na parede, ou uma na outra (DE-1, DE-4), a mercadoria igual junta
 * (DE-5), o corredor da porta livre (DE-3), o carro da garagem com 1 casa livre dos dois lados (DE-14), nada sobreposto e
 * toda peça e porta com caminho. Mais a régua por tamanho, só com as variantes daqui (a adega tem a dela; antes: 91% e
 * 47% sem falta).
 */

const SALAS: readonly Tamanho[] = [[7, 6], [9, 8], [12, 9]]
const EM_L: Tamanho = [11, 10]
const DO_ARMAZEM: readonly string[] = ['base', 'armazemDoMercador', 'garagem']
/** DE-5: o que se guarda aos montes, e a folga entre duas peças iguais do mesmo monte. */
const MERCADORIA: ReadonlySet<string> = new Set(['caixa', 'barril', 'sacosDeGrao', 'sacosEmPilha', 'cestoDeVime', 'anforasDeBarro', 'paletesDeMadeira', 'engradados', 'tamborQuimico'])
const JUNTA = 0.25
const SEM_FALTA_NA_REGUA = 0.94
/** LIMITE CONHECIDO: a garagem de 7x6 com duas portas em paredes vizinhas não tem onde pôr o carro com os lados livres. */
const SEM_CARRO_CONHECIDO = 1

/** Põe as prateleiras na parede e a mercadoria aos montes, com o corredor da porta livre, e passa na régua. */
export function aceiteDoDeposito(): void {
  const defeitos = { ...semDefeito(), semEstante: 0, estanteSolta: 0, corredorTapado: 0, semCarro: 0, carroSemLado: 0 }
  const monte = { junta: 0, sozinha: 0 }
  percorrer(DEPOSITO, 'base', SALAS, EM_L, (c) => {
    contarComuns(c, defeitos)
    const estantes = c.firmes.filter((p) => p.tipo === 'prateleiraDeDeposito')
    if (estantes.length === 0) defeitos.semEstante += 1
    for (const e of estantes) {
      const costas = costasDoDesenho(e)
      const atras = faixa(meioDoLado(e, costas), { x: -costas.y, y: costas.x }, -0.5, 0.5, costas, 0.02, 0.2)
      const naParede = ateAFace(meioDoLado(e, costas), c.sala.mapa.walls) <= 0.3
      if (!naParede && !estantes.some((q) => q !== e && !separa(atras, cantos(q)))) defeitos.estanteSolta += 1
    }
    const corredor = corredorDaPorta(c, 2.2)
    if (c.firmes.some((p) => !separa(corredor, cantos(p)))) defeitos.corredorTapado += 1
    for (const p of c.firmes) {
      if (!MERCADORIA.has(p.tipo)) continue
      const iguais = c.firmes.filter((q) => q !== p && q.tipo === p.tipo)
      if (iguais.length === 0) continue
      if (iguais.some((q) => distancia(cantos(p), cantos(q)) <= JUNTA)) monte.junta += 1
      else monte.sozinha += 1
    }
  })
  percorrer(DEPOSITO, 'garagem', [[7, 6], [9, 8]], null, (c) => {
    if (c.epoca !== 'moderno') return
    contarComuns(c, defeitos)
    const carro = c.firmes.find((p) => p.tipo === 'carroModerno')
    if (carro === undefined) {
      defeitos.semCarro += 1
      return
    }
    const g = (carro.giro * Math.PI) / 180
    const [ao, fora] = [{ x: Math.cos(g), y: Math.sin(g) }, { x: -Math.sin(g), y: Math.cos(g) }]
    const [meia, lado] = [carro.largura / GRADE_DE_PROVA / 2, carro.altura / GRADE_DE_PROVA / 2]
    const centro = { x: carro.x / GRADE_DE_PROVA, y: carro.y / GRADE_DE_PROVA }
    for (const s of [-1, 1]) {
      const livre = faixa(centro, ao, -meia, meia, { x: fora.x * s, y: fora.y * s }, lado + 0.02, lado + 0.95)
      if (c.firmes.some((p) => p !== carro && !separa(livre, cantos(p)))) defeitos.carroSemLado += 1
    }
  })
  expect(defeitos).toEqual({ ...Object.fromEntries(Object.keys(defeitos).map((k) => [k, 0])), semCarro: SEM_CARRO_CONHECIDO })
  expect(monte.junta / (monte.junta + monte.sozinha), 'mercadoria igual junta').toBeGreaterThanOrEqual(0.8)
  for (const t of SALAS) expect(semFaltaNaRegua('deposito', t, (v) => DO_ARMAZEM.includes(v)), `${t.join('x')} sem falta na régua`).toBeGreaterThanOrEqual(SEM_FALTA_NA_REGUA)
}
