/**
 * LANCE DE DEGRAUS (14/12/2026): um trecho de escadaria larga de pedra, como o olho a vê de baixo: quatro degraus, um
 * acima do outro na folha, cada um com o piso claro e, embaixo dele, o espelho escuro. É CHÃO: a fundura é pintada,
 * nada sobe, e a ficha passa por cima.
 *
 * A escadaria sobe para cima e para a DIREITA: cada fiada anda um dente para o lado em relação à de baixo, então as
 * duas pontas da peça terminam em dentes. Outro lance igual, uma peça acima e quatro dentes para a direita, emenda
 * com este sem costura, e a escada inteira sobe em diagonal.
 *
 * O que dá idade: a quina é reta nas pontas e gasta no meio, onde todo mundo pisa (ela afunda um nada, alarga e fica
 * polida), com lascas pequenas aqui e ali; as lajes do piso têm juntas desencontradas das pedras do espelho, uma ou
 * outra está rachada, e cada pedra tem o seu tom. O pé de cada espelho, no encontro com o piso de baixo, é o mais escuro.
 *
 * Material: `pedra` (a cor é escrita para a ardósia, `pedraDeMuralha.ts`). A versão gasta está em
 * `versoes/lanceDeDegrausVersoes.ts`, montada com o `montarLance` daqui.
 */
import { hash, type Rgb } from '../../ruido'
import { caixa, type Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { acharPedra, corNoMaterial, limitar, luzDaQuina, mancha, PEDRA, pintarPedra, pisoDaCor, tingir, tomNoMaterial, type TomDaPedra } from './pedraDeMuralha'

// ---------- as medidas ----------

const FIADAS = 4
/** A parte da fiada que é piso; o resto é o espelho (0,34 e 0,16 casa nos degraus de meia casa). */
const PARTE_DO_PISO = 0.68
/** O dente: quanto cada fiada anda para a direita ao subir (casas), até esta parte do comprimento. */
const DENTE = 0.465
const DENTE_MAXIMO = 0.125
/** O comprimento médio das lajes do piso e das pedras do espelho (casas). */
const LAJE = 1.6
const PEDRA_DO_ESPELHO = 1.15
/** Onde todo mundo pisa: a meia largura do gasto (parte do comprimento) e quanto a quina afundou (px). */
const MEIA_PISADA = 0.36
const AFUNDOU = 2.3
/** As lascas miúdas da quina: no máximo uma a cada tantos px, e a parte dos lugares que fica sem. */
const ENTRE_LASCAS = 47
const SEM_LASCA = 0.5
/** A parte das lajes do piso que tem rachadura. */
const RACHADAS = 0.24
/** A fiada passa isto por baixo da seguinte, para a emenda não deixar um fio do chão à mostra (px). */
const POR_BAIXO = 1
/** De quantos em quantos px a linha da quina é guardada. */
const AMOSTRA = 0.25

// ---------- as cores (na ardósia) ----------

export interface TonsDoDegrau {
  readonly piso: TomDaPedra
  readonly espelho: TomDaPedra
  readonly fratura: TomDaPedra
  readonly quina: Rgb
  readonly escuro: Rgb
}

const PISO: TomDaPedra = { meio: [0x7a, 0x82, 0x94], claro: [0x9d, 0xa6, 0xb7], escuro: [0x62, 0x64, 0x7a] }
const ESPELHO: TomDaPedra = { meio: [0x43, 0x4a, 0x5d], claro: [0x57, 0x61, 0x77], escuro: [0x3e, 0x3b, 0x50] }
const FRATURA: TomDaPedra = { meio: [0x68, 0x70, 0x84], claro: [0x8c, 0x96, 0xaa], escuro: [0x50, 0x52, 0x67] }
const QUINA: Rgb = [0xb6, 0xbe, 0xcb]
const ESCURO: Rgb = [0x37, 0x39, 0x4b]

// ---------- a escada ----------

/**
 * Um degrau na folha: a fiada `k` (0 = a de cima), as pontas e onde começa o piso. O que muda ao longo dela vem em
 * amostras (`coluna` acha a do ponto), feitas uma vez: a linha da quina (px a contar do fundo do piso), quanto o ponto
 * está no caminho de quem sobe (0 a 1) e, onde a quina quebrou, quanto a quebra sobe pelo piso e desce pelo espelho.
 */
export interface Degrau {
  readonly k: number
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly quina: Float32Array
  readonly pisada: Float32Array
  readonly sobe: Float32Array
  readonly desce: Float32Array
}

/** Uma quebra da quina: a fiada, o meio (parte do comprimento), a meia largura e quanto sobe e desce (px). */
export interface QuebraDaQuina {
  readonly k: number
  readonly onde: number
  readonly meia: number
  readonly sobe: number
  readonly desce: number
}

export interface Lance {
  readonly degraus: readonly Degrau[]
  /** A altura de uma fiada e a do piso dela (px). */
  readonly fiada: number
  readonly piso: number
  readonly tons: TonsDoDegrau
}

export const coluna = (d: Degrau, x: number): number => limitar(Math.round((x - d.x0) / AMOSTRA), 0, d.quina.length - 1)

/** O desenho de toda quebra, de ponta a ponta (-1 a 1): quanto do fundo dela já subiu e já desceu. Quinas vivas, sem curva. */
const BICO_DE_CIMA: readonly Ponto[] = [[-1, 0], [-0.7, 0.5], [-0.24, 1], [0.26, 0.74], [0.66, 0.36], [1, 0]]
const BICO_DE_BAIXO: readonly Ponto[] = [[-1, 0], [-0.5, 0.46], [0.08, 1], [0.6, 0.5], [1, 0]]

function naLinha(pontos: readonly Ponto[], t: number): number {
  for (let i = 1; i < pontos.length; i += 1) {
    const [a, b] = [pontos[i - 1], pontos[i]]
    if (t <= b[0]) return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0])
  }
  return 0
}

