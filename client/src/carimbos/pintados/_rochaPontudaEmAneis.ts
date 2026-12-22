/**
 * A PONTA DE CAVERNA vista de cima (22/12/2026; não é carimbo): a peça da estalagmite (`estalagmiteDeCima.ts`).
 *
 * O sólido é uma pilha de ANÉIS: um polígono torto que sobe, encolhe e anda para um lado. Com a ponta longe do pé ele é o
 * cone tombado; com a ponta em cima do pé, a pilha de polígonos. Em cada ponto da tela procura-se, de cima para baixo, o
 * anel mais alto que passa ali: silhueta, face e aresta saem da mesma conta, e a parte do pé que o corpo tapa não
 * aparece. O tom vem do lado para onde a face olha (a luz não gira), e os dois flancos se separam em todo giro.
 */
import { hash } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { corDaLuz, girar } from './_rochaGrande'

const GRAU = Math.PI / 180

/** Um anel: a altura (0 = chão, 1 = ponta), o raio e, na lâmina, a meia largura de través (os dois em fração do raio do pé). */
export type Anel = readonly [altura: number, raio: number, largo?: number]

export interface PontaEscrita {
  /** O meio do pé, em px, sem o giro. */
  readonly x: number
  readonly y: number
  /** O raio do pé, em px. */
  readonly raio: number
  /** Para onde a ponta cai (graus; 0 = direita, 90 = embaixo), sem o giro, e a que distância do pé ela fica (px). */
  readonly rumo: number
  readonly longe: number
  readonly lados: number
  /** Do pé à ponta. */
  readonly perfil: readonly Anel[]
  /** Quanto a ponta sai de lado, em px. */
  readonly curva?: number
  /** Quanto a crista foge do meio do corpo, em graus: a lâmina tem uma face larga e outra estreita. */
  readonly quina?: number
}

/** O perfil da estalagmite: a saia larga e baixa no chão, o corpo que afina em três degraus e a ponta fina. */
export const PERFIL_DO_CONE: readonly Anel[] = [[0, 1], [0.035, 0.84], [0.08, 0.66], [0.13, 0.58], [0.34, 0.45], [0.355, 0.37], [0.64, 0.25], [0.655, 0.19], [1, 0.04]]

export interface PontaPronta {
  readonly forma: Forma
  readonly numero: number
  readonly aneis: number
  readonly lados: number
  /** Para onde cada lado olha. */
  readonly nx: Float64Array
  readonly ny: Float64Array
  /** Por anel e lado: a que distância da origem da tela o lado passa. */
  readonly passa: Float64Array
  /** Por faixa (entre um anel e o de cima) e lado: quanto o lado anda até o anel de cima e a luz da face. */
  readonly anda: Float64Array
  readonly luz: Float64Array
  /** A altura de cada anel, de 0 a 1, e o meio dele na tela. */
  readonly altura: readonly number[]
  readonly meios: readonly Ponto[]
  /** O rumo da ponta na tela. */
  readonly co: number
  readonly si: number
}

/** O topo de um anel, que olha para cima. */
const LUZ_DO_TOPO = 0.74
/** A luz da parede que não olha nem para a luz nem contra ela, e quanto ela muda até as que olham. */
const LUZ_DA_PAREDE = 0.42
const FORCA_DA_LUZ = 0.6
/** Os dois flancos têm de se separar mesmo com a ponta no rumo da luz: o quanto, no mínimo, cada um olha para ela. */
const FLANCO_NA_LUZ = 0.74
/** Quanto da luz de frente (a que clareia ou apaga o corpo inteiro) entra. */
const LUZ_DE_FRENTE = 0.36
/** Quanto o sorteio muda a luz de cada lado, do pé à ponta. */
const SORTEIO_DO_LADO = 0.16
/** Quanto um lado foge do polígono certo, em rumo e em distância; e quanto o pé foge a mais. */
const TORTO = 0.28
const DESIGUAL = 0.18
const PE_DESIGUAL = 0.3
/** A beira roída, em px. */
const ROIDA = 0.7
/** Mais longe da beira que isto (px) o valor exato da distância não muda nada. */
const LONGE_DA_BEIRA = 8

