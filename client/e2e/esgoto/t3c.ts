/**
 * T3c do esgoto abandonado (plano 10, seção 6, linha T3c): puzzles de tela e fechaduras nas portas.
 *
 * Decisão 1 do plano (puzzles de tela nas portas): o dono não respondeu; vale o "sim" recomendado, como decisão do
 * Claude (20/12). Os puzzles são peças do app (`src/puzzles/`), com semente fixa; cada um ganha um nome pelo lugar e
 * um aviso ao lado que diz o que abre (a jogadora cega se perdeu em nomes iguais). Os painéis de manômetros ganham a
 * placa que diz o que mostram: seguem sem automação, à mão até a T3b.
 *
 * Na busca (`busca.ts`), estas portas contam como resolvidas em qualquer cenário: puzzle de tela e fechadura não
 * dependem da água nem do estado. O tempo delas entra pelo piso (`piso-de-tempo.ts`), que conta peças.
 */
import type { DificuldadeDaFechadura, TipoDeFechadura } from '../../src/lib/fechaduras/tipos'
import { bolinhaPadrao } from '../../src/puzzles/bolinha/bolinha'
import { deslizantesPadrao } from '../../src/puzzles/deslizantes/deslizantes'
import { espelhosPadrao } from '../../src/puzzles/espelhos/espelhos'
import { giratoriasPadrao } from '../../src/puzzles/giratorias/giratorias'
import { interruptoresPadrao } from '../../src/puzzles/interruptores/interruptores'
import type { Puzzle } from '../../src/puzzles/tipos'
import type { MapData } from '../../src/types/map'
import { CASA, mudarPorta, pino } from './geometria'
import { comDesafioDePuzzle, puzzleComFuturo } from './pecasDaT1b'

/** Prefixo dos ids dos desafios da T3c (a busca e o aceite acham as portas por ele). */
export const PREFIXO_DA_T3C = 't3c-'
/** Quanto o puzzle e o aviso entram na sala (casas), e quanto se afastam do vão para o lado. */
const PARA_DENTRO = 1.3
const PARA_O_LADO = 0.9

interface PuzzleNaPorta {
  id: string
  nome: string
  puzzle: () => Puzzle
  /** O meio da porta, em casas. */
  porta: readonly [number, number]
  /** A sala do lado de quem chega: lá ficam o puzzle e o aviso. */
  sala: string
  aviso: string
  /** Afastamento do vão para o lado (casas), quando o padrão deixa os rótulos em cima de outros (T3d, 20/12). */
  lado?: number
}

/** 9 puzzles: 2 no centro, 2 no Mercado, 1 na Montante, 2 na Fornalha, 1 nas Eclusas e 1 no Rio de Baixo. */
const PUZZLES: readonly PuzzleNaPorta[] = [
  { id: 'blocos-da-cisterna', nome: 'Blocos da galeria da cisterna', puzzle: () => puzzleComFuturo('Blocos da galeria da cisterna', deslizantesPadrao(31)), porta: [68, 49], sala: 'a-gal-cisterna', aviso: 'Blocos deslizantes. Abrem a cisterna.' },
  { id: 'espelhos-da-juncao', nome: 'Espelhos da câmara de junção', puzzle: () => puzzleComFuturo('Espelhos da câmara de junção', espelhosPadrao(37)), porta: [79, 36], sala: 'h-juncao', aviso: 'Espelhos. Abrem a passagem leste.' },
  { id: 'bolinha-do-capataz', nome: 'Bolinha da casa do capataz', puzzle: () => puzzleComFuturo('Bolinha da casa do capataz', bolinhaPadrao(41)), porta: [42, 8], sala: 'm-casa', aviso: 'Labirinto de bolinha. Abre o escritório.' },
  { id: 'canos-da-enfermaria', nome: 'Canos da porta da enfermaria', puzzle: () => puzzleComFuturo('Canos da porta da enfermaria', giratoriasPadrao(43)), porta: [31, 15], sala: 'm-praca', aviso: 'Canos giratórios. Abrem a enfermaria.' },
  { id: 'fusiveis-das-reguas', nome: 'Fusíveis da sala das réguas', puzzle: () => puzzleComFuturo('Fusíveis da sala das réguas', interruptoresPadrao(47)), porta: [104, 12], sala: 'n-reguas', aviso: 'Fusíveis. Abrem a sala do portão.', lado: 1.6 },
  { id: 'canos-do-carvao', nome: 'Canos do corredor do carvão', puzzle: () => puzzleComFuturo('Canos do corredor do carvão', giratoriasPadrao(53)), porta: [34, 31], sala: 'o-corredor', aviso: 'Canos giratórios. Abrem a casa das máquinas.' },
  { id: 'blocos-do-resfriamento', nome: 'Blocos do canal do resfriamento', puzzle: () => puzzleComFuturo('Blocos do canal do resfriamento', deslizantesPadrao(59)), porta: [34, 44], sala: 'o-resfriamento', aviso: 'Blocos deslizantes. Abrem o desvio.' },
  { id: 'fusiveis-da-galeria-leste', nome: 'Fusíveis da galeria das Eclusas', puzzle: () => puzzleComFuturo('Fusíveis da galeria das Eclusas', interruptoresPadrao(61)), porta: [108, 35], sala: 'e-galeria', aviso: 'Fusíveis. Abrem a sala do relógio.' },
  { id: 'espelhos-da-casa-do-dreno', nome: 'Espelhos da porta da casa do dreno', puzzle: () => puzzleComFuturo('Espelhos da porta da casa do dreno', espelhosPadrao(67)), porta: [56, 89], sala: 'r-gruta', aviso: 'Espelhos. Abrem a casa da comporta.', lado: 1.6 },
]

