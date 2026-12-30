/**
 * O QUE CADA EVENTO FAZ NA CENA ABERTA AGORA (Cidade viva, parte 2, B8): os números que a ficha "Eventos" diz ao mestre, pelas mesmas contas
 * que movem a gente, as lojas e as bancas. Só dados; as frases são de `rotulosDosEventos.ts`.
 */
import { quantosAgoraNasAreas } from '../../lib/vida/gente/area'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { moradiaDaCena } from '../../regras/moradia/quemMoraOnde'
import { bancasPedidas, faltasDeVao, salasSemVao } from '../../regras/populacao/bancasDaFeira'
import { zonasDaCampanha } from '../../regras/populacao/efetivo'
import { faltasDeEnfeites } from '../../regras/populacao/enfeites/enfeitesDaFesta'
import { pecaDaMusica } from '../../regras/populacao/enfeites/musicaDaFesta'
import { bancasPorSala, enfeitesDaTela, enfeitesLigados, eventoDaTela, ondeDaFesta, USO_DA_FEIRA, USO_SEM_TOQUE } from '../../regras/populacao/eventos'
import { cidadeDosEventos, eventosDaCena } from '../../regras/populacao/eventosNaCena'
import { pessoasDasLojas } from '../../regras/populacao/loja/pessoas'
import { nomeDoLugar } from '../../regras/populacao/rua/nome'
import type { MapData, Periodo } from '../../types/map'
import type { Cidade, PopulacaoDaCampanha, Zona } from '../../types/populacao'

/** A cena aberta, na hora da sessão. */
export interface CenaDaqui {
  readonly sceneId: string
  readonly map: MapData
  readonly periodo: Periodo
  readonly populacao: PopulacaoDaCampanha | undefined
}

/** A gente das zonas de um evento nesta cena. `salas` 0 = nenhuma sala daqui é delas. */
export interface GenteDoEvento {
  readonly zonas: readonly Zona[]
  readonly salas: number
  readonly pessoas: number
}

/** As Salas e as ruas desta cena pintadas com alguma das zonas. */
function salasDasZonas({ gente }: MapData, zonas: readonly Zona[]): string[] {
  const ids = new Set(zonas.map((z) => z.id))
  return [...new Set((gente ?? []).flatMap((a) => (a.zona !== undefined && ids.has(a.zona) ? [a.sala] : [])))]
}

function genteDasZonas({ map, periodo, populacao }: CenaDaqui, zonas: readonly Zona[]): GenteDoEvento {
  const salas = salasDasZonas(map, zonas)
  const semCasas = semGenteNasCasas(map)
  const todas = zonasDaCampanha(populacao, periodo)
  const ids = new Set(zonas.map((z) => z.id))
  const areas = (semCasas.gente ?? []).filter((a) => a.zona !== undefined && ids.has(a.zona))
  return { zonas, salas: salas.length, pessoas: quantosAgoraNasAreas(semCasas, areas, periodo, todas) }
}

/** As casas e as lojas desta cena seguem os eventos desta cidade. */
const eDaCidade = ({ populacao, sceneId, map }: CenaDaqui, cidade: Cidade): boolean => cidadeDosEventos(populacao, sceneId, map)?.id === cidade.id

export interface EfeitoDaFeira extends GenteDoEvento {
  readonly bancas: number
  /** Os nomes das salas em que nenhuma banca coube. */
  readonly semVao: readonly string[]
  /** Os lugares em que só parte das bancas coube. */
  readonly faltaram: readonly { readonly nome: string; readonly pediu: number; readonly coube: number }[]
  /** Nenhuma banca, porque todas as salas do Comércio daqui são casas ou lojas. */
  readonly soCasaOuLoja: boolean
  readonly lojasComFila: number
}

