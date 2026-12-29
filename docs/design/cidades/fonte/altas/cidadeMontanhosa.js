/**
 * A CIDADE MONTANHOSA que já vem pronta: terraços que sobem a encosta, a garganta que os corta de cima a baixo, o rio que
 * nasce na serra e cai nela, a rua que ziguezagueia do portão ao castelo (ou mosteiro). Feita com os gestos do mestre,
 * com semente. As contas andam em `(u, v)`: `u` ao longo da encosta, `v` para cima; `em(u, v)` põe no mapa.
 */
import { curto, entre, mistura, sorte } from '../contas.js'
import { criarEstado, porBairro, porMuralha, porPraca, porRua } from '../cidade.js'
import { ABISMO, SERRA, andaresDoEstado, larguraDaFace, lerAndar, naFace, rumoDaParede } from './andares.js'
import { casasSemCaminho, ruasSemCaminho } from './conferirAlto.js'

const [LARGURA, ALTURA] = [250, 230]
/** A encosta desce para o sul, para o leste ou entre os dois: é o lado que a luz deixa na sombra, e o penhasco se lê. */
const RUMOS = [0.12, 1.62]
export const NEVE_PADRAO = 0.35
const FUNDO_DO_ABISMO = -9
/** O caminho largo sobe de ladeira; os atalhos, de escada. */
const ESTRADA = { largura: 3.4, chao: 'paralelepipedo' }
const RUA_DO_TERRACO = { largura: 3, chao: 'paralelepipedo' }
const ATALHO = { largura: 2, chao: 'lajotas' }
const TRILHA = { largura: 2, chao: 'terra-batida' }

const passos = (de, ate, n) => Array.from({ length: n + 1 }, (_, k) => mistura(de, ate, k / n))

/** Um estado de montanha sem forma nenhuma: só o vale. */
export function semEncosta(largura, altura, semente, alturas) {
  return { ...criarEstado(largura, altura, semente), tipo: 'montanhosa', neve: NEVE_PADRAO, relevo: { feitio: 'montanha', base: 1, alturas, formas: [], liquido: { formas: [] } } }
}

/** A altura de cada andar: cada degrau com a sua, e a serra bem acima do último. */
export function alturasDaEncosta(semente, quantos) {
  const alturas = [FUNDO_DO_ABISMO, 0]
  for (let k = 2; k <= 9; k += 1) alturas.push(curto(alturas[k - 1] + mistura(3.2, 5.8, sorte(semente, 41, k))))
  const topo = alturas[quantos]
  return [...alturas, topo + 6, topo + 13, topo + 20]
}

/**
 * O desenho da encosta num mapa de qualquer tamanho. `cortes` são os `v` das beiras de cada andar (do 2 em diante) e, no
 * fim, o pé da serra.
 */
export function desenhoDaEncosta({ semente, largura, altura, quantos, cortes, onda = 1, garganta }) {
  const q = (k) => sorte(semente, 31, k) - 0.5
  const rumo = mistura(...RUMOS, sorte(semente, 32))
  const [dx, dy] = [Math.cos(rumo), Math.sin(rumo)]
  const [cx, cy] = [largura / 2, altura / 2]
  const em = (u, v) => [cx + dy * u - dx * v, cy - dx * u - dy * v]
  const alcanceU = (Math.abs(dy) * largura + Math.abs(dx) * altura) / 2
  const alcanceV = (Math.abs(dx) * largura + Math.abs(dy) * altura) / 2
  const dentro = (u, v, folga = 0) => {
    const [x, y] = em(u, v)
    return x > folga && y > folga && x < largura - folga && y < altura - folga
  }
  const morro = (u, onde, larga) => Math.exp(-(((u - onde) / larga) ** 2))
  /** A ondulação que todas as beiras seguem: o morro avança no meio e recua nas pontas. */
  const daEncosta = (u) => onda * (8 * Math.sin(u / 41 + q(1) * 9) + 4 * Math.sin(u / 19 + q(2) * 9)) + 10 * onda * entre((u / (alcanceU * 0.8)) ** 2, 0, 2) - 5 * onda
  /** A beira de baixo do andar `k`: cada uma com o seu esporão e a sua baía. */
  const beira = (k, u) => cortes[k - 2] + daEncosta(u) + onda * (1.8 * Math.sin(u / 9 + k * 2.3 + q(3) * 9)
    - 6 * morro(u, q(10 + k) * alcanceU * 1.3, 11 + q(20 + k) * 6) + 5.5 * morro(u, q(30 + k) * alcanceU * 1.5, 13 + q(40 + k) * 6))
  /** O meio do andar `k`, por onde passa a rua dele. */
  const meio = (k, u) => (k === 1 ? beira(2, u) - 16 : (beira(k, u) + beira(k + 1, u)) / 2 - 0.6)
  const eixoDaGarganta = (v) => garganta.onde + 9 * onda * Math.sin(v / 31 + q(4) * 9) + 3 * Math.sin(v / 13 + q(5) * 9)
  const meiaGarganta = (v) => garganta.meia + 1.1 * Math.sin(v / 17 + q(6) * 9)
  return { q, em, beira, meio, dentro, alcanceU, alcanceV, eixoDaGarganta, meiaGarganta, quantos, cortes, garganta }
}

