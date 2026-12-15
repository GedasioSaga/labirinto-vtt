/**
 * VIGA TRELIÇADA (14/12/2026): uma viga de ferro vazada, em caixa. Em cima, duas longarinas de cantoneira ligadas por
 * diagonais em zigue-zague, uma por casa; embaixo, o mesmo zigue-zague desencontrado, que se vê escuro pelos vãos. Em
 * cada encontro vai uma chapa de nó com quatro rebites. O chão aparece entre as barras, e a sombra da viga nele também:
 * é ela que diz que a viga está no alto.
 *
 * VERSÕES: `reta` (a primeira), `comPassarela` (uma grade de piso no meio, por onde se anda) e `partida` (rompeu no meio,
 * e as pontas vergaram até o chão). MATERIAL: `aco` (ferro).
 *
 * ESTICA: no comprimento ganha painéis inteiros, um zigue e um zague a cada duas casas; a grossura das barras sai da
 * altura da pegada. As pontas acabam numa travessa aparafusada, e uma viga encosta na outra por ela.
 *
 * AS DUAS VISTAS saem das mesmas barras no espaço (`daTrelica/ferro.ts`, `tubosEmDuasVistas.ts`): a peça lê `c.giro` e
 * `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 0.5 * G }`.
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { barraDeFerro, chapaRebitada, fitaDeFerro, sombraDoFerro, type BarraDeFerro, type ChapaRebitada, type OpcoesDoFerro } from './daTrelica/ferro'
import { gradeNaVista, paineisDaGrade } from './daTrelica/grade'
import { PISO_DE_AMEIXA, tonsDoMetalVelho, type TonsDoMetal } from './doTubulao/chapa'
import { sombraDaBarra } from './doCorpoEmPe/barras'
import type { Ponto3 } from './doCorpoEmPe/corpo'
import type { Cena, Sombra } from './motor'
import { montarNasDuasVistas, naTela, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do protótipo, numa viga de 1 casa = 56 px) ----------

const LADO_DA_VIGA = 56
/** Do eixo da viga ao eixo da longarina (as duas ficam a 0,75 casa uma da outra). */
const MEIO_VAO = 21
const LONGARINA = { larg: 7.84, alto: 6 }
/** O alto da viga (meia casa) e a altura do eixo das longarinas de cima e das de baixo. */
export const ALTURA_DA_VIGA = 28
const Z_DE_CIMA = 25
const Z_DE_BAIXO = 4.4
const DIAGONAL = { larg: 5, alto: 2.6 }
const DIAGONAL_DE_BAIXO = { larg: 4.2, alto: 2 }
const PASSO_DOS_NOS = 56
/** Quanto o primeiro nó fica da ponta da viga, e o eixo da travessa do fim. */
const RECUO_DO_NO = 9
const RECUO_DA_TRAVESSA = 3.4
const TRAVESSA = { larg: 6.4, alto: 6 }
const RAIO_DO_REBITE = 1.55
/** A grade de piso: meia largura, e quanto ela fica acima das longarinas. */
const MEIA_GRADE = 14
const GROSSURA_DA_GRADE = 3

const PARA_CIMA: Ponto3 = [0, 0, 1]

// ---------- a treliça dita em barras ----------

/** Um pedaço reto da viga: onde caem os nós, e de que lado da viga está o primeiro nó de cima. */
interface PedacoDeViga {
  readonly nos: readonly number[]
  readonly primeiro: 1 | -1
  /** Onde as longarinas começam e acabam, de um lado e do outro (a de y negativo, a de y positivo). */
  readonly de: readonly [number, number]
  readonly ate: readonly [number, number]
  /** Há uma travessa no começo e no fim? */
  readonly travessas: readonly [boolean, boolean]
}

interface Cores {
  readonly longarina: TonsDoMetal
  readonly diagonal: TonsDoMetal
  readonly no: TonsDoMetal
}

/** Tudo o que uma vista precisa para desenhar a viga. */
interface Canteiro {
  readonly c: ContextoDoMovel
  readonly k: number
  readonly quartos: number
  readonly girado: (q: Ponto3) => Ponto3
  readonly cores: Cores
  readonly sorte: number
}

