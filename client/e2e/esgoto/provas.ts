/**
 * As provas do aceite da T1 que não precisam de navegador: caminhos (b), rota curta (c),
 * densidade (d), alavancas e válvulas (e) e a regressão das rotas da F1b (k). Imprimem tabelas.
 */
import { aplicarEstadoNoMapa } from '../../src/lib/estadoDoMundo'
import { pullLever } from '../../src/lib/lever'
import { serializeMap } from '../../src/lib/mapFile'
import type { MapData } from '../../src/types/map'
import { arestas, buscar, casaDoPonto, caminhosSeparados, fecharPortas, grafoDeSalas, gradeDoMapa, mapaDoCenario, MUDANCAS, salasDaRota, type Grade, type Mudanca } from './busca'

export type Estado = { id: string; atual: string; valores: string[] }
const log = (linha: string): void => console.log(linha)

export const CENARIOS: Record<string, string[]> = {
  nada: [],
  'só Válvula de B': ['valvulaB'],
  'só porta de ferro': ['portaDeFerro'],
  'só chave da grade': ['chave'],
  'só comporta-mestra': ['comportaMestra'],
  'chave + desvio': ['chave', 'desvio'],
  'só Grande Comporta (leito)': ['grandeComporta'],
  'porta de ferro + cofre': ['portaDeFerro', 'cofre', 'bombas'],
  'chave + cofre': ['chave', 'cofre', 'bombas'],
  'Válvula de B + cofre': ['valvulaB', 'cofre', 'bombas'],
  'chave + desvio + comporta-mestra': ['chave', 'desvio', 'comportaMestra'],
  'Grande Comporta + comporta-mestra': ['grandeComporta', 'comportaMestra'],
  'porta de ferro + desvio + comporta-mestra': ['portaDeFerro', 'desvio', 'comportaMestra'],
  'Válvula de B + desvio': ['valvulaB', 'desvio'],
  'força bruta (ferro, cofre, bombas, Grande Comporta, comporta-mestra)': ['portaDeFerro', 'cofre', 'bombas', 'grandeComporta', 'comportaMestra'],
  tudo: ['portaDeFerro', 'chave', 'valvulaB', 'desvio', 'comportaMestra', 'grandeComporta', 'cofre', 'bombas', 'descarga', 'castelo', 'bueiro'],
}

export interface Analise {
  grade: Grade
  inicio: number
  alvos: Record<string, number>
  rodar: (nomes: string[], extra?: Mudanca[], bloquear?: (sala: number) => boolean) => { adj: Int32Array[]; dist: Int32Array; pai: Int32Array }
}

export function analisar(mapa: MapData, estados: Estado[]): Analise {
  const grade = gradeDoMapa(mapa)
  const pino = (id: string): number => {
    const p = mapa.pins.find((q) => q.id === id)
    if (!p) throw new Error(`pino ${id}`)
    return casaDoPonto(grade, p.x, p.y)
  }
  const tri = mapa.tokens.find((t) => t.id === 'tri')
  if (!tri) throw new Error('sem Tri')
  const alvos: Record<string, number> = { Tri: casaDoPonto(grade, tri.x, tri.y), roda: pino('roda-da-grande-comporta') }
  if (mapa.pins.some((p) => p.id === 'pino-portao-castelo')) alvos['portão do Castelo'] = pino('pino-portao-castelo')
  const inicio = pino('pino-castelo-19')
  const rodar = (nomes: string[], extra: Mudanca[] = [], bloquear?: (sala: number) => boolean) => {
    const doCenario = mapaDoCenario(mapa, estados, [...nomes.filter((n) => mapa.walls.some((w) => w.id === 'porta-m-10') || (n !== 'cofre' && n !== 'bombas' && n !== 'descarga' && n !== 'castelo' && n !== 'bueiro')).map((n) => MUDANCAS[n]), ...extra])
    const todas = arestas(doCenario, grade)
    const adj = bloquear ? todas.map((daqui) => daqui.filter((c) => !bloquear(grade.salaDaCasa[c]))) : todas
    return { adj, ...buscar(adj, inicio) }
  }
  return { grade, inicio, alvos, rodar }
}

