/**
 * O QUE HÁ EM CADA ILHA: a cidade murada, a vila com cais e píer, ou só um farol, uma ruína ou mato. O gerador e o cartão
 * da ilha usam as mesmas contas, sempre com os gestos do mestre. `obra` guarda o estado que vai crescendo.
 */
import { amostrar, comprimento, curto, distanciaAoTrecho, mistura } from '../contas.js'
import { porBairro, porMuralha, porPraca } from '../cidade.js'
import { aguaEm, campoDoEstado } from '../agua.js'
import { porAgua, porCais, porMarco, porRuaNaAgua } from '../gestosDaAgua.js'
import { partesDaRua } from '../ruas.js'
import { afasta } from './formas.js'

const VOLTA = Math.PI * 2
export const PALETAS_DAS_VILAS = ['palha', 'vinho', 'musgo', 'barro', 'ardosia']
/** Com este raio a cidade murada tem o porto e a praça de tamanho inteiro; na menor, tudo encolhe junto. */
const RAIO_DA_CIDADE = 52

export function abrirObra(estado) {
  const obra = {
    e: estado,
    gesto(r) {
      obra.e = r.estado
      return r
    },
  }
  return obra
}

/** A terra da ilha: a beira com `pontos` pontos, a lagoa ou a baía e, na que não é natural, o desenho que o cartão refaz. */
export function porTerra(obra, ilha, pontos, beira) {
  const id = obra.e.proximo
  obra.gesto(porAgua(obra.e, ilha.contorno(pontos), { jeito: 'contorno', faz: 'terra', beira }))
  for (const { p, ...agua } of ilha.aguas) obra.gesto(porAgua(obra.e, p, { faz: 'agua', beira, ...agua }))
  if (ilha.forma === 'natural') return
  obra.e = { ...obra.e, ilhas: { ...obra.e.ilhas, [id]: { forma: ilha.forma, giro: curto(ilha.giro), r: curto(ilha.r), k: ilha.k, x: curto(ilha.x), y: curto(ilha.y) } } }
}

/** Dos traçados para o quebra-mar, o primeiro que não encosta em ponte, píer, rota da balsa ou terra; sem nenhum assim, o mais folgado. */
function maisLivre(estado, linhas) {
  const campo = campoDoEstado(estado)
  const daAgua = estado.ruas.flatMap((r) => {
    const { obras, travessias } = partesDaRua(estado, r)
    return [...obras, ...travessias.filter((t) => t.tipo === 'balsa').map(({ linha }) => ({ linha, largura: 2 }))]
  })
  const folga = (linha) => {
    const pontos = amostrar(linha, 1.5).filter((p, k) => k > 2)
    const doMapa = pontos.map(([x, y]) => Math.min(x, y, estado.largura - x, estado.altura - y) - 1)
    const daTerra = pontos.map((p) => aguaEm(campo, ...p))
    const dasObras = daAgua.flatMap((o) => pontos.map((p) => Math.min(...o.linha.slice(1).map((b, k) => distanciaAoTrecho(...p, ...o.linha[k], ...b))) - o.largura / 2 - 2))
    return Math.min(...doMapa, ...daTerra, ...dasObras)
  }
  let melhor = null
  for (const linha of linhas) {
    const sobra = folga(linha)
    if (sobra > 2) return { linha, sobra }
    if (!melhor || sobra > melhor.sobra) melhor = { sobra, linha }
  }
  return melhor
}

const rumoPara = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)

/**
 * A cidade murada: praça no meio, porto no lado mais aberto, muralha em volta. `ligar` puxa as pontes no meio da obra,
 * com `daCidade`, que leva a rua da praça até a margem; quem não tem ponte a puxar passa `null`.
 */
