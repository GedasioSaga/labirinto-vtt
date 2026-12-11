/**
 * O CAMPO DE ALTURA DA MONTANHA (16/11/2026), tirado de `montanha.ts` na Fase 3 da arrumação (11/12/2026) sem mudar
 * nada: o terreno em grade de 1 px (o esqueleto na grade, as arestas, a erosão, o borrão e a distância do nível), a
 * montagem em passos (`montarTerreno`) e a sombra no chão.
 */
import { hash, passoSuave } from '../../../ruido'
import { G } from '../contexto'
import { ruido } from '../motor'
import type { Relevo } from './relevos'
import { distanciaAoPe, esqueleto, maximoSuave, minimoSuave, naTela, noObjeto, type CristaEmPx, type Molde, type Pedaco } from './esqueleto'
import type { Projecao } from './projecao'

// ---------- o campo de altura ----------

/**
 * A encosta de uma aresta, CÔNCAVA: íngreme junto do fio (as duas inclinações somadas) e mais branda longe dele (só a
 * de longe), com a troca a uns `CURVA_DO_FLANCO` px do fio. A grota entre dois esporões sai em V no alto e de fundo
 * aberto embaixo, e o pé dos esporões se junta numa encosta só (com a encosta reta, sobrava chão chato entre eles e
 * os esporões liam como espinhos num prato). A de longe passa da descida de um esporão (cerca de 1): o esporão
 * aparece por cima do flanco da crista. O raio arredonda o fio (px). 1 = 45 graus.
 */
const INCLINACAO_PERTO_DO_FIO = 1.4
const INCLINACAO_DO_FLANCO = 1.1
const CURVA_DO_FLANCO = 25
const RAIO_DA_CRISTA = 4
/** O pé: o teto com que o relevo pode subir da beira (só apara a ponta de um esporão) e a emenda com a encosta (px). */
const INCLINACAO_DO_PE = 1.7
const EMENDA_DO_PE = 8
/**
 * A BASE do maciço, por baixo das arestas: sobe da beira do pé com inclinação branda até um teto (fração do cume mais
 * alto). Em cima as arestas passam dela (o alto é recortado); embaixo ela fica por cima (a encosta baixa é lisa e
 * desce até o pé). Sem ela sobrava um anel chato entre a ponta dos esporões e a beira, e a montanha lia como prato.
 */
const INCLINACAO_DA_BASE = 0.5
const TETO_DA_BASE = 0.22
/** A emenda entre a base e as arestas (fração do cume mais alto): sem quina onde a encosta encontra a base. */
const EMENDA_DA_BASE = 0.07
/** Abaixo disto (px) o campo não precisa de conta: é chão longe do pé. */
const FUNDO = -6
/** A grade grossa do esqueleto (px): a conta cara anda de 2 em 2 e a fina é interpolada (a crista já é arredondada). */
const PASSO_GROSSO = 2
/** O empurrão do ruído antes de ler o esqueleto: a amplitude e o tamanho da onda, em fração do raio médio. */
const TORCIDO = 0.06
const ONDA_DO_TORCIDO = 0.45
/** As arestas de rocha: a força (fração do cume mais alto), a onda (fração do raio médio) e as oitavas. */
const FORCA_DAS_ARESTAS = 0.03
const ONDA_DAS_ARESTAS = 0.1
const OITAVAS_DAS_ARESTAS = 3
/** As arestas miúdas, na grade fina, e a altura (px) abaixo da qual elas somem (a beira fica lisa para o alfa). */
const FORCA_DAS_ARESTAS_MIUDAS = 0.016
const ONDA_DAS_ARESTAS_MIUDAS = 0.045
const ARESTAS_ACIMA_DE = 8
/** O côncavo em duas escalas: o borrão (px) e a régua de cada um (a grota em V de inclinação do flanco fica perto de 1). */
const RAIO_DO_CONCAVO = 4
const REGUA_DO_CONCAVO = 3.2
const RAIO_DO_LARGO = 12
const REGUA_DO_LARGO = 9
/** Abaixo disto a inclinação não divide a distância (o cume chato não faz a distância explodir). */
const INCLINACAO_MINIMA = 0.3
/** Linhas de grade entre duas pausas do preparo: cada pausa fica bem abaixo da fatia de 8 ms da fila. */
export const LINHAS_POR_PASSO = 24

