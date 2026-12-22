/**
 * As VERSÕES do contraforte (22/12/2026, item 16, família Muro de castelo): a 1ª, a rampa simples, é o desenho de
 * `../contraforte.ts`. Cada uma tem a SILHUETA dela, porque a peça se repete ao longo do muro inteiro:
 *
 * - `cunha`: larga no muro e estreita na ponta, duas pedras grandes com três sulcos que correm juntos para fora.
 * - `canto`: a 45 graus, abraça a quina de fora do prédio (que entra pelo canto de cima à esquerda) e desce em três degraus.
 * - `meiaTorre`: a meia torre que sai do muro: o parapeito de pedras altas e baixas em volta do piso de fiadas em arco. Numa casa
 *   é uma guarita; esticada a três casas de largura, é a torre. A curva acompanha a pegada, e as pedras aumentam em número.
 * - `espinhos`: o topo em duas águas, com uma cinta de ferro e as pontas viradas para fora, contra quem escala.
 */
import { hash, type Rgb } from '../../../ruido'
import { caixa, dentroDe, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { contato, type Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { claridade, distanciaAoTraco, liso, luzNaCoisa, type Risco } from '../apoioDosLivrosEPapeis'
import { ESCURO_DA_PEDRA } from '../apoioDasReferencias'
import { bloco, porPedraTalhada, tomDoPlano, tonsDaRuina, TOM_DO_TAMPO } from '../apoioDaRuinaDePedra'
import { gastoDaPedra, sulco, vezes } from '../apoioDosArcosDePedra'
import { formaEmArco, texturaEmArco, type Volta } from '../apoioDasFiadasEmArco'
import { daFace, descida, envoltoria, FACE, porCorpo, sombraDaRampa, type CantoAlto } from '../apoioDoMuroDeCastelo'
import { MEIA_JUNTA, NA_DE_FORA, NA_PONTA, NO_MURO, rampa, tomDaRampa } from '../contraforte'
import { chapa } from '../pedraPartida'
import type { VersoesDesenhadas } from '.'

const PI = Math.PI

/** Uma pedra de cantos dados no objeto (px), posta no meio deles. */
function pedraNosCantos(cantos: readonly Ponto[]): { x: number; y: number; pontos: Ponto[] } {
  const [x, y] = [0, 1].map((i) => cantos.reduce((s, p) => s + p[i], 0) / cantos.length)
  return { x, y, pontos: cantos.map(([px, py]): Ponto => [px - x, py - y]) }
}

// ---------- em cunha, com três sulcos ----------

const CUNHA_NO_MURO = 0.43
const CUNHA_NA_PONTA = 0.2
/** Quanto o meio da ponta passa dos cantos dela (px): a cunha acaba em bico, não em corte. */
const BICO = 5
const ONDE_EMENDA = 0.38

const emCunha: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const [a0, a1] = [c.w * CUNHA_NO_MURO, c.w * CUNHA_NA_PONTA]
  const [y0, y1] = [-c.hh + MEIA_JUNTA, c.hh - FACE]
  const doLado = y1 - BICO
  const meia = (y: number): number => a0 + ((a1 - a0) * (y - y0)) / (doLado - y0)
  const cantos: CantoAlto[] = [...rampa(a0, a1, y0, doLado, c.g), [0, y1, NA_PONTA * c.g]]
  const emenda = y0 + (doLado - y0) * ONDE_EMENDA
  porCorpo(c, cena, { cantos, tons, sem: 61, naPonta: [0], nosLados: [emenda] })
  const tom = tomDaRampa(c.giro)
  // Os três sulcos se juntam com a cunha: é o que faz a pedra parecer inclinada.
  const linhas = [-0.52, 0, 0.52].map((f): Ponto[] => [[f * meia(y0 + 7), y0 + 7], [f * meia(doLado - 6), doLado - 6 + (f === 0 ? 3 : 0)]])
  const pedras: readonly (readonly [readonly Ponto[], number])[] = [
    [[[-meia(emenda), emenda + MEIA_JUNTA], [meia(emenda), emenda + MEIA_JUNTA], [a1, doLado], [0, y1], [-a1, doLado]], 0.78],
    [[[-a0, y0], [a0, y0], [meia(emenda), emenda - MEIA_JUNTA], [-meia(emenda), emenda - MEIA_JUNTA]], 0.24],
  ]
  pedras.forEach(([canto, t], i) => {
    const q = pedraNosCantos(canto)
    porPedraTalhada(c, cena, {
      ...q,
      ang: 0,
      tons,
      mat: c.m.pedra,
      sem: 62 + i * 5,
      luz: tom(t),
      chanfro: 2.2,
      canto: 1,
      roida: 0.4,
      lascas: i === 1 ? [{ x: -meia(emenda) + 1, y: emenda - q.y - 1, rumo: PI * 0.8, meia: 4.6, fundo: 3.4 }] : [],
      riscos: [sulco((px, py) => Math.min(...linhas.map((l) => distanciaAoTraco(px + q.x, py + q.y, l))), luz, tons, 1.35, 0.8), descida(c.giro, q.y, y0, y1)],
      projeta: NA_DE_FORA,
    })
  })
}

// ---------- de canto, em degraus ----------

/** Onde fica a quina do prédio, a partir do canto de cima à esquerda da pegada, em fração dela. */
const QUINA = 0.38
/** Onde cada degrau começa e acaba, em fração do que sai da quina, e o tom do topo dele: o de cima já tem os dois braços. */
const DEGRAUS = [{ de: 0, ate: 0.2, tom: 0.5 }, { de: 0.2, ate: 0.6, tom: 0.32 }, { de: 0.6, ate: 1, tom: 0.16 }] as const
/** A altura de cada degrau (casas) e quanto da face de um aparece no de baixo (px). */
const ALTURAS = [0.8, 0.5, 0.26] as const
const FACE_DO_DEGRAU = 1.9

const deCanto: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const lado = Math.min(c.w, c.h)
  const quina: Ponto = [-c.hw + lado * QUINA, -c.hh + lado * QUINA]
  const k = Math.SQRT1_2
  /** Do referencial da diagonal (ao longo dela, e de través) para o objeto. */
  const noObjetoDaqui = ([ao, de]: Ponto): Ponto => [quina[0] + (ao - de) * k, quina[1] + (ao + de) * k]
  // Os braços encostam nas duas paredes: é a largura que cabe entre a quina e a beira da pegada.
  const meia = lado * QUINA * k - 0.6
  const comprido = (lado * (1 - QUINA) - FACE) / k - meia
  const doPredio = caixa(-c.w * 2, -c.h * 2, quina[0], quina[1])
  const corte = (f: Forma): Forma => menos(f, doPredio)
  const [fx, fy] = daFace(c.giro)
  const quadro = (de: number, ate: number): Ponto[] => ([[de, -meia], [ate, -meia], [ate, meia], [de, meia]] as const).map(noObjetoDaqui)
  const inteiro = quadro(-meia, comprido)
  const pe = corte(chapa(envoltoria([...inteiro, ...inteiro.map(([x, y]): Ponto => [x + fx, y + fy])]), 0.8, 0, 71))
  const altos = DEGRAUS.flatMap((d, i) => quadro(i === 0 ? -meia : d.de * comprido, d.ate * comprido).map(([x, y]): CantoAlto => [x, y, ALTURAS[i] * c.g]))
  cena.sombras.push(contato(pe, 0.34), sombraDaRampa(c, altos, 0.3, 2, corte))
  // Das duas faces que aparecem, a que olha para o lado da luz é um tom mais clara.
  const meioDaFace = noObjetoDaqui([comprido, 0])
  const luz = luzNaCoisa(c.giro, 0)
  const daLuz = Math.sign((luz[1] - luz[0]) * k) || 1
  // O espelho dos degraus é escuro de costas para a luz e um tom de pedra de frente para ela.
  const corDoEspelho = luz[0] + luz[1] < 0 ? vezes(tons[0], 0.78) : vezes(tons[1], 0.88)
  cena.partes.push(
    c.peca(pe, liso(vezes(tons[0], 0.8)), {
      bisel: 0.6,
      contorno: 0.14,
      semente: 71,
      textura: (_u, _v, x, y, _p, s) => {
        const [ao, de] = [(x - meioDaFace[0]) * k + (y - meioDaFace[1]) * k, (y - meioDaFace[1]) * k - (x - meioDaFace[0]) * k]
        if (de * daLuz > ao + meia) s[3] += 0.24
      },
    }),
  )
  ;[2, 1, 0].forEach((i) => {
    const d = DEGRAUS[i]
    const [de, ate] = [d.de * comprido, d.ate * comprido]
    // A face do degrau, um dedo para fora dele: é a quina escura que o separa do de baixo.
    if (i < 2) {
      const sai = FACE_DO_DEGRAU * k
      const corpo = quadro(de, ate)
      cena.partes.push(c.peca(corte(chapa(envoltoria([...corpo, ...corpo.map(([x, y]): Ponto => [x + sai, y + sai])]), 0.4, 0, 72 + i)), liso(corDoEspelho), { bisel: 0.4, contorno: 0.1, semente: 72 + i, projeta: { dist: 2.4, forca: 0.36, suave: 0.9 } }))
    }
    // O degrau do meio é uma pedra só; os outros, duas: a junta de um nunca segue a do outro.
    const partes: readonly (readonly [number, number])[] = i === 1 ? [[-meia, meia]] : [[-meia, i === 0 ? -1.5 : 2.4], [i === 0 ? -1.5 : 2.4, meia]]
    partes.forEach(([lado0, lado1], j) => {
      const atras = (y: number): number => (i === 0 ? -Math.abs(y) : de)
      const [a, b] = [lado0 + (lado0 === -meia ? 0 : MEIA_JUNTA), lado1 - (lado1 === meia ? 0 : MEIA_JUNTA)]
      const cantos: Ponto[] = [[atras(a), a], [ate, a], [ate, b], [atras(b), b]]
      // A pedra que passa pela quina do prédio tem cinco lados: o bico de trás entra nela.
      if (i === 0 && a < 0 && b > 0) cantos.push([0, 0])
      const q = pedraNosCantos(cantos)
      const [x, y] = noObjetoDaqui([q.x, q.y])
      const sem = 74 + i * 7 + j
      const [ma, mb] = [(ate - de) / 2, (b - a) / 2]
      const gasto = gastoDaPedra(ma, mb, sem, luzNaCoisa(c.giro, PI / 4), tons, 0.4)
      const daPonta = i === 2 && j === 1
      porPedraTalhada(c, cena, {
        x,
        y,
        ang: PI / 4,
        pontos: envoltoria(q.pontos),
        tons,
        mat: c.m.pedra,
        sem,
        tom: 0.95 + 0.1 * hash(i, j, 4823),
        luz: d.tom,
        chanfro: 1.2,
        canto: 0.8,
        roida: 0.35,
        lascas: daPonta ? [{ x: ate - q.x, y: b - q.y, rumo: PI / 4, meia: 5.4, fundo: 4.2 }] : gasto.lascas,
        riscos: gasto.riscos,
      }, corte)
    })
  })
}

