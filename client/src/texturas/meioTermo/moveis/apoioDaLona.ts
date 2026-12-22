/**
 * APOIO DA LONA (22/12/2026, família "Pólvora, caixa e mochila" do item 16 do goal): o pano grande jogado por cima de uma
 * coisa dura, visto de cima.
 *
 * O que diz "tem alguma coisa aí embaixo" são os PLANOS: o tampo da caixa liso e claro, a quina marcada e, dela até a
 * ponta esticada no chão, um vinco reto com um lado na luz e o outro na sombra. Desenhar vinco por vinco dava folha de
 * papel amassada. Então o pano é ESTENDIDO de verdade, numa malha de um px: nos tampos e nos vincos ele não desce da
 * altura deles, na beira ele encosta no chão, e no resto cada ponto fica na média dos vizinhos até a malha parar quieta
 * (a película de sabão entre arames). A corda amarrada por cima é o contrário do tampo: ali o pano não sobe. As ladeiras,
 * os vales entre dois vincos e a quina saem da conta, e a luz sai da ladeira, a mesma conta do motor. Por cima dela só o
 * tampo ganha um claro a mais: é o plano que se conta de longe.
 *
 * A malha é feita uma vez por imagem, na primeira leitura, e depois só se lê dela: custa o mesmo com uma caixa ou cinco.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import type { Lugar } from './apoioDosCaixotes'
import { claridade, distanciaAoTraco, liso, luzNaCoisa, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { fio, semEstourar, type Altura } from './apoioDosFardosSacosEVasos'
import { formaGuardada } from './apoioDosTapetes'
import { curva, preso } from './apoioDaPolvoraCaixaEMochila'

// ---------- a pegada ----------

/** A medida de partida (px do protótipo): 2 x 1,6 casas. */
const PEGADA_DA_LONA: Ponto = [112, 89.6]

/** O vão em que a lona é estendida: os meios lados (px, na medida de partida) e o ponto por fração deles. */
export interface Vao {
  readonly hw: number
  readonly hh: number
  readonly em: (fx: number, fy: number) => Ponto
}

/** Estende a lona na medida de partida e a leva ao tamanho da pegada: puxada só de um lado, ela cobre mais chão com as mesmas caixas. */
export function naLona(c: ContextoDoMovel, cena: Cena, desenhar: (cena: Cena, vao: Vao) => void): void {
  const k = Math.min(c.w / PEGADA_DA_LONA[0], c.h / PEGADA_DA_LONA[1])
  const [hw, hh] = [c.hw / k, c.hh / k]
  noTamanho(c, cena, [hw * 2, hh * 2], (partida) => {
    partida.corDoPiso = ESCURO_DA_LONA
    desenhar(partida, { hw, hh, em: (fx, fy) => [fx * hw, fy * hh] })
  })
}

// ---------- as cores ----------

/** O escuro levantado: o pardo frio do vão entre a lona e o chão. */
const ESCURO_DA_LONA: Rgb = [0x4d, 0x45, 0x3e]
/** O encardido que o pano escolhido pega: lona de porão não é lençol. */
const ENCARDIDO: Rgb = [0xa8, 0x98, 0x7c]
const SUJEIRA: Rgb = [0xb0, 0x8c, 0x4e]
const BEIRA_QUEIMADA: Rgb = [0x6a, 0x55, 0x40]

/** A cor da lona na ficha que o mestre escolheu, um degrau abaixo do claro: é o que deixa sobrar luz para as quinas. */
export const corDaLona = (m: MaterialDaPeca): Rgb => {
  const [r, g, b] = misturar(m.rgb, ENCARDIDO, 0.24)
  return [r * 0.95, g * 0.95, b * 0.95]
}

// ---------- o contorno ----------

/** Uma ponta esticada e o quanto o lado que sai dela até a próxima entra (px). */
export type Ponta = readonly [x: number, y: number, entra: number]

/** Pontos por lado da beira. */
const PASSOS_DO_LADO = 9

