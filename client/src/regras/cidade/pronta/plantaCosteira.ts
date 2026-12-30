/**
 * A PLANTA DA CIDADE COSTEIRA (P46): a baía no meio com o porto, a ponta de pedra com o farol de um lado, a praia do outro, e a
 * muralha que desce a encosta e acaba na água. A comum é a do protótipo aprovado (`docs/design/cidades/fonte/cidadeCosteira.js`); na
 * cheia, o disco de bairros é cortado pelo mar. Pura.
 */
import type { EscolhasDaCidade, PaletaDoBairro } from '../../../types/mapa/cidade'
import type { EscolhasDaCosta } from '../../../types/mapa/cidadeDoMar'
import { comprimento, mistura, sorte, type Ponto } from '../contas'
import { MURALHA_PADRAO } from '../muralha'
import { aguaEm, type CampoDoMar } from '../mar/campo'
import { comecarODesenho, secoNoCampo, type DesenhoDoMar } from '../mar/desenho'
import { COSTA_DE_FABRICA } from '../mar/escolhas'
import { bairroNaIlha, corNaIlha } from '../mar/ilhas/povoar'
import { discoDaCidade } from './disco'
import { CASAS_DA_GRANDE, MURO_DA_CIDADE_GRANDE, planoDaCidade, terrenoDoPlano, type PlanoDaCidade, type PlantaDaCidade, type Terreno } from './plano'

/** Ao longo da costa e da serra para o mar, em casas. */
const COSTA = 250
const FUNDO = 210
/** A linha da água, em parte do fundo. */
const ONDE_ACABA = 0.635
/** Quanto o mar entra na frente da cidade, e quanto da ponta do outro lado sobra. */
const COSTAS: Readonly<Record<EscolhasDaCosta['costa'], readonly [entra: number, sai: number]>> = { baia: [17, 1], reta: [0, 0], cabo: [-19, 0.4], foz: [9, 0.4] }
/** O cais de fábrica, em casas para cada lado do meio dele. */
const MEIO_CAIS: readonly [number, number] = [36, 34]
/** O que cada armazém toma do cais, com o vão; a rua que desce ao cais toma o resto. */
const COMPRIDO_DO_ARMAZEM = 12.6
const RUA_DO_CAIS = 11
/** Com mais armazéns do que isto as ladeiras acabam na rua de baixo: no cais, tomavam o lugar deles. */
const ARMAZENS_ENTRE_LADEIRAS = 2
const PALETAS_DO_ALTO: readonly PaletaDoBairro[] = ['vinho', 'barro', 'ardosia']

const passos = (de: number, ate: number, n: number): number[] => Array.from({ length: n + 1 }, (_, k) => mistura(de, ate, k / n))

/** Os píeres que a cidade tem se o mestre não escolher. */
export const pieresDaCidade = (semente: number): number => (sorte(semente, 25) < 0.3 ? 2 : 3)
const pieresDaCheia = (raio: number): number => Math.max(3, Math.round(meioCaisDaCheia(raio) / 17))

interface DesenhoDaCosta {
  readonly q: (k: number) => number
  readonly meio: number
  /** Onde a terra acaba. */
  readonly margem: (u: number) => number
  readonly largura: number
  readonly altura: number
  /** O ponto do desenho deitado, virado para o lado do mar. */
  readonly livre: (x: number, y: number) => Ponto
  /** `u` ao longo da costa, `v` casas para o mar (negativo é terra). */
  readonly em: (u: number, v: number) => Ponto
}

const ladoDoMar = (semente: number, { lado }: Pick<EscolhasDaCosta, 'lado'>): number => lado ?? Math.floor(sorte(semente, 22) * 4)

