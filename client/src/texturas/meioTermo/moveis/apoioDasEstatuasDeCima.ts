/**
 * APOIO DAS ESTÁTUAS VISTAS DE CIMA (22/12/2026, família "Estátuas vistas de cima" do item 16 do goal): o que a estátua
 * colossal, a fera alada, o busto e o guardião de chacal dividem.
 *
 * Uma estátua vista do alto não tem rosto para mostrar: o que se vê é VOLUME. Por isso ela é um RELEVO (a altura de cada
 * ponto) e não um recorte de formas coladas: a cabeça faz sombra no ombro, a prega da capa escurece do lado certo e o braço
 * some debaixo da manga, tudo pela mesma conta. Feita de discos e cápsulas, a figura lia como boneco de pano.
 *
 * A luz do relevo passa por uma ESCADA de cinco tons da pedra: planos largos de tinta que acompanham a forma, e não o degradê
 * de uma bola de plástico. O que está mais alto é um pouco mais claro: é isso que separa a cabeça do manto de longe.
 *
 * O relevo é medido numa malha, uma linha por vez, e só quando a pintura chega nela: montar a cena não trava a tela. A luz
 * vem no referencial do desenho (`luzNaCoisa`), então girada a estátua o lado claro continua em cima e à esquerda na tela.
 */