/** A beira da lona: de ponta a ponta, cada lado cede para dentro como corda bamba, com um tremido miúdo. */
function beiraEsticada(pontas: readonly Ponta[], sem: number): Ponto[] {
  const n = pontas.length
  const saida: Ponto[] = []
  for (let i = 0; i < n; i += 1) {
    const [ax, ay, entra] = pontas[i]
    const [bx, by] = pontas[(i + 1) % n]
    const l = Math.hypot(bx - ax, by - ay) || 1
    // Para dentro, com os pontos dados na volta do relógio.
    const [nx, ny] = [-(by - ay) / l, (bx - ax) / l]
    for (let j = 0; j < PASSOS_DO_LADO; j += 1) {
      const t = j / PASSOS_DO_LADO
      const cede = entra * 4 * t * (1 - t) + (j === 0 ? 0 : (hash(i * 20 + j, sem, 1031) - 0.5) * 1.5)
      saida.push([ax + (bx - ax) * t + nx * cede, ay + (by - ay) * t + ny * cede])
    }
  }
  return saida
}

export const contornoDaLona = (pontas: readonly Ponta[], sem: number): Forma => formaGuardada(poligono(beiraEsticada(pontas, sem)))

// ---------- o que está embaixo ----------

/** O tampo de uma caixa por baixo do pano: o lugar, os meios lados e a altura (px). */
export interface Tampo extends Lugar {
  readonly a: number
  readonly b: number
  readonly alto: number
}

/** Um vinco esticado: de um ponto alto até onde o pano está preso. `barriga` = o quanto ele cede no meio (px). */
export interface Vinco {
  readonly de: Ponto
  readonly alto: number
  readonly ate: Ponto
  readonly fim?: number
  readonly barriga?: number
}

/** A quina de um tampo, no referencial do móvel. */
export function quina({ x, y, ang, a, b }: Tampo, sx: number, sy: number): Ponto {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return [x + sx * a * co - sy * b * si, y + sx * a * si + sy * b * co]
}

/** Uma corda amarrada por cima: por onde ela passa e até que altura (px) ela deixa o pano subir ali. */
export interface Aperto {
  readonly pontos: readonly Ponto[]
  readonly alto: number
}

export interface Estendida {
  readonly beira: Forma
  readonly tampos: readonly Tampo[]
  readonly vincos: readonly Vinco[]
  readonly apertos?: readonly Aperto[]
  /** O peso do pano: o quanto ele cede entre dois vincos. Zero = esticado como tambor. */
  readonly peso?: number
  /** O alto das pregas que descem dos tampos (px). */
  readonly pregas: number
  readonly sem: number
}

/** O quanto o pano pode cair por px junto de uma quina e de um vinco: é o que arredonda os dois. */
const CAI_DA_QUINA = 2.6
const CAI_DO_VINCO = 1.5

function apoioDoTampo({ x: cx, y: cy, ang, a, b, alto }: Tampo): Altura {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return (x, y) => {
    const [dx, dy] = [x - cx, y - cy]
    const qx = Math.abs(dx * co + dy * si) - a
    const qy = Math.abs(dy * co - dx * si) - b
    const [fx, fy] = [Math.max(qx, 0), Math.max(qy, 0)]
    return alto - Math.hypot(fx, fy) * CAI_DA_QUINA
  }
}

function apoioDoVinco({ de: [ax, ay], alto, ate: [bx, by], fim = 0, barriga = 0 }: Vinco): Altura {
  const [dx, dy] = [bx - ax, by - ay]
  const l2 = dx * dx + dy * dy || 1e-6
  return (x, y) => {
    const t = preso(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1)
    const longe = Math.hypot(x - ax - dx * t, y - ay - dy * t)
    if (longe > 9) return 0
    return alto + (fim - alto) * t - barriga * 4 * t * (1 - t) - longe * CAI_DO_VINCO
  }
}

// ---------- a malha ----------

/** Voltas da conta e o quanto cada ponto passa da média dos vizinhos (é o que a faz assentar depressa). */
const VOLTAS = 110
/** Até que distância do meio dela a corda segura o pano embaixo (px). */
const MEIA_CORDA = 1.1
const PASSA_DA_MEDIA = 1.88
/** A que distância (px) se mede se o ponto está num alto ou num vale. */
const VIZINHANCA = 3
/**
 * O peso da ladeira que olha para a luz e o da que dá as costas a ela, e o quanto a ladeira a pique escurece. A clara pesa
 * menos: com o mesmo peso ela empatava com o tampo, e a caixa sumia do lado da luz.
 */
