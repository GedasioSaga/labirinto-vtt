/**
 * ABÓBORAS vistas de cima (22/12/2026, item 16 do goal, família "Horta e quintal"): a abóbora colhida, no chão da horta, na
 * porta da casa, na feira e na festa. Esta é a versão UMA; as outras cinco (o par, o monte de sete, na rama e as duas
 * acesas) estão em `versoes/aboborasVersoes.ts` e usam a mesma `porAbobora`.
 *
 * COMO LÊ A 25% DE ZOOM: uma bola laranja repartida em gajos, com o ponto verde do cabo no meio e a sombra mole embaixo. É a
 * repartição em gajos, e não a cor, que a separa da laranja, da bola e do pufe.
 *
 * POR QUE É ASSIM: a abóbora é uma ESFERA de verdade (achatada, com os gomos saindo do cabo), e cada pixel sabe em que gomo
 * está. Por isso ela tomba: com o cabo virado para o lado, os gomos se fecham lá na beira, e a careta fica achatada onde
 * tem de ficar, sem se desenhar a perspectiva. A cor vem de uma escada que passa pelo queimado na sombra.
 *
 * O QUE NÃO SERVIU: gomos iguais em leque (liam como flor ou como gajo de tangerina: agora cada um tem a largura dele); o
 * cabo no centro exato, reto (lia como botão: ele sai torto e nenhuma fica bem em pé).
 *
 * Sem lugar de material: a cor é da fruta. Tudo cresce por igual com a pegada (`noTamanho`).
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipse, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from './motor'
import { curvaMole, degrausDaLuz, porTalo, type Escada } from './apoioDaHortaEQuintal'
import { porDegrau } from './apoioDasCercas'
import { claridade, liso, luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'

/** A pegada de partida, em px (1,4 x 1,1 casas): todas as versões são desenhadas nela. */
export const PARTIDA: Ponto = [78.4, 61.6]
/** O escuro levantado: o do fundo do sulco, e não o avermelhado da nogueira. */
export const ESCURO_DA_ABOBORA: Rgb = [0x50, 0x34, 0x26]

/** A casca, da sombra ao brilho: ela escurece pelo queimado, e não pelo marrom. */
export const LARANJA: Escada = [[0x5f, 0x36, 0x24], [0x8a, 0x4a, 0x2a], [0xa9, 0x5e, 0x34], [0xc6, 0x76, 0x40], [0xd6, 0x8f, 0x50], [0xe0, 0xa9, 0x68], [0xea, 0xc9, 0x9a]]
/** O cabo, seco e quinado, e o corte claro da ponta dele. */
const CABO: Escada = [[0x41, 0x47, 0x31], [0x59, 0x63, 0x3e], [0x6f, 0x7d, 0x4b], [0x8c, 0x98, 0x60], [0xa9, 0xb0, 0x7c]]
const CORTE_DO_CABO: Rgb = [0xc3, 0xbd, 0x8e]

const VOLTA = Math.PI * 2

// ---------- a esfera de gomos ----------

export interface Abobora {
  /** O meio (px) e o raio no bojo. */
  readonly x: number
  readonly y: number
  readonly r: number
  readonly gomos: number
  /** Quanto o cabo saiu do alto (rad; 0 = em pé, 1,2 = deitada de lado) e para onde ele pende. */
  readonly tomba?: number
  readonly rumo?: number
  /** Degraus de luz a mais: as de cima do monte são mais claras. */
  readonly claro?: number
  readonly casca?: Escada
  /** Para onde o cabo entorta (rad) e o comprimento dele, em raios (0 = sem cabo). */
  readonly caboPara?: number
  readonly cabo?: number
  readonly sem: number
}

/** O que se sabe de um ponto da casca. */
export interface PontoDaCasca {
  /** A altura (px), o ângulo até o cabo (rad) e a volta em torno dele (rad; 0 = o lado para onde ele pende). */
  alto: number
  ateOCabo: number
  volta: number
  /** Px até o sulco mais perto, e de 0 (no sulco) a 1 (no alto do gomo). */
  doSulco: number
  noGomo: number
  gomo: number
}

export interface Casca {
  readonly forma: Forma
  /** Lê o ponto (px a partir do meio da abóbora) e guarda em `saida`. */
  readonly ler: (dx: number, dy: number, saida: PontoDaCasca) => void
}

