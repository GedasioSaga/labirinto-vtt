/**
 * A PONTA DE CAVERNA vista de cima (22/12/2026; não é carimbo): a peça da estalagmite (`estalagmiteDeCima.ts`).
 *
 * A pedra é escrita em COTAS, como num mapa de montanha: o contorno do pé no chão e, dentro dele, um contorno para cada
 * altura, até o bico. Entre duas cotas vizinhas a conta acha a altura do ponto; da altura saem a face, a quina, a greta e a
 * sombra da ponta nela mesma. Tudo é relevo olhado do alto: não há como uma ponta sair deitada.
 *
 * O bico puxa sempre para o lado da luz, como o tampo da pedra grande e do platô, e NÃO gira com o carimbo. É o mesmo olho
 * para a sala inteira: girando junto, cada ponta tombava para um lado.
 *
 * A conta do relevo é cara: ela é feita uma vez, numa malha miúda, e o pixel só lê.
 */
import { hash } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { corDaLuz, girar, luzDoPlano } from './_rochaGrande'

const GRAU = Math.PI / 180
const entre01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t)

// ---------- a ponta escrita ----------

export interface Cota {
  /** A altura dela: 0 = o chão, 1 = o bico. */
  readonly alto: number
  /** O raio, em fração do raio do pé; na lâmina, a meia largura. */
  readonly raio: number
  /** Na lâmina, o meio comprimento; ausente = o raio. */
  readonly comprido?: number
  /** Tem o mesmo contorno da cota de baixo, menor: entre as duas as faces são chapadas e as quinas, vivas. */
  readonly segue?: true
  /** Quantas quinas tem o contorno, e o quanto uma foge do tamanho da outra; ausentes = os da ponta. */
  readonly quinas?: number
  readonly desigual?: number
  /** Como se desce dela até a cota de baixo: 0 = numa rampa só; 1 = uma parede curta e um patamar. */
  readonly degrau?: number
  /** Em quanto da volta o degrau se perde (0 a 1): ali um andar escorre até o outro. */
  readonly partido?: number
  /** Para que lado o meio dela foge (graus, sem o giro) e quanto (fração do raio do pé). */
  readonly foge?: readonly [rumo: number, quanto: number]
}

export interface PontaEscrita {
  /** O meio do pé, em px, sem o giro. */
  readonly x: number
  readonly y: number
  /** O raio do pé e a altura do bico, em px. Quanto mais alta, mais em pé fica cada face. */
  readonly raio: number
  readonly alto: number
  /** Quanto o bico puxa para o lado da luz, em fração do raio do pé: até 0,6 ele cai dentro da base. */
  readonly puxa: number
  /** Do pé ao bico. */
  readonly cotas: readonly Cota[]
  /** Quantas quinas tem o contorno do pé, e o quanto uma foge do lugar e do tamanho da outra. */
  readonly quinas: number
  readonly desigual: number
  /** Quanto um contorno troca de quinas para o outro: 0 = correm todas até em cima; 1 = cada andar tem as suas. */
  readonly solto: number
  /** O recorte miúdo da beira, em fração do raio: a pedra que pingou. */
  readonly gotas: number
  /** Para onde corre o comprido da lâmina, em graus, sem o giro. */
  readonly eixo?: number
}

// ---------- a volta de uma cota ----------

/** Em quantos rumos a volta de uma cota é guardada. */
const RUMOS = 512
/** Um valor por rumo; os dois do fim repetem o começo, para a conta entre vizinhos não sair da lista. */
type PorRumo = Float32Array

interface CotaPronta {
  readonly x: number
  readonly y: number
  /** Em px de altura. */
  readonly alto: number
  readonly raio: PorRumo
  readonly menor: number
  readonly maior: number
  readonly degrau: PorRumo
  /** O tom de cada face que sobe dela, só onde as faces são chapadas. */
  readonly tom: PorRumo | null
}

export interface PontaPronta {
  readonly cotas: readonly CotaPronta[]
  readonly alto: number
  /** A distância certa até a beira do pé é a radial vezes isto, em cada rumo. */
  readonly inclinada: PorRumo
}

