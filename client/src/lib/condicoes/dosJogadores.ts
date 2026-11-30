import { lerMecanica, type DuracaoDoSelo, type Efeito } from '../batalha/mecanica/modelo'
import { guardarMecanica } from '../batalha/mecanica/modelos'
import { propostaQueSeAceita } from '../batalha/mecanica/proposta'
import { JOGADOR_DA_ORIGEM_MAX, type RascunhoDeCondicao } from '../condicoesProprias'
import type { ContaNaSala } from '../contasDosJogadores'
import { MECANICA_GUARDADA_MAX, type CartaoDaFicha, type Personagem } from '../personagem'
import type { CondicaoPropria, OrigemDaCondicao } from '../../types/map'
import { condicaoDoCatalogo, type CondicaoDoCatalogo } from './catalogo'
import { nomesQueImpedem, rascunhoDoLegado, type LegadoDaCondicao } from './legado'
import { chaveDaCondicao, PRAZO_PADRAO, type AjusteDaCondicao, type CondicaoMontada, type CondicaoNaHabilidade } from './modelo'
import { condicaoDoSelo, PREFIXO_DA_PROPRIA } from './seloResultante'
import { condicoesNaFicha, type CondicaoQueMoraNaHabilidade } from './usos'
import { aplicarAjuste, montadaDaHabilidade, nomeDaVariacao } from './variacao'

/**
 * AS CONDIÇÕES DOS JOGADORES (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md E7, D5 e D8): o
 * que a aba "Condições dos jogadores" de Livros › Condições lista e o que os botões dela fazem.
 *
 * O jogador cria ou ajusta a condição no editor da técnica (o app LAN e o site usam o mesmo editor), e ela viaja dentro
 * da proposta dele (`CartaoDaFicha.mecanicaProposta`, a fatia C2): na LAN pelo `personagem.editar`, no site pela op
 * `mecanicaProposta`. Nada novo no fio. Daí:
 *  - PEDIDO: a condição (variação ou própria) num selo da proposta, numa ficha de jogador, que a mecânica que vale ainda
 *    não tem igual no mesmo selo (o dono que mexeu só em outra parte da técnica não gera pedido de condição);
 *  - APROVADA: a condição na mecânica que vale de uma ficha de jogador.
 * As guardadas no catálogo (`CondicaoPropria.origem`) vêm da lista do mestre, não daqui.
 *
 * Aprovar e Recusar decidem a PROPOSTA da técnica inteira, pela regra única de `lib/batalha/mecanica/proposta.ts` (a
 * mesma da janela da ficha). Ajustar troca só a condição daquele selo na proposta (`propostaComACondicao`). "Guardar no
 * catálogo" copia a condição para a lista do mestre com a `origem` (`rascunhoParaOCatalogo`).
 *
 * Puro: sem store, sem Tauri, sem DOM.
 */

/** Uma condição de jogador: o pedido (na proposta) ou a aprovada (na mecânica que vale). */
export interface CondicaoDoJogador {
  /** Única na lista: o estado, a ficha, o cartão e a posição do selo. */
  chave: string
  estado: 'pedido' | 'aprovada'
  personagemId: string
  personagemNome: string
  /** O nome do jogador como a mesa o vê: a conta, o nome de entrada, ou o da ficha. */
  jogador: string
  cartaoId: string
  cartaoNome: string
  /** A posição do selo nos Efeitos da mecânica lida (a da proposta, no pedido). */
  efeito: number
  condicao: CondicaoQueMoraNaHabilidade
}

export interface CondicoesDosJogadores {
  pedidos: CondicaoDoJogador[]
  aprovadas: CondicaoDoJogador[]
}

/** O jogador da ficha como a mesa o vê: a conta ligada (pelo nome dela), o nome de entrada, ou o nome da ficha. */
export function nomeDoJogadorDaFicha(personagem: Personagem, contas: readonly Pick<ContaNaSala, 'id' | 'nome'>[]): string {
  const daConta = personagem.dono === undefined ? undefined : contas.find((conta) => conta.id === personagem.dono)?.nome
  return (daConta ?? personagem.nomeDoJogador ?? personagem.nome).trim() || 'Jogador sem nome'
}

