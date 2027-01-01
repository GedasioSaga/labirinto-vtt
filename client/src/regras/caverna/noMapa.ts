/**
 * A CAVERNA NO MAPA: lê do mapa a cena em que o gesto trabalha e devolve o mapa com a caverna do andar trocada. Só os blocos
 * que mudaram são outros. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { AparenciaDaCaverna, BlocoDaCaverna, CavernaDoMapa, DegrauDaCaverna, EnfeitesDaCaverna, LigacaoDaCaverna } from '../../types/mapa/caverna'
import { cabeDePe, lugarPerto } from '../relevo/altura'
import { DEGRAU_DE_FABRICA } from '../relevo/comACaverna'
import { chaoNoPonto, relevoDoAndar } from '../relevo/dePe'
import { celulaEm as celulaDaMalha } from '../relevo/malha'
import { pisoDaPonte } from '../relevo/passagens'
import { veiculoNoArDe } from '../veiculo/noAr'
import { APARENCIA_PADRAO } from './aparencia'
import { LIGACOES } from './apoio'
import { DE_OUTRO, TRANCADA, encherOResto, type CenaDaCaverna, type GestoFeito } from './gestos'
import { semApoio, tirarLigacoes } from './ligacoes'
import { CELULAS, ROCHA, SEM, celulaEm, comCelulas, lerBlocos, malhaInteira, medidaDaMalha } from './malha'
import { rochaNoPonto } from './paredes'
import { cadaUma, celulasDe, cercadas } from './partes/celulas'
import { emDia, type ComPartes } from './partes/compor'
import { fichasNoCaminho, reservasDoMapa } from './reservas'
import { comARochaDoNascimento } from './pronta/nascimento'
import { larguraDesenhada, recolher, rochaNoMapaTodo, trocarEmbaixo } from './rochaEmVolta'
import { naSala, salasDaCaverna } from './salas'

/** Rocha no mapa todo, ou só em volta do que se cava. */
export type RochaEmVolta = 'tudo' | 'volta'

export interface JeitoDeCavar {
  /** Quadrados de rocha em volta do que se cava onde não havia caverna. */
  readonly casca: number
  readonly irregular: number
}

export const cavernaDoPiso = (map: Pick<MapData, 'cavernas'>, piso: number): CavernaDoMapa | undefined => map.cavernas?.find((c) => pisoDe(c) === piso)

/** O quadrado em que a caverna deste andar se mede: o do mapa em que ela nasceu. */
export const gradeDaCaverna = (map: Pick<MapData, 'cavernas' | 'grid'>, piso: number): number => cavernaDoPiso(map, piso)?.grade ?? map.grid

export function cenaDaCaverna(map: MapData, piso: number, { casca, irregular }: JeitoDeCavar): CenaDaCaverna {
  const caverna = cavernaDoPiso(map, piso)
  const grade = caverna?.grade ?? map.grid
  const medida = medidaDaMalha(map, grade)
  const reservas = reservasDoMapa(map, piso, grade, medida)
  const celulas = malhaInteira(caverna?.blocos, medida)
  // O cadeado da parte segura todo pincel, e não só o de quem a escolheu. A coluna de rocha no meio dela é dela também.
  for (const p of caverna?.partes ?? []) {
    if (p.trancada !== true) continue
    const trancar = (i: number, j: number): void => { if (i < medida.L && j < medida.A) reservas[j * medida.L + i] = TRANCADA }
    cadaUma(celulasDe(p), trancar)
    cadaUma(cercadas(celulasDe(p)), (i, j) => { if (celulas[j * medida.L + i] === ROCHA) trancar(i, j) })
  }
  return { ...medida, celulas, reservas, fichas: fichasNoCaminho(map, piso, grade), casca, irregular }
}

/** O código da caverna do andar neste ponto do mapa (px de mundo); debaixo de uma Sala não há caverna. */
export function celulaDoMapa(map: Pick<MapData, 'cavernas' | 'regions'>, piso: number, p: RegionPoint): number {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return SEM
  const { grade, blocos } = caverna
  const [i, j] = [Math.floor((p.x / grade) * CELULAS), Math.floor((p.y / grade) * CELULAS)]
  return naSala(salasDaCaverna(map.regions, piso, grade), i, j) ? SEM : celulaEm(lerBlocos(blocos), i, j)
}

