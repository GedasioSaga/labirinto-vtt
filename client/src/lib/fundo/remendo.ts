/**
 * O REMENDO DA IMAGEM (22/12/2026, item 27b): o quarto de casa que a jogadora vê mas cujo desenho contaria um segredo sai
 * com o desenho de um chão que ela já conhece. Um buraco, ou uma cor lisa, mostraria onde está a sala secreta. Pura.
 *
 * Copia em bloco: o mesmo passo, em casas inteiras, serve a vários quartos vizinhos, e o ladrilho e a tábua continuam na linha.
 */
import { QUARTOS_POR_CASA, type GradeDeQuartos } from './quartosDeCasa'

/** Um passo em casas: de onde vem o desenho, contado a partir do quarto tapado. */
export interface Passo {
  readonly dc: number
  readonly dl: number
}

/** Até onde se procura um bloco de chão, em casas. */
const ALCANCE_DO_BLOCO = 12
/** Até onde se procura um quarto solto, em quartos. */
const ALCANCE_DO_SOLTO = 64
/** Para escolher o passo basta uma amostra dos quartos por tapar. */
const AMOSTRA = 240

/** Os passos possíveis, do mais perto ao mais longe. */
const PASSOS: readonly Passo[] = (() => {
  const passos: Passo[] = []
  for (let dl = -ALCANCE_DO_BLOCO; dl <= ALCANCE_DO_BLOCO; dl += 1) {
    for (let dc = -ALCANCE_DO_BLOCO; dc <= ALCANCE_DO_BLOCO; dc += 1) if (dc !== 0 || dl !== 0) passos.push({ dc, dl })
  }
  return passos.sort((a, b) => Math.hypot(a.dc, a.dl) - Math.hypot(b.dc, b.dl))
})()

export interface PedidoDeRemendo {
  readonly grade: GradeDeQuartos
  /** Os quartos por tapar. */
  readonly alvos: readonly number[]
  /** Chão conhecido, longe de segredo e de parede, e parecido com o que há em volta (`aparencia.ts`). */
  readonly bom: (quarto: number) => boolean
  /** Conhecido e longe de segredo, mesmo com parede: só quando não há `bom`. */
  readonly serve: (quarto: number) => boolean
  /** Os passos já usados neste mapa: o remendo que cresce continua do mesmo lugar. */
  readonly passosUsados: readonly Passo[]
}

export interface Remendos {
  /** Quarto tapado e o quarto de onde vem o desenho. Quem ficou de fora não tem ainda chão conhecido por perto. */
  readonly fontes: ReadonlyMap<number, number>
  readonly passosUsados: readonly Passo[]
}

function deslocado(quarto: number, { dc, dl }: Passo, grade: GradeDeQuartos): number | null {
  const coluna = (quarto % grade.colunas) + dc * QUARTOS_POR_CASA
  const linha = Math.floor(quarto / grade.colunas) + dl * QUARTOS_POR_CASA
  return coluna < 0 || linha < 0 || coluna >= grade.colunas || linha >= grade.linhas ? null : linha * grade.colunas + coluna
}

/** O quarto que serve mais perto, em anéis cada vez maiores. */
function quartoSoltoMaisPerto(quarto: number, grade: GradeDeQuartos, serve: (quarto: number) => boolean): number | null {
  const coluna = quarto % grade.colunas
  const linha = Math.floor(quarto / grade.colunas)
  for (let raio = 1; raio <= ALCANCE_DO_SOLTO; raio += 1) {
    for (let dl = -raio; dl <= raio; dl += 1) {
      const saltar = Math.abs(dl) === raio ? 1 : raio * 2
      for (let dc = -raio; dc <= raio; dc += saltar) {
        const [c, l] = [coluna + dc, linha + dl]
        if (c >= 0 && l >= 0 && c < grade.colunas && l < grade.linhas && serve(l * grade.colunas + c)) return l * grade.colunas + c
      }
    }
  }
  return null
}

export function escolherRemendos({ grade, alvos, bom, serve, passosUsados }: PedidoDeRemendo): Remendos {
  const fontes = new Map<number, number>()
  const usados = [...passosUsados]
  let faltam = [...alvos]
  const copiar = (passo: Passo): void => {
    faltam = faltam.filter((alvo) => {
      const fonte = deslocado(alvo, passo, grade)
      if (fonte === null || !bom(fonte)) return true
      fontes.set(alvo, fonte)
      return false
    })
  }
  usados.forEach(copiar)
  while (faltam.length > 0) {
    const amostra = faltam.filter((_, i) => i % Math.ceil(faltam.length / AMOSTRA) === 0)
    let melhor: Passo | null = null
    let tapados = 0
    for (const passo of PASSOS) {
      const quantos = amostra.filter((alvo) => {
        const fonte = deslocado(alvo, passo, grade)
        return fonte !== null && bom(fonte)
      }).length
      if (quantos > tapados) [melhor, tapados] = [passo, quantos]
      if (tapados === amostra.length) break
    }
    if (melhor === null) break
    usados.push(melhor)
    copiar(melhor)
  }
  for (const alvo of faltam) {
    const fonte = quartoSoltoMaisPerto(alvo, grade, bom) ?? quartoSoltoMaisPerto(alvo, grade, serve)
    if (fonte !== null) fontes.set(alvo, fonte)
  }
  return { fontes, passosUsados: usados }
}