/** Quanto uma quina foge do lugar, em fração do passo entre elas. */
const TORTO = 0.62
/**
 * Quantos rumos vizinhos arredondam a quina: a viva, das faces chapadas, a gasta dos andares e a da tampa de cima, que é
 * lisa: com os vincos correndo até o meio ela lia como concha.
 */
const QUINA_VIVA = 1
const QUINA_GASTA = 2
const QUINA_DA_TAMPA = 14
/** A partir deste raio (px) a cota tem o recorte inteiro. */
const GOTA_INTEIRA = 14
/** O mínimo entre uma cota e a de baixo, em px. */
const FOLGA_DA_COTA = 1.1
/** Quanto o sorteio muda o tom de cada face: duas vizinhas com quase a mesma luz se perdiam uma na outra. */
const TOM_DA_FACE = 0.09

/** O valor guardado no rumo de (dx, dy). */
function naVolta(v: PorRumo, dx: number, dy: number): number {
  let a = Math.atan2(dy, dx) * (RUMOS / VOLTA)
  if (a < 0) a += RUMOS
  const i = a | 0
  return v[i] + (v[i + 1] - v[i]) * (a - i)
}

/** Fecha a volta: cada rumo vira a média dos vizinhos e o começo se repete no fim. */
function fecharAVolta(crua: Float32Array, vizinhos: number): PorRumo {
  const v = new Float32Array(RUMOS + 2)
  for (let i = 0; i < RUMOS; i += 1) {
    let soma = 0
    for (let k = -vizinhos; k <= vizinhos; k += 1) soma += crua[(i + k + RUMOS) % RUMOS]
    v[i] = soma / (2 * vizinhos + 1)
  }
  v[RUMOS] = v[0]
  v[RUMOS + 1] = v[1]
  return v
}

/** A que distância do meio a volta do polígono passa no rumo (dx, dy), e por qual lado dele. */
function noPoligono(cantos: readonly Ponto[], [dx, dy]: Ponto): readonly [longe: number, lado: number] {
  let longe = 0
  let lado = 0
  cantos.forEach(([ax, ay], j) => {
    const [bx, by] = cantos[(j + 1) % cantos.length]
    if (ax * dy - ay * dx < 0 || dx * by - dy * bx < 0) return
    const r = (ax * by - ay * bx) / (dx * (by - ay) - dy * (bx - ax) || 1e-9)
    if (r <= longe) return
    longe = r
    lado = j
  })
  return [longe, lado]
}

