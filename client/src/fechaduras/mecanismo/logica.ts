import { geradorDaSemente } from '../../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura } from '../../lib/fechaduras/tipos'
import type { MetasDoTipo } from '../tipos'

/**
 * MECANISMO (porta de ferro; PLANO das fechaduras, tipo 2): a regra pura do
 * jogo, determinística pela semente (sem DOM). Uma placa com uma grade pequena
 * de eixos; à esquerda a MANIVELA (gira no sentido horário quando o jogador
 * puxa a alavanca), à direita a TRAVA (solta o ferrolho se girar no sentido
 * marcado). O jogador põe engrenagens da bandeja nos eixos até a força chegar
 * à trava no sentido certo: aí tudo gira junto e a trava solta.
 *
 * A física é de verdade, em unidades do espaço entre eixos: duas engrenagens
 * ENGRENAM quando a soma dos raios é a distância dos eixos, BATEM (não cabem)
 * quando passa, e ficam SOLTAS quando falta. Raios 1/4, 1/2 e 3/4: lado a lado
 * engrenam pequena com grande e média com média; cada engrenagem inverte o
 * sentido. Na diagonal nada engrena, mas duas grandes batem.
 *
 * "Falta uma peça" (fechadura.peca): a engrenagem colada na trava não vem na
 * bandeja; o encaixe dela fica tracejado e só aceita a peça da mochila. Sem
 * ela, o mecanismo monta mas não gira.
 */

/** Sem relógio: o registro não cobra meta por tempo (o teste da lógica mede passos e erros). */
export const METAS: MetasDoTipo = null

export interface MetaSemRelogio {
  /** Fração das partidas do robô que abre em até `segundosMax` (ritmo de gente, não um relógio do jogo). */
  aberturaMin: number
  segundosMax: number
  /** Média de passos (pôr, tirar, puxar a alavanca), [mínimo, máximo]. */
  passos: readonly [number, number]
  /** Média de erros (engrenagem que bate, alavanca que não abre), [mínimo, máximo]. */
  erros: readonly [number, number]
}

/** As metas do robô de gente, escritas ANTES do código (PLANO, Mecanismo). */
export const METAS_SEM_RELOGIO: Readonly<Record<DificuldadeDaFechadura, MetaSemRelogio>> = {
  facil: { aberturaMin: 0.98, segundosMax: 45, passos: [4, 10], erros: [0, 1.5] },
  normal: { aberturaMin: 0.95, segundosMax: 60, passos: [6, 16], erros: [0.2, 3] },
  dificil: { aberturaMin: 0.9, segundosMax: 90, passos: [9, 26], erros: [0.5, 5] },
}

// ------------------------------------------------------------------ peças e física

export type Tamanho = 1 | 2 | 3
export const TAMANHOS: readonly Tamanho[] = [1, 2, 3]
/** Raio em unidades do espaço entre eixos. */
export const RAIO: Readonly<Record<Tamanho, number>> = { 1: 0.25, 2: 0.5, 3: 0.75 }
/** Dentes proporcionais ao raio: o passo do dente é o mesmo e o desenho engrena. */
export const DENTES: Readonly<Record<Tamanho, number>> = { 1: 6, 2: 12, 3: 18 }
export const NOME_DO_TAMANHO: Readonly<Record<Tamanho, string>> = { 1: 'pequena', 2: 'média', 3: 'grande' }

/** 1 = horário, -1 = anti-horário. */
export type Sentido = 1 | -1

export interface Eixo {
  /** `col-lin`. */
  id: string
  col: number
  lin: number
}

export interface Peca {
  id: string
  tamanho: Tamanho
}

/** O que o jogador vê: a jornada e o solucionador usam só isto. */
export interface QuadroVisivel {
  colunas: number
  linhas: number
  /** Os eixos livres, onde se põe engrenagem (sem a manivela e a trava). */
  eixos: readonly Eixo[]
  manivela: { eixo: Eixo; tamanho: Tamanho }
  /** `sentido`: para onde a trava precisa girar para soltar. */
  trava: { eixo: Eixo; tamanho: Tamanho; sentido: Sentido }
  /** A bandeja, ordenada por tamanho. */
  pecas: readonly Peca[]
  /** O encaixe da peça que falta (colado na trava), ou `null`. */
  encaixe: { eixo: Eixo; tamanho: Tamanho; nome: string } | null
}

