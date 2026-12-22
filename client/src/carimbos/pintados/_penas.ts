/**
 * A PENA (não é carimbo): um eixo curvo com folíolos dos dois lados, como a fronde da palmeira e o galho do pinheiro
 * vistos do alto. Uma peça só do motor por pena: o recorte dos folíolos e os vãos entre eles saem da mesma conta de
 * distância, e a luz de cada folíolo sai da textura, que já sabe para onde ele aponta. Por isso a pena vai sem chanfro
 * (`bisel: 0`): o do motor pediria quatro distâncias a mais em quase todo ponto e dobrava o tempo de assar.
 *
 * O eixo é um ARCO de círculo, e não uma parábola: na fronde que vira muito, os folíolos da parábola saíam tortos de um
 * lado e achatados do outro.
 */
import { passoSuave, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'

/** Onde a pena está: o pé, o rumo no pé, o comprimento do eixo e quantos radianos ele vira até a ponta. */
export interface Eixo {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly comprimento: number
  readonly vira: number
}

/** O lugar do último ponto lido: `u` ao longo do eixo, `v` atravessado. */
interface NoEixo {
  u: number
  v: number
}

/** Abaixo desta virada (radianos) o eixo é reto. */
const RETO = 1e-3
/**
 * Até quantos px além da pena a distância é exata. Passou disso, vale só o quanto falta para chegar à faixa dela: menos
 * que isto desenhava um fio e uma sombra fantasmas ao longo da faixa, para além da ponta (a sombra mais mole anda 5 px).
 */
const FOLGA = 6

/**
 * Lê o lugar de um ponto no eixo e o deixa em `aqui`; falso = passa de `ate` px para o lado (e aí só o `v` vale). O motor
 * pede a distância e, logo depois, a textura do mesmo ponto: a segunda leitura sai da memória.
 */
function leitorDoEixo(e: Eixo, ate: number, aqui: NoEixo): (x: number, y: number) => boolean {
  const co = Math.cos(e.rumo)
  const si = Math.sin(e.rumo)
  const lado = e.vira < 0 ? -1 : 1
  const raio = e.comprimento / Math.max(RETO, Math.abs(e.vira))
  let deX = NaN
  let deY = NaN
  let cabe = false
  return (x, y) => {
    if (x === deX && y === deY) return cabe
    deX = x
    deY = y
    const dx = x - e.x
    const dy = y - e.y
    const aoLongo = dx * co + dy * si
    const doCentro = raio - (dy * co - dx * si) * lado
    aqui.v = (raio - Math.sqrt(aoLongo * aoLongo + doCentro * doCentro)) * lado
    cabe = Math.abs(aqui.v) <= ate
    if (cabe) aqui.u = raio * Math.atan2(aoLongo, doCentro)
    return cabe
  }
}

/** O caminho de volta: do lugar no eixo para o mapa. */
export function pontoDoEixo(e: Eixo, u: number, v: number): Ponto {
  const lado = e.vira < 0 ? -1 : 1
  const raio = e.comprimento / Math.max(RETO, Math.abs(e.vira))
  const r = raio - v * lado
  const aoLongo = r * Math.sin(u / raio)
  const deLado = (raio - r * Math.cos(u / raio)) * lado
  return [e.x + aoLongo * Math.cos(e.rumo) - deLado * Math.sin(e.rumo), e.y + aoLongo * Math.sin(e.rumo) + deLado * Math.cos(e.rumo)]
}

/** O eixo que sai de (x, y) e termina no rumo `para` a `longe` px dali, virando `vira` radianos no caminho. */
export function eixoAte(x: number, y: number, para: number, longe: number, vira: number): Eixo {
  const meia = Math.abs(vira) / 2
  const comprimento = meia < RETO ? longe : (longe * meia) / Math.sin(meia)
  return { x, y, rumo: para - vira / 2, comprimento, vira }
}

/** O quadro que contém os pontos dados, com a folga de cada um. */
function quadroVazio(): { b: [number, number, number, number]; caber: (p: Ponto, folga: number) => void } {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  return {
    b,
    caber([x, y], folga) {
      b[0] = Math.min(b[0], x - folga)
      b[1] = Math.min(b[1], y - folga)
      b[2] = Math.max(b[2], x + folga)
      b[3] = Math.max(b[3], y + folga)
    },
  }
}

export interface LuzDaPena {
  /** Quanto a metade virada para a luz clareia, e a outra escurece. */
  readonly dobra: number
  /** Quanto a ponta clareia quando a pena cai para o lado da luz, e escurece quando cai para o outro. */
  readonly queda: number
  /** Quanto o terço de fora clareia, seja qual for o rumo: é o que separa uma camada da que está embaixo dela. */
  readonly ponta: number
  /** Quanto o pé escurece, e até onde (fração do comprimento). */
  readonly pe: number
  readonly atePe: number
  /** Quanto o tom muda de um folíolo (ou de uma tira) para outro. */
  readonly variado: number
  /** Quanto o lado do folíolo virado para a luz clareia, e quanto a beira dele afunda. */
  readonly foliolo: number
  readonly vale: number
  /** A cor do eixo e quanto dela ele leva. */
  readonly nervura: Rgb
  readonly forcaDaNervura: number
}

/** Em quantos pedaços o eixo é dividido para saber quanto cada um olha para a luz. */
const PEDACOS = 16
/** Onde a pena para de subir e começa a cair (fração do comprimento). */
const ALTO = 0.36
/** Até quantos px do eixo a metade clara vira a escura. */
const VINCO = 0.6

/** Quanto cada pedaço do eixo olha para a luz, atravessado e ao longo. */
function olharDoEixo(e: Eixo): { doLado: Float64Array; daPonta: Float64Array } {
  const rumo = (i: number): number => e.rumo + (e.vira * i) / PEDACOS
  return {
    doLado: Float64Array.from({ length: PEDACOS + 1 }, (_, i) => -Math.sin(rumo(i)) * LUZ_X + Math.cos(rumo(i)) * LUZ_Y),
    daPonta: Float64Array.from({ length: PEDACOS + 1 }, (_, i) => Math.cos(rumo(i)) * LUZ_X + Math.sin(rumo(i)) * LUZ_Y),
  }
}

/** A parte da luz que a fronde e a folha inteira têm igual: a dobra no eixo, a queda da ponta e o escuro do pé. */
function luzDoEixo(luz: LuzDaPena, doLado: number, daPonta: number, t: number, v: number): number {
  const lado = v > VINCO ? 1 : v < -VINCO ? -1 : v / VINCO
  return luz.dobra * doLado * lado + luz.queda * (t - ALTO) * daPonta + luz.ponta * passoSuave(0.45, 0.85, t) - luz.pe * (1 - passoSuave(luz.atePe * 0.3, luz.atePe, t))
}

/** Pinta o eixo por cima da cor do ponto. */
function pintarNervura(s: Float32Array, luz: LuzDaPena, a: number, grossa: number): void {
  if (a > grossa + 0.35) return
  const k = luz.forcaDaNervura * (1 - passoSuave(grossa - 0.35, grossa + 0.35, a))
  for (let c = 0; c < 3; c += 1) s[c] += (luz.nervura[c] - s[c]) * k
}

export interface Pena extends Eixo {
  /** Do eixo à ponta do folíolo mais comprido (px, atravessado). */
  readonly largura: number
  /** O tamanho do folíolo que nasce em `t` (0 = pé, 1 = ponta), de 0 a 1; 0 = não há. */
  readonly perfil: (t: number) => number
  /** Px do eixo entre um folíolo e o vizinho. */
  readonly passo: number
  /** O ângulo (radianos) entre o folíolo e o eixo, no pé e na ponta: na ponta ele se deita para a frente. */
  readonly abre: readonly [number, number]
  /** Em que fração do folíolo ele se solta do vizinho. */
  readonly corte: number
  /** De 0 (ponta redonda) a 1 (ponta em bico). */
  readonly bico: number
  /** Meia grossura do eixo, no pé e na ponta (px). */
  readonly haste: readonly [number, number]
  /** Quanto o tamanho dos folíolos varia (0 a 1), e a chance de um deles faltar. */
  readonly desigual: number
  readonly falta: number
  readonly sorte: (i: number, k: number) => number
}

/** A neve que pousa na pena: um lombo ao longo do eixo, com as pontas dos folíolos sobrando dos dois lados. */
export interface NeveDaPena {
  readonly cor: Rgb
  readonly sombra: Rgb
  /** Até que fração do folíolo ela chega, e quanto a beira dela ondula. */
  readonly cobre: number
  readonly ondula: number
}

/** De que ponto da pena em diante a neve afina, e onde ela acaba (fração do comprimento). */
const FIM_DA_NEVE: readonly [number, number] = [0.72, 0.97]
/** Quantos px de folíolo o lombo escurece no lado que foge da luz: é o que lhe dá grossura. */
const SOB_A_NEVE = 2.2

/** Quanto um folíolo passa da metade do caminho até o vizinho: enquanto passa, os dois são uma lâmina só. */
const ENCOSTA = 1.12
/** O tamanho do folíolo que falta: sobra o toco. */
const TOCO = 0.3

export interface PecaPintada {
  readonly forma: Forma
  readonly textura: Textura
}

export function pena(p: Pena, luz: LuzDaPena, neve?: NeveDaPena): PecaPintada {
  const { comprimento: L, passo, corte, bico, sorte } = p
  const [hastePe, hastePonta] = p.haste
  const n = Math.max(1, Math.floor(L / passo))

  /** Quantos px o folíolo anda para a frente a cada px que se afasta do eixo: cresce do pé para a ponta. */
  const noPe = 1 / Math.tan(p.abre[0])
  const daVirada = (1 / Math.tan(p.abre[1]) - noPe) / (L * L)
  const inclina = (b: number): number => noPe + (b > 0 ? daVirada * b * b : 0)
  /** De que px do eixo sai o folíolo que passa em (u, a). A inclinação muda devagar: uma volta basta. */
  const nasce = (u: number, a: number): number => u - a * inclina(u - a * inclina(u))

  // Os folíolos de v < 0 vêm depois dos outros.
  const alcances = new Float64Array(n * 2)
  const tons = Float64Array.from({ length: n * 2 }, (_, i) => (sorte(i, 2) - 0.5) * luz.variado)
  /** Até onde a neve vai em cada folíolo, sem o sorteio do tamanho dele: a beira dela é mole, e não um pente. */
  const nevados = Float64Array.from({ length: n }, (_, i) => (neve === undefined ? 0 : p.largura * p.perfil(((i + 0.5) * passo) / L) * neve.cobre))
  const quadro = quadroVazio()
  let maior = hastePe
  for (let i = 0; i < n; i += 1) {
    const u = (i + 0.5) * passo
    quadro.caber(pontoDoEixo(p, u, 0), hastePe)
    for (const lado of [0, 1]) {
      const w = p.largura * p.perfil(u / L) * (1 - p.desigual * sorte(i + lado * 200, 1)) * (sorte(i + lado * 200, 3) < p.falta ? TOCO : 1)
      alcances[lado * n + i] = w
      maior = Math.max(maior, w)
      if (w > 0) quadro.caber(pontoDoEixo(p, u + w * inclina(u), lado === 0 ? w : -w), 0.6)
    }
  }
  quadro.caber(pontoDoEixo(p, L, 0), hastePonta)

  const aqui: NoEixo = { u: 0, v: 0 }
  const ler = leitorDoEixo(p, maior + FOLGA, aqui)
  const { doLado, daPonta } = olharDoEixo(p)
  const doCorte = 1 / (1 - corte)
  return {
    forma: {
      b: quadro.b,
      d(x, y) {
        if (!ler(x, y)) return Math.abs(aqui.v) - maior
        const u = aqui.u
        const a = Math.abs(aqui.v)
        const t = u < 0 ? 0 : u > L ? L : u
        const doEixo = (u === t ? a : Math.sqrt((u - t) * (u - t) + a * a)) - hastePe - ((hastePonta - hastePe) * t) / L
        const nasceEm = nasce(u, a)
        const b = nasceEm / passo
        const i = Math.floor(b)
        if (i < 0 || i >= n) return doEixo
        const w = alcances[aqui.v < 0 ? n + i : i]
        if (w <= 0) return doEixo
        const f = a / w
        const g = f <= corte ? 0 : (f - corte) * doCorte
        const k = inclina(nasceEm)
        const doFoliolo = (passo / Math.sqrt(1 + k * k)) * (Math.abs(b - i - 0.5) - 0.5 * ENCOSTA * (1 - g * (bico + (1 - bico) * g)))
        return doFoliolo < doEixo ? doFoliolo : doEixo
      },
    },
    textura(_u, _v, x, y, peca, s) {
      ler(x, y)
      const v = aqui.v
      const a = Math.abs(v)
      const t = Math.min(1, Math.max(0, aqui.u / L))
      const i = Math.round(t * PEDACOS)
      let soma = luzDoEixo(luz, doLado[i], daPonta[i], t, v)
      const nasceEm = nasce(aqui.u, a)
      const b = nasceEm / passo
      const qual = Math.floor(b)
      if (qual >= 0 && qual < n) {
        // Cada folíolo é uma telha: a beira virada para a luz clareia, a outra escurece, e entre dois fica o risco fino.
        const k = inclina(nasceEm)
        const naTelha = (b - qual - 0.5) * 2
        const paraALuz = (daPonta[i] - (v < 0 ? -k : k) * doLado[i]) / Math.sqrt(1 + k * k)
        soma += tons[v < 0 ? n + qual : qual] + passoSuave(0.8, 2.2, a) * (luz.foliolo * naTelha * paraALuz - luz.vale * naTelha * naTelha * naTelha * naTelha)
      }
      s[3] += soma + ruido(x * 0.3 + peca.su, y * 0.3 + peca.sv) * 0.04
      pintarNervura(s, luz, a, hastePe + (hastePonta - hastePe) * t)
      if (neve === undefined) return
      const ondula = 1 + neve.ondula * 2 * ruido(aqui.u * 0.13 + peca.su, v < 0 ? peca.sv : peca.sv + 40)
      const ate = nevados[Math.min(n - 1, Math.max(0, qual))] * ondula * (1 - passoSuave(FIM_DA_NEVE[0], FIM_DA_NEVE[1], t))
      if (ate <= 0.4) return
      const contra = -Math.sign(v) * doLado[i]
      const cobre = passoSuave(-0.5, 0.5, ate - a)
      if (cobre < 1 && contra > 0) s[3] -= 0.26 * contra * Math.max(0, 1 - (a - ate) / SOB_A_NEVE)
      if (cobre <= 0) return
      const h = Math.min(1, a / ate)
      const azul = Math.min(1, Math.max(0, contra) * h * 0.95 + 0.3 * h * h * h + 0.22 * Math.max(0, -daPonta[i]))
      for (let c = 0; c < 3; c += 1) s[c] += (neve.cor[c] + (neve.sombra[c] - neve.cor[c]) * azul - s[c]) * cobre
      s[3] += (0.05 + 0.05 * (1 - h) + ruido(x * 0.14 + peca.sv, y * 0.14) * 0.06 - s[3]) * cobre
    },
  }
}

// ---------- a folha inteira, rasgada pelo vento ----------

/** Um rasgo da beira para o eixo, no rumo dos veios. */
export interface Rasgo {
  readonly lado: 1 | -1
  /** De que px do eixo sai o veio em que ele corre. */
  readonly em: number
  /** Onde ele começa (fração da meia largura) e a meia abertura dele na beira (px). */
  readonly de: number
  readonly abre: number
}

export interface FolhaRasgada extends Eixo {
  /** Do eixo à beira, no mais largo (px). */
  readonly largura: number
  readonly perfil: (t: number) => number
  /** O ângulo (radianos) entre o veio e o eixo. */
  readonly abre: number
  readonly rasgos: readonly Rasgo[]
  readonly haste: readonly [number, number]
  readonly sorte: (i: number, k: number) => number
}

/** Os nós da tabela do contorno: a conta do perfil é cara e se repete por ponto. */
const NOS = 64
/** Px entre dois veios da folha inteira. */
const ENTRE_VEIOS = 3.3

export function folhaRasgada(p: FolhaRasgada, luz: LuzDaPena): PecaPintada {
  const { comprimento: L, rasgos } = p
  const [hastePe, hastePonta] = p.haste
  const seno = Math.sin(p.abre)
  const k = Math.cos(p.abre) / seno
  const larguras = Float64Array.from({ length: NOS + 2 }, (_, i) => p.largura * p.perfil(Math.min(1, i / NOS)))
  const doLadoDe: Readonly<Record<1 | -1, readonly Rasgo[]>> = { 1: rasgos.filter((r) => r.lado === 1), [-1]: rasgos.filter((r) => r.lado === -1) }
  const quadro = quadroVazio()
  for (let i = 0; i <= NOS; i += 1) for (const v of [larguras[i], -larguras[i]]) quadro.caber(pontoDoEixo(p, (i / NOS) * L, v), hastePe)

  const aqui: NoEixo = { u: 0, v: 0 }
  const ler = leitorDoEixo(p, p.largura + FOLGA, aqui)
  const { doLado, daPonta } = olharDoEixo(p)
  return {
    forma: {
      b: quadro.b,
      d(x, y) {
        if (!ler(x, y)) return Math.abs(aqui.v) - p.largura
        const { u, v } = aqui
        const a = v < 0 ? -v : v
        const t = u < 0 ? 0 : u > L ? L : u
        const doEixo = (u === t ? a : Math.sqrt((u - t) * (u - t) + a * a)) - hastePe - ((hastePonta - hastePe) * t) / L
        if (u <= 0 || u >= L) return doEixo
        const no = (u / L) * NOS
        const i = Math.floor(no)
        const cai = larguras[i + 1] - larguras[i]
        const w = larguras[i] + cai * (no - i)
        if (w <= 0.2) return doEixo
        const m = (cai * NOS) / L
        let daBeira = (a - w) / Math.sqrt(1 + m * m)
        const f = a / w
        for (const r of doLadoDe[v < 0 ? -1 : 1]) {
          if (f <= r.de) continue
          const vao = (r.abre * (f - r.de)) / (1 - r.de) - Math.abs(u - a * k - r.em) * seno
          if (vao > daBeira) daBeira = vao
        }
        return daBeira < doEixo ? daBeira : doEixo
      },
    },
    textura(_u, _v, x, y, peca, s) {
      ler(x, y)
      const { u, v } = aqui
      const a = Math.abs(v)
      const t = Math.min(1, Math.max(0, u / L))
      const i = Math.round(t * PEDACOS)
      const doVeio = u - a * k
      // Cada tira entre dois rasgos pende de um jeito: o tom muda de uma para outra.
      let tira = v < 0 ? 50 : 0
      for (const r of doLadoDe[v < 0 ? -1 : 1]) if (r.em < doVeio) tira += 1
      const soma = luzDoEixo(luz, doLado[i], daPonta[i], t, v) + (p.sorte(tira, 2) - 0.5) * luz.variado
      s[3] += soma + luz.vale * Math.sin((doVeio * Math.PI * 2) / ENTRE_VEIOS) * passoSuave(1, 5, a) + ruido(x * 0.3 + peca.su, y * 0.3 + peca.sv) * 0.04
      pintarNervura(s, luz, a, hastePe + (hastePonta - hastePe) * t)
    },
  }
}
