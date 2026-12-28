import { SESSAO_DA_JANELA_VALIDA } from '../../lib/janelaDoPreludio'
import { idDoPreparoValido } from '../../lib/preparo/disco'
import { ehRegistro } from '../../lib/preparo/molde'
import { idDePastaValido } from '../../lib/pastasDeMapas'
import { personagemDoArquivo, type Personagem } from '../../lib/personagem'
import { lerCalendario } from '../../regras/calendario/leitor'
import { DIA_MAXIMO } from '../../regras/calendario/limitesDaAgenda'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { midiaDoPacote } from '../../lib/preparo/pacoteDoJogador'
import { lerRecorteDaImagem, type RecorteDaImagem } from '../../regras/imagemDoChat'
import type { JogadorNaMesa, ParaQuemVaiAImagem } from '../../stores/imagemAosJogadoresStore'
import type { LigaCena, LigaFicha, TipoDeVerbete } from '../../lib/preparo/tipos'
import { lerOndeEsta, type OndeEsta } from '../estado/lugar'
import type { RespostaDoNaoSalvo } from '../mesa/ponte'

/**
 * O FIO ENTRE A MESA (janela principal) E A JANELA DO PRELÚDIO, P1 do estudo
 * de 15/11 (`tmp/preludio-integrado-2026-11-15/ESTUDO.md` §3).
 *
 * Uma janela, um papel: a mesa é a única que mexe no mapa, no desfazer e nos
 * jogadores. O Prelúdio PEDE, numa lista fechada; a mesa confere a forma de
 * tudo, aplica ou recusa com o motivo. O canal é um BroadcastChannel com o
 * nome da sessão (o segredo que só as duas janelas conhecem: a visão de
 * jogador, na mesma origem, não sabe o nome e não ouve), e cada mensagem
 * repete a sessão. Mensagem torta, de outra sessão ou de tipo desconhecido é
 * ignorada sem efeito nenhum.
 *
 * Do Prelúdio para a mesa: `ola` (abri ou recarreguei), `ping`, `ir-a-mesa`
 * (cena e pino, como os links do roteiro), `mudou` (gravei algo em preparo/),
 * `gravou` (resposta ao `salvar-agora`), `por-no-mapa` (P3: a seção que o
 * mestre vai cravar no mapa com um clique), `cancelar-por` e `ler-agora` (P4: o
 * "Ler agora" de um "!" da lista "Na mesa"), `ir-a-ficha` (o link de ficha de
 * um cartão do quadro: escolher o boneco dela no mapa aberto), `mostrar-imagem`
 * (uma imagem solta do quadro na tela dos jogadores) e `estou-em` (a cada mudança
 * de lugar, para o painel ao lado do mapa abrir onde a janela fechou).
 * Da mesa para o Prelúdio: `estado` (mapa, cena e pino selecionado), `pong`,
 * `abrir-verbete` (o "Abrir no Prelúdio" do mapa, com a seção do pino ligado),
 * `abrir-lugar` (o painel ao lado do mapa passou para a janela: abre onde ele estava),
 * `resposta` (ao `ir-a-mesa`), `mudou` (o Livro do mestre revelou),
 * `salvar-agora` (a janela principal vai fechar), `pondo` (o andamento do
 * "Pôr no mapa") e `na-mesa` (os pinos ligados do mapa aberto).
 *
 * O texto da seção nunca viaja pelo fio: a mesa o lê do disco, no próprio
 * verbete, e confere ali que a seção não é segredo antes de cravar o pino.
 */

export const VERSAO_DO_FIO = 1

/** O canal desta sessão. O nome é o segredo: só quem abriu a janela sabe. */
export function nomeDoCanal(sessao: string): string {
  return `labirinto-preludio:${sessao}`
}

/** Teto de um nome que a mesa mostra (mapa, cena, pino) e de um motivo. */
const NOME_MAX = 200
const MOTIVO_MAX = 500
/** Teto de um id do mapa (chave da pasta, cena, pino). */
const ID_DO_MAPA_MAX = 200