import { hash, limitar01, type Rgb } from '../../ruido'
import { caixa, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { distanciaAoTraco, luzNaCoisa, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { racha, tonsDaRuina } from './apoioDaRuinaDePedra'
import { quinasArrastadas } from './apoioDasTorresECabana'
import type { TonsDaPedra } from './pedraPartida'

export const PI = Math.PI
/** A altura de um ponto que não é de peça nenhuma. */
export const FORA = -60

// ---------- a escada de tons ----------

/** Do fundo ao realce. */
export type Escada = readonly [Rgb, Rgb, Rgb, Rgb, Rgb]

const CANAL_DO_REALCE = 229

/** A pedra que o mestre escolheu, em cinco tons: os três da família das ruínas, um fundo e um realce. `k` clareia ou escurece. */
export function escadaDaEstatua(m: MaterialDaPeca, k = 1): Escada {
  const [sombra, meio, luz] = tonsDaRuina(m)
  const vezes = (cor: Rgb, q: number): Rgb => {
    const preso = Math.min(q, CANAL_DO_REALCE / Math.max(...cor))
    return [cor[0] * preso, cor[1] * preso, cor[2] * preso]
  }
  return [vezes(sombra, 0.74 * k), vezes(sombra, k), vezes(meio, k), vezes(luz, k), vezes(luz, 1.13 * k)]
}

/**
 * O cabelo e a juba: a mesma pedra, riscada funda e suja, um tom mais escura. Só pelo relevo ele sumia no manto quando a estátua
 * girava ou era de mármore; assim ele se acha em qualquer luz.
 */
export function deCabelo(e: Escada, k = 0.8): Escada {
  const escuro = ([r, g, b]: Rgb): Rgb => [r * k, g * k, b * k]
  return [escuro(e[0]), escuro(e[1]), escuro(e[2]), escuro(e[3]), escuro(e[4])]
}

/**
 * A luz (0 = o tampo de nível) no meio de cada degrau da escada. O tampo fica entre o meio e a luz: com ele já no claro, a
 * figura inteira virava gesso branco e a forma só aparecia na sombra.
 */
const MEIOS = [-0.98, -0.52, -0.16, 0.13, 0.4] as const
/** Quanto a passagem de um tom ao outro é um degrau (1) ou uma rampa (0), e a meia largura do degrau. */
const DEGRAU = 0.7
const MEIO_DEGRAU = 0.16

/** Leva a cor da textura ao ponto da escada que a luz `t` pede. */
function naEscada(s: Float32Array, escada: Escada, t: number): void {
  if (t <= MEIOS[0] || t >= MEIOS[4]) {
    const cor = escada[t <= MEIOS[0] ? 0 : 4]
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    return
  }
  let i = 0
  while (t > MEIOS[i + 1]) i += 1
  const f = (t - MEIOS[i]) / (MEIOS[i + 1] - MEIOS[i])
  const q = f <= 0.5 - MEIO_DEGRAU ? 0 : f >= 0.5 + MEIO_DEGRAU ? 1 : (f - 0.5 + MEIO_DEGRAU) / (2 * MEIO_DEGRAU)
  const k = f + (q * q * (3 - 2 * q) - f) * DEGRAU
  const [a, b] = [escada[i], escada[i + 1]]
  s[0] = a[0] + (b[0] - a[0]) * k
  s[1] = a[1] + (b[1] - a[1]) * k
  s[2] = a[2] + (b[2] - a[2]) * k
}

// ---------- as partes do relevo ----------

/** A altura (px) em cada ponto; negativa fora da parte. */
export type Altura = (x: number, y: number) => number

/** O que o escultor diz de um ponto: a altura, e quanto o tom dele sai do da pedra (o cabelo mais escuro, a coroa mais clara). */
export interface Talhe {
  z: number
  tom: number
  /** Quanto o ponto está dentro do OUTRO material da figura (o ouro do colar), em px: negativo é pedra. */
  outro: number
}
export type Talhar = (x: number, y: number, p: Talhe) => void

/** Põe uma parte por cima do que já está no ponto: ganha a mais alta, e com ela vêm o tom e o material dela. */
export function ganhar(p: Talhe, z: number, tom: number, outro = -1): void {
  if (z <= p.z) return
  p.z = z
  p.tom = tom
  p.outro = outro
}

/** Um ponto que é inteiro do outro material da figura (o cabelo, a juba). */
export const DO_OUTRO = 2

/** O maior dos dois, com o encontro arredondado: a menos de `macio` px de diferença, uma parte vira a outra numa curva. */
export function juntar(a: number, b: number, macio: number): number {
  const h = macio - (a > b ? a - b : b - a)
  return (a > b ? a : b) + (h > 0 ? (h * h) / (4 * macio) : 0)
}

/** Quanto uma parte despenca fora da beira dela (px por px), e o mais fundo que ela ainda conta (px). */
const QUEDA = 7
const FUNDO = 12

/**
 * A que distância (px, negativa dentro) o ponto que está sendo medido fica da beira da figura: a menor entre as partes. É
 * dela que sai a silhueta. Tirada da altura, a beira de uma parte alta sobre o vazio era um degrau da malha, e serrilhava.
 */
let beira = Infinity
/** Uma parte feita à mão (sem `volume`, `membro`, `laje`, `manto` nem `pano`) conta aqui onde ela acaba. */
export function naBeira(d: number): void {
  if (d < beira) beira = d
}

/**
 * Um volume redondo: `base` na beira, `base + alto` no meio. `cheio` 1 = redondo; 2 = tampo largo e beira a pique. A `base` é
 * a altura do que está embaixo: mais baixa que isso, o vizinho engole a beira e a parte encolhe.
 */
export function volume(cx: number, cy: number, rx: number, ry: number, base: number, alto: number, cheio = 1, giro = 0): Altura {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const longe = Math.max(rx, ry) + (Math.max(0, base) + FUNDO) / QUEDA
  const [ix, iy] = [1 / (rx * rx), 1 / (ry * ry)]
  return (x, y) => {
    const dx = x - cx
    const dy = y - cy
    if (dx > longe || dx < -longe || dy > longe || dy < -longe) return FORA
    const u = (dx * co + dy * si) / rx
    const v = (dy * co - dx * si) / ry
    const q = u * u + v * v
    if (q < 0.25) naBeira(-0.4 * (rx < ry ? rx : ry))
    else {
      const d = (q - 1) / (2 * Math.sqrt(u * u * ix + v * v * iy))
      naBeira(d)
      if (q > 1) return base - QUEDA * d < -FUNDO ? FORA : base - QUEDA * d
    }
    return base + alto * (1 - (cheio === 1 ? q : cheio === 2 ? q * q : Math.pow(q, cheio)))
  }
}

/** Um nó de um membro: o lugar, a meia largura e a altura da beira dele (px). */
export type No = readonly [x: number, y: number, raio: number, base: number]

/** Os mesmos nós ligados por uma curva, com `passos` trechos entre um e outro. */
export function curvo(nos: readonly No[], passos = 3): No[] {
  const saida: No[] = []
  for (let i = 0; i < nos.length - 1; i += 1) {
    const [a, b, c, d] = [nos[Math.max(0, i - 1)], nos[i], nos[i + 1], nos[Math.min(nos.length - 1, i + 2)]]
    for (let k = 0; k < passos; k += 1) {
      const t = k / passos
      const em = (q: 0 | 1 | 2 | 3): number =>
        0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)
      saida.push([em(0), em(1), Math.max(0.2, em(2)), em(3)])
    }
  }
  saida.push(nos[nos.length - 1])
  return saida
}

/** O mesmo caminho do outro lado do eixo. */
export const doOutroLado = (nos: readonly No[]): No[] => nos.map(([x, y, r, z]): No => [-x, y, r, z])

/** Os trechos de um caminho em linha, para a conta por ponto não andar por listas: 10 números cada um. */
const POR_TRECHO = 10

/**
 * Um membro roliço (o braço, o chifre, a mecha, o rabo) pelos nós: a silhueta é a meia largura, e o lombo sobe `roliço` raios.
 * `fio` risca o lombo ao comprido: quantas ondas de beira a beira e quanto elas sobem (px). É o que faz de um rolo uma mecha.
 */
export function membro(nos: readonly No[], rolico = 0.9, fio?: readonly [quantos: number, fundo: number]): Altura {
  const t = new Float64Array((nos.length - 1) * POR_TRECHO)
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y, r, base] of nos) {
    const longe = r + (Math.max(0, base) + FUNDO) / QUEDA
    ;[x0, y0, x1, y1] = [Math.min(x0, x - longe), Math.min(y0, y - longe), Math.max(x1, x + longe), Math.max(y1, y + longe)]
  }
  for (let i = 0, o = 0; i < nos.length - 1; i += 1, o += POR_TRECHO) {
    const [a, b] = [nos[i], nos[i + 1]]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l2 = dx * dx + dy * dy || 1e-9
    t.set([a[0], a[1], dx, dy, 1 / l2, a[2], b[2] - a[2], a[3], b[3] - a[3], 1 / Math.sqrt(l2)], o)
  }
  const [ondas, fundo] = fio === undefined ? [0, 0] : [fio[0] * PI, fio[1]]
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return FORA
    let maior = FORA
    for (let o = 0; o < t.length; o += POR_TRECHO) {
      const px = x - t[o]
      const py = y - t[o + 1]
      let h = (px * t[o + 2] + py * t[o + 3]) * t[o + 4]
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const ex = px - t[o + 2] * h
      const ey = py - t[o + 3] * h
      const r = t[o + 5] + t[o + 6] * h
      const q = (ex * ex + ey * ey) / (r * r)
      let z = t[o + 7] + t[o + 8] * h
      if (q > 1) {
        const d = (Math.sqrt(q) - 1) * r
        naBeira(d)
        z -= QUEDA * d
      } else {
        naBeira(0.5 * (q - 1) * r)
        z += rolico * r * (1 - q)
        if (fundo > 0) z += fundo * Math.cos((ondas * (t[o + 2] * ey - t[o + 3] * ex) * t[o + 9]) / r)
      }
      if (z > maior && z > -FUNDO) maior = z
    }
    return maior
  }
}

/** Uma peça de tampo plano e beira a pique (o altar, o trono, a base): `alto` no tampo, com um chanfro de `chanfro` px. */
export function laje({ b, d }: Forma, alto: number, chanfro = 2): Altura {
  const longe = 6
  return (x, y) => {
    if (x < b[0] - longe || x > b[2] + longe || y < b[1] - longe || y > b[3] + longe) return FORA
    const e = d(x, y)
    naBeira(e)
    if (e < -chanfro) return alto
    if (e < 0) return alto - 0.8 * (e + chanfro)
    const z = alto - 0.8 * chanfro - 9 * e
    return z < FORA ? FORA : z
  }
}

/** O retângulo pelo meio e pelos meios lados. */
export function noMeio(cx: number, cy: number, meiaLargura: number, meiaAltura: number, raio = 0): Forma {
  return caixa(cx - meiaLargura, cy - meiaAltura, cx + meiaLargura, cy + meiaAltura, raio)
}

