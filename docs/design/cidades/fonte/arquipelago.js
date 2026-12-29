/**
 * O ARQUIPÉLAGO que já vem pronto: a ilha grande com a cidade murada, e em volta ilhas de vila, de farol e de ruína,
 * todas ligadas por ponte ou balsa. Feito com os gestos do mestre, com semente.
 */
import { curto, mistura, sorte } from './contas.js'
import { criarEstado, porBairro } from './cidade.js'
import { discoDeBairros, planoDaCidade } from './cidadeGrande.js'
import { AGUA_PADRAO, aguaEm, campoDoEstado } from './agua.js'
import { mudarTravessia, porAgua, porCais, porRuaNaAgua } from './gestosDaAgua.js'
import { fazerIlha } from './ilhas/formas.js'
import { mudarLigacao } from './ilhas/ligacao.js'
import { PEQUENA_PARA_CASAS, espalharIlhas, ligarIlhas, planoDasIlhas } from './ilhas/planoDasIlhas.js'
import { PALETAS_DAS_VILAS, abrirObra, cidadeNaIlha, cidadeNoAnel, marcoNaIlha, rumosDasLigas, vilaNaIlha } from './ilhas/povoar.js'
import { partesDaRua } from './ruas.js'

const VOLTA = Math.PI * 2

export const arquipelagoVazio = (largura, altura, semente) => ({ ...criarEstado(largura, altura, semente), tipo: 'arquipelago', agua: { base: 'agua', cor: 'recife', ondas: AGUA_PADRAO.ondas, formas: [] } })

const maiorTravessia = (estado, rua) => Math.max(...partesDaRua(estado, rua).travessias.map((t) => t.comprida))

/** A travessia mais curta é de madeira mesmo passando do tamanho em que a rua escolhe sozinha: sem isto quase nenhuma cidade tinha uma. */
function comPonteDeMadeira(estado) {
  const daRua = (r) => partesDaRua(estado, r).travessias
  if (estado.ruas.some((r) => daRua(r).some((t) => t.tipo === 'madeira'))) return { estado }
  const [curta] = estado.ruas.filter((r) => daRua(r).length && !r.travessia).sort((a, b) => maiorTravessia(estado, a) - maiorTravessia(estado, b))
  return curta ? mudarTravessia(estado, curta.id, 'madeira') : { estado }
}

export function arquipelago(semente, jeito = null) {
  const q = (k) => sorte(semente, 36, k) - 0.5
  const plano = planoDasIlhas(semente, jeito)
  const { ilhas, ligas, semCasa, mexido } = plano
  const obra = abrirObra({ ...arquipelagoVazio(plano.largura, plano.altura, semente), ...(jeito ? { jeito } : null) })
  const { gesto } = obra
  const grande = ilhas[0]
  const { beira = 'mistura', muralha = true, farol = true, ligacao } = jeito || {}
  const deUmaBeira = beira !== 'mistura'
  for (const i of ilhas) {
    const daIlha = deUmaBeira ? beira : i !== grande && i.r < PEQUENA_PARA_CASAS ? 'falesia' : 'praia'
    const id = obra.e.proximo
    gesto(porAgua(obra.e, i.contorno(i === grande ? 26 : 15), { jeito: 'contorno', faz: 'terra', beira: daIlha }))
    for (const { p, ...agua } of i.aguas) gesto(porAgua(obra.e, p, { faz: 'agua', beira: daIlha, ...agua }))
    if (i.forma !== 'natural') obra.e = { ...obra.e, ilhas: { ...obra.e.ilhas, [id]: { forma: i.forma, giro: curto(i.giro), r: curto(i.r), k: i.k } } }
  }
  // Um lado da ilha grande é de pedra: a areia não dá a volta inteira.
  const deCostas = sorte(semente, 37) * VOLTA
  if (!deUmaBeira && !grande.oca) gesto(porAgua(obra.e, [...Array.from({ length: 7 }, (_, k) => grande.beira(deCostas + (k - 3) * 0.17, 1.03, q(20 + k) * 4)), grande.beira(deCostas + 0.4, 0.8), grande.beira(deCostas - 0.4, 0.8)], { jeito: 'contorno', faz: 'terra', beira: 'falesia' }))

  // ------------------------------------------------ a cidade da ilha grande e as pontes que saem dela
  const outras = ilhas.slice(1)
  const daLiga = rumosDasLigas(ligas, grande)
  const ligar = (daCidade) => ligarAsIlhas(obra, { q, ligas, grande, daCidade })
  if (grande.oca) cidadeNoAnel(obra, { ilha: grande, semente, q, ligar, muralha })
  else cidadeNaIlha(obra, { ilha: grande, outras, daLiga, deCostas, semente, q, ligar, muralha, mexido })

  // ------------------------------------------------ as ilhas pequenas
  let faroleiras = 0
  for (const [k, ilha] of outras.entries()) {
    const chega = rumosDasLigas(ligas, ilha)
    if (semCasa.has(ilha.k)) {
      const tipo = faroleiras % 2 ? 'ruina' : 'farol'
      if (farol || tipo === 'ruina') marcoNaIlha(obra, { ilha, chega, tipo })
      faroleiras += 1
      continue
    }
    vilaNaIlha(obra, { ilha, k, chega, semente, q, mexido })
  }
  return ligacao ? mudarLigacao(obra.e, ligacao).estado : obra.e
}

