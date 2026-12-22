/**
 * APOIO DA RUÍNA DE PEDRA (22/12/2026, família "Ruína de pedra" do item 16 do goal): o que o pilar de tampa lisa, o muro
 * quebrado e a coluna tombada dividem: os tons, a pedra TALHADA, a lasca, a racha, o miolo da quebra, o bloco que caiu e
 * o pedrisco.
 *
 * A pedra talhada é um tampo quase de nível com um chanfro em cada lado. O chanfro é um plano: o tom dele sai de quanto
 * ele olha para a luz, e a passagem para o tampo é uma quina viva, com um fio claro. É esse degrau (fio claro em cima e à
 * esquerda, faixa escura embaixo e à direita) que diz "bloco cortado" a 64 px por casa; o chanfro redondo do motor dizia
 * "almofada", e o contorno escuro dizia "azulejo".
 *
 * A LUZ é a da tela em qualquer giro: a direção dela é desfeita pelo giro da coisa (`luzNaCoisa`). Quem desenha um muro
 * gira e estica cada trecho, e um fio claro do lado errado denuncia o desenho na hora.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { Forma, Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Projecao } from './motor'
import { materialDaPeca, type ContextoDoMovel } from './contexto'
import { claridade, distanciaAoTraco, luzNaCoisa, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { levada, type Lugar } from './apoioDosCaixotes'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { chapa, type TonsDaPedra } from './pedraPartida'
import { noObjeto } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'
import { TOM_DA_NEVE_NA_SOMBRA } from './bonecoDeNeve'

// ---------- os tons ----------

/** Os três tons da família (a sombra, o meio e a luz) de cada pedra que a mesa oferece. */
const TONS: Readonly<Record<'granito' | 'arenito' | 'ardosia', TonsDaPedra>> = {
  granito: [[0x6e, 0x6a, 0x62], [0x9a, 0x96, 0x8b], [0xc3, 0xc0, 0xb2]],
  arenito: [[0x84, 0x72, 0x58], [0xaa, 0x96, 0x76], [0xce, 0xbe, 0x9e]],
  ardosia: [[0x4a, 0x53, 0x57], [0x6b, 0x76, 0x7a], [0x97, 0xa2, 0xa4]],
}
/** O canal mais claro de um tom: acima disto o fio de luz do mármore vira branco estourado. */
const CANAL_MAXIMO = 226

/** Os tons do material: os da família na pedra da tabela, e puxados na mesma proporção na cor que o mestre escolheu. */
export function tonsDaRuina(m: MaterialDaPeca): TonsDaPedra {
  const qual = m.pedra ?? 'granito'
  const daTabela = materialDaPeca(qual).rgb
  const puxado = (tom: Rgb): Rgb => {
    const cor = [0, 1, 2].map((i) => (tom[i] * m.rgb[i]) / daTabela[i])
    const k = Math.min(1, CANAL_MAXIMO / Math.max(...cor))
    return [cor[0] * k, cor[1] * k, cor[2] * k]
  }
  const [sombra, meio, luz] = TONS[qual]
  return [puxado(sombra), puxado(meio), puxado(luz)]
}

/** O tom do tampo de nível, entre o meio (0) e a luz (1), e quanto a inclinação de um plano o muda. */
export const TOM_DO_TAMPO = 0.3
const GANHO_DA_LUZ = 2.9

/** O tom de um plano que sobe `gx, gy` px por px no referencial da coisa. */
export function tomDoPlano(luz: Ponto, gx: number, gy: number): number {
  return TOM_DO_TAMPO + claridade(luz, gx, gy) * GANHO_DA_LUZ
}

/** Leva a cor da textura ao tom `t` da pedra (-1 = a sombra, 0 = o meio, 1 = a luz), vezes `tom`. */
export function porTom(s: Float32Array, tons: TonsDaPedra, t: number, tom: number): void {
  const ponta = t >= 0 ? tons[2] : tons[0]
  const k = Math.min(1.16, Math.abs(t))
  for (let i = 0; i < 3; i += 1) s[i] = (tons[1][i] + (ponta[i] - tons[1][i]) * k) * tom
}

