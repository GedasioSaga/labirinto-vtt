/**
 * A CIDADE NO MAPA (P30): lê do mapa o que o gesto do bairro precisa saber, faz a conta e devolve o mapa com a cidade e o
 * chão trocados juntos. A conta corre no worker (`conta.worker.ts`) ou aqui mesmo, com o mesmo resultado. Pura.
 */
import { pisoDe } from '../../lib/pisos'
import { chaoLimpoDaFesta } from '../populacao/enfeites/chaoLimpo'
import type { Agua, FloorPiece, MapData } from '../../types/map'
import type { TempestadeDeFerro } from '../../types/mapa/ambiente'
import type { CasaLeve, CidadeDoMapa, EscolhasDaCidade } from '../../types/mapa/cidade'
import type { ObraDaRua } from '../../types/mapa/cidadeDoMar'
import { casasAbertas, comAsCasasFechadas, semAsCasasAbertas } from './abertas'
import { ehDaPraca } from './becos'
import { gravarQuintal, type PecaDoQuintal } from './blocoDoQuintal'
import { blocosDepoisDoGesto, zonaDoQuintal } from './blocosDoGesto'
import type { Caixa } from './contas'
import { fazerGesto, type GestoDaCidade, type GestoPedido } from './gestos'
import { escolhasDosMoinhosDaqui } from './gestosDosMoinhos'
import { MARCAS, MARCA_ABERTA, N, PORTAO, TORRE } from './modelos'
import { temMoinhoDaMao } from './moinho'
import { mesmasMuralhas } from './muralha'
import type { IlhaMexida } from './mar/ilhas/mexida'
import { comAIlha, comAsAssinaturas, medidaDoMar, prendeOGiro } from './mar/ilhas/noMapa'
import { ehOCanal, marComTerra, obstaculosDoCampo, obstaculosDoMapa } from './obstaculos'
import { comAsMuralhas, comAsPortas, type PortasDoGesto } from './portoes'
import { ESCOLHAS_DA_CIDADE } from './pronta/escolhas'
import { semMarcaNaPecaNova } from './pecasDaPraca'
import { aindaEComoNasceu, marcaDaCidade } from './pronta/lugar'
import { enfeitesDoImperio } from './imperio/escolhas'
import { mesmasObras } from './imperio/pilhasDaCidade'
import { comOChaoEmVolta } from './emVolta/chaoEmVolta'
import { comATempestade, naAreiaDeFerro, tempestadeSoNoFerro } from './emVolta/tempestade'
import { comAsPortasDeAntes, comOQueHaNosMonumentos, prendeOGiroDoMonumento } from './imperio/levarJunto'
import { monumentosDePe } from './imperio/monumentos'
import { comAsPortasDasObras, semAsPortasDasObras } from './imperio/portasDasObras'
import { pilhasDaCapital } from './imperio/vidaDoImperio'
import { aguasDeDentro } from './mar/aguasDeDentro'
import { comOsMarcos, marcosDoMapa } from './pronta/marDaObra'
import type { MarcoDaPlanta } from './pronta/plano'
import { quintalDaCidade } from './quintal'
import { ruasDoMapa, serveDeRua } from './ruas'
import type { Barrado, CenaDaCidade, MarDaCena } from './terreno'
import { doConstrutor, soOConstrutor } from '../construtor/quintal'

export interface RespostaDaCidade {
  /** `null` = a cena ficou sem bairro e sem muralha. */
  readonly cidade: CidadeDoMapa | null
  readonly ruasNovas: readonly FloorPiece[]
  readonly ruasTrocadas: readonly FloorPiece[]
  /** O que mudou na água de uma rua que continua no lugar. `null` = ela voltou a ser chão inteiro. */
  readonly obras?: readonly (readonly [id: string, obra: ObraDaRua | null])[]
  readonly ruasQueSaem: readonly string[]
  readonly nasceram: number
  readonly sairam: number
  readonly avisos: readonly string[]
  /** O bairro que o gesto criou ou mexeu, e quantos pátios couberam nele. */
  readonly bairro?: number
  readonly patios: number
  /** Quantos ele tinha antes de o mestre desligar o Pátio. */
  readonly patiosDeAntes?: number
  /** O mestre ligou o Campo em volta e nada nasceu: não há grama ali. */
  readonly semCampo?: true
  /** A muralha que o gesto criou ou mexeu, e o que ela tem agora. */
  readonly muralha?: { readonly id: number; readonly torres: number; readonly portoes: number }
  /** O gesto mudou a terra do mar: a água e o que há na ilha mudam no mesmo passo. */
  readonly ilha?: IlhaMexida
  /** Os faróis que o gesto pôs. */
  readonly marcos?: readonly MarcoDaPlanta[]
  /** Ausente = nenhum portão nasceu, andou ou saiu. */
  readonly portas?: PortasDoGesto
  /** Até onde o gesto pode ter mudado alguma coisa. Ausente = a cidade toda. */
  readonly mexida?: Caixa
  /** Só o quintal se refez: bairros e casas são os do mapa. */
  readonly soOQuintal?: true
  /** O estilo ou os moinhos: a cidade do botão continua sendo a do botão, com outra cara. */
  readonly soAparencia?: true
  /** O gesto não mudou nada: nenhum passo no desfazer. */
  readonly igual: boolean
}

