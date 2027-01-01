/**
 * A CIDADE PARA O PINTOR (P30): do mapa do mestre ou do recorte da jogadora sai a mesma forma, só com o que se vê. O que
 * não mudou volta no MESMO objeto: é por ele que se sabe o que repintar.
 */
import { MODELOS, cantosDoLugar, ehMedidaLivre, lugarDaPeca, medidaDoModelo } from '../../regras/cidade/modelos'
import { caixaDosPontos, caixasSeTocam, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { LADO_DO_BLOCO, alcanceDaPeca, lerBlocoDoQuintal, lugarDoBloco } from '../../regras/cidade/blocoDoQuintal'
import { ehMoinho } from '../../regras/cidade/doLugar/grupos'
import { semPlantasNoChaoAberto } from '../../regras/cidade/doLugar/noCavado'
import { quintalQueSeVe } from '../../regras/cidade/doLugar/queSeVe'
import { abrirMoinho, moinhoDaPeca, type Moinho } from '../../regras/cidade/moinho'
import { giroDoMoinho, soAsTintas, tintaQueSeVe, tintasEmNumeros } from '../../regras/cidade/estilo'
import { cantosDoCorpo, type PilhaDeCorpos } from '../../regras/cidade/imperio/corpos'
import { chaoDaRuaPintada, CHAOS_DA_RUA, type ChaoDaRua } from '../../regras/cidade/ruas'
import { FEITIOS_DO_CAIS } from '../../regras/cidade/mar/travessias'
import { DE_PEDRA } from '../../texturas/cidade/branca/rotor'
import { ALCANCE_DA_RUA_NA_AREIA, FOLGA_DA_PINTURA, type CenaDoPintor, type LadosDoMapa, type RuaNoPintor } from '../../texturas/cidade/pintor'
import { FOLGA_DO_MURO_PINTADO } from '../../texturas/cidade/pintorDaMuralha'
import { folgaDoDegrau } from '../../texturas/cidade/pintorDosDegraus'
import { FOLGA_DA_OBRA_PINTADA, obraPintada, type ObraNoPintor } from '../../texturas/cidade/pintorDasObras'
import { aMaisNaLargura, pedacosEmCasas } from '../../regras/cidade/mar/linhaPorTipo'
import { ehChaoDoTerreno } from '../../regras/cidade/emVolta/chaoEmVolta'
import { molhadoDoMapa, mudouOMolhado } from '../../regras/cidade/emVolta/molhado'
import { terrenoDoMapa } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { VETOR_DA_DIRECAO, ventoDoMapa } from '../../lib/ambiente'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { pieceBounds, pontosDoCorredor } from '../../lib/floorSdf'
import { CHAO_DA_MAO } from '../../lib/pinturaDeCima'
import { temMaterial } from '../../lib/terrenoDoChao'
import { corDaHoraDaCena, esticaDaSombra } from '../../regras/luz/corDaHora'
import type { FloorPiece, MapData, Periodo } from '../../types/map'
import type { BlocoDoQuintal, CasaLeve, CasaVista, PecaDoMuro } from '../../types/mapa/cidade'
import type { TipoDaObra } from '../../types/mapa/cidadeDoMar'
import type { TintasDoEstilo } from '../../types/mapa/estiloDaCidade'
import type { ImperioVisto } from '../../types/mapa/imperio'
import type { TerrenoVisto } from '../../types/mapa/terrenoDaCidade'
import type { MoinhoNoPalco, MoinhosParaDesenhar } from './moinhosNoPalco'

export interface CidadeParaDesenhar extends CenaDoPintor {
  /** Px do mapa por casa da grade da cidade. */
  readonly grade: number
  /** Os que giram na tela; ausente = nenhum. O que a jogadora só lembra, e o mestre já tirou, fica parado no azulejo. */
  readonly moinhos?: MoinhosParaDesenhar
}

type NaTela = CasaVista['c']

const daCasa = new WeakMap<CasaLeve, NaTela>()

function naTela(casa: CasaLeve, tinta: number): NaTela {
  const antes = daCasa.get(casa)
  if (antes !== undefined && antes[5] === tinta) return antes
  const nova: NaTela = [casa[1], casa[2], casa[3], casa[4], casa[5], tinta]
  daCasa.set(casa, nova)
  return nova
}

const doMuro = new WeakMap<CasaVista, PecaDoMuro>()

/** A peça de muralha que a jogadora conhece, como o mestre a guarda; `null` = é uma casa. */
function pecaDaVista(vista: CasaVista): PecaDoMuro | null {
  const { c: [x, y, giro], m } = vista
  if (m === undefined) return null
  const [tipo, comprimento, largura, altura] = m
  const peca: PecaDoMuro = doMuro.get(vista) ?? (altura === undefined ? [tipo, x, y, giro, comprimento, largura] : [tipo, x, y, giro, comprimento, largura, altura])
  doMuro.set(vista, peca)
  return peca
}

/** Sem muralha o campo não vem: a cena de antes sai igual. */
const comOMuro = (muro: readonly PecaDoMuro[]): Pick<CenaDoPintor, 'muro'> => (muro.length === 0 ? {} : { muro })

/** As partes dos monumentos e do aqueduto. Fora da capital o campo não vem. */
const comAsPilhas = (pilhas: readonly PilhaDeCorpos[]): Pick<CenaDoPintor, 'pilhas'> => (pilhas.length === 0 ? {} : { pilhas })

/** A grade da cidade, em px do mapa, e os lados dele em casas dela: a rua guardada só vale para as duas iguais. */
interface Medida {
  readonly grade: number
  readonly mapa: LadosDoMapa
}

const mesmaMedida = (a: Medida, b: Medida): boolean => a.grade === b.grade && a.mapa[0] === b.mapa[0] && a.mapa[1] === b.mapa[1]

/** Os pontos da rua vão até o centésimo de casa. */
const FOLGA_DA_BORDA = 0.05

/** A linha cabe no mapa, e a largura dela passa da borda? A que o mestre puxou para fora não se corta. */
function acabaNaBorda(linha: readonly Ponto[], largura: number, [L, A]: LadosDoMapa): boolean {
  const [x0, y0, x1, y1] = caixaDosPontos(linha, -FOLGA_DA_BORDA)
  const passa = largura / 2 - FOLGA_DA_BORDA
  return x0 >= 0 && y0 >= 0 && x1 <= L && y1 <= A && (x0 < passa || y0 < passa || x1 > L - passa || y1 > A - passa)
}

interface DaPeca {
  /** Os pedaços de chão. A rua sem obra é um só. */
  readonly ruas: readonly RuaNoPintor[]
  /** O que dela é ponte, píer, cais ou penhasco. */
  readonly obras: readonly ObraNoPintor[]
}

const NADA_DA_PECA: DaPeca = { ruas: [], obras: [] }
const daPeca = new WeakMap<FloorPiece, DaPeca & { readonly medida: Medida }>()

const emCasas = (pontos: readonly { readonly x: number; readonly y: number }[], grade: number): Ponto[] => pontos.map((p): Ponto => [p.x / grade, p.y / grade])

/** O Caminho com material, em casas da grade da cidade. A peça que não é rua não dá nada. */
function ruasDaPeca(peca: FloorPiece, medida: Medida): DaPeca {
  const antes = daPeca.get(peca)
  if (antes !== undefined && mesmaMedida(antes.medida, medida)) return antes
  const nova = { medida, ...lerAPeca(peca, medida) }
  daPeca.set(peca, nova)
  return nova
}

function lerAPeca(peca: FloorPiece, { grade, mapa }: Medida): DaPeca {
  const { shape, obra } = peca
  if (peca.op !== 'add' || peca.material === undefined || shape.kind !== 'corridor') return NADA_DA_PECA
  const pintada = chaoDaRuaPintada(peca)
  const largura = Math.max(...shape.points.map((p) => p.width)) / grade
  const comum = { largura, terra: peca.material === 'terra-batida', ...(pintada === null ? {} : { pintada, borda: peca.borda ?? 0 }) }
  const comBorda = (linha: readonly Ponto[]): RuaNoPintor => ({ linha, ...comum, ...(pintada !== null && acabaNaBorda(linha, largura, mapa) ? { mapa } : {}) })
  const daRua = emCasas(pontosDoCorredor(shape), grade)
  if (obra === undefined) return { ruas: [comBorda(daRua)], obras: [] }
  const pedacos = pedacosEmCasas(daRua, obra.trechos, grade)
  return {
    ruas: pedacos.flatMap(({ tipo, linha }) => (tipo === null ? [comBorda(linha)] : [])),
    obras: pedacos.flatMap(({ tipo, linha }): ObraNoPintor[] => {
      const qual = tipo === null ? null : obraPintada(tipo)
      const chao = tipo === null ? null : chaoTrocado(tipo, peca.material)
      return tipo === null || qual === null ? [] : [{ tipo: qual, linha, ...(chao === null ? {} : { chao }), largura: largura + aMaisNaLargura(tipo), ...(obra.mar === undefined ? {} : { mar: obra.mar }), ...(obra.lanternas === undefined ? {} : { lanternas: obra.lanternas.map(([x, y]): Ponto => [x / grade, y / grade]) }) }]
    }),
  }
}

/** O chão que o mestre pôs no cais, no píer ou no quebra-mar. O de fábrica já é o do desenho, e volta `null`. */
function chaoTrocado(tipo: TipoDaObra, material: string | undefined): ChaoDaRua | null {
  if (tipo !== 'cais' && tipo !== 'pier' && tipo !== 'quebramar') return null
  return material === FEITIOS_DO_CAIS[tipo].chao ? null : (CHAOS_DA_RUA.find((c) => c === material) ?? null)
}

/** O chão que tapa a rua que já estava lá: a área, o Caminho comum e o buraco. */
const serveDeTampa = (p: FloorPiece): boolean => p.hidden !== true && (p.op === 'subtract' || (temMaterial(p) && chaoDaRuaPintada(p) === null))

const caixaDaPeca = (peca: FloorPiece, grade: number): Caixa => {
  const b = pieceBounds(peca)
  return [b.minX / grade, b.minY / grade, b.maxX / grade, b.maxY / grade]
}

type Tracada = Pick<RuaNoPintor, 'linha' | 'largura'>
const caixaDaRua = ({ linha, largura }: Tracada, folga: number): Caixa => caixaDosPontos(linha, largura / 2 + folga)

type RuasDoChao = Pick<CenaDoPintor, 'ruas' | 'obras' | 'tampas'>
const doChao = new WeakMap<readonly FloorPiece[], { readonly medida: Medida; readonly ruas: RuasDoChao }>()
const comTampas = new WeakMap<RuaNoPintor, RuaNoPintor>()

/** As ruas do térreo na ordem do chão, e o que o mestre pôs por cima das que o pintor desenha. */
function ruasDoChao({ floor, width, height, grid }: Pick<MapData, 'floor' | 'width' | 'height' | 'grid'>, grade: number): RuasDoChao {
  const medida: Medida = { grade, mapa: [(width * grid) / grade, (height * grid) / grade] }
  const antes = doChao.get(floor)
  if (antes !== undefined && mesmaMedida(antes.medida, medida)) return antes.ruas
  const terreas = floor.filter((p) => (p.piso ?? 0) === 0)
  const tampas = terreas.flatMap((peca, ordem) => (serveDeTampa(peca) ? [{ peca, ordem, caixa: caixaDaPeca(peca, grade) }] : []))
  const usadas = new Set<FloorPiece>()
  const obras = terreas.flatMap((peca) => (peca.obra === undefined ? [] : ruasDaPeca(peca, medida).obras))
  const ruas = terreas.flatMap((peca, ordem) => ruasDaPeca(peca, medida).ruas.flatMap((rua) => {
    if (rua.pintada === undefined || tampas.length === 0) return [rua]
    const caixa = caixaDaRua(rua, 0)
    const porCima = tampas.filter((t) => t.ordem > ordem && caixasSeTocam(t.caixa, caixa))
    if (porCima.length === 0) return [rua]
    for (const { peca: tampa } of porCima) usadas.add(tampa)
    const ids = porCima.map((t) => t.peca.id)
    const guardada = comTampas.get(rua)
    if (guardada?.tampas?.join() === ids.join()) return [guardada]
    const nova = { ...rua, tampas: ids }
    comTampas.set(rua, nova)
    return [nova]
  }))
  const saida: RuasDoChao = { ruas, ...(obras.length === 0 ? {} : { obras }), ...(usadas.size === 0 ? {} : { tampas: { grade, pecas: [...usadas] } }) }
  doChao.set(floor, { medida, ruas: saida })
  return saida
}

/** O chão que o mestre pôs à mão. O pedaço que fica no piso da caverna não conta: o de baixo já tem a forma inteira. */
function comOChaoDaMao(floor: readonly FloorPiece[], grade: number): Pick<CenaDoPintor, 'chaoDaMao'> {
  const pecas = floor.filter((p) => p.id.startsWith(CHAO_DA_MAO) && pisoDe(p) === 0 && p.hidden !== true && p.naCaverna !== true)
  return pecas.length === 0 ? {} : { chaoDaMao: { grade, pecas } }
}

type MapaDaCidade = Pick<MapData, 'aguas' | 'grid' | 'width' | 'height' | 'floor' | 'cidade' | 'casasVistas' | 'quintalVisto' | 'gradeDasCasas' | 'estiloDasCasas' | 'ambiente'> & Partial<Pick<MapData, 'regions' | 'drawings' | 'texturas' | 'cavernas'>>

type AparenciaPintada = Pick<CidadeParaDesenhar, 'estilo' | 'moinhos' | 'imperio'>

/** O de pás paradas não gira na tela: ele já está pintado, com elas, no azulejo. */
const queGira = ({ x, y, tam, rumo, parado }: Pick<Moinho, 'x' | 'y' | 'tam' | 'rumo' | 'parado'>): readonly MoinhoNoPalco[] => (parado ? [] : [{ x, y, tam, giro: giroDoMoinho(x, y), ...(rumo === 0 ? {} : { rumo }) }])
/** A cidade de telhas, sem moinho, sai sem nenhum dos dois campos. */
function aparencia(tintas: TintasDoEstilo | undefined, vento: number | undefined, moinhos: () => readonly MoinhoNoPalco[], imperio: ImperioVisto | undefined): AparenciaPintada {
  const lista = vento === undefined ? [] : moinhos()
  return {
    ...(tintas === undefined ? {} : { estilo: tintas }),
    ...(imperio === undefined ? {} : { imperio: { estilo: imperio.estilo, riqueza: imperio.riqueza } }),
    ...(vento === undefined || lista.length === 0 ? {} : { moinhos: { vento, tinta: (tintas === undefined ? DE_PEDRA : tintasEmNumeros(tintas)).tinta, lista } }),
  }
}

const salasPorGrade = new WeakMap<MapData['regions'], { readonly grade: number; readonly salas: readonly (readonly Ponto[])[] }>()
/** As salas do térreo em casas da cidade, na MESMA lista enquanto as regiões forem as mesmas. */
function salasDoTerreo(regions: MapData['regions'], grade: number): readonly (readonly Ponto[])[] {
  const antes = salasPorGrade.get(regions)
  if (antes !== undefined && antes.grade === grade) return antes.salas
  const salas = regions.filter((r) => pisoDe(r) === 0).map((r) => r.points.map((p): Ponto => [p.x / grade, p.y / grade]))
  salasPorGrade.set(regions, { grade, salas })
  return salas
}

/** O terreno em volta, com o vento da cena, e o mar e as salas em que a areia não entra. Só onde o mapa tem a peça de chão dele. */
function comOTerreno(map: MapaDaCidade, grade: number, visto: TerrenoVisto | undefined): Pick<CenaDoPintor, 'terreno' | 'molhado' | 'salas'> {
  if (visto === undefined) return {}
  const pecas = map.floor.filter((p) => (p.piso ?? 0) === 0 && p.hidden !== true && (p.op === 'subtract' || (p.material !== undefined && ehChaoDoTerreno(p.material))))
  if (!pecas.some((p) => p.op === 'add')) return {}
  // Só a areia corre com o vento: a neve, a mata, o pântano e a terra seca ficam onde estão, e não precisam saber do mar nem das salas.
  const comVento = visto.qual === 'deserto' || visto.qual === 'ferro'
  const molhado = comVento ? molhadoDoMapa(map, grade) : undefined
  const salas = comVento ? salasDoTerreo(map.regions ?? [], grade) : []
  return { ...(salas.length === 0 ? {} : { salas }), ...(molhado === undefined ? {} : { molhado }), terreno: { ...visto, vento: VETOR_DA_DIRECAO[ventoDoMapa(map).direcao], lados: [(map.width * map.grid) / grade, (map.height * map.grid) / grade], grade, pecas } }
}

const temRuaPintada = ({ ruas, obras }: RuasDoChao): boolean => obras !== undefined || ruas.some((r) => r.pintada !== undefined)

/** O sol baixo da tarde estica a sombra da cidade, na medida da cor da hora dela. */
export function solDaCidade(map: Pick<MapData, 'cidade' | 'estiloDasCasas'>, periodo: Periodo | undefined): Pick<CenaDoPintor, 'estica'> {
  const quanto = periodo === 'tarde' ? corDaHoraDaCena(map) : 0
  return quanto === 0 ? {} : { estica: esticaDaSombra(quanto) }
}

/** `null` = nenhuma casa, muralha, quintal nem rua para desenhar. `periodo` = a hora da cena; ausente = a luz do dia. */
export function cidadeDoMapa(map: MapaDaCidade, periodo?: Periodo): CidadeParaDesenhar | null {
  const sol = solDaCidade(map, periodo)
  const { cidade } = map
  if (cidade !== undefined) {
    // A casa aberta que o mestre cobriu de novo volta ao pintor como o telhado que ela era.
    const cobertas = (cidade.abertas ?? []).filter((a) => a.telhado === 'fechado').map((a) => a.c)
    const casas = cobertas.length === 0 ? cidade.casas : [...cidade.casas, ...cobertas]
    const ruas = ruasDoChao(map, cidade.grade)
    const muro = (cidade.muralhas ?? []).flatMap((m) => m.pecas)
    if (casas.length === 0 && muro.length === 0 && (cidade.obras ?? []).length === 0 && cidade.quintal.length === 0 && !temRuaPintada(ruas)) return null
    const { estilo, moinhos } = cidade
    const tinta = tintaQueSeVe(cidade)
    const cara = aparencia(estilo === undefined ? undefined : soAsTintas(estilo), moinhos?.vento, () => (moinhos?.lugares ?? []).map(abrirMoinho).flatMap(queGira), cidade.imperio)
    return { grade: cidade.grade, casas: casas.map((c) => naTela(c, tinta(c))), quintal: semPlantasNoChaoAberto(quintalQueSeVe(cidade), map, cidade), ...comOMuro(muro), ...comAsPilhas(cidade.obras ?? []), ...ruas, ...comOChaoDaMao(map.floor, cidade.grade), ...cara, ...comOTerreno(map, cidade.grade, terrenoDoMapa(cidade)), ...sol }
  }
  const { casasVistas = [], quintalVisto = [], estiloDasCasas } = map
  const grade = map.gradeDasCasas ?? map.grid
  const ruas = ruasDoChao(map, grade)
  const doTerreno = comOTerreno(map, grade, estiloDasCasas?.terreno)
  if (casasVistas.length === 0 && quintalVisto.length === 0 && !temRuaPintada(ruas) && doTerreno.terreno === undefined) return null
  const casas = casasVistas.flatMap((v) => (v.m === undefined && v.o === undefined ? [v.c] : []))
  const pilhas = casasVistas.flatMap((v) => (v.o === undefined ? [] : [v.o]))
  const muro = casasVistas.flatMap((v): PecaDoMuro[] => {
    const peca = pecaDaVista(v)
    return peca === null ? [] : [peca]
  })
  const cara = aparencia(estiloDasCasas?.tintas, estiloDasCasas?.vento, () => quintalVisto.flatMap(lerBlocoDoQuintal).map(moinhoDaPeca).flatMap((m) => (m === null ? [] : queGira(m))), estiloDasCasas?.imperio)
  return { grade, casas, quintal: quintalVisto, ...comOMuro(muro), ...comAsPilhas(pilhas), ...ruas, ...comOChaoDaMao(map.floor, grade), ...cara, ...doTerreno, ...sol }
}

export const cantosNaTela = ([x, y, giro, modelo]: NaTela, folga = 0) => cantosDoLugar({ x, y, giro, modelo }, folga)

/** O canto mais longe do centro, na maior das casas, com sobra. */
const RAIO_DA_MAIOR = Math.max(...MODELOS.map(([w, d]) => Math.hypot(w, d) / 2)) + 1

/** As casas que podem encostar na beira da caixa de todas: na cidade de 10.000, medir os cantos das do meio era quase todo o custo. */
function naBeira(casas: CenaDoPintor['casas']): CenaDoPintor['casas'] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  let maior = RAIO_DA_MAIOR
  for (const [x, y, , modelo] of casas) {
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
    if (ehMedidaLivre(modelo)) maior = Math.max(maior, Math.hypot(...medidaDoModelo(modelo)) / 2 + 1)
  }
  const R = maior * 2
  return casas.filter(([x, y]) => x < x0 + R || y < y0 + R || x > x1 - R || y > y1 - R)
}

