/**
 * O CASSINO DA CENA (26/12/2026, `docs/planos/cassino-2026-12-26.md`): como as fichas valem aqui, quanto cada um tem e o que
 * as apostas da mesa já juntaram para o prêmio grande. Vale para todas as peças da cena. Só do mestre: NUNCA sai no recorte
 * do jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`); cada um ouve só o próprio saldo.
 */

/** De mentira: todos começam com o mesmo tanto. Moedas: compradas no balcão, com a bolsa do personagem, e trocadas de volta. */
export type ModoDasFichas = 'mentira' | 'moedas'

/** Uma festa do pachinko que ainda não acabou: ela volta ao abrir uma máquina de pachinko. */
export interface FestaGuardada {
  tipo: 'grande' | 'curta'
  /** Quantas vezes o portão ainda abre, contando a de agora. */
  aberturas: number
  /** Bolas que já entraram na abertura de agora. */
  entraram: number
  /** Quanto cada bola dela vale, em quintos de ficha. */
  valor: number
  /** Em quantas aberturas ela começou. Ausente = só faltam as de `aberturas`. */
  de?: number
  /** O que ela já pagou, em quintos de ficha. Ausente = nada ainda. */
  ganhou?: number
  /** O número dos três iguais que a abriram, na curta. A grande é sempre 7. */
  trinca?: number
}

/** O que sobra do pachinko numa conta. Uma bola custa um quinto da aposta: a sobra é menor que uma ficha. */
export interface RestoDoPachinko {
  /** Quintos de ficha, de 1 a 4. Ausente = nenhum. */
  quintos?: number
  festa?: FestaGuardada
}

/** A conta de uma ficha do mapa. Os dois modos têm livros separados: trocar de modo nunca vira ficha de mentira em moeda. */
export interface ContaDoCassino {
  /** O personagem, ou a ficha do mapa que não tem personagem. */
  de: string
  /** O nome na hora da última mudança: o painel do mestre o mostra mesmo se a ficha saiu da cena. */
  nome: string
  /** Fichas de mentira. Ausente = ainda não mexeu, e vale o que todos recebem. */
  mentira?: number
  /** Fichas compradas com moedas, já com o que ganhou e perdeu. Ausente = nenhuma. */
  compradas?: number
  /** Quantas vezes pegou outra pilha de mentira no balcão. Ausente = nenhuma. */
  pilhas?: number
  /** O que o pachinko ainda guarda, em cada livro. Ausente = nada. */
  pachinko?: Partial<Record<ModoDasFichas, RestoDoPachinko>>
}

export interface CassinoDaCena {
  /** Ausente = de mentira. */
  modo?: 'moedas'
  /** Com quantas fichas de mentira cada um começa. Ausente = `COMECA.padrao`. */
  comeca?: number
  /** Fichas por moeda. Ausente = `COTACAO.padrao`. */
  cotacao?: number
  /** O que as apostas juntaram para o prêmio grande, em centésimos de ficha. Ausente = nada. */
  pote?: number
  contas?: ContaDoCassino[]
}
