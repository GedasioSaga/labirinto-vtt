/**
 * Aceite da T3c (plano 10, seção 6, linha T3c): puzzles de tela e fechaduras nas portas. Conta por setor e por tipo,
 * confere os nomes (a jogadora cega achou 3 "painel de válvulas" iguais e 2 portas sem saber qual era qual), a placa
 * ao lado de cada painel de manômetros e as seções da cola. Só contagem: o caminho e o piso ficam nos testes T1b a T3.
 */
import { lerCombinacao } from '../../src/puzzles/combinacao'
import type { MapData } from '../../src/types/map'
import { casaDoPonto, fecharPortas, gradeDoMapa, type Grade } from './busca'
import { CASA } from './geometria'
import { analisar, CENARIOS, type Estado } from './provas'
import { PREFIXO_DA_T3D } from './pecasDaT3d'
import { FECHADURAS_DA_T3C, PREFIXO_DA_T3C } from './t3c'

export const META_DE_PUZZLES = 14
export const META_DE_FECHADURAS = 16
/** Mínimo por setor, de puzzles e de fechaduras; e o teto de um mesmo tipo de puzzle no setor. */
export const MINIMO_POR_SETOR = 2
export const TETO_DO_TIPO_NO_SETOR = 2
/** Os setores do plano: o centro é a fatia (H, A, B, C, S, D). */
export const SETORES = ['centro', 'm', 'n', 'o', 'e', 'r'] as const
export type Setor = (typeof SETORES)[number]
const LETRAS_DO_CENTRO = ['h', 'a', 'b', 'c', 's', 'd']
/** As seções de grupo da cola: as fechaduras novas e os painéis de manômetros (à mão até a T3b). */
export const SECOES_DE_GRUPO = ['As fechaduras da T3c', 'Os painéis de manômetros'] as const
/** Distância máxima (em casas) da placa que diz o que o painel é. */
const PLACA_PERTO = 2.5

export function setorDaSala(id: string): Setor | null {
  const letra = id.split('-')[0]
  if (LETRAS_DO_CENTRO.includes(letra)) return 'centro'
  return SETORES.find((s) => s === letra) ?? null
}

function salaNoPonto(grade: Grade, xPx: number, yPx: number): string | null {
  if (xPx < 0 || yPx < 0 || xPx >= grade.largura * CASA || yPx >= grade.altura * CASA) return null
  const indice = grade.salaDaCasa[casaDoPonto(grade, xPx, yPx)]
  return indice >= 0 ? grade.salas[indice].id : null
}

/** Os setores dos dois lados da porta (meia casa para cada lado da parede). */
function setoresDaPorta(grade: Grade, w: MapData['walls'][number]): Setor[] {
  const cx = (w.x1 + w.x2) / 2
  const cy = (w.y1 + w.y2) / 2
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  if (comprimento === 0) return []
  const nx = -(w.y2 - w.y1) / comprimento
  const ny = (w.x2 - w.x1) / comprimento
  const lados = [salaNoPonto(grade, cx + nx * CASA * 0.5, cy + ny * CASA * 0.5), salaNoPonto(grade, cx - nx * CASA * 0.5, cy - ny * CASA * 0.5)]
  const setores = lados.map((id) => (id === null ? null : setorDaSala(id))).filter((s): s is Setor => s !== null)
  return [...new Set(setores)]
}

/** O tipo do puzzle de tela (a forma junto, na combinação). */
function tipoDoPuzzle(d: NonNullable<MapData['desafios']>[number]): string {
  if (d.minigame.jogo !== 'puzzle') return d.minigame.jogo
  const futuro = d.minigame.puzzle.futuro
  if (futuro === undefined) return 'modelo'
  const combinacao = lerCombinacao(futuro)
  return combinacao === null ? futuro.tipo : `combinacao/${combinacao.forma}`
}

export interface ContagemDaT3c {
  puzzles: number
  fechaduras: number
  linhas: string[]
  setoresPobres: string[]
  tiposRepetidos: string[]
  nomesRepetidos: string[]
  paineisSemPlaca: string[]
  titulosDaCola: string[]
}

/**
 * A volta de cada porta da T3c (o "jeito" sem resolver): com tudo resolvido mas ESTA porta fechada, os passos até os
 * dois lados dela. Os dois lados alcançáveis = há outro caminho. Só informa (a cola diz o que vale).
 */
