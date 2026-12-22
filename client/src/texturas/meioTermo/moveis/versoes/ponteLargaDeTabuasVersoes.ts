/**
 * As VERSÕES da ponte larga de pranchas (22/12/2026, item 16 do goal): a 1ª, com as vigas dos lados, é o desenho de
 * `../ponteLargaDeTabuas.ts`.
 *
 * - DUAS FILEIRAS: duas fileiras de prancha curta, uma de cada lado de uma viga chata no meio, presa com chapa de ferro;
 *   sem viga nas beiras, onde as pontas claras ficam à mostra.
 * - ARREBENTADA: as pranchas cruzadas, os vãos com as longarinas à mostra, a viga partida e três pranchas na margem.
 * - TREVINHO: falta uma prancha e o trevo tomou as frestas.
 * - NEVE: a neve no tabuado inteiro, menos nas duas trilhas das rodas.
 */
import { hash, misturar, passoSuave, type Rgb } from '../../../ruido'
import { caixa, type Forma, type Ponto } from '../formas'
import { contato, ruido } from '../motor'
import type { MontarMovel } from '../contexto'
import { liso } from '../apoioDosLivrosEPapeis'
import { emGrade, porNeve } from '../apoioDoCais'
import { mancha } from '../apoioDosCaixotes'
import { ESCURO_DO_FRIO } from '../caixoteNevado'
import type { TonsDaPedra } from '../pedraPartida'
import { ALFA_DO_VAO, cordaoDeNeve, mosaico, pintarPedras, porPilarete, porPrancha, vezes, type Pedra } from '../apoioDasPontes'
import {
  abrirObra,
  corDaPrancha,
  fileira,
  lugaresDosPilaretes,
  porLongarinas,
  porVao,
  porViga,
  porVigasEPilaretes,
  pregar,
  type ObraDeTabuas,
  type PranchaDaFileira,
} from '../ponteLargaDeTabuas'
import type { VersoesDesenhadas } from '.'

// ---------- duas fileiras ----------

const FERRO: Rgb = [0x5c, 0x5f, 0x62]
/** A chapa que prende a viga do meio: de quanto em quanto (px) e os meios lados dela. */
const VAO_DAS_CHAPAS = 96
const CHAPA: Ponto = [4.4, 14.5]

function porChapa(o: ObraDeTabuas, a: number, sem: number): void {
  const [ma, mb] = [CHAPA[0] * o.k, CHAPA[1] * o.k]
  o.P.por(caixa(a - ma, -mb, a + ma, mb, 1), liso(FERRO), { bisel: 1.1, contorno: 0.24, projeta: { dist: 1.2, forca: 0.4, suave: 0.8 } }, (x, y, s) => {
    s[3] += ruido(x * 0.4 + sem, y * 0.22) * 0.26
    for (const lado of [-1, 1]) {
      const r = Math.hypot(x - a, y - lado * mb * 0.72)
      if (r < 2.6) s[3] += r < 1.5 ? 0.3 : -0.24
    }
  })
}

const duasFileiras: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 41)
  const { P, k, mad, sem } = o
  porVao(o, -P.ida, P.ida)
  const meio = (P.meia - 2) / 2
  for (const lado of [-1, 1] as const) {
    const dela = { ...o, sem: sem + (lado + 1) * 60 }
    for (const p of fileira(-P.ida, P.ida, lado * meio, meio - 1, dela.sem, 0.03)) pregar(dela, p, Infinity)
  }
  const n = Math.max(1, Math.round((P.ida * 2) / VAO_DAS_CHAPAS))
  const passo = (P.ida * 2) / n
  // A viga é de dois paus, emendados debaixo de uma chapa.
  const emenda = -P.ida + passo * Math.max(1, Math.round(n / 2))
  const cor = misturar(mad.gasta, mad.velha, 0.25)
  porViga(o, { a0: -P.ida + 1, a1: emenda, b: 0, meia: 10.5 * k, cor, sem: sem + 300, degrau: 6 })
  if (emenda < P.ida - 8) porViga(o, { a0: emenda + 0.8, a1: P.ida - 1, b: 0.6, meia: 10.5 * k, cor: vezes(cor, 0.93), sem: sem + 301, degrau: 6 })
  for (let i = 0; i <= n; i += 1) porChapa(o, Math.min(P.ida - 9, Math.max(-P.ida + 9, -P.ida + i * passo)), sem + i)
}