/** Quanto a mais, em volta de cada coisa, a sombra do sol baixo pinta: a do prédio mais alto é a que manda. */
const daSombraComprida = (estica: number): number => (estica - 1) * 4

/** Tudo o que a cidade pinta, em casas; `null` = nada. */
export function caixaDaCidade({ casas, quintal, ruas, obras = [], muro = [], pilhas = [], terreno, estica = 1 }: CenaDoPintor): Caixa | null {
  // As dunas vão até a moldura.
  if (terreno !== undefined) return [0, 0, terreno.lados[0], terreno.lados[1]]
  const pontos = [...naBeira(casas).flatMap((c) => cantosNaTela(c)), ...muro.flatMap((p) => cantosDoLugar(lugarDaPeca(p))), ...pilhas.flatMap((p) => cantosDoCorpo(p[0])), ...quintal.flatMap((b) => cantosDoBloco(b))]
  const caixas = ruas.flatMap((r) => (r.pintada === undefined ? [] : [caixaDaRua(r, FOLGA_DA_RUA_LISA)]))
  for (const o of obras) caixas.push(caixaDaRua(o, FOLGA_DA_OBRA_PINTADA))
  if (pontos.length > 0) caixas.push(caixaDosPontos(pontos, FOLGA_DA_PINTURA + daSombraComprida(estica)))
  return caixas.length === 0 ? null : caixaDosPontos(caixas.flatMap(([x0, y0, x1, y1]): Ponto[] => [[x0, y0], [x1, y1]]))
}

