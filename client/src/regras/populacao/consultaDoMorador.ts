import { MORADORES_DA_CIDADE_PADRAO, TETO_DE_CIDADES, TETO_DE_ZONAS_DA_CIDADE, type Cidade, type PopulacaoDaCampanha, type Zona } from '../../types/populacao'
import type { Epoca } from '../../types/mapa/epoca'
import { consultar, type ConsultaRecusada, type EnderecoDaPessoa, type PessoaDoCenso } from './censo'
import type { PapelNaLoja } from './loja/pessoas'
import { sementeSemCidade } from './quemE'

/**
 * "FALO COM AQUELE ALI" NO CENSO (População, fatia 3): a consulta de `censo.ts` com a zona das casas da cena criada na hora, se é a primeira
 * conversa dali, e a cidade também, se nenhuma da campanha serve à cena. Tudo é um passo só do desfazer da população. Puro.
 */
export interface ConsultaNaCena {
  /** A cidade da cena (`cidadeDaCena`); `null` = nasce uma. */
  readonly cidadeId: string | null
  /** O id e o nome da cidade que nasce. */
  readonly nova: Pick<Cidade, 'id' | 'nome'>
  /** A época da cidade que nasce: a da cena (`epocaSemCidade`), senão a pessoa mudaria de nome na conversa. Ausente = medieval. */
  readonly epoca?: Epoca
  /** A zona da pessoa: a que a cidade já tem com este id, ou esta mesma, nova. */
  readonly zona: Zona
  readonly n: number
  readonly sceneId: string
  /** O que ela faz na loja da cena, se faz (`consultar` do censo). Ausente = o ofício do sorteio. */
  readonly oficio?: string
}

/** O ofício de quem trabalha numa loja da cena; quem só espera na fila tem o do censo. */
export const OFICIO_NA_LOJA: Readonly<Record<Exclude<PapelNaLoja, 'fila'>, string>> = { atende: 'lojista', ajuda: 'ajudante de loja', vigia: 'segurança' }

export type ResultadoNaCena =
  | { ok: true; populacao: PopulacaoDaCampanha; cidadeId: string; semente: string; endereco: EnderecoDaPessoa; pessoa: PessoaDoCenso }
  | { ok: false; motivo: ConsultaRecusada }

export function consultarNaCena(antes: PopulacaoDaCampanha | undefined, pedido: ConsultaNaCena): ResultadoNaCena {
  const populacao = antes ?? { sessao: 1, cidades: [] }
  const achada = populacao.cidades.find((c) => c.id === pedido.cidadeId)
  if (achada === undefined && populacao.cidades.length >= TETO_DE_CIDADES) return { ok: false, motivo: 'teto' }
  const epoca = pedido.epoca ?? 'medieval'
  const base: Cidade = achada ?? { ...pedido.nova, semente: sementeSemCidade(epoca), epoca, moradores: MORADORES_DA_CIDADE_PADRAO, zonas: [], consultados: [], cenas: pedido.sceneId === '' ? [] : [pedido.sceneId] }
  const temZona = base.zonas.some((z) => z.id === pedido.zona.id)
  if (!temZona && base.zonas.length >= TETO_DE_ZONAS_DA_CIDADE) return { ok: false, motivo: 'teto' }
  const endereco = { zona: pedido.zona.id, n: pedido.n }
  const consulta = consultar(temZona ? base : { ...base, zonas: [...base.zonas, pedido.zona] }, endereco, populacao.sessao, pedido.oficio)
  if (!consulta.ok) return consulta
  const { cidade, pessoa } = consulta
  const cidades = achada === undefined ? [...populacao.cidades, cidade] : cidade === achada ? populacao.cidades : populacao.cidades.map((c) => (c.id === cidade.id ? cidade : c))
  return { ok: true, populacao: antes !== undefined && cidades === antes.cidades ? antes : { ...populacao, cidades }, cidadeId: cidade.id, semente: cidade.semente, endereco, pessoa }
}