/** O que o Prelúdio gravou em preparo/: a outra janela relê só isso. */
export type MudancaNoPreparo =
  | { readonly o: 'revelado'; readonly campanhaId: string }
  | { readonly o: 'verbete'; readonly id: string }
  | { readonly o: 'tempo' }
  | { readonly o: 'ligacoes' }
  /** O lugar dos rostos na parede (`teia.json`). */
  | { readonly o: 'teia' }
  /** Um quadro. Quem o relê é a lista dos quadros, e não a loja do Prelúdio (`relerOQueMudou.ts`). */
  | { readonly o: 'quadro'; readonly id: string }
  /** O índice (preparo.json): campanhas e a sessão em jogo (P2). */
  | { readonly o: 'indice' }

export type AbaDoVerbete = 'roteiro' | 'quadro' | 'fluxo'

/** O que está em jogo na mesa agora (a faixa "Mesa" do Prelúdio). */
export interface EstadoDaMesa {
  /**
   * `null` = nenhum mapa aberto no editor. `chave` = a pasta do mapa em
   * `<appData>/maps`, a mesma dos links (`LigaCena.chave`); `null` = mapa novo,
   * ainda sem pasta (não dá para ligar a sessão a ele).
   */
  readonly mapa: { readonly nome: string; readonly chave: string | null } | null
  readonly cena: { readonly id: string; readonly nome: string } | null
  /** O pino selecionado no mapa, se um pino (e só ele) está selecionado. */
  readonly pino: { readonly id: string; readonly nome: string } | null
  /** A sala está aberta aos jogadores, de que campanha é o mapa (`null` = de nenhuma) e quem está nela. Ausente = mesa fechada. */
  readonly sala?: { readonly campanhaId: string | null; readonly jogadores: readonly JogadorNaMesa[] }
  /** O dia em que o mapa aberto está, para a faixa do tempo. Ausente = ele não tem agenda. */
  readonly hoje?: HojeDaMesa
}

export interface HojeDaMesa {
  /** O "Dia N" da agenda. */
  readonly dia: number
  readonly calendario: CalendarioDaCampanha | null
  /** A pasta de mapas dele: é por ela que o Prelúdio sabe de que campanha é este hoje. */
  readonly pastaId: string | null
}

/** A seção de um verbete que vai ao mapa ("Pôr no mapa", P3). */
export interface SecaoParaOMapa {
  readonly verbeteId: string
  readonly formaId: string
  readonly secaoId: string
}

/**
 * O VERBETE INTEIRO que vai ao mapa pelo tipo (E3, 16/11): o Personagem vira
 * token (ligado à ficha de NPC, se tem), o Item vira item do Acervo com pino
 * de item, o Lugar vira "!" com a imagem. Como na seção, o texto e a imagem
 * nunca viajam pelo fio: a mesa os lê do verbete no disco.
 */
export interface VerbeteParaOMapa {
  readonly verbeteId: string
  readonly formaId: string
}

/**
 * "MOSTRAR ESTA IMAGEM": só o endereço do conteúdo na pasta do Prelúdio, o corte e para quem. O nome do arquivo nem está aqui
 * para ir junto, e os bytes a mesa lê do disco.
 */
export interface ImagemAMostrar {
  readonly midia: string
  readonly recorte?: RecorteDaImagem
  readonly para: ParaQuemVaiAImagem
}

export type ComoVaiAoMapa = 'token' | 'item' | 'lugar'

/** Como a seção entra no mapa: "!" (cenário, para ler) ou "?" (fala ou pista). P4/P5 dão papel próprio a cada um. */
export type TipoParaOMapa = 'exclamacao' | 'interrogacao'

/** Como cada tipo de verbete vai inteiro ao mapa; os outros tipos, só pelas seções. */
export const COMO_DO_TIPO: Partial<Record<TipoDeVerbete, ComoVaiAoMapa>> = { personagem: 'token', item: 'item', lugar: 'lugar' }

/**
 * O MAPA QUE NASCE DE UMA MOLDURA (P6). A chave vem de quem pede: o pedido
 * repetido (a mesa demorou e o mestre clicou de novo) acha o mapa já feito, e
 * não faz outro. O que vai ser posto nele NÃO vai aqui: fica no Prelúdio.
 */
export interface PedidoDeMapa {
  readonly chave: string
  readonly nome: string
  /** A pasta de mapas onde ele nasce: uma que existe, uma nova com este nome, ou nenhuma. */
  readonly pasta: { readonly id: string } | { readonly nova: string } | null
  /** A imagem da moldura que vira o fundo (`midia/…`). */
  readonly fundo: string | null
}

