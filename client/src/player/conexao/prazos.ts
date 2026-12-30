/** Os prazos, os tetos e os textos curtos da conexão do jogador (avisos, ping, volta de queda, viagem). Saiu do `playerConnection.ts`, que reexporta tudo. */
import { textoBlocos } from '../../lib/batalha/ferramentasDoJogador'
import type { TokenMoveLanding, TokenMoveRejection } from '../../lib/moveValidation'
import type { AvisoDoClique, MotivoDaCaminhada } from '../../lib/cliqueParaAndar'
import { TOKEN_GLIDE_MS } from '../tokenGlide'
import type { PlayerState } from './estado'

export const RESUME_STORAGE_KEY = 'labirinto.resume'
/**
 * O `ping` sai a cada 2 s e o host responde `pong`. Era 15 s, só para manter o
 * túnel acordado; agora é também a prova de vida dos dois lados, e precisa
 * caber no aceite "Grupo mostra 'Gina caiu' em 0:10" (ver `HOST_STALE_AFTER_MS`
 * do hostBridge). Numa mesa de 7 são 3,5 mensagens minúsculas por segundo.
 */
export const PING_INTERVAL_MS = 2_000
/**
 * Sem NADA do host há isto (nem pong, nem snapshot), o socket conta como morto
 * mesmo sem `close`: o Wi-Fi que some sem FIN deixa o navegador achando que
 * está tudo aberto por minutos. Dois pings e meio de folga; e abaixo do prazo
 * do host (6 s), para o jogador já estar voltando quando o mestre souber.
 */
export const SILENCE_DEAD_AFTER_MS = 5_000
/**
 * O prazo do silêncio entre o mestre aceitar a conexão e a primeira tela dela chegar inteira. A tela leva as fotos
 * numa mensagem só, e o pong espera atrás dela: pelo túnel a 1 Mbps, 1 MB são 8 s sem mensagem nenhuma, e largar o
 * socket ali recomeçava a baixa para sempre. 60 s cabem 7 MB nessa banda.
 */
export const PRIMEIRA_TELA_PRAZO_MS = 60_000
/**
 * A tela acendeu e o host está mudo há mais que `SILENCE_DEAD_AFTER_MS`: um
 * ping sai na hora e, sem resposta nisto, a volta começa sem esperar a espera
 * crescente. Não derruba direto porque o silêncio pode ser só do timer da aba
 * oculta (Chrome e Edge rodam o ping 1 vez por minuto depois de 5 min em
 * segundo plano) com a conexão viva; na LAN o pong volta em milissegundos.
 */
export const WAKE_PROBE_MS = 800
/**
 * O tique do ping que chega isto depois do anterior (o dobro do intervalo)
 * veio de uma PÁGINA PRESA (o motor de um minigame ligando), não de um host
 * mudo: com a página livre, os tiques chegam de 2 em 2 s e o pong logo atrás.
 * Aí o silêncio é confirmado com o ping curto do `wake`, sem derrubar direto.
 */
export const PING_ATRASADO_MS = 2 * PING_INTERVAL_MS
/**
 * O MOTOR DO MINIGAME LIGANDO (24/12/2026): com o Fogo ou a Bolha compilando, a página trava vez após vez e o pong espera
 * na fila atrás do timer. O silêncio só vale contado com a página livre, e por mais tempo: o host pode estar na mesma
 * máquina cheia. Quem fica muda de verdade ainda começa a volta por aqui.
 */
export const MOTOR_SILENCIO_MS = 18_000
/** O jogo já abriu, mas a página ainda trava nos primeiros quadros: o motor só acaba depois de tantos tiques em dia seguidos. */
export const TIQUES_ATE_O_MOTOR_SOSSEGAR = 5
/** Quanto tempo o aviso da porta ("Chegue mais perto") fica na tela. O do "Trancada" é o de `PlayerDoorNotice.tsx`. */
export const DOOR_NOTICE_TTL_MS = 2500
/** Quanto tempo a recusa do movimento ("Parede no caminho") fica na tela: 2-3 s, como a da porta. */
export const MOVE_NOTICE_TTL_MS = 2500
/** O aviso do esbarrão (B6) fica mais: ele traz um número que o jogador precisa ler. */
export const ESBARROU_TTL_MS = 8000
/** "O mestre zerou os caminhos." (B6): curto, como no protótipo aprovado. */
export const CAMINHOS_ZERADOS_TTL_MS = 3500