export function voltasDaT3c(mapa: MapData, estados: Estado[]): string[] {
  const a = analisar(mapa, estados)
  const portas = [...(mapa.desafios ?? []).filter((d) => d.id.startsWith(PREFIXO_DA_T3C)).map((d) => d.portaLigada), ...FECHADURAS_DA_T3C.map((f) => f.porta)]
  return portas
    .filter((id): id is string => id !== undefined)
    .map((id) => {
      const w = mapa.walls.find((x) => x.id === id)
      if (!w) return `${id}: porta não existe`
      const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
      const nx = (-(w.y2 - w.y1) / comprimento) * CASA * 1.5
      const ny = ((w.x2 - w.x1) / comprimento) * CASA * 1.5
      const cx = (w.x1 + w.x2) / 2
      const cy = (w.y1 + w.y2) / 2
      const { dist } = a.rodar(CENARIOS.tudo, [fecharPortas([id])])
      const lado = (x: number, y: number): string => `${salaNoPonto(a.grade, x, y) ?? '?'} ${dist[casaDoPonto(a.grade, x, y)]}`
      return `${id}: sem ela, ${lado(cx + nx, cy + ny)} | ${lado(cx - nx, cy - ny)}`
    })
}

function repetidos(nomes: string[]): string[] {
  return [...new Set(nomes.filter((n, i) => nomes.indexOf(n) !== i))]
}

export function contarT3c(mapa: MapData): ContagemDaT3c {
  const grade = gradeDoMapa(mapa)
  // Os desafios, o cofre dos selos e a janela da T3d são opcionais (prefixo `t3d-`): não contam como puzzle nem fechadura.
  const puzzles = (mapa.desafios ?? []).filter((d) => d.id !== 'eixo-mestre' && !d.id.startsWith(PREFIXO_DA_T3D))
  const portas = mapa.walls.filter((w) => w.door?.fechadura !== undefined && !w.id.startsWith(PREFIXO_DA_T3D))
  const linhas: string[] = []
  const setoresPobres: string[] = []
  const tiposRepetidos: string[] = []
  for (const setor of SETORES) {
    const doSetor = puzzles.filter((d) => d.lugar.tipo === 'ponto' && setorDaSala(salaNoPonto(grade, d.lugar.x, d.lugar.y) ?? '') === setor)
    const tipos = doSetor.map(tipoDoPuzzle)
    const fechadurasDoSetor = portas.filter((w) => setoresDaPorta(grade, w).includes(setor))
    linhas.push(`${setor}: ${doSetor.length} puzzles (${tipos.join(', ') || 'nenhum'}); ${fechadurasDoSetor.length} fechaduras (${fechadurasDoSetor.map((w) => w.door?.fechadura?.tipo).join(', ') || 'nenhuma'})`)
    if (doSetor.length < MINIMO_POR_SETOR) setoresPobres.push(`${setor}: ${doSetor.length} puzzles`)
    if (fechadurasDoSetor.length < MINIMO_POR_SETOR) setoresPobres.push(`${setor}: ${fechadurasDoSetor.length} fechaduras`)
    for (const tipo of new Set(tipos)) if (tipos.filter((t) => t === tipo).length > TETO_DO_TIPO_NO_SETOR) tiposRepetidos.push(`${setor}: ${tipo}`)
  }
  const porTipo = new Map<string, number>()
  for (const d of puzzles) porTipo.set(tipoDoPuzzle(d), (porTipo.get(tipoDoPuzzle(d)) ?? 0) + 1)
  linhas.push(`por tipo: ${[...porTipo].map(([t, n]) => `${t} ${n}`).join(', ')}`)
  const dicas = portas.map((w) => w.door?.fechadura?.dica).filter((d): d is string => d !== undefined)
  const nomesRepetidos = [...repetidos(puzzles.map((d) => d.nome)), ...repetidos(dicas)]
  const placas = mapa.pins.filter((p) => p.description.trim() !== '')
  const paineisSemPlaca = mapa.props
    .filter((p) => p.mobilia === 'painelDeValvulas')
    .filter((p) => !placas.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= PLACA_PERTO * CASA))
    .map((p) => p.id)
  const titulosDaCola = [...puzzles.filter((d) => d.id.startsWith(PREFIXO_DA_T3C)).map((d) => d.nome), ...SECOES_DE_GRUPO]
  return { puzzles: puzzles.length, fechaduras: portas.length, linhas, setoresPobres, tiposRepetidos, nomesRepetidos, paineisSemPlaca, titulosDaCola }
}
