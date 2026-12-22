/**
 * APOIO DA CAMA DESFEITA (22/12/2026, família "Móveis gastos e revirados" do item 16 do goal): a armação, o colchão, o
 * travesseiro e o PANO COM VOLUME que as quatro versões dividem.
 *
 * Pano embolado visto de cima não tem linha nenhuma: o que diz "coberta" é a luz subindo e descendo pelas dobras.
 * Então cada pano tem uma ALTURA em cada ponto, feita de dobras desenhadas uma a uma (uma curva, com largura e alto),
 * e a claridade sai da inclinação dela (`luzDasDobras`, a mesma conta de `relevo`, dos fardos). Onde duas dobras se
 * encontram fica a maior das duas, e não a soma: é o vinco fundo entre elas que faz o pano parecer pano, e não areia.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { caixa, menos, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { QUARTO, type ContextoDoMovel } from './contexto'
import { claridade, luzNaCoisa, noLugar, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { almofada, fio, relevo, semEstourar, type Altura, type LuzDoRelevo } from './apoioDosFardosSacosEVasos'
import { levada, mancha, porNoLugar, sombraNoDeBaixo, type Lugar } from './apoioDosCaixotes'
import { formaGuardada } from './apoioDosTapetes'

// ---------- as cores ----------

/** O lençol cru, claro sem ser branco: o branco estoura na luz e apaga as rugas. */
export const PANO_DE_CAMA: Rgb = [0xe0, 0xd5, 0xb8]
/** O escuro levantado das camas. */
export const ESCURO_DA_CAMA: Rgb = [0x4a, 0x42, 0x3b]

const claridadeDe = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b

/**
 * O mesmo escuro, puxado para a cor da coberta: pardo, ele sujava o azul e parecia madeira aparecendo entre os panos.
 * Em inteiros, que é como o motor procura a luz de uma cor.
 */
function escuroCom(cor: Rgb): Rgb {
  const tinta = misturar(ESCURO_DA_CAMA, cor, 0.45)
  const k = claridadeDe(ESCURO_DA_CAMA) / claridadeDe(tinta)
  return [Math.round(tinta[0] * k), Math.round(tinta[1] * k), Math.round(tinta[2] * k)]
}
/** A lã lavada: tira o vivo da cor escolhida, que na cama arrumada é nova. */
const LA_LAVADA: Rgb = [0x70, 0x70, 0x72]

export const lisoDe = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })

/** A cor da coberta em uso, lavada na força `t`. */
export const corDaCoberta = (m: MaterialDaPeca, t = 0.2): Rgb => misturar(m.rgb, LA_LAVADA, t)

/** O avesso de um pano: a mesma cor, lavada de claro. */
export const avesso = (cor: Rgb): Rgb => misturar(cor, PANO_DE_CAMA, 0.52)

/** A fronha: o tecido escolhido, puxado para o cru do lençol. */
export const fronha = (m: MaterialDaPeca): MaterialDaPeca => lisoDe(misturar(m.rgb, PANO_DE_CAMA, 0.6))

// ---------- as dobras ----------

/** Uma dobra do pano: sobe ao longo da curva de `a` a `b` puxada para `m`, com meia largura de `l0` a `l1` e `alto` px. */
export interface Dobra {
  readonly a: Ponto
  readonly m: Ponto
  readonly b: Ponto
  readonly l0: number
  readonly l1: number
  readonly alto: number
}

/** A dobra pronta para medir: a curva é a + 2t·e + t²·f, e `c` é a corda dela, já dividida pelo quadrado do comprimento. */
export interface DobraPronta {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
  readonly ax: number
  readonly ay: number
  readonly ex: number
  readonly ey: number
  readonly fx: number
  readonly fy: number
  readonly cx: number
  readonly cy: number
  readonly l0: number
  readonly l1: number
  readonly alto: number
}