const PESO_DA_CLARA = 0.44
const PESO_DA_ESCURA = 1.04
const A_PIQUE = 0.11
/** O peso do alto e baixo e o quanto a crista clareia ou o vale escurece, no máximo. */
const PESO_DO_VALE = 0.075
const VALE_NO_MAXIMO = 0.17
/** O tampo é o plano mais claro do pano: é por ele que se conta quantas caixas há embaixo. */
const CLARO_DO_TAMPO = 0.14

export interface Malha {
  /** O alto do pano (px) e a luz que ele pega no ponto. */
  readonly alto: Altura
  readonly luz: Altura
}

interface Grade {
  readonly x0: number
  readonly y0: number
  readonly W: number
  readonly H: number
}

/** Lê uma grade de passo 1 no ponto, com os quatro vizinhos. */
function ler({ x0, y0, W, H }: Grade, m: Float32Array, x: number, y: number): number {
  const u = preso(x - x0, 0, W - 1.001)
  const v = preso(y - y0, 0, H - 1.001)
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const [fu, fv] = [u - i, v - j]
  const k = j * W + i
  return (m[k] * (1 - fu) + m[k + 1] * fu) * (1 - fv) + (m[k + W] * (1 - fu) + m[k + W + 1] * fu) * fv
}

/** O borrão de raio `r` só com os pontos do pano: fora dele não há altura para entrar na média. */
function borrada(m: Float32Array, dentro: Uint8Array, { W, H }: Grade, r: number): Float32Array {
  const passada = (de: Float32Array, dx: number, dy: number): Float32Array => {
    const para = new Float32Array(de)
    for (let j = r; j < H - r; j += 1) {
      for (let i = r; i < W - r; i += 1) {
        const k = j * W + i
        if (dentro[k] === 0) continue
        let [soma, n] = [0, 0]
        for (let t = -r; t <= r; t += 1) {
          const q = k + t * (dx + dy * W)
          if (dentro[q] === 0) continue
          soma += de[q]
          n += 1
        }
        para[k] = soma / n
      }
    }
    return para
  }
  return passada(passada(m, 1, 0), 0, 1)
}

/** A largura das pregas (por px de beira) e quantas cabem no leque de uma quina. */
const PREGAS_POR_PX = 0.15
const LEQUE_DA_QUINA = 1.5
/** Em quantos px, da beira do tampo para fora, a prega chega ao alto dela. */
const NASCE_A_PREGA = 6

/**
 * As pregas do pano que cai: nascem na beira de cada tampo e correm para fora, de través nos lados e em leque nas quinas.
 * Medidas em volta do meio da caixa elas se juntavam nele, e cada tampo virava um asterisco.
 */
function pregasDaQueda({ tampos, pregas, sem }: Estendida): Altura {
  const prontos = tampos.map(({ x, y, ang, a, b }, i) => ({ x, y, a, b, co: Math.cos(ang), si: Math.sin(ang), n: i * 23 + sem }))
  return (x, y) => {
    let [soma, peso] = [0, 0]
    for (const t of prontos) {
      const [dx, dy] = [x - t.x, y - t.y]
      const [u, v] = [dx * t.co + dy * t.si, dy * t.co - dx * t.si]
      const [cu, cv] = [preso(u, -t.a, t.a), preso(v, -t.b, t.b)]
      const fora = Math.hypot(u - cu, v - cv)
      if (fora < 0.01) return 0
      const [cosseno, seno] = [(u - cu) / fora, (v - cv) / fora]
      const p = 1 / (fora * fora + 4) ** 2
      const nasce = preso(fora / NASCE_A_PREGA, 0, 1)
      soma += p * nasce * ruido((cv * cosseno - cu * seno) * PREGAS_POR_PX + LEQUE_DA_QUINA * cosseno + t.n, LEQUE_DA_QUINA * seno + t.n * 0.7 + fora * 0.02)
      peso += p
    }
    return (peso === 0 ? 0 : (soma / peso) * 2.6 * pregas) + ruido(x * 0.09 + sem * 2.1, y * 0.09) * pregas
  }
}