const PASSOS = 240
/** O achatado da abóbora, o quanto o gomo sobe e a cova do cabo, em raios. */
const ALTO = 0.74
const GOMO = 0.115
const COVA = 0.24
const LARGURA_DA_COVA = 0.36
/** Deitada, ela mostra que é mais baixa do que larga. */
const DEITADA = 0.84

/** A casca de uma abóbora: a conta de esfera, com os gomos em tabela. */
export function cascaDa(q: Abobora): Casca {
  const { r, sem, gomos } = q
  const [tomba, rumo] = [q.tomba ?? 0, q.rumo ?? 0]
  const [ct, st, cr, sr] = [Math.cos(tomba), Math.sin(tomba), Math.cos(rumo), Math.sin(rumo)]
  // Os sulcos: nenhum gomo tem a largura do vizinho.
  const sulcos = Array.from({ length: gomos }, (_, i) => ((i + 0.42 * (hash(i, sem, 751) - 0.5)) / gomos) * VOLTA)
  const [longe, meia, qual] = [new Float32Array(PASSOS + 1), new Float32Array(PASSOS + 1), new Uint8Array(PASSOS + 1)]
  for (let i = 0; i <= PASSOS; i += 1) {
    const a = (i / PASSOS) * VOLTA
    for (let k = 0; k < gomos; k += 1) {
      const de = sulcos[k]
      const ate = k + 1 < gomos ? sulcos[k + 1] : sulcos[0] + VOLTA
      const aqui = de + ((((a - de) % VOLTA) + VOLTA) % VOLTA)
      if (aqui > ate) continue
      longe[i] = Math.min(aqui - de, ate - aqui)
      meia[i] = (ate - de) / 2
      qual[i] = k
      break
    }
  }
  /** Lê a direção (x, y, z) na esfera; devolve quanto a casca sobe ou desce ali, em raios. */
  const naEsfera = (x: number, y: number, z: number, saida: PontoDaCasca): number => {
    const c = x * st * cr + y * st * sr + z * ct
    const a = x * ct * cr + y * ct * sr - z * st
    const b = -x * sr + y * cr
    const raio = Math.sqrt(a * a + b * b)
    const volta = Math.atan2(b, a)
    const t = (volta < 0 ? volta / VOLTA + 1 : volta / VOLTA) * PASSOS
    const i = Math.min(PASSOS - 1, Math.floor(t))
    const doSulco = longe[i] + (longe[i + 1] - longe[i]) * (t - i)
    const noGomo = Math.min(1, doSulco / meia[i])
    const ateOCabo = Math.atan2(raio, c)
    saida.volta = volta
    saida.ateOCabo = ateOCabo
    saida.doSulco = doSulco * raio * r
    saida.noGomo = noGomo
    saida.gomo = qual[i]
    const cova = ateOCabo / LARGURA_DA_COVA
    return -GOMO * Math.min(1, raio * 1.3) * (1 - noGomo) * (1 - noGomo) - (cova < 2.6 ? COVA * Math.exp(-cova * cova) : 0)
  }
  // A beira, em tabela: a sombra no chão pergunta por ela várias vezes por pixel.
  const solto: PontoDaCasca = { alto: 0, ateOCabo: 0, volta: 0, doSulco: 0, noGomo: 0, gomo: 0 }
  const beira = Float32Array.from({ length: PASSOS + 1 }, (_v, i) => {
    const a = ((i % PASSOS) / PASSOS) * VOLTA
    const [x, y] = [Math.cos(a), Math.sin(a)]
    const [ao, atraves] = [x * cr + y * sr, y * cr - x * sr]
    const curto = Math.sqrt(ct * ct + (DEITADA * st) ** 2)
    const oval = 1 / Math.sqrt((ao / curto) ** 2 + atraves * atraves)
    return r * oval * (1 + naEsfera(x, y, 0, solto) * 0.95 + 0.05 * ruido(x * 1.4 + sem, y * 1.4 + sem * 0.7))
  })
  const beiraEm = (a: number): number => {
    const t = (a < 0 ? a / VOLTA + 1 : a / VOLTA) * PASSOS
    const i = Math.min(PASSOS - 1, Math.floor(t))
    return beira[i] + (beira[i + 1] - beira[i]) * (t - i)
  }
  const folga = r * 1.04 + 0.5
  return {
    forma: {
      b: [q.x - folga, q.y - folga, q.x + folga, q.y + folga],
      d(x, y) {
        const [dx, dy] = [x - q.x, y - q.y]
        const h = Math.sqrt(dx * dx + dy * dy)
        return h < r * 0.62 ? h - r * 0.75 : h - beiraEm(Math.atan2(dy, dx))
      },
    },
    ler(dx, dy, saida) {
      const h = Math.sqrt(dx * dx + dy * dy)
      const borda = beiraEm(Math.atan2(dy, dx))
      const longeDoMeio = Math.min(0.996, h / borda)
      const k = h > 1e-6 ? longeDoMeio / h : 0
      const sobra = 1 - longeDoMeio * longeDoMeio
      const daCasca = naEsfera(dx * k, dy * k, Math.sqrt(sobra), saida)
      saida.alto = r * (ALTO * Math.sqrt(sobra * (1 + 0.6 * longeDoMeio * longeDoMeio)) + daCasca)
    },
  }
}