/** Os cantos de um anel: a intersecção dos lados dele. */
function cantosDoAnel(nx: Float64Array, ny: Float64Array, passa: Float64Array, de: number, x: number, y: number, longe: number): Ponto[] {
  let pontos: Ponto[] = [[x - longe, y - longe], [x + longe, y - longe], [x + longe, y + longe], [x - longe, y + longe]]
  for (let i = 0; i < nx.length; i += 1) {
    const saida: Ponto[] = []
    pontos.forEach(([ax, ay], k) => {
      const [bx, by] = pontos[(k + 1) % pontos.length]
      const da = ax * nx[i] + ay * ny[i] - passa[de + i]
      const db = bx * nx[i] + by * ny[i] - passa[de + i]
      if (da <= 0) saida.push([ax, ay])
      if (da * db < 0) saida.push([ax + ((bx - ax) * da) / (da - db), ay + ((by - ay) * da) / (da - db)])
    })
    pontos = saida
  }
  return pontos
}

/** O contorno convexo em volta dos pontos, no sentido do relógio na tela. */
function emVolta(pontos: readonly Ponto[]): Ponto[] {
  const ordem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const pilha: Ponto[] = []
    for (const p of lista) {
      while (pilha.length > 1) {
        const [ax, ay] = pilha[pilha.length - 2]
        const [bx, by] = pilha[pilha.length - 1]
        if ((bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax) > 1e-9) break
        pilha.pop()
      }
      pilha.push(p)
    }
    pilha.pop()
    return pilha
  }
  return [...metade(ordem), ...metade([...ordem].reverse())]
}

/** Um pedaço do contorno, de um anel ao de cima: as retas em volta (para fora) e o círculo que o cerca. */
interface Pedaco {
  readonly retas: Float64Array
  readonly x: number
  readonly y: number
  readonly raio: number
}

function pedacoEntre(pontos: readonly Ponto[]): Pedaco {
  const volta = emVolta(pontos)
  const x = volta.reduce((s, p) => s + p[0], 0) / volta.length
  const y = volta.reduce((s, p) => s + p[1], 0) / volta.length
  const retas = new Float64Array(volta.length * 3)
  volta.forEach(([ax, ay], i) => {
    const [bx, by] = volta[(i + 1) % volta.length]
    const l = Math.hypot(bx - ax, by - ay) || 1
    const nx = (by - ay) / l
    const ny = -(bx - ax) / l
    retas.set([nx, ny, ax * nx + ay * ny], i * 3)
  })
  return { retas, x, y, raio: Math.max(...volta.map(([px, py]) => Math.hypot(px - x, py - y))) }
}