/** As formas do chão: os andares, a serra, a garganta e o rio, do mais baixo ao mais alto. */
export function erguer(estado, d) {
  const { em, beira, alcanceU, alcanceV, q, quantos, eixoDaGarganta, meiaGarganta, garganta } = d
  const [fora, cume] = [alcanceU + 26, alcanceV + 40]
  const trechos = Math.ceil((2 * fora) / 8)
  const formas = []
  let { proximo } = estado
  const por = (andar, p, raio) => {
    formas.push({ id: proximo, andar, p: p.map((v) => v.map(curto)), ...(raio ? { raio } : null) })
    proximo += 1
  }
  const acimaDe = (linha) => [...passos(-fora, fora, trechos).map((u) => em(u, linha(u))), em(fora + 20, cume), em(-fora - 20, cume)]
  for (let k = 2; k <= quantos; k += 1) por(k, acimaDe((u) => beira(k, u)))
  por(SERRA, acimaDe((u) => beira(quantos + 1, u)))
  const liquido = []
  if (garganta) {
    const fim = beira(quantos + 1, eixoDaGarganta(garganta.ate)) + 9
    const vs = passos(-alcanceV - 24, fim, Math.ceil((fim + alcanceV + 24) / 7))
    // Acaba em ponta na serra: a garganta nasce de uma fenda.
    const meia = (v) => meiaGarganta(v) * entre((fim - v) / 16 + 0.22, 0.22, 1)
    por(ABISMO, [...vs.map((v) => em(eixoDaGarganta(v) - meia(v), v)), ...vs.reverse().map((v) => em(eixoDaGarganta(v) + meia(v), v))])
    liquido.push({ id: proximo, faz: 'agua', raio: 1.7, p: passos(-alcanceV - 24, fim - 12, 34).map((v) => em(eixoDaGarganta(v) + Math.sin(v / 8) * 0.9, v).map(curto)) })
    proximo += 1
  }
  if (d.rio) {
    liquido.push({ id: proximo, faz: 'agua', raio: 1.6, p: d.rio.map((p) => em(...p).map(curto)) })
    proximo += 1
  }
  return { ...estado, proximo, relevo: { ...estado.relevo, formas, liquido: { formas: liquido } } }
}

/** O rio nasce no pé da serra, desce os últimos andares em cachoeira e cai na garganta. */
function caminhoDoRio(d) {
  const { q, beira, eixoDaGarganta, quantos, garganta } = d
  const lado = -Math.sign(garganta.onde)
  const nasce = eixoDaGarganta(beira(quantos, garganta.onde)) + lado * (25 + q(50) * 8)
  const cai = beira(quantos, eixoDaGarganta(beira(quantos, garganta.onde))) - 5.4
  return [
    [nasce + lado * 2, beira(quantos + 1, nasce) + 7], [nasce, beira(quantos + 1, nasce) - 4], [nasce - lado * 2, beira(quantos, nasce) + 5],
    [nasce - lado * 4, beira(quantos, nasce) - 4.6], [mistura(nasce, eixoDaGarganta(cai), 0.55), cai + 0.4], [eixoDaGarganta(cai), cai],
  ]
}

export const novoMarco = (e, tipo, [x, y], giro) => ({ ...e, proximo: e.proximo + 1, marcos: [...(e.marcos || []), { id: e.proximo, tipo, x: curto(x), y: curto(y), ...(giro === undefined ? null : { giro: curto(giro) }) }] })

