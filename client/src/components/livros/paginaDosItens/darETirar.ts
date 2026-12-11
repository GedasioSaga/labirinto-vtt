import { armasDosCartoes, limiteDeArmas } from '../../../lib/batalha/leituraDaFicha'
import { ITEM_QUANTIDADE_MAX, quantidadeDe } from '../../../lib/items'
import { chaveDoNomeDaEntrada, DADOS_DO_TIPO, podeReceber } from '../../../lib/livros/catalogo'
import type { ResultadoDoPor } from '../../../lib/livros/coisaERegra'
import { entraNaBatalha, variacoesDe } from '../../../lib/livros/combate'
import type { GrupoDeFichas } from '../../../lib/livros/gruposDaBiblioteca'
import type { EntradaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'
import type { FichaQueRecebeu } from '../../../lib/mochila/darNaFicha'
import { cartoesDaAba, type CartaoDaFicha, type Personagem } from '../../../lib/personagem'
import type { AbaDoSistema } from '../../../lib/sistemaDeRpg'
import { useMundoDoLivroStore } from '../../../stores/mundoDoLivroStore'
import { useToastStore } from '../../../stores/toastStore'
import { formatarNumero, primeiroNome } from '../comum'

/*
 * O "Dar a…" e o "Tirar da ficha" da biblioteca (páginas Itens e
 * Habilidades): quem pode receber, o cartão que entra na aba, as frases do
 * aviso e o Desfazer. Saiu do `PaginaItens.tsx` (Fase 3 da arrumação).
 */

export function mensagemDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

/** Quem pode receber: jogadores, NPCs de combate (modelos e únicos) e os de cenário; as variações herdam do modelo. */
export function gruposQueRecebem(personagens: readonly Personagem[]): GrupoDeFichas[] {
  const npcs = personagens.filter((personagem) => personagem.tipo === 'npc' && podeReceber(personagem))
  return [
    { rotulo: 'Jogadores', fichas: personagens.filter((personagem) => personagem.tipo === 'jogador') },
    { rotulo: 'NPCs de combate', fichas: npcs.filter(entraNaBatalha) },
    { rotulo: 'Só no cenário', fichas: npcs.filter((personagem) => !entraNaBatalha(personagem)) },
  ].filter((grupo) => grupo.fichas.length > 0)
}

/** "Recruta da Marinha (modelo de 3 variações)": dar ao modelo dá a todas. */
export function rotuloDaFicha(personagem: Personagem, personagens: readonly Personagem[]): string {
  if (personagem.tipo !== 'npc') return personagem.nome
  const n = variacoesDe(personagem.id, personagens).length
  return n === 0 ? personagem.nome : `${personagem.nome} (modelo de ${n} ${n === 1 ? 'variação' : 'variações'})`
}

/**
 * O cartão no fim da aba, se ela ainda não tem um com o mesmo nome. A MESMA
 * mudança vale para o disco e para a cópia aberta do editor
 * (`editarRpgDaPasta` a aplica duas vezes), então o cartão chega pronto, com
 * id fixo: as duas cópias ficam com o mesmo cartão e o Desfazer acha nas duas.
 */
export function comCartao(personagem: Personagem, abaId: string, cartao: CartaoDaFicha): Personagem {
  const atuais = cartoesDaAba(personagem, abaId)
  const chave = chaveDoNomeDaEntrada(cartao.nome)
  if (atuais.some((atual) => atual.id === cartao.id || chaveDoNomeDaEntrada(atual.nome) === chave)) return personagem
  return { ...personagem, abas: { ...personagem.abas, [abaId]: [...atuais, cartao] } }
}

export function fraseDaRecusa(motivo: 'semAba' | 'jaTem' | 'variacao', ficha: Personagem, entrada: EntradaDaBiblioteca): string {
  if (motivo === 'jaTem') return `${ficha.nome} já tem ${entrada.nome}.`
  if (motivo === 'semAba') return `A ficha deste sistema não tem a aba ${DADOS_DO_TIPO[entrada.tipo].nome}.`
  return `${ficha.nome} é variação: ponha no modelo para dar a todas.`
}

/** "Sabre entrou em Armas de Aira. Agora são 2 armas: na batalha Aira escolhe 1." */
export function fraseDoPor(entrada: EntradaDaBiblioteca, ficha: Personagem, aba: AbaDoSistema, variacoes: number, resultado: Extract<ResultadoDoPor, { ok: true }>): string {
  const nas = variacoes === 0 ? '' : variacoes === 1 ? ' e na variação' : ` e nas ${variacoes} variações`
  let frase = `${entrada.nome} entrou em ${aba.nome} de ${ficha.nome}${nas}.`
  const limite = limiteDeArmas(resultado.personagem)
  if (resultado.passaDoLimiteDeArmas && limite !== null) {
    frase += ` Agora são ${armasDosCartoes(resultado.personagem).length} armas: na batalha ${primeiroNome(ficha.nome)} escolhe ${limite}.`
  }
  return frase
}

/**
 * "Garrucha entrou na mochila de Aira.", "40 Bala de Prata entraram na mochila
 * de Aira." ou, na pilha, "Mais 40 Bala de Prata na mochila de Aira: agora são
 * 52." Pedido maior que o que coube (a pilha para no teto) diz quantos couberam.
 */
export function fraseDoPorNaMochila(nome: string, ficha: Personagem, recebido: FichaQueRecebeu, pedidos: number): string {
  const vaga = (recebido.personagem.mochila ?? []).find((item) => item.id === recebido.vagaId)
  const total = vaga === undefined ? recebido.entraram : quantidadeDe(vaga)
  const noTeto = recebido.entraram < pedidos ? ` Só couberam ${formatarNumero(recebido.entraram)} dos ${formatarNumero(pedidos)}: a pilha vai até ${formatarNumero(ITEM_QUANTIDADE_MAX)}.` : ''
  if (total > recebido.entraram) return `Mais ${formatarNumero(recebido.entraram)} ${nome} na mochila de ${ficha.nome}: agora são ${formatarNumero(total)}.${noTeto}`
  if (recebido.entraram > 1) return `${formatarNumero(recebido.entraram)} ${nome} entraram na mochila de ${ficha.nome}.${noTeto}`
  return `${nome} entrou na mochila de ${ficha.nome}.`
}

/** Grava pelo funil do mundo e conta o resultado do Desfazer num aviso. */
export function mudarComAviso(mudanca: (lista: Personagem[]) => Personagem[]): void {
  useMundoDoLivroStore
    .getState()
    .mudar(mudanca)
    .then(
      () => useToastStore.getState().push('info', 'Desfeito.'),
      (erro: unknown) => useToastStore.getState().push('error', `Não deu para desfazer: ${mensagemDoErro(erro)}`),
    )
}

type VagaDaMochila = NonNullable<Personagem['mochila']>[number]

/** O que "Tirar da ficha" tirou: o cartão (com a aba) e as vagas da mochila, para o Desfazer pôr de volta. */
export interface Tirado {
  cartao: { abaId: string; cartao: CartaoDaFicha } | null
  vagas: VagaDaMochila[]
}