// ---------- arrebentada ----------

/** Até onde o tabuado ainda está de pé (fração da ida inteira): dali para a frente são as pranchas que caíram na margem. */
const DE_PE_ATE = 0.7
/** O que houve com cada prancha, na ordem da fileira: sumiu (`null`), ou quanto virou (rad) e andou (px, ao comprido e de través). */
type Estrago = readonly [number, number, number] | null
const ESTRAGOS: readonly Estrago[] = [[0, 0, 0], [0.02, 0, 0], [-0.13, 1, 5], null, [0.1, 1, -4], [0, 0, 0], [0.36, 3, 6], null, [-0.3, -4, -3], null]
/** Quanto uma prancha virada de `ang` ocupa para cada lado, ao comprido da ponte e de través: nada passa da pegada. */
const alcance = (ang: number, meio: number, meia: number): Ponto => [Math.abs(Math.cos(ang)) * meio + Math.abs(Math.sin(ang)) * meia, Math.abs(Math.sin(ang)) * meio + Math.abs(Math.cos(ang)) * meia]

/** As que caíram na margem: onde (frações da meia ida e da meia largura), o rumo e o meio comprimento (casas). */
const CAIDAS: readonly (readonly [number, number, number, number])[] = [[0.72, -0.42, 0.5, 0.92], [0.76, 0.34, -0.62, 0.86], [0.62, 0.62, 0.2, 0.62]]

const arrebentada: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 59)
  const { P, k, mad, sem, viga } = o
  const ate = -P.ida + P.ida * 2 * DE_PE_ATE
  P.por(caixa(-P.ida + 3, -P.meia + 12 * k, ate - 14, P.meia - 12 * k), liso([0x26, 0x23, 0x21]), { bisel: 0, contorno: 0, alfa: ALFA_DO_VAO, suave: 5 })
  // As longarinas: uma inteira até a outra margem, uma partida no vão e uma que perdeu a ponta.
  const cor = misturar(mad.funda, mad.gasta, 0.35)
  porViga(o, { a0: -P.ida + 2, a1: P.ida - 6, b: -40 * k, meia: 7.5 * k, cor, sem: sem + 401 })
  porViga(o, { a0: -P.ida + 2, a1: ate - 34 * k, b: 4 * k, meia: 7.5 * k, cor, sem: sem + 402, pontas: ['serrada', 'lascada'] })
  porViga(o, { a0: -P.ida + 2, a1: ate + 10 * k, b: 44 * k, meia: 7.5 * k, cor, sem: sem + 403, pontas: ['serrada', 'lascada'] })
  const inteiras = fileira(-P.ida, ate, 0, P.meia - 3, sem)
  const depois: [PranchaDaFileira, Estrago][] = inteiras.map((p) => [p, ESTRAGOS[(p.i + c.variante) % ESTRAGOS.length]])
  // As que se soltaram vão por cima das que ficaram.
  depois.sort((x, y) => Math.abs(x[1]?.[0] ?? 0) - Math.abs(y[1]?.[0] ?? 0))
  for (const [p, estrago] of depois) {
    if (estrago === null) continue
    const [vira, da, db] = estrago
    const solta = Math.abs(vira) > 0.05
    const torta = p.torta + vira
    const meio = p.meio * (solta ? 0.9 : 1)
    // A que virou na ponta da ponte é puxada para dentro.
    const a = solta ? Math.max(p.a + da * k, -P.ida + 1 + alcance(torta, p.meia, meio)[0]) : p.a
    const forma = pregar(o, { ...p, torta, a, b: p.b + db * k, meio }, Infinity, { pontas: [hash(p.i, sem, 5401) < 0.4 ? 'lascada' : 'gasta', hash(p.i, sem, 5402) < 0.55 ? 'lascada' : 'serrada'], degrau: solta ? 6 : undefined })
    P.sombra({ forma, z: c.g * 0.4, solta: true, forca: 0.36 })
  }
  // A viga de cima ficou até a metade; a de baixo partiu, e o pedaço dela pende para a água.
  const daViga = misturar(mad.gasta, mad.funda, 0.18)
  const meia = 11.2 * k
  const cima = porViga(o, { a0: -P.ida + 1, a1: P.ida * 0.16, b: -viga, meia, cor: daViga, sem: sem + 410, pontas: ['serrada', 'lascada'], degrau: 13 })
  const baixo = porViga(o, { a0: -P.ida + 1, a1: -P.ida * 0.42, b: viga, meia, cor: daViga, sem: sem + 411, pontas: ['serrada', 'lascada'], degrau: 13 })
  const pende = porViga(o, { a0: -P.ida * 0.33, a1: P.ida * 0.3, b: viga - 1 * k, meia, cor: vezes(daViga, 0.95), sem: sem + 412, pontas: ['lascada', 'gasta'], ang: 0.09, degrau: 9 })
  for (const forma of [cima, baixo, pende]) P.sombra({ forma, z: c.g * 0.5, solta: true, forca: 0.36 })
  const [primeiro] = lugaresDosPilaretes(o)
  for (const lado of [-1, 1] as const) porPilarete(P, { a: primeiro, b: lado * viga, meio: 14 * k, cor: vezes(mad.gasta, 0.92), sem: sem + 340 + lado, alto: 20, ang: lado * 0.06 })
  CAIDAS.forEach(([ao, atraves, ang, casas], i) => {
    const meio = Math.min(casas * c.g * k, P.ida * 0.36)
    const larga = (11 + 3 * hash(i, sem, 5403)) * k
    const [aoComprido, deTraves] = alcance(ang, meio, larga)
    const a = Math.min(ao * P.ida, P.ida - 1 - aoComprido)
    const b = Math.sign(atraves) * Math.min(Math.abs(atraves) * P.meia, P.meia - 1 - deTraves)
    const forma = porPrancha(P, { a, b, ang, meio, meia: larga, cor: corDaPrancha(mad, i * 2 + 1, sem), sem: sem + 420 + i, pontas: ['gasta', 'lascada'], pregos: [[-meio * 0.6, 3], [-meio * 0.6 + 2, -4]], projeta: { dist: 2.4, forca: 0.42, suave: 1.2 } })
    P.sombra(contato(forma))
    P.sombra({ forma, z: 6, forca: 0.32 })
  })
}