/** O desenho da costa deitado, com o mar embaixo, e a conta que o vira para o lado que a semente pede. */
function desenhoDaCosta(semente: number, costa: number, fundo: number, linha: number, escala: number, jeito: EscolhasDaCosta): DesenhoDaCosta {
  const q = (k: number): number => sorte(semente, 21, k) - 0.5
  const [virada, espelho] = [ladoDoMar(semente, jeito), sorte(semente, 23) < 0.5]
  const [entra, sai] = COSTAS[jeito.costa]
  const meio = costa / 2 + q(1) * 14 * escala
  const morro = (u: number, onde: number, larga: number): number => Math.exp(-(((u - onde) / larga) ** 2))
  const margem = (u: number): number => linha - entra * escala * morro(u, meio, 40 * escala) + sai * (7 + q(2) * 5) * escala * morro(u, meio + 82 * escala, 30 * escala) + 2.4 * Math.sin(u / (13 * escala) + q(3) * 6)
  const livre = (x: number, y: number): Ponto => {
    const u = espelho ? costa - x : x
    if (virada === 0) return [u, y]
    if (virada === 1) return [y, u]
    return virada === 2 ? [u, fundo - y] : [fundo - y, u]
  }
  return { q, meio, margem, largura: virada % 2 === 1 ? fundo : costa, altura: virada % 2 === 1 ? costa : fundo, livre, em: (u, v) => livre(u, margem(u) + v) }
}

export function plantaCosteira(casas: number, escolhas: EscolhasDaCidade, semente: number): PlantaDaCidade {
  const jeito = escolhas.costa ?? COSTA_DE_FABRICA
  const planta = casas >= CASAS_DA_GRANDE ? aCheia(casas, escolhas, jeito, semente) : aComum(escolhas, jeito, semente)
  return planta.mar === undefined || jeito.armazens === null ? planta : { ...planta, mar: { ...planta.mar, armazens: jeito.armazens } }
}

export function terrenoDaCosteira(casas: number, escolhas: EscolhasDaCidade, semente: number): Terreno {
  const jeito = escolhas.costa ?? COSTA_DE_FABRICA
  const [costa, fundo] = casas >= CASAS_DA_GRANDE ? medidasDaCheia(planoDaCheia(casas, escolhas), jeito) : [COSTA, FUNDO]
  return ladoDoMar(semente, jeito) % 2 === 1 ? [fundo, costa] : [costa, fundo]
}

const beirasDe = ({ beira }: Pick<EscolhasDaCosta, 'beira'>): readonly [daCosta: 'praia' | 'falesia', daPonta: 'praia' | 'falesia'] => (beira === 'mistura' ? ['praia', 'falesia'] : [beira, beira])