export function cidadeNaIlha(obra, { ilha: grande, outras, daLiga, deCostas, semente, q, ligar, muralha = true, mexido = false }) {
  const { gesto } = obra
  const { largura: LARGURA, altura: ALTURA } = obra.e
  const porte = Math.min(1, grande.r / RAIO_DA_CIDADE)
  const [cx, cy] = [grande.x + q(30) * 8 * porte, grande.y + q(31) * 6 * porte]
  gesto(porPraca(obra.e, Array.from({ length: 6 }, (_, k) => [cx + Math.cos((k / 6) * VOLTA + q(32)) * (11 + q(33 + k) * 3) * porte, cy + Math.sin((k / 6) * VOLTA + q(32)) * (9.5 + q(39 + k) * 3) * porte])))
  const daPraca = (a) => [cx + Math.cos(a) * 9 * porte, cy + Math.sin(a) * 8 * porte]
  const rumos = []
  /** A rua da praça até a margem da ilha naquele rumo; as que vão para outra ilha seguem pela água. */
  const daCidade = (a, fim, jeito) => {
    rumos.push(a)
    return gesto(porRuaNaAgua(obra.e, [daPraca(a), grande.beira(a + q(50 + rumos.length) * 0.12, 0.6), ...fim], jeito))
  }
  // O porto fica do lado mais aberto, longe da pedra e das pontes, e onde a costa é mais reta: numa ponta não cabe armazém atrás do cais.
  const inteiro = (a) => (28 * porte) / grande.largo(a)
  /** Quanto o cais abre para cada lado daquele rumo sem chegar na ponte ao lado. */
  const lados = (a) => [-1, 1].map((lado) => Math.max(0.1, Math.min(inteiro(a), ...daLiga.map((b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)) * lado).filter((d) => d > 0).map((d) => d - 0.19))))
  const virado = Array.from({ length: 36 }, (_, k) => (k / 36) * VOLTA).sort((a, b) => nota(b) - nota(a))[0]
  const [antes, depois] = lados(virado)
  const [porto, abre] = [virado + (depois - antes) / 2, (antes + depois) / 2]
  function nota(a) {
    const ponta = grande.beira(a, 1, 34)
    const cabe = ponta[0] > 6 && ponta[1] > 6 && ponta[0] < LARGURA - 6 && ponta[1] < ALTURA - 6 ? 1 : 0
    const vizinha = Math.min(40, ...outras.map((o) => comprimento(o.x - ponta[0], o.y - ponta[1]) - o.r))
    const [[x0, y0], [x1, y1], [xm, ym]] = [grande.beira(a - inteiro(a)), grande.beira(a + inteiro(a)), grande.beira(a)]
    const torta = comprimento((x0 + x1) / 2 - xm, (y0 + y1) / 2 - ym)
    return cabe * 1.5 + Math.min(1.1, afasta(a, deCostas)) + Math.min(0.7, ...daLiga.map((b) => afasta(a, b))) + vizinha / 40 - torta / 12 + ((lados(a)[0] + lados(a)[1]) / inteiro(a)) * 1.5
  }
  gesto(porCais(obra.e, Array.from({ length: 7 }, (_, k) => grande.beira(porto + mistura(-abre, abre, k / 6))), { feitio: 'cais' }))
  // A rua principal desce um pouco fora do meio: dos dois lados dela sobra frente para os armazéns.
  const desce = porto + abre * (q(95) < 0 ? -0.15 : 0.15)
  daCidade(desce, [grande.beira(desce, 1, -1.5)], { largura: porte < 0.7 ? 3 : 4 })
  if (ligar) ligar(daCidade)
  // Os vãos entre as pontes ganham ruas de dentro da cidade.
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * VOLTA + q(90) * 0.6
    if (rumos.every((b) => afasta(a, b) > 0.55)) daCidade(a, [grande.beira(a, 0.78)], { largura: 2.5, chao: 'cascalho' })
  }
  const anel = Array.from({ length: 16 }, (_, k) => grande.beira((k / 16) * VOLTA, 0.5 + q(100 + k) * 0.05))
  gesto(porRuaNaAgua(obra.e, [...anel, anel[0]], { largura: 3, chao: 'cascalho' }))
  // Atrás do cais o muro recua: ali ficam os armazéns e o bairro do porto, do lado de fora.
  const muro = Array.from({ length: 17 }, (_, k) => {
    const a = porto + ((k + 0.5) / 17) * VOLTA + q(120 + k) * 0.08
    return grande.beira(a, 0.87 + q(140 + k) * 0.03 - 0.2 * Math.exp(-((afasta(a, porto) / (abre * 1.8)) ** 4)), -2)
  })
  if (muralha) gesto(porMuralha(obra.e, [...muro, muro[0]], { naAgua: 'beira' }))
  for (const u of [-11, 9]) {
    const a = porto + (u * porte) / grande.largo(porto)
    gesto(porCais(obra.e, [grande.beira(a, 1, -1), grande.beira(a, 1, 20 + q(150 + u) * 7)], { feitio: 'pier' }))
  }
  const quebras = [0.24, 0.12, 0.36, 0.02, 0.5].flatMap((v) => [1, 0.75].flatMap((f) => (q(160) < 0 ? [1, -1] : [-1, 1]).map((lado) => {
    const pe = porto + (abre + v) * lado
    return [[0, -2], [0.02, 13], [0.16, 27], [0.38, 33]].map(([u, fora]) => grande.beira(pe - u * lado, 1, fora * f))
  })))
  const quebra = maisLivre(obra.e, quebras)
  // Com as ilhas mexidas pode não haver mar livre: melhor sem quebra-mar do que um por cima da ponte.
  if (!mexido || quebra.sobra > 0) gesto(porCais(obra.e, quebra.linha, { feitio: 'quebramar' }))

  gesto(porBairro(obra.e, [...muro].map(([x, y]) => [mistura(x, grande.x, 0.035), mistura(y, grande.y, 0.035)]), { semente, paleta: 'barro', escolhas: { tamanho: 0.38, aperto: 0.95 } }))
  const arco = (f, folga, sentido) => Array.from({ length: 12 }, (_, k) => grande.beira(porto + sentido * mistura(-abre * 1.5, abre * 1.5, k / 11), f, folga))
  gesto(porBairro(obra.e, [...arco(1, 0, 1), ...arco(0.66, 0.5, -1)], { semente: semente + 1, paleta: 'vinho', escolhas: { tamanho: 0.1, aperto: 1 } }))
}

