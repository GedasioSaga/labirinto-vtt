import type { Agua, RegionPoint } from '../../types/map'
import { marchingSquares, signedArea } from '../floorContour'
import { type Aneis, areaComSinal, BANCOS_MAX, caixaDosAneis, indiceDosAneis, indiceGuardado, invertido, PONTOS_DOS_BANCOS_MAX } from './aneis'
import { AMOSTRA_DA_CURVA, curvaGuardada, noFioDaAgua } from './forma'
import { aplicarTraco, gradeQueCobre, simplificarAnel } from './pincel'

/**
 * AREIA NO MAR (28/12/2026): a areia pintada em qualquer lugar da água e da beira dela (`Agua.bancos`, e
 * `LadoDeFora.areia` no mar do fundo). A água de verdade é o contorno menos esta areia.
 *
 * O pincel junta ou tira a forma do traço cortando os anéis onde ela os cruza: o resto de cada anel fica com os mesmos
 * números. Refazer a forma inteira numa grade a cada traço ia comendo a costa toda, e o mar de 200 x 200 casas travava.
 */

/** Quanto a curva do traço pode fugir da redonda, em casas: meia unidade do desenho, menos que o ruído da beira. */
const TOLERANCIA_EM_CASAS = 0.012
/** Areia (ou buraco) menor que isto, em casas², não fica: some como farelo do corte. */
const MENOR_PEDACO = 0.06
/** Tentativas com o raio um tico maior quando o corte cai em cima de um canto. */
const TENTATIVAS = 6
const MAIS_NO_RAIO = 0.007

/** A precisão gravada, em px: inteiro nas casas grandes (metade do arquivo) e meio px nas pequenas. */
const passoGravado = (grid: number): number => (grid >= 64 ? 1 : 0.5)

/** Até onde o raso em volta da areia do mar do fundo se desenha, em casas (`uModo.z` do shader), e um tico mais. */
export const RASO_DO_FUNDO_EM_CASAS = 3

export interface ResultadoDoPincelDeAreia {
  /** A areia nova; `undefined` = nenhuma. A MESMA lista quando o traço não mudou nada. */
  bancos: number[][] | undefined
  /** Passou do teto: nada mudou, e quem chama avisa. */
  cheio: boolean
}

interface Pedaco {
  de: number
  ate: number
  /** Os pontos, das duas pontas inclusive. */
  xy: number[]
}

/** A forma que o pincel cobre, em anéis: o de fora com área positiva, o buraco negativa (o traço que dá a volta). */
export function formaDoTraco(traco: readonly RegionPoint[], raio: number, grid: number): number[][] {
  const caixa = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const p of traco) {
    caixa.minX = Math.min(caixa.minX, p.x)
    caixa.minY = Math.min(caixa.minY, p.y)
    caixa.maxX = Math.max(caixa.maxX, p.x)
    caixa.maxY = Math.max(caixa.maxY, p.y)
  }
  if (!Number.isFinite(caixa.minX)) return []
  const g = gradeQueCobre(caixa, grid, raio)
  const valores = new Float32Array(g.cols * g.rows).fill(2 * g.passo)
  aplicarTraco(valores, g, traco, raio, true)
  const aneis = marchingSquares(valores, g.cols, g.rows, g.x0, g.y0, g.passo).filter((a) => a.length >= 3)
  let maior = 0
  for (const a of aneis) if (Math.abs(signedArea(a)) > Math.abs(maior)) maior = signedArea(a)
  const saida: number[][] = []
  for (const anel of aneis) {
    const xy = simplificarAnel(anel, grid * TOLERANCIA_EM_CASAS).flatMap((p) => [p.x, p.y])
    if (xy.length >= 6) saida.push(maior < 0 ? invertido(xy) : xy)
  }
  return saida
}

