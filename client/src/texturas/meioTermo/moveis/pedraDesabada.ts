/**
 * DESABAMENTO DE PEDRA (22/12/2026; refeito no mesmo dia, depois do conselho): o monte que caiu do teto, visto de cima.
 * Como lê a 25% de zoom: um monte de pedra clara na crista e quase preta na beira.
 *
 * O monte (`doPedraDesabada/monte.ts`) tem duas formas. A SOLTA é a de partida: rala nos quatro lados, com pedrisco na
 * volta inteira e nenhuma pedra cortada. A DE CORREDOR, na versão com o nome dela, vai de parede a parede: ali a pedra é
 * cortada reta, na linha da pegada, e o vão fecha inteiro. Antes só havia a de corredor, e fora dele ela lia como um
 * retângulo colado.
 *
 * As pedras são sorteadas pela PEGADA, das maiores para as menores, cada uma no lugar que sobrou: o mestre estica o
 * desabamento e entram mais pedras, em vez de as mesmas ficarem largas. Só no enorme elas crescem, para o desenho não
 * pesar.
 *
 * O monte sai da ordem e do tom, não de uma sombra por cima: a pedra mais alta é pintada por último, é maior e mais
 * clara, e o tampo dela pende para o lado em que o monte desce. Os escombros de antes eram caixotes com a face de lado à
 * mostra, no meio do chão.
 *
 * O GIRO: a pedra, a hera e a neve trazem a luz pintada, então são montadas NA TELA (`naTela`), já no quarto de volta que a
 * imagem traz; a mesma pilha gira, e a luz continua vindo de cima à esquerda.
 *
 * Lugares de material: `pedra` e `madeira`. Versões em `versoes/pedraDesabadaVersoes.ts`, pela mesma função.
 */
import { hash, luz, misturar, passoSuave, type Rgb } from '../../ruido'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { formaDaFolha, LUZ_X, LUZ_Y, texturaDaFolha, type Folha } from '../../../carimbos/pintados/_folha'
import { NEVE } from '../../../carimbos/pintados/_pedrasComNeve'
import { monteDeCorredor, monteSolto, type Monte } from './doPedraDesabada/monte'
import { mantoDeNeve } from './doPedraDesabada/neve'
import { caixa, cadeia, dentroDe, elipseGirada, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { chapa, faceCaindo, ladosDaPedra, paraALuz, tampo, texturaDeFaces, type Face, type TonsDaPedra } from './pedraPartida'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'

/** Altura em casas: a sombra sai dela. */
export const ALTURA_DO_DESABAMENTO = 1
/** A altura das pedras da beira, em casas. */
const ALTURA_DA_BEIRA = 0.28

export type JeitoDoDesabamento = 'rocha' | 'corredor' | 'blocos' | 'tabuas' | 'neve'

const SEMENTE = 4545
const VOLTA = Math.PI * 2
/** A pegada de partida, em px (3 por 2,4 casas): o número de tentativas acompanha a área. */
const AREA_DE_PARTIDA = 168 * 134
/** O meio lado menor dela, em px. */
const MEIO_LADO_DE_PARTIDA = 67
/** Até quantas pegadas de partida entram mais pedras; daí em diante são as mesmas tantas, maiores. */
const PEGADAS_DE_MAIS_PEDRA = 3

const sorte = (i: number, k: number): number => hash(i, k, SEMENTE)

/** O que toda parte da peça recebe. */
interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly monte: Monte
  /** Os quartos de volta que a imagem já traz pintados. */
  readonly quartos: number
  readonly pedra: MaterialDaPeca
}

/** Monta na tela o que traz a própria luz pintada e o devolve à cena no referencial do objeto, que a imagem gira de volta. */
function naTela({ cena, quartos }: Obra, montar: (tela: Cena) => void): void {
  if (quartos === 0) return montar(cena)
  const tela: Cena = { partes: [], sombras: [] }
  montar(tela)
  desgirarCena(tela, quartos, cena)
}