/** A cidade da ilha que tem água no meio: a praça no lado mais cheio, a rua grande dando a volta e o muro só por fora. */
export function cidadeNoAnel(obra, { ilha, semente, q, ligar, muralha = true }) {
  const { gesto } = obra
  const { cheio, abre } = ilha
  const [cx, cy] = ilha.miolo
  const cabe = Math.min(11, ilha.terra(cheio) * 0.26)
  gesto(porPraca(obra.e, Array.from({ length: 6 }, (_, k) => [cx + Math.cos((k / 6) * VOLTA + q(32)) * cabe * (1 + q(33 + k) * 0.2), cy + Math.sin((k / 6) * VOLTA + q(32)) * cabe * (0.9 + q(39 + k) * 0.2)])))
  for (const lado of [-1, 1]) {
    const passos = Math.max(3, Math.round((abre * ilha.r) / 11))
    const ate = Array.from({ length: passos + 1 }, (_, k) => ilha.meio(cheio + lado * mistura((cabe * 0.85) / ilha.r, abre * 0.93, k / passos)))
    gesto(porRuaNaAgua(obra.e, ate, { largura: 4 }))
  }
  const naBorda = (u) => cheio + (u / ilha.largo(cheio))
  const cais = Math.min(26, abre * ilha.r * 0.5)
  gesto(porCais(obra.e, Array.from({ length: 7 }, (_, k) => ilha.beira(naBorda(mistura(-cais, cais, k / 6)))), { feitio: 'cais' }))
  gesto(porRuaNaAgua(obra.e, [[cx, cy], ilha.beira(naBorda(3), 1, -1.5)], { largura: 4 }))
  if (ligar) ligar((a, fim, jeito) => gesto(porRuaNaAgua(obra.e, [ilha.meio(ilha.porta(a)), ...fim], jeito)))
  for (const u of [-cais * 0.45, cais * 0.55]) gesto(porCais(obra.e, [ilha.beira(naBorda(u), 1, -1), ilha.beira(naBorda(u), 1, 20 + q(150 + Math.round(u)) * 7)], { feitio: 'pier' }))
  // A água de dentro também é porto: é o lugar mais calmo da ilha.
  gesto(porCais(obra.e, [ilha.dentro(naBorda(0), 1), ilha.dentro(naBorda(0), -13)], { feitio: 'pier' }))
  if (muralha) gesto(porMuralha(obra.e, muroDoAnel(ilha), { naAgua: 'torre' }))
  for (const [k, [de, ate]] of [[-1, -0.33], [-0.33, 0.33], [0.33, 1]].entries()) {
    gesto(porBairro(obra.e, setorDoAnel(ilha, cheio + de * abre, cheio + ate * abre), { semente: semente + k, paleta: ['barro', 'vinho', 'ardosia'][k], escolhas: { tamanho: k === 1 ? 0.36 : 0.18, aperto: 0.95 } }))
  }
}

/** O muro da ilha em anel: só do lado de fora, de uma ponta à outra. */
export function muroDoAnel(ilha) {
  const { cheio, abre } = ilha
  const n = Math.max(6, Math.round((abre * 2 * ilha.r) / 22))
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = cheio + mistura(-abre, abre, k / n)
    return ilha.beira(a, 0.9 - 0.06 * Math.exp(-(((a - cheio) / 0.5) ** 4)), -1.5)
  })
}

