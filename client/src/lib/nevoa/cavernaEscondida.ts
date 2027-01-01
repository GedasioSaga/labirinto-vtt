/**
 * A CAVERNA SEM O QUE O MESTRE ESCONDE: a mesma conta para a tela da jogadora e para o que a segura, como na cidade
 * (`cidadeEscondida.ts`). Onde há segredo, ela tem de ver o que veria se ele não existisse:
 * - na zona oculta, o túnel e o salão fechados por rocha viram rocha; o pedaço de um salão aberto segue chão, e a coluna que só
 *   existe lá dentro vira chão. O nível e o abismo que MORAM nela viram o nível de fora; o que só passa por ela fica inteiro. A
 *   ponte, a escada e a rampa seguem a mesma conta, e as plantas e as pedras de lá são as da régua;
 * - na sala secreta fechada, o lugar dela vira o que está encostado do lado de fora: rocha no meio da rocha, nada fora dela;
 * - a caverna que cabe inteira num dos dois vira o chão de antes (`ilhaDaCaverna.ts`);
 * - além da borda do mapa não há caverna nenhuma.
 * Pura.
 */
import { CELULAS, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, celulaEm, comCelulas, ehAberta, gravarBloco, lerBlocos, lugarDoBloco, malhaInteira, manchas, medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { semSaberDasSalas } from '../../regras/caverna/paredes'
import { celulasDoContorno, naSala } from '../../regras/caverna/salas'
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { BlocoDaCaverna, CaraDaCaverna, CavernaDoMapa, LigacaoDaCaverna } from '../../types/mapa/caverna'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { dentroDoAnel } from '../faixasDoPoligono'
import { chaveDosObjetos } from './cortesDaZona'
import { enfeitesDeVolta, enfeitesForaDe, enfeitesSomados, enfeitesTapadosDeVolta, soDoQueConhece } from './enfeitesDaCaverna'
import { blocosSemAsIlhas, type LugarDaCaverna } from './ilhaDaCaverna'
import { lugaresDaLinha, mesmaPassagem, mora, type LinhasDaMalha } from './trechosDoRelevo'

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
  readonly niveis: Niveis | null
  readonly prontas: Map<string, Blocos>
}

const MAX_CORTES = 8
const naZonaDe = new WeakMap<Blocos, Map<string, NaZona>>()

/** Uma mancha de um nível só, e o que encosta nela. */
interface ManchaDeNivel {
  readonly codigo: number
  total: number
  naZona: number
  /** Por número de mancha encostada; 0 = o que não é caverna. */
  readonly contatos: Map<number, number>
  rocha: number
}
interface Niveis {
  readonly mancha: Int32Array
  /** Pelo número da mancha; a 0 não existe. */
  readonly todas: readonly (ManchaDeNivel | null)[]
  readonly moram: readonly number[]
}

/** As manchas de cada nível e as que moram na zona. `null` = caverna de um nível só. */
function niveisDaZona(malha: Uint8Array, medida: MedidaDaMalha, dentro: Uint8Array): Niveis | null {
  const codigos = [...new Set(malha)].filter(ehAberta).sort((a, b) => a - b)
  if (codigos.every((c) => c === CHAO)) return null
  const mancha = new Int32Array(malha.length)
  const todas: (ManchaDeNivel | null)[] = [null]
  for (const codigo of codigos) {
    const antes = todas.length - 1
    manchas(medida, (q) => malha[q] === codigo).forEach((m, q) => {
      if (m === 0) return
      mancha[q] = antes + m
      const dela = (todas[antes + m] ??= { codigo, total: 0, naZona: 0, contatos: new Map(), rocha: 0 })
      dela.total += 1
      dela.naZona += dentro[q]
    })
  }
  for (let q = 0; q < mancha.length; q += 1) {
    const dela = todas[mancha[q]]
    if (dela === null || dela.naZona * 2 <= dela.total) continue
    noLado(medida, q, (n) => {
      if (malha[n] === ROCHA) dela.rocha += 1
      else if (malha[n] === SEM || (mancha[n] !== 0 && mancha[n] !== mancha[q])) dela.contatos.set(mancha[n], (dela.contatos.get(mancha[n]) ?? 0) + 1)
    })
  }
  const moram = todas.flatMap((dela, m) => {
    if (dela === null || dela.naZona * 2 <= dela.total) return []
    // O chão de sempre é o do salão: só é buraco no alto quando o alto o cerca.
    const cercado = [...dela.contatos].reduce((soma, [outra, quanto]) => soma + (outra === 0 ? -quanto : quanto), -dela.rocha) > 0
    return dela.codigo !== CHAO || cercado ? [m] : []
  })
  return { mancha, todas, moram }
}