/** O aviso quando o host parou a ficha antes da prévia: a regra do usuário de 27/10, texto aprovado em 28/10. */
export function textoDoEsbarrao(andou: number, pediu: number): string {
  return andou === 0
    ? 'Uma parede que você não via barrou o caminho. A ficha não saiu do lugar.'
    : `Uma parede que você não via barrou o caminho. A ficha andou ${textoBlocos(andou)}, não ${pediu}.`
}
/** Por que a ficha parou em outro lugar que não o pedido, em uma linha curta (pouso aceito, não recusa). */
export const MOVE_NOTICE_TEXT: Record<TokenMoveLanding, string> = {
  nearest_floor: 'O chão sumiu debaixo da ficha: ela foi para o chão mais perto',
}
/** VEÍCULO: por que o "Subir" ou o "Descer" não valeu, em uma linha curta. O resto das recusas (trava, vez) reusa a frase do passo. */
export type VehicleNotice = 'veiculo_cheio' | 'veiculo_longe' | 'veiculo_sem_saida' | 'veiculo_no_ar' | 'voce_caiu' | 'trem_andando' | 'trem_longe' | 'trem_cheio' | 'trem_no_tunel' | 'trem_na_batalha' | 'trem_portas' | 'no_trem'
export const VEHICLE_NOTICE_TEXT: Record<VehicleNotice, string> = {
  veiculo_cheio: 'Veículo cheio',
  veiculo_longe: 'Chegue mais perto do veículo',
  veiculo_sem_saida: 'Não dá para sair aqui agora: não há terra firme por perto',
  veiculo_no_ar: 'Ele está no ar: espere baixar, ou pule',
  // O aviso leva a altura ("Você caiu de 8 casas", `player/quedaNaTela.ts`): esta é a de quem não a trouxe.
  voce_caiu: 'Você caiu',
  // TREM (28/12/2026).
  trem_andando: 'Espere o trem parar',
  trem_longe: 'Chegue mais perto do vagão',
  trem_cheio: 'Vagão cheio',
  trem_no_tunel: 'Espere o trem sair do túnel',
  trem_na_batalha: 'Na batalha, suba e desça andando: conta no seu passo',
  trem_portas: 'A porta do metrô está fechada deste lado',
  no_trem: 'Você está no trem. Espere ele parar fora do túnel para sair.',
}
/**
 * O que o aviso do rodapé (`moveNotice`) pode dizer. CLICAR PARA ANDAR: as
 * recusas do trecho marcado (`MotivoDaCaminhada`) e o clique que nem saiu
 * (`AvisoDoClique`: chave desligada, caminho desconhecido, cercado, destino fora do Chão ou dentro de um objeto).
 */
export type MoveNoticeReason = TokenMoveRejection | TokenMoveLanding | VehicleNotice | MotivoDaCaminhada | AvisoDoClique | AvisoDaLava
/**
 * LAVA (15/11/2026): a recusa `agua` do host quando a água do caminho, entre as
 * que ele vê, é lava (`aguaDoRecorteQueBarra`). Só desta tela: o protocolo não
 * mudou, o host segue mandando `agua`.
 */
export type AvisoDaLava = 'lava'
/** As que o trem dá ao passo dela, com a frase de `VEHICLE_NOTICE_TEXT`. */
type RecusaDoTremAoPasso = 'no_trem' | 'trem_portas'
const MOVE_REJECTIONS: readonly (TokenMoveRejection | MotivoDaCaminhada | RecusaDoTremAoPasso)[] = [
  'unknown_token',
  'not_owner',
  'locked',
  'congelado',
  'outside_map',
  'wall',
  'outside_floor',
  'occupied',
  'a_bordo',
  'objeto',
  'agua',
  'abismo',
  'fora_da_agua',
  'no_trem',
  'trem_portas',
  'caminhada_desligada',
  'nevoa',
]

