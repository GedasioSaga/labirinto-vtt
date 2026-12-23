import { NUMEROS_NO_DISCO_DO_COFRE } from '../../lib/fechaduras/tipos'

/** Uma combinação nova de `n` números do disco, sem o mesmo número duas vezes seguidas. */
export function combinacaoNova(n: number): number[] {
  const numeros: number[] = []
  while (numeros.length < n) {
    const numero = Math.floor(Math.random() * NUMEROS_NO_DISCO_DO_COFRE)
    if (numero !== numeros[numeros.length - 1]) numeros.push(numero)
  }
  return numeros
}
