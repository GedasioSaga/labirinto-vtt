/**
 * A MALHA DO RELEVO: as receitas de um andar prontas, em meios quadrados. É a única conta de altura do programa: o passo, o
 * olhar, a luz, a batalha e o pintor leem daqui, no mestre e na jogadora.
 *
 * `H` é o andar (inteiro, de -5 a +20), `Z` a altura de verdade em cada lugar (na face e na escada ela desce aos poucos) e
 * `face` marca a rocha em pé, onde ninguém anda. A lista de formas não muda por dentro: a malha sai uma vez por andar. Pura.
 */
import type { AlturasDoPiso, FormaDoRelevo, PassagemDoRelevo, PenhascoDoRelevo, PonteDoRelevo } from '../../types/mapa/relevo'
import { criarGuardaCurta } from '../../lib/guardaCurta'
import type { MedidaDaMalha } from '../caverna/malha'
import { comprimento, entre, type Ponto } from '../cidade/contas'
import { celulasDoAlto } from '../muralha/geometria'
import { riscarLago, riscarRio } from './agua'
import { lerMancha, linhaDe, colunaDe } from './celulas'
import { BEIRAS, FUNDO, larguraDaFace, numeroDoMaterial, perfil, TETO } from './medidas'
import { degrausDaMontanha, degrausDoPenhasco } from './montanha'
import { acharEscadasDaMontanha, conferirPassagem, conferirPonte, marcarPassagem, marcarPonte } from './passagens'
import { plantasDoPiso } from './plantasNaMalha'
import { acender, blocosVivos, cadaPedaco, comOsVizinhos, juntos, todosVivos, vivosEm, type BlocosVivos } from './vivos'

export interface PassagemNaMalha {
  /** Ausente = nenhuma forma do mestre (o pedaço que a jogadora viu). */
  readonly id?: string
  readonly que: PassagemDoRelevo['que']
  readonly a: Ponto
  readonly b: Ponto
  readonly largura: number
  readonly za: number
  readonly zb: number
  /** A escada que a própria montanha achou. */
  readonly daMontanha?: boolean
  readonly cor?: string
}

export interface PonteNaMalha {
  readonly id: string
  /** A tábua e a ponte de madeira são só da caverna. */
  readonly que: PonteDoRelevo['que'] | 'tabua' | 'madeira'
  readonly a: Ponto
  readonly b: Ponto
  readonly largura: number
  readonly za: number
  readonly zb: number
  readonly cor?: string
}

/** O que a caverna do andar pôs na malha (`comACaverna.ts`), célula por célula. */
export interface CavernaNaMalha {
  /** O código de `regras/caverna/malha.ts`; debaixo de uma Sala, SEM. */
  readonly codigo: Uint8Array
  /** 0 = não é rocha; 1 = rocha junto do que se cavou, com a altura do chão ao lado; 2 = miolo da rocha. */
  readonly rocha: Uint8Array
  /** 1 = o abismo, ou a rocha que desce para ele. */
  readonly abismo: Uint8Array
  readonly degrau: number
  /** O andar não tem relevo do mestre: toda altura daqui é da caverna. */
  readonly sozinha: boolean
}

export interface MalhaDoRelevo extends MedidaDaMalha {
  readonly H: Int8Array
  readonly Z: Float32Array
  /** 0 = Automático; os outros por `numeroDoMaterial`. */
  readonly mat: Uint8Array
  readonly beira: Uint8Array
  readonly face: Uint8Array
  /** De que célula do alto a face desce, mais 1; 0 = de nenhuma. A lista nasce em zeros: enchê-la com outro número custava 16 MB num mapa de 1.000 de lado. */
  readonly origem: Int32Array
  /** 1 = a parede da sala segurou aqui a pedra do vizinho: quem desenha, que risca a pedra pela altura, para no mesmo lugar. */
  readonly parada: Uint8Array
  /** O número da passagem em cada célula (a ordem em `passagens`, mais 1). */
  readonly pass: Int16Array
  /** Baixo demais para passar: a ponte está logo acima. */
  readonly sob: Uint8Array
  /** 1 = o rio ou o lago do relevo está nesta célula (`agua.ts`). Com pedra na mesma célula, é a cachoeira. */
  readonly agua: Uint8Array
  /** A forma que manda em cada célula (a ordem em `formas`, mais 1): é por ela que o clique escolhe. */
  readonly dona: Int16Array
  readonly passagens: PassagemNaMalha[]
  readonly pontes: PonteNaMalha[]
  /** Passagem ou ponte guardada que não liga mais nada. */
  readonly semApoio: string[]
  /** O chão em que cada montanha ou penhasco nasceu, e quantos andares couberam. */
  readonly coube: Map<string, { readonly base: number; readonly coube: number }>
  /** Só na malha da jogadora: 1 = ela já viu. */
  readonly conhecido?: Uint8Array
  readonly caverna?: CavernaNaMalha
  /** As árvores, o mato e as pedras de cada célula (`plantasNaMalha.ts`). Ausente = o andar inteiro segue a régua dele, e a lista não pesa. */
  plantas?: Uint16Array
}

