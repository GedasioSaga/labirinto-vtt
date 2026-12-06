import { ABA_DAS_TECNICAS, CAMPO_DA_ACAO, CAMPO_DO_CUSTO, CAMPO_DO_EFEITO } from '../../lib/batalha/leituraDaFicha'
import { nomeDaAcao } from '../../lib/batalha/mecanica/categoria'
import { CAMPO_DA_DESCRICAO, ehLinhaDoConfira, guardarConvertida } from '../../lib/batalha/mecanica/conversao/comum'
import { formaDecididaPeloMestre } from '../../lib/batalha/mecanica/formaDoMestre'
import { lerMecanica, type MecanicaLida, type MecanicaV2 } from '../../lib/batalha/mecanica/modelo'
import { guardarMecanica, mecanicaDaPassivaDaForma } from '../../lib/batalha/mecanica/modelos'
import { pecasDoCartao } from '../../lib/batalha/mecanica/leitura'
import { NOME_CURTO_MAX, PECA_DE_PARTIDA, type PecaGatilho } from '../../lib/batalha/mecanica/pecas'
import type { FichaDaPrevia } from '../../lib/batalha/mecanica/resumo'
import { fraseDoPapel, modificadoresDaPecaDaForma } from '../../lib/batalha/mecanica/textoGerado'
import { ocultasDaAba } from '../../lib/habilidadeOculta'
import { ABA_DAS_TRANSFORMACOES, ehMecanicaDeForma } from '../../lib/livros/catalogo'
import { cartoesDaAba, novoCartao, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import { abaDoSistema, type AbaDoSistema, type SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { QuemEditaNoEditor } from '../batalha/editor/gravarNoCartao'
import { comOsGruposEmDia } from '../batalha/editor/pecas/ligacoes'

/**
 * A LISTA DE HABILIDADES DA FICHA (rework das habilidades, E7; PLANO.md D5 e decisões 15 e 16 do
 * protótipo aprovado): as abas Habilidades e Transformações viram UMA lista, e Transformações vira um
 * filtro dela. A forma continua morando na aba Transformações (o app de antes, o site, a Arena e o
 * Worker leem dali); a lista só junta as duas. Pôr a peça Transformação numa habilidade a leva para a
 * aba das formas ao gravar (mesmo id); tirar, volta.
 *
 * Puro: sem React, sem store.
 */

/** O filtro da lista: tudo (Habilidades) ou só as formas (Transformações). */
export type FiltroDaLista = 'todas' | 'formas'

/** Uma linha da lista: o cartão e a aba onde ele mora. */
export interface LinhaDaLista {
  cartao: CartaoDaFicha
  abaId: string
}

/** Onde um cartão mora na lista: a aba e, no subcartão (técnica de dentro da forma), o cartão de fora. */
export interface LugarNaLista {
  abaId: string
  paiId: string | null
}

/** O que o Remover tirou, para o Desfazer devolver no mesmo lugar. */
export interface CartaoTirado {
  cartao: CartaoDaFicha
  lugar: LugarNaLista
  indice: number
}

/** As duas abas da lista única; sem uma delas no molde, a lista única não vale (cada aba segue sozinha, como antes). */
export function abasDaLista(sistema: SistemaDeRpg): { habilidades: AbaDoSistema; formas: AbaDoSistema | null } | null {
  const habilidades = abaDoSistema(sistema, ABA_DAS_TECNICAS)
  // D14: o sistema sem a aba Transformações também usa a lista única (sem o filtro das formas e sem o "Editar como texto").
  return habilidades === undefined ? null : { habilidades, formas: abaDoSistema(sistema, ABA_DAS_TRANSFORMACOES) ?? null }
}

/** A aba é uma das duas da lista única? Então a tela dela é a lista, com o filtro desta aba. */
export function filtroDaAba(sistema: SistemaDeRpg, abaId: string): FiltroDaLista | null {
  const abas = abasDaLista(sistema)
  if (abas === null) return null
  if (abaId === ABA_DAS_TECNICAS) return 'todas'
  return abaId === ABA_DAS_TRANSFORMACOES && abas.formas !== null ? 'formas' : null
}

/** A mecânica que vale tem a peça Transformação (a proposta do dono só conta quando o mestre aceitar). */
export function temPecaDeForma(cartao: Pick<CartaoDaFicha, 'mecanica'>): boolean {
  return ehMecanicaDeForma(cartao.mecanica)
}

/** É forma: mora na aba Transformações ou já tem a peça. */
export function ehForma(linha: LinhaDaLista): boolean {
  return linha.abaId === ABA_DAS_TRANSFORMACOES || temPecaDeForma(linha.cartao)
}

/** As linhas da lista: as habilidades e depois as formas, cada aba na ordem da ficha; o filtro Transformações só as formas. */
export function linhasDaLista(personagem: Personagem, filtro: FiltroDaLista): LinhaDaLista[] {
  const todas = [
    ...cartoesDaAba(personagem, ABA_DAS_TECNICAS).map((cartao) => ({ cartao, abaId: ABA_DAS_TECNICAS })),
    ...cartoesDaAba(personagem, ABA_DAS_TRANSFORMACOES).map((cartao) => ({ cartao, abaId: ABA_DAS_TRANSFORMACOES })),
  ]
  return filtro === 'todas' ? todas : todas.filter(ehForma)
}

/** Quantos cartões a lista mostra com o filtro (o número no botão da aba). */
export function quantosNaLista(personagem: Personagem, filtro: FiltroDaLista): number {
  return linhasDaLista(personagem, filtro).length
}

/** Os "???" que o mestre escondeu (Fatia C7) nas abas que a lista junta: as duas em Habilidades, só a das formas no filtro. */
export function ocultasDaLista(personagem: Pick<Personagem, 'ocultas'>, filtro: FiltroDaLista): number {
  const formas = ocultasDaAba(personagem, ABA_DAS_TRANSFORMACOES)
  return filtro === 'formas' ? formas : formas + ocultasDaAba(personagem, ABA_DAS_TECNICAS)
}

/**
 * A aba onde o cartão fica depois de gravado (D5): ganhou a peça Transformação, vai para as formas;
 * perdeu a peça, volta às habilidades. Sem mudança na peça, fica onde está (a forma de texto, que nunca
 * teve a peça, segue nas Transformações).
 */
export function abaAoGravar(antes: Pick<CartaoDaFicha, 'mecanica'>, depois: Pick<CartaoDaFicha, 'mecanica'>, abaAtual: string, comAbaDasFormas = true): string {
  const tinha = temPecaDeForma(antes)
  const tem = temPecaDeForma(depois)
  // Sem a aba das formas no sistema, a forma fica nas Habilidades (D5: "quando o sistema a tem").
  if (tem && !tinha) return comAbaDasFormas ? ABA_DAS_TRANSFORMACOES : abaAtual
  if (!tem && tinha) return ABA_DAS_TECNICAS
  return abaAtual
}

/** A ficha com a aba trocada. */
function comAba(personagem: Personagem, abaId: string, cartoes: CartaoDaFicha[]): Personagem {
  return { ...personagem, abas: { ...personagem.abas, [abaId]: cartoes } }
}

/** Onde o cartão `id` está nas duas abas (no topo ou como subcartão); `null` = não está na lista. */
export function lugarDoCartao(personagem: Personagem, id: string): LugarNaLista | null {
  for (const abaId of [ABA_DAS_TECNICAS, ABA_DAS_TRANSFORMACOES]) {
    for (const cartao of cartoesDaAba(personagem, abaId)) {
      if (cartao.id === id) return { abaId, paiId: null }
      if (cartao.subcartoes.some((sub) => sub.id === id)) return { abaId, paiId: cartao.id }
    }
  }
  return null
}

/** O cartão que está no lugar (o de cima ou o subcartão); `null` = saiu. */
export function cartaoNoLugar(personagem: Personagem, lugar: LugarNaLista, id: string): CartaoDaFicha | null {
  const cartoes = cartoesDaAba(personagem, lugar.abaId)
  if (lugar.paiId === null) return cartoes.find((cartao) => cartao.id === id) ?? null
  return cartoes.find((cartao) => cartao.id === lugar.paiId)?.subcartoes.find((sub) => sub.id === id) ?? null
}

/**
 * A ficha com o cartão gravado pelo editor. O de cima pode mudar de aba (`abaAoGravar`): sai de onde
 * estava e entra no fim da outra, com o mesmo id. O subcartão fica dentro da forma. Cartão que já não
 * está lá: a MESMA ficha (nada some, nada aparece em dobro).
 */
export function comOCartaoGravado(personagem: Personagem, lugar: LugarNaLista, novo: CartaoDaFicha, comAbaDasFormas = true): Personagem {
  // M3 (D6): a forma que liga sozinha leva junto a Passiva por baixo (cria, atualiza ou tira); o resto, como antes.
  // M2b (pendência 6): a Parte nova no grupo entra no "Um destes" das técnicas que valiam em todas as Partes de antes.
  const gravado = comOCartaoGravadoSo(personagem, lugar, novo, comAbaDasFormas)
  return gravado === personagem || lugar.paiId !== null ? gravado : comOsGruposEmDia(comAPassivaDaForma(gravado, novo), novo)
}

function comOCartaoGravadoSo(personagem: Personagem, lugar: LugarNaLista, novo: CartaoDaFicha, comAbaDasFormas: boolean): Personagem {
  const cartoes = cartoesDaAba(personagem, lugar.abaId)
  if (lugar.paiId !== null) {
    const paiId = lugar.paiId
    const pai = cartoes.find((cartao) => cartao.id === paiId)
    if (pai === undefined || !pai.subcartoes.some((sub) => sub.id === novo.id)) return personagem
    const comSub = { ...pai, subcartoes: pai.subcartoes.map((sub) => (sub.id === novo.id ? novo : sub)) }
    return comAba(personagem, lugar.abaId, cartoes.map((cartao) => (cartao.id === paiId ? comSub : cartao)))
  }
  const antes = cartoes.find((cartao) => cartao.id === novo.id)
  if (antes === undefined) return personagem
  const destino = abaAoGravar(antes, novo, lugar.abaId, comAbaDasFormas)
  if (destino === lugar.abaId) return comAba(personagem, lugar.abaId, cartoes.map((cartao) => (cartao.id === novo.id ? novo : cartao)))
  const semEle = comAba(personagem, lugar.abaId, cartoes.filter((cartao) => cartao.id !== novo.id))
  return comAba(semEle, destino, [...cartoesDaAba(semEle, destino), novo])
}

/** A ficha sem o cartão (o de cima ou o subcartão), e o que saiu, para o Desfazer. Não achou: `null`. */
export function semOCartao(personagem: Personagem, lugar: LugarNaLista, id: string): { personagem: Personagem; tirado: CartaoTirado } | null {
  const cartoes = cartoesDaAba(personagem, lugar.abaId)
  if (lugar.paiId === null) {
    const indice = cartoes.findIndex((cartao) => cartao.id === id)
    const cartao = cartoes[indice]
    if (cartao === undefined) return null
    // M3 (D6): a forma removida leva a Passiva dela junto (o Desfazer do Remover devolve só a forma; o Salvar a refaz).
    return { personagem: semAPassivaDaForma(comAba(personagem, lugar.abaId, cartoes.filter((atual) => atual.id !== id)), id), tirado: { cartao, lugar, indice } }
  }
  const paiId = lugar.paiId
  const pai = cartoes.find((cartao) => cartao.id === paiId)
  const indice = pai === undefined ? -1 : pai.subcartoes.findIndex((sub) => sub.id === id)
  const cartao = pai?.subcartoes[indice]
  if (pai === undefined || cartao === undefined) return null
  const semSub = { ...pai, subcartoes: pai.subcartoes.filter((sub) => sub.id !== id) }
  return { personagem: comAba(personagem, lugar.abaId, cartoes.map((atual) => (atual.id === paiId ? semSub : atual))), tirado: { cartao, lugar, indice } }
}

/** O Desfazer do Remover: o cartão volta ao mesmo lugar (ou ao fim, se a lista encolheu). O pai que saiu no meio: a MESMA ficha. */
export function comOCartaoDeVolta(personagem: Personagem, tirado: CartaoTirado): Personagem {
  const { lugar, cartao, indice } = tirado
  const cartoes = cartoesDaAba(personagem, lugar.abaId)
  const inserir = (lista: readonly CartaoDaFicha[]): CartaoDaFicha[] => {
    const nova = [...lista]
    nova.splice(Math.min(indice, nova.length), 0, cartao)
    return nova
  }
  if (lugar.paiId === null) return comAba(personagem, lugar.abaId, inserir(cartoes))
  const paiId = lugar.paiId
  if (!cartoes.some((atual) => atual.id === paiId)) return personagem
  return comAba(personagem, lugar.abaId, cartoes.map((atual) => (atual.id === paiId ? { ...atual, subcartoes: inserir(atual.subcartoes) } : atual)))
}

/** Sobe (-1) ou desce (+1) o cartão de cima dentro da aba dele; na ponta, a MESMA ficha. */
export function comOCartaoMovido(personagem: Personagem, abaId: string, id: string, delta: -1 | 1): Personagem {
  const cartoes = cartoesDaAba(personagem, abaId)
  const indice = cartoes.findIndex((cartao) => cartao.id === id)
  const alvo = indice + delta
  const deCa = cartoes[indice]
  const deLa = cartoes[alvo]
  if (indice < 0 || deCa === undefined || deLa === undefined) return personagem
  const novos = [...cartoes]
  novos[indice] = deLa
  novos[alvo] = deCa
  return comAba(personagem, abaId, novos)
}

/**
 * A ficha com os cartões novos no fim da aba (o "+ Habilidade", o "Trazer", o "Escolher do livro"). M3b-2 (pendência 11): a
 * Passiva de uma forma que chega sem essa forma na ficha entra como Passiva comum (`semVinculoSolto`).
 */
export function comCartoesNovos(personagem: Personagem, abaId: string, novos: readonly CartaoDaFicha[]): Personagem {
  return comAba(personagem, abaId, [...cartoesDaAba(personagem, abaId), ...novos.map((cartao) => semVinculoSolto(cartao, personagem))])
}

/**
 * M3b-2 (pendência 11, risco 4): a Passiva "liga sozinha" trazida de outra ficha leva o id da forma de lá (`PecaGatilho.daForma`).
 * Sem uma forma desse id nesta ficha, ela perde o vínculo ao entrar e vira Passiva comum: o editor volta a abri-la, o chip
 * "da forma X" some, e nenhuma forma daqui a refaz nem a tira. Com a forma do mesmo id (ou sem `daForma`): o MESMO cartão.
 */
function semVinculoSolto(cartao: CartaoDaFicha, personagem: Personagem): CartaoDaFicha {
  const mecanica = pecasDoCartao(cartao)
  const pecas = mecanica?.pecas ?? []
  const gatilho = pecas.find((peca) => peca.tipo === 'gatilho')
  if (mecanica === null || gatilho?.tipo !== 'gatilho' || gatilho.daForma === undefined) return cartao
  const formaId = gatilho.daForma.id
  const temAForma = Object.values(personagem.abas).some((cartoes) => cartoes.some((outro) => outro.id === formaId && temPecaDeForma(outro)))
  if (temAForma) return cartao
  const comuns = pecas.map((peca) => {
    if (peca.tipo !== 'gatilho' || peca.daForma === undefined) return peca
    const { daForma: _solta, ...comum } = peca
    return comum
  })
  return { ...cartao, mecanica: guardarMecanica({ ...mecanica, pecas: comuns }) }
}

/** A aba de um cartão que acabou de chegar: com a peça Transformação, a das formas (D5); senão a pedida. */
export function abaDoCartaoNovo(cartao: Pick<CartaoDaFicha, 'mecanica'>, pedida: string, comAbaDasFormas = true): string {
  return temPecaDeForma(cartao) && comAbaDasFormas ? ABA_DAS_TRANSFORMACOES : pedida
}

/** Em quem usa, sem teste: a forma liga em si (o mesmo alvo dos modelos de forma). */
const MECANICA_DA_FORMA_NOVA: MecanicaV2 = {
  versao: 5,
  uso: 'manter',
  acao: 'livre',
  custos: [],
  limite: {},
  alvo: { quem: 'si', forma: { tipo: 'um' } },
  teste: { tipo: 'naoErra' },
  efeitos: [],
  pecas: [PECA_DE_PARTIDA.transformacao],
}

/**
 * O cartão do "+ Transformação" (protótipo, `novaHabilidade('ficha', 'transformacao')`): "Ligar e
 * manter" em si, com a peça Transformação de partida. O mestre grava a `mecanica`; o dono, a
 * `mecanicaProposta` (vai ao mestre). O texto do cartão sai das peças quando o editor grava.
 */
export function formaNova(nome: string, quemEdita: QuemEditaNoEditor): CartaoDaFicha {
  const cartao = novoCartao(nome)
  const mecanica = guardarConvertida(MECANICA_DA_FORMA_NOVA)
  if (mecanica === null) return cartao
  // D5: os atributos da peça são os modificadores do cartão (o mesmo que o Salvar do editor grava).
  const modificadores = modificadoresDaPecaDaForma(MECANICA_DA_FORMA_NOVA) ?? []
  return quemEdita === 'mestre' ? { ...cartao, modificadores, mecanica } : { ...cartao, mecanicaProposta: mecanica }
}

/** As técnicas da ficha (as habilidades e as de dentro das formas): o "Evolui para" e os requisitos do editor. */
export function tecnicasDaFicha(personagem: Personagem, sistema: SistemaDeRpg): CartaoDaFicha[] {
  const tecnicas = [...cartoesDaAba(personagem, ABA_DAS_TECNICAS)]
  for (const aba of sistema.abas) {
    if (aba.subcartoes?.aba !== ABA_DAS_TECNICAS) continue
    for (const cartao of cartoesDaAba(personagem, aba.id)) tecnicas.push(...cartao.subcartoes)
  }
  return tecnicas
}

/** O que a linha da lista diz do cartão: o nome da ação, o custo, uma frase e, se houver, o aviso. */
export interface ResumoDaLinha {
  acao: string | null
  custo: string | null
  frase: string
  aviso: string | null
}

/**
 * A linha do cartão na lista (protótipo, `cartaoDaFicha`: nome, ação, custo e resumo). Montado: a ação
 * e a frase saem das peças (a mesma frase do papel do editor). De texto: a Ação, o Custo e o Efeito
 * escritos. A forma do "o mestre decide os números" é de texto (a peça dela não é de habilidade).
 */
export function resumoDaLinha(cartao: CartaoDaFicha, ficha: FichaDaPrevia): ResumoDaLinha {
  const ler = (campo: string): string => (cartao.campos[campo] ?? '').trim()
  const custo = ler(CAMPO_DO_CUSTO) || null
  const lida: MecanicaLida = formaDecididaPeloMestre(cartao) ? { tipo: 'nenhuma' } : lerMecanica(cartao.mecanica)
  if (lida.tipo === 'pecas') return { acao: nomeDaAcao(lida.mecanica), custo, frase: fraseDoPapel(lida.mecanica, ficha), aviso: null }
  const frase = ler(CAMPO_DO_EFEITO) || primeiraLinha(ler(CAMPO_DA_DESCRICAO)) || 'Sem efeito escrito.'
  const aviso = lida.tipo === 'futura' ? 'Feita num app mais novo: atualize o app para editar.' : lida.tipo === 'invalida' ? `Mecânica que não se lê: ${lida.motivo}.` : null
  return { acao: ler(CAMPO_DA_ACAO) || null, custo, frase, aviso }
}

/** A primeira linha da Descrição que não é "Confira" (a frase da linha, quando não há Efeito). */
function primeiraLinha(descricao: string): string {
  return descricao.split('\n').find((linha) => linha.trim() !== '' && !ehLinhaDoConfira(linha))?.trim() ?? ''
}

/** M3 (D6): o gatilho da Passiva que a forma `formaId` mantém por baixo, se o cartão é essa Passiva. */
function gatilhoDaForma(cartao: CartaoDaFicha, formaId: string): PecaGatilho | null {
  const gatilho = pecasDoCartao(cartao)?.pecas?.find((peca) => peca.tipo === 'gatilho')
  return gatilho?.tipo === 'gatilho' && gatilho.daForma?.id === formaId ? gatilho : null
}

/** O nome da forma sem nome, no chip "da forma X" (o leitor recusa o nome vazio). */
const NOME_DA_FORMA_SEM_NOME = 'forma'

/**
 * Rodada 2 (dados-1): o nome da forma no `daForma` da Passiva, no teto do leitor (`NOME_CURTO_MAX`, 24 letras; o nome do
 * cartão vai até 60). O nome ali é só o do chip "da forma X" (quem liga é o id); acima do teto, a Passiva não se lia e cada
 * Salvar criava mais uma. Sem cortar um par de surrogates ao meio.
 */
function nomeCurtoDaForma(nome: string): string {
  const numaLinha = nome.replace(/[\r\n]+/g, ' ').trim()
  const cortado = numaLinha.slice(0, NOME_CURTO_MAX)
  const semMetade = /[\uD800-\uDBFF]$/.test(cortado) ? cortado.slice(0, -1) : cortado
  return semMetade.trim() || NOME_DA_FORMA_SEM_NOME
}

/** M3 (D6): a ficha sem a Passiva que a forma `formaId` mantinha (nenhuma = a MESMA ficha). */
function semAPassivaDaForma(personagem: Personagem, formaId: string): Personagem {
  const tecnicas = cartoesDaAba(personagem, ABA_DAS_TECNICAS)
  const ficam = tecnicas.filter((cartao) => gatilhoDaForma(cartao, formaId) === null)
  return ficam.length === tecnicas.length ? personagem : comAba(personagem, ABA_DAS_TECNICAS, ficam)
}

/**
 * Transformações (M3, D6; uma coisa, um lugar): a forma com "liga sozinha" mantém por baixo uma Passiva com o gatilho dela e
 * o "Age fora da vez, só a técnica <forma>" (o caminho do gatilho de sempre liga a forma). Sem o "liga sozinha", a Passiva
 * sai. A referência é pelo id da forma; a Passiva de outra forma (ou de outra ficha) não é tocada. O cartão que não é forma:
 * a MESMA ficha.
 */
export function comAPassivaDaForma(personagem: Personagem, forma: CartaoDaFicha): Personagem {
  const pecas = pecasDoCartao(forma)?.pecas
  const transformacao = pecas?.find((peca) => peca.tipo === 'transformacao')
  if (transformacao?.tipo !== 'transformacao') return semAPassivaDaForma(personagem, forma.id)
  const { ligaSozinha } = transformacao
  if (ligaSozinha === undefined) return semAPassivaDaForma(personagem, forma.id)
  const gatilho: PecaGatilho = { tipo: 'gatilho', ...ligaSozinha, daForma: { id: forma.id, nome: nomeCurtoDaForma(forma.nome) }, efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: forma.nome }, deGraca: true }] }
  const tecnicas = cartoesDaAba(personagem, ABA_DAS_TECNICAS)
  const antes = tecnicas.find((cartao) => gatilhoDaForma(cartao, forma.id) !== null)
  const passiva: CartaoDaFicha = { ...(antes ?? novoCartao(`${forma.nome}: liga sozinha`)), mecanica: guardarMecanica(mecanicaDaPassivaDaForma(gatilho)) }
  return comAba(personagem, ABA_DAS_TECNICAS, antes === undefined ? [...tecnicas, passiva] : tecnicas.map((cartao) => (cartao.id === antes.id ? passiva : cartao)))
}

