import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { tracosDoGlifo } from '../../lib/mobilia'
import { mobiliarSala, type PedidoDoInterior, type RecusaDoInterior } from '../../regras/interior/aplicar'
import { objetosDoComodo, tirarOsSoltos, type ListasDeFora } from '../../regras/interior/citados'
import { faixaLivre, type OpcoesDaFaixa } from '../../regras/interior/faixaLivre'
import { doQuadroAoMundo, gradeDaSala, noQuadro, type GradeDaSala, type MapaDaGrade } from '../../regras/interior/gradeDaSala'
import { MODELOS_DE_INTERIOR, modeloDeInterior, type ModeloDeInterior, type PapelDaPeca } from '../../regras/interior/modelos'
import { aplicarPlanta, type PedidoDeAplicar } from '../../regras/interior/planta/aplicarPlanta'
import { casasDaArestaNaGrade, type PlantaGerada } from '../../regras/interior/planta/gerador'
import { portasDeFora, type PortaDeFora } from '../../regras/interior/planta/portasDeFora'
import { NIVEL_DO_USO, type UsoDoComodo } from '../../regras/interior/planta/programa'
import { todasAsVariantes, VARIANTE_DE_BASE, varianteDoModelo } from '../../regras/interior/variantes'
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
  /** O nome da variante que o clique põe (`nomeDaVariante`); `null` na base do modelo. */
  readonly variante: string | null
  readonly recusa: RecusaDoInterior | null
  /** Só da Casa inteira: o contorno de cada zona (sala, cozinha, quarto), no formato do atributo `points`. */
  readonly zonas?: readonly string[]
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

/**
 * A faixa livre como a regra a reserva (`faixaLivre`), sem os móveis do clique anterior que o próximo clique tira. Eles
 * saem pelo mesmo filtro do `mobiliarSala` (`tirarOsSoltos`): o que ganhou uso no meio (citado, ou com algo dentro)
 * fica e ocupa casas, como no clique. `null` = sem grade.
 */
export function faixaDaSala(map: MapData, salaId: string, opcoes: OpcoesDaFaixa, tirarAntes: readonly string[] = [], fora: ListasDeFora = {}): FaixaDaSala | null {
  const base = tirarOsSoltos(map, tirarAntes, fora).map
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
  // A Casa inteira põe peças de vários modelos: o tom de cada tipo vem de todos eles, com as variantes.
  const modelos = modelo.casaInteira === true ? MODELOS_DE_INTERIOR : [modelo]
  for (const m of modelos) {
    for (const v of todasAsVariantes(m)) {
      for (const peca of v.pecas) {
        for (const c of peca.candidatos) if (!tons.has(c.tipo)) tons.set(c.tipo, TOM_DO_PAPEL[peca.papel])
        for (const c of peca.cadeiras?.candidatos ?? []) if (!tons.has(c.tipo)) tons.set(c.tipo, 'assento')
      }
    }
  }
  return tons
}

/** Os tons de cada modelo, calculados uma vez (a fila das miniaturas pede o mesmo modelo várias vezes). */
const TONS = new Map<string, ReadonlyMap<TipoMobilia, TomDaPeca>>()
function tonsGuardados(modelo: ModeloDeInterior): ReadonlyMap<TipoMobilia, TomDaPeca> {
  const ja = TONS.get(modelo.id)
  if (ja !== undefined) return ja
  const tons = tonsDoModelo(modelo)
  TONS.set(modelo.id, tons)
  return tons
}

function glifoDe(p: Prop): string {
  if (p.mobilia === undefined) return ''
  return tracosDoGlifo(p.mobilia, p.width, p.height)
    .map((t) => `M${umaCasa(t.x1)} ${umaCasa(t.y1)}L${umaCasa(t.x2)} ${umaCasa(t.y2)}`)
    .join('')
}

/**
 * O nome da variante que o arranjo usou (`ResultadoDoInterior.variante`, o id): "Casal com lareira". A base (as peças
 * do modelo) não tem nome próprio, só o do modelo, que o cartão já mostra: `null`, e a linha não aparece.
 */
export function nomeDaVariante(modelo: ModeloDeInterior, id: string | undefined): string | null {
  const variante = varianteDoModelo(modelo, id)
  return variante.id === VARIANTE_DE_BASE ? null : variante.nome
}

