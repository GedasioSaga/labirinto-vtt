/**
 * As casas vistas em quadras de 4 ou de 16: a resposta rápida a "ela conhece algo por aqui?" (`lib/nevoa/ondeConhece.ts`).
 */
import { BYTES_DA_LINHA, colunaDoBloco, LADO_DO_BLOCO, linhaDoBloco, type Exploration } from './formaDaMemoria'

const CASAS_DA_QUADRA = 4
const QUADRAS_NO_LADO = LADO_DO_BLOCO / CASAS_DA_QUADRA
const LINHA_CHEIA = 0xffff

/** O bloco não muda no lugar: as quadras dele são contadas uma vez só. */
const porBloco = new WeakMap<Uint8Array, Uint16Array>()

/** As quadras de quatro casas do bloco com algo visto: um número por linha de quadras, um bit por quadra. */
function quadrasDoBloco(bloco: Uint8Array): Uint16Array {
  const prontas = porBloco.get(bloco)
  if (prontas !== undefined) return prontas
  const quadras = new Uint16Array(QUADRAS_NO_LADO)
  for (let i = 0; i < bloco.length; i += 1) {
    const byte = bloco[i]
    if (byte === 0) continue
    const duas = ((byte & 0x0f) === 0 ? 0 : 1) | ((byte & 0xf0) === 0 ? 0 : 2)
    quadras[Math.floor(i / (BYTES_DA_LINHA * CASAS_DA_QUADRA))] |= duas << (2 * (i % BYTES_DA_LINHA))
  }
  porBloco.set(bloco, quadras)
  return quadras
}

/** Chama `visit` para as quadras de `casas` casas de lado com alguma casa vista, e nenhuma a mais: linha, primeira e última coluna (incluída). */
export function paraCadaQuadraVista({ blocos }: Pick<Exploration, 'blocos'>, casas: 4 | 16, visit: (linha: number, de: number, ate: number) => void): void {
  const porQuadra = casas / CASAS_DA_QUADRA
  for (const [chave, bloco] of blocos) {
    const [x0, y0] = [(colunaDoBloco(chave) * LADO_DO_BLOCO) / casas, (linhaDoBloco(chave) * LADO_DO_BLOCO) / casas]
    quadrasDoBloco(bloco).forEach((quadras, j) => {
      const linha = y0 + Math.floor(j / porQuadra)
      if (quadras === LINHA_CHEIA) return visit(linha, x0, x0 + QUADRAS_NO_LADO / porQuadra - 1)
      for (let i = 0; i < QUADRAS_NO_LADO; i += 1) {
        if ((quadras & (1 << i)) === 0) continue
        const coluna = x0 + Math.floor(i / porQuadra)
        visit(linha, coluna, coluna)
      }
    })
  }
}
