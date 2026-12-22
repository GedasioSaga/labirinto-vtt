/**
 * A LASCA DE ROCHA vista de cima (22/12/2026; não é carimbo): a peça comprida e pontuda das lascas (`lascasDeRocha.ts`).
 *
 * Cada lasca sai de um MOLDE escrito à mão, deitado ao longo de um eixo: só o contorno torto. Por dentro corre uma
 * CRISTA do pé à ponta, e ela reparte a pedra: para o lado da luz o tampo e um flanco claro, para o outro lado uma face
 * escura e larga. É a face escura que diz, de cima, que a lasca tem grossura. A luz não gira: girada, a mesma lasca
 * troca de lado claro.
 *
 * Por que não a rocha de planos do rochedo (`_rochaGrande.ts`): lá o contorno é sempre convexo e as arestas são retas. A
 * lasca precisa da ponta rasgada, da crista quebrada e das camadas que correm no comprido.
 *
 * O que não deu certo: três faixas iguais com fio claro em toda quebra liam como veio de mármore, e o contorno cheio de
 * pontos, como folha ou pétala. Hoje só a crista brilha, em trechos, e o contorno é de retas compridas.
 */
import { hash } from '../../texturas/ruido'
import { poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { corDaLuz } from './_rochaGrande'

const GRAU = Math.PI / 180

// ---------- os moldes ----------

/**
 * O contorno, da esquerda do pé até a ponta e de volta pela direita: [ao longo (0 = pé, 1 = ponta), de lado (-1 a 1;
 * negativo = a esquerda de quem olha para a ponta)].
 */
type MoldeDaLasca = readonly Ponto[]

const MOLDES: readonly MoldeDaLasca[] = [
  // 0, lança: larga a um terço do pé, com um dente na ponta.
  [[0, -0.28], [0.06, -0.78], [0.27, -1], [0.34, -0.94], [0.66, -0.58], [0.86, -0.36], [1, 0], [0.925, 0.14], [0.94, 0.3], [0.8, 0.4], [0.55, 0.8], [0.47, 0.78], [0.33, 1], [0.1, 0.8], [0.03, 0.3]],
  // 1, cunha: o pé largo e os lados quase retos.
  [[0, -0.42], [0.04, -1], [0.16, -0.96], [0.5, -0.62], [0.53, -0.48], [0.83, -0.26], [1, 0.02], [0.88, 0.16], [0.74, 0.24], [0.71, 0.42], [0.42, 0.72], [0.14, 1], [0.03, 0.86], [0.055, 0.2]],
  // 2, losango: o meio largo e as duas pontas finas.
  [[0, -0.1], [0.16, -0.62], [0.4, -1], [0.47, -0.98], [0.74, -0.56], [0.9, -0.3], [1, -0.03], [0.94, 0.1], [0.96, 0.22], [0.78, 0.5], [0.5, 1], [0.42, 0.98], [0.18, 0.62], [0.06, 0.34]],
  // 3, partida: a ponta quebrada de través, em três dentes.
  [[0, -0.36], [0.05, -0.9], [0.3, -1], [0.62, -0.78], [0.83, -0.66], [0.97, -0.36], [0.91, -0.22], [1, -0.02], [0.885, 0.06], [0.9, 0.3], [0.77, 0.36], [0.58, 0.78], [0.22, 1], [0.05, 0.74], [0.025, 0.15]],
  // 4, presa: o eixo entorta para um lado.
  [[0, -0.46], [0.07, -0.95], [0.22, -1], [0.5, -0.66], [0.72, -0.16], [0.9, 0.36], [1, 0.82], [0.9, 0.76], [0.74, 0.72], [0.5, 0.9], [0.24, 1], [0.08, 0.82], [0.02, 0.36]],
  // 5, degrau: um lado perdeu uma lasca comprida no meio do caminho.
  [[0, -0.26], [0.05, -0.86], [0.22, -1], [0.47, -0.9], [0.5, -0.52], [0.76, -0.38], [1, 0], [0.93, 0.16], [0.73, 0.4], [0.62, 0.46], [0.42, 0.92], [0.24, 1], [0.07, 0.76], [0.03, 0.3]],
  // 6, agulha: estreita desde o pé.
  [[0, -0.5], [0.04, -1], [0.2, -0.9], [0.6, -0.5], [1, 0], [0.8, 0.28], [0.62, 0.42], [0.57, 0.62], [0.3, 0.9], [0.14, 1], [0.03, 0.7]],
  // 7, bico duplo: a ponta abre em duas.
  [[0, -0.32], [0.06, -0.86], [0.28, -1], [0.6, -0.8], [0.93, -0.48], [0.87, -0.28], [0.79, -0.12], [0.9, 0.02], [1, 0.2], [0.84, 0.34], [0.6, 0.66], [0.34, 1], [0.12, 0.84], [0.025, 0.28]],
]

// ---------- a lasca ----------

export interface LascaEscrita {
  /** O pé, em px, sem o giro. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai (graus; 0 = direita, 90 = embaixo), sem o giro. */
  readonly rumo: number
  readonly comprimento: number
  readonly largura: number
  /** Qual dos `MOLDES`, e se ele entra espelhado. */
  readonly molde: number
  readonly vira?: boolean
  /** Quanto ela sobe do pé à ponta: 0 = deitada; 0,5 = fincada, com a ponta no ar. */
  readonly sobe?: number
}

/** Px entre dois valores de uma linha guardada em tabela, ao longo da lasca. */
const PASSO_DA_LINHA = 1.5

function ler(valores: Float64Array, a: number): number {
  const p = a / PASSO_DA_LINHA
  if (p <= 0) return valores[0]
  const fim = valores.length - 1
  if (p >= fim) return valores[fim]
  const i = Math.floor(p)
  return valores[i] + (valores[i + 1] - valores[i]) * (p - i)
}

/** Uma quebra de través: onde passa (px do pé), quanto entorta por px de lado e a luz do plano que vem depois dela. */
interface Quebra {
  readonly onde: number
  readonly torta: number
  readonly luz: number
}

/** Uma faixa comprida: a luz do primeiro plano e as quebras que vêm depois dele, do pé para a ponta. */
interface Faixa {
  readonly luz: number
  readonly quebras: readonly Quebra[]
}

/** Uma mordida na crista: o triângulo de meio-tom que desce para a face escura, onde a quina lascou. */
interface Mordida {
  readonly onde: number
  readonly meia: number
  readonly funda: number
  /** Quanto o bico do triângulo foge do meio, por px. */
  readonly torta: number
  readonly luz: number
}

/** Um fio de camada: a risca fina no comprido, na face escura (`lado` 0 a 1, da crista à beira) ou no tampo (negativo). */
interface Fio {
  readonly de: number
  readonly ate: number
  readonly lado: number
  readonly torto: number
  readonly forca: number
}

export interface LascaPronta {
  readonly forma: Forma
  readonly x: number
  readonly y: number
  readonly co: number
  readonly si: number
  readonly numero: number
  /** 1 = a face escura está à direita da crista; -1, à esquerda. */
  readonly escura: number
  /** De lado (px, com a face escura para o positivo): a crista, a dobra do tampo com o flanco claro e a beira escura. */
  readonly crista: Float64Array
  readonly dobra: Float64Array
  readonly beira: Float64Array
  /** Até onde vai a face partida do pé (px), na crista, e quanto ela entorta por px de lado. */
  readonly talho: number
  readonly talhoTorto: number
  readonly luzDoTalho: number
  readonly clara: Faixa
  readonly tampo: Faixa
  readonly fundo: Faixa
  readonly mordidas: readonly Mordida[]
  readonly fios: readonly Fio[]
}

/** Quanto a pedra treme, em fração do comprimento e da meia largura: o mesmo molde não sai duas vezes igual. */
const TREME_AO_LONGO = 0.022
const TREME_DE_LADO = 0.08
/** A beira roída do contorno, em px. */
const ROIDA = 0.6
/** Fora desta folga (px) o contorno só precisa dizer que está longe. */
const FOLGA_DO_CONTORNO = 7
/** Que parte da largura é a face escura, e quanto a crista foge dela em cada quebra. */
const FACE_ESCURA = 0.42
const FOGE_A_CRISTA = 0.13
/** Que parte do lado claro é o tampo; o resto é o flanco que cai para a luz. */
const TAMPO = 0.56

/** Do molde à lasca na tela, com o giro do carimbo. */
export function fazerLasca(e: LascaEscrita, giro: number, numero: number): LascaPronta {
  const sorte = (i: number, salto: number): number => hash(i, numero, 9300 + salto)
  const L = e.comprimento
  const M = e.largura / 2
  const vira = e.vira === true ? -1 : 1
  const rumo = e.rumo * GRAU + giro
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const x = e.x * Math.cos(giro) - e.y * Math.sin(giro)
  const y = e.x * Math.sin(giro) + e.y * Math.cos(giro)
  // A face escura é a que olha contra a luz. Com a lasca no rumo da luz os dois lados empatam, e fica a que olha para baixo.
  const direitaNaLuz = -si * LUZ_X + co * LUZ_Y
  const escura = Math.abs(direitaNaLuz) > 0.12 ? (direitaNaLuz < 0 ? 1 : -1) : co >= 0 ? 1 : -1
  const deCara = Math.abs(direitaNaLuz)
  const pontaNaLuz = co * LUZ_X + si * LUZ_Y
  const sobe = e.sobe ?? 0

  const pontos = MOLDES[e.molde % MOLDES.length].map(([a, l], i): Ponto => [
    a * L + (sorte(i, 1) - 0.5) * 2 * TREME_AO_LONGO * L * (a > 0.96 ? 0 : 1),
    (l + (sorte(i, 2) - 0.5) * 2 * TREME_DE_LADO * (a > 0.85 ? 0.4 : 1)) * M * vira,
  ])

  // ---------- as linhas que correm do pé à ponta ----------
  const passos = Math.ceil(L / PASSO_DA_LINHA) + 1
  const crista = new Float64Array(passos)
  const dobra = new Float64Array(passos)
  const beira = new Float64Array(passos)
  // A crista anda em retas, de quebra em quebra; no meio delas só treme.
  const nos = [0, 0.12 + 0.1 * sorte(0, 3), 0.3 + 0.1 * sorte(1, 3), 0.5 + 0.12 * sorte(2, 3), 0.74 + 0.12 * sorte(7, 3), 1]
  const foge = nos.map((_, i) => (i === nos.length - 1 ? 0 : (((i % 2 === 0 ? 1 : -1) * (sorte(9, 3) > 0.5 ? 1 : -1) * (0.45 + 0.55 * sorte(i, 4))) * FOGE_A_CRISTA)))
  const treme = Math.min(1, M / 16)
  for (let i = 0; i < passos; i += 1) {
    const a = Math.min(L * 0.995, i * PASSO_DA_LINHA)
    let menor = Infinity
    let maior = -Infinity
    for (let k = 0; k < pontos.length; k += 1) {
      const [ax, ay] = pontos[k]
      const [bx, by] = pontos[(k + 1) % pontos.length]
      if (ax > a === bx > a) continue
      const l = (ay + ((by - ay) * (a - ax)) / (bx - ax)) * escura
      menor = Math.min(menor, l)
      maior = Math.max(maior, l)
    }
    if (menor > maior) {
      menor = 0
      maior = 0
    }
    const t = a / L
    let k = 0
    while (k < nos.length - 2 && t > nos[k + 1]) k += 1
    const onde = FACE_ESCURA + foge[k] + ((foge[k + 1] - foge[k]) * (t - nos[k])) / (nos[k + 1] - nos[k])
    beira[i] = maior
    crista[i] = maior - (maior - menor) * onde + (ruido(a * 0.16 + numero * 3.7, numero * 1.9) * 0.8 + ruido(a * 0.5 + numero, 40 + numero * 2.3) * 0.7) * treme
    dobra[i] = crista[i] - (crista[i] - menor) * (TAMPO + 0.2 * (sorte(3, 3) - 0.5)) + ruido(a * 0.12 + 70 + numero * 2.1, numero) * 1.2 * treme
  }

  // ---------- a luz de cada plano ----------
  // A ponta no ar vira o corpo todo: apontada para a luz ele escurece, apontada contra ela clareia.
  const tomba = -pontaNaLuz * (0.04 + 0.2 * sobe)
  /** Parte uma faixa em planos: as quebras caem em lugares sorteados, uma mais clara e a outra mais escura. */
  const partir = (base: number, quantas: number, varia: number, salto: number): Faixa => {
    const comeca = sorte(1, salto) > 0.5 ? 1 : -1
    return {
      luz: base - comeca * varia * 0.4,
      quebras: Array.from({ length: quantas }, (_, i): Quebra => ({
        onde: L * (0.18 + (0.66 * (i + 0.2 + 0.6 * sorte(i, salto + 1))) / quantas),
        torta: (sorte(i, salto + 2) - 0.5) * 2.4,
        luz: base + (i % 2 === 0 ? comeca : -comeca) * varia * (0.4 + 0.6 * sorte(i, salto + 3)),
      })),
    }
  }
  const miuda = L < 34
  const clara = partir(0.78 + 0.16 * deCara + tomba, miuda ? 0 : 1, 0.1, 10)
  const tampo = partir(0.61 + 0.05 * deCara + tomba, miuda ? 0 : 1 + Math.round(sorte(4, 3)), 0.13, 20)
  const fundo = partir(0.2 - 0.17 * deCara + tomba, miuda ? 0 : 2, 0.13, 30)
  const mordidas = Array.from({ length: miuda ? 0 : 1 + Math.round(sorte(0, 40) * 1.4) }, (_, i): Mordida => {
    const meia = (5 + 6 * sorte(i, 42)) * treme
    return { onde: L * (0.2 + (0.6 * (i + sorte(i, 41))) / 2), meia, funda: meia * (0.7 + 0.5 * sorte(i, 43)), torta: (sorte(i, 44) - 0.5) * 1.4, luz: fundo.luz + (tampo.luz - fundo.luz) * (0.32 + 0.3 * sorte(i, 45)) }
  })
  const fios = Array.from({ length: miuda ? 0 : 4 }, (_, i): Fio => {
    const de = L * (0.03 + 0.55 * sorte(i, 50))
    return { de, ate: Math.min(L * 0.97, de + L * (0.18 + 0.36 * sorte(i, 51))), lado: i < 2 ? 0.3 + 0.45 * sorte(i, 52) : -0.35 - 0.8 * sorte(i, 52), torto: (sorte(i, 53) - 0.5) * 0.4, forca: (i < 2 ? 0.12 : 0.07) + 0.07 * sorte(i, 54) }
  })

  // ---------- a silhueta ----------
  const contorno = poligono(pontos)
  const [cx0, cy0, cx1, cy1] = contorno.b
  const naTela = pontos.map(([a, l]): Ponto => [x + a * co - l * si, y + a * si + l * co])
  const xs = naTela.map((q) => q[0])
  const ys = naTela.map((q) => q[1])
  const forma: Forma = {
    b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    d(px, py) {
      const dx = px - x
      const dy = py - y
      const a = dx * co + dy * si
      const l = -dx * si + dy * co
      // Longe da pedra basta a distância até a caixa deitada dela: a lasca em diagonal ocupa um terço da caixa da tela.
      const fora = Math.max(cx0 - a, a - cx1, cy0 - l, l - cy1)
      if (fora > FOLGA_DO_CONTORNO) return fora
      const d = contorno.d(a, l)
      // A beira só perde pedra, nunca ganha: a caixa continua valendo.
      return d > 4 || d < -4 ? d : d + ROIDA * (0.5 + ruido(a * 0.21 + numero * 7, l * 0.21) * 0.8 + ruido(a * 0.6, l * 0.6 + numero * 3) * 0.4)
    },
  }
  // A face do pé olha para trás: clara quando a ponta foge da luz.
  const luzDoTalho = 0.4 - 0.36 * pontaNaLuz
  return { forma, x, y, co, si, numero, escura, crista, dobra, beira, talho: L * (0.07 + 0.06 * sorte(5, 3)), talhoTorto: (sorte(6, 3) - 0.5) * 0.5, luzDoTalho, clara, tampo, fundo, mordidas, fios }
}

// ---------- a pintura ----------

/** Meia largura do fio de luz na crista, em px, e a força dele no trecho vivo. */
const FIO = 1.1
const LUZ_DO_FIO = 0.3
/** Quanto do grão e do pontilhado da pedra dos móveis fica. */
const GRAO = 0.55
const PONTILHADO = 0.4
/** Quanto a cor desbota onde a crista brilha: só clareada, a pedra quente ia ao laranja. */
const DESBOTA_NA_CRISTA = 0.9

/** De 0 a 1 em um pixel, com a passagem na linha `d = 0`. */
const passagem = (d: number, escala: number): number => Math.max(0, Math.min(1, 0.5 + d * escala))

function luzDaFaixa(f: Faixa, a: number, l: number, escala: number): number {
  let { luz } = f
  for (const q of f.quebras) luz += (q.luz - luz) * passagem((a - q.onde - q.torta * l) / Math.sqrt(1 + q.torta * q.torta), escala)
  return luz
}

/**
 * A lasca pintada: os planos, a crista viva em trechos, as mordidas, os fios de camada e o grão da pedra dos móveis.
 * `camadas` é a força do que corre no comprido (de 0 a 1): inteira, a pedra cor de terra lia como lasca de lenha.
 */
export function texturaDaLasca(p: LascaPronta, escada: EscadaDaPedra, camadas = 1): Textura {
  const grao = texturaDaClasse('pedra')
  const { co, si } = p
  const r1 = p.numero * 17.3
  const r2 = p.numero * 5.1
  return (u, v, x, y, peca, s, escala) => {
    const dx = x - p.x
    const dy = y - p.y
    const a = dx * co + dy * si
    const l = (-dx * si + dy * co) * p.escura
    const crista = ler(p.crista, a)
    const daCrista = l - crista
    // O lado claro: o flanco que cai para a luz e o tampo.
    let luz = luzDaFaixa(p.clara, a, l, escala)
    luz += (luzDaFaixa(p.tampo, a, l, escala) - luz) * passagem(l - ler(p.dobra, a), escala)
    // A face escura afunda da crista para a beira.
    const noFundo = passagem(daCrista, escala)
    if (noFundo > 0) {
      const larga = Math.max(2, ler(p.beira, a) - crista)
      luz += (luzDaFaixa(p.fundo, a, l, escala) - 0.13 * Math.min(1, daCrista / larga) - luz) * noFundo
    }
    // A crista: viva em trechos, sumida em outros.
    const viva = Math.max(0, Math.min(1, ruido(a * 0.05 + r2, r1) * 3.4 + 0.62))
    let brilho = Math.max(0, 1 - Math.abs(daCrista + 0.35) / FIO) * viva
    for (const m of p.mordidas) {
      const longe = Math.abs(a - m.onde + daCrista * m.torta) / m.meia + Math.max(0, daCrista) / m.funda - Math.min(0, daCrista) / 1.5
      if (longe > 1.3) continue
      const dentro = passagem((1 - longe) * m.funda * 0.8, escala)
      luz += (m.luz - luz) * dentro
      brilho *= 1 - dentro
    }
    // A face partida do pé corta tudo.
    const doTalho = p.talho + p.talhoTorto * l + ruido(l * 0.3 + r1, r2) * 3 - a
    const noTalho = passagem(doTalho, escala)
    if (noTalho > 0) {
      luz += (p.luzDoTalho + ruido(l * 0.45 + r1, a * 0.12) * 0.22 - luz) * noTalho
      brilho *= 1 - noTalho
    }
    // Os fios de camada, no comprido, seguindo a crista.
    for (const f of p.fios) {
      if (a < f.de || a > f.ate) continue
      const t = (a - f.de) / (f.ate - f.de)
      const larga = f.lado > 0 ? ler(p.beira, a) - crista : crista - ler(p.dobra, a)
      const d = daCrista - larga * (f.lado + f.torto * (t - 0.5)) - ruido(a * 0.2 + f.de, r1) * 0.8
      if (d < -1.4 || d > 2) continue
      const cheio = f.forca * camadas * Math.min(1, 6 * t * (1 - t))
      luz -= cheio * Math.max(0, 1 - Math.abs(d) / 0.75)
      luz += cheio * 0.6 * Math.max(0, 1 - Math.abs(d - 1.1) / 0.8)
    }
    const largo = ruido(x * 0.05 + r1, y * 0.05 + r2)
    const mancha = ruido(x * 0.022 + r2, y * 0.022 + r1)
    luz += ruido(l * 0.42 + r1, a * 0.035 + r2) * (0.08 + 0.09 * noFundo) * camadas + largo * (0.09 + 0.12 * (1 - camadas)) + mancha * 0.1
    if (grao !== null) grao(u, v, x, y, peca, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    corDaLuz(escada, luz, s)
    // A pedra puxa um nada para o quente num lado e para o frio no outro.
    const morna = (mancha - largo * 0.6) * 7
    s[0] += morna
    s[1] += morna * 0.3
    s[2] -= morna
    if (brilho <= 0) return
    brilho *= LUZ_DO_FIO
    s[3] += brilho
    const media = (s[0] + s[1] + s[2]) / 3
    for (let i = 0; i < 3; i += 1) s[i] += (media - s[i]) * brilho * DESBOTA_NA_CRISTA
  }
}
