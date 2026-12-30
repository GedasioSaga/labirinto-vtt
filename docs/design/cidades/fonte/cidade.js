/**
 * CIDADE: a conta do bairro, da rua e da muralha. Pura: sem tela, sem relógio, sem `Math.random`; a mesma
 * entrada dá a mesma cidade no node e na página. Medida em quadrados do mapa. Vira `client/src/regras/cidade/`
 * na próxima fatia (plano: `docs/planos/cidades-plano-2026-12-27.md`, seções 2 a 5).
 *
 * O estado é imutável: todo gesto devolve `{ estado, saiu, nasceu, avisos }` com um estado novo, e o desfazer é
 * a pilha dos antigos. Casa que o gesto não toca continua a MESMA tupla, por isso "o resto não se mexe" se
 * confere com `===`.
 *
 * Casa leve (a tupla que vai para o arquivo): [n, x, y, giro, modelo, pintura, cor, bairro, marcas].
 * `n` nunca é reusado. A frente é o lado +y da casa sem giro (o "sul" do gerador de plantas do programa).
 */
import {
  Blocos, CASA, FORA, LIVRE, MURO, RESERVADO, RUA,
  caixaDosPontos, cantosDoRetangulo, comprimento, cruzamentoDosTrechos, curto, curva, dentroDoContorno,
  distanciaAoTrecho, distanciaDoRetangulo, entre, enxugar, medirLinha, mistura, naMalha, novaMalha,
  pontoMaisPerto, retangulosSeTocam, sorte, varrerContorno, varrerLinha,
} from './contas.js'
import { aguaEm, campoDoEstado, molhaACasa } from './agua.js'
import { faltasDaAgua } from './conferirAgua.js'
import { linhasDaMuralha, partesDaMuralha, tracosDaMuralha } from './muralha.js'
import { casasDasPontes, linhaDaRua, partesDaRua } from './ruas.js'
import { MEDIDAS_DE_HOJE } from './hoje/lotes.js'
import { estiloDe, vesteDaCasa } from './branca/estiloBranco.js'
import { ilhaNoPonto } from './ilhas/terras.js'
import { andarDoContorno, andaresDoEstado, proibeCasa } from './altas/andares.js'
import { faltasDoAlto } from './altas/conferirAlto.js'
import { PALETAS_DO_IMPERIO, VILAS, paletasDoImperio, telhadoDoImperio } from './imperio/estilos.js'
import { faltasDoImperio } from './imperio/conferirImperio.js'
import { obraNoPonto, riscarOImperio } from './imperio/obstaculos.js'
import { PASSEIO_DA_PORTA, cantosComAFachada, cantosDaFachada, lugaresNaRocha, portaDaEscavada } from './altas/escavadas.js'

export { linhaDaRua, partesDaMuralha, tracosDaMuralha }

export const [N, X, Y, GIRO, MODELO, PINTURA, COR, BAIRRO, MARCAS] = [0, 1, 2, 3, 4, 5, 6, 7, 8]
export const ABERTA = 1
/** A casa mora dentro da rocha: de fora só se vê a fachada. */
export const ESCAVADA = 2

