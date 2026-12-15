/**
 * A TIRA DE FACHADA do sobrado: a parede numa peça só, com as janelas altas de caixilho em cruz, os cunhais e a sombra
 * do beiral; a cornija com as mísulas; o embasamento com os respiros do porão; a calha, o cano que desce dela e o balde.
 */
import { hash, type Rgb } from '../../../ruido'
import { batida, escorrido, FERRUGEM, sujar, tingir as tingirFerro } from '../canhaoColossal'
import { caixa, elipse, poligono, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { acharPedra, mancha, PEDRA, pintarPedra, suave, tingir, type TomDaPedra } from '../pedraDeMuralha'
import { daPedrada, LUZ_EM_PE, MADEIRA, SOTAO, VIDRO_AZULADO, type Obra } from './obra'

/** Quanto o telhado passa da parede de cada lado, em casas. */
const BEIRAL = 0.1
/** O passo de partida entre duas janelas, em casas. */
const PASSO_DAS_JANELAS = 1.03

/** O vidro da janela sem luz. */
const VIDRO: TomDaPedra = { meio: [0x3e, 0x42, 0x5a], claro: [0x6b, 0x77, 0x99], escuro: [0x39, 0x3b, 0x50] }
/** A janela acesa: a lâmpada, o canto aonde a luz mal chega, o caixilho contra ela e o clarão que cai na pedra. */
const AMBAR_FRACO: Rgb = [0xa8, 0x82, 0x4c]
const AMBAR_FORTE: Rgb = [0xdf, 0xab, 0x57]
const FUNDO_DO_QUARTO: Rgb = [0x5a, 0x3f, 0x36]
const CAIXILHO_NA_LUZ: Rgb = [0x50, 0x3e, 0x3c]
const CLARAO: Rgb = [0xb0, 0x88, 0x58]

// ---------- as janelas ----------

const COM_LAMPADA = 0
const COM_GENTE = 1
const COM_ESTEIRA = 2
const QUARTOS = 4
/** A força da luz de cada quarto (a lâmpada, alguém no vão, a esteira descida, a estante), de 0 a 1. */
const LUZ_DO_QUARTO: readonly number[] = [0.95, 0.72, 0.5, 0.82]

interface Janela {
  readonly x: number
  readonly dentro: number
  readonly pregada: boolean
  readonly quebrada: boolean
}

/** O que se pede da fachada: se há luz, e que janela (a contar da esquerda) está pregada ou quebrada (-1 = nenhuma). */
export interface JeitoDaFachada {
  readonly aceso: boolean
  readonly pregada: number
  readonly quebrada: number
}

/** A fachada em números: as janelas, o vão delas e as alturas de cada coisa, em px. */
interface Fachada {
  readonly p0: number
  readonly p1: number
  readonly janelas: readonly Janela[]
  readonly passo: number
  /** Meio vão: de través e de alto a baixo; a verga é um arco que tira `arco` dos cantos. */
  readonly a: number
  readonly b: number
  readonly arco: number
  readonly meio: number
  /** Onde a cornija acaba, onde começa o embasamento e o eixo do cano. */
  readonly cornija: number
  readonly embasamento: number
  readonly cano: number
}

function novaFachada(o: Obra, jeito: JeitoDaFachada): Fachada {
  const { g, x0, x1, beiral, pe, sal } = o
  const alto = pe - beiral
  const [p0, p1] = [x0 + BEIRAL * g, x1 - BEIRAL * g]
  const cano = p1 - 0.17 * g
  const [de, ate] = [p0 + 0.2 * g, cano - 0.08 * g]
  const quantas = Math.max(2, Math.round((ate - de) / (PASSO_DAS_JANELAS * g)))
  const passo = (ate - de) / quantas
  return {
    p0, p1, passo, cano,
    a: Math.min(0.2 * g, passo * 0.26),
    b: alto * 0.265,
    arco: 0.06 * g,
    cornija: beiral + 0.2 * g,
    embasamento: pe - 0.15 * g,
    meio: beiral + alto * 0.575,
    janelas: Array.from({ length: quantas }, (_, i): Janela => ({
      x: de + passo * (i + 0.5) + (hash(i, 3, 751 + sal) - 0.5) * 0.03 * g,
      dentro: (((i + sal) % QUARTOS) + QUARTOS) % QUARTOS,
      pregada: i === jeito.pregada,
      quebrada: i === jeito.quebrada,
    })),
  }
}

/** Quanto da lâmpada chega a um ponto do vidro, de 0 a 1 (e um pouco mais na própria lâmpada). `p`, `q` = -1 a 1. */
function quartoAceso(dentro: number, p: number, q: number): number {
  const luz = 1.02 - (p - 0.1) * (p - 0.1) * 0.26 - (q + 0.35) * (q + 0.35) * 0.27
  switch (dentro) {
    // A lâmpada de prato pendurada, com as cortinas abertas dos dois lados.
    case COM_LAMPADA: {
      const [lx, ly] = [p - 0.46, q + 0.56]
      if (Math.abs(p) > 0.68 + 0.16 * q * q) return luz * (0.6 + 0.12 * Math.sin(p * 26))
      if (ly < 0 && ly > -0.1 && Math.abs(lx) < 0.22 - ly * 1.1) return 0.3
      if (lx * lx * 8 + ly * ly * 34 < 0.42) return 1.22
      return ly < -0.1 && Math.abs(lx) < 0.03 ? 0.4 : luz
    }
    // Alguém de pé no vão, com a cortina puxada atrás.
    case COM_GENTE: {
      const x = p + 0.42 - 0.06 * q
      const cabeca = (x / 0.2) ** 2 + ((q - 0.02) / 0.125) ** 2
      const doOmbro = Math.abs(x) - 0.1
      if (cabeca < 1 || (doOmbro < 0 && q > 0.02) || (doOmbro < 0.3 && q > 0.2 + doOmbro * 0.34)) return 0.12
      return p > 0.5 + 0.12 * q ? luz * (0.62 + 0.1 * Math.sin(p * 24)) : luz
    }
    // A esteira descida até o meio, e no peitoril uma planta e umas garrafas.
    case COM_ESTEIRA: {
      if (q < 0.04) return q > -0.05 ? 0.3 : luz * (0.7 + 0.06 * Math.sin(q * 46))
      const vaso = Math.abs(p - 0.52)
      const folhas = ((p - 0.5) / 0.32) ** 2 + ((q - 0.5) / 0.2) ** 2 + ruido(p * 8, q * 9) * 1.4
      if (folhas < 0.9 || (q > 0.66 && vaso < 0.2)) return 0.2
      const garrafa = Math.abs(p + 0.44)
      return (q > 0.62 && garrafa < 0.12) || (q > 0.42 && garrafa < 0.05) || (q > 0.72 && Math.abs(p + 0.78) < 0.11) ? 0.26 : luz
    }
    // A estante no fundo, com os potes da cozinha.
    default: {
      if (p > 0.72 || p < -0.9) return luz
      if (Math.min(Math.abs(q + 0.1), Math.abs(q - 0.42)) < 0.03) return 0.34
      const emCima = q < -0.1
      const pote = Math.floor(p * 5 + 9)
      const doMeio = Math.abs(p * 5 + 8.5 - pote)
      const sobe = (emCima ? -0.1 : 0.42) - q
      return sobe > 0 && sobe < 0.12 + 0.2 * hash(pote, emCima ? 1 : 2, 761) && doMeio < 0.26 + 0.12 * hash(pote, 3, 762) ? 0.42 : luz
    }
  }
}

/** A cor do vão aceso: cada vidro é de uma compra, um nada mais claro ou mais escuro que o do lado. */
function vaoAceso(s: Float32Array, j: Janela, i: number, p: number, q: number): void {
  const linha = q < -0.34 ? 0 : q < 0.12 ? 1 : q < 0.56 ? 2 : 3
  const luz = Math.min(1.12, quartoAceso(j.dentro, p, q) * (1 + (hash(i * 2 + (p > 0 ? 1 : 0), linha, 771) - 0.5) * 0.12))
  const forca = LUZ_DO_QUARTO[j.dentro]
  for (let canal = 0; canal < 3; canal += 1) {
    const ambar = AMBAR_FRACO[canal] + (AMBAR_FORTE[canal] - AMBAR_FRACO[canal]) * forca
    s[canal] = FUNDO_DO_QUARTO[canal] + (ambar - FUNDO_DO_QUARTO[canal]) * luz
  }
}

/** Tudo o que há dentro do vão: o vidro, o caixilho em cruz e a sombra da verga. (dx, dy) = px a contar do meio dele. */
function pintarVao(s: Float32Array, o: Obra, f: Fachada, i: number, aceso: boolean, dx: number, dy: number, daVerga: number): void {
  const { g, tons } = o
  const j = f.janelas[i]
  const p = dx / f.a
  const q = dy / f.b
  const ax = dx < 0 ? -dx : dx
  const daCruz = ax < 0.017 * g || Math.abs(q + 0.34) * f.b < 0.016 * g
  const doAro = f.a - ax < 0.022 * g || f.b - dy < 0.022 * g || daVerga < 0.022 * g
  const fino = !daCruz && !doAro && (Math.abs(q - 0.12) * f.b < 0.008 * g || Math.abs(q - 0.56) * f.b < 0.008 * g)
  if (aceso) {
    if (daCruz || doAro || fino) {
      const t = fino ? 0.45 : 0
      for (let canal = 0; canal < 3; canal += 1) s[canal] = CAIXILHO_NA_LUZ[canal] + (AMBAR_FRACO[canal] - CAIXILHO_NA_LUZ[canal]) * t
    } else vaoAceso(s, j, i, p, q)
    s[4] = 0.92
    return
  }
  if (daCruz || doAro || fino) pintarPedra(s, tons.cantaria, daCruz ? -0.2 : -0.6)
  else {
    const faixa = p - q * 0.8 + (hash(i, 2, 772) - 0.5) * 1.2
    pintarPedra(s, VIDRO, -0.5 - 0.2 * q + ruido(dx * 0.07 + i * 3, dy * 0.05) * 0.6 + (faixa > -0.2 && faixa < 0.3 ? 0.6 : faixa > 0.44 && faixa < 0.56 ? 0.45 : 0))
    if (j.quebrada) {
      // A pedrada: o escuro do quarto no buraco, e a beira do vidro, que pega luz.
      const falta = daPedrada(dx - 0.3 * f.a, dy - 0.16 * f.b, 0.78 * f.a, 3)
      if (falta < 0) pintarPedra(s, SOTAO, -1)
      else if (falta < 0.02 * g) s[3] += 0.22
    }
  }
  const daSombra = Math.min(dx + f.a, daVerga * 0.8)
  if (daSombra < 0.07 * g) s[3] -= 0.22 * (1 - daSombra / (0.07 * g))
}

/** A moldura de pedra, o peitoril, a sujeira que desce dele e o clarão. Devolve a luz a somar na parede. */
function emVoltaDoVao(s: Float32Array, o: Obra, f: Fachada, i: number, acesa: number, dx: number, dy: number, daVerga: number, x: number, y: number): number {
  const { g, tons } = o
  const ax = dx < 0 ? -dx : dx
  const doPeitoril = dy - f.b
  const moldura = 0.062 * g
  const doLado = ax - f.a
  let luz = 0
  if (doPeitoril >= 0 && doPeitoril < 0.062 * g && ax < f.a + moldura * 1.5) {
    // O peitoril: uma régua grossa, clara em cima.
    pintarPedra(s, tons.cantaria, (doPeitoril < 0.026 * g ? 0.75 : -0.35) - 0.2 * (dx / f.a) + mancha(x, y, 41) * 0.5)
    if (acesa > 0 && doPeitoril < 0.026 * g) tingir(s, CLARAO, 0.42 * acesa)
    return 0
  }
  if (doPeitoril < 0 && doLado < moldura && daVerga > -moldura * 1.15) {
    // A pedra do fecho desce um pouco mais que as outras.
    const doFecho = 0.052 * g - daVerga * 0.16 - ax
    if (doFecho > 0 && daVerga < 0) {
      pintarPedra(s, tons.cantaria, 0.5 - (dx / (0.07 * g)) * 0.4)
      return doFecho < 0.006 * g ? -0.2 : 0
    }
    pintarPedra(s, tons.cantaria, (dx < 0 ? 0.15 : -0.35) + mancha(x, y, 42) * 0.7)
    // A quina de dentro devolve a luz do quarto; a de fora, a do céu.
    const deDentro = Math.min(doLado > 0 ? doLado : 99, daVerga < 0 ? -daVerga : 99)
    if (deDentro < 0.018 * g) {
      if (acesa > 0) tingir(s, CLARAO, 0.5 * acesa)
      return 0.04
    }
    return doLado > moldura * 0.8 || -daVerga > moldura * 0.95 ? (dx < 0 || daVerga < 0 ? 0.12 : -0.14) : 0
  }
  if (doPeitoril >= 0.062 * g && doPeitoril < 0.13 * g && ax < f.a + moldura * 1.5) luz -= 0.22 * (1 - (doPeitoril - 0.062 * g) / (0.068 * g))
  // A água suja das pontas do peitoril.
  const daPonta = Math.abs(ax - f.a - moldura) / (0.045 * g)
  if (doPeitoril > 0 && daPonta < 1) luz -= 0.2 * (1 - daPonta) * hash(i, dx > 0 ? 1 : 0, 773)
  if (acesa > 0) {
    const fx = doLado > moldura ? doLado - moldura : 0
    const fy = doPeitoril > 0 ? doPeitoril : daVerga < -moldura ? -daVerga - moldura : 0
    const longe = Math.sqrt(fx * fx + fy * fy) / (0.24 * g)
    if (longe < 1) {
      const t = (1 - longe) * (1 - longe) * acesa
      tingir(s, CLARAO, 0.34 * t)
      luz += 0.06 * t
    }
  }
  return luz
}

// ---------- a parede ----------

/** O reboco de um ponto: a mancha larga, a menor dentro dela e as pinceladas de pé, do claro (à esquerda) ao escuro. */
function demao(x: number, y: number, aDireita: number): number {
  const risca = ruido(x * 0.19 + 1.9, y * 0.03 + 6.3)
  return 0.32 - 0.8 * aDireita + ruido(x * 0.03 + 8.7, y * 0.04 + 4.5) * 1.1 + ruido(x * 0.12 + 6.5, y * 0.14 + 5) * 0.8 + 0.3 * suave(0.08, 0.22, risca) - 0.3 * suave(-0.1, -0.2, risca)
}

/** A altura de um bloco do cunhal e de uma fiada riscada no reboco, em casas. */
const BLOCO = 0.155
const RISCO = 0.2

/** A parede numa peça só: o reboco com as juntas riscadas, os cunhais, as janelas, o tirante e a sombra do beiral. */
function parede(o: Obra, f: Fachada, aceso: boolean): void {
  const { g, beiral, pe, tons } = o
  const { p0, p1, janelas, passo } = f
  const tirante: Ponto = [(janelas[0].x + janelas[1].x) / 2, f.meio - 0.04 * g]
  o.por(caixa(p0, beiral - 2, p1, pe, 0.6), (x, y, s, p) => {
    let i = Math.floor((x - janelas[0].x) / passo + 0.5)
    i = i < 0 ? 0 : i >= janelas.length ? janelas.length - 1 : i
    const j = janelas[i]
    const dx = x - j.x
    const dy = y - f.meio
    const daVerga = dy + f.b - f.arco * (dx / f.a) * (dx / f.a)
    const acesa = aceso && !j.pregada ? LUZ_DO_QUARTO[j.dentro] : 0
    if (dx > -f.a && dx < f.a && dy < f.b && daVerga > 0) {
      pintarVao(s, o, f, i, acesa > 0, dx, dy, daVerga)
      return
    }
    let m = demao(x, y, (x - p0) / (p1 - p0))
    let luz = 0
    // Os cunhais: blocos compridos e curtos, um em cima do outro.
    const daQuina = Math.min(x - p0, p1 - x)
    const bloco = (y - f.cornija) / (BLOCO * g)
    const qual = Math.floor(bloco)
    const comprido = ((qual & 1) === 0 ? 0.2 : 0.125) * g + (hash(qual, x < 0 ? 1 : 2, 781) - 0.5) * 0.03 * g
    if (daQuina < comprido && y > f.cornija) {
      pintarPedra(s, tons.cantaria, m * 0.7 - 0.15 + (hash(qual, x < 0 ? 3 : 4, 782) - 0.5) * 0.6)
      const naJunta = (bloco - qual) * BLOCO * g
      luz += naJunta < 0.018 * g ? -0.26 : naJunta < 0.04 * g ? 0.1 : comprido - daQuina < 0.018 * g ? (x < 0 ? -0.24 : 0.04) : 0
      if (daQuina < 0.02 * g) luz += x < 0 ? 0.14 : -0.14
    } else {
      // As juntas riscadas no reboco, quase apagadas.
      const fiada = (y - f.cornija) / (RISCO * g)
      const linha = Math.floor(fiada)
      const coluna = x / (0.42 * g) + (linha & 1) * 0.5
      if (fiada - linha < 0.07 || coluna - Math.floor(coluna) < 0.035) m -= 0.32
      pintarPedra(s, tons.parede, m)
    }
    // A água que passou da calha.
    const agua = ruido(x * 0.16 + 2.7, y * 0.02 + 1.1)
    if (agua > 0.1) luz -= (agua - 0.1) * 0.7
    luz += emVoltaDoVao(s, o, f, i, acesa, dx, dy, daVerga, x, y)
    // A ferrugem que desce do tirante.
    const doTirante = y - tirante[1]
    if (doTirante > 0 && x > tirante[0] - 0.1 * g && x < tirante[0] + 0.1 * g) sujar(s, FERRUGEM, 0.6 * escorrido(x * 1.6, y, 0.74 - doTirante / (0.62 * g), p))
    // A sombra do beiral, funda e de beira mole; e a do pé.
    const desce = y - beiral
    luz -= 0.42 * suave(0.44 * g, 0.16 * g, desce + ruido(x * 0.06, 7.7) * 0.06 * g)
    luz -= 0.12 * suave(f.embasamento - 0.3 * g, f.embasamento, y + ruido(x * 0.06, y * 0.05) * 0.4 * g)
    s[3] += luz
  }, { contorno: 0.34 })
  // O tirante que não deixa a parede abrir: o X de ferro com a porca no meio.
  const [tx, ty] = tirante
  const r = 0.082 * g
  const xis: Forma = {
    b: [tx - r, ty - r, tx + r, ty + r],
    d(x, y) {
      const [u, v] = [(x - tx + (y - ty)) * Math.SQRT1_2, (y - ty - (x - tx)) * Math.SQRT1_2]
      const [au, av] = [Math.abs(u), Math.abs(v)]
      return Math.min(Math.max(Math.min(au, av) - 0.016 * g, Math.max(au, av) - r), Math.sqrt(u * u + v * v) - 0.032 * g)
    },
  }
  o.por(xis, (x, y, s, p) => {
    tingirFerro(s, tons.ferro, 0.3 - 0.2 * ((x - tx + y - ty) / r) + batida(x, y, p) * 0.5)
    sujar(s, FERRUGEM, 0.3)
  }, { contorno: 0.34, projeta: { dist: 0.035 * g, forca: 0.4, suave: 0.02 * g } })
}

/** A cornija debaixo do beiral: duas réguas de pedra quase na sombra, e as mísulas entre as janelas. */
function cornija(o: Obra, f: Fachada): void {
  const { g, beiral, tons } = o
  const { p0, p1, janelas, passo } = f
  const topo = beiral + 0.05 * g
  o.por(caixa(p0 - 0.035 * g, topo, p1 + 0.035 * g, f.cornija, 0.6), (x, y, s) => {
    const t = (y - topo) / (f.cornija - topo)
    const m = mancha(x, y * 1.4, 51) * 0.7 - 0.5 * ((x - p0) / (p1 - p0))
    pintarPedra(s, tons.cantaria, m - 0.35 + (t > 0.5 && t < 0.68 ? 0.85 : t > 0.86 ? -0.5 : 0))
    s[3] += t < 0.5 ? -0.3 + 0.2 * t : t > 0.68 ? -0.16 : 0
  }, { contorno: 0.28, projeta: { dist: 0.05 * g, forca: 0.36, suave: 0.03 * g } })
  const [a, alto] = [0.058 * g, 0.2 * g]
  const y0 = f.cornija - 0.03 * g
  for (let i = 0; i <= janelas.length; i += 1) {
    const x = janelas[0].x + (i - 0.5) * passo
    if (x < p0 + 0.04 * g || x > f.cano - 0.1 * g) continue
    o.por(poligono([[x - a, y0], [x + a, y0], [x + a, y0 + alto * 0.36], [x + a * 0.5, y0 + alto * 0.62], [x + a * 0.5, y0 + alto], [x - a * 0.5, y0 + alto], [x - a * 0.5, y0 + alto * 0.62], [x - a, y0 + alto * 0.36]]), (px, py, s) => {
      pintarPedra(s, tons.cantaria, -0.25 - 0.55 * ((px - x) / a) + (py < y0 + alto * 0.12 ? 0.3 : 0) + mancha(px, py, 52 + i) * 0.5)
      s[3] -= 0.14
    }, { contorno: 0.3, bisel: 0.7, projeta: { dist: 0.07 * g, forca: 0.34, suave: 0.03 * g } })
  }
}

/** O embasamento: a pedra escura do pé, com os respiros do porão embaixo de uma janela sim, outra não. */
function embasamento(o: Obra, f: Fachada): void {
  const { g, pe, tons } = o
  const { p0, p1, janelas, passo } = f
  const topo = f.embasamento
  o.por(caixa(p0 - 0.045 * g, topo, p1 + 0.045 * g, pe, 0.8), (x, y, s) => {
    acharPedra(x, 0.52 * g, 791)
    pintarPedra(s, tons.pe, 0.2 + mancha(x, y, 61) * 1.1 + (hash(PEDRA[2], 1, 792) - 0.5) * 0.7 - 0.5 * ((x - p0) / (p1 - p0)))
    s[3] += (y < topo + 0.028 * g ? 0.2 : 0) - 0.1 * suave(topo + 0.07 * g, pe, y) + (PEDRA[0] < 0.018 * g ? -0.2 : PEDRA[0] < 0.04 * g ? 0.05 : 0)
    const i = Math.floor((x - janelas[0].x) / passo + 0.5)
    if (i < 0 || i >= janelas.length || (i & 1) === 1) return
    const ax = Math.abs(x - janelas[i].x)
    const ay = Math.abs(y - topo - 0.085 * g)
    if (ax < 0.12 * g && ay < 0.034 * g) {
      const grade = ax / (0.048 * g)
      if (grade - Math.floor(grade) > 0.34) {
        pintarPedra(s, tons.pe, -1)
        s[3] = -0.3
      }
    } else if (ax < 0.135 * g && ay < 0.05 * g) s[3] += y > topo + 0.085 * g ? 0.12 : -0.14
  }, { contorno: 0.34, bisel: 0.7 })
}

/** Três tábuas pregadas por fora de uma janela, cada uma caindo para um lado. */
function tabuas(o: Obra, f: Fachada, j: Janela): void {
  const { g } = o
  for (let n = 0; n < 3; n += 1) {
    const y = f.meio + f.b * (-0.52 + n * 0.55)
    const cai = (hash(n, 4, 795) - 0.5) * 0.3
    const [a, meia] = [f.a + (0.05 + 0.05 * hash(n, 5, 796)) * g, 0.052 * g]
    const de: Ponto = [j.x - a, y - a * cai]
    const ate: Ponto = [j.x + a * 0.96, y + a * cai]
    o.por(poligono([[de[0], de[1] - meia], [ate[0], ate[1] - meia], [ate[0] + 0.02 * g, ate[1] + meia * 0.3], [ate[0] - 0.01 * g, ate[1] + meia], [de[0] - 0.015 * g, de[1] + meia]]), (px, py, s) => {
      const longe = py - y - (px - j.x) * cai
      s[0] = MADEIRA[0]
      s[1] = MADEIRA[1]
      s[2] = MADEIRA[2]
      s[3] = 0.02 + ruido(px * 0.05 + n * 5, longe * 0.5 + n) * 0.6 + (longe < -meia * 0.6 ? 0.18 : longe > meia * 0.66 ? -0.16 : 0)
      const doPrego = Math.abs(px - j.x) - a * 0.86
      if (doPrego * doPrego + longe * longe < (0.014 * g) ** 2) s[3] -= 0.34
    }, { contorno: 0.32, projeta: { dist: 0.06 * g, forca: 0.4, suave: 0.025 * g } })
  }
}

// ---------- a água da chuva: a calha, o cano e o balde ----------

/** A calha em toda a beira da frente: meia cana de chumbo, com os ganchos e a ferrugem. */
export function calha(o: Obra): void {
  const { g, x0, x1, beiral, tons } = o
  const y0 = beiral - 0.015 * g
  const alto = 0.095 * g
  const entre = 0.66 * g
  o.por(caixa(x0 - 0.012 * g, y0, x1 + 0.012 * g, y0 + alto, 0.03 * g), (x, y, s, p) => {
    const t = (y - y0 + ruido(x * 0.05, 4.4) * 0.02 * g) / alto
    let m = (t < 0.26 ? 1 : t < 0.55 ? 0.1 : -0.6) - 0.85 * ((x - x0) / (x1 - x0)) + ruido(x * 0.04, y * 0.2) * 0.9
    const j = x / entre + 0.37
    const doGancho = (j - Math.floor(j)) * entre
    if (doGancho < 0.034 * g) m += 0.4
    else if (doGancho < 0.06 * g) m -= 0.6
    pintarPedra(s, tons.chumbo, m)
    sujar(s, FERRUGEM, 0.5 * escorrido(x, y * 2, doGancho < 0.07 * g ? 0.6 : 0.26, p))
  }, { contorno: 0.3, projeta: { dist: 0.06 * g, forca: 0.4, suave: 0.03 * g } })
}

/** O cano de descida, que desce da calha até quase o chão. */
function cano(o: Obra, f: Fachada): void {
  const { g, beiral, pe, tons } = o
  const x = f.cano
  const r = 0.046 * g
  const [topo, fim] = [beiral + 0.06 * g, pe - 0.2 * g]
  const volta = (q: number): number => 0.3 * r * Math.sqrt(Math.max(0, 1 - q * q))
  const tubo: Forma = { b: [x - r, topo, x + r, fim + r * 0.3], d: (px, py) => Math.max(Math.abs(px - x) - r, topo - py, py - fim - volta((px - x) / r)) }
  const cintas = [topo + (fim - topo) * 0.3, topo + (fim - topo) * 0.76]
  o.por(tubo, (px, py, s, p) => {
    const q = (px - x) / r
    let t = LUZ_EM_PE(q) * 0.8 + batida(px, py, p) * 0.7
    let fonte = 0.2
    for (const onde of cintas) {
      const longe = py - volta(q) - onde
      if (longe > -0.028 * g && longe < 0.028 * g) t += longe < -0.006 * g ? 0.2 : 0.05
      else if (longe >= 0.028 * g && longe < 0.4 * g) {
        fonte = 0.8 - longe / (0.6 * g)
        if (longe < 0.055 * g) t -= 0.12
      }
    }
    tingirFerro(s, tons.ferro, t - 0.22 * suave(0.4 * g, 0.12 * g, py - beiral))
    sujar(s, FERRUGEM, 0.8 * escorrido(px * 1.4, py, fonte, p))
  }, { contorno: 0.32, projeta: { dist: 0.07 * g, forca: 0.36, suave: 0.03 * g } })
}

/** O balde que apara a água do cano: as aduelas, os dois arcos de ferro e a água até a beira. */
function balde(o: Obra, x: number, pe: number): void {
  const { g, tons } = o
  const [r, alto] = [0.088 * g, 0.13 * g]
  const boca = pe - alto
  o.por(poligono([[x - r, boca], [x + r, boca], [x + r * 0.82, pe], [x + r * 0.4, pe + 0.02 * g], [x - r * 0.4, pe + 0.02 * g], [x - r * 0.82, pe]]), (px, py, s, p) => {
    const desce = (py - boca) / alto
    const noArco = Math.abs(desce - 0.28) < 0.09 || Math.abs(desce - 0.76) < 0.08
    tingirFerro(s, tons.ferro, LUZ_EM_PE((px - x) / r) * 0.75 + (noArco ? 0.12 : 0) + batida(px, py, p) * 0.4)
    if (!noArco) sujar(s, MADEIRA, 0.7)
  }, { contorno: 0.34, projeta: { dist: 0.04 * g, forca: 0.36, suave: 0.03 * g } })
  o.por(elipse(x, boca, r * 1.05, r * 0.36), (px, py, s) => {
    const ex = (px - x) / (r * 1.05)
    const ey = (py - boca) / (r * 0.36)
    if (ex * ex + ey * ey > 0.62) tingirFerro(s, tons.ferro, 0.62 - 0.3 * ex)
    else pintarPedra(s, VIDRO_AZULADO, ex < -0.1 ? 0.3 : -0.5)
  }, { contorno: 0.24 })
}

// ---------- a fachada inteira ----------

/** A fachada, do pé à cornija. A calha vai por cima, depois (`calha`). */
export function fachada(o: Obra, jeito: JeitoDaFachada): void {
  const f = novaFachada(o, jeito)
  parede(o, f, jeito.aceso)
  const pregada = f.janelas.find((j) => j.pregada)
  if (pregada !== undefined) tabuas(o, f, pregada)
  embasamento(o, f)
  cornija(o, f)
  cano(o, f)
  balde(o, f.cano + 0.005 * o.g, o.pe - 0.005 * o.g)
}

/** De onde até onde vai o pé da casa, em px: é a base da sombra dela no chão. */
export function peDaCasa(o: Obra): Ponto {
  const entra = (BEIRAL - 0.045) * o.g
  return [o.x0 + entra, o.x1 - entra]
}
