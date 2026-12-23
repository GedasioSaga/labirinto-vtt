/**
 * VERSÕES DA CADEIRA DE ENCOSTO CURVO (22/12/2026): a de barra grossa, em madeira escura; a de almofada; e a quebrada,
 * sem um pedaço do encosto. A de ripas é a `cadeiraDeEncostoCurvo.ts`, com o assento e as medidas. O id de cada uma é o
 * que o mapa grava.
 */
import type { Rgb } from '../../../ruido'
import { capsula, caixa, dentroDe, elipse, type Forma, type Ponto } from '../formas'
import { contato, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { materialDaPeca, QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { levada, porNoLugar, type Lugar, type Por } from '../apoioDosCaixotes'
import { claridade, luzNaCoisa, noLugar, noTamanho } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_GASTO, lascaSolta, madeiraDeAnos, mioloDe } from '../apoioDosMoveisGastos'
import { ateAQuebra, comFolga, ferradura, laco, madeiraEscura, porCima, texDaAlmofada, tomDe, type Ferradura } from '../apoioDasCadeirasEBancos'
import {
  ARCO, formaDoAssento, NO_MEIO, PEGADA_DA_CADEIRA_CURVA, porArco, porAssentoMacio, porPernas, porRipas, porTabuasDoAssento, RIPAS, sombrasDaCadeira,
} from '../cadeiraDeEncostoCurvo'

// ---------- de barra grossa ----------

/** A barra: larga nas costas, fina no cotovelo e larga de novo na mão, em cima dos dois braços compridos. */
const BARRA: Ferradura = {
  cx: 0, cy: 0.3, r: 12.6, braco: 7.6, fecha: 0.5,
  meia: (t) => 2.6 + 1.3 * Math.max(0, 1 - t * 1.5) + 0.9 * Math.max(0, (t - 0.72) / 0.28),
}
/** Os três pinos que a prendem no assento: o rumo de cada um (rad, a partir das costas). */
const PINOS: readonly number[] = [-0.78, 0, 0.78]
/** O fundo das duas covas do assento (px) e onde elas ficam. */
const FUNDO_DA_COVA = 1.6
const COVA = { x: 5, y: 5.6, a: 5.4, b: 9 } as const

/** O assento cavado numa tábua só: duas covas rasas e, entre elas, a crista que aponta para a frente. */
function texDoAssentoCavado(luz: Ponto): Textura {
  return porCima(texturaDaClasse('madeira'), noLugar(NO_MEIO, (px, py, s) => {
    let [gx, gy] = [0, 0]
    for (const lado of [-1, 1]) {
      const [dx, dy] = [(px - lado * COVA.x) / COVA.a, (py - COVA.y) / COVA.b]
      const fundo = 2 * FUNDO_DA_COVA * Math.exp(-(dx * dx + dy * dy))
      gx += (fundo * dx) / COVA.a
      gy += (fundo * dy) / COVA.b
    }
    s[3] += 0.75 * claridade(luz, gx, gy)
  }))
}

const barraGrossa: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA_CURVA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, NO_MEIO)
    const mad = madeiraEscura(c.m.madeira, 0.6)
    sombrasDaCadeira(nova, NO_MEIO, ferradura(BARRA))
    porPernas(nova, por, NO_MEIO, mad, 1)
    if (!porAssentoMacio(c, por, NO_MEIO, mad)) {
      por(formaDoAssento(), mad, { eixo: QUARTO, tabua: 0, bisel: 1.7, contorno: 0.16, tom: 0.98, semente: 10, textura: texDoAssentoCavado(luzNaCoisa(c.giro, 0)) })
    }
    const em = (ang: number, r: number): Ponto => [Math.sin(ang) * r, BARRA.cy - Math.cos(ang) * r]
    for (const ang of PINOS) por(capsula(...em(ang, 6), ...em(ang, BARRA.r - 1), 1.5), mad, { eixo: ang - QUARTO, tabua: 0, bisel: 1.2, contorno: 0.16, tom: 0.84, semente: 34 })
    porArco(por, BARRA, mad, 1.42)
    // A cabeça dos pinos na barra, com a cunha clara: são eles que dizem que a barra é grossa e foi encaixada.
    for (const ang of PINOS) por(elipse(...em(ang, BARRA.r + 0.2), 1.15, 1.15), mioloDe(c.m.madeira), { tabua: 0, bisel: 0.7, contorno: 0.2, tom: 0.9 })
  })
}