/** Onde os anéis `s` e `t` se cruzam: por anel, a posição (lado + fração) e o número do cruzamento, em ordem. */
function cruzar(s: Aneis, t: Aneis): { pontos: number[]; deS: { onde: number; id: number }[][]; deT: { onde: number; id: number }[][] } {
  const pontos: number[] = []
  const deS = s.map((): { onde: number; id: number }[] => [])
  const deT = t.map((): { onde: number; id: number }[] => [])
  const caixa = caixaDosAneis(t)
  if (caixa === null) return { pontos, deS, deT }
  const faixa = Math.max(1, (caixa.y1 - caixa.y0) / 64)
  const linha = (y: number): number => Math.floor((y - caixa.y0) / faixa)
  const daFaixa = new Map<number, [number, number][]>()
  t.forEach((xy, anel) => {
    const n = xy.length / 2
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n
      const fim = linha(Math.max(xy[i * 2 + 1], xy[j * 2 + 1]))
      for (let f = linha(Math.min(xy[i * 2 + 1], xy[j * 2 + 1])); f <= fim; f += 1) {
        const lista = daFaixa.get(f)
        if (lista === undefined) daFaixa.set(f, [[anel, i]])
        else lista.push([anel, i])
      }
    }
  })
  s.forEach((xy, anelS) => {
    const n = xy.length / 2
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n
      const [ax, ay, bx, by] = [xy[i * 2], xy[i * 2 + 1], xy[j * 2], xy[j * 2 + 1]]
      if (Math.max(ax, bx) < caixa.x0 || Math.min(ax, bx) > caixa.x1 || Math.max(ay, by) < caixa.y0 || Math.min(ay, by) > caixa.y1) continue
      const [f0, f1] = [linha(Math.min(ay, by)), linha(Math.max(ay, by))]
      for (let f = f0; f <= f1; f += 1) {
        for (const [anelT, k] of daFaixa.get(f) ?? []) {
          const w = t[anelT]
          const l = (k + 1) % (w.length / 2)
          const [cx, cy, dx, dy] = [w[k * 2], w[k * 2 + 1], w[l * 2], w[l * 2 + 1]]
          const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
          if (den === 0) continue
          const p = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den
          const q = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den
          if (!(p >= 0 && p < 1 && q >= 0 && q < 1)) continue
          const y = ay + (by - ay) * p
          // O par de lados que divide várias faixas conta numa só: a do cruzamento.
          const dono = Math.min(f1, linha(Math.max(cy, dy)), Math.max(f0, linha(Math.min(cy, dy)), linha(y)))
          if (dono !== f) continue
          const id = pontos.length / 2
          pontos.push(ax + (bx - ax) * p, y)
          deS[anelS].push({ onde: i + p, id })
          deT[anelT].push({ onde: k + q, id })
        }
      }
    }
  })
  for (const lista of [...deS, ...deT]) lista.sort((a, b) => a.onde - b.onde)
  return { pontos, deS, deT }
}

/** O anel partido nos cruzamentos dele, cada pedaço de um ao seguinte. */
function partir(xy: readonly number[], cruza: readonly { onde: number; id: number }[], pontos: readonly number[]): Pedaco[] {
  const n = xy.length / 2
  return cruza.map((a, k) => {
    const b = cruza[(k + 1) % cruza.length]
    const daVolta = k === cruza.length - 1 ? n : 0
    const lista = [pontos[a.id * 2], pontos[a.id * 2 + 1]]
    for (let i = Math.floor(a.onde) + 1; i <= Math.floor(b.onde) + daVolta; i += 1) lista.push(xy[(i % n) * 2], xy[(i % n) * 2 + 1])
    lista.push(pontos[b.id * 2], pontos[b.id * 2 + 1])
    return { de: a.id, ate: b.id, xy: lista }
  })
}

/** O meio do lado mais comprido do pedaço: longe das pontas, onde a pergunta "dentro ou fora?" é certa. */
function meioDoPedaco(xy: readonly number[]): [number, number] {
  let maior = -1
  let meio: [number, number] = [xy[0], xy[1]]
  for (let i = 0; i + 3 < xy.length; i += 2) {
    const l = Math.hypot(xy[i + 2] - xy[i], xy[i + 3] - xy[i + 1])
    if (l > maior) {
      maior = l
      meio = [(xy[i] + xy[i + 2]) / 2, (xy[i + 1] + xy[i + 3]) / 2]
    }
  }
  return meio
}

/** Os pedaços emendados pelas pontas, em anéis; `null` = alguma ponta sem par (o corte caiu em cima de um canto). */
function emendar(pedacos: readonly Pedaco[]): number[][] | null {
  const porInicio = new Map<number, Pedaco>()
  for (const p of pedacos) {
    if (porInicio.has(p.de)) return null
    porInicio.set(p.de, p)
  }
  const aneis: number[][] = []
  for (const primeiro of pedacos) {
    if (!porInicio.has(primeiro.de)) continue
    const anel: number[] = []
    let atual: Pedaco | undefined = primeiro
    while (atual !== undefined) {
      porInicio.delete(atual.de)
      for (let i = 0; i < atual.xy.length - 2; i += 1) anel.push(atual.xy[i])
      if (atual.ate === primeiro.de) break
      atual = porInicio.get(atual.ate)
    }
    if (atual === undefined) return null
    aneis.push(anel)
  }
  return aneis
}