const CASAS_DO_MANTO = 512

/**
 * Um pano caído em volta de um ponto (a capa no chão, a saia, a cauda do vestido). `contorno` é a barra dele, em pontos na
 * ordem da volta, ligados por uma curva; `perfil` é a altura de 0 (o meio) a 1 (a barra). As dobras entram depois, por `vincos`.
 */
export function manto(cx: number, cy: number, contorno: readonly Ponto[], perfil: (s: number) => number): Altura {
  const polar = contorno.map(([x, y]): Ponto => [(Math.atan2(y - cy, x - cx) / (2 * PI) + 1) % 1, Math.hypot(x - cx, y - cy)]).sort((a, b) => a[0] - b[0])
  const n = polar.length
  const em = (i: number): Ponto => [polar[((i % n) + n) % n][0] + Math.floor(i / n), polar[((i % n) + n) % n][1]]
  const barra = Float32Array.from({ length: CASAS_DO_MANTO + 1 }, (_, k) => {
    const f = k / CASAS_DO_MANTO
    let i = -1
    while (em(i + 1)[0] <= f) i += 1
    const [a, b, c, d] = [em(i - 1), em(i), em(i + 1), em(i + 2)]
    const q = (f - b[0]) / (c[0] - b[0])
    // Hermite com a inclinação dos vizinhos: a barra passa pelos pontos dados e não faz bico.
    const [mb, mc] = [((c[1] - a[1]) / (c[0] - a[0])) * (c[0] - b[0]), ((d[1] - b[1]) / (d[0] - b[0])) * (c[0] - b[0])]
    const [q2, q3] = [q * q, q * q * q]
    return (2 * q3 - 3 * q2 + 1) * b[1] + (q3 - 2 * q2 + q) * mb + (3 * q2 - 2 * q3) * c[1] + (q3 - q2) * mc
  })
  const longe = Math.max(...barra) + 14
  return (x, y) => {
    const dx = x - cx
    const dy = y - cy
    if (dx > longe || dx < -longe || dy > longe || dy < -longe) return FORA
    const k = ((Math.atan2(dy, dx) / (2 * PI) + 1) % 1) * CASAS_DO_MANTO
    const i = Math.floor(k)
    const ate = barra[i] + (barra[i + 1] - barra[i]) * (k - i)
    const s = Math.sqrt(dx * dx + dy * dy) / ate
    naBeira((s - 1) * ate)
    return s <= 1 ? perfil(s) : Math.max(FORA, perfil(1) - 3.4 * (s - 1) * ate)
  }
}

/** Um nó de um vinco: o lugar, a largura da rampa e quanto o pano sobe ali (px); negativo põe a queda à esquerda de quem anda. */
export type Vinco = readonly (readonly [x: number, y: number, rampa: number, sobe: number])[]
/** Em quantos px a queda de um vinco se faz: é a linha escura da dobra. */
const QUEDA_DO_VINCO = 2.3

/**
 * Os vincos de um pano: de um lado ele sobe numa rampa larga, do outro cai de uma vez. Fica o que se vê num pano de verdade,
 * plano grande com uma linha firme na beira de cada dobra. Dobra feita de cordão roliço, igual dos dois lados, lia como
 * gomo de concha. O que devolve soma na altura do pano.
 */
export function vincos(lista: readonly Vinco[]): Altura {
  const curvas = lista.map((d) => {
    const nos = curvo(d as readonly No[], 3)
    const folga = Math.max(...d.map((q) => q[2])) + 1
    const t = new Float64Array((nos.length - 1) * 9)
    nos.slice(0, -1).forEach((a, i) => {
      const b = nos[i + 1]
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
      const l2 = dx * dx + dy * dy || 1e-9
      t.set([a[0], a[1], dx, dy, 1 / l2, a[2], b[2] - a[2], a[3], b[3] - a[3]], i * 9)
    })
    const [xs, ys] = [nos.map((q) => q[0]), nos.map((q) => q[1])]
    return { t, b: [Math.min(...xs) - folga, Math.min(...ys) - folga, Math.max(...xs) + folga, Math.max(...ys) + folga] as const }
  })
  return (x, y) => {
    let soma = 0
    for (const { t, b } of curvas) {
      if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue
      let [perto, z] = [Infinity, 0]
      for (let o = 0; o < t.length; o += 9) {
        const px = x - t[o]
        const py = y - t[o + 1]
        const livre = (px * t[o + 2] + py * t[o + 3]) * t[o + 4]
        const h = livre < 0 ? 0 : livre > 1 ? 1 : livre
        const ex = px - t[o + 2] * h
        const ey = py - t[o + 3] * h
        const d2 = ex * ex + ey * ey
        if (d2 >= perto) continue
        perto = d2
        const sobe = t[o + 7] + t[o + 8] * h
        const d = Math.sqrt(d2)
        // Do lado da queda o pano despenca; do outro, desce a rampa inteira.
        const naQueda = (t[o + 2] * py - t[o + 3] * px) * sobe > 0
        const q = 1 - d / (naQueda ? QUEDA_DO_VINCO : t[o + 5] + t[o + 6] * h)
        z = q <= 0 ? 0 : (sobe < 0 ? -sobe : sobe) * (naQueda ? q : q * q * (1.6 - 0.6 * q))
      }
      soma += z
    }
    return soma
  }
}

/** Um nó de uma dobra: o lugar, a meia largura e quanto ela sobe ali (px). */
export type Dobra = readonly (readonly [x: number, y: number, largura: number, sobe: number])[]
/** Até onde (em larguras ao quadrado) uma dobra ainda levanta o pano. */
const FIM_DA_DOBRA = 3

/**
 * As dobras de um pano, cada uma um cordão que nasce liso no ombro e engrossa até a barra, com pano quase plano entre elas. O
 * que devolve soma na altura do pano. O leque de gomos iguais que se tentou antes lia como concha, não como manto.
 */
