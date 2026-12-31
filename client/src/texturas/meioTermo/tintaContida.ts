/**
 * A TINTA DO MESTRE no traço Meio-Termo (30/12/2026): qualquer cor que ele escolha entra no desenho por código com a saturação e o claro contidos
 * (`docs/design/ESTILO-DO-RPG.md`), para o vermelho vivo não gritar no mapa nem o branco puro estourar a luz da pedra. O matiz fica o dele.
 */
import type { Rgb } from '../ruido'

const SATURACAO_MAXIMA = 0.62
const CLARO_MAXIMO = 228
const CLARO_MINIMO = 34

/** `#rrggbb` para a cor do desenho. */
export function tintaContida(cor: string): Rgb {
  const n = Number.parseInt(cor.slice(1), 16)
  const canais = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const maior = Math.max(...canais)
  const menor = Math.min(...canais)
  // A saturação do HSV: (maior - menor) / maior. Acima do teto, os canais de baixo sobem na mesma proporção.
  const saturacao = maior === 0 ? 0 : (maior - menor) / maior
  const aperto = saturacao > SATURACAO_MAXIMA ? SATURACAO_MAXIMA / saturacao : 1
  const claro = Math.min(CLARO_MAXIMO, Math.max(CLARO_MINIMO, maior))
  const [r, g, b] = canais.map((c) => Math.round(((maior - (maior - c) * aperto) / Math.max(1, maior)) * claro))
  return maior === 0 ? [CLARO_MINIMO, CLARO_MINIMO, CLARO_MINIMO] : [r, g, b]
}
