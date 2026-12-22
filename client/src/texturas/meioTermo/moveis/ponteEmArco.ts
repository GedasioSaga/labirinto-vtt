/**
 * PONTE EM ARCO (22/12/2026, item 16 do goal, família "Pontes de pedra e de tábua"): a ponte de jardim, de corrimão laqueado,
 * vista de cima. O tablado sobe e desce num arco: as tábuas são largas e claras no alto e vão estreitando e escurecendo para
 * as duas pontas, porque ali descem. De cada lado corre um corrimão de laca que abre numa curva leve, com três travessas de
 * cravo de latão, e acaba num bloco quadrado entalhado em caracol, já fora do tablado.
 *
 * A 25% de zoom sobram as duas linhas de laca que se abrem nas pontas, com a madeira clara no meio: é o que a separa da
 * ponte de hoje (`ponte.ts`), de corrimão reto e da cor da madeira. De cima o arco não muda a silhueta; quem conta que ela
 * sobe é a tábua que estreita, a luz do tablado e a sombra na água, que é uma barriga: larga no meio e nada nas pontas.
 *
 * A ponte corre no lado maior da pegada. Esticada, ganha tábuas. Material: `madeira` (o tablado; na versão de madeira crua,
 * também o corrimão); a laca e o latão são de cada versão. Lê `c.giro` (a luz) e `c.variante` (o jeito que sai do id). As
 * outras versões estão em `versoes/ponteEmArcoVersoes.ts`.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { caixa, elipse, type Forma } from './formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type Cena } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { claridade, liso, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { levada } from './apoioDosCaixotes'
import { doJeito } from './apoioDoCais'
import { ALFA_DO_VAO, CORTE, ESCURO_DA_PONTE, faixa, madeirasDaPonte, MUSGO, ponteDaPegada, porPrancha, vezes, type MadeirasDaPonte, type Ponte } from './apoioDasPontes'

// ---------- as cores ----------

/** Os três tons do corrimão. */
export interface Laca {
  readonly clara: Rgb
  readonly meio: Rgb
  readonly funda: Rgb
}

export const LACA_VERMELHA: Laca = { clara: rgb('#c86f58'), meio: rgb('#a5493c'), funda: rgb('#6a2f33') }
export const LACA_ARROXEADA: Laca = { clara: rgb('#977190'), meio: rgb('#6a4660'), funda: rgb('#432b41') }
const LATAO: Rgb = rgb('#a48a57')
/** A madeira que aparece onde a laca caiu, e o fundo claro que sobra na beira da casca. */
const DEBAIXO_DA_LACA = rgb('#8a7560')
const FUNDO_DA_LACA = rgb('#d3bb98')

/** O que muda de uma versão para a outra. Sem nada: a laca vermelha, inteira. */
export interface DesenhoDoArco {
  readonly laca?: Laca
  /** O corrimão de madeira crua: os tons saem do material, com o veio e a cavilha no lugar do latão. */
  readonly crua?: boolean
  /** Cintas de latão no corrimão, junto do caracol. */
  readonly cintas?: boolean
  /** De 0 a 1: quanto o tablado escurece (a madeira que casa com a laca funda). */
  readonly escuro?: number
  /** A laca descascada, o tablado cinza, uma tábua que falta e o musgo nas pontas. */
  readonly velha?: boolean
}

// ---------- as medidas (px do protótipo, na pegada de fábrica) ----------

const MEIA_DE_FABRICA = 78.4
/** Quanto o tablado para antes da pegada, nas pontas e dos lados: o resto é do corrimão e do caracol. */
const SOBRA_NA_PONTA = 7
const SOBRA_DO_LADO = 12
/** O eixo do corrimão a partir da beira da pegada, no alto do arco, e quanto ele abre até a ponta. */
const EIXO_DO_CORRIMAO = 16.4
const ABRE = 7
/** A meia largura do corrimão, a da régua de baixo e quanto ela fica para dentro. */
const MEIO_CORRIMAO = 4.9
const MEIA_REGUA = 2.5
const REGUA_PARA_DENTRO = 11.4
/** O meio lado do bloco do caracol. */
const MEIO_BLOCO = 9
/** Uma tábua no alto do arco (0,4 casa), e a altura do arco: quem estreita as das pontas. */
const TABUA = 22.4
const FLECHA = 58
const FRESTA = 1.1
/** O canal mais claro do corrimão antes da luz: o lado dele que olha para ela ainda clareia um terço. */
const CLARO_DO_CORRIMAO = 178
/** Onde ficam as travessas, em fração da meia ida. */
const TRAVESSAS = [-0.52, 0, 0.52] as const
/** A altura do alto do arco até a água, em casas, e a do corrimão até o tablado (px). */
const ALTURA = 0.8
const CORRIMAO_ACIMA = 19

