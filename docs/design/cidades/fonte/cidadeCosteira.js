/**
 * A CIDADE COSTEIRA que já vem pronta: a baía no meio com o porto, a ponta de pedra com o farol de um lado, a praia do
 * outro, e a muralha que desce a encosta e acaba na água. Feita com os gestos do mestre, com semente.
 */
import { comprimento, mistura, sorte } from './contas.js'
import { criarEstado, porBairro, porMuralha, porPraca, porRua } from './cidade.js'
import { discoDeBairros, planoDaCidade } from './cidadeGrande.js'
import { AGUA_PADRAO, aguaEm, campoDoEstado } from './agua.js'
import { porAgua, porCais, porMarco, porRuaNaAgua } from './gestosDaAgua.js'

/** Ao longo da costa e da serra para o mar. */
const [COSTA, FUNDO] = [250, 210]
const PALETAS_DO_ALTO = ['vinho', 'barro', 'ardosia']

const semMar = (largura, altura, semente) => ({ ...criarEstado(largura, altura, semente), tipo: 'costeira', agua: { base: 'terra', ...AGUA_PADRAO, formas: [] } })
const passos = (de, ate, n) => Array.from({ length: n + 1 }, (_, k) => mistura(de, ate, k / n))

/** O mapa vazio já tem a costa: sem mar nenhum ele seria o da cidade murada. */
export function costeiraVazia(largura, altura, semente) {
  const q = (k) => sorte(semente, 29, k) - 0.5
  const costa = passos(0, largura, 14).map((x, k) => [x, altura * (0.66 + q(k) * 0.05) - Math.exp(-(((x / largura - 0.5) / 0.2) ** 2)) * altura * 0.07])
  return porAgua(semMar(largura, altura, semente), [...costa, [largura, altura], [0, altura]], { jeito: 'contorno' }).estado
}

/** Quanto o mar entra na frente da cidade, e quanto da ponta do outro lado sobra. */
const COSTAS = { baia: [17, 1], reta: [0, 0], cabo: [-19, 0.4], foz: [9, 0.4] }

/** O cais de fábrica, em quadrados para cada lado do meio dele. */
const MEIO_CAIS = [36, 34]
/** O que cada armazém toma do cais, com o vão; a rua que desce ao cais toma o resto. */
const [COMPRIDO_DO_ARMAZEM, RUA_DO_CAIS] = [12.6, 11]
/** Com mais armazéns do que isto as ladeiras acabam na rua de baixo: no cais, tomavam o lugar deles. */
const ARMAZENS_ENTRE_LADEIRAS = 2

/** Os píeres que a cidade tem se ele não escolher. */
export const pieresDaCidade = (semente) => (sorte(semente, 25) < 0.3 ? 2 : 3)
export const pieresDaCheia = (casas) => Math.max(3, Math.round(meioCaisDaCheia(planoDaCheia(casas).raio) / 17))

/**
 * O desenho da costa deitado, com o mar embaixo, e a conta que o vira para o lado que a semente pede. `em(u, v)`: `u` ao
 * longo da costa, `v` quadrados para o mar (negativo é terra).
 */
export function desenhoDaCosta(semente, costa, fundo, escala = 1, jeito = null) {
  const q = (k) => sorte(semente, 21, k) - 0.5
  const [virada, espelho] = [jeito?.lado ?? Math.floor(sorte(semente, 22) * 4), sorte(semente, 23) < 0.5]
  const [entra, sai] = COSTAS[jeito?.costa || 'baia']
  const meio = costa / 2 + q(1) * 14 * escala
  const linha = fundo * 0.635
  const morro = (u, onde, larga) => Math.exp(-(((u - onde) / larga) ** 2))
  /** Onde a terra acaba. */
  const margem = (u) => linha - entra * escala * morro(u, meio, 40 * escala) + sai * (7 + q(2) * 5) * escala * morro(u, meio + 82 * escala, 30 * escala) + 2.4 * Math.sin(u / (13 * escala) + q(3) * 6)
  const virar = (x, y) => {
    const u = espelho ? costa - x : x
    if (virada === 0) return [u, y]
    if (virada === 1) return [y, u]
    if (virada === 2) return [u, fundo - y]
    return [fundo - y, u]
  }
  return { q, meio, margem, largura: virada % 2 ? fundo : costa, altura: virada % 2 ? costa : fundo, livre: virar, em: (u, v) => virar(u, margem(u) + v) }
}

