/** A CONTA DA FERROVIA (28/12/2026): 200 traços sorteados, sempre os mesmos. O que o trem vai ler tem de bater com o que se vê. */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import { bolinhaNaLinha, apertoNaLinha, arrastarBolinha, bolinhasDaForma, tirarBolinha } from '../../lib/agua/bolinhas'
import { gravarBlocoDeTrilhos, lerBlocoDeTrilhos, lugarDoBloco } from './blocoDeTrilhos'
import { blocosDosTrilhos } from './blocos'
import { linhaDoTrilho, lugarNaLinha, maisPerto, posDoS, sDaPos } from './linha'
import { comPontasLigadas, malhaDosTrilhos } from './malha'
import { sairPelaTangente, suavizarTraco } from './tracado'
import { cortarTrecho, marcarTrecho, remapearTrechos } from './trechos'

const GRID = 64
const TRACOS = 200

function sorteio(semente: number): () => number {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** O traço de uma mão que treme: um rumo que vai virando, com um desvio a cada ponto. */
function tracoDaMao(r: () => number, casas: number): RegionPoint[] {
  let [x, y, rumo, vira] = [(40 + r() * 120) * GRID, (40 + r() * 120) * GRID, r() * 6.28, 0]
  const pontos: RegionPoint[] = []
  for (let andado = 0; andado < casas; andado += 0.3) {
    vira = vira * 0.96 + (r() - 0.5) * 0.02
    rumo += vira
    x += Math.cos(rumo) * 0.3 * GRID
    y += Math.sin(rumo) * 0.3 * GRID
    pontos.push({ x: x + (r() - 0.5) * 10, y: y + (r() - 0.5) * 10 })
  }
  return pontos
}

function linhaSorteada(r: () => number, id: string): Trilho {
  const pontos = suavizarTraco(tracoDaMao(r, 20 + r() * 100), 0.25 + r() * 0.75, GRID)
  const nova: Trilho = { id, pontos, tipo: 'carga', bitola: 1.4 }
  const { fim } = linhaDoTrilho(nova, GRID)
  const [a, b] = [r() * fim * 0.4, fim * (0.6 + r() * 0.3)]
  return marcarTrecho(marcarTrecho(nova, a, a + 3 + r() * 4, 'ponte', GRID), b - 3 - r() * 3, b, 'tunel', GRID)
}

const distancia = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)
const pontaDe = (t: Trilho, ponta: 'comeco' | 'fim'): RegionPoint => (ponta === 'comeco' ? t.pontos[0] : t.pontos[t.pontos.length - 1])