/** Só a encosta: a cidade é do mestre. */
export function montanhosaVazia(largura, altura, semente) {
  const quantos = 3 + Math.floor(sorte(semente, 35) * 2)
  const e = semEncosta(largura, altura, semente, alturasDaEncosta(semente, quantos))
  const alto = Math.min(largura, altura) / 230
  const cortes = passos(-44, 62, quantos).map((v) => v * alto).slice(0, quantos)
  const d = desenhoDaEncosta({ semente, largura, altura, quantos, cortes: [...cortes.slice(0, quantos - 1), 66 * alto], onda: alto, garganta: { onde: 52 * alto, meia: 5.6, ate: 70 * alto } })
  return erguer(e, { ...d, rio: caminhoDoRio(d) })
}

export function cidadeMontanhosa(semente) {
  const quantos = 3 + Math.floor(sorte(semente, 35) * 3)
  const fundo = { 3: 40, 4: 34, 5: 30 }[quantos]
  const primeiro = 2 - ((quantos - 1) * fundo) / 2 + (quantos === 3 ? 4 : 0)
  const cortes = Array.from({ length: quantos }, (_, k) => primeiro + k * fundo + (k === quantos - 1 ? 4 : 0))
  const lado = sorte(semente, 36) < 0.5 ? 1 : -1
  const garganta = { onde: lado * (47 + sorte(semente, 37) * 8), meia: 5.7, ate: cortes[quantos - 1] }
  let d = desenhoDaEncosta({ semente, largura: LARGURA, altura: ALTURA, quantos, cortes, garganta })
  d = { ...d, rio: caminhoDoRio(d) }
  const { q, em, beira, meio, dentro, eixoDaGarganta } = d
  let e = erguer(semEncosta(LARGURA, ALTURA, semente, alturasDaEncosta(semente, quantos)), d)
  const campo = andaresDoEstado(e)
  const gesto = (r) => { e = r.estado }

  /** Do lado de cá a cidade vai do fim do mapa até a garganta; `lado` diz onde ela está. */
  const daBeiraDaGarganta = (v, folga) => eixoDaGarganta(v) - lado * (d.meiaGarganta(v) + folga)
  const ponta = (k) => {
    let u = -lado * (92 - k * 5 + q(100 + k) * 10)
    while (!dentro(u, meio(k, u), 12)) u += lado * 2
    return u
  }
  /** De 0 (a ponta de fora) a 1 (a garganta), ao longo do andar `k`. */
  const ao = (k, t) => mistura(ponta(k), daBeiraDaGarganta(meio(k, garganta.onde), 7), t)

  // ------------------------------------------------ as ruas dos terraços, e as duas pontes
  const pontes = new Map([[quantos > 3 ? 2 : 1, 'pedra'], [quantos > 3 ? quantos - 1 : 2, 'corda']])
  for (let k = 1; k <= quantos; k += 1) {
    const us = passos(ponta(k), ao(k, 1), 9)
    const linha = us.map((u) => [u, meio(k, u)])
    const tipo = pontes.get(k)
    if (tipo) {
      const v = meio(k, daBeiraDaGarganta(meio(k, garganta.onde), 4))
      const longe = (f) => eixoDaGarganta(v) + lado * (d.meiaGarganta(v) + f)
      linha.push([longe(5), v], [longe(17), meio(k, longe(17))], [longe(31), meio(k, longe(31))])
    }
    const jeito = { ...RUA_DO_TERRACO, largura: k === quantos ? 2.6 : 3 }
    gesto(porRua(e, linha.filter(([u, v]) => dentro(u, v, 5)).map((p) => em(...p)), jeito))
    if (tipo) e = { ...e, ruas: e.ruas.map((r, i) => (i === e.ruas.length - 1 ? { ...r, travessia: tipo } : r)) }
  }

  // ------------------------------------------------ o caminho que sobe: uma ladeira por andar, ora de um lado, ora do outro
  const subidas = []
  for (let k = 1; k < quantos; k += 1) {
    const t = (k % 2 ? 0.7 : 0.26) + q(110 + k) * 0.12
    const u = ao(k, t)
    const vira = k % 2 ? lado : -lado
    subir(k, u, vira * 7, ESTRADA)
    subidas.push([k, u])
    const atalhos = 1 + (sorte(semente, 38, k) < 0.6 ? 1 : 0)
    for (let j = 0; j < atalhos; j += 1) {
      const onde = ao(k, (k % 2 ? [0.3, 0.08] : [0.68, 0.94])[j] + q(120 + k * 3 + j) * 0.08)
      subir(k, onde, q(130 + k * 3 + j) * 5, { ...ATALHO, largura: j ? 1.8 : 2.2 })
      subidas.push([k, onde])
    }
  }
  function subir(k, u, vira, jeito) {
    const corte = beira(k + 1, u)
    gesto(porRua(e, [[u - vira, meio(k, u - vira)], [u - vira * 0.22, corte - 9.5], [u, corte - 1], [u + vira * 0.2, corte + 4.5], [u + vira, meio(k + 1, u + vira)]].map((p) => em(...p)), jeito))
  }
  // O portão fica embaixo, no caminho que vem do vale.
  const chega = ao(1, 0.36 + q(140) * 0.2)
  let fim = meio(1, chega) - 30
  while (dentro(chega + 6, fim, 0)) fim -= 2
  gesto(porRua(e, [[chega + 6, fim], [chega + 9 + q(141) * 8, mistura(fim, meio(1, chega), 0.45)], [chega + 2, meio(1, chega) - 19], [chega, meio(1, chega)]].map((p) => em(...p)), ESTRADA))

  // ------------------------------------------------ a praça, o alto e o que vigia
  const daPraca = quantos > 3 ? 2 : 1
  const roda = (u, v, raio, k, lados = 6) => Array.from({ length: lados }, (_, i) => em(u + Math.cos((i / lados) * Math.PI * 2 + q(k)) * raio * (1 + q(k + i) * 0.22), v + Math.sin((i / lados) * Math.PI * 2 + q(k)) * raio * 0.86 * (1 + q(k + 9 + i) * 0.22)))
  const uDaPraca = ao(daPraca, daPraca === 2 ? 0.5 : 0.52)
  gesto(porPraca(e, roda(uDaPraca, meio(daPraca, uDaPraca), 8, 150)))

  const castelo = sorte(semente, 39) < 0.6
  const uDoAlto = ao(quantos, 0.2)
  const noAlto = [uDoAlto, meio(quantos, uDoAlto) + 0.6]
  e = porOAlto(e, d, noAlto, castelo, fundo)
  for (const [k, t] of [[2, 0.02], [quantos - 1 || 1, 0.985]]) {
    const u = ao(k, t)
    e = novoMarco(e, 'vigia', em(u, beira(k, u) + 4.4))
  }
  e = novoMarco(e, 'vigia', em(ao(quantos, 0.86), beira(quantos, ao(quantos, 0.86)) + 4.6))
  e = porMina(e, d, campo, lado, ponta)

  // ------------------------------------------------ a muralha de baixo, do pé do penhasco à garganta
  const [deFora, daBeira] = [ponta(1) - lado * 5, daBeiraDaGarganta(meio(1, garganta.onde) - 20, 4)]
  const muro = [[deFora, beira(2, deFora) - 6.5], [deFora - lado * 2, meio(1, deFora) - 6], ...passos(0.12, 0.9, 5).map((t, i) => {
    const u = mistura(deFora, daBeira, t)
    return [u, meio(1, u) - 19 - 3 * Math.sin(t * Math.PI) + q(160 + i) * 2.5]
  }), [daBeira, meio(1, daBeira) - 18]]
  gesto(porMuralha(e, muro.filter(([u, v]) => dentro(u, v, 2)).map((p) => em(...p)), { largura: 2, cadaTorre: 24, quina: 28 }))

  // ------------------------------------------------ os bairros, um por andar (dois nos compridos)
  let vez = 0
  const bairro = (k, u0, u1, jeito) => {
    vez += 1
    const us = passos(u0, u1, 10)
    const embaixo = (u) => (k === 1 ? meio(1, u) - 17 : beira(k, u) - 1)
    gesto(porBairro(e, [...us.map((u) => em(u, embaixo(u))), ...us.reverse().map((u) => em(u, beira(k + 1, u) + 1))], { semente: semente * 7 + vez, paleta: vez % 2 ? 'serra' : 'pinho', escolhas: { tamanho: 0.32, aperto: 0.86, torto: 0.45, ...jeito } }))
  }
  for (let k = 1; k <= quantos; k += 1) {
    const [u0, u1] = [ponta(k) - lado * 3, ao(k, 1.03)]
    const corte = k === quantos ? ao(k, 0.4) : mistura(u0, u1, 0.5 + q(170 + k) * 0.12)
    if (k < quantos) bairro(k, u0, corte, { aperto: 0.8 })
    bairro(k, corte, u1, k === quantos ? { tamanho: 0.6, aperto: 0.7 } : { tamanho: 0.24, aperto: 0.92 })
    if (!pontes.has(k)) continue
    const v = meio(k, garganta.onde)
    const [a, b] = [7, 34].map((f) => eixoDaGarganta(v) + lado * (d.meiaGarganta(v) + f))
    bairro(k, a - lado * 5, b, { aperto: 0.6, tamanho: 0.2, torto: 0.7 })
  }
  return semIlhados(e)
}