export interface Mecanismo extends QuadroVisivel {
  /** Uma montagem que abre (`eixo -> tamanho`), sem o encaixe da peça que falta. */
  solucao: Readonly<Record<string, Tamanho>>
}

export type Resultado =
  | { tipo: 'abriu' }
  /** A força não chega à trava. `giram` = os eixos que giram junto com a manivela. */
  | { tipo: 'solto'; giram: readonly string[] }
  /** Chega ao encaixe vazio da peça que falta: monta, mas não gira. */
  | { tipo: 'falta_peca'; giram: readonly string[] }
  /** Chega à trava, que gira ao contrário e trava no batente. */
  | { tipo: 'contramao'; giram: readonly string[] }

export interface EstadoDoMecanismo {
  /** `eixo -> peça`. */
  postas: Readonly<Record<string, string>>
  /** A peça que falta já está no encaixe. */
  pecaPosta: boolean
  passos: number
  erros: number
}

export type RecusaDaPeca = 'bate' | 'reservado' | 'sem_eixo' | 'sem_peca'

export type RespostaDaJogada = { ok: true; estado: EstadoDoMecanismo } | { ok: false; motivo: RecusaDaPeca; estado: EstadoDoMecanismo; contra?: string }

const ID_DA_MANIVELA = 'manivela'
const ID_DA_TRAVA = 'trava'
const FOLGA = 1e-6

export function idDoEixo(col: number, lin: number): string {
  return `${col}-${lin}`
}

export type Relacao = 'engrena' | 'bate' | 'solta'

/** A física das duas engrenagens: engrena (soma dos raios = distância), bate (passa) ou solta (falta). */
export function relacao(a: { col: number; lin: number; tamanho: Tamanho }, b: { col: number; lin: number; tamanho: Tamanho }): Relacao {
  const distancia = Math.hypot(a.col - b.col, a.lin - b.lin)
  const soma = RAIO[a.tamanho] + RAIO[b.tamanho]
  if (Math.abs(soma - distancia) < FOLGA) return 'engrena'
  return soma > distancia ? 'bate' : 'solta'
}

// ------------------------------------------------------------------ geração

interface ParametrosDoQuadro {
  colunas: number
  linhas: number
  /** Engrenagens a mais na bandeja, que não fazem parte da solução. */
  iscas: number
  /** Eixos que faltam na placa (forçam desvio). */
  buracos: number
  /** Tamanho do caminho da manivela à trava, [mínimo, máximo]. */
  caminho: readonly [number, number]
}

/** A dificuldade muda o número de eixos e de peças (PLANO, Mecanismo). */
export const QUADRO_POR_DIFICULDADE: Readonly<Record<DificuldadeDaFechadura, ParametrosDoQuadro>> = {
  facil: { colunas: 5, linhas: 2, iscas: 1, buracos: 0, caminho: [3, 4] },
  normal: { colunas: 6, linhas: 3, iscas: 2, buracos: 1, caminho: [4, 6] },
  dificil: { colunas: 7, linhas: 3, iscas: 4, buracos: 2, caminho: [6, 8] },
}

const TENTATIVAS_DE_GERAR = 400

function inteiro(sortear: () => number, n: number): number {
  return Math.floor(sortear() * n)
}

function embaralhar<T>(lista: T[], sortear: () => number): T[] {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = inteiro(sortear, i + 1)
    ;[lista[i], lista[j]] = [lista[j], lista[i]]
  }
  return lista
}

/** Caminho sem repetir eixo, de `de` a `ate`, só pelos eixos livres, com tamanho dentro de `faixa`. */
function caminhoAleatorio(livres: ReadonlySet<string>, de: Eixo, ate: Eixo, faixa: readonly [number, number], sortear: () => number): Eixo[] | null {
  const caminho: Eixo[] = [de]
  const visto = new Set([de.id])
  let atual = de
  while (atual.id !== ate.id) {
    if (caminho.length >= faixa[1]) return null
    const vizinhos = [
      [1, 0],
      [0, 1],
      [0, -1],
      [-1, 0],
    ]
      .map(([dc, dl]) => ({ id: idDoEixo(atual.col + dc, atual.lin + dl), col: atual.col + dc, lin: atual.lin + dl }))
      .filter((v) => livres.has(v.id) && !visto.has(v.id))
    if (vizinhos.length === 0) return null
    // Puxa para a trava, com desvio: o caminho não é sempre a reta.
    const rumo = vizinhos.filter((v) => Math.abs(v.col - ate.col) + Math.abs(v.lin - ate.lin) < Math.abs(atual.col - ate.col) + Math.abs(atual.lin - ate.lin))
    const escolha = rumo.length > 0 && sortear() < 0.62 ? rumo[inteiro(sortear, rumo.length)] : vizinhos[inteiro(sortear, vizinhos.length)]
    caminho.push(escolha)
    visto.add(escolha.id)
    atual = escolha
  }
  return caminho.length >= faixa[0] ? caminho : null
}

