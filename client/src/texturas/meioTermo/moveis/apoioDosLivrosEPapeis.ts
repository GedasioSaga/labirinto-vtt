/**
 * APOIO DOS LIVROS E PAPÉIS (22/12/2026, família "Livros e papéis de mesa" do item 16 do goal): o que os papéis com
 * tinteiro, a pilha de livros, o livro aberto e o mapa aberto dividem: a folha solta, a escrita, o papel enrolado, a
 * fita, o lacre, a pena e o tinteiro.
 *
 * São peças de MEIA CASA: a 64 px por casa cada uma tem uns 35 px na tela. Então a forma vem antes do detalhe (folha
 * clara, sombra firme entre uma folha e a outra, silhueta torta), a escrita é linha de 1 px com respiro de 2, e nada
 * tem contorno: o que separa um papel do outro é a sombra que ele faz.
 *
 * A LUZ dentro da peça sai da INCLINAÇÃO do papel (`claridade`), a mesma conta do motor: a página que sobe, o rolo e a
 * ponta que levanta clareiam do lado certo em qualquer giro, porque a direção da luz é desfeita pelo giro da coisa.
 */
import { hash, type Rgb } from '../../ruido'
import { cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Peca, type Projecao, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { levada, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'

// ---------- as cores ----------

export const PAPEL: Rgb = [0xe8, 0xde, 0xc4]
export const PAPEL_FUNDO: Rgb = [0xcc, 0xc4, 0xae]
export const TINTA: Rgb = [0x70, 0x62, 0x4e]
export const VERMELHO_DA_FITA: Rgb = [0xa8, 0x5a, 0x46]
/** A ponta de cinza da pluma: sem ela a pena clara some em cima do papel claro. */
const PONTA_DA_PLUMA: Rgb = [0x5e, 0x58, 0x58]
const PLUMA: Rgb = [0xee, 0xe9, 0xde]
const CANUDO: Rgb = [0xc6, 0xae, 0x80]
const VIDRO_DO_TINTEIRO: Rgb = [0x3a, 0x4a, 0x5c]
const TINTA_NO_VIDRO: Rgb = [0x1c, 0x20, 0x2a]
const CERA_DO_LACRE: Rgb = [0x9c, 0x44, 0x3a]
/** O escuro levantado destas peças: o marrom apagado da sombra do papel, e não o avermelhado da nogueira. */
export const ESCURO_DO_PAPEL: Rgb = [0x4c, 0x42, 0x3a]
/** O mesmo, na cena que tem tinteiro: com o marrom, a tinta no gargalo virava café (e com o azul, a sombra do rolo). */
export const ESCURO_DA_TINTA: Rgb = [0x44, 0x44, 0x4a]

export const liso = (cor: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb: cor })

// ---------- o tamanho ----------

/**
 * Desenha a peça sempre na medida de partida (px do protótipo) e leva o desenho pronto ao tamanho da pegada, por igual
 * nos dois lados: papel e livro crescem, mas não esticam.
 */
export function noTamanho(c: ContextoDoMovel, cena: Cena, [w0, h0]: Ponto, desenhar: (cena: Cena) => void): void {
  const k = Math.min(c.w / w0, c.h / h0)
  if (Math.abs(k - 1) < 1e-3) {
    desenhar(cena)
    return
  }
  const partida: Cena = { partes: [], sombras: [] }
  desenhar(partida)
  for (const s of partida.sombras) cena.sombras.push({ ...s, forma: maior(s.forma, k), z: s.z * k, suave: s.suave === undefined ? undefined : s.suave * k })
  for (const p of partida.partes) cena.partes.push(pecaMaior(p, k))
  if (partida.corDoPiso !== undefined) cena.corDoPiso = partida.corDoPiso
}

function maior(f: Forma, k: number): Forma {
  return { b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }
}

function pecaMaior(p: Peca, k: number): Peca {
  const tex = p.tex
  return {
    ...p,
    forma: maior(p.forma, k),
    dx: p.dx * k,
    dy: p.dy * k,
    bisel: p.bisel * k,
    suave: p.suave * k,
    recesso: p.recesso === undefined ? undefined : { ...p.recesso, k: p.recesso.k * k },
    projeta: p.projeta === undefined ? undefined : { ...p.projeta, dist: p.projeta.dist * k, suave: (p.projeta.suave ?? 0.9) * k },
    tex: tex === null ? null : (u, v, x, y, _p, s, escala) => tex((u - p.su) / k + p.su, (v - p.sv) / k + p.sv, x / k, y / k, p, s, escala * k),
  }
}

// ---------- a luz do papel ----------

/** A luz do motor (cima à esquerda, 52° acima do chão) e a força dela. */
const LUZ = { x: -0.62, y: -0.48, z: 0.62, forca: 0.9 } as const

/** De onde vem a luz no referencial de uma coisa girada `ang` dentro do móvel, com o quarto de volta do objeto desfeito. */
export function luzNaCoisa(giro: number, ang: number): Ponto {
  const a = -(Math.round(giro / 90) * Math.PI) / 2 - ang
  const [co, si] = [Math.cos(a), Math.sin(a)]
  return [LUZ.x * co - LUZ.y * si, LUZ.x * si + LUZ.y * co]
}

/** Quanto clareia (+) ou escurece (-) um papel que sobe `gx, gy` px por px no referencial dele. */
export function claridade([lx, ly]: Ponto, gx: number, gy: number): number {
  return LUZ.forca * ((LUZ.z - gx * lx - gy * ly) / Math.sqrt(gx * gx + gy * gy + 1) - LUZ.z)
}

/** O papel claro não passa disto de luz: mais que isto a folha estoura em branco e perde o creme. */
export const LUZ_MAXIMA_DO_PAPEL = 0.045

/** A inclinação de um cilindro em `q` (-1 a 1, do eixo à beira): o alto do rolo, a lombada. */
export function inclinacaoDoRolo(q: number): number {
  const p = q > 0.94 ? 0.94 : q < -0.94 ? -0.94 : q
  return -p / Math.sqrt(1 - p * p)
}

// ---------- o que se risca no papel ----------

/** Um risco no papel: recebe o ponto no referencial da folha e tinge a saída da textura. */
export type Risco = (px: number, py: number, s: Float32Array, escala: number) => void

/** A textura que desenha no referencial do lugar (o motor entrega o ponto do móvel). */
export function noLugar({ x: cx, y: cy, ang }: Lugar, pintar: Risco): Textura {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return (_u, _v, x, y, _p, s, escala) => {
    const dx = x - cx
    const dy = y - cy
    pintar(dx * co + dy * si, dy * co - dx * si, s, escala)
  }
}

/** A cobertura (0 a 1) de um traço de meia largura `m` a `d` px do eixo dele, com a beira de um pixel. */
export function traco(d: number, m: number, escala: number): number {
  const t = (m - (d < 0 ? -d : d)) * escala + 0.5
  return t <= 0 ? 0 : t >= 1 ? 1 : t
}

/** Leva a cor da textura para `cor` na força `k`. */
export function tingir(s: Float32Array, cor: Rgb, k: number): void {
  if (k <= 0) return
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
}

/** A distância de um ponto ao traço (polilinha) `pontos`. */
export function distanciaAoTraco(px: number, py: number, pontos: readonly Ponto[], fechado = false): number {
  let menor = Infinity
  const n = pontos.length
  for (let i = fechado ? 0 : 1; i < n; i += 1) {
    const [ax, ay] = pontos[i === 0 ? n - 1 : i - 1]
    const dx = pontos[i][0] - ax
    const dy = pontos[i][1] - ay
    let h = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-9)
    h = h < 0 ? 0 : h > 1 ? 1 : h
    const qx = px - ax - dx * h
    const qy = py - ay - dy * h
    const dd = qx * qx + qy * qy
    if (dd < menor) menor = dd
  }
  return Math.sqrt(menor)
}

