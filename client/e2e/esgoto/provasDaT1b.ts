/**
 * Os aceites da T1b (plano 10, seção 6), sem navegador: (p1) Parte 1 com o Esgoto Parado, nenhuma válvula alcançável e
 * as engrenagens da etapa alcançáveis; (p2) Parte 2 (eixo completo e partida), todas as válvulas alcançáveis; (p3) o eixo
 * abre com as 6 peças e não com 5 (o motor do app) e só ele abre a sala de partida; (p4) o cofre na Parte 1; (p5) o teto
 * de palavras; e cada lista de efeitos tocada 2 vezes volta ao arquivo.
 */
import { aplicarEstadoNoMapa } from '../../src/lib/estadoDoMundo'
import { serializeMap } from '../../src/lib/mapFile'
import { agirNoPuzzle, progressoInicial } from '../../src/puzzles/motor'
import type { ContextoDoMotor, Puzzle } from '../../src/puzzles/tipos'
import type { CarriedItem, MapData } from '../../src/types/map'
import { casaDoPonto, comEstados, tocar } from './busca'
import { ESGOTO_FUNCIONANDO, ESTADO_ESGOTO, itemDaEngrenagem } from './pecasDaT1b'
import { COMPORTA_FECHADA, ESTADO_GRANDE_COMPORTA } from './pecasDaT3b'
import { analisar, type Estado } from './provas'
import { VALVULAS } from './t1b'
import { ENGRENAGENS_DA_T2, VALVULAS_DA_T2 } from './t2'

export const PARTE_1 = ['portaDeFerro', 'chave', 'grandeComporta', 'cofre', 'beco', 'ninho', 'deposito', 'g5', 'g6']
export const PARTE_2 = [...PARTE_1, 'eixo', 'partida']
export const ENGRENAGENS_DA_ETAPA = ['engrenagem-1', 'engrenagem-2', 'engrenagem-3', 'engrenagem-4', ...ENGRENAGENS_DA_T2]
export const TETO_POR_PINO = 12
export const TETO_DO_MAPA = 1800

export interface Alcance {
  [id: string]: number
}

/** Passos (de `pino-castelo-19`) até cada ponto; -1 = inalcançável. */
export function alcanceDe(mapa: MapData, estados: Estado[], cenario: string[], pontos: Record<string, { x: number; y: number }>): Alcance {
  const a = analisar(mapa, estados)
  const { dist } = a.rodar(cenario)
  return Object.fromEntries(Object.entries(pontos).map(([id, p]) => [id, dist[casaDoPonto(a.grade, p.x, p.y)]]))
}

export function pontoDe(mapa: MapData, tipo: 'pino' | 'objeto', id: string): { x: number; y: number } {
  const achado = tipo === 'pino' ? mapa.pins.find((p) => p.id === id) : mapa.props.find((p) => p.id === id)
  if (!achado) throw new Error(`${tipo} ${id} não está no mapa`)
  return { x: achado.x, y: achado.y }
}

export const pontosDasValvulas = (mapa: MapData): Record<string, { x: number; y: number }> => Object.fromEntries([...VALVULAS, ...VALVULAS_DA_T2].map((v) => [v.id, pontoDe(mapa, v.tipo, v.id)]))
export const pontosDasEngrenagens = (mapa: MapData): Record<string, { x: number; y: number }> => Object.fromEntries(ENGRENAGENS_DA_ETAPA.map((id) => [id, pontoDe(mapa, 'pino', id)]))

/** (p3) O puzzle do eixo gravado no mapa, montado pelo motor com as `quantas` primeiras engrenagens. */
export function eixoComPecas(mapa: MapData, quantas: number): boolean {
  const desafio = (mapa.desafios ?? []).find((d) => d.id === 'eixo-mestre')
  if (!desafio || desafio.minigame.jogo !== 'puzzle') throw new Error('sem o eixo-mestre')
  const eixo: Puzzle = desafio.minigame.puzzle
  let n = 0
  const contexto: ContextoDoMotor = { quem: { personagemId: null, tokenId: 'sonda', nome: 'Sonda' }, agora: 1, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `v${(n += 1)}` }
  let mochila: readonly CarriedItem[] = Array.from({ length: quantas }, (_, i) => ({ id: `vaga-${i + 1}`, nome: `Engrenagem do eixo ${i + 1}`, itemId: itemDaEngrenagem(i + 1) }))
  let progresso = progressoInicial(eixo)
  for (let i = 0; i < quantas; i += 1) {
    const r = agirNoPuzzle(eixo, progresso, mochila, { tipo: 'por', encaixeId: `e${i + 1}`, vagaId: `vaga-${i + 1}` }, contexto)
    progresso = r.progresso
    mochila = r.mochila
  }
  return progresso.resolvido !== null
}