function cantosDoBloco(bloco: BlocoDoQuintal): Ponto[] {
  const lugar = lugarDoBloco(bloco.id)
  if (lugar === null) return []
  const [x, y] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  return [[x, y], [x + LADO_DO_BLOCO, y + LADO_DO_BLOCO]]
}

/** De quantos em quantos pontos a rua vira uma caixa: a rua comprida inteira numa só repintaria a cidade toda. */
const PONTOS_POR_CAIXA = 8
/** Quanto a beira da rua ainda pinta para fora dela, em casas. */
const FOLGA_DA_RUA_LISA = 1

const caixasDaRua = (folga: number) => ({ linha, largura }: Tracada): Caixa[] => {
  const caixas: Caixa[] = []
  for (let i = 0; i < linha.length - 1; i += PONTOS_POR_CAIXA) caixas.push(caixaDosPontos(linha.slice(i, i + PONTOS_POR_CAIXA + 1), largura / 2 + folga))
  return caixas
}

const textoDaRua = (r: RuaNoPintor): string => `${r.largura}|${r.pintada ?? String(r.terra)}|${r.borda ?? ''}|${r.tampas?.join() ?? ''}|${r.mapa?.join() ?? ''}|${r.linha.join()}`
const textoDaObra = (o: ObraNoPintor): string => `${o.tipo}|${o.chao ?? ''}|${o.largura}|${o.mar ?? ''}|${o.linha.join()}`
const textoDaTampa = ({ id, shape, op, rotation = 0, modifiers }: FloorPiece): string => JSON.stringify([id, op, rotation, modifiers, shape])