// ---------- a meia torre redonda ----------

/** A grossura do parapeito, o comprimento de uma pedra dele e a de uma fiada do piso (px). */
const PARAPEITO = 9.4
const PEDRA_DO_PARAPEITO = 15
const FIADA_DO_PISO = 10.5
const PEDRA_DO_PISO = 17
/** Quanto a pedra alta do parapeito (a ameia) é mais alta que a baixa: a face dela (px) e a sombra. */
const FACE_DA_AMEIA = 2.4

/** A beira de fora da meia torre: desce do muro, dá a volta e sobe. `r` maior que a pegada = só um pedaço do círculo. */
interface Beira {
  readonly r: number
  /** O meio do círculo (px) e o quanto a beira desce reta antes de virar. */
  readonly yc: number
  readonly reto: number
  /** O ângulo em que ela encontra o muro. */
  readonly comeca: number
  readonly total: number
}

function beiraDaTorre(meia: number, fundo: number, y0: number): Beira {
  if (fundo >= meia) return { r: meia, yc: y0 + fundo - meia, reto: fundo - meia, comeca: 0, total: 2 * (fundo - meia) + PI * meia }
  const r = (meia * meia + fundo * fundo) / (2 * fundo)
  const yc = y0 + fundo - r
  const comeca = Math.asin((y0 - yc) / r)
  return { r, yc, reto: 0, comeca, total: r * (PI - 2 * comeca) }
}