/** O nome curto do aviso (12 palavras por pino, nome e texto juntos). */
const LUGAR_DO_AVISO: Readonly<Record<string, string>> = {
  'blocos-da-cisterna': 'cisterna',
  'espelhos-da-juncao': 'junção',
  'bolinha-do-capataz': 'escritório',
  'canos-da-enfermaria': 'enfermaria',
  'fusiveis-das-reguas': 'réguas',
  'canos-do-carvao': 'carvão',
  'blocos-do-resfriamento': 'resfriamento',
  'fusiveis-da-galeria-leste': 'galeria leste',
  'espelhos-da-casa-do-dreno': 'casa do dreno',
}

interface FechaduraNaPorta {
  porta: string
  tipo: TipoDeFechadura
  dificuldade: DificuldadeDaFechadura
  /** O nome da porta pelo lugar (a jogadora cega não sabia qual era qual). */
  dica: string
}

/** 6 fechaduras: Mercado, Montante, Fornalha, Eclusas e 2 descidas do Rio de Baixo (a do vertedouro fica livre). */
export const FECHADURAS_DA_T3C: readonly FechaduraNaPorta[] = [
  { porta: 'porta-m-7', tipo: 'lockpick', dificuldade: 'normal', dica: 'Porta oeste da casa do capataz.' },
  { porta: 'porta-n-3', tipo: 'lockpick', dificuldade: 'normal', dica: 'Porta da galeria para o portão.' },
  { porta: 'porta-o-vapor', tipo: 'arrombar', dificuldade: 'normal', dica: 'Porta emperrada do corredor do vapor.' },
  { porta: 'porta-e-2', tipo: 'lockpick', dificuldade: 'normal', dica: 'Porta do ninho para o pátio.' },
  { porta: 'porta-r-1', tipo: 'lockpick', dificuldade: 'normal', dica: 'Porta da escada dos fungos.' },
  { porta: 'porta-r-3', tipo: 'arrombar', dificuldade: 'normal', dica: 'Porta da rampa do lodo.' },
]

/** As placas dos painéis de manômetros: o que cada um mostra (nenhum comanda nada até a T3b). */
const PLACAS_DOS_PAINEIS: ReadonlyArray<readonly [id: string, x: number, y: number, nome: string, texto: string]> = [
  ['placa-do-painel-das-bombas', 6, 42.2, 'Painel das bombas', 'Manômetros das bombas. Só mostram.'],
  ['placa-do-painel-do-dreno', 61, 86.8, 'Painel do dreno', 'Manômetros do leito. Só mostram.'],
  ['placa-da-regua-oeste', 96, 11.8, 'Régua da parede oeste', 'Marca o nível da água. Só mostra.'],
  ['placa-da-regua-leste', 102, 11.8, 'Régua da parede leste', 'Marca o nível da água. Só mostra.'],
  // Os 3 manômetros da junção (a jogadora cega achou os 3 com o mesmo nome): um nome por posição.
  ['placa-do-manometro-oeste', 69, 38.7, 'Manômetro oeste da junção', 'Pressão do coletor. Só mostra.'],
  ['placa-do-manometro-do-meio', 71.3, 41, 'Manômetro do meio da junção', 'Pressão do coletor. Só mostra.'],
  ['placa-do-manometro-leste', 77.3, 40.5, 'Manômetro leste da junção', 'Pressão do coletor. Só mostra.'],
]