/** O pedaço da terra em anel entre dois rumos. */
function setorDoAnel(ilha, de, ate) {
  const n = Math.max(5, Math.round((Math.abs(ate - de) * ilha.r) / 8))
  const rumo = (k) => mistura(de, ate, k / n)
  return [...Array.from({ length: n + 1 }, (_, k) => ilha.beira(rumo(k), 0.98)), ...Array.from({ length: n + 1 }, (_, k) => ilha.dentro(rumo(n - k), 0.6))]
}

/** O lado livre da ilha: o mais longe das pontes que chegam nela, com mar até o fim do mapa para o píer. */
export function ladoLivre(estado, ilha, chega) {
  const noMapa = (a) => ilha.beira(a, 1, 20).every((v, eixo) => v > 1 && v < [estado.largura, estado.altura][eixo] - 1)
  const longe = (a) => Math.min(...chega.map((c) => afasta(a, c)))
  const rumos = Array.from({ length: 24 }, (_, v) => (v / 24) * VOLTA)
  const cabem = rumos.filter(noMapa)
  if (!chega.length) return (cabem.length ? cabem : rumos)[Math.floor(ilha.k * 7) % (cabem.length || 24)]
  return (cabem.length ? cabem : rumos).sort((a, b) => longe(b) - longe(a))[0]
}

/** O rumo da rua que desce ao mar. */
export const ladoDaVila = (estado, i, chega) => (i.oca ? i.cheio : ladoLivre(estado, i, chega))
/** O cais vai mais para um lado dessa rua: sobra a frente de um armazém. Em ilha pequena não cabe. */
export function caisDaVila(obra, i, livre) {
  if (i.r > 18) obra.gesto(porCais(obra.e, [-5, 3, 11, 19].map((u) => i.beira(livre + u / i.largo(livre))), { feitio: 'cais' }))
}

/**
 * A vila: a rua do meio até o mar, o píer, o cais se a ilha é grande, e as casas em volta. Na cidade `cheia` as casas se
 * apertam e o cais já está lá.
 */
export function vilaNaIlha(obra, { ilha: i, k, chega, semente, q, mexido = false, cheia = false }) {
  const { gesto } = obra
  const livre = ladoDaVila(obra.e, i, chega)
  const paleta = PALETAS_DAS_VILAS[k % PALETAS_DAS_VILAS.length]
  const escolhas = cheia ? { tamanho: 0.1, aperto: 1 } : { tamanho: 0.12, aperto: 0.78 + q(190 + k) * 0.4, torto: 0.6 }
  if (i.espinha) gesto(porRuaNaAgua(obra.e, i.espinha, { largura: 2.5, chao: 'cascalho' }))
  gesto(porRuaNaAgua(obra.e, [i.miolo, i.beira(livre, 1, -1.5)], { largura: 2.5, chao: 'cascalho' }))
  if (!cheia) caisDaVila(obra, i, livre)
  const pier = (a, f = 1) => gesto(porCais(obra.e, [i.beira(a, 1, -1), i.beira(a, 1, (11 + q(180 + k) * 5) * f)], { feitio: 'pier' }))
  let feito = pier(livre + 0.1)
  // Ilha mexida pode ter o melhor lado tomado: nenhuma vila fica sem onde encostar o barco.
  if (mexido) for (let v = 1; v < 24 && feito.id === undefined; v += 1) feito = pier(i.porta(livre + 0.1 + (v % 2 ? 1 : -1) * Math.ceil(v / 2) * 0.26), 0.8)
  if (i.oca) for (const [de, ate] of [[-1, 0], [0, 1]]) gesto(porBairro(obra.e, setorDoAnel(i, i.cheio + de * i.abre, i.cheio + ate * i.abre), { semente: semente + 10 + k * 40 + de, paleta, escolhas }))
  else gesto(porBairro(obra.e, i.contorno(22, 0.96), { semente: semente + 10 + k, paleta, escolhas }))
}

/** Farol ou ruína, para a ilha que não tem casas. */
export function marcoNaIlha(obra, { ilha, chega, tipo }) {
  const lugar = ilha.oca || !chega.length ? ilha.miolo : ilha.beira(ladoLivre(obra.e, ilha, chega), tipo === 'farol' ? 0.5 : 0.35)
  return obra.gesto(porMarco(obra.e, tipo, ...lugar))
}

/** Os rumos por onde as ligações chegam nesta ilha. */
export const rumosDasLigas = (ligas, i) => ligas.filter((l) => l.includes(i)).map(([a, b]) => (a === i ? rumoPara(a, b) : rumoPara(b, a)))
