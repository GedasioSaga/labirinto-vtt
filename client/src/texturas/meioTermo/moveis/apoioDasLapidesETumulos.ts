/**
 * APOIO DAS LÁPIDES E TÚMULOS (22/12/2026, família "Lápides e túmulos" do item 16 do goal): o que a lápide vista de cima, o
 * túmulo em degraus e o sarcófago de ouro dividem: a pedra EM PÉ vista do alto, o sinal riscado e o rebaixado, o musgo, a
 * areia, o raminho e o líquen que esverdeia a pedra de rente ao chão.
 *
 * A PEDRA EM PÉ. Vista a prumo, uma lápide é um traço; de frente, ela briga com o resto do mapa. Aqui ela está deitada para
 * trás só o bastante para a face aparecer, e o que se vê são dois planos: a FACE, que quase não olha para o céu (escura), e a
 * GROSSURA do topo, que olha em cheio (clara). A faixa clara não é desenhada: é a própria face arrastada para trás. Por isso
 * ela é larga onde a beira é de nível, afina e some onde a beira é a prumo, e acompanha sozinha o arco, o ombro, a lasca e o
 * dente da quebra. O tom de cada pedaço dela sai de para onde a beira olha ali. Com um contorno claro de largura igual a
 * lápide lia como etiqueta.
 *
 * A LUZ é a da tela em qualquer quarto de volta (`luzNaCoisa`). A face clareia um pouco quando a pedra gira de cara para a
 * luz, mas nunca passa da faixa: sem esse limite, a lápide de cabeça para baixo virava uma laje clara.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../ruido'
import { menos, poligono, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type Projecao } from './motor'
import type { ContextoDoMovel } from './contexto'
import { varrer } from './tresQuartos'
import { liso, luzNaCoisa, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import type { Lugar } from './apoioDosCaixotes'
import { coisaEm } from './apoioDasMiudezasDeMesa'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { porTom, TOM_DO_TAMPO } from './apoioDaRuinaDePedra'
import { chapa, type TonsDaPedra } from './pedraPartida'

export const VOLTA = Math.PI * 2

// ---------- os traços à mão ----------

/** Um arco de elipse, do ângulo `de` ao `ate` (rad, com o y para baixo), em `n` passos. */
export function arco(cx: number, cy: number, rx: number, ry: number, de: number, ate: number, n: number): Ponto[] {
  return Array.from({ length: n + 1 }, (_, i): Ponto => {
    const a = de + ((ate - de) * i) / n
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  })
}

/** A curva aberta que passa pelos pontos, com `n` pedaços por vão. */
export function curva(pontos: readonly Ponto[], n = 4): Ponto[] {
  const ultimo = pontos.length - 1
  const em = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
  const saida: Ponto[] = []
  for (let i = 0; i < ultimo; i += 1) {
    const [p, q, r, s] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(ultimo, i + 2)]]
    for (let j = 0; j < n; j += 1) saida.push([em(p[0], q[0], r[0], s[0], j / n), em(p[1], q[1], r[1], s[1], j / n)])
  }
  saida.push(pontos[ultimo])
  return saida
}

/** Leva os pontos para outro lugar: giram em volta da origem e andam. */
export function levarPontos(pontos: readonly Ponto[], x: number, y: number, ang = 0, k = 1): Ponto[] {
  const [co, si] = [Math.cos(ang) * k, Math.sin(ang) * k]
  return pontos.map(([px, py]): Ponto => [x + px * co - py * si, y + px * si + py * co])
}

// ---------- os sinais riscados ----------

/** Um sinal: os traços dele, cada um uma linha pelos pontos. */
export type Sinal = readonly (readonly Ponto[])[]

