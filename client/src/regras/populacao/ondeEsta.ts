import { horaDaCena } from '../../lib/periodo'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { dentroDaSala, salaDaVida, salaOnde } from '../../lib/vida/sala'
import type { Figurante } from '../../lib/vida/tipos'
import type { MapData, Periodo } from '../../types/map'
import type { Cidade, PopulacaoDaCampanha } from '../../types/populacao'
import { type LugarDaCena, pontoNoLugar } from '../moradia/lugares'
import { chaveDoMorador, type MoradiaDaCena, moradiaDaCena } from '../moradia/quemMoraOnde'
import { type PessoaDoCenso, pessoaDoCenso } from './censo'
import { eventosDaCena } from './eventosNaCena'
import type { PapelNaLoja } from './loja/pessoas'
import { oficioNaTela } from './oficioNoGenero'
import { censoDasCasas, cidadeDaPessoa, pessoaDaCasa } from './quemE'
import { nomeDoLugar } from './rua/nome'
import { ruaViva } from './rua/ruaViva'

/*
 * ONDE CADA UM ESTÁ (Cidade viva, parte 2, B8, 27/12/2026): a lista da cidade agora, uma linha por pessoa e nenhuma repetida, nas cenas que o
 * mestre tem carregadas. Quem é ficha vem primeiro; depois quem mora nas casas; depois quem o grupo conhece e não está em pé em cena nenhuma:
 * dele se diz a sala da zona em que vive. A gente de fundo não tem nome: vira uma linha por sala. Só dados (o texto é da tela) e só do
 * mestre: nada daqui passa pela rede. Puro.
 */

/** Uma cena carregada com a gente que anda nela agora (`useVidaStore`). */
export interface CenaComGente {
  readonly sceneId: string
  readonly map: MapData
  readonly gente: readonly Figurante[]
}

/** O lugar em que está: a casa ou a loja, uma Sala do mapa, ou fora de todas. `nome`: o da rua pintada, na linha da gente dela. */
export type LugarDeAgora = { readonly tipo: 'lugar'; readonly lugar: LugarDaCena } | { readonly tipo: 'sala'; readonly nome: string } | { readonly tipo: 'rua'; readonly nome?: string }

/** O que faz: um papel na loja, ou a vida de casa. `vive` = está sem corpo no mapa; o lugar é o da zona dele. */
export type FazAgora = PapelNaLoja | 'ficha' | 'casa' | 'cama' | 'festa' | 'vive' | 'passeia' | 'fica' | 'trabalha'

/** Aonde o "Ir" leva. O morador anda: quem clica relê a posição dele pela casa e pelo número. */
export type DestinoDoIr =
  | { readonly tipo: 'ficha'; readonly tokenId: string; readonly x: number; readonly y: number; readonly piso: number }
  | { readonly tipo: 'morador'; readonly casa: string; readonly n: number; readonly x: number; readonly y: number; readonly piso: number }
  | { readonly tipo: 'sala'; readonly sala: string; readonly x: number; readonly y: number; readonly piso: number }
  | { readonly tipo: 'rua'; readonly x: number; readonly y: number; readonly piso: number }

/** Em que cena, em que lugar e como chegar lá. */
export interface OndeEsta {
  readonly sceneId: string
  readonly lugar: LugarDeAgora
  /** `null` = a casa dele abriu ou saiu do mapa, e ele está guardado: não há aonde ir. */
  readonly destino: DestinoDoIr | null
}

export interface PessoaNaLista {
  readonly chave: string
  /** Como o mestre a lê: o nome da ficha, senão o do censo. */
  readonly nome: string
  readonly oficio: string
  /** O grupo já falou com ela. */
  readonly conhecida: boolean
  readonly faz: FazAgora
  /** Já está onde queria; `false` = a caminho. */
  readonly chegou: boolean
  /** `null` = fora das cenas abertas. */
  readonly onde: OndeEsta | null
}

/** A gente de fundo de uma Sala: sem nome, só a conta. */
export interface GenteNaSala {
  readonly chave: string
  readonly nome: string
  readonly quantos: number
  readonly onde: OndeEsta
}

export interface OndeCadaUm {
  readonly pessoas: readonly PessoaNaLista[]
  readonly gente: readonly GenteNaSala[]
}

type Ponto = { readonly x: number; readonly y: number; readonly piso: number }

/** O lugar do ponto: a casa ou a loja que o contém ganha da Sala, porque a tela sabe o nome dela. */
export function lugarDoPonto(map: MapData, { casas, lojas }: MoradiaDaCena, { x, y, piso }: Ponto): LugarDeAgora {
  const lugar = [...casas, ...lojas].find((l) => l.lugar !== null && pontoNoLugar(l.lugar, piso, x, y))?.lugar
  if (lugar !== undefined && lugar !== null) return { tipo: 'lugar', lugar }
  const sala = salaOnde(map, { x, y }, piso)
  return sala === null ? { tipo: 'rua' } : { tipo: 'sala', nome: nomeDoLugar(map, sala) }
}