/** O que cada mancha que mora na zona vira: o nível que mais encosta nela, de fora para dentro. `vivas`: onde há ficha dela. */
function oQueViram({ todas, moram }: Niveis, vivas: ReadonlySet<number>): Map<number, number> {
  const viram = new Map<number, number>()
  let faltam = moram.filter((m) => !vivas.has(m))
  while (faltam.length > 0) {
    const espera = new Set(faltam)
    const resolvidas = faltam.flatMap((m): (readonly [mancha: number, codigo: number])[] => {
      const dela = todas[m]
      if (dela === null) return []
      const votos = new Map<number, number>()
      for (const [outra, quanto] of dela.contatos) {
        if (espera.has(outra)) continue
        const codigo = outra === 0 ? SEM : (viram.get(outra) ?? todas[outra]?.codigo ?? CHAO)
        votos.set(codigo, (votos.get(codigo) ?? 0) + quanto)
      }
      // Na lembrança, o que havia em volta pode não ser conhecido: aí vale o chão de sempre.
      if (dela.contatos.size === 0 && dela.rocha === 0) return [[m, CHAO]]
      const mais = [...votos].sort((x, y) => y[1] - x[1] || x[0] - y[0]).at(0)
      return mais === undefined ? [] : [[m, mais[0]]]
    })
    if (resolvidas.length === 0) return viram
    for (const [m, codigo] of resolvidas) viram.set(m, codigo)
    faltam = faltam.filter((m) => !viram.has(m))
  }
  return viram
}

function olharAZona(blocos: Blocos, medida: MedidaDaMalha, grade: number, falta: number, escondido: (p: RegionPoint) => boolean): NaZona {
  const malha = malhaInteira(blocos, medida, falta)
  const lado = grade / CELULAS
  const { L } = medida
  const dentro = malha.map((v, q) => (ehAberta(v) && escondido({ x: ((q % L) + 0.5) * lado, y: (Math.floor(q / L) + 0.5) * lado }) ? 1 : 0))
  const dono = manchas(medida, (q) => dentro[q] === 1)
  const votos = new Map<number, number>()
  for (let q = 0; q < dono.length; q += 1) {
    if (dono[q] === 0) continue
    noLado(medida, q, (n) => {
      if (dono[n] !== dono[q] && malha[n] !== DESCONHECIDA) votos.set(dono[q], (votos.get(dono[q]) ?? 0) + (malha[n] === ROCHA ? 1 : -1))
    })
  }
  return { malha, dono, fechadas: [...votos].flatMap(([mancha, saldo]) => (saldo > 0 ? [mancha] : [])), niveis: niveisDaZona(malha, medida, dentro), prontas: new Map() }
}

/** A rocha que só existe dentro da zona, com chão em volta, entregaria que há algo ali. */
function semColunasDaZona(malha: Uint8Array, medida: MedidaDaMalha, grade: number, escondido: (p: RegionPoint) => boolean): void {
  const lado = grade / CELULAS
  const { L } = medida
  const dono = manchas(medida, (q) => malha[q] === ROCHA && escondido({ x: ((q % L) + 0.5) * lado, y: (Math.floor(q / L) + 0.5) * lado }))
  const presas = new Set<number>()
  /** A coluna que sai fica com o nível do chão em volta dela. */
  const chaoEmVolta = new Map<number, number>()
  for (let q = 0; q < dono.length; q += 1) {
    if (dono[q] === 0) continue
    noLado(medida, q, (n) => {
      if (dono[n] === dono[q]) return
      if (!ehAberta(malha[n])) presas.add(dono[q])
      else if (!chaoEmVolta.has(dono[q])) chaoEmVolta.set(dono[q], malha[n])
    })
  }
  for (let q = 0; q < dono.length; q += 1) if (dono[q] !== 0 && !presas.has(dono[q])) malha[q] = chaoEmVolta.get(dono[q]) ?? CHAO
}

/**
 * `zona.chave` diz qual é a zona; `fichas`: onde está quem é dela, porque o túnel em que ela pisa continua aberto na tela dela.
 * `deAgora`: os blocos do mapa, quando `inteiros` são os lembrados.
 */