/** Os vizinhos de uma célula, do mais perto ao mais longe: a face mais larga tem 4,2 quadrados. */
const DISCO: (readonly [number, number, number])[] = []
for (let j = -9; j <= 9; j += 1) for (let i = -9; i <= 9; i += 1) if (i !== 0 || j !== 0) DISCO.push([i, j, Math.max(0, Math.sqrt(i * i + j * j) * 0.5 - 0.25)])
DISCO.sort((a, b) => a[2] - b[2])
/** Folga, em células, em volta do que mudou: até onde uma beira muda a face. */
export const ALCANCE_DA_FACE = 9

const DISCO_D = Float64Array.from(DISCO, ([, , d]) => d)

const LARGURAS = BEIRAS.map((_, beira) => Float32Array.from({ length: TETO - FUNDO + 1 }, (_v, queda) => larguraDaFace(queda, beira)))

const descidas = new Map<number, Float64Array>()
/** Quanto da queda ainda falta em cada vizinho do `DISCO` que a face alcança. A conta do perfil sai uma vez por beira e queda. */
function descida(beira: number, queda: number): Float64Array {
  const chave = beira * 64 + queda
  const pronta = descidas.get(chave)
  if (pronta !== undefined) return pronta
  const w = LARGURAS[beira][queda]
  const feita = DISCO_D.filter((d) => d < w).map((d) => 1 - perfil(d / w, beira, queda))
  descidas.set(chave, feita)
  return feita
}

export function malhaVazia({ L, A }: MedidaDaMalha, material = 0): MalhaDoRelevo {
  const n = L * A
  return {
    L,
    A,
    H: new Int8Array(n),
    Z: new Float32Array(n),
    mat: new Uint8Array(n).fill(material),
    beira: new Uint8Array(n),
    face: new Uint8Array(n),
    origem: new Int32Array(n),
    parada: new Uint8Array(n),
    pass: new Int16Array(n),
    sob: new Uint8Array(n),
    agua: new Uint8Array(n),
    dona: new Int16Array(n),
    passagens: [],
    pontes: [],
    semApoio: [],
    coube: new Map(),
  }
}

/** Quantos bytes a malha segura: 19 por célula, 12 a mais com a caverna e 2 com planta de lugar. Num mapa de 1.000 de lado são 76 MB. */
export const pesoDaMalha = ({ L, A, caverna, plantas }: MalhaDoRelevo): number => L * A * ((caverna === undefined ? 19 : 31) + (plantas === undefined ? 0 : 2))
/** O que o andar tem agora, o de antes do gesto e os que o gesto prova no caminho. O desfazer guarda 50 mapas, e não 50 malhas. */
const prontas = criarGuardaCurta<AlturasDoPiso, MalhaDoRelevo>({ teto: 96 * 1024 * 1024, sempre: 2, peso: pesoDaMalha })

export function malhaDoPiso(piso: AlturasDoPiso, medida: MedidaDaMalha): MalhaDoRelevo {
  const pronta = prontas.ler(piso)
  if (pronta !== undefined && pronta.L === medida.L && pronta.A === medida.A) return pronta
  const malha = fazerMalha(piso, medida)
  prontas.por(piso, malha)
  return malha
}

/** A malha de `depois`, tirada da pronta de `antes`: entre os dois só mudou o que o pincel de plantas fez. */
export function soMudaramAsPlantas(antes: AlturasDoPiso, depois: AlturasDoPiso, medida: MedidaDaMalha): void {
  const pronta = prontas.ler(antes)
  if (pronta === undefined || pronta.L !== medida.L || pronta.A !== medida.A) return
  const { plantas: _asDeAntes, ...igual } = pronta
  const M: MalhaDoRelevo = igual
  const plantas = plantasDoPiso(M, depois)
  if (plantas !== undefined) M.plantas = plantas
  const altos = alturasVivas.get(pronta)
  if (altos !== undefined) alturasVivas.set(M, altos)
  prontas.por(depois, M)
}

