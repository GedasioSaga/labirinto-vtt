/**
 * ESCADA DE MARINHEIRO (14/12/2026, as peças de torre militar em ruína): a escada de ferro chumbada no paredão, por onde a
 * guarnição sobe. DOIS MONTANTES de ferro redondo, com a ponta arredondada passando do alto do muro; os DEGRAUS redondos
 * soldados neles, gastos e claros no meio, onde o pé pisa, e enferrujados nas pontas, onde a água fica; e as GARRAS que
 * a seguram um palmo longe da parede: a chapa com os dois parafusos, o braço e a braçadeira. Da chapa de cada garra
 * ESCORRE a ferrugem cor de vinho, parede abaixo. Tudo encolhe 12% do pé ao alto: é isso que a faz subir.
 *
 * DESENHADA DE FRENTE, nas duas vistas (perfil `EM_PE`): de cima ela seria um risco. A sombra é a da parede atrás dela,
 * translúcida e puxada para baixo à direita; a do chão é só o contato dos pés.
 *
 * A abertura cresce com a largura; a grossura do ferro e o passo dos degraus crescem menos, então a escada comprida do
 * paredão ganha degraus e garras em vez de virar escada de gigante. Material: `ferro` (a escada inteira). As versões
 * (com gaiola e partida) estão em `versoes/escadaDeMarinheiroVersoes.ts` e usam a mesma `erguerEscada`.
 */
import { hash, type Rgb } from '../../ruido'
import { luzDeTraves, sextavado } from './canhaoColossal'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { assentar, clarear, degrau as suave, enferrujar, pintarTom, puxar, tonsDoMetalVelho, type TonsDoMetal } from './doTubulao/chapa'
import { caixa, capsula, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Peca } from './motor'
import { pisoDaCor } from './pedraDeMuralha'

// ---------- as medidas, em casas ----------

const LARGURA = 1
const ALTURA = 3
/** Meia abertura entre os eixos dos montantes, no pé. */
const MEIA_ABERTURA = 0.3
/** O raio do montante (0,09 casa de grossura) e o do degrau. */
const MONTANTE = 0.045
const DEGRAU = 0.034
/** Quanto tudo encolhe do pé ao alto. */
const AFINA = 0.12
/** O passo de partida entre dois degraus, e entre dois pares de garras. */
const PASSO_DOS_DEGRAUS = 0.2425
const PASSO_DAS_GARRAS = 1.55
/** A folga embaixo e em cima, dentro da casa. */
const FOLGA_DO_PE = 0.05
const FOLGA_DO_ALTO = 0.02
/** Para onde a sombra dela cai na parede. */
const DESVIO_DA_SOMBRA: Ponto = [0.085, 0.065]

// ---------- as cores ----------

/** A ferrugem molhada, que escorre das garras e entra nas sombras do ferro. */
export const VINHO: Rgb = [0x42, 0x26, 0x2a]
const VINHO_NO_FERRO: Rgb = [0x5a, 0x36, 0x3e]
const SOMBRA_NA_PAREDE: Rgb = [0x17, 0x12, 0x18]
/** A beira seca da ferrugem que escorreu: mais clara que o vinho do meio, para aparecer também na parede escura. */
const FERRUGEM_SECA: Rgb = [0x7c, 0x40, 0x3c]
/** Quanto ela é mais escura que a chapa nova dos canos: tem de ficar atrás deles no paredão. */
const CLARO_DO_FERRO = 0.9
/** O teto da transparência do que está na parede: abaixo de meio, a 3/4 não conta a mancha como pé da escada. */
const ALFA_NA_PAREDE = 0.49

// ---------- a escada ----------

type Pintar = (x: number, y: number, s: Float32Array, p: Peca) => void

/** O que há no lugar de um degrau. */
export type EstadoDoDegrau = 'inteiro' | 'toco' | 'pendurado'

/** O que muda de uma versão para a outra. */
export interface JeitoDaEscada {
  readonly estado: (i: number, quantos: number) => EstadoDoDegrau
  /** Até que degrau (a contar do pé) o montante da direita se soltou da parede; 0 = está firme. */
  readonly soltoAte: number
  /** O que vai por cima da escada e o que isso faz de sombra na parede (quanto falta até o ferro, em px). */
  readonly porCima?: (e: Escada) => void
  readonly longeDoDeCima?: (e: Escada) => (x: number, y: number) => number
}