// ---------- a lasca e a racha ----------

/** Um pedaço que saltou da beira: a boca aberta para fora, funda no meio, em duas facetas de pedra nova. */
export interface Lasca {
  /** Onde, na beira (px do lugar), e para onde a beira olha ali (rad). */
  readonly x: number
  readonly y: number
  readonly rumo: number
  /** A meia boca ao longo da beira e quanto ela come para dentro (px). */
  readonly meia: number
  readonly fundo: number
}

/** Quanto da lasca vaza a silhueta: o resto é só a faceta, no tampo. */
const VAZA = 0.5

interface LascaPronta extends Lasca {
  readonly nx: number
  readonly ny: number
  /** Onde, ao longo da boca, ela é mais funda. */
  readonly bico: number
}

function aprontar(l: Lasca, i: number): LascaPronta {
  return { ...l, nx: Math.cos(l.rumo), ny: Math.sin(l.rumo), bico: (hash(i, Math.round(l.x * 7 + l.y * 13), 4401) - 0.5) * 0.9 * l.meia }
}

/** Quanto a lasca come para dentro no ponto `ao` da boca (px); 0 fora dela. */
function fundoDaLasca(l: LascaPronta, ao: number): number {
  if (ao <= -l.meia || ao >= l.meia) return 0
  return l.fundo * (ao < l.bico ? (ao + l.meia) / (l.bico + l.meia) : (l.meia - ao) / (l.meia - l.bico))
}

/** Uma racha: o fio escuro e, do lado de lá da luz, o lábio claro que a pega. Um `Risco` para `riscos` da pedra. */
export function racha(pontos: readonly Ponto[], [lx, ly]: Ponto, tons: TonsDaPedra, m = 0.46, labio = 0.12): Risco {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of pontos) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  const l = Math.hypot(lx, ly) || 1
  const longe = 0.52 + m
  const [ox, oy] = [(lx / l) * longe, (ly / l) * longe]
  const fundo: Rgb = [tons[0][0] * 0.66, tons[0][1] * 0.66, tons[0][2] * 0.66]
  const comprida = Math.hypot(pontos[pontos.length - 1][0] - pontos[0][0], pontos[pontos.length - 1][1] - pontos[0][1]) || 1
  return (px, py, s, escala) => {
    if (px < x0 - 2.5 || px > x1 + 2.5 || py < y0 - 2.5 || py > y1 + 2.5) return
    s[3] += labio * traco(distanciaAoTraco(px + ox, py + oy, pontos), 0.36, escala)
    // Aberta na boca e fechada na ponta: com a mesma largura inteira ela lia como risco de caneta.
    const [bx, by] = [px - pontos[0][0], py - pontos[0][1]]
    const fecha = 1 - 0.62 * Math.min(1, Math.sqrt(bx * bx + by * by) / comprida)
    tingir(s, fundo, 0.74 * traco(distanciaAoTraco(px, py, pontos) + 0.3 * ruido(px * 0.7, py * 0.7), m * fecha, escala))
  }
}

// ---------- a pedra talhada ----------

export interface PedraTalhada extends Lugar {
  /** O contorno, em volta da origem do lugar (px). */
  readonly pontos: readonly Ponto[]
  readonly tons: TonsDaPedra
  /** O material de partida: dele sai só o grão (o pontilhado do granito, a camada do arenito, a lâmina da ardósia). */
  readonly mat: MaterialDaPeca
  readonly sem: number
  readonly tom?: number
  /** A largura do chanfro (px) e o canto gasto. */
  readonly chanfro?: number
  readonly canto?: number
  /** Quanto a beira foi roída (px). */
  readonly roida?: number
  /** Os lados, pelo número do ponto em que começam, em que a pedra PARTIU: a faixa larga e áspera do miolo. */
  readonly partidos?: readonly number[]
  readonly larguraDaQuebra?: number
  readonly lascas?: readonly Lasca[]
  readonly riscos?: readonly Risco[]
  readonly projeta?: Projecao
  /** Quanto da luz fica no tampo (0 = o normal): o bloco mais alto recebe um pouco mais. */
  readonly luz?: number
}