/** O andamento de um "Pôr no mapa": a mesa espera o clique, pôs, desistiu ou recusou. */
export type AndamentoDoPor = 'esperando' | 'posto' | 'cancelado' | 'recusado'

/** Uma coisa do mapa ligada a uma seção do Prelúdio (a lista "Na mesa"). Por ora, só pinos. */
export interface ItemNaMesa {
  readonly pinoId: string
  /** O nome do pino como o mestre o lê no mapa. */
  readonly nome: string
  /** O tipo do pino; `'outro'` = viagem, alavanca ou minigame que ficou ligado depois de trocar de tipo. */
  readonly kind: TipoParaOMapa | 'outro'
  /** O endereço do pino, como os links do roteiro (`LigaCena`). */
  readonly chave: string
  readonly sceneId: string
  /** O nome da cena; `''` = mapa sem cenas. */
  readonly cena: string
  readonly verbeteId: string
  readonly formaId: string
  readonly secaoId: string
}

export type PedidoDoPreludio =
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'ola' }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'por-no-mapa'; readonly pedido: number; readonly fonte: SecaoParaOMapa; readonly kind: TipoParaOMapa }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'cancelar-por'; readonly pedido: number }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'ping'; readonly n: number }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'ir-a-mesa'; readonly pedido: number; readonly alvo: LigaCena; /** A resposta do mestre ao `precisa-decidir`; ausente = ainda não perguntou. */ readonly naoSalvo?: RespostaDoNaoSalvo }
  /** Escolhe no mapa aberto o boneco desta ficha e abre a ficha; a mesa responde com `resposta`. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'ir-a-ficha'; readonly pedido: number; readonly ficha: LigaFicha; readonly nome: string }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'mudou'; readonly mudanca: MudancaNoPreparo }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'gravou'; readonly pedido: number; readonly motivo: string | null }
  /** P4: "Ler agora" de um "!" da lista "Na mesa", para todos da cena do pino. A mesa confere o pino e responde com `resposta`. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'ler-agora'; readonly pedido: number; readonly alvo: LigaCena }
  /** E3: o verbete inteiro vai ao mapa pelo tipo (`como`); no token, a ficha de NPC ligada (`null` = token sem ficha). Responde com `pondo`, como a seção. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'por-verbete'; readonly pedido: number; readonly fonte: VerbeteParaOMapa; readonly como: ComoVaiAoMapa; readonly ficha: LigaFicha | null }
  /** E3 "Virar NPC": a ficha nova (ou a mesma, pelo id) entra na pasta pela mesa, que é quem tem a cópia aberta. Responde com `resposta`. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'gravar-ficha'; readonly pedido: number; readonly pastaId: string; readonly personagem: Personagem }
  /** P6 "Fazer um mapa daqui": a mesa cria e salva o mapa, sem abrir nada. Responde com `resposta`. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'fazer-mapa'; readonly pedido: number; readonly mapa: PedidoDeMapa }
  /** "Usar também no boneco": o retrato da forma nos bonecos daquele verbete que estão na cena. `conferir` = só pergunta se há algum. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'retrato-no-boneco'; readonly pedido: number; readonly fonte: VerbeteParaOMapa; readonly conferir: boolean }
  /** "Mostrar esta imagem": a mesa a põe no chat e a abre na tela dos jogadores. Responde com `resposta`. */
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'mostrar-imagem'; readonly pedido: number; readonly imagem: ImagemAMostrar }
  | { readonly de: 'preludio'; readonly v: number; readonly sessao: string; readonly tipo: 'estou-em'; readonly onde: OndeEsta }

