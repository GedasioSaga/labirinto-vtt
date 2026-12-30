/**
 * A PLANTA DO ARQUIPÉLAGO (P46): a ilha grande com a cidade, e em volta ilhas de vila, de farol e de ruína, ligadas por ponte ou por
 * barco. A comum é a do protótipo aprovado (`docs/design/cidades/fonte/arquipelago.js`); a cheia faz as mesmas ilhas crescerem até a
 * terra comportar as casas pedidas (`ilhas/arquipelagoCheio.js`). Pura.
 */
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { EscolhasDasIlhas, TerraDoMar } from '../../../types/mapa/cidadeDoMar'
import { comprimento, mistura, sorte, type Ponto } from '../contas'
import { comecarODesenho, secoNoCampo, type DesenhoDoMar } from '../mar/desenho'
import { ILHAS_DE_FABRICA, marEntreElas, quantasIlhas } from '../mar/escolhas'
import { VOLTA, afasta, alcanceDaIlha, type Ilha } from '../mar/ilhas/formas'
import { travessiaDaRua, trocarALigacao, type Travessia } from '../mar/ilhas/ligacao'
import { PEQUENA_PARA_CASAS, ilhasSemLugar, planoDasIlhas, type LigaDasIlhas, type PlanoDasIlhas } from '../mar/ilhas/plano'
import { caisDaVila, cidadeNaIlha, cidadeNoAnel, ladoDaVila, marcoNaIlha, muroDoAnel, porTerra, rumosDasLigas, vilaNaIlha, type RuaDaIlha, type Sorteio } from '../mar/ilhas/povoar'
import { discoDaCidade } from './disco'
import { CASAS_DA_GRANDE, MURO_DA_CIDADE_GRANDE, parteDasJuntas, planoDoRaio, type PlantaDaCidade, type Terreno } from './plano'

/** A cidade comum do protótipo tem umas tantas casas: é por aí que a cheia começa a medir. */
const CASAS_DA_COMUM = 520
/** Ilha com menos casas que isto é uma vila em volta de uma rua, não uma cidade com anéis. */
const CASAS_DE_UMA_VILA = 260
/** Medido nas cidades prontas: o chão que cada casa toma, contando rua e praça. Na de anéis a praça pesa mais quanto menor ela é. */
const chaoDaVila = (): number => 55
const chaoDaCidade = (raio: number): number => 70 + 1500 / raio
/** A margem em que casa nenhuma nasce. */
const MARGEM = 5
/** Cada volta acerta o tamanho pela conta da anterior; na quarta a sobra já é de poucas casas. */
const VOLTAS_DO_TAMANHO = 4
/** As praças pequenas da ilha que é uma cidade de anéis. */
const LARGOS_DA_ILHA = 2

const roda = <T>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, k) => f(k))

/** `encolhe` diminui também o mar entre as ilhas: é o que falta para o arquipélago caber no maior mapa. */
const medidasDe = (ilhas: EscolhasDasIlhas, cheia: boolean, escala: number, encolhe: number): Parameters<typeof planoDasIlhas>[1] => ({
  quantas: quantasIlhas(ilhas, cheia), arruma: ilhas.arruma, forma: ilhas.forma, principal: ilhas.principal * escala * encolhe, outras: ilhas.outras * escala * encolhe, varia: ilhas.varia, distancia: marEntreElas(ilhas, cheia) * encolhe,
})

interface PlanoDoArquipelago extends PlanoDasIlhas {
  /** As ilhas que são uma vila, na cidade cheia. */
  readonly vilas: ReadonlySet<number>
  /** Que parte do tamanho pedido elas têm: menos que 1 = do tamanho pedido não cabiam no maior mapa. */
  readonly encolhe: number
}