/** O mapa em que o mestre ainda não pôs nada no andar: só ali o primeiro traço pode virar tudo em rocha. */
export function andarVazio(map: MapData, piso: number): boolean {
  const aqui = (lista: readonly { piso?: number }[] | undefined): boolean => (lista ?? []).some((item) => pisoDe(item) === piso)
  return ![map.regions, map.walls, map.floor, map.aguas, map.abismos, map.trilhos, map.penhascos].some(aqui) && (piso !== 0 || (map.cidade === undefined && map.barranco === undefined && map.abismoPintado === undefined))
}

/** Onde nasce rocha no primeiro gesto do andar. Com coisas do mestre no andar é sempre só em volta: a chave ligada noutro mapa não cobriria uma cidade de pedra. */
export const comoNasce = (map: MapData, piso: number, encheOVazio: boolean): RochaEmVolta => (encheOVazio && andarVazio(map, piso) ? 'tudo' : 'volta')

/** O mapa com a caverna do andar trocada; sem célula nenhuma, ela sai da lista. A mesma caverna: o próprio mapa. */
function comCaverna(map: MapData, piso: number, nova: CavernaDoMapa): MapData {
  const antes = map.cavernas ?? []
  const velha = cavernaDoPiso(map, piso)
  if (velha === nova) return map
  if (nova.blocos.length > 0) return { ...map, cavernas: velha === undefined ? [...antes, nova] : antes.map((c) => (c === velha ? nova : c)) }
  const ficam = antes.filter((c) => c !== velha)
  if (ficam.length > 0) return { ...map, cavernas: ficam }
  const { cavernas: _saiu, ...resto } = map
  return resto
}

/** A aparência e o sorteio da caverna que ainda não existe, e a largura da rocha dela, se ela nasce só em volta. */
export type CaraNova = Pick<CavernaDoMapa, 'grao' | 'aparencia' | 'casca'>

/** O mapa com o que o gesto fez. */
export function comOGesto(map: MapData, piso: number, { cena, caixa, nascida }: GestoFeito, nascer: CaraNova): MapData {
  if (caixa === null) return map
  const antes = cavernaDoPiso(map, piso)
  const base: CavernaDoMapa = antes ?? { ...(piso === 0 ? {} : { piso }), grade: map.grid, grao: nascer.grao, aparencia: nascer.aparencia, blocos: [], ...(nascer.casca === undefined ? {} : { casca: nascer.casca }) }
  const blocos = comCelulas(antes === undefined ? (nascida ?? base.blocos) : base.blocos, cena.celulas, cena, caixa)
  return blocos === base.blocos ? map : comCaverna(map, piso, { ...base, blocos })
}

/** O mapa com o gesto e com tudo em cima dele no lugar: a ponte que perdeu o chão sai, e a ficha que ficaria no ar ou na pedra vai para o lado. */
export function gestoNoMapa(map: MapData, piso: number, feito: GestoFeito, nascer: CaraNova): { readonly map: MapData; readonly avisos: readonly string[] } {
  const antes = cavernaDoPiso(map, piso)
  const com = comOGesto(map, piso, feito, nascer)
  return com === map ? { map, avisos: [] } : comTudoNoLugar(comAsPartes(com, piso, emDia(antes ?? {}, antes?.blocos ?? feito.nascida ?? [], feito)), piso)
}

/** A caverna do andar com esta lista de partes e o que há embaixo delas. `casca`: a largura da rocha que ela ainda não tinha guardado. */
export function comAsPartes(map: MapData, piso: number, { partes, embaixo }: ComPartes, casca?: number): MapData {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined || (casca === undefined && caverna.partes === partes && caverna.embaixo === embaixo)) return map
  const { partes: _partes, embaixo: _embaixo, ...resto } = caverna
  return comCaverna(map, piso, { ...resto, ...(casca === undefined ? {} : { casca }), ...(partes === undefined || partes.length === 0 ? {} : { partes, ...(embaixo === undefined || embaixo.length === 0 ? {} : { embaixo }) }) })
}

/** O recado das ligações que perderam o apoio; `null` = nenhuma. */
export function avisoDasCaidas(caidas: readonly Pick<LigacaoDaCaverna, 'que'>[]): string | null {
  if (caidas.length === 0) return null
  const nomes = [...new Set(caidas.map((l) => LIGACOES[l.que].nome.toLowerCase()))].join(', ')
  return `Ficou sem lugar e saiu: ${nomes}${caidas.length > 1 ? ` (${caidas.length})` : ''}. Ctrl+Z traz de volta.`
}