export function cidadeCosteira(semente, jeito = null) {
  const { q, meio, margem, largura, altura, livre, em } = desenhoDaCosta(semente, COSTA, FUNDO, 1, jeito)
  const { costa = 'baia', beira = 'mistura', muralha = true, quebramar = true, farol: comFarol = true, pieres, armazens = 0 } = jeito || {}
  const doCais = MEIO_CAIS.map((v) => Math.max(v, Math.ceil(armazens / 2) * COMPRIDO_DO_ARMAZEM + RUA_DO_CAIS))
  const emFila = armazens > ARMAZENS_ENTRE_LADEIRAS
  let e = { ...semMar(largura, altura, semente), ...(jeito ? { jeito } : null) }
  const [daCosta, daPonta] = beira === 'mistura' ? ['praia', 'falesia'] : [beira, beira]
  const gesto = (r) => { e = r.estado }

  // ------------------------------------------------ o mar, a ponta de pedra e as pedras soltas
  gesto(porAgua(e, [...passos(0, COSTA, 28).map((u) => em(u, 0)), livre(COSTA, FUNDO), livre(0, FUNDO)], { jeito: 'contorno', beira: daCosta }))
  // O rio desce da serra entre a cidade e a vila dos pescadores, e alarga na boca.
  if (costa === 'foz') {
    const rio = [[84 + q(160) * 20, -FUNDO], [92 + q(161) * 16, -92], [78 + q(162) * 8, -48], [80, 6]].map(([u, v]) => em(meio + u, v))
    gesto(porAgua(e, rio, { faz: 'agua', tamanho: 7.5, beira: daCosta }))
    gesto(porAgua(e, [em(meio + 79, -20), em(meio + 80, 8)], { faz: 'agua', tamanho: 12, beira: daCosta }))
  }
  const ponta = meio - 97 + q(10) * 5
  const avanca = 27 + q(11) * 8
  gesto(porAgua(e, [[-24, -16], [-22, 2], [-16, avanca * 0.55], [-5, avanca * 0.95], [7, avanca], [15, avanca * 0.6], [18, avanca * 0.2], [21, -9]].map(([u, v], k) => em(ponta + u + q(12 + k) * 4, v + q(20 + k) * 3)), { jeito: 'contorno', faz: 'terra', beira: daPonta }))
  for (let k = 0; k < 3; k += 1) {
    const [x, y] = em(ponta + [12, -14, 24][k] + q(30 + k) * 5, avanca + [11, 8, 3][k] + q(33 + k) * 3)
    gesto(porAgua(e, [[x - 1.5, y], [x + 1.5, y + 1]], { faz: 'terra', tamanho: 3.4 + sorte(semente, 24, k) * 3, beira: 'falesia' }))
  }

  // ------------------------------------------------ a praça, a rua do portão ao cais e as outras
  const alto = [meio + q(40) * 16, -52 + q(41) * 6]
  const naPraca = (a, f) => em(alto[0] + Math.cos(a) * 11 * f, alto[1] + (margem(alto[0]) - margem(alto[0] + Math.cos(a) * 11 * f)) + Math.sin(a) * 8.5 * f)
  gesto(porPraca(e, [0, 1, 2, 3, 4, 5].map((k) => naPraca((k / 6) * Math.PI * 2 + q(42 + k) * 0.3, 1 + q(48 + k) * 0.2))))
  gesto(porCais(e, passos(meio - doCais[0] + q(50) * 5, meio + doCais[1] + q(51) * 5, 8).map((u) => em(u, 0)), { feitio: 'cais' }))
  const larga = { largura: 4, chao: 'paralelepipedo' }
  const portao = meio + q(52) * 40
  gesto(porRua(e, [livre(portao, 0), em(mistura(portao, alto[0], 0.6), -84), em(alto[0], alto[1] - 7)], larga))
  gesto(porRua(e, [em(alto[0], alto[1] + 7), em(mistura(alto[0], meio, 0.5) + q(53) * 8, -26), em(meio + q(54) * 6, -1.5)], larga))
  // As ruas que acompanham a costa: apertadas perto do porto, folgadas no alto.
  const [oeste, leste] = [meio - 71, meio + 67]
  // A de baixo quase não ondula: entre ela e o cais cabem os armazéns.
  for (const [k, [v, encurta, largura, ondula]] of [emFila ? [-20, 6, 2.5, 1] : [-17.5, 6, 2.5, 2], [-33, 1, 3.5, 6], [-68, 12, 3, 6]].entries()) {
    const linha = passos(oeste + encurta, leste - encurta, 6).map((u, i) => [u, v + q(60 + k * 7 + i) * ondula + (Math.abs(u - meio) / 68) ** 2 * (k ? 10 : 1)])
    gesto(porRua(e, linha.map((p) => em(...p)), { largura, chao: largura > 3 ? 'paralelepipedo' : 'cascalho' }))
  }
  // As ladeiras, da muralha ao cais; com muitos armazéns elas param na rua de trás, que recua, e a fila deles cabe inteira.
  for (const [k, u] of [-47, -23, 25, 47].entries()) {
    const longe = Math.abs(u)
    gesto(porRua(e, [em(meio + u * 0.8 + q(90 + k) * 7, -91 + longe * 0.5), em(meio + u + q(97 + k) * 8, -46), em(meio + u * 1.02 + q(104 + k) * 5, emFila ? -19 : longe > 36 ? -13 : -1.5)], { largura: k % 2 ? 2 : 2.5, chao: 'cascalho' }))
  }
  // Fora dos muros: o caminho do farol e o da vila dos pescadores.
  const farol = [ponta + 1 + q(110) * 5, avanca * 0.62]
  gesto(porRua(e, [em(oeste + 2, -18), em(meio - 82, -18), em(ponta + 3, -10), em(farol[0] + 1, farol[1] - 6)], { largura: 2, chao: 'terra-batida' }))
  gesto(porRua(e, [em(leste - 2, -18), em(meio + 80, -17), em(meio + 96, -15 + q(111) * 4), em(COSTA, -17)], { largura: 2.5, chao: 'terra-batida' }))

  // ------------------------------------------------ o porto
  // Pedir o mesmo número que a semente sorteou não tira os píeres do lugar.
  const sorteados = pieresDaCidade(semente)
  const noCais = (pieres ?? sorteados) === sorteados ? [-24, 4, 25].slice(0, sorteados) : passos(-28, 28, Math.max(1, pieres - 1)).slice(0, pieres)
  for (const [k, u] of noCais.entries()) {
    const onde = meio + u + q(120 + k) * 5
    gesto(porCais(e, [em(onde, -1), em(onde + q(124 + k) * 5, 24 + sorte(semente, 26, k) * 9)], { feitio: 'pier' }))
  }
  if (jeito?.pierL) gesto(porCais(e, [em(meio - 46, -1), em(meio - 47, 27), em(meio - 28, 29)], { feitio: 'pier' }))
  // O cais comprido empurra o pé do quebra-mar para fora dele.
  const empurra = Math.max(0, doCais[1] + 6 - 56)
  if (quebramar) gesto(porCais(e, [em(meio + 56 + empurra, -2), em(meio + 58 + empurra, 16), em(meio + 51 + empurra, 36), em(meio + 33, 48 + q(130) * 4), em(meio + 13, 51 + q(131) * 4)], { feitio: 'quebramar' }))
  gesto(porCais(e, [em(meio + 97 + q(132) * 5, -5), em(meio + 98, 15)], { feitio: 'pier' }))
  if (comFarol) gesto(porMarco(e, 'farol', ...em(...farol)))
  if (sorte(semente, 27) < 0.6) gesto(porMarco(e, 'naufragio', ...em(meio + 83 + q(133) * 6, 10)))

  // ------------------------------------------------ a muralha e os bairros
  const muro = [[-74, 9], [-75, -14], [-72, -44], [-60, -74], [-36, -97], [-4, -103], [28, -98], [55, -75], [68, -46], [71, -15], [69, 9]]
  if (muralha) gesto(porMuralha(e, muro.map(([u, v], k) => em(meio + u + q(140 + k) * 4, v + (Math.abs(v) > 20 ? q(152 + k) * 5 : 0))), { naAgua: 'torre' }))
  const faixa = (u0, u1, v0, v1) => [...passos(u0, u1, 10).map((u) => em(u, v1)), ...passos(u1, u0, 10).map((u) => em(u, v0))]
  gesto(porBairro(e, faixa(oeste - 0.5, leste + 0.5, -35, 1), { semente, paleta: 'barro', escolhas: { tamanho: 0.15, aperto: 1, torto: 0.4 } }))
  const serra = [[64, -46], [52, -72], [27, -93], [-4, -98], [-34, -92], [-56, -71], [-67, -45]]
  gesto(porBairro(e, [...faixa(oeste + 1, leste - 1, -36, -35).slice(0, 11), ...serra.map(([u, v]) => em(meio + u, v))], { semente: semente + 1, paleta: PALETAS_DO_ALTO[Math.floor(sorte(semente, 28) * 3)], escolhas: { tamanho: 0.4, aperto: 0.85 } }))
  gesto(porBairro(e, faixa(meio + 78, Math.min(COSTA - 5, meio + 116), -33, -2), { semente: semente + 2, paleta: 'palha', escolhas: { tamanho: 0.1, aperto: 0.35, torto: 0.8 } }))
  gesto(porBairro(e, faixa(ponta - 10, ponta + 13, -22, 5), { semente: semente + 3, paleta: 'ardosia', escolhas: { tamanho: 0.15, aperto: 0.2, torto: 0.6, becos: false } }))
  return e
}

