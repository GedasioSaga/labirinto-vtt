/**
 * O QUE CADA EVENTO FAZ NA CENA ABERTA AGORA (Cidade viva, parte 2, B8): os números que a ficha "Eventos" diz ao mestre, pelas mesmas contas
 * que movem a gente, as lojas e as bancas. Só dados; as frases são de `rotulosDosEventos.ts`.
 */
import { quantosAgoraNaSala } from '../../lib/vida/gente/area'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { moradiaDaCena } from '../../regras/moradia/quemMoraOnde'
import { zonasDaCampanha } from '../../regras/populacao/efetivo'
import { ondeDaFesta, USO_DA_FEIRA, USO_SEM_TOQUE } from '../../regras/populacao/eventos'
import { cidadeDosEventos, eventosDaCena } from '../../regras/populacao/eventosNaCena'
import { pessoasDasLojas } from '../../regras/populacao/loja/pessoas'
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

/** As Salas desta cena pintadas com alguma das zonas. */
function salasDasZonas({ gente }: MapData, zonas: readonly Zona[]): string[] {
  const ids = new Set(zonas.map((z) => z.id))
  return [...new Set((gente ?? []).flatMap((a) => (a.zona !== undefined && ids.has(a.zona) ? [a.sala] : [])))]
}

function genteDasZonas({ map, periodo, populacao }: CenaDaqui, zonas: readonly Zona[]): GenteDoEvento {
  const salas = salasDasZonas(map, zonas)
  const semCasas = semGenteNasCasas(map)
  const todas = zonasDaCampanha(populacao)
  return { zonas, salas: salas.length, pessoas: salas.reduce((soma, sala) => soma + quantosAgoraNaSala(semCasas, sala, periodo, todas), 0) }
}

/** As casas e as lojas desta cena seguem os eventos desta cidade. */
const eDaCidade = ({ populacao, sceneId, map }: CenaDaqui, cidade: Cidade): boolean => cidadeDosEventos(populacao, sceneId, map)?.id === cidade.id

export interface EfeitoDaFeira extends GenteDoEvento {
  readonly bancas: number
  readonly lojasComFila: number
}

export function efeitoDaFeira(cena: CenaDaqui, cidade: Cidade): EfeitoDaFeira {
  const { map, periodo, populacao, sceneId } = cena
  const objetos = new Set(map.props.map((p) => p.id))
  const comercio = cidade.zonas.filter((z) => z.uso === USO_DA_FEIRA)
  const salas = new Set(salasDasZonas(map, comercio))
  const eventos = eDaCidade(cena, cidade) ? eventosDaCena(populacao, sceneId, map, periodo) : null
  const naFila = eventos === null || eventos.todosEmCasa ? [] : pessoasDasLojas(map, periodo, 0, eventos.filaDaFeira).filter((p) => p.papel === 'fila')
  return {
    ...genteDasZonas(cena, comercio),
    // A banca que o mestre apagou continua anotada (para não voltar), mas já não está no mapa.
    bancas: (map.bancasDaFeira ?? []).reduce((soma, { sala, ids }) => soma + (salas.has(sala) ? ids.filter((id) => objetos.has(id)).length : 0), 0),
    lojasComFila: new Set(naFila.map((p) => p.lojaId)).size,
  }
}

export function efeitoDaFesta(cena: CenaDaqui, cidade: Cidade): GenteDoEvento {
  const onde = ondeDaFesta(cidade)
  return genteDasZonas(cena, cidade.zonas.filter((z) => z.id === onde))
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