/** COFRE COM SENHA: a tentativa que a rede não levou (ou cuja resposta se perdeu na queda). Ela digita de novo. */
export const SENHA_NAO_CHEGOU = 'A conexão falhou. Tente de novo.'

export function isMoveRejection(value: unknown): value is TokenMoveRejection | MotivoDaCaminhada | RecusaDoTremAoPasso {
  return MOVE_REJECTIONS.some((reason) => reason === value)
}
/** Quanto tempo o aviso do pedido da porta ("Pedido enviado", "O mestre abriu") fica na tela. */
export const DOOR_REQUEST_NOTICE_TTL_MS = 4000
/** Quanto tempo a recusa do pedido de esconder-se fica na tela: o mesmo do pedido da porta. */
export const HIDE_NOTICE_TTL_MS = DOOR_REQUEST_NOTICE_TTL_MS
/** Quanto tempo o aviso do item ("está com você", "O mestre disse não") fica na tela. */
export const ITEM_NOTICE_TTL_MS = 4000
/** LOJA: quanto a resposta ao "Quero" ("está com você", "O mestre não vendeu") fica na tela. O enviado fica até a resposta. */
export const COMPRA_NOTICE_TTL_MS = ITEM_NOTICE_TTL_MS
/** MOEDAS E TROCA: quanto o "Troca feita" (ou recusada, desfeita) fica no cartão antes de sumir. */
export const TRADE_CLOSED_TTL_MS = 5000
/** Quanto tempo o aviso da alavanca ("Você puxou a alavanca") fica na tela: recado curto, como o da porta. */
export const LEVER_NOTICE_TTL_MS = DOOR_NOTICE_TTL_MS
/** Quanto tempo o aviso do teste secreto ("Resultado enviado ao mestre") fica na tela. Curto como o da porta. */
export const SECRET_CHECK_NOTICE_TTL_MS = 2500
export type SecretCheckNoticeKind = 'sent' | 'closed'
/** Quanto tempo a recusa do mestre ("não deixou passar agora") fica na tela. Mais que a porta. */
export const TRAVEL_NOTICE_TTL_MS = 4000
/** A recusa com motivo ("O mestre não deixou: o portão fecha à noite") é uma frase para ler: fica mais. */
export const TRAVEL_DENIED_WITH_REASON_TTL_MS = 8000
/** Quanto tempo "O mestre viu" e "Espere um instante" ficam no lugar da mão. */
export const CALL_NOTICE_TTL_MS = 4000
/**
 * "A passagem que você marcou abriu" espera mais que uma recusa: quem pediu o
 * aviso estava fazendo outra coisa, e o aviso existe para chamar a atenção dele.
 */
export const PASSAGE_OPENED_NOTICE_TTL_MS = 12_000
/**
 * "Você chegou" é mudança de lugar: sai quando o jogador mexe a própria ficha
 * (aí já viu onde está, mesma regra da reunião) ou depois deste teto. Era
 * 4 s, igual à recusa, e não bastava com a mesa cheia: no "Deixar todos" da
 * caixa de pedidos vários chegam juntos, e medido na jornada da caixa o aviso
 * de Carla sumia antes de alguém olhar a tela dela — com 8 s e com 20 s
 * também. O teto é o mesmo da reunião: quem sai é o gesto do jogador.
 */
export const ARRIVAL_NOTICE_TTL_MS = 60_000
/**
 * Pausa entre confirmar a passagem LIVRE e o pedido sair: o tempo de o cartão
 * fechar e o "Passando…" aparecer antes de a cena trocar. Curta de propósito —
 * é uma batida, não uma espera.
 */
export const FREE_PASSAGE_BEAT_MS = 450
/** Folga sobre o que falta dos limites do pedido de passagem: o host mede na chegada, não no envio. */
export const TRAVEL_PACE_MARGIN_MS = 250
/**
 * "O mestre levou você para outro lugar": quem foi LEVADO não esperava nada e
 * pode estar olhando a mesa quando o mapa troca. Mesmo teto e mesma saída
 * (mexer a ficha) do "Você chegou" e da reunião.
 */
export const MOVED_NOTICE_TTL_MS = 60_000
/**
 * "O mestre reuniu o grupo" espera o jogador: a reunião costuma vir depois de
 * uma pausa da mesa, com o jogador olhando para longe da tela. Some quando
 * ele mexe a própria ficha (aí já viu onde está) ou depois de um minuto.
 */