export interface Escrita {
  /** De onde a onde vai a escrita, no referencial da folha: a esquerda, o alto da 1ª linha, a direita. */
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly linhas: number
  readonly passo: number
  /** Meia largura do traço (px). */
  readonly m?: number
  readonly cor?: Rgb
  readonly forca?: number
  readonly sem: number
  /** À mão: a linha ondula e a margem da direita é desigual. Impressa: reta e justificada. */
  readonly aMao?: boolean
  /** Até onde vai a última linha, em fração da largura. */
  readonly ultima?: number
}

/** A linha escrita a 1x tem 1 px: letra não se vê, o que se vê é a linha partida em palavras. */
const MEIO_TRACO = 0.38
const ESPACO = 0.9

export function escrita(e: Escrita): Risco {
  const { x0, y0, x1, linhas, passo, sem } = e
  const m = e.m ?? MEIO_TRACO
  const cor = e.cor ?? TINTA
  const forca = e.forca ?? 0.82
  const aMao = e.aMao === true
  const palavras = Array.from({ length: linhas }, (_, j) => {
    const larga = x1 - x0
    const fim = j === linhas - 1 ? x0 + larga * (e.ultima ?? 0.55) : x1 - (aMao ? larga * 0.16 * hash(j, sem, 511) : 0)
    const saida: number[] = []
    for (let x = x0, i = 0; x < fim - 0.6; i += 1) {
      const ate = Math.min(fim, x + 1.5 + 3 * hash(i, sem + j * 7, 512))
      saida.push(x, fim - ate < 1.4 ? fim : ate)
      x = ate + ESPACO
    }
    return saida
  })
  return (px, py, s, escala) => {
    if (px < x0 - 1 || px > x1 + 1) return
    const onda = aMao ? 0.11 * Math.sin(px * 1.1 + sem) + 0.025 * (px - x0) : 0
    const j = Math.round((py + onda - y0) / passo)
    if (j < 0 || j >= linhas) return
    // As letras: à mão o traço engrossa e afina ao longo da palavra; impresso, quase nada.
    const k = traco(py + onda - y0 - j * passo, m * (1 + (aMao ? 0.55 : 0.2) * ruido(px * 1.9 + j * 11, sem)), escala)
    if (k <= 0) return
    const linha = palavras[j]
    for (let i = 0; i < linha.length; i += 2) {
      const dentro = Math.min(px - linha[i], linha[i + 1] - px) * escala + 0.5
      if (dentro <= 0) continue
      tingir(s, cor, k * forca * (dentro > 1 ? 1 : dentro))
      return
    }
  }
}

