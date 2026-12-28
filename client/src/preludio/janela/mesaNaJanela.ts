import { create } from 'zustand'
import type { Personagem } from '../../lib/personagem'
import type { LigaFicha } from '../../lib/preparo/tipos'
import { useToastStore } from '../../stores/toastStore'
import { editarRpgDaPasta } from '../../stores/rpgDaPasta'
import { usePreludio } from '../estado/preludio'
import { cenasQueAbrem } from '../mesa/mapasDaSessao'
import { perguntarQualMapa } from '../mesa/perguntas'
import { useMapaNaTela } from '../mesa/mapaNaTela'
import { abrirNaMesaPeloPreludio } from '../mesa/ponte'
import type { FioDoPreludio } from './fioDaJanela'
import type { AndamentoDoPor, ComoVaiAoMapa, EstadoDaMesa, ImagemAMostrar, ItemNaMesa, PedidoDeMapa, SecaoParaOMapa, TipoParaOMapa, VerbeteParaOMapa } from './protocolo'

/**
 * A MESA VISTA DE DENTRO DO PRELÚDIO (P2): o que a janela principal contou pelo
 * fio, para as páginas do Prelúdio (a sessão, o verbete, o quadro) que ficam
 * fundo demais na árvore para receber por propriedade. Só a janela do Prelúdio
 * liga (`JanelaDoPreludio.tsx`); na tela do Prelúdio dentro da principal a loja
 * fica desligada, e quem diz o que há na mesa é a tela (`mesa/mesaAgora.ts`).
 */

interface EstadoDaMesaNaJanela {
  /** Esta é a janela do Prelúdio, com fio para a mesa. */
  ligada: boolean
  /** A mesa respondeu há pouco. */
  viva: boolean
  estado: EstadoDaMesa | null
  /** "Na mesa" (P3): os pinos ligados do mapa aberto na principal. */
  naMesa: readonly ItemNaMesa[]
  /** O "Pôr no mapa" em curso: pedido à mesa, ou esperando o clique do mestre. */
  pondo: PorNoMapaEmCurso | null
  /** Por que o último "Pôr no mapa" de uma seção não aconteceu, e de qual; `null` = nada a dizer. */
  avisoDoPor: { readonly secaoId: string; readonly motivo: string } | null
  /** E3: o verbete inteiro indo ao mapa pelo tipo (token, item ou lugar). */
  pondoVerbete: PorVerbeteEmCurso | null
  /** E3: o mesmo, do verbete inteiro (à parte do das seções, que cada seção mostra). */
  avisoDoVerbete: { readonly verbeteId: string; readonly motivo: string } | null
  /** E3: o último verbete que a mesa pôs no mapa (para o "Na mesa" da linha), com o tipo. */
  postoVerbete: { readonly verbeteId: string; readonly como: ComoVaiAoMapa } | null
}

export interface PorVerbeteEmCurso {
  readonly pedido: number
  readonly fonte: VerbeteParaOMapa
  readonly como: ComoVaiAoMapa
  readonly andamento: 'pedindo' | 'esperando'
}

export interface PorNoMapaEmCurso {
  readonly pedido: number
  readonly fonte: SecaoParaOMapa
  readonly kind: TipoParaOMapa
  /** `pedindo` = a mesa ainda confere a seção; `esperando` = a ferramenta Pino está na mão lá. */
  readonly andamento: 'pedindo' | 'esperando'
}

export const useMesaNaJanela = create<EstadoDaMesaNaJanela>()(() => ({
  ligada: false,
  viva: false,
  estado: null,
  naMesa: [],
  pondo: null,
  avisoDoPor: null,
  pondoVerbete: null,
  avisoDoVerbete: null,
  postoVerbete: null,
}))

let fio: FioDoPreludio | null = null

/** Só a janela do Prelúdio liga (e desliga ao sair). */
export function definirFioDaMesa(novo: FioDoPreludio | null): void {
  fio = novo
  if (novo === null) useMesaNaJanela.setState({ ligada: false, viva: false, estado: null, naMesa: [], pondo: null, avisoDoPor: null, pondoVerbete: null, avisoDoVerbete: null, postoVerbete: null })
}

