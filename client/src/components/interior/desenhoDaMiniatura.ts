import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { tracosDoGlifo } from '../../lib/mobilia'
import { mobiliarSala, type PedidoDoInterior, type RecusaDoInterior } from '../../regras/interior/aplicar'
import { objetosDoComodo } from '../../regras/interior/citados'
import { faixaLivre, type OpcoesDaFaixa } from '../../regras/interior/faixaLivre'
import { doQuadroAoMundo, gradeDaSala, noQuadro, type MapaDaGrade } from '../../regras/interior/gradeDaSala'
import { modeloDeInterior, type ModeloDeInterior, type PapelDaPeca } from '../../regras/interior/modelos'
import type { MapData, Prop, RegionPoint, TipoMobilia } from '../../types/map'

/*
 * O DESENHO DA MINIATURA (interiores prontos, I3): o que a `MiniaturaDoArranjo` pinta, sem React nem Pixi. A miniatura
 * de um modelo é o mesmo `mobiliarSala` do clique, rodado sobre o mapa sem tocar na store: o mestre vê antes de
 * clicar exatamente o que o clique vai pôr (a vez, o Trocar ou Somar e os ajustes entram iguais). Tudo em px de
 * mundo; quem encaixa no cartão é o `viewBox`.
 */

/** O tom de cada peça na miniatura, pelo papel dela no modelo. `fica` = o que já estava e o clique não tira. */
export type TomDaPeca = 'dormir' | 'superficie' | 'assento' | 'guardar' | 'fogo' | 'altar' | 'agua' | 'enfeite' | 'fica'

const TOM_DO_PAPEL: Readonly<Record<PapelDaPeca, TomDaPeca>> = {
  cama: 'dormir',
  armario: 'guardar',
  estante: 'guardar',
  guarda: 'guardar',
  mesaComCadeiras: 'superficie',
  assento: 'assento',
  balcao: 'superficie',
  bancada: 'superficie',
  fogo: 'fogo',
  altar: 'altar',
  banheiro: 'agua',
  enfeite: 'enfeite',
}

export interface PecaDaMiniatura {
  readonly id: string
  /** O centro, em px de mundo. */
  readonly x: number
  readonly y: number
  /** Graus, horário (`Prop.rotation`). */
  readonly giro: number
  readonly largura: number
  readonly altura: number
  readonly tom: TomDaPeca
  /** Peça de chão (o tapete): vai por baixo das outras. */
  readonly chao: boolean
  /** O glifo do catálogo (`tracosDoGlifo`) como caminho SVG, em volta do centro e sem giro. */
  readonly glifo: string
}

export interface DesenhoDaMiniatura {
  readonly pecas: readonly PecaDaMiniatura[]
  /** Quantas peças o clique põe (as de tom `fica` não contam). Zero = o modelo não cabe nesta sala. */
  readonly postas: number
  /** Quantas peças do modelo ficaram de fora (não couberam, ou sem peça na época). */
  readonly faltou: number
  /** O nome do arranjo sorteado, quando a regra o der (as variantes por modelo); `null` até lá. */
  readonly variante: string | null
  readonly recusa: RecusaDoInterior | null
}

export interface PortaNaPlanta {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly secreta: boolean
}

/** A planta da sala, igual em todos os cartões: o chão, as sub-salas (outros cômodos) e as portas. */
export interface PlantaDaSala {
  readonly caixa: { readonly x: number; readonly y: number; readonly largura: number; readonly altura: number }
  /** O contorno do chão, no formato do atributo `points`. */
  readonly chao: string
  readonly subSalas: readonly string[]
  readonly portas: readonly PortaNaPlanta[]
  /** O lado de uma casa, em px de mundo. */
  readonly casa: number
}

/** A faixa livre da sala (frente das portas e caminho entre elas) e o tamanho dela em casas. */
export interface FaixaDaSala {
  /** As casas reservadas como um caminho SVG só. */
  readonly caminho: string
  readonly colunas: number
  readonly linhas: number
}

