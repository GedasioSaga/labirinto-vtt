/**
 * DESABAMENTO DE PEDRA (22/12/2026): o tampão que fecha o corredor, visto de cima. Como lê a 25% de zoom: uma faixa de
 * pedra de parede a parede, clara na crista e quase preta na beira.
 *
 * Os lados ESQUERDO e DIREITO são os da parede: ali a pedra é cortada reta, na linha da pegada, e o vão fecha inteiro. Os
 * outros dois ficam ralos e soltam pedrisco. As pedras são sorteadas pela PEGADA, das maiores para as menores, cada uma
 * no lugar que sobrou: o mestre estica o tampão e entram mais pedras, em vez de as mesmas ficarem largas. Só no tampão
 * enorme elas crescem, para o desenho não pesar.
 *
 * O monte sai da ordem e do tom, não de uma sombra por cima: a pedra mais alta é pintada por último, é maior e mais
 * clara, e o tampo dela pende para o lado em que o monte desce. Os escombros de antes eram caixotes com a face de lado à
 * mostra, no meio do chão.
 *
 * Lugares de material: `pedra` e `madeira`. Versões em `versoes/pedraDesabadaVersoes.ts`, pela mesma função.
 */
import { hash, luz, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { formaDaFolha, texturaDaFolha, type Folha } from '../../../carimbos/pintados/_folha'
import { caixa, cadeia, dentroDe, elipseGirada, type Forma, type Ponto } from './formas'
import { TOM_DA_NEVE, TOM_DA_NEVE_NA_SOMBRA } from './bonecoDeNeve'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { chapa, contornoDaPedra, faceCaindo, ladosDaPedra, paraALuz, tampo, texturaDeFaces, type TonsDaPedra } from './pedraPartida'

/** Altura em casas: a sombra sai dela. */
export const ALTURA_DO_DESABAMENTO = 1
/** A altura das pedras da beira, em casas. */
const ALTURA_DA_BEIRA = 0.28

export type JeitoDoDesabamento = 'rocha' | 'blocos' | 'tabuas' | 'neve'

const SEMENTE = 4545
const VOLTA = Math.PI * 2
/** A pegada de partida, em px (3 por 2,4 casas): o número de tentativas acompanha a área. */
const AREA_DE_PARTIDA = 168 * 134
/** Até quantas pegadas de partida entram mais pedras; daí em diante são as mesmas tantas, maiores. */
const PEGADAS_DE_MAIS_PEDRA = 3

const sorte = (i: number, k: number): number => hash(i, k, SEMENTE)

interface Pedra {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** A altura no monte: 0 = na beira, 1 = na crista. */
  readonly alto: number
  /** De que lado da crista ela está: -1 = em cima, 1 = embaixo. */
  readonly lado: number
  /** Quanto ela cresceu com a pegada enorme; 1 = o tamanho de sempre. */
  readonly escala: number
  readonly numero: number
}

/** O perfil do monte: por coluna de 1 px, onde passa a crista e até onde ele desce para cima e para baixo. */
interface Perfil {
  readonly crista: Float64Array
  readonly cima: Float64Array
  readonly baixo: Float64Array
  /** De x em px para o lugar na tabela, com a fração: quem desenha beira mistura as duas colunas vizinhas. */
  readonly lugar: (x: number) => number
}

/** Quanto a tabela do perfil passa da pegada (px): a sombra é medida fora dela. */
const FOLGA_DO_PERFIL = 24

/** Em tabela porque a sombra do monte pergunta a beira umas vinte vezes por pixel. */
function novoPerfil(c: ContextoDoMovel): Perfil {
  const colunas = Math.ceil(c.w) + 2 * FOLGA_DO_PERFIL
  const xDe = (i: number) => i - FOLGA_DO_PERFIL - c.hw
  const tabela = (altura: (x: number) => number) => Float64Array.from({ length: colunas }, (_, i) => c.hh * altura(xDe(i)))
  return {
    crista: tabela((x) => 0.09 * Math.sin(x * 0.034 + 1.1) + 0.14 * ruido(x * 0.03 + 9, 3.3)),
    cima: tabela((x) => -0.8 - 0.24 * ruido(x * 0.05 + 31, 5.7)),
    baixo: tabela((x) => 0.82 + 0.24 * ruido(x * 0.05 + 77, 8.1)),
    lugar: (x) => Math.max(0, Math.min(colunas - 1.001, x + c.hw + FOLGA_DO_PERFIL)),
  }
}

/** O valor da tabela num lugar com fração. Arredondado, a beira da neve saía em degraus. */
function valorEm(tabela: Float64Array, lugar: number): number {
  const i = Math.floor(lugar)
  return tabela[i] + (tabela[i + 1] - tabela[i]) * (lugar - i)
}

/** Quanto o ponto passa da beira de cima ou de baixo do monte, em px; negativo dentro. `parte` encolhe o monte para a crista. */
function foraDaBeira(p: Perfil, parte: number, x: number, y: number): number {
  const lugar = p.lugar(x)
  const crista = valorEm(p.crista, lugar)
  return Math.max(crista + (valorEm(p.cima, lugar) - crista) * parte - y, y - crista - (valorEm(p.baixo, lugar) - crista) * parte)
}

/** A altura no monte: 1 na crista, 0 na beira, negativa fora dele. */
function alturaNoMonte(p: Perfil, x: number, y: number): number {
  const lugar = p.lugar(x)
  const crista = valorEm(p.crista, lugar)
  return 1 - (y < crista ? (crista - y) / (crista - valorEm(p.cima, lugar)) : (y - crista) / (valorEm(p.baixo, lugar) - crista))
}

/** Uma leva de pedras: o tamanho (px), a altura do monte em que ela começa, quanto uma entra embaixo da outra e as tentativas. */
interface Leva {
  readonly menor: number
  readonly maior: number
  readonly desde: number
  readonly junto: number
  readonly tentativas: number
}

/** Da pedra grande da crista ao calço miúdo dos vãos. */
const LEVAS_DE_ROCHA: readonly Leva[] = [
  { menor: 24, maior: 31, desde: 0.66, junto: 0.7, tentativas: 40 },
  { menor: 15, maior: 21, desde: 0.34, junto: 0.68, tentativas: 170 },
  { menor: 9, maior: 13.5, desde: 0.14, junto: 0.7, tentativas: 340 },
  { menor: 5, maior: 8, desde: 0.02, junto: 0.74, tentativas: 520 },
]
/** Os blocos vêm da mesma parede: têm todos a mesma medida, inteiros ou pela metade. */
const LEVAS_DE_BLOCO: readonly Leva[] = [
  { menor: 20, maior: 21.5, desde: 0.2, junto: 0.62, tentativas: 260 },
  { menor: 11, maior: 13, desde: 0.1, junto: 0.68, tentativas: 340 },
  { menor: 5, maior: 8, desde: 0.02, junto: 0.74, tentativas: 520 },
]

/** Sorteia as pedras do monte, das maiores para as menores: cada uma fica onde ainda cabe. */
function sortearPedras(c: ContextoDoMovel, perfil: Perfil, levas: readonly Leva[]): Pedra[] {
  const pedras: Pedra[] = []
  const pegadas = (c.w * c.h) / AREA_DE_PARTIDA
  const mais = Math.max(0.5, Math.min(PEGADAS_DE_MAIS_PEDRA, pegadas))
  const escala = Math.sqrt(Math.max(1, pegadas / PEGADAS_DE_MAIS_PEDRA))
  let n = 0
  for (const leva of levas) {
    for (let t = 0; t < leva.tentativas * mais; t += 1) {
      n += 1
      const x = (sorte(n, 1) - 0.5) * (c.w + 6)
      const y = (sorte(n, 2) * 2 - 1) * c.hh
      const alto = alturaNoMonte(perfil, x, y)
      if (alto < leva.desde) continue
      const raio = Math.min((leva.menor + (leva.maior - leva.menor) * sorte(n, 3)) * escala, c.hh * 0.5)
      if (Math.abs(y) + raio * 0.95 > c.hh) continue
      if (pedras.some((p) => Math.hypot(p.x - x, p.y - y) < leva.junto * (p.raio + raio))) continue
      pedras.push({ x, y, raio, alto, lado: y < valorEm(perfil.crista, perfil.lugar(x)) ? -1 : 1, escala, numero: n })
    }
  }
  return pedras.sort((a, b) => a.alto + a.raio * 0.012 - (b.alto + b.raio * 0.012))
}

/** Os três tons, tirados do material que o mestre escolheu; uma pedra em cada três puxa um nada para o quente ou o frio. */
function tonsDaPedra(material: MaterialDaPeca, numero: number): TonsDaPedra {
  const [r, g, b] = material.rgb
  const puxa = (sorte(numero, 20) - 0.5) * 0.09
  const base: Rgb = [r * (1 + puxa), g, b * (1 - puxa)]
  // Na luz a cor desbota um pouco: o arenito claro, só clareado, saía cor de laranja.
  const clara = luz(base, 0.22)
  const cinza = (clara[0] + clara[1] + clara[2]) / 3
  return [luz(base, -0.31), luz(base, -0.03), misturar(clara, [cinza, cinza, cinza], 0.3)]
}

/** O contorno de uma rocha: cinco a sete cantos desiguais. */
function contornoDaRocha({ x, y, raio, numero }: Pedra): Ponto[] {
  const cantos = 5 + Math.floor(sorte(numero, 4) * 2.999)
  const rumo = sorte(numero, 5) * VOLTA
  const comprido = 0.05 + 0.18 * sorte(numero, 6)
  return Array.from({ length: cantos }, (_, i): Ponto => {
    const aberto = ((i + (sorte(numero * 8 + i, 7) - 0.5) * 0.55) / cantos) * VOLTA
    const r = raio * (0.9 + 0.22 * sorte(numero * 8 + i, 8)) * (1 + comprido * Math.cos(2 * aberto))
    return [x + Math.cos(rumo + aberto) * r, y + Math.sin(rumo + aberto) * r]
  })
}

/** Meio comprimento e meia largura do bloco de construção, px. */
const BLOCO = { hw: 19.5, hh: 11 } as const

/** O contorno de um bloco: retângulo com um canto quebrado, inteiro ou partido no meio. */
function contornoDoBloco({ x, y, raio, escala, numero }: Pedra): Ponto[] {
  const rumo = sorte(numero, 5) * VOLTA
  const inteiro = raio > 15 * escala
  const hw = BLOCO.hw * escala * (inteiro ? 1 : 0.5 + 0.14 * sorte(numero, 6))
  const hh = BLOCO.hh * escala
  const lasca = hh * (0.3 + 0.5 * sorte(numero, 8))
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const ponta: Ponto[] = inteiro ? [[-hw, hh], [-hw, -hh]] : [[-hw + 3, hh], [-hw - 1, hh * 0.35], [-hw + 2.5, -hh * 0.2], [-hw - 0.5, -hh]]
  const pontos: Ponto[] = [[hw, -hh], [hw, hh - lasca], [hw - lasca * 0.45, hh - lasca * 0.6], [hw - lasca * 1.1, hh], ...ponta]
  return pontos.map(([a, b]): Ponto => [x + a * co - b * si, y + a * si + b * co])
}

interface JeitoDaPedra {
  readonly bloco: boolean
  readonly tom: number
}

function porPedra(c: ContextoDoMovel, cena: Cena, pedra: Pedra, tons: TonsDaPedra, o: JeitoDaPedra): Ponto[] {
  const { x, y, raio, numero } = pedra
  const pontos = o.bloco ? contornoDoBloco(pedra) : contornoDaRocha(pedra)
  // O tampo desce com o monte: em cima dele a pedra olha para a luz, embaixo olha contra.
  const desce = 0.2 * (1.15 - pedra.alto) * pedra.lado
  const alto = raio * 0.62
  const faces = [tampo(alto, (sorte(numero, 9) - 0.5) * 0.26, -desce + (sorte(numero, 10) - 0.5) * 0.2)]
  ladosDaPedra(pontos, x, y).forEach(({ rumo, beira }, i) => {
    const contraALuz = (1 - paraALuz(rumo)) / 2
    const aPrumo = sorte(numero * 7 + i, 11) < 0.3 ? 0.4 : 1
    const largura = raio * (0.07 + (o.bloco ? 0.16 : 0.5) * contraALuz * aPrumo * (0.75 + 0.5 * sorte(numero * 7 + i, 12)))
    faces.push(faceCaindo(Math.cos(rumo) * beira, Math.sin(rumo) * beira, 0, rumo, alto / largura))
  })
  // A pedra grande tem um plano a mais, a quina que quebrou.
  if (raio > 14 && !o.bloco) {
    const rumo = sorte(numero, 13) * VOLTA
    faces.push(faceCaindo(Math.cos(rumo) * raio * 0.32, Math.sin(rumo) * raio * 0.32, alto, rumo, 0.34))
  }
  // A miúda não tem beira roída nem joga sombra nas outras: nela isso não aparece, e o monte tem dezenas. A da beira do
  // monte também não joga: em volta dela já está tudo escuro.
  const jogaSombra = raio > 5.5 && pedra.alto > 0.2
  const inteira = chapa(pontos, Math.min(1.8, raio * 0.12), raio > 7 ? Math.min(1.3, raio * 0.08) : 0, numero)
  // Só quem passa da linha da parede paga a conta do corte.
  const forma = Math.abs(x) + raio * 1.3 > c.hw ? dentroDe(inteira, caixa(-c.hw, -c.hh, c.hw, c.hh)) : inteira
  cena.partes.push(
    // O veio do arenito corre todo para o mesmo lado: em pedra solta e girada ele lia como tábua. Fica só a cor dele.
    c.peca(forma, { classe: 'pedra', pedra: c.m.pedra.pedra === 'ardosia' ? 'ardosia' : 'granito', rgb: tons[1] }, {
      bisel: Math.min(1.7, 0.6 + raio * 0.07),
      contorno: 0.2,
      tom: o.tom,
      semente: 1 + (numero % 997),
      textura: texturaDeFaces(x, y, faces, tons, Math.min(1.1, raio * 0.07)),
      projeta: jogaSombra ? { dist: 1.2 + raio * 0.13, forca: 0.42, suave: 1 + raio * 0.07 } : undefined,
    }),
  )
  return pontos
}

/** O monte cortado à meia altura: `parte` = 1 é a beira, 0,5 é só o miolo em volta da crista. De parede a parede. */
function fatiaDoMonte(c: ContextoDoMovel, perfil: Perfil, parte: number): Forma {
  // A caixa justa: a sombra é medida nela inteira, umas vinte vezes por pixel.
  let y0 = 0
  let y1 = 0
  perfil.crista.forEach((crista, i) => {
    y0 = Math.min(y0, crista + (perfil.cima[i] - crista) * parte)
    y1 = Math.max(y1, crista + (perfil.baixo[i] - crista) * parte)
  })
  return { b: [-c.hw, y0, c.hw, y1], d: (x, y) => Math.max(Math.abs(x) - c.hw, foraDaBeira(perfil, parte, x, y)) }
}

/** O lado de cada pedra do fundo, em px. */
const PEDRA_DO_FUNDO = 13

/**
 * O fundo do monte: pedra miúda e escura, pintada como textura numa peça só. É o que aparece no vão entre duas pedras.
 * Chapado e preto, o vão lia como asfalto e as pedras pareciam pousadas numa placa.
 */
function porFundo(c: ContextoDoMovel, cena: Cena, perfil: Perfil, tons: TonsDaPedra): void {
  // Encolhe só dos lados soltos: na linha da parede ele vai até o fim, senão o chão aparece ali e o vão não fecha.
  const fundo: Forma = { b: [-c.hw, -c.hh, c.hw, c.hh], d: (x, y) => Math.max(Math.abs(x) - c.hw, foraDaBeira(perfil, 1, x, y) + 7 + ruido(x * 0.15, y * 0.15) * 5) }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const cx = Math.floor(x / PEDRA_DO_FUNDO)
    const cy = Math.floor(y / PEDRA_DO_FUNDO)
    let perto = Infinity
    let segundo = Infinity
    let dx = 0
    let dy = 0
    let qual = 0
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const n = (cx + i) * 131 + (cy + j) * 977
        const px = x - (cx + i + 0.15 + 0.7 * sorte(n, 60)) * PEDRA_DO_FUNDO
        const py = y - (cy + j + 0.15 + 0.7 * sorte(n, 61)) * PEDRA_DO_FUNDO
        const d = px * px + py * py
        if (d < perto) {
          segundo = perto
          perto = d
          dx = px
          dy = py
          qual = n
        } else if (d < segundo) segundo = d
      }
    }
    const junta = Math.max(0, 1 - (Math.sqrt(segundo) - Math.sqrt(perto)) / 2.6)
    const alto = Math.max(0, alturaNoMonte(perfil, x, y))
    s[3] += (0.16 * sorte(qual, 62) - 0.012 * (dx * 0.79 + dy * 0.61)) * (0.6 + alto) - 0.42 * junta + 0.14 * alto
  }
  cena.partes.push(c.peca(fundo, { classe: 'liso', rgb: tons[0] }, { bisel: 0, contorno: 0, tom: 0.62, semente: 2, textura }))
}

