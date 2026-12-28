import { sementeDoTexto } from '../../lib/dados3d/acaso'
import type { MapData, Token } from '../../types/map'
import type { Epoca } from '../../types/mapa/epoca'
import type { CensoDaFicha, Cidade, PopulacaoDaCampanha, Zona } from '../../types/populacao'
import type { LugarDaCena } from '../moradia/lugares'
import { camasDasFichas, chaveDoMorador, moradiaDaCena, type Morador } from '../moradia/quemMoraOnde'
import { pessoaDoCenso, type CidadeDoCenso, type PessoaDoCenso } from './censo'
import { zonaDasCasas } from './zonaDasCasas'

/*
 * QUEM É AQUELE MORADOR (População, fatias 2 e 3): cada morador das casas da cena tem um número no censo, e o número dá sempre a mesma
 * pessoa (`censo.ts`). A pessoa é a que dorme naquela cama: mudar a planta não troca ninguém. Nada é gravado aqui: só o "Falo com aquele
 * ali" guarda. Puro.
 */

export { zonaDasCasas }
/** Quantos números a zona das casas tem: folga para a cena cheia, sem repetir gente. */
export const MORADORES_DAS_CASAS = 400

/** A época dos nomes numa cena sem cidade: a dela. A cidade que nasce da primeira conversa ganha a mesma, e ninguém muda de nome. */
export const epocaSemCidade = ({ epoca }: Pick<MapData, 'epoca'>): Epoca => epoca ?? 'medieval'

/** A semente dos nomes numa cena sem cidade, uma por época; a cidade que nasce da primeira conversa usa a mesma, e ninguém muda de nome. */
export const sementeSemCidade = (epoca: Epoca): string => (epoca === 'medieval' ? 'casas' : `casas-${epoca}`)

/**
 * A cidade serve a uma cena que ela não lista? A que o mestre fez (ou mudou de época), a qualquer uma. A que nasceu sozinha de uma
 * conversa, só às da época dela e às pintadas com uma zona dela: senão falar com alguém na cena moderna trocava os nomes da vila inteira.
 */
export function serveACena({ semente, epoca, zonas }: Cidade, map: Pick<MapData, 'epoca' | 'gente'>): boolean {
  if (epoca === epocaSemCidade(map) || semente !== sementeSemCidade(epoca)) return true
  return (map.gente ?? []).some((area) => zonas.some((z) => z.id === area.zona))
}

/** A cidade desta cena: a que a lista, senão a primeira que serve a ela; `null` = nenhuma, e a primeira conversa cria uma. */
export function cidadeDaCena(populacao: PopulacaoDaCampanha | undefined, sceneId: string, map: Pick<MapData, 'id' | 'epoca' | 'gente'>): Cidade | null {
  const cidades = populacao?.cidades ?? []
  const zona = zonaDasCasas(map.id)
  return cidades.find((c) => c.zonas.some((z) => z.id === zona)) ?? cidades.find((c) => c.cenas.includes(sceneId)) ?? cidades.find((c) => serveACena(c, map)) ?? null
}

/** A cidade e a zona de quem já é ficha (`Token.censo`); `null` = uma das duas saiu da campanha, e não há mais quem lembre. */
export function cidadeDaPessoa(populacao: PopulacaoDaCampanha | undefined, censo: CensoDaFicha): { readonly cidade: Cidade; readonly zona: Zona } | null {
  for (const cidade of populacao?.cidades ?? []) {
    const zona = cidade.semente === censo.semente ? cidade.zonas.find((z) => z.id === censo.zona) : undefined
    if (zona !== undefined) return { cidade, zona }
  }
  return null
}

/** A casa da cena em que a ficha dorme, pela cama do dia dela; `null` = ela não dorme em cama nenhuma daqui. */
export function casaDaFicha(map: MapData, token: Token): LugarDaCena | null {
  const camas = camasDasFichas([token])
  return camas.length === 0 ? null : (moradiaDaCena(map).lugares.find((l) => l.camas.some((c) => camas.includes(c.id))) ?? null)
}

/** A zona das casas como nasce. */
export function zonaDasCasasNova({ id, name }: Pick<MapData, 'id' | 'name'>): Zona {
  return { id: zonaDasCasas(id), nome: name.trim() === '' ? 'Casas' : `Casas de ${name.trim()}`, uso: 'moradia', padrao: 'medio', moradores: MORADORES_DAS_CASAS }
}

/** O número que a cama dá a quem mora nela (`<id do objeto>#<vaga>`; sem cama, a chave do morador). Dois no mesmo número: o segundo anda para o próximo livre. */
export const numeroDaCama = (zonaId: string, chave: string, moradores = MORADORES_DAS_CASAS): number => sementeDoTexto(`${zonaId}|${chave}`) % Math.max(1, moradores)

export interface CensoDasCasas {
  readonly cidade: Cidade | null
  readonly zona: Zona
  /** O número de cada morador na zona, pela chave dele (`chaveDoMorador`). */
  readonly numeros: ReadonlyMap<string, number>
  /** A dos nomes enquanto `cidade` é `null`. */
  readonly epoca: Epoca
}

/** Os números de todos os moradores da cena. Dois que cairiam no mesmo número: o segundo pega o próximo livre. */
export function censoDasCasas(map: MapData, sceneId: string, populacao: PopulacaoDaCampanha | undefined): CensoDasCasas {
  const cidade = cidadeDaCena(populacao, sceneId, map)
  const zona = cidade?.zonas.find((z) => z.id === zonaDasCasas(map.id)) ?? zonaDasCasasNova(map)
  // Quem já virou ficha continua com o número dele: ninguém mais o usa.
  const usados = new Set(map.tokens.flatMap((t) => (t.censo?.zona === zona.id ? [t.censo.n] : [])))
  const numeros = new Map<string, number>()
  for (const { casa, quem, camas } of moradiaDaCena(map).casas) {
    for (const n of quem) {
      const morador = { casa: casa.id, n }
      let numero = numeroDaCama(zona.id, camas.get(n)?.chave ?? chaveDoMorador(morador), zona.moradores)
      for (let k = 0; k < zona.moradores && usados.has(numero); k += 1) numero = (numero + 1) % zona.moradores
      usados.add(numero)
      numeros.set(chaveDoMorador(morador), numero)
    }
  }
  return { cidade, zona, numeros, epoca: epocaSemCidade(map) }
}

/** A pessoa que aquele morador é; `null` = ele não mora mais na cena. */
export function pessoaDaCasa(censo: CensoDasCasas, morador: Morador): PessoaDoCenso | null {
  const n = censo.numeros.get(chaveDoMorador(morador))
  if (n === undefined) return null
  const cidade: CidadeDoCenso = censo.cidade ?? { semente: sementeSemCidade(censo.epoca), epoca: censo.epoca, consultados: [] }
  return pessoaDoCenso(cidade, censo.zona, n)
}