/** Do que foi escrito às cotas na tela, com o giro do carimbo. `numero` separa o sorteio de uma ponta do da outra. */
export function fazerPonta(e: PontaEscrita, giro: number, numero: number): PontaPronta {
  const sorte = (i: number, salto: number): number => hash(i, numero, 9500 + salto)
  const [px, py] = girar(giro, [e.x, e.y])
  const eixo = (e.eixo ?? 0) * GRAU + giro
  const rumos = Array.from({ length: RUMOS }, (_, i): Ponto => [Math.cos((i / RUMOS) * VOLTA), Math.sin((i / RUMOS) * VOLTA)])
  /** O contorno da cota `k`, de raio 1. */
  const contornoDa = (n: number, k: number, desigual: number): Ponto[] =>
    Array.from({ length: n }, (_, i) => {
      const lugar = ((sorte(i, 1) - 0.5) * (1 - e.solto) + (sorte(i + k * 37, 2) - 0.5) * e.solto) * TORTO + e.solto * sorte(k, 3)
      const tamanho = (sorte(i, 4) - 0.5) * (1 - e.solto) + (sorte(i + k * 37, 5) - 0.5) * (0.25 + 0.75 * e.solto)
      return girar(((i + lugar) / n) * VOLTA, [1 + tamanho * 2 * desigual, 0])
    })
  const prontas: CotaPronta[] = []
  let contorno: readonly Ponto[] = []
  // O polígono come parte do raio escrito: medido no pé, o que falta volta para todas as cotas.
  let acerto = 1
  e.cotas.forEach((q, k) => {
    if (q.segue !== true) contorno = contornoDa(q.quinas ?? e.quinas, k, q.desigual ?? e.desigual)
    const [fx, fy] = q.foge === undefined ? [0, 0] : girar(giro + q.foge[0] * GRAU, [q.foge[1] * e.raio, 0])
    const puxa = e.puxa * e.raio * q.alto ** 0.85
    const x = px + LUZ_X * puxa + fx
    const y = py + LUZ_Y * puxa + fy
    const cantos = contorno.map(([u, v]): Ponto => girar(eixo, [u * (q.comprido ?? q.raio) * e.raio, v * q.raio * e.raio]))
    const abaixo = prontas[k - 1]
    const lados = rumos.map((d) => noPoligono(cantos, d))
    if (k === 0) acerto = (e.raio * Math.sqrt(q.comprido ?? 1)) / (lados.reduce((soma, [r]) => soma + r, 0) / RUMOS)
    const f = 2.1 + 0.5 * sorte(k, 30)
    const ultima = k === e.cotas.length - 1
    const chapada = q.segue === true || e.cotas[k + 1]?.segue === true
    const crua = Float32Array.from(rumos, ([dx, dy], i) => {
      // Perto do bico o recorte some: apertado em poucos px, ele virava um guarda-chuva.
      const gota = chapada ? 0 : e.gotas * Math.min(1, (q.raio * e.raio) / GOTA_INTEIRA) * (0.5 - 3 * Math.abs(ruido(dx * f + numero * 3.1 + k * 5, dy * f + numero * 1.7)))
      const serra = chapada || ultima ? 0 : e.gotas * (ruido(dx * 6.5 + numero * 4.7 + k * 3, dy * 6.5 + numero * 2.9) * 0.55 + ruido(dx * 15 + k * 7, dy * 15 + numero * 5.3) * 0.3)
      let r = lados[i][0] * acerto * (1 + gota + serra)
      // Uma cota não fura a de baixo: a parede sumiria ali, e a beira de cima ficaria no ar.
      for (let vez = 0; abaixo !== undefined && vez < 4; vez += 1) {
        const qx = x + dx * r - abaixo.x
        const qy = y + dy * r - abaixo.y
        const passou = Math.hypot(qx, qy) - naVolta(abaixo.raio, qx, qy) + FOLGA_DA_COTA
        if (passou <= 0) break
        r = Math.max(0.3, r - passou)
      }
      return r
    })
    const raio = fecharAVolta(crua, chapada ? QUINA_VIVA : ultima ? QUINA_DA_TAMPA : QUINA_GASTA)
    const degrau = fecharAVolta(Float32Array.from(rumos, ([dx, dy]) => (q.degrau ?? 0) * entre01((ruido(dx * 1.5 + numero * 2.3, dy * 1.5 + k * 9.1) + 0.5 - (q.partido ?? 0)) * 5 + 0.5)), 1)
    const tom = e.cotas[k + 1]?.segue === true ? fecharAVolta(Float32Array.from(lados, ([, lado]) => (sorte(lado + k * 7, 10) - 0.5) * 2 * TOM_DA_FACE), 1) : null
    prontas.push({ x, y, alto: q.alto * e.alto, raio, menor: Math.min(...raio), maior: Math.max(...raio), degrau, tom })
  })
  const pe = prontas[0].raio
  const inclinada = Float32Array.from(pe, (r, i) => {
    const cresce = ((pe[(i + 2) % RUMOS] - pe[(i + RUMOS - 2) % RUMOS]) / 4) * (RUMOS / VOLTA)
    return 1 / Math.sqrt(1 + (cresce / Math.max(1, r)) ** 2)
  })
  return { cotas: prontas, alto: e.alto, inclinada }
}

// ---------- a altura de um ponto ----------

/** Quanto do degrau é o patamar que escorre para fora. */
const ESCORRE = 0.05

/** A distância de (x, y) até a beira do pé, em px; negativa dentro. */
function ateABeira({ cotas: [pe], inclinada }: PontaPronta, x: number, y: number): number {
  const dx = x - pe.x
  const dy = y - pe.y
  return (Math.sqrt(dx * dx + dy * dy) - naVolta(pe.raio, dx, dy)) * naVolta(inclinada, dx, dy)
}

