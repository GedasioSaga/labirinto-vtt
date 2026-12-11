import { itemParaDar, type ItemDoCatalogo as ItemDoAcervo } from '../../../lib/acervoDeItens'
import { quantidadeDe, type ItemParaDar } from '../../../lib/items'
import { ehDoAcervo } from '../../../lib/livros/acervoNoLivro'
import { chaveDoNomeDaEntrada, regraDaCoisa, tirarDaFicha, type EntradaParaFicha, type ItemDoCatalogo } from '../../../lib/livros/catalogo'
import { desfazerPosto, porCoisaNaFicha, porEntradaNaFicha, type PostoNaFicha } from '../../../lib/livros/coisaERegra'
import { variacoesDe } from '../../../lib/livros/combate'
import { vagaDaEntrada } from '../../../lib/livros/gruposDaBiblioteca'
import type { EntradaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'
import { darNaFicha, type FichaQueRecebeu } from '../../../lib/mochila/darNaFicha'
import { cartoesDaAba, type Personagem } from '../../../lib/personagem'
import type { AbaDoSistema, SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { useMundoDoLivroStore } from '../../../stores/mundoDoLivroStore'
import { useToastStore } from '../../../stores/toastStore'
import { trocarFicha } from '../comum'
import { comCartao, fraseDaRecusa, fraseDoPor, fraseDoPorNaMochila, mensagemDoErro, mudarComAviso, type Tirado } from './darETirar'

/*
 * O "Dar a…" e o "Tirar da ficha" da biblioteca gravando na ficha, e o "Nas
 * mochilas" da escolhida. A página monta o contexto no clique, com os valores
 * do render de agora. Saiu do `PaginaItens.tsx` (Fase 3 da arrumação).
 */

/** O que o dar e o tirar leem da página e como avisam. */
export interface ContextoDoDar {
  sistema: SistemaDeRpg
  personagens: readonly Personagem[]
  doAcervo: readonly ItemDoAcervo[]
  itens: readonly ItemDoCatalogo[]
  /** Dar em andamento (`ficha:entrada`): o clique duplo não grava duas vezes. */
  pondo: Set<string>
  abaDe: (entrada: EntradaDaBiblioteca) => AbaDoSistema | undefined
  coisaLigada: (entrada: EntradaParaFicha) => ItemParaDar | undefined
  /** A ficha recebeu: vira a última que recebeu e ganha o latão. */
  aoReceber: (fichaId: string) => void
  /** Guarda o Desfazer para o aviso e para o Ctrl+Z. */
  avisar: (texto: string, desfazer: () => void) => void
}

/**
 * "DAR", A PORTA ÚNICA (lib/livros/coisaERegra.ts): a coisa do Acervo vai
 * para a MOCHILA (e, se o livro tem a arma ligada a ela, o cartão da regra
 * também); a arma vira cartão (com o `itemId`) e a coisa ligada entra na
 * mochila; o resto vira cartão. O resultado é calculado UMA vez sobre a
 * ficha de agora e aplicado igual no disco e na cópia do editor.
 * `quantidade` (o "Quantos" do menu) vale só para a coisa que empilha: entra
 * de uma vez na mesma vaga, com um aviso e um Desfazer só; a que não empilha
 * vai uma (a regra da pilha é a de `darNaFicha`).
 */
export async function darPelaBiblioteca(contexto: ContextoDoDar, entrada: EntradaDaBiblioteca, ficha: Personagem, quantidade = 1): Promise<void> {
  const { sistema, personagens, doAcervo, itens, pondo, abaDe, coisaLigada, aoReceber, avisar } = contexto
  const toasts = useToastStore.getState()
  const vagaNova = crypto.randomUUID()
  const resultado = ehDoAcervo(entrada)
    ? porCoisaNaFicha(ficha, itemParaDar(entrada.acervo, doAcervo), regraDaCoisa(itens, entrada.id), sistema, vagaNova)
    : porEntradaNaFicha(ficha, entrada, sistema, coisaLigada(entrada), vagaNova)
  if (!resultado.ok) {
    toasts.push('info', resultado.motivo === 'cheia' ? `${ficha.nome} já carrega o máximo de ${entrada.nome}.` : fraseDaRecusa(resultado.motivo, ficha, entrada))
    return
  }
  const posto = resultado.cartao
  const cartao = posto === null ? undefined : cartoesDaAba(resultado.personagem, posto.abaId).find((atual) => atual.id === posto.cartaoId)
  const coisa = resultado.coisa
  const chave = `${ficha.id}:${entrada.id}`
  // A trava do clique duplo vale para o cartão (dois cliques seriam o mesmo cartão); a coisa sozinha empilha.
  if (cartao !== undefined && pondo.has(chave)) return
  if (cartao !== undefined) pondo.add(chave)
  // Objeto, não `let`: o TypeScript não vê a atribuição feita dentro da mudança e trataria o valor como sempre nulo.
  const doDisco: { recebido: FichaQueRecebeu | null; achou: boolean } = { recebido: null, achou: false }
  try {
    await useMundoDoLivroStore.getState().mudar((lista) =>
      trocarFicha(lista, ficha.id, (atual) => {
        doDisco.achou = true
        const comOCartao = posto === null || cartao === undefined ? atual : comCartao(atual, posto.abaId, cartao)
        if (coisa === null) return comOCartao
        const deu = darNaFicha(comOCartao, coisa, quantidade, vagaNova)
        if (deu === null) return comOCartao
        doDisco.recebido ??= deu
        return deu.personagem
      }),
    )
  } catch (erro) {
    toasts.push('error', `Não deu para dar ${entrada.nome} a ${ficha.nome}: ${mensagemDoErro(erro)}`)
    return
  } finally {
    pondo.delete(chave)
  }
  if (!doDisco.achou) {
    toasts.push('error', `Não deu para dar ${entrada.nome}: a ficha de ${ficha.nome} não está mais nesta pasta.`)
    return
  }
  aoReceber(ficha.id)
  const recebido = doDisco.recebido
  const desfazer: PostoNaFicha = { cartao: posto, vaga: recebido === null ? null : { vagaId: recebido.vagaId, entraram: recebido.entraram } }
  const aba = abaDe(entrada)
  const frases = [
    ...(cartao !== undefined && aba !== undefined ? [fraseDoPor(entrada, ficha, aba, variacoesDe(ficha.id, personagens).length, resultado)] : []),
    ...(recebido !== null ? [fraseDoPorNaMochila(coisa?.nome ?? entrada.nome, ficha, recebido, coisa?.empilhavel === true ? quantidade : 1)] : []),
  ]
  avisar(frases.join(' '), () => mudarComAviso((lista) => trocarFicha(lista, ficha.id, (atual) => desfazerPosto(atual, desfazer))))
}

/**
 * "TIRAR DA FICHA" (o "Quem tem" do papel): sai o cartão de mesmo nome da
 * aba de destino e as vagas da coisa ligada na mochila. O Desfazer põe de
 * volta o mesmo cartão e as mesmas vagas.
 */
export async function tirarPelaBiblioteca({ abaDe, avisar }: Pick<ContextoDoDar, 'abaDe' | 'avisar'>, entrada: EntradaDaBiblioteca, ficha: Personagem): Promise<void> {
  const aba = abaDe(entrada)
  const chave = chaveDoNomeDaEntrada(entrada.nome)
  const tirado: Tirado = { cartao: null, vagas: [] }
  let primeira = true
  try {
    await useMundoDoLivroStore.getState().mudar((lista) =>
      trocarFicha(lista, ficha.id, (atual) => {
        let depois = atual
        const cartao = aba === undefined ? undefined : cartoesDaAba(atual, aba.id).find((atualDaAba) => chaveDoNomeDaEntrada(atualDaAba.nome) === chave)
        if (aba !== undefined && cartao !== undefined) depois = tirarDaFicha(depois, aba.id, cartao.id)
        const vagas = (atual.mochila ?? []).filter((vaga) => vagaDaEntrada(entrada, vaga))
        if (vagas.length > 0) depois = { ...depois, mochila: (depois.mochila ?? []).filter((vaga) => !vagaDaEntrada(entrada, vaga)) }
        // A mudança roda no disco e na cópia do editor: o Desfazer guarda o que saiu do disco (a primeira).
        if (primeira) {
          primeira = false
          tirado.cartao = aba !== undefined && cartao !== undefined ? { abaId: aba.id, cartao } : null
          tirado.vagas = vagas
        }
        return depois
      }),
    )
  } catch (erro) {
    useToastStore.getState().push('error', `Não deu para tirar ${entrada.nome} de ${ficha.nome}: ${mensagemDoErro(erro)}`)
    return
  }
  if (tirado.cartao === null && tirado.vagas.length === 0) {
    useToastStore.getState().push('info', `${ficha.nome} não tem mais ${entrada.nome}.`)
    return
  }
  avisar(`${entrada.nome} saiu da ficha de ${ficha.nome}.`, () =>
    mudarComAviso((lista) =>
      trocarFicha(lista, ficha.id, (atual) => {
        const comOCartao = tirado.cartao === null ? atual : comCartao(atual, tirado.cartao.abaId, tirado.cartao.cartao)
        const ids = new Set((comOCartao.mochila ?? []).map((vaga) => vaga.id))
        const voltam = tirado.vagas.filter((vaga) => !ids.has(vaga.id))
        return voltam.length === 0 ? comOCartao : { ...comOCartao, mochila: [...(comOCartao.mochila ?? []), ...voltam] }
      }),
    ),
  )
}

/** "Nas mochilas": quantos de cada ficha (as balas no pente contam à parte) e o total. */
export function quantosNasMochilas(itemId: string, quem: readonly Personagem[]) {
  const porFicha = new Map<string, { n: number; pente: number }>()
  let total = 0
  for (const ficha of quem) {
    let n = 0
    let pente = 0
    for (const vaga of ficha.mochila ?? []) {
      if (vaga.itemId === itemId) n += quantidadeDe(vaga)
      if (vaga.pente?.balaId === itemId) pente += vaga.pente.n
    }
    porFicha.set(ficha.id, { n, pente })
    total += n + pente
  }
  return { total, porFicha }
}