/** Do que foi escrito ao sólido na tela, com o giro do carimbo. */
export function fazerPonta(e: PontaEscrita, giro: number, numero: number): PontaPronta {
  const sorte = (i: number, salto: number): number => hash(i, numero, 9400 + salto)
  const [px, py] = girar(giro, [e.x, e.y])
  const rumo = e.rumo * GRAU + giro
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const n = e.lados
  const aneis = e.perfil.length
  const nx = new Float64Array(n)
  const ny = new Float64Array(n)
  const noRumo = new Float64Array(n)
  const deTraves = new Float64Array(n)
  const paraQuemOlha = rumo + Math.PI + (e.quina ?? 0) * GRAU
  for (let i = 0; i < n; i += 1) {
    // Uma quina, e não uma face, fica virada para quem olha: ela é a crista que separa o lado claro do escuro.
    const daCrista = i === 0 || i === n - 1 ? 0.5 : 1
    const r = paraQuemOlha + ((i + 0.5 + (sorte(i, 1) - 0.5) * 2 * TORTO * daCrista) / n) * Math.PI * 2
    nx[i] = Math.cos(r)
    ny[i] = Math.sin(r)
    const desigual = 1 - DESIGUAL * sorte(i, 2)
    noRumo[i] = (nx[i] * co + ny[i] * si) * desigual
    deTraves[i] = (-nx[i] * si + ny[i] * co) * desigual
  }
  const passa = new Float64Array(aneis * n)
  const meios = e.perfil.map(([t]): Ponto => {
    const anda = e.longe * t
    const sai = (e.curva ?? 0) * t * t
    return [px + co * anda - si * sai, py + si * anda + co * sai]
  })
  e.perfil.forEach(([, raio, largo = raio], k) => {
    for (let i = 0; i < n; i += 1) {
      // Um anel não é a cópia encolhida do outro: cada canto foge um nada.
      const foge = 1 + (sorte(i + k * 31, 3) - 0.5) * (k === 0 ? PE_DESIGUAL : 0.12)
      passa[k * n + i] = nx[i] * meios[k][0] + ny[i] * meios[k][1] + e.raio * Math.hypot(noRumo[i] * raio, deTraves[i] * largo) * foge
    }
  })
  const anda = new Float64Array((aneis - 1) * n)
  const luz = new Float64Array((aneis - 1) * n)
  // A crista corre do pé à ponta: a luz vem de um lado dela e um tanto de frente.
  const deLado = -si * LUZ_X + co * LUZ_Y
  const sinal = Math.abs(deLado) > 0.12 ? Math.sign(deLado) : co >= 0 ? -1 : 1
  const luzDeLado = sinal * Math.max(FLANCO_NA_LUZ, Math.abs(deLado))
  const luzDeFrente = (co * LUZ_X + si * LUZ_Y) * LUZ_DE_FRENTE
  for (let k = 0; k < aneis - 1; k += 1) {
    // A pedra está em pé: quem diz se a face é parede ou degrau é o perfil, não o quanto ela aparece na tela.
    const queda = ((e.perfil[k + 1][0] - e.perfil[k][0]) * Math.max(e.longe, e.raio) * 1.5) / Math.max(1e-6, (e.perfil[k][1] - e.perfil[k + 1][1]) * e.raio)
    const empe = queda / Math.hypot(1, queda)
    for (let i = 0; i < n; i += 1) {
      anda[k * n + i] = passa[(k + 1) * n + i] - passa[k * n + i]
      const olha = (-nx[i] * si + ny[i] * co) * luzDeLado + (nx[i] * co + ny[i] * si) * luzDeFrente
      luz[k * n + i] = LUZ_DA_PAREDE + FORCA_DA_LUZ * olha * (0.6 + 0.4 * empe) + 0.08 * (1 - empe) + (sorte(i, 4) - 0.5) * SORTEIO_DO_LADO + (sorte(i + k * 17, 5) - 0.5) * 0.08
    }
  }

  // ---------- a silhueta ----------
  const longe = e.raio * Math.max(...e.perfil.map(([, raio, largo = raio]) => Math.max(raio, largo))) * 3
  const cantos = meios.map(([x, y], k) => cantosDoAnel(nx, ny, passa, k * n, x, y, longe))
  const pedacos = cantos.slice(0, -1).map((c, k) => pedacoEntre([...c, ...cantos[k + 1]]))
  const todos = cantos.flat()
  const forma: Forma = {
    b: [Math.min(...todos.map((p) => p[0])), Math.min(...todos.map((p) => p[1])), Math.max(...todos.map((p) => p[0])), Math.max(...todos.map((p) => p[1]))],
    d(x, y) {
      let menor = Infinity
      for (const p of pedacos) {
        const doMeio = Math.hypot(x - p.x, y - p.y) - p.raio
        if (doMeio > Math.min(menor, LONGE_DA_BEIRA)) {
          menor = Math.min(menor, doMeio)
          continue
        }
        let d = -Infinity
        const { retas } = p
        for (let i = 0; i < retas.length; i += 3) {
          const daReta = x * retas[i] + y * retas[i + 1] - retas[i + 2]
          if (daReta > d) d = daReta
        }
        if (d < menor) menor = d
      }
      return menor > 4 || menor < -4 ? menor : menor + ROIDA * (0.5 + ruido(x * 0.19 + numero * 7, y * 0.19) * 0.8 + ruido(x * 0.55, y * 0.55 + numero * 3) * 0.4)
    },
  }
  return { forma, numero, aneis, lados: n, nx, ny, passa, anda, luz, altura: e.perfil.map((q) => q[0]), meios, co, si }
}