/** A viga inteira de uma ponta à outra. */
function nosDaViga(w: number, k: number): number[] {
  const [de, ate] = [-w / 2 + RECUO_DO_NO * k, w / 2 - RECUO_DO_NO * k]
  const vaos = Math.max(1, Math.round(w / (PASSO_DOS_NOS * k)))
  return Array.from({ length: vaos + 1 }, (_, i) => de + ((ate - de) * i) / vaos)
}

/** De que lado da viga está o nó `i` do zigue-zague de cima. */
function ladoDoNo(p: PedacoDeViga, i: number): 1 | -1 {
  return i % 2 === 0 ? p.primeiro : p.primeiro === 1 ? -1 : 1
}

/** A barra levada para a tela girada. */
function girar(a: Canteiro, b: BarraDeFerro): BarraDeFerro {
  return { ...b, a: a.girado(b.a), b: a.girado(b.b), vira: a.girado(b.vira) }
}

function girarChapa(a: Canteiro, p: ChapaRebitada): ChapaRebitada {
  return { ...p, contorno: p.contorno.map(a.girado), vira: a.girado(p.vira), rebites: p.rebites.map(a.girado), furos: p.furos?.map(a.girado) }
}

/** O zigue-zague de um dos dois planos deitados. */
function ziguezague(p: PedacoDeViga, k: number, plano: 'cima' | 'baixo'): BarraDeFerro[] {
  const z = (plano === 'cima' ? Z_DE_CIMA + 1.4 : Z_DE_BAIXO) * k
  const { larg, alto } = plano === 'cima' ? DIAGONAL : DIAGONAL_DE_BAIXO
  return p.nos.slice(1).map((ate, i): BarraDeFerro => {
    const y = ladoDoNo(p, i) * (plano === 'cima' ? 1 : -1) * MEIO_VAO * k
    return { a: [p.nos[i], y, z], b: [ate, -y, z], vira: PARA_CIMA, larg: larg * k, alto: alto * k }
  })
}

function longarinas(p: PedacoDeViga, k: number, z: number): BarraDeFerro[] {
  return [0, 1].map((i): BarraDeFerro => {
    const y = (i === 0 ? -1 : 1) * MEIO_VAO * k
    return { a: [p.de[i], y, z * k], b: [p.ate[i], y, z * k], vira: PARA_CIMA, larg: LONGARINA.larg * k, alto: LONGARINA.alto * k }
  })
}

function travessas(p: PedacoDeViga, k: number, z: number): BarraDeFerro[] {
  const em = [p.travessas[0] ? p.de[0] + RECUO_DA_TRAVESSA * k : null, p.travessas[1] ? p.ate[0] - RECUO_DA_TRAVESSA * k : null]
  const y = (MEIO_VAO + LONGARINA.larg / 2) * k
  return em.filter((x): x is number => x !== null).map((x): BarraDeFerro => ({ a: [x, -y, z * k], b: [x, y, z * k], vira: PARA_CIMA, larg: TRAVESSA.larg * k, alto: TRAVESSA.alto * k }))
}

/** A chapa de nó de cima: pega na longarina e aponta para dentro, com um rebite em cada barra que chega. */
function noDeCima(x: number, lado: number, k: number, sorte: number): ChapaRebitada {
  const z = (ALTURA_DA_VIGA + 0.6) * k
  const g = (q: number): number => hash(Math.round(x * 3), q + lado * 5, sorte + 640) - 0.5
  const em = (dx: number, dentro: number): Ponto3 => [x + dx * k, lado * (MEIO_VAO + 4.3 - dentro) * k, z]
  const abre = 9.6 + g(1) * 2
  const bico = 5 + g(2) * 1.4
  const funda = 13.6 + g(3) * 1.8
  const rebites = [em(-6 + g(4), 4.2), em(6 + g(5), 4.2), em(-4.1, 10.2 + g(6)), em(4.1, 10.2 + g(7))]
  // De vez em quando um rebite caiu e ficou o furo.
  const caiu = g(8) > 0.36 ? 2 + (g(9) > 0 ? 1 : 0) : -1
  return {
    contorno: [em(-abre, 0), em(abre, 0), em(abre, 7.6), em(bico, funda), em(-bico, funda), em(-abre, 7.6)],
    vira: PARA_CIMA,
    rebites: rebites.filter((_, i) => i !== caiu),
    furos: rebites.filter((_, i) => i === caiu),
    grossa: 1.5 * k,
    raioDoRebite: RAIO_DO_REBITE * k,
  }
}