/** A escada em números: tudo em px, com o zero no meio da peça. */
export interface Escada {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  /** Px por casa da abertura, e o das grossuras, que cresce menos. */
  readonly g: number
  readonly gl: number
  readonly topo: number
  readonly pe: number
  readonly quantos: number
  readonly garras: readonly number[]
  /** Até que degrau o montante da direita se soltou (0 = está firme). */
  readonly soltoAte: number
  readonly tons: TonsDoMetal
  /** Quanto o ferro encolhe na altura `y` (1 no pé). */
  readonly encolhe: (y: number) => number
  /** Meia abertura entre os eixos dos montantes, e os raios do montante e do degrau, em `y`. */
  readonly meia: (y: number) => number
  readonly raio: (y: number) => number
  readonly raioDoDegrau: (y: number) => number
  /** A altura do degrau `i` (1 = o de baixo) e o degrau mais perto de `y`. */
  readonly alturaDo: (i: number) => number
  readonly maisPerto: (y: number) => number
  /** O eixo do montante (-1 = o da esquerda, 1 = o da direita) em `y`. */
  readonly eixo: (lado: number, y: number) => number
  readonly por: (forma: Forma, pintar: Pintar, opcoes?: OpcoesDaPeca) => void
}

/** Quanto o montante solto abre para fora, em px por px de queda. */
const ABRE_O_SOLTO = 0.115

function novaEscada(c: ContextoDoMovel, cena: Cena, jeito: JeitoDaEscada): Escada {
  const cresce = Math.min(c.w / (LARGURA * c.g), c.h / (ALTURA * c.g))
  const g = c.g * cresce
  const gl = c.g * Math.sqrt(cresce)
  const pe = c.hh - FOLGA_DO_PE * gl
  const topo = -c.hh + FOLGA_DO_ALTO * gl
  const alto = pe - topo
  const quantos = Math.max(3, Math.round(alto / (PASSO_DOS_DEGRAUS * gl)) - 1)
  // O passo também encolhe 12% do pé ao alto: a altura é uma parábola rasa do número do degrau.
  const meioAfina = AFINA / 2
  const alturaDo = (i: number): number => {
    const t = i / (quantos + 1)
    return pe - alto * ((1 + meioAfina) * t - meioAfina * t * t)
  }
  const maisPerto = (y: number): number => {
    const u = (pe - y) / alto
    const t = (1 + meioAfina - Math.sqrt(Math.max(0, (1 + meioAfina) ** 2 - 4 * meioAfina * u))) / (2 * meioAfina)
    return Math.round(t * (quantos + 1))
  }
  const pares = Math.max(2, Math.round(alto / (PASSO_DAS_GARRAS * gl)))
  const garras = Array.from({ length: pares }, (_, i) => alturaDo(Math.round(1 + ((quantos - 2) * i) / (pares - 1)) + 0.5))
  const encolhe = (y: number): number => 1 - AFINA * Math.min(1, Math.max(0, (pe - y) / alto))
  const meia = (y: number): number => MEIA_ABERTURA * g * encolhe(y)
  const yDaQuebra = jeito.soltoAte > 0 ? alturaDo(jeito.soltoAte + 0.5) : Infinity
  const ferro: MaterialDaPeca = c.m.ferro
  cena.corDoPiso = pisoDaCor(VINHO)
  return {
    c, cena, g, gl, topo, pe, quantos, garras, encolhe, meia, alturaDo, maisPerto, soltoAte: jeito.soltoAte,
    tons: tonsDoMetalVelho(ferro, CLARO_DO_FERRO),
    raio: (y) => MONTANTE * gl * encolhe(y),
    raioDoDegrau: (y) => DEGRAU * gl * encolhe(y),
    eixo: (lado, y) => lado * meia(y) + (lado > 0 && y > yDaQuebra ? (y - yDaQuebra) * ABRE_O_SOLTO : 0),
    por(forma, pintar, opcoes = {}) {
      cena.partes.push(c.peca(forma, ferro, { tabua: 0, bisel: 0, contorno: 0.36, metal: 0, semente: 760 + cena.partes.length, ...opcoes, textura: (_u, _v, x, y, p, s) => pintar(x, y, s, p) }))
    },
  }
}

// ---------- o ferro ----------

/** A luz direta de través do que está em pé (da esquerda para a direita) e do que está deitado (de cima para baixo). */
const LUZ_EM_PE = luzDeTraves([[-1, 0.1], [-0.8, 0.44], [-0.52, 0.86], [-0.24, 0.56], [0.1, 0.32], [0.45, 0.08], [0.75, -0.06], [0.92, 0.06], [1, -0.04]])
const LUZ_DEITADA = luzDeTraves([[-1, 0.3], [-0.66, 0.82], [-0.3, 0.62], [0.05, 0.34], [0.42, 0.06], [0.76, -0.08], [1, 0.04]])

/** O fio claro comprido em volta de `onde` (q de -1 a 1). */
function fio(q: number, onde: number, largo: number): number {
  const d = (q - onde) / largo
  return Math.exp(-d * d)
}