export function efeitoDaFeira(cena: CenaDaqui, cidade: Cidade): EfeitoDaFeira {
  const { map, periodo, populacao, sceneId } = cena
  const objetos = new Set(map.props.map((p) => p.id))
  const comercio = cidade.zonas.filter((z) => z.uso === USO_DA_FEIRA)
  const salas = new Set(salasDasZonas(map, comercio))
  const eventos = eDaCidade(cena, cidade) ? eventosDaCena(populacao, sceneId, map, periodo) : null
  const postas = (map.bancasDaFeira ?? []).filter((b) => salas.has(b.sala))
  const naFila = eventos === null || eventos.todosEmCasa ? [] : pessoasDasLojas(map, periodo, 0, eventos.filaDaFeira).filter((p) => p.papel === 'fila')
  return {
    ...genteDasZonas(cena, comercio),
    // A banca que o mestre apagou continua anotada (para não voltar), mas já não está no mapa.
    bancas: postas.reduce((soma, { ids }) => soma + ids.filter((id) => objetos.has(id)).length, 0),
    semVao: salasSemVao(map).flatMap((id) => (salas.has(id) ? [nomeDoLugar(map, id)] : [])),
    faltaram: faltasDeVao(map).flatMap(({ sala, pediu, coube }) => (salas.has(sala) && coube > 0 ? [{ nome: nomeDoLugar(map, sala), pediu, coube }] : [])),
    soCasaOuLoja: bancasPorSala(cidade) > 0 && salas.size > 0 && postas.length === 0 && ![...bancasPedidas(map, zonasDaCampanha(populacao)).keys()].some((id) => salas.has(id)),
    lojasComFila: new Set(naFila.map((p) => p.lojaId)).size,
  }
}

export interface EfeitoDaFesta extends GenteDoEvento {
  /** A festa está ligada, mas não nesta hora. */
  readonly foraDaHora: boolean
  /** Os lugares em que algum enfeite não coube. */
  readonly faltas: readonly { readonly nome: string; readonly palco: boolean; readonly roda: boolean; readonly varais: number }[]
  /** A música está ligada e nenhum lugar tem o palco nem a roda de onde ela sai: `escolha` = o cartão não pede nenhum dos dois; `arrume` = pede, e eles não estão no mapa. */
  readonly musicaSemPeca: 'escolha' | 'arrume' | null
}

export function efeitoDaFesta(cena: CenaDaqui, cidade: Cidade): EfeitoDaFesta {
  const { map, periodo } = cena
  const onde = ondeDaFesta(cidade)
  const gente = genteDasZonas(cena, cidade.zonas.filter((z) => z.id === onde))
  const festa = eventoDaTela(cidade, 'festa')
  const enfeites = enfeitesLigados(festa)
  const foraDaHora = !enfeitesDaTela(festa).horas.includes(periodo)
  const salas = new Set(salasDasZonas(map, gente.zonas))
  const postas = enfeites === null || foraDaHora ? [] : (map.festaNoMapa ?? []).filter((f) => salas.has(f.sala))
  const daqui = new Set(postas.map((f) => f.sala))
  const calada = postas.length > 0 && enfeites?.musica.desligado !== true && postas.every((f) => pecaDaMusica(f, map.props) === undefined)
  const pedeAPeca = enfeites !== null && (enfeites.palco || enfeites.roda !== 'nada')
  return {
    ...gente,
    foraDaHora,
    faltas: faltasDeEnfeites(map).flatMap(({ sala, ...falta }) => (daqui.has(sala) ? [{ nome: nomeDoLugar(map, sala), ...falta }] : [])),
    musicaSemPeca: !calada ? null : pedeAPeca ? 'arrume' : 'escolha',
  }
}

export interface EfeitoDoToque extends GenteDoEvento {
  /** As que estariam abertas nesta hora. */
  readonly lojasFechadas: number
  readonly moradores: number
}

export function efeitoDoToque(cena: CenaDaqui, cidade: Cidade): EfeitoDoToque {
  const { casas, lojas } = moradiaDaCena(cena.map)
  const daqui = eDaCidade(cena, cidade)
  return {
    ...genteDasZonas(cena, cidade.zonas.filter((z) => z.uso !== USO_SEM_TOQUE)),
    lojasFechadas: daqui ? lojas.filter((l) => l.falta === null && l.abre.includes(cena.periodo)).length : 0,
    moradores: daqui ? casas.reduce((soma, { quem }) => soma + quem.length, 0) : 0,
  }
}