/** Frente x fundo de cada modelo, em quadrados inteiros (é o que a planta de cômodos pede), do menor ao maior. */
export const MODELOS = [[4, 5], [4, 6], [5, 5], [5, 6], [5, 8], [6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [10, 8], [12, 8], [14, 8], ...MEDIDAS_DE_HOJE, ...VILAS]
/** Os que vêm depois destes são os armazéns: só nascem na beira do cais, e o sorteio das casas não os conhece. Depois deles, os lotes das cidades de hoje. */
export const CASAS_COMUNS = 12
export const PRIMEIRA_VILA = MODELOS.length - VILAS.length
/** Um armazém a cada tantos quadrados de cais. */
const CAIS_POR_ARMAZEM = 24

/** As cores do bairro: 6 tons por paleta, cada um com a sua telha. Croma contido, da régua do telhado do programa. */
export const PALETAS = [
  { id: 'barro', nome: 'Barro', tons: [['telhas', '#a1654a'], ['telhas', '#8a5a46'], ['telhas', '#b0755a'], ['telhas', '#784635'], ['tabuinhas', '#7f7062'], ['telhas', '#96583f']] },
  { id: 'vinho', nome: 'Vinho', tons: [['telhas', '#85443a'], ['telhas', '#6a3f33'], ['telhas', '#97584a'], ['telhas', '#5f3a36'], ['ardosia', '#6f6963'], ['telhas', '#8f4e3e']] },
  { id: 'ardosia', nome: 'Ardósia', tons: [['ardosia', '#5b6670'], ['ardosia', '#6f7c88'], ['ardosia', '#4d5762'], ['telhas', '#656b72'], ['ardosia', '#625b69'], ['ardosia', '#7f8789']] },
  { id: 'musgo', nome: 'Musgo', tons: [['telhas', '#6b7455'], ['telhas', '#606a50'], ['telhas', '#7d8263'], ['telhas', '#525d47'], ['tabuinhas', '#7b7259'], ['telhas', '#6f7a63']] },
  { id: 'palha', nome: 'Palha', tons: [['palha', '#b39a5e'], ['palha', '#9a8155'], ['palha', '#c3aa72'], ['palha', '#a39478'], ['tabuinhas', '#745649'], ['palha', '#8c7c54']] },
]

/** As da montanha e da caverna: nos outros tipos estas cores não existem. */
export const PALETAS_DO_ALTO = [
  { id: 'serra', nome: 'Serra', tipo: 'montanhosa', tons: [['ardosia', '#56606a'], ['tabuinhas', '#6b5a4b'], ['ardosia', '#667079'], ['tabuinhas', '#7a6653'], ['ardosia', '#4c5660'], ['tabuinhas', '#5d5047']] },
  { id: 'pinho', nome: 'Pinho', tipo: 'montanhosa', tons: [['tabuinhas', '#7d5d43'], ['tabuinhas', '#6a4e3b'], ['tabuinhas', '#8c6c50'], ['ardosia', '#5f666b'], ['tabuinhas', '#5b4638'], ['tabuinhas', '#74604e']] },
  { id: 'laje', nome: 'Laje', tipo: 'subterranea', tons: [['ardosia', '#77716c'], ['ardosia', '#68625f'], ['ardosia', '#867d74'], ['tabuinhas', '#6e5b4b'], ['ardosia', '#5d5a5c'], ['ardosia', '#7d7269']] },
  { id: 'cobre', nome: 'Cobre', tipo: 'subterranea', tons: [['telhas', '#86604b'], ['telhas', '#7a8179'], ['telhas', '#765343'], ['ardosia', '#667370'], ['ardosia', '#6a6562'], ['telhas', '#8c6a52']] },
]
const TODAS_AS_PALETAS = [...PALETAS, ...PALETAS_DO_ALTO, ...PALETAS_DO_IMPERIO]
/** As que o mestre escolhe neste mapa: as do tipo primeiro. */
export const paletasDoEstado = (estado) => (estado.relevo ? [...PALETAS_DO_ALTO.filter((p) => p.tipo === estado.tipo), ...PALETAS] : estado.monumentos ? paletasDoImperio(estado) : PALETAS)

export const ESCOLHAS_PADRAO = { aperto: 0.8, torto: 0.35, tamanho: 0.5, becos: true, patio: true }
export const RUA_PADRAO = { largura: 3, chao: 'paralelepipedo' }
export const MURALHA_PADRAO = { largura: 2, cadaTorre: 20, quina: 25 }

/** Até onde, do traço, pode nascer casa nova: sem este limite nasciam casas a 73 quadrados do gesto. */
export const ALCANCE_DO_GESTO = 14
/** Quanto a ponta de uma rua procura outra para grudar, e a ponta da muralha o começo dela. */
const GRUDA_NA_RUA = 2
const FECHA_A_MURALHA = 4
const FOLGA_DA_RUA = 0.15
export const FOLGA_DO_MURO = 1
const LARGURA_DO_BECO = 1.5
/** A `chave` semeia as casas da rua. A do beco conta daqui para não mudar quando o bairro se refaz; a da principal vem antes. */
const PRIMEIRA_CHAVE_DE_BECO = 10000
/** No máximo 5% das casas podem ficar na segunda fila (as outras 95% dão para a rua). */
const PARTE_DA_SEGUNDA_FILA = 0.045
const RAIO_DO_TORREAO = 1.5
/** O chão livre em volta de ladeira, escadaria e cabeça de ponte: a casa procura a rua a 2 da beira dela. */
const FOLGA_DA_PASSAGEM = 2.4

/** `semente` é a do campo em volta (roças e árvores): a de cada bairro é dele, para o Sorteio novo não trocar o campo. */
export function criarEstado(largura, altura, semente = 1) {
  return { largura, altura, semente, proximo: 1, bairros: [], ruas: [], pracas: [], muralhas: [], casas: [] }
}

// ---------------------------------------------------------------- leitura

export const tamanhoDaCasa = (casa) => MODELOS[casa[MODELO]]
export const estaAberta = (casa) => (casa[MARCAS] & ABERTA) !== 0
export const ehEscavada = (casa) => (casa[MARCAS] & ESCAVADA) !== 0
export const lugarDaCasa = (casa) => ({ n: casa[N], x: casa[X], y: casa[Y], giro: casa[GIRO], modelo: casa[MODELO], bairro: casa[BAIRRO] })
export function cantosDaCasa(casa, folga = 0) {
  const [w, d] = MODELOS[casa[MODELO]]
  return cantosDoRetangulo(casa[X], casa[Y], casa[GIRO], w, d, folga)
}

/**
 * O número da pintura guarda a forma do telhado: águas (0 quatro, 1 duas, 2 meia-tacaniça), cumeeira de través,
 * chaminé e mansarda. A cor fica fora: trocar a paleta não mexe na casa.
 */
export const lerPintura = (p) => ({ aguas: p % 3, atraves: Math.floor(p / 3) % 2 === 1, chamine: Math.floor(p / 6) % 2 === 1, mansarda: Math.floor(p / 12) % 2 === 1 })

function sortearPintura(semente, x, y, [w, d]) {
  const q = (k) => sorte(semente, 31, Math.round(x * 4), Math.round(y * 4), k)
  const quaseQuadrada = Math.abs(w - d) <= 1
  const r = q(0)
  const aguas = r < (quaseQuadrada ? 0.5 : 0.66) ? 1 : r < 0.84 ? 2 : 0
  const aoComprido = d > w
  const atraves = q(1) < (quaseQuadrada ? 0.5 : 0.12) ? !aoComprido : aoComprido
  return aguas + (atraves ? 3 : 0) + (q(2) < 0.4 ? 6 : 0) + (w * d >= 40 && q(3) < 0.35 ? 12 : 0)
}

/** No alto o telhado é de duas águas quase sempre: neve não para em telhado íngreme. */
const telhadoIngreme = (pintura, x, y) => (sorte(32, Math.round(x * 4), Math.round(y * 4)) < 0.86 ? pintura - (pintura % 3) + 1 : pintura)

const bairroDaCasa = (estado, casa) => estado.bairros.find((b) => b.id === casa[BAIRRO])

/** O que o desenho precisa de um telhado: nada aqui diz qual casa é, nem se tem algo dentro. */
export function telhadoDaCasa(estado, casa) {
  const paleta = TODAS_AS_PALETAS.find((p) => p.id === (bairroDaCasa(estado, casa) || {}).paleta) || PALETAS[0]
  const [telha, cor] = paleta.tons[casa[COR]]
  const estilo = estiloDe(estado)
  const [w, d] = tamanhoDaCasa(casa)
  return { cantos: cantosDaCasa(casa).map(([x, y]) => [curto(x), curto(y)]), pintura: casa[PINTURA], telha, cor, ...(estado.monumentos ? telhadoDoImperio(casa[PINTURA], casa[MODELO] >= PRIMEIRA_VILA) : null), ...(estilo ? { veste: vesteDaCasa(estilo, { x: casa[X], y: casa[Y], modelo: casa[MODELO], w, d }) } : null) }
}

/** Do meio à quina da maior casa: a vila do império é maior que as outras. */
const meiaCasa = (estado) => (estado.monumentos ? 11 : 8)
const naRocha = (estado, casa) => Boolean(estado.relevo) && ehEscavada(casa)
/** O contorno que o mestre vê: o da casa escavada vai até a porta, que fica no pé da rocha. */
export const contornoDaCasa = (estado, casa, folga = 0) => (naRocha(estado, casa) ? cantosComAFachada(estado, casa, tamanhoDaCasa(casa), folga) : cantosDaCasa(casa, folga))

export function casaNoPonto(estado, x, y) {
  const aLonge = (c, longe) => Math.abs(c[X] - x) >= longe || Math.abs(c[Y] - y) >= longe
  const noCorpo = () => estado.casas.find((c) => !aLonge(c, meiaCasa(estado)) && dentroDoContorno(cantosDaCasa(c), x, y)) || null
  if (!estado.relevo) return noCorpo()
  // No canto da parede a fachada de uma casa fica por cima do corpo da vizinha: vale a que se vê. Duas fachadas também se
  // cruzam no canto apertado: ali vale a de meio mais perto, que é a dona da porta.
  let melhor = { casa: null, d: Infinity }
  for (const casa of estado.casas) {
    if (aLonge(casa, 13)) continue
    const aVista = [...(naRocha(estado, casa) ? [cantosDaFachada(estado, casa, tamanhoDaCasa(casa))] : []), ...(naRocha(estado, casa) && !estaAberta(casa) ? [] : [cantosDaCasa(casa)])]
    for (const P of aVista) {
      if (!dentroDoContorno(P, x, y)) continue
      const d = comprimento((P[0][0] + P[2][0]) / 2 - x, (P[0][1] + P[2][1]) / 2 - y)
      if (d < melhor.d) melhor = { casa, d }
    }
  }
  return melhor.casa || noCorpo()
}

/** Todo telhado que ocupa lugar no mapa: as casas da cidade e as de cima das pontes. */
export const casasDoChao = (estado) => (estado.agua ? [...estado.casas, ...casasDasPontes(estado)] : estado.casas)
export const TAMANHO_DO_MARCO = { farol: 2.6, ruina: 4.5, naufragio: 3, vigia: 2.2, menagem: 4.2, sineira: 2.6, mina: 2.6, fornalha: 2.8, claraboia: 5, feno: 1.6, moinho: 7, castelo: 18 }
/** O chão que o marco toma; o moinho pode ter outro tamanho. */
export const raioDoMarco = (m) => TAMANHO_DO_MARCO[m.tipo] * (m.tam || 1)

/** O que está debaixo do ponto, do mais alto ao mais baixo: `{ tipo, id }` ou `null`. */
export function noPonto(estado, x, y) {
  const casa = casaNoPonto(estado, x, y)
  if (casa) return { tipo: 'casa', id: casa[N] }
  for (const m of estado.marcos || []) if (comprimento(m.x - x, m.y - y) <= raioDoMarco(m)) return { tipo: 'marco', id: m.id }
  for (const m of estado.muralhas) if (tracosDaMuralha(estado, m).some((l) => pontoMaisPerto(l, x, y).d <= m.largura / 2 + 0.6)) return { tipo: 'muralha', id: m.id }
  const obra = estado.monumentos && obraNoPonto(estado, x, y)
  if (obra) return obra
  let rua = null
  let perto = Infinity
  for (const r of estado.ruas) {
    const d = pontoMaisPerto(linhaDaRua(r), x, y).d - r.largura / 2
    if (d <= 0.3 && d < perto && r.praca === undefined) {
      perto = d
      rua = r
    }
  }
  if (rua) return { tipo: 'rua', id: rua.id }
  if (estado.agua && aguaEm(campoDoEstado(estado), x, y) > 0) return { tipo: 'agua', id: 0 }
  const bairro = estado.bairros.find((b) => dentroDoContorno(b.contorno, x, y))
  // No arquipélago o chão é da ilha; na costa, o bairro vem antes dela.
  const ilha = (estado.tipo === 'arquipelago' || !bairro) && ilhaNoPonto(estado, x, y)
  if (ilha) return { tipo: 'ilha', id: ilha, ...(bairro ? { bairro: bairro.id } : null) }
  return bairro ? { tipo: 'bairro', id: bairro.id } : null
}

// ---------------------------------------------------------------- o terreno de um bairro

function trechosDasRuas(ruas) {
  const segs = new Blocos()
  for (const rua of ruas) {
    const linha = linhaDaRua(rua)
    for (let i = 1; i < linha.length; i += 1) segs.por(caixaDosPontos([linha[i - 1], linha[i]], rua.largura / 2 + 1), { a: linha[i - 1], b: linha[i], r: rua.largura / 2, rua })
  }
  return segs
}

/**
 * A malha do bairro com tudo o que já existe riscado nela, mais os índices da conta exata. `recorte` (opcional) é a
 * caixa do gesto: numa cidade de 10.000 casas, riscar o bairro inteiro por causa de uma rua era quase todo o tempo dela.
 */
function terrenoDoBairro(estado, bairro, casas, recorte = null) {
  const inteira = caixaDosPontos(bairro.contorno, 2)
  const caixa = recorte ? inteira.map((v, i) => (i < 2 ? Math.max(v, recorte[i]) : Math.min(v, recorte[i]))) : inteira
  const M = novaMalha(caixa)
  const risca = (codigo) => (q) => {
    if (M.m[q] !== FORA) M.m[q] = codigo
  }
  varrerContorno(M, bairro.contorno, (q) => { M.m[q] = LIVRE })
  const campo = campoDoEstado(estado)
  // Água e areia ficam fora do bairro: beco e casa as tratam como a beira dele.
  if (campo) for (let q = 0; q < M.m.length; q += 1) if (M.m[q] === LIVRE && molhaACasa(campo, M.x0 + ((q % M.L) + 0.5) / 2, M.y0 + (Math.floor(q / M.L) + 0.5) / 2)) M.m[q] = FORA
  const andares = andaresDoEstado(estado)
  // Cada bairro vale num andar só: o resto do contorno, a beira e o pé da parede são como a beira dele.
  if (andares) for (let q = 0; q < M.m.length; q += 1) if (M.m[q] === LIVRE && proibeCasa(andares, M.x0 + ((q % M.L) + 0.5) / 2, M.y0 + (Math.floor(q / M.L) + 0.5) / 2, bairro.andar)) M.m[q] = FORA
  for (const m of estado.marcos || []) varrerLinha(M, [[m.x, m.y], [m.x, m.y]], raioDoMarco(m) + 0.5, risca(RESERVADO))
  for (const p of estado.pracas) varrerContorno(M, p.p, risca(RESERVADO))
  const ruas = estado.ruas.filter((r) => {
    const c = caixaDosPontos(linhaDaRua(r), r.largura)
    return c[0] < caixa[2] && c[2] > caixa[0] && c[1] < caixa[3] && c[3] > caixa[1]
  })
  for (const r of ruas) varrerLinha(M, linhaDaRua(r), r.largura / 2, risca(RUA))
  if (andares) ruas.forEach(reservarPassagens)
  const muros = new Blocos()
  for (const m of estado.muralhas) {
    for (const linha of tracosDaMuralha(estado, m)) {
      varrerLinha(M, linha, m.largura / 2 + FOLGA_DO_MURO, risca(MURO))
      for (let i = 1; i < linha.length; i += 1) muros.por(caixaDosPontos([linha[i - 1], linha[i]], m.largura / 2 + 2), { a: linha[i - 1], b: linha[i], r: m.largura / 2 })
    }
  }
  const T = { M, campo, andares, bairro, ruas, segs: trechosDasRuas(ruas), muros, casas: new Blocos(16), risca }
  for (const [x, y, giro, w, d] of bairro.vazios) T.casas.por(caixaDosPontos(cantosDoRetangulo(x, y, giro, w, d)), { P: cantosDoRetangulo(x, y, giro, w, d), folga: 0 })
  if (estado.monumentos) riscarOImperio(estado, T, caixa)
  // As da ponte ocupam lugar como as outras, mas não se mexem com o bairro.
  for (const c of casasDasPontes(estado)) if (c[X] > caixa[0] - 8 && c[X] < caixa[2] + 8 && c[Y] > caixa[1] - 8 && c[Y] < caixa[3] + 8) T.casas.por(caixaDosPontos(cantosDaCasa(c)), { P: cantosDaCasa(c), folga: 0.3 })
  // A casa escavada tem a porta no bairro e o corpo fora dele, rocha adentro: aqui se olha mais longe.
  const longe = andares ? 18 : meiaCasa(estado)
  for (const c of casas) {
    if (!(c[X] > caixa[0] - longe && c[X] < caixa[2] + longe && c[Y] > caixa[1] - longe && c[Y] < caixa[3] + longe)) continue
    guardarCasa(T, c)
    if (ehEscavada(c)) guardarPasseio(T, portaDaEscavada(estado, c, tamanhoDaCasa(c)))
  }
  return T

  /** Nem na ladeira, nem na boca da ponte há porta de casa: a frente dela ficaria no ar. */
  function reservarPassagens(r) {
    const { lances, pontes } = partesDaRua(estado, r)
    const reservar = (q) => { if (M.m[q] === LIVRE) M.m[q] = RESERVADO }
    for (const l of lances) varrerLinha(M, l.linha, l.largura / 2 + FOLGA_DA_PASSAGEM, reservar)
    for (const p of pontes) for (const ponta of [p.linha[0], p.linha[p.linha.length - 1]]) varrerLinha(M, [ponta, ponta], p.largura / 2 + FOLGA_DA_PASSAGEM, reservar)
  }
}

/** Da porta da casa escavada até a rua o chão fica livre. */
function guardarPasseio(T, porta) {
  let rua = null
  for (const s of T.segs.perto([porta.x - 5, porta.y - 5, porta.x + 5, porta.y + 5])) {
    const p = pontoMaisPerto([s.a, s.b], porta.x, porta.y)
    if (!rua || p.d < rua.d) rua = p
  }
  if (rua) varrerLinha(T.M, [[porta.x, porta.y], [rua.x, rua.y]], 0.9, (q) => { if (T.M.m[q] === LIVRE) T.M.m[q] = RESERVADO })
}

function guardarCasa(T, casa) {
  const P = cantosDaCasa(casa)
  T.casas.por(caixaDosPontos(P), { P, casa, folga: 0.05 })
  varrerContorno(T.M, P, T.risca(CASA))
}

/** O lote serve? Primeiro a malha (barato, recusa quase tudo), depois a conta exata. */
function cabe(T, x, y, giro, w, d, folgaDaRua = FOLGA_DA_RUA) {
  const P = cantosDoRetangulo(x, y, giro, w, d)
  for (let e = 0; e < 4; e += 1) {
    const p = P[e]
    const q = P[(e + 1) % 4]
    for (let k = 0; k < 6; k += 1) {
      const px = mistura(p[0], q[0], k / 6)
      const py = mistura(p[1], q[1], k / 6)
      if (naMalha(T.M, mistura(px, x, 0.12), mistura(py, y, 0.12)) !== LIVRE) return false
    }
  }
  for (const [px, py] of P) if (!dentroDoContorno(T.bairro.contorno, px, py)) return false
  if (T.campo) for (let e = 0; e < 4; e += 1) for (let k = 0; k < 1; k += 0.25) if (aguaEm(T.campo, mistura(P[e][0], P[(e + 1) % 4][0], k), mistura(P[e][1], P[(e + 1) % 4][1], k)) > -0.6) return false
  if (T.andares) {
    for (let e = 0; e < 4; e += 1) {
      const n = Math.ceil((e % 2 ? d : w) / 0.25)
      for (let k = 0; k < n; k += 1) if (proibeCasa(T.andares, mistura(P[e][0], P[(e + 1) % 4][0], k / n), mistura(P[e][1], P[(e + 1) % 4][1], k / n), T.bairro.andar)) return false
    }
  }
  const caixa = caixaDosPontos(P, 0.2)
  for (const o of T.casas.perto(caixa)) if (retangulosSeTocam(P, o.P, o.folga)) return false
  for (const s of T.segs.perto(caixa)) if (distanciaDoRetangulo(P, s.a, s.b) < s.r + folgaDaRua) return false
  for (const s of T.muros.perto(caixa)) if (distanciaDoRetangulo(P, s.a, s.b) < s.r + FOLGA_DO_MURO) return false
  return true
}

// ---------------------------------------------------------------- becos

/** Distância (em quadrados) até a rua mais perto e até a beira do bairro, em malha de 1 quadrado. */
function campoDosBecos(M) {
  const L = M.L >> 1
  const A = M.A >> 1
  const rua = new Float32Array(L * A).fill(99)
  const beira = new Float32Array(L * A).fill(99)
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const c = M.m[j * 2 * M.L + i * 2]
      if (c === RUA) rua[j * L + i] = 0
      if (c === FORA) beira[j * L + i] = 0
    }
  }
  for (const d of [rua, beira]) {
    const passa = (q, viz, custo) => { if (d[viz] + custo < d[q]) d[q] = d[viz] + custo }
    for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.414); passa(q, q - L + 1, 1.414) }
    for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.414); passa(q, q + L - 1, 1.414) }
  }
  return { L, A, rua, beira }
}