/** O pedrisco que rolou dos dois lados soltos, em ninhos no pé das pedras. */
function porPedrisco(c: ContextoDoMovel, cena: Cena, perfil: Perfil): void {
  const tentativas = Math.round(110 * (c.w / 168))
  const soltas: Pedra[] = []
  for (let i = 0; i < tentativas; i += 1) {
    const ninho = Math.floor(sorte(i, 30) * Math.max(4, c.w / 21))
    const x = (sorte(ninho, 31) - 0.5) * c.w * 0.96 + (sorte(i, 32) - 0.5) * 24
    const lado = sorte(ninho, 33) > 0.5 ? 1 : -1
    const fora = Math.pow(sorte(i, 34), 1.4)
    const raio = 1.3 + 3.6 * Math.pow(sorte(i, 35), 2) * (1 - 0.6 * fora)
    const y = valorEm(lado > 0 ? perfil.baixo : perfil.cima, perfil.lugar(x)) + lado * (fora * 17 - 3)
    if (Math.abs(x) + raio > c.hw || Math.abs(y) + raio > c.hh) continue
    if (soltas.some((p) => Math.hypot(p.x - x, p.y - y) < p.raio + raio + 0.8)) continue
    soltas.push({ x, y, raio, alto: 1, lado, escala: 1, numero: 6000 + i })
  }
  for (const pedra of soltas) {
    const pontos = porPedra(c, cena, pedra, tonsDaPedra(c.m.pedra, pedra.numero), { bloco: false, tom: 0.92 })
    cena.sombras.push({ forma: chapa(pontos, 0.5, 0, 0), z: 0.8 + pedra.raio * 0.8, forca: 0.27, suave: 1.1 })
  }
}

