/** Os tetos, os intervalos mínimos e as listas fixas do protocolo (saíram do `protocol.ts`, Fase 3). */

export const JOIN_CODE_LENGTH = 6
export const NAME_MIN_LENGTH = 1
export const NAME_MAX_LENGTH = 32
export const REQ_ID_MAX_LENGTH = 64
export const RESUME_TOKEN_MAX_LENGTH = 128
/** Teto da chave da tela da mesa no `join` (a gerada pelo mestre é um UUID, 36). */
export const TABLE_KEY_MAX_LENGTH = 128
/** Teto do recado por cena, em unidades UTF-16 (o `maxLength` do campo do mestre conta igual). */
export const NOTE_MAX_LENGTH = 500
/**
 * Maior mensagem, em BYTES, que o servidor da mesa aceita de um jogador —
 * espelho de `MAX_MESSAGE_BYTES` em desktop/src-tauri/src/net/server.rs. Acima
 * disso o servidor fecha o socket: o jogador cai da mesa. O cliente do jogador
 * nunca envia nada maior (player/playerConnection.ts).
 */
export const PLAYER_MESSAGE_MAX_BYTES = 64 * 1024
/** Quantos recados o caderno de cada jogador guarda (no host e na tela dele). Passou, sai o mais antigo. */
export const NOTEBOOK_MAX_NOTES = 50
/**
 * Um pedido de passagem pelo MESMO pino, do mesmo jogador, nesta janela. O
 * mestre recusou e o jogador insiste no toque: sem o intervalo, cada toque
 * seria um aviso novo empilhado na tela do mestre. Por jogador e por pino, e
 * não por pino só: o grupo inteiro pedindo a mesma escada é jogo normal. O
 * host recusa (`too_soon`); o cliente do jogador espera sozinho o que falta.
 */
export const TRAVEL_REQUEST_MIN_INTERVAL_MS = 3000
/**
 * Um pedido de passagem por jogador nesta janela, de QUALQUER pino. É o
 * limite que vem antes de tudo: barato, de tamanho fixo por jogador, e segura
 * quem troca de pino (ou de conexão) a cada toque.
 */
export const TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS = 1500
/** Teto do alarme, na mesma conta: é uma faixa urgente no alto da tela, não uma carta. */
export const ALARM_MAX_LENGTH = 140

/** Por que o jogador chama o mestre. Ordem = ordem na tela do jogador. */
export const CALL_REASONS = ['ajuda', 'agir', 'pergunta', 'sair', 'urgente'] as const
export type CallReason = (typeof CALL_REASONS)[number]
/** Como cada motivo aparece, para o jogador e para o mestre. */
export const CALL_REASON_LABELS: Record<CallReason, string> = {
  ajuda: 'Ajuda',
  agir: 'Quero agir',
  pergunta: 'Pergunta',
  sair: 'Vou sair',
  urgente: 'Urgente',
}
/** Teto do texto curto do chamado, em unidades UTF-16 (o `maxLength` do campo conta igual). */
export const CALL_TEXT_MAX_LENGTH = 140
/** Teto do motivo do "Não, porque…" do pedido de passagem, em unidades UTF-16 (o `maxLength` do campo conta igual). */
export const TRAVEL_DENY_TEXT_MAX_LENGTH = 80
/** Teto do nome do teste secreto ("Percepção"), em unidades UTF-16, como o recado. */
export const SECRET_CHECK_LABEL_MAX_LENGTH = 40
/**
 * Faixa do resultado que o jogador manda: inteiro, com folga para modificador
 * negativo e para sistema de dado percentual. Fora disso a mensagem cai.
 */
export const SECRET_CHECK_RESULT_MIN = -99
export const SECRET_CHECK_RESULT_MAX = 999

/**
 * Um `view.resync` por jogador nesta janela. O host responde com a tela
 * inteira, que é o recorte mais caro que ele faz: sem o limite, um jogador
 * pedindo em laço ocuparia o host.
 */
export const VIEW_RESYNC_MIN_INTERVAL_MS = 1000
/**
 * TELA RECUSADA (análise 18/11/2026, 2.2): o snapshot com um campo torto é
 * descartado inteiro pelo jogador, e a tela dele fica parada na última que
 * abriu. Ele diz ao host QUAL campo (nome da lista, nunca o conteúdo), e o
 * mestre fica sabendo. Um aviso por jogador nesta janela, dos dois lados.
 */
export const VIEW_REJECTED_MIN_INTERVAL_MS = 30_000
/** Os campos do snapshot que o jogador confere; o host recusa outro nome. */
export const CAMPOS_DA_TELA = [
  'rev',
  'map',
  'vision',
  'explored',
  'ownTokens',
  'concealed',
  'glimpses',
  'batalha',
  'caminhos',
  'partyTokens',
  'hazards',
  'sceneName',
  'places',
  'gatilhos',
  'andares',
  'luz',
  'peek',
  'elsewhere',
  'waiting',
  'porAtravessar',
  'alto',
] as const
export type CampoDaTela = (typeof CAMPOS_DA_TELA)[number]
/** Quantos recados a fila de quem está fora do ar guarda por jogador. Passou, sai o mais antigo. */
export const AWAY_NOTES_MAX = 20
/** Traço do caminho da régua: menos de 2 pontos não é caminho. */
export const ROUTE_MIN_POINTS = 2
/** Teto de pontos do traço: sobra para uma régua com dobras, pouco para desenhar a planta ponto a ponto. */
export const ROUTE_MAX_POINTS = 20

/** VERBETES REVELADOS (`verbetesRevelados.ts`): os cartões do Prelúdio na tela da jogadora. */
export const VERBETE_NOME_MAX_LENGTH = 200
export const VERBETE_TEXTO_MAX_LENGTH = 8000
export const VERBETES_NA_TELA_MAX = 40
/** O id de um verbete serve de nome de arquivo (até 128); com folga para o prefixo do cartão. */
export const VERBETE_ID_MAX_LENGTH = 160

export const JOIN_CODE_PATTERN = /^[A-Z0-9]{6}$/
