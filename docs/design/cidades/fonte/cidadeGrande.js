/**
 * A CIDADE GRANDE: de 1.000 a 10.000 casas num mapa que cresce com elas, para ver se a conta e o desenho aguentam. É
 * feita com os mesmos gestos do mestre, um por vez: cada `yield` é uma cidade inteira, e a página mostra uma por passo.
 */
import { amostrar, caixaDosPontos, dentroDoContorno, enxugar, mistura, sorte } from './contas.js'
import { criarEstado, porBairro, porMuralha, porPraca, porRua } from './cidade.js'
import { ruasEmGrade } from './ruasEmGrade.js'

const VOLTA = Math.PI * 2
const PALETAS_DA_CIDADE = ['vinho', 'barro', 'palha', 'barro', 'ardosia', 'barro', 'musgo', 'barro', 'vinho', 'ardosia', 'palha', 'barro', 'vinho']
/** Casas por quadrado do mapa: é a conta que diz o tamanho do mapa para as casas pedidas. */
const CASAS_POR_QUADRADO = 0.01145
const LARGURA_DA_COROA = 80
/** Da rua em anel até a muralha de dentro, que corre por fora dela. */
const LONGE_DO_ANEL = 6
/** As ruas grandes que a cidade pequena tem de fábrica: a cheia tem mais, e a escolha dele aumenta as duas na mesma conta. */
const RUAS_DE_FABRICA = 4
const CASAS_POR_SETOR = 230

/**
 * O desenho da cidade: até onde vai cada coroa de bairros, em fração do raio, em quantos setores ela se parte e quantas
 * avenidas saem da praça. O de 3.000 é o primeiro que existiu, escrito à mão; os outros seguem as proporções dele.
 */
export function planoDaCidade(casas) {
  if (casas === 3000) return { lado: 520, raio: 241, coroas: [0.34, 0.67, 1], setores: [1, 4, 8], avenidas: 8, aneis: [0.19, 0.51, 0.84], largos: 4, pontos: 1 }
  // Na cidade pequena a muralha e a praça comem uma parte maior do mapa.
  const lado = Math.round((Math.sqrt(casas / CASAS_POR_QUADRADO) * (casas < 1500 ? 1.025 : 1)) / 5) * 5
  const raio = lado * 0.4635
  const quantas = Math.max(2, Math.round(raio / LARGURA_DA_COROA))
  const coroas = Array.from({ length: quantas }, (_, k) => (k + 1.08) / (quantas + 0.08))
  const area = (k) => coroas[k] ** 2 - (k ? coroas[k - 1] ** 2 : 0)
  const setores = coroas.map((_, k) => (k ? Math.max(3, Math.round((casas * area(k)) / CASAS_POR_SETOR)) : 1))
  return {
    lado, raio, coroas, setores, avenidas: casas > 4000 ? 12 : 8, largos: Math.max(2, Math.round(casas / 750)), pontos: Math.max(1, raio / 241),
    aneis: coroas.map((f, k) => (k ? (f + coroas[k - 1]) / 2 : f * 0.56)),
  }
}

/** O desenho para uma cidade que já tem o raio certo: o da ilha onde ela vai. */
export const planoDoRaio = (raio) => ({ ...planoDaCidade(Math.max(40, Math.round((raio / 0.4635) ** 2 * CASAS_POR_QUADRADO))), raio })

export function* cidadeGrande(semente, casas = 3000) {
  for (const { estado } of obraDaCidade(semente, casas)) yield estado
}

/** A mesma cidade, dizendo que parte da obra já foi (de 0 a 1). `jeito`: as escolhas do mestre para a murada. */
export function obraDaCidade(semente, casas, jeito = null) {
  const { muralhas, torres, ruas = RUAS_DE_FABRICA, praca = 100, campo = 0, tracado } = jeito || {}
  const deFabrica = planoDaCidade(casas)
  const plano = { ...deFabrica, avenidas: Math.round((deFabrica.avenidas * ruas) / RUAS_DE_FABRICA) }
  const lado = plano.lado + campo * 2
  return discoDeBairros({ ...criarEstado(lado, lado, semente), ...(jeito ? { jeito } : null) }, {
    plano, semente, centro: [lado / 2, lado / 2], muralhas, torres, tracado, daPraca: praca / 100,
    // Com campo em volta a rua larga vai até o fim dele, também na quina do mapa.
    ...(campo ? { saida: (lado * 0.75) / plano.raio } : null),
  })
}