export function dobras(lista: readonly Dobra[]): Altura {
  const caixas = lista.map((d) => {
    const folga = Math.max(...d.map((n) => n[2])) * 1.74
    return [Math.min(...d.map((n) => n[0])) - folga, Math.min(...d.map((n) => n[1])) - folga, Math.max(...d.map((n) => n[0])) + folga, Math.max(...d.map((n) => n[1])) + folga] as const
  })
  const curvas = lista.map((d) => curvo(d, 2))
  return (x, y) => {
    let maior = 0
    for (let k = 0; k < curvas.length; k += 1) {
      const b = caixas[k]
      if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue
      const nos = curvas[k]
      for (let i = 0; i < nos.length - 1; i += 1) {
        const [ax, ay, ar, aa] = nos[i]
        const [bx, by, br, ba] = nos[i + 1]
        const dx = bx - ax
        const dy = by - ay
        let h = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)
        h = h < 0 ? 0 : h > 1 ? 1 : h
        const ex = x - ax - dx * h
        const ey = y - ay - dy * h
        const r = ar + (br - ar) * h
        const q = (ex * ex + ey * ey) / (r * r * FIM_DA_DOBRA)
        if (q >= 1) continue
        const z = (aa + (ba - aa) * h) * (1 - q) * (1 - q)
        if (z > maior) maior = z
      }
    }
    return maior
  }
}


/** O maior de vários: a parte mais alta tapa as outras, com um vinco firme no encontro. */
export function maiorDe(partes: readonly Altura[]): Altura {
  return (x, y) => {
    let z = FORA
    for (const parte of partes) {
      const a = parte(x, y)
      if (a > z) z = a
    }
    return z
  }
}

/** Os fios de um cabelo ou de uma juba: sulcos de `passo` px na conta de `v`, a posição de través. Sobe e desce `fundo` px. */
export function fios(v: number, passo: number, fundo: number): number {
  const f = v / passo
  const w = f - Math.floor(f)
  return fundo * (1 - 4 * (w - 0.5) * (w - 0.5) * (1.4 - 0.4 * Math.abs(w - 0.5)) - 0.4)
}

/** Os fios de uma cabeça penteada: `u` vai de -1 a 1 de través. */
export const fiosDaMecha = (u: number, quantos: number, fundo: number): number => fios(u * 0.5 * quantos + 40, 1, fundo)

export interface Pano {
  /** De onde as pregas saem, e o rumo do meio do leque (rad; 0 = leste, PI / 2 = sul). */
  readonly cx: number
  readonly cy: number
  readonly meio: number
  /** O fundo de cada prega, em radianos a partir do meio, do menor ao maior: o primeiro e o último são as duas beiras. */
  readonly valas: readonly number[]
  /** Onde o pano começa e até onde ele vai no rumo `f` (px). */
  readonly comeca: number
  readonly raio: (f: number) => number
  /** A altura no caminho, de 0 (o ombro) a 1 (a barra), e quanto a prega sobe e desce na barra (px). */
  readonly perfil: (s: number, f: number) => number
  readonly fundo: number
  /** Quanto as pregas entortam no caminho (rad). */
  readonly torce?: number
  /** O osso no meio de cada gomo, com a pele funda entre um e outro (a asa), e não o lombo largo do pano. */
  readonly dedos?: boolean
  /** Quanto a barra avança no lombo e recua na vala (px). */
  readonly onda?: number
}

const CASAS_DA_TABELA = 720

/** Um pano que abre em pregas largas a partir de um ponto (a capa, a saia, a cauda do vestido). */
export function pano(q: Pano): Altura {
  const { cx, cy, valas, comeca, fundo, torce = 0, dedos = false, onda = 5 } = q
  const [de, ate] = [valas[0], valas[valas.length - 1]]
  // Cada prega tem o lombo largo e a vala estreita; o lombo pende para um lado, e umas são mais fundas que outras.
  const tabela = Float32Array.from({ length: CASAS_DA_TABELA + 2 }, (_, k) => {
    const f = de + ((ate - de) * Math.min(k, CASAS_DA_TABELA)) / CASAS_DA_TABELA
    let i = 0
    while (i < valas.length - 2 && f > valas[i + 1]) i += 1
    const w = (f - valas[i]) / (valas[i + 1] - valas[i])
    if (dedos) return Math.pow(Math.max(0, 1 - Math.abs(2 * w - 1)), 2.4) - 0.36
    const pende = w + (hash(i, valas.length, 6311) - 0.5) * 1.1 * w * (1 - w)
    return (1 - Math.pow(Math.abs(2 * pende - 1), 2.3)) * (0.72 + 0.5 * hash(i, valas.length, 6312)) - 0.5
  })
  const longe = 1.12 * Math.max(...valas.map(q.raio)) + 8
  const [cm, sm] = [Math.cos(q.meio), Math.sin(q.meio)]
  return (x, y) => {
    const dx = x - cx
    const dy = y - cy
    if (dx > longe || dx < -longe || dy > longe || dy < -longe) return FORA
    const r = Math.sqrt(dx * dx + dy * dy)
    const f = Math.atan2(dy * cm - dx * sm, dx * cm + dy * sm)
    const preso = f < de ? de : f > ate ? ate : f
    const alcance = q.raio(preso)
    const s = limitar01((r - comeca) / (alcance - comeca))
    const torto = preso + torce * s * Math.sin(r * 0.05 + preso * 2.3)
    const k = limitar01((torto - de) / (ate - de)) * CASAS_DA_TABELA
    const i = Math.floor(k)
    const prega = tabela[i] + (tabela[i + 1] - tabela[i]) * (k - i)
    // Na barra o pano ondula com as pregas.
    const barra = alcance + onda * prega
    let z = q.perfil(s, preso) + fundo * prega * Math.min(1, s * 1.7)
    if (r > barra) z -= 3 * (r - barra)
    // Fora das beiras do leque o pano acaba.
    const passou = f < de ? de - f : f > ate ? f - ate : 0
    const doLado = passou > 0 ? r * Math.sin(Math.min(passou, PI / 2)) : -r
    naBeira(Math.max(r - barra, doLado))
    if (passou > 0) z -= 3 * doLado
    return z < FORA ? FORA : z
  }
}

// ---------- as formas lidas muitas vezes ----------

/** O círculo sem `Math.hypot`: numa base de três casas e meia a distância é pedida mais de um milhão de vezes. */
export function roda(cx: number, cy: number, r: number): Forma {
  return {
    b: [cx - r, cy - r, cx + r, cy + r],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      return Math.sqrt(dx * dx + dy * dy) - r
    },
  }
}