/** Pinta o ferro velho: o tom pela luz, o vinho nas sombras e o fio claro. */
export function pintarFerro(s: Float32Array, tons: TonsDoMetal, direta: number, brilho: number): void {
  pintarTom(tons, direta, s)
  puxar(s, VINHO_NO_FERRO, 0.42 * (1 - (direta < 0 ? 0 : direta > 1 ? 1 : direta)))
  if (brilho > 0) puxar(s, tons.faixa, brilho)
}

/** Onde a tinta velha ainda segura: o mesmo ferro, mais frio e arroxeado que o enferrujado em volta. */
export function comTintaVelha(s: Float32Array, quanto: number): void {
  if (quanto <= 0) return
  s[0] *= 1 - 0.18 * quanto
  s[1] *= 1 - 0.05 * quanto
  s[2] *= 1 + 0.07 * quanto
}

/** A ferrugem de um lugar do montante: as manchas soltas, o pé de cada solda e o que desce das garras. */
function ferrugemDoMontante(e: Escada, lado: number, q: number, y: number, p: Peca): number {
  const { gl } = e
  let velha = 0.62 * suave(0.04, 0.26, ruido(y * 0.075 + p.sv, q * 0.45 + p.su) + ruido(y * 0.3, q * 1.4 + p.sv) * 0.4)
  const i = e.maisPerto(y)
  const daSolda = y - e.alturaDo(i)
  if (-lado * q > 0 && i > 0 && i <= e.quantos && daSolda > 0 && daSolda < 0.1 * gl) velha = Math.max(velha, 0.8 * (1 - daSolda / (0.1 * gl)))
  for (const garra of e.garras) {
    const desce = (y - garra - 0.04 * gl) / (0.85 * gl)
    if (desce > 0 && desce < 1) velha = Math.max(velha, (1 - desce) * suave(-0.16, 0.14, ruido(q * 1.5 + garra, y * 0.02 + p.su)))
  }
  return velha
}

/** Um trecho de montante, de `y0` a `y1`. `ponta` = acaba em cima redondo (o alto) ou em pontas (onde partiu). */
function montante(e: Escada, lado: number, y0: number, y1: number, ponta: 'redonda' | 'quebrada', pontaDeBaixo: 'reta' | 'quebrada' = 'reta'): void {
  const { gl } = e
  const raioNoAlto = e.raio(y0)
  const meioDoAlto = y0 + raioNoAlto
  // Onde partiu, a ponta é um bisel com um dente.
  const dente = (x: number, y: number): number => {
    const q = (x - e.eixo(lado, y)) / e.raio(y)
    return raioNoAlto * (0.9 * q + (q > 0.1 ? -1.1 : 0.5))
  }
  const forma: Forma = {
    b: [Math.min(e.eixo(lado, y0), e.eixo(lado, y1)) - e.raio(y1) - 1, y0 - raioNoAlto * 2, Math.max(e.eixo(lado, y0), e.eixo(lado, y1)) + e.raio(y1) + 1, y1 + raioNoAlto * 2],
    d(x, y) {
      const dx = x - e.eixo(lado, y)
      const deLado = Math.abs(dx) - e.raio(y)
      const emBaixo = pontaDeBaixo === 'reta' ? y - y1 : y - y1 + dente(x, y)
      if (ponta === 'quebrada') return Math.max(deLado, emBaixo, y0 - y - dente(x, y))
      return y < meioDoAlto ? Math.sqrt(dx * dx + (y - meioDoAlto) * (y - meioDoAlto)) - raioNoAlto : Math.max(deLado, emBaixo)
    },
  }
  e.por(forma, (x, y, s, p) => {
    const q = (x - e.eixo(lado, y)) / e.raio(y)
    const larga = ruido(y * 0.05 + p.su, lado * 3.1)
    let direta = LUZ_EM_PE(q) + larga * 0.34 + ruido(y * 0.27 + p.sv, q * 1.3 + p.su) * 0.22
    let brilho = fio(q, -0.5, 0.2) * (0.44 + larga * 0.9)
    // A ponta redonda do alto pega o céu.
    if (ponta === 'redonda' && y < meioDoAlto) {
      direta += 0.5 * ((meioDoAlto - y) / raioNoAlto) * (q < 0.5 ? 1 : 0.2)
      brilho *= 1.3
    }
    pintarFerro(s, e.tons, direta, brilho)
    comTintaVelha(s, suave(0.04, -0.1, ruido(y * 0.055 + p.sv * 1.7, q * 0.55 + lado * 5.3) + ruido(y * 0.31, q * 1.6 + p.su) * 0.35))
    const velha = ferrugemDoMontante(e, lado, q, y, p)
    if (velha > 0.02) enferrujar(s, velha, 0.34 + ruido(y * 0.11, q + p.su) * 0.6, direta)
    // O cordão de solda: um gomo redondo, claro em cima e na sombra embaixo, do lado em que o degrau entra.
    const i = e.maisPerto(y)
    const daSolda = (y - e.alturaDo(i)) / (DEGRAU * gl)
    if (i > 0 && i <= e.quantos && daSolda > -2 && daSolda < 2) clarear(s, 1 - Math.exp(-daSolda * daSolda) * suave(0.1, 0.75, -lado * q) * daSolda * 0.36)
    assentar(s)
  })
}