const palavras = (t: string | undefined): number => (t ?? '').match(/[\p{L}\p{N}]+/gu)?.length ?? 0

/** (p5) Palavras por pino (nome, texto e o item, se o nome dele é outro) e no mapa (pinos, nomes de sala, dicas). */
export function contarPalavras(mapa: MapData): { porPino: Record<string, number>; total: number; acima: string[] } {
  const porPino: Record<string, number> = {}
  for (const p of mapa.pins) {
    const nomeDoItem = p.item && p.item.nome !== p.nome ? p.item.nome : ''
    porPino[p.id] = palavras(p.nome) + palavras(p.description) + palavras(nomeDoItem) + palavras(p.item?.descricao)
  }
  const salas = mapa.regions.reduce((s, r) => s + palavras(r.room?.name), 0)
  const dicas = mapa.walls.reduce((s, w) => s + palavras(w.door?.fechadura?.dica), 0)
  const total = Object.values(porPino).reduce((s, n) => s + n, 0) + salas + dicas
  return { porPino, total, acima: Object.entries(porPino).filter(([, n]) => n > TETO_POR_PINO).map(([id, n]) => `${id} (${n})`) }
}

/** O texto do mapa sem as marcas que o toque grava na lista (o `antes` e o `usado` de cada efeito). */
function semMarcas(mapa: MapData, tirar: readonly string[] = ['antes', 'usado']): string {
  // Chaves em ordem: a volta da água devolve o `nivel` no fim do objeto (o mesmo dado, outra ordem).
  const ordenar = (v: unknown): unknown => (Array.isArray(v) ? v.map(ordenar) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !tirar.includes(k)).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, ordenar(x)])) : v)
  return JSON.stringify(ordenar(JSON.parse(serializeMap(mapa))))
}
/** Só o conteúdo: sem as marcas e sem o `puxada` (um aviso sozinho marca a lista e não muda nada). */
const soConteudo = (mapa: MapData): string => semMarcas(mapa, ['antes', 'usado', 'puxada'])

/** O caminho da primeira diferença entre dois JSON (para dizer o que não voltou). */
export function primeiraDiferenca(a: unknown, b: unknown, caminho: string): string {
  if (JSON.stringify(a) === JSON.stringify(b)) return ''
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return `${caminho}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`
  const chaves = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of chaves) {
    const d = primeiraDiferenca(Reflect.get(a, k), Reflect.get(b, k), `${caminho}.${k}`)
    if (d !== '') return d
  }
  return caminho
}

/** (e) da T1b: cada acionável com lista, tocado 2 vezes pelo mestre, volta ao arquivo de antes. */
export function listasVoltam(mapa: MapData): string[] {
  // T3b: as leituras (só aviso a quem tocou: os manômetros) não mexem no mapa; a prova delas é o aviso (`provasDaT3b.ts`).
  const mexe = (a: { automacao?: { efeitos: { tipo: string }[] } }): boolean => (a.automacao?.efeitos ?? []).some((e) => e.tipo !== 'avisar')
  const acionaveis = [...mapa.pins.filter((p) => mexe(p) && p.kind === 'alavanca').map((p) => ({ tipo: 'pino' as const, id: p.id })), ...mapa.props.filter((p) => mexe(p)).map((p) => ({ tipo: 'objeto' as const, id: p.id }))]
  return acionaveis.map(({ tipo, id }) => {
    // T3b: a lista que só age num estado (a Grande Comporta só com o esgoto funcionando, a comporta-mestra só com a Grande
    // Comporta fechada) se prova no fim da Parte 2, com o mapa já nesses estados, se no começo não fizer nada.
    let inicio = mapa
    let ida = tocar(tipo, id)(inicio)
    if (soConteudo(ida) === soConteudo(mapa)) {
      inicio = comEstados(Object.entries(NO_FIM_DA_PARTE_2).reduce((m, [estado, valor]) => aplicarEstadoNoMapa(m, estado, valor), mapa), NO_FIM_DA_PARTE_2)
      ida = tocar(tipo, id)(inicio)
    }
    const deAntes = semMarcas(inicio)
    const depois = semMarcas(tocar(tipo, id)(ida))
    // O "lista <id>:" fica no começo: a prova da T3 escolhe as listas dela por esse prefixo.
    return `lista ${id}: ${inicio === mapa ? '' : '(no fim da Parte 2) '}${semMarcas(ida) !== deAntes ? 'muda' : 'NÃO MUDA'} e ${depois === deAntes ? 'volta' : `NÃO VOLTA (${primeiraDiferenca(JSON.parse(deAntes), JSON.parse(depois), '')})`}`
  })
}
const NO_FIM_DA_PARTE_2: Readonly<Record<string, string>> = { [ESTADO_ESGOTO]: ESGOTO_FUNCIONANDO, [ESTADO_GRANDE_COMPORTA]: COMPORTA_FECHADA }