const PASSO_DO_CONTORNO = 2
/** Um contorno de muitas quinas lido de uma malha: reto continua reto, e a quina sai um nada mais gasta, como em pedra velha. */
export function contornoNaMalha(forma: Forma, folga = 24): Forma {
  const x0 = forma.b[0] - folga
  const y0 = forma.b[1] - folga
  const W = Math.ceil((forma.b[2] + folga - x0) / PASSO_DO_CONTORNO) + 1
  const H = Math.ceil((forma.b[3] + folga - y0) / PASSO_DO_CONTORNO) + 1
  const malha = new Float32Array(W * H)
  for (let j = 0, n = 0; j < H; j += 1) for (let i = 0; i < W; i += 1, n += 1) malha[n] = forma.d(x0 + i * PASSO_DO_CONTORNO, y0 + j * PASSO_DO_CONTORNO)
  return {
    b: forma.b,
    d(x, y) {
      const a = (x - x0) / PASSO_DO_CONTORNO
      const b = (y - y0) / PASSO_DO_CONTORNO
      if (a < 0 || b < 0 || a >= W - 1 || b >= H - 1) return forma.d(x, y)
      const i = Math.floor(a)
      const j = Math.floor(b)
      const p = a - i
      const q = b - j
      const n = j * W + i
      return (malha[n] * (1 - p) + malha[n + 1] * p) * (1 - q) + (malha[n + W] * (1 - p) + malha[n + W + 1] * p) * q
    },
  }
}

// ---------- a escultura ----------

export interface ComoEsculpir {
  /** De quantos em quantos px o relevo é medido. */
  readonly passo: number
  /** A altura do ponto mais alto (px): dela sai o quanto o alto é mais claro que o pé. */
  readonly alto: number
  /** Quanto a sombra de uma parte escurece a outra, quanto o vinco escurece, e quanto o alto clareia. */
  readonly sombra?: number
  readonly vinco?: number
  readonly clareia?: number
}

export interface Escultura {
  /** A silhueta. */
  readonly forma: Forma
  /** A luz (0 = o tampo de nível) no ponto. */
  readonly luz: (x: number, y: number) => number
  /** A altura no ponto (px). */
  readonly altura: (x: number, y: number) => number
  /** Quanto o ponto está dentro do outro material (px). */
  readonly outro: (x: number, y: number) => number
  /** Quanto da luz ela tira (0 a 1) de um plano `fundo` px abaixo do pé dela. */
  readonly tapa: (fundo: number) => (x: number, y: number) => number
}

/** A altura da luz do motor. */
const LZ = 0.62
/** Os vizinhos que dizem se o ponto está num vinco ou numa quina: a volta de perto e a de longe (nós da malha) e o peso. */
const VOLTAS = [[3, 0.085], [9, 0.04]] as const
const VIZINHOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const
const VINCO_MAXIMO = 5.5
const QUINA_MAXIMA = 2
/** Onde se olha, no caminho da luz, se há algo mais alto na frente (nós), e quanto o raio sobe por px andado. */
const CAMINHO = [2, 4, 6.5, 9.5, 13, 18, 24, 31, 40] as const
const SUBIDA_DO_RAIO = 0.95
/** Quão escuro um plano já está quando a sombra de outra parte quase não o escurece mais. */
const SOMBRA_PROPRIA = 0.62
/** Daqui para lá (px) não importa mais quão longe da beira o ponto está. */
const LONGE_DA_BEIRA = 6
/** Até onde (px) se sabe quão dentro do outro material um ponto está: a beira do ouro cai no meio de duas casas da malha. */
const DENTRO_DO_OUTRO = 1.2
/** A sobra da malha em volta da caixa (px): a beira da sombra e do contorno lê fora da peça. */
const SOBRA = 3

