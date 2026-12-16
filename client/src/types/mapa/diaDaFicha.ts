import type { Periodo } from '../map'
import type { AtencaoDoGuarda } from './vida'

/**
 * O JEITO E O DIA DE UMA FICHA COM VIDA (R2 da rotina de NPC, `docs/planos/imersao/ROTINA-ARQUITETURA.md` §5).
 * Moram no `Token.vida` (`types/mapa/vida.ts`), que é só do mestre: nada daqui vai ao jogador (`tokenForPlayer` é
 * lista branca). Tudo opcional: a ficha com vida do R0 (sem jeito) segue passeando na sala dela.
 *
 * O jeito dá o dia de fábrica e a velocidade (`regras/vida/jeitos.ts`); o dia guarda o que ela faz e onde, de Dia,
 * de Tarde e de Noite, com o lugar já achado pelo palpite (`lib/vida/jeitos/palpite.ts`).
 */

/** Os 5 jeitos do protótipo aprovado (`docs/design/imersao/rotina/vida.js`, `JEITOS`). */
export const JEITOS_DA_FICHA = ['guarda', 'trabalhador', 'vendedor', 'morador', 'bicho'] as const
export type JeitoDaFicha = (typeof JEITOS_DA_FICHA)[number]

/** O que ela faz numa hora do dia (o `FAZ` do protótipo; `passeia` é o `vaga` de lá). */
export const FAZERES_DO_DIA = ['ronda', 'fica', 'trabalha', 'atende', 'conversa', 'passeia', 'dorme'] as const
export type FazerDoDia = (typeof FAZERES_DO_DIA)[number]

/** Um ponto em px de mundo. */
export interface PontoDoDia {
  x: number
  y: number
}

/**
 * Um ponto da ronda, com a espera e o olhar dele (o `esp` e o `olha` do protótipo, `cenario.js`). Os dois opcionais:
 * sem `espera`, o guarda espera o de sempre (`ESPERA_NA_RONDA_MS`, `lib/vida/fichas.ts`); sem `olha`, olha para onde
 * chegou.
 */
export interface PontoDaRonda extends PontoDoDia {
  /** Quanto ele fica neste ponto, em segundos (0 = passa direto). */
  espera?: number
  /** Para onde ele olha enquanto espera, em radianos (0 = leste, π/2 = sul). */
  olha?: number
}

/**
 * ONDE ela faz o que faz:
 * - `ponto`: fica num ponto (o lugar onde o mestre a pôs, quando o palpite não achou móvel);
 * - `movel`: junto de um objeto do mapa (`Prop.id`), de pé no lugar livre ao lado dele (`x`, `y`, achado no palpite);
 * - `ronda`: anda de ponto em ponto, em ordem, e volta ao primeiro (`desenhada`: o mestre a fez no lápis do R2.4;
 *   ausente = a do palpite, que o primeiro clique do lápis troca por uma nova); cada ponto pode ter espera e olhar;
 * - `sala`: passeia numa Sala (id da `Region` com `room`);
 * - `perto`: passeia até `raio` casas de um ponto (o bicho).
 */
export type OndeDoDia =
  | { t: 'ponto'; x: number; y: number }
  | { t: 'movel'; id: string; x: number; y: number }
  | { t: 'ronda'; pontos: PontoDaRonda[]; desenhada?: true }
  | { t: 'sala'; id: string }
  | { t: 'perto'; x: number; y: number; raio: number }

/** Uma hora do dia: o que faz e onde. */
export interface LinhaDoDia {
  faz: FazerDoDia
  onde: OndeDoDia
}

/**
 * O DIA DELA: uma linha por período da sessão (`periodoDaSessao`). `sempreIgual` liga o "Sempre igual, o dia todo"
 * do protótipo (a linha do Dia vale nas três horas). Ausente = desligado.
 */
export type DiaDaFicha = Record<Periodo, LinhaDoDia> & { sempreIgual?: boolean }

/**
 * AS MARCAS DO JEITO NA FICHA (R2.4), dentro do `Token.vida`: só do mestre, como o resto da vida. Todas opcionais.
 * - `meuJeito`: o id do jeito de "Meus jeitos" (`Adventure.jeitos`) de onde ela veio; a ficha mostra o nome dele.
 * - `cor`: a cor dela na ficha do mestre (`#rrggbb`). Ausente = a cor do jeito.
 * - `cone`: liga e desliga o cone de visão dela. Ausente = só o Guarda (e a vida sem jeito, como no R0) tem cone.
 */
export interface MarcasDoJeito {
  meuJeito?: string
  cor?: string
  cone?: boolean
}

/**
 * UM JEITO DE "MEUS JEITOS" (R2.4): um jeito ajustado pelo mestre, com nome, para reusar em qualquer cena da aventura
 * (`Adventure.jeitos`). Guarda o que vale em outro mapa: o que faz em cada hora, a ronda (em casas, a partir de onde
 * a ficha estava), a atenção e a cor. O lugar de cada coisa sai de novo do palpite na ficha que o recebe.
 */
export interface JeitoSalvo {
  id: string
  nome: string
  /** O jeito de fábrica de que ele nasceu (a velocidade e o cone vêm dele). */
  base: JeitoDaFicha
  /** O que faz de Dia, de Tarde e de Noite. */
  faz: Record<Periodo, FazerDoDia>
  sempreIgual?: true
  /** A ronda desenhada, em casas, relativa a onde a ficha estava ao guardar. Ausente = a do palpite. */
  ronda?: PontoDoDia[]
  /** A atenção do guarda. Ausente = normal. */
  atencao?: AtencaoDoGuarda
  cor?: string
}