/** A distância ao traço mais perto, com os segmentos abertos numa fila só. */
export function distanciaAoSinal(sinal: Sinal): (x: number, y: number) => number {
  const seg = Float64Array.from(sinal.flatMap((t) => t.slice(1).flatMap(([x, y], i) => [t[i][0], t[i][1], x - t[i][0], y - t[i][1]])))
  return (x, y) => {
    let menor = Infinity
    for (let i = 0; i < seg.length; i += 4) {
      const [px, py, dx, dy] = [x - seg[i], y - seg[i + 1], seg[i + 2], seg[i + 3]]
      let h = (px * dx + py * dy) / (dx * dx + dy * dy || 1e-9)
      h = h < 0 ? 0 : h > 1 ? 1 : h
      const dd = (px - dx * h) ** 2 + (py - dy * h) ** 2
      if (dd < menor) menor = dd
    }
    return Math.sqrt(menor)
  }
}

/** O fundo da vala do sinal, em fração do tom de sombra da pedra, e a força dos dois lados dela. */
const FUNDO_DA_VALA = 0.6
const FORCA_DA_VALA = 0.88
const FORCA_DO_LABIO = 0.62

/**
 * O sinal CAVADO na pedra: a vala escura de meia largura `m` e, do lado de lá da luz, a parede dela que a pega. `forca` baixa
 * é para o que é só emenda ou friso: na força do sinal, a linha que dá a volta na pedra lia como contorno preto.
 */
export function gravado(sinal: Sinal, m: number, [lx, ly]: Ponto, tons: TonsDaPedra, forca = FORCA_DA_VALA): Risco {
  const folga = m * 2 + 1.4
  const l = Math.hypot(lx, ly) || 1
  const longe = m * 0.7 + 0.42
  const [ox, oy] = [(lx / l) * longe, (ly / l) * longe]
  // Cada traço só é medido perto dele: as emendas do túmulo dão a volta na peça inteira.
  const tracos = sinal.map((t) => {
    const [xs, ys] = [t.map((p) => p[0]), t.map((p) => p[1])]
    return { x0: Math.min(...xs) - folga, y0: Math.min(...ys) - folga, x1: Math.max(...xs) + folga, y1: Math.max(...ys) + folga, d: distanciaAoSinal([t]) }
  })
  const fundo: Rgb = [tons[0][0] * FUNDO_DA_VALA, tons[0][1] * FUNDO_DA_VALA, tons[0][2] * FUNDO_DA_VALA]
  const labio = misturar(tons[1], tons[2], 0.45)
  return (px, py, s, escala) => {
    let [noFundo, noLabio] = [Infinity, Infinity]
    for (const t of tracos) {
      if (px < t.x0 || px > t.x1 || py < t.y0 || py > t.y1) continue
      noFundo = Math.min(noFundo, t.d(px, py))
      noLabio = Math.min(noLabio, t.d(px + ox, py + oy))
    }
    if (noLabio === Infinity) return
    tingir(s, labio, FORCA_DO_LABIO * traco(noLabio, m * 0.8, escala))
    tingir(s, fundo, forca * traco(noFundo, m, escala))
  }
}

/** Quanto o fundo do rebaixo escurece, e a sombra da beira da luz dentro dele. */
const FORCA_DO_REBAIXO = 0.74
const SOMBRA_DO_REBAIXO = 0.7

/** Uma forma REBAIXADA na pedra, `fundo` px: o chão dela mais escuro, a sombra da beira da luz e a parede do outro lado acesa. */
export function rebaixado(forma: Forma, fundo: number, [lx, ly]: Ponto, tons: TonsDaPedra): Risco {
  const l = Math.hypot(lx, ly) || 1
  const [ox, oy] = [(lx / l) * fundo, (ly / l) * fundo]
  const [x0, y0, x1, y1] = forma.b
  const escuro: Rgb = [tons[0][0] * FUNDO_DA_VALA, tons[0][1] * FUNDO_DA_VALA, tons[0][2] * FUNDO_DA_VALA]
  const labio = misturar(tons[1], tons[2], 0.6)
  return (px, py, s, escala) => {
    if (px < x0 - fundo - 1 || px > x1 + fundo + 1 || py < y0 - fundo - 1 || py > y1 + fundo + 1) return
    const dentro = limitar01(0.5 - forma.d(px, py) * escala)
    // Um passo para o lado da luz: dentro, é a beira que tapa; fora, é a parede de lá, virada para a luz.
    const doLadoDaLuz = limitar01(0.5 - forma.d(px + ox, py + oy) * escala)
    tingir(s, labio, FORCA_DO_LABIO * doLadoDaLuz * (1 - dentro))
    tingir(s, tons[0], FORCA_DO_REBAIXO * dentro)
    tingir(s, escuro, SOMBRA_DO_REBAIXO * dentro * (1 - doLadoDaLuz))
  }
}