/** O torto das juntas do piso: cada uma foge do prumo para o seu lado. */
const tortoDaJunta = (x: number, noPiso: number, k: number): number =>
  ruido(x * 0.013 + k * 5.7, 1.9) * (noPiso - 9) * 0.55 + ruido(noPiso * 0.2 + k * 9.1, x * 0.04) * 1.8

/** A primeira junta do piso depois de `x`, para o que nasce nela. */
export function juntaDoPiso(c: ContextoDoMovel, d: Degrau, x: number): number {
  const ate = x + 2.4 * LAJE * c.g
  for (let a = x; a < ate; a += 0.5) {
    acharPedra(a + tortoDaJunta(a, 5, d.k), LAJE * c.g, 60 + d.k)
    if (PEDRA[0] < 0.6) return a
  }
  return x
}

function degrau(c: ContextoDoMovel, k: number, dente: number, piso: number, quebras: readonly QuebraDaQuina[]): Degrau {
  const x0 = -c.hw + (FIADAS - 1 - k) * dente
  const x1 = c.hw - k * dente
  const n = Math.max(2, Math.ceil((x1 - x0) / AMOSTRA) + 1)
  const [quina, pisada, sobe, desce] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)]
  const meio = (x0 + x1) / 2 + (hash(k, 1, 911) - 0.5) * 0.05 * (x1 - x0)
  const meia = (x1 - x0) * MEIA_PISADA
  for (let i = 0; i < n; i += 1) {
    const x = x0 + i * AMOSTRA
    const t = limitar(1 - Math.abs(x - meio) / meia, 0, 1)
    pisada[i] = t * t * (3 - 2 * t)
    quina[i] = piso + pisada[i] * AFUNDOU * (0.8 + ruido(x * 0.03 + k * 7, 1.3) * 0.8) + ruido(x * 0.05 + k * 11, 8.1) * 0.9
  }
  const quebrar = (centro: number, meiaQuebra: number, paraCima: number, paraBaixo: number, virada: boolean): void => {
    const ate = Math.min(n - 1, Math.floor((centro + meiaQuebra - x0) / AMOSTRA))
    for (let i = Math.max(0, Math.ceil((centro - meiaQuebra - x0) / AMOSTRA)); i <= ate; i += 1) {
      const t = ((x0 + i * AMOSTRA - centro) / meiaQuebra) * (virada ? -1 : 1)
      sobe[i] = Math.max(sobe[i], paraCima * naLinha(BICO_DE_CIMA, t))
      desce[i] = Math.max(desce[i], paraBaixo * naLinha(BICO_DE_BAIXO, t))
    }
  }
  // As lascas miúdas: largas ou estreitas, fundas ou rasas, viradas para um lado ou para o outro.
  for (let lugar = Math.floor(x0 / ENTRE_LASCAS); lugar * ENTRE_LASCAS < x1; lugar += 1) {
    if (hash(lugar, k, 921) < SEM_LASCA) continue
    const fundo = 1 + 2 * hash(lugar, k, 924)
    quebrar((lugar + 0.2 + 0.6 * hash(lugar, k, 922)) * ENTRE_LASCAS, 3 + 5.5 * hash(lugar, k, 923), fundo, fundo * 0.4, hash(lugar, k, 925) < 0.5)
  }
  for (const q of quebras) if (q.k === k) quebrar(x0 + (x1 - x0) * q.onde, q.meia, q.sobe, q.desce, hash(k, 2, 925) < 0.5)
  return { k, x0, x1, y0: -c.hh + (k * c.h) / FIADAS, quina, pisada, sobe, desce }
}