function andarAteBater(M, x, y, dx, dy, limite) {
  let t = 0
  let v = LIVRE
  while (t < limite && v === LIVRE) {
    t += 0.5
    v = naMalha(M, x + dx * t, y + dy * t)
  }
  return { t, v, x: x + dx * t, y: y + dy * t }
}

/**
 * Os becos: enquanto houver um miolo fundo demais, um beco passa pelo ponto mais fundo dele, na direção que liga
 * duas ruas pelo caminho mais curto. Bairro sem rua nenhuma por dentro ganha antes uma rua, na corda mais longa;
 * ela já nasce `fixa`: é rua como as que o mestre puxa, e só os becos se refazem com o bairro.
 */
function tracarBecos(estado, bairro, casas, proximo) {
  const T = terrenoDoBairro(estado, bairro, casas)
  const { M } = T
  const novas = []
  if (!bairro.escolhas.becos) return novas
  const porRuaNova = (p, jeito) => {
    const rua = { id: proximo + novas.length, p: p.map(([x, y]) => [curto(x), curto(y)]), bairro: bairro.id, ...jeito }
    novas.push(rua)
    varrerLinha(M, linhaDaRua(rua), rua.largura / 2, T.risca(RUA))
    return rua
  }
  const usadas = new Set(T.ruas.filter((r) => r.bairro === bairro.id).map((r) => r.chave))
  let chave = PRIMEIRA_CHAVE_DE_BECO - 1
  const porBeco = (p) => {
    chave += 1
    while (usadas.has(chave)) chave += 1
    return porRuaNova(p, { largura: LARGURA_DO_BECO, chao: 'terra-batida', beco: true, chave })
  }
  if (!M.m.includes(RUA)) porRuaNova(cordaMaisLonga(bairro, M), { ...RUA_PADRAO, fixa: true, chave })
  const C = campoDosBecos(M)
  const limite = mistura(14, 8, bairro.escolhas.aperto)
  for (let volta = 0; volta < 220; volta += 1) {
    let pior = limite
    let q = -1
    for (let j = 1; j < C.A - 1; j += 1) {
      for (let i = 1; i < C.L - 1; i += 1) {
        const k = j * C.L + i
        // Perto da beira o fundo conta menos: a última fila dá as costas para o campo, não precisa de beco.
        const e = Math.min(C.rua[k], C.beira[k] + 3)
        if (e > pior && M.m[j * 2 * M.L + i * 2] === LIVRE) {
          pior = e
          q = k
        }
      }
    }
    if (q < 0) break
    const x = M.x0 + (q % C.L) + 0.25
    const y = M.y0 + Math.floor(q / C.L) + 0.25
    let melhor = null
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * Math.PI
      const p = [1, -1].map((s) => andarAteBater(M, x, y, Math.cos(a) * s, Math.sin(a) * s, 70))
      const nota = p[0].t + p[1].t + (p[0].v !== RUA) * 25 + (p[1].v !== RUA) * 25 + Math.abs(p[0].t - p[1].t) * 0.3
      if (!melhor || nota < melhor.nota) melhor = { nota, p }
    }
    // Quem morre na beira para antes dela: a ponta redonda do beco entrava na casa do bairro vizinho.
    const [A, B] = melhor.p.map((p) => (p.v === RUA ? p : recuar(p, x, y, LARGURA_DO_BECO)))
    const total = A.t + B.t
    // O meio sai um pouco da reta: beco de régua denuncia o computador.
    const torce = (sorte(bairro.semente, 41, volta) - 0.5) * Math.min(3, total * 0.12)
    const meio = [x - ((B.y - A.y) / total) * torce, y + ((B.x - A.x) / total) * torce]
    const pontos = [[A.x, A.y], meio, [B.x, B.y]]
    if (total < 8 || pisaEmCasa(pontos)) {
      C.rua[q] = 0
      continue
    }
    const linha = linhaDaRua(porBeco(pontos))
    const caixa = caixaDosPontos(linha, 40)
    for (let j = Math.max(0, Math.floor(caixa[1] - M.y0)); j < Math.min(C.A, caixa[3] - M.y0); j += 1) {
      for (let i = Math.max(0, Math.floor(caixa[0] - M.x0)); i < Math.min(C.L, caixa[2] - M.x0); i += 1) {
        const k = j * C.L + i
        if (C.rua[k] === 0) continue
        const px = M.x0 + i + 0.25
        const py = M.y0 + j + 0.25
        const d = Math.min(distanciaAoTrecho(px, py, A.x, A.y, meio[0], meio[1]), distanciaAoTrecho(px, py, meio[0], meio[1], B.x, B.y)) - LARGURA_DO_BECO / 2
        if (d < C.rua[k]) C.rua[k] = Math.max(0, d)
      }
    }
  }
  return novas

  /** De viés, o beco passa rente à casa do bairro vizinho mesmo com o meio dele em chão livre. */
  function pisaEmCasa(p) {
    const linha = linhaDaRua({ p })
    const perto = T.casas.perto(caixaDosPontos(linha, LARGURA_DO_BECO))
    return linha.some((b, i) => i > 0 && perto.some(({ P }) => distanciaDoRetangulo(P, linha[i - 1], b) < LARGURA_DO_BECO / 2 + 0.05))
  }
}