// ---------- com almofada ----------

const ALMOFADA_DE_FABRICA = 'vinho'
const CREME: Rgb = [0xe2, 0xd8, 0xbd]
/** A almofada: o meio, os meios lados e o canto redondo (px). */
const ALMOFADA = { y: 4.6, a: 10.4, b: 9.6, canto: 4.4 } as const
/** O alto dela sobre o assento, na sombra que faz (px). */
const SOMBRA_DA_ALMOFADA = { dist: 1.2, forca: 0.32, suave: 0.9 } as const

/** O tecido da almofada: o do assento, ou o vinho quando ele é de madeira ou de palha (aí a madeira ou a palha aparece em volta). */
const panoDaAlmofada = (c: ContextoDoMovel): MaterialDaPeca => (c.m.assento.classe === 'tecido' ? c.m.assento : materialDaPeca(ALMOFADA_DE_FABRICA))

function porAlmofada(c: ContextoDoMovel, por: Por): void {
  const pano = panoDaAlmofada(c)
  const { y, a, b, canto } = ALMOFADA
  const inteira = caixa(-a, y - b, a, y + b, canto)
  const vivo = tomDe(pano, CREME, 0.42)
  // Os laços no pé do arco saem de trás da almofada: ela não escorrega do assento.
  for (const lado of [-1, 1]) laco(por, lado * 9.8, y - b - 0.6, lado * -0.5, vivo)
  por(inteira, vivo, { bisel: 0.8, contorno: 0.16, projeta: SOMBRA_DA_ALMOFADA })
  const recheio = { a: a - 0.6, b: b - 0.6, alto: 3.1, botoes: [[0, 0]] as const, vinco: 5 }
  por(comFolga(inteira, -0.95), pano, { tabua: 0, bisel: 1.1, contorno: 0.14, semente: 50, textura: texDaAlmofada({ x: 0, y, ang: 0 }, luzNaCoisa(c.giro, 0), recheio, texturaDaClasse('tecido')) })
  por(elipse(0, y, 1.05, 1.05), vivo, { bisel: 0.7, contorno: 0.18 })
}

const comAlmofada: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA_CURVA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, NO_MEIO)
    const mad = madeiraEscura(c.m.madeira, 0.16)
    sombrasDaCadeira(nova, NO_MEIO, ferradura(ARCO))
    porPernas(nova, por, NO_MEIO, mad, 1)
    if (c.m.assento.classe !== 'palha' || !porAssentoMacio(c, por, NO_MEIO, mad)) porTabuasDoAssento(por, mad, 0.98)
    porRipas(por, mad, 0.98)
    porAlmofada(c, por)
    porArco(por, ARCO, mad, 1.14)
  })
}

// ---------- quebrada ----------

/** O espaço (px) da quebrada: o pedaço no chão pede um pouco mais que a cadeira inteira. */
const PEGADA_DA_QUEBRADA = [38.4, 38.4] as const
const TORTA: Lugar = { x: -3.4, y: 0.4, ang: -0.16 }
/** O rumo (rad, das costas para a direita) em que o arco partiu: dali até a ponta do braço ele está no chão. */
const PARTIU = 0.34
/** Onde o pedaço que saltou foi parar: o meio dele e o giro. */
const PEDACO: Lugar = { x: 14.6, y: 1.4, ang: 0.5 }

/** O ponto do arco no rumo `ang` e o rumo em que ele corre ali. */
const noArco = (ang: number): Ponto => [ARCO.cx + Math.sin(ang) * ARCO.r, ARCO.cy - Math.cos(ang) * ARCO.r]

/** O alto da lasca clara e o da pele, que fica mais curta que ela (px). */
const LASCA = 5
const PELE = 1.8

/** O arco até a quebra (`para` = 1) ou dela em diante (-1), com a lasca de `alto` px. */
function arcoAte(inteiro: Forma, ang: number, para: 1 | -1, alto: number, sem: number): Forma {
  const lado = dentroDe(inteiro, ateAQuebra(noArco(ang), para > 0 ? ang : ang + Math.PI, 2.9, alto, 3, sem))
  // Depois da quebra só existe o lado direito: o meio plano de lá também pegava a ponta do braço esquerdo.
  return para > 0 ? lado : dentroDe(lado, LADO_DIREITO)
}

const LADO_DIREITO = caixa(0, -20, 20, 20)

