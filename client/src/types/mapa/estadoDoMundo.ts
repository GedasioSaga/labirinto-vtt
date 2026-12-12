/** ESTADO DO MUNDO: a regra 'depende de' e os efeitos em porta, zona e luz (saíram do `types/map.ts`, Fase 3). */

/**
 * ESTADO DO MUNDO — "depende de": o efeito deste elemento para cada valor de um
 * estado da aventura (`Adventure.estados`). Valor sem entrada = o elemento não
 * muda. Lista, e não objeto: o valor é texto do mestre, e `efeitos["constructor"]`
 * num objeto leria o protótipo.
 */
export interface RegraDeEstado<E extends string> {
  estadoId: string
  efeitos: EfeitoDeEstado<E>[]
}

export interface EfeitoDeEstado<E extends string> {
  valor: string
  efeito: E
}

export type EfeitoNaPorta = 'aberta' | 'fechada' | 'trancada'
export type EfeitoNaZona = 'oculta' | 'revelada'
export type EfeitoNaLuz = 'acesa' | 'apagada'