const fixas = new WeakMap<CasaLeve, CasaLeve>()

/** A casa aberta na conta do gesto: o telhado que ela era, com a marca de quem não sai do lugar. */
function casaFixa(c: CasaLeve): CasaLeve {
  const pronta = fixas.get(c)
  if (pronta !== undefined) return pronta
  const fixa: CasaLeve = [c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[MARCAS] | MARCA_ABERTA]
  fixas.set(c, fixa)
  return fixa
}

/** O mar do mapa na medida da cidade. */
export function marDaCena(agua: Agua, map: Pick<MapData, 'width' | 'height' | 'grid' | 'cidade'>, grade: number): MarDaCena {
  const armazens = map.cidade?.pronta?.escolhas.costa?.armazens ?? undefined
  const enfeites = map.cidade?.mar
  const doCanal = ehOCanal(map, agua) ? { deCais: true } as const : {} // as const: o campo é `true`, e não um boolean qualquer
  return { ...medidaDoMar(agua, map, grade), ...doCanal, ...(armazens === undefined ? {} : { armazens }), ...(enfeites === undefined ? {} : { enfeites }) }
}

/** As escolhas da cidade com o estilo, os moinhos, as luzes e a cor da hora que ela tem agora. Os que não há saem: o arquivo da cidade de telhas não muda. */
export function comAAparencia(escolhas: EscolhasDaCidade, { estilo, moinhos, luzes, ruasAcesas, corDaHora, terreno, imperio }: Pick<CidadeDoMapa, 'estilo' | 'moinhos' | 'luzes' | 'ruasAcesas' | 'corDaHora' | 'terreno' | 'imperio'>): EscolhasDaCidade {
  const { estilo: _estilo, moinhos: _moinhos, luzes: _luzes, ruasAcesas: _ruas, corDaHora: _cor, terreno: _terreno, ...resto } = escolhas
  return { ...resto, ...(terreno === undefined ? {} : { terreno }), ...(imperio === undefined || resto.imperio === undefined ? {} : { imperio: { ...resto.imperio, ...enfeitesDoImperio(imperio) } }), ...(estilo === undefined ? {} : { estilo }), ...(moinhos === undefined ? {} : { moinhos: escolhasDosMoinhosDaqui({ moinhos }) }), ...(luzes === undefined ? {} : { luzes }), ...(ruasAcesas === undefined ? {} : { ruasAcesas }), ...(corDaHora === undefined ? {} : { corDaHora }) }
}

/** O que o mestre muda sem mover casa: o estilo, os moinhos e o terreno em volta. Só os que há. */
export const aparenciaDe = ({ estilo, moinhos, emVolta }: Pick<CenaDaCidade, 'estilo' | 'moinhos' | 'emVolta'>): Pick<CidadeDoMapa, 'estilo' | 'moinhos' | 'terreno'> => ({ ...(emVolta === undefined ? {} : { terreno: emVolta }), ...(estilo === undefined ? {} : { estilo }), ...(moinhos === undefined ? {} : { moinhos }) })

/** O que faz da cidade uma capital, e o castelo da murada. Nada nas outras. */
export function capitalDe({ imperio, monumentos, aquedutos = [] }: Pick<CidadeDoMapa, 'imperio' | 'monumentos' | 'aquedutos'> = {}): Pick<CidadeDoMapa, 'imperio' | 'monumentos' | 'aquedutos'> {
  const dePe = monumentosDePe({ imperio, monumentos })
  if (imperio !== undefined) return { imperio, monumentos: dePe, aquedutos }
  return dePe.length === 0 ? {} : { monumentos: dePe }
}

