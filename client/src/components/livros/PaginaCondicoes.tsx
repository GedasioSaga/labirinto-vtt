import { Fragment, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ABA_DAS_ARMAS } from '../../lib/batalha/leituraDaFicha'
import { decidirProposta } from '../../lib/batalha/mecanica/proposta'
import type { CartaoComTexto } from '../../lib/batalha/mecanica/textoGerado'
import { catalogoDeCondicoes, CONDICOES_DAS_FICHAS, type CondicaoDoCatalogo } from '../../lib/condicoes/catalogo'
import {
  baseDaVariacao,
  cartaoNaFicha,
  condicoesDosJogadores,
  fichaComOCartao,
  montadaNaHabilidade,
  montadaSemOriginal,
  nomeDaCondicaoNaHabilidade,
  origemDoJogador,
  propostaComACondicao,
  rascunhoParaOCatalogo,
  type CondicaoAjustadaNoPedido,
  type CondicaoDoJogador,
} from '../../lib/condicoes/dosJogadores'
import { frasesDoCartao, textoDaFrase, type LinhaDoCartao } from '../../lib/condicoes/frasesDaCondicao'
import { FAMILIAS_DA_CONDICAO, ROTULO_DA_VARIACAO_MAX, chaveDaCondicao, type CondicaoMontada, type FamiliaDaPecaDaCondicao, type TipoDaCondicao } from '../../lib/condicoes/modelo'
import { comCondicoesNaFicha, condicoesDe, porCondicao, tirarCondicao, type PedidoDeCondicao } from '../../lib/condicoes/naFicha'
import { condicoesNasHabilidades, nomeDaCondicaoPosta, textoDoUso, usosDaCondicao, type CondicaoQueMoraNaHabilidade, type FontesDosUsos, type LugarDaHabilidade } from '../../lib/condicoes/usos'
import { CORES_DE_CONDICAO, SIMBOLO_ORDEM, simboloDaCondicaoPropria } from '../../lib/condicoesProprias'
import type { CondicaoNaFicha } from '../../lib/itens/modelo'
import { variacoesDe } from '../../lib/livros/combate'
import type { CartaoDaFicha, Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { ConditionSymbol } from '../../lib/tokenConditions'
import type { PaginaDaBiblioteca } from '../../lib/livros/paginasDaBiblioteca'
import { useCatalogoStore } from '../../stores/catalogoStore'
import { useMundoDoLivroStore } from '../../stores/mundoDoLivroStore'
import { tirarCondicaoDeTodasAsCenas } from '../../stores/condicoesNasCenas'
import { catalogoCheio, guardarNoCatalogo, useCondicoesPropriasStore, type GuardadaNoCatalogo } from '../../stores/condicoesPropriasStore'
import { useContasStore } from '../../stores/contasStore'
import { useToastStore } from '../../stores/toastStore'
import type { CondicaoPropria } from '../../types/map'
import { duracaoDoPrazo } from '../batalha/editor/pecas/condicoesNoSeletor'
import { BonecoDaCondicao } from '../condicoes/editor/BonecoDaCondicao'
import { EditorDaCondicao, type AberturaDoEditor } from '../condicoes/editor/EditorDaCondicao'
import { EditorPuroDaCondicao, type CondicaoAbertaNaHabilidade, type EscolhaDaHabilidade, type GravacaoDoEditor } from '../condicoes/editor/EditorPuroDaCondicao'
import { PapelDaCondicao } from '../condicoes/editor/PapelDaCondicao'
import { GlifoDaCondicao } from '../condicoes/editor/pecas/glifos'
import { REGISTRO_DAS_PECAS_DA_CONDICAO } from '../condicoes/editor/registro'
import { ChipDaCondicao, contextoDoCatalogo, FormDePorCondicao, simboloDoCatalogo } from '../condicoes/PorCondicao'
import { PastilhaDeCondicao } from '../PastilhaDeCondicao'
import { avisarComDesfazer, gravarNoMundo } from './comum'
import { CondicoesSoNoComputador } from './CondicoesSoNoComputador'
import { IconeDoMundo } from './icones'
import { escolherNaBiblioteca } from './PaginaItens'
import '../condicoes/condicoes.css'
import '../condicoes/editor/editor.css'

type FiltroDoTipo = 'todas' | TipoDaCondicao
const FILTROS_DO_TIPO: readonly { valor: FiltroDoTipo; nome: string }[] = [
  { valor: 'todas', nome: 'Todas' },
  { valor: 'negativa', nome: 'Negativas' },
  { valor: 'positiva', nome: 'Positivas' },
]

/** D8: as três abas. */
type AbaDasCondicoes = 'fabrica' | 'mestre' | 'jogadores'
const ABAS_DAS_CONDICOES: readonly { id: AbaDasCondicoes; nome: string }[] = [
  { id: 'fabrica', nome: 'De fábrica' },
  { id: 'mestre', nome: 'Condições do Mestre' },
  { id: 'jogadores', nome: 'Condições dos jogadores' },
]

/** Uma condição do catálogo (de fábrica, das fichas, criada). `grupo` = o título acima dela na lista ('' = sem título). */
interface EntradaDoCatalogo {
  tipo: 'catalogo'
  chave: string
  grupo: string
  condicao: CondicaoDoCatalogo
}

/** Uma condição que mora numa habilidade (D4): a variação de uma do catálogo, ou a própria; na aba dos jogadores, o pedido ou a aprovada. */
interface EntradaDaHabilidade {
  tipo: 'habilidade'
  chave: string
  grupo: string
  /** Logo abaixo da original (a criada do mestre que ela varia). */
  sob: boolean
  nome: string
  montada: CondicaoMontada
  pastilha: ConditionSymbol
  condicao: CondicaoQueMoraNaHabilidade
  /** A original da variação; `null` na própria. */
  base: CondicaoDoCatalogo | null
  lugar: LugarDaHabilidade
  efeito: number
  /** Na aba dos jogadores: o pedido ou a aprovada, com o nome do jogador. */
  doJogador?: CondicaoDoJogador
  /** LC-2 (nº 8): a variação cuja original saiu do catálogo (a técnica a põe só pelo nome, sem regra). */
  semOriginal?: true
}

type EntradaDaLista = EntradaDoCatalogo | EntradaDaHabilidade

function montadaDe(entrada: EntradaDaLista): CondicaoMontada {
  return entrada.tipo === 'catalogo' ? entrada.condicao.montada : entrada.montada
}

function nomeDaEntrada(entrada: EntradaDaLista): string {
  return entrada.tipo === 'catalogo' ? entrada.condicao.nome : entrada.nome
}

function pastilhaDe(entrada: EntradaDaLista): ConditionSymbol {
  return entrada.tipo === 'catalogo' ? simboloDoCatalogo(entrada.condicao) : entrada.pastilha
}

function nomeDe(personagem: Personagem): string {
  return personagem.nome.trim() || 'Personagem sem nome'
}

/** As postas de `condId` numa ficha. */
function postasDe(personagem: Personagem, condId: string): readonly CondicaoNaFicha[] {
  return condicoesDe(personagem).filter((condicao) => condicao.condId === condId)
}

/** A criada que veio de um jogador ("Guardar no catálogo" de um pedido aprovado, D5). */
function origemDaCriada(condicao: CondicaoDoCatalogo): CondicaoPropria['origem'] {
  return condicao.criada && condicao.pastilha.tipo === 'propria' ? condicao.pastilha.condicao.origem : undefined
}

/** Guarda as condições de antes das fichas que mudam, para o Desfazer voltar só elas. */
function gravarCondicoes(personagens: readonly Personagem[], ids: readonly string[], mudar: (atual: Personagem) => Personagem, texto: string): boolean {
  const antes = new Map<string, readonly CondicaoNaFicha[]>()
  for (const personagem of personagens) {
    if (!ids.includes(personagem.id)) continue
    if (mudar(personagem) !== personagem) antes.set(personagem.id, condicoesDe(personagem))
  }
  if (antes.size === 0) return false
  void gravarNoMundo((lista) => lista.map((personagem) => (antes.has(personagem.id) ? mudar(personagem) : personagem)), {
    texto,
    desfazer: (lista) => lista.map((personagem) => {
      const voltam = antes.get(personagem.id)
      return voltam === undefined ? personagem : comCondicoesNaFicha(personagem, voltam)
    }),
  })
  return true
}

/**
 * O cartão de um pedido mudado no disco: `mudar` roda sobre o cartão de AGORA (o jogador pode ter mandado outra proposta
 * no meio); o Desfazer devolve o cartão como estava na tela.
 */
function gravarOCartao(pedido: Pick<CondicaoDoJogador, 'personagemId' | 'cartaoId'>, antes: CartaoDaFicha, mudar: (atual: CartaoDaFicha) => CartaoDaFicha, texto: string): void {
  const naFicha = (lista: Personagem[], trocar: (atual: CartaoDaFicha) => CartaoDaFicha) => lista.map((personagem) => (personagem.id === pedido.personagemId ? fichaComOCartao(personagem, pedido.cartaoId, trocar) : personagem))
  void gravarNoMundo((lista) => naFicha(lista, mudar), { texto, desfazer: (lista) => naFicha(lista, () => antes) })
}

/** O que digitar no "/" não pode roubar: quem já está escrevendo num campo. */
function escrevendo(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false
  return alvo.isContentEditable || alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement || alvo instanceof HTMLSelectElement
}

function quantasNaFrase(n: number): string {
  return n === 0 ? '' : n === 1 ? '1 está com ela' : `${n} estão com ela`
}

/** Onde a condição da habilidade mora, curto, para a linha da lista ("em Punho Tóxico, de Luffy"). */
function ondeNaLinha(lugar: LugarDaHabilidade): string {
  return lugar.tipo === 'cartao' ? `em ${lugar.cartaoNome}, de ${lugar.personagemNome}` : `em ${lugar.itemNome}, do livro`
}

function chaveDoLugar(lugar: LugarDaHabilidade, efeito: number): string {
  return lugar.tipo === 'cartao' ? `hab:${lugar.personagemId}:${lugar.cartaoId}:${lugar.proposta === true ? 'proposta' : 'vale'}:${efeito}` : `hab:livro:${lugar.itemId}:${efeito}`
}

/** A pastilha da variação sem a original: a cor e o desenho de partida da biblioteca (a original levou a dela). */
const PASTILHA_SEM_ORIGINAL = simboloDaCondicaoPropria({ cor: CORES_DE_CONDICAO[0].valor, simbolo: SIMBOLO_ORDEM[0] })

/**
 * A entrada de uma condição achada numa habilidade. LC-2 (nº 8): a variação cuja original saiu do catálogo entra com
 * `semOriginal` (a batalha a põe só pelo nome, sem regra: `montadaSemOriginal`), em vez de sumir da lista.
 */
function entradaDaHabilidade(
  achada: { lugar: LugarDaHabilidade; efeito: number; condicao: CondicaoQueMoraNaHabilidade },
  criadas: readonly CondicaoPropria[],
  grupo: string,
  doJogador?: CondicaoDoJogador,
): EntradaDaHabilidade | null {
  const { condicao } = achada
  const base = condicao.tipo === 'ajuste' ? baseDaVariacao(condicao.nomeDaBase, criadas) : null
  const semOriginal = condicao.tipo === 'ajuste' && base === null
  const montada = condicao.tipo === 'ajuste' && base === null ? montadaSemOriginal(condicao) : montadaNaHabilidade(condicao, base)
  // `null` não acontece (a própria sempre se monta, e a variação sem base virou `montadaSemOriginal`); fica pelo tipo.
  if (montada === null) return null
  const pastilha = condicao.tipo === 'propria' ? simboloDaCondicaoPropria(condicao.propria) : base === null ? PASTILHA_SEM_ORIGINAL : simboloDoCatalogo(base)
  return {
    ...(semOriginal ? { semOriginal: true } : {}),
    tipo: 'habilidade',
    chave: doJogador?.chave ?? chaveDoLugar(achada.lugar, achada.efeito),
    grupo,
    sob: false,
    nome: nomeDaCondicaoNaHabilidade(achada.condicao, base),
    montada,
    pastilha,
    condicao: achada.condicao,
    base,
    lugar: achada.lugar,
    efeito: achada.efeito,
    ...(doJogador === undefined ? {} : { doJogador }),
  }
}

function entradaDoCatalogo(condicao: CondicaoDoCatalogo, grupo: string): EntradaDoCatalogo {
  return { tipo: 'catalogo', chave: condicao.id, grupo, condicao }
}

/** O que cada aba lista. */
interface AsAbas {
  fabrica: EntradaDaLista[]
  mestre: EntradaDaLista[]
  jogadores: EntradaDaLista[]
  pedidos: number
}

interface FontesDasAbas {
  catalogo: readonly CondicaoDoCatalogo[]
  criadas: readonly CondicaoPropria[]
  personagens: readonly Personagem[]
  itensDoLivro: FontesDosUsos['catalogo']
  contas: readonly { id: string; nome: string }[]
}

/**
 * D8. De fábrica: as de fábrica e as 6 das fichas. Condições do Mestre: as criadas sem `origem`, cada uma com as
 * variações dela logo abaixo, depois as variações das de fábrica (por original) e as próprias das habilidades de NPC e
 * do livro. Condições dos jogadores: os pedidos, as aprovadas nas fichas de jogador e as guardadas com `origem`.
 */
function montarAsAbas({ catalogo, criadas, personagens, itensDoLivro, contas }: FontesDasAbas): AsAbas {
  const daHabilidade = (achada: Parameters<typeof entradaDaHabilidade>[0], grupo: string, doJogador?: CondicaoDoJogador): EntradaDaHabilidade[] => {
    const entrada = entradaDaHabilidade(achada, criadas, grupo, doJogador)
    return entrada === null ? [] : [entrada]
  }

  const fabrica: EntradaDaLista[] = [...catalogo.filter((condicao) => !condicao.criada).map((condicao) => entradaDoCatalogo(condicao, '')), ...CONDICOES_DAS_FICHAS.map((condicao) => entradaDoCatalogo(condicao, 'Das fichas'))]

  // As do mestre: as habilidades de NPC e do livro (a proposta de um NPC não é pedido de ninguém).
  const doMestre = condicoesNasHabilidades({ personagens: personagens.filter((personagem) => personagem.tipo === 'npc'), catalogo: itensDoLivro })
    .filter((achada) => !(achada.lugar.tipo === 'cartao' && achada.lugar.proposta === true))
    .flatMap((achada) => daHabilidade(achada, ''))
  const minhas = catalogo.filter((condicao) => condicao.criada && origemDaCriada(condicao) === undefined)
  const idsDasMinhas = new Set(minhas.map((condicao) => condicao.id))
  const mestre: EntradaDaLista[] = []
  for (const criada of minhas) {
    mestre.push(entradaDoCatalogo(criada, ''))
    for (const variacao of doMestre) if (variacao.base?.id === criada.id) mestre.push({ ...variacao, grupo: '', sob: true })
  }
  // As variações das outras (as de fábrica e das fichas) ficam juntas sob o título da original, na ordem do nome dela.
  const porOriginal = new Map<string, EntradaDaHabilidade[]>()
  for (const variacao of doMestre) {
    if (variacao.condicao.tipo !== 'ajuste' || variacao.base === null || idsDasMinhas.has(variacao.base.id)) continue
    const grupo = `Variações de ${variacao.base.nome}`
    porOriginal.set(grupo, [...(porOriginal.get(grupo) ?? []), { ...variacao, grupo }])
  }
  for (const grupo of [...porOriginal.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'))) mestre.push(...(porOriginal.get(grupo) ?? []))
  for (const propria of doMestre) if (propria.condicao.tipo === 'propria') mestre.push({ ...propria, grupo: 'Criadas nas habilidades' })
  for (const semBase of doMestre) if (semBase.semOriginal === true) mestre.push({ ...semBase, grupo: GRUPO_SEM_ORIGINAL })

  const { pedidos, aprovadas } = condicoesDosJogadores(personagens, contas)
  const jogadores: EntradaDaLista[] = [
    ...pedidos.flatMap((pedido) => daHabilidade({ lugar: lugarDoJogador(pedido, true), efeito: pedido.efeito, condicao: pedido.condicao }, 'Pedidos', pedido)),
    ...aprovadas.flatMap((aprovada) => daHabilidade({ lugar: lugarDoJogador(aprovada, false), efeito: aprovada.efeito, condicao: aprovada.condicao }, 'Aprovadas nas fichas', aprovada)),
    ...catalogo.filter((condicao) => origemDaCriada(condicao) !== undefined).map((condicao) => entradaDoCatalogo(condicao, 'Guardadas no catálogo')),
  ]
  return { fabrica, mestre, jogadores, pedidos: pedidos.length }
}

/** O título do grupo das variações sem a original, na aba do mestre. */
const GRUPO_SEM_ORIGINAL = 'A original saiu do catálogo'

/** O que a variação sem a original faz hoje, numa frase (a linha da lista e o lado). */
function textoSemOriginal(entrada: EntradaDaHabilidade): string {
  const base = entrada.condicao.tipo === 'ajuste' ? entrada.condicao.nomeDaBase : entrada.nome
  return `A original (${base}) saiu do catálogo: a técnica põe ${entrada.nome} só pelo nome, sem regra.`
}

function lugarDoJogador(condicao: CondicaoDoJogador, proposta: boolean): LugarDaHabilidade {
  const lugar: LugarDaHabilidade = { tipo: 'cartao', personagemId: condicao.personagemId, personagemNome: condicao.personagemNome, cartaoId: condicao.cartaoId, cartaoNome: condicao.cartaoNome }
  return proposta ? { ...lugar, proposta: true } : lugar
}

/** O que o pedido abre no editor da condição (o "Ajustar"): a variação sobre a original, ou a própria. */
interface AjusteDoPedido {
  pedido: CondicaoDoJogador
  rotulo: string
  condicao: CondicaoAbertaNaHabilidade
}

const VAZIO_DA_ABA: Readonly<Record<AbaDasCondicoes, string>> = {
  fabrica: 'Nenhuma condição de fábrica neste app.',
  mestre: 'Nenhuma condição sua ainda. Use "Criar condição", ou "Ajustar só nesta habilidade" numa técnica de NPC ou do livro: a variação aparece aqui, sob a original.',
  jogadores: 'Nenhum pedido dos jogadores. Quando um jogador criar ou ajustar uma condição numa técnica dele (no app ou no site), o pedido aparece aqui para você aprovar, ajustar ou recusar.',
}

export interface PaginaCondicoesProps {
  personagens: readonly Personagem[]
  /** O sistema da pasta: o Aprovar escreve os campos de texto da técnica pela mecânica (o mesmo da janela da ficha). */
  sistema: SistemaDeRpg
}

/**
 * LIVROS › CONDIÇÕES (rework das condições, PLANO.md E6; `telaCatalogo` do protótipo, prototipo.html:1168):
 * as de fábrica e as criadas, com busca (pelo nome ou pelo que faz; "/" leva à busca), filtro por tipo e
 * pela peça, e quantas fichas estão com cada uma. A escolhida mostra o cartão, as ações (de fábrica: só
 * "Usar como modelo"; criada: Editar, Usar como modelo e Apagar só sem uso, com Desfazer), quem está com
 * ela, o "Pôr condição em alguém" e o boneco. Criar, Editar e Usar como modelo abrem o editor único (D13).
 *
 * Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md E7, D4, D5 e D8): três abas (De fábrica,
 * Condições do Mestre, Condições dos jogadores, com o número de pedidos). As variações e as próprias moram nas
 * habilidades e aparecem sob a original; o pedido do jogador (a condição na proposta da técnica) tem Aprovar e Recusar
 * (a regra única de `lib/batalha/mecanica/proposta.ts`, a mesma da janela da ficha) e Ajustar (o mesmo editor da
 * condição, que grava na proposta). "Guardar no catálogo" copia a da habilidade para a lista do mestre.
 *
 * Grava nas fichas da pasta (`gravarNoMundo`, com Desfazer); a lista das criadas mora na pasta
 * (`stores/condicoesPropriasStore.ts`). Só o mestre abre o livro (decisão 18).
 */
export function PaginaCondicoes({ personagens, sistema }: PaginaCondicoesProps) {
  const criadas = useCondicoesPropriasStore((state) => state.catalogo)
  const itensDoLivro = useCatalogoStore((state) => state.itens)
  const contasDoApp = useContasStore((state) => state.arquivo.contas)
  const catalogo = useMemo(() => catalogoDeCondicoes(criadas), [criadas])
  // O "Pôr condição" e as frases conhecem também as 6 das fichas (agora à vista, na aba De fábrica).
  const comAsDasFichas = useMemo(() => [...catalogo, ...CONDICOES_DAS_FICHAS], [catalogo])
  const contexto = useMemo(() => contextoDoCatalogo(comAsDasFichas), [comAsDasFichas])
  const abas = useMemo(() => montarAsAbas({ catalogo, criadas, personagens, itensDoLivro, contas: contasDoApp }), [catalogo, criadas, personagens, itensDoLivro, contasDoApp])
  const todas = useMemo(() => [...abas.fabrica, ...abas.mestre, ...abas.jogadores], [abas])
  // As frases do cartão de cada uma, escritas uma vez por mudança (a lista e a busca leem daqui).
  const cartoes = useMemo(() => new Map(todas.map((entrada) => [entrada.chave, frasesDoCartao(montadaDe(entrada), contexto)])), [todas, contexto])
  // O que a busca lê: o nome e as frases do cartão, já na chave (sem acento nem caixa).
  const textos = useMemo(() => new Map(todas.map((entrada) => [entrada.chave, chaveDaCondicao(`${nomeDaEntrada(entrada)} ${(cartoes.get(entrada.chave) ?? []).map((linha) => textoDaFrase(linha.frase)).join(' ')}`)])), [todas, cartoes])
  const [aba, setAba] = useState<AbaDasCondicoes>('fabrica')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<FiltroDoTipo>('todas')
  const [peca, setPeca] = useState<FamiliaDaPecaDaCondicao | null>(null)
  const [selChave, setSelChave] = useState<string>(abas.fabrica[0]?.chave ?? '')
  const [edicao, setEdicao] = useState<AberturaDoEditor | null>(null)
  const [ajuste, setAjuste] = useState<AjusteDoPedido | null>(null)
  const campoDaBusca = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const botoesDasAbas = useRef<(HTMLButtonElement | null)[]>([])
  const prefixo = useId().replace(/:/g, '')

  // O nome do jogador sai da conta ligada à ficha (como em Livros › Jogadores).
  useEffect(() => {
    void useContasStore.getState().carregar()
  }, [])

  // "/" leva à busca, de qualquer lugar da página que não seja um campo (e não com um editor aberto).
  useEffect(() => {
    const aoTeclar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key !== '/' || evento.ctrlKey || evento.metaKey || evento.altKey || escrevendo(evento.target) || edicao !== null || ajuste !== null) return
      evento.preventDefault()
      campoDaBusca.current?.focus()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [edicao, ajuste])

  const daAba = abas[aba]
  const chaveDaBusca = chaveDaCondicao(busca)
  const daBusca = chaveDaBusca === '' ? daAba : daAba.filter((entrada) => (textos.get(entrada.chave) ?? '').includes(chaveDaBusca))
  const doTipo = filtro === 'todas' ? daBusca : daBusca.filter((entrada) => montadaDe(entrada).tipo === filtro)
  const filtradas = peca === null ? doTipo : doTipo.filter((entrada) => montadaDe(entrada).pecas.some((cada) => cada.tipo === peca))
  const sel = filtradas.find((entrada) => entrada.chave === selChave) ?? filtradas[0]

  // A ficha modelo do NPC não recebe condição: cada token tem a sua cópia (decisão 1).
  const alvos = personagens.filter((personagem) => variacoesDe(personagem.id, personagens).length === 0).map((personagem) => ({ id: personagem.id, nome: nomeDe(personagem) }))
  const quantasTem = (condId: string) => personagens.filter((personagem) => postasDe(personagem, condId).length > 0).length

  const por = (ids: readonly string[], pedido: PedidoDeCondicao): boolean => {
    const nomeDaCondicao = comAsDasFichas.find((condicao) => condicao.id === pedido.condId)?.nome ?? 'A condição'
    const nomes = personagens.filter((personagem) => ids.includes(personagem.id)).map(nomeDe)
    const pos = gravarCondicoes(personagens, ids, (atual) => porCondicao(atual, pedido, criadas), `${nomeDaCondicao} em ${nomes.join(', ')}.`)
    if (!pos) useToastStore.getState().push('error', `Não deu para pôr ${nomeDaCondicao}: a ficha já está com condições demais.`)
    return pos
  }

  const tirar = (personagem: Personagem, condicao: CondicaoNaFicha, nomeDaCondicao: string) => {
    gravarCondicoes(personagens, [personagem.id], (atual) => tirarCondicao(atual, condicao.id), `${nomeDaCondicao} saiu de ${nomeDe(personagem)}.`)
  }

  const apagar = (propria: CondicaoPropria) => {
    useCondicoesPropriasStore.getState().excluir(propria.id)
    tirarCondicaoDeTodasAsCenas(propria.id)
    avisarComDesfazer(`${propria.nome} saiu do catálogo.`, () => {
      if (!useCondicoesPropriasStore.getState().salvar(propria)) useToastStore.getState().push('error', `Não deu para trazer ${propria.nome} de volta: a lista está cheia.`)
    })
  }

  /** O cartão do pedido como está na tela; `null` = a ficha ou o cartão sumiram. */
  const cartaoDoPedido = (pedido: CondicaoDoJogador): { personagem: Personagem; cartao: CartaoDaFicha } | null => {
    const personagem = personagens.find((candidato) => candidato.id === pedido.personagemId)
    const cartao = personagem === undefined ? null : cartaoNaFicha(personagem, pedido.cartaoId)
    return personagem === undefined || cartao === null ? null : { personagem, cartao }
  }

  /** Aprovar e Recusar: a proposta da técnica inteira, pela regra da janela da ficha. */
  const decidir = (pedido: CondicaoDoJogador, aceitar: boolean) => {
    const achado = cartaoDoPedido(pedido)
    if (achado === null) {
      useToastStore.getState().push('error', `A técnica ${pedido.cartaoNome} não está mais na ficha de ${pedido.personagemNome}.`)
      return
    }
    const comTexto: CartaoComTexto = (achado.personagem.abas[ABA_DAS_ARMAS] ?? []).some((cartao) => cartao.id === pedido.cartaoId) ? 'arma' : 'tecnica'
    const texto = aceitar
      ? `Proposta de ${pedido.cartaoNome} aceita: a técnica inteira que ${pedido.jogador} mandou vale na batalha de ${pedido.personagemNome}.`
      : `Proposta de ${pedido.cartaoNome} recusada: ${pedido.personagemNome} segue com a técnica de antes.`
    gravarOCartao(pedido, achado.cartao, (atual) => decidirProposta(atual, aceitar, sistema, comTexto).cartao, texto)
  }

  const abrirOAjuste = (entrada: EntradaDaHabilidade, pedido: CondicaoDoJogador) => {
    const { condicao } = entrada
    if (condicao.tipo === 'propria') setAjuste({ pedido, rotulo: pedido.cartaoNome.trim().slice(0, ROTULO_DA_VARIACAO_MAX).trim() || 'Esta habilidade', condicao: { tipo: 'propria', propria: condicao.propria } })
    else if (entrada.base !== null) setAjuste({ pedido, rotulo: condicao.ajuste.rotulo, condicao: { tipo: 'variacao', base: entrada.base, ajuste: condicao.ajuste } })
  }

  /** O "Salvar só nesta habilidade" do Ajustar: a condição nova na proposta (o Aprovar continua sendo quem decide). */
  const gravarOAjuste = (pedido: CondicaoDoJogador, escolha: EscolhaDaHabilidade): GravacaoDoEditor => {
    const achado = cartaoDoPedido(pedido)
    if (achado === null) return { tipo: 'falhou', texto: `A técnica ${pedido.cartaoNome} não está mais na ficha de ${pedido.personagemNome}.` }
    const ajustada: CondicaoAjustadaNoPedido = escolha.tipo === 'propria' ? { tipo: 'propria', propria: escolha.propria, duracao: duracaoDoPrazo(escolha.propria.prazo) } : escolha
    const naTela = propostaComACondicao(achado.cartao, pedido.efeito, ajustada, criadas)
    if (naTela.tipo === 'falhou') return { tipo: 'falhou', texto: naTela.motivo }
    const texto = `Ajustado na proposta de ${pedido.cartaoNome}: vale quando você aprovar.`
    gravarOCartao(pedido, achado.cartao, (atual) => {
      const ajustado = propostaComACondicao(atual, pedido.efeito, ajustada, criadas)
      return ajustado.tipo === 'ajustada' ? ajustado.cartao : atual
    }, texto)
    return { tipo: 'gravou', texto: escolha.tipo === 'ajuste' && escolha.ajuste === null ? 'Igual à original: a proposta passa a usar a condição como ela é.' : texto }
  }

  const guardar = (entrada: EntradaDaHabilidade) => {
    const origem = entrada.doJogador === undefined ? null : origemDoJogador(entrada.doJogador.jogador, entrada.doJogador.personagemId)
    const rascunho = rascunhoParaOCatalogo(entrada.condicao, criadas, origem)
    const guardada: GuardadaNoCatalogo = rascunho === null ? { tipo: 'falhou', motivo: 'A original desta variação não está mais no catálogo.' } : guardarNoCatalogo(rascunho)
    if (guardada.tipo === 'falhou') {
      useToastStore.getState().push('error', `Não deu para guardar ${entrada.nome}: ${guardada.motivo}`)
      return
    }
    setSelChave(guardada.condicao.id)
    avisarComDesfazer(`${guardada.condicao.nome} entrou no catálogo${origem === null ? '' : `, com ${origem.jogador} como quem criou`}. A habilidade continua com a dela.`, () => useCondicoesPropriasStore.getState().excluir(guardada.condicao.id))
  }

  const andarNaLista = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return
    const agora = filtradas.findIndex((entrada) => entrada.chave === sel?.chave)
    const proxima = filtradas[Math.min(filtradas.length - 1, Math.max(0, agora + (evento.key === 'ArrowDown' ? 1 : -1)))]
    if (proxima === undefined) return
    evento.preventDefault()
    setSelChave(proxima.chave)
    lista.current?.querySelector<HTMLElement>(`[data-cond="${CSS.escape(proxima.chave)}"]`)?.focus()
  }

  // Abas (convenção do catálogo): setas, Home e End trocam de aba e levam o foco; o Tab entra no painel.
  const teclarNasAbas = (evento: KeyboardEvent<HTMLDivElement>) => {
    const atual = ABAS_DAS_CONDICOES.findIndex((cada) => cada.id === aba)
    const alvos: Record<string, number> = { ArrowRight: atual + 1, ArrowLeft: atual - 1, Home: 0, End: ABAS_DAS_CONDICOES.length - 1 }
    const proximo = alvos[evento.key]
    if (proximo === undefined) return
    evento.preventDefault()
    const indice = (proximo + ABAS_DAS_CONDICOES.length) % ABAS_DAS_CONDICOES.length
    const destino = ABAS_DAS_CONDICOES[indice]
    if (destino === undefined) return
    setAba(destino.id)
    botoesDasAbas.current[indice]?.focus()
  }

  const limpar = () => {
    setBusca('')
    setFiltro('todas')
    setPeca(null)
    campoDaBusca.current?.focus()
  }

  const vaziaDeVerdade = daAba.length === 0
  return (
    <div className="mu-pg cdl">
      <header className="mu-pg-cab">
        <div className="mu-pg-cab__txt">
          <h2 className="mu-pg-titulo">Condições</h2>
          <p className="mu-pg-sub">
            {abas.fabrica.length} de fábrica, as que você criar e as dos jogadores. Cada uma se monta com as peças do editor e o cartão se escreve sozinho. Moram na ficha, não no token, e aparecem iguais no mapa, na batalha e na tela do jogador. A técnica que ajusta uma condição só para ela guarda a variação, que aparece aqui sob a original.
          </p>
        </div>
        <button type="button" className="mu-bt mu-bt--p" onClick={() => setEdicao({ tipo: 'nova' })}>
          <IconeDoMundo nome="mais" />
          Criar condição
        </button>
      </header>

      {/* CONDIÇÕES ESCONDIDAS (04/12/2026): as que estão neste computador e não na campanha aberta, com o "Trazer". */}
      <CondicoesSoNoComputador />

      <div className="cdl-abas" role="tablist" aria-label="Que condições" onKeyDown={teclarNasAbas}>
        {ABAS_DAS_CONDICOES.map((cada, indice) => (
          <button
            key={cada.id}
            ref={(elemento) => {
              botoesDasAbas.current[indice] = elemento
            }}
            type="button"
            role="tab"
            id={`${prefixo}-aba-${cada.id}`}
            className="cdl-aba"
            aria-selected={aba === cada.id}
            aria-controls={`${prefixo}-painel`}
            tabIndex={aba === cada.id ? 0 : -1}
            onClick={() => setAba(cada.id)}
          >
            {cada.nome}
            {cada.id === 'jogadores' && abas.pedidos > 0 && (
              <>
                <b className="cdl-aba__pedidos" aria-hidden="true">
                  {abas.pedidos}
                </b>
                <span className="cdl-sr">{abas.pedidos === 1 ? ', 1 pedido' : `, ${abas.pedidos} pedidos`}</span>
              </>
            )}
          </button>
        ))}
      </div>

      <div className="cdl-painel" id={`${prefixo}-painel`} role="tabpanel" aria-labelledby={`${prefixo}-aba-${aba}`}>
        <div className="cdl-barra">
          <label className="cdl-busca">
            <span className="cdl-sr">Buscar condição</span>
            <input
              ref={campoDaBusca}
              className="lb-input"
              type="search"
              value={busca}
              placeholder="Buscar pelo nome ou pelo que faz"
              autoComplete="off"
              aria-keyshortcuts="/"
              onChange={(evento) => setBusca(evento.target.value)}
            />
            <kbd className="cdl-kbd" aria-hidden="true">
              /
            </kbd>
          </label>
        </div>
        <div className="cdl-filtros" role="group" aria-label="Filtrar por tipo">
          {FILTROS_DO_TIPO.map((opcao) => (
            <button key={opcao.valor} type="button" className="cdl-filtro" aria-pressed={filtro === opcao.valor} onClick={() => setFiltro(opcao.valor)}>
              {opcao.nome} <b>{opcao.valor === 'todas' ? daBusca.length : daBusca.filter((entrada) => montadaDe(entrada).tipo === opcao.valor).length}</b>
            </button>
          ))}
        </div>
        <div className="cdl-filtros" role="group" aria-label="Filtrar pela peça">
          <span className="cdl-filtros__rot">Com a peça</span>
          {FAMILIAS_DA_CONDICAO.map((familia) => {
            const entrada = REGISTRO_DAS_PECAS_DA_CONDICAO[familia]
            const n = doTipo.filter((cada) => montadaDe(cada).pecas.some((pecaDela) => pecaDela.tipo === familia)).length
            return (
              <button key={familia} type="button" className="cdl-filtro cdl-filtro--peca" data-familia={familia} aria-pressed={peca === familia} onClick={() => setPeca(peca === familia ? null : familia)}>
                <GlifoDaCondicao nome={entrada.icone} />
                {entrada.nome} <b>{n}</b>
              </button>
            )
          })}
        </div>

        <div className="cdl-cat">
          <div className="cdl-cat__lista">
            {vaziaDeVerdade ? (
              <div className="cdl-vazio">
                <p>{VAZIO_DA_ABA[aba]}</p>
              </div>
            ) : filtradas.length === 0 ? (
              <div className="cdl-vazio">
                <p>{busca.trim() === '' ? 'Nenhuma condição neste filtro.' : `Nenhuma condição com "${busca.trim()}" neste filtro.`}</p>
                <button type="button" className="mu-bt" onClick={limpar}>
                  Limpar a busca e os filtros
                </button>
              </div>
            ) : (
              <>
                <div ref={lista} className="cdl-grupos" onKeyDown={andarNaLista}>
                  {gruposDaLista(filtradas).map((grupo, indice) => (
                    <Fragment key={grupo.titulo === '' ? '' : `${indice}:${grupo.titulo}`}>
                      {grupo.titulo !== '' && (
                        <h3 className="cdl-grupo" id={`${prefixo}-grupo-${indice}`}>
                          {grupo.titulo}
                        </h3>
                      )}
                      {/* A lista sem título é a principal da aba (as de fábrica; as criadas por você). */}
                      <ul className="cdl-lista" {...(grupo.titulo === '' ? { 'aria-label': 'Catálogo de condições' } : { 'aria-labelledby': `${prefixo}-grupo-${indice}` })}>
                        {grupo.entradas.map((entrada) => (
                          <LinhaDaLista
                            key={entrada.chave}
                            entrada={entrada}
                            escolhida={entrada.chave === sel?.chave}
                            comEla={entrada.tipo === 'catalogo' ? quantasTem(entrada.condicao.id) : 0}
                            resumo={cartoes.get(entrada.chave)?.[0]}
                            onEscolher={() => setSelChave(entrada.chave)}
                          />
                        ))}
                      </ul>
                    </Fragment>
                  ))}
                </div>
                <p className="cd-nota">Setas para cima e para baixo andam na lista.</p>
              </>
            )}
          </div>
          {sel !== undefined && sel.tipo === 'catalogo' && (
            <aside className="cdl-lado" aria-label={sel.condicao.nome}>
              <PapelDaCondicao condicao={sel.condicao.montada} pastilha={simboloDoCatalogo(sel.condicao)} contexto={contexto} deFabrica={!sel.condicao.criada} />
              <AcoesDoLado
                condicao={sel.condicao}
                personagens={personagens}
                itensDoLivro={itensDoLivro}
                criadas={criadas}
                onEditar={(propria) => setEdicao({ tipo: 'editar', condicao: propria })}
                onModelo={() => setEdicao({ tipo: 'modelo', base: sel.condicao })}
                onApagar={apagar}
              />
              <section className="cd-pg-secao" aria-labelledby={`${prefixo}-quem`}>
                <h3 className="cd-pg-secao__tit" id={`${prefixo}-quem`}>
                  Quem está com {sel.condicao.nome}
                </h3>
                <QuemEstaComEla condicao={sel.condicao} personagens={personagens} criadas={criadas} onTirar={tirar} />
              </section>
              <section className="cd-pg-secao" aria-labelledby={`${prefixo}-por`}>
                <h3 className="cd-pg-secao__tit" id={`${prefixo}-por`}>
                  Pôr condição em alguém
                </h3>
                <FormDePorCondicao key={sel.chave} alvos={alvos} catalogo={comAsDasFichas} condIdInicial={sel.condicao.id} onPor={por} />
              </section>
              <BonecoDaCondicao key={sel.chave} condicao={sel.condicao.montada} pastilha={simboloDoCatalogo(sel.condicao)} contexto={contexto} onde={`${prefixo}-cat`} />
            </aside>
          )}
          {sel !== undefined && sel.tipo === 'habilidade' && (
            <aside className="cdl-lado" aria-label={sel.nome}>
              {sel.semOriginal === true ? <p className="cd-nota">{textoSemOriginal(sel)}</p> : <PapelDaCondicao condicao={sel.montada} pastilha={sel.pastilha} contexto={contexto} deFabrica={false} />}
              {sel.doJogador?.estado === 'pedido' ? (
                <AcoesDoPedido pedido={sel.doJogador} podeAjustar={sel.condicao.tipo === 'propria' || sel.base !== null} onAprovar={(pedido) => decidir(pedido, true)} onAjustar={(pedido) => abrirOAjuste(sel, pedido)} onRecusar={(pedido) => decidir(pedido, false)} />
              ) : (
                <AcoesDaHabilidade entrada={sel} criadas={criadas} onGuardar={guardar} />
              )}
              <section className="cd-pg-secao" aria-labelledby={`${prefixo}-onde`}>
                <h3 className="cd-pg-secao__tit" id={`${prefixo}-onde`}>
                  Onde ela mora
                </h3>
                <p className="cd-nota">
                  {textoDoUso({ lugar: sel.lugar, como: 'poe' })}.{' '}
                  {sel.semOriginal === true
                    ? `Variação de ${sel.condicao.tipo === 'ajuste' ? sel.condicao.nomeDaBase : sel.nome}, que saiu do catálogo: a habilidade guarda o que mexeu, e volta a valer se uma condição com esse nome voltar.`
                    : sel.condicao.tipo === 'ajuste'
                    ? `Variação de ${sel.base?.nome ?? sel.condicao.nomeDaBase}, só nesta habilidade: o que ela não mexeu segue a original de agora. Para Contra-condição, "Tira condições" e "se ganhar de novo", ela é a ${sel.base?.nome ?? sel.condicao.nomeDaBase}.`
                    : 'Criada nesta habilidade: mora nela, fora do catálogo.'}
                </p>
              </section>
              {sel.semOriginal !== true && <BonecoDaCondicao key={sel.chave} condicao={sel.montada} pastilha={sel.pastilha} contexto={contexto} onde={`${prefixo}-hab`} />}
            </aside>
          )}
        </div>
      </div>

      {edicao !== null && (
        <EditorDaCondicao
          abertura={edicao}
          personagens={personagens}
          onFechar={() => setEdicao(null)}
          onSalvou={(condicao) => {
            setSelChave(condicao.id)
            setAba(condicao.origem === undefined ? 'mestre' : 'jogadores')
            setFiltro('todas')
            setPeca(null)
          }}
        />
      )}
      {ajuste !== null && (
        <EditorPuroDaCondicao
          modo={{ tipo: 'habilidade', rotulo: ajuste.rotulo, condicao: ajuste.condicao, gravar: (escolha) => gravarOAjuste(ajuste.pedido, escolha) }}
          catalogo={catalogo}
          onFechar={() => setAjuste(null)}
        />
      )}
    </div>
  )
}

/** As entradas em grupos seguidos, na ordem da lista (o título muda, começa outro grupo). */
function gruposDaLista(entradas: readonly EntradaDaLista[]): { titulo: string; entradas: EntradaDaLista[] }[] {
  const grupos: { titulo: string; entradas: EntradaDaLista[] }[] = []
  for (const entrada of entradas) {
    const ultimo = grupos.at(-1)
    if (ultimo !== undefined && ultimo.titulo === entrada.grupo) ultimo.entradas.push(entrada)
    else grupos.push({ titulo: entrada.grupo, entradas: [entrada] })
  }
  return grupos
}

interface LinhaDaListaProps {
  entrada: EntradaDaLista
  escolhida: boolean
  comEla: number
  resumo: LinhaDoCartao | undefined
  onEscolher: () => void
}

/** A etiqueta de onde a condição vem: criada, nova, das fichas, de um jogador, a variação, o pedido. */
function etiquetaDaEntrada(entrada: EntradaDaLista): { texto: string; nova?: true } | null {
  if (entrada.tipo === 'habilidade') {
    if (entrada.doJogador?.estado === 'pedido') return { texto: `Pedido de ${entrada.doJogador.jogador}`, nova: true }
    if (entrada.semOriginal === true) return { texto: 'A original saiu' }
    return { texto: entrada.condicao.tipo === 'ajuste' ? 'Variação' : 'Da habilidade' }
  }
  const { condicao } = entrada
  const origem = origemDaCriada(condicao)
  if (origem !== undefined) return { texto: `De ${origem.jogador}` }
  if (condicao.criada) return { texto: 'Criada por você' }
  if (condicao.dasFichas === true) return { texto: 'Das fichas' }
  return condicao.nova === true ? { texto: 'Nova', nova: true } : null
}

function LinhaDaLista({ entrada, escolhida, comEla, resumo, onEscolher }: LinhaDaListaProps) {
  const montada = montadaDe(entrada)
  const familias = [...new Set(montada.pecas.map((cada) => cada.tipo))]
  const positiva = montada.tipo === 'positiva'
  const etiqueta = etiquetaDaEntrada(entrada)
  return (
      <li className={entrada.tipo === 'habilidade' && entrada.sob ? 'cdl-sob' : undefined}>
        <button type="button" className="cdl-linha" data-cond={entrada.chave} aria-pressed={escolhida} tabIndex={escolhida ? 0 : -1} onClick={onEscolher}>
          <PastilhaDeCondicao symbol={pastilhaDe(entrada)} tamanho={32} />
          <span className="cdl-linha__nome">
            <strong>{nomeDaEntrada(entrada)}</strong>
            <span className="cdl-etiquetas">
              <span className="cdl-etiqueta" data-tipo={positiva ? 'positiva' : 'negativa'}>
                {positiva ? 'Positiva' : 'Negativa'}
              </span>
              {etiqueta !== null && <span className={etiqueta.nova === true ? 'cdl-etiqueta cdl-etiqueta--nova' : 'cdl-etiqueta'}>{etiqueta.texto}</span>}
            </span>
          </span>
          <span className="cdl-linha__resumo">
            <span>{entrada.tipo === 'habilidade' && entrada.semOriginal === true ? 'Só o nome, sem regra.' : resumo === undefined ? '' : textoDaFrase(resumo.frase)}</span>
            {familias.length > 0 && (
              <span className="cdl-linha__pecas">
                {familias.map((familia) => (
                  <span key={familia} className="cdl-chip-peca" data-familia={familia}>
                    <GlifoDaCondicao nome={REGISTRO_DAS_PECAS_DA_CONDICAO[familia].icone} />
                    {REGISTRO_DAS_PECAS_DA_CONDICAO[familia].nome}
                  </span>
                ))}
              </span>
            )}
          </span>
          <span className="cdl-linha__qtd">{entrada.tipo === 'habilidade' ? ondeNaLinha(entrada.lugar) : quantasNaFrase(comEla)}</span>
        </button>
      </li>
  )
}

interface AcoesDoPedidoProps {
  pedido: CondicaoDoJogador
  /** A variação cuja original saiu do catálogo não abre no editor. */
  podeAjustar: boolean
  onAprovar: (pedido: CondicaoDoJogador) => void
  onAjustar: (pedido: CondicaoDoJogador) => void
  onRecusar: (pedido: CondicaoDoJogador) => void
}

/** O pedido do jogador: Aprovar e Recusar decidem a proposta da técnica inteira; Ajustar muda só a condição dentro dela. */
function AcoesDoPedido({ pedido, podeAjustar, onAprovar, onAjustar, onRecusar }: AcoesDoPedidoProps) {
  const notaId = useId()
  return (
    <div className="cdl-acoes">
      <div className="cdl-acoes__botoes">
        <button type="button" className="mu-bt mu-bt--p" aria-describedby={notaId} onClick={() => onAprovar(pedido)}>
          Aprovar
        </button>
        <button type="button" className="mu-bt" disabled={!podeAjustar} aria-describedby={notaId} onClick={() => onAjustar(pedido)}>
          Ajustar
        </button>
        <button type="button" className="mu-bt" aria-describedby={notaId} onClick={() => onRecusar(pedido)}>
          Recusar
        </button>
      </div>
      <p className="cd-nota" id={notaId}>
        Pedido de {pedido.jogador}, na técnica {pedido.cartaoNome} da ficha de {pedido.personagemNome}. Aprovar aceita a proposta inteira desta técnica (tudo o que {pedido.jogador} mandou nela, não só a condição), e ela passa a valer na batalha. Ajustar muda só a condição, dentro da proposta. Recusar tira a proposta, e a técnica fica como estava.
      </p>
    </div>
  )
}

/**
 * LC-2 (nº 7): "Abrir a habilidade" leva ao cartão: a técnica da ficha abre a ficha em Editar, com o cartão aberto e à
 * vista; a do livro abre a página de Habilidades ou de Itens com ela escolhida.
 */
function abrirAHabilidade(lugar: LugarDaHabilidade): void {
  if (lugar.tipo === 'cartao') {
    useMundoDoLivroStore.getState().abrirFicha(lugar.personagemId, true, lugar.cartaoId)
    return
  }
  const pagina: PaginaDaBiblioteca = lugar.itemTipo === 'habilidade' ? 'habilidades' : 'itens'
  escolherNaBiblioteca(pagina, lugar.itemId)
  useMundoDoLivroStore.getState().trocarAba(pagina)
}

/** A da habilidade (do mestre, ou aprovada na ficha de um jogador): "Abrir a habilidade" e "Guardar no catálogo", que copia para a lista do mestre. */
function AcoesDaHabilidade({ entrada, criadas, onGuardar }: { entrada: EntradaDaHabilidade; criadas: readonly CondicaoPropria[]; onGuardar: (entrada: EntradaDaHabilidade) => void }) {
  const notaId = useId()
  const cheio = catalogoCheio(criadas)
  const deQuem = entrada.doJogador === undefined ? '' : `, com ${entrada.doJogador.jogador} como quem criou (aparece em Guardadas no catálogo)`
  // A variação sem a original não tem regra para copiar (nº 8): o Guardar fica apagado com o porquê na nota.
  const semOriginal = entrada.semOriginal === true
  const nota = semOriginal
    ? `${textoSemOriginal(entrada)} Para ela ter regra de novo, abra a habilidade e escolha outra condição, ou crie uma com o nome ${entrada.condicao.tipo === 'ajuste' ? entrada.condicao.nomeDaBase : entrada.nome}.`
    : (cheio ?? `Guardar no catálogo copia esta condição para a sua lista${deQuem}; a habilidade continua com a dela. Para mudar a regra dela, abra a habilidade.`)
  return (
    <div className="cdl-acoes">
      <div className="cdl-acoes__botoes">
        <button type="button" className="mu-bt mu-bt--p" aria-describedby={notaId} onClick={() => abrirAHabilidade(entrada.lugar)}>
          Abrir a habilidade
        </button>
        <button type="button" className="mu-bt" disabled={cheio !== null || semOriginal} aria-describedby={notaId} onClick={() => onGuardar(entrada)}>
          Guardar no catálogo
        </button>
      </div>
      <p className="cd-nota" id={notaId}>
        {nota}
      </p>
    </div>
  )
}

interface AcoesDoLadoProps {
  condicao: CondicaoDoCatalogo
  personagens: readonly Personagem[]
  itensDoLivro: FontesDosUsos['catalogo']
  criadas: readonly CondicaoPropria[]
  onEditar: (propria: CondicaoPropria) => void
  onModelo: () => void
  onApagar: (propria: CondicaoPropria) => void
}

/** De fábrica: só "Usar como modelo" (a regra é fixa). Criada: Editar, Usar como modelo e Apagar só sem uso. */
function AcoesDoLado({ condicao, personagens, itensDoLivro, criadas, onEditar, onModelo, onApagar }: AcoesDoLadoProps) {
  const motivoId = useId()
  const usos = useMemo(() => usosDaCondicao(condicao, { personagens, catalogo: itensDoLivro, criadas }), [condicao, personagens, itensDoLivro, criadas])
  const textos = usos.map((uso) => textoDoUso(uso, nomeDaCondicaoPosta(criadas)))
  const propria = condicao.criada && condicao.pastilha.tipo === 'propria' ? condicao.pastilha.condicao : null
  if (propria === null) {
    return (
      <div className="cdl-acoes">
        <div className="cdl-acoes__botoes">
          <button type="button" className="mu-bt mu-bt--p" onClick={onModelo}>
            Usar como modelo
          </button>
        </div>
        <p className="cd-nota">De fábrica: a regra é fixa. "Usar como modelo" abre uma cópia sua no editor.{textos.length > 0 ? ` Hoje quem põe: ${textos.join('; ')}.` : ''}</p>
      </div>
    )
  }
  const comEla = personagens.filter((personagem) => postasDe(personagem, condicao.id).length > 0).map(nomeDe)
  const emUso = [...textos, ...comEla.map((nome) => `${nome} está com ela`)]
  const veioDe = propria.origem === undefined ? '' : `Veio de ${propria.origem.jogador}. `
  return (
    <div className="cdl-acoes">
      <div className="cdl-acoes__botoes">
        <button type="button" className="mu-bt mu-bt--p" onClick={() => onEditar(propria)}>
          Editar
        </button>
        <button type="button" className="mu-bt" onClick={onModelo}>
          Usar como modelo
        </button>
        <button type="button" className="mu-bt" disabled={emUso.length > 0} aria-describedby={motivoId} onClick={() => onApagar(propria)}>
          <IconeDoMundo nome="lixo" />
          Apagar
        </button>
      </div>
      <p className="cd-nota" id={motivoId}>
        {veioDe}
        {emUso.length > 0 ? `Está em uso: ${emUso.join('; ')}. Tire de lá antes de apagar.` : `${propria.origem === undefined ? 'Criada por você' : 'No catálogo'}. Mudou aqui, muda em todo lugar onde ela aparece. Apagar dá para desfazer.`}
      </p>
    </div>
  )
}

function QuemEstaComEla({ condicao, personagens, criadas, onTirar }: { condicao: CondicaoDoCatalogo; personagens: readonly Personagem[]; criadas: readonly CondicaoPropria[]; onTirar: (personagem: Personagem, posta: CondicaoNaFicha, nome: string) => void }) {
  const comEla = personagens.filter((personagem) => postasDe(personagem, condicao.id).length > 0)
  if (comEla.length === 0) return <p className="cd-nota">Ninguém agora.</p>
  return (
    <ul className="cd-pg-quem">
      {comEla.map((personagem) => (
        <li key={personagem.id}>
          <span className="cd-pg-quem__nome">{nomeDe(personagem)}</span>
          {postasDe(personagem, condicao.id).map((posta) => (
            <ChipDaCondicao key={posta.id} condicao={posta} criadas={criadas} onTirar={(tirada, nome) => onTirar(personagem, tirada, nome)} />
          ))}
        </li>
      ))}
    </ul>
  )
}
