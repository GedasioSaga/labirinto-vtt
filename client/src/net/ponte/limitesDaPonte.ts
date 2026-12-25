/**
 * Os tempos e os tetos da ponte do mestre (`hostBridge.ts`): quanto cada
 * aviso fica, as gravações adiadas e a varredura de quem caiu.
 * `hostBridge.ts` reexporta os que já eram públicos.
 */
import type { HostErrorReason } from '../protocol'

/** O aviso da abertura de baú, caixa ou barril fica mais que o comum: tem o que levou e a armadilha. */
export const OBJETO_ABERTO_TOAST_MS = 8000
/** O aviso do puzzle (resolveu, errou, trocou) fica o mesmo tempo: tem o que levou e o castigo. */
export const PUZZLE_TOAST_MS = 8000
/** O aviso do documento (leu, o papel saiu do mapa, a lista não guardou): o mesmo tempo, tem o nome e o título. */
export const DOCUMENTO_TOAST_MS = 8000

/** Quanto o aviso "Ana deixou um bilhete…" fica na tela: dá para ler o texto e decidir "Apagar". */
export const MARK_NOTICE_MS = 12_000

export const BROADCAST_THROTTLE_MS = 50

/**
 * Erros no `join` que derrubam a conexão depois de responder. O Rust só solta
 * a vaga de jogador (`MAX_PLAYERS`) quando o socket fecha: a TV recusada por
 * `table_full` ou sem a chave certa seguraria a vaga enquanto a página ficasse
 * aberta, mandando ping. `bad_code` também: o código errado de verdade o Rust
 * já barra antes; esta recusa é a defesa da sessão, e a vaga volta.
 */
export const KICK_ON_JOIN_ERROR: ReadonlySet<HostErrorReason> = new Set<HostErrorReason>(['invalid_message', 'bad_code', 'table_full', 'bad_table_key', 'account_required'])

/** Espera depois da última mudança na lista da sala antes de juntar os nomes vistos (e talvez gravar). */
export const VISTOS_DEBOUNCE_MS = 2000

/**
 * O mapa explorado muda a cada passo de cada jogador, e gravá-lo é codificar
 * todas as memórias da mesa: grava uma vez, este tempo depois da primeira
 * mudança, e não a cada snapshot. Fechar a sala grava o que estiver pendente.
 */
export const EXPLORATION_SAVE_DELAY_MS = 1500

/** Folga do timer que fecha o cone do "Espiar": o prazo da sessão já venceu quando ele dispara. */
export const PEEK_CLOSE_SLACK_MS = 50
/**
 * O aviso de jogador novo fica mais tempo que um info comum (4 s): o mestre
 * costuma estar desenhando no mapa, de olho no canvas e não no rail, e perder
 * este aviso é o jogador esperando sozinho numa tela parada.
 */
export const PLAYER_JOINED_TOAST_MS = 10_000
/**
 * "Guarda viu Ana" fica o dobro de um info comum: é o gancho da cena
 * furtiva, e o mestre precisa de tempo para largar o que desenha e narrar.
 */
export const GUARD_SIGHTING_TOAST_MS = 8_000

/**
 * "Gina caiu" espera isto antes de sair. Wi-Fi que pisca volta antes (o
 * celular reconecta sozinho em ~1 s) e não vira aviso nenhum; quedas dentro
 * da mesma janela — o roteador que reinicia leva a mesa inteira — viram UM
 * aviso só.
 */
export const DROP_ANNOUNCE_DELAY_MS = 3_000
/**
 * Conexão sem NENHUMA mensagem há isto conta como caída. O Wi-Fi do celular
 * que some sem FIN deixa o socket "aberto" para o Rust por minutos; o cliente
 * manda `ping` a cada 2 s (`PING_INTERVAL_MS` do jogador), então seis segundos
 * são três pings perdidos — Wi-Fi ruim não vira queda falsa. Somado à
 * varredura e a `DROP_ANNOUNCE_DELAY_MS`, "Gina caiu" sai em até 10 s.
 */
export const HOST_STALE_AFTER_MS = 6_000
/**
 * O mesmo prazo para a conexão cuja aba avisou que está em segundo plano
 * (`ping` com `away: true`). Com a aba oculta há mais de 5 min o Chrome e o
 * Edge alinham os timers a 1 minuto: o ping de 2 s vira um por minuto, e com
 * 6 s de prazo o jogador que foi ler a ficha num PDF cairia e voltaria em
 * ciclo. Dois minutos e meio cobrem um despertar de minuto perdido; a aba
 * congelada de vez (economia de energia) ainda é dada como caída, uma vez só.
 */
export const HOST_AWAY_STALE_AFTER_MS = 150_000
/**
 * O mesmo prazo para a página que disse estar ligando o motor de um minigame (`ping` com `motor: true`): a thread dela
 * trava enquanto o jogo compila, viva, e nem o ping sai. Medido em 24/12/2026: 18 s num PC bom; 43 s com a CPU 4x mais
 * lenta. Aba fechada não espera nada disto: o Rust avisa na hora.
 */
export const HOST_MOTOR_STALE_AFTER_MS = 60_000
/** Muda há isto com o motor ligando, o mestre fica sabendo ("não responde"), sem ela sair do jogo. */
export const HOST_MOTOR_MUDA_MS = 18_000
/** De quanto em quanto tempo o host confere quem ficou mudo. */
export const LIVENESS_SWEEP_MS = 1_000
/**
 * EU É QUE TRAVEI (análise 18/11/2026, 2.2): a varredura que chega mais que
 * isto depois da anterior diz que o app do MESTRE ficou parado (disco, um
 * recorte pesado, o sistema segurando a janela). Bem abaixo de
 * `HOST_STALE_AFTER_MS`, para a guarda pegar a trava antes de alguém cair por ela.
 */
export const HOST_STALL_MS = 3 * LIVENESS_SWEEP_MS

export const DEFAULT_VISION_RADIUS = 700
/** Quantos motivos do "Não, porque…" voltam prontos no próximo pedido. */
export const TRAVEL_DENY_RECENTS_MAX = 3