/** No topo, o castelo (muralha fechada, casas grandes em volta do pátio e a torre) ou o mosteiro (claustro e campanário). */
export function porOAlto(e, d, [u, v], castelo, fundo) {
  const { em, q } = d
  const meia = entre(fundo / 2 - 5.4, 9, 13)
  const comprida = 17
  const quadro = (a, b) => [[-a, -b], [a * 0.94, -b], [a, -b * 0.3], [a * 0.96, b], [-a * 0.9, b], [-a, b * 0.5]].map(([x, y], k) => em(u + x + q(180 + k) * 1.6, v + y + q(190 + k) * 1.2))
  let feito = porPraca(e, [[-6, -3.4], [6, -3.4], [6, 3.4], [-6, 3.4]].map(([x, y]) => em(u + x, v + y))).estado
  // Pátio de castelo ou claustro não tem feira.
  feito = { ...feito, pracas: feito.pracas.map((p, k) => (k === feito.pracas.length - 1 ? { ...p, sossego: true } : p)) }
  // A torre fica no canto de trás, encostada na serra.
  const torre = em(u - (comprida - 5.4), v + (meia - 5))
  feito = novoMarco(feito, castelo ? 'menagem' : 'sineira', torre)
  if (castelo) feito = porMuralha(feito, [...quadro(comprida, meia), quadro(comprida, meia)[0]], { largura: 1.8, cadaTorre: 16, quina: 25 }).estado
  return porBairro(feito, quadro(comprida - (castelo ? 0.4 : -1), meia - (castelo ? 0.4 : -1)), { semente: e.semente * 7 + 91, paleta: castelo ? 'ardosia' : 'serra', escolhas: { tamanho: 1, aperto: 1, torto: 0, becos: false, patio: false } }).estado
}

