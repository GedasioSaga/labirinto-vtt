/**
 * A COMBINAÇÃO no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
// ------------------------------------------------------------------ a combinação (leva 2, antecipada em 20/11)

/**
 * Os 4 tipos do grilling de 19/11 (rodas de números, rodas de símbolos,
 * ponteiros de relógio e sequência de botões) e o piano (29/11, o 9º da fila
 * de puzzles: a sequência musical, com som). Um app de antes do piano lê o
 * piano como "versão mais nova" e o guarda como veio.
 */
export type FormaDaCombinacao = 'numeros' | 'simbolos' | 'relogio' | 'botoes' | 'piano'
export const FORMAS_DA_COMBINACAO: readonly FormaDaCombinacao[] = ['numeros', 'simbolos', 'relogio', 'botoes', 'piano']

/** Os 6 glifos das rodas de símbolos do v2 (`SIMBOLOS`), nesta ordem: a roda gira por eles. */
export type SimboloDaRoda = 'ancora' | 'estrela' | 'peixe' | 'coroa' | 'chave' | 'olho'
export const SIMBOLOS_DA_RODA: readonly SimboloDaRoda[] = ['ancora', 'estrela', 'peixe', 'coroa', 'chave', 'olho']

/** O editor do v2: de 3 a 6 rodas, de 2 a 6 botões e uma sequência de até 12 toques. */
export const RODAS_MIN = 3
export const RODAS_MAX = 6
export const BOTOES_MIN = 2
export const BOTOES_MAX = 6
export const SEQUENCIA_MAX = 12
/** O nome de um botão ("IV", "Lua"): cabe no botão redondo do v2. */
export const ROTULO_DO_BOTAO_MAX = 12
/** O relógio guarda a hora em minutos depois das 12h (0 a 715), de 5 em 5, como o mostrador do v2. */
export const MINUTOS_NO_MOSTRADOR = 720
export const PASSO_DO_RELOGIO = 5

/**
 * A combinação, como o mestre a guarda (o `futuro` do plano §1.6, agora
 * jogado): a resposta mora SÓ aqui, e nunca vai ao jogador (o recorte manda o
 * número de rodas, os nomes dos botões e o tamanho da sequência). A hora é em
 * minutos depois das 12h (`2:50` = 170). Os botões são pelo índice em `rotulos`.
 * `type`, e não `interface`, para caber no `futuro` guardado como veio.
 */
export type CombinacaoDoPuzzle =
  | { tipo: 'combinacao'; forma: 'numeros'; resposta: number[] }
  | { tipo: 'combinacao'; forma: 'simbolos'; resposta: SimboloDaRoda[] }
  | { tipo: 'combinacao'; forma: 'relogio'; resposta: number }
  | { tipo: 'combinacao'; forma: 'botoes'; rotulos: string[]; resposta: number[] }
  /** A melodia em teclas (0 = Dó ... 12 = Dó agudo, `piano/piano.ts`); `nomesDasNotas` = os nomes nas teclas. */
  | { tipo: 'combinacao'; forma: 'piano'; resposta: number[]; nomesDasNotas: boolean; oitavas?: 1 | 2; bemois?: boolean }

/** O controle como o jogador o vê (lista branca do recorte): onde está, e o que está nele agora. */
export type CombinacaoNaVista = { x: number; y: number; s: number } & (
  /** `rodas` = o algarismo de cada roda; nos símbolos, o índice em `SIMBOLOS_DA_RODA`. */
  | { forma: 'numeros' | 'simbolos'; rodas: number[] }
  | { forma: 'relogio'; minutos: number }
  /** `total` = os toques da sequência (as luzes do v2); `certos` = quantos já acenderam. */
  | { forma: 'botoes'; rotulos: string[]; total: number; certos: number }
  /**
   * O piano não diz o tamanho da melodia nem quantas notas já valem (como nos
   * jogos). `tocadas` conta as notas tocadas por todos e `ultima` é a tecla da
   * mais recente: quem não tocou ouve a nota quando a conta muda.
   */
  | { forma: 'piano'; nomesDasNotas: boolean; tocadas: number; ultima: number | null; oitavas: 1 | 2; bemois: boolean; por: string | null }
)