/** Que parte do disco da cidade cai em terra: o centro dele fica recuado da margem. */
const PARTE_EM_TERRA = 0.715
const RECUO_DO_CENTRO = 0.46

const planoDaCheia = (casas) => planoDaCidade(Math.round(casas / PARTE_EM_TERRA))
/** As medidas da cidade pequena crescem tanto assim na cheia. */
const escalaDaCheia = (raio) => Math.sqrt(raio / 75)
const meioCaisDaCheia = (raio) => Math.min(raio * 0.62, 34 * escalaDaCheia(raio) * 1.7)
/** O rio corre por fora da muralha: o mapa cresce para caber ele e a outra margem. */
const [LONGE_DA_CHEIA, OUTRA_MARGEM] = [1.16, 48]

/** Até onde uma avenida segue procurando a outra margem do rio, e quanto ela entra nela. */
const TRAVESSIA_DO_RIO = { alcance: 60, entra: 9 }
/** As avenidas que param no rio atravessam para a outra margem: sem a ponte, o campo de lá ficava sem caminho. */
function atravessarORio(estado, campo) {
  let e = estado
  for (const rua of estado.ruas.filter((r) => !r.bairro && !r.feitio && r.largura >= 4)) {
    const [antes, fim] = rua.p.slice(-2)
    const l = comprimento(fim[0] - antes[0], fim[1] - antes[1])
    if (l < 1) continue
    const em = (t) => [fim[0] + ((fim[0] - antes[0]) / l) * t, fim[1] + ((fim[1] - antes[1]) / l) * t]
    const noMapa = ([x, y]) => x > 2 && y > 2 && x < estado.largura - 2 && y < estado.altura - 2
    let molhou = false
    for (let t = 1; t < TRAVESSIA_DO_RIO.alcance && noMapa(em(t + TRAVESSIA_DO_RIO.entra)); t += 1) {
      const agua = aguaEm(campo, ...em(t))
      molhou ||= agua > 0
      if (!molhou || agua > -2) continue
      e = porRuaNaAgua(e, [fim, em(t + TRAVESSIA_DO_RIO.entra)], { largura: rua.largura }).estado
      break
    }
  }
  return e
}