function pronta({ a, m, b, l0, l1, alto }: Dobra): DobraPronta {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const q = dx * dx + dy * dy || 1e-9
  const l = Math.max(l0, l1)
  return {
    x0: Math.min(a[0], m[0], b[0]) - l, y0: Math.min(a[1], m[1], b[1]) - l, x1: Math.max(a[0], m[0], b[0]) + l, y1: Math.max(a[1], m[1], b[1]) + l,
    ax: a[0], ay: a[1], ex: m[0] - a[0], ey: m[1] - a[1], fx: a[0] - 2 * m[0] + b[0], fy: a[1] - 2 * m[1] + b[1], cx: dx / q, cy: dy / q, l0, l1, alto,
  }
}

const preso = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t)

/**
 * O alto da dobra no ponto: cheio no eixo, zero a meia largura dele, e some nas duas pontas. O lugar na curva sai do
 * palpite pela corda e de três correções: medir trecho por trecho dava um salto onde um trecho passa a vez ao outro, e
 * o salto virava um risco branco no pano.
 */
function altoDa(d: DobraPronta, px: number, py: number): number {
  if (px < d.x0 || px > d.x1 || py < d.y0 || py > d.y1) return 0
  const wx = px - d.ax
  const wy = py - d.ay
  let t = preso(wx * d.cx + wy * d.cy)
  for (let i = 0; i < 3; i += 1) {
    const qx = 2 * t * d.ex + t * t * d.fx - wx
    const qy = 2 * t * d.ey + t * t * d.fy - wy
    const dx = 2 * (d.ex + t * d.fx)
    const dy = 2 * (d.ey + t * d.fy)
    const h = dx * dx + dy * dy
    t = preso(t - (qx * dx + qy * dy) / Math.max(h + 2 * (qx * d.fx + qy * d.fy), h * 0.4, 1e-6))
  }
  const qx = 2 * t * d.ex + t * t * d.fx - wx
  const qy = 2 * t * d.ey + t * t * d.fy - wy
  const l = d.l0 + (d.l1 - d.l0) * t
  const q = (qx * qx + qy * qy) / (l * l)
  if (q >= 1) return 0
  const ponta = (2 * t - 1) * (2 * t - 1)
  return d.alto * (1 - q) * (1 - q) * (1 - 0.75 * ponta * ponta)
}

/** O volume de um pano: as dobras e, por baixo delas, o amassado miúdo e o que o pano cobre. */
export interface Volume {
  readonly dobras: readonly DobraPronta[]
  readonly fundo: Altura
}

export function volumeDasDobras(dobras: readonly Dobra[], amassado: number, sem: number, embaixo?: Altura): Volume {
  return {
    dobras: dobras.map(pronta),
    fundo: (px, py) => (embaixo?.(px, py) ?? 0) + ruido(px * 0.14 + sem * 1.3, py * 0.14 + sem) * 2 * amassado,
  }
}

/** O passo da diferença que tira a inclinação (px). */
const PASSO = 0.35
/** Duas dobras a menos disto de altura uma da outra (px) fazem um vinco, e o fundo dele escurece este tanto. */
const VINCO = 1.4
const ESCURO_DO_VINCO = 0.12
/** A menos disto (px) a luz passa aos poucos de uma dobra para a outra: de uma vez, o vinco saía em escadinha. */
const PASSAGEM = 0.5
/** A sombra esfria: perde vermelho e ganha azul, na cor de qualquer pano. */
const ESFRIA = 0.07

/**
 * A luz de um pano dobrado. A inclinação sai de cada dobra sozinha: medida através do vinco, ela misturava as duas, dava
 * uma ladeira que não existe e riscava o fundo do vinco de branco. Perto dele misturam-se as duas luzes, e não as ladeiras.
 */
