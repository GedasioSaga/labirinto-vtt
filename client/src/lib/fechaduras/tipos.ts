/**
 * FECHADURAS (pedido de 30/11/2026, docs/design/fechaduras/PLANO.md): o modelo
 * da fechadura que mora na porta trancada. Só tipos e constantes: o disco, o
 * recorte, o host e as telas importam daqui.
 */

export type TipoDeFechadura = 'lockpick' | 'mecanismo' | 'senha' | 'cofre' | 'runas' | 'arrombar' | 'mentira'

export const TIPOS_DE_FECHADURA: readonly TipoDeFechadura[] = ['lockpick', 'mecanismo', 'senha', 'cofre', 'runas', 'arrombar', 'mentira']

/** Os que o mestre escolhe no editor: o "De mentira" é só das provas do núcleo. */
export const TIPOS_NO_EDITOR: readonly TipoDeFechadura[] = ['lockpick', 'mecanismo', 'senha', 'cofre', 'runas', 'arrombar']

export const NOME_DA_FECHADURA: Readonly<Record<TipoDeFechadura, string>> = {
  lockpick: 'Lock pick',
  mecanismo: 'Mecanismo',
  senha: 'Senha',
  cofre: 'Cofre de disco',
  runas: 'Selo rúnico',
  arrombar: 'Arrombar',
  mentira: 'De mentira (provas)',
}

export type DificuldadeDaFechadura = 'facil' | 'normal' | 'dificil'

export const DIFICULDADES_DA_FECHADURA: readonly DificuldadeDaFechadura[] = ['facil', 'normal', 'dificil']

export const NOME_DA_DIFICULDADE: Readonly<Record<DificuldadeDaFechadura, string>> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' }

/**
 * A fechadura da porta. Os campos de cada tipo são opcionais, e ausente é o
 * padrão (a opção "ligada por padrão" grava só o `false`). Os marcados SÓ DO
 * MESTRE nunca chegam ao jogador (`fechaduraParaOJogador`).
 */
export interface Fechadura {
  tipo: TipoDeFechadura
  dificuldade: DificuldadeDaFechadura
  /** Lock pick: `false` = falhar nunca quebra o lock pick. Ausente = pode quebrar. */
  quebra?: false
  /** Senha (SÓ DO MESTRE): letras e números, conferida sem diferença de maiúscula. */
  senha?: string
  /** Senha: a dica que o jogador lê no teclado. */
  dica?: string
  /** Senha (SÓ DO MESTRE): trava depois de tantos erros. Ausente = nunca trava. */
  travaApos?: number
  /** Senha (SÓ DO MESTRE): os erros até agora, gravados pelo host. Ausente = nenhum. */
  erros?: number
  /** Mecanismo: o nome do item que falta (a peça). Ausente = não falta peça. */
  peca?: string
  /** Mecanismo (SÓ DO MESTRE): onde a peça está, nota do mestre. */
  ondeEstaAPeca?: string
  /** Arrombar: `false` = falhar não faz barulho. Ausente = faz (o mestre lê no aviso). */
  barulho?: false
  /** Arrombar: segundos sem fôlego depois de falhar. Ausente = não cansa. */
  cansaS?: number
  /**
   * Lock pick, Cofre e Arrombar: o atributo da ficha que alarga a janela ou a
   * zona (`lib/fechaduras/atributo.ts`), pelo nome ou sigla no sistema da mesa.
   * Ausente = o do tipo (Agilidade, Percepção, Força); `false` = nenhum ajuda.
   */
  atributo?: string | false
}

/** O que a tela do jogador manda ao host no fim (ou a cada tentativa da Senha). */
export type JogadaNaFechadura = { resultado: 'venceu' } | { resultado: 'falhou' } | { resultado: 'senha'; senha: string }

// ------------------------------------------------------------------ tetos (do disco e do fio)

export const SENHA_MAX = 12
export const DICA_MAX = 120
export const NOME_DA_PECA_MAX = 80
export const ONDE_ESTA_A_PECA_MAX = 200
export const TRAVA_APOS_MAX = 20
export const ERROS_MAX = 999
export const CANSA_S_MAX = 120
export const ATRIBUTO_MAX = 40

/** A senha que a porta nova ganha: a do teclado de sempre. */
export const SENHA_PADRAO = '1234'
/** O fôlego que "Cansa" liga. */
export const CANSA_S_PADRAO = 10

/** Chance de o lock pick quebrar ao falhar, por dificuldade (decisão 5 do plano). */
export const CHANCE_DE_QUEBRAR: Readonly<Record<DificuldadeDaFechadura, number>> = { facil: 0.1, normal: 0.25, dificil: 0.4 }