/** Um traço a tinta por uma polilinha. */
export function risco(pontos: readonly Ponto[], m: number, cor: Rgb, forca = 0.85, fechado = false): Risco {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of pontos) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  const folga = m + 1.2
  return (px, py, s, escala) => {
    if (px < x0 - folga || px > x1 + folga || py < y0 - folga || py > y1 + folga) return
    tingir(s, cor, forca * traco(distanciaAoTraco(px, py, pontos, fechado), m, escala))
  }
}

// ---------- a folha solta ----------

/** Um canto que levanta da mesa: de que lado ele fica (-1 ou 1 em cada eixo da folha) e quantos px ele sobe. */
export type Canto = readonly [number, number, number]

export interface FolhaSolta extends Lugar {
  /** Os meios lados (px). */
  readonly a: number
  readonly b: number
  readonly cor?: Rgb
  readonly sem: number
  readonly cantos?: readonly Canto[]
  readonly riscos?: readonly Risco[]
}

/** A beira cortada do papel: o fio que vira para baixo e, do lado da sombra, escurece (px). */
const FIO_DA_BEIRA = 0.85
/** Até onde, da quina para dentro, o canto que levanta entorta a folha (px). */
const ALCANCE_DO_CANTO = 5.5
/** A folha fina em cima da outra: a sombra curta e firme é o que separa as duas. */
const SOMBRA_DA_FOLHA: Projecao = { dist: 1, forca: 0.36, suave: 0.75 }