function luzDasDobras(luz: Ponto, { dobras, fundo }: Volume, { topo, alto = 0.17, forca = 0.8, teto = 0.115, piso = 0.43 }: LuzDoRelevo): Risco {
  /** A claridade da dobra `d`, de altura `h` no ponto, por cima da ladeira do fundo. */
  const luzDa = (d: DobraPronta | undefined, h: number, px: number, py: number, gx: number, gy: number): number =>
    d === undefined ? claridade(luz, gx / PASSO, gy / PASSO) : claridade(luz, (gx + altoDa(d, px + PASSO, py) - h) / PASSO, (gy + altoDa(d, px, py + PASSO) - h) / PASSO)
  return (px, py, s) => {
    let h = 0
    let segunda = 0
    let manda: DobraPronta | undefined
    let vizinha: DobraPronta | undefined
    for (const d of dobras) {
      const v = altoDa(d, px, py)
      if (v > h) {
        segunda = h
        vizinha = manda
        h = v
        manda = d
      } else if (v > segunda) {
        segunda = v
        vizinha = d
      }
    }
    const base = fundo(px, py)
    const gx = fundo(px + PASSO, py) - base
    const gy = fundo(px, py + PASSO) - base
    let clara = luzDa(manda, h, px, py, gx, gy)
    const falta = h - segunda
    if (segunda > 0 && falta < PASSAGEM) {
      const w = 0.5 + (0.5 * falta) / PASSAGEM
      clara = clara * w + luzDa(vizinha, segunda, px, py, gx, gy) * (1 - w)
    }
    const vinco = segunda > 0 && falta < VINCO ? ESCURO_DO_VINCO * (1 - falta / VINCO) * Math.min(1, segunda) : 0
    const l = s[3] + forca * clara + alto * ((h + base) / topo - 0.75) - vinco
    if (l >= 0) {
      s[3] = teto * (1 - Math.exp(-l / teto))
      return
    }
    const k = piso * (1 - Math.exp(l / piso))
    s[3] = -k
    s[0] *= 1 - k * ESFRIA
    s[2] *= 1 + k * ESFRIA
  }
}

/** O contorno de um pano pelos pontos da beira, com a distância guardada numa grade: medir a curva a cada pixel era metade do tempo da cama. */
export const contornoDoPano = (pontos: readonly Ponto[]): Forma => formaGuardada(mancha(pontos))

/** O pano pronto para pintar: o contorno e as dobras que combinam com ele (cada gomo da beira é a ponta de uma dobra). */
export interface PanoDobrado {
  readonly beira: Forma
  readonly dobras: Dobra[]
}

export interface Caida {
  /** A reta de onde o pano escorre (px, em x) e o trecho dela em que ele se espalha no chão. */
  readonly x: number
  readonly y0: number
  readonly y1: number
  /** Quanto ele anda para fora (px) e em quantas dobras. */
  readonly fora: number
  readonly n: number
  readonly alto: number
  readonly sem: number
}

/** O pano que escorre pela beira da cama e se abre em leque no chão, para a direita. */
export function caidaEmLeque({ x, y0, y1, fora, n, alto, sem }: Caida): PanoDobrado {
  const meio = (y0 + y1) / 2
  const passo = (y1 - y0) / n
  const pontos: Ponto[] = [[x - 4, y0 - 1]]
  const dobras: Dobra[] = []
  for (let i = 0; i <= 2 * n; i += 1) {
    const t = (i + 0.3) / (2 * n + 0.6)
    const y = y0 + (y1 - y0) * t
    const crista = i % 2 === 1
    const r = fora * Math.sin(Math.PI * t) ** 0.55 * (crista ? 0.92 + 0.08 * hash(i, sem, 1001) : 0.8 + 0.06 * hash(i, sem, 1002))
    pontos.push([x + r, y])
    if (!crista) continue
    const sai = meio + (y - meio) * 0.6
    const torce = passo * 0.3 * (hash(i, sem, 1003) - 0.5)
    dobras.push({ a: [x - 4, sai], m: [x + r * 0.45, (sai + y) / 2 + torce], b: [x + r * 1.02, y], l0: passo * 0.36, l1: passo * 0.6, alto: alto * (0.8 + 0.35 * hash(i, sem, 1004)) })
  }
  pontos.push([x - 4, y1 + 1])
  return { beira: contornoDoPano(pontos), dobras }
}

/** Bem para dentro do pano, longe de qualquer listra (px). */
const LONGE_DA_BEIRA = 99

/**
 * A beira do pano sem o lado de `vinco` (a linha em que ele dobra sobre si, ou some debaixo de outro): a listra da
 * bainha só corre na beira de verdade. `para` = para que lado do vinco fica o que não é beira (px, bem longe).
 */