/** O que está de pé na capital, ou nada. */
export function asObras(cena: CenaDaCidade): Pick<CidadeDoMapa, 'obras'> {
  const obras = pilhasDaCapital(cena)
  return obras.length === 0 ? {} : { obras }
}

export function cenaDoMapa(map: MapData): CenaDaCidade {
  const { cidade } = map
  const grade = cidade?.grade ?? map.grid
  const bairros = cidade?.bairros ?? []
  const abertas = casasAbertas(map)
  const casas = cidade?.casas ?? []
  // As abertas entram fechadas: a sala, os móveis e o que há nelas não barram a casa vizinha.
  const semAsAbertas = comAsCasasFechadas(map, abertas)
  const fechado = { ...semAsAbertas, walls: semAsPortasDasObras(semAsAbertas.walls) }
  const muralhas = cidade?.muralhas ?? []
  const portoes = new Set(muralhas.flatMap((m) => m.portoes.map(([id]) => id)))
  const mar = marComTerra(map)
  const limpas = chaoLimpoDaFesta(map)
  const daMao = cidade?.construtor === undefined ? undefined : doConstrutor(cidade.construtor)
  // A praça e a plantação que ele desenhou seguram casa, horta e copa das outras ferramentas.
  const comAsAreas = (b: Barrado): Barrado => (daMao === undefined || daMao.areas.length === 0 ? b : { ...b, areas: [...b.areas, ...daMao.areas.map(({ p }) => ({ p }))] })
  return {
    ...(daMao === undefined ? {} : { doConstrutor: daMao, aguasDeDentro: aguasDeDentro(map, grade) }), ...(cidade?.tirado === undefined ? {} : { tirado: cidade.tirado }),
    ...(limpas.length === 0 ? {} : { limpas }),
    ...(mar === undefined ? {} : { mar: marDaCena(mar, map, grade) }),
    ...aparenciaDe({ estilo: cidade?.estilo, moinhos: cidade?.moinhos }), ...(cidade?.terreno === undefined ? {} : { emVolta: cidade.terreno }), ...(cidade?.pronta === undefined ? {} : { sementeDaCidade: cidade.pronta.semente }), ...capitalDe(cidade),
    grade, bairros, proximo: cidade?.proximo ?? 1, casas: abertas.length === 0 ? casas : [...casas, ...abertas.map((a) => casaFixa(a.c))],
    ruas: ruasDoMapa(map, bairros, grade), barrado: comAsAreas(obstaculosDoMapa(fechado, grade)),
    terreno: {
      largura: (map.width * map.grid) / grade, altura: (map.height * map.grid) / grade,
      chao: map.floor.filter((p) => pisoDe(p) === 0 && p.hidden !== true && !serveDeRua(p) && p.obra === undefined), barrado: comAsAreas(obstaculosDoCampo(fechado, grade)),
    },
    ...(muralhas.length === 0 ? {} : { muralhas, portas: map.walls.filter((w) => portoes.has(w.id)).map(({ id, x1, y1, x2, y2 }) => ({ id, x1, y1, x2, y2 })) }),
  }
}

/** A cena como ela vai ao worker: em texto custa à página metade do que custava copiada como objeto. */
export const cenaEmTexto = (map: MapData): string => JSON.stringify(cenaDoMapa(map))

/** O gesto sobre este mapa. `null` = a rua que ele muda não está mais aqui. */
export function gestoNoMapa(map: MapData, pedido: GestoPedido): GestoDaCidade | null {
  const marcos = () => marcosDoMapa(map, map.cidade?.grade ?? map.grid).map(({ marco }) => marco)
  switch (pedido.tipo) {
    case 'mudarRua': {
      const peca = map.floor.find((p) => p.id === pedido.id)
      return peca === undefined ? null : { ...pedido, peca }
    }
    case 'moverIlha': return (pedido.giro ?? pedido.giroAte) !== undefined && prendeOGiro(map, pedido.em) ? { ...pedido, naoGira: true } : pedido
    case 'mudarMonumento': return (pedido.muda.giro ?? pedido.muda.gira) !== undefined && prendeOGiroDoMonumento(map, pedido.id) ? { ...pedido, naoGira: true } : pedido
    case 'refazerIlha': return { ...pedido, semente: map.cidade?.pronta?.semente ?? 1, escolhas: map.cidade?.pronta?.escolhas ?? ESCOLHAS_DA_CIDADE, marcos: marcos() }
    case 'puxarABeira':
    case 'porFarol':
    case 'apagarIlha': return { ...pedido, marcos: marcos() }
    default: return pedido
  }
}