const NAO_GRAVOU = 'O Prelúdio ainda não gravou esta seção. Tente de novo em instantes.'
const NAO_GRAVOU_O_VERBETE = 'O Prelúdio ainda não gravou este verbete. Tente de novo em instantes.'

/** Um "Pôr no mapa" de cada vez, de seção ou de verbete. */
function largarOAnterior(): void {
  const { pondo, pondoVerbete } = useMesaNaJanela.getState()
  if (pondo !== null) fio?.cancelarPor(pondo.pedido)
  if (pondoVerbete !== null) fio?.cancelarPor(pondoVerbete.pedido)
  useMesaNaJanela.setState({ pondo: null, pondoVerbete: null, avisoDoPor: null, avisoDoVerbete: null })
}

/**
 * O clique que põe a coisa precisa de um mapa na tela. Na janela do Prelúdio
 * vale o que a mesa já tem aberto; no painel ao lado do mapa (P7), o mapa que
 * está na tela. Sem nenhum, e sempre no Prelúdio de tela cheia (que cobre o
 * mapa), abre um antes: o da sessão aberta, se ela tem uma
 * cena só que ainda abre; senão, pergunta qual (e diz se a ligada sumiu).
 * `false` = o mestre desistiu, ou o mapa não abriu (o motivo já está na tela).
 */
async function comMapaAberto(titulo = 'Pôr em qual mapa?', descricao = 'O mapa abre e espera o seu clique no lugar certo.'): Promise<boolean> {
  if ((useMesaNaJanela.getState().estado?.mapa ?? null) !== null || useMapaNaTela.getState().editor) return true
  const { lugar, verbetes } = usePreludio.getState()
  const sessaoId = lugar.secao === 'sessoes' ? lugar.sessaoId : null
  const ligadas = (sessaoId === null ? undefined : verbetes.get(sessaoId)?.liga?.cenas) ?? []
  const { cenas, porQue } = await cenasQueAbrem(ligadas).catch(() => ({ cenas: ligadas, porQue: null }))
  const alvo =
    cenas.length === 1
      ? { chave: cenas[0].chave, sceneId: cenas[0].sceneId }
      : await perguntarQualMapa({ titulo, descricao: porQue !== null && ligadas.length > 0 ? `${porQue} ${descricao}` : descricao, sessaoId })
  return alvo !== null && (await abrirNaMesaPeloPreludio(alvo)) === 'abriu'
}

/** O número do "Pôr no mapa" do Prelúdio de tela cheia: ali não há fio que conte os pedidos. */
let pedidosDaTela = 0

/**
 * No Prelúdio de tela cheia, a tela já saiu e o mapa está aberto: quem prepara
 * é a própria janela (`porNaMesa.ts`), e a recusa vira aviso no mapa.
 */
async function porDaTela(por: (mesa: typeof import('./porNaMesa'), pedido: number) => Promise<string | null>): Promise<void> {
  pedidosDaTela += 1
  const motivo = await por(await import('./porNaMesa'), pedidosDaTela)
  if (motivo !== null) useToastStore.getState().push('error', motivo)
}

/** O link de ficha num cartão do quadro faz o que a dica diz: escolhe o boneco dela no mapa e abre a ficha. */
export async function irAFicha(ficha: LigaFicha, nome: string): Promise<void> {
  if (!(await comMapaAberto(`${nome} está em qual mapa?`, 'O mapa abre com o boneco escolhido e a ficha dele aberta.'))) return
  if (fio !== null) return fio.irAFicha(ficha, nome)
  const { abrirFichaNaCena } = await import('../mesa/irParaAMesa')
  const motivo = abrirFichaNaCena({ tipo: 'ficha', ...ficha }, nome)
  if (motivo !== null) useToastStore.getState().push('error', motivo)
}

/**
 * "PÔR NO MAPA" (P3): grava o que falta (a mesa lê a seção do disco), garante
 * um mapa aberto e deixa a ferramenta esperando o clique do mestre. Seção de
 * segredo nem chega a pedir: o botão fica desligado, e a mesa confere de novo.
 */