function fazerMalha(piso: AlturasDoPiso, medida: MedidaDaMalha): MalhaDoRelevo {
  const M = malhaVazia(medida, numeroDoMaterial(piso.base))
  const salas = salasDoPiso(M, piso)
  erguerTudo(M, piso.formas, salas)
  erguerMuralhas(M, piso.formas, salas)
  const neve = numeroDoMaterial('neve')
  const acimaDe = piso.cara.neveAcimaDe
  if (acimaDe !== undefined) cadaPedaco(acimaDe > 0 ? blocosVivos(M, M.H) : todosVivos(M), (de, ate) => {
    for (let q = de; q < ate; q += 1) if (M.H[q] >= acimaDe) M.mat[q] = neve
  })
  molharTudo(M, piso.formas, salas)
  porAsFaces(M, salas)
  piso.formas.forEach((f, n) => {
    if (f.tipo !== 'montanha' || !f.escadas) return
    const base = M.coube.get(f.id)?.base ?? 0
    for (const p of acharEscadasDaMontanha(M, f, base, n + 1)) marcarPassagem(M, { ...p, id: f.id, daMontanha: true })
  })
  for (const f of piso.formas) if (f.tipo === 'muralha') abrirMuralha(M, f)
  for (const f of piso.formas) {
    if (f.tipo !== 'passagem') continue
    if (conferirPassagem(M, f)) marcarPassagem(M, { id: f.id, que: f.que, a: f.a, b: f.b, largura: f.largura, za: f.de, zb: f.para })
    else M.semApoio.push(f.id)
  }
  for (const f of piso.formas) {
    if (f.tipo !== 'ponte') continue
    const p = conferirPonte(M, f)
    if (typeof p === 'string') M.semApoio.push(f.id)
    else marcarPonte(M, { id: f.id, que: f.que, a: f.a, b: f.b, largura: f.largura, ...p })
  }
  const plantas = plantasDoPiso(M, piso)
  if (plantas !== undefined) M.plantas = plantas
  return M
}

export function cadaUma({ L, A }: MedidaDaMalha, celulas: readonly number[] | null, f: (q: number) => void): void {
  for (const c of celulas ?? []) {
    const i = colunaDe(c)
    const j = linhaDe(c)
    if (i < L && j < A) f(j * L + i)
  }
}

/** Os patamares na malha: de qual é cada célula (a ordem em `lista`, mais 1) e o número das formas que vivem em cada um. */
interface SalasNaMalha {
  readonly de: Int16Array
  readonly lista: readonly { readonly h?: number; readonly semRio?: true; readonly celulas: readonly number[]; readonly dentro: ReadonlySet<number> }[]
}

const SEM_SALAS: SalasNaMalha = { de: new Int16Array(0), lista: [] }

function salasDoPiso(M: MalhaDoRelevo, { patamares, formas }: AlturasDoPiso): SalasNaMalha {
  if (patamares === undefined) return SEM_SALAS
  const de = new Int16Array(M.H.length)
  const numeroDa = new Map(formas.map((f, n) => [f.id, n + 1]))
  const lista = patamares.map(({ h, semRio, celulas, dentro = [] }, k) => {
    const dela: number[] = []
    cadaUma(M, lerMancha(celulas), (q) => {
      dela.push(q)
      de[q] = k + 1
    })
    return { h, semRio, celulas: dela, dentro: new Set(dentro.flatMap((id) => numeroDa.get(id) ?? [])) }
  })
  return { de, lista }
}

/** As formas de fora, as salas planas por cima delas e, por fim, o que o mestre fez dentro de cada sala, a partir do chão dela. */
function erguerTudo(M: MalhaDoRelevo, formas: readonly FormaDoRelevo[], { lista }: SalasNaMalha): void {
  const planas = lista.filter((s) => s.h !== undefined)
  const deDentro = new Set(planas.flatMap(({ dentro }) => [...dentro]))
  formas.forEach((f, n) => {
    if (!deDentro.has(n + 1)) erguer(M, f, n + 1)
  })
  for (const { h = 0, celulas } of planas) for (const q of celulas) M.H[q] = entre(h, FUNDO, TETO)
  const primeira = Math.min(...deDentro)
  formas.forEach((f, n) => {
    // A tinta passa de novo: a montanha de dentro acabou de cobrir a que veio depois dela.
    if (n + 1 > primeira && f.tipo === 'tinta') erguer(M, f, n + 1)
    if (!deDentro.has(n + 1)) return
    const antes = M.H.slice()
    erguer(M, f, n + 1)
    // A sala vizinha que ela só encosta continua plana.
    for (const { celulas, dentro } of planas) if (!dentro.has(n + 1)) for (const q of celulas) M.H[q] = antes[q]
  })
}

