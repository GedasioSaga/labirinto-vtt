import { sementeDoTexto } from '../../lib/dados3d/acaso'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { linhaDeAgora } from '../../lib/vida/dia'
import { comOsEventosNasFichas } from '../../lib/vida/eventosNasFichas'
import { mapaComAsZonas, quantosCadaArea } from '../../lib/vida/gente/area'
import type { MapData, Periodo } from '../../types/map'
import type { FazerDoDia, OndeDoDia } from '../../types/mapa/diaDaFicha'
import type { Cidade, PopulacaoDaCampanha } from '../../types/populacao'
import { metaDaHora, naFestaNaHora, naLojaNaHora } from '../moradia/agendaDoMorador'
import { chaveDoMorador, moradiaDaCena } from '../moradia/quemMoraOnde'
import { pessoaDoCenso } from './censo'
import { zonasDaCampanha } from './efetivo'
import { eventoLigado, horaDoToque, populacaoNaHora } from './eventos'
import { cidadeDosEventos, eventosDaCena } from './eventosNaCena'
import { oficioNaTela } from './oficioNoGenero'
import { type CenaComGente, conhecidasDe, conhecidosSemCorpo, destinoDaSala, type FazAgora, type GenteNaSala, lugarDoPonto, naOrdemDaLista, type OndeCadaUm, type OndeEsta, type PessoaNaLista } from './ondeEsta'
import { censoDasCasas, cidadeDaPessoa, pessoaDaCasa } from './quemE'
import { nomeDoLugar } from './rua/nome'

/*
 * ONDE CADA UM ESTARIA (30/12/2026): a lista "Onde cada um está" para outra hora do dia, sem mudar a hora do mapa. Ninguém anda para isto: a
 * ficha responde pela linha do dia dela, quem mora nas casas pela agenda (`regras/moradia/agendaDoMorador.ts`) e a gente de fundo pela conta da
 * zona, com a feira, a festa e o toque daquela hora. É a mesma conta do passo, então o que a lista diz é o que se vê quando a hora chegar. Pura.
 */

type Cena = Pick<CenaComGente, 'sceneId' | 'map'>
type Ponto = { readonly x: number; readonly y: number; readonly piso: number }

/** O que a linha do dia de uma ficha é na lista. */
const FAZ_DA_LINHA: Readonly<Record<FazerDoDia, FazAgora>> = { ronda: 'vigia', fica: 'fica', trabalha: 'trabalha', atende: 'atende', conversa: 'fica', passeia: 'passeia', dorme: 'cama' }

/** O ponto em que ela fica; `null` = uma Sala inteira. */
function pontoDaLinha(onde: OndeDoDia, piso: number): Ponto | null {
  if (onde.t === 'sala') return null
  const p = onde.t === 'ronda' ? onde.pontos[0] : onde
  return p === undefined ? null : { x: p.x, y: p.y, piso }
}

/** Num ponto: o lugar que o contém, e o "Ir" até ele. */
function noPonto({ sceneId, map }: Cena, ponto: Ponto): OndeEsta {
  return { sceneId, lugar: lugarDoPonto(map, moradiaDaCena(map), ponto), destino: { tipo: 'rua', ...ponto } }
}

const naSala = ({ sceneId, map }: Cena, sala: string): OndeEsta => ({ sceneId, lugar: { tipo: 'sala', nome: nomeDoLugar(map, sala) }, destino: destinoDaSala(map, sala) })

function fichasDaCena(cidade: Cidade, populacao: PopulacaoDaCampanha, cena: Cena, conhecidas: ReadonlySet<string>, periodo: Periodo): PessoaNaLista[] {
  const eventos = eventosDaCena(populacao, cena.sceneId, cena.map, periodo)
  return comOsEventosNasFichas(cena.map, eventos, periodo).tokens.flatMap((token): PessoaNaLista[] => {
    const daqui = token.censo === undefined ? null : cidadeDaPessoa(populacao, token.censo)
    if (token.censo === undefined || daqui?.cidade.id !== cidade.id) return []
    const pessoa = pessoaDoCenso(cidade, daqui.zona, token.censo.n)
    const quemE = { chave: pessoa.id, nome: token.name.trim() || pessoa.nome, oficio: oficioNaTela(pessoa, token.name), conhecida: conhecidas.has(pessoa.id), chegou: true }
    const linha = linhaDeAgora(token, periodo)
    // Sem dia, ela está onde o mestre a pôs, em qualquer hora.
    if (linha === null) return [{ ...quemE, faz: 'ficha', onde: noPonto(cena, { x: token.x, y: token.y, piso: pisoDe(token) }) }]
    const { faz, onde } = linha
    if (onde.t === 'sala') return [{ ...quemE, faz: eventos?.festa?.salas.includes(onde.id) === true ? 'festa' : FAZ_DA_LINHA[faz], onde: naSala(cena, onde.id) }]
    return [{ ...quemE, faz: FAZ_DA_LINHA[faz], onde: noPonto(cena, pontoDaLinha(onde, pisoDe(token)) ?? { x: token.x, y: token.y, piso: pisoDe(token) }) }]
  })
}