export function soABainha(beira: Forma, vinco: readonly Ponto[], para: Ponto): Forma {
  const [a, b] = [vinco[0], vinco[vinco.length - 1]]
  const fora = poligono([...vinco, [b[0] + para[0], b[1] + para[1]], [a[0] + para[0], a[1] + para[1]]])
  return { b: beira.b, d: (x, y) => (fora.d(x, y) < 0 ? -LONGE_DA_BEIRA : beira.d(x, y)) }
}

// ---------- o pano ----------

export interface Pano {
  readonly volume: Volume
  readonly sem: number
  readonly luz?: Partial<LuzDoRelevo>
  /** Uma ou duas listras tecidas perto da beira: a que distância dela (px), a meia largura e a cor. */
  readonly listras?: readonly (readonly [number, number])[]
  readonly corDaListra?: Rgb
  /** A beira que as listras acompanham (ausente = a da própria peça). */
  readonly bainha?: Forma
  /** O que mais se pinta no pano, antes da luz (a nódoa, o riscado do colchão). */
  readonly riscos?: readonly Risco[]
}

/** A textura de um pano com volume: o fio, a listra da beira, as nódoas e, por último, a luz do relevo. */
export function texDoPano(c: ContextoDoMovel, o: Pano): Textura {
  const luz = luzDasDobras(luzNaCoisa(c.giro, 0), o.volume, { topo: 5, ...o.luz })
  const trama = fio(o.sem)
  return (_u, _v, x, y, p, s, escala) => {
    trama(x, y, s, escala)
    if (o.listras !== undefined && o.corDaListra !== undefined) {
      const dentro = -(o.bainha ?? p.forma).d(x, y)
      for (const [a, meia] of o.listras) {
        const k = (meia - Math.abs(dentro - a)) * escala + 0.5
        if (k > 0) tingir(s, o.corDaListra, Math.min(1, k) * 0.8)
      }
    }
    if (o.riscos !== undefined) for (const risca of o.riscos) risca(x, y, s, escala)
    luz(x, y, s, escala)
    semEstourar(s)
  }
}

/** O lençol esticado no colchão encosta nas barras, e a beira arredonda com ele. */
export function lencolNoColchao({ vao, k }: Cama): { readonly forma: Forma; readonly beira: Altura } {
  const [x0, y0, x1, y1] = [vao[0] - 0.3 * k, vao[1] - 1 * k, vao[2] + 0.3 * k, vao[3] + 1 * k]
  const larga = 4.6 * k
  return {
    forma: caixa(x0, y0, x1, y1, 3.4 * k),
    // O chanfro do motor estourava o lençol claro num fio branco do lado da luz: a beira entra no relevo, que tem teto.
    beira: (px, py) => {
      const d = Math.min(px - x0, x1 - px, py - y0, y1 - py) / larga
      return d >= 1 ? 0 : 2.6 * k * (d <= 0 ? -1 : d * (2 - d) - 1)
    },
  }
}

/** A sombra que uma coisa alta (a cama) faz nos panos do chão, já pintados: ela mesma não aparece. */
export function sombraNoPano(c: ContextoDoMovel, cena: Cena, forma: Forma, dist: number, forca: number): void {
  cena.partes.push(c.peca(forma, lisoDe(ESCURO_DA_CAMA), { tabua: 0, bisel: 0, contorno: 0, alfa: 0, projeta: { dist, forca, suave: 1.8 } }))
}

// ---------- o travesseiro ----------

export interface Travesseiro extends Lugar {
  /** Meio comprimento e meia largura (px). */
  readonly a: number
  readonly b: number
  readonly mat: MaterialDaPeca
  readonly sem: number
  /** Onde a cabeça afundou, em fração dos meios lados, e quantos px (0 = ninguém deitou). */
  readonly cova?: readonly [number, number, number]
  /** A altura do que está embaixo até ele (px): o alcance da sombra. */
  readonly degrau?: number
  readonly riscos?: readonly Risco[]
}