interface Arco {
  readonly P: Ponte
  readonly k: number
  readonly ida: number
  readonly beira: number
  /** Quanto o tablado sobe por px no ponto `a`. */
  sobe(a: number): number
  /** O eixo do corrimão em `a`, a partir do meio da ponte (do lado positivo), e quanto ele se inclina ali. */
  eixo(a: number): number
  inclina(a: number): number
}

function armar(P: Ponte): Arco {
  const k = Math.min(1, P.meia / MEIA_DE_FABRICA)
  const ida = P.ida - SOBRA_NA_PONTA * k
  const eixo = (a: number): number => P.meia - (EIXO_DO_CORRIMAO - ABRE * Math.abs(a / P.ida) ** 2.4) * k
  return { P, k, ida, beira: P.meia - SOBRA_DO_LADO * k, sobe: (a) => (-2 * FLECHA * k * a) / (ida * ida), eixo, inclina: (a) => (eixo(a + 0.5) - eixo(a - 0.5)) }
}

// ---------- o tablado ----------

/** As tábuas do meio para as pontas: todas da mesma largura no arco, e por isso mais estreitas, de cima, onde ele desce. */
function cortesDoArco(arco: Arco): number[] {
  const passo = 0.25
  let comprida = 0
  for (let a = passo / 2; a < arco.ida; a += passo) comprida += Math.sqrt(1 + arco.sobe(a) ** 2) * passo
  const n = Math.max(3, Math.round((comprida * 2) / (TABUA * arco.k)) | 1)
  const larga = (comprida * 2) / n
  const cortes: number[] = []
  let [andou, falta] = [0, larga / 2]
  for (let a = passo / 2; a < arco.ida && cortes.length < (n - 1) / 2; a += passo) {
    andou += Math.sqrt(1 + arco.sobe(a) ** 2) * passo
    if (andou < falta) continue
    cortes.push(a)
    falta += larga
  }
  return [-arco.ida, ...cortes.map((a) => -a).reverse(), ...cortes, arco.ida]
}

/** A cor da tábua que está em `a`: clara no alto, na madeira funda nas pontas. */
function corDaTabua(mad: MadeirasDaPonte, t: number, q: DesenhoDoArco): Rgb {
  const longe = Math.abs(t)
  const noAlto = vezes(misturar(mad.nova, CORTE, 0.2), 0.9)
  const nova = longe < 0.5 ? misturar(noAlto, mad.novaEscura, passoSuave(0.08, 0.5, longe) * 0.6) : misturar(misturar(noAlto, mad.novaEscura, 0.6), mad.gasta, passoSuave(0.5, 1, longe) * 0.92)
  const cor = q.velha === true ? misturar(nova, vezes(mad.velha, 1.12 - 0.3 * longe), 0.72) : nova
  return misturar(cor, mad.gasta, q.escuro ?? 0)
}