export function blocosSemAZona(inteiros: Blocos, map: Tamanho, grade: number, zona: LugarDaCaverna, fichas: readonly RegionPoint[], falta: number = SEM, deAgora: Blocos = inteiros): Blocos {
  const { chave, escondido } = zona
  const blocos = blocosSemAsIlhas(inteiros, map, grade, zona, falta, deAgora)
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
  const { malha, dono, fechadas, niveis, prontas } = olhada
  const pisadas = fichas.flatMap(({ x, y }) => {
    const [i, j] = [Math.floor((x / grade) * CELULAS), Math.floor((y / grade) * CELULAS)]
    return i >= 0 && j >= 0 && i < medida.L && j < medida.A ? [j * medida.L + i] : []
  })
  const comEla = new Set(pisadas.map((q) => dono[q]))
  const vivas = new Set(niveis === null ? [] : pisadas.map((q) => niveis.mancha[q]).filter((m) => niveis.moram.includes(m)))
  const fecham = fechadas.filter((mancha) => !comEla.has(mancha))
  const qual = `${fecham.join()}|${[...vivas].sort((a, b) => a - b).join()}`
  const pronta = prontas.get(qual)
  if (pronta !== undefined) return pronta
  const some = new Set(fecham)
  const viram = niveis === null ? null : oQueViram(niveis, vivas)
  const nova = malha.map((v, q) => (some.has(dono[q]) ? ROCHA : niveis === null || viram === null ? v : (viram.get(niveis.mancha[q]) ?? v)))
  semColunasDaZona(nova, medida, grade, escondido)
  const cortados = comCelulas(blocos, nova, medida, undefined, falta)
  if (prontas.size >= MAX_CORTES) prontas.clear()
  prontas.set(qual, cortados)
  return cortados
}

/** A lembrança depois do recorte com o que a zona só tapou de volta: a célula que ela não viu de novo é a que lembrava. */
export function comOTapadoDeVolta(agora: CavernaLembrada, antes: CavernaLembrada, tapada: CavernaLembrada, map: Tamanho): CavernaLembrada {
  if (antes === tapada || agora.cara.grade !== antes.cara.grade) return agora
  const cara = comEnfeites(comAsPassagensDeVolta(agora.cara, antes.cara.passagens, tapada.cara.passagens), enfeitesTapadosDeVolta(agora.cara.enfeites, antes.cara.enfeites, tapada.cara.enfeites))
  if (antes.blocos === tapada.blocos) return cara === agora.cara ? agora : { ...agora, cara }
  const medida = medidaDaMalha(map, antes.cara.grade)
  const [a, b, c] = [antes, tapada, agora].map((v) => malhaInteira(v.blocos, medida, DESCONHECIDA))
  const voltaram = new Uint8Array(c.length)
  for (let q = 0; q < c.length; q += 1) {
    if (a[q] === b[q] || c[q] !== b[q]) continue
    c[q] = a[q]
    voltaram[q] = 1
  }
  return { cara: comEnfeites(cara, enfeitesDeVolta(cara.enfeites, antes.cara.enfeites, medida, voltaram)), blocos: comCelulas(agora.blocos, c, medida, undefined, DESCONHECIDA) }
}

const SEM_PASSAGENS: readonly TrechoDePassagem[] = []
/** Sem nenhuma, o campo não existe: a caverna sem ponte vai como sempre foi. */
const comPassagens = ({ passagens: _antigas, ...cara }: CaraDaCaverna, passagens: TrechoDePassagem[]): CaraDaCaverna => (passagens.length === 0 ? cara : { ...cara, passagens })

/** Sem marca nenhuma, o campo não existe. */
function comEnfeites(cara: CaraDaCaverna, enfeites: CaraDaCaverna['enfeites']): CaraDaCaverna {
  if (cara.enfeites === enfeites) return cara
  const { enfeites: _antes, ...resto } = cara
  return enfeites === undefined ? resto : { ...resto, enfeites }
}

function comAsPassagensDeVolta(cara: CaraDaCaverna, antes: readonly TrechoDePassagem[] = SEM_PASSAGENS, tapadas: readonly TrechoDePassagem[] = SEM_PASSAGENS): CaraDaCaverna {
  const agora = cara.passagens ?? []
  const voltam = antes.filter((p) => !tapadas.includes(p) && !agora.some((o) => mesmaPassagem(p, o)))
  if (voltam.length === 0) return cara
  const usados = new Set(agora.map((p) => p.id))
  let ultimo = [...agora, ...antes].reduce((maior, { id }) => Math.max(maior, Number(id.slice(1)) || 0), 0)
  return comPassagens(cara, [...agora, ...voltam.map((p) => (usados.has(p.id) ? { ...p, id: `c${(ultimo += 1)}` } : p))])
}