describe('a conta da ferrovia', () => {
  it('200 traços: a distância andada é a de verdade, o corte e a ponte não saem do lugar, e nenhuma ponta se solta', () => {
    const r = sorteio(20261228)
    const pior = { passo: 0, corte: 0, trecho: 0, bloco: 0 }
    let soltas = 0
    let ligadas = 0
    for (let k = 0; k < TRACOS; k += 1) {
      const trilho = linhaSorteada(r, `t${k}`)
      const linha = linhaDoTrilho(trilho, GRID)

      // Andar meia casa anda meia casa: é o que mantém os vagões do trem com a mesma folga.
      for (let s = 0; s + GRID / 2 <= linha.total; s += GRID * 1.7) {
        const andou = distancia(lugarNaLinha(linha, s), lugarNaLinha(linha, s + GRID / 2))
        pior.passo = Math.max(pior.passo, Math.abs(andou - GRID / 2) / (GRID / 2))
      }

      // Cortar um pedaço do meio: o que sobra mede o que media, e a ponte que sobrou fica onde estava.
      const [de, ate] = [linha.total * 0.45, linha.total * 0.55]
      const sobras = cortarTrecho(trilho, posDoS(linha, de), posDoS(linha, ate), GRID, () => `novo${k}`)
      const medida = sobras.reduce((soma, t) => soma + linhaDoTrilho(t, GRID).total, 0)
      pior.corte = Math.max(pior.corte, Math.abs(medida - (linha.total - (ate - de))) / GRID)
      expect(sobras.map((t) => t.id)).toEqual([`t${k}`, `novo${k}`])

      // Pôr uma bolinha na linha e tirar outra: a ponte e o túnel continuam no mesmo lugar do mapa.
      const lugares = (t: Trilho): RegionPoint[] => (t.trechos ?? []).flatMap((x) => [x.de, x.ate]).map((pos) => lugarNaLinha(linhaDoTrilho(t, GRID), sDaPos(linhaDoTrilho(t, GRID), pos)))
      const marcadas = bolinhasDaForma(trilho.pontos, false, GRID, false)
      const aperto = apertoNaLinha(trilho.pontos, false, false, lugarNaLinha(linha, linha.total * (0.1 + r() * 0.8)), GRID)
      expect(aperto).not.toBeNull()
      if (aperto === null) continue
      const comMais = remapearTrechos(trilho, bolinhaNaLinha(trilho.pontos, marcadas, { ...aperto, t: 0.5 }, false).pontos, GRID)
      const aoMeio = remapearTrechos(trilho, [...trilho.pontos.slice(0, 7), lugarNaLinha(linha, sDaPos(linha, 6.5)), ...trilho.pontos.slice(7)], GRID)
      const comMenos = remapearTrechos(trilho, trilho.pontos.filter((_, i) => i !== 9), GRID)
      for (const mudada of [comMais, aoMeio, comMenos]) lugares(mudada).forEach((p, i) => (pior.trecho = Math.max(pior.trecho, distancia(p, lugares(trilho)[i]) / GRID)))
      expect(tirarBolinha(trilho.pontos, marcadas, 0, false, 2)).not.toBeUndefined()

      // Um ramal que sai do meio dela, e um que sai do ramal: arrastar a linha leva os dois.
      const em = lugarNaLinha(linha, linha.total * (0.2 + r() * 0.6))
      const rumo = em.ang + (r() < 0.5 ? 0.7 : -0.7)
      const reta = Array.from({ length: 16 }, (_, i) => ({ x: em.x + Math.cos(rumo) * i * GRID, y: em.y + Math.sin(rumo) * i * GRID }))
      const ramal: Trilho = { id: 'ramal', pontos: sairPelaTangente(reta, em.ang, GRID), tipo: 'carga', bitola: 1.4 }
      const fim = ramal.pontos[ramal.pontos.length - 1]
      const seguinte: Trilho = { id: 'seguinte', pontos: Array.from({ length: 6 }, (_, i) => ({ x: fim.x + i * GRID, y: fim.y - i * GRID })), tipo: 'carga', bitola: 1.4 }
      const antes = [trilho, ramal, seguinte]
      const malha = malhaDosTrilhos(antes, GRID)
      const bolinha = 1 + Math.floor(r() * (marcadas.length - 2))
      const alvo = trilho.pontos[marcadas[bolinha]]
      const levada = arrastarBolinha(trilho.pontos, marcadas, bolinha, { x: alvo.x + (r() - 0.5) * 6 * GRID, y: alvo.y + (r() - 0.5) * 6 * GRID }, false)
      const depois = comPontasLigadas(antes, [{ ...trilho, pontos: levada }, ramal, seguinte], new Set([trilho.id]), GRID)
      const porId = new Map(depois.map((t) => [t.id, t]))
      for (const d of malha.desvios) {
        ligadas += 1
        const [quem, principal] = [porId.get(d.ramo), porId.get(d.principal)]
        if (quem === undefined || principal === undefined || (maisPerto(linhaDoTrilho(principal, GRID), pontaDe(quem, d.ponta))?.distancia ?? 9e9) > 0.3 * GRID) soltas += 1
      }
      for (const e of malha.emendas) {
        ligadas += 1
        const [a, b] = [porId.get(e.a.id), porId.get(e.b.id)]
        if (a === undefined || b === undefined || distancia(pontaDe(a, e.a.ponta), pontaDe(b, e.b.ponta)) > 0.3 * GRID) soltas += 1
      }

      // O que a jogadora recebe pousa no mesmo lugar: ir para bytes e voltar.
      for (const bloco of blocosDosTrilhos([trilho], GRID, true)) {
        const pecas = lerBlocoDeTrilhos(bloco, GRID)
        for (const { xy } of pecas.tiras) for (let i = 0; i < xy.length; i += 2) pior.bloco = Math.max(pior.bloco, (maisPerto(linha, { x: xy[i], y: xy[i + 1] })?.distancia ?? 9e9) / GRID)
        const [coluna, fila] = lugarDoBloco(bloco.id) ?? [0, 0]
        expect(gravarBlocoDeTrilhos(coluna, fila, pecas, GRID).p, 'ler e gravar de novo dá os mesmos bytes').toBe(bloco.p)
      }
    }
    expect(pior.passo).toBeLessThanOrEqual(0.02)
    expect(pior.corte).toBeLessThanOrEqual(0.1)
    expect(pior.trecho).toBeLessThanOrEqual(0.3)
    expect(pior.bloco).toBeLessThanOrEqual(1 / 64)
    expect(ligadas).toBeGreaterThanOrEqual(TRACOS * 2)
    expect(soltas).toBe(0)
  })
})