/** O que está numa lista e não na outra. O igual com outro objeto (chegou de novo pela rede) não conta. */
function osDiferentes<T>(antes: readonly T[], depois: readonly T[], chave: (v: T) => string): readonly T[] {
  if (antes === depois) return []
  const [a, b] = [new Set(antes), new Set(depois)]
  const [sairam, chegaram] = [antes.filter((v) => !b.has(v)), depois.filter((v) => !a.has(v))]
  if (sairam.length === 0 && chegaram.length === 0) return []
  const [ka, kb] = [new Set(sairam.map(chave)), new Set(chegaram.map(chave))]
  return [...sairam.filter((v) => !kb.has(chave(v))), ...chegaram.filter((v) => !ka.has(chave(v)))]
}

const diferentes = <T>(antes: readonly T[], depois: readonly T[], chave: (v: T) => string, caixas: (v: T) => Caixa[]): Caixa[] => osDiferentes(antes, depois, chave).flatMap(caixas)

/** O arco, a torre do sino e o moinho são do quintal e ficam no andar dos telhados. */
const sobeAoTelhado = (b: BlocoDoQuintal): boolean => lerBlocoDoQuintal(b).some((p) => p.tipo === 'arco' || (p.tipo === 'objeto' && (p.peca === 'campanario' || ehMoinho(p.peca))))
/** Em volta do moinho que passa a girar na tela, ou volta a ficar parado no azulejo, em casas. */
const FOLGA_DO_MOINHO = 32