/** Linhas de texto que o tempo comeu: palavras curtas, com a última linha mais curta que as outras. */
export function linhasDeTexto(x0: number, x1: number, ys: readonly number[], sem: number): Sinal {
  return ys.flatMap((y, j) => {
    const fim = j === ys.length - 1 && ys.length > 1 ? x0 + (x1 - x0) * 0.62 : x1
    const palavras: Ponto[][] = []
    for (let x = x0, i = 0; x < fim - 1; i += 1) {
      const ate = Math.min(fim, x + 2.4 + 3.6 * hash(i, sem + j * 7, 4501))
      palavras.push([[x, y], [ate, y]])
      x = ate + 1.7
    }
    return palavras
  })
}

// ---------- o musgo e o líquen ----------

const MUSGO: Rgb = rgb('#6f7d4b')

/** O fundo, o meio e o alto de uma coisa rasteira que se agarra na pedra. */
type TonsRasteiros = readonly [Rgb, Rgb, Rgb]
const DO_MUSGO: TonsRasteiros = [rgb('#535f3a'), MUSGO, rgb('#8b9860')]
const DA_AREIA: TonsRasteiros = [rgb('#96845f'), rgb('#b9a783'), rgb('#cebe9e')]

/**
 * A coisa rasteira agarrada na pedra (o musgo, a areia): placas de beira viva onde `quer` passa de zero, e não um véu por
 * cima de tudo. `quer` devolve mais ou menos de -1 (nunca) a 1 (cheio); `graos` desmancha a beira em grãos soltos.
 */
function placas(quer: (px: number, py: number) => number, sem: number, [fundo, meio, alto]: TonsRasteiros, forca: number, graos = 0): Risco {
  return (px, py, s) => {
    const q = quer(px, py)
    if (q < -0.9) return
    const n = ruido(px * 0.24 + sem * 1.3, py * 0.24 + 5) * 1.5 + ruido(px * 0.72, py * 0.72 + sem * 2.1) * 0.7 + ruido(px * 2.1, py * 2.1 + sem) * graos
    const k = limitar01((q + n) * 3.4)
    if (k <= 0) return
    const claro = limitar01(0.45 + ruido(px * 0.9 + 3, py * 0.9 + sem) * 1.5 + (q + n) * 0.3) * 2
    tingir(s, claro > 1 ? misturar(meio, alto, claro - 1) : misturar(fundo, meio, claro), forca * k)
  }
}

export const musgo = (quer: (px: number, py: number) => number, sem: number, forca = 0.86): Risco => placas(quer, sem, DO_MUSGO, forca)
export const areia = (quer: (px: number, py: number) => number, sem: number, forca = 0.9): Risco => placas(quer, sem, DA_AREIA, forca, 1.5)

/** A luz de uma cor, para trocar o matiz sem mudar o quanto ela clareia. */
const claridadeDaCor = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b

/** Os tons da pedra que mora rente ao chão, puxados para o verde do líquen na força `k`, sem escurecer. */
export function esverdeados(tons: TonsDaPedra, k: number): TonsDaPedra {
  // Na pedra clara o mesmo verde grita: no mármore os degraus ficavam cor de limão.
  const forca = k * Math.min(1, claridadeDaCor(MUSGO) / claridadeDaCor(tons[1]))
  const puxar = (cor: Rgb): Rgb => {
    const q = claridadeDaCor(cor) / claridadeDaCor(MUSGO)
    return misturar(cor, [MUSGO[0] * q, MUSGO[1] * q, MUSGO[2] * q], forca)
  }
  return [puxar(tons[0]), puxar(tons[1]), puxar(tons[2])]
}