/** De 1.000 a 10.000 casas na costa: a cidade redonda cortada pelo mar, com o porto no lugar do corte. */
export function* costeiraGrande(semente, casas, jeito = null) {
  const plano = planoDaCheia(casas)
  const { lado, raio } = plano
  const escala = escalaDaCheia(raio)
  const { costa = 'baia', muralha = true, quebramar = true, farol = true, beira = 'mistura', pierL = false, pieres } = jeito || {}
  const comprida = costa === 'foz' ? Math.round(2 * (raio * LONGE_DA_CHEIA + OUTRA_MARGEM)) : lado
  const { q, meio, largura, altura, livre, em } = desenhoDaCosta(semente, comprida, lado, escala, jeito)
  const [daCosta, daPonta] = beira === 'mistura' ? ['praia', 'falesia'] : [beira, beira]
  let e = { ...semMar(largura, altura, semente), ...(jeito ? { jeito } : null) }
  const gesto = (r) => { e = r.estado }
  gesto(porAgua(e, [...passos(0, comprida, 40).map((u) => em(u, 0)), livre(comprida, lado), livre(0, lado)], { jeito: 'contorno', beira: daCosta }))
  if (costa === 'foz') {
    const doRio = meio + raio * LONGE_DA_CHEIA + 8
    gesto(porAgua(e, [[14, -lado], [-3, -lado * 0.62], [6, -lado * 0.3], [0, 8]].map(([u, v], k) => em(doRio + u + q(160 + k) * 8, v)), { faz: 'agua', tamanho: 11, beira: daCosta }))
    gesto(porAgua(e, [em(doRio, -26), em(doRio, 10)], { faz: 'agua', tamanho: 18, beira: daCosta }))
  }
  const ponta = Math.max(26 * escala, meio - raio * 0.98)
  gesto(porAgua(e, [[-24, -16], [-22, 2], [-15, 16], [-4, 27], [8, 27], [15, 16], [19, 4], [21, -9]].map(([u, v], k) => em(ponta + u * escala + q(12 + k) * 5, v * escala)), { jeito: 'contorno', faz: 'terra', beira: daPonta }))
  const doCais = meioCaisDaCheia(raio)
  gesto(porCais(e, passos(meio - doCais, meio + doCais, 16).map((u) => em(u, 0)), { feitio: 'cais' }))
  yield { estado: e, parte: 0 }

  const campo = campoDoEstado(e)
  const centro = em(meio, -raio * RECUO_DO_CENTRO)
  for (const passo of discoDeBairros(e, { plano, semente, centro, muralhas: Number(muralha), seco: (x, y, folga) => aguaEm(campo, x, y) < -3.4 - folga })) {
    e = passo.estado
    yield { estado: e, parte: passo.parte * 0.98 }
  }
  if (costa === 'foz') e = atravessarORio(e, campo)
  const quantos = pieres ?? pieresDaCheia(casas)
  for (let k = 0; k < quantos; k += 1) {
    const u = meio + mistura(-doCais, doCais, (k + 0.5) / quantos) + q(200 + k) * 6
    gesto(porCais(e, [em(u, -1), em(u + q(230 + k) * 6, 24 + sorte(semente, 26, k) * 14)], { feitio: 'pier' }))
  }
  const f = escala * 1.05
  if (pierL) gesto(porCais(e, [em(meio - doCais - 10, -1), em(meio - doCais - 11, 30 * f), em(meio - doCais + 10 * f, 32 * f)], { feitio: 'pier' }))
  if (quebramar) gesto(porCais(e, [em(meio + doCais + 14, -2), em(meio + doCais + 17, 18 * f), em(meio + doCais * 0.8, 40 * f), em(meio + doCais * 0.35, 52 * f)], { feitio: 'quebramar' }))
  if (farol) gesto(porMarco(e, 'farol', ...em(ponta + 2, 15 * escala)))
  yield { estado: e, parte: 1 }
}