/** O ponto `p` px ao longo da beira, `entra` px para dentro dela, e o rumo de quem anda por ali. */
function naBeira(b: Beira, p: number, entra: number): { ponto: Ponto; rumo: number } {
  const r = b.r - entra
  // Sem trecho reto, o arredondamento da conta jogava o último ponto nele, e o pé da torre larga subia muro adentro.
  if (b.reto > 0 && p < b.reto) return { ponto: [-r, b.yc - b.reto + p], rumo: PI / 2 }
  if (b.reto > 0 && p > b.total - b.reto) return { ponto: [r, b.yc - (p - (b.total - b.reto))], rumo: -PI / 2 }
  const a = PI - b.comeca - (p - b.reto) / b.r
  return { ponto: [Math.cos(a) * r, b.yc + Math.sin(a) * r], rumo: a - PI / 2 }
}

const meiaTorre: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const y0 = -c.hh
  const beira = beiraDaTorre(c.hw - FACE, c.h - FACE, y0)
  // Número ímpar: as duas pontas, no muro, são pedras altas.
  const quantas = Math.max(5, Math.round((beira.total / PEDRA_DO_PARAPEITO - 1) / 2) * 2 + 1)
  const passo = beira.total / quantas
  const contorno = Array.from({ length: 27 }, (_, i) => naBeira(beira, (beira.total * i) / 26, 0).ponto)
  const [fx, fy] = daFace(c.giro)
  const pe = chapa(envoltoria([...contorno, ...contorno.map(([x, y]): Ponto => [x + fx, y + fy])]), 0.6, 0, 81)
  cena.sombras.push(contato(pe, 0.34), sombraDaRampa(c, contorno.map(([x, y]): CantoAlto => [x, y, NO_MURO * c.g]), 0.32))
  const juntasDaFace = Array.from({ length: quantas - 1 }, (_, i) => naBeira(beira, passo * (i + 1), 0).ponto)
  const deLado = Math.abs(fx) > Math.abs(fy)
  cena.partes.push(
    c.peca(pe, liso(vezes(tons[0], 0.84)), {
      bisel: 0.6,
      contorno: 0.14,
      semente: 81,
      textura: (_u, _v, x, y, _p, s) => {
        let perto = Infinity
        for (const j of juntasDaFace) perto = Math.min(perto, Math.abs(deLado ? y - j[1] : x - j[0]))
        s[3] -= perto < 0.6 ? 0.3 : 0
      },
    }),
  )
  // O piso: as fiadas em arco, com o meio no meio do círculo, afundado atrás do parapeito. Na torre pequena as pedras são
  // menores: com as da grande ela tinha três lajes tortas no lugar de um piso.
  const piso: Volta = { x0: 0, y0, a: 0, s: beira.yc - y0, kx: 1, feitio: 'meia' }
  const raio = beira.r - PARAPEITO + 2
  const largo = Math.min(raio, c.h - FACE - PARAPEITO)
  const miuda = Math.min(1, 0.52 + largo / 90)
  const fiada = FIADA_DO_PISO * miuda
  const filas = Math.max(1, Math.round((largo - 3) / fiada))
  const fiadas = Array.from({ length: filas + 1 }, (_, i) => raio - (filas - i) * fiada)
    .filter((r) => r > 4)
    .map((ate) => ({ ate, tom: -0.02, degrau: false, pedra: PEDRA_DO_PISO * miuda }))
  cena.partes.push(c.peca(formaEmArco(piso, raio), c.m.pedra, { tabua: 0, bisel: 0, contorno: 0, semente: 82, textura: texturaEmArco(c, { volta: piso, fiadas, tons, sem: 83, sobPatamar: false }) }))
  // O parapeito: as pedras baixas primeiro, as altas por cima delas, com a face e a sombra no piso.
  const dentroDaPegada = (f: Forma): Forma => ({ b: [f.b[0], Math.max(f.b[1], y0), f.b[2], f.b[3]], d: (x, y) => Math.max(f.d(x, y), y0 - y) })
  const ordem = Array.from({ length: quantas }, (_, i) => i).sort((p, q) => (q % 2) - (p % 2))
  for (const i of ordem) {
    const alta = i % 2 === 0
    const [de, ate] = [passo * i + MEIA_JUNTA, passo * (i + 1) - MEIA_JUNTA]
    const [fora, dentro] = alta ? [-0.4, PARAPEITO + 0.8] : [0.5, PARAPEITO - 0.6]
    const { rumo } = naBeira(beira, (de + ate) / 2, 0)
    const cantos = [naBeira(beira, de, fora), naBeira(beira, (de + ate) / 2, fora), naBeira(beira, ate, fora), naBeira(beira, ate, dentro), naBeira(beira, de, dentro)].map((q) => q.ponto)
    if (alta) {
      const [ax, ay] = daFace(c.giro, FACE_DA_AMEIA)
      const face = dentroDaPegada(chapa(envoltoria([...cantos, ...cantos.map(([x, y]): Ponto => [x + ax, y + ay])]), 0.5, 0, 90 + i))
      cena.partes.push(c.peca(face, liso(vezes(tons[0], 0.8)), { bisel: 0.4, contorno: 0.12, semente: 90 + i, projeta: { dist: 5, forca: 0.44, suave: 1.5 } }))
    }
    const { x, y, pontos } = pedraNosCantos(cantos)
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const sem = 110 + i * 3
    const gasto = gastoDaPedra(passo / 2, PARAPEITO / 2, sem, luzNaCoisa(c.giro, rumo), tons, 0.45)
    porPedraTalhada(
      c,
      cena,
      { x, y, ang: rumo, pontos: pontos.map(([px, py]): Ponto => [px * co + py * si, py * co - px * si]), tons, mat: c.m.pedra, sem, tom: 0.95 + 0.1 * hash(i, 5, 4831), luz: alta ? 0.34 : -0.2, chanfro: alta ? 1.7 : 1.3, canto: 0.9, roida: 0.35, lascas: gasto.lascas, projeta: alta ? undefined : { dist: 2.4, forca: 0.4, suave: 1.3 } },
      dentroDaPegada,
    )
  }
}