/** O tom da face do último ponto que `alturaEm` leu: sair com dois valores custava uma lista por nó. */
const FACE = { tom: 0 }

/** A altura da ponta em (x, y), em px, para um ponto de dentro do pé. `parede` é a largura média da parede de um degrau. */
function alturaEm({ cotas, alto }: PontaPronta, x: number, y: number, parede: number): number {
  const topo = cotas.length - 1
  let k = topo
  let dentro = 0
  for (; k > 0; k -= 1) {
    const c = cotas[k]
    const dx = x - c.x
    const dy = y - c.y
    const r = Math.sqrt(dx * dx + dy * dy)
    if (r > c.maior) continue
    dentro = naVolta(c.raio, dx, dy) - r
    if (dentro >= 0) break
  }
  const c = cotas[k]
  if (k === 0) dentro = Math.max(0, naVolta(c.raio, x - c.x, y - c.y) - Math.hypot(x - c.x, y - c.y))
  FACE.tom = c.tom === null ? 0 : naVolta(c.tom, x - c.x, y - c.y)
  // O bico: uma cúpula baixa, para ele não acabar numa chapa.
  if (k === topo) return c.alto + (alto - c.alto) * Math.min(1, (dentro / c.menor) * 1.2)
  const cima = cotas[k + 1]
  const dx = x - cima.x
  const dy = y - cima.y
  const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
  const fora = Math.max(0, r - naVolta(cima.raio, dx, dy))
  const banda = dentro + fora || 1e-6
  const sobe = cima.alto - c.alto
  const rampa = cima.alto - (sobe * fora) / banda
  const degrau = naVolta(cima.degrau, dx, dy)
  if (degrau <= 0) return rampa
  // A parede aparece larga onde a pedra dá as costas para a luz, como a saia da pedra grande.
  const costas = -(dx * LUZ_X + dy * LUZ_Y) / r
  const larga = Math.min(banda * 0.86, parede * (0.42 + ((1 + costas) / 2) ** 1.25))
  const patamar = sobe * ESCORRE
  const andar = fora < larga ? cima.alto - (sobe - patamar) * (fora / larga) : c.alto + patamar * (1 - (fora - larga) / (banda - larga || 1e-6))
  return rampa + (andar - rampa) * degrau
}

// ---------- o relevo ----------

/** De quantos em quantos px anda a malha. */
const PASSO = 0.42
/** Quanto a malha passa do pé, em px: a sombra do contato ainda pergunta ali. */
const SOBRA = 8
/** Fora daqui a distância exata até a beira não muda nada. */
const LONGE_DA_BEIRA = 12
/** Em quantos px de altura duas pontas vizinhas se juntam. */
const LIGA = 2.2
/** Quanto a pedra continua caindo fora do pé, por px: a beira não pode virar parede. */
const CAI_FORA = 0.9

export interface LuzDaPonta {
  /**
   * Quanto da luz fica na face que olha para ela. Inteira, a face clara estourava do pé ao bico, e o bico, que é o que diz
   * que a pedra é alta, sumia nela.
   */
  readonly naLuz: number
  /** Quanto a pedra clareia do pé ao bico. */
  readonly clareia: number
  /** Quanto o pé escurece, e até que altura (0 a 1). */
  readonly pe: number
  readonly ateOnde: number
  /** A largura média da parede de um degrau, em px. */
  readonly parede: number
  /** Quanto a pedra é amassada, em px de altura, e quanto as quinas saem da reta, em px. */
  readonly amassada: number
  readonly treme: number
  /** O tremido miúdo, da pedra quebrada. */
  readonly racha: number
}

export interface Relevo {
  readonly forma: Forma
  readonly x0: number
  readonly y0: number
  readonly W: number
  readonly H: number
  /** A distância até a beira do pé, em px; negativa dentro. */
  readonly longe: Float32Array
  readonly luz: Float32Array
  /** De 0 (o chão) a 1 (o bico mais alto). */
  readonly alto: Float32Array
  /** Positivo na quina, negativo na greta, em px. */
  readonly quina: Float32Array
  readonly numero: number
}

