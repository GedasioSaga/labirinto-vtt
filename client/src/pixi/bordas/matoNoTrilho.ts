/**
 * O MATO QUE CAI NO TRILHO NÃO É DESENHADO (28/12/2026): a peça da beira com o meio em cima do leito ou da ponte some daquela tela. É só
 * desenho, com os blocos de trilho que a própria tela já tem: a conta da mesa não sabe de trilho nenhum, e por isso a falta de uma peça
 * nunca aponta uma linha que a jogadora não vê. Pura.
 */
import { lerBlocoDeTrilhos, lugarDoBloco, type DormenteDoTrilho } from '../../regras/ferrovia/blocoDeTrilhos'
import { comprimentoDoDormente, ENTRE_DORMENTES, larguraDoLeito } from '../../regras/ferrovia/tabelas'
import type { BlocoDeTrilhos } from '../../types/mapa/ferrovia'

/** O quanto o leito passa do dormente, dos dois lados juntos, em casas: igual em qualquer bitola. */
const SOBRA_DO_LEITO = larguraDoLeito(1) - comprimentoDoDormente(1)

/** Os blocos de trilho que podem tocar o bloco `id`: o mesmo lugar e os oito em volta. */
export function trilhosEmVolta(trilhos: ReadonlyMap<string, BlocoDeTrilhos>, id: string): BlocoDeTrilhos[] {
  const lugar = trilhos.size === 0 ? null : lugarDoBloco(id)
  if (lugar === null) return []
  const saida: BlocoDeTrilhos[] = []
  for (let y = lugar[1] - 1; y <= lugar[1] + 1; y += 1) {
    for (let x = lugar[0] - 1; x <= lugar[0] + 1; x += 1) {
      const bloco = trilhos.get(`${x},${y}`)
      if (bloco !== undefined) saida.push(bloco)
    }
  }
  return saida
}

/** A pergunta "este ponto cai no leito?", preparada uma vez por bloco. */
export function noLeitoDos(blocos: readonly BlocoDeTrilhos[], grid: number): (p: { x: number; y: number }) => boolean {
  const dormentes: DormenteDoTrilho[] = blocos.flatMap((b) => lerBlocoDeTrilhos(b, grid).dormentes)
  return ({ x, y }) =>
    dormentes.some((d) => {
      const [cos, sen, dx, dy] = [Math.cos(d.ang), Math.sin(d.ang), x - d.x, y - d.y]
      return Math.abs(cos * dx + sen * dy) <= ENTRE_DORMENTES * grid && Math.abs(cos * dy - sen * dx) <= ((d.comp + SOBRA_DO_LEITO) / 2) * grid
    })
}