/** O relevo pronto, na TELA, numa grade de 1 px com o nó (0, 0) em (x0, y0). */
export interface Terreno {
  readonly x0: number
  readonly y0: number
  readonly nx: number
  readonly ny: number
  /** A altura (px; negativa no chão em volta), a inclinação, o côncavo miúdo e o largo, e a distância até o pé (negativa dentro). */
  readonly h: Float32Array
  readonly gx: Float32Array
  readonly gy: Float32Array
  readonly concavo: Float32Array
  readonly largo: Float32Array
  readonly pe: Float32Array
  /** A distância até a borda da sombra no chão (negativa dentro). */
  readonly sombra: Float32Array
  /** O cume mais alto (px) e as caixas do pé e da sombra. */
  readonly maisAlto: number
  readonly caixaDoPe: readonly [number, number, number, number]
  readonly caixaDaSombra: readonly [number, number, number, number]
  /** A 3/4, feita só quando pedida. */
  tres?: Projecao
}

/** O que `lerTerreno` devolve: altura, inclinação em x e em y, o côncavo e o largo (sem alocar no laço do pintor). */
export const LIDO = new Float64Array(5)

export function lerTerreno(t: Terreno, x: number, y: number): void {
  let fx = x - t.x0
  let fy = y - t.y0
  fx = fx < 0 ? 0 : fx > t.nx - 1.001 ? t.nx - 1.001 : fx
  fy = fy < 0 ? 0 : fy > t.ny - 1.001 ? t.ny - 1.001 : fy
  const i = Math.floor(fx)
  const j = Math.floor(fy)
  const tx = fx - i
  const ty = fy - j
  const a = j * t.nx + i
  const b = a + 1
  const c = a + t.nx
  const d = c + 1
  const w00 = (1 - tx) * (1 - ty)
  const w10 = tx * (1 - ty)
  const w01 = (1 - tx) * ty
  const w11 = tx * ty
  LIDO[0] = t.h[a] * w00 + t.h[b] * w10 + t.h[c] * w01 + t.h[d] * w11
  LIDO[1] = t.gx[a] * w00 + t.gx[b] * w10 + t.gx[c] * w01 + t.gx[d] * w11
  LIDO[2] = t.gy[a] * w00 + t.gy[b] * w10 + t.gy[c] * w01 + t.gy[d] * w11
  LIDO[3] = t.concavo[a] * w00 + t.concavo[b] * w10 + t.concavo[c] * w01 + t.concavo[d] * w11
  LIDO[4] = t.largo[a] * w00 + t.largo[b] * w10 + t.largo[c] * w01 + t.largo[d] * w11
}

/** Um valor de uma grade de nx x ny com o nó (0, 0) em (x0, y0), interpolado; fora dela, `fora`. */
export function naGrade(g: Float32Array, nx: number, ny: number, x0: number, y0: number, x: number, y: number, fora: number): number {
  const fx = x - x0
  const fy = y - y0
  if (fx < 0 || fy < 0 || fx >= nx - 1 || fy >= ny - 1) return fora
  const i = Math.floor(fx)
  const j = Math.floor(fy)
  const tx = fx - i
  const ty = fy - j
  const a = j * nx + i
  return (g[a] * (1 - tx) + g[a + 1] * tx) * (1 - ty) + (g[a + nx] * (1 - tx) + g[a + nx + 1] * tx) * ty
}

/** A distância do ponto ao pedaço e onde ele cai nele (0 a 1), em `PERTO`. */
const PERTO = new Float64Array(2)
function pertoDoPedaco(p: Pedaco, x: number, y: number): void {
  const ex = p.bx - p.ax
  const ey = p.by - p.ay
  const l2 = ex * ex + ey * ey
  let t = l2 > 0 ? ((x - p.ax) * ex + (y - p.ay) * ey) / l2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const dx = x - p.ax - ex * t
  const dy = y - p.ay - ey * t
  PERTO[0] = Math.sqrt(dx * dx + dy * dy)
  PERTO[1] = t
}

/** A encosta de uma aresta: quanto ela desceu a `d` px do fio (côncava; o fio é arredondado). */
function descida(d: number): number {
  const r = Math.sqrt(d * d + RAIO_DA_CRISTA * RAIO_DA_CRISTA) - RAIO_DA_CRISTA
  return (INCLINACAO_PERTO_DO_FIO * r) / (1 + r / CURVA_DO_FLANCO) + INCLINACAO_DO_FLANCO * r
}

