import { describe, expect, it } from 'vitest'
import type { RegionPoint, Wall, WallThicknessPreset } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { meiaDoCorpo, posicaoValida, type RetanguloGirado } from '../posicaoValida'
import type { Arranjo } from './arranjo'
import { arranjarNaSala } from './casaInteira'
import type { PecaPosta } from './colocacao'
import { gradeDaSala } from './gradeDaSala'
import { TAVERNA } from './modelos/comercio'
import { GRADE_DE_PROVA, retangulo, salaDeProva, type PortaDeProva, type SalaDeProva } from './salasDeProva.fixture'
import { VARIANTE_DE_BASE } from './variantes'

/*
 * O ACEITE DA ARRUMAÇÃO DA TAVERNA (20/12/2026; o dono: "horrível, não parece real": mesas em grade, barris em fila,
 * cadeiras soltas, móvel pequeno flutuando no meio do salão). As regras com número de
 * `docs/design/referencias-casas/objetos-e-paredes.md` (4 a 12), contadas no MUNDO, em 200 sementes e 3 salões
 * (12x9, 18x12, 24x14), paredes de 12/20/32 px, 1 ou 2 portas, as 3 riquezas, a Taverna de base e, de vez em quando, a
 * Estalagem de fogo central (T2) e a Taverna de porto (T1):
 *   (a) nenhuma grade (3 mesas iguais alinhadas nos dois eixos) e nenhuma fila de 3 mesas soltas iguais;
 *   (b) toda cadeira a 0-0,25 casa de uma mesa e nenhuma com a costa na parede;
 *   (c) a boca da lareira (1 casa na frente) e a volta do fogo central (1 casa) livres;
 *   (d) nenhuma banqueta em dobro no balcão que já traz as banquetas desenhadas, 1 por casa no que não traz, e o balcão
 *       com 1 casa livre atrás (regra 5);
 *   (e) nada pequeno a mais de 0,5 casa (do centro) de uma parede ou de um móvel maior, fora o de cima da mesa;
 *   (f) a posição válida inteira (0 fora, 0 na parede, 0 no arco, 0 sobrepostas);
 *   (g) pelo menos 3 arrumações diferentes nas 200 sementes.
 * Vermelho antes (o `arranjar` peça a peça, 20/12/2026): 200 de 200 sementes com defeito; grade 156, fila de soltas 174,
 * cadeira longe 285, cadeira na parede 189, boca tapada 323, banqueta em dobro 26, balcão colado 588, pequena solta
 * 225; posição válida 0. Verde depois (`arrumacaoTaverna.ts`): 0 sementes, as 4 arrumações saem.
 */

const SEMENTES = 200
const SALOES: readonly (readonly [number, number])[] = [
  [12, 9],
  [18, 12],
  [24, 14],
]
const ESPESSURAS: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']
const PADROES: readonly PadraoDaZona[] = ['medio', 'rico', 'pobre']
/** Folga das contas, em casas (arredondamento do puxão até a face). */
const EPS = 0.02
/** Regra 8: da beira da mesa à cadeira, até isto. */
const CADEIRA_ATE = 0.25
/** Regra 8: a costa da cadeira a menos disto da face da parede = cadeira no lado da parede. */
const COSTA_NA_PAREDE = 0.1
/** Regra 12: o centro da peça pequena até isto de uma parede ou de um móvel maior. */
const PEQUENA_ATE = 0.5
/** Peça pequena: até esta área, em casas². */
const AREA_PEQUENA = 0.6
/** Mesas alinhadas: centros a menos disto, em casas, no mesmo eixo. */
const ALINHADAS = 0.3
const CADEIRAS = new Set(['cadeira', 'cadeiraRemendada', 'cadeiraDeEspaldarAlto', 'banqueta'])

interface Contas {
  grade: number
  filaDeSoltas: number
  cadeiraLonge: number
  cadeiraNaParede: number
  bocaTapada: number
  banquetaEmDobro: number
  balcaoColado: number
  pequenaSolta: number
  fora: number
  cruza: number
  parede: number
  porta: number
  sobre: number
}

type Poligono = readonly RegionPoint[]

/** Os cantos da peça em casas, no mundo. */
function cantos(p: { x: number; y: number; largura: number; altura: number; giro: number }, g = GRADE_DE_PROVA): Poligono {
  const a = (p.giro * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const [hw, hh] = [p.largura / 2 / g, p.altura / 2 / g]
  const [cx, cy] = [p.x / g, p.y / g]
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([dx, dy]) => ({ x: cx + dx * c - dy * s, y: cy + dx * s + dy * c }))
}