/** (b) e (k): a tabela de alcance por cenário (passos até cada alvo; "não" = inalcançável). */
export function tabelaDeAlcance(a: Analise, rotulo: string, cenarios = CENARIOS, extra: Mudanca[] = [], bloquear?: (sala: number) => boolean): Record<string, Record<string, number>> {
  const saida: Record<string, Record<string, number>> = {}
  log(`\n[${rotulo}] cenário | ${Object.keys(a.alvos).join(' | ')} | salas alcançadas`)
  for (const [nome, mudancas] of Object.entries(cenarios)) {
    const t0 = Date.now()
    const { dist } = a.rodar(mudancas, extra, bloquear)
    const salas = new Set<number>()
    dist.forEach((d, c) => d >= 0 && salas.add(a.grade.salaDaCasa[c]))
    saida[nome] = Object.fromEntries(Object.entries(a.alvos).map(([k, c]) => [k, dist[c]]))
    const celulas = Object.values(saida[nome]).map((d) => (d < 0 ? 'não' : String(d)))
    log(`[${rotulo}] ${nome} | ${celulas.join(' | ')} | ${salas.size}/${a.grade.salas.length} (${Date.now() - t0} ms)`)
  }
  return saida
}

/** Uma sala é "cara" se tem item, alavanca, válvula (objeto que muda o mundo) ou encontro (ficha de mestre). */
export function salasCaras(mapa: MapData, grade: Grade): Set<number> {
  const caras = new Set<number>()
  const sala = (x: number, y: number): number => grade.salaDaCasa[casaDoPonto(grade, x, y)]
  for (const p of mapa.pins) if (p.item || p.kind === 'alavanca') caras.add(sala(p.x, p.y))
  for (const t of mapa.tokens) caras.add(sala(t.x, t.y))
  for (const o of mapa.props) if (o.mudaOMundo) caras.add(sala(o.x, o.y))
  // Esgoto abandonado (ordem do dono, 19/12): o conteúdo caro agora é quebra-cabeça e perigo, não encontro.
  // Conta também o pino de perigo ou de senha, a porta com fechadura e a sala com gás.
  for (const p of mapa.pins) if (/^(Perigo|Senha)/.test(p.nome ?? '')) caras.add(sala(p.x, p.y))
  for (const w of mapa.walls) if (w.door?.fechadura) caras.add(sala((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2))
  const gas = (mapa as unknown as { gas?: { colunas: number; gases: { casas: { bits: string }[] }[] } }).gas
  const bits = gas?.gases[0]?.casas[0]?.bits
  if (gas && bits) {
    const b = Uint8Array.from(atob(bits), (ch) => ch.charCodeAt(0))
    for (let i = 0; i < b.length * 8; i += 1) if ((b[i >> 3] ?? 0) & (1 << (i & 7))) caras.add(grade.salaDaCasa[i] ?? -1)
  }
  caras.delete(-1)
  return caras
}

/** Pontos de conteúdo por sala (pinos + fichas). */
export function pontosPorSala(mapa: MapData, grade: Grade): number[] {
  const pontos = grade.salas.map(() => 0)
  for (const q of [...mapa.pins, ...mapa.tokens]) {
    const s = grade.salaDaCasa[casaDoPonto(grade, q.x, q.y)]
    if (s >= 0) pontos[s] += 1
  }
  return pontos
}

/** (e) Cada alavanca e válvula, mexida 2 vezes, volta ao arquivo (o texto serializado igual ao de antes). */
/** O texto do mapa com as chaves em ordem (a fábrica do app às vezes reordena um campo que tirou e pôs de volta). */
function canonico(mapa: MapData): string {
  const ordenar = (v: unknown): unknown => (Array.isArray(v) ? v.map(ordenar) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar((v as Record<string, unknown>)[k])])) : v)
  return JSON.stringify(ordenar(JSON.parse(serializeMap(mapa))))
}

export function alavancasVoltam(mapa: MapData, estados: Estado[]): string[] {
  const antes = canonico(mapa)
  const linhas: string[] = []
  for (const p of mapa.pins.filter((q) => q.kind === 'alavanca')) {
    const uma = canonico(pullLever(mapa, p.id))
    const duas = canonico(pullLever(pullLever(mapa, p.id), p.id))
    linhas.push(`alavanca ${p.id}: ${uma !== antes || !p.aguaLigada ? 'muda' : 'NÃO MUDA'} e ${duas === antes ? 'volta' : 'NÃO VOLTA'}`)
  }
  for (const e of estados) {
    const outro = e.valores.find((v) => v !== e.atual) as string
    const ida = aplicarEstadoNoMapa(mapa, e.id, outro)
    const mudou = canonico(ida) !== antes
    const volta = canonico(aplicarEstadoNoMapa(ida, e.id, e.atual)) === antes
    linhas.push(`estado ${e.id} (${e.atual} -> ${outro} -> ${e.atual}): ${mudou ? 'muda' : 'NÃO MUDA'} e ${volta ? 'volta' : 'NÃO VOLTA'}`)
  }
  return linhas
}

export { caminhosSeparados, fecharPortas, grafoDeSalas, salasDaRota }