/** A terra da ilha e a volta que a margem dá nela, contando a lagoa ou a baía. */
function medidasDaTerra(ilha: Ilha): { readonly area: number; readonly beira: number } {
  const n = 60
  const { anel } = ilha
  const aneis = [ilha.contorno(n, 1), ...(anel === null ? [] : [roda(n, (k) => anel.dentro((k / n) * VOLTA))])]
  const medidas = aneis.map((p) => p.reduce((soma, [x, y], k) => {
    const [u, v] = p[(k + 1) % p.length]
    return { area: soma.area + (x * v - y * u) / 2, volta: soma.volta + comprimento(u - x, v - y) }
  }, { area: 0, volta: 0 }))
  const [fora, dentro = 0] = medidas.map((m) => Math.abs(m.area))
  return { area: fora - dentro, beira: medidas.reduce((s, m) => s + m.volta, 0) }
}

function casasDaIlha(ilha: Ilha, chao: (raio: number) => number): number {
  const { area, beira } = medidasDaTerra(ilha)
  return Math.max(0, area - beira * MARGEM) / chao(Math.sqrt(area / Math.PI))
}

/** O tamanho das ilhas que as casas pedem, e quais delas são vilas. A conta é só da terra: as ilhas ganham lugar no mapa uma vez, depois dela. */
function tamanhoDasCasas(semente: number, pedidas: number, ilhas: EscolhasDasIlhas, juntas: number): { readonly escala: number; readonly vilas: ReadonlySet<number> } {
  // Bem espaçadas, as mesmas casas pedem mais terra.
  const casas = pedidas / parteDasJuntas(juntas)
  let escala = Math.sqrt(casas / CASAS_DA_COMUM)
  let vilas: ReadonlySet<number> | null = null
  for (let volta = 0; volta < VOLTAS_DO_TAMANHO; volta += 1) {
    const terras = ilhasSemLugar(semente, medidasDe(ilhas, true, escala, 1), ilhas.semCasa ?? 0)
    const comCasas = terras.ilhas.filter((i) => !terras.semCasa.has(i.k))
    // Quem é vila se decide uma vez só: trocando a cada volta, o tamanho nunca assentava.
    vilas ??= new Set(comCasas.slice(1).filter((i) => casasDaIlha(i, chaoDaCidade) < CASAS_DE_UMA_VILA).map((i) => i.k))
    const deVila = vilas
    const cabem = comCasas.reduce((s, i) => s + casasDaIlha(i, deVila.has(i.k) ? chaoDaVila : chaoDaCidade), 0)
    escala *= Math.sqrt(casas / Math.max(1, cabem))
  }
  return { escala, vilas: vilas ?? new Set() }
}

type PedidoDoArquipelago = Pick<EscolhasDaCidade, 'ilhas' | 'juntas'>

function fazerOPlano(casas: number, { ilhas = ILHAS_DE_FABRICA, juntas }: PedidoDoArquipelago, semente: number, encolhe: number): PlanoDoArquipelago {
  if (casas < CASAS_DA_GRANDE) return { ...planoDasIlhas(semente, medidasDe(ilhas, false, 1, encolhe), ilhas.semCasa), vilas: new Set(), encolhe }
  const { escala, vilas } = tamanhoDasCasas(semente, casas, ilhas, juntas)
  return { ...planoDasIlhas(semente, medidasDe(ilhas, true, escala, encolhe), ilhas.semCasa ?? 0), vilas, encolhe }
}

/** Os três botões do cartão e a busca do tamanho que cabe pedem planos diferentes na mesma volta: guardando um só, cada um era refeito a cada régua. */
const PLANOS_GUARDADOS = 24
const guardados = new Map<string, PlanoDoArquipelago>()

function planoGuardado(casas: number, pedido: PedidoDoArquipelago, semente: number, encolhe: number): PlanoDoArquipelago {
  const chave = JSON.stringify([casas < CASAS_DA_GRANDE ? 0 : casas, pedido.ilhas, pedido.juntas, semente, encolhe])
  let plano = guardados.get(chave)
  if (plano === undefined) {
    plano = fazerOPlano(casas, pedido, semente, encolhe)
    guardados.set(chave, plano)
    const [maisVelho] = guardados.keys()
    if (guardados.size > PLANOS_GUARDADOS) guardados.delete(maisVelho)
  }
  return plano
}