/** Uma tábua partida: as pontas em farpas, o veio no comprido e dois pregos. */
function porTabua(c: ContextoDoMovel, cena: Cena, x: number, y: number, comprimento: number, largura: number, rumo: number, numero: number): void {
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const noMapa = (a: number, b: number): Ponto => [x + a * co - b * si, y + a * si + b * co]
  const hl = comprimento / 2
  const hw = largura / 2
  const farpas = (ponta: number): Ponto[] =>
    [-1, -0.45, -0.1, 0.35, 1].map((t, i) => noMapa(ponta * (hl - (i % 2 === 0 ? 0.6 + 0.5 * sorte(numero + i, 41) : 0.1) * largura * 0.8 * sorte(numero * 3 + i, 40 + ponta)), t * hw * ponta))
  const comFarpas = chapa([...farpas(1), ...farpas(-1)], 0.5, 0.5, numero)
  // Girada, a tábua ocupa um canto só da caixa dela: longe do retângulo não vale medir as farpas.
  const forma: Forma = {
    b: comFarpas.b,
    d: (px, py) => {
      const a = (px - x) * co + (py - y) * si
      const b = (py - y) * co - (px - x) * si
      const doRetangulo = Math.max(Math.abs(a) - hl, Math.abs(b) - hw)
      return doRetangulo > 5 ? doRetangulo : comFarpas.d(px, py)
    },
  }
  cena.partes.push(c.peca(forma, c.m.madeira, { bisel: 1.1, tabua: 0, eixo: rumo, contorno: 0.24, semente: 700 + numero, projeta: { dist: 3.4, forca: 0.44, suave: 1.6 } }))
  for (const lado of [-0.72, 0.68]) {
    const [px, py] = noMapa(hl * lado, hw * 0.1)
    cena.partes.push(c.peca(elipseGirada(px, py, 0.95, 0.95, 0), { classe: 'metal', rgb: [0x5d, 0x55, 0x4c] }, { bisel: 0.6, contorno: 0.3, semente: 720 + numero }))
  }
}

