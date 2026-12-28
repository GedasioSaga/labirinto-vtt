/**
 * O TREM QUANDO A LINHA MUDA (28/12/2026): o lugar dele é gravado pela lista de pontos, e cortar, emendar ou abrir uma curva muda a
 * lista. Aqui o mesmo lugar do chão vira o lugar na linha nova: o trem não pula nem fica fora do trilho. Pura.
 */
import type { MapData } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import type { Trem } from '../../types/mapa/trens'
import { cabeNaLinha } from './composicao'
import { caminhoDoTrem } from './fila'
import { ehVolta, linhaDoTrilho, lugarNaLinha, maisPerto, posDoS, sDaPos } from './linha'
import { percursoDoTrem } from './percurso'

export type LugarDoTrem = Pick<Trem, 'trilho' | 'pos' | 'sentido'>

/** Se a linha dele sumiu, até onde outra que mudou no mesmo passo o recebe, em casas. */
const ALCANCE_DA_OUTRA = 1.5
/** A linha que nasceu só leva o trem se estiver mais perto que a dele por esta folga (casas): o desvio nasce em cima da linha. */
const FOLGA_DA_PROPRIA = 0.25

/** Onde o trem fica quando as linhas passam de `antes` a `depois`. `null` = não há mais linha embaixo dele. */
export function acompanharALinha(antes: readonly Trilho[], depois: readonly Trilho[], onde: LugarDoTrem, grid: number): LugarDoTrem | null {
  const era = antes.find((t) => t.id === onde.trilho)
  const agora = depois.find((t) => t.id === onde.trilho)
  if (era === undefined) return agora === undefined ? null : onde
  if (agora === era) return onde
  const deAntes = new Map(antes.map((t) => [t.id, t]))
  const nasceu = (t: Trilho): boolean => !deAntes.has(t.id)
  const nenhumaNasceu = !depois.some(nasceu)
  // Com os mesmos pontos, o lugar na lista é o mesmo pedaço de linha, em outro canto do mapa: ele vai junto com ela.
  if (agora !== undefined && nenhumaNasceu && agora.pontos.length === era.pontos.length && ehVolta(agora) === ehVolta(era)) return onde
  const linhaDeAntes = linhaDoTrilho(era, grid)
  const daqui = lugarNaLinha(linhaDeAntes, sDaPos(linhaDeAntes, onde.pos))
  let melhor: { lugar: LugarDoTrem; distancia: number } | null = null
  for (const t of depois) {
    const candidata = t === agora || nasceu(t) || (agora === undefined && deAntes.get(t.id) !== t)
    // O trem guardado numa linha de outro tipo segue nela: cortada, ela ainda pode voltar a ser do dele.
    if (!candidata || (t !== agora && t.tipo !== era.tipo) || (t.piso ?? 0) !== (era.piso ?? 0)) continue
    const linha = linhaDoTrilho(t, grid)
    const perto = maisPerto(linha, daqui)
    if (perto === null || (agora === undefined && perto.distancia > ALCANCE_DA_OUTRA * grid)) continue
    const distancia = perto.distancia - (t === agora ? FOLGA_DA_PROPRIA * grid : 0)
    if (melhor !== null && distancia >= melhor.distancia) continue
    const mesmoRumo = Math.cos(lugarNaLinha(linha, perto.s).ang - daqui.ang) >= 0
    melhor = { lugar: { trilho: t.id, pos: posDoS(linha, perto.s), sentido: mesmoRumo ? onde.sentido : onde.sentido === 1 ? -1 : 1 }, distancia }
  }
  return melhor?.lugar ?? null
}

/** Há um trem que anda numa destas linhas e não passa pela escolhida? A ficha dela não o mostra: o mestre não teria como saber dele. */
export function temTremSoNasLigadas({ trilhos = [], trens = [], grid }: Pick<MapData, 'trilhos' | 'trens' | 'grid'>, escolhida: string, ligadas: ReadonlySet<string>): boolean {
  const daEscolhida = percursoDoTrem(trilhos, escolhida, grid)
  return trens.some((trem) => {
    const percurso = ligadas.has(trem.trilho) ? caminhoDoTrem(trilhos, trem, grid) : null
    return percurso !== null && percurso !== daEscolhida
  })
}

/** O trem que anda hoje ficaria sem por onde andar: a linha dele sai do mapa, ou muda de tipo. */
export function ficariaSemLinha({ trilhos = [], grid }: Pick<MapData, 'trilhos' | 'grid'>, depois: readonly Trilho[], trem: Trem): boolean {
  if (caminhoDoTrem(trilhos, trem, grid) === null) return false
  const onde = acompanharALinha(trilhos, depois, trem, grid)
  return onde === null || caminhoDoTrem(depois, { ...trem, ...onde }, grid) === null
}

/**
 * O primeiro trem que cabia na linha dele e não caberia mais. Apagar a linha inteira ou trocar o tipo dela não conta: aí o mestre quis
 * tirar o caminho, e o trem sai junto no mesmo Ctrl+Z.
 */
export function tremQueNaoCaberia({ trilhos = [], trens = [], grid }: Pick<MapData, 'trilhos' | 'trens' | 'grid'>, depois: readonly Trilho[]): Trem | null {
  const naoCaberia = (trem: Trem): boolean => {
    const antes = caminhoDoTrem(trilhos, trem, grid)
    if (antes === null || !cabeNaLinha(antes, trem.vagoes, grid)) return false
    const onde = acompanharALinha(trilhos, depois, trem, grid)
    const agora = onde === null ? null : caminhoDoTrem(depois, { ...trem, ...onde }, grid)
    return agora !== null && !cabeNaLinha(agora, trem.vagoes, grid)
  }
  return trens.find(naoCaberia) ?? null
}
