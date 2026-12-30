/**
 * A CAVERNA SEM O QUE O MESTRE ESCONDE: a mesma conta para a tela da jogadora e para o que a segura, como na cidade
 * (`cidadeEscondida.ts`). Onde há segredo, ela tem de ver o que veria se ele não existisse:
 * - na zona oculta, o túnel e o salão fechados por rocha viram rocha; o pedaço de um salão aberto segue chão, e a coluna que só
 *   existe lá dentro vira chão;
 * - na sala secreta fechada, o lugar dela vira o que está encostado do lado de fora: rocha no meio da rocha, nada fora dela;
 * - além da borda do mapa não há caverna nenhuma.
 * Pura.
 */
import { CELULAS, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, celulaEm, comCelulas, gravarBloco, lerBlocos, lugarDoBloco, malhaInteira, manchas, medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { semSaberDasSalas } from '../../regras/caverna/paredes'
import { celulasDoContorno, naSala } from '../../regras/caverna/salas'
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { BlocoDaCaverna, CaraDaCaverna, CavernaDoMapa } from '../../types/mapa/caverna'
import { chaveDosObjetos } from './cortesDaZona'

type Blocos = readonly BlocoDaCaverna[]
type Tamanho = Pick<MapData, 'width' | 'height' | 'grid'>

/** O que ela conhece da caverna do andar: a cara de agora e as células, com DESCONHECIDA no que não viu. */
export interface CavernaLembrada {
  readonly cara: CaraDaCaverna
  readonly blocos: Blocos
}

const VIZINHAS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const
const EM_VOLTA = [...VIZINHAS, [-1, -1], [1, -1], [-1, 1], [1, 1]] as const

/** Chama `f` nas células do lado, dentro da malha. */
function noLado({ L, A }: MedidaDaMalha, q: number, f: (n: number) => void): void {
  const i = q % L
  const j = (q - i) / L
  for (const [di, dj] of VIZINHAS) if (i + di >= 0 && i + di < L && j + dj >= 0 && j + dj < A) f(q + di + dj * L)
}

// ---------------------------------------------------------------- zona oculta

interface NaZona {
  readonly malha: Uint8Array
  /** O número da mancha de chão de cada célula da zona; 0 = nenhuma. */
  readonly dono: Int32Array
  /** As manchas de chão cuja beira é na maioria rocha. */
  readonly fechadas: readonly number[]
  readonly prontas: Map<string, Blocos>
}

const MAX_CORTES = 8
const naZonaDe = new WeakMap<Blocos, Map<string, NaZona>>()

function olharAZona(blocos: Blocos, medida: MedidaDaMalha, grade: number, falta: number, escondido: (p: RegionPoint) => boolean): NaZona {
  const malha = malhaInteira(blocos, medida, falta)
  const lado = grade / CELULAS
  const { L } = medida
  const dentro = malha.map((v, q) => (v === CHAO && escondido({ x: ((q % L) + 0.5) * lado, y: (Math.floor(q / L) + 0.5) * lado }) ? 1 : 0))
  const dono = manchas(medida, (q) => dentro[q] === 1)
  const votos = new Map<number, number>()
  for (let q = 0; q < dono.length; q += 1) {
    if (dono[q] === 0) continue
    noLado(medida, q, (n) => {
      if (dono[n] !== dono[q] && malha[n] !== DESCONHECIDA) votos.set(dono[q], (votos.get(dono[q]) ?? 0) + (malha[n] === ROCHA ? 1 : -1))
    })
  }
  return { malha, dono, fechadas: [...votos].flatMap(([mancha, saldo]) => (saldo > 0 ? [mancha] : [])), prontas: new Map() }
}

/** A rocha que só existe dentro da zona, com chão em volta, entregaria que há algo ali. */
function semColunasDaZona(malha: Uint8Array, medida: MedidaDaMalha, grade: number, escondido: (p: RegionPoint) => boolean): void {
  const lado = grade / CELULAS
  const { L } = medida
  const dono = manchas(medida, (q) => malha[q] === ROCHA && escondido({ x: ((q % L) + 0.5) * lado, y: (Math.floor(q / L) + 0.5) * lado }))
  const presas = new Set<number>()
  for (let q = 0; q < dono.length; q += 1) if (dono[q] !== 0) noLado(medida, q, (n) => void (dono[n] !== dono[q] && malha[n] !== CHAO && presas.add(dono[q])))
  for (let q = 0; q < dono.length; q += 1) if (dono[q] !== 0 && !presas.has(dono[q])) malha[q] = CHAO
}

/** `chave` diz qual é a zona; `fichas`: onde está quem é dela, porque o túnel em que ela pisa continua aberto na tela dela. */
export function blocosSemAZona(blocos: Blocos, map: Tamanho, grade: number, chave: string, escondido: (p: RegionPoint) => boolean, fichas: readonly RegionPoint[], falta: number = SEM): Blocos {
  const medida = medidaDaMalha(map, grade)
  const cortes = naZonaDe.get(blocos) ?? new Map<string, NaZona>()
  naZonaDe.set(blocos, cortes)
  const doMapa = `${chave}|${medida.L}x${medida.A}|${falta}`
  let olhada = cortes.get(doMapa)
  if (olhada === undefined) {
    olhada = olharAZona(blocos, medida, grade, falta, escondido)
    if (cortes.size >= MAX_CORTES) cortes.clear()
    cortes.set(doMapa, olhada)
  }
  const { malha, dono, fechadas, prontas } = olhada
  const comEla = new Set(fichas.map(({ x, y }) => {
    const [i, j] = [Math.floor((x / grade) * CELULAS), Math.floor((y / grade) * CELULAS)]
    return i >= 0 && j >= 0 && i < medida.L && j < medida.A ? dono[j * medida.L + i] : 0
  }))
  const fecham = fechadas.filter((mancha) => !comEla.has(mancha))
  const qual = fecham.join()
  const pronta = prontas.get(qual)
  if (pronta !== undefined) return pronta
  const some = new Set(fecham)
  const nova = malha.map((v, q) => (some.has(dono[q]) ? ROCHA : v))
  semColunasDaZona(nova, medida, grade, escondido)
  const cortados = comCelulas(blocos, nova, medida, undefined, falta)
  if (prontas.size >= MAX_CORTES) prontas.clear()
  prontas.set(qual, cortados)
  return cortados
}

/** A lembrança depois do recorte com o que a zona só tapou de volta: a célula que ela não viu de novo é a que lembrava. */
export function comOTapadoDeVolta(agora: CavernaLembrada, antes: CavernaLembrada, tapada: CavernaLembrada, map: Tamanho): CavernaLembrada {
  if (antes.blocos === tapada.blocos || agora.cara.grade !== antes.cara.grade) return agora
  const medida = medidaDaMalha(map, antes.cara.grade)
  const [a, b, c] = [antes, tapada, agora].map((v) => malhaInteira(v.blocos, medida, DESCONHECIDA))
  for (let q = 0; q < c.length; q += 1) if (a[q] !== b[q] && c[q] === b[q]) c[q] = a[q]
  return { ...agora, blocos: comCelulas(agora.blocos, c, medida, undefined, DESCONHECIDA) }
}

/** Duas lembranças numa: a de `antiga` vale, e `nova` só diz o que ela não conhecia. */
export function cavernasSomadas(antiga: CavernaLembrada | undefined, nova: CavernaLembrada | undefined): CavernaLembrada | undefined {
  if (antiga === undefined || nova === undefined || antiga.cara.grade !== nova.cara.grade) return antiga ?? nova
  const daNova = lerBlocos(nova.blocos, DESCONHECIDA).blocos
  const doisLados = [...lerBlocos(antiga.blocos, DESCONHECIDA).blocos].map(([lugar, { bloco, celulas }]) => {
    const outra = daNova.get(lugar)?.celulas
    return outra === undefined || !celulas.some((v, q) => v === DESCONHECIDA && outra[q] !== DESCONHECIDA) ? bloco : gravarBloco(bloco.id, celulas.map((v, q) => (v === DESCONHECIDA ? outra[q] : v)))
  })
  const tem = new Set(antiga.blocos.map((b) => b.id))
  return { ...antiga, blocos: [...doisLados, ...nova.blocos.filter((b) => !tem.has(b.id))] }
}

// ---------------------------------------------------------------- sala secreta

const semSecretaDe = new WeakMap<Blocos, Map<string, Blocos>>()

/** O lugar da sala secreta que continua fechada vira o que está encostado nela do lado de fora. */
function blocosSemASecreta(blocos: Blocos, map: Tamanho, grade: number, fechadas: readonly Region[]): Blocos {
  const salas = fechadas.flatMap((r) => celulasDoContorno(r.points, grade) ?? [])
  if (salas.length === 0) return blocos
  const cortes = semSecretaDe.get(blocos) ?? new Map<string, Blocos>()
  semSecretaDe.set(blocos, cortes)
  const chave = `${chaveDosObjetos(fechadas)}|${map.width}x${map.height}`
  const pronta = cortes.get(chave)
  if (pronta !== undefined) return pronta
  const medida = medidaDaMalha(map, grade)
  const { L, A } = medida
  const malha = malhaInteira(blocos, medida)
  const dentro = new Uint8Array(L * A)
  for (const { i0, j0, w, h, bits } of salas) for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (bits[j * w + i] === 1 && i0 + i < L && j0 + j < A) dentro[(j0 + j) * L + i0 + i] = 1
  // De fora para dentro, uma volta de células por vez.
  let volta: number[] = []
  for (let q = 0; q < dentro.length; q += 1) if (dentro[q] === 1) noLado(medida, q, (n) => void (dentro[n] === 0 && volta.push(n)))
  while (volta.length > 0) {
    const seguinte: number[] = []
    for (const q of volta) {
      noLado(medida, q, (n) => {
        if (dentro[n] === 0) return
        dentro[n] = 0
        malha[n] = malha[q] === SEM ? SEM : ROCHA
        seguinte.push(n)
      })
    }
    volta = seguinte
  }
  const cortados = comCelulas(blocos, malha, medida)
  if (cortes.size >= MAX_CORTES) cortes.clear()
  cortes.set(chave, cortados)
  return cortados
}

/**
 * A lembrança que passa a quem não achou estas salas: o lugar delas fica como na tela de quem nunca entrou. Encostada no chão
 * conhecido do lado de fora, rocha; o resto, desconhecido, e com ele a pedra em volta que só se vê de dentro.
 */
export function cavernaSemAsSalas(lembrada: CavernaLembrada, contornos: readonly (readonly RegionPoint[])[]): CavernaLembrada {
  const { cara, blocos } = lembrada
  const salas = contornos.flatMap((pontos) => celulasDoContorno(pontos, cara.grade) ?? [])
  if (salas.length === 0) return lembrada
  // Um bloco além do último lembrado: a rocha encostada pode cair num bloco em que nada foi visto.
  const lugares = blocos.map((bloco) => lugarDoBloco(bloco.id) ?? [0, 0])
  const [L, A] = [0, 1].map((eixo) => (Math.max(0, ...lugares.map((lugar) => lugar[eixo])) + 2) * LADO_DO_BLOCO)
  const medida = { L, A }
  const [leitura, malha] = [lerBlocos(blocos, DESCONHECIDA), malhaInteira(blocos, medida, DESCONHECIDA)]
  const encostaDeFora = (i: number, j: number, em: readonly number[]): boolean =>
    EM_VOLTA.some(([di, dj]) => em.includes(celulaEm(leitura, i + di, j + dj)) && !naSala(salas, i + di, j + dj))
  for (const { i0, j0, w, h, bits } of salas) {
    for (let j = j0; j < Math.min(j0 + h, A); j += 1) {
      for (let i = i0; i < Math.min(i0 + w, L); i += 1) {
        if (bits[(j - j0) * w + i - i0] !== 1) continue
        malha[j * L + i] = encostaDeFora(i, j, [CHAO]) ? ROCHA : DESCONHECIDA
        for (const [di, dj] of EM_VOLTA) {
          const [x, y] = [i + di, j + dj]
          if (celulaEm(leitura, x, y) === ROCHA && !naSala(salas, x, y) && !encostaDeFora(x, y, [CHAO, SEM])) malha[y * L + x] = DESCONHECIDA
        }
      }
    }
  }
  return { cara, blocos: comCelulas(blocos, malha, medida, undefined, DESCONHECIDA) }
}

// ---------------------------------------------------------------- borda do mapa

const ateABorda = new WeakMap<Blocos, { readonly chave: string; readonly blocos: Blocos }>()

/** O mapa que diminuiu: o que ficou do lado de fora não existe para ela. */
export function blocosAteABorda(blocos: Blocos, map: Tamanho, grade: number, falta: number = SEM): Blocos {
  const { L, A } = medidaDaMalha(map, grade)
  const chave = `${L}x${A}`
  const pronta = ateABorda.get(blocos)
  if (pronta !== undefined && pronta.chave === chave) return pronta.blocos
  let mudou = false
  const ficam = blocos.flatMap((bloco): BlocoDaCaverna[] => {
    const [i0, j0] = (lugarDoBloco(bloco.id) ?? [0, 0]).map((v) => v * LADO_DO_BLOCO)
    if (i0 + LADO_DO_BLOCO <= L && j0 + LADO_DO_BLOCO <= A) return [bloco]
    const celulas = lerBlocos([bloco], falta).blocos.values().next().value?.celulas
    const cortadas = celulas?.map((v, q) => (i0 + (q % LADO_DO_BLOCO) < L && j0 + Math.floor(q / LADO_DO_BLOCO) < A ? v : falta))
    if (celulas === undefined || cortadas === undefined || cortadas.every((v, q) => v === celulas[q])) return [bloco]
    mudou = true
    return cortadas.every((v) => v === falta) ? [] : [gravarBloco(bloco.id, cortadas)]
  })
  const cortados = mudou ? ficam : blocos
  ateABorda.set(blocos, { chave, blocos: cortados })
  return cortados
}

// ---------------------------------------------------------------- a lista do mapa

const trocadas = new WeakMap<CavernaDoMapa, WeakMap<Blocos, CavernaDoMapa>>()

/** As cavernas do mapa com outros blocos; nada mudou: a própria lista. A caverna trocada volta sempre no mesmo objeto. */
function comOsBlocos(cavernas: CavernaDoMapa[], trocar: (caverna: CavernaDoMapa) => Blocos): CavernaDoMapa[] {
  const novas = cavernas.map((caverna) => {
    const blocos = trocar(caverna)
    if (blocos === caverna.blocos) return caverna
    const guardadas = trocadas.get(caverna) ?? new WeakMap<Blocos, CavernaDoMapa>()
    trocadas.set(caverna, guardadas)
    const nova = guardadas.get(blocos) ?? { ...caverna, blocos }
    guardadas.set(blocos, nova)
    return nova
  })
  return novas.every((c, k) => c === cavernas[k]) ? cavernas : novas
}

type MapaDoAndar = Tamanho & Pick<MapData, 'cavernas'>

export const cavernasSemAZona = (map: MapaDoAndar, chave: string, escondido: (p: RegionPoint) => boolean, fichas: readonly RegionPoint[]): CavernaDoMapa[] | undefined =>
  map.cavernas === undefined ? undefined : comOsBlocos(map.cavernas, (c) => blocosSemAZona(c.blocos, map, c.grade, chave, escondido, fichas))

const semAsSecretas = new WeakMap<CavernaDoMapa[], Map<string, CavernaDoMapa[]>>()

/** Sem as salas secretas que seguem fechadas: nem o que há nelas, nem o buraco que uma Sala abre na rocha. */
export function cavernasSemASecreta(map: MapaDoAndar, fechadas: readonly Region[]): CavernaDoMapa[] | undefined {
  const { cavernas } = map
  if (cavernas === undefined || fechadas.length === 0) return cavernas
  const chave = `${chaveDosObjetos(fechadas.map((r) => r.points))}|${map.width}x${map.height}x${map.grid}`
  const cortes = semAsSecretas.get(cavernas) ?? new Map<string, CavernaDoMapa[]>()
  semAsSecretas.set(cavernas, cortes)
  const pronta = cortes.get(chave)
  if (pronta !== undefined) return pronta
  const semElas = semSaberDasSalas(comOsBlocos(cavernas, (c) => blocosSemASecreta(c.blocos, map, c.grade, fechadas)), fechadas.map((r) => r.id))
  if (cortes.size >= MAX_CORTES) cortes.clear()
  cortes.set(chave, semElas)
  return semElas
}

export const cavernasAteABorda = (map: MapaDoAndar): CavernaDoMapa[] | undefined =>
  map.cavernas === undefined ? undefined : comOsBlocos(map.cavernas, (c) => blocosAteABorda(c.blocos, map, c.grade))