/** A margem em volta da sala no cartão, em casas: a porta na borda não encosta na moldura. */
const MARGEM_EM_CASAS = 0.35
/** A porta é desta sala se o meio dela fica a até isto da borda, em casas (o mesmo da `gradeDaSala`). */
const PORTA_PERTO_DA_BORDA = 0.6

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0
const umaCasa = (n: number): number => Math.round(n * 10) / 10

function pontos(lista: readonly RegionPoint[]): string {
  return lista.map((p) => `${umaCasa(p.x)},${umaCasa(p.y)}`).join(' ')
}

/** Distância do ponto ao segmento. */
function distanciaAoSegmento(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const comprimento = dx * dx + dy * dy
  const t = comprimento === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / comprimento))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

function pertoDaBorda(p: RegionPoint, poligono: readonly RegionPoint[], tolerancia: number): boolean {
  for (let i = 0; i < poligono.length; i += 1) if (distanciaAoSegmento(p, poligono[i], poligono[(i + 1) % poligono.length]) <= tolerancia) return true
  return false
}

/** A planta da sala: sai na hora (só polígono e paredes), antes de qualquer arranjo. `null` = a sala sumiu. */
export function plantaDaSala(map: Pick<MapData, 'regions' | 'walls' | 'grid'>, salaId: string): PlantaDaSala | null {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined || sala.points.length < 3) return null
  const casa = map.grid > 0 ? map.grid : 1
  const xs = sala.points.map((p) => p.x)
  const ys = sala.points.map((p) => p.y)
  const margem = casa * MARGEM_EM_CASAS
  const x = Math.min(...xs) - margem
  const y = Math.min(...ys) - margem
  const piso = pisoDe(sala)
  const subSalas = map.regions.filter((r) => r.parentId === sala.id && r.id !== sala.id && pisoDe(r) === piso && r.points.length >= 3).map((r) => pontos(r.points))
  const portas: PortaNaPlanta[] = []
  for (const w of map.walls) {
    if (w.door === null || pisoDe(w) !== piso) continue
    const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
    if (!pertoDaBorda(meio, sala.points, casa * PORTA_PERTO_DA_BORDA)) continue
    portas.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, secreta: w.door.secret === true })
  }
  return {
    caixa: { x, y, largura: Math.max(...xs) - Math.min(...xs) + 2 * margem, altura: Math.max(...ys) - Math.min(...ys) + 2 * margem },
    chao: pontos(sala.points),
    subSalas,
    portas,
    casa,
  }
}

/** A faixa livre como a regra a reserva (`faixaLivre`), sem os móveis que o próximo clique tira. `null` = sem grade. */
export function faixaDaSala(map: MapaDaGrade, salaId: string, opcoes: OpcoesDaFaixa, tirarAntes: readonly string[] = []): FaixaDaSala | null {
  const sai = new Set(tirarAntes)
  const base = sai.size === 0 ? map : { ...map, props: map.props.filter((p) => !sai.has(p.id)) }
  const g = gradeDaSala(base, salaId)
  if (g === null) return null
  const { reservada } = faixaLivre(g, opcoes)
  let caminho = ''
  for (let i = 0; i < reservada.length; i += 1) {
    if (reservada[i] === 0) continue
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    const cantos = [noQuadro(g, c, l), noQuadro(g, c + 1, l), noQuadro(g, c + 1, l + 1), noQuadro(g, c, l + 1)].map((p) => doQuadroAoMundo(g.quadro, p))
    caminho += `M${cantos.map((p) => `${umaCasa(p.x)} ${umaCasa(p.y)}`).join('L')}Z`
  }
  return { caminho, colunas: g.colunas, linhas: g.linhas }
}