/** A hera que tomou o meio do monte: ramos que se abrem e folhas de bico para os dois lados, claras por cima. */
function porHera(c: ContextoDoMovel, cena: Cena, x0: number, y0: number): void {
  const FOLHAS: readonly Rgb[] = [[0x3f, 0x5e, 0x3e], [0x50, 0x74, 0x47], [0x6c, 0x8d, 0x54]]
  const ramos: readonly (readonly Ponto[])[] = [
    [[0, 0], [9, -8], [21, -9], [32, -17]],
    [[0, 0], [-10, 6], [-19, 5], [-31, 12]],
    [[0, 0], [5, 10], [15, 15], [20, 24]],
    [[0, 0], [-7, -9], [-9, -18]],
  ]
  const folhas: { folha: Folha; alto: number }[] = []
  ramos.forEach((ramo, k) => {
    cena.partes.push(c.peca(cadeia(ramo.map(([x, y]): Ponto => [x0 + x, y0 + y]), 0.7), { classe: 'casca', rgb: [0x5f, 0x4c, 0x37] }, { bisel: 0.5, contorno: 0.2, semente: 800 + k, projeta: { dist: 1.4, forca: 0.3 } }))
    const passos = (ramo.length - 1) * 5
    for (let i = 0; i <= passos; i += 1) {
      const n = i + k * 40
      const t = (i / passos) * (ramo.length - 1.001)
      const j = Math.floor(t)
      const [ax, ay] = ramo[j]
      const [bx, by] = ramo[j + 1]
      // Uma folha para cada lado do ramo, abrindo do rumo dele; na ponta elas são menores.
      const rumo = Math.atan2(by - ay, bx - ax) + (i % 2 === 0 ? 1 : -1) * (0.5 + 0.9 * sorte(n, 51))
      const comprimento = (6.2 + 3 * sorte(n, 52)) * (1 - 0.35 * (i / passos))
      folhas.push({
        folha: { x: x0 + ax + (bx - ax) * (t - j), y: y0 + ay + (by - ay) * (t - j), rumo, comprimento, largura: comprimento * (0.68 + 0.14 * sorte(n, 53)), curva: 0.12 * (sorte(n, 54) - 0.5), bojo: 0.55, cheia: 0.35 },
        alto: sorte(n, 55),
      })
    }
  })
  folhas.sort((a, b) => a.alto - b.alto).forEach(({ folha, alto }, i) => {
    const cor = alto < 0.5 ? misturar(FOLHAS[0], FOLHAS[1], alto * 2) : misturar(FOLHAS[1], FOLHAS[2], alto * 2 - 1)
    cena.partes.push(c.peca(formaDaFolha(folha), { classe: 'folha', rgb: cor }, { bisel: 0.8, contorno: 0.14, semente: 830 + i, textura: texturaDaFolha(folha, 0.13, 0.1), projeta: { dist: 1.6, forca: 0.3, suave: 1 } }))
  })
}