type CenaComMoinhos = CenaDoPintor & Pick<CidadeParaDesenhar, 'moinhos'>

const SEM_MURO: readonly PecaDoMuro[] = []
const SEM_OBRAS: readonly ObraNoPintor[] = []
const SEM_PILHAS: readonly PilhaDeCorpos[] = []
const SEM_SALAS: readonly (readonly Ponto[])[] = []
/** Quanto a sombra de um corpo cresce com a altura dele, em casas. */
const SOMBRA_POR_ALTURA = 0.6

/** Até onde a areia sente uma casa que nasceu, em casas. */
const FOLGA_DA_AREIA = 16
/** Quanto uma peça do quintal passa do bloco dela, em casas: a tira de roça, a maior de todas. */
const ALCANCE_DO_QUINTAL = 6.5

export interface CaixasMudadas {
  readonly terreno: readonly Caixa[]
  readonly rua: readonly Caixa[]
  readonly telhado: readonly Caixa[]
  readonly quintal: readonly Caixa[]
}

/** Onde repintar entre duas cenas. A casa muda também o quintal: a terra em volta dela é pisada. */
export function caixasMudadas(antes: CenaComMoinhos, depois: CenaComMoinhos): CaixasMudadas {
  // A cor de fora e o sol estão em tudo: a cidade inteira se repinta.
  if (JSON.stringify([antes.estilo, antes.imperio, antes.terreno, antes.estica]) !== JSON.stringify([depois.estilo, depois.imperio, depois.terreno, depois.estica])) {
    const tudo = [antes, depois].flatMap((c): Caixa[] => {
      const caixa = caixaDaCidade(c)
      return caixa === null ? [] : [caixa]
    })
    return { terreno: tudo, rua: tudo, telhado: tudo, quintal: tudo }
  }
  const [estica, aMais] = [depois.estica ?? 1, daSombraComprida(depois.estica ?? 1)]
  const casas = diferentes(antes.casas, depois.casas, (c) => c.join(), (c) => [caixaDosPontos(cantosNaTela(c), FOLGA_DA_PINTURA + aMais)])
  const blocos = osDiferentes(antes.quintal, depois.quintal, (b) => `${b.id}|${b.p}`)
  const caixasDoBloco = (b: BlocoDoQuintal): Caixa[] => {
    const cantos = cantosDoBloco(b)
    // O navio passa mais que a roça, e só ele: a cidade sem mar repinta o de sempre.
    const alcance = lerBlocoDoQuintal(b).reduce((maior, p) => (p.tipo === 'objeto' ? Math.max(maior, alcanceDaPeca(p.peca, p.tam)) : p.tipo === 'piso' ? Math.max(maior, Math.hypot(p.w, p.d) / 2 + 1) : maior), ALCANCE_DO_QUINTAL)
    return cantos.length === 0 ? [] : [caixaDosPontos(cantos, alcance)]
  }
  const quintal = blocos.flatMap(caixasDoBloco)
  const altos = blocos.filter(sobeAoTelhado).flatMap(caixasDoBloco)
  if ((antes.moinhos === undefined) !== (depois.moinhos === undefined)) for (const { x, y } of (antes.moinhos ?? depois.moinhos)?.lista ?? []) altos.push(caixaDosPontos([[x, y]], FOLGA_DO_MOINHO))
  const muro = diferentes(antes.muro ?? SEM_MURO, depois.muro ?? SEM_MURO, (p) => p.join(), (p) => [caixaDosPontos(cantosDoLugar(lugarDaPeca(p)), FOLGA_DO_MURO_PINTADO + aMais + (p[6] === undefined ? 0 : folgaDoDegrau(p[6])))])
  const encostas = [...(antes.muro ?? SEM_MURO), ...(depois.muro ?? SEM_MURO)].some((p) => p[6] !== undefined) ? muro : []
  const pilhas = diferentes(antes.pilhas ?? SEM_PILHAS, depois.pilhas ?? SEM_PILHAS, (p) => p.join('|'), (p) => [caixaDosPontos(cantosDoCorpo(p[0]), FOLGA_DO_MURO_PINTADO + SOMBRA_POR_ALTURA * estica * Math.max(...p.map((c) => c[7])))])
  const ruas = diferentes(antes.ruas, depois.ruas, textoDaRua, caixasDaRua(FOLGA_DA_PINTURA))
  // A ponta da obra repinta também a rua que chega nela pela areia.
  const obras = diferentes(antes.obras ?? SEM_OBRAS, depois.obras ?? SEM_OBRAS, textoDaObra, caixasDaRua(ALCANCE_DA_RUA_NA_AREIA))
  const [a, b] = [antes, depois].map((c) => c.ruas.filter((r) => r.pintada !== undefined))
  const daMao = diferentes(antes.chaoDaMao?.pecas ?? [], depois.chaoDaMao?.pecas ?? [], textoDaTampa, (p) => [caixaDaPeca(p, (depois.chaoDaMao ?? antes.chaoDaMao)?.grade ?? 1)])
  const grade = depois.tampas?.grade ?? antes.tampas?.grade ?? 1
  const tampas = diferentes(antes.tampas?.pecas ?? [], depois.tampas?.pecas ?? [], textoDaTampa, (p) => [caixaDaPeca(p, grade)])
  // A duna e a areia da rua medem a distância até a cidade: mudou uma casa, muda a areia em volta dela.
  const comAreia = (caixas: readonly Caixa[]): readonly Caixa[] => (depois.terreno === undefined ? caixas : caixas.map(([x0, y0, x1, y1]): Caixa => [x0 - FOLGA_DA_AREIA, y0 - FOLGA_DA_AREIA, x1 + FOLGA_DA_AREIA, y1 + FOLGA_DA_AREIA]))
  const doMar = depois.terreno === undefined ? [] : mudouOMolhado(antes.molhado, depois.molhado)
  const salas = depois.terreno === undefined ? [] : diferentes(antes.salas ?? SEM_SALAS, depois.salas ?? SEM_SALAS, (s) => s.join('|'), (s) => [caixaDosPontos(s, 1)])
  const doQuintal = comAreia([...daMao, ...casas, ...quintal, ...ruas, ...obras, ...doMar, ...(depois.terreno === undefined ? encostas : [...muro, ...pilhas])])
  return { terreno: depois.terreno === undefined ? [] : doQuintal, rua: [...diferentes(a, b, textoDaRua, caixasDaRua(FOLGA_DA_RUA_LISA)), ...tampas], telhado: [...casas, ...muro, ...pilhas, ...altos, ...doMar], quintal: salas.length === 0 ? doQuintal : [...doQuintal, ...salas] }
}