/**
 * As muralhas vêm depois de tudo, e cada uma sobe do chão mais alto em que pisa, medido antes de erguer qualquer outra: a torre encostada na reta
 * fica rente a ela, e a que nasce na rocha não ganha um degrau no meio. A sala que ficou inteira noutra altura não sobe junto.
 */
function erguerMuralhas(M: MalhaDoRelevo, formas: readonly FormaDoRelevo[], { de, lista }: SalasNaMalha): void {
  const beira = BEIRAS.indexOf('aPique')
  const chao = M.H.slice()
  formas.forEach((f, n) => {
    if (f.tipo !== 'muralha') return
    const livre = (q: number): boolean => lista.length === 0 || de[q] === 0 || lista[de[q] - 1].h === undefined || lista[de[q] - 1].dentro.has(n + 1)
    const celulas = f.altos.flatMap((alto) => celulasDoAlto(M.L, M.A, alto)).filter(livre)
    const alto = Math.min(TETO, celulas.reduce((h, q) => Math.max(h, chao[q]), FUNDO) + f.altura)
    for (const q of celulas) {
      if (alto < M.H[q]) continue
      M.H[q] = alto
      M.beira[q] = beira
      M.dona[q] = n + 1
    }
  })
}

/** A cor da passarela: a mesma pedra branca da arte. */
const PEDRA_DA_PASSARELA = '#d9d6cb'

/** A escada da torre e a passarela do portão. A que não liga mais nada (a peça encostada em outra) só não existe: quem a guarda é a peça. */
function abrirMuralha(M: MalhaDoRelevo, { id, escadas = [], passarela }: Extract<FormaDoRelevo, { tipo: 'muralha' }>): void {
  for (const { a, b, largura } of escadas) {
    const [pe, topo] = [celulaEm(M, a[0], a[1]), celulaEm(M, b[0], b[1])]
    if (pe < 0 || topo < 0 || M.H[topo] <= M.H[pe] || M.face[topo] === 1) continue
    marcarPassagem(M, { id, que: 'escada', a, b, largura, za: M.H[pe], zb: M.H[topo], daMontanha: true })
  }
  if (passarela === undefined) return
  const ponte = { que: 'pedra', ...passarela } as const // as const: a passarela é sempre de pedra
  const apoio = conferirPonte(M, ponte)
  if (typeof apoio !== 'string') marcarPonte(M, { id, ...ponte, ...apoio, cor: PEDRA_DA_PASSARELA })
}

/** O rio vale sempre por último: a montanha erguida depois dele também ganha a garganta. A sala que fica inteira, não. */
function molharTudo(M: MalhaDoRelevo, formas: readonly FormaDoRelevo[], { de, lista }: SalasNaMalha): void {
  const inteira = lista.map(({ h, semRio }) => h !== undefined || semRio === true)
  const naSala = (q: number): boolean => lista.length > 0 && de[q] !== 0 && inteira[de[q] - 1]
  for (const f of formas) if (f.tipo === 'rio') riscarRio(M, f, naSala)
  for (const f of formas) if (f.tipo === 'lago') riscarLago(M, f, naSala)
}