/** A chapa de nó de um plano de pé: `em` leva (ao longo, altura) para o espaço. */
function noDePe(em: (a: number, z: number) => Ponto3, vira: Ponto3, deCima: boolean, k: number): ChapaRebitada {
  const z = (v: number): number => (deCima ? Z_DE_CIMA + 2.6 - v : Z_DE_BAIXO - 2.8 + v) * k
  const q = (a: number, v: number): Ponto3 => em(a * k, z(v))
  return {
    contorno: [q(-8.6, 0), q(8.6, 0), q(8.6, 5.6), q(4.6, 10), q(-4.6, 10), q(-8.6, 5.6)],
    vira,
    rebites: [q(-5.6, 2.9), q(5.6, 2.9), q(-3.2, 7.2), q(3.2, 7.2)],
    grossa: 1.3 * k,
    raioDoRebite: RAIO_DO_REBITE * 0.86 * k,
  }
}

/** A tala de emenda: onde duas cantoneiras da longarina foram unidas topo a topo. */
function talaDeEmenda(x: number, lado: number, k: number): ChapaRebitada {
  const z = (ALTURA_DA_VIGA + 0.5) * k
  const y = lado * MEIO_VAO * k
  const [a, t] = [9 * k, 3.1 * k]
  return {
    contorno: [[x - a, y - t, z], [x + a, y - t, z], [x + a, y + t, z], [x - a, y + t, z]],
    vira: PARA_CIMA,
    rebites: [-6.6, -2.4, 2.4, 6.6].map((dx): Ponto3 => [x + dx * k, y, z]),
    grossa: 1.3 * k,
    raioDoRebite: RAIO_DO_REBITE * 0.88 * k,
  }
}

/** Onde caem as talas: no meio de um vão, uma a cada quatro casas em cada longarina, desencontradas. */
function talasDaViga(p: PedacoDeViga, k: number, sorte: number): ChapaRebitada[] {
  return ([-1, 1] as const).flatMap((lado) => {
    // Os vãos de uma longarina vão de dois em dois nós: os que tocam este lado.
    const meus = p.nos.flatMap((x, i) => (ladoDoNo(p, i) === lado ? [x] : []))
    const vaos = meus.slice(1).map((ate, i) => (meus[i] + ate) / 2)
    return vaos.filter((_, i) => (i + (lado === 1 ? 1 : 0)) % 2 === 0).map((x, i) => talaDeEmenda(x + (hash(i, lado + 3, sorte + 641) - 0.5) * 22 * k, lado, k))
  })
}

// ---------- a viga numa vista ----------

/** As barras de um dos planos de pé: o lado da viga que está de frente na 3/4, ou a ponta dela. */
function planoDaFrente(a: Canteiro, p: PedacoDeViga): { barras: BarraDeFerro[]; chapas: ChapaRebitada[] } {
  const { k, quartos } = a
  const barraDePe = (q: Ponto3, r: Ponto3, vira: Ponto3, larg: number): BarraDeFerro => ({ a: q, b: r, vira, larg: larg * k, alto: 2.4 * k })
  const [alto, baixo] = [(Z_DE_CIMA - 1) * k, (Z_DE_BAIXO + 1) * k]
  if (quartos % 2 === 0) {
    const lado = quartos === 0 ? 1 : -1
    const y = lado * (MEIO_VAO + LONGARINA.larg / 2) * k
    const vira: Ponto3 = [0, lado, 0]
    const i = lado === -1 ? 0 : 1
    const barras = p.nos.slice(1).map((ate, j) => {
      const desce = ladoDoNo(p, j) === lado
      return barraDePe([p.nos[j], y, desce ? alto : baixo], [ate, y, desce ? baixo : alto], vira, 4.6)
    })
    const postes = [p.travessas[0] ? p.de[i] + RECUO_DA_TRAVESSA * k : null, p.travessas[1] ? p.ate[i] - RECUO_DA_TRAVESSA * k : null]
      .filter((x): x is number => x !== null)
      .map((x) => barraDePe([x, y, baixo], [x, y, alto], vira, 5.4))
    return { barras: [...barras, ...postes], chapas: p.nos.map((x, j) => noDePe((ao, z) => [x + ao, y + lado * 0.4 * k, z], vira, ladoDoNo(p, j) === lado, k)) }
  }
  // Com a viga de pé na tela, de frente está a ponta: dois postes e uma escora.
  const ponta = quartos === 1 ? 1 : -1
  if (!p.travessas[ponta === 1 ? 1 : 0]) return { barras: [], chapas: [] }
  const x = ponta === 1 ? p.ate[0] : p.de[0]
  const vira: Ponto3 = [ponta, 0, 0]
  const m = MEIO_VAO * k
  return { barras: [barraDePe([x, -m, baixo], [x, m, alto], vira, 4.4), barraDePe([x, -m, baixo], [x, -m, alto], vira, 6), barraDePe([x, m, baixo], [x, m, alto], vira, 6)], chapas: [] }
}