/** A cara lembrada sem as marcas de plantas e pedras de dentro da zona. */
export const enfeitesSemAZona = (cara: CaraDaCaverna, { chave, escondido }: LugarDaCaverna): CaraDaCaverna => comEnfeites(cara, enfeitesForaDe(cara.enfeites, cara.grade, `zona:${chave}`, escondido))

/** As passagens lembradas sem as que a zona passou a esconder: as que saíram do mapa com ela e as que ela lembrava lá dentro. */
export function passagensSemAZona(cara: CaraDaCaverna, inteiras: LinhasDaMalha, semEla: LinhasDaMalha, escondido: (p: RegionPoint) => boolean): CaraDaCaverna {
  if (cara.passagens === undefined) return cara
  const ficam = [...semEla.passagens, ...semEla.pontes]
  const sairam = [...inteiras.passagens, ...inteiras.pontes].filter((p) => !ficam.some((o) => mesmaPassagem(p, o)))
  const passagens = cara.passagens.filter((t) => ficam.some((o) => mesmaPassagem(t, o)) || !(sairam.some((p) => mesmaPassagem(t, p)) || mora(lugaresDaLinha(t), cara.grade, escondido)))
  return passagens.length === cara.passagens.length ? cara : comPassagens(cara, passagens)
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
  const daAntiga = antiga.cara.passagens ?? []
  const deNovo = (nova.cara.passagens ?? []).filter((p) => !daAntiga.some((o) => mesmaPassagem(p, o) || mesmaPassagem(o, p)))
  const cara = deNovo.length === 0 ? antiga.cara : comPassagens(antiga.cara, [...daAntiga, ...deNovo].map((p, i) => ({ ...p, id: `c${i + 1}` })))
  return { cara: comEnfeites(cara, enfeitesSomados({ enfeites: antiga.cara.enfeites, blocos: antiga.blocos }, nova.cara.enfeites)), blocos: [...doisLados, ...nova.blocos.filter((b) => !tem.has(b.id))] }
}

// ---------------------------------------------------------------- sala secreta

const semSecretaDe = new WeakMap<Blocos, Map<string, Blocos>>()