const maiorLado = ({ largura, altura }: PlanoDasIlhas): number => Math.max(largura, altura)

/** Quantas vezes as ilhas do tamanho pedido cabem no maior mapa que existe: com menos que 1, não cabem. */
export const sobraNoMaiorMapa = (casas: number, pedido: PedidoDoArquipelago, semente: number): number => MAP_SIDE_MAX / maiorLado(planoGuardado(casas, pedido, semente, 1))

/** A cada volta em que ainda não coube, encolhe pelo menos isto. */
const PASSO_DO_ENCOLHER = 0.97

/** O plano que nasce. O que não cabe no maior mapa encolhe por igual, ilhas e mar, até caber: cortado na borda, metade das casas sumiria. */
export function planoDoArquipelago(casas: number, pedido: PedidoDoArquipelago, semente: number): PlanoDoArquipelago {
  let plano = planoGuardado(casas, pedido, semente, 1)
  while (maiorLado(plano) > MAP_SIDE_MAX) plano = planoGuardado(casas, pedido, semente, plano.encolhe * Math.min(PASSO_DO_ENCOLHER, MAP_SIDE_MAX / maiorLado(plano)))
  return plano
}

export function terrenoDoArquipelago(casas: number, escolhas: Pick<EscolhasDaCidade, 'ilhas' | 'juntas'>, semente: number): Terreno {
  const { largura, altura } = planoDoArquipelago(casas, escolhas, semente)
  return [largura, altura]
}

export function plantaArquipelago(casas: number, escolhas: EscolhasDaCidade, semente: number): PlantaDaCidade {
  const plano = planoDoArquipelago(casas, escolhas, semente)
  const ilhas = escolhas.ilhas ?? ILHAS_DE_FABRICA
  const desenho = comecarODesenho('agua', plano.largura, plano.altura, escolhas.ruasGrandes ?? 0)
  if (casas >= CASAS_DA_GRANDE) aCheia(desenho, plano, escolhas, ilhas, semente)
  else aComum(desenho, plano, escolhas, ilhas, semente)
  const trocas = trocarALigacao(travessiasDoDesenho(desenho), ilhas.ligacao, 1)
  if (typeof trocas !== 'string') for (const { rua, travessia } of trocas) desenho.trocarTravessia(rua, travessia)
  const planta = desenho.planta()
  const terras = plano.ilhas.flatMap(({ x, y, r, forma, giro, k }): TerraDoMar[] => (forma === 'natural' ? [] : [{ x, y, r, forma, giro, k }]))
  return planta.mar === undefined || terras.length === 0 ? planta : { ...planta, mar: { ...planta.mar, terras } }
}

const travessiasDoDesenho = (desenho: DesenhoDoMar): Travessia<number>[] => desenho.ruas.flatMap((r, k) => travessiaDaRua(k, r.largura, desenho.obraDa(k)))

function aComum(desenho: DesenhoDoMar, { ilhas, ligas, semCasa, mexido }: PlanoDoArquipelago, escolhas: EscolhasDaCidade, { beira, farol }: EscolhasDasIlhas, semente: number): void {
  const q: Sorteio = (k) => sorte(semente, 36, k) - 0.5
  const [grande, ...outras] = ilhas
  for (const i of ilhas) porTerra(desenho, i, i === grande ? 26 : 15, beira !== 'mistura' ? beira : i !== grande && i.r < PEQUENA_PARA_CASAS ? 'falesia' : 'praia')
  // Um lado da ilha grande é de pedra: a areia não dá a volta inteira.
  const deCostas = sorte(semente, 37) * VOLTA
  if (beira === 'mistura' && grande.anel === null) {
    desenho.porContorno([...roda(7, (k) => grande.beira(deCostas + (k - 3) * 0.17, 1.03, q(20 + k) * 4)), grande.beira(deCostas + 0.4, 0.8), grande.beira(deCostas - 0.4, 0.8)], 'terra', 'falesia')
  }
  const ligar = (daCidade: RuaDaIlha): void => ligarAsIlhas(desenho, q, ligas, grande, daCidade)
  const cidade = { ilha: grande, semente, q, escolhas, ligar }
  if (grande.anel === null) cidadeNaIlha(desenho, { ...cidade, outras, daLiga: rumosDasLigas(ligas, grande), deCostas, mexido })
  else cidadeNoAnel(desenho, grande.anel, cidade)

  let faroleiras = 0
  outras.forEach((ilha, k) => {
    const chega = rumosDasLigas(ligas, ilha)
    if (semCasa.has(ilha.k)) {
      const tipo = faroleiras % 2 === 1 ? 'ruina' : 'farol'
      if (farol || tipo === 'ruina') marcoNaIlha(desenho, ilha, chega, tipo)
      faroleiras += 1
    } else vilaNaIlha(desenho, { ilha, k, chega, semente, q, escolhas, mexido, cheia: false })
  })
}