/** Mede o relevo dentro de `caixa` e guarda, em cada nó, a luz que chega nele e a distância até a silhueta. */
export function esculpir(talhar: Talhar, caixa: Caixa, [lx, ly]: Ponto, o: ComoEsculpir): Escultura {
  const { passo, alto, sombra = 0.5, vinco = 1, clareia = 0.16 } = o
  const x0 = caixa[0] - SOBRA
  const y0 = caixa[1] - SOBRA
  const W = Math.ceil((caixa[2] + SOBRA - x0) / passo) + 1
  const H = Math.ceil((caixa[3] + SOBRA - y0) / passo) + 1
  const altura = new Float32Array(W * H)
  const tinta = new Float32Array(W * H)
  const cru = new Float32Array(W * H)
  const tom = new Float32Array(W * H)
  const metal = new Float32Array(W * H)
  const longe = new Float32Array(W * H)
  const borda = new Float32Array(W * H)
  const doOutro = new Float32Array(W * H)
  const comAltura = new Uint8Array(H)
  const comLuz = new Uint8Array(H)
  const comTom = new Uint8Array(H)
  const l = Math.hypot(lx, ly) || 1
  const [ux, uy] = [lx / l, ly / l]
  // O vinco e a sombra são medidos em nós: numa peça miúda a malha é fina, e tudo encolhe junto.
  const u = passo / 0.8
  const caminhoX = Int32Array.from(CAMINHO, (n) => Math.round(ux * n))
  const caminhoY = Int32Array.from(CAMINHO, (n) => Math.round(uy * n))
  const sobe = Float64Array.from(CAMINHO, (n) => n * passo * SUBIDA_DO_RAIO)
  const firme = Float64Array.from(CAMINHO, (n) => 1 / ((0.8 + 0.12 * n) * u))
  const pesos = VOLTAS.map(([, peso]) => (peso * vinco) / u)
  const vizinhos = VOLTAS.flatMap(([r]) => VIZINHOS.map(([a, b]) => (a !== 0 && b !== 0 ? [a * Math.round(r * 0.7), b * Math.round(r * 0.7)] : [a * r, b * r])))
  const vizinhoX = Int32Array.from(vizinhos, ([a]) => a)
  const vizinhoY = Int32Array.from(vizinhos, ([, b]) => b)
  const alcance = Math.max(VOLTAS[VOLTAS.length - 1][0], ...caminhoY.map(Math.abs))
  const [vincoMaximo, quinaMaxima] = [VINCO_MAXIMO * u, QUINA_MAXIMA * u]

  const aqui: Talhe = { z: 0, tom: 0, outro: -1 }
  const medir = (j: number): void => {
    comAltura[j] = 1
    const y = y0 + j * passo
    for (let i = 0, n = j * W; i < W; i += 1, n += 1) {
      aqui.z = FORA
      aqui.tom = 0
      aqui.outro = -1
      beira = Infinity
      talhar(x0 + i * passo, y, aqui)
      borda[n] = beira
      altura[n] = aqui.z
      tinta[n] = aqui.tom
      doOutro[n] = aqui.outro > DENTRO_DO_OUTRO ? DENTRO_DO_OUTRO : aqui.outro < -DENTRO_DO_OUTRO ? -DENTRO_DO_OUTRO : aqui.outro
    }
  }
  const medirAte = (de: number, ate: number): void => {
    for (let k = Math.max(0, de); k <= Math.min(H - 1, ate); k += 1) if (comAltura[k] === 0) medir(k)
  }
  const iluminar = (j: number): void => {
    comLuz[j] = 1
    medirAte(j - alcance, j + alcance)
    const acima = j > 0 ? -W : 0
    const abaixo = j < H - 1 ? W : 0
    for (let i = 0, n = j * W; i < W; i += 1, n += 1) {
      const a = altura[n]
      const gx = (altura[i < W - 1 ? n + 1 : n] - altura[i > 0 ? n - 1 : n]) / (2 * passo)
      const gy = (altura[n + abaixo] - altura[n + acima]) / (2 * passo)
      const g2 = gx * gx + gy * gy
      const g = Math.sqrt(g2)
      // Onde a figura foi cortada (o chifre que falta) não há parte nenhuma: ali quem manda é a altura.
      const daAltura = -a / (g < 0.25 ? 0.25 : g > 14 ? 14 : g)
      const d = borda[n] === Infinity || daAltura > borda[n] ? daAltura : borda[n]
      longe[n] = d > LONGE_DA_BEIRA ? LONGE_DA_BEIRA : d < -LONGE_DA_BEIRA ? -LONGE_DA_BEIRA : d
      if (a < -4) continue
      let t = (LZ - gx * lx - gy * ly) / Math.sqrt(g2 + 1) - LZ
      for (let volta = 0; volta < pesos.length; volta += 1) {
        let soma = 0
        for (let k = volta * 8; k < volta * 8 + 8; k += 1) {
          const p = i + vizinhoX[k]
          const q = j + vizinhoY[k]
          if (p < 0 || q < 0 || p >= W || q >= H) continue
          const z = altura[q * W + p]
          if (z > 0) soma += z
        }
        const v = a - soma / 8
        t += pesos[volta] * (v < -vincoMaximo ? -vincoMaximo : v > quinaMaxima ? quinaMaxima : v)
      }
      let tapado = 0
      for (let n0 = 0; n0 < sobe.length; n0 += 1) {
        const p = i + caminhoX[n0]
        const q = j + caminhoY[n0]
        if (p < 0 || q < 0 || p >= W || q >= H) break
        const k = (altura[q * W + p] - a - sobe[n0]) * firme[n0]
        if (k > tapado) tapado = k
      }
      // O lado que já olha para longe da luz não escurece outra vez: a metade direita de um lombo virava um borrão só.
      const jaEscuro = t < 0 ? (t < -SOMBRA_PROPRIA ? 1 : -t / SOMBRA_PROPRIA) : 0
      t -= sombra * (tapado > 1 ? 1 : tapado) * (1 - 0.8 * jaEscuro)
      cru[n] = t + tinta[n] + clareia * (2 * limitar01(a / alto) - 1)
    }
  }
  // Onde uma parte tapa a outra a luz pula de uma casa da malha para a vizinha, e a escada de tons fazia disso um serrilhado.
  const alisar = (j: number): void => {
    comTom[j] = 1
    const [antes, depois] = [Math.max(0, j - 1), Math.min(H - 1, j + 1)]
    for (const k of [antes, j, depois]) if (comLuz[k] === 0) iluminar(k)
    const media = (de: Float32Array, para: Float32Array): void => {
      const [a, b, c] = [antes * W, j * W, depois * W]
      let e = de[a] + 2 * de[b] + de[c]
      let m = e
      for (let i = 0; i < W; i += 1) {
        const q = i < W - 1 ? i + 1 : i
        const d = de[a + q] + 2 * de[b + q] + de[c + q]
        para[b + i] = (e + 2 * m + d) / 16
        e = m
        m = d
      }
    }
    media(cru, tom)
    media(doOutro, metal)
  }

  let [ultimoX, ultimoY, n, fu, fv] = [NaN, NaN, 0, 0, 0]
  /** Acha a casa da malha em que o ponto caiu e garante as linhas dela; falso = fora da malha. */
  const achar = (x: number, y: number): boolean => {
    if (x === ultimoX && y === ultimoY) return true
    const a = (x - x0) / passo
    const b = (y - y0) / passo
    if (a < 0 || b < 0 || a >= W - 1 || b >= H - 1) return false
    const i = Math.floor(a)
    const j = Math.floor(b)
    if (comTom[j] === 0) alisar(j)
    if (comTom[j + 1] === 0) alisar(j + 1)
    n = j * W + i
    fu = a - i
    fv = b - j
    ultimoX = x
    ultimoY = y
    return true
  }
  const ler = (de: Float32Array): number => (de[n] * (1 - fu) + de[n + 1] * fu) * (1 - fv) + (de[n + W] * (1 - fu) + de[n + W + 1] * fu) * fv

  const tapa = (fundo: number): ((x: number, y: number) => number) => {
    // A sombra é larga e macia: uma malha mais grossa basta.
    const grosso = 2.6 * u
    const [gw, gh] = [Math.ceil((caixa[2] - caixa[0] + 2 * FOLGA_DA_SOMBRA * u) / grosso) + 1, Math.ceil((caixa[3] - caixa[1] + 2 * FOLGA_DA_SOMBRA * u) / grosso) + 1]
    const [gx0, gy0] = [caixa[0] - FOLGA_DA_SOMBRA * u, caixa[1] - FOLGA_DA_SOMBRA * u]
    const mapa = new Float32Array(gw * gh)
    const pronta = new Uint8Array(gh)
    const lerAltura = (x: number, y: number): number => {
      const [i, j] = [Math.round((x - x0) / passo), Math.round((y - y0) / passo)]
      if (i < 0 || j < 0 || i >= W || j >= H) return FORA
      if (comAltura[j] === 0) medir(j)
      return altura[j * W + i]
    }
    const linha = (j: number): void => {
      pronta[j] = 1
      const y = gy0 + j * grosso
      for (let i = 0; i < gw; i += 1) {
        const x = gx0 + i * grosso
        let k = 0
        for (let q = 1; q <= PASSOS_NO_PLANO; q += 1) {
          const anda = q * 2.6 * u
          const z = lerAltura(x + ux * anda, y + uy * anda)
          const falta = (z + fundo - anda * SUBIDA_DO_RAIO) / ((1.2 + 0.09 * anda) * u)
          if (z > 0 && falta > k) k = falta
        }
        // Em volta do pé, dos dois lados, o céu também some.
        let perto = 0
        for (const [a, b] of VIZINHOS) if (lerAltura(x + a * 3.4 * u, y + b * 3.4 * u) > 0) perto += 0.075
        mapa[j * gw + i] = Math.min(1, (k > 1 ? 1 : k) + perto)
      }
    }
    return (x, y) => {
      const a = (x - gx0) / grosso
      const b = (y - gy0) / grosso
      if (a < 0 || b < 0 || a >= gw - 1 || b >= gh - 1) return 0
      const [i, j] = [Math.floor(a), Math.floor(b)]
      if (pronta[j] === 0) linha(j)
      if (pronta[j + 1] === 0) linha(j + 1)
      const m = j * gw + i
      const [p, q] = [a - i, b - j]
      return (mapa[m] * (1 - p) + mapa[m + 1] * p) * (1 - q) + (mapa[m + gw] * (1 - p) + mapa[m + gw + 1] * p) * q
    }
  }

  return {
    forma: { b: caixa, d: (x, y) => (achar(x, y) ? ler(longe) : SOBRA + 1) },
    luz: (x, y) => (achar(x, y) ? ler(tom) : 0),
    altura: (x, y) => (achar(x, y) ? ler(altura) : FORA),
    outro: (x, y) => (achar(x, y) ? ler(metal) : -1),
    tapa,
  }
}

