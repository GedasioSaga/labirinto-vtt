/**
 * OS RISCOS do desenho provisório de um móvel da arte nova (22/12/2026), em frações da meia pegada (-1 a 1): a linha
 * quebrada e o anel. O mapa os mostra enquanto a imagem não fica pronta, e o painel, no ícone da peça.
 */
export type Risco =
  | { readonly pontos: readonly (readonly [x: number, y: number])[] }
  | { readonly centro: readonly [x: number, y: number]; readonly raio: readonly [x: number, y: number] }

/** Um traço reto, no centro do móvel (a mesma forma de `Traco`, em `pecasNovas.ts`). */
interface Segmento {
  x1: number
  y1: number
  x2: number
  y2: number
}

const LADOS_DO_ANEL = 16

/** A linha que passa pelos pontos, dados em pares: `linha(x, y, x, y...)`. */
export function linha(...coordenadas: readonly number[]): Risco {
  const pontos: [number, number][] = []
  for (let i = 0; i + 1 < coordenadas.length; i += 2) pontos.push([coordenadas[i], coordenadas[i + 1]])
  return { pontos }
}

export function anel(x: number, y: number, raioX: number, raioY: number): Risco {
  return { centro: [x, y], raio: [raioX, raioY] }
}

function pontosDoRisco(risco: Risco): readonly (readonly [number, number])[] {
  if ('pontos' in risco) return risco.pontos
  const { centro, raio } = risco
  return Array.from({ length: LADOS_DO_ANEL + 1 }, (_, i): readonly [number, number] => {
    const angulo = (i / LADOS_DO_ANEL) * Math.PI * 2
    return [centro[0] + Math.cos(angulo) * raio[0], centro[1] + Math.sin(angulo) * raio[1]]
  })
}

/** Os riscos no tamanho da peça: os pontos de cada linha, em torno do centro. */
export function linhasDosRiscos(riscos: readonly Risco[], largura: number, altura: number): (readonly [x: number, y: number])[][] {
  return riscos.map((risco) => pontosDoRisco(risco).map(([x, y]): readonly [number, number] => [(x * largura) / 2, (y * altura) / 2]))
}

/** Os mesmos riscos em traços retos, como o mapa desenha o provisório. */
export function tracosDosRiscos(riscos: readonly Risco[], largura: number, altura: number): Segmento[] {
  return linhasDosRiscos(riscos, largura, altura).flatMap((pontos) => pontos.slice(1).map(([x2, y2], i) => ({ x1: pontos[i][0], y1: pontos[i][1], x2, y2 })))
}
