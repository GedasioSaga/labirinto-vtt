import { BIT_DO_LADO, LADOS, OPOSTO, vizinha, type GradeDaSala, type Lado, type PortaDaSala } from '../gradeDaSala'
import { casasDaArestaNaGrade, type PlantaGerada } from './gerador'

/*
 * O RECORTE DO CÔMODO (P5, §3 do plano): cada cômodo da planta vira uma `GradeDaSala` de verdade, no molde de
 * `recorteDaGrade` (`zonas.ts`), mas SEM divisa: a parede da planta é parede de verdade, com `barra` e `encosto` (a
 * cama encosta nela como numa parede de fora). A porta e a boca do corredor (a passagem) barram o passo e não dão
 * encosto. As portas do recorte são a porta da rua que cai no cômodo (da grade da casa), as portas da planta e as
 * passagens, com a frente para dentro do cômodo (1 a 3 casas).
 */

/** A frente para dentro: a casa colada e as de trás, enquanto ficam no cômodo (até 3). */
const FRENTE_MAXIMA = 3

/** O lado de `a` em que fica `b` (as duas casas da aresta); `undefined` se não são vizinhas. */
function ladoEntre(g: GradeDaSala, a: number, b: number): Lado | undefined {
  return LADOS.find((lado) => vizinha(g, a, lado) === b)
}

interface Aresta {
  /** A casa do cômodo. */
  readonly casa: number
  /** O lado dela que dá para o outro cômodo. */
  readonly lado: Lado
  /** Parede lisa (dá encosto). */
  readonly parede: boolean
  /** O id da porta do recorte, se é porta ou passagem. */
  readonly porta?: string
}

/** As arestas do cômodo `k` com outro cômodo: a parede, a porta e a passagem. */
function arestasDoComodo(g: GradeDaSala, planta: PlantaGerada, k: number, dele: ReadonlySet<number>): Aresta[] {
  const saida: Aresta[] = []
  const comPorta = new Map<number, string>()
  planta.portas.forEach((p, n) => {
    if (p.comodos[0] === k || p.comodos[1] === k) for (const a of p.arestas) comPorta.set(a, `planta:porta:${n}`)
  })
  const ponta = (chave: number, porta: string | undefined, parede: boolean): void => {
    const [a, b] = casasDaArestaNaGrade(g.colunas, chave)
    const casa = dele.has(a) ? a : dele.has(b) ? b : -1
    if (casa < 0) return
    const lado = ladoEntre(g, casa, casa === a ? b : a)
    if (lado !== undefined) saida.push({ casa, lado, parede, ...(porta === undefined ? {} : { porta }) })
  }
  for (const chave of planta.paredes) ponta(chave, comPorta.get(chave), !comPorta.has(chave))
  planta.passagens.forEach((chave, n) => ponta(chave, `planta:passagem:${n}`, false))
  return saida
}

/** A grade do cômodo `k` da planta, recortada da grade da casa (a de antes das paredes da planta). */
export function recorteDoComodo(g: GradeDaSala, planta: PlantaGerada, k: number): GradeDaSala {
  const casas = planta.comodos[k].casas
  const dele = new Set(casas)
  let c1 = g.colunas
  let l1 = g.linhas
  let c2 = -1
  let l2 = -1
  for (const i of casas) {
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    c1 = Math.min(c1, c)
    c2 = Math.max(c2, c)
    l1 = Math.min(l1, l)
    l2 = Math.max(l2, l)
  }
  const cw = c2 - c1 + 1
  const ch = l2 - l1 + 1
  const local = (i: number): number => {
    if (!dele.has(i)) return -1
    return (Math.floor(i / g.colunas) - l1) * cw + (i % g.colunas) - c1
  }
  const n = cw * ch
  const dentro = new Uint8Array(n)
  const ocupada = new Uint8Array(n)
  const barra = new Uint8Array(n)
  const encosto = new Uint8Array(n)
  const reservada = new Uint8Array(n)
  for (const i of casas) {
    const j = local(i)
    dentro[j] = g.dentro[i]
    ocupada[j] = g.ocupada[i]
    barra[j] = g.barra[i]
    encosto[j] = g.encosto[i]
    reservada[j] = g.reservada?.[i] ?? 0
  }
  const portas: PortaDaSala[] = []
  // A porta da rua (e qualquer porta da casa) cuja âncora cai no cômodo, com a frente que fica nele.
  for (const p of g.portas) {
    const ancora = local(p.ancora)
    if (ancora < 0) continue
    const frente = p.frente.map((fila) => fila.map(local).filter((x) => x >= 0)).filter((fila) => fila.length > 0)
    portas.push({ ...p, ancora, frente })
  }
  const frentes = new Map<string, { casas: number[]; lado: Lado }>()
  for (const a of arestasDoComodo(g, planta, k, dele)) {
    const j = local(a.casa)
    const bit = BIT_DO_LADO[a.lado]
    barra[j] |= bit
    if (a.parede) encosto[j] |= bit
    else encosto[j] &= ~bit
    if (a.porta === undefined) continue
    const f = frentes.get(a.porta) ?? { casas: [], lado: a.lado }
    f.casas.push(a.casa)
    frentes.set(a.porta, f)
  }
  for (const [id, f] of frentes) {
    const frente: number[][] = []
    let fila = f.casas
    for (let d = 0; d < FRENTE_MAXIMA && fila.length > 0; d += 1) {
      frente.push(fila.map(local))
      fila = fila.map((i) => vizinha(g, i, OPOSTO[f.lado])).filter((i) => i >= 0 && local(i) >= 0)
    }
    const ancora = local(f.casas[Math.floor(f.casas.length / 2)])
    portas.push({ id, secreta: false, vao: id.startsWith('planta:passagem'), frente, ancora })
  }
  return {
    salaId: g.salaId,
    piso: g.piso,
    lado: g.lado,
    colunas: cw,
    linhas: ch,
    quadro: { ...g.quadro, origem: { x: g.quadro.origem.x + c1 * g.lado, y: g.quadro.origem.y + l1 * g.lado } },
    dentro,
    ocupada,
    barra,
    encosto,
    portas,
    obstaculos: g.obstaculos,
    reservada,
  }
}