function separa(a: Poligono, b: Poligono): boolean {
  for (const pol of [a, b]) {
    for (let i = 0; i < pol.length; i += 1) {
      const p = pol[i]
      const q = pol[(i + 1) % pol.length]
      const n = { x: q.y - p.y, y: p.x - q.x }
      const proj = (r: Poligono): [number, number] => {
        const v = r.map((t) => t.x * n.x + t.y * n.y)
        return [Math.min(...v), Math.max(...v)]
      }
      const [a1, a2] = proj(a)
      const [b1, b2] = proj(b)
      if (a2 <= b1 + 1e-3 || b2 <= a1 + 1e-3) return true
    }
  }
  return false
}

function pontoASegmento(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/** A distância entre dois polígonos convexos, em casas (sobrepostos = -1). */
function distancia(a: Poligono, b: Poligono): number {
  if (!separa(a, b)) return -1
  let d = Number.POSITIVE_INFINITY
  for (const [x, y] of [
    [a, b],
    [b, a],
  ])
    for (const p of x) for (let i = 0; i < y.length; i += 1) d = Math.min(d, pontoASegmento(p, y[i], y[(i + 1) % y.length]))
  return d
}

/** A distância do ponto (casas) à face da parede mais perto, em casas (as paredes sem porta). */
function ateAFace(p: RegionPoint, paredes: readonly Wall[]): number {
  let d = Number.POSITIVE_INFINITY
  for (const w of paredes) {
    if (w.door !== null) continue
    const meia = meiaDoCorpo(w, GRADE_DE_PROVA) / GRADE_DE_PROVA
    d = Math.min(d, pontoASegmento(p, { x: w.x1 / GRADE_DE_PROVA, y: w.y1 / GRADE_DE_PROVA }, { x: w.x2 / GRADE_DE_PROVA, y: w.y2 / GRADE_DE_PROVA }) - meia)
  }
  return d
}

/** O retângulo de 1 casa de fundo colado ao lado `dir` (unitário, no mundo) da peça, com a largura dela. */
function faixaNaFrente(p: PecaPosta, dir: RegionPoint, fundo = 1): Poligono {
  const a = (p.giro * Math.PI) / 180
  const [lw, lh] = [p.largura / GRADE_DE_PROVA, p.altura / GRADE_DE_PROVA]
  // A meia fundura da peça na direção `dir` e a meia largura de través.
  const meiaFundura = Math.abs((lw / 2) * (Math.cos(a) * dir.x + Math.sin(a) * dir.y)) + Math.abs((lh / 2) * (-Math.sin(a) * dir.x + Math.cos(a) * dir.y))
  const t = { x: -dir.y, y: dir.x }
  const meiaLargura = Math.abs((lw / 2) * (Math.cos(a) * t.x + Math.sin(a) * t.y)) + Math.abs((lh / 2) * (-Math.sin(a) * t.x + Math.cos(a) * t.y)) - EPS
  const c = { x: p.x / GRADE_DE_PROVA + dir.x * (meiaFundura + fundo / 2 + EPS), y: p.y / GRADE_DE_PROVA + dir.y * (meiaFundura + fundo / 2 + EPS) }
  const f = fundo / 2 - EPS
  return [
    { x: c.x - t.x * meiaLargura - dir.x * f, y: c.y - t.y * meiaLargura - dir.y * f },
    { x: c.x + t.x * meiaLargura - dir.x * f, y: c.y + t.y * meiaLargura - dir.y * f },
    { x: c.x + t.x * meiaLargura + dir.x * f, y: c.y + t.y * meiaLargura + dir.y * f },
    { x: c.x - t.x * meiaLargura + dir.x * f, y: c.y - t.y * meiaLargura + dir.y * f },
  ]
}

/** A direção, no mundo, do lado `norte` da peça sem giro (as costas do balcão e da lareira). */
function costasDoDesenho(p: PecaPosta): RegionPoint {
  const a = (p.giro * Math.PI) / 180
  return { x: Math.sin(a), y: -Math.cos(a) }
}

const ehMesa = (p: PecaPosta): boolean => usoDoObjeto(p.tipo)?.papel === 'mesa'
const barra = (p: PecaPosta): boolean => !ehMovelDoChao(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo)
const area = (p: PecaPosta): number => (p.largura / GRADE_DE_PROVA) * (p.altura / GRADE_DE_PROVA)

/** (a) As mesas iguais em grade (um "L" de 3 alinhadas) e em fila de 3 soltas (a comprida pode fazer fila). */
function contarGrade(pecas: readonly PecaPosta[], c: Contas): void {
  const mesas = pecas.filter(ehMesa)
  for (const m of mesas) {
    const iguais = mesas.filter((o) => o !== m && o.tipo === m.tipo)
    const naLinha = iguais.filter((o) => Math.abs(o.y - m.y) / GRADE_DE_PROVA < ALINHADAS)
    const naColuna = iguais.filter((o) => Math.abs(o.x - m.x) / GRADE_DE_PROVA < ALINHADAS)
    if (naLinha.length > 0 && naColuna.length > 0) c.grade += 1
    const comprida = Math.max(m.largura, m.altura) / GRADE_DE_PROVA >= 2
    if (!comprida && (naLinha.length >= 2 || naColuna.length >= 2)) c.filaDeSoltas += 1
  }
}

/** Conta os defeitos de um arranjo na sala; devolve quantos. */
function conferir(sala: SalaDeProva, arranjo: Arranjo, c: Contas, detalhes: string[], nome: string): number {
  const antes = Object.values(c).reduce((s, v) => s + v, 0)
  const foto = { ...c }
  const paredes = sala.mapa.walls
  const pecas = arranjo.pecas
  const poligonos = pecas.map((p) => cantos(p))
  contarGrade(pecas, c)
  pecas.forEach((p, k) => {
    const centro = { x: p.x / GRADE_DE_PROVA, y: p.y / GRADE_DE_PROVA }
    // (b) A cadeira: junto de uma mesa, e não com a costa na parede.
    if (CADEIRAS.has(p.tipo)) {
      const perto = Math.min(...pecas.map((m, j) => (ehMesa(m) ? distancia(poligonos[k], poligonos[j]) : Number.POSITIVE_INFINITY)))
      if (!(perto >= -EPS && perto <= CADEIRA_ATE + EPS)) c.cadeiraLonge += 1
      const meia = Math.min(p.largura, p.altura) / GRADE_DE_PROVA / 2
      if (ateAFace(centro, paredes) - meia < COSTA_NA_PAREDE) c.cadeiraNaParede += 1
    }
    // (c) A boca da lareira (a frente, oposta às costas do desenho) e a volta do fogo central.
    if (p.tipo === 'lareira' || p.tipo === 'fogueira') {
      const costas = costasDoDesenho(p)
      const dirs = p.tipo === 'lareira' ? [{ x: -costas.x, y: -costas.y }] : [costas, { x: -costas.x, y: -costas.y }, { x: costas.y, y: -costas.x }, { x: -costas.y, y: costas.x }]
      for (const d of dirs) {
        const faixa = faixaNaFrente(p, d)
        if (pecas.some((o, j) => j !== k && barra(o) && !separa(faixa, poligonos[j]))) c.bocaTapada += 1
      }
    }
    // (d) O balcão: a banqueta em dobro e a casa livre atrás dele.
    if (usoDoObjeto(p.tipo)?.papel === 'balcao') {
      const costas = costasDoDesenho(p)
      const frente = faixaNaFrente(p, { x: -costas.x, y: -costas.y }, 0.75)
      const banquetas = pecas.filter((o, j) => o.tipo === 'banqueta' && !separa(frente, poligonos[j])).length
      const desenhadas = usoDoObjeto(p.tipo)?.lugares ?? 0
      if ((desenhadas > 0 && banquetas > 0) || banquetas > Math.max(p.largura, p.altura) / GRADE_DE_PROVA + EPS) c.banquetaEmDobro += 1
      const atras = faixaNaFrente(p, costas)
      const meioDaCosta = { x: (atras[0].x + atras[1].x) / 2, y: (atras[0].y + atras[1].y) / 2 }
      if (ateAFace(meioDaCosta, paredes) < 1 - EPS || pecas.some((o, j) => j !== k && barra(o) && !separa(atras, poligonos[j]))) c.balcaoColado += 1
    }
    // (e) Coisa pequena não flutua.
    if (barra(p) && area(p) <= AREA_PEQUENA) {
      const maior = Math.min(...pecas.map((m, j) => (j !== k && barra(m) && area(m) > area(p) ? distancia([centro], poligonos[j]) : Number.POSITIVE_INFINITY)))
      if (Math.min(maior, ateAFace(centro, paredes)) > PEQUENA_ATE + EPS) c.pequenaSolta += 1
    }
  })
  // (f) A posição válida, no mundo, como em `posicaoValida.test.ts`.
  const comCorpo = paredes.filter((w) => w.door === null).map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, meia: meiaDoCorpo(w, GRADE_DE_PROVA) }))
  const portas = paredes.filter((w) => w.door !== null)
  const firmes = pecas.filter(barra)
  const ret = (p: PecaPosta): RetanguloGirado => ({ x: p.x, y: p.y, largura: p.largura, altura: p.altura, giro: p.giro })
  for (const p of pecas.filter((q) => !ehMovelDoChao(q.tipo))) {
    const outras = ehMovelDeCimaDaMesa(p.tipo) ? [] : firmes.filter((q) => q !== p).map(ret)
    const r = posicaoValida(ret(p), { paredes: comCorpo, portas, lado: GRADE_DE_PROVA, sala: sala.mapa.regions[0].points, outras })
    if (!r.ok && r.motivo !== undefined) c[r.motivo] += 1
  }
  const depois = Object.values(c).reduce((s, v) => s + v, 0)
  // `as`: Object.keys devolve string[]; `c` é um Contas literal, sem chave a mais.
  const mudou = (Object.keys(c) as (keyof Contas)[]).filter((k) => c[k] !== foto[k]).map((k) => `${k}+${c[k] - foto[k]}`)
  if (depois > antes && detalhes.length < 14) detalhes.push(`${nome} ${arranjo.arrumacao ?? arranjo.variante ?? ''}: ${mudou.join(' ')}`)
  return depois - antes
}

