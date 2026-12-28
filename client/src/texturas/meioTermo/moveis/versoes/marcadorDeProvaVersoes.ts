/** As versões do MARCADOR DE PROVA (28/12/2026): o número. A 1ª, o 1, é o desenho de `../marcadorDeProva.ts`. */
import { montarMarcador } from '../marcadorDeProva'
import type { VersoesDesenhadas } from '.'

const NUMEROS = Array.from({ length: 19 }, (_, i) => i + 2)

export const versoesDoMarcadorDeProva: VersoesDesenhadas = Object.fromEntries(NUMEROS.map((n) => [String(n), montarMarcador(n)]))