function aComum(escolhas: EscolhasDaCidade, jeito: EscolhasDaCosta, semente: number): PlantaDaCidade {
  const costa = desenhoDaCosta(semente, COSTA, FUNDO, FUNDO * ONDE_ACABA, 1, jeito)
  const { q, meio, livre, em } = costa
  const desenho = comecarODesenho('terra', costa.largura, costa.altura, escolhas.ruasGrandes ?? 0)
  const armazens = jeito.armazens ?? 0
  const doCais = MEIO_CAIS.map((v) => Math.max(v, Math.ceil(armazens / 2) * COMPRIDO_DO_ARMAZEM + RUA_DO_CAIS))
  const { ponta, avanca } = marDaComum(desenho, costa, jeito, semente)

  // A praça, a rua do portão ao cais e as outras.
  const alto: Ponto = [meio + q(40) * 16, -52 + q(41) * 6]
  desenho.porCais(passos(meio - doCais[0] + q(50) * 5, meio + doCais[1] + q(51) * 5, 8).map((u) => em(u, 0)), 'cais')
  const portao = meio + q(52) * 40
  desenho.porRua([livre(portao, 0), em(mistura(portao, alto[0], 0.6), -84), em(alto[0], alto[1])], { largura: 4 })
  desenho.porRua([em(alto[0], alto[1]), em(mistura(alto[0], meio, 0.5) + q(53) * 8, -26), em(meio + q(54) * 6, -1.5)], { largura: 4 })
  ruasDaComum(desenho, costa, armazens > ARMAZENS_ENTRE_LADEIRAS)
  // Fora dos muros: o caminho do farol e o da vila dos pescadores.
  const [oeste, leste] = [meio - 71, meio + 67]
  const farol: Ponto = [ponta + 1 + q(110) * 5, avanca * 0.62]
  desenho.porRua([em(oeste + 2, -18), em(meio - 82, -18), em(ponta + 3, -10), em(farol[0] + 1, farol[1] - 6)], { largura: 2, chao: 'terra-batida' })
  desenho.porRua([em(leste - 2, -18), em(meio + 80, -17), em(meio + 96, -15 + q(111) * 4), em(COSTA, -17)], { largura: 2.5, chao: 'terra-batida' })
  portoDaComum(desenho, costa, jeito, semente, doCais[1])
  if (jeito.farol) desenho.porMarco('farol', em(farol[0], farol[1]))
  if (sorte(semente, 27) < 0.6) desenho.porMarco('naufragio', em(meio + 83 + q(133) * 6, 10))

  // A muralha e os bairros.
  const muro: readonly Ponto[] = [[-74, 9], [-75, -14], [-72, -44], [-60, -74], [-36, -97], [-4, -103], [28, -98], [55, -75], [68, -46], [71, -15], [69, 9]]
  if (escolhas.muralhas > 0) desenho.porMuro(muro.map(([u, v], k) => em(meio + u + q(140 + k) * 4, v + (Math.abs(v) > 20 ? q(152 + k) * 5 : 0))), MURALHA_PADRAO, 'torre')
  const faixa = (u0: number, u1: number, v0: number, v1: number): Ponto[] => [...passos(u0, u1, 10).map((u) => em(u, v1)), ...passos(u1, u0, 10).map((u) => em(u, v0))]
  const serra: readonly Ponto[] = [[64, -46], [52, -72], [27, -93], [-4, -98], [-34, -92], [-56, -71], [-67, -45]]
  const doAlto = PALETAS_DO_ALTO[Math.floor(sorte(semente, 28) * 3)]
  desenho.porBairro({ contorno: faixa(oeste - 0.5, leste + 0.5, -35, 1), semente, paleta: corNaIlha(escolhas, 'barro', 0), escolhas: bairroNaIlha(escolhas, { tamanho: 0.15, aperto: 1, torto: 0.4 }) })
  desenho.porBairro({ contorno: [...faixa(oeste + 1, leste - 1, -36, -35).slice(0, 11), ...serra.map(([u, v]) => em(meio + u, v))], semente: semente + 1, paleta: corNaIlha(escolhas, doAlto, 1), escolhas: bairroNaIlha(escolhas, { tamanho: 0.4, aperto: 0.85, praca: true }) })
  desenho.porBairro({ contorno: faixa(meio + 78, Math.min(COSTA - 5, meio + 116), -33, -2), semente: semente + 2, paleta: corNaIlha(escolhas, 'palha', 2), escolhas: bairroNaIlha(escolhas, { tamanho: 0.1, aperto: 0.35, torto: 0.8 }) })
  desenho.porBairro({ contorno: faixa(ponta - 10, ponta + 13, -22, 5), semente: semente + 3, paleta: corNaIlha(escolhas, 'ardosia', 3), escolhas: bairroNaIlha(escolhas, { tamanho: 0.15, aperto: 0.2, torto: 0.6, becos: false }) })
  return desenho.planta()
}

