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
  /**
   * Senha (SÓ DO MESTRE): a trava dura tantos segundos e depois as tentativas
   * voltam cheias. Ausente = trava até o mestre destravar.
   */
  travaS?: number
  /** Senha (SÓ DO MESTRE): até quando (ms do relógio do host) a trava por tempo vale, gravado pelo host. */
  travadaAte?: number
  /**
   * Senha (SÓ DO MESTRE, G4): a trava dura tantas rodadas da batalha da cena e
   * depois as tentativas voltam cheias. Fora da batalha não passam rodadas: a
   * trava fica até o mestre destravar. Nunca junto com `travaS`.
   */
  travaRodadas?: number
  /** Senha (SÓ DO MESTRE, G4): a rodada da batalha em que a trava por rodadas pegou, gravada pelo host. */
  travadaNaRodada?: number
  /**
   * Senha (SÓ DO MESTRE, G5): o id da batalha em que a trava por rodadas
   * pegou, gravado pelo host. Outra batalha não herda a trava, mesmo que chegue
   * à rodada dela. Ausente (a trava de antes da G5) = só a conta da rodada.
   */
  travadaNaBatalha?: string
  /**
   * Cofre: a combinação que o mestre escreveu (de 2 a 6 números do disco). Vai
   * ao jogador, como a semente já ia: o disco dele precisa dela para clicar.
   * Ausente = sai da semente, no tamanho da dificuldade.
   */
  combinacao?: number[]
  /**
   * Cofre (21/12/2026): quantos números tem a combinação sorteada. Ausente =
   * pela dificuldade (3; 4 no Difícil). A combinação escrita manda no tamanho.
   */
  numerosDoCofre?: NumerosDoCofre
  /**
   * Cofre (21/12/2026): `false` = o disco não clica (sem som, tremor nem luz);
   * o jogador para no número da dica e solta. Ausente = clica. Só vale com
   * `combinacao`: a sorteada muda a cada tentativa e ninguém pode dar a dica.
   */
  clique?: false
  /** Mecanismo: o nome do item que falta (a peça). Ausente = não falta peça. */
  peca?: string
  /**
   * Mecanismo (01/12/2026): o id do item do Acervo que é a peça, escolhida na
   * lista do editor. Presente, o host e a tela conferem a mochila por ele
   * (como o encaixe do puzzle); ausente (a porta de antes), pelo nome `peca`.
   */
  pecaItemId?: string
  /** Mecanismo: a imagem (`midia:<id>`) do item da peça, para a miniatura no encaixe tracejado da tela do jogador. */
  pecaImagem?: string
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
  /**
   * "Chama o minigame ao encostar" (28/12/2026): a ficha encosta na porta trancada e o convite aparece sozinho
   * (`regras/conviteDaFechadura.ts`). Ausente = não chama: a porta de antes não muda. A fechadura nova nasce com ele no editor da
   * porta; a de um objeto (a senha do cofre e do baú) não tem onde encostar, e nunca o ganha.
   */
  chamaAoEncostar?: true
}

/** O que a tela do jogador manda ao host no fim (ou a cada tentativa da Senha). */
export type JogadaNaFechadura =
  /** `alargar`: a fração a mais que a tela usou (`lib/fechaduras/atributo.ts`); o host confere com a ficha dele. Ausente = nenhuma. */
  | { resultado: 'venceu'; alargar?: number }
  | { resultado: 'falhou' }
  | { resultado: 'senha'; senha: string }

// ------------------------------------------------------------------ tetos (do disco e do fio)

export const SENHA_MAX = 12
export const DICA_MAX = 120
export const NOME_DA_PECA_MAX = 80
/** O id do item do Acervo (`item_peca_mec-mola`, `item_...`). */
export const ID_DO_ITEM_DA_PECA_MAX = 80
export const ONDE_ESTA_A_PECA_MAX = 200
export const TRAVA_APOS_MAX = 20
export const ERROS_MAX = 999
export const CANSA_S_MAX = 120
export const ATRIBUTO_MAX = 40
/** A trava por tempo mais longa: 1 hora. */
export const TRAVA_S_MAX = 3600
/** A trava por rodadas mais longa (G4). */
export const TRAVA_RODADAS_MAX = 10
/** A maior rodada que o disco aceita na trava por rodadas: nenhuma batalha chega perto. */
export const RODADA_MAX = 100_000
/** O id da batalha que o disco aceita na trava por rodadas (G5): o host dá um UUID. */
export const ID_DA_BATALHA_MAX = 64
/** Os números do disco do Cofre: de 0 a 39 (`fechaduras/cofre/logica.ts` lê daqui). */
export const NUMEROS_NO_DISCO_DO_COFRE = 40
/** A combinação do mestre tem de 2 a 6 números. */
export const COMBINACAO_MIN = 2
export const COMBINACAO_MAX = 6

/** Quantos números o mestre pode escolher para a combinação sorteada do Cofre (21/12/2026). */
export type NumerosDoCofre = 2 | 3
export const NUMEROS_DO_COFRE_ESCOLHIDOS: readonly NumerosDoCofre[] = [2, 3]

/** A senha que a porta nova ganha: a do teclado de sempre. */
export const SENHA_PADRAO = '1234'
/** O fôlego que "Cansa" liga. */
export const CANSA_S_PADRAO = 10

/** Chance de o lock pick quebrar ao falhar, por dificuldade (decisão 5 do plano). */
export const CHANCE_DE_QUEBRAR: Readonly<Record<DificuldadeDaFechadura, number>> = { facil: 0.1, normal: 0.25, dificil: 0.4 }