/** O que o peso fez em cada degrau: quanto ele caiu de um lado e quanto cedeu no meio, em px. */
function tortoDo(e: Escada, i: number): Ponto {
  const cai = (hash(i, 1, 831) - 0.5) * 0.034 * e.gl
  const cedeu = hash(i, 2, 832)
  return [cai, cedeu > 0.8 ? 0.034 * e.gl : cedeu * 0.008 * e.gl]
}

/** De quantos em quantos degraus um caiu e foi trocado, e qual é o primeiro (a contar do pé). */
const TROCA_A_CADA = 11
const PRIMEIRO_TROCADO = 8

function trocado(i: number): boolean {
  return i % TROCA_A_CADA === PRIMEIRO_TROCADO
}

/** A pintura de um degrau. `yDoEixo` = o eixo dele em `x`; `meia` = meia abertura ali. */
function pintarDegrau(e: Escada, i: number, raio: number, meia: number, yDoEixo: (x: number) => number): Pintar {
  return (x, y, s, p) => {
    const q = (y - yDoEixo(x)) / raio
    const ax = Math.abs(x) / meia
    // O pé gasta o meio do degrau: ali o ferro é liso e claro.
    const gasto = suave(0.86, 0.34, ax + ruido(x * 0.12 + i * 5.3, 1.7) * 0.5)
    const direta = LUZ_DEITADA(q) + ruido(x * 0.13 + i * 7.1, q * 0.8) * 0.26
    pintarFerro(s, e.tons, direta, fio(q, -0.5, 0.3) * (0.2 + 0.46 * gasto))
    comTintaVelha(s, 0.9 * suave(0.08, -0.1, ruido(x * 0.1 + i * 2.3, q * 0.5 + p.sv) + 0.12 * gasto))
    const velha = (1 - gasto) * 0.7 * suave(-0.12, 0.2, ruido(x * 0.24 + i * 3.7, q * 0.7 + p.su))
    if (velha > 0.02) enferrujar(s, velha, 0.34, direta)
    // A sombra do montante da esquerda, que passa na frente da luz.
    const daEsquerda = (x + meia - MONTANTE * e.gl) / (0.06 * e.gl)
    if (daEsquerda < 1) clarear(s, 0.74 + 0.26 * Math.max(0, daEsquerda))
    assentar(s)
  }
}

/** Quanto a ponta direita do degrau desceu, onde o montante dela se foi, em casas. */
const PENDE = 0.11

function degrauInteiro(e: Escada, i: number): void {
  const y = e.alturaDo(i)
  const meia = e.meia(y)
  const raio = e.raioDoDegrau(y)
  const [cai, cede] = tortoDo(e, i)
  // Onde o montante da direita se foi, a solda rasgou: o degrau pende da outra ponta, e a dele acaba em bisel.
  const pende = i <= e.soltoAte ? PENDE * e.gl : 0
  const yDoEixo = (x: number): number => y + cai * (x / meia) + cede * (1 - (x / meia) * (x / meia)) + pende * (0.5 + x / (2 * meia))
  const sobra = raio + Math.abs(cai) + cede + pende
  e.por({
    b: [-meia, y - sobra, meia + raio, y + sobra],
    d(x, py) {
      const doEixo = py - yDoEixo(x)
      return Math.max(Math.abs(doEixo) - raio, -meia - x, x - meia + (pende > 0 ? doEixo * 0.9 : 0))
    },
  }, pintarDegrau(e, i, raio, meia, yDoEixo))
}

