/**
 * A ÁREA FEITA A DEDO (22/12/2026, Fila 8, item 32): o que o mestre mexeu casa a casa numa forma pronta. A máscara mora
 * DENTRO da forma (`aDedo` em `FormaDaArea`, `FormaDoAlcance` e `FormaDoAlvo`), e por isso a área do golpe, a zona e a
 * área presa à ficha a levam sem chave nova. Pura.
 */
import { isRecord } from '../lib/fio/validar'

/**
 * Uma casa contada da BORDA da ficha como se ela olhasse para o norte: `frente` > 0 é à frente, < 0 atrás, 0 na faixa do
 * corpo; `lado` > 0 à direita, < 0 à esquerda, 0 na faixa.
 */
export interface CasaADedo {
  frente: number
  lado: number
}

/** Resultado = (forma menos `furos`) mais `mais`; o furo vence. */
export interface AreaADedo {
  mais?: readonly CasaADedo[]
  furos?: readonly CasaADedo[]
  /** Só as casas de `mais` valem: a forma de base fica desligada. */
  so?: true
}

/** Teto de casas em cada lista. */
export const CASAS_A_DEDO_MAX = 64
/** Teto de |frente| e |lado|, em casas. */
export const DISTANCIA_A_DEDO_MAX = 20

function ehDistancia(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && Math.abs(valor) <= DISTANCIA_A_DEDO_MAX
}

/** As casas legíveis, sem repetir, até o teto. `comOCorpo`: a casa 0,0 (o corpo da ficha) vale nesta lista. */
function lerCasas(valor: unknown, comOCorpo: boolean): CasaADedo[] {
  if (!Array.isArray(valor)) return []
  const vistas = new Set<string>()
  const casas: CasaADedo[] = []
  for (const bruta of valor) {
    if (casas.length >= CASAS_A_DEDO_MAX) break
    if (!isRecord(bruta) || !ehDistancia(bruta.frente) || !ehDistancia(bruta.lado)) continue
    const chave = `${bruta.frente},${bruta.lado}`
    if (vistas.has(chave) || (!comOCorpo && bruta.frente === 0 && bruta.lado === 0)) continue
    vistas.add(chave)
    casas.push({ frente: bruta.frente, lado: bruta.lado })
  }
  return casas
}

/**
 * Tolerante (arquivo e fio): casa torta ou repetida sai, acima do teto corta, vazia = `undefined`. O corpo da ficha só
 * vale em `furos` (a explosão com o meio livre).
 */
export function lerAreaADedo(valor: unknown): AreaADedo | undefined {
  if (!isRecord(valor)) return undefined
  const mais = lerCasas(valor.mais, false)
  const furos = lerCasas(valor.furos, true)
  if (mais.length === 0 && furos.length === 0) return undefined
  return {
    ...(mais.length > 0 ? { mais } : {}),
    ...(furos.length > 0 ? { furos } : {}),
    // "Só estas" sem nenhuma casa apagaria a área inteira: só vale com casas.
    ...(valor.so === true && mais.length > 0 ? { so: true } : {}),
  }
}
