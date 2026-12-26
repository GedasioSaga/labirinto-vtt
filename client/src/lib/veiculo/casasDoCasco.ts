/** O meio de cada casa que o casco de um veículo cobre: `tamanho` casas de lado, com o meio dele em `centro`. */
export function casasDoCasco(centro: { x: number; y: number }, tamanho: number, grid: number): { x: number; y: number }[] {
  const lado = Math.max(1, Math.floor(tamanho))
  const daBorda = (i: number): number => (i - (lado - 1) / 2) * grid
  return Array.from({ length: lado * lado }, (_, i) => ({ x: centro.x + daBorda(i % lado), y: centro.y + daBorda(Math.floor(i / lado)) }))
}