/** O degrau que caiu e foi trocado por um vergalhão, mais comprido que o vão e amarrado com arame por fora dos montantes. */
function vergalhao(e: Escada, i: number): void {
  const { g, gl } = e
  const y = e.alturaDo(i)
  const meia = e.meia(y)
  const raio = e.raioDoDegrau(y) * 0.86
  const tons = tonsDoMetalVelho(materialDaPeca('ferro'), 0.94)
  const [x0, x1, cai] = [-meia - 0.13 * g, meia + 0.095 * g, 0.026 * gl]
  const inclina = (2 * cai) / (x1 - x0)
  const yDoEixo = (x: number): number => y - cai + (x - x0) * inclina
  e.por(capsula(x0, y - cai, x1, y + cai, raio), (x, py, s, p) => {
    const q = (py - yDoEixo(x)) / raio
    const direta = LUZ_DEITADA(q) + ruido(x * 0.13 + i * 7.1, q * 0.8) * 0.28
    pintarFerro(s, tons, direta, fio(q, -0.5, 0.3) * 0.22)
    const velha = 0.62 * suave(0, 0.24, ruido(x * 0.16 + p.su, q * 0.5 + i))
    if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
    assentar(s)
  }, { projeta: { dist: 0.05 * gl, forca: 0.42, suave: 0.02 * gl } })
  // O arame, cruzado em xis em cada montante.
  for (const lado of [-1, 1]) {
    const cx = lado * meia
    const [a, b] = [e.raio(y) * 0.95, raio * 1.75]
    for (const volta of [-1, 1]) {
      e.por(capsula(cx - a, yDoEixo(cx) - volta * b, cx + a, yDoEixo(cx) + volta * b, 0.0115 * gl), (x, _y, s) => {
        pintarFerro(s, tons, 0.5 - 0.34 * ((x - cx) / a), 0.22)
        assentar(s)
      }, { contorno: 0.5, projeta: { dist: 0.014 * gl, forca: 0.36, suave: 0.01 * gl } })
    }
  }
}

/** Os dois tocos de um degrau que se foi, cada um com a sua ponta rasgada. */
function tocos(e: Escada, i: number, daDireita: boolean): void {
  const y = e.alturaDo(i)
  const meia = e.meia(y)
  const raio = e.raioDoDegrau(y)
  for (const lado of daDireita ? [-1, 1] : [-1]) {
    const eixo = e.eixo(lado, y)
    const comprido = (0.1 + 0.09 * hash(i, lado + 2, 834)) * e.g
    const ponta = eixo - lado * (MONTANTE * e.gl + comprido)
    const desce = 0.03 * e.gl
    const [a, b] = [y - raio, y + raio]
    e.por(poligono([[eixo, a], [ponta + lado * raio * 0.9, a + desce * 0.6], [ponta, a + desce + raio * 0.5], [ponta + lado * raio * 0.8, y + desce], [ponta + lado * raio * 0.2, b + desce * 0.8], [eixo, b]]), pintarDegrau(e, i, raio, meia, (x) => y + desce * Math.min(1, Math.abs(x - eixo) / (comprido + 1))))
  }
}

/** O rumo do degrau pendurado (radianos abaixo da horizontal). */
const QUEDA = 1.02

/** Onde fica o degrau que soltou de um lado: de que ponto ele pende, para que rumo e quanto mede. */
function penduradoEm(e: Escada, i: number): { x0: number; y: number; co: number; se: number; comprido: number; raio: number; forma: Forma } {
  const y = e.alturaDo(i)
  const raio = e.raioDoDegrau(y)
  const meia = e.meia(y)
  const x0 = -meia + MONTANTE * e.gl * 0.7
  const comprido = meia * 1.82
  const [co, se] = [Math.cos(QUEDA), Math.sin(QUEDA)]
  return { x0, y, co, se, comprido, raio, forma: capsula(x0, y, x0 + co * comprido, y + se * comprido, raio) }
}

/** O degrau que soltou de um lado e ficou pendurado na solda da esquerda. */
function pendurado(e: Escada, i: number): void {
  const { x0, y, co, se, comprido, raio, forma } = penduradoEm(e, i)
  e.por(forma, (x, py, s, p) => {
    const q = ((x - x0) * se - (py - y) * co) / raio
    const ao = ((x - x0) * co + (py - y) * se) / comprido
    const direta = LUZ_EM_PE(-q) * 0.9 + ruido(ao * 6, q + p.su) * 0.26
    pintarFerro(s, e.tons, direta, fio(-q, -0.5, 0.26) * 0.4)
    comTintaVelha(s, suave(0.04, -0.12, ruido(ao * 4.3 + p.su, q * 0.5)))
    enferrujar(s, 0.7 * suave(-0.1, 0.22, ruido(ao * 5 + p.sv, q * 0.6)), 0.34, direta)
    assentar(s)
  }, { projeta: { dist: 0.07 * e.gl, forca: 0.42, suave: 0.03 * e.gl } })
}

// ---------- o que a prende ----------

/** Quanto a chapa da garra sai para fora do eixo do montante e a meia altura dela, em casas. */
const CHAPA_DA_GARRA: Ponto = [0.185, 0.085]