/** O contorno da folha: quatro lados que não são bem retos. */
export function folhaTorta(a: number, b: number, sem: number, folga = 0.3): Forma {
  const quinas: readonly Ponto[] = [[-a, -b], [a, -b], [a, b], [-a, b]]
  const pontos: Ponto[] = []
  for (let i = 0; i < 4; i += 1) {
    const [px, py] = quinas[i]
    const [qx, qy] = quinas[(i + 1) % 4]
    for (let j = 0; j < 3; j += 1) {
      const t = j / 3
      const fora = (hash(i * 3 + j, sem, 521) - 0.5) * 2 * folga
      const [nx, ny] = i % 2 === 0 ? [0, fora] : [fora, 0]
      pontos.push([px + (qx - px) * t + nx, py + (qy - py) * t + ny])
    }
  }
  return poligono(pontos)
}

/** A cara do papel: o grão, as ondas de quem já foi dobrado, os cantos que levantam e a beira mais escura. */
export function caraDoPapel(a: number, b: number, luz: Ponto, sem: number, cantos: readonly Canto[] = [], onda = 0.1): Risco {
  const [f1, f2] = [hash(1, sem, 531) * 6.28, hash(2, sem, 531) * 6.28]
  return (px, py, s) => {
    s[3] += ruido(px * 0.17 + sem * 3.1, py * 0.17) * 0.08 + ruido(px * 0.8 + sem, py * 0.8) * 0.035
    let gx = onda * Math.cos(px * 0.34 + py * 0.12 + f1)
    let gy = onda * 0.8 * Math.cos(py * 0.29 - px * 0.1 + f2)
    for (const [sx, sy, sobe] of cantos) {
      const ate = ((a - sx * px) + (b - sy * py)) * 0.707
      if (ate >= ALCANCE_DO_CANTO) continue
      const inc = (2 * sobe * (ALCANCE_DO_CANTO - ate)) / (ALCANCE_DO_CANTO * ALCANCE_DO_CANTO)
      gx += sx * 0.707 * inc
      gy += sy * 0.707 * inc
    }
    const [bx, by] = [a - Math.abs(px), b - Math.abs(py)]
    if (bx < FIO_DA_BEIRA) gx -= Math.sign(px) * 0.8 * (1 - Math.max(0, bx) / FIO_DA_BEIRA)
    if (by < FIO_DA_BEIRA) gy -= Math.sign(py) * 0.8 * (1 - Math.max(0, by) / FIO_DA_BEIRA)
    s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, s[3] + claridade(luz, gx, gy))
    // A idade: a beira amarela primeiro, sem linha certa.
    const borda = Math.min(bx, by) + ruido(px * 0.4 + sem, py * 0.4) * 1.4
    if (borda < 1.9) tingir(s, PAPEL_FUNDO, 0.62 * Math.min(1, 1 - borda / 1.9))
  }
}

export function folhaSolta(c: ContextoDoMovel, cena: Cena, q: FolhaSolta): Por {
  const { a, b, sem } = q
  const forma = folhaTorta(a, b, sem)
  const cara = caraDoPapel(a, b, luzNaCoisa(c.giro, q.ang), sem, q.cantos)
  const riscos = q.riscos ?? []
  cena.sombras.push(contato(levada(forma, q), 0.34), { forma: levada(forma, q), z: 1.6, forca: 0.26 })
  for (const [sx, sy, sobe] of q.cantos ?? []) {
    const canto = poligono([[sx * a, sy * b], [sx * (a - 5), sy * b], [sx * a, sy * (b - 5)]])
    cena.sombras.push({ forma: levada(canto, q), z: sobe * 3, forca: 0.24, suave: 1.1 })
  }
  const por = porNoLugar(c, cena, q)
  por(forma, liso(q.cor ?? PAPEL), {
    tabua: 0,
    bisel: 0,
    contorno: 0.14,
    semente: sem,
    projeta: SOMBRA_DA_FOLHA,
    textura: noLugar(q, (px, py, s, escala) => {
      cara(px, py, s, escala)
      for (const r of riscos) r(px, py, s, escala)
    }),
  })
  return por
}

// ---------- o papel enrolado ----------

