/**
 * A VIDA DO CONVITE (goal de 22/12): o que acontece a quem foi chamada para um minijogo da mesa, do convite ao fim,
 * igual para todos. O mestre anda por esta tabela (`net/conviteDoMinijogo.ts`) e a página decide por ela o que fazer
 * com o convite que se repete na volta de uma queda (`player/conexao/conviteNaTela.ts`).
 *
 * Minijogo novo com convite: uma linha em `JOGOS_DE_CONVITE` e outra na tabela do teste
 * (`player/conexao/vidaDoConviteNosMinijogos.test.tsx`). Não escreva outra vida de convite à mão.
 */

/** Onde ela está. `recusou`: ficou de fora antes de jogar. `saiu`: largou no meio. */
export type VidaNoConvite = 'convidada' | 'pronta' | 'jogando' | 'terminou' | 'recusou' | 'saiu'

export type EventoDoConvite =
  /** O mestre chama, ou ela pede no pino. */
  | 'chamar'
  /** O Pronto dela chegou. */
  | 'aprontar'
  /** O jogo não abriu no aparelho dela: o Pronto não vale, mas o convite segue. */
  | 'falhar'
  /** "Agora não", fechar a tela, ser expulsa, ou o jogo começar sem ela: ela não está mais ali. */
  | 'fechar'
  /** O mestre começou, e ela está pronta e no ar. */
  | 'comecar'
  /** Acabou a rodada, e ela ainda tem outra. */
  | 'repetir'
  | 'terminar'
  /** A conexão caiu, ou a página nova chegou no lugar da antiga. */
  | 'cair'

export interface JogoDeConvite {
  /** O Pronto espera o mestre começar. `false`: cada uma joga no seu tempo, e o Pronto já é o jogo. */
  esperaComecar: boolean
  /** Quem cai no meio do jogo: sai dele, volta ao convite (perde só a rodada) ou continua, e retoma na volta. */
  quedaNoJogo: 'sai' | 'volta ao convite' | 'continua'
  /** O Pronto que se perdeu na queda vai de novo sozinho. `false`: cada Pronto gasta uma tentativa, e quem decide é ela. */
  prontoVaiDeNovo: boolean
}

export const JOGOS_DE_CONVITE = {
  danca: { esperaComecar: true, quedaNoJogo: 'sai', prontoVaiDeNovo: true },
  fogo: { esperaComecar: true, quedaNoJogo: 'sai', prontoVaiDeNovo: true },
  bolha: { esperaComecar: true, quedaNoJogo: 'sai', prontoVaiDeNovo: true },
  alavanca: { esperaComecar: true, quedaNoJogo: 'continua', prontoVaiDeNovo: true },
  pesca: { esperaComecar: false, quedaNoJogo: 'sai', prontoVaiDeNovo: true },
  tiro: { esperaComecar: false, quedaNoJogo: 'volta ao convite', prontoVaiDeNovo: false },
  alquimia: { esperaComecar: false, quedaNoJogo: 'volta ao convite', prontoVaiDeNovo: true },
  // Cada puxada já sai decidida e paga: quem cai volta com a máquina aberta e o resultado na tela.
  cassino: { esperaComecar: false, quedaNoJogo: 'continua', prontoVaiDeNovo: false },
} as const satisfies Record<string, JogoDeConvite>

export type NomeDoJogoDeConvite = keyof typeof JOGOS_DE_CONVITE

const DEPOIS: Readonly<Record<VidaNoConvite, Partial<Record<EventoDoConvite, VidaNoConvite>>>> = {
  convidada: { aprontar: 'pronta', fechar: 'recusou' },
  // O Pronto de novo troca a escolha dela (o ritmo, a ferramenta).
  pronta: { aprontar: 'pronta', falhar: 'convidada', fechar: 'recusou', comecar: 'jogando' },
  jogando: { repetir: 'convidada', terminar: 'terminou', fechar: 'saiu' },
  // Daqui só se sai com outra chamada.
  terminou: { chamar: 'convidada' },
  recusou: { chamar: 'convidada' },
  saiu: { chamar: 'convidada' },
}

const DEPOIS_DA_QUEDA: Readonly<Record<JogoDeConvite['quedaNoJogo'], VidaNoConvite | null>> = {
  sai: 'saiu',
  'volta ao convite': 'convidada',
  continua: null,
}

/** Onde ela fica depois do evento. `null`: ali o evento não vale, e nada muda (a queda no convite, a chamada de quem já está na mesa). */
export function depoisDoEvento(jogo: JogoDeConvite, vida: VidaNoConvite, evento: EventoDoConvite): VidaNoConvite | null {
  // No convite a queda não muda nada: quem volta acha o convite, ou o Pronto que já tinha dado.
  if (evento === 'cair') return vida === 'jogando' ? DEPOIS_DA_QUEDA[jogo.quedaNoJogo] : null
  const depois = DEPOIS[vida][evento] ?? null
  return depois === 'pronta' && !jogo.esperaComecar ? 'jogando' : depois
}

/** Ela ainda conta para a mesa: tem a tela aberta, e o mestre não a chama outra vez. */
export function estaNaMesa(vida: VidaNoConvite): boolean {
  return vida === 'convidada' || vida === 'pronta' || vida === 'jogando'
}

export type RespostaAoConvite = 'mostrar' | 'dizer que fechou' | 'repetir o Pronto'

/**
 * O convite chegou à página. O `repetido` é o da volta de uma queda: o mestre pode não saber o que ela fez fora do ar,
 * e o que ela fez vai a ele de novo. `prontoPerdido`: ela deu um Pronto que o mestre não tem (ou desfez um que
 * ele ainda tem). A chamada nova abre sempre, do zero.
 */
export function respostaAoConvite(jogo: JogoDeConvite, { repetido, fechou, prontoPerdido }: { repetido: boolean; fechou: boolean; prontoPerdido: boolean }): RespostaAoConvite {
  if (!repetido) return 'mostrar'
  if (fechou) return 'dizer que fechou'
  return prontoPerdido && jogo.prontoVaiDeNovo ? 'repetir o Pronto' : 'mostrar'
}