/** A ponta `p`, `d` quadrados mais perto de (x, y). */
function recuar(p, x, y, d) {
  const t = Math.max(0, p.t - d)
  const f = p.t ? t / p.t : 0
  return { ...p, x: x + (p.x - x) * f, y: y + (p.y - y) * f, t }
}

function cordaMaisLonga(bairro, M) {
  const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
  let cx = 0
  let cy = 0
  for (const [x, y] of bairro.contorno) {
    cx += x / bairro.contorno.length
    cy += y / bairro.contorno.length
  }
  if (naMalha(M, cx, cy) !== LIVRE) [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
  let melhor = null
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * Math.PI
    const p = [1, -1].map((s) => andarAteBater(M, cx, cy, Math.cos(a) * s, Math.sin(a) * s, 500))
    if (!melhor || p[0].t + p[1].t > melhor.t) melhor = { t: p[0].t + p[1].t, p, a }
  }
  const [A, B] = melhor.p
  const torce = (sorte(bairro.semente, 43) - 0.5) * melhor.t * 0.14
  return [[A.x, A.y], [cx - Math.sin(melhor.a) * torce, cy + Math.cos(melhor.a) * torce], [B.x, B.y]]
}

// ---------------------------------------------------------------- as casas, pela beira da rua

/**
 * Anda pelos dois lados de cada rua pondo casa por casa: sorteia um modelo, alinha pela corda da frente, entorta
 * um pouco; não coube, tenta um menor; nenhum coube, anda meio quadrado. A frente fica na rua por construção.
 * `zona` (opcional) só deixa nascer casa na parte mexida pelo gesto; `armazem` põe só os da beira do cais, deste modelo
 * para baixo.
 */
