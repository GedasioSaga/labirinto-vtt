/** A luz viva da cena e a forma de cada luz (goal de 22/12/2026, itens 10, 11 e 13). Lidas em `lib/luzViva.ts`. */

import type { EfeitoComValor } from './pocas'

/** Os efeitos novos da luz. Parte ausente = desligada, como antes do campo. */
export interface LuzViva {
  /** Perto da chama a madeira e a pedra ganham cor. %, 0 a 100. */
  realce?: EfeitoComValor
  /** O brilho macio em volta de cada chama. %, 0 a 100. */
  brilho?: EfeitoComValor
  /** O claro da janela no chão, conforme o sol. %, 0 a 100. */
  janelas?: EfeitoComValor
  /** Trocar Dia/Tarde/Noite passa aos poucos. Segundos, 1 a 20. */
  anoitecer?: EfeitoComValor
}

/** A forma da luz. Campo ausente = a luz redonda de sempre. Objeto vazio não é gravado. */
export interface FormaDaLuz {
  /** Raio claro, em % de `Light.radius` (5 a 100); dali até o raio a luz é fraca. Ausente = a queda de sempre. */
  claro?: number
  /** Abertura do cone em graus (10 a 350). Ausente = círculo. */
  cone?: number
  /** Para onde o meio do cone aponta, em graus, 0 = leste, sentido horário da tela (0 a 359). Só com `cone`. */
  giro?: number
}