/** A chapa da garra, colada na parede (um pouco mais alta na tela que a braçadeira, porque está atrás dela). */
function chapaDaGarra(e: Escada, lado: number, garra: number, solta: boolean): void {
  const { g, gl } = e
  const k = e.encolhe(garra)
  const y = garra - 0.035 * gl + (hash(Math.round(garra), lado + 2, 835) - 0.5) * 0.02 * gl
  const de = lado * (e.meia(garra) + 0.012 * g)
  const ate = lado * Math.min(e.c.hw - 0.4, e.meia(garra) + CHAPA_DA_GARRA[0] * g * k)
  const b = CHAPA_DA_GARRA[1] * gl * k
  const meio = (de + ate) / 2
  const giro = solta ? 0.34 : (hash(Math.round(garra), lado + 5, 836) - 0.5) * 0.09
  const [co, se] = [Math.cos(giro), Math.sin(giro)]
  const a = Math.abs(ate - de) / 2
  const canto = (u: number, v: number): Ponto => [meio + u * a * co - v * b * se, y + u * a * se + v * b * co]
  e.por(poligono([canto(-0.86, -1), canto(0.8, -1), canto(1, -0.8), canto(1, 0.86), canto(0.84, 1), canto(-0.9, 1), canto(-1, 0.82), canto(-1, -0.84)]), (x, py, s, p) => {
    const alto = (py - y) / b
    const direta = 0.27 - 0.13 * alto + ruido(x * 0.16 + p.su, py * 0.16 + p.sv) * 0.4
    pintarFerro(s, e.tons, alto > 0.74 ? direta - 0.24 : direta, alto < -0.74 ? 0.4 : 0)
    comTintaVelha(s, suave(0.06, -0.08, ruido(x * 0.13 + p.sv, py * 0.13 + p.su)))
    enferrujar(s, 0.24 + 0.6 * suave(-0.1, 0.24, ruido(x * 0.22 + p.sv, py * 0.14 + p.su) + alto * 0.16), 0.3, direta)
    assentar(s)
  }, { bisel: 0.5, projeta: { dist: 0.03 * gl, forca: 0.3, suave: 0.02 * gl } })
  for (const v of solta ? [0.5] : [-0.52, 0.52]) {
    const [px, py] = canto(lado * 0.4, v)
    const r = 0.029 * gl * k
    e.por(sextavado(px, py, r, hash(Math.round(garra), v > 0 ? 7 : 8, 837) * 2), (x, yy, s) => {
      const luz = 0.62 - 0.4 * ((x - px + yy - py) / r)
      pintarFerro(s, e.tons, luz, luz > 0.8 ? 0.3 : 0)
      assentar(s)
    }, { contorno: 0.4, projeta: { dist: 0.02 * gl, forca: 0.4, suave: 0.012 * gl } })
  }
}

/** O braço e a braçadeira da garra, por cima do montante. */
function bracadeira(e: Escada, lado: number, garra: number): void {
  const { gl } = e
  const eixo = e.eixo(lado, garra)
  const raio = e.raio(garra)
  const b = 0.036 * gl * e.encolhe(garra)
  const fora = raio + 0.016 * gl
  // O braço, que sai da chapa e vem até o montante.
  e.por(poligono([[eixo, garra - b * 0.7], [eixo + lado * (raio + 0.085 * gl), garra - b * 0.7 - 0.03 * gl], [eixo + lado * (raio + 0.085 * gl), garra + b * 0.6 - 0.03 * gl], [eixo, garra + b * 0.7]]), (x, y, s, p) => {
    const direta = (y < garra - b * 0.2 - 0.02 * gl ? 0.72 : 0.22) + ruido(x * 0.3 + p.su, y * 0.3) * 0.3
    pintarFerro(s, e.tons, direta, 0)
    enferrujar(s, 0.3, 0.3, direta)
    assentar(s)
  }, { projeta: { dist: 0.03 * gl, forca: 0.36, suave: 0.02 * gl } })
  e.por(caixa(eixo - fora, garra - b, eixo + fora, garra + b, 0.012 * gl), (x, y, s, p) => {
    const alto = (y - garra) / b
    const direta = LUZ_EM_PE((x - eixo) / fora) * 0.94 + 0.1 + ruido(x * 0.3 + p.su, y * 0.3) * 0.2 + (alto < -0.6 ? 0.2 : alto > 0.62 ? -0.26 : 0)
    pintarFerro(s, e.tons, direta, fio((x - eixo) / fora, -0.5, 0.22) * 0.5)
    enferrujar(s, 0.5 * suave(0, 0.3, ruido(x * 0.4 + p.sv, y * 0.2) + alto * 0.14), 0.3, direta)
    assentar(s)
  }, { projeta: { dist: 0.04 * gl, forca: 0.4, suave: 0.02 * gl } })
}