/** O travesseiro cheio, com as orelhas da fronha, a cova da cabeça e os franzidos que saem dela. */
export function porTravesseiro(c: ContextoDoMovel, cena: Cena, t: Travesseiro): Forma {
  const { a, b, sem } = t
  const { forma, estofo } = almofada(a, b, { quina: 0.82, orelha: 0.07, torta: 0.07, sem })
  const [cx, cy, fundo] = t.cova ?? [0, 0, 0]
  const [ox, oy] = [cx * a, cy * b]
  const cheio = Math.min(a, b) * 0.62
  const altura: Altura = (px, py) => {
    const [dx, dy] = [px - ox, py - oy]
    const q = (dx * dx) / (a * a * 0.2) + (dy * dy) / (b * b * 0.3)
    const cova = fundo > 0 && q < 6 ? Math.exp(-q) : 0
    // O franzido: raias que saem da cova e somem antes da beira.
    const raio = Math.atan2(dy, dx)
    const franze = fundo > 0 ? Math.sin(raio * 7 + sem + ruido(px * 0.24 + sem, py * 0.24) * 8) * 0.34 * Math.max(0, 1 - Math.abs(q - 1.6) / 1.5) : 0
    return cheio * estofo(px, py) - fundo * cova + franze + ruido(px * 0.16 + sem, py * 0.16) * 1.1
  }
  const pinta = relevo(luzNaCoisa(c.giro, t.ang), altura, { topo: cheio, forca: 0.72, teto: 0.09 })
  const trama = fio(sem)
  const por = porNoLugar(c, cena, t)
  por(forma, t.mat, {
    tabua: 0, bisel: 0, contorno: 0.1, semente: sem, projeta: sombraNoDeBaixo(t.degrau ?? 5),
    textura: noLugar(t, (px, py, s, escala) => {
      trama(px, py, s, escala)
      if (t.riscos !== undefined) for (const risca of t.riscos) risca(px, py, s, escala)
      pinta(px, py, s, escala)
      semEstourar(s)
    }),
  })
  return levada(forma, t)
}

// ---------- o colchão nu ----------

/** O riscado do colchão: a listra dupla ao comprido, no referencial dele. */
const RISCADO: Rgb = [0x7c, 0x82, 0x8c]
const PASSO_DO_RISCADO = 6.4
/** A distância entre dois botões do capitonê, atravessado e ao comprido (px). */
const BOTOES = [12.6, 14.5] as const

export interface Colchao extends Lugar {
  /** Meia largura e meio comprimento (px). */
  readonly a: number
  readonly b: number
  readonly k: number
  readonly cor: Rgb
  readonly sem: number
  /** O quanto o riscado ainda aparece (0 a 1). */
  readonly riscado: number
  /** O que afunda (negativo) ou sobe no alto dele, em px. */
  readonly afunda?: Altura
  readonly riscos?: readonly Risco[]
  /** Os rombos, no referencial dele. */
  readonly furos?: Forma
}

/** O colchão sem lençol: a grossura, o alto de beira mole, os botões que o repuxam e o riscado ao comprido. */
export function porColchao(c: ContextoDoMovel, cena: Cena, q: Colchao): void {
  const { a, b, k, sem } = q
  const alto = 4.4 * k
  const [bx, by] = [BOTOES[0] * k, BOTOES[1] * k]
  const inteiro = caixa(-a, -b, a, b, 3.4 * k)
  const forma = q.furos === undefined ? inteiro : menos(inteiro, q.furos)
  // O botão fica entre duas listras e longe da beira: a conta parte do meio do colchão.
  const doBotao = (px: number, py: number): number => {
    const [u, v] = [px / bx - 0.5, py / by - 0.5]
    return Math.hypot((u - Math.round(u)) * bx, (v - Math.round(v)) * by)
  }
  const altura: Altura = (px, py) => {
    const beira = Math.min(a - Math.abs(px), b - Math.abs(py)) / (4.5 * k)
    const borda = beira >= 1 ? 1 : beira <= 0 ? 0 : beira * (2 - beira)
    const d = doBotao(px, py) / (3.3 * k)
    return alto * borda - (d < 2.4 ? 1.7 * k * Math.exp(-d * d) : 0) + (q.afunda?.(px, py) ?? 0) + ruido(px * 0.13 + sem, py * 0.13) * 0.9 * k
  }
  const luz = relevo(luzNaCoisa(c.giro, q.ang), altura, { topo: alto, teto: 0.06 })
  const trama = fio(sem)
  const passo = PASSO_DO_RISCADO * k
  const textura = noLugar(q, (px, py, s, escala) => {
    trama(px, py, s, escala)
    const fora = Math.abs(px / passo - Math.round(px / passo)) * passo
    tingir(s, RISCADO, q.riscado * traco(fora - 0.95 * k, 0.42 * k, escala))
    tingir(s, RISCADO, 0.6 * traco(doBotao(px, py), 0.75 * k, escala))
    // O vivo costurado na beira.
    const dentro = Math.min(a - Math.abs(px), b - Math.abs(py))
    tingir(s, RISCADO, 0.5 * q.riscado * traco(dentro - 1.9 * k, 0.4 * k, escala))
    if (q.riscos !== undefined) for (const risca of q.riscos) risca(px, py, s, escala)
    luz(px, py, s, escala)
    semEstourar(s)
  })
  cena.sombras.push({ forma: levada(inteiro, q), z: ALTO_DO_COLCHAO * c.g })
  const por = porNoLugar(c, cena, q)
  por(forma, lisoDe(q.cor), { tabua: 0, bisel: 0, contorno: 0.1, dx: 0.8 * k, dy: 2.7 * k, tom: 0.62, semente: sem, projeta: { dist: 2.6 * k, forca: 0.36, suave: 1.6 * k } })
  por(forma, lisoDe(q.cor), { tabua: 0, bisel: 0, contorno: 0.12, semente: sem, textura })
}