export type RecadoDaMesa =
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'estado'; readonly estado: EstadoDaMesa }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'pong'; readonly n: number }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'abrir-verbete'; readonly verbeteId: string; readonly aba: AbaDoVerbete | null; readonly secaoId: string | null }
  /** A citação de um quadro, clicada no Roteiro do Livro (`formaId` = o ponto; `null` = o quadro inteiro). */
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'abrir-quadro'; readonly quadroId: string; readonly formaId: string | null }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'abrir-lugar'; readonly onde: OndeEsta }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'pondo'; readonly pedido: number; readonly andamento: AndamentoDoPor; readonly motivo: string | null }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'na-mesa'; readonly itens: readonly ItemNaMesa[] }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'resposta'; readonly pedido: number; readonly ok: boolean; readonly motivo: string | null }
  /** O `ir-a-mesa` trocaria um mapa com trabalho não salvo: nada mudou, e o Prelúdio pergunta ao mestre, na janela em que ele está. */
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'precisa-decidir'; readonly pedido: number; readonly mapa: string }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'mudou'; readonly mudanca: MudancaNoPreparo }
  | { readonly de: 'mesa'; readonly v: number; readonly sessao: string; readonly tipo: 'salvar-agora'; readonly pedido: number }

// Distributiva: tira os campos do envelope de cada membro da união.
type SemEnvelope<M> = M extends unknown ? Omit<M, 'de' | 'v' | 'sessao'> : never
export type CorpoDoPedido = SemEnvelope<PedidoDoPreludio>
export type CorpoDoRecado = SemEnvelope<RecadoDaMesa>

export function pedidoDoPreludio(sessao: string, corpo: CorpoDoPedido): PedidoDoPreludio {
  return { ...corpo, de: 'preludio', v: VERSAO_DO_FIO, sessao } as PedidoDoPreludio
}

export function recadoDaMesa(sessao: string, corpo: CorpoDoRecado): RecadoDaMesa {
  return { ...corpo, de: 'mesa', v: VERSAO_DO_FIO, sessao } as RecadoDaMesa
}

// ─── Conferência ─────────────────────────────────────────────────────────────

function temControle(texto: string): boolean {
  for (const letra of texto) {
    const codigo = letra.codePointAt(0) ?? 0
    if (codigo < 0x20 || codigo === 0x7f) return true
  }
  return false
}

/** Texto de mostrar: até `max` caracteres, sem caractere de controle. */
function nomeValido(valor: unknown, max: number): valor is string {
  return typeof valor === 'string' && valor.length <= max && !temControle(valor)
}

/** Id do mapa: não vazio (a cena pode ser '' no link antigo, ver `idDaCena`). */
function idDoMapaValido(valor: unknown): valor is string {
  return nomeValido(valor, ID_DO_MAPA_MAX) && valor !== ''
}

function numeroValido(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0
}

/** `null` = sem motivo; `undefined` = motivo torto (a mensagem inteira é ignorada). */
function lerMotivo(valor: unknown): string | null | undefined {
  if (valor === null) return null
  return nomeValido(valor, MOTIVO_MAX) ? valor : undefined
}

/** O envelope: lado certo, versão certa, sessão desta janela. */
function envelopeValido(dado: unknown, de: 'preludio' | 'mesa', sessao: string): dado is Record<string, unknown> {
  return ehRegistro(dado) && dado.de === de && dado.v === VERSAO_DO_FIO && typeof dado.sessao === 'string' && SESSAO_DA_JANELA_VALIDA.test(dado.sessao) && dado.sessao === sessao
}

function lerMudanca(valor: unknown): MudancaNoPreparo | null {
  if (!ehRegistro(valor)) return null
  if (valor.o === 'revelado') return idDoPreparoValido(valor.campanhaId) ? { o: 'revelado', campanhaId: valor.campanhaId } : null
  if (valor.o === 'verbete') return idDoPreparoValido(valor.id) ? { o: 'verbete', id: valor.id } : null
  if (valor.o === 'quadro') return idDoPreparoValido(valor.id) ? { o: 'quadro', id: valor.id } : null
  if (valor.o === 'tempo') return { o: 'tempo' }
  if (valor.o === 'ligacoes') return { o: 'ligacoes' }
  if (valor.o === 'teia') return { o: 'teia' }
  if (valor.o === 'indice') return { o: 'indice' }
  return null
}

/** O alvo de um link do roteiro: a mesa ainda confere se o mapa, a cena e o pino existem. */
export function lerAlvoNaMesa(valor: unknown): LigaCena | null {
  if (!ehRegistro(valor)) return null
  const { chave, sceneId, pinoId } = valor
  // `sceneId` vazio = o link de quando o mapa não tinha cenas (`irNaCena`).
  if (!idDoMapaValido(chave) || !nomeValido(sceneId, ID_DO_MAPA_MAX)) return null
  if (pinoId === undefined) return { chave, sceneId }
  return idDoMapaValido(pinoId) ? { chave, sceneId, pinoId } : null
}