function porTablado(arco: Arco, mad: MadeirasDaPonte, q: DesenhoDoArco, sem: number): void {
  const { P, k, ida, beira } = arco
  const cortes = cortesDoArco(arco)
  P.por(caixa(-ida + 2, -beira + 3, ida - 2, beira - 3), liso([0x2c, 0x25, 0x21]), { bisel: 0, contorno: 0, alfa: q.velha === true ? ALFA_DO_VAO : 0.9 })
  const falta = q.velha === true ? Math.round((cortes.length - 1) * 0.7) : -1
  // As duas travessas do arco, por baixo: só a tábua que falta as deixa ver.
  if (q.velha === true) for (const lado of [-1, 1]) P.por(caixa(-ida + 4, lado * (beira - 24 * k) - 6 * k, ida - 4, lado * (beira - 24 * k) + 6 * k, 1), liso(misturar(mad.funda, mad.gasta, 0.35)), { bisel: 1.6, contorno: 0.2 }, (a, b, s) => { s[3] += ruido(a * 0.04 + sem, b * 0.8 + lado * 9) * 0.3 })
  cortes.slice(1).forEach((ate, i) => {
    const de = cortes[i]
    const a = (de + ate) / 2
    if (i === falta) return
    // A luz do arco: o lado que sobe de frente para ela clareia, o outro escurece.
    const luz = 0.28 * claridade(P.luz, arco.sobe(a) * 1.25, 0)
    const partida = falta > 0 && i === falta - 3
    porPrancha(P, {
      a,
      b: partida ? -beira * 0.3 : (hash(i, sem, 5501) - 0.5) * 1.6,
      ang: QUARTO + (q.velha === true ? (hash(i, sem, 5502) - 0.5) * 0.02 : 0),
      meio: partida ? beira * 0.69 : beira - 1 - 1.4 * hash(i, sem, 5503),
      meia: (ate - de - FRESTA) / 2,
      cor: vezes(corDaTabua(mad, a / ida, q), 0.96 + 0.08 * hash(i, sem, 5504)),
      sem: sem + i * 5,
      pontas: partida ? ['serrada', 'lascada'] : ['serrada', 'serrada'],
      roida: q.velha === true ? 1 : 0.4,
      corte: 0.5,
      veio: q.velha === true ? 1 : 0.82,
      bisel: 1.5,
      pregos: [-1, 1].flatMap((lado) => [-1, 1].map((v) => [lado * (beira - 24 * k), (v * (ate - de)) / 4.4] as const)),
      noLugar: () => luz,
    })
  })
}

/** A sombra na água: cada ponto do tablado cai tão longe quanto ele está alto. No meio ela passa da beira, nas pontas encosta. */
function sombraDoArco({ P, ida, beira, k }: Arco, alto: number): Forma {
  const l = Math.hypot(P.luz[0], P.luz[1])
  const passo = Math.hypot(SOMBRA_X, SOMBRA_Y) * alto
  const [sa, sb] = [(-P.luz[0] / l) * passo, (-P.luz[1] / l) * passo]
  const altura = (a: number): number => Math.max(0, 1 - (a / ida) ** 2)
  const meia = beira + 4 * k
  return {
    b: [-ida + Math.min(0, sa), -meia + Math.min(0, sb), ida + Math.max(0, sa), meia + Math.max(0, sb)],
    d(a, b) {
      const de = a - sa * altura(a - sa * altura(a))
      const atraves = Math.abs(b - sb * altura(de)) - meia
      const aoLongo = Math.abs(de) - ida
      return atraves > aoLongo ? atraves : aoLongo
    },
  }
}

// ---------- o corrimão ----------

/**
 * A laca: o tom do meio, um fio claro do lado da luz e um fundo do outro, com a borda macia de um pixel. Sem brilho de
 * verniz: em degradê, ela lia como cano de plástico. `desvio` diz a quantos px do eixo está o ponto.
 */
function pintarLaca(P: Ponte, laca: Laca, q: DesenhoDoArco, meia: number, sem: number, desvio: (a: number, b: number) => number, aoLongo: (a: number, b: number) => number): Risco {
  const paraALuz = P.luz[1] < 0 ? -1 : 1
  return (a, b, s, escala) => {
    const v = desvio(a, b) * paraALuz
    const u = aoLongo(a, b)
    tingir(s, laca.clara, (0.62 + 0.7 * ruido(u * 0.07 + sem, 3.1)) * traco(v - meia * 0.36, meia * 0.2, escala))
    tingir(s, laca.funda, 0.5 * traco(v + meia * 0.74, meia * 0.2, escala))
    if (q.crua === true) s[3] += ruido(u * 0.04 + sem, v * 1.5) * 0.3 + ruido(u * 0.09, v * 0.5 + sem) * 0.12
    else s[3] += ruido(u * 0.05 + sem, v * 0.2) * 0.12
    s[3] = Math.min(s[3], (CLARO_DO_CORRIMAO - s[0]) / (s[0] + 22))
    if (q.velha !== true) return
    // A casca cai em lascas compridas, no rumo do corrimão; na beira dela sobra o fundo claro.
    const caiu = ruido(u * 0.075 + sem, v * 0.24 + 4.4) + 0.5 * ruido(u * 0.26, v * 0.55 + sem)
    tingir(s, FUNDO_DA_LACA, 0.5 * passoSuave(0.0, 0.05, caiu))
    const nua = passoSuave(0.05, 0.09, caiu)
    if (nua <= 0) return
    tingir(s, DEBAIXO_DA_LACA, 0.95 * nua)
    s[3] += nua * (ruido(u * 0.06 + sem, v * 1.4) * 0.34 - 0.05)
  }
}

