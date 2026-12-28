/** Os TEXTOS DA LISTA "ONDE CADA UM ESTÁ" (Cidade viva, parte 2, B8): o que cada pessoa faz agora e o lugar. Só texto. */
import type { MoradiaDaCena } from '../../regras/moradia/quemMoraOnde'
import type { FazAgora, LugarDeAgora, PessoaNaLista } from '../../regras/populacao/ondeEsta'
import { lugaresComCama, nomeDaCasa, nomeDaLoja } from './rotulosDaMoradia'
import { quantos, SALA_SEM_NOME } from './rotulosDaPopulacao'

export const ONDE_CADA_UM_ESTA = 'Onde cada um está'
export const BUSCAR = 'Buscar'
export const DICA_DA_BUSCA = 'Nome, ofício ou lugar'
export const IR = 'Ir'
export const irAte = (nome: string): string => `Ir até ${nome} no mapa`
export const GENTE_DE_PASSAGEM = 'Gente de passagem'
export const FORA_DAS_CENAS = 'Fora das cenas abertas'
export const CASA_ABERTA = 'A casa ficou aberta ou saiu do mapa'
export const O_GRUPO_CONHECE = 'o grupo conhece'
export const NINGUEM_AQUI = 'Ninguém desta cidade está nas cenas abertas. Ponha moradores em "Casas desta cena" ou pinte ruas e salas com o pincel Zona (Sala › Zona).'
export const nadaCom = (busca: string): string => `Nada com "${busca}". Busque por nome, ofício ou lugar.`
export const mostrarMais = (faltam: number): string => `Mostrar mais (faltam ${faltam.toLocaleString('pt-BR')})`
export const pessoas = (n: number): string => quantos(n, 'pessoa', 'pessoas')

/** Já está lá, e a caminho. */
const FAZ: Readonly<Record<FazAgora, readonly [string, string]>> = {
  ficha: ['No mapa', 'No mapa'],
  atende: ['Atende', 'Indo trabalhar'],
  ajuda: ['Ajuda no balcão', 'Indo trabalhar'],
  vigia: ['Faz a segurança', 'Indo trabalhar'],
  fila: ['Na fila', 'Indo para a fila'],
  festa: ['Na festa', 'Indo para a festa'],
  casa: ['Em casa', 'Voltando para casa'],
  cama: ['Dormindo', 'Indo dormir'],
  vive: ['Costuma estar', 'Costuma estar'],
}
const oQueFazAgora = ({ faz, chegou }: Pick<PessoaNaLista, 'faz' | 'chegou'>): string => FAZ[faz][chegou ? 0 : 1]

/** "Na fila · Loja 2", "Costuma estar em Largo", "Indo para a festa · passando por Loja 2": a caminho, o lugar é por onde passa, e não o destino. */
export function agoraDaPessoa(pessoa: Pick<PessoaNaLista, 'faz' | 'chegou'>, lugar: string, naRua: boolean): string {
  if (pessoa.faz === 'vive') return `${oQueFazAgora(pessoa)} ${naRua ? '' : 'em '}${lugar}`
  return `${oQueFazAgora(pessoa)} · ${pessoa.chegou || naRua ? '' : 'passando por '}${lugar}`
}

/** O nome do lugar, o mesmo das fichas "Casas" e "Lojas desta cena". */
export function nomeDoLugarDeAgora(lugar: LugarDeAgora, moradia: MoradiaDaCena): string {
  if (lugar.tipo === 'rua') return lugar.nome ?? 'na rua'
  if (lugar.tipo === 'sala') return lugar.nome || SALA_SEM_NOME
  return lugaresComCama(moradia).some((l) => l.id === lugar.lugar.id) ? nomeDaCasa(lugar.lugar, moradia) : nomeDaLoja(lugar.lugar, moradia)
}