/**
 * A cidade redonda em volta de uma praça, num lugar qualquer do mapa: praças, avenidas, anéis, setores e muralha.
 * `seco(x, y)` diz onde há terra: a rua se parte na margem e o bairro que cairia quase todo na água não nasce. `praca` é
 * o lugar da praça quando o meio é água, e `muro` o traçado da muralha quando a terra não é redonda.
 */
export function* discoDeBairros(e, { plano, semente, centro: [mx, my], muralhas = 1, torres = 26, tracado = 'redondo', daPraca = 1, praca = [mx, my], muro = null, seco = null, saida = 1.35 }) {
  const { coroas, setores, avenidas, aneis } = plano
  const q = (k) => sorte(semente, 9, k) - 0.5
  /** Ponto na direção `a`, na fração `f` do raio: um quadrado bem arredondado, com ondas. */
  const em = (a, f) => {
    const onda = 1 + q(1) * 0.08 * Math.sin(2 * a + q(2) * VOLTA) + q(3) * 0.08 * Math.sin(3 * a + q(4) * VOLTA)
    const r = plano.raio * f * onda * (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (-1 / 3.2)
    return [mx + Math.cos(a) * r, my + Math.sin(a) * r]
  }
  const volta = (f, n, treme = 0) => {
    const p = Array.from({ length: n }, (_, k) => em((k / n) * VOLTA, f + q(100 + k) * treme))
    return [...p, p[0]]
  }
  const largo = (x, y, raio, k) => Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * VOLTA + q(k)) * raio * (1 + q(k + i) * 0.3), y + Math.sin((i / 6) * VOLTA + q(k)) * raio * (1 + q(k + 9 + i) * 0.3)])
  const quantos = (n) => Math.round(n * plano.pontos)
  const rua = (linha, jeito) => {
    for (const p of seco ? pedacosSecos(linha, seco) : [linha]) if (p.length > 1) e = porRua(e, p, jeito).estado
  }

  e = porPraca(e, largo(...praca, 15 * daPraca, 20)).estado
  for (let k = 0; k < plano.largos; k += 1) {
    const a = ((k + 0.5) / plano.largos) * VOLTA + q(40 + k) * 0.3
    // Os largos pequenos ficam no meio do caminho; numa cidade maior, alternam entre perto e longe.
    const onde = em(a, plano.largos > 4 ? (k % 2 ? 0.74 : 0.42) : 0.5)
    if (!seco || seco(...onde, 14)) e = porPraca(e, largo(...onde, 9, 50 + k * 20)).estado
  }
  yield { estado: e, parte: 0 }

  const giro = q(5) * 0.5
  const naBeira = (v, k) => Math.min(k ? e.altura : e.largura, Math.max(0, v))
  const daGrade = (linha) => linha.map(([x, y]) => [x + mx, y + my])
  const grade = tracado === 'redondo' ? null : ruasEmGrade({
    contorno: volta(1, 48).slice(0, -1).map(([x, y]) => [x - mx, y - my]), tracado, giro, saidas: Math.round(avenidas / 2), alcance: plano.raio * saida, daPraca: 13 * daPraca, q,
  })
  if (grade) for (const { linha, jeito } of grade.ruas) rua(daGrade(linha).map((p) => p.map(naBeira)), jeito)
  for (let k = 0; !grade && k < avenidas; k += 1) {
    const a = giro + (k / avenidas) * VOLTA + q(60 + k) * 0.16
    const larga = k % 2 === 0
    // As largas saem da cidade; as outras morrem na última coroa.
    const fim = larga ? [em(a, saida).map(naBeira)] : []
    rua([em(a, larga ? 0.07 * daPraca : coroas[0]), em(a + q(70 + k) * 0.14, 0.5), em(a, larga ? 1.06 : 0.95), ...fim], { largura: larga ? 4 : 3 })
  }
  if (!grade) {
    for (const f of coroas.slice(0, -1)) rua(volta(f, quantos(18), 0.03), { largura: 3.5 })
    for (const f of aneis) rua(volta(f, quantos(22), 0.05 / plano.pontos), { largura: 2.5, chao: 'cascalho' })
  }
  // A muralha velha, por dentro: a cidade cresceu para fora dela. Vem antes das casas, que nascem em volta.
  if (muralhas > 1) e = porMuralha(e, volta(coroas[0] + LONGE_DO_ANEL / plano.raio, quantos(18), 0.03), { largura: 2.5, cadaTorre: torres }).estado
  if (muro) e = porMuralha(e, muro.p, { largura: 2.5, cadaTorre: torres, naAgua: muro.naAgua }).estado
  yield { estado: e, parte: 0 }

  const arco = (a0, a1, f) => Array.from({ length: 15 }, (_, k) => em(mistura(a0, a1, k / 14), f))
  const bairros = grade ? grade.bairros.map(daGrade) : [volta(coroas[0], 24).slice(0, -1)]
  for (let coroa = 1; !grade && coroa < coroas.length; coroa += 1) {
    for (let k = 0; k < setores[coroa]; k += 1) {
      const [a0, a1] = [giro + (k / setores[coroa]) * VOLTA, giro + ((k + 1) / setores[coroa]) * VOLTA]
      bairros.push([...arco(a0, a1, coroas[coroa]), ...arco(a1, a0, coroas[coroa - 1])])
    }
  }
  for (const [k, contorno] of bairros.entries()) {
    if (seco && !temTerra(contorno, seco)) continue
    e = porBairro(e, contorno, { semente: semente + k, paleta: PALETAS_DA_CIDADE[k % PALETAS_DA_CIDADE.length], escolhas: { tamanho: k ? 0.1 : 0.5, aperto: 1 } }).estado
    yield { estado: e, parte: (k + 1) / (bairros.length + 1) }
  }
  if (!muralhas || muro) return
  e = porMuralha(e, volta(1.045, quantos(26)), { largura: 2.5, cadaTorre: torres }).estado
  yield { estado: e, parte: 1 }
}