/** O mar, o rio da foz, a ponta de pedra e as pedras soltas. */
function marDaComum(desenho: DesenhoDoMar, { q, meio, livre, em }: DesenhoDaCosta, jeito: EscolhasDaCosta, semente: number): { readonly ponta: number; readonly avanca: number } {
  const [daCosta, daPonta] = beirasDe(jeito)
  desenho.porContorno([...passos(0, COSTA, 28).map((u) => em(u, 0)), livre(COSTA, FUNDO), livre(0, FUNDO)], 'agua', daCosta)
  // O rio desce da serra entre a cidade e a vila dos pescadores, e alarga na boca.
  if (jeito.costa === 'foz') {
    const rio: readonly Ponto[] = [[84 + q(160) * 20, -FUNDO], [92 + q(161) * 16, -92], [78 + q(162) * 8, -48], [80, 6]]
    desenho.porPincel(rio.map(([u, v]) => em(meio + u, v)), 'agua', 7.5, daCosta)
    desenho.porPincel([em(meio + 79, -20), em(meio + 80, 8)], 'agua', 12, daCosta)
  }
  const ponta = meio - 97 + q(10) * 5
  const avanca = 27 + q(11) * 8
  const daPedra: readonly Ponto[] = [[-24, -16], [-22, 2], [-16, avanca * 0.55], [-5, avanca * 0.95], [7, avanca], [15, avanca * 0.6], [18, avanca * 0.2], [21, -9]]
  desenho.porContorno(daPedra.map(([u, v], k) => em(ponta + u + q(12 + k) * 4, v + q(20 + k) * 3)), 'terra', daPonta)
  const soltas: readonly Ponto[] = [[12, 11], [-14, 8], [24, 3]]
  soltas.forEach(([u, v], k) => {
    const [x, y] = em(ponta + u + q(30 + k) * 5, avanca + v + q(33 + k) * 3)
    desenho.porPincel([[x - 1.5, y], [x + 1.5, y + 1]], 'terra', 3.4 + sorte(semente, 24, k) * 3, 'falesia')
  })
  return { ponta, avanca }
}

/** As ruas que acompanham a costa, apertadas perto do porto e folgadas no alto, e as ladeiras. */
function ruasDaComum(desenho: DesenhoDoMar, { q, meio, em }: DesenhoDaCosta, emFila: boolean): void {
  const [oeste, leste] = [meio - 71, meio + 67]
  // A de baixo quase não ondula: entre ela e o cais cabem os armazéns.
  const daCosta: readonly (readonly [v: number, encurta: number, largura: number, ondula: number])[] = [emFila ? [-20, 6, 2.5, 1] : [-17.5, 6, 2.5, 2], [-33, 1, 3.5, 6], [-68, 12, 3, 6]]
  daCosta.forEach(([v, encurta, largura, ondula], k) => {
    const linha = passos(oeste + encurta, leste - encurta, 6).map((u, i) => em(u, v + q(60 + k * 7 + i) * ondula + (Math.abs(u - meio) / 68) ** 2 * (k > 0 ? 10 : 1)))
    desenho.porRua(linha, { largura, chao: largura > 3 ? 'paralelepipedo' : 'cascalho' })
  })
  // As ladeiras, da muralha ao cais; com muitos armazéns elas param na rua de trás, que recua, e a fila deles cabe inteira.
  for (const [k, u] of [-47, -23, 25, 47].entries()) {
    const longe = Math.abs(u)
    desenho.porRua([em(meio + u * 0.8 + q(90 + k) * 7, -91 + longe * 0.5), em(meio + u + q(97 + k) * 8, -46), em(meio + u * 1.02 + q(104 + k) * 5, emFila ? -19 : longe > 36 ? -13 : -1.5)], { largura: k % 2 === 1 ? 2 : 2.5, chao: 'cascalho' })
  }
}

function portoDaComum(desenho: DesenhoDoMar, { q, meio, em }: DesenhoDaCosta, { pieres, pierEmL, quebraMar }: EscolhasDaCosta, semente: number, doCais: number): void {
  // Pedir o mesmo número que a semente sorteou não tira os píeres do lugar.
  const sorteados = pieresDaCidade(semente)
  const quantos = pieres ?? sorteados
  const noCais = quantos === sorteados ? [-24, 4, 25].slice(0, sorteados) : passos(-28, 28, Math.max(1, quantos - 1)).slice(0, quantos)
  for (const [k, u] of noCais.entries()) {
    const onde = meio + u + q(120 + k) * 5
    desenho.porCais([em(onde, -1), em(onde + q(124 + k) * 5, 24 + sorte(semente, 26, k) * 9)], 'pier')
  }
  if (pierEmL) desenho.porCais([em(meio - 46, -1), em(meio - 47, 27), em(meio - 28, 29)], 'pier')
  // O cais comprido empurra o pé do quebra-mar para fora dele.
  const empurra = Math.max(0, doCais + 6 - 56)
  if (quebraMar) desenho.porCais([em(meio + 56 + empurra, -2), em(meio + 58 + empurra, 16), em(meio + 51 + empurra, 36), em(meio + 33, 48 + q(130) * 4), em(meio + 13, 51 + q(131) * 4)], 'quebramar')
  desenho.porCais([em(meio + 97 + q(132) * 5, -5), em(meio + 98, 15)], 'pier')
}