// ---------- a pedra em pé ----------

/** A luz do motor: a altura e a força dela, e quanto a claridade de um plano anda na escada de tons (a da pedra talhada). */
const ALTO_DA_LUZ = 0.62
const FORCA_DA_LUZ = 0.9
const GANHO_DO_TOM = 2.9

/** O tom de um plano pela normal dele, no referencial da coisa (z para o céu). */
export function tomDaNormal([lx, ly]: Ponto, nx: number, ny: number, nz: number): number {
  return TOM_DO_TAMPO + FORCA_DA_LUZ * GANHO_DO_TOM * (nx * lx + ny * ly + (nz - 1) * ALTO_DA_LUZ)
}

/** Quanto a pedra está deitada para trás (rad, a partir de em pé): é o que deixa ver a face. */
const DEITADA = 0.62
const [SENO, COSSENO] = [Math.sin(DEITADA), Math.cos(DEITADA)]
/** Entre que tons a face fica, e quanto da luz de cada pedaço da faixa vale. */
const FACE_MAIS_ESCURA = -0.82
const FACE_MAIS_CLARA = -0.34
/** A grossura parte deste tom: ela olha para o céu, e é o claro dela que diz que a lápide está vista do alto. */
const TOM_DA_FAIXA = 0.86
const CONTRASTE_DA_FAIXA = 0.46
const FAIXA_MAIS_ESCURA = 0.26
const FAIXA_MAIS_CLARA = 1.24
/** Na quebra o miolo da pedra é áspero e quase de um tom só: com um tom por dente, o toco lia como um punhado de cristais. */
const CONTRASTE_DA_QUEBRA = 0.12
const ASPEREZA_DA_QUEBRA = 2

/** O vão da grade da face (px) e quanto ela passa da beira. */
const VAO_DA_GRADE = 0.25
const FOLGA_DA_GRADE = 3

/** A mesma forma com a distância lida numa grade: a grossura, o fio e a sombra perguntam pela face dezenas de vezes por pixel. */
function naGrade(f: Forma): Forma {
  const [x0, y0] = [f.b[0] - FOLGA_DA_GRADE, f.b[1] - FOLGA_DA_GRADE]
  const [nx, ny] = [Math.ceil((f.b[2] - x0 + FOLGA_DA_GRADE) / VAO_DA_GRADE) + 1, Math.ceil((f.b[3] - y0 + FOLGA_DA_GRADE) / VAO_DA_GRADE) + 1]
  const grade = new Float64Array(nx * ny).fill(NaN)
  const no = (i: number, j: number): number => {
    const k = j * nx + i
    if (Number.isNaN(grade[k])) grade[k] = f.d(x0 + i * VAO_DA_GRADE, y0 + j * VAO_DA_GRADE)
    return grade[k]
  }
  return {
    b: f.b,
    d(x, y) {
      const [u, v] = [(x - x0) / VAO_DA_GRADE, (y - y0) / VAO_DA_GRADE]
      const [i, j] = [Math.floor(u), Math.floor(v)]
      if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return f.d(x, y)
      const [p, q] = [u - i, v - j]
      return (no(i, j) * (1 - p) + no(i + 1, j) * p) * (1 - q) + (no(i, j + 1) * (1 - p) + no(i + 1, j + 1) * p) * q
    },
  }
}

/** Quanto do grão e do pontilhado do motor fica: os da pedra talhada. */
const GRAO = 0.5
const PONTILHADO = 0.28
/** O fio da quina da frente, onde a grossura encontra a face (px), e a luz dele. */
const FIO = 0.55
const LUZ_DO_FIO = 0.2