/** A luz do tampo de nível. */
const DE_NIVEL = 0.62
/** O claro a mais do terço de cima: o bico é o que diz que a pedra é alta. */
const BICO_CLARO = 0.3
/** O mais claro que a pedra chega no chão, e quanto isso sobe até o bico: sem o teto, a beira de um andar de baixo brilhava mais que ele. */
const TETO_NO_PE = 0.74
const TETO_SOBE = 0.42
/** Quanto da sombra fica na face que dá as costas para a luz: inteira, esse lado virava um borrão só. */
const NA_SOMBRA = 0.6
/** Quanto a quina clareia e a greta escurece, por px, e o teto dos dois. */
const QUINA_CLARA = 0.1
const GRETA_ESCURA = 0.14
const QUINA_MAIOR = 1.5
/**
 * A sombra da agulha na própria saia, que é o que mais diz que ela é alta: quanto a luz desce por px andado, quanto da luz
 * ela tira, a luz que sobra no fundo, a altura (px) que já faz a sombra inteira e até onde ela procura (passos de 1 px).
 */
const LUZ_DESCE = 0.95
const SOMBRA_PROPRIA = 0.62
const LUZ_NA_SOMBRA = 0.1
const SOMBRA_CHEIA = 1.3
const PASSOS_DA_SOMBRA = 24
/** O raio (em nós da malha) da média que diz o que é quina e o que é greta. */
const EM_VOLTA = 2

/** A média de cada nó com os vizinhos, primeiro nas linhas e depois nas colunas. */
function borrar(de: Float32Array, W: number, H: number, r: number): Float32Array {
  const passada = (origem: Float32Array, n: number, linhas: number, salto: number, entreLinhas: number): Float32Array => {
    const saida = new Float32Array(W * H)
    for (let l = 0; l < linhas; l += 1) {
      const em = (i: number): number => origem[l * entreLinhas + Math.max(0, Math.min(n - 1, i)) * salto]
      let soma = 0
      for (let i = -r; i <= r; i += 1) soma += em(i)
      for (let i = 0; i < n; i += 1) {
        saida[l * entreLinhas + i * salto] = soma / (2 * r + 1)
        soma += em(i + r + 1) - em(i - r)
      }
    }
    return saida
  }
  return passada(passada(de, W, H, 1, W), H, W, W, 1)
}

/** O valor entre os quatro nós vizinhos. Fora da malha vale o da beira dela. */
function ler(campo: Float32Array, W: number, H: number, gx: number, gy: number): number {
  const cx = gx < 0 ? 0 : gx > W - 1.001 ? W - 1.001 : gx
  const cy = gy < 0 ? 0 : gy > H - 1.001 ? H - 1.001 : gy
  const i = cx | 0
  const j = cy | 0
  const u = cx - i
  const v = cy - j
  const o = j * W + i
  return (campo[o] * (1 - u) + campo[o + 1] * u) * (1 - v) + (campo[o + W] * (1 - u) + campo[o + W + 1] * u) * v
}

/** A inclinação do último nó que `inclinar` leu, em px por px. */
const CAI = { gx: 0, gy: 0 }
/** Quanto pesa a inclinação na escolha: no empate vale o lado mais deitado, e o patamar chega inteiro até a parede. */
const PREFERE_O_PLANO = 0.04

/** A inclinação no nó: a do canto mais chapado dos quatro em volta. Pela média dos dois lados, toda quina saía mole. */
function inclinar(z: Float32Array, W: number, n: number): void {
  let menor = Infinity
  for (let i = -1; i < 2; i += 2) {
    const dx = z[n + i] - z[n]
    for (let j = -1; j < 2; j += 2) {
      const dy = z[n + j * W] - z[n]
      const dobra = Math.abs(z[n + i + j * W] - z[n] - dx - dy) + (Math.abs(dx) + Math.abs(dy)) * PREFERE_O_PLANO
      if (dobra >= menor) continue
      menor = dobra
      CAI.gx = (dx * i) / PASSO
      CAI.gy = (dy * j) / PASSO
    }
  }
}