function erguer(M: MalhaDoRelevo, f: FormaDoRelevo, numero: number): void {
  const { L, A, H, mat, dona } = M
  if (f.tipo === 'pincel') {
    cadaUma(M, lerMancha(f.celulas), (q) => {
      H[q] = entre(H[q] + f.sobe, FUNDO, TETO)
      dona[q] = numero
    })
    return
  }
  if (f.tipo === 'tinta') {
    const material = numeroDoMaterial(f.material)
    cadaUma(M, lerMancha(f.celulas), (q) => (mat[q] = material))
    return
  }
  if (f.tipo !== 'montanha' && f.tipo !== 'penhasco') return
  // A base sai do ponto em que a forma nasceu, e não do contorno: puxar a beira não pode mudar a altura dela.
  const d = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
  const [x, y] = f.tipo === 'montanha' ? [f.x, f.y] : peDoPenhasco(f)
  const base = H[entre(Math.floor(y * 2), 0, A - 1) * L + entre(Math.floor(x * 2), 0, L - 1)]
  M.coube.set(f.id, { base, coube: d.coube })
  const material = numeroDoMaterial(f.material)
  const beira = BEIRAS.indexOf(f.beira)
  for (let j = Math.max(0, d.j0); j < Math.min(A, d.j0 + d.A); j += 1) {
    for (let i = Math.max(0, d.i0); i < Math.min(L, d.i0 + d.L); i += 1) {
      const sobe = d.degrau[(j - d.j0) * d.L + i - d.i0]
      if (sobe === 0) continue
      const q = j * L + i
      const alto = Math.min(TETO, base + sobe)
      if (alto < H[q]) continue
      H[q] = alto
      if (f.material !== undefined) mat[q] = material
      M.beira[q] = beira
      dona[q] = numero
    }
  }
}

/** Um ponto do lado baixo, no meio da beira: é o chão de onde o penhasco sobe. */
function peDoPenhasco({ linha, lado }: PenhascoDoRelevo): Ponto {
  const k = Math.floor(linha.length / 2)
  const a = linha[Math.max(0, k - 1)]
  const b = linha[Math.min(linha.length - 1, k + 1)]
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  return [linha[k][0] - ((b[1] - a[1]) / l) * lado, linha[k][1] + ((b[0] - a[0]) / l) * lado]
}

/** Toda célula mais baixa perto da beira de uma mais alta vira face, com a altura descendo pelo perfil. A pedra para na porta de cada sala. `onde`: fora destes blocos a malha é toda zero. */
export function porAsFaces(M: MalhaDoRelevo, { de, lista }: SalasNaMalha = SEM_SALAS, onde: BlocosVivos | null = null): void {
  const { L, A, H, Z, beira, parada, dona } = M
  const naPortaDaSala = (c: number, t: number): boolean => {
    if (lista.length === 0 || de[t] === 0 || de[t] === de[c] || lista[de[t] - 1].dentro.has(dona[c])) return false
    parada[t] = 1
    return true
  }
  const comAltura = vivosEm(onde, M, H)
  alturasVivas.set(M, comAltura)
  if (onde !== null) soAli.set(M, onde)
  let menor = comAltura.vivo.includes(0) ? 0 : TETO
  cadaPedaco(comAltura, (de, ate) => {
    for (let q = de; q < ate; q += 1) {
      Z[q] = H[q]
      if (H[q] < menor) menor = H[q]
    }
  })
  // O chão plano ao lado de um buraco também é beira: por isso os vizinhos.
  cadaPedaco(comOsVizinhos(comAltura), (de, ate) => {
    const j = Math.floor(de / L)
    for (let c = de; c < ate; c += 1) {
      const i = c - j * L
      const alto = H[c]
      if (!((i > 0 && H[c - 1] < alto) || (i < L - 1 && H[c + 1] < alto) || (j > 0 && H[c - L] < alto) || (j < A - 1 && H[c + L] < alto))) continue
      descerDaBeira(M, c, beira[c], menor, naPortaDaSala)
    }
  })
}

/** Os blocos com altura, da conta das faces: poupam uma leitura da malha inteira. */
const alturasVivas = new WeakMap<MalhaDoRelevo, BlocosVivos>()
/** Na malha da jogadora: os blocos perto do que ela conhece, fora dos quais nada foi escrito. */
const soAli = new WeakMap<MalhaDoRelevo, BlocosVivos>()
const vivosDaMalha = new WeakMap<MalhaDoRelevo, BlocosVivos>()
/**
 * Os blocos em que esta malha pode ter alguma coisa: altura, pedra, água, tinta, passagem ou vão, já com a volta de um bloco onde há altura ou
 * pedra. Fora deles toda lista é zero e não passa linha nenhuma. O chão escolhido para o andar inteiro é o andar inteiro.
 */