function encher(estado, bairro, zona = null, armazem = 0) {
  const { aperto, torto, tamanho, becos } = bairro.escolhas
  const { semente } = bairro
  // A segunda fila sorteia pela malha do bairro inteiro: sem becos, nada de recorte.
  const T = terrenoDoBairro(estado, bairro, estado.casas, zona && becos ? zona.caixa : null)
  const vao = mistura(2.6, 0.1, Math.sqrt(aperto))
  const portaNaRua = estado.monumentos || estado.jeito?.formato
  const novas = []
  let n = estado.proximo
  const por = (x, y, giro, modelo, marcas = 0) => {
    const pintura = sortearPintura(semente, x, y, MODELOS[modelo])
    const casa = [n, x, y, giro, modelo, estado.relevo ? telhadoIngreme(pintura, x, y) : pintura, -1, bairro.id, marcas]
    n += 1
    novas.push(casa)
    guardarCasa(T, casa)
  }
  // A praça escolhe primeiro (é o que se vê de longe), depois as ruas largas e por fim os becos.
  const vez = (r) => (r.praca === undefined ? r.largura : 99)
  const ruas = T.ruas.filter((r) => r.feitio !== 'pier' && r.feitio !== 'quebramar').sort((a, b) => vez(b) - vez(a) || a.chave - b.chave)
  if (armazem) {
    for (const rua of ruas) if (rua.feitio === 'cais') (estado.jeito?.armazens === undefined ? porArmazens : porOsPedidos)(rua)
    return { casas: pintarSemRepetir(estado, bairro, novas), proximo: n }
  }
  // A fachada na rocha escolhe antes: a casa do chão tem a rua toda, ela só tem o pé da parede.
  if (T.andares && T.andares.feitio === 'caverna') {
    for (const l of lugaresNaRocha(estado, T, bairro, zona)) {
      por(l.x, l.y, l.giro, l.modelo, ESCAVADA)
      guardarPasseio(T, l.porta)
    }
  }
  for (const rua of ruas) for (const lado of [1, -1]) andarPelaRua(rua, lado, CASAS_COMUNS - 1)
  // O repasse põe casa pequena nas falhas que as grandes deixaram: sem ele a fila fica banguela.
  if (aperto >= 0.5) for (const rua of ruas) for (const lado of [1, -1]) andarPelaRua(rua, lado, 3)
  if (!becos) segundaFila()
  return { casas: pintarSemRepetir(estado, bairro, novas), proximo: n }

  function porArmazens(rua) {
    const medida = medirLinha(linhaDaRua(rua))
    const passos = Math.floor((medida.total - MODELOS[CASAS_COMUNS][0]) * 2) + 1
    const jaTem = estado.casas.filter((c) => c[BAIRRO] === bairro.id && c[MODELO] >= CASAS_COMUNS).length
    const quantos = Math.max(medida.total < 24 ? 1 : 2, Math.round(medida.total / CAIS_POR_ARMAZEM)) - jaTem
    for (let k = 0; k < quantos; k += 1) {
      const q = (v) => sorte(semente, rua.chave, 7000 + k, v)
      // O primeiro perto de uma ponta do cais, o segundo perto da outra: do meio, um tomava o lugar dos dois.
      const comeco = k < 2 ? 0 : Math.floor(q(3) * passos)
      const cabeEm = (g) => {
        const s = (k === 1 ? passos - 1 - g : (comeco + g) % passos) / 2
        return [1, -1].some((lado) => tentarLote(medida, rua.largura / 2, lado, s, medida.em(s), Math.min(armazem, CASAS_COMUNS + Math.floor(q(0) * 2)), q, CASAS_COMUNS))
      }
      for (let g = 0; g < passos && !cabeEm(g); g += 1);
    }
  }

  /** Tantos quantos ele pediu, contando os de todos os bairros: lado a lado, a partir do meio do cais. */
  function porOsPedidos(rua) {
    const faltam = estado.jeito.armazens - [...estado.casas, ...novas].filter((c) => c[MODELO] >= CASAS_COMUNS).length
    const medida = medirLinha(linhaDaRua(rua))
    const antes = novas.length
    for (let s = 0; faltam > 0 && s < medida.total - 3;) {
      const q = (v) => sorte(semente, rua.chave, 7000 + Math.round(s * 2), v)
      const passo = [1, -1].reduce((posto, lado) => posto || tentarLote(medida, rua.largura / 2, lado, s, medida.em(s), CASAS_COMUNS, q, CASAS_COMUNS), 0)
      s += passo ? passo + 0.3 : 0.5
    }
    const [x, y] = medida.em(medida.total / 2)
    novas.push(...novas.splice(antes).sort((a, b) => comprimento(a[X] - x, a[Y] - y) - comprimento(b[X] - x, b[Y] - y)).slice(0, Math.max(0, faltam)))
  }

  function andarPelaRua(rua, lado, teto) {
    const medida = medirLinha(linhaDaRua(rua))
    const meia = rua.largura / 2
    let s = 0
    while (s < medida.total - 3) {
      const g = Math.round(s * 2)
      const q = (k) => sorte(semente, rua.chave, lado, g, k)
      const A = medida.em(s)
      const B = medida.em(s + 2)
      const a = Math.atan2(B[1] - A[1], B[0] - A[0])
      const [fx, fy] = [(A[0] + B[0]) / 2 - Math.sin(a) * lado * (meia + 2), (A[1] + B[1]) / 2 + Math.cos(a) * lado * (meia + 2)]
      if (naMalha(T.M, fx, fy) !== LIVRE || (zona && !zona.perto(fx, fy))) {
        // O trecho longe da caixa do bairro (ou da zona) é pulado, no mesmo passo de meio quadrado: somar de uma vez mudaria a última casa decimal.
        const longe = Math.max(T.M.x0 - fx, fx - T.M.x0 - T.M.L / 2, T.M.y0 - fy, fy - T.M.y0 - T.M.A / 2, zona ? zona.longe(fx, fy) : 0) - 2 * (meia + 2)
        s += 0.5
        for (let k = 1; k < longe * 2; k += 1) s += 0.5
        continue
      }
      // Em volta da praça as casas são as maiores do bairro: a praça se lê de longe.
      const puxa = rua.praca === undefined ? 1.7 - 1.35 * tamanho : 0.35
      const maior = Math.min(teto, Math.floor(q(0) ** puxa * CASAS_COMUNS))
      // Os nobres moram em vilas, e só na rua: o que sobra entre elas é casa comum.
      const vila = bairro.classe === 'nobres' && !rua.beco && teto > 3 && q(5) < 0.75 ? tentarLote(medida, meia, lado, s, A, PRIMEIRA_VILA + Math.floor(q(6) * VILAS.length), q, PRIMEIRA_VILA) : 0
      const passo = vila || tentarLote(medida, meia, lado, s, A, maior, q)
      s += passo ? passo + vao * (0.4 + q(2) * 1.2) : 0.5
    }
  }

  function tentarLote(medida, meia, lado, s, A, maior, q, menor = 0) {
    const entorta = ((q(1) - 0.5) * 2 * torto * 6 * Math.PI) / 180
    for (let m = maior; m >= menor; m -= 1) {
      const [w, d] = MODELOS[m]
      if (s + w > medida.total) continue
      const Z = medida.em(s + w)
      const a = Math.atan2(Z[1] - A[1], Z[0] - A[0])
      const giro = Math.round((a + (lado > 0 ? Math.PI : 0) + entorta) * 1000) / 1000
      // O armazém comprido na quina do cais precisa recuar mais.
      for (const recuo of m < CASAS_COMUNS || m >= PRIMEIRA_VILA ? [0.2, 0.55, 0.9] : [0.2, 0.55, 0.9, 1.5]) {
        const f = meia + recuo + d / 2
        const x = curto((A[0] + Z[0]) / 2 - Math.sin(a) * lado * f)
        const y = curto((A[1] + Z[1]) / 2 + Math.cos(a) * lado * f)
        if (zona && !zona.aceita(x, y)) continue
        // Num beco que dobra a casa larga corta a quina, e a porta fica longe dele: ali ela não serve.
        if (cabe(T, x, y, giro, w, d) && (!portaNaRua || distanciaNosTrechos([x - (Math.sin(giro) * d) / 2, y + (Math.cos(giro) * d) / 2], T.segs) <= 1)) {
          por(x, y, giro, m)
          return w
        }
      }
    }
    return 0
  }

  /** Sem becos, o miolo fundo recebe umas poucas casas de fundo, cada uma com a sua passagem de 1,5 até a rua. */
  function segundaFila() {
    const teto = Math.floor((estado.casas.filter((c) => c[BAIRRO] === bairro.id).length + novas.length) * PARTE_DA_SEGUNDA_FILA)
    const { M } = T
    const candidatos = []
    for (let j = 6; j < M.A - 6; j += 5) for (let i = 6; i < M.L - 6; i += 5) if (M.m[j * M.L + i] === LIVRE) candidatos.push([M.x0 + i / 2, M.y0 + j / 2, sorte(semente, 51, i + Math.round(M.x0) * 2, j + Math.round(M.y0) * 2)])
    candidatos.sort((a, b) => a[2] - b[2])
    let postas = 0
    for (const [x, y] of candidatos) {
      if (postas >= teto) return
      if (zona && !zona.aceita(x, y)) continue
      for (let k = 0; k < 12; k += 1) {
        const a = (k / 12) * Math.PI * 2
        const co = Math.cos(a)
        const si = Math.sin(a)
        const passagens = [-0.75, 0.75].map((v) => andarAteBater(M, x - si * v, y + co * v, co, si, 18))
        if (passagens.some((p) => p.v !== RUA)) continue
        const m = 2 + Math.floor(sorte(semente, 53, Math.round(x), Math.round(y)) * 4)
        const giro = Math.round((a - Math.PI / 2) * 1000) / 1000
        if (!cabe(T, x, y, giro, ...MODELOS[m], 1)) continue
        por(curto(x), curto(y), giro, m)
        varrerLinha(M, [[x, y], [passagens[0].x, passagens[0].y]], 1, T.risca(RESERVADO))
        postas += 1
        break
      }
    }
  }
}

/**
 * Os armazéns do bairro que toca um cais. Escolhem o lote antes dos becos e das casas: pedem 12 quadrados de frente, e
 * num cais já cheio de casinhas não cabia nenhum.
 */
function comArmazens(estado, bairro, zona = null) {
  const caixa = caixaDosPontos(bairro.contorno)
  if (!estado.ruas.some((r) => r.feitio === 'cais' && caixasSeTocam(caixaDosPontos(r.p, r.largura), caixa))) return { estado, armazens: [] }
  let { casas: armazens, proximo } = encher(estado, bairro, zona, CASAS_COMUNS + 1)
  // Um comprido que tomou o cais sozinho cede a vez a dois dos menores.
  if (armazens.length === 1) ({ casas: armazens, proximo } = encher(estado, bairro, zona, CASAS_COMUNS))
  return { estado: { ...estado, casas: [...estado.casas, ...armazens], proximo }, armazens }
}