// ---------- a pintura ----------

/** O passo da diferença que tira a inclinação (px). */
const PASSO = 0.4
/** O degrau do laranja no plano e quanto o sulco desce dele. */
const TOM_DA_CASCA = 3.15
const FUNDO_DO_SULCO = 2.1
/** O brilho em arco do lado da luz: a que ângulo do cabo, a largura e quantos degraus ele sobe. */
const BRILHO = { onde: 0.9, largo: 0.17, sobe: 1.7 } as const
/** Quantos degraus a bola inteira clareia do lado da luz e apaga do outro: sem isto só os gomos tinham volume. */
const VOLUME = 0.95

/** Mexe no ponto já pintado (o lampião e a careta): recebe a casca lida ali. */
export type PorCima = (p: PontoDaCasca, s: Float32Array, escala: number) => void

function texDaCasca(c: ContextoDoMovel, q: Abobora, casca: Casca, porCima?: PorCima): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const { sem } = q
  const escada = q.casca ?? LARANJA
  const aqui: PontoDaCasca = { alto: 0, ateOCabo: 0, volta: 0, doSulco: 0, noGomo: 0, gomo: 0 }
  const ladoDaLuz = Math.hypot(luz[0], luz[1])
  return (_u, _v, x, y, _p, s, escala) => {
    const [dx, dy] = [x - q.x, y - q.y]
    casca.ler(dx + PASSO, dy, aqui)
    const deX = aqui.alto
    casca.ler(dx, dy + PASSO, aqui)
    const deY = aqui.alto
    casca.ler(dx, dy, aqui)
    const claro = claridade(luz, (deX - aqui.alto) / PASSO, (deY - aqui.alto) / PASSO)
    const { ateOCabo, doSulco, noGomo, gomo, volta } = aqui
    let tom = TOM_DA_CASCA + (q.claro ?? 0) + degrausDaLuz(claro) + 0.75 * (hash(gomo, sem, 752) - 0.5)
    // As estrias finas da casca correm do cabo para o fundo.
    tom += 0.75 * ruido(volta * q.r * 0.42 + sem, ateOCabo * 1.6) + 0.5 * ruido(volta * 2.2 + sem * 3, ateOCabo * 2.4 + 9)
    const sulco = doSulco / (escala < 1.5 ? 1.1 : 0.95)
    tom -= FUNDO_DO_SULCO * passoSuave(0.12, 0.5, ateOCabo) * (sulco < 2.4 ? Math.exp(-sulco * sulco) : 0)
    tom -= 1.3 * passoSuave(0.4, 0.12, ateOCabo)
    // O brilho quebra em cada sulco: um arco inteiro lia como louça.
    const longe = Math.hypot(dx, dy)
    const paraALuz = (dx * luz[0] + dy * luz[1]) / (longe * ladoDaLuz + 1e-6)
    tom += (VOLUME * paraALuz * longe) / q.r
    if (paraALuz > 0.62) {
      const [a, b] = [(ateOCabo - BRILHO.onde) / BRILHO.largo, passoSuave(0.62, 0.93, paraALuz)]
      tom += BRILHO.sobe * Math.exp(-a * a) * b * passoSuave(0.35, 0.85, noGomo)
    }
    porDegrau(s, escada, tom)
    porCima?.(aqui, s, escala)
  }
}

export interface JeitoDaAbobora {
  /** A altura do alto dela até o chão (px), para a sombra; e a sombra que ela faz nas de baixo. */
  readonly alto: number
  readonly projeta?: Projecao
  /** Está em cima de outra: sem contato no chão. */
  readonly noAlto?: true
  readonly porCima?: PorCima
}

