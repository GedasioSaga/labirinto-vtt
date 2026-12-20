/**
 * A prova de caminhos do esgoto grande: busca em grade com a regra de passo do app
 * (`validateTokenMove`, como jogador), 8 vizinhos, uma casa por passo. Portas abertas = as que o
 * jogador abre sozinho (sem tranca, sem mão única, não secretas); o resto conforme o cenário.
 */
import { aplicarEstadoNoMapa, type EstadoDoMundo } from '../../src/lib/estadoDoMundo'
import { comNivelDaAgua, pullLever } from '../../src/lib/lever'
import { validateTokenMove } from '../../src/lib/moveValidation'
import { novoMundo } from '../../src/regras/automacao/mundo'
import { planoDoToque } from '../../src/regras/automacao/plano'
import { automacaoNoMapa, rodarToque } from '../../src/regras/automacao/toque'
import type { MapData, Token } from '../../src/types/map'
import { CASA } from './geometria'
import { ESTADOS } from './montar'
import { COMPORTA_FECHADA, ESTADO_GRANDE_COMPORTA } from './pecasDaT3b'
import { PREFIXO_DA_CHAVE_MESTRA } from './pecasDaT3b2'
import { AGUA_DA_CAMARA, DESAFIOS, JANELA_DO_ESCRITORIO, PORTA_DO_COFRE_DOS_SELOS } from './pecasDaT3d'
import { TRANCAS } from './t1b'
import { FECHADURAS_DA_T3C, PREFIXO_DA_T3C } from './t3c'

export type Casa = number // índice y * largura + x
export interface Grade {
  largura: number
  altura: number
  salaDaCasa: Int32Array // índice da sala (em mapa.regions) ou -1
  salas: { id: string; nome: string; casas: number }[]
}

function dentro(px: number, py: number, pontos: { x: number; y: number }[]): boolean {
  let dentroDele = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i]
    const b = pontos[j]
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) dentroDele = !dentroDele
  }
  return dentroDele
}

function areaDoPoligono(pontos: { x: number; y: number }[]): number {
  let s = 0
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) s += (pontos[j].x + pontos[i].x) * (pontos[j].y - pontos[i].y)
  return Math.abs(s / 2)
}

/** Cada casa vai para a MENOR sala que contém o centro dela (a casa do capataz dentro do anel conta como casa). */
export function gradeDoMapa(mapa: MapData): Grade {
  const largura = mapa.width
  const altura = mapa.height
  const salaDaCasa = new Int32Array(largura * altura).fill(-1)
  const areas = mapa.regions.map((r) => areaDoPoligono(r.points))
  const contagem = new Array<number>(mapa.regions.length).fill(0)
  for (let y = 0; y < altura; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      const cx = (x + 0.5) * CASA
      const cy = (y + 0.5) * CASA
      let melhor = -1
      mapa.regions.forEach((r, i) => {
        if (dentro(cx, cy, r.points) && (melhor < 0 || areas[i] < areas[melhor])) melhor = i
      })
      salaDaCasa[y * largura + x] = melhor
      if (melhor >= 0) contagem[melhor] += 1
    }
  }
  const salas = mapa.regions.map((r, i) => ({ id: r.id, nome: r.room?.name ?? r.id, casas: contagem[i] }))
  return { largura, altura, salaDaCasa, salas }
}

export type Mudanca = (mapa: MapData) => MapData

const abrirPorta =
  (id: string): Mudanca =>
  (mapa) => {
    if (!mapa.walls.some((w) => w.id === id && w.door)) throw new Error(`porta ${id} não existe`)
    return herdarEstados(mapa, { ...mapa, walls: mapa.walls.map((w) => (w.id === id && w.door ? { ...w, door: { ...w.door, open: true, locked: false, opensFrom: undefined } } : w)) })
  }
const fecharPorta =
  (id: string): Mudanca =>
  (mapa) => herdarEstados(mapa, { ...mapa, walls: mapa.walls.map((w) => (w.id === id && w.door ? { ...w, door: { ...w.door, open: false, locked: true } } : w)) })