/** A peça do mapa como a miniatura a pinta. */
export function pecaDaMiniatura(p: Prop, tom: TomDaPeca): PecaDaMiniatura {
  return { id: p.id, x: p.x, y: p.y, giro: p.rotation ?? 0, largura: p.width, altura: p.height, tom, chao: ehMovelDoChao(p.mobilia), glifo: glifoDe(p) }
}

/** O de chão primeiro: o tapete fica por baixo da mesa, como no mapa. */
export const deChaoPrimeiro = (pecas: PecaDaMiniatura[]): PecaDaMiniatura[] => pecas.sort((a, b) => Number(b.chao) - Number(a.chao))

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
  const tons = tonsGuardados(modelo)
  const pecas = deChaoPrimeiro(
    objetosDoComodo(resultado.map, sala).map((p) => pecaDaMiniatura(p, postos.has(p.id) ? ((p.mobilia === undefined ? undefined : tons.get(p.mobilia)) ?? 'guardar') : 'fica')),
  )
  const zonas = resultado.zonas?.map((z) => pontos(z.cantos))
  return { pecas, postas: resultado.postos.length, faltou: resultado.faltou.length, variante: nomeDaVariante(modelo, resultado.variante), recusa: null, ...(zonas === undefined ? {} : { zonas }) }
}

/*
 * A PLANTA DA CASA NA MINIATURA (Cidade viva, parte 5, P7a): o pintor da folha do P5 (`planta.folhaP5.test.ts`, que o
 * dono leu como casa). O chão de cada cômodo pelo nível (cinza o corredor e a entrada, azul quarto e banho, amarelo a
 * sala, bege o resto), as paredes de dentro como linha e as portas de dentro, a aberta laranja e a fechada vermelha. O
 * traçado sai na hora, da planta na grade; os móveis vêm depois, da planta aplicada de mentira (`aplicarPlanta` sobre a
 * casa sem a planta, a mesma que a store refaz).
 */

/** O tom do chão de um cômodo na miniatura da planta. */
export type ChaoDaPlanta = 'circulacao' | 'sala' | 'privado' | 'servico'

/** A ordem de pintura dos chãos: um caminho por tom. */
const CHAOS_DA_PLANTA: readonly ChaoDaPlanta[] = ['servico', 'sala', 'privado', 'circulacao']

/** O chão pelo uso: a circulação à parte; o resto pelo nível do §2.2 (0 sala, 1 serviço, 2 privado). */
export function chaoDoUso(uso: UsoDoComodo): ChaoDaPlanta {
  if (uso === 'corredor' || uso === 'hall') return 'circulacao'
  const nivel = NIVEL_DO_USO[uso]
  return nivel === 0 ? 'sala' : nivel === 2 ? 'privado' : 'servico'
}

export interface TracadoDaPlanta {
  /** O chão dos cômodos, um caminho SVG por tom (os tons sem cômodo não vêm). */
  readonly chaos: readonly { readonly tom: ChaoDaPlanta; readonly caminho: string }[]
  /** As paredes de dentro, sem as portas, num caminho só. */
  readonly paredes: string
  readonly portasAbertas: string
  readonly portasFechadas: string
  /** O portão do quintal, na parede de fora (a chave da tela o esconde). */
  readonly portao: string
}

/** O canto (coluna, linha) da grade, no mundo. O da beira vai até a parede de fora: a sobra da casa quebrada é do cômodo. */
function cantoNoMundo(g: GradeDaSala, coluna: number, linha: number): RegionPoint {
  const p = noQuadro(g, coluna, linha)
  const xs = g.poligono?.map((q) => q.x) ?? []
  const ys = g.poligono?.map((q) => q.y) ?? []
  const naBeira = (v: number, k: number, fim: number, borda: readonly number[]): number => (borda.length === 0 ? v : k === 0 ? Math.min(...borda) : k === fim ? Math.max(...borda) : v)
  return doQuadroAoMundo(g.quadro, { x: naBeira(p.x, coluna, g.colunas, xs), y: naBeira(p.y, linha, g.linhas, ys) })
}

const ponto = (p: RegionPoint): string => `${umaCasa(p.x)} ${umaCasa(p.y)}`