// ---------- a armação ----------

/** As alturas, em casas: o colchão, a cabeceira e o pé. */
export const ALTO_DO_COLCHAO = 0.4
const ALTO_DA_CABECEIRA = 0.86
const ALTO_DO_PE = 0.46

/** O comprimento de partida da cama (px do protótipo): 2 casas. */
const COMPRIDA = 112
const LARGA = 61.6

/** A cama na pegada: a armação encostada à esquerda; o que sobra à direita é o chão onde a coberta caiu. */
export interface Cama {
  /** O corpo da cama, de fora a fora, e o vão do colchão por dentro da armação (px). */
  readonly corpo: Caixa
  readonly vao: Caixa
  /** O tamanho dos detalhes: 1 na pegada de partida. */
  readonly k: number
  readonly mad: MaterialDaPeca
  /** O vão, medido por fração da largura e do comprimento, e os dois em px. */
  readonly em: (fx: number, fy: number) => Ponto
  readonly lv: number
  readonly av: number
}

/** A cama com o corpo de `larga` px de fora a fora, na madeira `mad`. */
export function novaCama(c: ContextoDoMovel, cena: Cena, larga: number, mad: MaterialDaPeca): Cama {
  const { hw, hh, w, h } = c
  const k = Math.min(w / LARGA, h / COMPRIDA)
  cena.corDoPiso = escuroCom(c.m.cobertor.rgb)
  const corpo: Caixa = [-hw, -hh, -hw + larga, hh]
  const vao: Caixa = [corpo[0] + 3.2 * k, -hh + 7 * k, corpo[2] - 3.2 * k, hh - 5 * k]
  const [lv, av] = [vao[2] - vao[0], vao[3] - vao[1]]
  return { corpo, vao, k, mad, lv, av, em: (fx, fy) => [vao[0] + lv * fx, vao[1] + av * fy] }
}

/** A sombra da cama no chão e as barras do lado. */
export function porBarras(c: ContextoDoMovel, cena: Cena, q: Cama): void {
  const { corpo: [x0, y0, x1, y1], vao, k, mad } = q
  const inteira = caixa(x0, y0, x1, y1, 1.6 * k)
  cena.sombras.push(contato(inteira), { forma: inteira, z: ALTO_DO_COLCHAO * c.g }, { forma: caixa(x0, y0, x1, vao[1], 1), z: ALTO_DA_CABECEIRA * c.g })
  for (const [a, b] of [[x0 + 0.4 * k, vao[0] + 0.8 * k], [vao[2] - 0.8 * k, x1 - 0.4 * k]]) {
    cena.partes.push(c.peca(caixa(a, y0 + 2 * k, b, y1 - 2 * k, 0.6 * k), mad, { eixo: QUARTO, tabua: 0, bisel: 1 * k, contorno: 0.16, tom: 0.92, semente: 71 }))
  }
}