/** Um pedaço de viga numa vista, de baixo para cima. */
function pedacoNaVista(a: Canteiro, p: PedacoDeViga, olhar: Olhar, n: number): PecaNaVista[] {
  const { c, k, cores, sorte } = a
  const mat = c.m.aco
  const chapa = (q: ChapaRebitada, o: OpcoesDoFerro): PecaNaVista[] => {
    const feita = chapaRebitada(girarChapa(a, q), olhar, cores.no, mat, o)
    return feita === null ? [] : [feita]
  }
  const ferro = (b: BarraDeFerro, tons: TonsDoMetal, o: OpcoesDoFerro): PecaNaVista => barraDeFerro(girar(a, b), olhar, tons, mat, o)
  const s = 64000 + n * 400
  const baixo = { k, claro: 0.5, ferrugem: 0.5, contorno: 0.24 }
  const frente = olhar === 1 ? planoDaFrente(a, p) : { barras: [], chapas: [] }
  return [
    ...(olhar === 1 ? longarinas(p, k, Z_DE_BAIXO).map((b, i) => ferro({ ...b, larg: 5 * k, alto: 5 * k }, cores.longarina, { ...baixo, claro: 0.72, semente: s + i })) : []),
    ...ziguezague(p, k, 'baixo').map((b, i) => ferro(b, cores.diagonal, { ...baixo, semente: s + 10 + i })),
    ...frente.barras.map((b, i) => ferro(b, cores.diagonal, { k, semente: s + 60 + i, ferrugem: 0.6, dasPontas: 11 })),
    ...frente.chapas.flatMap((q, i) => chapa(q, { k, semente: s + 120 + i, ferrugem: 0.7 })),
    ...ziguezague(p, k, 'cima').map((b, i) => ferro(b, cores.diagonal, { k, semente: s + 170 + i, ferrugem: 0.75, dasPontas: 20 })),
    ...travessas(p, k, Z_DE_CIMA).map((b, i) => ferro(b, cores.diagonal, { k, semente: s + 220 + i, ferrugem: 0.7, dasPontas: 12, afastada: 2 * k })),
    ...longarinas(p, k, Z_DE_CIMA).map((b, i) => ferro(b, cores.longarina, { k, semente: s + 230 + i, ferrugem: 0.55, dasPontas: 10, afastada: 2.2 * k, dobra: 0.36 })),
    ...talasDaViga(p, k, sorte).flatMap((q, i) => chapa(q, { k, semente: s + 240 + i, ferrugem: 0.8, afastada: 1.2 * k })),
    ...p.nos.flatMap((x, i) => chapa(noDeCima(x, ladoDoNo(p, i), k, sorte), { k, semente: s + 270 + i, ferrugem: 0.75, afastada: 1.8 * k })),
  ]
}

/** A sombra no chão: a das barras de cima, afastada pela altura, e a das de baixo, rente a elas. */
function sombrasDoPedaco(a: Canteiro, p: PedacoDeViga): Sombra[] {
  const { k } = a
  const cai = (b: BarraDeFerro, forca: number, suave: number): Sombra => {
    const g = girar(a, b)
    return sombraDoFerro(g.a, g.b, b.larg, forca, suave * k)
  }
  return [
    ...longarinas(p, k, Z_DE_CIMA).map((b) => cai(b, 0.46, 1.9)),
    ...travessas(p, k, Z_DE_CIMA).map((b) => cai(b, 0.46, 1.9)),
    ...ziguezague(p, k, 'cima').map((b) => cai(b, 0.38, 1.8)),
    ...longarinas(p, k, Z_DE_BAIXO).map((b) => cai(b, 0.5, 1.4)),
  ]
}