// ---------- trevinho ----------

/** Os três verdes do trevo, apagados. */
const VERDES: TonsDaPedra = [[0x43, 0x53, 0x2f], [0x68, 0x7c, 0x45], [0x95, 0xa6, 0x66]]
/** De quanto em quanto nasce um trevo (px): mais juntos que isto, as folhas fundiam e o punhado lia como cacho de uva. */
const ENTRE_TREVOS = 7.2

/** Um trevo: três folhas em volta do pé, a que está do lado da luz mais clara. */
function trevo(luz: Ponto, a: number, b: number, r: number, sem: number): Pedra[] {
  const vira = hash(1, sem, 5411) * Math.PI * 2
  const claro = (hash(2, sem, 5411) - 0.5) * 1.1
  return [0, 1, 2].map((k): Pedra => {
    const rumo = vira + (k * Math.PI * 2) / 3
    const [x, y] = [a + Math.cos(rumo) * r * 1.02, b + Math.sin(rumo) * r * 1.02]
    const paraALuz = Math.cos(rumo) * luz[0] + Math.sin(rumo) * luz[1]
    return { pontos: Array.from({ length: 7 }, (_, i): Ponto => [x + Math.cos((i / 7) * Math.PI * 2) * r, y + Math.sin((i / 7) * Math.PI * 2) * r]), canto: 0, tom: claro + 0.75 * paraALuz }
  })
}