export interface PedraEmPe {
  /** O contorno da FACE como a vista do alto a mostra (já achatado), do pé esquerdo ao direito pelo alto (px). */
  readonly contorno: readonly Ponto[]
  /** Quanto da grossura aparece atrás do topo (px). */
  readonly grossura: number
  readonly tons: TonsDaPedra
  readonly sem: number
  readonly tom?: number
  readonly canto?: number
  readonly roida?: number
  /** Os pedaços que saltaram da beira: comem a face e a grossura. */
  readonly mordidas?: readonly (readonly Ponto[])[]
  /** O topo é uma quebra: a grossura é o miolo áspero e novo da pedra, e não a beira cortada. */
  readonly partida?: boolean
  readonly riscos?: readonly Risco[]
  readonly projeta?: Projecao
  /** A altura da sombra no chão (px); 0 = quem chama já fez a dela. */
  readonly altura: number
}

/** Põe na cena uma pedra em pé, deitada um pouco para trás: a face escura e, atrás do topo, a grossura clara. */
export function porPedraEmPe(c: ContextoDoMovel, cena: Cena, q: PedraEmPe): void {
  const { tons, sem, grossura } = q
  const luz = luzNaCoisa(c.giro, 0)
  const l = Math.hypot(luz[0], luz[1])
  const tom = q.tom ?? 1
  const riscos = q.riscos ?? []
  const partida = q.partida === true
  const inteira = chapa(q.contorno, q.canto ?? 0.8, q.roida ?? 0.45, sem)
  const face = naGrade((q.mordidas ?? []).reduce((f: Forma, m) => menos(f, poligono(m)), inteira))
  const [topo, pe] = [Math.min(...q.contorno.map((p) => p[1])), Math.max(...q.contorno.map((p) => p[1]))]
  const daFace = Math.max(FACE_MAIS_ESCURA, Math.min(FACE_MAIS_CLARA, tomDaNormal(luz, 0, COSSENO, SENO)))
  const grao = texturaDaClasse('pedra')

  /** O tom da grossura em (x, y): o do pedaço de beira que está logo abaixo dele na tela. */
  const naGrossura = (x: number, y: number, d0: number): number => {
    let t = 0
    let d = d0
    while (d > 0.12 && t < grossura + 1) {
      t += Math.max(0.25, d * 0.9)
      d = face.d(x, y + t)
    }
    const e = 0.45
    const gx = face.d(x + e, y + t) - face.d(x - e, y + t)
    // Na tela a face está achatada: a beira olha mais para o céu do que o desenho dela diz.
    const alto = -(face.d(x, y + t + e) - face.d(x, y + t - e)) * SENO
    const n = Math.hypot(gx, alto) || 1
    const [a, b] = [gx / n, alto / n]
    const bruto = tomDaNormal(luz, a, -b * SENO, b * COSSENO)
    const doPlano = Math.max(FAIXA_MAIS_ESCURA, Math.min(FAIXA_MAIS_CLARA, TOM_DA_FAIXA + (bruto - TOM_DO_TAMPO) * (partida ? CONTRASTE_DA_QUEBRA : CONTRASTE_DA_FAIXA)))
    const aspera = partida ? ASPEREZA_DA_QUEBRA : 0.5
    return doPlano + aspera * (0.55 * ruido(x * 0.38 + sem, y * 0.38) + 0.45 * ruido(x * 0.95, y * 0.95 + sem)) - 0.1 * (t / grossura)
  }

  cena.sombras.push({ forma: poligono(q.contorno), z: q.altura })
  cena.partes.push(
    c.peca(varrer(face, grossura), c.m.pedra, {
      tabua: 0,
      bisel: 0.6,
      contorno: 0.16,
      semente: 1 + (sem % 997),
      projeta: q.projeta,
      textura: (u, v, x, y, p, s, escala) => {
        if (grao !== null) grao(u, v, x, y, p, s, escala)
        s[3] *= GRAO
        s[6] *= PONTILHADO
        const d = face.d(x, y)
        // A quina da frente é lascada: aqui e ali a grossura clara desce um nada na face.
        const lascada = Math.max(0, ruido(x * 0.3 + sem * 1.7, y * 0.3) * 3.6 - 0.55)
        const naFace = limitar01(0.5 - (d + lascada) * escala)
        let t = 0
        if (naFace < 1) t = naGrossura(x, y, d)
        if (naFace > 0) {
          const ao = (y - topo) / (pe - topo)
          // O escorrido da chuva desce a prumo; perto do pé a pedra é mais escura, porque ali o chão tapa o céu.
          const mancha = 0.5 * ruido(x * 0.1 + sem * 1.7, y * 0.1) + 0.34 * ruido(x * 0.52 + sem, y * 0.07) + 0.2 * ruido(x * 0.4, y * 0.4 + sem)
          t += (daFace + 0.1 - 0.24 * ao * ao + mancha - t) * naFace
        }
        porTom(s, tons, t, tom)
        if (d < 0.2 && d > -FIO * 3) {
          const e = 0.45
          const [gx, gy] = [face.d(x + e, y) - face.d(x - e, y), face.d(x, y + e) - face.d(x, y - e)]
          const olha = (gx * luz[0] + gy * luz[1]) / ((Math.hypot(gx, gy) || 1) * l)
          s[3] += (olha > 0 ? LUZ_DO_FIO * olha : 0.13 * olha) * traco(d + FIO, FIO, escala)
        }
        if (naFace > 0.4) for (const r of riscos) r(x, y, s, escala)
        semEstourar(s)
      },
    }),
  )
}