export async function porNoMapa(fonte: SecaoParaOMapa, kind: TipoParaOMapa): Promise<void> {
  largarOAnterior()
  if (!(await usePreludio.getState().salvarPendentes())) {
    useMesaNaJanela.setState({ avisoDoPor: { secaoId: fonte.secaoId, motivo: NAO_GRAVOU } })
    return
  }
  if (!(await comMapaAberto())) return
  if (fio === null) return porDaTela((mesa, pedido) => mesa.porSecaoNaMesa(pedido, fonte, kind))
  useMesaNaJanela.setState({ pondo: { pedido: fio.porNoMapa(fonte, kind), fonte, kind, andamento: 'pedindo' } })
}

export function cancelarPorNoMapa(): void {
  const pondo = useMesaNaJanela.getState().pondo
  if (pondo === null) return
  fio?.cancelarPor(pondo.pedido)
  useMesaNaJanela.setState({ pondo: null })
}

/**
 * "PÔR NO MAPA" POR TIPO (E3): o verbete inteiro, e não uma seção. A mesa lê o
 * verbete do disco, prepara (a ficha do token, o item do Acervo, a imagem do
 * lugar) e espera o clique do mestre.
 */
export async function porVerbeteNoMapa(fonte: VerbeteParaOMapa, como: ComoVaiAoMapa, ficha: LigaFicha | null): Promise<void> {
  largarOAnterior()
  if (!(await usePreludio.getState().salvarPendentes())) {
    useMesaNaJanela.setState({ avisoDoVerbete: { verbeteId: fonte.verbeteId, motivo: NAO_GRAVOU_O_VERBETE } })
    return
  }
  if (!(await comMapaAberto())) return
  if (fio === null) return porDaTela((mesa, pedido) => mesa.porVerbeteNaMesa(pedido, fonte, como, ficha))
  contarIdaAoMapa()
  useMesaNaJanela.setState({ pondoVerbete: { pedido: fio.porVerbete(fonte, como, ficha), fonte, como, andamento: 'pedindo' } })
}

let idasAoMapa = 0

/** Um verbete vai ser lido para o mapa agora, e a imagem dele será copiada. */
export function contarIdaAoMapa(): void {
  idasAoMapa += 1
}

/**
 * Daqui em diante, algum verbete pode ter ido ao mapa? Pergunta de quem desfaz uma troca de retrato (`semATroca`). A janela
 * própria não vê o que o mestre põe pela lista "Para posicionar", que fica na do mapa: ali, sair dela já conta.
 */
export function vigiarIdasAoMapa(): () => boolean {
  const antes = idasAoMapa
  let saiu = false
  if (fio !== null) window.addEventListener('blur', () => (saiu = true), { once: true })
  return () => saiu || idasAoMapa !== antes
}

export function cancelarPorVerbete(): void {
  const pondoVerbete = useMesaNaJanela.getState().pondoVerbete
  if (pondoVerbete === null) return
  fio?.cancelarPor(pondoVerbete.pedido)
  useMesaNaJanela.setState({ pondoVerbete: null })
}

/**
 * A FICHA NOVA DO "VIRAR NPC" NA PASTA. Na janela do Prelúdio, pela mesa: é a
 * janela principal que tem a cópia aberta da pasta, e gravar por fora dela
 * deixaria a próxima gravação do mapa escrever por cima. No Prelúdio dentro da
 * principal, direto (`editarRpgDaPasta`). A ficha com o mesmo id troca a que
 * está lá. `null` = gravou; senão, o motivo.
 */
export async function gravarFichaNaPasta(pastaId: string, personagem: Personagem): Promise<string | null> {
  if (fio !== null) return fio.gravarFicha(pastaId, personagem)
  try {
    await editarRpgDaPasta(pastaId, (rpg) => ({ ...rpg, personagens: comAFicha(rpg.personagens, personagem) }))
    return null
  } catch (erro) {
    return erro instanceof Error ? erro.message : String(erro)
  }
}