/** O "Ir" de uma Sala: o meio dela, e a tela a enquadra se a cena já é a aberta. O da rua pintada é o meio dela. */
export function destinoDaSala(map: MapData, salaId: string): DestinoDoIr | null {
  const rua = ruaViva(map, salaId)
  if (rua !== null) return { tipo: 'rua', ...rua.meio, piso: pisoDe(rua.regiao) }
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined || sala.points.length === 0) return null
  const [xs, ys] = [sala.points.map((p) => p.x), sala.points.map((p) => p.y)]
  return { tipo: 'sala', sala: salaId, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, piso: pisoDe(sala) }
}

/** O ponto está numa das ruas pintadas da festa (a Sala já veio de `salaOnde`). */
function naRuaDaFesta(map: MapData, daFesta: ReadonlySet<string>, ponto: Ponto): boolean {
  return [...daFesta].some((id) => {
    const lugar = salaDaVida(map, id)
    return lugar?.rua !== undefined && lugar.piso === ponto.piso && dentroDaSala(lugar, ponto)
  })
}

/** O que o morador que anda na cena faz, e se já chegou. */
function oQueFaz({ morador }: Figurante, lugar: LugarDeAgora, casa: LugarDaCena | null, naFesta: boolean): Pick<PessoaNaLista, 'faz' | 'chegou'> {
  if (morador === undefined) return { faz: 'casa', chegou: true }
  if (morador.naLoja !== undefined) return { faz: morador.naLoja.papel, chegou: morador.fase === 'atende' }
  if (morador.meta === 'festa') return { faz: 'festa', chegou: naFesta }
  if (morador.meta === 'cama') return { faz: 'cama', chegou: morador.fase === 'dorme' || morador.fase === 'deita' }
  return { faz: 'casa', chegou: casa !== null && lugar.tipo === 'lugar' && lugar.lugar.id === casa.id }
}

/** As fichas da cena que são gente desta cidade. */
function fichasDaCena(cidade: Cidade, populacao: PopulacaoDaCampanha, { sceneId, map }: CenaComGente, conhecidas: ReadonlySet<string>): PessoaNaLista[] {
  const moradia = moradiaDaCena(map)
  return map.tokens.flatMap((token): PessoaNaLista[] => {
    const daqui = token.censo === undefined ? null : cidadeDaPessoa(populacao, token.censo)
    if (token.censo === undefined || daqui?.cidade.id !== cidade.id) return []
    const pessoa = pessoaDoCenso(cidade, daqui.zona, token.censo.n)
    const ponto = { x: token.x, y: token.y, piso: pisoDe(token) }
    return [{ chave: pessoa.id, nome: token.name.trim() || pessoa.nome, oficio: oficioNaTela(pessoa, token.name), conhecida: conhecidas.has(pessoa.id), faz: 'ficha', chegou: true, onde: { sceneId, lugar: lugarDoPonto(map, moradia, ponto), destino: { tipo: 'ficha', tokenId: token.id, ...ponto } } }]
  })
}

/** Quem mora nas casas da cena: os que andam nela agora e, com os NPCs pausados ou a casa aberta, os que só estão no mapa. */
function moradoresDaCena(cidade: Cidade, populacao: PopulacaoDaCampanha, { sceneId, map, gente }: CenaComGente, conhecidas: ReadonlySet<string>, periodo: Periodo): PessoaNaLista[] {
  const censo = censoDasCasas(map, sceneId, populacao)
  if (censo.cidade?.id !== cidade.id) return []
  const andam = new Map(gente.flatMap((f) => (f.morador === undefined ? [] : [[chaveDoMorador(f.morador), f] as const])))
  const salasDaFesta = new Set(eventosDaCena(populacao, sceneId, map, horaDaCena(map, periodo))?.festa?.salas)
  const moradia = moradiaDaCena(map)
  return moradia.casas.flatMap(({ casa, lugar, quem, camas }) =>
    quem.flatMap((n): PessoaNaLista[] => {
      const morador = { casa: casa.id, n }
      const pessoa: PessoaDoCenso | null = pessoaDaCasa(censo, morador)
      if (pessoa === null) return []
      const quemE = { chave: pessoa.id, nome: pessoa.nome, oficio: oficioNaTela(pessoa), conhecida: conhecidas.has(pessoa.id) }
      const f = andam.get(chaveDoMorador(morador))
      if (f?.morador !== undefined) {
        const ponto = { x: f.x, y: f.y, piso: f.morador.piso }
        const daqui = lugarDoPonto(map, moradia, ponto)
        const sala = salaOnde(map, ponto, ponto.piso)
        return [{ ...quemE, ...oQueFaz(f, daqui, lugar, sala === null ? naRuaDaFesta(map, salasDaFesta, ponto) : salasDaFesta.has(sala)), onde: { sceneId, lugar: daqui, destino: { tipo: 'morador', ...morador, ...ponto } } }]
      }
      const leito = camas.get(n) ?? lugar?.leitos[0]
      const destino: DestinoDoIr | null = lugar === null || leito === undefined ? null : { tipo: 'morador', ...morador, x: leito.x, y: leito.y, piso: leito.piso }
      return [{ ...quemE, faz: 'casa', chegou: true, onde: { sceneId, lugar: lugar === null ? { tipo: 'rua' } : { tipo: 'lugar', lugar }, destino } }]
    }),
  )
}