/** A cor vem de um sorteio só dela; vizinha a até 2 quadrados com o mesmo modelo nunca leva a mesma cor. */
function pintarSemRepetir(estado, bairro, novas) {
  const perto = new Blocos(16)
  const guardar = (casa, P) => perto.por(caixaDosPontos(P, 1), { casa, P })
  const volta = caixaDosPontos(novas.map((c) => [c[X], c[Y]]), 20)
  for (const c of estado.casas) if (c[X] > volta[0] && c[X] < volta[2] && c[Y] > volta[1] && c[Y] < volta[3]) guardar(c, cantosDaCasa(c))
  return novas.map((casa) => {
    const P = cantosDaCasa(casa)
    const usadas = new Set()
    for (const o of perto.perto(caixaDosPontos(P, 1))) if (o.casa[MODELO] === casa[MODELO] && retangulosSeTocam(P, o.P, 2)) usadas.add(o.casa[COR])
    const tons = PALETAS[0].tons.length
    let cor = Math.floor(sorte(bairro.semente, 77, Math.round(casa[X] * 4), Math.round(casa[Y] * 4)) * tons)
    for (let t = 0; t < tons && usadas.has(cor); t += 1) cor = (cor + 1) % tons
    const pronta = [...casa]
    pronta[COR] = cor
    guardar(pronta, P)
    return pronta
  })
}

// ---------------------------------------------------------------- gestos

export const semMudar = (estado, ...avisos) => ({ estado, saiu: [], nasceu: [], avisos })
const caixasSeTocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const trocar = (lista, id, novo) => lista.map((v) => (v.id === id ? novo : v))
/** O que muda de verdade: a alça que foi e voltou manda o valor que já estava lá, e isso não é um gesto. */
const oQueMuda = (antes, muda) => Object.keys(muda).filter((k) => antes[k] !== muda[k])

/** A parte mexida: os lotes que saíram e a faixa em volta do traço. */
export function zonaDoGesto(lotes, linha, alcance = ALCANCE_DO_GESTO) {
  const caixa = linha ? caixaDosPontos(linha, alcance) : null
  const contornos = lotes.map((c) => ({ P: cantosDaCasa(c, 1), x: c[X], y: c[Y] }))
  const quarteiroes = new Map()
  const noTraco = (x, y, limite) => {
    if (!caixa || x < caixa[0] - 8 || y < caixa[1] - 8 || x > caixa[2] + 8 || y > caixa[3] + 8) return false
    // Quarteirões de 4 x 4 inteiros dentro ou fora do limite: a conta exata fica só para a beira dele.
    const chave = `${limite}|${Math.floor(x / 4)}|${Math.floor(y / 4)}`
    let v = quarteiroes.get(chave)
    if (v === undefined) {
      const { d } = pontoMaisPerto(linha, Math.floor(x / 4) * 4 + 2, Math.floor(y / 4) * 4 + 2)
      quarteiroes.set(chave, (v = d > limite + 2.9 ? false : d < limite - 2.9 ? true : null))
    }
    return v === null ? pontoMaisPerto(linha, x, y).d <= limite : v
  }
  const caixas = contornos.map((c) => [c.x - 9, c.y - 9, c.x + 9, c.y + 9])
  if (caixa) caixas.push([caixa[0] - 12, caixa[1] - 12, caixa[2] + 12, caixa[3] + 12])
  const junta = caixas.reduce((m, b) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity])
  return {
    /** A caixa do gesto com a folga de uma casa das grandes. */
    caixa: junta.map((v, i) => v + (i < 2 ? -16 : 16)),
    /** Quanto falta, no mínimo, para chegar perto da zona. */
    longe: (x, y) => caixas.reduce((m, b) => Math.min(m, Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3])), Infinity),
    tocaACaixa: (B) => contornos.some((c) => c.x > B[0] - 9 && c.x < B[2] + 9 && c.y > B[1] - 9 && c.y < B[3] + 9)
      || (linha !== null && linha.some((p, i) => i > 0 && caixasSeTocam(caixaDosPontos([linha[i - 1], p], alcance + 4), B))),
    aceita: (x, y) => noTraco(x, y, alcance) || contornos.some((c) => dentroDoContorno(c.P, x, y)),
    perto: (x, y) => noTraco(x, y, alcance + 4) || contornos.some((c) => comprimento(c.x - x, c.y - y) < 9),
  }
}

/** Refaz só a zona: as casas que ficam são obstáculo, e casa nova só nasce lá dentro. */
export function encherZona(estado, zona, caixa) {
  let e = estado
  const nasceu = []
  for (const b of estado.bairros) {
    const doBairro = caixaDosPontos(b.contorno)
    if (!caixasSeTocam(doBairro, caixa) || !zona.tocaACaixa(doBairro)) continue
    const comeco = comArmazens(e, b, zona)
    const r = encher(comeco.estado, b, zona)
    nasceu.push(...[...comeco.armazens, ...r.casas].map((c) => c[N]))
    e = { ...comeco.estado, casas: [...comeco.estado.casas, ...r.casas], proximo: r.proximo }
  }
  return { estado: e, nasceu }
}

export function abrirEspaco(estado, linha, margem) {
  const caixa = caixaDosPontos(linha, margem + meiaCasa(estado))
  const saiu = []
  const presas = []
  const casas = estado.casas.filter((c) => {
    if (c[X] < caixa[0] || c[X] > caixa[2] || c[Y] < caixa[1] || c[Y] > caixa[3]) return true
    const P = cantosDaCasa(c)
    let toca = false
    for (let i = 1; i < linha.length && !toca; i += 1) toca = distanciaDoRetangulo(P, linha[i - 1], linha[i]) < margem
    if (!toca) return true
    if (estaAberta(c)) {
      presas.push(c)
      return true
    }
    saiu.push(c)
    return false
  })
  return { casas, saiu, presas }
}

/** As casas que um traço ainda não solto tiraria do lugar (a página as desbota enquanto o mestre puxa). */
export const casasNoCaminho = (estado, linha, largura, muralha = false) => abrirEspaco(estado, linha, largura / 2 + (muralha ? FOLGA_DO_MURO : FOLGA_DA_RUA)).saiu

export const avisoDasPresas = (oQue, presas) =>
  presas.length ? [`${oQue} passa por cima de ${presas.length === 1 ? 'uma casa aberta, que ficou' : `${presas.length} casas abertas, que ficaram`} no lugar. Feche o telhado para ela abrir espaço.`] : []

/** Bairro que terminou sem casa nova: só conta a rua que passa por dentro dele, não a que existe noutro canto do mapa. */
function avisoSemCasa(estado, bairro) {
  return terrenoDoBairro(estado, bairro, []).M.m.includes(RUA)
    ? 'Nenhuma casa coube neste bairro: falta lugar livre na beira da rua.'
    : 'Este bairro não tem rua. Puxe uma rua por dentro dele ou ligue Becos.'
}

/** Refaz o bairro inteiro com a semente dele. Casa aberta e rua `fixa` ficam; lote apagado continua vazio. */
function refazer(estado, bairro) {
  const ficam = estado.casas.filter((c) => c[BAIRRO] !== bairro.id || estaAberta(c))
  const { estado: base, armazens } = comArmazens({ ...estado, bairros: trocar(estado.bairros, bairro.id, bairro), ruas: estado.ruas.filter((r) => r.bairro !== bairro.id || r.fixa), casas: ficam }, bairro)
  const becos = tracarBecos(base, bairro, base.casas, base.proximo)
  const comBecos = { ...base, ruas: [...base.ruas, ...becos], proximo: base.proximo + becos.length }
  const r = encher(comBecos, bairro)
  const novas = [...armazens, ...r.casas]
  const avisos = novas.length ? [] : [avisoSemCasa(comBecos, bairro)]
  const fica = new Set(ficam)
  return { estado: { ...comBecos, casas: [...ficam, ...novas], proximo: r.proximo }, saiu: estado.casas.filter((c) => !fica.has(c)).map((c) => c[N]), nasceu: novas.map((c) => c[N]), avisos }
}