/** A mina na face de um penhasco da borda, com o caminho até a rua. */
function porMina(e, d, campo, lado, ponta) {
  const { em, beira, dentro, quantos } = d
  for (const k of [2, 1, 3]) {
    if (k > quantos - 1) continue
    for (let anda = 4; anda < 22; anda += 1) {
      const u = ponta(k) - lado * anda
      const v = beira(k + 1, u)
      if (!dentro(u, v, 9)) break
      const [x, y] = em(u, v - 1.5)
      const n = rumoDaParede(campo, x, y)
      const { nivel, acima, sobe } = lerAndar(campo, x, y)
      if (!n || nivel !== k || acima !== k + 1) continue
      const anda2 = larguraDaFace(campo.alturas[k + 1] - campo.alturas[k]) - sobe + 0.4
      const boca = [x + n[0] * anda2, y + n[1] * anda2]
      if (naFace(campo, ...boca) || lerAndar(campo, boca[0] + n[0] * 5, boca[1] + n[1] * 5).nivel !== k) continue
      const feito = novoMarco(e, 'mina', boca, Math.atan2(n[1], n[0]))
      const ate = em(ponta(k) + lado * 2, d.meio(k, ponta(k) + lado * 2))
      return porRua(feito, [[boca[0] + n[0] * 3, boca[1] + n[1] * 3], [mistura(boca[0], ate[0], 0.5) + n[0] * 4, mistura(boca[1], ate[1], 0.5) + n[1] * 4], ate], TRILHA).estado
    }
  }
  return e
}

/** Casa e rua de onde não se chega ao portão perdem o lugar: o que não tem caminho não é cidade. */
export function semIlhados(e) {
  const [ilhadas, soltas] = [new Set(casasSemCaminho(e)), ruasSemCaminho(e)]
  if (!ilhadas.size && !soltas.size) return e
  return { ...e, casas: e.casas.filter((c) => !ilhadas.has(c)), ruas: e.ruas.filter((r) => !soltas.has(r)) }
}