/** Um onde o ponto está em cima de um tampo, zero fora: a quina do pano tem um px de volta. */
function emCimaDeTampo(tampos: readonly Tampo[]): Altura {
  const prontos = tampos.map((t) => ({ ...t, co: Math.cos(t.ang), si: Math.sin(t.ang) }))
  return (x, y) => {
    let cheio = 0
    for (const { x: cx, y: cy, a, b, co, si } of prontos) {
      const [dx, dy] = [x - cx, y - cy]
      const dentro = Math.min(a - Math.abs(dx * co + dy * si), b - Math.abs(dy * co - dx * si))
      cheio = Math.max(cheio, preso(dentro + 0.5, 0, 1))
    }
    return cheio
  }
}

/** Estende o pano e tira a luz dele. */
function estendida(q: Estendida, luz: Ponto): { grade: Grade; h: Float32Array; clara: Float32Array } {
  const { beira, peso = 0 } = q
  const [x0, y0] = [Math.floor(beira.b[0]) - 4, Math.floor(beira.b[1]) - 4]
  const [W, H] = [Math.ceil(beira.b[2]) + 5 - x0, Math.ceil(beira.b[3]) + 5 - y0]
  const grade: Grade = { x0, y0, W, H }
  const dentro = new Uint8Array(W * H)
  const apoio = new Float32Array(W * H)
  const teto = new Float32Array(W * H).fill(Infinity)
  const h = new Float32Array(W * H)
  const apoios = [...q.tampos.map(apoioDoTampo), ...q.vincos.map(apoioDoVinco)]
  for (let j = 1; j < H - 1; j += 1) {
    for (let i = 1; i < W - 1; i += 1) {
      const [x, y] = [x0 + i, y0 + j]
      if (beira.d(x, y) > 0) continue
      const k = j * W + i
      dentro[k] = 1
      let alto = 0
      for (const f of apoios) alto = Math.max(alto, f(x, y))
      apoio[k] = alto
      h[k] = alto
      for (const aperto of q.apertos ?? []) if (distanciaAoTraco(x, y, aperto.pontos) < MEIA_CORDA) teto[k] = Math.max(alto, aperto.alto)
    }
  }
  for (let v = 0; v < VOLTAS; v += 1) {
    for (let k = W; k < W * (H - 1); k += 1) {
      if (dentro[k] === 0) continue
      const novo = h[k] + PASSA_DA_MEDIA * ((h[k - 1] + h[k + 1] + h[k - W] + h[k + W] - peso) / 4 - h[k])
      h[k] = novo < apoio[k] ? apoio[k] : novo > teto[k] ? teto[k] : novo
    }
  }
  const prega = pregasDaQueda(q)
  const tampo = emCimaDeTampo(q.tampos)
  const macia = borrada(h, dentro, grade, 1)
  for (let k = 0; k < h.length; k += 1) {
    if (dentro[k] === 0) continue
    // No tampo o pano assenta e a prega some; no meio da ladeira ela é inteira.
    const solto = preso((macia[k] - apoio[k]) / 2.5, 0, 1)
    h[k] = macia[k] + prega(x0 + (k % W), y0 + Math.floor(k / W)) * (0.2 + 0.8 * solto)
  }
  const longe = borrada(h, dentro, grade, VIZINHANCA)
  const clara = new Float32Array(W * H)
  for (let k = W; k < W * (H - 1); k += 1) {
    if (dentro[k] === 0) continue
    // Na beira a ladeira é a do lado de dentro: medida com o chão, ela riscava o pano de branco.
    const em = (q1: number): number => (dentro[q1] === 1 ? h[q1] : h[k])
    const gx = (em(k + 1) - em(k - 1)) / (dentro[k + 1] + dentro[k - 1] === 2 ? 2 : 1)
    const gy = (em(k + W) - em(k - W)) / (dentro[k + W] + dentro[k - W] === 2 ? 2 : 1)
    const c = claridade(luz, gx, gy)
    clara[k] = c * (c > 0 ? PESO_DA_CLARA : PESO_DA_ESCURA) - A_PIQUE * preso(Math.hypot(gx, gy), 0, 1) + CLARO_DO_TAMPO * tampo(x0 + (k % W), y0 + Math.floor(k / W)) + preso((h[k] - longe[k]) * PESO_DO_VALE, -VALE_NO_MAXIMO, VALE_NO_MAXIMO)
  }
  // Um nada de borrão na luz pronta: sem ele a crista que corre atravessada à malha saía em escadinha.
  clara.set(borrada(clara, dentro, grade, 1))
  // Dois px para fora da beira, para a leitura entre quatro vizinhos não puxar o zero do chão.
  for (let volta = 0; volta < 2; volta += 1) {
    const cheio = Uint8Array.from(dentro)
    for (let k = W + 1; k < W * (H - 1) - 1; k += 1) {
      if (cheio[k] === 1) continue
      let [soma, alto, n] = [0, 0, 0]
      for (const v of [k - 1, k + 1, k - W, k + W]) {
        if (cheio[v] === 0) continue
        soma += clara[v]
        alto += h[v]
        n += 1
      }
      if (n === 0) continue
      clara[k] = soma / n
      h[k] = alto / n
      dentro[k] = 1
    }
  }
  return { grade, h, clara }
}