/** O bloco da ponta, com o caracol entalhado: um sulco só, que sai do corrimão e se enrola até o miolo. */
function porCaracol(arco: Arco, laca: Laca, q: DesenhoDoArco, ponta: -1 | 1, lado: -1 | 1, sem: number): void {
  const { P, k } = arco
  const meio = MEIO_BLOCO * k
  const a = ponta * (P.ida - meio - 1)
  const lugar = { x: a, y: lado * arco.eixo(a), ang: Math.atan(lado * arco.inclina(a)) }
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const passo = 3.7 * k
  const paraALuz = Math.hypot(P.luz[0], P.luz[1])
  const [lx, ly] = [P.luz[0] / paraALuz, P.luz[1] / paraALuz]
  const naLaca = pintarLaca(P, { ...laca, clara: laca.meio, funda: laca.meio }, q, meio, sem, (x, y) => (y - lugar.y) * co - (x - lugar.x) * si, (x, y) => (x - lugar.x) * co + (y - lugar.y) * si)
  /** A quantos px está o sulco do caracol; longe, fora dele. O giro é espelhado de um canto para o outro. */
  const doSulco = (x: number, y: number): number => {
    const u = ((x - lugar.x) * co + (y - lugar.y) * si) * -ponta
    const v = ((y - lugar.y) * co - (x - lugar.x) * si) * lado
    const r = Math.sqrt(u * u + v * v)
    if (r > meio * 0.86 || r < 0.9 * k) return LONGE_DO_SULCO
    const volta = r / passo - Math.atan2(v, u) / (Math.PI * 2)
    return (volta - Math.round(volta)) * passo
  }
  P.por(levada(caixa(-meio, -meio, meio, meio, 1.6), lugar), liso(laca.meio), { bisel: 2, contorno: 0.2, projeta: { dist: 3, forca: 0.36, suave: 1.2 } }, (x, y, s, escala) => {
    naLaca(x, y, s, escala)
    tingir(s, laca.clara, 0.62 * traco(doSulco(x + lx * 0.95, y + ly * 0.95), 0.5 * k, escala))
    tingir(s, laca.funda, 0.92 * traco(doSulco(x, y), 0.72 * k, escala))
    if (Math.hypot(x - lugar.x, y - lugar.y) < 1.5 * k) tingir(s, laca.funda, 0.8)
  })
}

const LONGE_DO_SULCO = 9

function porCorrimao(arco: Arco, laca: Laca, q: DesenhoDoArco, lado: -1 | 1, sem: number): void {
  const { P, k } = arco
  const ate = P.ida - MEIO_BLOCO * k * 1.6
  const naBeira = (fora: number, meia: number): Forma => faixa(-ate, ate, (a) => lado * (arco.eixo(a) + fora) - meia, (a) => lado * (arco.eixo(a) + fora) + meia, 4)
  const aoLongo = (a: number): number => a
  const pintada = (fora: number, meia: number, s: number): Risco => pintarLaca(P, laca, q, meia, s, (a, b) => b - lado * (arco.eixo(a) + fora), aoLongo)
  // A régua de baixo: mais funda, na sombra do corrimão.
  const regua = naBeira(-REGUA_PARA_DENTRO * k, MEIA_REGUA * k)
  P.por(regua, liso(misturar(laca.meio, laca.funda, 0.4)), { bisel: 1.4, contorno: 0.2, projeta: { dist: 3.2, forca: 0.36, suave: 1.1 } }, pintada(-REGUA_PARA_DENTRO * k, MEIA_REGUA * k, sem + 1))
  TRAVESSAS.forEach((onde, i) => {
    // Na velha, uma travessa já se foi.
    if (q.velha === true && i === 2 && lado === -1) return
    const a = onde * P.ida
    const [de, fim] = [-(REGUA_PARA_DENTRO + 4.6) * k, (MEIO_CORRIMAO + 3.4) * k]
    const meio = (fim - de) / 2
    const lugar = { x: a, y: lado * (arco.eixo(a) + (de + fim) / 2), ang: Math.atan(lado * arco.inclina(a)) }
    P.por(levada(caixa(-3.5 * k, -meio, 3.5 * k, meio, 1.2), lugar), liso(misturar(laca.meio, laca.funda, 0.18)), { bisel: 1.6, contorno: 0.22, projeta: { dist: 4, forca: 0.38, suave: 1.1 } }, (x, y, s) => { s[3] += ruido(x * 0.3 + sem, y * 0.3) * 0.16 })
  })
  P.por(naBeira(0, MEIO_CORRIMAO * k), liso(laca.meio), { bisel: 2.2 * k, contorno: 0.2, projeta: { dist: CORRIMAO_ACIMA * 0.36 * k, forca: 0.42, suave: 1.6 } }, pintada(0, MEIO_CORRIMAO * k, sem))
  TRAVESSAS.forEach((onde) => {
    const a = onde * P.ida
    porCravo(P, a, lado * arco.eixo(a), 2.9 * k, q, laca)
  })
  if (q.cintas === true) {
    for (const ponta of [-1, 1]) {
      for (const recuo of [22, 28]) {
        const a = ponta * (P.ida - recuo * k)
        const lugar = { x: a, y: lado * arco.eixo(a), ang: Math.atan(lado * arco.inclina(a)) }
        P.por(levada(caixa(-1.5 * k, -(MEIO_CORRIMAO + 0.7) * k, 1.5 * k, (MEIO_CORRIMAO + 0.7) * k, 0.8), lugar), { classe: 'metal', rgb: LATAO }, { bisel: 1, contorno: 0.2, metal: 0.08 })
      }
    }
  }
}