/** Contorna um bairro: as casas nascem de frente para as ruas que já passam por ele e para os becos novos. */
export function porBairro(estado, contorno, { semente = 1, escolhas = {}, paleta = 'barro', classe } = {}) {
  const p = enxugar(contorno, 0.6).map(([x, y]) => [curto(entre(x, 0, estado.largura)), curto(entre(y, 0, estado.altura))])
  const [x0, y0, x1, y1] = p.length > 2 ? caixaDosPontos(p) : [0, 0, 0, 0]
  if (x1 - x0 < 8 || y1 - y0 < 8) return semMudar(estado, 'O bairro ficou pequeno demais: precisa de pelo menos 8 x 8 quadrados.')
  const bairro = { id: estado.proximo, contorno: p, semente, escolhas: { ...ESCOLHAS_PADRAO, ...escolhas }, paleta, vazios: [], ...(estado.relevo ? { andar: andarDoContorno(andaresDoEstado(estado), p) } : null), ...(classe ? { classe } : null) }
  const r = refazer({ ...estado, bairros: [...estado.bairros, bairro], proximo: estado.proximo + 1 }, bairro)
  return { ...r, id: bairro.id }
}

/** Praça: o miolo calçado e uma rua em volta dele, que é por onde as casas dela dão a frente. */
export function porPraca(estado, contorno, { largura = 2.5 } = {}) {
  const p = contorno.map(([x, y]) => [curto(x), curto(y)])
  const id = estado.proximo
  const volta = { id: id + 1, chave: id + 1, p: [...p, p[0]], reta: true, largura, chao: 'lajotas', praca: id }
  return { estado: { ...estado, pracas: [...estado.pracas, { id, p }], ruas: [...estado.ruas, volta], proximo: id + 2 }, saiu: [], nasceu: [], avisos: [], id }
}

/** A ponta que chega perto de outra rua gruda no meio dela: o cruzamento emenda sozinho. */
export function grudar(estado, [x, y], ignorar) {
  let melhor = null
  for (const r of estado.ruas) {
    if (r.beco || r.id === ignorar || r.feitio === 'quebramar') continue
    const p = pontoMaisPerto(linhaDaRua(r), x, y)
    if (p.d <= r.largura / 2 + GRUDA_NA_RUA && (!melhor || p.d < melhor.d)) melhor = p
  }
  return melhor ? [curto(melhor.x), curto(melhor.y)] : [curto(x), curto(y)]
}

/** Puxa uma rua: as casas do caminho saem, a beira dela se enche, e nenhuma outra casa se mexe. */
export function porRua(estado, traco, { largura = RUA_PADRAO.largura, chao = RUA_PADRAO.chao } = {}) {
  const enxuto = enxugar(traco, 0.6)
  if (enxuto.length < 2 || medirLinha(enxuto).total < 4) return semMudar(estado, 'A rua ficou curta demais: puxe pelo menos 4 quadrados.')
  const p = enxuto.map((v) => [curto(v[0]), curto(v[1])])
  p[0] = grudar(estado, p[0])
  p[p.length - 1] = grudar(estado, p[p.length - 1])
  const rua = { id: estado.proximo, chave: estado.proximo, p, largura, chao }
  return { ...comARua(estado, rua, [...estado.ruas, rua], estado.proximo + 1), id: rua.id }
}

export function comARua(estado, rua, ruas, proximo) {
  const linha = linhaDaRua(rua)
  const { casas, saiu, presas } = abrirEspaco(estado, linha, rua.largura / 2 + FOLGA_DA_RUA)
  const base = { ...estado, ruas, casas, proximo }
  const r = encherZona(base, zonaDoGesto(saiu, linha), caixaDosPontos(linha, ALCANCE_DO_GESTO + 6))
  return { estado: r.estado, saiu: saiu.map((c) => c[N]), nasceu: r.nasceu, avisos: avisoDasPresas('A rua', presas) }
}

/** Muda a largura ou o chão de uma rua que já existe. Só a largura mexe em casa. */
export function mudarRua(estado, id, muda) {
  const antes = estado.ruas.find((r) => r.id === id)
  if (!antes || !oQueMuda(antes, muda).length) return semMudar(estado)
  const rua = { ...antes, ...muda }
  // Beco que o mestre mudou à mão não se refaz mais com o bairro: perderia o que ele escolheu.
  if (rua.beco) rua.fixa = true
  const ruas = trocar(estado.ruas, id, rua)
  if (rua.largura === antes.largura) return { ...semMudar(estado), estado: { ...estado, ruas } }
  return comARua(estado, rua, ruas, estado.proximo)
}

/** Puxa a muralha: retas entre quinas; a ponta perto do começo fecha a volta. */
export function porMuralha(estado, traco, { largura = MURALHA_PADRAO.largura, cadaTorre = MURALHA_PADRAO.cadaTorre, quina = MURALHA_PADRAO.quina, naAgua } = {}) {
  let p = enxugar(traco, 1.5).map(([x, y]) => [curto(x), curto(y)])
  const total = p.length > 1 ? medirLinha(p).total : 0
  if (total < 6) return semMudar(estado, 'A muralha ficou curta demais: puxe pelo menos 6 quadrados.')
  const fechada = p.length > 3 && comprimento(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) <= FECHA_A_MURALHA
  if (fechada) p = p.slice(0, -1)
  const m = { id: estado.proximo, p, fechada, largura, cadaTorre, quina, ...(naAgua ? { naAgua } : null) }
  if (!linhasDaMuralha(estado, m).length) return semMudar(estado, 'Aqui só há água: a muralha precisa de chão.')
  return { ...comAMuralha(estado, m, [...estado.muralhas, m], estado.proximo + 1), id: m.id }
}

function comAMuralha(estado, m, muralhas, proximo) {
  const linha = m.fechada ? [...m.p, m.p[0]] : m.p
  const [saiu, presas] = [[], []]
  let { casas } = estado
  for (const l of tracosDaMuralha(estado, m)) {
    const r = abrirEspaco({ ...estado, casas }, l, m.largura / 2 + FOLGA_DO_MURO)
    casas = r.casas
    saiu.push(...r.saiu)
    presas.push(...r.presas)
  }
  const r = encherZona({ ...estado, muralhas, casas, proximo }, zonaDoGesto(saiu, linha), caixaDosPontos(linha, ALCANCE_DO_GESTO + 6))
  return { estado: r.estado, saiu: saiu.map((c) => c[N]), nasceu: r.nasceu, avisos: avisoDasPresas('A muralha', presas) }
}

export function mudarMuralha(estado, id, muda) {
  const antes = estado.muralhas.find((m) => m.id === id)
  if (!antes || !oQueMuda(antes, muda).length) return semMudar(estado)
  const m = { ...antes, ...muda }
  const muralhas = trocar(estado.muralhas, id, m)
  if (m.largura === antes.largura && m.naAgua === antes.naAgua) return { ...semMudar(estado), estado: { ...estado, muralhas } }
  return comAMuralha(estado, m, muralhas, estado.proximo)
}

/** Apaga o que `noPonto` devolveu. Rua e muralha devolvem o chão para as casas; o lote de uma casa fica vazio. */
export function apagar(estado, { tipo, id }) {
  if (tipo === 'casa') {
    const casa = estado.casas.find((c) => c[N] === id)
    if (!casa) return semMudar(estado)
    const vazio = [casa[X], casa[Y], casa[GIRO], ...MODELOS[casa[MODELO]]]
    const bairros = estado.bairros.map((b) => (b.id === casa[BAIRRO] ? { ...b, vazios: [...b.vazios, vazio] } : b))
    return { estado: { ...estado, bairros, casas: estado.casas.filter((c) => c !== casa) }, saiu: [id], nasceu: [], avisos: [] }
  }
  if (tipo === 'bairro') {
    const saiu = estado.casas.filter((c) => c[BAIRRO] === id)
    return { estado: { ...estado, bairros: estado.bairros.filter((b) => b.id !== id), ruas: estado.ruas.filter((r) => r.bairro !== id), casas: estado.casas.filter((c) => c[BAIRRO] !== id) }, saiu: saiu.map((c) => c[N]), nasceu: [], avisos: [] }
  }
  if (tipo === 'rua') return apagarRua(estado, id)
  if (tipo === 'marco') return { ...semMudar(estado), estado: { ...estado, marcos: estado.marcos.filter((m) => m.id !== id) } }
  const m = estado.muralhas.find((v) => v.id === id)
  if (tipo !== 'muralha' || !m) return semMudar(estado)
  const linha = m.fechada ? [...m.p, m.p[0]] : m.p
  const r = encherZona({ ...estado, muralhas: estado.muralhas.filter((v) => v !== m) }, zonaDoGesto([], linha, m.largura / 2 + 9), caixaDosPontos(linha, 16))
  return { estado: r.estado, saiu: [], nasceu: r.nasceu, avisos: [] }
}