/** O anel na precisão gravada, sem ponto repetido; `null` = farelo. */
function anelGravado(xy: readonly number[], grid: number): number[] | null {
  const passo = passoGravado(grid)
  const saida: number[] = []
  for (let i = 0; i + 1 < xy.length; i += 2) {
    const x = Math.round(xy[i] / passo) * passo
    const y = Math.round(xy[i + 1] / passo) * passo
    const n = saida.length
    if (n >= 2 && saida[n - 2] === x && saida[n - 1] === y) continue
    saida.push(x, y)
  }
  while (saida.length > 2 && saida[0] === saida[saida.length - 2] && saida[1] === saida[saida.length - 1]) saida.length -= 2
  return saida.length >= 6 && Math.abs(areaComSinal(saida)) >= MENOR_PEDACO * grid * grid ? saida : null
}

function juntarOuTirar(bancos: Aneis, forma: Aneis, mais: boolean, grid: number): { ficam: (readonly number[])[]; novos: number[][] } | null {
  const { pontos, deS, deT } = cruzar(bancos, forma)
  if ([...deS, ...deT].some((lista) => lista.length % 2 === 1)) return null
  const naForma = indiceDosAneis(forma, grid)
  const naAreia = indiceDosAneis(bancos, grid)
  const ficam: (readonly number[])[] = []
  const pedacos: Pedaco[] = []
  const novos: number[][] = []
  bancos.forEach((xy, i) => {
    if (deS[i].length === 0) {
      if (!naForma.dentro(xy[0], xy[1])) ficam.push(xy)
      return
    }
    for (const p of partir(xy, deS[i], pontos)) if (!naForma.dentro(...meioDoPedaco(p.xy))) pedacos.push(p)
  })
  forma.forEach((xy, i) => {
    // Pondo, entra a borda do traço que está fora da areia; tirando, a que está dentro, ao contrário (vira beira de água).
    const entra = (x: number, y: number): boolean => naAreia.dentro(x, y) !== mais
    if (deT[i].length === 0) {
      if (entra(xy[0], xy[1])) novos.push(mais ? xy.slice() : invertido(xy))
      return
    }
    for (const p of partir(xy, deT[i], pontos)) if (entra(...meioDoPedaco(p.xy))) pedacos.push(mais ? p : { de: p.ate, ate: p.de, xy: invertido(p.xy) })
  })
  const emendados = emendar(pedacos)
  return emendados === null ? null : { ficam, novos: [...novos, ...emendados] }
}

/**
 * A areia depois do traço do pincel (px de mundo): `mais` põe, senão tira. Os anéis que o traço não toca são os mesmos
 * objetos. Vale também por cima da terra: é a praia mais larga.
 */
export function bancosComPincel(bancos: readonly number[][] | undefined, traco: readonly RegionPoint[], raio: number, mais: boolean, grid: number): ResultadoDoPincelDeAreia {
  const antes = bancos ?? []
  const mesmos = { bancos: bancos === undefined || bancos.length === 0 ? undefined : (bancos as number[][]), cheio: false }
  if (traco.length === 0 || (!mais && antes.length === 0)) return mesmos
  for (let tentativa = 0; tentativa < TENTATIVAS; tentativa += 1) {
    const feito = juntarOuTirar(antes, formaDoTraco(traco, raio * (1 + MAIS_NO_RAIO * tentativa), grid), mais, grid)
    if (feito === null) continue
    if (feito.novos.length === 0 && feito.ficam.length === antes.length) return mesmos
    const novos = feito.novos.map((xy) => anelGravado(xy, grid)).filter((xy): xy is number[] => xy !== null)
    const saida = [...feito.ficam.map((xy) => xy as number[]), ...novos]
    if (mais && (saida.length > BANCOS_MAX || saida.reduce((soma, xy) => soma + xy.length / 2, 0) > PONTOS_DOS_BANCOS_MAX)) return { ...mesmos, cheio: true }
    return { bancos: saida.length === 0 ? undefined : saida, cheio: false }
  }
  return mesmos
}

/** A areia andando (dx, dy) com a água dela. */
export function bancosMovidos(bancos: readonly (readonly number[])[], dx: number, dy: number): number[][] {
  return bancos.map((xy) => xy.map((v, i) => noFioDaAgua(v + (i % 2 === 0 ? dx : dy))))
}