/** O lugar da sala secreta que continua fechada vira o que está encostado nela do lado de fora. */
function blocosSemASecreta(inteiros: Blocos, map: Tamanho, grade: number, fechadas: readonly Region[], secreta: LugarDaCaverna): Blocos {
  const salas = fechadas.flatMap((r) => celulasDoContorno(r.points, grade) ?? [])
  if (salas.length === 0) return inteiros
  const blocos = blocosSemAsIlhas(inteiros, map, grade, secreta)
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
  const encostaDeFora = (i: number, j: number, vale: (celula: number) => boolean): boolean =>
    EM_VOLTA.some(([di, dj]) => vale(celulaEm(leitura, i + di, j + dj)) && !naSala(salas, i + di, j + dj))
  for (const { i0, j0, w, h, bits } of salas) {
    for (let j = j0; j < Math.min(j0 + h, A); j += 1) {
      for (let i = i0; i < Math.min(i0 + w, L); i += 1) {
        if (bits[(j - j0) * w + i - i0] !== 1) continue
        malha[j * L + i] = encostaDeFora(i, j, ehAberta) ? ROCHA : DESCONHECIDA
        for (const [di, dj] of EM_VOLTA) {
          const [x, y] = [i + di, j + dj]
          if (celulaEm(leitura, x, y) === ROCHA && !naSala(salas, x, y) && !encostaDeFora(x, y, (v) => v === SEM || ehAberta(v))) malha[y * L + x] = DESCONHECIDA
        }
      }
    }
  }
  const naSecreta = ({ x, y }: RegionPoint): boolean => naSala(salas, Math.floor(x * CELULAS), Math.floor(y * CELULAS))
  const passagens = cara.passagens?.filter((t) => !mora(lugaresDaLinha(t), 1, naSecreta))
  const ficam = comCelulas(blocos, malha, medida, undefined, DESCONHECIDA)
  return { cara: comEnfeites(passagens === undefined || passagens.length === cara.passagens?.length ? cara : comPassagens(cara, passagens), soDoQueConhece(cara.enfeites, ficam)), blocos: ficam }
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

/** As cavernas do mapa com outros blocos, outras ligações e outras marcas; nada mudou: a própria lista. A caverna trocada volta sempre no mesmo objeto. */
function comOsBlocos(cavernas: CavernaDoMapa[], trocar: (caverna: CavernaDoMapa) => Blocos, ligacoesDe = ({ ligacoes }: CavernaDoMapa): LigacaoDaCaverna[] | undefined => ligacoes, enfeitesDe = ({ enfeites }: CavernaDoMapa): CavernaDoMapa['enfeites'] => enfeites): CavernaDoMapa[] {
  const novas = cavernas.map((caverna) => {
    const blocos = trocar(caverna)
    const ligacoes = ligacoesDe(caverna)
    const enfeites = enfeitesDe(caverna)
    if (blocos === caverna.blocos && ligacoes === caverna.ligacoes && enfeites === caverna.enfeites) return caverna
    const guardadas = trocadas.get(caverna) ?? new WeakMap<Blocos, CavernaDoMapa>()
    trocadas.set(caverna, guardadas)
    const antes = guardadas.get(blocos)
    if (antes !== undefined && antes.ligacoes === ligacoes && antes.enfeites === enfeites) return antes
    const { enfeites: _doMestre, ...resto } = caverna
    const nova: CavernaDoMapa = { ...resto, blocos, ...(ligacoes === undefined ? {} : { ligacoes }), ...(enfeites === undefined ? {} : { enfeites }) }
    guardadas.set(blocos, nova)
    return nova
  })
  return novas.every((c, k) => c === cavernas[k]) ? cavernas : novas
}

const semAsQueMoram = new WeakMap<LigacaoDaCaverna[], Map<string, LigacaoDaCaverna[]>>()

/** As ligações sem as que moram no escondido. `chave` diz qual é ele; nada saiu: a própria lista. */
function ligacoesDeFora({ ligacoes, grade }: CavernaDoMapa, chave: string, escondido: (p: RegionPoint) => boolean): LigacaoDaCaverna[] | undefined {
  if (ligacoes === undefined || ligacoes.length === 0) return ligacoes
  const daLista = semAsQueMoram.get(ligacoes) ?? new Map<string, LigacaoDaCaverna[]>()
  semAsQueMoram.set(ligacoes, daLista)
  const pronta = daLista.get(chave)
  if (pronta !== undefined) return pronta
  const ficam = ligacoes.filter((l) => !mora(lugaresDaLinha(l), grade, escondido))
  const novas = ficam.length === ligacoes.length ? ligacoes : ficam
  if (daLista.size >= MAX_CORTES) daLista.clear()
  daLista.set(chave, novas)
  return novas
}

type MapaDoAndar = Tamanho & Pick<MapData, 'cavernas'>

export const cavernasSemAZona = (map: MapaDoAndar, zona: LugarDaCaverna, fichas: readonly RegionPoint[]): CavernaDoMapa[] | undefined =>
  map.cavernas === undefined ? undefined : comOsBlocos(map.cavernas, (c) => blocosSemAZona(c.blocos, map, c.grade, zona, fichas), (c) => ligacoesDeFora(c, `zona:${zona.chave}`, zona.escondido), (c) => enfeitesForaDe(c.enfeites, c.grade, `zona:${zona.chave}`, zona.escondido))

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
  const naSecreta = (p: RegionPoint): boolean => fechadas.some((r) => dentroDoAnel(p, r.points))
  const semElas = semSaberDasSalas(comOsBlocos(cavernas, (c) => blocosSemASecreta(c.blocos, map, c.grade, fechadas, { chave: `secreta:${chave}`, escondido: naSecreta, noAnel: naSecreta }), (c) => ligacoesDeFora(c, `secreta:${chave}`, naSecreta)), fechadas.map((r) => r.id))
  if (cortes.size >= MAX_CORTES) cortes.clear()
  cortes.set(chave, semElas)
  return semElas
}

export const cavernasAteABorda = (map: MapaDoAndar): CavernaDoMapa[] | undefined =>
  map.cavernas === undefined ? undefined : comOsBlocos(map.cavernas, (c) => blocosAteABorda(c.blocos, map, c.grade))