/** A sapata em que o montante assenta no chão. */
function sapata(e: Escada, lado: number): void {
  const { gl, pe } = e
  const eixo = e.eixo(lado, pe)
  const a = 0.085 * gl
  e.por(poligono([[eixo - a * 0.7, pe - 0.035 * gl], [eixo + a * 0.7, pe - 0.035 * gl], [eixo + a, pe + 0.012 * gl], [eixo + a, pe + 0.035 * gl], [eixo - a, pe + 0.035 * gl], [eixo - a, pe + 0.012 * gl]]), (x, y, s, p) => {
    const direta = (y < pe + 0.01 * gl ? 0.6 : 0.16) - 0.16 * ((x - eixo) / a) + ruido(x * 0.3 + p.su, y * 0.3) * 0.3
    pintarFerro(s, e.tons, direta, 0)
    enferrujar(s, 0.46, 0.3, direta)
    assentar(s)
  })
}

// ---------- a parede atrás dela ----------

/** Quanto falta de um ponto até o ferro mais perto, em px (negativo = dentro dele). */
function longeDoFerro(e: Escada, jeito: JeitoDaEscada, x: number, y: number): number {
  const raio = e.raio(y)
  const daEsquerda = Math.abs(x - e.eixo(-1, y))
  const daDireita = Math.abs(x - e.eixo(1, y))
  const doEixo = daEsquerda < daDireita ? daEsquerda : daDireita
  // Além das pontas a conta é até a ponta: sem isso a sombra acabaria num corte reto.
  const alem = Math.max(0, e.topo + raio - y, y - e.pe)
  const doMontante = (alem > 0 ? Math.sqrt(doEixo * doEixo + alem * alem) : doEixo) - raio
  const i = Math.min(e.quantos, Math.max(1, e.maisPerto(y)))
  if (jeito.estado(i, e.quantos) !== 'inteiro') return doMontante
  const meia = e.meia(y)
  const desceu = i <= e.soltoAte ? PENDE * e.gl * (0.5 + x / (2 * meia)) : 0
  const doDegrau = Math.max(Math.abs(y - e.alturaDo(i) - desceu) - e.raioDoDegrau(y), Math.abs(x) - meia)
  return doDegrau < doMontante ? doDegrau : doMontante
}

/** As línguas de ferrugem que descem de cada chapa, e até onde a mais comprida chega, em casas. */
const LINGUAS = 4
const LINGUA_MAIS_COMPRIDA = 0.95

/** A ferrugem que desce da chapa de uma garra, de 0 a 1: um halo em volta dela e as línguas, cada uma no seu tanto. */
function escorridoDaGarra(e: Escada, lado: number, garra: number, x: number, y: number): number {
  const { g, gl } = e
  const largo = CHAPA_DA_GARRA[0] * g * 0.5
  const dx = x - lado * (e.meia(garra) + largo)
  const desce = y - garra
  if (dx < -largo * 2 || dx > largo * 2 || desce < -0.2 * gl || desce > LINGUA_MAIS_COMPRIDA * gl) return 0
  const semente = Math.round(garra) * 3 + lado
  let forca = 0.6 * suave(1, 0.3, Math.sqrt((dx / (largo * 1.5)) ** 2 + (desce / (0.2 * gl)) ** 2) - ruido(x * 0.2 + semente, y * 0.2) * 0.5)
  if (desce < 0) return forca
  for (let n = 0; n < LINGUAS; n += 1) {
    const comprida = (0.2 + 0.75 * hash(semente, n, 838) ** 1.6) * gl
    const t = desce / comprida
    if (t >= 1) continue
    // Cada língua nasce num ponto da chapa, serpenteia um nada e afina até a gota do fim.
    const onde = largo * (((n + 0.5) / LINGUAS) * 1.5 - 0.75) + ruido(desce * 0.07 + n * 9, semente) * 0.05 * g
    const meia = (0.018 + 0.03 * hash(semente, n, 839)) * g * (1 - 0.5 * t)
    forca = Math.max(forca, suave(meia * 1.5, meia * 0.3, Math.abs(dx - onde)) * (1 - 0.6 * t) * suave(1, 0.9, t) * suave(0, 0.07 * gl, desce))
  }
  return forca
}