function apagarRua(estado, id) {
  const rua = estado.ruas.find((r) => r.id === id)
  if (!rua) return semMudar(estado)
  const ruas = estado.ruas.filter((r) => r !== rua)
  const linha = linhaDaRua(rua)
  const saiu = casasSemFrente(estado, rua, ruas)
  const fora = new Set(saiu)
  const r = encherZona({ ...estado, ruas, casas: estado.casas.filter((c) => !fora.has(c)) }, zonaDoGesto(saiu, linha), caixaDosPontos(linha, ALCANCE_DO_GESTO + 6))
  return { estado: r.estado, saiu: saiu.map((c) => c[N]), nasceu: r.nasceu, avisos: [] }
}

/** As casas que só davam para esta rua: sem ela ficariam sem frente, e saem junto. `ruas` são as que ficam. */
export function casasSemFrente(estado, rua, ruas) {
  const linha = linhaDaRua(rua)
  const segs = trechosDasRuas(ruas)
  return estado.casas.filter((c) => {
    if (estaAberta(c)) return false
    const [porta, limite] = [meioDaFrente(estado, c), ehEscavada(c) ? PASSEIO_DA_PORTA : 1.2]
    return pontoMaisPerto(linha, ...porta).d - rua.largura / 2 <= limite && distanciaNosTrechos(porta, segs) > limite
  })
}

/** A casa inteira cabe neste andar? É a mesma prova de `cabe`, para a casa que já existe quando o chão muda. */
export function casaNoChao(campo, casa, andar) {
  const P = cantosDaCasa(casa)
  return !proibeCasa(campo, casa[X], casa[Y], andar) && P.every((a, e) => {
    const b = P[(e + 1) % 4]
    const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) * 4)
    return Array.from({ length: n }, (_, k) => k / n).every((t) => !proibeCasa(campo, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, andar))
  })
}

/** Por onde se sai da casa: o meio da frente dela; a escavada sai depois da face da rocha. */
export const meioDaFrente = (estado, casa) => {
  if (ehEscavada(casa)) {
    const porta = portaDaEscavada(estado, casa, tamanhoDaCasa(casa))
    return [porta.x, porta.y]
  }
  const P = cantosDaCasa(casa)
  return [(P[2][0] + P[3][0]) / 2, (P[2][1] + P[3][1]) / 2]
}
function distanciaNosTrechos([x, y], segs) {
  let menor = Infinity
  for (const s of segs.perto([x - PASSEIO_DA_PORTA, y - PASSEIO_DA_PORTA, x + PASSEIO_DA_PORTA, y + PASSEIO_DA_PORTA])) menor = Math.min(menor, distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r)
  return menor
}

/** Lotes apagados voltam a ter casa. */
export function encherVazios(estado, id) {
  const antes = estado.bairros.find((b) => b.id === id)
  if (!antes || !antes.vazios.length) return semMudar(estado)
  const lotes = antes.vazios.map(([x, y, giro, w, d]) => [0, x, y, giro, MODELOS.findIndex((m) => m[0] === w && m[1] === d)])
  const bairro = { ...antes, vazios: [] }
  const base = { ...estado, bairros: trocar(estado.bairros, id, bairro) }
  const r = encher(base, bairro, zonaDoGesto(lotes, null))
  return { estado: { ...base, casas: [...estado.casas, ...r.casas], proximo: r.proximo }, saiu: [], nasceu: r.casas.map((c) => c[N]), avisos: [] }
}

export function mudarEscolhas(estado, id, muda) {
  const antes = estado.bairros.find((b) => b.id === id)
  const mudou = antes ? oQueMuda(antes.escolhas, muda) : []
  if (!mudou.length) return semMudar(estado)
  const bairro = { ...antes, escolhas: { ...antes.escolhas, ...muda } }
  // O pátio é só do quintal: refazer o bairro por ele tirava quase todas as casas do lugar.
  if (mudou.every((k) => k === 'patio')) return { ...semMudar(estado), estado: { ...estado, bairros: trocar(estado.bairros, id, bairro) } }
  return refazer(estado, bairro)
}

/** A cor é da paleta, não da casa: nenhuma casa sai do lugar. */
export function mudarPaleta(estado, id, paleta) {
  const antes = estado.bairros.find((b) => b.id === id)
  if (!antes || antes.paleta === paleta) return semMudar(estado)
  return { ...semMudar(estado), estado: { ...estado, bairros: trocar(estado.bairros, id, { ...antes, paleta }) } }
}

export function sortearDeNovo(estado, id, semente) {
  const antes = estado.bairros.find((b) => b.id === id)
  return antes ? refazer(estado, { ...antes, semente }) : semMudar(estado)
}

export function abrirCasa(estado, n, aberta = true) {
  const casas = estado.casas.map((c) => (c[N] === n ? [...c.slice(0, MARCAS), aberta ? c[MARCAS] | ABERTA : c[MARCAS] & ~ABERTA] : c))
  return { ...semMudar(estado), estado: { ...estado, casas } }
}

// ---------------------------------------------------------------- conferência

/** As faltas da cidade, por uma conta à parte da que põe as casas. Tudo zero = pronta. */
export function conferir(estado) {
  const faltas = { casas: estado.casas.length, sobrepostas: 0, naRua: 0, noMuro: 0, longeDaRua: 0, repetidas: 0, quinaSemTorre: 0, cruzamentoSemPortao: 0 }
  const segs = trechosDasRuas(estado.ruas)
  const perto = new Blocos(16)
  const casasDaCidade = estado.casas.length
  for (const [i, casa] of casasDoChao(estado).entries()) {
    const P = cantosDaCasa(casa)
    const caixa = caixaDosPontos(P, 1)
    for (const o of perto.perto(caixa)) {
      if (retangulosSeTocam(P, o.P)) faltas.sobrepostas += 1
      if (o.casa[MODELO] === casa[MODELO] && o.casa[COR] === casa[COR] && retangulosSeTocam(P, o.P, 2)) faltas.repetidas += 1
    }
    perto.por(caixa, { casa, P })
    // A casa de cima da ponte é parte dela: a rua da ponte passa no meio por construção.
    if (i >= casasDaCidade) continue
    if (!estaAberta(casa)) {
      if (segs.perto(caixa).some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r)) faltas.naRua += 1
      if (estado.muralhas.some((m) => tracosDaMuralha(estado, m).some((l) => l.some((p, k) => k > 0 && distanciaDoRetangulo(P, l[k - 1], p) < m.largura / 2)))) faltas.noMuro += 1
    }
    // A casa aberta fica onde está mesmo que o chão mude em volta dela.
    if (estado.relevo && estaAberta(casa)) continue
    if (distanciaNosTrechos(meioDaFrente(estado, casa), segs) > (ehEscavada(casa) ? PASSEIO_DA_PORTA : estado.relevo ? 1.2 : 1)) faltas.longeDaRua += 1
  }
  for (const m of estado.muralhas) {
    const { torres, portoes } = partesDaMuralha(estado, m)
    for (const parte of linhasDaMuralha(estado, m)) conferirMuro(estado, m, parte, torres, portoes, faltas)
  }
  if (estado.agua) Object.assign(faltas, faltasDaAgua(estado, estado.casas.filter((casa) => !estaAberta(casa)).map((casa) => cantosDaCasa(casa))))
  if (estado.relevo) Object.assign(faltas, faltasDoAlto(estado))
  if (estado.monumentos) Object.assign(faltas, faltasDoImperio(estado))
  return faltas
}

function conferirMuro(estado, m, { p, fechada }, torres, portoes, faltas) {
  const linha = fechada ? [...p, p[0]] : p
  const n = p.length
  for (let i = 0; i < n; i += 1) {
    const [a, b, c] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n]]
    const u = [b[0] - a[0], b[1] - a[1]]
    const v = [c[0] - b[0], c[1] - b[1]]
    const angulo = (Math.acos(entre((u[0] * v[0] + u[1] * v[1]) / (comprimento(...u) * comprimento(...v)), -1, 1)) * 180) / Math.PI
    const ponta = !fechada && (i === 0 || i === n - 1)
    const alcance = Math.max(4.5, ...portoes.filter((q) => comprimento(q.x - b[0], q.y - b[1]) < q.vao).map((q) => q.vao / 2 + 3))
    if ((ponta || angulo > m.quina) && !torres.some((t) => comprimento(t.x - b[0], t.y - b[1]) <= alcance)) faltas.quinaSemTorre += 1
  }
  for (const rua of estado.ruas) {
    if (rua.beco) continue
    const r = linhaDaRua(rua)
    for (let i = 1; i < linha.length; i += 1) {
      for (let k = 1; k < r.length; k += 1) {
        const x = cruzamentoDosTrechos(linha[i - 1], linha[i], r[k - 1], r[k])
        if (x && !portoes.some((q) => comprimento(q.x - x[0], q.y - x[1]) <= q.vao / 2 + 0.1)) faltas.cruzamentoSemPortao += 1
      }
    }
  }
}