function girado(quartos: number, [x, y]: Ponto): Ponto {
  const co = Math.cos(quartos * QUARTO)
  const si = Math.sin(quartos * QUARTO)
  return [x * co - y * si, x * si + y * co]
}

interface Pedra {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** A altura no monte: 0 = na beira, 1 = na crista. */
  readonly alto: number
  /** Para que lado o monte desce onde ela está (um passo de comprimento 1). */
  readonly desce: Ponto
  /** Bloco de construção, e não rocha. */
  readonly bloco: boolean
  readonly numero: number
  readonly contorno: readonly Ponto[]
}

/** A mesma pedra no referencial da tela. */
function pedraNaTela(p: Pedra, quartos: number): Pedra {
  if (quartos === 0) return p
  const [x, y] = girado(quartos, [p.x, p.y])
  return { ...p, x, y, desce: girado(quartos, p.desce), contorno: p.contorno.map((ponto) => girado(quartos, ponto)) }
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

/** A folga entre a pedra da beira e a linha da pegada, em px. No monte solto nenhuma pedra passa dela. */
const FOLGA_DA_PEGADA = 1

/** Sorteia as pedras do monte, das maiores para as menores: cada uma fica onde ainda cabe. */
function sortearPedras({ c, monte }: Obra, blocos: boolean): Pedra[] {
  const pedras: Pedra[] = []
  const pegadas = (c.w * c.h) / AREA_DE_PARTIDA
  const mais = Math.max(0.5, Math.min(PEGADAS_DE_MAIS_PEDRA, pegadas))
  const escala = Math.sqrt(Math.max(1, pegadas / PEGADAS_DE_MAIS_PEDRA))
  let n = 0
  for (const leva of blocos ? LEVAS_DE_BLOCO : LEVAS_DE_ROCHA) {
    for (let t = 0; t < leva.tentativas * mais; t += 1) {
      n += 1
      const x = (sorte(n, 1) - 0.5) * (c.w + 6)
      const y = (sorte(n, 2) * 2 - 1) * c.hh
      const alto = monte.alto(x, y)
      if (alto < leva.desde) continue
      const raio = Math.min((leva.menor + (leva.maior - leva.menor) * sorte(n, 3)) * escala, c.hh * 0.5)
      if (Math.abs(y) + raio * 0.95 > c.hh) continue
      if (pedras.some((p) => Math.hypot(p.x - x, p.y - y) < leva.junto * (p.raio + raio))) continue
      const bloco = blocos && raio > 10 * escala
      const contorno = bloco ? contornoDoBloco(x, y, raio, escala, n) : contornoDaRocha(x, y, raio, n)
      if (!monte.cortado && contorno.some(([px, py]) => Math.abs(px) > c.hw - FOLGA_DA_PEGADA || Math.abs(py) > c.hh - FOLGA_DA_PEGADA)) continue
      pedras.push({ x, y, raio, alto, desce: monte.desce(x, y), bloco, numero: n, contorno })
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
function contornoDaRocha(x: number, y: number, raio: number, numero: number): Ponto[] {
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

/** O contorno de um bloco: retângulo com um canto quebrado, inteiro ou partido no meio. `escala`: quanto ele cresceu com a pegada enorme. */
function contornoDoBloco(x: number, y: number, raio: number, escala: number, numero: number): Ponto[] {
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

/** Os planos da pedra, já na tela: o tampo, uma encosta para cada lado e, na grande, a quina que quebrou. */
function facesDaPedra({ x, y, raio, alto: noMonte, desce, bloco, numero, contorno }: Pedra, quartos: number): Face[] {
  // O tampo desce com o monte: do lado da luz a pedra olha para ela, do outro olha contra.
  const pende = 0.2 * (1.15 - noMonte)
  const alto = raio * 0.62
  const faces = [tampo(alto, (sorte(numero, 9) - 0.5) * 0.26 - pende * desce[0], (sorte(numero, 10) - 0.5) * 0.2 - pende * desce[1])]
  ladosDaPedra(contorno, x, y).forEach(({ rumo, beira }, i) => {
    const contraALuz = (1 - paraALuz(rumo)) / 2
    const aPrumo = sorte(numero * 7 + i, 11) < 0.3 ? 0.4 : 1
    const largura = raio * (0.07 + (bloco ? 0.16 : 0.5) * contraALuz * aPrumo * (0.75 + 0.5 * sorte(numero * 7 + i, 12)))
    faces.push(faceCaindo(Math.cos(rumo) * beira, Math.sin(rumo) * beira, 0, rumo, alto / largura))
  })
  if (raio > 14 && !bloco) {
    const rumo = sorte(numero, 13) * VOLTA + quartos * QUARTO
    faces.push(faceCaindo(Math.cos(rumo) * raio * 0.32, Math.sin(rumo) * raio * 0.32, alto, rumo, 0.34))
  }
  return faces
}

/** A miúda não tem beira roída: nela isso não aparece, e o monte tem dezenas. */
const formaDaPedra = ({ raio, numero, contorno }: Pedra): Forma => chapa(contorno, Math.min(1.8, raio * 0.12), raio > 7 ? Math.min(1.3, raio * 0.08) : 0, numero)

function porPedra(o: Obra, pedra: Pedra, tom: number): void {
  const { c, monte, quartos } = o
  const tons = tonsDaPedra(o.pedra, pedra.numero)
  const naqui = pedraNaTela(pedra, quartos)
  const { x, y, raio, numero } = naqui
  // A miúda não joga sombra nas outras. A da beira do monte também não: em volta dela já está tudo escuro.
  const jogaSombra = raio > 5.5 && pedra.alto > 0.2
  const inteira = formaDaPedra(naqui)
  const [meiaL, meiaA] = quartos % 2 === 0 ? [c.hw, c.hh] : [c.hh, c.hw]
  // Só quem passa da linha da parede paga a conta do corte.
  const forma = monte.cortado && Math.abs(pedra.x) + raio * 1.3 > c.hw ? dentroDe(inteira, caixa(-meiaL, -meiaA, meiaL, meiaA)) : inteira
  naTela(o, (tela) => {
    tela.partes.push(
      // O veio do arenito corre todo para o mesmo lado: em pedra solta e girada ele lia como tábua. Fica só a cor dele.
      c.peca(forma, { classe: 'pedra', pedra: o.pedra.pedra === 'ardosia' ? 'ardosia' : 'granito', rgb: tons[1] }, {
        bisel: Math.min(1.7, 0.6 + raio * 0.07),
        contorno: 0.2,
        tom,
        semente: 1 + (numero % 997),
        textura: texturaDeFaces(x, y, facesDaPedra(naqui, quartos), tons, Math.min(1.1, raio * 0.07)),
        projeta: jogaSombra ? { dist: 1.2 + raio * 0.13, forca: 0.42, suave: 1 + raio * 0.07 } : undefined,
      }),
    )
  })
}

/** O monte cortado à meia altura: `parte` = 1 é a beira, 0,5 é só o miolo em volta da crista. */
function fatiaDoMonte({ monte }: Obra, parte: number): Forma {
  return { b: monte.caixa(parte), d: (x, y) => Math.max(monte.daParede(x), monte.fora(parte, x, y)) }
}

/** O lado de cada pedra do fundo, em px. */
const PEDRA_DO_FUNDO = 13

/**
 * O fundo do monte: pedra miúda e escura, pintada como textura numa peça só. É o que aparece no vão entre duas pedras.
 * Chapado e preto, o vão lia como asfalto e as pedras pareciam pousadas numa placa.
 */
function porFundo({ c, cena, monte, quartos, pedra }: Obra): void {
  // Encolhe só dos lados soltos: na linha da parede ele vai até o fim, senão o chão aparece ali e o vão não fecha.
  const fundo: Forma = { b: [-c.hw, -c.hh, c.hw, c.hh], d: (x, y) => Math.max(monte.daParede(x), monte.fora(1, x, y) + 7 + ruido(x * 0.15, y * 0.15) * 5) }
  const [naLuzX, naLuzY] = girado(-quartos, [LUZ_X, LUZ_Y])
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
    const alto = Math.max(0, monte.alto(x, y))
    s[3] += (0.16 * sorte(qual, 62) + 0.012 * (dx * naLuzX + dy * naLuzY)) * (0.6 + alto) - 0.42 * junta + 0.14 * alto
  }
  cena.partes.push(c.peca(fundo, { classe: 'liso', rgb: tonsDaPedra(pedra, 0)[0] }, { bisel: 0, contorno: 0, tom: 0.62, semente: 2, textura }))
}

/** O pedrisco que rolou para fora, em ninhos no pé das pedras, por toda a beira solta. */
function porPedrisco(o: Obra): void {
  const { c, cena, monte } = o
  const tentativas = Math.round((110 * monte.volta) / 336)
  const ninhos = Math.max(4, monte.volta / 42)
  const soltas: Pedra[] = []
  for (let i = 0; i < tentativas; i += 1) {
    const ninho = Math.floor(sorte(i, 30) * ninhos)
    const fora = Math.pow(sorte(i, 34), 1.4)
    const raio = 1.3 + 3.6 * Math.pow(sorte(i, 35), 2) * (1 - 0.6 * fora)
    const [x, y] = monte.naBeira(sorte(ninho, 31), sorte(ninho, 33), (sorte(i, 32) - 0.5) * 24, fora * 17 - 3)
    if (Math.abs(x) + raio > c.hw || Math.abs(y) + raio > c.hh) continue
    if (soltas.some((p) => Math.hypot(p.x - x, p.y - y) < p.raio + raio + 0.8)) continue
    soltas.push({ x, y, raio, alto: 1, desce: monte.desce(x, y), bloco: false, numero: 6000 + i, contorno: contornoDaRocha(x, y, raio, 6000 + i) })
  }
  for (const pedra of soltas) {
    porPedra(o, pedra, 0.92)
    cena.sombras.push({ forma: chapa(pedra.contorno, 0.5, 0, 0), z: 0.8 + pedra.raio * 0.8, forca: 0.27, suave: 1.1 })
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
function porHera(o: Obra, x: number, y: number): void {
  const { c, monte, quartos } = o
  const FOLHAS: readonly Rgb[] = [[0x3f, 0x5e, 0x3e], [0x50, 0x74, 0x47], [0x6c, 0x8d, 0x54]]
  const RAMOS: readonly (readonly Ponto[])[] = [
    [[0, 0], [9, -8], [21, -9], [32, -17]],
    [[0, 0], [-10, 6], [-19, 5], [-31, 12]],
    [[0, 0], [5, 10], [15, 15], [20, 24]],
    [[0, 0], [-7, -9], [-9, -18]],
  ]
  const [x0, y0] = girado(quartos, [x, y])
  // No monte solto pequeno ela encolhe com ele: do tamanho inteiro, os ramos acabavam no chão.
  const cabe = monte.cortado ? 1 : Math.min(1, Math.min(c.hw, c.hh) / MEIO_LADO_DE_PARTIDA)
  const folhas: { folha: Folha; alto: number }[] = []
  naTela(o, (tela) => {
    RAMOS.map((ramo) => ramo.map(([a, b]) => girado(quartos, [a * cabe, b * cabe]))).forEach((ramo, k) => {
      tela.partes.push(c.peca(cadeia(ramo.map(([a, b]): Ponto => [x0 + a, y0 + b]), 0.7), { classe: 'casca', rgb: [0x5f, 0x4c, 0x37] }, { bisel: 0.5, contorno: 0.2, semente: 800 + k, projeta: { dist: 1.4, forca: 0.3 } }))
      const passos = (ramo.length - 1) * 5
      for (let i = 0; i <= passos; i += 1) {
        const n = i + k * 40
        const t = (i / passos) * (ramo.length - 1.001)
        const j = Math.floor(t)
        const [ax, ay] = ramo[j]
        const [bx, by] = ramo[j + 1]
        // Uma folha para cada lado do ramo, abrindo do rumo dele; na ponta elas são menores.
        const rumo = Math.atan2(by - ay, bx - ax) + (i % 2 === 0 ? 1 : -1) * (0.5 + 0.9 * sorte(n, 51))
        const comprimento = (6.2 + 3 * sorte(n, 52)) * (1 - 0.35 * (i / passos)) * Math.sqrt(cabe)
        folhas.push({
          folha: { x: x0 + ax + (bx - ax) * (t - j), y: y0 + ay + (by - ay) * (t - j), rumo, comprimento, largura: comprimento * (0.68 + 0.14 * sorte(n, 53)), curva: 0.12 * (sorte(n, 54) - 0.5), bojo: 0.55, cheia: 0.35 },
          alto: sorte(n, 55),
        })
      }
    })
    folhas.sort((a, b) => a.alto - b.alto).forEach(({ folha, alto }, i) => {
      const cor = alto < 0.5 ? misturar(FOLHAS[0], FOLHAS[1], alto * 2) : misturar(FOLHAS[1], FOLHAS[2], alto * 2 - 1)
      tela.partes.push(c.peca(formaDaFolha(folha), { classe: 'folha', rgb: cor }, { bisel: 0.8, contorno: 0.14, semente: 830 + i, textura: texturaDaFolha(folha, 0.13, 0.1), projeta: { dist: 1.6, forca: 0.3, suave: 1 } }))
    })
  })
}

/** A pedra do monte nevado puxa para a ardósia: a neve azulada ao lado do granito quente lia como outra pintura. */
const FRIA: Rgb = [0x5f, 0x6e, 0x7d]
const QUANTO_ESFRIA = 0.34

/** A neve: um manto só, por cima de todas as pedras, com as faces na sombra à mostra. */
function porManto(o: Obra, pedras: readonly Pedra[]): void {
  const { c, monte, quartos } = o
  const noObjeto = (x: number, y: number): Ponto => girado(-quartos, [x, y])
  const [meiaL, meiaA] = quartos % 2 === 0 ? [c.hw, c.hh] : [c.hh, c.hw]
  const neve = mantoDeNeve({
    alto: (x, y) => monte.alto(...noObjeto(x, y)),
    fora: (parte, x, y) => monte.fora(parte, ...noObjeto(x, y)),
    caixa: [-meiaL, -meiaA, meiaL, meiaA],
    pedras: pedras.map((p) => {
      const naqui = pedraNaTela(p, quartos)
      return { x: naqui.x, y: naqui.y, raio: naqui.raio, forma: formaDaPedra(naqui), faces: facesDaPedra(naqui, quartos) }
    }),
  })
  naTela(o, (tela) => {
    tela.partes.push(c.peca(neve.forma, { classe: 'liso', rgb: NEVE }, { bisel: 0, contorno: 0.1, semente: 899, textura: neve.textura, projeta: { dist: 3.4, forca: 0.36, suave: 1.36 } }))
  })
}

/** As tábuas do teto que vieram junto: x, y (fração da meia pegada), comprimento, largura (px), rumo. */
const TABUAS: Readonly<Partial<Record<JeitoDoDesabamento, readonly (readonly [number, number, number, number, number])[]>>> = {
  blocos: [[0.34, 0.16, 70, 11, 0.5]],
  tabuas: [[-0.52, -0.2, 66, 11.5, 1.05], [0.6, -0.12, 60, 12, 2.05], [0.02, 0.16, 108, 13, -0.36]],
}

/** Por cima de cada tábua caem duas pedras, que a prendem no monte. */
function porTabuas(o: Obra, jeito: JeitoDoDesabamento): void {
  const { c, cena, monte } = o
  TABUAS[jeito]?.forEach(([fx, fy, inteira, largura, rumo], i) => {
    const x = fx * c.hw
    const y = fy * c.hh
    // No vão estreito a tábua é mais curta: a ponta dela não atravessa a parede.
    const comprimento = Math.min(inteira, (2 * (c.hw - Math.abs(x) - largura / 2)) / Math.abs(Math.cos(rumo)), (2 * (c.hh - Math.abs(y) - largura / 2)) / Math.abs(Math.sin(rumo)))
    if (comprimento < largura * 2) return
    porTabua(c, cena, x, y, comprimento, largura, rumo, 1 + i)
    for (const [k, onde] of [[0, -0.3], [1, 0.36]] as const) {
      const [px, py] = [x + Math.cos(rumo) * comprimento * onde, y + Math.sin(rumo) * comprimento * onde + 3]
      const raio = 8 + 5 * sorte(i, 70 + k)
      const numero = 7000 + i * 2 + k
      const bloco = jeito === 'blocos' && k === 0
      porPedra(o, { x: px, y: py, raio, alto: 0.95, desce: monte.desce(px, py), bloco, numero, contorno: bloco ? contornoDoBloco(px, py, raio, 1, numero) : contornoDaRocha(px, py, raio, numero) }, 1)
    }
  })
}

/** Quase preta na beira, clara na crista: é o que faz o monte subir. */
function tomDaAltura({ alto, desce }: Pedra, quartos: number): number {
  const k = Math.min(1, alto * 1.15)
  // A encosta do lado da luz escurece menos que a outra.
  const [dx, dy] = girado(quartos, desce)
  const naBeira = 0.42 + 0.08 * passoSuave(-0.5, 0.5, dx * LUZ_X + dy * LUZ_Y)
  return naBeira + (1.12 - naBeira) * k * (2 - k)
}

function desabar(c: ContextoDoMovel, cena: Cena, jeito: JeitoDoDesabamento): void {
  cena.corDoPiso = [0x45, 0x43, 0x40]
  const daPeca = c.m.pedra
  const o: Obra = {
    c,
    cena,
    monte: jeito === 'corredor' ? monteDeCorredor(c) : monteSolto(c),
    quartos: quartosDoGiro(c.giro),
    pedra: jeito === 'neve' ? { ...daPeca, rgb: misturar(daPeca.rgb, FRIA, QUANTO_ESFRIA) } : daPeca,
  }
  porFundo(o)
  // Um monte não é um muro: na beira ele é baixo, e só o miolo tem a altura inteira.
  const beira = fatiaDoMonte(o, 0.94)
  // Cada uma é só a do alto dela (`solta`): a de baixo já cobre o caminho do chão até lá, e arrastar o monte inteiro pesa.
  cena.sombras.push(contato(beira), { forma: beira, z: ALTURA_DA_BEIRA * c.g, solta: true }, { forma: fatiaDoMonte(o, 0.55), z: ALTURA_DO_DESABAMENTO * c.g, solta: true })
  porPedrisco(o)
  const pedras = sortearPedras(o, jeito === 'blocos')
  for (const pedra of pedras) porPedra(o, pedra, tomDaAltura(pedra, o.quartos))
  if (jeito === 'neve') porManto(o, pedras)
  porTabuas(o, jeito)
  if (jeito === 'rocha' || jeito === 'corredor') porHera(o, -c.hw * 0.16, c.hh * 0.02)
}

export const montarPedraDesabada: MontarMovel = (c, cena) => desabar(c, cena, 'rocha')
export const montarPedraDesabadaDeCorredor: MontarMovel = (c, cena) => desabar(c, cena, 'corredor')
export const montarPedraDesabadaDeBlocos: MontarMovel = (c, cena) => desabar(c, cena, 'blocos')
export const montarPedraDesabadaComTabuas: MontarMovel = (c, cena) => desabar(c, cena, 'tabuas')
export const montarPedraDesabadaComNeve: MontarMovel = (c, cena) => desabar(c, cena, 'neve')