/** Acerta as ligações e as fichas depois que o chão do andar mudou. Nada a acertar: o próprio mapa. */
export function comTudoNoLugar(map: MapData, piso: number): { readonly map: MapData; readonly avisos: readonly string[] } {
  const caidas = semApoio(map, piso)
  const { map: feito, levadas } = comFichasNoChao(tirarLigacoes(map, piso, new Set(caidas.map((l) => l.id))), piso)
  const saiu = avisoDasCaidas(caidas)
  return { map: feito, avisos: [
    ...(saiu === null ? [] : [saiu]),
    ...(levadas === 0 ? [] : [levadas === 1 ? '1 ficha ficaria sem chão e foi para o lado.' : `${levadas} fichas ficariam sem chão e foram para o lado.`]),
  ] }
}

const MUDAM_O_CHAO: readonly (keyof MapData)[] = ['alturas', 'regions']

/** O passo que mudou o chão da caverna por outra ferramenta (o Relevo, a Sala) leva a ponte que perdeu o apoio, em todo andar que tem alguma. */
export function comAsPontesSeguidas(antes: MapData, depois: MapData): MapData {
  if (depois.cavernas === undefined || MUDAM_O_CHAO.every((k) => antes[k] === depois[k])) return depois
  return depois.cavernas.reduce((map, c) => ((c.ligacoes ?? []).length === 0 ? map : comTudoNoLugar(map, pisoDe(c)).map), depois)
}

function comFichasNoChao(map: MapData, piso: number): { readonly map: MapData; readonly levadas: number } {
  // Sem ficha no andar não há o que acertar, e a malha fica para quem for olhar ou desenhar.
  if (!map.tokens.some((t) => pisoDe(t) === piso)) return { map, levadas: 0 }
  const r = relevoDoAndar(map, piso)
  const noAbismo = (p: RegionPoint): boolean => r !== undefined && r.malha.caverna?.abismo[celulaDaMalha(r.malha, p.x / r.grade, p.y / r.grade)] === 1
  let levadas = 0
  const acertar = (t: Token): Token => {
    if (pisoDe(t) !== piso) return t
    const ponte = t.naPonte === undefined ? undefined : r?.malha.pontes.find((p) => p.id === t.naPonte)
    if (r !== undefined && ponte !== undefined && pisoDaPonte(ponte, t.x / r.grade, t.y / r.grade, 0.3) !== null) return t
    const { naPonte: _saiu, ...noChao } = t
    const depois: Token = t.naPonte === undefined ? t : noChao
    if (r === undefined || t.movimento?.jeito === 'voar' || veiculoNoArDe(map, t) !== null) return depois
    // Quem já estava no fundo do abismo fica: o mestre o pôs ali. Quem estava na ponte que saiu, não.
    if (chaoNoPonto(r, t) >= 0 && !(t.naPonte !== undefined && noAbismo(t))) return depois
    if (rochaNoPonto(map, t, piso)) return depois
    const lugar = lugarPerto(r, t, (p) => cabeDePe(r, p) && chaoNoPonto(r, p) >= 0 && !noAbismo(p) && !rochaNoPonto(map, p, piso))
    if (lugar === null) return depois
    levadas += 1
    return { ...depois, ...lugar }
  }
  const tokens = map.tokens.map(acertar)
  return { map: tokens.some((t, i) => t !== map.tokens[i]) ? { ...map, tokens } : map, levadas }
}

/** Até onde vai a rocha do andar, em quadrados do que se cavou: `null` = no mapa todo; `antiga` = só em volta, sem a largura guardada. */
export function larguraDaRocha(map: MapData, piso: number): number | 'antiga' | null {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return null
  if (caverna.casca !== undefined) return caverna.casca
  const medida = medidaDaMalha(map, caverna.grade)
  return rochaNoMapaTodo(caverna.blocos, medida, () => reservasDoMapa(map, piso, caverna.grade, medida)) ? null : 'antiga'
}

const desenhadas = new WeakMap<readonly BlocoDaCaverna[], number>()
/** A mesma largura, com a que não foi guardada lida do desenho. */
export function larguraQueSeVe(map: MapData, piso: number): number | null {
  const [largura, blocos] = [larguraDaRocha(map, piso), cavernaDoPiso(map, piso)?.blocos]
  if (largura !== 'antiga' || blocos === undefined) return largura === 'antiga' ? null : largura
  const lida = desenhadas.get(blocos) ?? larguraDesenhada(cenaDaCaverna(map, piso, { casca: 0, irregular: 0 }))
  desenhadas.set(blocos, lida)
  return lida
}