/** O ponto (px de mundo) está na areia pintada desta água? */
export function naAreiaPintada(bancos: Aneis | undefined, grid: number, x: number, y: number): boolean {
  return bancos !== undefined && bancos.length > 0 && indiceGuardado(bancos, grid).dentro(x, y)
}

// ---------- a beira de verdade ----------

/** A beira da água com areia pintada, em linhas abertas e com a água do lado positivo (`campo.ts`). */
export interface BeirasDaAgua {
  /** O contorno desenhado e a beira da terra (`Agua.ilhas`), onde a areia não os cobre. O mar do fundo não tem: a água dele não acaba. */
  naturais: number[][]
  /** A borda da areia, onde ela dá na água. */
  daAreia: number[][]
}

/** Lados compridos partidos: a margem e o recorte da jogadora perguntam ponto a ponto. */
export function anelAdensado(xy: readonly number[], passo: number): number[] {
  const n = xy.length / 2
  const saida: number[] = []
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n
    const dx = xy[j * 2] - xy[i * 2]
    const dy = xy[j * 2 + 1] - xy[i * 2 + 1]
    const partes = Math.max(1, Math.ceil(Math.hypot(dx, dy) / passo))
    for (let k = 0; k < partes; k += 1) saida.push(noFioDaAgua(xy[i * 2] + (dx * k) / partes), noFioDaAgua(xy[i * 2 + 1] + (dy * k) / partes))
  }
  return saida
}

/** Os trechos do anel em que `fica` vale, cada ponta até a divisa (achada ao meio, dez vezes). */
function trechosEmQue(xy: readonly number[], fica: (x: number, y: number) => boolean): number[][] {
  const n = xy.length / 2
  const marca = Array.from({ length: n }, (_, i) => fica(xy[i * 2], xy[i * 2 + 1]))
  if (marca.every(Boolean)) return [[...xy, xy[0], xy[1]]]
  const divisa = (dentro: number, fora: number): [number, number] => {
    let [ax, ay, bx, by] = [xy[dentro * 2], xy[dentro * 2 + 1], xy[fora * 2], xy[fora * 2 + 1]]
    for (let k = 0; k < 10; k += 1) {
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2]
      if (fica(mx, my)) [ax, ay] = [mx, my]
      else [bx, by] = [mx, my]
    }
    return [noFioDaAgua(ax), noFioDaAgua(ay)]
  }
  const saida: number[][] = []
  const inicio = marca.indexOf(false)
  let atual: number[] | null = null
  for (let k = 1; k <= n; k += 1) {
    const i = (inicio + k) % n
    const antes = (i + n - 1) % n
    if (marca[i]) {
      atual ??= divisa(i, antes)
      atual.push(xy[i * 2], xy[i * 2 + 1])
    } else if (atual !== null) {
      atual.push(...divisa(antes, i))
      saida.push(atual)
      atual = null
    }
  }
  return saida
}

const beirasPorAgua = new WeakMap<Agua, { grid: number; beiras: BeirasDaAgua }>()

/** A beira de verdade do lago ou do mar com areia pintada, guardada pela própria água. Sem areia, quem chama usa a curva. */
export function beirasDaAgua(agua: Agua, grid: number): BeirasDaAgua {
  const ja = beirasPorAgua.get(agua)
  if (ja !== undefined && ja.grid === grid) return ja.beiras
  const bancos = agua.bancos ?? []
  const curva = curvaGuardada(agua, grid)
  const orientada = areaComSinal(curva) >= 0 ? curva : invertido(curva)
  const areia = indiceGuardado(bancos, grid)
  const agua0 = indiceDosAneis([curva], grid)
  const ilhas = agua.ilhas ?? []
  const terra = indiceGuardado(ilhas, grid)
  // O anel tem a areia, ou a terra, do lado positivo; a beira tem a água.
  const daBeira = (xy: readonly number[]): number[] => anelAdensado(invertido(xy), grid * AMOSTRA_DA_CURVA)
  const beiras: BeirasDaAgua = {
    naturais: [
      ...(agua.doFundo === true ? [] : trechosEmQue(orientada, (x, y) => !areia.dentro(x, y) && !terra.dentro(x, y))),
      ...ilhas.flatMap((xy) => trechosEmQue(daBeira(xy), (x, y) => agua0.dentro(x, y) && !areia.dentro(x, y))),
    ],
    daAreia: bancos.flatMap((xy) => trechosEmQue(daBeira(xy), (x, y) => agua0.dentro(x, y) && !terra.dentro(x, y))),
  }
  beirasPorAgua.set(agua, { grid, beiras })
  return beiras
}