/** As duas são a mesma escolha (o leitor estrito as monta na mesma ordem de chaves). */
function mesmaEscolha(a: CondicaoQueMoraNaHabilidade, b: CondicaoQueMoraNaHabilidade): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Os pedidos e as aprovadas das fichas de jogador, na ordem das fichas e dos cartões. */
export function condicoesDosJogadores(personagens: readonly Personagem[], contas: readonly Pick<ContaNaSala, 'id' | 'nome'>[] = []): CondicoesDosJogadores {
  const pedidos: CondicaoDoJogador[] = []
  const aprovadas: CondicaoDoJogador[] = []
  for (const personagem of personagens) {
    if (personagem.tipo !== 'jogador') continue
    const jogador = nomeDoJogadorDaFicha(personagem, contas)
    const achadas = condicoesNaFicha(personagem)
    for (const achada of achadas) {
      const { lugar } = achada
      if (lugar.tipo !== 'cartao') continue
      const naProposta = lugar.proposta === true
      // O dono mexeu em outra parte da técnica: a condição igual que já vale no mesmo selo não é pedido.
      if (naProposta && achadas.some((outra) => outra.lugar.tipo === 'cartao' && outra.lugar.proposta !== true && outra.lugar.cartaoId === lugar.cartaoId && outra.efeito === achada.efeito && mesmaEscolha(outra.condicao, achada.condicao))) continue
      const estado = naProposta ? 'pedido' : 'aprovada'
      const condicao: CondicaoDoJogador = {
        chave: `${estado}:${personagem.id}:${lugar.cartaoId}:${achada.efeito}`,
        estado,
        personagemId: personagem.id,
        personagemNome: lugar.personagemNome,
        jogador,
        cartaoId: lugar.cartaoId,
        cartaoNome: lugar.cartaoNome,
        efeito: achada.efeito,
        condicao: achada.condicao,
      }
      if (naProposta) pedidos.push(condicao)
      else aprovadas.push(condicao)
    }
  }
  return { pedidos, aprovadas }
}

// ─── A condição montada, para o cartão e o editor ───────────────────────────

/** A original da variação no catálogo, pelo nome do selo e pela mesma precedência da batalha (`condicaoDoSelo`). `null` = não está. */
export function baseDaVariacao(nomeDaBase: string, criadas: readonly CondicaoPropria[]): CondicaoDoCatalogo | null {
  const montada = condicaoDoSelo(nomeDaBase, criadas)
  return montada === null ? null : condicaoDoCatalogo(montada.id, criadas)
}

/** O nome que a condição tem na lista: o da própria, ou "Envenenado (Punho Tóxico)" na variação. */
export function nomeDaCondicaoNaHabilidade(condicao: CondicaoQueMoraNaHabilidade, base: CondicaoDoCatalogo | null): string {
  return condicao.tipo === 'propria' ? condicao.propria.nome : nomeDaVariacao(base?.nome ?? condicao.nomeDaBase, condicao.ajuste.rotulo)
}

/**
 * A condição que a habilidade põe, montada (a mesma que a batalha resolve: a própria, ou a variação sobre a original de
 * AGORA), com o nome da lista. `null` = variação cuja original não está no catálogo (vale pelo nome, como na Arena).
 */
export function montadaNaHabilidade(condicao: CondicaoQueMoraNaHabilidade, base: CondicaoDoCatalogo | null): CondicaoMontada | null {
  if (condicao.tipo === 'propria') return montadaDaHabilidade(condicao.propria, `${PREFIXO_DA_PROPRIA}${chaveDaCondicao(condicao.propria.nome)}`)
  if (base === null) return null
  return { ...aplicarAjuste(base.montada, condicao.ajuste), nome: nomeDaCondicaoNaHabilidade(condicao, base) }
}

/** O começo do id da montada de uma variação sem a original (não colide com o das criadas nem com o da própria). */
export const PREFIXO_SEM_ORIGINAL = 'sem-original:'