/** O que a muralha do gesto tem agora, para o recado. */
function contarAMuralha(cena: CenaDaCidade, id: number | undefined): Pick<RespostaDaCidade, 'muralha'> {
  const muralha = cena.muralhas?.find((m) => m.id === id)
  if (muralha === undefined) return {}
  const quantas = (qual: number): number => muralha.pecas.filter(([tipo]) => tipo === qual).length
  return { muralha: { id: muralha.id, torres: quantas(TORRE), portoes: quantas(PORTAO) } }
}

/** A cidade desta cena, com este quintal, pronta para entrar no mapa. Quem mexe na cena grava por aqui: a capital não perde os monumentos, nem o porto o farol. */
export function cidadeComQuintal(cena: CenaDaCidade, pecas: readonly PecaDoQuintal[]): CidadeDoMapa {
  const { grade, proximo, bairros, casas, muralhas = [] } = cena
  return { grade, proximo, bairros, casas, quintal: gravarQuintal(pecas), ...(muralhas.length === 0 ? {} : { muralhas }), ...aparenciaDe(cena), ...capitalDe(cena), ...asObras(cena) }
}

const SO_APARENCIA: ReadonlySet<GestoDaCidade['tipo']> = new Set(['mudarEstilo', 'mudarMoinhos', 'mudarImperio', 'mudarTerreno'])

/** O gesto inteiro: as casas, as ruas, a muralha com os portões e o quintal. */
export function contaDoGesto(antes: CenaDaCidade, gesto: GestoDaCidade): RespostaDaCidade {
  const r = fazerGesto(antes, gesto)
  // A rua puxada depois ganha portão na muralha que já estava lá, mesmo num mapa sem bairro nenhum.
  const { cena, portas } = comAsMuralhas(r.cena)
  const { ruasNovas, ruasTrocadas, ruasQueSaem, nasceram, sairam, avisos, bairro, mexida, obras = [] } = r
  const comum = {
    ruasNovas, ruasTrocadas, ...(obras.length === 0 ? {} : { obras }), ruasQueSaem, nasceram, sairam, avisos, ...(bairro === undefined ? {} : { bairro }), ...(mexida === undefined ? {} : { mexida }), ...(r.ilha === undefined ? {} : { ilha: r.ilha }), ...(r.marcos === undefined ? {} : { marcos: r.marcos }),
    ...contarAMuralha(cena, r.muralha), ...(portas === undefined ? {} : { portas }), igual: cena === antes && portas === undefined,
  }
  const { bairros, casas, muralhas = [] } = cena
  // A ilha com anotação segura a cidade: a única ilha, virada em mata, ainda é dela. O moinho que o mestre pôs num campo vazio, também.
  if (!temMoinhoDaMao(cena) && bairros.length === 0 && casas.length === 0 && muralhas.length === 0 && (cena.monumentos ?? []).length === 0 && (comum.ilha?.terras ?? cena.mar?.enfeites?.terras ?? []).length === 0) return { ...comum, cidade: null, patios: 0 }
  const quintal = quintalDaCidade(cena, mexida === undefined ? undefined : zonaDoQuintal(mexida))
  const desligouOPatio = gesto.tipo === 'escolhas' && gesto.muda.patio === false
  const ligouOCampo = (gesto.tipo === 'escolhas' && gesto.muda.campo === true) || (gesto.tipo === 'contornar' && gesto.escolhas.campo === true)
  return { ...comum, ...(ligouOCampo && quintal.noCampo === 0 ? { semCampo: true } : {}), ...(gesto.tipo === 'arredoresMudaram' ? { soOQuintal: true } : {}), ...(SO_APARENCIA.has(gesto.tipo) ? { soAparencia: true } : {}), ...(desligouOPatio ? { patiosDeAntes: quintalDaCidade(antes).patios.get(gesto.bairro) ?? 0 } : {}), cidade: cidadeComQuintal(cena, quintal.pecas), patios: bairro === undefined ? 0 : (quintal.patios.get(bairro) ?? 0) }
}