/** A grade grossa do esqueleto: cada pedaço pinta só onde a encosta dele ainda está acima do `FUNDO`. */
function* esqueletoNaGrade(pedacos: readonly Pedaco[], x0: number, y0: number, nx: number, ny: number, torcidoX: Float32Array, torcidoY: Float32Array, folga: number): Generator<void, Float32Array, void> {
  const h = new Float32Array(nx * ny).fill(FUNDO)
  let feitos = 0
  for (const p of pedacos) {
    const alcance = (Math.max(p.ha, p.hb) - FUNDO) / INCLINACAO_DO_FLANCO + RAIO_DA_CRISTA + folga
    const i0 = Math.max(0, Math.floor((Math.min(p.ax, p.bx) - alcance - x0) / PASSO_GROSSO))
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(p.ax, p.bx) + alcance - x0) / PASSO_GROSSO))
    const j0 = Math.max(0, Math.floor((Math.min(p.ay, p.by) - alcance - y0) / PASSO_GROSSO))
    const j1 = Math.min(ny - 1, Math.ceil((Math.max(p.ay, p.by) + alcance - y0) / PASSO_GROSSO))
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const o = j * nx + i
        pertoDoPedaco(p, torcidoX[o], torcidoY[o])
        const v = p.ha + (p.hb - p.ha) * PERTO[1] - descida(PERTO[0])
        if (v > h[o]) h[o] = v
      }
    }
    feitos += (i1 - i0 + 1) * (j1 - j0 + 1)
    // Uma pausa a cada ~60 mil nós: o pedaço da crista da grande pinta ~25 mil.
    if (feitos > 60_000) {
      feitos = 0
      yield
    }
  }
  return h
}

/** As arestas de rocha: ruído "de crista" (1 - |ruído|, ao quadrado) em oitavas, com a média tirada. */
function arestas(x: number, y: number, k0: number, semente: number): number {
  let soma = 0
  let peso = 0
  let a = 1
  let k = k0
  for (let o = 0; o < OITAVAS_DAS_ARESTAS; o += 1) {
    const r = 1 - Math.abs(2 * ruido(x * k + semente + o * 17, y * k + o * 29))
    soma += a * r * r
    peso += a
    a *= 0.5
    k *= 2.07
  }
  return soma / peso - 0.42
}

/**
 * As GROTAS: o ruído de erosão em células (a técnica do "eroded terrain noise" de Clay John, 2022, refeita aqui). Em
 * cada célula um ponto sorteado; em volta dele, listras cuja onda corre DE LADO na encosta (perpendicular à
 * inclinação), então os sulcos descem morro abaixo. As oitavas finas usam a inclinação já sulcada pelas grossas: os
 * sulcos miúdos entortam para dentro dos maiores e a rede ramifica. Na encosta plana a onda some (sem listra no pé).
 * O peso de cada ponto é um sino barato (1 - d²/r²)², e o cosseno sai de tabela: a conta roda no relevo inteiro.
 */
const CELULA_DA_EROSAO = 0.16
const OITAVAS_DA_EROSAO = 3
/** A profundidade dos sulcos da oitava grossa (fração do cume mais alto). */
const FORCA_DA_EROSAO = 0.035
/** Quantas ondas por célula na encosta de inclinação 1 e quanto a inclinação já sulcada entorta a oitava seguinte. */
const ONDAS_POR_INCLINACAO = 0.75
const RAMIFICA = 0.35
/** A encosta mais branda que já ganha sulco e a que ganha o sulco inteiro. */
const SULCO_A_PARTIR_DE = 0.35
const SULCO_INTEIRO_EM = 0.9
const RAIO_DA_CELULA2 = 2.25
const VOLTA = 1024
const COS_DA_VOLTA = new Float32Array(VOLTA)
const SEN_DA_VOLTA = new Float32Array(VOLTA)
for (let i = 0; i < VOLTA; i += 1) {
  COS_DA_VOLTA[i] = Math.cos((2 * Math.PI * i) / VOLTA)
  SEN_DA_VOLTA[i] = Math.sin((2 * Math.PI * i) / VOLTA)
}

