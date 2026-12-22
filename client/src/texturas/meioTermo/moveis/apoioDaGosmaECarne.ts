/**
 * APOIO DA GOSMA, DA CARNE E DO NINHO (22/12/2026, família "Gosma, carne e ninho" do item 16 do goal): as duas contas que o
 * cubo de gosma, o ovo de bicho, o ninho, a gosma derramada e as veias repetem em cada ponto da pintura.
 */

/** A distância até a origem. `Math.hypot` cuida de estouro que aqui não existe e custa muitas vezes mais; esta roda milhões de vezes por desenho. */
export const norma = (x: number, y: number): number => Math.sqrt(x * x + y * y)

/** A beira nítida: 1 para dentro da distância zero, 0 para fora, com um pixel de passagem na escala da imagem. */
export function firme(d: number, escala: number): number {
  const t = 0.5 - d * escala
  return t < 0 ? 0 : t > 1 ? 1 : t
}