function oposto(t: Tamanho): Tamanho {
  return (4 - t) as Tamanho
}

type Colocada = { id: string; col: number; lin: number; tamanho: Tamanho }

function semBatida(lista: readonly Colocada[]): boolean {
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) if (relacao(lista[i], lista[j]) === 'bate') return false
  return true
}

/** O quadro desta tentativa: mesma fechadura e mesma semente, mesmo quadro. */
export function gerarMecanismo(fechadura: Fechadura, semente: number): Mecanismo {
  const p = QUADRO_POR_DIFICULDADE[fechadura.dificuldade]
  const sortear = geradorDaSemente(semente)
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_GERAR; tentativa++) {
    const quadro = tentarGerar(fechadura, p, sortear)
    if (quadro !== null) return quadro
  }
  return quadroDeReserva(fechadura, p)
}

function tentarGerar(fechadura: Fechadura, p: ParametrosDoQuadro, sortear: () => number): Mecanismo | null {
  const linManivela = inteiro(sortear, p.linhas)
  const linTrava = inteiro(sortear, p.linhas)
  const manivelaEixo: Eixo = { id: ID_DA_MANIVELA, col: 0, lin: linManivela }
  const travaEixo: Eixo = { id: ID_DA_TRAVA, col: p.colunas - 1, lin: linTrava }
  // Os eixos livres ficam entre a manivela e a trava (colunas 1 .. n-2).
  let livres: Eixo[] = []
  for (let col = 1; col <= p.colunas - 2; col++) for (let lin = 0; lin < p.linhas; lin++) livres.push({ id: idDoEixo(col, lin), col, lin })
  const inicio = livres.find((e) => e.col === 1 && e.lin === linManivela)
  const pinhao = livres.find((e) => e.col === p.colunas - 2 && e.lin === linTrava)
  if (inicio === undefined || pinhao === undefined) return null
  const buracos = embaralhar(
    livres.filter((e) => e.id !== inicio.id && e.id !== pinhao.id),
    sortear,
  ).slice(0, p.buracos)
  livres = livres.filter((e) => !buracos.some((b) => b.id === e.id))
  const caminho = caminhoAleatorio(new Set(livres.map((e) => e.id)), inicio, pinhao, p.caminho, sortear)
  if (caminho === null) return null
  const tamanhoDaManivela = TAMANHOS[inteiro(sortear, 3)]
  const tamanhos: Tamanho[] = []
  let anterior = tamanhoDaManivela
  for (let i = 0; i < caminho.length; i++) {
    anterior = oposto(anterior)
    tamanhos.push(anterior)
  }
  const tamanhoDaTrava = oposto(anterior)
  // Cada engrenagem inverte o sentido: a manivela gira no horário.
  const sentido: Sentido = (caminho.length + 1) % 2 === 0 ? 1 : -1
  const colocadas: Colocada[] = [
    { id: ID_DA_MANIVELA, col: manivelaEixo.col, lin: manivelaEixo.lin, tamanho: tamanhoDaManivela },
    { id: ID_DA_TRAVA, col: travaEixo.col, lin: travaEixo.lin, tamanho: tamanhoDaTrava },
    ...caminho.map((e, i) => ({ id: e.id, col: e.col, lin: e.lin, tamanho: tamanhos[i] })),
  ]
  if (!semBatida(colocadas)) return null
  const temPeca = fechadura.peca !== undefined
  const solucao: Record<string, Tamanho> = {}
  caminho.forEach((e, i) => {
    if (!(temPeca && e.id === pinhao.id)) solucao[e.id] = tamanhos[i]
  })
  const iscas = Array.from({ length: p.iscas }, () => TAMANHOS[inteiro(sortear, 3)])
  const naBandeja = [...Object.values(solucao), ...iscas].sort((a, b) => a - b)
  return {
    colunas: p.colunas,
    linhas: p.linhas,
    eixos: livres,
    manivela: { eixo: manivelaEixo, tamanho: tamanhoDaManivela },
    trava: { eixo: travaEixo, tamanho: tamanhoDaTrava, sentido },
    pecas: naBandeja.map((tamanho, i) => ({ id: `p${i + 1}`, tamanho })),
    encaixe: temPeca && fechadura.peca !== undefined ? { eixo: pinhao, tamanho: tamanhos[tamanhos.length - 1], nome: fechadura.peca } : null,
    solucao,
  }
}