const CHAVE_DE_MAPA_NOVO = /^map_[0-9a-f-]{36}$/

/** Teto da lista "Na mesa" (um mapa com mais pinos ligados que isso manda os primeiros). */
export const NA_MESA_MAX = 500

/** Id de forma ou de seção dentro do verbete: não vazio, no teto, sem controle. */
function idDentroDoVerbete(valor: unknown): valor is string {
  return idDoMapaValido(valor)
}

function lerTipoParaOMapa(valor: unknown): TipoParaOMapa | null {
  return valor === 'exclamacao' || valor === 'interrogacao' ? valor : null
}

/** A seção que o Prelúdio quer no mapa. A mesa ainda confere no verbete se ela existe e não é segredo. */
export function lerSecaoParaOMapa(valor: unknown): SecaoParaOMapa | null {
  if (!ehRegistro(valor)) return null
  const { verbeteId, formaId, secaoId } = valor
  return idDoPreparoValido(verbeteId) && idDentroDoVerbete(formaId) && idDentroDoVerbete(secaoId) ? { verbeteId, formaId, secaoId } : null
}

/** O verbete que o Prelúdio quer no mapa. A mesa ainda confere no disco se ele existe e de que tipo é. */
export function lerVerbeteParaOMapa(valor: unknown): VerbeteParaOMapa | null {
  if (!ehRegistro(valor)) return null
  const { verbeteId, formaId } = valor
  return idDoPreparoValido(verbeteId) && idDentroDoVerbete(formaId) ? { verbeteId, formaId } : null
}

function lerComoVaiAoMapa(valor: unknown): ComoVaiAoMapa | null {
  return valor === 'token' || valor === 'item' || valor === 'lugar' ? valor : null
}

/** A ficha ligada ao verbete: `null` = sem ficha; `undefined` = torta (a mensagem inteira é ignorada). */
function lerLigaFicha(valor: unknown): LigaFicha | null | undefined {
  if (valor === null) return null
  if (!ehRegistro(valor)) return undefined
  const { pastaId, personagemId } = valor
  return idDePastaValido(pastaId) && idDoMapaValido(personagemId) ? { pastaId, personagemId } : undefined
}

/** O mapa que o Prelúdio pede. A chave é a que o próprio app dá aos mapas: nenhuma outra vira nome de pasta no disco. */
export function lerPedidoDeMapa(valor: unknown): PedidoDeMapa | null {
  if (!ehRegistro(valor)) return null
  const { chave, nome, pasta, fundo } = valor
  if (typeof chave !== 'string' || !CHAVE_DE_MAPA_NOVO.test(chave) || !nomeValido(nome, NOME_MAX)) return null
  const midia = midiaDoPacote(fundo)
  if (fundo !== null && midia === null) return null
  if (pasta === null) return { chave, nome, pasta, fundo: midia }
  if (!ehRegistro(pasta)) return null
  if (idDePastaValido(pasta.id)) return { chave, nome, pasta: { id: pasta.id }, fundo: midia }
  return nomeValido(pasta.nova, NOME_MAX) ? { chave, nome, pasta: { nova: pasta.nova }, fundo: midia } : null
}

function lerParaQuem(valor: unknown): ParaQuemVaiAImagem | null {
  if (valor === 'todos') return valor
  return ehRegistro(valor) && idDoMapaValido(valor.so) ? { so: valor.so } : null
}

/** O corte torto recusa o pedido: sem ele iria a imagem inteira, com o que o mestre cortou. */
export function lerImagemAMostrar(valor: unknown): ImagemAMostrar | null {
  if (!ehRegistro(valor)) return null
  const midia = midiaDoPacote(valor.midia)
  const para = lerParaQuem(valor.para)
  if (midia === null || para === null) return null
  if (valor.recorte === undefined) return { midia, para }
  const recorte = lerRecorteDaImagem(valor.recorte)
  return recorte === null ? null : { midia, recorte, para }
}

