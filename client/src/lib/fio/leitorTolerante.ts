/**
 * LEITOR TOLERANTE (Fase 2 da arrumação, item 2): um campo OPCIONAL torto não derruba o pacote.
 *
 * - ausente: `undefined` (quem chama usa o padrão dele);
 * - presente e torto: `undefined` e um aviso no console, com a rota e o NOME do campo. Nunca o
 *   valor: ele pode trazer nome de jogador ou texto da mesa;
 * - lido: o valor.
 *
 * Campo OBRIGATÓRIO segue com quem chama: torto recusa aquele pacote, e só ele.
 * Antes, um opcional torto apagava o pacote inteiro (a caixa de reação da batalha sumia).
 */

/** Lê um campo opcional pelo leitor `ler` (`null` = torto). */
export type LerOpcional = <T>(campo: string, valor: unknown, ler: (valor: unknown) => T | null) => T | undefined

/** Um leitor de opcionais para a rota `rota` (ex.: `'jogador:snapshot'`), usada só no aviso. */
export function leitorTolerante(rota: string): LerOpcional {
  return (campo, valor, ler) => {
    if (valor === undefined) return undefined
    const lido = ler(valor)
    if (lido !== null) return lido
    avisarCampoIgnorado(rota, campo)
    return undefined
  }
}

/** O aviso do campo torto que ficou de fora. Só a rota e o nome do campo. */
export function avisarCampoIgnorado(rota: string, campo: string): void {
  console.warn(`[rede] ${rota}: o campo "${campo}" veio torto e foi ignorado; o resto do pacote vale.`)
}

/** Uma guarda (`valor is T`) como leitor: passou = o próprio valor; não passou = `null`. */
export function comoLeitor<T>(guarda: (valor: unknown) => valor is T): (valor: unknown) => T | null {
  return (valor) => (guarda(valor) ? valor : null)
}

/** Marca que só existe como `true` (ex.: `perfurante`, `batalha`): outro valor é torto. */
export function lerSoVerdadeiro(valor: unknown): true | null {
  return valor === true ? true : null
}