/** As pontes, na ordem do plano: uma com casas, a mais longa de balsa, uma de madeira. */
function ligarAsIlhas(desenho: DesenhoDoMar, q: Sorteio, ligas: readonly LigaDasIlhas[], grande: Ilha, daCidade: RuaDaIlha): void {
  // A ponte com casas vai para a ilha a uma distância que caiba uma rua inteira em cima dela.
  const [deCasas] = ligas.filter(([a]) => a === grande).sort((a, b) => Math.abs(a[2] - 30) - Math.abs(b[2] - 30))
  ligas.forEach((liga, k) => {
    const [a, b] = liga
    const reto = Math.atan2(b.y - a.y, b.x - a.x)
    const [rumo, volta] = [a.porta(reto), b.porta(reto + Math.PI)]
    const [fx, fy] = b.meio(volta)
    const entra: Ponto[] = [b.beira(volta, b.anel === null ? 0.9 : 0.95), [fx + q(70 + k) * 3, fy + q(80 + k) * 3]]
    const largura = b.r > 18 ? 3 : 2.5
    const rua = a === grande ? daCidade(rumo, [grande.beira(rumo, 0.95), ...entra], { largura }) : desenho.porRua([a.meio(rumo), a.beira(rumo, 0.93), ...entra], { largura, chao: 'cascalho' })
    if (rua !== null && liga === deCasas) desenho.trocarTravessia(rua, 'casas')
  })
  // A ilha mais longe vai de balsa: toda carta de arquipélago tem uma.
  const [longe] = travessiasDoDesenho(desenho).filter((t) => t.obra.travessia !== 'casas').sort((a, b) => b.comprida - a.comprida)
  if (longe !== undefined) desenho.trocarTravessia(longe.rua, 'balsa')
  comPonteDeMadeira(desenho)
}

/** A travessia mais curta é de madeira mesmo passando do tamanho em que a rua escolhe sozinha: sem isto quase nenhuma cidade tinha uma. */
function comPonteDeMadeira(desenho: DesenhoDoMar): void {
  const todas = travessiasDoDesenho(desenho)
  if (todas.some((t) => t.tipos.includes('madeira'))) return
  const [curta] = todas.filter((t) => t.obra.travessia === undefined).sort((a, b) => a.comprida - b.comprida)
  if (curta !== undefined) desenho.trocarTravessia(curta.rua, 'madeira')
}