/** A aresta da grade (`arestaDaGrade`) como segmento SVG no mundo: a divisa entre as duas casas. */
function segmentoDaAresta(g: GradeDaSala, chave: number): string {
  const [a, b] = casasDaArestaNaGrade(g.colunas, chave)
  const c = a % g.colunas
  const l = Math.floor(a / g.colunas)
  const [de, ate] = b === a + 1 ? [cantoNoMundo(g, c + 1, l), cantoNoMundo(g, c + 1, l + 1)] : [cantoNoMundo(g, c, l + 1), cantoNoMundo(g, c + 1, l + 1)]
  return `M${ponto(de)}L${ponto(ate)}`
}

/** O traçado da planta na grade em que ela nasceu: os chãos por tom (uma fita por linha de casas), as paredes e as portas. */
export function tracadoDaPlanta(g: GradeDaSala, planta: PlantaGerada, mapa: Pick<MapaDaGrade, 'regions'>): TracadoDaPlanta {
  const naParedeDeFora = portasDeFora(g, planta, mapa)
  const deFora = (tipo: PortaDeFora['tipo']): string => naParedeDeFora.flatMap((p) => (p.tipo === tipo ? [`M${ponto(p.a)}L${ponto(p.b)}`] : [])).join('')
  const tomDaCasa = new Int8Array(g.colunas * g.linhas).fill(-1)
  for (const cm of planta.comodos) {
    const tom = CHAOS_DA_PLANTA.indexOf(chaoDoUso(cm.comodo.uso))
    for (const i of cm.casas) if (i >= 0 && i < tomDaCasa.length) tomDaCasa[i] = tom
  }
  const caminhos = CHAOS_DA_PLANTA.map(() => '')
  for (let l = 0; l < g.linhas; l += 1) {
    let c = 0
    while (c < g.colunas) {
      const tom = tomDaCasa[l * g.colunas + c]
      let fim = c + 1
      while (fim < g.colunas && tomDaCasa[l * g.colunas + fim] === tom) fim += 1
      if (tom >= 0) {
        const cantos = [cantoNoMundo(g, c, l), cantoNoMundo(g, fim, l), cantoNoMundo(g, fim, l + 1), cantoNoMundo(g, c, l + 1)]
        caminhos[tom] += `M${cantos.map(ponto).join('L')}Z`
      }
      c = fim
    }
  }
  const daPorta = new Set(planta.portas.flatMap((p) => p.arestas))
  const juntar = (arestas: readonly number[]): string => arestas.map((a) => segmentoDaAresta(g, a)).join('')
  return {
    chaos: CHAOS_DA_PLANTA.map((tom, k) => ({ tom, caminho: caminhos[k] })).filter((ch) => ch.caminho.length > 0),
    paredes: juntar(planta.paredes.filter((a) => !daPorta.has(a))),
    portasAbertas: juntar(planta.portas.filter((p) => p.aberta).flatMap((p) => p.arestas)),
    portasFechadas: juntar(planta.portas.filter((p) => !p.aberta).flatMap((p) => p.arestas)) + deFora('rua'),
    portao: deFora('portao'),
  }
}

/** O traçado com todas as portas de dentro fechadas: a chave da tela desligada, sem refazer as paredes. */
export const comAsPortasFechadasNoTracado = (t: TracadoDaPlanta): TracadoDaPlanta => (t.portasAbertas.length === 0 ? t : { ...t, portasAbertas: '', portasFechadas: t.portasFechadas + t.portasAbertas })

/**
 * Os móveis da planta nesta casa: a planta aplicada sobre a casa sem a planta (`base`, na `grade` da geração), como a
 * store faz no clique. O que já estava na casa e fica vem apagado (`fica`).
 */
export function desenhoDaPlanta(base: MapData, grade: GradeDaSala, planta: PlantaGerada, pedido: PedidoDeAplicar): DesenhoDaMiniatura {
  let n = 0
  const aplicada = aplicarPlanta(base, grade, planta, pedido, () => `miniatura-${(n += 1)}`)
  const sala = base.regions.find((r) => r.id === grade.salaId)
  if (aplicada === null || sala === undefined) return { pecas: [], postas: 0, faltou: 0, variante: null, recusa: 'sem-sala' }
  const ficam = objetosDoComodo(base, sala).map((p) => pecaDaMiniatura(p, 'fica'))
  const postas = aplicada.moveis.map((p) => pecaDaMiniatura(p, 'guardar'))
  const faltou = aplicada.comodos.reduce((soma, c) => soma + c.arranjo.faltou.length, 0)
  return { pecas: deChaoPrimeiro([...ficam, ...postas]), postas: postas.length, faltou, variante: null, recusa: null }
}
