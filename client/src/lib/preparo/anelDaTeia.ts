import type { Ponto } from './posicoesDaTeia'

/** Os lugares em volta de um rosto, para trazer os ligados a ele para perto: um anel, ou mais de um se não couberem. */
export function anelEmVolta(centro: Ponto, ids: readonly string[]): Map<string, Ponto> {
  const lugares = new Map<string, Ponto>()
  // Um ou dois ficam aos lados: a parede é mais larga que alta, e o nome do fio cabe deitado.
  const comeco = ids.length <= 2 ? 0 : -Math.PI / 2
  for (let anel = 0, feitos = 0; feitos < ids.length; anel += 1) {
    const raioX = 270 + anel * 170
    const raioY = 205 + anel * 145
    const cabem = Math.min(ids.length - feitos, 8 + anel * 6)
    for (let i = 0; i < cabem; i += 1, feitos += 1) {
      // O segundo anel fica nos vãos do primeiro: atrás de um rosto o fio passaria por cima dele.
      const angulo = comeco + (anel % 2) * (Math.PI / 8) + (i / cabem) * Math.PI * 2
      const id = ids[feitos]
      if (id !== undefined) lugares.set(id, { x: centro.x + Math.cos(angulo) * raioX, y: centro.y + Math.sin(angulo) * raioY })
    }
  }
  return lugares
}

/** "Juntar em volta": o lugar emprestado de cada ligado, para o lado do anel em que ele já estava. O do meio não sai do lugar. */
export function juntarEmVolta(id: string, ligados: Iterable<string>, lugares: ReadonlyMap<string, Ponto>): Map<string, Ponto> {
  const centro = lugares.get(id)
  if (centro === undefined) return new Map()
  const rumo = (outro: string) => {
    const { x, y } = lugares.get(outro) ?? centro
    return (Math.atan2(y - centro.y, x - centro.x) + Math.PI * 2.5) % (Math.PI * 2)
  }
  return anelEmVolta(centro, [...ligados].sort((a, b) => rumo(a) - rumo(b) || (a < b ? -1 : 1)))
}