// ---------- com espinhos de ferro ----------

const FERRO: Rgb = [0x66, 0x6c, 0x72]
/** Até onde vai o bloco, em fração do fundo: o resto é dos espinhos. */
const FIM_DO_BLOCO = 0.78
/** Quanto cada água do topo desce por px, para a luz, e a largura do fio claro da cumeeira (px). */
const AGUA = 0.7
const FIO_DA_CUMEEIRA = 1.8
/** Onde caem as juntas, em fração do fundo: as mesmas nas duas águas, porque a fiada dobra na cumeeira. */
const JUNTAS = [0, 0.34, 0.68, 1] as const
const ESPINHO = 13.5

/** Um espinho de ferro: a pirâmide comprida vista do alto, uma face na luz e a outra na sombra, e a sombra dele solta no chão. */
function porEspinho(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number, l: number, m: number, sem: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (ao: number, de: number): Ponto => [x + ao * co - de * si, y + ao * si + de * co]
  const luz = luzNaCoisa(c.giro, ang)
  const inteiro = poligono([em(0, -m), em(l, 0), em(0, m)])
  cena.sombras.push({ forma: inteiro, z: 16, solta: true, forca: 0.34, suave: 1 })
  for (const lado of [-1, 1]) {
    // A face que olha para `lado` cai para lá: a luz diz qual das duas acende.
    const tom = 1 + claridade(luz, 0, -lado * 0.9) * 1.5
    cena.partes.push(c.peca(poligono([em(0, lado * m), em(l, 0), em(0, 0)]), liso(vezes(FERRO, tom)), { bisel: 0, contorno: 0.1, semente: sem + lado, projeta: lado === 1 ? { dist: 2, forca: 0.3, suave: 0.8 } : undefined }))
  }
}