/** Quem o grupo conhece e não está em pé em cena nenhuma: a primeira Sala da zona dele nas cenas carregadas. */
export function conhecidosSemCorpo(cidade: Cidade, cenas: readonly Pick<CenaComGente, 'sceneId' | 'map'>[]): PessoaNaLista[] {
  return cidade.consultados.flatMap(({ zona: zonaId, n }): PessoaNaLista[] => {
    const zona = cidade.zonas.find((z) => z.id === zonaId)
    if (zona === undefined) return []
    const pessoa = pessoaDoCenso(cidade, zona, n)
    const quemE = { chave: pessoa.id, nome: pessoa.nome, oficio: oficioNaTela(pessoa), conhecida: true, faz: 'vive', chegou: true } as const
    for (const { sceneId, map } of cenas) {
      for (const area of map.gente ?? []) {
        const destino = area.zona === zonaId ? destinoDaSala(map, area.sala) : null
        if (destino === null) continue
        const ruaSemNome = destino.tipo === 'rua' && area.mancha?.cercada !== true && area.nome === undefined
        return [{ ...quemE, onde: { sceneId, lugar: ruaSemNome ? { tipo: 'rua' } : { tipo: 'sala', nome: nomeDoLugar(map, area.sala) }, destino } }]
      }
    }
    return [{ ...quemE, onde: null }]
  })
}

/** A gente de fundo das Salas desta cidade, uma linha por Sala. */
function genteDaCena(cidade: Cidade, { sceneId, map, gente }: CenaComGente): GenteNaSala[] {
  const zonas = new Set(cidade.zonas.map((z) => z.id))
  const naArea = new Map<string, number>()
  for (const f of gente) if (f.morador === undefined) naArea.set(f.area, (naArea.get(f.area) ?? 0) + 1)
  return (map.gente ?? []).flatMap((area) => {
    const quantos = naArea.get(area.id) ?? 0
    const destino = area.zona === undefined || !zonas.has(area.zona) || quantos === 0 ? null : destinoDaSala(map, area.sala)
    const nome = nomeDoLugar(map, area.sala)
    return destino === null ? [] : [{ chave: `${sceneId}|${area.id}`, nome, quantos, onde: { sceneId, lugar: { tipo: destino.tipo === 'rua' ? 'rua' as const : 'sala' as const, nome }, destino } }]
  })
}

/** Quem o grupo já consultou, pelo id do censo. */
export const conhecidasDe = (cidade: Cidade): ReadonlySet<string> => new Set(cidade.consultados.map((c) => `${c.zona}:${c.n}`))

/** Cada pessoa uma vez só, a primeira que aparece. Quem o grupo conhece vem no começo; no resto, a ordem do nome, que não dança enquanto eles andam. */
export function naOrdemDaLista(todas: readonly PessoaNaLista[]): PessoaNaLista[] {
  const umaVez = new Map<string, PessoaNaLista>()
  for (const p of todas) if (!umaVez.has(p.chave)) umaVez.set(p.chave, p)
  return [...umaVez.values()].sort((a, b) => Number(b.conhecida) - Number(a.conhecida) || a.nome.localeCompare(b.nome, 'pt-BR') || (a.chave < b.chave ? -1 : 1))
}

/** Onde cada um da cidade está agora. `cenas`: as carregadas, com a aberta na frente (a pessoa que aparece em duas fica na primeira). `periodo`: o do Grupo; a cena presa numa hora vive nela. */
export function ondeCadaUmEsta(cidade: Cidade, populacao: PopulacaoDaCampanha, cenas: readonly CenaComGente[], periodo: Periodo): OndeCadaUm {
  const conhecidas = conhecidasDe(cidade)
  const pessoas = naOrdemDaLista([
    ...cenas.flatMap((c) => fichasDaCena(cidade, populacao, c, conhecidas)),
    ...cenas.flatMap((c) => moradoresDaCena(cidade, populacao, c, conhecidas, periodo)),
    ...conhecidosSemCorpo(cidade, cenas),
  ])
  return { pessoas, gente: cenas.flatMap((c) => genteDaCena(cidade, c)) }
}