const texturaDaNeve = (forma: Forma): Textura => (_u, _v, x, y, p, s) => {
  // A beira que olha contra a luz é azul: é ela que dá a grossura da neve.
  const daSombra = Math.max(0, Math.min(1, 1 + forma.d(x + 3, y + 2.4) / 4))
  const k = Math.max(0, Math.min(1, daSombra * 0.8 + ruido(x * 0.1 + p.su, y * 0.1 + p.sv) * 0.24))
  for (let i = 0; i < 3; i += 1) s[i] = TOM_DA_NEVE[i] + (TOM_DA_NEVE_NA_SOMBRA[i] - TOM_DA_NEVE[i]) * k
}

/** O contorno mole da neve: o polígono de dentro com o canto bem redondo, ondulado sem dente. */
function almofada(pontos: readonly Ponto[], canto: number, onda: number, numero: number): Forma {
  const base = contornoDaPedra(pontos, canto)
  const [x0, y0, x1, y1] = base.b
  return { b: [x0 - canto, y0 - canto, x1 + canto, y1 + canto], d: (x, y) => base.d(x, y) - canto + onda * (0.5 + ruido(x * 0.12 + numero, y * 0.12)) }
}

/** A neve assentada no alto de cada pedra: cobre quase toda a da crista e só um tanto da encosta. */
function porNeve(c: ContextoDoMovel, cena: Cena, pedra: Pedra, pontos: readonly Ponto[]): void {
  const { x, y, raio, numero, alto } = pedra
  const cobre = 0.36 + 0.36 * alto
  const forma = almofada(pontos.map(([px, py]): Ponto => [x - raio * 0.07 + (px - x) * cobre, y - raio * 0.06 + (py - y) * cobre]), raio * 0.24, raio * 0.22, numero % 211)
  const cortada = Math.abs(x) + raio * 1.3 > c.hw ? dentroDe(forma, caixa(-c.hw, -c.hh, c.hw, c.hh)) : forma
  cena.partes.push(c.peca(cortada, { classe: 'liso', rgb: TOM_DA_NEVE }, { bisel: Math.min(2.4, raio * 0.2), contorno: 0.1, semente: 900 + (numero % 500), textura: texturaDaNeve(forma), projeta: raio > 12 ? { dist: 1.2, forca: 0.22, suave: 1 } : undefined }))
}