/** O pano estendido; a conta só é feita quando alguém pergunta por ele. */
export function malhaDaLona(c: ContextoDoMovel, q: Estendida): Malha {
  let feita: ReturnType<typeof estendida> | undefined
  const malha = (): ReturnType<typeof estendida> => (feita ??= estendida(q, luzNaCoisa(c.giro, 0)))
  return {
    alto: (x, y) => { const { grade, h } = malha(); return ler(grade, h, x, y) },
    luz: (x, y) => { const { grade, clara } = malha(); return ler(grade, clara, x, y) },
  }
}

// ---------- a pintura ----------

export interface Gasto {
  /** A mancha amarela: o meio e os raios (px). */
  readonly manchas: readonly (readonly [number, number, number, number])[]
  /** Os furos de beira queimada: o meio e o raio (px). */
  readonly furos: readonly (readonly [number, number, number])[]
}

/** A sombra esfria e escurece até aqui. O verde cai junto com o vermelho: só o vermelho caindo, o pano cru esverdeava. */
const PISO_DA_SOMBRA = 0.47
const ESFRIA = 0.1
/** A bainha: a que distância da beira corre a costura (px). */
const BAINHA = 2.5

/** A cara da lona: o fio do pano, a luz da malha, a bainha, a mancha e os furos. */
export function caraDaLona(malha: Malha, beira: Forma, { manchas, furos }: Gasto, sem: number): Risco {
  const trama = fio(sem)
  return (px, py, s, escala) => {
    for (const [x, y, rx, ry] of manchas) {
      const longe = Math.hypot((px - x) / rx, (py - y) / ry) + ruido(px * 0.16 + sem, py * 0.16) * 0.62
      if (longe >= 1) continue
      // A água suja seca na beira da mancha: ali ela é mais forte.
      tingir(s, SUJEIRA, 0.34 * preso((1 - longe) * 3.4, 0, 1) + 0.2 * preso(1 - Math.abs(longe - 0.86) / 0.12, 0, 1))
    }
    trama(px, py, s, escala)
    const d = beira.d(px, py)
    let l = s[3] + malha.luz(px, py) - 0.13 * traco(d + BAINHA, 0.36, escala)
    if (d > -BAINHA) l += 0.03
    for (const [x, y, r] of furos) {
      const longe = Math.hypot(px - x, py - y) * (1 + ruido(px * 0.7 + x, py * 0.7 + y) * 0.5) - r
      if (longe > 2.6) continue
      tingir(s, BEIRA_QUEIMADA, 0.7 * preso(1 - longe / 2.6, 0, 1))
      const fura = preso(-longe * escala + 0.5, 0, 1)
      tingir(s, ESCURO_DA_LONA, fura)
      l = l * (1 - fura) - 0.14 * fura
    }
    if (l >= 0) {
      s[3] = l
      semEstourar(s)
      return
    }
    const k = PISO_DA_SOMBRA * (1 - Math.exp(l / PISO_DA_SOMBRA))
    s[3] = -k
    s[0] *= 1 - k * ESFRIA
    s[1] *= 1 - k * ESFRIA * 0.7
    s[2] *= 1 + k * ESFRIA
  }
}

/** O pano do lado do avesso (a aba de um rasgo): mais claro e sem a sujeira. */
export const avessoDaLona = (m: MaterialDaPeca): MaterialDaPeca => liso(misturar(corDaLona(m), [0xd6, 0xcb, 0xae], 0.45))

/** Os pontos macios de um rasgo ou de uma aba. */
export const contornoMacio = (pontos: readonly Ponto[]): Forma => poligono(curva(pontos, 3, true))