function aCheia(desenho: DesenhoDoMar, { ilhas, ligas, semCasa, vilas }: PlanoDoArquipelago, escolhas: EscolhasDaCidade, { beira, farol }: EscolhasDasIlhas, semente: number): void {
  const q: Sorteio = (k) => sorte(semente, 38, k) - 0.5
  const temAneis = (i: Ilha): boolean => !semCasa.has(i.k) && !vilas.has(i.k)
  ilhas.forEach((i, k) => porTerra(desenho, i, k > 0 ? 20 : 36, beira !== 'mistura' ? beira : k % 3 === 2 ? 'falesia' : 'praia'))

  // Todo cais antes do resto: cada um muda a conta da margem do mapa inteiro.
  const portos = new Map(ilhas.filter(temAneis).flatMap((i) => {
    const porto = portoDaIlha(desenho, i, rumosDasLigas(ligas, i))
    return porto === undefined ? [] : [[i, porto] as const] // as const: o par do Map
  }))
  for (const [i, porto] of portos) {
    const abre = Math.min(0.42, 26 / i.largo(porto))
    desenho.porCais(roda(9, (v) => i.beira(porto + mistura(-abre, abre, v / 8))), 'cais')
  }
  for (const i of ilhas) if (vilas.has(i.k)) caisDaVila(desenho, i, ladoDaVila(desenho, i, rumosDasLigas(ligas, i)))
  ligas.forEach(([a, b], k) => {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const pe = (i: Ilha, para: number): Ponto[] => (temAneis(i) && i.anel === null ? [i.beira(para, 0.72), i.beira(para, 0.93)] : [i.meio(i.porta(para)), i.beira(i.porta(para), 0.93)])
    const rua = desenho.porRua([...pe(a, rumo), ...pe(b, rumo + Math.PI).reverse()], { largura: 3 })
    if (rua !== null && k === 0) desenho.trocarTravessia(rua, 'casas')
  })
  comPonteDeMadeira(desenho)

  const seco = secoNoCampo(desenho.campo())
  let faroleiras = 0
  ilhas.forEach((i, k) => {
    const chega = rumosDasLigas(ligas, i)
    if (semCasa.has(i.k)) {
      const tipo = faroleiras % 2 === 1 ? 'ruina' : 'farol'
      if (farol || tipo === 'ruina') marcoNaIlha(desenho, i, chega, tipo)
      faroleiras += 1
      return
    }
    if (vilas.has(i.k)) {
      vilaNaIlha(desenho, { ilha: i, k, chega, semente: semente + 500, q, escolhas, mexido: true, cheia: true })
      return
    }
    // A cidade de anéis chega à ponta mais longe da ilha: o que cair na água não nasce.
    const disco = discoDaCidade({ plano: { ...planoDoRaio(alcanceDaIlha(i) * 0.97, escolhas), largos: LARGOS_DA_ILHA }, meio: [i.x, i.y], terreno: [desenho.largura, desenho.altura], escolhas, semente: semente + k * 1000, seco })
    for (const { traco, ...jeito } of disco.ruas) desenho.porRua(traco, jeito)
    if (escolhas.muralhas > 0 && k === 0) porMuroDaIlha(desenho, i)
    for (const bairro of disco.bairros) desenho.porBairro(bairro)
    const porto = portos.get(i)
    if (porto === undefined) return
    const naBorda = (u: number): number => porto + u / i.largo(porto)
    for (const u of [-15, 1, 16]) desenho.porCais([i.beira(naBorda(u), 1, -1), i.beira(naBorda(u), 1, 23 + q(60 + k * 3 + u) * 8)], 'pier')
  })
}

function porMuroDaIlha(desenho: DesenhoDoMar, i: Ilha): void {
  if (i.anel !== null) {
    desenho.porMuro(muroDoAnel(i, i.anel), MURO_DA_CIDADE_GRANDE, 'torre')
    return
  }
  const p = i.contorno(Math.max(26, Math.round(alcanceDaIlha(i) / 6)), 1, -5.5)
  desenho.porMuro([...p, p[0]], MURO_DA_CIDADE_GRANDE, 'beira')
}

/** O rumo do cais: o mais longe das pontes, com mar até o fim do mapa; na ilha em anel, o lado cheio. */
function portoDaIlha({ largura, altura }: Pick<DesenhoDoMar, 'largura' | 'altura'>, i: Ilha, chega: readonly number[]): number | undefined {
  if (i.anel !== null) return i.anel.cheio
  const noMapa = (a: number): boolean => {
    const [x, y] = i.beira(a, 1, 26)
    return x > 2 && y > 2 && x < largura - 2 && y < altura - 2
  }
  const longe = (a: number): number => Math.min(VOLTA, ...chega.map((c) => afasta(a, c)))
  return roda(30, (v) => (v / 30) * VOLTA).filter(noMapa).sort((a, b) => longe(b) - longe(a))[0]
}