// ---------- a pintura ----------

/**
 * O que `achar` encontrou no ponto: a face (-1 = o topo), a altura (0 a 1), a distância até a aresta (px), a luz dos dois
 * lados dela e o meio do anel que passa ali. É um só para todos: criar um por pixel custava mais que a conta.
 */
const ACHADO = { face: -1, altura: 0, daAresta: 9, luz: 0, luzDaVizinha: 0, x: 0, y: 0 }

/** Procura, de cima para baixo, a face que aparece no ponto. */
function achar(p: PontaPronta, x: number, y: number): boolean {
  const { nx, ny, passa, anda, lados: n } = p
  let perto = Infinity
  let achou = false
  for (let k = p.aneis - 2; k >= 0; k -= 1) {
    let baixo = 0
    let alto = Infinity
    let segundo = Infinity
    let a = -1
    let b = -1
    for (let i = 0; i < n; i += 1) {
      const o = k * n + i
      const q = nx[i] * x + ny[i] * y - passa[o]
      const t = q / anda[o]
      if (anda[o] < -1e-4) {
        if (t < alto) {
          segundo = alto
          b = a
          alto = t
          a = i
        } else if (t < segundo) {
          segundo = t
          b = i
        }
      } else if (anda[o] > 1e-4) {
        if (t > baixo) baixo = t
      } else if (q > 0) baixo = Infinity
    }
    if (a < 0) continue
    const topo = Math.min(alto, 1)
    const falta = baixo - topo
    // Fora do sólido por um nada (a beira tremida) vale a face mais perto.
    if (falta > 0 && falta >= perto) continue
    perto = falta
    const o = k * n
    ACHADO.face = alto > 1 ? -1 : a
    const sobe = Math.max(0, topo)
    ACHADO.altura = p.altura[k] + (p.altura[k + 1] - p.altura[k]) * sobe
    ACHADO.x = p.meios[k][0] + (p.meios[k + 1][0] - p.meios[k][0]) * sobe
    ACHADO.y = p.meios[k][1] + (p.meios[k + 1][1] - p.meios[k][1]) * sobe
    ACHADO.luz = p.luz[o + a]
    ACHADO.luzDaVizinha = b < 0 ? p.luz[o + a] : p.luz[o + b]
    if (b < 0) ACHADO.daAresta = 9
    else {
      // Quanto as duas alturas se afastam por px, para a distância até a aresta sair em px.
      const gx = nx[a] / anda[o + a] - nx[b] / anda[o + b]
      const gy = ny[a] / anda[o + a] - ny[b] / anda[o + b]
      ACHADO.daAresta = (segundo - alto) / (Math.hypot(gx, gy) || 1e-9)
    }
    achou = true
    if (falta <= 0) return true
  }
  return achou
}

export interface PinturaDaPonta {
  /** Quanto o corpo clareia do pé à ponta. */
  readonly clareia: number
  /** Quanto o pé escurece, e até que altura (0 a 1). */
  readonly pe: number
  readonly ateOnde: number
  /** Quantas camadas de crescimento cruzam o corpo, do pé à ponta. */
  readonly camadas: number
  /** Uma luz a mais no corpo inteiro. */
  readonly soma?: number
  /** Até que altura (0 a 1) a beira do pé se desfaz no chão. */
  readonly desfaz?: number
  /** O que vem depois da cor da pedra (a brasa): a altura do ponto e o sulco (0 = no fundo dele), com `s` já pronto. */
  readonly acabar?: (x: number, y: number, altura: number, sulco: number, s: Float32Array) => void
}

export const PINTURA_DO_CONE: PinturaDaPonta = { clareia: 0.4, pe: 0.6, ateOnde: 0.24, camadas: 24, desfaz: 0.013 }

/** Meia largura do fio de luz na aresta, em px. */
const FIO = 1
const GRAO = 0.5
const PONTILHADO = 0.35
const DESBOTA_NA_ARESTA = 0.9