const comEspinhos: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const luz = luzNaCoisa(c.giro, 0)
  const a = c.w * 0.39
  const y0 = -c.hh
  const y1 = y0 + c.h * FIM_DO_BLOCO - FACE
  const linha = (f: number): number => y0 + (y1 - y0) * f
  porCorpo(c, cena, { cantos: rampa(a, a, y0, y1, c.g), tons, sem: 131, naPonta: [0], nosLados: JUNTAS.slice(1, -1).map(linha) })
  // As duas águas: cada uma é um plano, e o tom dela é o que a luz da tela dá. A quina entre elas é um fio claro.
  for (const lado of [-1, 1]) {
    const daAgua = tomDoPlano(luz, -lado * AGUA, 0) - TOM_DO_TAMPO
    for (let i = JUNTAS.length - 2; i >= 0; i -= 1) {
      const [ya, yb] = [linha(JUNTAS[i]) + MEIA_JUNTA, linha(JUNTAS[i + 1]) - MEIA_JUNTA]
      const [ma, mb] = [(a - 0.3) / 2, (yb - ya) / 2]
      const [x, y] = [lado * (ma + 0.3), (ya + yb) / 2]
      const sem = 140 + i * 5 + lado
      const gasto = gastoDaPedra(ma, mb, sem, luz, tons, 0.4)
      const cumeeira: Risco = (px, _py, s) => {
        const perto = (px + x) * lado
        if (perto < FIO_DA_CUMEEIRA) s[3] += 0.2 * (1 - perto / FIO_DA_CUMEEIRA)
      }
      porPedraTalhada(c, cena, { x, y, ang: 0, pontos: bloco(ma, mb, sem, 0.25), tons, mat: c.m.pedra, sem, tom: 0.98 + 0.04 * hash(i, lado, 4843), luz: daAgua + 0.12, chanfro: 1.1, canto: 0.7, roida: 0.3, lascas: gasto.lascas, riscos: [...gasto.riscos, cumeeira, descida(c.giro, y, y0, y1)] })
    }
  }
  // A cinta de ferro e os espinhos que saem dela.
  const naCinta = y1 - 5.2
  const quantos = Math.max(3, Math.round((2 * a) / 9.6))
  for (let i = 0; i < quantos; i += 1) {
    const f = (i + 0.5) / quantos - 0.5
    porEspinho(c, cena, f * 2 * a * 0.94, y1 + 0.6, PI / 2 - f * 0.5, ESPINHO * (0.92 + 0.16 * hash(i, 3, 4841)), 2.5, 170 + i * 3)
  }
  cena.partes.push(c.peca(dentroDe(caixa(-a - 0.9, naCinta - 2.5, a + 0.9, naCinta + 2.5, 0.7), caixa(-c.hw, -c.hh, c.hw, c.hh)), liso(FERRO), { bisel: 0.9, contorno: 0.18, tom: 0.94, metal: 0.14, semente: 168, projeta: { dist: 1.8, forca: 0.4, suave: 0.8 } }))
  for (let i = 0; i < quantos; i += 1) {
    const x = ((i + 0.5) / quantos - 0.5) * 2 * a * 0.94
    cena.partes.push(c.peca(elipse(x, naCinta, 1.35, 1.35), liso(FERRO), { bisel: 1.1, contorno: 0.24, tom: 1.34, metal: 0.16, semente: 180 + i, projeta: { dist: 0.7, forca: 0.36, suave: 0.5 } }))
  }
}

export const versoesDoContraforte: VersoesDesenhadas = { cunha: emCunha, canto: deCanto, meiaTorre, espinhos: comEspinhos }