/** A casa que não mudou continua a MESMA tupla: a resposta do worker chega em cópia, e o desenho só refaz o que é outro. */
function mesmasCasas(antes: readonly CasaLeve[], agora: readonly CasaLeve[]): readonly CasaLeve[] {
  if (antes.length === 0) return agora
  const porNumero = new Map(antes.map((c) => [c[N], c]))
  return agora.map((c) => {
    const velha = porNumero.get(c[N])
    return velha !== undefined && velha.every((v, i) => v === c[i]) ? velha : c
  })
}

const ehRua = (p: FloorPiece): boolean => p.shape.kind === 'corridor' && p.material !== undefined

/**
 * O beco entra debaixo das ruas do mestre: na esquina, o calçamento cobre a ponta de terra dele. A laje da praça entra por cima
 * das que se cruzam nela, qualquer que seja o chão delas. A rua puxada entra por cima, e a mudada fica no lugar.
 */
export function comAsRuas(floor: FloorPiece[], { cidade, ruasNovas, ruasTrocadas, ruasQueSaem }: Pick<RespostaDaCidade, 'ruasNovas' | 'ruasTrocadas' | 'ruasQueSaem'> & { readonly cidade: Pick<CidadeDoMapa, 'bairros'> | null }): FloorPiece[] {
  if (ruasNovas.length === 0 && ruasTrocadas.length === 0 && ruasQueSaem.length === 0) return floor
  const saem = new Set(ruasQueSaem)
  const trocadas = new Map(ruasTrocadas.map((p) => [p.id, p]))
  const deAntes = new Set(floor.map((p) => p.id))
  const ficam = [...floor.filter((p) => !saem.has(p.id)).map((p) => trocadas.get(p.id) ?? p), ...ruasTrocadas.filter((p) => !deAntes.has(p.id))]
  const lajes = new Set(cidade?.bairros.flatMap(({ id: bairro, ruasDele }) => ruasDele.flatMap(([id, chave]) => (ehDaPraca({ bairro, chave }) ? [id] : []))))
  const primeira = ficam.findIndex(ehRua)
  const onde = primeira < 0 ? ficam.length : primeira
  const depoisDasRuas = ficam.reduce((ate, p, i) => (ehRua(p) ? i + 1 : ate), onde)
  return [...ficam.slice(0, onde), ...ruasNovas.filter((p) => !lajes.has(p.id)), ...ficam.slice(onde, depoisDasRuas), ...ruasNovas.filter((p) => lajes.has(p.id)), ...ficam.slice(depoisDasRuas)]
}

/** O chão com a obra nova de cada rua. Nenhuma mudou: o próprio chão. */
function comAsObrasNoChao(floor: FloorPiece[], obras: RespostaDaCidade['obras'] = []): FloorPiece[] {
  if (obras.length === 0) return floor
  const porId = new Map(obras)
  return floor.map((p) => {
    const obra = porId.get(p.id)
    if (obra === undefined) return p
    const { obra: _antes, ...resto } = p
    return obra === null ? resto : { ...resto, obra }
  })
}

/** O mapa com o quintal da resposta; nada mudou nele: o próprio mapa. */
function soComOQuintal(map: MapData, resposta: RespostaDaCidade): MapData {
  const { cidade } = map
  if (cidade === undefined || resposta.cidade === null) return map
  const quintal = blocosDepoisDoGesto(cidade.quintal, resposta.cidade.quintal, resposta.mexida)
  return quintal.length === cidade.quintal.length && quintal.every((b, i) => b === cidade.quintal[i]) ? map : { ...map, cidade: { ...cidade, quintal } }
}

/** O mapa com o que o gesto fez. Trocada a areia de ferro por outro terreno, a tempestade dela vai junto; `tempestade` = a que chega com a areia de ferro. */
export function comACidade(doMapa: MapData, resposta: RespostaDaCidade, tempestade?: TempestadeDeFerro): MapData {
  if (resposta.igual) return doMapa
  const depois = tempestadeSoNoFerro(comAResposta(doMapa, resposta))
  return tempestade === undefined || naAreiaDeFerro(doMapa) ? depois : comATempestade(depois, tempestade)
}

