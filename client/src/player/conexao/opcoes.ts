/** O que se injeta na conexão do jogador (socket, storage, opções) e o `join` da tela da mesa. Saiu do `playerConnection.ts`, que reexporta tudo. */
import type { JoinMessage } from '../../net/protocol'

/** Subconjunto do WebSocket do browser que este cliente usa. */
export interface SocketLike {
  readonly readyState: number
  send(data: string): void
  close(): void
  onopen: ((event: Event) => void) | null
  onmessage: ((event: MessageEvent) => void) | null
  onclose: ((event: CloseEvent) => void) | null
  onerror: ((event: Event) => void) | null
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface PlayerConnectionOptions {
  url: string
  code: string
  name: string
  createSocket: (url: string) => SocketLike
  storage: StorageLike | null
  /**
   * `table` = TELA DA MESA (TV, projetor): entra com `role: 'table'`, sem
   * resume, e só olha — o cliente nunca manda nada além do `join` e do `ping`.
   * Ausente = jogador, como sempre.
   */
  role?: 'table'
  /** TELA DA MESA: a chave do link da TV (`?chave=`), que vai no `join` junto com o código. */
  tableKey?: string
  /**
   * A aba está em segundo plano agora? (No navegador, `document.visibilityState
   * === 'hidden'`.) Ausente = sempre à vista.
   */
  isHidden?: () => boolean
  /**
   * PACOTE COMPRIMIDO: este navegador abre gzip (`sabeAbrirGzip()`)? Com
   * `true`, o `join` declara `accept: ['gzip']` e o mestre manda o mapa grande
   * comprimido. Ausente = texto, como sempre.
   */
  aceitaGzip?: boolean
  /**
   * CONTAS DOS JOGADORES: entrar com a conta. `{ pin, rotulo }` = a primeira vez
   * neste aparelho (o nome da conta vai em `name`; `rotulo` é como o mestre lê
   * o aparelho); `'aparelho'` = o aparelho já lembrado (`CONTA_STORAGE_KEY`).
   * Ausente = só pelo nome, como sempre — e o aparelho lembrado não é usado.
   * `{ bilhete }` = ENTRAR PELO LOBBY: o bilhete do `#entrar=` vai no `join`
   * no lugar de PIN e aparelho, só até o primeiro `welcome` (é de uso único);
   * a volta de queda usa o resume. O aparelho lembrado não entra: ele pode ser
   * de outra conta, e o bilhete não gera segredo de aparelho.
   */
  conta?: { pin: string; rotulo: string } | 'aparelho' | { bilhete: string }
  /**
   * CUTSCENE EM VÍDEO, MODO TREINO (18/11/2026): a janela da Visão de jogador
   * não tem sala nem a rota `/media/`; o vídeo está no disco deste mesmo
   * computador. Com a base (a mídia do mestre pela ponte de arquivos do Tauri,
   * `baseDaMidiaNoMestre`), o `<video>` toca `<base><id>` direto do disco (em
   * pedaços, com Range) e a tela avisa "pronta" na hora, sem baixar num blob.
   * Ausente = baixa inteiro da sala, como sempre.
   */
  baseDoVideo?: string
}

/** O `join` da tela da mesa: sem chave, a mensagem vai sem o campo e a sala responde `bad_table_key`. */
export function tableJoin(code: string, name: string, tableKey: string | undefined): JoinMessage {
  return tableKey === undefined || tableKey.length === 0 ? { type: 'join', code, name, role: 'table' } : { type: 'join', code, name, role: 'table', tableKey }
}

/** Nome que a tela da mesa manda no `join`: o servidor do app exige um nome, e o mestre nunca o lista. */
export const TABLE_SCREEN_NAME = 'Tela da mesa'

/** SONS AO VIVO (F5): a chave da mídia são 32 bytes em hex MINÚSCULO, a única forma que o servidor da sala aceita no cabeçalho. */
export const FORMA_DA_CHAVE_DA_MIDIA = /^[0-9a-f]{64}$/