/** O que há embaixo das partes acompanha a rocha do andar: a que sair dali deixa rocha no mapa de rocha, e nada no que só a tem em volta. */
function embaixoComARocha(map: MapData, piso: number, { embaixo = [], grade }: CavernaDoMapa, enche: boolean): Pick<CavernaDoMapa, 'embaixo'> {
  if (embaixo.length === 0) return {}
  const medida = medidaDaMalha(map, grade)
  if (!enche) return { embaixo: trocarEmbaixo(embaixo, medida, ROCHA, SEM, () => true) }
  const reservas = reservasDoMapa(map, piso, grade, medida)
  return { embaixo: trocarEmbaixo(embaixo, medida, SEM, ROCHA, (q) => reservas[q] !== DE_OUTRO) }
}

/** A rocha do andar no mapa todo (`null`) ou só até esta largura. O que está cavado não muda. */
export function comARocha(map: MapData, piso: number, casca: number | null, irregular: number): { readonly map: MapData; readonly avisos: readonly string[] } {
  const caverna = cavernaDoPiso(map, piso)
  const tinha = larguraDaRocha(map, piso)
  if (caverna === undefined || tinha === casca) return { map, avisos: [] }
  const { casca: _antes, ...resto } = caverna
  const cena = cenaDaCaverna(map, piso, { casca: casca ?? 0, irregular })
  const feito = casca === null ? encherOResto(cena) : recolher(cena, tinha, casca)
  const pronta = { ...resto, ...(casca === null || tinha === null ? embaixoComARocha(map, piso, caverna, casca === null) : {}), ...(casca === null ? {} : { casca }) }
  const { map: com, avisos } = gestoNoMapa(comCaverna(map, piso, pronta), piso, feito, caverna)
  const nova = cavernaDoPiso(com, piso)
  return { map: nova === undefined ? com : comCaverna(com, piso, comARochaDoNascimento(caverna, nova)), avisos }
}

/** Quanto vale cada nível do andar. `2` é o de fábrica, e não vai para o arquivo. */
export function comODegrau(map: MapData, piso: number, degrau: DegrauDaCaverna): { readonly map: MapData; readonly avisos: readonly string[] } {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined || (caverna.degrau ?? DEGRAU_DE_FABRICA) === degrau) return { map, avisos: [] }
  const { degrau: _antes, ...resto } = caverna
  return comTudoNoLugar(comCaverna(map, piso, degrau === DEGRAU_DE_FABRICA ? resto : { ...resto, degrau }), piso)
}

export const CAMPOS_DA_APARENCIA: readonly (keyof AparenciaDaCaverna)[] = ['rocha', 'enrugada', 'pedras', 'plantas', 'umidade', 'corDaPedra', 'corDoChao', 'escuro', 'corDoEscuro', 'patamares', 'cogumelos', 'estalagmites']

/** Muda a aparência ou o sorteio. O que se cavou não muda. */
export function comACara(map: MapData, piso: number, muda: { readonly grao?: number; readonly aparencia?: Partial<AparenciaDaCaverna> }): MapData {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return map
  const aparencia: AparenciaDaCaverna = { ...caverna.aparencia, ...muda.aparencia }
  // Cor desmarcada volta à da rocha: a chave sai, e o arquivo fica como o de quem nunca a escolheu.
  if (aparencia.corDaPedra === undefined) delete aparencia.corDaPedra
  if (aparencia.corDoChao === undefined) delete aparencia.corDoChao
  if (aparencia.corDoEscuro === undefined) delete aparencia.corDoEscuro
  if (aparencia.patamares === undefined) delete aparencia.patamares
  if (aparencia.cogumelos === undefined) delete aparencia.cogumelos
  if (aparencia.estalagmites === undefined) delete aparencia.estalagmites
  const grao = muda.grao ?? caverna.grao
  const igual = grao === caverna.grao && CAMPOS_DA_APARENCIA.every((k) => aparencia[k] === caverna.aparencia[k])
  return igual ? map : comCaverna(map, piso, { ...caverna, grao, aparencia })
}

/** O que a mão tirou e pôs de planta e pedra no andar; `undefined` = tudo de volta ao sorteio. */
export function comEnfeites(map: MapData, piso: number, enfeites: EnfeitesDaCaverna | undefined): MapData {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined || caverna.enfeites === enfeites) return map
  const { enfeites: _antes, ...resto } = caverna
  return comCaverna(map, piso, enfeites === undefined ? resto : { ...resto, enfeites })
}

/** O mapa sem a caverna do andar. */
export function semACaverna(map: MapData, piso: number): MapData {
  const caverna = cavernaDoPiso(map, piso)
  return caverna === undefined ? map : comCaverna(map, piso, { ...caverna, blocos: [] })
}

export const aparenciaNova = (): AparenciaDaCaverna => ({ ...APARENCIA_PADRAO })