/**
 * T3b: os estados do mundo de cada mapa da busca. O toque muda estado (a partida põe o esgoto a funcionar, a Grande
 * Comporta fica Fechada) e o "só se" de outra lista lê esse estado; sem guardar, a busca leria sempre o de partida. O
 * `MapData` não leva estados, então eles andam ao lado, por mapa (`mapaDoCenario` passa adiante a cada mudança).
 */
const ESTADOS_DO_MAPA = new WeakMap<MapData, readonly EstadoDoMundo[]>()
const estadosDe = (mapa: MapData): readonly EstadoDoMundo[] => ESTADOS_DO_MAPA.get(mapa) ?? ESTADOS
const herdarEstados = (de: MapData, para: MapData): MapData => {
  const estados = ESTADOS_DO_MAPA.get(de)
  if (estados && !ESTADOS_DO_MAPA.has(para)) ESTADOS_DO_MAPA.set(para, estados)
  return para
}
/** O mapa com estes estados do mundo valendo para o toque (os outros no valor de partida). Não mexe no mapa. */
export function comEstados(mapa: MapData, valores: Readonly<Record<string, string>>): MapData {
  const copia: MapData = { ...mapa }
  ESTADOS_DO_MAPA.set(copia, estadosDe(mapa).map((e) => (valores[e.id] === undefined ? e : { ...e, atual: valores[e.id] })))
  return copia
}

/**
 * O toque do mestre ("Acionar agora", que força: sem perto, trava nem emperrada) num acionável com lista: a ida, pela
 * mesma regra da sessão (`planoDoToque` + `rodarToque`), com os estados do mundo deste mapa. Os passos com atraso não
 * entram (a câmara que enche de novo é o único, e a busca a conta baixa). Com o "só se" de todos os efeitos falso
 * (a comporta-mestra com a Grande Comporta aberta), o toque não faz nada, como na mesa.
 */
export const tocar =
  (tipo: 'pino' | 'objeto', id: string): Mudanca =>
  (mapa) => {
    const acionavel = { tipo, id }
    const automacao = automacaoNoMapa(mapa, acionavel)
    // A fatia de antes da T1b (a régua da regressão k) não tem lista: o pino puxa a ligação antiga.
    if (!automacao && tipo === 'pino') return pullLever(mapa, id)
    if (!automacao) throw new Error(`${id} sem lista de efeitos`)
    const estados = estadosDe(mapa)
    const plano = planoDoToque(automacao, { origem: 'mestre', estados, mochila: [], perto: true, agoraMs: 0 })
    if ('recusa' in plano) {
      if (plano.recusa === 'semEfeitos') return mapa
      throw new Error(`${id}: o toque do mestre recusou (${plano.recusa})`)
    }
    const { mundo } = rodarToque(acionavel, automacao, plano, novoMundo(mapa, 0, { estados }))
    ESTADOS_DO_MAPA.set(mundo.mapa, mundo.estados)
    return mundo.mapa
  }