/** Até onde a sombra da figura é medida em volta dela, e em quantos passos (px de uma estátua grande). */
const FOLGA_DA_SOMBRA = 52
const PASSOS_NO_PLANO = 22

// ---------- a pele ----------

export interface Pele {
  readonly escada: Escada
  readonly sem: number
  readonly riscos?: readonly Risco[]
  /** O tamanho da mancha do tempo, contra o de uma estátua grande: numa peça miúda ela encolhe junto. */
  readonly k?: number
  /** A escada do outro material da figura (o ouro do colar): a luz é a mesma do resto. */
  readonly outra?: Escada
}

const nova = new Float32Array(7)

const GRAO = 0.42
const PONTILHADO = 0.24

/** A cara da pedra esculpida: a escada de tons, a mancha do tempo, o grão e, por cima, os riscos. */
export function pele(e: Escultura, q: Pele): Textura {
  const { escada, sem, riscos = [], k = 1, outra } = q
  const grao = texturaDaClasse('pedra')
  return (u, v, x, y, p, s, escala) => {
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    const doGrao = s[3] * GRAO
    s[6] *= PONTILHADO
    const t = e.luz(x, y) + 0.15 * ruido((x * 0.055) / k + sem * 1.7, (y * 0.055) / k) + 0.09 * ruido((x * 0.2) / k, (y * 0.2) / k + sem * 2.3)
    naEscada(s, escada, t)
    if (outra !== undefined) {
      const quanto = e.outro(x, y) * escala + 0.5
      if (quanto > 0) {
        // O metal polido: o claro e o escuro dele são mais longe um do outro que os da pedra.
        naEscada(nova, outra, t * 1.25)
        const q1 = quanto > 1 ? 1 : quanto
        for (let i = 0; i < 3; i += 1) s[i] += (nova[i] - s[i]) * q1
      }
    }
    s[3] = doGrao
    for (const r of riscos) r(x, y, s, escala)
    semEstourar(s)
  }
}

/** Põe a escultura na cena. A sombra dela no chão e no pedestal é de quem chama. */
export function porEstatua(c: ContextoDoMovel, cena: Cena, e: Escultura, m: MaterialDaPeca, q: Pele, o: OpcoesDaPeca = {}): void {
  cena.partes.push(c.peca(e.forma, { ...m, rgb: q.escada[3] }, { tabua: 0, bisel: 0, contorno: 0.2, semente: 1 + (q.sem % 997), textura: pele(e, q), ...o }))
}

/** A sombra da figura no pedestal, para os `riscos` de uma pedra que fica embaixo dela: `x`, `y` e `ang` são os da pedra. */
export function sombraDaFigura(tapa: (x: number, y: number) => number, forca = 0.5, { x: qx, y: qy, ang } = { x: 0, y: 0, ang: 0 }): Risco {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return (px, py, s) => {
    const k = tapa(qx + px * co - py * si, qy + px * si + py * co)
    if (k <= 0) return
    // A sombra puxa um nada para o frio, como a do chão.
    s[0] *= 1 - forca * k
    s[1] *= 1 - (forca - 0.015) * k
    s[2] *= 1 - (forca - 0.05) * k
  }
}

// ---------- o pedestal ----------

export interface Pedestal {
  /** O contorno do degrau de baixo (a distância com sinal) e quanto cada degrau de cima recua dele (px). */
  readonly forma: Forma
  readonly degraus?: readonly number[]
  /** A altura de um degrau (px): a sombra dele no de baixo sai daqui. */
  readonly alto?: number
  /** Os sulcos do friso, em px a partir da beira. */
  readonly frisos?: readonly number[]
  readonly chanfro?: number
  readonly m: MaterialDaPeca
  readonly escada: Escada
  readonly sem: number
  readonly riscos?: readonly Risco[]
  /** Quantas vezes maior que o tamanho real ele é desenhado: o fio da quina e o friso engrossam junto. */
  readonly k?: number
}