/** O valor (entre -1 e 1) e a derivada (por célula) das listras em p, com a onda `dir` (voltas por célula). */
const LISTRA = new Float64Array(3)
function listras(px: number, py: number, dirX: number, dirY: number, semente: number): void {
  const ix = Math.floor(px)
  const iy = Math.floor(py)
  let v = 0
  let dx = 0
  let dy = 0
  let peso = 0
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const cx = ix + i
      const cy = iy + j
      const qx = px - cx - 0.5 * hash(cx, cy, semente)
      const qy = py - cy - 0.5 * hash(cy, cx, semente + 7)
      const d2 = qx * qx + qy * qy
      if (d2 >= RAIO_DA_CELULA2) continue
      const k = 1 - d2 / RAIO_DA_CELULA2
      const w = k * k
      const fase = qx * dirX + qy * dirY
      const t = ((fase - Math.floor(fase)) * VOLTA) | 0
      const sen = SEN_DA_VOLTA[t]
      v += COS_DA_VOLTA[t] * w
      dx -= sen * dirX * w
      dy -= sen * dirY * w
      peso += w
    }
  }
  const norma = peso > 0 ? 1 / peso : 0
  LISTRA[0] = v * norma
  LISTRA[1] = dx * norma * 2 * Math.PI
  LISTRA[2] = dy * norma * 2 * Math.PI
}

/** O quanto as grotas mudam a altura (px) no ponto (x, y) do objeto, com a inclinação da forma grande (gx, gy) ali. */
function erodir(x: number, y: number, gx: number, gy: number, celula: number, maisAlto: number, semente: number): number {
  const inclinacao = Math.sqrt(gx * gx + gy * gy)
  const sulco = passoSuave(SULCO_A_PARTIR_DE, SULCO_INTEIRO_EM, inclinacao)
  if (sulco <= 0) return 0
  let soma = 0
  let hx = 0
  let hy = 0
  let a = FORCA_DA_EROSAO * maisAlto
  let f = 1 / celula
  for (let o = 0; o < OITAVAS_DA_EROSAO; o += 1) {
    // A onda corre de lado na encosta: perpendicular à inclinação (a da forma e a dos sulcos já feitos).
    const ix = gx + RAMIFICA * hx
    const iy = gy + RAMIFICA * hy
    listras(x * f, y * f, ONDAS_POR_INCLINACAO * iy, -ONDAS_POR_INCLINACAO * ix, semente * 13 + o * 101)
    soma += a * LISTRA[0]
    hx += a * LISTRA[1] * f
    hy += a * LISTRA[2] * f
    a *= 0.5
    f *= 2
  }
  return soma * sulco
}

/** Borra a grade com uma caixa de raio `r` nas duas direções (duas passadas, já quase um sino), por soma corrida. */
function* borrar(g: Float32Array, nx: number, ny: number, r: number): Generator<void, Float32Array, void> {
  const a = new Float32Array(g)
  const b = new Float32Array(g.length)
  const lado = 2 * r + 1
  for (let passada = 0; passada < 2; passada += 1) {
    for (let j = 0; j < ny; j += 1) {
      const base = j * nx
      let soma = a[base] * (r + 1)
      for (let k = 1; k <= r; k += 1) soma += a[base + Math.min(nx - 1, k)]
      for (let i = 0; i < nx; i += 1) {
        b[base + i] = soma / lado
        soma += a[base + Math.min(nx - 1, i + r + 1)] - a[base + Math.max(0, i - r)]
      }
    }
    yield
    for (let i = 0; i < nx; i += 1) {
      let soma = b[i] * (r + 1)
      for (let k = 1; k <= r; k += 1) soma += b[Math.min(ny - 1, k) * nx + i]
      for (let j = 0; j < ny; j += 1) {
        a[j * nx + i] = soma / lado
        soma += b[Math.min(ny - 1, j + r + 1) * nx + i] - b[Math.max(0, j - r) * nx + i]
      }
    }
    yield
  }
  return a
}

/** A caixa dos nós com valor abaixo de `limite` em `g` (a forma e as folgas): nunca vazia (cai na grade inteira). */
export function caixaDe(g: Float32Array, nx: number, ny: number, x0: number, y0: number, limite: number, folga: number): [number, number, number, number] {
  let [i0, j0, i1, j1] = [nx, ny, -1, -1]
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      if (g[j * nx + i] >= limite) continue
      if (i < i0) i0 = i
      if (i > i1) i1 = i
      if (j < j0) j0 = j
      if (j > j1) j1 = j
    }
  }
  if (i1 < 0) return [x0, y0, x0 + nx - 1, y0 + ny - 1]
  return [x0 + i0 - folga, y0 + j0 - folga, x0 + i1 + folga, y0 + j1 + folga]
}

