/**
 * A CIDADE SCI-FI PRONTA: avenidas em raio e anéis de lados retos (seis, sete ou oito). No meio, as plataformas em dois
 * níveis ligadas por passarelas; em volta e por baixo delas, o bairro gasto; usina e espaçoporto em pontas opostas; o
 * trilho aéreo dá a volta no segundo anel e o escudo de energia fecha tudo, com um portão em cada rua que o cruza.
 */
import { comprimento, curto, sorte } from '../contas.js'
import { ESCOLHAS_DE_HOJE, areaDoContorno, comOJeito, ladosDoTamanho } from './bairroDeHoje.js'
import { cortarContorno, cortarNoMapa, encherOPlano, folgaDoFormato } from './cidadeModerna.js'
import { formatoDe } from '../formatos/qualFormato.js'
import { planoDeHojeNoFormato } from './formatoDeHoje.js'
import { PASSEIO, encolher, estadoDeHoje } from './gestosDeHoje.js'
import { USOS } from './lotes.js'
import { ALTURA_DO_NIVEL, CLASSES } from './vias.js'

const LADOS = [324, 296]
const MAPA_POR_CASA = [274, 3900]
/** Do meio de um lado do anel até o centro. O primeiro abraça a plataforma do centro. */
const PRIMEIRO_ANEL = 43
const ENTRE_ANEIS = [47.4, 44.4]
/** Lado de quarteirão mais comprido que isto ganha uma rua no meio. */
const LADO_COMPRIDO = 74
/** O que há um só por cidade, e em que bairro entra. */
const UNICOS = [['usina', 'usina'], ['pouso', 'porto'], ['controle', 'porto'], ['hangar', 'porto'], ['feira', 'gasto'], ['hologramas', 'torres'], ['cupula', 'cupulas', 'torres']]
const MAIOR_NO_FORMATO = 1.8

export const scifiVazia = (largura, altura, semente) => estadoDeHoje('scifi', largura, altura, semente)

/** Quantos lados têm os anéis, e quantas plataformas a cidade tem de fábrica, contando a do centro. */
export const ladosDosAneis = (semente, jeito) => (jeito?.lados > 0 ? jeito.lados : 6 + Math.floor(sorte(semente, 52, 1) * 3))
export const plataformasDaCidade = (lados) => (lados === 8 ? 5 : 4)
/** Uma por setor do primeiro vão; com oito lados o setor é estreito, e elas só cabem um sim, outro não. */
export const maisPlataformas = (lados) => (lados === 8 ? 5 : lados + 1)

const planoNoFormato = (semente, area, jeito) => planoDeHojeNoFormato({ tema: 'scifi', formato: formatoDe(jeito), semente, area, jeito, unicos: UNICOS })
const noFormato = (jeito) => formatoDe(jeito) !== 'centro'

export function cidadeScifi(semente, jeito = null) {
  let estado = null
  const [largura, altura] = ladosDoTamanho(LADOS, jeito?.tamanho)
  for (const passo of encherOPlano(noFormato(jeito) ? planoNoFormato(semente, largura * altura * MAIOR_NO_FORMATO, jeito) : planoDoFuturo(semente, largura, altura, jeito))) ({ estado } = passo)
  return estado
}
export function* scifiGrande(semente, casas, jeito = null) {
  const area = casas * MAPA_POR_CASA[0] + Math.sqrt(casas) * MAPA_POR_CASA[1]
  if (noFormato(jeito)) {
    yield* encherOPlano(planoNoFormato(semente, area * folgaDoFormato(jeito), jeito), casas)
    return
  }
  const lado = Math.round(Math.sqrt(area))
  yield* encherOPlano(planoDoFuturo(semente, Math.round(lado * 1.05), Math.round(lado / 1.05), jeito), casas)
}