/** O MAPA DE UMA MOLDURA (P6), criado e salvo por quem grava os mapas: a janela principal. `null` = está no disco; senão, o motivo. */
export async function fazerMapaNaMesa(mapa: PedidoDeMapa): Promise<string | null> {
  if (fio !== null) return fio.fazerMapa(mapa)
  return (await import('./mapaQueNasce')).fazerMapa(mapa)
}

/** Há, na cena aberta, boneco daquele verbete? `null` = há; senão, o motivo (que não vai à tela: a oferta só não aparece). */
export async function haBonecoNoMapa(fonte: VerbeteParaOMapa): Promise<string | null> {
  if (fio !== null) return fio.retratoNoBoneco(fonte, true)
  return (await import('./retratoNoBoneco')).haBonecoNaTela(fonte)
}

/** "USAR TAMBÉM NO BONECO": o retrato da forma nos bonecos daquele verbete. A mesa o lê do disco, e por isso grava antes o que falta. */
export async function porRetratoNoBoneco(fonte: VerbeteParaOMapa): Promise<string | null> {
  if (!(await usePreludio.getState().salvarPendentes())) return NAO_GRAVOU_O_VERBETE
  if (fio !== null) return fio.retratoNoBoneco(fonte, false)
  return (await import('./retratoNoBoneco')).usarRetratoNoBoneco(fonte)
}

/** "MOSTRAR ESTA IMAGEM" (28/12/2026): na tela dos jogadores, pela janela principal, que é quem fala com eles. `null` = saiu; senão, o motivo. */
export async function mostrarImagemAosJogadores(imagem: ImagemAMostrar): Promise<string | null> {
  if (fio !== null) return fio.mostrarImagem(imagem)
  return (await import('../mesa/mostrarImagem')).mostrarImagemNaMesa(imagem)
}

/** A lista com a ficha: no lugar da de mesmo id, ou no fim. */
export function comAFicha(personagens: readonly Personagem[], ficha: Personagem): Personagem[] {
  return personagens.some((um) => um.id === ficha.id) ? personagens.map((um) => (um.id === ficha.id ? ficha : um)) : [...personagens, ficha]
}

/** O recado `pondo` da mesa. Pedido velho (outro "Pôr no mapa" já começou) não mexe em nada. */
export function aoPondo(pedido: number, andamento: AndamentoDoPor, motivo: string | null): void {
  const doVerbete = useMesaNaJanela.getState().pondoVerbete
  if (doVerbete !== null && doVerbete.pedido === pedido) {
    if (andamento === 'esperando') useMesaNaJanela.setState({ pondoVerbete: { ...doVerbete, andamento: 'esperando' } })
    else
      useMesaNaJanela.setState({
        pondoVerbete: null,
        avisoDoVerbete: andamento === 'recusado' ? { verbeteId: doVerbete.fonte.verbeteId, motivo: motivo ?? 'A mesa não pôs este verbete no mapa.' } : null,
        postoVerbete: andamento === 'posto' ? { verbeteId: doVerbete.fonte.verbeteId, como: doVerbete.como } : useMesaNaJanela.getState().postoVerbete,
      })
    return
  }
  const atual = useMesaNaJanela.getState().pondo
  if (atual === null || atual.pedido !== pedido) return
  if (andamento === 'esperando') useMesaNaJanela.setState({ pondo: { ...atual, andamento: 'esperando' } })
  else useMesaNaJanela.setState({ pondo: null, avisoDoPor: andamento === 'recusado' ? { secaoId: atual.fonte.secaoId, motivo: motivo ?? 'A mesa não pôs esta seção no mapa.' } : null })
}

/** "Mostrar no mapa": a mesa abre a cena e seleciona o pino, pela porta dos links do roteiro. */
export function mostrarNoMapa(item: ItemNaMesa): void {
  void abrirNaMesaPeloPreludio({ chave: item.chave, sceneId: item.sceneId, pinoId: item.pinoId })
}

/** "Ler agora" (P4) de um "!" da lista "Na mesa": a mesa lê para todos da cena do pino. */
export function lerAgoraNaMesa(item: ItemNaMesa): void {
  fio?.lerAgora({ chave: item.chave, sceneId: item.sceneId, pinoId: item.pinoId })
}