/** Nunca acontece na prática (o teste gera milhares): a reta de médias, sempre válida. */
function quadroDeReserva(fechadura: Fechadura, p: ParametrosDoQuadro): Mecanismo {
  const livres: Eixo[] = []
  for (let col = 1; col <= p.colunas - 2; col++) livres.push({ id: idDoEixo(col, 0), col, lin: 0 })
  const n = livres.length
  const temPeca = fechadura.peca !== undefined
  const solucao: Record<string, Tamanho> = {}
  for (const e of livres) if (!(temPeca && e.col === p.colunas - 2)) solucao[e.id] = 2
  return {
    colunas: p.colunas,
    linhas: 1,
    eixos: livres,
    manivela: { eixo: { id: ID_DA_MANIVELA, col: 0, lin: 0 }, tamanho: 2 },
    trava: { eixo: { id: ID_DA_TRAVA, col: p.colunas - 1, lin: 0 }, tamanho: 2, sentido: (n + 1) % 2 === 0 ? 1 : -1 },
    pecas: Object.values(solucao).map((tamanho, i) => ({ id: `p${i + 1}`, tamanho })),
    encaixe: temPeca && fechadura.peca !== undefined ? { eixo: livres[n - 1], tamanho: 2, nome: fechadura.peca } : null,
    solucao,
  }
}

/** Só o que se vê (sem a solução). */
export function quadroVisivel(m: Mecanismo): QuadroVisivel {
  return { colunas: m.colunas, linhas: m.linhas, eixos: m.eixos, manivela: m.manivela, trava: m.trava, pecas: m.pecas, encaixe: m.encaixe }
}

// ------------------------------------------------------------------ jogadas

export function estadoInicial(): EstadoDoMecanismo {
  return { postas: {}, pecaPosta: false, passos: 0, erros: 0 }
}

function tamanhoDaPeca(m: QuadroVisivel, pecaId: string): Tamanho | undefined {
  return m.pecas.find((p) => p.id === pecaId)?.tamanho
}

/** Tudo o que está na placa agora (manivela, trava, peças postas e a peça que falta, se posta). */
export function colocadasNoQuadro(m: QuadroVisivel, e: EstadoDoMecanismo): Colocada[] {
  const lista: Colocada[] = [
    { id: ID_DA_MANIVELA, col: m.manivela.eixo.col, lin: m.manivela.eixo.lin, tamanho: m.manivela.tamanho },
    { id: ID_DA_TRAVA, col: m.trava.eixo.col, lin: m.trava.eixo.lin, tamanho: m.trava.tamanho },
  ]
  for (const [eixoId, pecaId] of Object.entries(e.postas)) {
    const eixo = m.eixos.find((x) => x.id === eixoId)
    const tamanho = tamanhoDaPeca(m, pecaId)
    if (eixo !== undefined && tamanho !== undefined) lista.push({ id: eixoId, col: eixo.col, lin: eixo.lin, tamanho })
  }
  if (m.encaixe !== null && e.pecaPosta) lista.push({ id: m.encaixe.eixo.id, col: m.encaixe.eixo.col, lin: m.encaixe.eixo.lin, tamanho: m.encaixe.tamanho })
  return lista
}

/** A primeira engrenagem que bate em `nova`, ou `undefined`. */
function quemBate(lista: readonly Colocada[], nova: Colocada): string | undefined {
  return lista.find((c) => c.id !== nova.id && relacao(c, nova) === 'bate')?.id
}