function planoDoFuturo(semente, largura, altura, jeito) {
  const q = (...k) => sorte(semente, 52, ...k)
  const n = ladosDosAneis(semente, jeito)
  const plataformas = Math.min(maisPlataformas(n), jeito?.plataformas ?? plataformasDaCidade(n))
  const { trilho: temTrilho = true, escudo = true } = jeito || {}
  const rumo = (q(2) - 0.5) * 0.16 + (n === 6 ? 0 : Math.PI / n)
  const meio = [largura / 2 + (q(3) - 0.5) * 10, altura / 2 + (q(4) - 0.5) * 8]
  const quina = Math.cos(Math.PI / n)
  /** A quina `k` do anel de apótema `a`; `k` com fração cai no lado reto entre duas quinas. */
  const no = (a, k) => {
    const [i, f] = [Math.floor(k), k - Math.floor(k)]
    const em = (j) => {
      const t = rumo + ((j + 0.5) / n) * Math.PI * 2
      return [meio[0] + (Math.cos(t) * a) / quina, meio[1] + (Math.sin(t) * a) / quina]
    }
    const [p, r] = [em(i), em(i + 1)]
    return [p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f]
  }
  const grande = Math.max(largura, altura) > 420
  const alcance = comprimento(largura, altura) / 2
  const aneis = [PRIMEIRO_ANEL]
  while (aneis[aneis.length - 1] < alcance) aneis.push(aneis[aneis.length - 1] + ENTRE_ANEIS[aneis.length === 1 ? 0 : 1])
  // Na cidade menor o terceiro anel não cabe no mapa, e o escudo fecha por dentro dele.
  const doEscudo = grande ? Math.min(largura, altura) / 2 - 8 : aneis[aneis[2] + 11 < Math.min(largura, altura) / 2 ? 2 : 1] + 9

  let proximo = 1
  const ruas = []
  const via = (pontos, classe) => {
    for (let i = 1; i < pontos.length; i += 1) {
      const dentro = cortarNoMapa([pontos[i - 1], pontos[i]], largura, altura)
      if (!dentro || comprimento(dentro[1][0] - dentro[0][0], dentro[1][1] - dentro[0][1]) < 5) continue
      ruas.push({ id: proximo, p: dentro.map((p) => p.map(curto)), largura: CLASSES[classe].largura, classe, chao: 'canal', reta: true })
      proximo += 1
    }
  }
  const classeDoAnel = (b) => (b < 2 || b % 4 === 1 ? 'avenida' : 'rua')
  const partes = (b) => Math.max(1, Math.round((2 * aneis[b] * Math.tan(Math.PI / n)) / LADO_COMPRIDO))
  for (let k = 0; k < n; k += 1) via([meio, no(alcance * 1.2, k)], 'avenida')
  aneis.slice(0, -1).forEach((a, b) => {
    for (let k = 0; k < n; k += 1) via([no(a, k), no(a, k + 1)], classeDoAnel(b))
    // As ruas do meio de cada lado, de um anel ao seguinte: sem elas o quarteirão de fora ficaria com 150 de comprido.
    if (b) for (let k = 0; k < n; k += 1) for (let i = 1; i < partes(b); i += 1) via([no(a, k + i / partes(b)), no(aneis[b + 1], k + i / partes(b))], 'rua')
  })

  const bairros = []
  const bairro = (uso, contorno, i, resto) => {
    const p = cortarContorno(contorno, largura, altura).map((v) => v.map(curto))
    if (p.length < 3 || areaDoContorno(p) < 240) return null
    const novo = { id: proximo, semente: Math.floor(q(13, i) * 1e6), uso, contorno: p, vazios: [], escolhas: comOJeito({ ...ESCOLHAS_DE_HOJE, altura: curto(USOS.scifi[uso].altura + (q(14, i) - 0.5) * 0.24), verde: curto(0.35 + q(15, i) * 0.45), idade: curto(0.1 + q(16, i) * 0.6), espaco: uso === 'cupulas' ? 0.06 : 0 }, jeito), ...resto }
    proximo += 1
    bairros.push(novo)
    return novo
  }
  // O chão: o miolo (embaixo da plataforma do centro) e cada setor entre dois anéis.
  bairro('gasto', Array.from({ length: n }, (_, k) => no(aneis[0], k)), 1)
  const daUsina = Math.floor(q(5) * n)
  const doPorto = daUsina + Math.floor(n / 2)
  for (let b = 0; b + 1 < aneis.length; b += 1) {
    const cortes = b ? partes(b) : 1
    for (let k = 0; k < n; k += 1) {
      for (let i = 0; i < cortes; i += grande ? 2 : cortes) {
        const [de, ate] = [k + i / cortes, k + Math.min(cortes, i + (grande ? 2 : cortes)) / cortes]
        bairro(usoDoSetor(b, k, i), [no(aneis[b], de), no(aneis[b], ate), no(aneis[b + 1], ate), no(aneis[b + 1], de)], 10 + b * 1000 + k * 40 + i)
      }
    }
  }
  function usoDoSetor(b, k, i) {
    const daqui = q(6, b, k, i)
    // Longe do centro o uso vem por região, com uma exceção aqui e ali: sorteado setor a setor, tudo ficaria igual de longe.
    const h = grande && b > 2 && daqui < 0.965 && q(17, b, k, i) > 0.22 ? q(18, Math.floor((b - 3) / 3), k, Math.floor((i * 2) / partes(b))) * 0.96 : daqui
    const so = b === 1 && i === 0
    if (so && k === daUsina) return 'usina'
    if (so && k === doPorto % n) return 'porto'
    if (b === 0) return h < 0.72 ? 'gasto' : 'torres'
    if (b === 1) return h < 0.4 ? 'cupulas' : h < 0.62 ? 'torres' : h < 0.86 ? 'gasto' : 'parque'
    if (b > 2 && h > 0.965) return h > 0.985 ? 'usina' : 'porto'
    return h < 0.5 ? 'cupulas' : h < 0.7 ? 'gasto' : h < 0.9 ? 'torres' : 'parque'
  }

  // As plataformas: uma alta no centro e, sobre setores alternados do primeiro vão, as do nível de baixo.
  const roda = ([x, y], raio, lados, giro) => Array.from({ length: lados }, (_, k) => [x + Math.cos(giro + (k / lados) * Math.PI * 2) * raio, y + Math.sin(giro + (k / lados) * Math.PI * 2) * raio])
  const elevadas = []
  const alto = (p, uso, i, nivel) => {
    const novo = bairro(uso, p, i, { nivel })
    const volta = encolher(novo.contorno, PASSEIO)
    elevadas.push({ id: proximo, p: [...volta, volta[0]], largura: 2.6, classe: 'passarela', reta: true, z: ALTURA_DO_NIVEL[nivel] + 0.02, nivel, passeio: true, bairro: novo.id })
    proximo += 1
    return novo
  }
  const passarela = (a, b, za, zb, niveis) => {
    elevadas.push({ id: proximo, p: [a, b].map((p) => p.map(curto)), largura: CLASSES.passarela.largura, classe: 'passarela', reta: true, z: za, ate: zb, niveis })
    proximo += 1
  }
  const RAIO_DO_CENTRO = 40
  if (plataformas) alto(roda(meio, RAIO_DO_CENTRO, n, rumo), 'torres', 2, 2)
  const quantas = plataformas - 1
  const primeiro = Math.floor(q(7) * n)
  for (let k = 0; k < quantas; k += 1) {
    const setor = primeiro + Math.round((k * n) / quantas)
    const onde = no((aneis[0] + aneis[1]) / 2 + 0.6, setor + 0.5)
    const giro = Math.atan2(onde[1] - meio[1], onde[0] - meio[0])
    const raio = 25.5 + q(8, k) * 2
    alto(roda(onde, raio, 8, giro + Math.PI / 8), k === 1 ? 'cupulas' : 'torres', 3 + k, 1)
    const d = comprimento(onde[0] - meio[0], onde[1] - meio[1])
    const em = (r) => [meio[0] + Math.cos(giro) * r, meio[1] + Math.sin(giro) * r]
    passarela(em(RAIO_DO_CENTRO * quina - PASSEIO), em(d - raio * 0.92 + PASSEIO), ALTURA_DO_NIVEL[2] + 0.05, ALTURA_DO_NIVEL[1] + 0.05, [2, 1])
  }
  // O trilho corre por cima da avenida de um anel, com uma parada em cada dois lados.
  const trilho = (b) => {
    const p = Array.from({ length: n + 1 }, (_, k) => no(aneis[b], k % n))
    const lado = comprimento(p[1][0] - p[0][0], p[1][1] - p[0][1])
    elevadas.push({ id: proximo, p: p.map((v) => v.map(curto)), largura: CLASSES.trilho.largura, classe: 'trilho', reta: true, z: 3.2, estacoes: Array.from({ length: Math.floor(n / 2) }, (_, k) => curto(lado * (k * 2 + 0.5))) })
    proximo += 1
  }
  if (temTrilho) trilho(1)
  // Na cidade grande, cada anel de avenida tem os seus bairros suspensos, e o primeiro deles outro trilho.
  const cabeNoMapa = (p) => p.every(([x, y]) => Math.min(x, y, largura - x, altura - y) > 6)
  if (grande) for (let b = 5; b < aneis.length - 1; b += 4) {
    if (temTrilho && b === 5 && cabeNoMapa(Array.from({ length: n }, (_, k) => no(aneis[b], k)))) trilho(b)
    if (!plataformas || Math.abs((aneis[b - 1] + aneis[b]) / 2 - doEscudo) < 40) continue
    for (let k = 0; k < n; k += 1) {
      const quais = [0, 1, 2].slice(0, Math.min(3, partes(b - 1))).filter((i) => q(19, b, k, i) < 0.62)
      const primeira = Math.floor(q(20, b, k) * (partes(b - 1) - quais.length + 1))
      for (const [vez, i] of quais.entries()) {
        // A vez, e não o número: o número passaria do fim do setor e a plataforma cairia em cima da do setor vizinho.
        const contorno = roda(no((aneis[b - 1] + aneis[b]) / 2 + 0.6, k + (primeira + vez + 0.5) / partes(b - 1)), 25.5, 8, q(21, b, k, i))
        if (cabeNoMapa(contorno)) alto(contorno, q(22, b, k, i) < 0.7 ? 'torres' : 'cupulas', 100000 + b * 1000 + k * 40 + i, 1)
      }
    }
  }

  const muralhas = escudo ? [{ id: proximo, p: Array.from({ length: n }, (_, k) => no(doEscudo, k).map(curto)), largura: 1.6, fechada: true }] : []
  proximo += 1
  return {
    estado: { ...scifiVazia(largura, altura, semente), ...(jeito ? { jeito } : null), proximo, ruas, elevadas, muralhas, bairros },
    unicos: UNICOS,
  }
}