/** O fio da quina, em px: vivo na quina que pega luz e quase nada na que vira para a sombra. */
const FIO = 0.8
const LUZ_DO_FIO = 0.12
/** O tremido da quina: a mão que cortou. */
const TREME = 0.75
/** Quanto do grão e do pontilhado do motor fica: inteiro, o bloco vira granulado a 64 px por casa. */
const GRAO = 0.5
const PONTILHADO = 0.28
/** O tampo clareia para o lado da luz e escurece para o outro: chapado, ele lia como papel recortado. */
const RAMPA_DO_TAMPO = 0.2
/** A inclinação do chanfro (px por px). */
const QUEDA = 0.85

/** O contorno com as lascas abertas nele. */
function comLascas(base: Forma, lascas: readonly LascaPronta[]): Forma {
  if (lascas.length === 0) return base
  return {
    b: base.b,
    d(x, y) {
      let d = base.d(x, y)
      if (d < -6 || d > 2) return d
      for (const l of lascas) {
        const [dx, dy] = [x - l.x, y - l.y]
        const f = fundoDaLasca(l, dy * l.nx - dx * l.ny)
        if (f <= 0) continue
        const d2 = f * VAZA + dx * l.nx + dy * l.ny
        if (d2 > d) d = d2
      }
      return d
    },
  }
}

