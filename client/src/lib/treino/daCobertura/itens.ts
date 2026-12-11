/** A cobertura dos itens e armas (peças do item, ataque, ligada, reage como sempre e escolhas da mira), tirado de coberturaDoRobo.ts na Fase 3 da arrumação. */
import type { PecaLigada, PecaReageComoSempre } from '../../batalha/mecanica/pecas'
import type { AtaqueDoItem, TipoDoItem } from '../../itens/modelo'
import type { PecaDoItem } from '../../itens/pecasDoItem'
import { type Cobertura, MOTOR, SEMPRE, pelaOpcao, pula, NO_MAPA } from './base'

// ─── Itens e armas ──────────────────────────────────────────────────────────

export const COBERTURA_DOS_ITENS = {
  corpo: SEMPRE,
  fogo: SEMPRE,
  /** O "Alvos" do tiro e o do golpe (28/11/2026) são teto: o Atacar do robô acerta 1, dentro de qualquer teto. */
  hibrida: SEMPRE,
  /** B5: a bala de mais dano que a mochila tem (`melhorBala` em roboDosItens.ts); a escolha está em `COBERTURA_DAS_ESCOLHAS_DA_MIRA`. */
  municao: pelaOpcao('consumiveis'),
  arremesso: SEMPRE,
  /**
   * B5 (`roboDosItens.ts`): o de cura no lugar da técnica de cura que falta, o de dano como golpe, o de condição sem dano
   * como o Debuff, o de reviver no aliado caído. O caso: lib/treino/roboDosItens.test.ts (a Poção abaixo de 60%).
   */
  consumivel: pelaOpcao('consumiveis'),
  /** O bônus de CA, Escudo e atributo vale sozinho. */
  equipamento: MOTOR,
  /** Só narra: nada a decidir. */
  outros: MOTOR,
} satisfies Record<TipoDoItem, Cobertura>

/** As peças do "Ao acertar" da arma e do "Ao usar" do consumível (o robô usa com `consumiveis`): quem aplica é o motor. */
export const COBERTURA_DAS_PECAS_DO_ITEM = {
  condicao: MOTOR,
  dano: MOTOR,
  curar: MOTOR,
  tirar: MOTOR,
  empurrar: NO_MAPA,
  status: MOTOR,
  diminui: MOTOR,
} satisfies Record<PecaDoItem['tipo'], Cobertura>

/**
 * Etapa Armas (migração das habilidades, rodada 2): os dois campos novos do ataque do item. `usosPorCombate`: o host recusa o
 * Atacar com a arma depois de N nesta batalha (`motivoDosUsosDaArma` em lib/batalha/leituraDaFicha.ts, lido por `podeAgir`; o
 * uso conta em `combate.usos` da arma em `lancarGolpe`, lib/batalha/golpe.ts); o robô deixa a arma esgotada de fora
 * (`armasUtilizaveis` em robo.ts) e segue com outra, ou a mão nua. Caso: lib/treino/roboDaMigracao.armas.test.ts. `furtivo`:
 * o motor multiplica o dano em cada alvo com Surpresa (`furtivoNoAtacar` em lib/batalha/golpe.ts; o caso do motor:
 * stores/batalhaFabrica.armasDaMigracao.test.ts), mas o robô nunca marca Surpresa no Atacar (`surpresa: false` em robo.ts).
 */
export const COBERTURA_DO_ATAQUE_DO_ITEM = {
  usosPorCombate: SEMPRE,
  furtivo: pula('golpe furtivo da arma: vale só no Atacar com Surpresa, e o robô não marca Surpresa na mira (só a Aparência Inofensiva a dá; aí o motor multiplica)'),
  // Rodada 3 (migração das habilidades): o Atacar de dano 0 com a opção deixa o alvo reagir (`reageSemDanoNoAtacar` em
  // lib/batalha/golpe.ts, a reação 'sempre'); o robô reage a ele como a todo golpe. Caso: lib/treino/roboDaMigracao.r3armas.test.ts.
  reageSemDano: SEMPRE,
} satisfies Record<keyof Pick<AtaqueDoItem, 'usosPorCombate' | 'furtivo' | 'reageSemDano'>, Cobertura>

/**
 * M2 (migração das habilidades, rodada 2): as partes do Liga à mão. O lembrete (rodada N, vida abaixo de N%) o robô responde
 * com o Ativar pela opção das passivas (`respostasDoLembrete` e `ativarPassiva` em robo.ts; casos (a) e (b) de
 * roboDaMigracao.m2.test.ts); o "a cada vez" é o lembrete por turno que o robô sempre aplica (soma no mesmo selo; caso (a));
 * as opções do Ativar o robô não escolhe: `ativarPassiva` manda sempre a principal.
 */
export const COBERTURA_DA_LIGADA = {
  lembra: pelaOpcao('passivas'),
  aCadaVez: SEMPRE,
  opcoes: pula('opção do Ativar da passiva: o robô ativa sempre a principal (ativarPassiva em robo.ts não manda a opção); escolher a opção é de quem joga'),
} satisfies Record<keyof Omit<PecaLigada, 'tipo'>, Cobertura>

/**
 * M3 (migração das habilidades, rodada 2): as partes do Reage como sempre. A saída marcada é a que o robô usa, pela opção
 * das reações (`saidaDoRobo` em roboDaReacao.ts lê a marcada de `saidasDaTecnica`): a que anula sai no golpe forte, como a
 * técnica de texto que diz "esquiva" (caso (a) de roboDaMigracao.m3.test.ts); sem marcada, o d20 de sempre (caso (b)).
 */
export const COBERTURA_DO_REAGE_COMO_SEMPRE = {
  sugerida: pelaOpcao('reacoes'),
} satisfies Record<keyof Omit<PecaReageComoSempre, 'tipo'>, Cobertura>

/**
 * B5: as escolhas da mira que o robô faz no lugar de quem joga: a bala do tiro (a de mais dano que a mochila tem), o
 * Atacar com a arma montada (pelo dano das peças) e o custo que a tela perguntaria (o valor de partida dela). Os casos:
 * lib/treino/roboDosItens.test.ts.
 */
export const COBERTURA_DAS_ESCOLHAS_DA_MIRA = {
  bala: pelaOpcao('consumiveis'),
  armaMontada: pelaOpcao('armaMontada'),
  custoPerguntado: pelaOpcao('custoPerguntado'),
} satisfies Record<'bala' | 'armaMontada' | 'custoPerguntado', Cobertura>