/** As pontes, na ordem do plano: uma com casas, a mais longa de balsa, uma de madeira. */
function ligarAsIlhas(obra, { q, ligas, grande, daCidade }) {
  const { gesto } = obra
  // A ponte com casas vai para a ilha a uma distância que caiba uma rua inteira em cima dela.
  const deCasas = ligas.filter(([a]) => a === grande).sort((a, b) => Math.abs(a[2] - 30) - Math.abs(b[2] - 30))[0]
  for (const [k, [a, b]] of ligas.entries()) {
    const reto = Math.atan2(b.y - a.y, b.x - a.x)
    const [rumo, volta] = [a.porta(reto), b.porta(reto + Math.PI)]
    const fim = b.meio(volta)
    const entra = [b.beira(volta, b.oca ? 0.95 : 0.9), [fim[0] + q(70 + k) * 3, fim[1] + q(80 + k) * 3]]
    const largura = b.r > 18 ? 3 : 2.5
    const r = a === grande
      ? daCidade(rumo, [grande.beira(rumo, 0.95), ...entra], { largura })
      : gesto(porRuaNaAgua(obra.e, [a.meio(rumo), a.beira(rumo, 0.93), ...entra], { largura, chao: 'cascalho' }))
    if (r.id && ligas[k] === deCasas) gesto(mudarTravessia(obra.e, r.id, 'casas'))
  }
  // A ilha mais longe vai de balsa: toda carta de arquipélago tem uma.
  const daBalsa = [...ligas].sort((a, b) => b[2] - a[2])[0]
  const longe = obra.e.ruas.filter((r) => partesDaRua(obra.e, r).travessias.length && r.travessia !== 'casas').sort((a, b) => maiorTravessia(obra.e, b) - maiorTravessia(obra.e, a))[0]
  if (daBalsa && longe) gesto(mudarTravessia(obra.e, longe.id, 'balsa'))
  gesto(comPonteDeMadeira(obra.e))
}

/** Que parte das casas pedidas vai para cada ilha; a primeira é a murada. */
const PARTES_DAS_ILHAS = [0.5, 0.15, 0.11, 0.08, 0.06, 0.05, 0.03, 0.02]
/** As mesmas proporções para outro número de ilhas; `quantas` ausente é o arquipélago cheio de sempre. */
function partesDasIlhas(quantas) {
  if (!quantas) return PARTES_DAS_ILHAS
  const partes = Array.from({ length: quantas }, (_, k) => PARTES_DAS_ILHAS[k] ?? 0.02 * 0.94 ** (k - PARTES_DAS_ILHAS.length))
  const total = partes.reduce((s, v) => s + v, 0)
  return partes.map((v) => v / total)
}
/** Ilha com menos casas que isto é uma vila em volta de uma rua, não uma cidade com anéis. */
const CASAS_DE_UMA_VILA = 260

/**
 * De 1.000 a 10.000 casas em ilhas. A margem come uma parte de cada ilha, e nas pequenas come mais: por isso se pede um
 * pouco acima do que se quer. A grande tem metade delas, e cada uma das outras é uma cidade menor.
 */