/** O tom de cada tipo do catálogo no modelo: o da primeira peça que o tem; as cadeiras da mesa são assento. */
function tonsDoModelo(modelo: ModeloDeInterior): ReadonlyMap<TipoMobilia, TomDaPeca> {
  const tons = new Map<TipoMobilia, TomDaPeca>()
  for (const peca of modelo.pecas) {
    for (const c of peca.candidatos) if (!tons.has(c.tipo)) tons.set(c.tipo, TOM_DO_PAPEL[peca.papel])
    for (const c of peca.cadeiras?.candidatos ?? []) if (!tons.has(c.tipo)) tons.set(c.tipo, 'assento')
  }
  return tons
}

function glifoDe(p: Prop): string {
  if (p.mobilia === undefined) return ''
  return tracosDoGlifo(p.mobilia, p.width, p.height)
    .map((t) => `M${umaCasa(t.x1)} ${umaCasa(t.y1)}L${umaCasa(t.x2)} ${umaCasa(t.y2)}`)
    .join('')
}

/** O `nome` de um registro (`{ nome: 'Taverna de porto' }`), ou `null`. */
function nomeDe(coisa: unknown): string | null {
  if (typeof coisa !== 'object' || coisa === null) return null
  const nome: unknown = Reflect.get(coisa, 'nome')
  return typeof nome === 'string' && nome.length > 0 ? nome : null
}

/**
 * O nome do arranjo sorteado, se a regra o expuser no resultado (`variante`: a variante com `nome`, ou o `id`/`codigo`
 * dela, procurado nas `variantes` do modelo). Lido pela forma, sem o tipo: hoje o resultado ainda não traz a variante
 * (as variantes estão chegando em `regras/interior/modelos/`), sai `null` e o cartão não mostra a linha. Quando o
 * campo chegar, o nome aparece embaixo da miniatura sem mudar a tela.
 */
export function nomeDaVariante(resultado: object, modelo?: ModeloDeInterior): string | null {
  const v: unknown = Reflect.get(resultado, 'variante')
  if (typeof v !== 'string') return nomeDe(v)
  if (v.length === 0) return null
  const variantes: unknown = modelo === undefined ? undefined : Reflect.get(modelo, 'variantes')
  if (Array.isArray(variantes)) {
    for (const variante of variantes) {
      if (typeof variante !== 'object' || variante === null) continue
      if (Reflect.get(variante, 'id') === v || Reflect.get(variante, 'codigo') === v) return nomeDe(variante) ?? v
    }
  }
  return v
}

/** O desenho de um modelo nesta sala: o clique simulado, sem store. A mesma vez e as mesmas opções dão o mesmo. */
export function desenhoDaMiniatura(map: MapData, pedido: PedidoDoInterior): DesenhoDaMiniatura {
  let n = 0
  const resultado = mobiliarSala(map, pedido, () => `miniatura-${(n += 1)}`)
  const modelo = modeloDeInterior(pedido.modeloId)
  const sala = resultado.map.regions.find((r) => r.id === pedido.salaId)
  if (resultado.recusa !== undefined || modelo === undefined || sala === undefined) {
    return { pecas: [], postas: 0, faltou: 0, variante: null, recusa: resultado.recusa ?? (modelo === undefined ? 'sem-modelo' : 'sem-sala') }
  }
  const postos = new Set(resultado.postos)
  const tons = tonsDoModelo(modelo)
  const pecas = objetosDoComodo(resultado.map, sala).map(
    (p): PecaDaMiniatura => ({
      id: p.id,
      x: p.x,
      y: p.y,
      giro: p.rotation ?? 0,
      largura: p.width,
      altura: p.height,
      tom: postos.has(p.id) ? ((p.mobilia === undefined ? undefined : tons.get(p.mobilia)) ?? 'guardar') : 'fica',
      chao: ehMovelDoChao(p.mobilia),
      glifo: glifoDe(p),
    }),
  )
  // O de chão primeiro: o tapete fica por baixo da mesa, como no mapa.
  pecas.sort((a, b) => Number(b.chao) - Number(a.chao))
  return { pecas, postas: resultado.postos.length, faltou: resultado.faltou.length, variante: nomeDaVariante(resultado, modelo), recusa: null }
}