/** A neve que encheu os vãos da crista: uma manta só, embaixo das pedras de cima e por cima das outras. */
function porMantaDeNeve(c: ContextoDoMovel, cena: Cena, perfil: Perfil): void {
  const forma: Forma = {
    b: [-c.hw, -c.hh, c.hw, c.hh],
    d: (x, y) => Math.max(Math.abs(x) - c.hw, (0.52 + ruido(x * 0.045 + 5, y * 0.045) * 0.42 - alturaNoMonte(perfil, x, y)) * c.hh * 0.8),
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: TOM_DA_NEVE }, { bisel: 2.2, contorno: 0.1, semente: 899, textura: texturaDaNeve(forma) }))
}

/** As tábuas do teto que vieram junto: x, y (fração da meia pegada), comprimento, largura (px), rumo. */
const TABUAS: Readonly<Partial<Record<JeitoDoDesabamento, readonly (readonly [number, number, number, number, number])[]>>> = {
  blocos: [[0.34, 0.16, 70, 11, 0.5]],
  tabuas: [[-0.52, -0.2, 66, 11.5, 1.05], [0.6, -0.12, 60, 12, 2.05], [0.02, 0.16, 108, 13, -0.36]],
}

/** Por cima de cada tábua caem duas pedras, que a prendem no monte. */
function porTabuas(c: ContextoDoMovel, cena: Cena, jeito: JeitoDoDesabamento): void {
  TABUAS[jeito]?.forEach(([fx, fy, inteira, largura, rumo], i) => {
    const x = fx * c.hw
    const y = fy * c.hh
    // No vão estreito a tábua é mais curta: a ponta dela não atravessa a parede.
    const comprimento = Math.min(inteira, (2 * (c.hw - Math.abs(x) - largura / 2)) / Math.abs(Math.cos(rumo)), (2 * (c.hh - Math.abs(y) - largura / 2)) / Math.abs(Math.sin(rumo)))
    if (comprimento < largura * 2) return
    porTabua(c, cena, x, y, comprimento, largura, rumo, 1 + i)
    for (const [k, onde] of [[0, -0.3], [1, 0.36]] as const) {
      const pedra: Pedra = { x: x + Math.cos(rumo) * comprimento * onde, y: y + Math.sin(rumo) * comprimento * onde + 3, raio: 8 + 5 * sorte(i, 70 + k), alto: 0.95, lado: 1, escala: 1, numero: 7000 + i * 2 + k }
      porPedra(c, cena, pedra, tonsDaPedra(c.m.pedra, pedra.numero), { bloco: jeito === 'blocos' && k === 0, tom: 1 })
    }
  })
}