/**
 * LC-2 (PENDENCIAS das condições personalizáveis, nº 8): a variação cuja original saiu do catálogo, para a lista de
 * Livros. A batalha a põe só pelo nome, sem regra (`condicaoDoPedido` não acha a base), então a montada não tem peça nem
 * saída; o tipo é o que o ajuste guardou, senão negativa (a natureza de partida do selo).
 */
export function montadaSemOriginal(condicao: Extract<CondicaoQueMoraNaHabilidade, { tipo: 'ajuste' }>): CondicaoMontada {
  return { id: `${PREFIXO_SEM_ORIGINAL}${chaveDaCondicao(condicao.nomeDaBase)}`, nome: nomeDaCondicaoNaHabilidade(condicao, null), tipo: condicao.ajuste.tipo ?? 'negativa', pecas: [], prazo: PRAZO_PADRAO, saidas: [] }
}

// ─── O cartão na ficha ──────────────────────────────────────────────────────

/** O cartão de id `cartaoId` na ficha (os de dentro também); `null` = sumiu. */
export function cartaoNaFicha(personagem: Personagem, cartaoId: string): CartaoDaFicha | null {
  const achar = (cartoes: readonly CartaoDaFicha[]): CartaoDaFicha | null => {
    for (const cartao of cartoes) {
      if (cartao.id === cartaoId) return cartao
      const dentro = achar(cartao.subcartoes)
      if (dentro !== null) return dentro
    }
    return null
  }
  for (const cartoes of Object.values(personagem.abas)) {
    const achado = achar(cartoes)
    if (achado !== null) return achado
  }
  return null
}

/** A ficha com o cartão `cartaoId` trocado (os de dentro também). */
export function fichaComOCartao(personagem: Personagem, cartaoId: string, trocar: (cartao: CartaoDaFicha) => CartaoDaFicha): Personagem {
  const trocarEm = (cartao: CartaoDaFicha): CartaoDaFicha => (cartao.id === cartaoId ? trocar(cartao) : { ...cartao, subcartoes: cartao.subcartoes.map(trocarEm) })
  return { ...personagem, abas: Object.fromEntries(Object.entries(personagem.abas).map(([aba, cartoes]) => [aba, cartoes.map(trocarEm)])) }
}

// ─── Ajustar o pedido ───────────────────────────────────────────────────────

/**
 * O que o editor da condição salvou no "Ajustar" do pedido: a variação (`ajuste: null` = igual à original) ou a própria,
 * com a duração do selo pelo prazo dela (o editor da técnica faz o mesmo ao criar a própria).
 */
export type CondicaoAjustadaNoPedido = { tipo: 'ajuste'; ajuste: AjusteDaCondicao | null } | { tipo: 'propria'; propria: CondicaoNaHabilidade; duracao: DuracaoDoSelo }

/** O selo dos Efeitos da técnica. */
type SeloDosEfeitos = Extract<Efeito, { tipo: 'selo' }>

export type PropostaAjustada = { tipo: 'ajustada'; cartao: CartaoDaFicha } | { tipo: 'falhou'; motivo: string }

/**
 * O "Ajustar" do pedido: a condição do selo `efeito` da proposta trocada pela que o mestre salvou, com as regras do
 * editor da técnica (`components/batalha/blocos/PecasDoSelo.tsx`): a própria dá o nome ao selo; a variação de volta à
 * original devolve a natureza pelo tipo dela; as pilhas só ficam se a condição que resulta soma pilha. O resto da
 * proposta não muda, e ela continua só proposta: quem decide é o Aprovar.
 */
