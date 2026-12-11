/** O jeito de cobrir (motor, robô ou pula), os motivos que se repetem e os pulos do robô pela leitura da técnica, tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { OpcoesDoRobo } from '../opcoesDoRobo'

export type Cobertura =
  | { readonly como: 'motor' }
  | { readonly como: 'robo'; readonly opcao: keyof OpcoesDoRobo | null }
  | { readonly como: 'pula'; readonly motivo: string; readonly opcao?: keyof OpcoesDoRobo }

export const MOTOR: Cobertura = { como: 'motor' }
export const SEMPRE: Cobertura = { como: 'robo', opcao: null }

export function pelaOpcao(opcao: keyof OpcoesDoRobo): Cobertura {
  return { como: 'robo', opcao }
}

export function pula(motivo: string): Cobertura {
  return { como: 'pula', motivo }
}

// ─── Os motivos que se repetem (uma coisa, um lugar) ─────────────────────────

/**
 * B7 (a opção `mapa`, o mapa simples: a grade 12 x 8 da Arena, sem paredes): com ela a mesa da luta de teste sabe a casa de
 * cada ficha; o robô anda até o alvo e só golpeia no alcance, a área cai na colocação que pega mais inimigos, e a aura, a
 * zona, o empurrão e o deslocamento movem e pegam pelo motor. Desligada, a luta sem posição de antes. Os casos:
 * `lib/treino/roboDoMapa.test.ts`.
 */
export const NO_MAPA = pelaOpcao('mapa')
export const TOMAR_DEPOIS_DO_DADO = 'tomar o golpe depois do dado: o robô fica com a melhor saída que o dado deu'
export const SO_O_MESTRE_DESISTE = 'cancelar a invocação: o robô nunca desiste da pendência que pediu'
export const SEM_TAMANHO = 'tamanho do token: na luta de teste toda ficha ocupa uma casa, o invocado grande também'
export const DO_MESTRE = 'ferramenta do mestre na mesa: a luta de teste não tem mestre'
export const FORMA_DO_MESTRE = 'desistir da forma pedida: a luta sem mestre a decide com os números de partida'
export const SO_DA_AVENTURA = 'batalha salva da aventura: a luta de teste não fica salva no mapa'

// ─── A técnica que o robô deixa de fora pela leitura dela (`motivoDoPulo` em robo.ts) ─────────────

/** Por que o robô nunca manda a técnica na vez, lida a ficha. */
export type PuloDoRobo = 'aMao' | 'custoPerguntado' | 'semAcao' | 'custoQueDerruba' | 'reacaoQueNaoAnula' | 'curaQueNaoDevolve' | 'curaComDano' | 'ajudaComDano' | 'danoIlegivel' | 'semPapel'

export const PULOS_DO_ROBO: Readonly<Record<PuloDoRobo, string>> = {
  aMao: 'marcada À mão: o mestre a resolve na mesa, o robô não a usa',
  custoPerguntado: 'custo perguntado sem valor de partida: a tela começaria vazia, o robô não chuta quanto pagar',
  semAcao: 'sem ação que o robô leia na ficha: ele não sabe quando usar',
  custoQueDerruba: 'o custo em HP derrubaria quem usa',
  reacaoQueNaoAnula: 'reação que não anula o golpe (metade, rolar o d20 na Simples, ou o texto não diz): o robô só usa a que anula, a que devolve o golpe (o Devolve combinável), ou a que vale contra Overload e Surpresa; a Esperta também rola o d20 da técnica quando ele vale mais que o d20 puro',
  curaQueNaoDevolve: 'cura que não devolve vida (só tira condições): o robô usa só a cura que devolve vida',
  curaComDano: 'cura que também dá dano: o robô não sabe se cura ou bate',
  ajudaComDano: 'ajuda com número de dano: o robô usa só a ajuda sem dano',
  danoIlegivel: 'dano que a conta não lê (sem número, ou "Dano da arma" sem arma)',
  semPapel: 'sem dano, cura, Buff nem Debuff: o robô não sabe o que ela faz',
}