/** Uma fileira de trevos ao longo de um risco (a fresta, o pé da viga): `onde` dá o ponto a `t` px do começo. Fora da ponte não nasce. */
function porTrevos(o: ObraDeTabuas, comprida: number, onde: (t: number) => Ponto, sem: number): void {
  const n = Math.max(1, Math.round(comprida / ENTRE_TREVOS))
  const folhas = Array.from({ length: n }, (_, i): Pedra[] => {
    const [a, b] = onde((i + 0.5) * ENTRE_TREVOS + (hash(i, sem, 5412) - 0.5) * 2)
    if (Math.abs(a) > o.P.ida - 10 || Math.abs(b) > o.P.meia - 8) return []
    const r = (2 + 0.9 * hash(i, sem, 5413)) * (i === 0 || i === n - 1 ? 0.8 : 1)
    const solto = hash(i, sem, 5414) < 0.28 ? trevo(o.P.luz, a + (hash(i, sem, 5415) < 0.5 ? -6 : 6), b + 3.4, r * 0.76, sem + i * 5 + 2) : []
    return [...trevo(o.P.luz, a + (hash(i, sem, 5416) - 0.5) * 3.4, b + (hash(i, sem, 5417) - 0.5) * 2, r, sem + i * 5), ...solto]
  }).flat()
  if (folhas.length === 0) return
  const m = mosaico(folhas, o.P.luz, { meiaJunta: 0.28, passo: 0.6, torto: 0.4, sem })
  o.P.por(m.forma, liso(VERDES[1]), { bisel: 0, contorno: 0, projeta: { dist: 1.4, forca: 0.4, suave: 0.8 } }, pintarPedras(m, { tons: VERDES, tom: 0, chanfro: 0.7, relevo: 0.25, junta: VERDES[0], sem }))
}

const trevinho: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 77)
  const { P, k, sem, mad } = o
  porVao(o, -P.ida, P.ida)
  const pranchas = fileira(-P.ida, P.ida, 0, P.meia - 2, sem)
  const falta = Math.min(pranchas.length - 2, Math.round(pranchas.length * 0.6))
  const vao = pranchas[falta]
  porLongarinas(o, Math.max(-P.ida, vao.a - 60), Math.min(P.ida, vao.a + 60))
  // O limo do tempo: a madeira daqui puxa um nada para o verde.
  const limo: Rgb = [0x7a, 0x7c, 0x5c]
  for (const p of pranchas) if (p !== vao) pregar(o, p, o.dentro, { cor: misturar(corDaPrancha(mad, p.i, sem), limo, 0.2) })
  pranchas.slice(1).forEach((p, i) => {
    const antes = pranchas[i]
    if (p === vao || antes === vao) return
    const quantos = hash(i, sem, 5421) < 0.3 ? 0 : hash(i, sem, 5422) < 0.35 ? 2 : 1
    for (let j = 0; j < quantos; j += 1) {
      const comprida = 12 + 26 * hash(i * 3 + j, sem, 5424)
      const b0 = (hash(i * 3 + j, sem, 5423) * 2 - 1) * (o.dentro - 8 * k - comprida / 2) - comprida / 2
      porTrevos(o, comprida, (t) => [(antes.a + antes.meia + p.a - p.meia) / 2 - ((antes.torta + p.torta) / 2) * (b0 + t), b0 + t], sem + 500 + i * 9 + j)
    }
  })
  // No vão da que falta ele brota nas duas beiras.
  porTrevos(o, 34 * k, (t) => [vao.a - vao.meia, -46 * k + t], sem + 600)
  porTrevos(o, 40 * k, (t) => [vao.a + vao.meia, 4 * k + t], sem + 601)
  porVigasEPilaretes(o)
  // E no pé das vigas, onde a terra junta.
  for (const lado of [-1, 1] as const) {
    for (let i = 0; i < 3; i += 1) {
      const a0 = (hash(i, sem + lado, 5426) * 1.6 - 0.85) * P.ida
      porTrevos(o, 14 + 20 * hash(i, sem + lado, 5427), (t) => [a0 + t, lado * (o.dentro - 1.5 * k)], sem + 610 + i * 5 + lado)
    }
  }
}

// ---------- com neve ----------

/**
 * A neve do meio, por cima das frestas: em cada uma ela caiu um pouco, e a beira do monte entra ali; numa ou noutra caiu
 * toda. Sem os entalhes o cordão lia como linguiça; com uma ilha de neve por prancha, como fileira de dentes.
 */
function entalhadaNasFrestas(f: Forma, frestas: readonly number[], sem: number): Forma {
  const fundo = frestas.map((_, j) => (hash(j, sem, 5434) < 0.12 ? 40 : 1.6 + 3.4 * hash(j, sem, 5435)))
  return {
    b: f.b,
    d(a, b) {
      let perto = 0
      for (let j = 1; j < frestas.length; j += 1) if (Math.abs(a - frestas[j]) < Math.abs(a - frestas[perto])) perto = j
      return f.d(a, b) + fundo[perto] * (1 - passoSuave(0.3, 3.8, Math.abs(a - frestas[perto])))
    },
  }
}