/** Quase preta na beira, clara na crista: é o que faz o monte subir. */
function tomDaAltura({ alto, lado }: Pedra): number {
  const k = Math.min(1, alto * 1.15)
  // A encosta de cima olha para a luz: escurece menos que a de baixo.
  const naBeira = lado < 0 ? 0.5 : 0.42
  return naBeira + (1.12 - naBeira) * k * (2 - k)
}

function desabar(c: ContextoDoMovel, cena: Cena, jeito: JeitoDoDesabamento): void {
  cena.corDoPiso = [0x45, 0x43, 0x40]
  const perfil = novoPerfil(c)
  porFundo(c, cena, perfil, tonsDaPedra(c.m.pedra, 0))
  // Um monte não é um muro: na beira ele é baixo, e só o miolo tem a altura inteira.
  const beira = fatiaDoMonte(c, perfil, 0.94)
  // Cada uma é só a do alto dela (`solta`): a de baixo já cobre o caminho do chão até lá, e arrastar o monte inteiro pesa.
  cena.sombras.push(contato(beira), { forma: beira, z: ALTURA_DA_BEIRA * c.g, solta: true }, { forma: fatiaDoMonte(c, perfil, 0.55), z: ALTURA_DO_DESABAMENTO * c.g, solta: true })
  porPedrisco(c, cena, perfil)
  const pedras = sortearPedras(c, perfil, jeito === 'blocos' ? LEVAS_DE_BLOCO : LEVAS_DE_ROCHA)
  const daCrista = pedras.findIndex((p) => p.alto > 0.6)
  pedras.forEach((pedra, i) => {
    if (i === daCrista && jeito === 'neve') porMantaDeNeve(c, cena, perfil)
    const bloco = jeito === 'blocos' && pedra.raio > 10 * pedra.escala
    const pontos = porPedra(c, cena, pedra, tonsDaPedra(c.m.pedra, pedra.numero), { bloco, tom: tomDaAltura(pedra) })
    if (jeito === 'neve' && pedra.alto > 0.3 && pedra.raio > 6) porNeve(c, cena, pedra, pontos)
  })
  porTabuas(c, cena, jeito)
  if (jeito === 'rocha') porHera(c, cena, -c.hw * 0.16, c.hh * 0.02)
}

export const montarPedraDesabada: MontarMovel = (c, cena) => desabar(c, cena, 'rocha')
export const montarPedraDesabadaDeBlocos: MontarMovel = (c, cena) => desabar(c, cena, 'blocos')
export const montarPedraDesabadaComTabuas: MontarMovel = (c, cena) => desabar(c, cena, 'tabuas')
export const montarPedraDesabadaComNeve: MontarMovel = (c, cena) => desabar(c, cena, 'neve')