/** O mapa com a cidade e o chão da resposta. A casa aberta que o gesto tirou leva a sala dela; a que ficou continua aberta. */
function comAResposta(doMapa: MapData, resposta: RespostaDaCidade): MapData {
  if (resposta.soOQuintal === true) return soComOQuintal(doMapa, resposta)
  const comFarol: MapData = resposta.marcos === undefined ? doMapa : { ...doMapa, ...comOsMarcos(doMapa, resposta.marcos, doMapa.cidade?.grade ?? doMapa.grid) }
  const antes = comOQueHaNosMonumentos(resposta.ilha === undefined ? comFarol : comAIlha(comFarol, resposta.ilha), resposta.cidade?.monumentos)
  const ficaram = new Set(resposta.cidade?.casas.map((c) => c[N]))
  const eramAbertas = new Set(casasAbertas(antes).map((a) => a.c[N]))
  const map = semAsCasasAbertas(antes, casasAbertas(antes).filter((a) => !ficaram.has(a.c[N])))
  const comRuas = comAsRuas(comAsObrasNoChao(map.floor, resposta.obras), resposta)
  const { floor, chaoDeAntes = [] } = resposta.soAparencia === true && resposta.cidade !== null ? comOChaoEmVolta(comRuas, map.cidade ?? {}, resposta.cidade) : { floor: comRuas, chaoDeAntes: map.cidade?.chaoDeAntes }
  const walls = comAsPortas(map.walls, resposta.portas)
  if (resposta.cidade === null) {
    const { cidade: saiu, ...resto } = map
    const ficou = soOConstrutor(saiu)
    return { ...resto, floor, walls: semAsPortasDasObras(walls), ...(ficou === null ? {} : { cidade: ficou }) }
  }
  const { quintal, muralhas, obras } = resposta.cidade
  const casas = eramAbertas.size === 0 ? resposta.cidade.casas : resposta.cidade.casas.filter((c) => !eramAbertas.has(c[N]))
  const abertas = casasAbertas(map)
  const antiga = map.cidade?.pronta
  const { mar, luzes, ruasAcesas, corDaHora, construtor } = map.cidade ?? {}
  const tirado = semMarcaNaPecaNova(map.cidade?.tirado, map.cidade?.bairros ?? [], resposta.cidade.bairros, resposta.cidade.estilo)
  const nova = resposta.ilha === undefined ? resposta.cidade : { ...resposta.cidade, bairros: comAsAssinaturas(resposta.cidade.bairros, doMapa.floor, floor) }
  const comLuzes = luzes === undefined && ruasAcesas === undefined && corDaHora === undefined ? nova : { ...nova, ...(luzes === undefined ? {} : { luzes }), ...(ruasAcesas === undefined ? {} : { ruasAcesas }), ...(corDaHora === undefined ? {} : { corDaHora }) }
  // Trocar a cara da cidade do botão não a faz do mestre: a próxima ainda pode tomar o lugar dela, e repetir esta traz a cara de agora.
  const mesma = resposta.soAparencia === true && antiga !== undefined && aindaEComoNasceu(antes)
  const pronta = resposta.soAparencia === true && antiga !== undefined ? { ...antiga, escolhas: comAAparencia(antiga.escolhas, comLuzes) } : antiga
  const depois = comAsPortasDeAntes(comAsPortasDasObras({
    ...map, floor, walls,
    cidade: { ...comLuzes, ...(pronta === undefined ? {} : { pronta }), ...(mar === undefined ? {} : { mar }), ...(construtor === undefined ? {} : { construtor }), ...(tirado === undefined ? {} : { tirado }), ...(chaoDeAntes.length === 0 ? {} : { chaoDeAntes }), casas: mesmasCasas(map.cidade?.casas ?? [], casas), quintal: blocosDepoisDoGesto(map.cidade?.quintal ?? [], quintal, resposta.mexida), ...(abertas.length === 0 ? {} : { abertas }), ...(obras === undefined ? {} : { obras: mesmasObras(map.cidade?.obras ?? [], obras) }), ...(muralhas === undefined ? {} : { muralhas: mesmasMuralhas(map.cidade?.muralhas ?? [], muralhas) }) },
  }, doMapa.cidade?.obras), doMapa)
  return mesma && depois.cidade !== undefined && pronta !== undefined ? { ...depois, cidade: { ...depois.cidade, pronta: { ...pronta, marca: marcaDaCidade(depois) } } } : depois
}