function moradoresDaCena(cidade: Cidade, populacao: PopulacaoDaCampanha, cena: Cena, conhecidas: ReadonlySet<string>, periodo: Periodo): PessoaNaLista[] {
  const { sceneId, map } = cena
  const censo = censoDasCasas(map, sceneId, populacao)
  if (censo.cidade?.id !== cidade.id) return []
  const eventos = eventosDaCena(populacao, sceneId, map, periodo)
  const { casas } = moradiaDaCena(map)
  const daLoja = naLojaNaHora(map, periodo, 0, eventos)
  const vao = naFestaNaHora(casas, daLoja, periodo, eventos)
  const salas = eventos?.festa?.salas ?? []
  return casas.flatMap(({ casa, lugar, quem, camas }) =>
    quem.flatMap((n): PessoaNaLista[] => {
      const morador = { casa: casa.id, n }
      const pessoa = pessoaDaCasa(censo, morador)
      if (pessoa === null) return []
      const chave = chaveDoMorador(morador)
      const quemE = { chave: pessoa.id, nome: pessoa.nome, oficio: oficioNaTela(pessoa), conhecida: conhecidas.has(pessoa.id), chegou: true }
      // A casa aberta guarda os moradores dela.
      if (lugar === null) return [{ ...quemE, faz: 'casa', onde: { sceneId, lugar: { tipo: 'rua' }, destino: null } }]
      const festa = vao.has(chave) ? salas[sementeDoTexto(chave) % salas.length] : undefined
      if (festa !== undefined) return [{ ...quemE, faz: 'festa', onde: naSala(cena, festa) }]
      const [naLoja, leito] = [daLoja.get(chave), camas.get(n) ?? null]
      const meta = metaDaHora({ leito, loja: naLoja?.loja ?? null }, periodo)
      const posto = naLoja?.loja.posto ?? null
      if (meta === 'balcao' && naLoja !== undefined && posto !== null) return [{ ...quemE, faz: naLoja.papel, onde: noPonto(cena, { x: posto.x, y: posto.y, piso: posto.piso }) }]
      const la = leito ?? lugar.leitos[0]
      return [{ ...quemE, faz: meta === 'cama' ? 'cama' : 'casa', onde: { sceneId, lugar: { tipo: 'lugar', lugar }, destino: la === undefined ? null : { tipo: 'rua', x: la.x, y: la.y, piso: la.piso } } }]
    }),
  )
}

function genteDaCena(cidade: Cidade, populacao: PopulacaoDaCampanha, { sceneId, map }: Cena, periodo: Periodo): GenteNaSala[] {
  const zonas = new Set(cidade.zonas.map((z) => z.id))
  const cada = quantosCadaArea(mapaComAsZonas(map, zonasDaCampanha(populacao, periodo)), periodo)
  return (map.gente ?? []).flatMap((area) => {
    const quantos = cada.get(area.id) ?? 0
    const destino = area.zona === undefined || !zonas.has(area.zona) || quantos === 0 ? null : destinoDaSala(map, area.sala)
    const nome = nomeDoLugar(map, area.sala)
    return destino === null ? [] : [{ chave: `${sceneId}|${area.id}`, nome, quantos, onde: { sceneId, lugar: { tipo: destino.tipo === 'rua' ? 'rua' as const : 'sala' as const, nome }, destino } }]
  })
}

/** Onde cada um da cidade estaria nesta hora, na mesma ordem da lista de agora. */
export function ondeCadaUmEstaria(cidade: Cidade, populacao: PopulacaoDaCampanha, cenas: readonly Cena[], periodo: Periodo): OndeCadaUm {
  const conhecidas = conhecidasDe(cidade)
  const pessoas = naOrdemDaLista([
    ...cenas.flatMap((c) => fichasDaCena(cidade, populacao, c, conhecidas, periodo)),
    ...cenas.flatMap((c) => moradoresDaCena(cidade, populacao, c, conhecidas, periodo)),
    ...conhecidosSemCorpo(cidade, cenas),
  ])
  return { pessoas, gente: cenas.flatMap((c) => genteDaCena(cidade, populacao, c, periodo)) }
}

/** O que a cidade tem numa hora, por cima da lista. */
export interface ResumoDaHora {
  readonly pessoas: number
  readonly lojas: number
  readonly eventos: readonly ('feira' | 'festa' | 'recolher')[]
}

/** `periodo`: a hora da lista. `horaDe`: a de cada cena, que na lista de agora pode ser outra (a cena presa); sem ela, todas na da lista. */
export function resumoDaHora({ pessoas, gente }: OndeCadaUm, cidade: Cidade, populacao: PopulacaoDaCampanha, cenas: readonly Cena[], periodo: Periodo, horaDe: (map: MapData) => Periodo = () => periodo): ResumoDaHora {
  const naHora = populacaoNaHora(populacao, periodo).cidades.find((c) => c.id === cidade.id) ?? cidade
  const haToque = (hora: Periodo): boolean => horaDoToque(hora) && eventoLigado(naHora, 'recolher') !== null
  const lojasDe = (map: MapData): number => {
    const hora = horaDe(map)
    return haToque(hora) ? 0 : moradiaDaCena(map).lojas.filter((l) => l.falta === null && l.abre.includes(hora)).length
  }
  return {
    pessoas: pessoas.filter((p) => p.onde !== null && p.faz !== 'vive').length + gente.reduce((soma, g) => soma + g.quantos, 0),
    lojas: cenas.reduce((soma, c) => soma + (cidadeDosEventos(populacao, c.sceneId, c.map)?.id === cidade.id ? lojasDe(c.map) : 0), 0),
    eventos: [...(['feira', 'festa'] as const).filter((nome) => eventoLigado(naHora, nome) !== null), ...(haToque(periodo) ? (['recolher'] as const) : [])],
  }
}