function portaEm(mapa: MapData, x: number, y: number): MapData['walls'][number] {
  const achada = mapa.walls.find((w) => w.door && Math.hypot((w.x1 + w.x2) / 2 - x * CASA, (w.y1 + w.y2) / 2 - y * CASA) < CASA * 0.6)
  if (!achada) throw new Error(`nenhuma porta em (${x}, ${y})`)
  return achada
}

function noPoligono(px: number, py: number, pontos: readonly { x: number; y: number }[]): boolean {
  let sim = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) sim = !sim
  }
  return sim
}

function area(pontos: readonly { x: number; y: number }[]): number {
  let s = 0
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) s += (pontos[j].x + pontos[i].x) * (pontos[j].y - pontos[i].y)
  return Math.abs(s / 2)
}

/**
 * Dois pontos (o puzzle e o aviso) do lado `salaId` da porta, um de cada lado do vão. Conta a MENOR sala que contém o
 * ponto (como a busca): o escritório fica dentro da casa do capataz, e o retângulo da casa punha o puzzle da bolinha
 * do lado de dentro da porta que ele abre (achado da T3d, 20/12).
 */
function pontosNoLado(mapa: MapData, w: MapData['walls'][number], salaId: string, afastamento = PARA_O_LADO): [{ x: number; y: number }, { x: number; y: number }] {
  if (!mapa.regions.some((r) => r.id === salaId)) throw new Error(`sala ${salaId} não existe`)
  const dentro = (p: { x: number; y: number }): boolean => {
    const contem = mapa.regions.filter((r) => noPoligono(p.x * CASA, p.y * CASA, r.points))
    const menor = contem.reduce<(typeof contem)[number] | null>((m, r) => (m === null || area(r.points) < area(m.points) ? r : m), null)
    return menor?.id === salaId
  }
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  const tx = (w.x2 - w.x1) / comprimento
  const ty = (w.y2 - w.y1) / comprimento
  const cx = (w.x1 + w.x2) / 2 / CASA
  const cy = (w.y1 + w.y2) / 2 / CASA
  for (const lado of [1, -1]) {
    const nx = -ty * lado
    const ny = tx * lado
    const puzzle = { x: cx + nx * PARA_DENTRO + tx * afastamento, y: cy + ny * PARA_DENTRO + ty * afastamento }
    const aviso = { x: cx + nx * PARA_DENTRO - tx * afastamento, y: cy + ny * PARA_DENTRO - ty * afastamento }
    if (dentro(puzzle) && dentro(aviso)) return [puzzle, aviso]
  }
  throw new Error(`nenhum lado da porta ${w.id} cai em ${salaId}`)
}

function puzzlesNasPortas(mapa: MapData): MapData {
  let m = mapa
  for (const p of PUZZLES) {
    const w = portaEm(m, p.porta[0], p.porta[1])
    const [ondePuzzle, ondeAviso] = pontosNoLado(m, w, p.sala, p.lado)
    m = mudarPorta(m, w.id, { locked: true, open: false })
    m = comDesafioDePuzzle(m, `${PREFIXO_DA_T3C}${p.id}`, p.puzzle(), ondePuzzle.x, ondePuzzle.y, w.id)
    m = pino(m, `aviso-${p.id}`, ondeAviso.x, ondeAviso.y, 'interrogacao', `Aviso: ${LUGAR_DO_AVISO[p.id]}`, p.aviso)
  }
  return m
}

function fechadurasNasPortas(mapa: MapData): MapData {
  return FECHADURAS_DA_T3C.reduce((m, f) => mudarPorta(m, f.porta, { locked: true, open: false, fechadura: { tipo: f.tipo, dificuldade: f.dificuldade, dica: f.dica } }), mapa)
}

function placasDosPaineis(mapa: MapData): MapData {
  return PLACAS_DOS_PAINEIS.reduce((m, [id, x, y, nome, texto]) => pino(m, id, x, y, 'interrogacao', nome, texto), mapa)
}

export function montarT3c(mapa: MapData): MapData {
  return placasDosPaineis(fechadurasNasPortas(puzzlesNasPortas(mapa)))
}