export interface Rolo extends Lugar {
  /** Meio comprimento e raio (px); o rolo deita ao longo do eixo x do lugar. */
  readonly meio: number
  readonly r: number
  readonly cor?: Rgb
  readonly sem: number
  /** A altura do que está embaixo dele (px): 0 = está na mesa. */
  readonly degrau?: number
  /** Em que pontas a espiral das voltas aparece. */
  readonly bocas?: readonly (-1 | 1)[]
  readonly riscos?: readonly Risco[]
  /** De que lado fica a beira da última volta, em fração do raio (-1 a 1). */
  readonly beira?: number
}

/** O papel enrolado, deitado: o tubo com a luz do cilindro, a beira da última volta e as voltas de dentro saindo nas pontas. */
export function rolo(c: ContextoDoMovel, cena: Cena, q: Rolo): Por {
  const { meio, r, sem } = q
  const cor = q.cor ?? PAPEL
  const luz = luzNaCoisa(c.giro, q.ang)
  const por = porNoLugar(c, cena, q)
  const tubo = caixa(-meio, -r, meio, r, 0.5)
  const noChao = levada(tubo, q)
  if (q.degrau === undefined) cena.sombras.push(contato(noChao, 0.32), { forma: noChao, z: r * 2, forca: 0.28 })
  const sombra: Projecao = { dist: r * 1.05, forca: 0.4, suave: 1.1 }
  const cilindro = (raio: number, desgaste: number): Risco => (px, py, s) => {
    // O dorso do tubo parte de um tom abaixo do papel: assim a luz ainda sobe na crista, sem bater no teto e achatar.
    s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, claridade(luz, 0, inclinacaoDoRolo(py / raio) * 0.86) * 0.8 - 0.1 + ruido(px * 0.13 + sem, py * 0.5) * desgaste)
  }
  // As voltas de dentro, que escorregaram para fora: quebram a ponta reta do tubo.
  const dentro = cilindro(r * 0.7, 0.05)
  por(caixa(-meio - 0.9, -r * 0.7, meio + 0.8, r * 0.7, 0.4), liso(cor), { tabua: 0, bisel: 0, contorno: 0.24, tom: 0.84, semente: sem + 1, textura: noLugar(q, dentro) })
  const fora = cilindro(r, 0.09)
  const naBeira = (q.beira ?? -0.25) * r
  const riscos = q.riscos ?? []
  por(tubo, liso(cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    semente: sem,
    projeta: sombra,
    textura: noLugar(q, (px, py, s, escala) => {
      fora(px, py, s, escala)
      for (const k of riscos) k(px, py, s, escala)
      const d = py - naBeira - 0.22 * Math.sin(px * 0.4 + sem)
      s[3] -= 0.26 * traco(d - 0.42, 0.42, escala)
      const ponta = meio - Math.abs(px)
      if (ponta < 1.1) s[3] -= 0.1 * (1 - (ponta < 0 ? 0 : ponta) / 1.1)
    }),
  })
  for (const lado of q.bocas ?? []) bocaDoRolo(por, q, lado, cor)
  return por
}

/** A ponta do rolo: o oval com as voltas do papel e o vão escuro no meio. */
function bocaDoRolo(por: Por, q: Rolo, lado: -1 | 1, cor: Rgb): void {
  const { meio, r } = q
  const rx = r * 0.44
  por(elipse(lado * meio, 0, rx, r), liso(cor), {
    tabua: 0,
    bisel: 0,
    contorno: 0.18,
    tom: 0.94,
    semente: q.sem + 2,
    textura: noLugar(q, (px, py, s, escala) => {
      const ex = (px - lado * meio) / rx
      const ey = py / r
      const longe = Math.sqrt(ex * ex + ey * ey)
      const volta = longe * 2.6 + Math.atan2(ey, ex) / 6.2832
      const fio = Math.abs(volta - Math.round(volta))
      s[3] -= 0.34 * traco(fio * 0.9, 0.24, escala) + 0.05
      if (longe < 0.42) tingir(s, ESCURO_DO_PAPEL, 0.75 * Math.min(1, (0.42 - longe) * 6))
    }),
  })
}