/** As portas da semente: a da rua num lado sorteado (o fundo muda) e, às vezes, uma segunda. */
function portasDaSemente(s: number, w: number, h: number): PortaDeProva[] {
  const aresta = s % 4
  const casas = aresta % 2 === 0 ? w : h
  const portas: PortaDeProva[] = [{ aresta, casa: Math.floor(casas / 2) + ((s % 5) - 2) }]
  if (s % 3 === 0) portas.push({ aresta: (aresta + 1) % 4, casa: 1 + (s % Math.max(1, (aresta % 2 === 0 ? h : w) - 2)) })
  return portas
}

const VARIANTE_DA_SEMENTE = (s: number): string => (s % 5 === 0 ? 'estalagemDeFogoCentral' : s % 7 === 0 ? 'tavernaDePorto' : VARIANTE_DE_BASE)

describe('a arrumação da taverna (aceite de 20/12/2026)', () => {
  it(`${SEMENTES} sementes x 3 salões: sem grade, cadeira na mesa, boca livre, balcão certo, nada flutua, posição válida`, () => {
    const c: Contas = { grade: 0, filaDeSoltas: 0, cadeiraLonge: 0, cadeiraNaParede: 0, bocaTapada: 0, banquetaEmDobro: 0, balcaoColado: 0, pequenaSolta: 0, fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0 }
    const detalhes: string[] = []
    const arrumacoes = new Set<string>()
    let sementesComDefeito = 0
    for (let s = 1; s <= SEMENTES; s += 1) {
      let defeitos = 0
      for (const [w, h] of SALOES) {
        const nome = `s${s} ${w}x${h}`
        const sala = salaDeProva({ nome, pontos: retangulo(w, h), portas: portasDaSemente(s, w, h) }, { material: 'madeira', thickness: ESPESSURAS[s % 3] })
        const grade = gradeDaSala(sala.mapa, sala.salaId)
        if (grade === null) throw new Error(`sem grade: ${nome}`)
        const arranjo = arranjarNaSala(grade, TAVERNA, { semente: s, epoca: 'medieval', padrao: PADROES[s % 3], variante: VARIANTE_DA_SEMENTE(s) })
        if (arranjo.arrumacao !== undefined) arrumacoes.add(arranjo.arrumacao)
        defeitos += conferir(sala, arranjo, c, detalhes, nome)
      }
      if (defeitos > 0) sementesComDefeito += 1
    }
    const mensagem = `sementes com defeito: ${sementesComDefeito} | ${JSON.stringify(c)} | arrumações: ${[...arrumacoes].join(', ')} | ${detalhes.join(' | ')}`
    expect(c, mensagem).toEqual({ grade: 0, filaDeSoltas: 0, cadeiraLonge: 0, cadeiraNaParede: 0, bocaTapada: 0, banquetaEmDobro: 0, balcaoColado: 0, pequenaSolta: 0, fora: 0, cruza: 0, parede: 0, porta: 0, sobre: 0 })
    expect(arrumacoes.size, mensagem).toBeGreaterThanOrEqual(3)
  }, 180_000)
})