function lerItemNaMesa(valor: unknown): ItemNaMesa | null {
  if (!ehRegistro(valor)) return null
  const { pinoId, nome, kind, chave, sceneId, cena } = valor
  const fonte = lerSecaoParaOMapa(valor)
  const tipo = kind === 'outro' ? 'outro' : lerTipoParaOMapa(kind)
  if (fonte === null || tipo === null || !idDoMapaValido(pinoId) || !nomeValido(nome, NOME_MAX) || !idDoMapaValido(chave)) return null
  if (!nomeValido(sceneId, ID_DO_MAPA_MAX) || !nomeValido(cena, NOME_MAX)) return null
  return { pinoId, nome, kind: tipo, chave, sceneId, cena, ...fonte }
}

function lerItensNaMesa(valor: unknown): ItemNaMesa[] | null {
  if (!Array.isArray(valor) || valor.length > NA_MESA_MAX) return null
  const itens: ItemNaMesa[] = []
  for (const bruto of valor) {
    const item = lerItemNaMesa(bruto)
    // Um item torto derruba a lista inteira: lista pela metade diria "não está no mapa" do que está.
    if (item === null) return null
    itens.push(item)
  }
  return itens
}

function lerAndamento(valor: unknown): AndamentoDoPor | null {
  return valor === 'esperando' || valor === 'posto' || valor === 'cancelado' || valor === 'recusado' ? valor : null
}

/** A mesa lê o que veio do Prelúdio. `null` = ignorar. */
export function lerPedidoDoPreludio(dado: unknown, sessao: string): PedidoDoPreludio | null {
  if (!envelopeValido(dado, 'preludio', sessao)) return null
  const envelope = { de: 'preludio', v: VERSAO_DO_FIO, sessao } as const
  switch (dado.tipo) {
    case 'ola':
      return { ...envelope, tipo: 'ola' }
    case 'por-no-mapa': {
      const fonte = lerSecaoParaOMapa(dado.fonte)
      const kind = lerTipoParaOMapa(dado.kind)
      return fonte === null || kind === null || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'por-no-mapa', pedido: dado.pedido, fonte, kind }
    }
    case 'cancelar-por':
      return numeroValido(dado.pedido) ? { ...envelope, tipo: 'cancelar-por', pedido: dado.pedido } : null
    case 'ping':
      return numeroValido(dado.n) ? { ...envelope, tipo: 'ping', n: dado.n } : null
    case 'ir-a-mesa': {
      const alvo = lerAlvoNaMesa(dado.alvo)
      const { naoSalvo } = dado
      if (alvo === null || !numeroValido(dado.pedido) || (naoSalvo !== undefined && naoSalvo !== 'salvar' && naoSalvo !== 'descartar')) return null
      return { ...envelope, tipo: 'ir-a-mesa', pedido: dado.pedido, alvo, ...(naoSalvo === undefined ? {} : { naoSalvo }) }
    }
    case 'ir-a-ficha': {
      const ficha = lerLigaFicha(dado.ficha)
      return ficha == null || !numeroValido(dado.pedido) || !nomeValido(dado.nome, NOME_MAX) ? null : { ...envelope, tipo: 'ir-a-ficha', pedido: dado.pedido, ficha, nome: dado.nome }
    }
    case 'mudou': {
      const mudanca = lerMudanca(dado.mudanca)
      return mudanca === null ? null : { ...envelope, tipo: 'mudou', mudanca }
    }
    case 'gravou': {
      const motivo = lerMotivo(dado.motivo)
      return motivo === undefined || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'gravou', pedido: dado.pedido, motivo }
    }
    case 'ler-agora': {
      // Só o endereço do pino: o texto nunca vem pelo fio (a mesa lê o do próprio pino).
      const alvo = lerAlvoNaMesa(dado.alvo)
      return alvo === null || alvo.pinoId === undefined || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'ler-agora', pedido: dado.pedido, alvo }
    }
    case 'por-verbete': {
      const fonte = lerVerbeteParaOMapa(dado.fonte)
      const como = lerComoVaiAoMapa(dado.como)
      const ficha = lerLigaFicha(dado.ficha)
      if (fonte === null || como === null || ficha === undefined || !numeroValido(dado.pedido)) return null
      // Ficha só no token: num item ou num lugar ela não teria o que fazer.
      return { ...envelope, tipo: 'por-verbete', pedido: dado.pedido, fonte, como, ficha: como === 'token' ? ficha : null }
    }
    case 'gravar-ficha': {
      // A ficha passa pela MESMA leitura do disco (`personagemDoArquivo`): o que não é ficha não entra na pasta.
      const personagem = personagemDoArquivo(dado.personagem)
      return personagem === null || !idDePastaValido(dado.pastaId) || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'gravar-ficha', pedido: dado.pedido, pastaId: dado.pastaId, personagem }
    }
    case 'fazer-mapa': {
      const mapa = lerPedidoDeMapa(dado.mapa)
      return mapa === null || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'fazer-mapa', pedido: dado.pedido, mapa }
    }
    case 'retrato-no-boneco': {
      // Só o endereço da forma: a imagem a mesa lê do disco.
      const fonte = lerVerbeteParaOMapa(dado.fonte)
      return fonte === null || typeof dado.conferir !== 'boolean' || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'retrato-no-boneco', pedido: dado.pedido, fonte, conferir: dado.conferir }
    }
    case 'mostrar-imagem': {
      const imagem = lerImagemAMostrar(dado.imagem)
      return imagem === null || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'mostrar-imagem', pedido: dado.pedido, imagem }
    }
    case 'estou-em': {
      const onde = lerOndeEsta(dado.onde)
      return onde === null ? null : { ...envelope, tipo: 'estou-em', onde }
    }
    default:
      return null
  }
}