/** A distância (negativa dentro) da curva de nível zero de `v`: o valor dividido pela inclinação dele. */
export function* distanciaDoNivel(v: Float32Array, nx: number, ny: number): Generator<void, Float32Array, void> {
  const d = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = j * nx + i
      const ia = i > 0 ? i - 1 : 0
      const ib = i < nx - 1 ? i + 1 : nx - 1
      const ja = j > 0 ? j - 1 : 0
      const jb = j < ny - 1 ? j + 1 : ny - 1
      const gx = (v[j * nx + ib] - v[j * nx + ia]) / (ib - ia)
      const gy = (v[jb * nx + i] - v[ja * nx + i]) / (jb - ja)
      const g = Math.sqrt(gx * gx + gy * gy)
      d[o] = -v[o] / (g > INCLINACAO_MINIMA ? g : INCLINACAO_MINIMA)
    }
    if (j % (LINHAS_POR_PASSO * 4) === 0) yield
  }
  return d
}

/** A margem da grade além da caixa (px): o pé, a sombra e a distância de fora precisam de chão em volta. */
const MARGEM = 6

/**
 * O relevo de um tamanho na TELA, para a pegada (w x h px do objeto) e o giro (quartos de volta), em PASSOS: pausa a
 * cada faixa de linhas (o raster anda isto nas fatias da fila; o teste roda tudo de uma vez com `rodar`).
 */