const comNeve: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 23)
  cena.corDoPiso = ESCURO_DO_FRIO
  const { P, k, sem, viga, dentro } = o
  const neve = (de: number, ate: number, eixo: number, meia: number, s: number): void => porNeve(c, cena, P.virada(cordaoDeNeve(de, ate, () => eixo, meia, s)), s, 2.4)
  porVao(o, -P.ida, P.ida)
  const pranchas = fileira(-P.ida, P.ida, 0, P.meia - 2, sem)
  for (const p of pranchas) pregar(o, p, dentro)
  // O monte do meio, entre as duas trilhas das rodas, em três pedaços: entre um e outro o vento varreu uma prancha.
  const frestas = pranchas.slice(1).map((p, i) => (pranchas[i].a + pranchas[i].meia + p.a - p.meia) / 2)
  const varrida = (onde: number): PranchaDaFileira => pranchas.reduce((melhor, p) => (Math.abs(p.a - onde) < Math.abs(melhor.a - onde) ? p : melhor))
  const [v1, v2] = [varrida(-P.ida * 0.42), varrida(P.ida * 0.28)]
  const pedacos: readonly (readonly [number, number, number, number])[] = [[-P.ida + 5, v1.a - v1.meia * 0.7, 1, 13.5], [v1.a + v1.meia * 0.5, v2.a - v2.meia * 0.9, -1.5, 16], [v2.a + v2.meia * 0.6, P.ida - 7, 1.5, 14.5]]
  pedacos.forEach(([de, ate, eixo, meia], i) => {
    const s = sem + 500 + i
    if (ate - de > 14) porNeve(c, cena, P.virada(entalhadaNasFrestas(cordaoDeNeve(de, ate, () => eixo * k, meia * k, s), frestas, s)), s, 2.4)
  })
  // E a neve encostada no pé das vigas.
  for (const lado of [-1, 1] as const) {
    const encontro = -lado * P.ida * 0.2
    neve(-P.ida + 3, encontro + 24, lado * (dentro + 3), 16 * k, sem + 504 + lado)
    neve(encontro - 20, P.ida - 4, lado * (dentro + 3), 15 * k, sem + 508 + lado)
  }
  porVigasEPilaretes(o)
  const onde = lugaresDosPilaretes(o)
  // O vento veio do lado da luz: em cima da viga e do pilarete a neve encosta para lá, e do outro lado a madeira aparece.
  const [lx, ly] = [P.luz[0] < 0 ? -1 : 1, P.luz[1] < 0 ? -1 : 1]
  for (const lado of [-1, 1] as const) {
    onde.slice(1).forEach((ate, i) => {
      const s = sem + 520 + i * 9 + lado * 3
      const fim = ate - 17 * k
      let de = onde[i] + (17 + 12 * hash(0, s, 5432)) * k
      for (let j = 1; de < fim - 16; j += 1) {
        const para = Math.min(fim, de + (44 + 90 * hash(j, s, 5432)) * k)
        neve(de, para, lado * viga + ly * 1.8 * k, 9.4 * k, s + j)
        de = para + (6 + 20 * hash(j, s, 5433)) * k
      }
    })
    onde.forEach((a, i) => {
      const s = sem + 560 + i * 7 + lado * 3
      const monte = Array.from({ length: 10 }, (_, j): Ponto => {
        const t = (j / 10) * Math.PI * 2
        const [ca, cb] = [Math.cos(t), Math.sin(t)]
        // Quadrada como o topo, e comida no canto de baixo do vento.
        const daQuina = 1 / Math.max(Math.abs(ca), Math.abs(cb)) ** 0.7
        const abrigo = Math.max(0, -(ca * lx + cb * ly) / 1.4142)
        const raio = 12.4 * k * daQuina * (0.9 + 0.16 * hash(j, s, 5431)) * (1 - (0.35 + 0.3 * hash(20, s, 5431)) * abrigo)
        return [a + ca * raio, lado * viga + cb * raio]
      })
      porNeve(c, cena, P.virada(emGrade(mancha(monte), 1)), s, 2.6)
    })
  }
}

export const versoesDaPonteLargaDeTabuas: VersoesDesenhadas = { duasFileiras, arrebentada, trevinho, neve: comNeve }
