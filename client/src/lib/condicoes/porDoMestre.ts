import { aplicarAjustes, type Ajuste } from '../ajusteDaFicha'
import { ajustesDaCura, ajustesDoDano } from '../batalha/reacao'
import { numeroDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { CondicaoPropria } from '../../types/map'
import { estourosNaFicha, type DisparoDoGatilho } from './gatilho'
import { porCondicao, type PedidoDeCondicao } from './naFicha'

/** Um recurso da vida que o estouro mexeu: de quanto para quanto (o Desfazer volta só se ainda estiver em `para`). */
export interface VidaDoEstouro {
  chave: string
  de: number
  para: number
}

/** A ficha com a condição posta pelo mestre, o que estourou na hora e o que isso fez na vida. */
export interface PostaPeloMestre {
  personagem: Personagem
  disparos: DisparoDoGatilho[]
  vida: VidaDoEstouro[]
}

/** O que os ajustes mudaram nos recursos de `antes` para `depois`, chave a chave. */
function vidaMexida(antes: Personagem, depois: Personagem, ajustes: readonly Ajuste[]): VidaDoEstouro[] {
  const chaves = [...new Set(ajustes.filter((ajuste) => ajuste.parte === 'recurso').map((ajuste) => ajuste.chave))]
  return chaves.flatMap((chave) => {
    const de = numeroDaFicha(antes.recursos, chave)
    const para = numeroDaFicha(depois.recursos, chave)
    return de === para ? [] : [{ chave, de, para }]
  })
}

/**
 * L5e DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou da L5d" (f)): o "Pôr condição" do mestre
 * na ficha, fora da batalha (Livros, o menu do token, o painel), com o gatilho de pilhas. A condição que juntou N pilhas
 * estoura NA HORA (`estourosNaFicha`, a mesma regra do "Ao acertar" do item), e o dano e a cura do estouro vão para a vida
 * aqui, porque fora da batalha não há linha de golpe que os leve. Um de cada vez: a cura lê a vida depois do dano. Sem
 * sistema, a condição estoura e a vida fica (não há vida para mexer). Puro.
 */
export function porCondicaoComEstouro(atual: Personagem, pedido: PedidoDeCondicao, criadas: readonly CondicaoPropria[], sistema: SistemaDeRpg | null, quem: string, agora: number): PostaPeloMestre {
  const posta = porCondicao(atual, pedido, criadas)
  if (posta === atual) return { personagem: atual, disparos: [], vida: [] }
  const estouro = estourosNaFicha(posta, criadas)
  if (estouro.disparos.length === 0 || sistema === null) return { personagem: estouro.personagem, disparos: estouro.disparos, vida: [] }
  const doDano = ajustesDoDano(estouro.personagem, sistema, estouro.dano, true)
  const comDano = doDano.length === 0 ? estouro.personagem : aplicarAjustes(estouro.personagem, sistema, doDano, quem, agora)
  const daCura = ajustesDaCura(comDano, sistema, estouro.cura)
  const comCura = daCura.length === 0 ? comDano : aplicarAjustes(comDano, sistema, daCura, quem, agora)
  return { personagem: comCura, disparos: estouro.disparos, vida: vidaMexida(estouro.personagem, comCura, [...doDano, ...daCura]) }
}