function coresDaViga(c: ContextoDoMovel): Cores {
  return { longarina: tonsDoMetalVelho(c.m.aco, 1.08), diagonal: tonsDoMetalVelho(c.m.aco, 0.98), no: tonsDoMetalVelho(c.m.aco, 1.16) }
}

/** O que cada versão põe a mais que a treliça. */
interface Acrescimos {
  readonly pedacos: readonly PedacoDeViga[]
  readonly porCima?: (a: Canteiro, olhar: Olhar) => PecaNaVista[]
  readonly sombras?: (a: Canteiro) => Sombra[]
}

function montarViga(c: ContextoDoMovel, cena: Cena, k: number, v: Acrescimos): void {
  const cores = coresDaViga(c)
  const sorte = sementeDoObjeto(c)
  montarNasDuasVistas(c, cena, (quartos) => {
    const girado = (q: Ponto3): Ponto3 => [...naTela(quartos, q[0], q[1]), q[2]]
    const a: Canteiro = { c, k, quartos, girado, cores, sorte }
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: [...v.pedacos.flatMap((p) => sombrasDoPedaco(a, p)), ...(v.sombras?.(a) ?? [])],
      pecas: (olhar) => [...v.pedacos.flatMap((p, i) => pedacoNaVista(a, p, olhar, i)), ...(v.porCima?.(a, olhar) ?? [])],
    }
  })
}

// ---------- as três versões ----------

function vigaInteira(c: ContextoDoMovel, k: number): PedacoDeViga {
  return { nos: nosDaViga(c.w, k), primeiro: -1, de: [-c.hw, -c.hw], ate: [c.hw, c.hw], travessas: [true, true] }
}

/** A viga reta, de ponta a ponta. */
export const montarVigaTrelicada: MontarMovel = (c, cena) => {
  const k = c.h / LADO_DA_VIGA
  montarViga(c, cena, k, { pedacos: [vigaInteira(c, k)] })
}

/** A viga com a grade de piso no meio. */
export const montarVigaTrelicadaComPassarela: MontarMovel = (c, cena) => {
  const k = c.h / LADO_DA_VIGA
  const z = (ALTURA_DA_VIGA + GROSSURA_DA_GRADE) * k
  montarViga(c, cena, k, {
    pedacos: [vigaInteira(c, k)],
    porCima: (a, olhar) => {
      const tons = tonsDoMetalVelho(c.m.aco, 1.12)
      // Na tela de pé, o painel de trás entra antes do da frente.
      const paineis = paineisDaGrade(-c.hw, c.hw, k, a.sorte)
      const naOrdem = a.quartos === 3 ? [...paineis].reverse() : paineis
      // Um furo velho da malha foi tapado com uma chapa, no painel do meio.
      const furado = paineis[Math.floor(paineis.length / 2)]
      const remendo = remendoDaGrade(furado.de + (furado.ate - furado.de) * 0.7, z + 0.8 * k, k)
      const tapado = chapaRebitada(girarChapa(a, remendo), olhar, a.cores.no, c.m.aco, { k, semente: 65800, ferrugem: 1, afastada: 1.2 * k })
      return [
        ...naOrdem.map((painel) => gradeNaVista({ painel, meiaLargura: MEIA_GRADE * k, z, grossa: GROSSURA_DA_GRADE * k, k, girado: a.girado }, olhar, tons, c.m.aco)),
        ...(tapado === null ? [] : [tapado]),
      ]
    },
    sombras: (a) => [sombraDoFerro(a.girado([-c.hw, 0, z]), a.girado([c.hw, 0, z]), 2 * MEIA_GRADE * k, 0.42, 2.4 * k)],
  })
}