// ---------- o raminho ----------

const FOLHA_DO_RAMO: readonly Rgb[] = [rgb('#6f7d4b'), rgb('#7f8d58'), rgb('#626f42')]
const HASTE_DO_RAMO: Rgb = rgb('#6a5a3e')
/** As folhas ao longo da haste: onde nasce (px), de que lado e o comprimento. */
const FOLHAS: readonly (readonly [number, number, number])[] = [[1.8, -1, 4], [3, 1, 4.4], [4.8, -1, 4.3], [6, 1, 4.2], [7.8, -1, 3.8], [8.8, 1, 3.5], [10.6, 0, 3.8]]

/** Um raminho de folhas miúdas, deitado: a haste sai da origem do lugar para a direita, com uns 14 px. */
export function porRaminho(c: ContextoDoMovel, cena: Cena, lugar: Lugar, k: number, sem: number): void {
  const { por, sombra } = coisaEm(c, cena, { ...lugar, k })
  const haste = curva([[0, 0.4], [3.6, -0.5], [7.4, -0.4], [10.8, 0.7]])
  const naHaste = (x: number): number => -0.5 * Math.sin((x / 10.8) * Math.PI) + 0.06 * x
  const folhas = FOLHAS.map(([x, lado, longa], i) => {
    const rumo = lado * (0.78 + 0.3 * (hash(i, sem, 4511) - 0.5)) + 0.08
    const larga = longa * 0.25
    const beira = (t: number): number => larga * Math.sin(Math.PI * Math.pow(t, 0.82))
    const passos = [0, 0.16, 0.36, 0.58, 0.8, 1]
    const pontos = [...passos.map((t): Ponto => [t * longa, -beira(t)]), ...passos.slice(1, -1).reverse().map((t): Ponto => [t * longa, beira(t)])]
    return poligono(levarPontos(pontos, x, naHaste(x), rumo))
  })
  for (const f of folhas) sombra(f, 1.6, 0.26)
  por(poligono([...haste.map(([x, y]): Ponto => [x, y - 0.42]), ...[...haste].reverse().map(([x, y]): Ponto => [x, y + 0.42])]), liso(HASTE_DO_RAMO), { bisel: 0.3, contorno: 0.1, semente: sem })
  folhas.forEach((f, i) => por(f, liso(FOLHA_DO_RAMO[(i + sem) % 3]), { bisel: 0.7, contorno: 0.18, tom: FOLHAS[i][1] < 0 ? 1.12 : 0.96, semente: sem + 1 + i, projeta: { dist: 0.7, forca: 0.34, suave: 0.6 } }))
}