/** Um hoje torto cai sozinho: a faixa fica sem ele, e o resto do estado vale. */
function lerHoje(valor: unknown): HojeDaMesa | null {
  if (!ehRegistro(valor)) return null
  const { dia, pastaId } = valor
  if (typeof dia !== 'number' || !Number.isInteger(dia) || dia < 1 || dia > DIA_MAXIMO) return null
  if (pastaId !== null && !idDePastaValido(pastaId)) return null
  const calendario = valor.calendario === null ? null : lerCalendario(valor.calendario)
  return calendario === undefined ? null : { dia, calendario, pastaId }
}

/** Teto da lista de quem está na mesa: bem acima de uma mesa real. */
export const JOGADORES_NO_FIO_MAX = 64

/** Uma lista torta vira vazia: o "para quem" fica só com "todos", e o resto do estado vale. */
function lerJogadores(valor: unknown): readonly JogadorNaMesa[] {
  if (!Array.isArray(valor) || valor.length > JOGADORES_NO_FIO_MAX) return []
  const jogadores: JogadorNaMesa[] = []
  for (const um of valor) {
    if (!ehRegistro(um) || !idDoMapaValido(um.id) || !nomeValido(um.nome, NOME_MAX) || typeof um.agora !== 'boolean') return []
    jogadores.push({ id: um.id, nome: um.nome, agora: um.agora })
  }
  return jogadores
}

function lerEstado(valor: unknown): EstadoDaMesa | null {
  if (!ehRegistro(valor)) return null
  const { mapa, cena, pino, sala } = valor
  let mapaLido: EstadoDaMesa['mapa'] = null
  if (mapa !== null) {
    if (!ehRegistro(mapa) || !nomeValido(mapa.nome, NOME_MAX)) return null
    if (mapa.chave !== null && !idDoMapaValido(mapa.chave)) return null
    mapaLido = { nome: mapa.nome, chave: mapa.chave }
  }
  let cenaLida: EstadoDaMesa['cena'] = null
  if (cena !== null) {
    if (!ehRegistro(cena) || !idDoMapaValido(cena.id) || !nomeValido(cena.nome, NOME_MAX)) return null
    cenaLida = { id: cena.id, nome: cena.nome }
  }
  let pinoLido: EstadoDaMesa['pino'] = null
  if (pino !== null) {
    if (!ehRegistro(pino) || !idDoMapaValido(pino.id) || !nomeValido(pino.nome, NOME_MAX)) return null
    pinoLido = { id: pino.id, nome: pino.nome }
  }
  const hoje = lerHoje(valor.hoje)
  const estado: EstadoDaMesa = { mapa: mapaLido, cena: cenaLida, pino: pinoLido, ...(hoje === null ? {} : { hoje }) }
  if (sala === undefined) return estado
  if (!ehRegistro(sala) || (sala.campanhaId !== null && !idDoMapaValido(sala.campanhaId))) return null
  return { ...estado, sala: { campanhaId: sala.campanhaId, jogadores: lerJogadores(sala.jogadores) } }
}