/** O contorno e o que se pinta nele, no referencial do lugar: para quem põe a peça e para quem a corta com outra forma. */
export function talhar(c: Pick<ContextoDoMovel, 'giro'>, q: PedraTalhada): { readonly forma: Forma; readonly pintar: Risco } {
  const { pontos, tons, sem } = q
  const luz = luzNaCoisa(c.giro, q.ang)
  const tom = q.tom ?? 1
  const chanfro = q.chanfro ?? 2.2
  const lascas = (q.lascas ?? []).map(aprontar)
  const riscos = q.riscos ?? []
  const n = pontos.length
  const l = Math.hypot(luz[0], luz[1])
  const [rampaX, rampaY] = [(RAMPA_DO_TAMPO * luz[0]) / l / Math.max(...pontos.map((p) => Math.abs(p[0]))), (RAMPA_DO_TAMPO * luz[1]) / l / Math.max(...pontos.map((p) => Math.abs(p[1])))]
  const area = pontos.reduce((s, [x, y], i) => s + x * pontos[(i + 1) % n][1] - pontos[(i + 1) % n][0] * y, 0)
  const lados = pontos.map(([ax, ay], i) => {
    const [bx, by] = pontos[(i + 1) % n]
    const [dx, dy] = [bx - ax, by - ay]
    const l = Math.hypot(dx, dy) || 1e-6
    const k = Math.sign(area) / l
    const [nx, ny] = [dy * k, -dx * k]
    const partido = q.partidos?.includes(i) === true
    const larg = partido ? (q.larguraDaQuebra ?? 4) * (0.8 + 0.4 * hash(i, sem, 4411)) : chanfro * (0.8 + 0.5 * hash(i, sem, 4412))
    return { ax, ay, dx, dy, l2: l * l, larg, partido, tom: tomDoPlano(luz, -nx * QUEDA, -ny * QUEDA) }
  })
  const daLasca = lascas.map((l) => {
    const [tx, ty] = [-l.ny, l.nx]
    return [-1, 1].map((lado) => tomDoPlano(luz, -l.nx * 0.62 + lado * tx * 0.5, -l.ny * 0.62 + lado * ty * 0.5) + 0.1)
  })
  // Cada pedra puxa um nada para o quente ou para o frio: iguais, elas leem como uma placa só com riscos.
  const quente = (hash(1, sem, 4413) - 0.5) * 0.05
  const claro = (hash(2, sem, 4414) - 0.5) * 0.3
  const pintar: Risco = (px, py, s, escala) => {
    const wx = px + TREME * ruido(px * 0.24 + sem * 3.1, py * 0.24 + 11)
    const wy = py + TREME * ruido(px * 0.24 + 47, py * 0.24 + sem * 2.3)
    let menor = Infinity
    let segundo = Infinity
    let a = lados[0]
    let b = lados[0]
    for (const lado of lados) {
      let h = ((wx - lado.ax) * lado.dx + (wy - lado.ay) * lado.dy) / lado.l2
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const [qx, qy] = [wx - lado.ax - lado.dx * h, wy - lado.ay - lado.dy * h]
      const k = Math.sqrt(qx * qx + qy * qy) / lado.larg
      if (k < menor) {
        segundo = menor
        b = a
        menor = k
        a = lado
      } else if (k < segundo) {
        segundo = k
        b = lado
      }
    }
    const mancha = ruido(px * 0.07 + sem * 1.7, py * 0.07) + 0.5 * ruido(px * 0.19, py * 0.19 + sem)
    const doTampo = TOM_DO_TAMPO + (q.luz ?? 0) + claro + 0.42 * mancha + px * rampaX + py * rampaY
    // Do tampo (1) ao chanfro (0), com a passagem de um pixel.
    const daQuina = (menor - 1) * a.larg
    const noTampo = Math.max(0, Math.min(1, daQuina * escala + 0.5))
    let t = doTampo
    if (noTampo < 1) {
      // Entre dois chanfros a quina também é viva: o tom é o do lado mais perto, com um pixel de passagem.
      const daVizinha = Math.max(0, 0.5 - (segundo - menor) * a.larg * escala * 0.7)
      let doLado = a.tom + (b.tom - a.tom) * daVizinha
      if (a.partido) doLado += 1.5 * ruido(px * 0.42 + sem, py * 0.42) + 0.8 * ruido(px * 0.95, py * 0.95 + sem) - 0.12
      t = doLado + (doTampo - doLado) * noTampo
    }
    let naLasca = -1
    for (let i = 0; i < lascas.length; i += 1) {
      const l = lascas[i]
      const [dx, dy] = [wx - l.x, wy - l.y]
      const ao = dy * l.nx - dx * l.ny
      const dentro = fundoDaLasca(l, ao) + dx * l.nx + dy * l.ny
      if (dentro <= -FIO) continue
      naLasca = Math.max(naLasca, dentro)
      if (dentro > 0) t += (daLasca[i][ao < l.bico ? 0 : 1] - t) * Math.min(1, dentro * escala)
    }
    porTom(s, tons, t, tom)
    s[0] *= 1 + quente
    s[2] *= 1 - quente
    const forcaDoFio = LUZ_DO_FIO * Math.max(0.3, Math.min(1, a.tom))
    if (naLasca > -FIO && naLasca < 0) s[3] += LUZ_DO_FIO * 0.7 * (1 + naLasca / FIO)
    else if (daQuina > 0 && daQuina < FIO && !a.partido) s[3] += forcaDoFio * (1 - daQuina / FIO) * (0.75 + ruido(px * 0.3, py * 0.3 + sem) * 1.3)
    for (const r of riscos) r(px, py, s, escala)
    semEstourar(s)
  }
  return { forma: comLascas(chapa(pontos, q.canto ?? 0.9, q.roida ?? 0.5, sem), lascas), pintar }
}

/** O canal mais claro na faixa do bisel, onde o motor ainda soma a luz dele: acima disto a ponta de uma lasca virava branco. */
const CANAL_NA_BEIRA = 203
const SOMADA = 22