export function vivosDe(M: MalhaDoRelevo): BlocosVivos {
  const pronto = vivosDaMalha.get(M)
  if (pronto !== undefined) return pronto
  // A pedra calculada mora ao lado do degrau, que tem altura. A que a jogadora viu pode estar longe de tudo o que ela sabe.
  const altos = alturasVivas.get(M) ?? blocosVivos(M, M.H)
  const onde = soAli.get(M) ?? null
  const v = juntos(comOsVizinhos(M.conhecido === undefined ? altos : juntos(altos, vivosEm(onde, M, M.face))), vivosEm(onde, M, M.mat, M.agua, M.dona, ...(M.plantas === undefined ? [] : [M.plantas])))
  for (const { a, b, largura } of [...M.passagens, ...M.pontes]) {
    const folga = largura + 1
    acender(v, [Math.min(a[0], b[0]) - folga, Math.min(a[1], b[1]) - folga, Math.max(a[0], b[0]) + folga, Math.max(a[1], b[1]) + folga])
  }
  vivosDaMalha.set(M, v)
  return v
}

/** A pedra que desce da célula `c`. `menor` = a altura mais baixa que pode haver em volta; `barra(c, t)` = em `t` ela não entra. */
export function descerDaBeira({ L, A, H, Z, face, origem }: MalhaDoRelevo, c: number, beira: number, menor: number, barra: (c: number, t: number) => boolean): void {
  const [i, j, alto] = [c % L, Math.floor(c / L), H[c]]
  const maior = LARGURAS[beira][alto - menor]
  let [deQueda, desce] = [-1, DISCO_D]
  for (let k = 0; k < DISCO.length && DISCO_D[k] < maior; k += 1) {
    const ii = i + DISCO[k][0]
    const jj = j + DISCO[k][1]
    if (ii < 0 || jj < 0 || ii >= L || jj >= A) continue
    const t = jj * L + ii
    const queda = alto - H[t]
    if (queda <= 0) continue
    if (queda !== deQueda) {
      deQueda = queda
      desce = descida(beira, queda)
    }
    if (k >= desce.length || barra(c, t)) continue
    const z = H[t] + queda * desce[k]
    if (z <= Z[t] && face[t] === 1) continue
    if (z > Z[t]) Z[t] = z
    face[t] = 1
    origem[t] = c + 1
  }
}

// ---------------------------------------------------------------- perguntas

export function celulaEm({ L, A }: MedidaDaMalha, x: number, y: number): number {
  const i = Math.floor(x * 2)
  const j = Math.floor(y * 2)
  return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i
}

/** Onde não se fica de pé: rocha em pé ou o vão baixo de uma ponte. */
export const ehPedra = (M: MalhaDoRelevo, q: number): boolean => M.face[q] === 1 || M.sob[q] === 1

/** Um número por andar, no lugar dele mais perto do meio da mancha: `[{ x, y, altura }]`, em quadrados. É a altura escrita. */
export function numerosDosAndares(M: MalhaDoRelevo, menorMancha = 24): { readonly x: number; readonly y: number; readonly altura: number }[] {
  const { L, A, H } = M
  const visto = new Uint8Array(H.length)
  const o: { x: number; y: number; altura: number }[] = []
  const contar = (c: number): void => {
    const fila = [c]
    visto[c] = 1
    let [sx, sy] = [0, 0]
    for (let k = 0; k < fila.length; k += 1) {
      const q = fila[k]
      const i = q % L
      const j = (q - i) / L
      sx += i
      sy += j
      const por = (v: number, cabe: boolean): void => {
        if (!cabe || visto[v] === 1 || H[v] !== H[c] || M.face[v] === 1 || M.pass[v] !== 0 || M.agua[v] === 1) return
        visto[v] = 1
        fila.push(v)
      }
      por(q - 1, i > 0)
      por(q + 1, i < L - 1)
      por(q - L, j > 0)
      por(q + L, j < A - 1)
    }
    if (fila.length < menorMancha) return
    const [mx, my] = [sx / fila.length, sy / fila.length]
    // O meio da conta pode cair fora de um andar em anel: vale a célula dele mais perto do meio.
    const longe = (q: number): number => ((q % L) - mx) ** 2 + (Math.floor(q / L) - my) ** 2
    const melhor = fila.reduce((a, b) => (longe(b) < longe(a) ? b : a))
    o.push({ x: ((melhor % L) + 0.5) / 2, y: (Math.floor(melhor / L) + 0.5) / 2, altura: H[c] })
  }
  cadaPedaco(vivosDe(M), (de, ate) => {
    for (let c = de; c < ate; c += 1) if (visto[c] === 0 && H[c] !== 0 && M.face[c] === 0 && M.pass[c] === 0 && M.agua[c] === 0) contar(c)
  })
  return o
}