/** A sombra da escada e a ferrugem que escorreu, numa pintura translúcida só, por baixo de tudo. */
function naParede(e: Escada, jeito: JeitoDaEscada): void {
  const { c, gl } = e
  const [dx, dy] = [DESVIO_DA_SOMBRA[0] * gl, DESVIO_DA_SOMBRA[1] * gl]
  const macia = 0.026 * gl
  const deCima = jeito.longeDoDeCima?.(e)
  const pendentes = Array.from({ length: e.quantos }, (_, n) => n + 1).filter((i) => jeito.estado(i, e.quantos) === 'pendurado').map((i) => penduradoEm(e, i).forma)
  // O montante solto abre até a beira da peça: a sombra dele cai um pouco para fora.
  const sobra = e.soltoAte > 0 ? 0.12 * gl : 0
  e.por(caixa(-c.hw, -c.hh, c.hw + sobra, c.hh), (x, y, s) => {
    let sombra = 0.9 * suave(macia, -macia, longeDoFerro(e, jeito, x - dx, y - dy))
    for (const pendente of pendentes) sombra = Math.max(sombra, 0.8 * suave(macia * 1.3, -macia * 1.3, pendente.d(x - dx * 1.3, y - dy * 1.3)))
    if (deCima !== undefined) sombra = Math.max(sombra, 0.62 * suave(macia * 1.6, -macia * 1.6, deCima(x, y)))
    let mancha = 0
    for (const garra of e.garras) for (const lado of [-1, 1]) mancha = Math.max(mancha, escorridoDaGarra(e, lado, garra, x, y))
    // A mancha some antes da beira da peça, e não num corte reto.
    mancha *= suave(c.hw, c.hw - 0.06 * e.g, Math.abs(x)) * suave(c.hh, c.hh - 0.22 * gl, y)
    const alfa = 1 - (1 - sombra) * (1 - mancha)
    if (alfa < 0.01) {
      s[5] = 0
      return
    }
    const vinho = mancha * (1 - sombra * 0.6)
    const t = vinho / (vinho + sombra)
    const molhada = 0.75 * suave(0.45, 0.95, mancha)
    for (let canal = 0; canal < 3; canal += 1) {
      const ferrugem = FERRUGEM_SECA[canal] + (VINHO[canal] - FERRUGEM_SECA[canal]) * molhada
      s[canal] = SOMBRA_NA_PAREDE[canal] + (ferrugem - SOMBRA_NA_PAREDE[canal]) * t
    }
    s[5] = alfa
  }, { contorno: 0, alfa: ALFA_NA_PAREDE })
}

// ---------- a escada inteira ----------

/** A escada na cena: a parede, as garras, os degraus, os montantes e o que a versão puser por cima. */
export function erguerEscada(c: ContextoDoMovel, cena: Cena, jeito: JeitoDaEscada): void {
  const e = novaEscada(c, cena, jeito)
  const { pe, topo, quantos, garras, gl } = e
  const estados = Array.from({ length: quantos }, (_, n) => jeito.estado(n + 1, quantos))
  const quebra = jeito.soltoAte > 0 ? e.alturaDo(jeito.soltoAte + 0.5) : pe
  const soltou = (lado: number, garra: number): boolean => lado > 0 && garra > quebra
  for (const lado of [-1, 1]) cena.sombras.push(contato(caixa(e.eixo(lado, pe) - 0.08 * gl, pe - 0.03 * gl, e.eixo(lado, pe) + 0.08 * gl, pe + 0.03 * gl, 1), 0.22))
  naParede(e, jeito)
  for (const garra of garras) for (const lado of [-1, 1]) chapaDaGarra(e, lado, garra, soltou(lado, garra))
  estados.forEach((estado, n) => {
    if (estado === 'inteiro' && !trocado(n + 1)) degrauInteiro(e, n + 1)
    else if (estado === 'toco') tocos(e, n + 1, n + 1 > jeito.soltoAte)
  })
  for (const lado of [-1, 1]) sapata(e, lado)
  montante(e, -1, topo, pe, 'redonda')
  if (quebra < pe) {
    montante(e, 1, topo, quebra - 0.03 * gl, 'redonda', 'quebrada')
    montante(e, 1, quebra + 0.05 * gl, pe, 'quebrada')
  } else montante(e, 1, topo, pe, 'redonda')
  estados.forEach((estado, n) => {
    if (estado === 'pendurado') pendurado(e, n + 1)
    else if (estado === 'inteiro' && trocado(n + 1)) vergalhao(e, n + 1)
  })
  for (const garra of garras) for (const lado of [-1, 1]) if (!soltou(lado, garra)) bracadeira(e, lado, garra)
  jeito.porCima?.(e)
}

/** A escada inteira, a versão de sempre. */
export const INTEIRA: JeitoDaEscada = { estado: () => 'inteiro', soltoAte: 0 }

export const montarEscadaDeMarinheiro: MontarMovel = (c, cena) => erguerEscada(c, cena, INTEIRA)