/** A chapa que tapa um furo da grade de piso, meio torta. */
function remendoDaGrade(x: number, z: number, k: number): ChapaRebitada {
  const em = (dx: number, y: number): Ponto3 => [x + (dx + y * 0.12) * k, (y - dx * 0.12 - 3) * k, z]
  return {
    contorno: [em(-11, -6.4), em(10, -6.4), em(11.4, -5), em(11, 6), em(-9.4, 6.6), em(-11.4, 5)],
    vira: PARA_CIMA,
    rebites: [em(-8.4, -3.8), em(8.4, -3.8), em(8.2, 3.6), em(-8.4, 3.8)],
    grossa: 1.2 * k,
    raioDoRebite: RAIO_DO_REBITE * 0.8 * k,
  }
}

/** Um pedaço de longarina que cedeu: por onde ela passa até o chão, contado do começo da quebra. */
interface PontaVergada {
  readonly caminho: readonly Ponto3[]
  readonly dentes: readonly number[]
}

/** A viga rompida no meio. */
export const montarVigaTrelicadaPartida: MontarMovel = (c, cena) => {
  const k = c.h / LADO_DA_VIGA
  const passo = c.w / Math.max(4, Math.round(c.w / (PASSO_DOS_NOS * k)))
  // A quebra cai perto do meio, torta: de um lado sobra mais viga que do outro.
  const meio = -0.08 * passo
  const [fimEsq, comecoDir] = [meio - 0.98 * passo, meio + 1.02 * passo]
  const nosDaMetade = (de: number, ate: number): number[] => {
    const vaos = Math.max(1, Math.round((ate - de) / passo))
    return Array.from({ length: vaos + 1 }, (_, i) => de + ((ate - de) * i) / vaos)
  }
  const esquerda: PedacoDeViga = { nos: nosDaMetade(-c.hw + RECUO_DO_NO * k, fimEsq), primeiro: -1, de: [-c.hw, -c.hw], ate: [fimEsq + 2 * k, fimEsq + 2 * k], travessas: [true, false] }
  const direita: PedacoDeViga = { nos: nosDaMetade(comecoDir, c.hw - RECUO_DO_NO * k), primeiro: 1, de: [comecoDir - 2 * k, comecoDir - 2 * k], ate: [c.hw, c.hw], travessas: [false, true] }
  const cai = (x0: number, lado: 1 | -1, para: 1 | -1, passos: readonly (readonly [number, number, number])[], dentes: readonly number[]): PontaVergada => ({
    caminho: passos.map(([ao, deLado, z]): Ponto3 => [x0 + para * ao * k, (lado * MEIO_VAO + deLado) * k, z * k]),
    dentes: dentes.map((d) => d * k),
  })
  // As longarinas de cima dobram em quinas e só as pontas chegam ao chão; as de baixo partiram secas.
  const pontas: PontaVergada[] = [
    cai(fimEsq, -1, 1, [[0, 0, 28], [13, 0, 28], [33, 1.6, 18], [49, 6, 5]], [1, 5.4, 0.6, 3.4]),
    cai(fimEsq, 1, 1, [[0, 0, 28], [9, 0, 28], [25, -1.4, 17], [33, -5.6, 5]], [3.6, 0.4, 4.6, 1.2]),
    cai(comecoDir, -1, -1, [[0, 0, 28], [7, 0, 28], [22, 2, 18.6], [31, 1, 7]], [2, 5, 0.6, 2.6]),
    cai(comecoDir, 1, -1, [[0, 0, 28], [15, 0, 28], [35, -2.4, 19], [52, -9, 4]], [0.8, 4, 1, 5.4]),
  ]
  const pontasDeBaixo: PontaVergada[] = [
    cai(fimEsq, -1, 1, [[-4, 0, 6.6], [11, 0, 6.6]], [1, 3.6, 0.4]),
    cai(fimEsq, 1, 1, [[-4, 0, 6.6], [4, 0, 6.6]], [3, 0.6, 2.4]),
    cai(comecoDir, -1, -1, [[-4, 0, 6.6], [5, 0, 6.6]], [0.6, 3.4, 1]),
    cai(comecoDir, 1, -1, [[-4, 0, 6.6], [14, 0, 6.6]], [2.6, 0.6, 3.6]),
  ]
  const chata = { larg: DIAGONAL.larg * k, alto: DIAGONAL.alto * k }
  const escoras: BarraDeFerro[] = [
    // As diagonais que ficaram penduradas num nó só, e a que se soltou de vez e caiu no vão.
    { a: [fimEsq, -MEIO_VAO * k, 26 * k], b: [fimEsq + 36 * k, 8 * k, 4 * k], vira: [0.5, 0.2, 0.84], ...chata },
    { a: [comecoDir, MEIO_VAO * k, 26 * k], b: [comecoDir - 30 * k, -3 * k, 5 * k], vira: [-0.5, 0.1, 0.86], ...chata },
  ]
  const solta: BarraDeFerro = { a: [meio - 17 * k, 17 * k, 1.6 * k], b: [meio + 13 * k, 24.4 * k, 1.6 * k], vira: PARA_CIMA, larg: 4.6 * k, alto: 2.4 * k }
  const chapaCaida = (): ChapaRebitada => {
    const em = (x: number, y: number): Ponto3 => [meio + (6 + x * 0.82 - y * 0.57) * k, (-12 + x * 0.57 + y * 0.82) * k, 1.6 * k]
    return { contorno: [em(-8.4, -5), em(8.4, -5), em(8.4, 1.6), em(4, 7), em(-4, 7), em(-8.4, 1.6)], vira: PARA_CIMA, rebites: [em(-5.2, -2)], furos: [em(5.2, -2), em(-3, 3.8), em(3, 3.8)], grossa: 1.4 * k, raioDoRebite: RAIO_DO_REBITE * 0.95 * k }
  }
  montarViga(c, cena, k, {
    pedacos: [esquerda, direita],
    porCima: (a, olhar) => {
      const mat = c.m.aco
      const chapa = (q: ChapaRebitada, semente: number, afastada: number): PecaNaVista[] => {
        const feita = chapaRebitada(girarChapa(a, q), olhar, a.cores.no, mat, { k, semente, ferrugem: 1, afastada: afastada * k })
        return feita === null ? [] : [feita]
      }
      const fita = (p: PontaVergada, i: number, deCima: boolean): PecaNaVista =>
        fitaDeFerro({ caminho: p.caminho.map(a.girado), larg: (deCima ? LONGARINA.larg : 5) * k, alto: (deCima ? LONGARINA.alto : 4.6) * k, dentes: p.dentes }, olhar, a.cores.longarina, mat, {
          k,
          semente: 65910 + i,
          ferrugem: 0.8,
          dobra: deCima ? 0.36 : undefined,
          claro: deCima ? 1 : 0.72,
          afastada: deCima ? 2 * k : undefined,
        })
      const naFila = (lista: readonly PontaVergada[]): PontaVergada[] => [...lista].sort((p, q) => a.girado(p.caminho[1])[1] - a.girado(q.caminho[1])[1])
      const nos = [...([-1, 1] as const).map((lado) => noDeCima(fimEsq, lado, k, a.sorte + 3)), ...([-1, 1] as const).map((lado) => noDeCima(comecoDir, lado, k, a.sorte + 5))]
      return [
        ...chapa(chapaCaida(), 65940, 0.8),
        barraDeFerro(girar(a, solta), olhar, a.cores.diagonal, mat, { k, semente: 65950, ferrugem: 1, dasPontas: 20 }),
        ...(olhar === 1 ? naFila(pontasDeBaixo).map((p, i) => fita(p, 10 + i, false)) : []),
        ...escoras.map((b, i) => barraDeFerro(girar(a, b), olhar, a.cores.diagonal, mat, { k, semente: 65900 + i, ferrugem: 0.9, dasPontas: 24, afastada: 2 * k })),
        ...naFila(pontas).map((p, i) => fita(p, i, true)),
        ...nos.flatMap((q, i) => chapa(q, 65930 + i, 1.8)),
      ]
    },
    sombras: (a) => [
      ...pontas.flatMap((p) => p.caminho.slice(1).map((q, i) => sombraDaBarra(a.girado(p.caminho[i]), a.girado(q), (LONGARINA.larg / 2) * k, 0.46))),
      ...[...escoras, solta].map((b) => sombraDoFerro(a.girado(b.a), a.girado(b.b), b.larg, 0.4, 1.6 * k)),
    ],
  })
}