/** Põe a pedra talhada na cena, no lugar dela. */
export function porPedraTalhada(c: ContextoDoMovel, cena: Cena, q: PedraTalhada, corte?: (f: Forma) => Forma): void {
  const { forma, pintar } = talhar(c, q)
  const grao = texturaDaClasse('pedra')
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const noLugar = levada(forma, q)
  // No dente da quebra o bisel do motor somava com o chanfro e estourava a ponta em branco.
  const bisel = q.partidos === undefined ? 0.7 : 0.35
  cena.partes.push(
    c.peca(corte === undefined ? noLugar : corte(noLugar), q.mat, {
      tabua: 0,
      eixo: q.ang,
      bisel,
      contorno: 0.16,
      semente: 1 + (q.sem % 997),
      projeta: q.projeta,
      textura: (u, v, x, y, p, s, escala) => {
        if (grao !== null) grao(u, v, x, y, p, s, escala)
        s[3] *= GRAO
        s[6] *= PONTILHADO
        const [dx, dy] = [x - q.x, y - q.y]
        pintar(dx * co + dy * si, dy * co - dx * si, s, escala)
        const maior = Math.max(s[0], s[1], s[2])
        const teto = (CANAL_NA_BEIRA - maior) / (maior + SOMADA)
        if (s[3] > teto && noLugar.d(x, y) > -bisel) s[3] = teto
      },
    }),
  )
}

/** Um retângulo de meios lados (a, b) com cada canto um nada fora do lugar: bloco cortado à mão não tem esquadro. */
export function bloco(a: number, b: number, sem: number, torto = 0.7): Ponto[] {
  const fora = (i: number, k: number): number => (hash(i, sem, 4420 + k) - 0.5) * 2 * torto
  return ([[-a, -b], [a, -b], [a, b], [-a, b]] as const).map(([x, y], i): Ponto => [x + fora(i, 0), y + fora(i, 1)])
}

// ---------- o bloco que caiu e o pedrisco ----------

/** Para onde fica o pé da tela no referencial do objeto: a face escura de uma pedra alta aparece desse lado. */
export function paraBaixo(giro: number): Ponto {
  return noObjeto(0, 1, quartosDoGiro(giro))
}

/** O contorno convexo dos pontos, na ordem da volta. */
function envoltoria(pontos: readonly Ponto[]): Ponto[] {
  const ordem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const h: Ponto[] = []
    for (const p of lista) {
      while (h.length >= 2) {
        const [o, a] = [h[h.length - 2], h[h.length - 1]]
        if ((a[0] - o[0]) * (p[1] - o[1]) - (a[1] - o[1]) * (p[0] - o[0]) > 0) break
        h.pop()
      }
      h.push(p)
    }
    h.pop()
    return h
  }
  return [...metade(ordem), ...metade([...ordem].reverse())]
}

export interface PedraCaida extends PedraTalhada {
  /** A altura dela (px): a sombra sai daqui, e a face que aparece embaixo é uma parte dela. */
  readonly alto: number
}

/** Quanto da altura de uma pedra solta aparece como face, do lado de baixo da tela. */
const FACE_DA_CAIDA = 0.42

/** Uma pedra no chão: o contato, a sombra, a face escura do lado de baixo da tela e o tampo por cima. */
export function porPedraCaida(c: ContextoDoMovel, cena: Cena, q: PedraCaida): void {
  const [bx, by] = paraBaixo(c.giro)
  const desce = q.alto * FACE_DA_CAIDA
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const noChao = q.pontos.map(([x, y]): Ponto => [q.x + x * co - y * si, q.y + x * si + y * co])
  const corpo = chapa(envoltoria([...noChao, ...noChao.map(([x, y]): Ponto => [x + bx * desce, y + by * desce])]), 0.8, 0, q.sem)
  const pe = chapa(noChao.map(([x, y]): Ponto => [x + bx * desce, y + by * desce]), 0.8, 0, q.sem)
  cena.sombras.push(contato(corpo), { forma: pe, z: q.alto })
  const tom = q.tom ?? 1
  const escuro: Rgb = [q.tons[0][0] * 0.8 * tom, q.tons[0][1] * 0.8 * tom, q.tons[0][2] * 0.8 * tom]
  cena.partes.push(c.peca(corpo, { classe: 'liso', rgb: escuro }, { bisel: 0.7, contorno: 0.14, semente: q.sem % 997, textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.35, y * 0.35) * 0.24 } }))
  porPedraTalhada(c, cena, q)
}