function porArcoPartido(por: Por, mad: MaterialDaPeca): void {
  const inteiro = ferradura(ARCO)
  por(arcoAte(comFolga(inteiro, -0.35), PARTIU, 1, LASCA, 61), mioloDe(mad), { eixo: PARTIU, tabua: 0, bisel: 0.5, contorno: 0.2, projeta: { dist: 2.2, forca: 0.3, suave: 1 } })
  porArco(por, ARCO, mad, 1.1, TORTA, arcoAte(inteiro, PARTIU - 0.14, 1, PELE, 61))
}

/** O pedaço do arco que saltou, no chão: o mesmo que falta, com as lascas na ponta que quebrou. */
function porPedacoNoChao(c: ContextoDoMovel, cena: Cena, mad: MaterialDaPeca): void {
  const inteiro = ferradura(ARCO)
  // O meio do pedaço, na cadeira inteira: é em volta dele que ele gira.
  const [mx, my] = noArco((PARTIU + QUARTO) / 2)
  const [co, si] = [Math.cos(PEDACO.ang), Math.sin(PEDACO.ang)]
  const lugar: Lugar = { x: PEDACO.x - (mx * co - my * si), y: PEDACO.y - (mx * si + my * co), ang: PEDACO.ang }
  const por = porNoLugar(c, cena, lugar)
  const claro = arcoAte(comFolga(inteiro, -0.3), PARTIU, -1, 4.4, 74)
  const noChao = levada(claro, lugar)
  cena.sombras.push(contato(noChao, 0.36), { forma: noChao, z: 5 })
  por(claro, mioloDe(mad), { eixo: PARTIU, tabua: 0, bisel: 0.5, contorno: 0.2 })
  porArco(por, ARCO, mad, 1.06, lugar, arcoAte(inteiro, PARTIU + 0.12, -1, 1.6, 74))
}

/** A tábua da direita do assento, partida na frente: o pedaço que falta deixa ver a perna e o chão. */
const TABUA_PARTIDA: Ponto = [7.9, 10.4]

function porAssentoPartido(c: ContextoDoMovel, por: Por, mad: MaterialDaPeca): void {
  if (porAssentoMacio(c, por, TORTA, mad)) return
  const inteiro = formaDoAssento()
  const [x, y] = TABUA_PARTIDA
  const direita = caixa(4.3, -30, 40, 30)
  const resto: Forma = { b: inteiro.b, d: (px, py) => Math.max(inteiro.d(px, py), -direita.d(px, py) - 0.7) }
  const fica = dentroDe(direita, inteiro)
  por(resto, mad, { eixo: QUARTO, tabua: 8.2, bisel: 1, contorno: 0.16, tom: 0.96, semente: 12 })
  por(dentroDe(comFolga(fica, -0.3), ateAQuebra([x, y], QUARTO, 4.4, 4, 3, 81)), mioloDe(mad), { eixo: QUARTO, tabua: 0, bisel: 0.5, contorno: 0.2 })
  por(dentroDe(fica, ateAQuebra([x, y - 1.6], QUARTO, 4.4, 1.8, 3, 81)), mad, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.16, tom: 0.92, semente: 14 })
}

/**
 * QUEBRADA: a cadeira ainda está de pé, torta, sem o lado direito do encosto: o arco acaba em lascas claras no alto das
 * costas, uma ripa sobrou sem ter o que segurar e o braço que saltou está no chão, do lado, com a mesma lasca na ponta.
 */
const quebrada: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_QUEBRADA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, TORTA)
    const mad = madeiraDeAnos(c.m.madeira, 0.22)
    sombrasDaCadeira(nova, TORTA, arcoAte(ferradura(ARCO), PARTIU, 1, 2, 61))
    porPernas(nova, por, TORTA, mad, 1)
    porAssentoPartido(c, por, mad)
    const [primeira, segunda, terceira] = RIPAS
    porRipas(por, mad, 0.96, [primeira, segunda, [terceira[0], terceira[1], terceira[0] + 1.6, terceira[1] - 3.6]])
    porArcoPartido(por, mad)
    porPedacoNoChao(c, nova, mad)
    const claro = mioloDe(mad)
    for (const [x, y, l, ang] of [[12.4, -14.4, 4.6, 0.5], [13.6, 16, 4.2, -0.5], [4.4, 17.8, 3.6, 0.3]]) lascaSolta(c, nova, x, y, l, ang, claro)
  })
}

export const versoesDaCadeiraDeEncostoCurvo: Readonly<Record<string, MontarMovel>> = { barraGrossa, comAlmofada, quebrada }