/** O Prelúdio lê o que veio da mesa. `null` = ignorar. */
export function lerRecadoDaMesa(dado: unknown, sessao: string): RecadoDaMesa | null {
  if (!envelopeValido(dado, 'mesa', sessao)) return null
  const envelope = { de: 'mesa', v: VERSAO_DO_FIO, sessao } as const
  switch (dado.tipo) {
    case 'estado': {
      const estado = lerEstado(dado.estado)
      return estado === null ? null : { ...envelope, tipo: 'estado', estado }
    }
    case 'pong':
      return numeroValido(dado.n) ? { ...envelope, tipo: 'pong', n: dado.n } : null
    case 'abrir-verbete': {
      if (!idDoPreparoValido(dado.verbeteId)) return null
      const aba = dado.aba === 'roteiro' || dado.aba === 'quadro' || dado.aba === 'fluxo' ? dado.aba : dado.aba === null ? null : undefined
      const secaoId = dado.secaoId === null ? null : idDentroDoVerbete(dado.secaoId) ? dado.secaoId : undefined
      return aba === undefined || secaoId === undefined ? null : { ...envelope, tipo: 'abrir-verbete', verbeteId: dado.verbeteId, aba, secaoId }
    }
    case 'abrir-quadro': {
      const formaId = dado.formaId === null ? null : idDentroDoVerbete(dado.formaId) ? dado.formaId : undefined
      return formaId === undefined || !idDoPreparoValido(dado.quadroId) ? null : { ...envelope, tipo: 'abrir-quadro', quadroId: dado.quadroId, formaId }
    }
    case 'abrir-lugar': {
      const onde = lerOndeEsta(dado.onde)
      return onde === null ? null : { ...envelope, tipo: 'abrir-lugar', onde }
    }
    case 'pondo': {
      const andamento = lerAndamento(dado.andamento)
      const motivo = lerMotivo(dado.motivo)
      return andamento === null || motivo === undefined || !numeroValido(dado.pedido) ? null : { ...envelope, tipo: 'pondo', pedido: dado.pedido, andamento, motivo }
    }
    case 'na-mesa': {
      const itens = lerItensNaMesa(dado.itens)
      return itens === null ? null : { ...envelope, tipo: 'na-mesa', itens }
    }
    case 'resposta': {
      const motivo = lerMotivo(dado.motivo)
      if (motivo === undefined || !numeroValido(dado.pedido) || typeof dado.ok !== 'boolean') return null
      return { ...envelope, tipo: 'resposta', pedido: dado.pedido, ok: dado.ok, motivo }
    }
    case 'precisa-decidir':
      return numeroValido(dado.pedido) && nomeValido(dado.mapa, NOME_MAX) ? { ...envelope, tipo: 'precisa-decidir', pedido: dado.pedido, mapa: dado.mapa } : null
    case 'mudou': {
      const mudanca = lerMudanca(dado.mudanca)
      return mudanca === null ? null : { ...envelope, tipo: 'mudou', mudanca }
    }
    case 'salvar-agora':
      return numeroValido(dado.pedido) ? { ...envelope, tipo: 'salvar-agora', pedido: dado.pedido } : null
    default:
      return null
  }
}

function limparParaOFio(texto: string, max: number): string {
  let limpo = ''
  for (const letra of texto) {
    const codigo = letra.codePointAt(0) ?? 0
    limpo += codigo < 0x20 || codigo === 0x7f ? ' ' : letra
  }
  return limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo
}

/** Nome de mostrar no teto do fio (quem manda corta; quem recebe recusa o que passar). */
export function nomeParaOFio(nome: string): string {
  return limparParaOFio(nome, NOME_MAX)
}

/** O id do mapa (chave, cena, pino) que cabe no fio; o que não cabe não vai (`null`). */
export function idDoMapaParaOFio(id: string | null | undefined): string | null {
  return idDoMapaValido(id) ? id : null
}

/** Motivo no teto do fio. */
export function motivoParaOFio(motivo: string): string {
  return limparParaOFio(motivo, MOTIVO_MAX)
}