/** Que parte do disco da cidade cai em terra: o centro dele fica recuado da margem. */
const PARTE_EM_TERRA = 0.715
const RECUO_DO_CENTRO = 0.46
const planoDaCheia = (casas: number, escolhas: EscolhasDaCidade): PlanoDaCidade =>
  planoDaCidade(Math.round(casas / PARTE_EM_TERRA), { ...escolhas, bairros: escolhas.bairros === null ? null : Math.round(escolhas.bairros / PARTE_EM_TERRA) })
/** As medidas da cidade pequena crescem tanto assim na cheia. */
const escalaDaCheia = (raio: number): number => Math.sqrt(raio / 75)
const meioCaisDaCheia = (raio: number): number => Math.min(raio * 0.62, 34 * escalaDaCheia(raio) * 1.7)
/** O rio corre por fora da muralha: o mapa cresce para caber ele e a outra margem. */
const LONGE_DA_CHEIA = 1.16
const OUTRA_MARGEM = 48
/** Quanto o meio da costa pode sair do meio do mapa, para os dois lados somados, e o fundo que o mar precisa para o porto. */
const TREMOR_DO_MEIO = 14
const FUNDO_DO_PORTO = 66

/** Os lados do mapa da cheia, ao longo da costa e da serra ao mar, e a linha da água: a muralha inteira cabe em qualquer semente. */
function medidasDaCheia(plano: PlanoDaCidade, { costa }: Pick<EscolhasDaCosta, 'costa'>): readonly [costa: number, fundo: number, linha: number] {
  const { raio } = plano
  const escala = escalaDaCheia(raio)
  const [doDisco] = terrenoDoPlano(plano)
  const [entra] = COSTAS[costa]
  const linha = Math.ceil(doDisco / 2 + raio * RECUO_DO_CENTRO + Math.max(0, entra) * escala + 3)
  const comprida = costa === 'foz' ? Math.max(doDisco, 2 * (raio * LONGE_DA_CHEIA + OUTRA_MARGEM)) : doDisco
  return [Math.ceil(comprida + TREMOR_DO_MEIO * escala), Math.ceil(linha + Math.max(0, -entra) * escala + FUNDO_DO_PORTO * escala), linha]
}