/**
 * Põe a peça no eixo. Se a peça já estava noutro eixo, ela muda de lugar; se
 * o eixo tinha outra, a outra volta à bandeja. Engrenagem que bate na vizinha
 * não entra e conta um erro (o jogador vê a batida).
 */
export function colocar(m: QuadroVisivel, e: EstadoDoMecanismo, pecaId: string, eixoId: string): RespostaDaJogada {
  const passo = { ...e, passos: e.passos + 1 }
  const eixo = m.eixos.find((x) => x.id === eixoId)
  if (eixo === undefined) return { ok: false, motivo: 'sem_eixo', estado: e }
  if (m.encaixe !== null && m.encaixe.eixo.id === eixoId) return { ok: false, motivo: 'reservado', estado: { ...passo, erros: e.erros + 1 } }
  const tamanho = tamanhoDaPeca(m, pecaId)
  if (tamanho === undefined) return { ok: false, motivo: 'sem_peca', estado: e }
  const postas: Record<string, string> = {}
  for (const [k, v] of Object.entries(e.postas)) if (v !== pecaId && k !== eixoId) postas[k] = v
  const sem = colocadasNoQuadro(m, { ...e, postas })
  const contra = quemBate(sem, { id: eixoId, col: eixo.col, lin: eixo.lin, tamanho })
  if (contra !== undefined) return { ok: false, motivo: 'bate', estado: { ...passo, erros: e.erros + 1 }, contra }
  postas[eixoId] = pecaId
  return { ok: true, estado: { ...passo, postas } }
}

/** Tira a engrenagem do eixo de volta à bandeja. */
export function tirar(e: EstadoDoMecanismo, eixoId: string): EstadoDoMecanismo {
  if (e.postas[eixoId] === undefined) return e
  const postas: Record<string, string> = {}
  for (const [k, v] of Object.entries(e.postas)) if (k !== eixoId) postas[k] = v
  return { ...e, postas, passos: e.passos + 1 }
}

/** Encaixa a peça que falta (a da mochila; o host confere se a ficha tem). */
export function porAPeca(m: QuadroVisivel, e: EstadoDoMecanismo): RespostaDaJogada {
  if (m.encaixe === null) return { ok: false, motivo: 'sem_eixo', estado: e }
  const passo = { ...e, passos: e.passos + 1 }
  const enc = m.encaixe
  const contra = quemBate(colocadasNoQuadro(m, e), { id: enc.eixo.id, col: enc.eixo.col, lin: enc.eixo.lin, tamanho: enc.tamanho })
  if (contra !== undefined) return { ok: false, motivo: 'bate', estado: { ...passo, erros: e.erros + 1 }, contra }
  return { ok: true, estado: { ...passo, pecaPosta: true } }
}

export function tirarAPeca(e: EstadoDoMecanismo): EstadoDoMecanismo {
  return e.pecaPosta ? { ...e, pecaPosta: false, passos: e.passos + 1 } : e
}

// ------------------------------------------------------------------ a alavanca

/** Quanto cada engrenagem gira por volta da manivela (com sinal): só as que giram junto com ela. */
export function transmissao(m: QuadroVisivel, e: EstadoDoMecanismo): Map<string, number> {
  const lista = colocadasNoQuadro(m, e)
  const porId = new Map(lista.map((c) => [c.id, c]))
  const giro = new Map<string, number>([[ID_DA_MANIVELA, 1]])
  const fila = [ID_DA_MANIVELA]
  while (fila.length > 0) {
    const id = fila.shift() as string
    const a = porId.get(id) as Colocada
    const ga = giro.get(id) as number
    for (const b of lista) {
      if (giro.has(b.id) || relacao(a, b) !== 'engrena') continue
      giro.set(b.id, (-ga * RAIO[a.tamanho]) / RAIO[b.tamanho])
      fila.push(b.id)
    }
  }
  return giro
}

/** O encaixe vazio da peça que falta encosta numa engrenagem que gira? (a força chega até ali) */
function chegaAoEncaixe(m: QuadroVisivel, e: EstadoDoMecanismo, giram: ReadonlySet<string>): boolean {
  if (m.encaixe === null || e.pecaPosta) return false
  const enc = m.encaixe
  const fantasma: Colocada = { id: enc.eixo.id, col: enc.eixo.col, lin: enc.eixo.lin, tamanho: enc.tamanho }
  return colocadasNoQuadro(m, e).some((c) => giram.has(c.id) && c.id !== ID_DA_TRAVA && relacao(c, fantasma) === 'engrena')
}