/** O piso e o espelho de uma fiada, numa textura só. */
function texDoDegrau(c: ContextoDoMovel, d: Degrau, fiada: number, piso: number, tons: TonsDoDegrau): Textura {
  const { k } = d
  return (_u, _v, x, y, _p, s) => {
    const noPiso = y - d.y0
    const i = coluna(d, x)
    const pisado = d.pisada[i]
    const ateAQuina = d.quina[i] - noPiso
    const sobe = d.sobe[i]
    const ateABeira = ateAQuina - sobe
    let luz: number
    if (ateABeira > 0) {
      acharPedra(x + tortoDaJunta(x, noPiso, k), LAJE * c.g, 60 + k)
      const deTras = PEDRA[0]
      const daFrente = PEDRA[1]
      const numero = PEDRA[2]
      // Onde todo mundo pisa a pedra é mais lisa e mais clara; longe dali ela junta sujeira.
      pintarPedra(s, tons.piso, mancha(x, noPiso * 1.6 + k * 61, 5) * (1 - pisado * 0.35) + (hash(numero, k, 71) - 0.5) * 0.36 + pisado * 0.13 - 0.05)
      luz = 0.07 * (noPiso / piso) - 0.04
      // O fundo do piso, debaixo do degrau de cima: sombra e sujeira.
      if (noPiso < 7) {
        const fundo = noPiso / (5.5 + ruido(x * 0.06 + k * 3, 6.2) * 3)
        if (fundo < 1) luz -= 0.27 * (1 - fundo) * (1 - fundo)
      }
      luz += luzDaQuina(deTras, 0.1) + luzDaQuina(daFrente, -0.08)
      if (hash(numero, k, 75) < RACHADAS) {
        // A rachadura entra pela quina e morre antes do fundo.
        const onde = (deTras + daFrente) * (0.3 + 0.4 * hash(numero, k, 76)) + (noPiso - piso / 2) * (hash(numero, k, 77) - 0.5) * 1.9 + ruido(noPiso * 0.4 + numero * 7, k * 3.1) * 5
        const perto = deTras - onde
        const forca = limitar(noPiso / piso, 0, 1)
        if (perto > -0.7 && perto < 0.7) luz -= 0.3 * forca * (1 - Math.abs(perto) / 0.7)
        else if (perto >= 0.7 && perto < 2) luz += 0.07 * forca
      }
      // A quina: um fio claro, mais largo e mais polido no caminho de quem sobe, sumindo aos trechos; em volta da quebra, só um risco.
      const largo = (1.3 + pisado * 1.5) * (1 - 0.85 * limitar(sobe / 1.6, 0, 1))
      if (ateABeira < largo + 1.4) {
        const t = limitar((largo + 1.4 - ateABeira) / 1.6, 0, 1)
        tingir(s, tons.quina, t * limitar(0.42 + pisado * 0.34 + ruido(x * 0.07 + k * 5, 2.2) * 0.9, 0.1, 0.9))
      }
    } else if (ateAQuina > -d.desce[i]) {
      // A quebra: a pedra fresca que desce da beira nova até o espelho, cada vez mais na sombra, em planos tortos.
      const t = -ateABeira / (sobe + d.desce[i])
      const plano = ruido(x * 0.21 + noPiso * 0.1, noPiso * 0.16 + k * 3) > 0.02 ? 0.16 : -0.2
      pintarPedra(s, tons.fratura, 0.02 - t * 0.85 + plano + ruido(x * 0.5, noPiso * 0.5) * 0.3)
      luz = -0.03 - t * 0.13
    } else {
      const doPe = fiada - noPiso
      acharPedra(x + ruido(noPiso * 0.2 + k * 13, x * 0.05) * 1.6, PEDRA_DO_ESPELHO * c.g, 80 + k)
      const deTras = PEDRA[0]
      const daFrente = PEDRA[1]
      pintarPedra(s, tons.espelho, mancha(x * 1.15, noPiso * 1.5 + k * 61 + 400, 9) * 0.85 + (hash(PEDRA[2], k, 73) - 0.5) * 0.46)
      luz = 0.03
      // A sombra da quina em cima e o pé escuro embaixo.
      if (ateAQuina > -2.8) luz -= 0.2 * (1 + ateAQuina / 2.8)
      if (doPe < 3.4) luz -= 0.2 * (1 - Math.max(0, doPe) / 3.4)
      // A sujeira que a chuva lavou do piso e deixou no espelho.
      const escorreu = ruido(x * 0.14 + k * 17, noPiso * 0.05 + 2.7)
      if (escorreu > 0.18) luz -= (escorreu - 0.18) * 0.5
      luz += luzDaQuina(deTras, 0.09) + luzDaQuina(daFrente, -0.07)
    }
    // As pontas: a da esquerda pega a luz, a da direita fica na sombra.
    const daPonta = x - d.x0
    const ateAPonta = d.x1 - x
    if (daPonta < 3) luz += 0.16 * (1 - daPonta / 3)
    if (ateAPonta < 4) luz -= 0.2 * (1 - ateAPonta / 4)
    s[3] += luz
  }
}

