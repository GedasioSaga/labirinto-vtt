/**
 * O CASSINO DA CENA (26/12/2026, `docs/planos/cassino-2026-12-26.md`): como as fichas valem aqui, quanto cada um tem e o que
 * as apostas da mesa já juntaram para o prêmio grande. Vale para todas as peças da cena. Só do mestre: NUNCA sai no recorte
 * do jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`); cada um ouve só o próprio saldo.
 */

/** De mentira: todos começam com o mesmo tanto. Moedas: compradas no balcão, com a bolsa do personagem, e trocadas de volta. */
export type ModoDasFichas = 'mentira' | 'moedas'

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