/** A porta de ferro da fatia (a de mão única na linha y = 31 do mapa grande). */
const LINHA_DA_PORTA_DE_FERRO = 31 * CASA
export const MUDANCAS: Record<string, Mudanca> = {
  portaDeFerro: (mapa) => {
    const ferro = mapa.walls.find((w) => w.door?.opensFrom !== undefined && Math.abs(w.y1 - LINHA_DA_PORTA_DE_FERRO) < 1 && Math.abs(w.y2 - LINHA_DA_PORTA_DE_FERRO) < 1)
    if (!ferro) throw new Error('porta de ferro não achada')
    return abrirPorta(ferro.id)(mapa)
  },
  chave: (mapa) => {
    const grade = mapa.walls.find((w) => w.door?.locked === true && w.regionId === 'a-acampamento')
    if (!grade) throw new Error('grade do acampamento não achada')
    return abrirPorta(grade.id)(mapa)
  },
  // T1b: as válvulas rodam a lista delas (a automação). T3b: a lista da Válvula de B baixa o sifão; só a fatia de antes
  // (sem lista, a régua da regressão k) ainda o baixa aqui, à mão.
  valvulaB: (mapa) => (automacaoNoMapa(mapa, { tipo: 'pino', id: 'valvula-de-b' }) ? tocar('pino', 'valvula-de-b')(mapa) : comNivelDaAgua(tocar('pino', 'valvula-de-b')(mapa), 'sifao', 'baixa')),
  desvio: tocar('pino', 'valvula-de-desvio'),
  comportaMestra: tocar('pino', 'comporta-mestra-alavanca'),
  // O mestre fecha a Grande Comporta ("Acionar agora" na alavanca, ou à mão): o objeto fechado e, na T3b, o estado.
  grandeComporta: (mapa) => {
    const fechada: MapData = { ...mapa, props: mapa.props.map((p) => (p.id === 'grande-comporta-1' ? { ...p, mobiliaVersao: undefined } : p)) }
    if (!estadosDe(mapa).some((e) => e.id === ESTADO_GRANDE_COMPORTA)) return herdarEstados(mapa, fechada)
    return comEstados(aplicarEstadoNoMapa(fechada, ESTADO_GRANDE_COMPORTA, COMPORTA_FECHADA), { [ESTADO_GRANDE_COMPORTA]: COMPORTA_FECHADA })
  },
  // T1b: o esgoto parado deixa o anel em Baixa (as pontes à vista): o cofre é só a senha.
  cofre: abrirPorta('porta-m-10'),
  bombas: (mapa) => abrirPorta('porta-m-4')(tocar('objeto', 'bombas-do-mercado')(mapa)),
  descarga: tocar('pino', 'registro-da-descarga'),
  emergencia: tocar('pino', 'descarga-de-emergencia'),
  // T1b, Parte 1: a chave (ou o lock pick) do beco, o puzzle dos canos do ninho, as rodas (ou o croque) do depósito.
  beco: abrirPorta('porta-do-beco'),
  ninho: abrirPorta('porta-do-armario'),
  deposito: abrirPorta('porta-do-armario-n'),
  // T1b, Parte 2: o eixo-mestre completo abre a sala de partida, e a alavanca põe o esgoto a funcionar.
  eixo: abrirPorta('porta-da-partida'),
  partida: tocar('objeto', 'alavanca-de-partida'),
  trancas: (mapa) => TRANCAS.reduce((m, id) => abrirPorta(id)(m), mapa),
  // T2, Parte 1: a G5 (os fusíveis ou o lock pick da caldeira) e a G6 (a chave ou o lock pick da câmara do gás).
  g5: abrirPorta('porta-do-deposito-o'),
  g5PelaCaldeira: abrirPorta('porta-caldeira-deposito'),
  g6: abrirPorta('porta-da-manobra'),
  g6PelasSecas: abrirPorta('porta-da-manobra-sul'),
  // T2, Parte 2: as Linhas Oeste e Leste, elo por elo (cada válvula roda a lista dela).
  // As voltas de mão única (o túnel do carvão e a escada do portão), já passadas do lado que abre.
  // T3: mais a escada leste do Rio de Baixo (ao pátio da eclusa sul).
  voltas: (mapa) => abrirPorta('porta-r-4')(abrirPorta('porta-e-3')(abrirPorta('porta-o-3')(mapa))),
  oeste1: tocar('pino', 'registro-do-resfriamento'),
  oeste2: tocar('pino', 'valvula-do-vapor'),
  oeste3: tocar('pino', 'valvula-da-linha-oeste'),
  leste1: tocar('pino', 'eclusa-1'),
  leste2: tocar('pino', 'eclusa-2'),
  leste3: tocar('pino', 'valvula-da-linha-leste'),
  // T3: a Linha Sul (Rio de Baixo), o pórtico das 3 rodas de símbolos e a Linha Norte (o elo 1 é a `descarga`).
  sul1: tocar('pino', 'registro-do-rio'),
  sul2: tocar('pino', 'comporta-do-dreno'),
  sul3: tocar('pino', 'dreno-velho'),
  portico: abrirPorta('porta-do-portico'),
  norte2: tocar('pino', 'registro-do-fundo'),
  norte3: tocar('pino', 'valvula-da-linha-norte'),
  // T3b, rodada 2: os elos novos das Linhas Norte e Oeste, o ralo da galeria (a cadeia da represa) e a chave-mestra
  // (cada fechadura de porta de mão única, pela lista dela).
  registroDoPoco: tocar('pino', 'registro-do-poco'),
  gradeDoNicho: tocar('pino', 'alavanca-da-grade-n'),
  tiragem: tocar('pino', 'registro-da-tiragem'),
  caldeira: tocar('pino', 'registro-da-caldeira'),
  represa: tocar('pino', 'ralo-da-galeria'),
  chaveMestra: (mapa) => mapa.pins.filter((p) => p.id.startsWith(PREFIXO_DA_CHAVE_MESTRA) && p.automacao).reduce((m, p) => tocar('pino', p.id)(m), mapa),
  // T3, o final: a alavanca da Grande Comporta (a roda engatada) fecha a comporta pela lista dela.
  rodaNaComporta: tocar('pino', 'alavanca-da-grande-comporta'),
  castelo: abrirPorta('porta-n-7'),
  bueiro: abrirPorta('porta-n-8'),
  // T3d: os desafios opcionais resolvidos (as portas de puzzle e de fechadura, e a câmara que enche baixa), o cofre dos
  // selos aberto pela combinação e a janela do escritório aberta pela gazua (o segundo caminho).
  desafiosDaT3d: (mapa) => {
    const portas = DESAFIOS.filter((d) => d.trava.tipo === 'puzzle' || d.trava.tipo === 'fechadura').map((d) => d.porta.id)
    return comNivelDaAgua(portas.reduce((m, id) => abrirPorta(id)(m), mapa), AGUA_DA_CAMARA, 'baixa')
  },
  cofreDosSelos: abrirPorta(PORTA_DO_COFRE_DOS_SELOS),
  janela: abrirPorta(JANELA_DO_ESCRITORIO),
}
/** Fecha as portas novas (para medir as rotas antigas da F1b sem os atalhos novos). */
export const fecharPortas = (ids: string[]): Mudanca => (mapa) => ids.reduce((m, id) => fecharPorta(id)(m), mapa)