export function* montarTerreno(relevo: Relevo, w: number, h: number, q: number): Generator<void, Terreno, void> {
  const [hw, hh] = [w / 2, h / 2]
  const escala = Math.min(w / (relevo.casasW * G), h / (relevo.casasH * G))
  const raio = Math.sqrt(hw * hh)
  const s = relevo.semente
  const n = relevo.crista.length
  const crista: CristaEmPx = { n, x: new Float64Array(n), y: new Float64Array(n), h: new Float64Array(n), r: new Float64Array(n) }
  relevo.crista.forEach((p, i) => {
    crista.x[i] = p.x * hw
    crista.y[i] = p.y * hh
    crista.h[i] = p.altura * G * escala
    crista.r[i] = p.largura * raio
  })
  const pe = (x: number, y: number): number => distanciaAoPe(crista, hw, hh, raio, s, x, y)
  const molde: Molde = { pe, q, raio, pedacos: [] }
  esqueleto(relevo, crista, molde, s)
  let maisAltoDaCrista = 0
  for (let i = 0; i < n; i += 1) if (crista.h[i] > maisAltoDaCrista) maisAltoDaCrista = crista.h[i]
  yield

  const [tw, th] = q % 2 === 1 ? [hh, hw] : [hw, hh]
  const mx = Math.ceil(tw + MARGEM)
  const my = Math.ceil(th + MARGEM)
  const [nx, ny, x0, y0] = [2 * mx + 1, 2 * my + 1, -mx, -my]
  // A grade grossa: o ponto empurrado pelo ruído (lido no objeto e levado à tela) e o esqueleto.
  // Um nó a mais que a fina em cada direção: a fina nunca lê fora da grossa (fora, o chão saltava e a sombra riscava a beira).
  const gnx = mx + 2
  const gny = my + 2
  const torcidoX = new Float32Array(gnx * gny)
  const torcidoY = new Float32Array(gnx * gny)
  const amplitude = TORCIDO * raio
  // O giro em coeficientes (as voltas de 90 graus): nos laços quentes, sem um par novo por nó.
  const [oa, oc] = noObjeto(1, 0, q)
  const [ob, od] = noObjeto(0, 1, q)
  const [ta, tc] = naTela(1, 0, q)
  const [tb, td] = naTela(0, 1, q)
  const onda = 1 / (ONDA_DO_TORCIDO * raio)
  for (let j = 0; j < gny; j += 1) {
    for (let i = 0; i < gnx; i += 1) {
      const xs = x0 + i * PASSO_GROSSO
      const ys = y0 + j * PASSO_GROSSO
      const xo = oa * xs + ob * ys
      const yo = oc * xs + od * ys
      const ux = amplitude * ruido(xo * onda + s, yo * onda)
      const uy = amplitude * ruido(xo * onda + s + 40, yo * onda + 40)
      torcidoX[j * gnx + i] = xs + ta * ux + tb * uy
      torcidoY[j * gnx + i] = ys + tc * ux + td * uy
    }
  }
  yield
  const grossa = yield* esqueletoNaGrade(molde.pedacos, x0, y0, gnx, gny, torcidoX, torcidoY, amplitude)
  // A forma grande na grade grossa: as arestas sobre a base do maciço, emendadas sem quina.
  const dentroDoPe = new Float32Array(gnx * gny)
  for (let j = 0; j < gny; j += 1) {
    for (let i = 0; i < gnx; i += 1) {
      const o = j * gnx + i
      const xs = x0 + i * PASSO_GROSSO
      const ys = y0 + j * PASSO_GROSSO
      const dentro = -pe(oa * xs + ob * ys, oc * xs + od * ys)
      dentroDoPe[o] = dentro
      const base = minimoSuave(INCLINACAO_DA_BASE * dentro, TETO_DA_BASE * maisAltoDaCrista, EMENDA_DA_BASE * maisAltoDaCrista)
      grossa[o] = maximoSuave(grossa[o], base, EMENDA_DA_BASE * maisAltoDaCrista)
    }
    if (j % LINHAS_POR_PASSO === 0) yield
  }
  // As GROTAS (`erodir`, que corre morro abaixo pela inclinação da forma grande), a rocha quebrada por cima e o teto
  // do pé: nada passa do pé.
  const kArestas = 1 / (ONDA_DAS_ARESTAS * raio)
  const esculpido = new Float32Array(gnx * gny)
  const celula = CELULA_DA_EROSAO * raio
  for (let j = 0; j < gny; j += 1) {
    const ja = j > 0 ? j - 1 : 0
    const jb = j < gny - 1 ? j + 1 : gny - 1
    for (let i = 0; i < gnx; i += 1) {
      const o = j * gnx + i
      const xs = x0 + i * PASSO_GROSSO
      const ys = y0 + j * PASSO_GROSSO
      const xo = oa * xs + ob * ys
      const yo = oc * xs + od * ys
      let z = grossa[o]
      if (z > 0) {
        const ia = i > 0 ? i - 1 : 0
        const ib = i < gnx - 1 ? i + 1 : gnx - 1
        // A inclinação da forma grande, no objeto (o ruído da erosão é lido no objeto: girar a peça só gira o desenho).
        const gxs = (grossa[j * gnx + ib] - grossa[j * gnx + ia]) / ((ib - ia) * PASSO_GROSSO)
        const gys = (grossa[jb * gnx + i] - grossa[ja * gnx + i]) / ((jb - ja) * PASSO_GROSSO)
        // Sem sulco no cume (as arestas dele ficam limpas) nem rocha quebrada na base chata (o pé fica liso).
        const gxo = oa * gxs + ob * gys
        const gyo = oc * gxs + od * gys
        z += erodir(xo, yo, gxo, gyo, celula, maisAltoDaCrista, s) * (1 - passoSuave(0.6, 0.95, z / maisAltoDaCrista))
        z += FORCA_DAS_ARESTAS * maisAltoDaCrista * Math.sqrt(Math.min(1, Math.max(0, z) / maisAltoDaCrista)) * passoSuave(0.2, 0.9, Math.sqrt(gxo * gxo + gyo * gyo)) * arestas(xo, yo, kArestas, s * 5)
      }
      z = minimoSuave(z, INCLINACAO_DO_PE * dentroDoPe[o], EMENDA_DO_PE)
      esculpido[o] = z > FUNDO ? z : FUNDO
    }
    if (j % LINHAS_POR_PASSO === 0) yield
  }
  grossa.set(esculpido)
  // A grade fina: a grossa interpolada e as arestas miúdas da rocha (lisas na saia, onde o alfa cai).
  const altura = new Float32Array(nx * ny)
  const kMiuda = 1 / (ONDA_DAS_ARESTAS_MIUDAS * raio)
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      let z = naGrade(grossa, gnx, gny, 0, 0, i / PASSO_GROSSO, j / PASSO_GROSSO, FUNDO)
      if (z > 0) {
        const xo = oa * (x0 + i) + ob * (y0 + j)
        const yo = oc * (x0 + i) + od * (y0 + j)
        z += FORCA_DAS_ARESTAS_MIUDAS * maisAltoDaCrista * Math.sqrt(Math.min(1, z / maisAltoDaCrista)) * passoSuave(0, ARESTAS_ACIMA_DE, z) * arestas(xo, yo, kMiuda, s * 9)
      }
      altura[j * nx + i] = z
    }
    if (j % (LINHAS_POR_PASSO * 2) === 0) yield
  }
  const gx = new Float32Array(nx * ny)
  const gy = new Float32Array(nx * ny)
  let maisAlto = 0
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = j * nx + i
      const ia = i > 0 ? i - 1 : 0
      const ib = i < nx - 1 ? i + 1 : nx - 1
      const ja = j > 0 ? j - 1 : 0
      const jb = j < ny - 1 ? j + 1 : ny - 1
      gx[o] = (altura[j * nx + ib] - altura[j * nx + ia]) / (ib - ia)
      gy[o] = (altura[jb * nx + i] - altura[ja * nx + i]) / (jb - ja)
      if (altura[o] > maisAlto) maisAlto = altura[o]
    }
  }
  yield
  // O côncavo nas duas escalas: o borrão menos a altura (a grota fica acima da média em volta), na régua de cada um.
  const miuda = yield* borrar(altura, nx, ny, RAIO_DO_CONCAVO)
  const larga = yield* borrar(altura, nx, ny, RAIO_DO_LARGO)
  const concavo = new Float32Array(nx * ny)
  const largo = new Float32Array(nx * ny)
  for (let o = 0; o < concavo.length; o += 1) {
    concavo[o] = (miuda[o] - altura[o]) / REGUA_DO_CONCAVO
    largo[o] = (larga[o] - altura[o]) / REGUA_DO_LARGO
  }
  yield
  const distanciaDoPe = yield* distanciaDoNivel(altura, nx, ny)
  // A sombra no chão é só a que passa do próprio relevo (o pé baixo à luz não faz sombra embaixo de si: com o alfa
  // caindo na saia, ela aparecia como um aro escuro em volta da montanha inteira).
  const projetada = sombraNoChao(altura, nx, ny)
  for (let o = 0; o < projetada.length; o += 1) projetada[o] -= (altura[o] > 0 ? altura[o] : 0) + 1
  yield
  const sombra = yield* distanciaDoNivel(projetada, nx, ny)
  return {
    x0,
    y0,
    nx,
    ny,
    h: altura,
    gx,
    gy,
    concavo,
    largo,
    pe: distanciaDoPe,
    sombra,
    maisAlto,
    caixaDoPe: caixaDe(distanciaDoPe, nx, ny, x0, y0, 3, 1),
    caixaDaSombra: caixaDe(sombra, nx, ny, x0, y0, 3, 1),
  }
}