// ---------- a fita ----------

/** A fita em volta do rolo, em `x` ao longo dele, de meia largura `m`. */
export function voltaDaFita(c: ContextoDoMovel, por: Por, q: Rolo, x: number, m: number, cor: Rgb): void {
  const luz = luzNaCoisa(c.giro, q.ang)
  const r = q.r + 0.25
  por(caixa(x - m, -r, x + m, r, 0.3), liso(cor), {
    tabua: 0,
    bisel: 0.3,
    contorno: 0.22,
    semente: q.sem + 5,
    projeta: { dist: 0.6, forca: 0.3, suave: 0.5 },
    textura: noLugar(q, (_px, py, s) => {
      s[3] += claridade(luz, 0, inclinacaoDoRolo(py / r) * 0.8)
    }),
  })
}

const SOMBRA_DA_FITA: Projecao = { dist: 0.9, forca: 0.34, suave: 0.6 }

/** O laço: as duas alças, as duas pontas cortadas e o nó. `k` é o tamanho (1 = alça de uns 4 px). */
export function laco(por: Por, x: number, y: number, ang: number, k: number, cor: Rgb, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (px: number, py: number): Ponto => [x + (px * co - py * si) * k, y + (px * si + py * co) * k]
  const opcoes = (tom: number, i: number): OpcoesDaPeca => ({ tabua: 0, bisel: 0.7 * k, contorno: 0.24, tom, semente: sem + i, projeta: SOMBRA_DA_FITA })
  // As pontas: descem do nó, uma para cada lado, cortadas em bico.
  por(poligono([em(-0.5, 0.2), em(-2.2, 3), em(-2.6, 5.4), em(-1.6, 4.8), em(-0.8, 5.6), em(-0.4, 3.2), em(0.6, 0.6)]), liso(cor), opcoes(0.88, 1))
  por(poligono([em(-0.3, 0.6), em(1.2, 3), em(1.7, 5), em(2.5, 4.2), em(3.6, 4.6), em(2.8, 2.6), em(0.8, -0.1)]), liso(cor), opcoes(0.94, 2))
  // As alças: a gota com o vão escuro por dentro.
  for (const lado of [-1, 1]) {
    const gota = poligono([em(0, -0.5), em(lado * 1.6, -2.2), em(lado * 3.4, -2.3), em(lado * 4.4, -1.1), em(lado * 4, 0.3), em(lado * 2.4, 0.9), em(0, 0.5)])
    por(gota, liso(cor), opcoes(lado < 0 ? 1.08 : 1, 3 + lado))
    por(poligono([em(lado * 1.9, -0.9), em(lado * 3.2, -1.4), em(lado * 3.6, -0.7), em(lado * 2.9, 0)]), liso(cor), { tabua: 0, bisel: 0, contorno: 0, tom: 0.62, suave: 0.5, semente: sem + 6 })
  }
  por(elipse(x, y, 0.95 * k, 0.85 * k), liso(cor), { ...opcoes(1.1, 7), bisel: 0.6 * k })
}

// ---------- o lacre ----------