/** O pé e a cabeceira, por cima do colchão: a travessa com a almofada entalhada e os dois postes de cada ponta. */
export function porPontas(c: ContextoDoMovel, cena: Cena, q: Cama, semPosteDireito = false): void {
  const { corpo: [x0, y0, x1, y1], vao, k, mad } = q
  const poste = 8 * k
  const P = c.peca
  const L = cena.partes
  // O pé, baixo.
  L.push(P(caixa(x0 + 1 * k, vao[3], x1 - 1 * k, y1 - 0.8 * k, 1 * k), mad, { tabua: 0, bisel: 1.3 * k, contorno: 0.16, tom: 0.9, semente: 72, projeta: { dist: ALTO_DO_PE * 2, forca: 0.2 } }))
  for (const x of [x0, x1 - poste * 0.86]) {
    L.push(P(caixa(x, y1 - poste * 0.86, x + poste * 0.86, y1, 1.4 * k), mad, { eixo: QUARTO, tabua: 0, bisel: 1.9 * k, contorno: 0.18, tom: 0.98, semente: 73, projeta: { dist: 1.2 * k, forca: 0.3 } }))
  }
  // A cabeceira, alta: a sombra dela cai no travesseiro.
  L.push(P(caixa(x0 + 1 * k, y0 + 0.8 * k, x1 - (semPosteDireito ? 5 : 1) * k, vao[1], 1 * k), mad, { tabua: 0, bisel: 1.5 * k, contorno: 0.16, tom: 1.02, semente: 74, projeta: { dist: 4.6 * k, forca: 0.34, suave: 1.8 * k } }))
  L.push(P(caixa(x0 + poste + 1.5 * k, y0 + 2.9 * k, x1 - poste - 1.5 * k, vao[1] - 1.7 * k, 0.8 * k), mad, { tabua: 0, bisel: 0.8 * k, contorno: 0.24, tom: 0.84, recesso: { k: 1 * k, forca: 0.24 }, semente: 75 }))
  for (const x of semPosteDireito ? [x0] : [x0, x1 - poste]) {
    L.push(P(caixa(x, y0, x + poste, y0 + poste, 1.6 * k), mad, { eixo: QUARTO, tabua: 0, bisel: 2.2 * k, contorno: 0.18, tom: 1.04, semente: 76, projeta: { dist: 3 * k, forca: 0.32, suave: 1.3 * k } }))
    L.push(P(caixa(x + 2.4 * k, y0 + 2.4 * k, x + poste - 2.4 * k, y0 + poste - 2.4 * k, 1 * k), mad, { tabua: 0, bisel: 1.2 * k, contorno: 0.2, tom: 1.1, semente: 77 }))
  }
}

/** O estrado: as ripas de través, com o chão no escuro da cama entre elas. `faltam` = as que caíram. */
export function porEstrado(c: ContextoDoMovel, cena: Cena, q: Cama, faltam: readonly number[] = []): void {
  const { vao: [x0, y0, x1, y1], k, mad } = q
  const passo = 8.2 * k
  const n = Math.floor((y1 - y0) / passo)
  const folga = (y1 - y0 - n * passo) / 2
  const meia = (x1 - x0) / 2 + 1.4 * k
  cena.partes.push(c.peca(caixa(x0 - 1, y0 - 1, x1 + 1, y1 + 1), lisoDe(ESCURO_DA_CAMA), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.5 }))
  for (let i = 0; i < n; i += 1) {
    if (faltam.includes(i)) continue
    const lugar: Lugar = { x: (x0 + x1) / 2, y: y0 + folga + (i + 0.5) * passo, ang: 0.022 * Math.sin(i * 2.7 + 0.6) }
    cena.partes.push(c.peca(levada(caixa(-meia, -2.5 * k, meia, 2.5 * k, 0.5 * k), lugar), mad, { tabua: 0, bisel: 0.9 * k, contorno: 0.16, tom: 0.84 + 0.1 * Math.sin(i * 1.7), semente: 80 + i }))
  }
}