/** O cravo que prende a travessa: de latão, ou a cavilha de madeira no corrimão cru. */
function porCravo(P: Ponte, a: number, b: number, r: number, q: DesenhoDoArco, laca: Laca): void {
  const sombra = { dist: 0.9, forca: 0.4, suave: 0.6 }
  if (q.crua === true) P.por(elipse(a, b, r * 0.82, r * 0.82), liso(misturar(laca.funda, CORTE, 0.12)), { bisel: 0.8, contorno: 0.24 })
  else P.por(elipse(a, b, r, r), { classe: 'metal', rgb: q.velha === true ? vezes(LATAO, 0.8) : LATAO }, { bisel: r * 0.8, contorno: 0.26, metal: q.velha === true ? 0.04 : 0.1, projeta: sombra })
}

/** O musgo que tomou as pontas da ponte velha: manchas de través, na sombra do corrimão. */
function porMusgo(arco: Arco, sem: number): void {
  const { P, ida, beira } = arco
  P.por(caixa(-ida + 1, -beira + 2, ida - 1, beira - 2), liso(MUSGO), { bisel: 0, contorno: 0 }, (a, b, s) => {
    const daPonta = passoSuave(0.62, 1, Math.abs(a) / ida)
    const doLado = passoSuave(0.6, 1, Math.abs(b) / beira)
    const pega = ruido(a * 0.06 + sem, b * 0.045) + 0.6 * ruido(a * 0.24, b * 0.2 + sem) + 0.36 * daPonta + 0.16 * doLado - 0.36
    s[5] = 0.55 * passoSuave(0.0, 0.16, pega)
    s[3] += ruido(a * 0.7, b * 0.7 + sem) * 0.3
  })
}

// ---------- a ponte ----------

export function ponteEmArco(c: ContextoDoMovel, cena: Cena, q: DesenhoDoArco = {}): void {
  cena.corDoPiso = ESCURO_DA_PONTE
  const arco = armar(ponteDaPegada(c, cena))
  const mad = madeirasDaPonte(c.m.madeira)
  const sem = doJeito(c, 31)
  const vermelha = q.laca ?? LACA_VERMELHA
  const laca: Laca = q.crua === true ? { clara: misturar(mad.nova, CORTE, 0.55), meio: vezes(mad.nova, 1.06), funda: vezes(mad.novaEscura, 0.78) } : q.velha === true ? { clara: misturar(vermelha.clara, DEBAIXO_DA_LACA, 0.2), meio: misturar(vermelha.meio, DEBAIXO_DA_LACA, 0.16), funda: vermelha.funda } : vermelha
  arco.P.sombra({ forma: sombraDoArco(arco, c.g * ALTURA), z: 0, suave: 3.4, forca: 0.42 })
  porTablado(arco, mad, q, sem)
  if (q.velha === true) porMusgo(arco, sem)
  for (const lado of [-1, 1] as const) porCorrimao(arco, laca, q, lado, sem + 60 + lado)
  for (const lado of [-1, 1] as const) for (const ponta of [-1, 1] as const) porCaracol(arco, laca, q, ponta, lado, sem + 80 + lado * 3 + ponta)
}

export const montarPonteEmArco: MontarMovel = (c, cena) => ponteEmArco(c, cena)