export function propostaComACondicao(cartao: CartaoDaFicha, efeito: number, escolha: CondicaoAjustadaNoPedido, criadas: readonly CondicaoPropria[]): PropostaAjustada {
  const mecanica = propostaQueSeAceita(cartao)
  const selo = mecanica?.efeitos[efeito]
  if (mecanica === null || selo === undefined || selo.tipo !== 'selo') return { tipo: 'falhou', motivo: 'O jogador mudou esta técnica: a condição não está mais na proposta.' }
  const { ajuste: _ajuste, propria: _propria, semRegra: _semRegra, pilhas, ...resto } = selo
  const pilhasSe = (somaPilha: boolean) => (pilhas !== undefined && somaPilha ? { pilhas } : {})
  let novo: SeloDosEfeitos
  if (escolha.tipo === 'propria') {
    novo = { ...resto, ...pilhasSe(escolha.propria.prazo.deNovo === 'pilha'), nome: escolha.propria.nome, duracao: escolha.duracao, propria: escolha.propria }
  } else {
    const base = condicaoDoSelo(selo.nome, criadas)
    if (escolha.ajuste !== null) {
      if (base === null) return { tipo: 'falhou', motivo: `A original (${selo.nome}) não está no catálogo.` }
      novo = { ...resto, ...pilhasSe(aplicarAjuste(base, escolha.ajuste).prazo.deNovo === 'pilha'), ajuste: escolha.ajuste }
    } else {
      // Igual à original: sem a variação, com a natureza da original de volta (o mesmo selo que escolher a original dá).
      const natureza: SeloDosEfeitos['natureza'] = base === null ? undefined : base.tipo === 'positiva' ? 'buff' : 'debuff'
      novo = { ...resto, ...pilhasSe(base?.prazo.deNovo === 'pilha'), ...(natureza === undefined ? {} : { natureza }) }
    }
  }
  const guardada = guardarMecanica({ ...mecanica, efeitos: mecanica.efeitos.map((cada, indice) => (indice === efeito ? novo : cada)) })
  if (JSON.stringify(guardada).length > MECANICA_GUARDADA_MAX) return { tipo: 'falhou', motivo: 'A técnica ficaria grande demais para guardar: tire peças da condição.' }
  const lida = lerMecanica(guardada)
  if (lida.tipo !== 'pecas') return { tipo: 'falhou', motivo: lida.tipo === 'invalida' ? `A proposta não se leria: ${lida.motivo}.` : 'A proposta não se leria.' }
  return { tipo: 'ajustada', cartao: { ...cartao, mecanicaProposta: guardada } }
}

// ─── Guardar no catálogo ────────────────────────────────────────────────────

const SEM_LEGADO: LegadoDaCondicao = { pecas: [], confira: [] }

/** A origem da condição que veio de um jogador, no teto do leitor (o nome que passa do teto faria a origem sumir na leitura). */
export function origemDoJogador(jogador: string, personagemId: string): OrigemDaCondicao {
  return { jogador: jogador.trim().slice(0, JOGADOR_DA_ORIGEM_MAX).trim() || 'Jogador sem nome', personagemId }
}

/**
 * "Guardar no catálogo" (D5): o rascunho da condição criada a partir da que mora na habilidade, com o nome livre na lista
 * do mestre (o da habilidade, ou com um número no fim) e a pastilha dela (a da original, na variação). `origem` = de que
 * jogador veio; `null` = do Mestre. `null` = variação cuja original não está no catálogo. Nada grava: quem grava é a store.
 */
export function rascunhoParaOCatalogo(condicao: CondicaoQueMoraNaHabilidade, criadas: readonly CondicaoPropria[], origem: OrigemDaCondicao | null): RascunhoDeCondicao | null {
  const ocupados = nomesQueImpedem(criadas)
  const comOrigem = (rascunho: RascunhoDeCondicao): RascunhoDeCondicao => (origem === null ? rascunho : { ...rascunho, origem })
  if (condicao.tipo === 'ajuste') {
    const base = baseDaVariacao(condicao.nomeDaBase, criadas)
    const montada = montadaNaHabilidade(condicao, base)
    if (base === null || montada === null) return null
    return comOrigem(rascunhoDoLegado(SEM_LEGADO, { ...base, montada }, nomeDaCondicaoNaHabilidade(condicao, base), ocupados).rascunho)
  }
  const { propria } = condicao
  const { rascunho } = rascunhoDoLegado(SEM_LEGADO, null, propria.nome, ocupados)
  return comOrigem({
    ...rascunho,
    cor: propria.cor,
    simbolo: propria.simbolo,
    ...(propria.texto === undefined ? {} : { texto: propria.texto }),
    ...(propria.desenho === undefined ? {} : { desenho: propria.desenho }),
    tipo: propria.tipo,
    pecas: propria.pecas,
    prazo: propria.prazo,
    saidas: propria.saidas,
  })
}
