/** As partes do estado do jogador que têm forma própria (andares, ficha, livro, batalha, cutscene, documento, puzzle, objeto) e os prazos delas. Saiu do `playerConnection.ts`, que reexporta tudo. */
import type { MapData, RegionPoint } from '../../types/map'
import type { Exploration } from '../../lib/exploration'
import type { Ajuste } from '../../lib/ajusteDaFicha'
import type { CapituloDoLivro, CatalogosDoSistema } from '../../lib/sistemaDeRpg'
import type { DesfechoDoObjetoNoFio, DificuldadeDoObjeto, JogoDoObjetoNoFio, ObjetoMotivoDaRecusa, TrancaDoObjetoNoFio } from '../../net/protocoloDoObjeto'
import type {
  CastigoDoPuzzleNoFio,
  DesfechoDoPuzzleNoFio,
  ErroDoPuzzleNoFio,
  PuzzleFechadoMotivo,
  PuzzleMotivoDaRecusa,
} from '../../net/protocoloDoPuzzle'
import type { VistaDoPuzzle } from '../../puzzles/tipos'
import type { GuardadoDoDocumento } from '../../net/protocoloDoDocumento'
import type { DocumentoNoFio } from '../../documentos/tipos'

/**
 * `closed`: o mestre avisou que encerrou a sala (`room.closed`) — fim de sessão, não falha de rede.
 * `replaced`: a mesma pessoa entrou por outra aba ou aparelho (`session.replaced`) — esta aba para.
 */
export type PlayerStatus = 'connecting' | 'waiting' | 'playing' | 'kicked' | 'closed' | 'error' | 'replaced'

/** MAPA POR ANDARES: um andar onde o jogador não está agora, como ele o lembra (já decodificado). */
export interface PlayerFloorMemory {
  rotulo: string
  map: MapData
  explored: Exploration
  concealed: RegionPoint[][]
}

/** MAPA POR ANDARES: o rótulo do andar onde ele está e os outros andares conhecidos. */
export interface PlayerFloors {
  atual: string
  outros: PlayerFloorMemory[]
}

/**
 * FICHA DE PERSONAGEM: o último envio ("Criar minha ficha" ou "Salvar") e o
 * que o host respondeu. Um "Salvar" pode ser várias mensagens (as partes e
 * uma por imagem): ele só termina quando todas têm resposta.
 */
export interface EnvioDePersonagem {
  /** Muda a cada envio: a tela sabe que a resposta é do envio dela. */
  id: number
  tipo: 'criar' | 'salvar'
  /** O personagem salvo; no criar, `null` até o host dizer qual nasceu. */
  personagemId: string | null
  /** Pedidos ainda sem resposta. Vazio = terminou. */
  pendentes: string[]
  /** Algum pedido foi recusado, a conexão caiu antes da resposta, ou o host não respondeu no prazo. */
  falhou: boolean
}

/** FICHA DE PERSONAGEM: o "Salvar" do jogador, antes de sair. `nada`: a ficha não mudou, nada saiu. */
export type SalvarPersonagem = { ok: true; nada: boolean } | { ok: false; erro: string }

/** Sem resposta do host neste prazo, o envio da ficha é dado como perdido (a mensagem pode ter morrido no caminho). */
export const ENVIO_DE_PERSONAGEM_PRAZO_MS = 15_000

/** Um ajuste rápido ainda sem confirmação da mesa, com o personagem dele. */
export interface AjustePendente extends Ajuste {
  personagemId: string
}

/** Ajuste rápido: sem clique novo por este tempo, os ajustes juntados vão à mesa num pedido só. */
export const AJUSTE_JUNTAR_MS = 400
/**
 * E nunca dois envios a menos disto: no máximo ~17 pedidos em 10 s, abaixo
 * do teto da mesa (`PERSONAGEM_PEDIDOS_POR_JANELA`, 20 por 10 s), mesmo com
 * clique espaçado de meio em meio segundo.
 */
export const AJUSTE_INTERVALO_MS = 600

/**
 * LIVRO DE REGRAS na tela do jogador, depois que ele pediu: chegando (as
 * partes ainda vêm), pronto, ou falhou (recusa, parte torta, conexão caiu,
 * prazo) — a tela oferece tentar de novo.
 */
export type LivroDoJogador =
  | { estado: 'chegando' }
  | { estado: 'pronto'; sistemaId: string; livro: CapituloDoLivro[]; catalogos: CatalogosDoSistema | undefined }
  | { estado: 'falhou' }

/** Sem o livro inteiro neste prazo, o pedido falha (3 partes num LAN chegam em milissegundos; o túnel é mais lento). */
export const LIVRO_PRAZO_MS = 20_000

/**
 * BATALHA F1: o "Passar a vez" (ou o Desfazer) no ar segura o mesmo pedido de
 * novo até a resposta ou este prazo. O host responde na hora; sem resposta, o
 * pedido morreu no caminho e o clique seguinte tem de sair.
 */
export const PEDIDO_DE_BATALHA_PRAZO_MS = 8_000

/** Conserto das fichas F1 (bug 1): o aviso do pedido da batalha que passou do prazo sem resposta. */
export const SEM_RESPOSTA_DA_MESA = 'A mesa não respondeu. Tente de novo.'