/** A inclinação do chanfro de um degrau (px por px) e o fio claro da quina dele. */
const QUEDA_DO_CHANFRO = 1.1
const FIO_DA_QUINA = 0.9

/** A base de pedra em um ou mais degraus, numa peça só: a quina de cada degrau pega a luz e a sombra dele cai no de baixo. */
export function porPedestal(c: ContextoDoMovel, cena: Cena, q: Pedestal): void {
  const { forma, degraus = [], alto = 7, frisos = [], k: vezes = 1, chanfro = 2.4 * vezes, escada, sem, riscos = [] } = q
  const fio = FIO_DA_QUINA * vezes
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const l = Math.hypot(lx, ly) || 1
  const [ux, uy] = [lx / l, ly / l]
  const grao = texturaDaClasse('pedra')
  const inverso = 1 / Math.sqrt(1 + QUEDA_DO_CHANFRO * QUEDA_DO_CHANFRO)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    const doGrao = s[3] * GRAO
    s[6] *= PONTILHADO
    // A mão que cortou a pedra não faz régua.
    const e = -forma.d(x, y) + 0.5 * vezes * ruido((x * 0.21) / vezes + sem, (y * 0.21) / vezes)
    let nivel = 0
    while (nivel < degraus.length && e > degraus[nivel]) nivel += 1
    const beira = e - (nivel === 0 ? 0 : degraus[nivel - 1])
    let t = -0.02 + 0.05 * nivel + 0.17 * ruido((x * 0.045) / vezes + sem * 1.3, (y * 0.045) / vezes) + 0.05 * ruido((x * 0.17) / vezes, (y * 0.17) / vezes + sem * 2.1)
    const daQuina = beira - chanfro
    if (daQuina < 0) {
      const d0 = forma.d(x, y)
      const [nx, ny] = [forma.d(x + 0.5, y) - d0, forma.d(x, y + 0.5) - d0]
      const olha = ((nx * lx + ny * ly) * QUEDA_DO_CHANFRO) / (Math.sqrt(nx * nx + ny * ny) || 1)
      const doLado = (LZ + olha) * inverso - LZ
      const k = daQuina * escala + 0.5
      t += (doLado - t) * (k > 0 ? 1 - k : 1)
    } else if (daQuina < fio) t += 0.16 * (1 - daQuina / fio)
    for (const f of frisos) {
      const d = (beira - f) / vezes
      if (d > -1.6 && d < 1.6) t += d < 0 ? -0.34 * (1 - Math.abs(d + 0.4) / 1.2) : 0.13 * (1 - Math.abs(d - 0.6))
    }
    const deCima = degraus[nivel]
    if (deCima !== undefined) {
      const pe = deCima - e
      if (pe < 3.4 * vezes) t -= 0.2 * (1 - pe / (3.4 * vezes))
      const k = ((-forma.d(x + ux * alto, y + uy * alto) - deCima) * 0.55) / vezes + 0.6
      if (k > 0) t -= 0.42 * (k > 1 ? 1 : k)
    }
    naEscada(s, escada, t)
    s[3] = doGrao
    for (const r of riscos) r(x, y, s, escala)
    semEstourar(s)
  }
  cena.partes.push(c.peca(forma, { ...q.m, rgb: escada[2] }, { tabua: 0, bisel: 0, contorno: 0.2, semente: 1 + (sem % 997), textura }))
}

/** As juntas de uma base de blocos: cada uma um traço entre dois pontos. */
export function juntas(tracos: readonly (readonly Ponto[])[], luz: Ponto, tons: TonsDaPedra, m = 0.42): Risco[] {
  return tracos.map((pontos) => racha(pontos, luz, tons, m, 0.09))
}

/** O musgo que cresce onde a pedra encosta na pedra: manchas em volta dos pontos dados (x, y, raio). */
export function musgoEm(manchas: readonly (readonly [number, number, number])[], sem: number, forca = 0.75): Risco {
  return (x, y, s) => {
    for (let i = 0; i < manchas.length; i += 1) {
      const [mx, my, r] = manchas[i]
      const dx = x - mx
      const dy = y - my
      if (dx > r || dx < -r || dy > r || dy < -r) continue
      const q = 1 - Math.sqrt(dx * dx + dy * dy) / r
      if (q <= 0) continue
      const n = q * 1.5 + 1.7 * ruido(x * 0.23 + sem, y * 0.23) + 0.8 * ruido(x * 0.7, y * 0.7 + sem) - 0.42
      if (n > 0) tingir(s, ruido(x * 0.5 + 9, y * 0.5) > 0.06 ? MUSGO_CLARO : MUSGO, Math.min(1, n * 3.2) * forca)
    }
  }
}

const MUSGO: Rgb = [0x5f, 0x6a, 0x43]
const MUSGO_CLARO: Rgb = [0x7a, 0x86, 0x55]

/** Uma linha funda e fina na pele da figura (a dobra da pálpebra, a costura): o escuro da própria pedra. */
export function sulco(pontos: readonly Ponto[], cor: Rgb, m = 0.45, forca = 0.6): Risco {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of pontos) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  return (x, y, s, escala) => {
    if (x < x0 - 2 || x > x1 + 2 || y < y0 - 2 || y > y1 + 2) return
    tingir(s, cor, forca * traco(distanciaAoTraco(x, y, pontos), m, escala))
  }
}

// ---------- a sombra no chão ----------

/**
 * A sombra da estátua: o contato da base, a sombra curta da base e a comprida da figura, já arrastada (`quinas` são os pontos
 * do contorno da figura). A última entrada não pinta nada: diz só a altura da peça a quem a pergunta.
 */
export function porSombraDaEstatua(c: ContextoDoMovel, cena: Cena, base: Forma, altoDaBase: number, quinas: readonly Ponto[], alto: number, forca = 0.24, vezes = 1): void {
  const pe = contato(base, 0.34)
  cena.sombras.push(
    { ...pe, suave: (pe.suave ?? 0) * vezes },
    { forma: base, z: altoDaBase },
    { forma: contornoNaMalha(quinasArrastadas(c.giro, quinas, alto * 0.74), 14 * vezes), z: 0, suave: 4.5 * vezes, forca },
    { forma: base, z: alto, suave: 0, forca: 0 },
  )
}