/** As lascas miúdas no chão, em ninhos: cada uma com a sombra dela. `ninhos` = onde, quanto espalha e quantas. */
export function porPedrisco(c: ContextoDoMovel, cena: Cena, ninhos: readonly (readonly [number, number, number, number])[], tons: TonsDaPedra, sem: number): void {
  ninhos.forEach(([x0, y0, espalha, quantas], j) => {
    for (let i = 0; i < quantas; i += 1) {
      const k = sem + j * 40 + i
      const longe = Math.pow(hash(k, 1, 4431), 0.8) * espalha
      const rumo = hash(k, 2, 4431) * Math.PI * 2
      const [x, y] = [x0 + Math.cos(rumo) * longe, y0 + Math.sin(rumo) * longe * 0.75]
      const r = (0.9 + 1.7 * Math.pow(hash(k, 3, 4431), 2)) * (1 - 0.35 * (longe / espalha))
      const cantos = 4 + Math.floor(hash(k, 4, 4431) * 2)
      const pontos = Array.from({ length: cantos }, (_, a): Ponto => {
        const t = ((a + 0.6 * (hash(k * 7 + a, 5, 4431) - 0.5)) / cantos) * Math.PI * 2
        const raio = r * (0.8 + 0.45 * hash(k * 7 + a, 6, 4431))
        return [x + Math.cos(t) * raio * 1.15, y + Math.sin(t) * raio * 0.9]
      })
      const forma = chapa(pontos, 0.35, 0, k)
      cena.sombras.push({ forma, z: 1 + r * 1.1, forca: 0.32, suave: 0.9 })
      const claro = hash(k, 7, 4431)
      const cor = misturar(tons[1], tons[2], claro)
      cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cor }, { bisel: Math.min(1, r * 0.6), contorno: 0.2, semente: k % 997 }))
    }
  })
}

// ---------- a neve ----------

/** O alto, a beira que cai e o fio azul da neve: os três degraus que a separam de tinta branca. */
const ALTO_DA_NEVE: Rgb = [0xe2, 0xe8, 0xec]
const BEIRA_DA_NEVE: Rgb = [0xc9, 0xd4, 0xdf]

/**
 * Uma placa de neve em cima da pedra. `grossura` (px) é o que sai do lado da sombra: dela vêm o fio azul, a beira e a
 * sombra que ela faz. Os degraus são da tela, então o giro do objeto é desfeito.
 */
export function porNeveNaPedra(c: ContextoDoMovel, cena: Cena, placa: Forma, grossura: number, sem: number): void {
  const [cx, cy] = noObjeto(0.79, 0.61, quartosDoGiro(c.giro))
  const alto: Forma = { b: placa.b, d: (x, y) => placa.d(x + cx * grossura * 0.45, y + cy * grossura * 0.45) + grossura * 0.42 }
  const liso = (rgb: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb })
  cena.partes.push(
    c.peca(levada(placa, { x: cx * grossura * 0.5, y: cy * grossura * 0.5, ang: 0 }), liso(TOM_DA_NEVE_NA_SOMBRA), { bisel: 0, contorno: 0.06, semente: sem, projeta: { dist: grossura * 0.8, forca: 0.36, suave: 1.1 } }),
    c.peca(placa, liso(BEIRA_DA_NEVE), { bisel: 0, contorno: 0, semente: sem + 1 }),
    c.peca(alto, liso(ALTO_DA_NEVE), { bisel: 0, contorno: 0, suave: grossura * 0.8, semente: sem + 2, textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 1.1 + 3.1, y * 1.1 + 7.7) * 0.03 + ruido(x * 0.09 + sem, y * 0.09 + 9.3) * 0.05 + ruido(x * 0.23, y * 0.23 + sem) * 0.03 - 0.012; semEstourar(s) } }),
  )
}