export const GATHERED_NOTICE_TTL_MS = 60_000

/**
 * O aviso da troca de cena pelo `by` que o host mandou: pediu e passou
 * ("Você chegou"), o mestre levou, o mestre reuniu o grupo, ou foi a bordo do
 * veículo que outro jogador dirigiu. Valor que ele não conhece (host de versão
 * futura) é a chegada de sempre.
 */
export function travelPhaseOfSceneChange(by: unknown): 'arrived' | 'moved' | 'gathered' | 'rode' {
  if (by === 'gather') return 'gathered'
  if (by === 'master') return 'moved'
  if (by === 'veiculo') return 'rode'
  return 'arrived'
}
/**
 * Espera da reconexão automática: dobra a cada tentativa que falha, de 1 s
 * até este teto. Trinta segundos é o mais longo que um celular esperaria sem
 * a pessoa achar que o app desistiu — e a rede que volta (`online`) ou a tela
 * que acende (`visibilitychange`) cortam a espera pelo `wake`.
 */
export const RECONNECT_MAX_DELAY_MS = 30_000
const RECONNECT_FIRST_DELAY_MS = 1_000
/** Fase 8: quanto o "Usar" fora da batalha espera o `item.usar.result` antes de desistir. */
export const USAR_ITEM_ESPERA_MS = 8_000
/** Depois disto fora, a tela oferece "Reconectar" (as tentativas sozinhas continuam). */
export const MANUAL_RECONNECT_AFTER_MS = 30_000
/**
 * Tentativa que nem abre nem fecha (Wi-Fi trocando de rede, rota que some)
 * é abandonada depois disto: sem o prazo, ela prenderia a reconexão para sempre.
 */
export const RECONNECT_ATTEMPT_TIMEOUT_MS = 8_000
/** Quanto tempo a resposta do mestre ao pedido de ação ("O mestre aceitou: Empurrar Severa") fica na tela. */
export const TOKEN_ACTION_NOTICE_TTL_MS = 5000
/**
 * "Bia chegou" / "O prazo acabou": quem espera costuma estar olhando a mesa, e
 * não a tela — mesmo teto do "Você chegou". Some antes se ele fechar.
 */
export const WAIT_ENDED_NOTICE_TTL_MS = 60_000
/**
 * Quanto tempo o caminho que um colega mostrou fica no mapa sem ser
 * dispensado: o bastante para ir andando por ele, e não para sempre.
 */
export const SHARED_ROUTE_TTL_MS = 120_000
/** O que o caminho da régua deixa na tela: lista de colegas, resultado do envio e o caminho recebido. */
export const NO_ROUTE: Pick<PlayerState, 'routePeers' | 'routeShow' | 'sharedRoute'> = { routePeers: undefined, routeShow: undefined, sharedRoute: undefined }
/** Quanto tempo a recusa do espiar ("Não dá para espiar daqui") fica na tela: curta, como a da porta. */
export const PEEK_NOTICE_TTL_MS = 2500
/**
 * Quanto o "Olhando…" espera a resposta do host. Na LAN ela vem em milissegundos;
 * passado isto, o pedido se perdeu e o botão volta, em vez de travar até trocar de cena.
 */
export const PEEK_WAIT_TIMEOUT_MS = 8000
export const SOCKET_OPEN = 1
/** Mede o tamanho em bytes do que vai pelo socket (o servidor conta bytes, não caracteres). */
export const utf8 = new TextEncoder()
export const CONNECTION_LOST = 'connection_lost'

/** Espera antes da tentativa `attempt` (1 = a primeira depois da queda). */
export function reconnectDelayMs(attempt: number): number {
  const exponent = Math.max(0, attempt - 1)
  return Math.min(RECONNECT_MAX_DELAY_MS, RECONNECT_FIRST_DELAY_MS * 2 ** exponent)
}

/**
 * Pausa entre um trecho aceito e o próximo do "Andar até aqui": o tempo do
 * deslize da ficha, para a esquina aparecer na tela antes da curva.
 */
export const WALK_LEG_PAUSE_MS = TOKEN_GLIDE_MS