export function* arquipelagoGrande(semente, casas, jeito = null) {
  const q = (k) => sorte(semente, 38, k) - 0.5
  const { beira, muralha = true, distancia = 12 } = jeito || {}
  const partes = partesDasIlhas(jeito?.quantas)
  const planos = partes.map((parte) => {
    const dela = casas * parte * (1.07 + 0.27 * (1000 / casas) ** 0.75)
    const plano = planoDaCidade(Math.max(40, Math.round(dela)))
    // A vila não tem coroas: a ilha dela é medida pelas casas.
    const vila = dela < CASAS_DE_UMA_VILA
    return { plano, vila, r: vila ? 11 + Math.sqrt(dela) * 2.55 : plano.raio * 1.1 + 7 }
  })
  const area = planos.reduce((s, p) => s + p.r * p.r * Math.PI, 0)
  let lado = Math.round(Math.sqrt(area / 0.56))
  let ilhas = []
  while (ilhas.length < planos.length) {
    const grande = fazerIlha(semente, 0, lado * (0.5 + q(1) * 0.08), lado * (0.5 + q(2) * 0.08), planos[0].r, planos[0].r)
    ilhas = espalharIlhas(semente, grande, planos.slice(1).map((p) => p.r), lado, lado, distancia)
    if (ilhas.length < planos.length) lado = Math.round(lado * 1.03)
  }
  let e = { ...arquipelagoVazio(lado, lado, semente), ...(jeito ? { jeito } : null) }
  const gesto = (r) => {
    e = r.estado
    return r
  }
  for (const [k, i] of ilhas.entries()) gesto(porAgua(e, i.contorno(k ? 20 : 36), { jeito: 'contorno', faz: 'terra', beira: beira && beira !== 'mistura' ? beira : k % 3 === 2 ? 'falesia' : 'praia' }))
  const ligas = ligarIlhas(ilhas)
  const afasta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  const rumosDe = (i) => ligas.filter((l) => l.includes(i)).map(([a, b]) => (a === i ? Math.atan2(b.y - a.y, b.x - a.x) : Math.atan2(a.y - b.y, a.x - b.x)))
  const portos = ilhas.map((i) => {
    const chega = rumosDe(i)
    const noMapa = (a) => i.beira(a, 1, 26).every((v) => v > 2 && v < lado - 2)
    const livres = Array.from({ length: 30 }, (_, v) => (v / 30) * VOLTA).filter(noMapa)
    return livres.sort((a, b) => Math.min(...chega.map((c) => afasta(b, c))) - Math.min(...chega.map((c) => afasta(a, c))))[0]
  })
  for (const [k, i] of ilhas.entries()) {
    const abre = Math.min(0.42, (planos[k].vila ? 9 : 26) / i.r)
    if (portos[k] !== undefined) gesto(porCais(e, Array.from({ length: 9 }, (_, v) => i.beira(portos[k] + mistura(-abre, abre, v / 8))), { feitio: 'cais' }))
  }
  for (const [k, [a, b]] of ligas.entries()) {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const pe = (i, para) => (planos[ilhas.indexOf(i)].vila ? [[i.x, i.y], i.beira(para, 0.9)] : [i.beira(para, 0.72), i.beira(para, 0.93)])
    const r = gesto(porRuaNaAgua(e, [...pe(a, rumo), ...pe(b, rumo + Math.PI).reverse()], { largura: 3 }))
    if (r.id && !k) gesto(mudarTravessia(e, r.id, 'casas'))
  }
  gesto(comPonteDeMadeira(e))
  yield { estado: e, parte: 0 }

  const campo = campoDoEstado(e)
  const seco = (x, y, folga) => aguaEm(campo, x, y) < -3.4 - folga
  let feitas = 0
  for (const [k, i] of ilhas.entries()) {
    const { plano, vila } = planos[k]
    if (vila) {
      if (portos[k] !== undefined) gesto(porRuaNaAgua(e, [[i.x, i.y], i.beira(portos[k], 1, -1.5)], { largura: 2.5, chao: 'cascalho' }))
      gesto(porBairro(e, i.contorno(24, 0.97), { semente: semente + 500 + k, paleta: PALETAS_DAS_VILAS[k % PALETAS_DAS_VILAS.length], escolhas: { tamanho: 0.1, aperto: 1 } }))
    } else {
      for (const passo of discoDeBairros(e, { plano, semente: semente + k * 1000, centro: [i.x, i.y], muralha: muralha && k === 0, seco })) {
        e = passo.estado
        yield { estado: e, parte: feitas + passo.parte * partes[k] * 0.99 }
      }
    }
    feitas += partes[k] * 0.99
    if (portos[k] !== undefined) for (const u of vila ? [0.1] : [-15, 1, 16]) gesto(porCais(e, [i.beira(portos[k] + u / i.r, 1, -1), i.beira(portos[k] + u / i.r, 1, vila ? 12 : 23 + q(60 + k * 3 + u) * 8)], { feitio: 'pier' }))
    yield { estado: e, parte: feitas }
  }
  yield { estado: e, parte: 1 }
}