/** Junta as pontas num relevo só e faz a luz dele. */
export function fazerRelevo(pontas: readonly PontaPronta[], o: LuzDaPonta, numero: number): Relevo {
  const pes = pontas.map((p) => p.cotas[0])
  const b = [Math.min(...pes.map((p) => p.x - p.maior)), Math.min(...pes.map((p) => p.y - p.maior)), Math.max(...pes.map((p) => p.x + p.maior)), Math.max(...pes.map((p) => p.y + p.maior))] as const
  const x0 = b[0] - SOBRA
  const y0 = b[1] - SOBRA
  const W = Math.ceil((b[2] + SOBRA - x0) / PASSO) + 1
  const H = Math.ceil((b[3] + SOBRA - y0) / PASSO) + 1
  const maisAlta = Math.max(...pontas.map((p) => p.alto))
  const r1 = numero * 17.3
  const r2 = numero * 5.1
  const longe = new Float32Array(W * H).fill(LONGE_DA_BEIRA)
  const alto = new Float32Array(W * H)
  const face = new Float32Array(W * H)
  const z = new Float32Array(W * H).fill(-LONGE_DA_BEIRA)
  for (let j = 0, n = 0; j < H; j += 1) {
    const y = y0 + j * PASSO
    for (let i = 0; i < W; i += 1, n += 1) {
      const x = x0 + i * PASSO
      // As quinas tremem um nada: retas de régua, a pedra lia como cristal; tremendo muito, como barro mole.
      const tx = x + ruido(x * 0.06 + r1, y * 0.06 + r2) * o.treme + (ruido(x * 0.13 + r1, y * 0.13 + r2) * 2 + ruido(x * 0.4 + r2, y * 0.4) * 0.7) * o.racha
      const ty = y + ruido(x * 0.06 + r2 + 40, y * 0.06 + r1) * o.treme + (ruido(x * 0.13 + r2 + 40, y * 0.13 + r1) * 2 + ruido(x * 0.4, y * 0.4 + r1) * 0.7) * o.racha
      // A beira do pé ainda é roída.
      const roida = ruido(x * 0.42 + r2, y * 0.42 + r1) * 0.9
      let aqui = -LONGE_DA_BEIRA
      let subiu = 0
      for (const p of pontas) {
        const beira = ateABeira(p, tx, ty) + roida
        if (beira > LONGE_DA_BEIRA) continue
        longe[n] = Math.min(longe[n], beira)
        const dela = beira > 0 ? -beira * CAI_FORA : alturaEm(p, tx, ty, o.parede)
        const junta = Math.max(0, LIGA - Math.abs(dela - aqui)) / LIGA
        // Cada ponta clareia até o próprio bico: pela altura da maior, as pequenas ficavam escuras até em cima.
        if (dela > aqui) {
          subiu = (dela / p.alto) * (0.8 + (0.2 * p.alto) / maisAlta)
          face[n] = beira > 0 ? 0 : FACE.tom
        }
        aqui = Math.max(dela, aqui) + (junta * junta * LIGA) / 4
      }
      alto[n] = entre01(subiu)
      z[n] = aqui + (longe[n] < 2 ? o.amassada * (ruido(x * 0.1 + r2, y * 0.1 + r1) * 1.5 + ruido(x * 0.27 + r1, y * 0.27 + r2) * 0.6) : 0)
    }
  }
  const media = borrar(z, W, H, EM_VOLTA)
  const luz = new Float32Array(W * H)
  const quina = new Float32Array(W * H)
  for (let j = 1; j < H - 1; j += 1) {
    for (let i = 1; i < W - 1; i += 1) {
      const n = j * W + i
      if (longe[n] > 1.5) continue
      inclinar(z, W, n)
      const daFace = luzDoPlano(CAI.gx, CAI.gy) - DE_NIVEL
      const q = Math.max(-QUINA_MAIOR, Math.min(QUINA_MAIOR, z[n] - media[n]))
      // Quem está entre o ponto e a luz, e mais alto que o raio dela, tapa.
      let tapa = 0
      for (let s = 2; s <= PASSOS_DA_SOMBRA; s += 1) {
        const cx = Math.round(i + (LUZ_X * s) / PASSO)
        const cy = Math.round(j + (LUZ_Y * s) / PASSO)
        if (cx < 0 || cy < 0) break
        tapa = Math.max(tapa, z[cy * W + cx] - z[n] - s * LUZ_DESCE)
      }
      quina[n] = q
      const semTeto =
        DE_NIVEL +
        daFace * (daFace > 0 ? o.naLuz : NA_SOMBRA) +
        face[n] +
        o.clareia * (alto[n] - 0.3) +
        BICO_CLARO * entre01((alto[n] - 0.66) / 0.34) ** 1.5 -
        o.pe * entre01(1 - alto[n] / o.ateOnde) ** 1.5 +
        q * (q > 0 ? QUINA_CLARA : GRETA_ESCURA)
      const clara = Math.min(semTeto, TETO_NO_PE + alto[n] * TETO_SOBE)
      luz[n] = clara - Math.max(0, clara - LUZ_NA_SOMBRA) * SOMBRA_PROPRIA * Math.min(1, tapa / SOMBRA_CHEIA)
    }
  }
  const forma: Forma = { b: [b[0] - 1.5, b[1] - 1.5, b[2] + 1.5, b[3] + 1.5], d: (x, y) => ler(longe, W, H, (x - x0) / PASSO, (y - y0) / PASSO) }
  return { forma, x0, y0, W, H, longe, luz, alto, quina, numero }
}

