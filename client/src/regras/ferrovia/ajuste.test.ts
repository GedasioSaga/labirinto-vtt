/** MEXER NA LINHA (28/12/2026): a linha torta que mostrou os defeitos na tela, traçada à mão, com o tremor dela. */
import { expect, it } from 'vitest'
import type { RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import { bolinhasDoTrilho, comCurvasAbertas, puxarLinha, semBolinha } from './ajuste'
import { lerBlocoDeTrilhos } from './blocoDeTrilhos'
import { blocosDosTrilhos } from './blocos'
import { linhaDoTraco } from './ligarTraco'
import { curvasFechadas, linhaDoTrilho, lugarNaLinha, maisPerto, pontoDaCurva, sDaPos } from './linha'
import { raioPedidoNaLinha } from './raio'
import { marcarTrecho, remapearTrechos } from './trechos'

const G = 50
const emCasas = (pontos: readonly (readonly [number, number])[]): RegionPoint[] => pontos.map(([x, y]) => ({ x: x * G, y: y * G }))
const TORTA = emCasas([[1.5, 12], [6, 7.5], [12, 7], [18, 10.5], [24, 10], [31, 8.5], [38, 11.5], [45, 9.5], [50, 9], [54.5, 9]])
const ZIGUEZAGUE = emCasas([[23.5, 15], [29.5, 15], [24.5, 18], [30, 20.8]])

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

/** A mão passa pela curva destes pontos e treme 0,09 casa. */
function mao(pontos: readonly RegionPoint[]): RegionPoint[] {
  const r = sorteio(7)
  const treme = (v: number): number => v + (r() - 0.5) * 0.18 * G
  const traco = pontos.slice(1).flatMap((b, i) => {
    const n = Math.max(2, Math.round(Math.hypot(b.x - pontos[i].x, b.y - pontos[i].y) / (0.35 * G)))
    return Array.from({ length: n }, (_, k) => {
      const p = pontoDaCurva(pontos, false, i, k / n)
      return { x: treme(p.x), y: treme(p.y) }
    })
  })
  return [...traco, pontos[pontos.length - 1]]
}

const linhaDe = (pontos: RegionPoint[]): Trilho => ({ id: 'a', tipo: 'carga', bitola: 1.4, pontos })
const casas = (t: Trilho): number => linhaDoTrilho(t, G).total / G
const fechadas = (t: Trilho, raio: number): number => curvasFechadas(linhaDoTrilho(t, G), raio, G).length
const menorRaio = (t: Trilho): number => Math.min(...curvasFechadas(linhaDoTrilho(t, G), 1e4, G).map((c) => c.raio))

/** O maior pedaço da linha sem dormente, em casas. */
function semDormente(t: Trilho): number {
  const linha = linhaDoTrilho(t, G)
  const lugares = blocosDosTrilhos([t], G, true)
    .flatMap((b) => lerBlocoDeTrilhos(b, G).dormentes.map((d) => maisPerto(linha, d)?.s ?? 0))
    .sort((a, b) => a - b)
  return Math.max(...[...lugares, linha.total].map((s, i) => s - (lugares[i - 1] ?? 0))) / G
}

it('puxar, abrir as curvas e tirar a ponte deixam uma linha em que o trem passa', () => {
  const torta = linhaDoTraco([], { pontos: mao(TORTA), aMao: true, tipo: 'carga', bitola: 1.4, suavidade: 0.5 }, 'a', G)?.trilho ?? linhaDe([])
  const marcadas = bolinhasDoTrilho(torta, G)
  const lugar = (i: number): RegionPoint => torta.pontos[marcadas[i]]

  // O puxão de 1,7 casa que fazia um bico de raio 0,9 numa linha que já tinha uma curva de 6,9.
  const longe = (i: number): number => Math.hypot(lugar(i).x - 34.6 * G, lugar(i).y - 10 * G)
  const k = marcadas.map((_, i) => i).sort((a, b) => longe(a) - longe(b))[0]
  const alvo = { x: lugar(k).x, y: lugar(k).y + 1.7 * G }
  const puxada = puxarLinha(torta.pontos, marcadas, k, alvo, false, 13.5, G)
  expect.soft(menorRaio({ ...torta, pontos: puxada })).toBeGreaterThan(4.5)
  expect.soft(puxada[marcadas[k]]).toEqual(alvo)

  // Nenhum puxão espreme um pedaço até ele ficar sem dormente, nem o clique que já nasce colado no outro.
  const r = sorteio(20261228)
  let pior = 0
  for (let i = 0; i < 200; i += 1) {
    const qual = Math.floor(r() * marcadas.length)
    const [rumo, quanto] = [r() * 2 * Math.PI, r() * 3 * G]
    const para = { x: lugar(qual).x + Math.cos(rumo) * quanto, y: lugar(qual).y + Math.sin(rumo) * quanto }
    pior = Math.max(pior, semDormente({ ...torta, pontos: puxarLinha(torta.pontos, marcadas, qual, para, false, 13.5, G) }))
  }
  expect.soft(pior).toBeLessThan(1)
  const colados = Array.from({ length: 16 }, (_, i): [number, number] => [5 + i * 0.2, 5])
  expect.soft(semDormente(linhaDe(emCasas([[2, 5], ...colados, [12, 5]])))).toBeLessThan(1)

  // Tirar uma bolinha não faz bico: só apagar os pontos dela deixava raio 0,5 nesta linha, que tinha 6,9. As outras ficam onde estavam.
  const tirar = (t: Trilho, bolinhas: readonly number[], qual: number): Trilho => {
    const sem = semBolinha(t, bolinhas, qual, 2, G)
    const nova = remapearTrechos(t, sem?.pontos ?? [], G)
    expect.soft(sem?.marcadas.map((i) => nova.pontos[i]), `bolinha ${qual}`).toEqual(bolinhas.filter((_, i) => i !== qual).map((i) => t.pontos[i]))
    return nova
  }
  for (let i = 0; i < marcadas.length; i += 1) expect.soft(menorRaio(tirar(torta, marcadas, i)), `sem a bolinha ${i}`).toBeGreaterThan(4.5)
  const volta: Trilho = {
    ...linhaDe(Array.from({ length: 100 }, (_, i) => ({ x: (40 + 30 * Math.cos((i / 50) * Math.PI)) * G, y: (20 + (15 + Math.sin(i / 5)) * Math.sin((i / 50) * Math.PI)) * G }))),
    anel: true,
    trechos: [{ jeito: 'ponte', de: 40, ate: 46 }],
  }
  const ondeFicaAPonte = (t: Trilho): RegionPoint => {
    const linha = linhaDoTrilho(t, G)
    const { x, y } = lugarNaLinha(linha, sDaPos(linha, t.trechos?.[0]?.de ?? 0))
    return { x, y }
  }
  const [daVolta, ponte] = [bolinhasDoTrilho(volta, G), ondeFicaAPonte(volta)]
  for (let i = 0; i < daVolta.length; i += 1) {
    const sem = tirar(volta, daVolta, i)
    const foi = ondeFicaAPonte(sem)
    expect.soft(menorRaio(sem), `volta sem a bolinha ${i}`).toBeGreaterThan(5)
    expect.soft(Math.hypot(foi.x - ponte.x, foi.y - ponte.y) / G, `a ponte, sem a bolinha ${i}`).toBeLessThan(0.1)
  }

  // Abrir: um clique só, sem encurtar a linha. Onde a curva não cabe, a linha fica como está e a tela sabe.
  const aberta = comCurvasAbertas(torta, 13.5, G)
  expect.soft([aberta.naoCabem, fechadas(aberta.trilho, 13.5)]).toEqual([0, 0])
  expect.soft(casas(aberta.trilho)).toBeGreaterThan(0.9 * casas(torta))
  const ziguezague = linhaDe(ZIGUEZAGUE)
  const igual = comCurvasAbertas(ziguezague, 13.5, G)
  expect.soft(igual.naoCabem).toBeGreaterThan(0)
  expect.soft(igual.trilho).toBe(ziguezague)

  // Quem pede o raio é o maior vagão que anda na linha.
  const semTrem = { trilhos: [torta], grid: G }
  const trens = [{ id: 't', trilho: 'a', pos: 30, sentido: 1 as const, velocidade: 2, vagoes: [{ id: 'l', tipo: 'diesel' as const }, { id: 'v', tipo: 'minerio' as const }] }]
  expect.soft(raioPedidoNaLinha(semTrem, torta)).toBeCloseTo(11.1, 1)
  expect.soft(raioPedidoNaLinha({ ...semTrem, trens }, torta)).toBeCloseTo(13.5, 1)

  // "No chão" por cima de quase toda a ponte tira a ponte; a outra, que ninguém tocou, fica.
  const reta = linhaDe(emCasas(Array.from({ length: 21 }, (_, i) => [i, 5])))
  const pequena = { jeito: 'ponte' as const, de: 15, ate: 15.6 }
  const comPontes = { ...reta, trechos: [{ jeito: 'ponte' as const, de: 5, ate: 9 }, pequena] }
  expect.soft(marcarTrecho(comPontes, 5.3, 8.9, null, G).trechos).toEqual([pequena])
})