/** O lance inteiro na cena: as quatro fiadas, de cima para baixo, com as quebras pedidas, e a sombra das pontas no chão. */
export function montarLance(c: ContextoDoMovel, cena: Cena, quebras: readonly QuebraDaQuina[] = []): Lance {
  const pedra = c.m.pedra
  const padrao = materialDaPeca('ardosia').rgb
  const tons: TonsDoDegrau = {
    piso: tomNoMaterial(PISO, pedra, padrao),
    espelho: tomNoMaterial(ESPELHO, pedra, padrao),
    fratura: tomNoMaterial(FRATURA, pedra, padrao),
    quina: corNoMaterial(QUINA, pedra, padrao),
    escuro: pisoDaCor(corNoMaterial(ESCURO, pedra, padrao)),
  }
  const fiada = c.h / FIADAS
  const piso = fiada * PARTE_DO_PISO
  const dente = Math.min(DENTE * c.g, c.w * DENTE_MAXIMO)
  const degraus = Array.from({ length: FIADAS }, (_, k) => degrau(c, k, dente, piso, quebras))
  cena.corDoPiso = tons.escuro
  for (const d of degraus) {
    const forma = caixa(d.x0, d.y0, d.x1, d.y0 + fiada + POR_BAIXO, 1.2)
    cena.partes.push(c.peca(forma, pedra, { tabua: 0, bisel: 0, contorno: 0.2, textura: texDoDegrau(c, d, fiada, piso, tons), semente: 700 + d.k }))
    // A ponta da direita sobra para fora do degrau de baixo: só ela faz sombra no chão (a emenda com outro lance não).
    cena.sombras.push({ forma: caixa(d.x1 - dente - 3, d.y0 + fiada * 0.45, d.x1 + 3.5, d.y0 + fiada + 4.5, 2), z: 0, forca: 0.42, suave: 4.5 })
  }
  return { degraus, fiada, piso, tons }
}

export const montarLanceDeDegraus: MontarMovel = (c, cena) => {
  montarLance(c, cena)
}