/** A estalagmite pintada: as faces compridas, a aresta viva em trechos, as camadas de crescimento e o grão da pedra. */
export function texturaDaPonta(p: PontaPronta, escada: EscadaDaPedra, o: PinturaDaPonta): Textura {
  const grao = texturaDaClasse('pedra')
  const r1 = p.numero * 17.3
  const r2 = p.numero * 5.1
  return (u, v, x, y, peca, s, escala) => {
    // As arestas tremem um nada: retas de régua, a pedra lia como cristal.
    const qx = x + ruido(x * 0.12 + r1, y * 0.12 + r2) * 1.7 + ruido(x * 0.36 + r2, y * 0.36) * 0.7
    const qy = y + ruido(x * 0.12 + r2 + 40, y * 0.12 + r1) * 1.7 + ruido(x * 0.36, y * 0.36 + r1) * 0.7
    if (!achar(p, qx, qy)) return
    const { altura, daAresta, face } = ACHADO
    let { luz } = ACHADO
    if (face < 0) luz = LUZ_DO_TOPO
    else luz += (ACHADO.luzDaVizinha - luz) * Math.max(0, 0.5 - daAresta * escala)
    luz += o.clareia * (altura - 0.35) + (o.soma ?? 0)
    if (altura < o.ateOnde) luz -= o.pe * (1 - altura / o.ateOnde) ** 1.4
    // A pedra pingou em camadas, e elas cruzam o corpo na mesma altura em todas as faces.
    luz += ruido(altura * o.camadas + r1, r2) * 0.13
    // As caneluras: a água escorreu da ponta ao pé, e os sulcos abrem com o corpo.
    let sulco = 1
    if (face >= 0) {
      const dx = qx - ACHADO.x
      const dy = qy - ACHADO.y
      const volta = Math.atan2(-dx * p.si + dy * p.co, -(dx * p.co + dy * p.si))
      const onda = ruido(volta * 2.3 + r2, altura * 1.4 + r1)
      sulco = Math.abs(onda + 0.06)
      // O risco fundo some em trechos: inteiro do pé à ponta, a pedra parda lia como tábua.
      const fundo = Math.max(0, Math.min(1, 0.35 + ruido(volta * 1.3 + r1, altura * 5 + r2) * 2.6))
      luz += Math.max(-0.5, Math.min(0.5, onda * 1.6)) * 0.24 - 0.2 * fundo * Math.max(0, 1 - sulco / 0.05) * Math.min(1, 3 - 3 * altura)
    }
    const largo = ruido(x * 0.05 + r1, y * 0.05 + r2)
    const mancha = ruido(x * 0.022 + r2, y * 0.022 + r1)
    luz += largo * 0.12 + mancha * 0.1
    if (o.desfaz !== undefined && altura < o.desfaz * 3) s[5] *= Math.max(0, Math.min(1, (altura / o.desfaz) * (1.1 + ruido(x * 0.3 + r1, y * 0.3) * 1.8)))
    if (grao !== null) grao(u, v, x, y, peca, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    corDaLuz(escada, luz, s)
    const morna = (mancha - largo * 0.6) * 7
    s[0] += morna
    s[1] += morna * 0.3
    s[2] -= morna
    if (face >= 0 && daAresta < FIO * 1.6) {
      const clara = Math.max(ACHADO.luz, ACHADO.luzDaVizinha)
      const viva = Math.max(0, Math.min(1, ruido(x * 0.06 + 31 + r2, y * 0.06 + r1) * 3 + 0.5))
      const brilho = Math.max(0, 1 - daAresta / (FIO * (1 + 0.6 * viva))) * viva * 0.24 * Math.max(0, Math.min(1, (clara - 0.4) / 0.4)) * Math.min(1, altura * 4)
      s[3] += brilho
      const media = (s[0] + s[1] + s[2]) / 3
      for (let i = 0; i < 3; i += 1) s[i] += (media - s[i]) * brilho * DESBOTA_NA_ARESTA
    }
    o.acabar?.(x, y, altura, sulco, s)
  }
}