/** Os pedaços da linha em terra; numa volta fechada, o pedaço que passa pelo começo dela não se parte ali. */
function pedacosSecos(linha, seco) {
  const pontos = amostrar(linha, 4)
  const fechada = String(linha[0]) === String(linha[linha.length - 1])
  const pedacos = [[]]
  for (const p of pontos) {
    if (seco(...p, 0)) pedacos[pedacos.length - 1].push(p)
    else if (pedacos[pedacos.length - 1].length) pedacos.push([])
  }
  const cheios = pedacos.filter((p) => p.length)
  if (cheios.length === 1 && cheios[0].length === pontos.length) return [linha]
  if (fechada && cheios.length > 1 && seco(...pontos[0], 0)) cheios.unshift([...cheios.pop(), ...cheios.shift().slice(1)])
  return cheios.filter((p) => p.length > 3).map((p) => enxugar(p, 0.4))
}

/** Bairro com menos terra que isto seria uma rua solta na praia. */
const TERRA_DE_UM_BAIRRO = 0.12
function temTerra(contorno, seco) {
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  let [todos, secos] = [0, 0]
  for (let y = y0 + 2; y < y1; y += 5) {
    for (let x = x0 + 2; x < x1; x += 5) {
      if (!dentroDoContorno(contorno, x, y)) continue
      todos += 1
      if (seco(x, y, 4)) secos += 1
    }
  }
  return secos > todos * TERRA_DE_UM_BAIRRO
}