/** O mapa como o jogador anda: estados no valor inicial, portas comuns abertas, depois as mudanças do cenário. */
export function mapaDoCenario(mapa: MapData, estados: { id: string; atual: string }[], mudancas: Mudanca[]): MapData {
  let m = estados.reduce((acc, e) => aplicarEstadoNoMapa(acc, e.id, e.atual), mapa)
  m = { ...m, walls: m.walls.map((w) => (w.door && !w.door.locked && !w.door.secret && w.door.opensFrom === undefined ? { ...w, door: { ...w.door, open: true } } : w)) }
  // T3c: puzzle de tela e fechadura nas portas não dependem da água nem do estado; a busca as conta resolvidas (o
  // tempo delas entra pelo piso, que conta peças).
  const daT3c = new Set([...FECHADURAS_DA_T3C.map((f) => f.porta), ...(m.desafios ?? []).filter((d) => d.id.startsWith(PREFIXO_DA_T3C)).map((d) => d.portaLigada)])
  m = { ...m, walls: m.walls.map((w) => (w.door && daT3c.has(w.id) ? { ...w, door: { ...w.door, locked: false, open: true } } : w)) }
  for (const mudar of mudancas) m = herdarEstados(m, mudar(m))
  return m
}

const VIZINHOS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

/** As arestas que o jogador anda (de casa de chão a casa de chão vizinha). */
export function arestas(mapa: MapData, grade: Grade): Int32Array[] {
  const sonda: Token = { id: 'sonda-da-busca', characterId: null, name: 'Sonda', x: 0, y: 0, size: 1, image: null, color: '#ffffff' }
  const m: MapData = { ...mapa, tokens: [sonda] }
  const dono = { jogadora: [sonda.id] }
  const saida: Int32Array[] = []
  for (let i = 0; i < grade.largura * grade.altura; i += 1) {
    if (grade.salaDaCasa[i] < 0) {
      saida.push(new Int32Array(0))
      continue
    }
    const x = i % grade.largura
    const y = Math.floor(i / grade.largura)
    sonda.x = (x + 0.5) * CASA
    sonda.y = (y + 0.5) * CASA
    const daqui: number[] = []
    for (const [vx, vy] of VIZINHOS) {
      const nx = x + vx
      const ny = y + vy
      if (nx < 0 || ny < 0 || nx >= grade.largura || ny >= grade.altura) continue
      const j = ny * grade.largura + nx
      if (grade.salaDaCasa[j] < 0) continue
      const alvo = { x: (nx + 0.5) * CASA, y: (ny + 0.5) * CASA }
      const r = validateTokenMove(m, { tokenId: sonda.id, playerId: 'jogadora', x: alvo.x, y: alvo.y }, dono, { occupants: [] })
      if (r.ok && Math.abs(r.x - alvo.x) < 1 && Math.abs(r.y - alvo.y) < 1) daqui.push(j)
    }
    saida.push(Int32Array.from(daqui))
  }
  return saida
}