/** Puxa a alavanca: a manivela gira e o resultado diz até onde a força chegou. Falhar conta um erro. */
export function acionar(m: QuadroVisivel, e: EstadoDoMecanismo): { resultado: Resultado; estado: EstadoDoMecanismo } {
  const giro = transmissao(m, e)
  const giram = [...giro.keys()]
  const conjunto = new Set(giram)
  const passo = { ...e, passos: e.passos + 1 }
  const naTrava = giro.get(ID_DA_TRAVA)
  if (naTrava !== undefined) {
    if (Math.sign(naTrava) === m.trava.sentido) return { resultado: { tipo: 'abriu' }, estado: passo }
    return { resultado: { tipo: 'contramao', giram }, estado: { ...passo, erros: e.erros + 1 } }
  }
  const tipo = chegaAoEncaixe(m, e, conjunto) ? 'falta_peca' : 'solto'
  return { resultado: { tipo, giram }, estado: { ...passo, erros: e.erros + 1 } }
}

// ------------------------------------------------------------------ solucionador (só com o que se vê)

/**
 * Acha uma montagem que abre usando só o que a tela mostra: caminho da
 * manivela ao eixo colado na trava, tamanhos alternando, sem batida, sentido
 * certo e dentro da bandeja. Busca em profundidade; a grade é pequena.
 */
export function acharSolucao(q: QuadroVisivel): Record<string, Tamanho> | null {
  const livres = new Map(q.eixos.map((e) => [e.id, e]))
  const inicio = livres.get(idDoEixo(1, q.manivela.eixo.lin))
  const fim = livres.get(idDoEixo(q.colunas - 2, q.trava.eixo.lin))
  if (inicio === undefined || fim === undefined) return null
  const sobra = new Map<Tamanho, number>(TAMANHOS.map((t) => [t, q.pecas.filter((p) => p.tamanho === t).length]))
  const fixas: Colocada[] = [
    { id: ID_DA_MANIVELA, col: q.manivela.eixo.col, lin: q.manivela.eixo.lin, tamanho: q.manivela.tamanho },
    { id: ID_DA_TRAVA, col: q.trava.eixo.col, lin: q.trava.eixo.lin, tamanho: q.trava.tamanho },
  ]
  const caminho: Colocada[] = []
  const visto = new Set<string>()
  const andar = (eixo: Eixo, tamanho: Tamanho): boolean => {
    const ehEncaixe = q.encaixe !== null && q.encaixe.eixo.id === eixo.id
    if (ehEncaixe && q.encaixe !== null && q.encaixe.tamanho !== tamanho) return false
    if (!ehEncaixe && (sobra.get(tamanho) ?? 0) === 0) return false
    const nova = { id: eixo.id, col: eixo.col, lin: eixo.lin, tamanho }
    if ([...fixas, ...caminho].some((c) => relacao(c, nova) === 'bate')) return false
    caminho.push(nova)
    visto.add(eixo.id)
    if (!ehEncaixe) sobra.set(tamanho, (sobra.get(tamanho) ?? 0) - 1)
    if (eixo.id === fim.id) {
      const sentido: Sentido = (caminho.length + 1) % 2 === 0 ? 1 : -1
      if (relacao(nova, fixas[1]) === 'engrena' && sentido === q.trava.sentido) return true
    } else {
      for (const [dc, dl] of [
        [1, 0],
        [0, 1],
        [0, -1],
        [-1, 0],
      ]) {
        const prox = livres.get(idDoEixo(eixo.col + dc, eixo.lin + dl))
        if (prox !== undefined && !visto.has(prox.id) && andar(prox, oposto(tamanho))) return true
      }
    }
    caminho.pop()
    visto.delete(eixo.id)
    if (!ehEncaixe) sobra.set(tamanho, (sobra.get(tamanho) ?? 0) + 1)
    return false
  }
  if (!andar(inicio, oposto(q.manivela.tamanho))) return null
  const montagem: Record<string, Tamanho> = {}
  for (const c of caminho) if (!(q.encaixe !== null && q.encaixe.eixo.id === c.id)) montagem[c.id] = c.tamanho
  return montagem
}