/** Conserto das fichas F1 (bug 1): o aviso da recusa ("A mesa não aceitou: a vez já passou."). Sem motivo, o genérico. */
export function textoDaRecusaDaBatalha(motivo: string | undefined): string {
  const limpo = motivo?.trim().replace(/[.!]+$/, '') ?? ''
  if (limpo === '') return 'A mesa não aceitou o pedido.'
  return `A mesa não aceitou: ${limpo.charAt(0).toLocaleLowerCase('pt-BR')}${limpo.slice(1)}.`
}
/** BATALHA DBT: a chave dos pedidos DBT no mapa de pedidos no ar (o recorte DBT que some leva só os dele). */
export const PREFIXO_DO_PEDIDO_DBT = 'dbt|'

/**
 * CUTSCENE EM VÍDEO (14/11/2026): o vídeo do mestre nesta tela. Baixa inteiro
 * (`pct`), avisa "pronta" e só toca com `largouEm` (a ordem do mestre chegou
 * com o vídeo já aqui, ou o vídeo chegou com a mesa já largada).
 */
export interface CutsceneVideoNoJogador {
  exibicao: number
  /** `<sha256>.<mp4|webm>`, servido em `/media/<id>`. */
  video: string
  titulo: string
  /** A mesa já largou: toca assim que o vídeo chegar, do início. */
  jaLargou: boolean
  pct: number
  /** O vídeo inteiro, num `blob:` desta página. */
  url?: string
  falhou?: boolean
  /** `performance.now()` de quando começou a tocar aqui. */
  largouEm?: number
}

/** O aviso "Chegue mais perto para abrir" (e as outras recusas do objeto) some sozinho. */
export const OBJETO_RECUSA_AVISO_MS = 4000

/** O aviso "Você está longe demais" (e as outras recusas de entrar no puzzle) some sozinho. */
export const PUZZLE_RECUSA_AVISO_MS = 4000

/** O aviso "Encoste a ficha no papel" (e as outras recusas de ler) some sozinho. */
export const DOCUMENTO_RECUSA_AVISO_MS = 4000

/**
 * DOCUMENTOS: o documento aberto na leitura, do `documento.conteudo` ao
 * "Fechar". O texto veio montado pelo host para ELE (os trechos protegidos
 * já resolvidos pelos itens da ficha dele); a tela só desenha.
 */
export interface DocumentoAberto {
  /** Sobe a cada leitura: a mesma leitura de novo (reler) abre a tela de novo. */
  id: number
  documento: DocumentoNoFio
  guardado: GuardadoDoDocumento
  /** Veio do papel no chão (o toque que ele fez); ausente = da lista "Documentos". */
  noMapaId?: string
  /** O Lobby não aceitou a ficha dela: não ficou guardado, e o papel continua no lugar. */
  fichaRecusada?: true
}

/**
 * PUZZLES: o puzzle aberto nesta tela, da primeira `puzzle.vista` ao "Sair".
 * Tudo vem do host: a tela só desenha a vista e pede (`acaoNoPuzzle`).
 */
export interface PuzzleDoJogador {
  desafioId: string
  /** O puzzle como ele vê agora (o recorte do host, por lista branca), com a mochila dele. */
  vista: VistaDoPuzzle
  /** A última recusa de uma ação; o `id` muda a cada uma (a tela anima de novo). `null` = nenhuma. */
  recusa: { id: number; motivo: PuzzleMotivoDaRecusa } | null
  /** O último erro dele e o castigo, que só chega agora; o `id` muda a cada um. `null` = nenhum. */
  castigo: { id: number; erro: ErroDoPuzzleNoFio; castigo: CastigoDoPuzzleNoFio } | null
  /** O desfecho, com o que ELE ganhou; `null` até alguém resolver com ele dentro. */
  resolvido: DesfechoDoPuzzleNoFio | null
  /** O mestre mudou ou tirou o puzzle: a tela avisa e sai (`sairDoPuzzle`). `null` = aberto. */
  fechado: PuzzleFechadoMotivo | null
}

/** BAÚ, COFRE, CAIXA E BARRIL: o minigame do objeto nesta tela, do `objeto.jogo` ao desfecho. */
export interface ObjetoDoJogador {
  sessao: string
  propId: string
  jogo: JogoDoObjetoNoFio
  nome: string
  semente: number
  dificuldade: DificuldadeDoObjeto
  /** Ela abriu a fechadura: a tela espera o desfecho. O `objeto.venceu` já saiu ou, com a rede caída, sai no `welcome` da volta. */
  venceuEnviado: boolean
  /** O que havia dentro e a armadilha; `null` até o host mandar. */
  desfecho: DesfechoDoObjetoNoFio | null
  /** O host recusou a vitória (alguém abriu antes); `null` = não. */
  recusa: ObjetoMotivoDaRecusa | null
  /** O que o mestre disse da recusa, no lugar da frase do motivo (o Lobby não aceitou a ficha). */
  recusaTexto?: string
  /** COM SENHA (23/12/2026): a tela que pede a senha vem no lugar do minigame. Ausente = sem senha. */
  trancado?: TrancaDoObjetoNoFio
  /** O que o mestre disse da última tentativa ("Senha errada. Restam 2 tentativas."); o `id` muda a cada uma. */
  senhaRecusada?: { id: number; texto: string }
}