/** De 1.000 casas para cima: a cidade redonda cortada pelo mar, com o porto no lugar do corte. */
function aCheia(casas: number, escolhas: EscolhasDaCidade, jeito: EscolhasDaCosta, semente: number): PlantaDaCidade {
  const plano = planoDaCheia(casas, escolhas)
  const { raio } = plano
  const escala = escalaDaCheia(raio)
  const [comprida, fundo, linha] = medidasDaCheia(plano, jeito)
  const costa = desenhoDaCosta(semente, comprida, fundo, linha, escala, jeito)
  const { q, meio, livre, em } = costa
  const [daCosta, daPonta] = beirasDe(jeito)
  const desenho = comecarODesenho('terra', costa.largura, costa.altura, plano.avenidas)
  desenho.porContorno([...passos(0, comprida, 40).map((u) => em(u, 0)), livre(comprida, fundo), livre(0, fundo)], 'agua', daCosta)
  if (jeito.costa === 'foz') {
    const doRio = meio + raio * LONGE_DA_CHEIA + 8
    const rio: readonly Ponto[] = [[14, -fundo], [-3, -fundo * 0.62], [6, -fundo * 0.3], [0, 8]]
    desenho.porPincel(rio.map(([u, v], k) => em(doRio + u + q(160 + k) * 8, v)), 'agua', 11, daCosta)
    desenho.porPincel([em(doRio, -26), em(doRio, 10)], 'agua', 18, daCosta)
  }
  const ponta = Math.max(26 * escala, meio - raio * 0.98)
  const daPedra: readonly Ponto[] = [[-24, -16], [-22, 2], [-15, 16], [-4, 27], [8, 27], [15, 16], [19, 4], [21, -9]]
  desenho.porContorno(daPedra.map(([u, v], k) => em(ponta + u * escala + q(12 + k) * 5, v * escala)), 'terra', daPonta)
  const doCais = meioCaisDaCheia(raio)
  desenho.porCais(passos(meio - doCais, meio + doCais, 16).map((u) => em(u, 0)), 'cais')

  const campo = desenho.campo()
  const disco = discoDaCidade({ plano, meio: em(meio, -raio * RECUO_DO_CENTRO), terreno: [costa.largura, costa.altura], escolhas, semente, seco: secoNoCampo(campo) })
  for (const { traco, ...daRua } of disco.ruas) desenho.porRua(traco, daRua)
  if (jeito.costa === 'foz') atravessarORio(desenho, campo)
  const quantos = jeito.pieres ?? pieresDaCheia(raio)
  for (let k = 0; k < quantos; k += 1) {
    const u = meio + mistura(-doCais, doCais, (k + 0.5) / quantos) + q(200 + k) * 6
    desenho.porCais([em(u, -1), em(u + q(230 + k) * 6, 24 + sorte(semente, 26, k) * 14)], 'pier')
  }
  const f = escala * 1.05
  if (jeito.pierEmL) desenho.porCais([em(meio - doCais - 10, -1), em(meio - doCais - 11, 30 * f), em(meio - doCais + 10 * f, 32 * f)], 'pier')
  if (jeito.quebraMar) desenho.porCais([em(meio + doCais + 14, -2), em(meio + doCais + 17, 18 * f), em(meio + doCais * 0.8, 40 * f), em(meio + doCais * 0.35, 52 * f)], 'quebramar')
  if (jeito.farol) desenho.porMarco('farol', em(ponta + 2, 15 * escala))
  for (const volta of disco.voltas) desenho.porMuro(volta, MURO_DA_CIDADE_GRANDE, 'torre')
  for (const bairro of disco.bairros) desenho.porBairro(bairro)
  return desenho.planta()
}

/** Até onde uma avenida segue procurando a outra margem do rio, e quanto ela entra nela. */
const ALCANCE_DA_AVENIDA = 60
const ENTRA_NA_OUTRA_MARGEM = 9

/** As avenidas que param no rio atravessam para a outra margem: sem a ponte, o campo de lá ficava sem caminho. */
function atravessarORio(desenho: DesenhoDoMar, campo: CampoDoMar): void {
  for (const rua of desenho.ruas.filter((r) => r.feitio === undefined && r.largura >= 4 && r.traco.length > 1)) {
    const [antes, fim] = rua.traco.slice(-2)
    const l = comprimento(fim[0] - antes[0], fim[1] - antes[1])
    if (l < 1) continue
    const em = (t: number): Ponto => [fim[0] + ((fim[0] - antes[0]) / l) * t, fim[1] + ((fim[1] - antes[1]) / l) * t]
    const noMapa = ([x, y]: Ponto): boolean => x > 2 && y > 2 && x < desenho.largura - 2 && y < desenho.altura - 2
    let molhou = false
    for (let t = 1; t < ALCANCE_DA_AVENIDA && noMapa(em(t + ENTRA_NA_OUTRA_MARGEM)); t += 1) {
      const [x, y] = em(t)
      const agua = aguaEm(campo, x, y)
      molhou ||= agua > 0
      if (!molhou || agua > -2) continue
      desenho.porRua([fim, em(t + ENTRA_NA_OUTRA_MARGEM)], { largura: rua.largura, chao: rua.chao })
      break
    }
  }
}