/**
 * A SOMBRA NO CHÃO, numa varredura: o ponto está na sombra se algum ponto do relevo na direção da luz (o contrário
 * de `SOMBRA_X`/`SOMBRA_Y`, a mesma conta das sombras do motor) está mais alto que a distância até ele. Andando uma
 * coluna para a direita a sombra anda `1 / SOMBRA_X` de altura; a linha de antes é lida interpolada em y.
 */
function sombraNoChao(h: Float32Array, nx: number, ny: number): Float32Array {
  const s = new Float32Array(h)
  const desce = 1 / SOMBRA_X_DA_MONTANHA
  const dy = SOMBRA_Y_DA_MONTANHA * desce
  for (let i = 1; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      const fy = j - dy
      if (fy < 0) continue
      const j0 = Math.floor(fy)
      const t = fy - j0
      const j1 = Math.min(ny - 1, j0 + 1)
      const antes = s[j0 * nx + i - 1] * (1 - t) + s[j1 * nx + i - 1] * t - desce
      const o = j * nx + i
      if (antes > s[o]) s[o] = antes
    }
  }
  return s
}

/** A direção da sombra no chão (px por px de altura): a do motor (`motor.ts`, `SOMBRA_X` e `SOMBRA_Y`). */
const SOMBRA_X_DA_MONTANHA = 0.27
const SOMBRA_Y_DA_MONTANHA = 0.21