/** Distância (em passos) de `inicio` a toda casa; -1 = não alcança. Também o pai, para refazer a rota. */
export function buscar(adj: Int32Array[], inicio: number): { dist: Int32Array; pai: Int32Array } {
  const dist = new Int32Array(adj.length).fill(-1)
  const pai = new Int32Array(adj.length).fill(-1)
  const fila = new Int32Array(adj.length)
  let cabeca = 0
  let cauda = 0
  dist[inicio] = 0
  fila[cauda++] = inicio
  while (cabeca < cauda) {
    const a = fila[cabeca++]
    for (const b of adj[a]) {
      if (dist[b] >= 0) continue
      dist[b] = dist[a] + 1
      pai[b] = a
      fila[cauda++] = b
    }
  }
  return { dist, pai }
}

export function casaDoPonto(grade: Grade, x: number, y: number): number {
  return Math.floor(y / CASA) * grade.largura + Math.floor(x / CASA)
}

/** As salas (em ordem, sem repetir seguidas) da rota até `fim`. */
export function salasDaRota(grade: Grade, pai: Int32Array, fim: number): number[] {
  const casas: number[] = []
  for (let c = fim; c >= 0; c = pai[c]) casas.push(c)
  casas.reverse()
  const salas: number[] = []
  for (const c of casas) {
    const s = grade.salaDaCasa[c]
    if (s >= 0 && salas[salas.length - 1] !== s) salas.push(s)
  }
  return salas
}

/** O grafo de salas (sala -> salas vizinhas por onde se anda). */
export function grafoDeSalas(grade: Grade, adj: Int32Array[]): Set<number>[] {
  const g = grade.salas.map(() => new Set<number>())
  adj.forEach((daqui, a) => {
    const sa = grade.salaDaCasa[a]
    for (const b of daqui) {
      const sb = grade.salaDaCasa[b]
      if (sa >= 0 && sb >= 0 && sa !== sb) g[sa].add(sb)
    }
  })
  return g
}

/** Quantos caminhos de sala em sala, sem sala em comum além da partida e da chegada (fluxo com nó partido). */
export function caminhosSeparados(g: Set<number>[], de: number, ate: number): number {
  const n = g.length
  const cap = new Map<string, number>()
  const viz = Array.from({ length: 2 * n }, () => new Set<number>())
  const ligar = (u: number, v: number, c: number): void => {
    cap.set(`${u},${v}`, (cap.get(`${u},${v}`) ?? 0) + c)
    if (!cap.has(`${v},${u}`)) cap.set(`${v},${u}`, 0)
    viz[u].add(v)
    viz[v].add(u)
  }
  for (let s = 0; s < n; s += 1) ligar(2 * s, 2 * s + 1, s === de || s === ate ? 99 : 1)
  g.forEach((vs, s) => vs.forEach((t) => ligar(2 * s + 1, 2 * t, 99)))
  const fonte = 2 * de + 1
  const sumidouro = 2 * ate
  let fluxo = 0
  for (;;) {
    const pai = new Map<number, number>([[fonte, -1]])
    const fila = [fonte]
    while (fila.length > 0 && !pai.has(sumidouro)) {
      const u = fila.shift() as number
      for (const v of viz[u]) if (!pai.has(v) && (cap.get(`${u},${v}`) ?? 0) > 0) (pai.set(v, u), fila.push(v))
    }
    if (!pai.has(sumidouro)) return fluxo
    for (let v = sumidouro; v !== fonte; v = pai.get(v) as number) {
      const u = pai.get(v) as number
      cap.set(`${u},${v}`, (cap.get(`${u},${v}`) ?? 0) - 1)
      cap.set(`${v},${u}`, (cap.get(`${v},${u}`) ?? 0) + 1)
    }
    fluxo += 1
    if (fluxo >= 5) return fluxo
  }
}
