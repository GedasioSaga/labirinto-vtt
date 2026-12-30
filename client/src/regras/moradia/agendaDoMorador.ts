import type { MetaDoMorador } from '../../lib/vida/moradores/estado'
import type { MapData, Periodo } from '../../types/map'
import { type EventosNasCasas, quemVaiAFesta } from '../populacao/eventosNaCena'
import { type PessoaDaLoja, pessoasDasLojas } from '../populacao/loja/pessoas'
import { horaDeDormir } from './horaDeDormir'
import type { Leito } from './leitos'
import { type CasaComGente, chaveDoMorador, type LojaComDono } from './quemMoraOnde'

/*
 * A AGENDA DO MORADOR (30/12/2026, saiu de `lib/vida/moradores/passo.ts`): o que cada um quer numa hora do dia, com a loja e os eventos da cidade.
 * O passo pergunta pela hora de agora, e a lista "Onde cada um está" por qualquer uma: uma conta só, para a lista não prometer o que ele não faz. Pura.
 */

/** As horas em que a loja o segura; sem loja, ou com ela sem poder abrir, nenhuma. */
const horasDaLoja = (loja: LojaComDono | null): readonly Periodo[] => (loja === null || loja.falta !== null ? [] : loja.abre)

/** O que ele quer nesta hora, sem a festa. */
export function metaDaHora(quem: { leito: Leito | null; loja: LojaComDono | null }, periodo: Periodo): MetaDoMorador {
  if (quem.loja !== null && quem.loja.posto !== null && quem.loja.abre.includes(periodo)) return 'balcao'
  return quem.leito !== null && horaDeDormir(horasDaLoja(quem.loja)) === periodo ? 'cama' : 'casa'
}

/** Quem atende, a equipe e a fila das lojas nesta hora, pela chave do morador; no toque de recolher, ninguém. */
export function naLojaNaHora(map: MapData, periodo: Periodo, agora: number, eventos: EventosNasCasas | null): ReadonlyMap<string, PessoaDaLoja> {
  const trabalham = eventos?.todosEmCasa === true ? [] : pessoasDasLojas(map, periodo, agora, eventos?.filaDaFeira ?? 0)
  return new Map(trabalham.map((p) => [chaveDoMorador(p.quem), p]))
}

/** Quem vai à festa nesta hora, pela chave: a força dela em % dos que não trabalham nem esperam em loja nenhuma. */
export function naFestaNaHora(casas: readonly CasaComGente[], daLoja: ReadonlyMap<string, PessoaDaLoja>, periodo: Periodo, eventos: EventosNasCasas | null): ReadonlySet<string> {
  const festa = eventos?.festa ?? null
  if (festa === null) return new Set()
  const livres = casas.flatMap(({ casa, quem }) => quem.map((n) => chaveDoMorador({ casa: casa.id, n }))).filter((chave) => metaDaHora({ leito: null, loja: daLoja.get(chave)?.loja ?? null }, periodo) !== 'balcao')
  return quemVaiAFesta(livres, festa.valor)
}