/** Uma abóbora inteira: a sombra, a casca e o cabo. */
export function porAbobora(c: ContextoDoMovel, cena: Cena, q: Abobora, jeito: JeitoDaAbobora): void {
  const casca = cascaDa(q)
  // A sombra sai de uma oval: gomo nenhum aparece nela, e a conta é curta.
  const noChao = elipse(q.x, q.y, q.r * 0.97, q.r * 0.95)
  if (jeito.noAlto !== true) cena.sombras.push(contato(elipse(q.x, q.y, q.r * 0.93, q.r * 0.91), 0.4))
  cena.sombras.push({ forma: noChao, z: jeito.alto, suave: 2.2 })
  cena.partes.push(c.peca(casca.forma, liso((q.casca ?? LARANJA)[3]), { bisel: 0, contorno: 0.14, projeta: jeito.projeta, semente: q.sem % 97, textura: texDaCasca(c, q, casca, jeito.porCima) }))
  if (q.cabo !== 0) porCabo(c, cena, q)
}

/** O cabo: o pé em estrela, agarrado na casca, o toco torto e quinado e o corte claro na ponta. */
function porCabo(c: ContextoDoMovel, cena: Cena, q: Abobora): void {
  const { r, sem } = q
  const [tomba, rumo] = [q.tomba ?? 0, q.rumo ?? 0]
  // Onde o polo cai na imagem, já no fundo da cova.
  const saiu = Math.sin(tomba) * r * 0.95
  const [px, py] = [q.x + Math.cos(rumo) * saiu, q.y + Math.sin(rumo) * saiu]
  const achata = Math.max(0.42, Math.cos(tomba))
  const giro = hash(1, sem, 753) * VOLTA
  const pontas = 5 + (sem % 2)
  const naBase = (raio: number, a: number): Ponto => {
    const [u, v] = [Math.cos(a) * raio * achata, Math.sin(a) * raio]
    return [px + u * Math.cos(rumo) - v * Math.sin(rumo), py + u * Math.sin(rumo) + v * Math.cos(rumo)]
  }
  const estrela = Array.from({ length: pontas * 2 }, (_, i): Ponto => {
    const a = giro + ((i + 0.4 * (hash(i, sem, 754) - 0.5)) / (pontas * 2)) * VOLTA
    return naBase(r * (i % 2 === 0 ? 0.25 + 0.06 * hash(i, sem, 755) : 0.145), a)
  })
  cena.partes.push(c.peca(poligono(estrela), liso(CABO[2]), { bisel: 0.9, contorno: 0.14, projeta: { dist: 0.7, forca: 0.36, suave: 0.6 }, semente: sem % 97 }))
  const para = q.caboPara ?? hash(2, sem, 753) * VOLTA
  const comprido = r * (q.cabo ?? 0.44)
  // Deitada, o cabo aparece de comprido, para o lado em que ela pende.
  const [ex, ey] = [Math.cos(rumo) * Math.sin(tomba) * comprido * 0.8, Math.sin(rumo) * Math.sin(tomba) * comprido * 0.8]
  const em = (t: number, vira: number): Ponto => [px + Math.cos(para + vira) * comprido * t + ex * t, py + Math.sin(para + vira) * comprido * t + ey * t]
  const eixo = curvaMole([[px, py], em(0.5, -0.24), em(1, 0.2)], 4)
  const grosso = r * 0.125
  porTalo(c, cena, { pontos: eixo, r: grosso, rDaPonta: grosso * 0.86, escada: CABO, tom: 2.3, sulcos: 4, sem }, { contorno: 0.2, projeta: { dist: r * 0.13, forca: 0.44, suave: 1.1 } })
  const [ax, ay] = eixo[eixo.length - 2]
  const [bx, by] = eixo[eixo.length - 1]
  cena.partes.push(c.peca(elipseGirada(bx, by, grosso * 0.6, grosso * 0.8, Math.atan2(by - ay, bx - ax)), liso(CORTE_DO_CABO), { bisel: 0, contorno: 0.1, semente: sem % 97 }))
}

// ---------- uma ----------

/** A altura da abóbora sozinha (casas): a da ficha. */
export const ALTURA = 0.3

export const montarAboboras: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PARTIDA, (nela) => {
    nela.corDoPiso = ESCURO_DA_ABOBORA
    porAbobora(c, nela, { x: -1, y: -0.5, r: 22.5, gomos: 10, tomba: 0.13, rumo: -2.2, caboPara: 0.35, cabo: 0.5, sem: 31 }, { alto: ALTURA * c.g })
  })
}