/** O lacre de cera: o pingo de beira torta com a marca do sinete afundada no meio. */
export function lacre(por: Por, x: number, y: number, r: number, sem: number, cor: Rgb = CERA_DO_LACRE): void {
  const f = hash(1, sem, 541) * 6.28
  const pingo: Forma = {
    b: [x - r * 1.25, y - r * 1.25, x + r * 1.25, y + r * 1.25],
    d(px, py) {
      const dx = px - x
      const dy = py - y
      const a = Math.atan2(dy, dx)
      return Math.sqrt(dx * dx + dy * dy) - r * (1 + 0.1 * Math.sin(3 * a + f) + 0.07 * Math.sin(5 * a + f * 2))
    },
  }
  por(pingo, liso(cor), { tabua: 0, bisel: r * 0.26, contorno: 0.24, tom: 0.97, semente: sem, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
  por(elipse(x, y, r * 0.62, r * 0.62), liso(cor), { tabua: 0, bisel: 0, contorno: 0.1, tom: 0.92, recesso: { k: 0.55, forca: 0.36 }, semente: sem + 1 })
  por(poligono([[x, y - r * 0.4], [x + r * 0.3, y], [x, y + r * 0.4], [x - r * 0.3, y]]), liso(cor), { tabua: 0, bisel: 0, contorno: 0, tom: 1.2, semente: sem + 2 })
}

// ---------- a pena ----------

export interface Pena {
  /** O bico e a ponta da pluma (px do lugar). */
  readonly bico: Ponto
  readonly ponta: Ponto
  /** Quanto ela enverga no meio (px, para a esquerda de quem vai do bico à ponta) e a largura maior da pluma. */
  readonly enverga: number
  readonly larga: number
  readonly sem: number
}

/** Onde a pluma começa, em fração do comprimento; antes dela é o canudo. */
const PE_DA_PLUMA = 0.33
/** Os rasgos entre as barbas: onde, ao longo da pluma, e de que lado. */
const RASGOS: readonly (readonly [number, number])[] = [[0.5, 1], [0.72, 1], [0.62, -1]]
/** O canudo morre dentro da pluma: chegando na ponta, sobrava um fio fora dela. */
const FIM_DO_CANUDO = 0.88
/** A pluma é quase branca: a luz nela só pode subir isto sem estourar. */
const LUZ_DA_PLUMA = 0.02
/** Quanto a barba anda para a ponta, por px que se afasta do canudo. */
const PENTEADO = 1.3

/** A pena de ganso: o canudo com o bico molhado de tinta e a pluma aberta, mais larga de um lado, penteada e com rasgos. */
export function pena(c: ContextoDoMovel, cena: Cena, lugar: Lugar, q: Pena): void {
  const [bx, by] = q.bico
  const dx = q.ponta[0] - bx
  const dy = q.ponta[1] - by
  const L = Math.hypot(dx, dy)
  const ang = Math.atan2(dy, dx)
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const daPena: Lugar = { x: lugar.x + bx * co - by * si, y: lugar.y + bx * si + by * co, ang: lugar.ang + ang }
  const luz = luzNaCoisa(c.giro, daPena.ang)
  const eixo = (px: number): number => {
    const t = px / L
    return -q.enverga * 4 * t * (1 - t)
  }
  /** A meia largura da pluma em `t` (0 = o pé dela, 1 = a ponta): abre depressa, segue cheia e arredonda na ponta. */
  const cheia = (t: number): number => {
    if (t <= 0 || t >= 1) return 0
    const abre = t < 0.3 ? 1 - (1 - t / 0.3) ** 2 : 1
    const fecha = t > 0.58 ? Math.sqrt(1 - ((t - 0.58) / 0.42) ** 2) : 1
    return abre * fecha
  }
  const x0 = L * PE_DA_PLUMA
  const [deCima, deBaixo] = [q.larga * 0.4, q.larga * 0.6]
  const alto = Math.abs(q.enverga) + q.larga
  const pluma: Forma = {
    b: [x0, -alto, L, alto],
    d(px, py) {
      const fora = py - eixo(px)
      const longe = fora < 0 ? -fora : fora
      const barba = px - longe * PENTEADO * 0.5
      const t = (px - x0) / (L - x0)
      let d = Math.max(longe - cheia(t) * (fora < 0 ? deCima : deBaixo), px - L * 0.985)
      for (const [em, lado] of RASGOS) {
        if (lado * fora < 0.45) continue
        const doRasgo = 0.2 * (longe - 0.45) - Math.abs(barba - x0 - em * (L - x0))
        if (doRasgo > d) d = doRasgo
      }
      return d
    },
  }
  const canudo: Forma = {
    b: [0, -alto, L * FIM_DO_CANUDO, alto],
    d(px, py) {
      const t = px / L
      const meio = t < 0.06 ? 0.2 + t * 7 : 0.62 - 0.42 * t
      return Math.max(Math.abs(py - eixo(px)) - meio, -px, px - L * FIM_DO_CANUDO)
    },
  }
  const noChao = levada(uniao(pluma, canudo), daPena)
  cena.sombras.push({ forma: noChao, z: 3, forca: 0.3, suave: 0.9 })
  const por = porNoLugar(c, cena, daPena)
  por(pluma, liso(PLUMA), {
    tabua: 0,
    bisel: 0,
    contorno: 0.16,
    semente: q.sem,
    projeta: { dist: 1.7, forca: 0.38, suave: 0.8 },
    textura: noLugar(daPena, (px, py, s, escala) => {
      const fora = py - eixo(px)
      const longe = Math.abs(fora)
      const t = (px - x0) / (L - x0)
      const barba = px - longe * PENTEADO
      if (t > 0.6) tingir(s, PONTA_DA_PLUMA, 0.8 * Math.max(0, Math.min(1, ((t - 0.6) / 0.3) ** 1.3 + 0.12 * Math.sin(barba * 2.2))))
      s[3] = Math.min(LUZ_DA_PLUMA, claridade(luz, 0, fora < 0 ? 0.3 : -0.3) + 0.06 * Math.sin(barba * 3.6) * (escala < 1.5 ? 0.5 : 1) - 0.12 * traco(longe - 0.7, 0.4, escala))
    }),
  })
  por(canudo, liso(CANUDO), {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    semente: q.sem + 1,
    projeta: { dist: 0.9, forca: 0.3, suave: 0.6 },
    textura: noLugar(daPena, (px, _py, s) => {
      if (px < L * 0.1) tingir(s, TINTA_NO_VIDRO, 0.9 * Math.min(1, (L * 0.1 - px) * 0.9))
    }),
  })
}

// ---------- o tinteiro ----------

/** O tinteiro redondo visto de cima: o ombro de vidro grosso, o gargalo e a tinta com o risco de luz. */
export function tinteiro(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  const P = c.peca
  const L = cena.partes
  const corpo = elipse(x, y, r, r)
  cena.sombras.push(contato(corpo, 0.32), { forma: corpo, z: r * 1.7, forca: 0.3 })
  L.push(P(corpo, liso(VIDRO_DO_TINTEIRO), { tabua: 0, bisel: r * 0.42, contorno: 0.2, metal: 0.2, semente: sem, projeta: { dist: r * 0.8, forca: 0.38, suave: 1 } }))
  L.push(P(elipse(x, y, r * 0.64, r * 0.64), liso(VIDRO_DO_TINTEIRO), { tabua: 0, bisel: r * 0.18, contorno: 0.3, tom: 1.5, metal: 0.22, semente: sem + 1, projeta: { dist: 0.5, forca: 0.3, suave: 0.4 } }))
  L.push(P(elipse(x, y, r * 0.44, r * 0.44), liso(TINTA_NO_VIDRO), { tabua: 0, bisel: 0, contorno: 0, semente: sem + 2 }))
  const [gx, gy] = [x + r * 0.12, y + r * 0.16]
  L.push(P(menos(elipse(gx, gy, r * 0.26, r * 0.24), elipse(gx - r * 0.1, gy - r * 0.12, r * 0.26, r * 0.24)), liso([0x8e, 0xa2, 0xb4]), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.7, semente: sem + 3 }))
}

/** Um pingo de tinta seco no papel. */
export function pingo(x: number, y: number, r: number): Risco {
  return (px, py, s, escala) => {
    tingir(s, [0x3c, 0x3e, 0x48], 0.8 * traco(Math.hypot(px - x, py - y), r, escala))
  }
}

/** Uma tira fina e curva (a fita marcadora, a corda): a cadeia de cápsulas pelos pontos. */
export function tira(pontos: readonly Ponto[], m: number): Forma {
  return cadeia(pontos, m)
}

/** Uma vareta com as pontas redondas (o bastão de lacre, o cabo). */
export function vareta(de: Ponto, ate: Ponto, m: number): Forma {
  return capsula(de[0], de[1], ate[0], ate[1], m)
}