// ---------- a pintura ----------

export interface PinturaDaPonta {
  /** Quantas camadas de crescimento cruzam o corpo, do pé ao bico, e a força delas. */
  readonly camadas: number
  readonly forcaDasCamadas: number
  /** O que vem depois da cor da pedra (a brasa): a altura (0 a 1), a quina (negativa na greta) e a distância até a beira. */
  readonly acabar?: (x: number, y: number, alto: number, quina: number, longe: number, s: Float32Array) => void
}

/** Quanto do grão da pedra dos móveis fica. */
const GRAO = 0.24
const PONTILHADO = 0.3
/** O fio claro na quina que pega luz. */
const FIO = 0.2

/** A pedra pintada: a luz do relevo na escada de cor, as camadas em que ela cresceu, a mancha e o grão. */
export function texturaDoRelevo(r: Relevo, escada: EscadaDaPedra, o: PinturaDaPonta): Textura {
  const grao = texturaDaClasse('pedra')
  const r1 = r.numero * 17.3
  const r2 = r.numero * 5.1
  return (u, v, x, y, peca, s, escala) => {
    const gx = (x - r.x0) / PASSO
    const gy = (y - r.y0) / PASSO
    const alto = ler(r.alto, r.W, r.H, gx, gy)
    const quina = ler(r.quina, r.W, r.H, gx, gy)
    const largo = ruido(x * 0.05 + r1, y * 0.05 + r2)
    const mancha = ruido(x * 0.022 + r2, y * 0.022 + r1)
    // A pedra pingou em camadas, e elas dão a volta no corpo na mesma altura.
    const luz = ler(r.luz, r.W, r.H, gx, gy) + ruido(alto * o.camadas + largo * 1.5 + r1, r2) * o.forcaDasCamadas + largo * 0.05 + mancha * 0.08
    if (grao !== null) grao(u, v, x, y, peca, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    corDaLuz(escada, luz, s)
    // A pedra puxa um nada para o quente num lado e para o frio no outro.
    const morna = (mancha - largo * 0.6) * 7
    s[0] += morna
    s[1] += morna * 0.3
    s[2] -= morna
    if (quina > 0.25 && luz > 0.5) {
      const viva = entre01(ruido(x * 0.07 + 31 + r2, y * 0.07 + r1) * 3 + 0.6)
      s[3] += FIO * (0.35 + 0.65 * alto) * entre01((quina - 0.25) * 1.6) * viva * entre01((luz - 0.5) * 3)
    }
    o.acabar?.(x, y, alto, quina, ler(r.longe, r.W, r.H, gx, gy), s)
  }
}
