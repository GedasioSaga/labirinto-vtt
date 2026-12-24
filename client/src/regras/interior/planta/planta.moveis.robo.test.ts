import { expect, it, vi } from 'vitest'
import { mulberry32 } from '../../../lib/dados3d/acaso'
import { fraseDaPlanta } from '../../../components/interior/fraseDaPlanta'
import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../../lib/mapFactory'
import type { MapData, Prop, RegionPoint, Wall } from '../../../types/map'
import { chaveDoMovel } from '../../../pixi/moveis/chaveDoMovel'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { movelDaPeca } from '../aplicar'
import { ehModeloDaRegua } from '../regua/comodos'
import { conferirSala } from '../regua/faltas'
import { arranjar, type Arranjo } from '../arranjo'
import { desenhoDaPeca } from '../desenhoDasPecas'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, gradeDaSala, LADOS, type GradeDaSala, type Lado } from '../gradeDaSala'
import { modeloDeInterior } from '../modelos'
import { tocaACaixa } from '../paredeTorta'
import { retangulo, salaDeProva } from '../salasDeProva.fixture'
import { varianteDoModelo } from '../variantes'
import { assentosDaSala, lugaresDoPiso } from '../../vida/assentos'
import { ANEXOS_DE_TRABALHO } from './acesso'
import { FAIXAS_DA_PLANTA, opcoesDaPlanta } from './limitesDaPlanta'
import { categoriaDoMinimo, ehQuintalDaSobra, maximoDoComodo } from './programa'
import { areaIdeal } from './tamanhos'
import { casaPlanejada, type CasaPlanejada, type PortaDaRua } from './casaPlanejada.fixture'
import { faltasDaPlanta, type RegraDoDesenho } from './faltasDaPlanta.testkit'
import { partesDasSementes } from './partesDoRobo.testkit'
import { salaDoComodo } from './salaDoComodo'

/*
 * ROBÔ DOS MÓVEIS DA PLANTA (P5, §7 do plano): a Casa de família nos 3 tamanhos e nas 3 riquezas, mais a 31x15 pobre
 * moderna, com a 1ª planta do conjunto aplicada (paredes e móveis). Mede, nos móveis como vão ao mapa:
 * - a RÉGUA DO MOBILIAR (24/12/2026) em cada cômodo retangular, como numa sala do mapa: 95% ou mais sem nenhuma falta. Ela
 *   entra no lugar do teto de 45% de densidade do P5.1: aquela conta dá a casa inteira ao móvel que toca um canto dela, e
 *   o quarto de 12 casas com a cama, o criado-mudo e o baú já dava 58%. Cada cômodo agora sai do Mobiliar que o dono
 *   aprovou, e o "cheio demais" é a `ocupacaoMaxima` da régua dele, pela pegada de verdade;
 * - o "vazio demais" do P5.1 fica: sala, quarto, cozinha e jantar com 25% ou mais, e os anexos de trabalho com 20% ou
 *   mais, em 95% ou mais;
 * - P5.1: 0 casas com os anexos de trabalho acima de 40% da área útil (sem corredor e hall), 0 com anexo repetido, 0 com
 *   a sala menor que o maior anexo; 0 assentos sem chegada alcançável da porta (`regras/vida/assentos.ts`, com as
 *   portas de dentro abertas); casas sem planta em até 1%;
 * - o maior quadrado livre de cada cômodo até 8x8 (fora o corredor, de 1 a 2 casas de largura, e desde 24/12/2026 o
 *   quintal da sobra, que é o resto do lote a céu aberto: 9x9 de grama atrás de uma casa pobre não é defeito);
 * - a casa inteira com até 78% das casas sem móvel que barra (corredor e hall incluídos);
 * - 0 móveis cruzando parede (a pegada girada, encolhida 0,05 casa, contra toda parede e porta) e 0 tapando porta;
 * - pelo menos 90% das camas sós (fora o berço e a cama em fila) com a cabeceira rente a uma parede;
 * - 0 tapetes sem móvel em cima;
 * - P5.2: 0 cômodos acima de 1,5 vez o ideal da variante, 0 casas com a sala acima de 2 vezes o maior quarto ou do ideal
 *   dela (24/12/2026: ao lado do quarto pobre de 12 casas, a sala de 30 é a sala de sempre), 0 quartos abaixo do mínimo
 *   do tamanho deles. O ideal nunca é menor que o mínimo do cômodo: o do quarto de catre é 9, e ele já nasce com 12.
 * - 24/12/2026, o conselho dos cômodos: 0 em cada regra de `faltasDaPlanta.testkit.ts`, contadas uma a uma pelo desenho
 *   da peça (na parede, na beirada da porta da rua, fora de contexto) e a frase do cartão conferida nos contornos.
 * Antes de calibrar (§2.4), lista as variantes que ficam abaixo de 25% de densidade já na área ideal.
 * `PLANTA_SEMENTES` (padrão 200) e `PLANTA_RESUMO=<arquivo>` como no robô das plantas.
 */

const pedidas: unknown = import.meta.env.PLANTA_SEMENTES
const SEMENTES = typeof pedidas === 'string' && Number(pedidas) > 0 ? Math.floor(Number(pedidas)) : 200
/** Cada parte leva uns 3 minutos; as 200 sementes num teste só passavam do tempo e não diziam nada (24/12/2026). */
const SEMENTES_POR_PARTE = 25
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const DENSIDADE_MINIMA = 0.25
const VAZIO_MAXIMO = 8
const CASA_VAZIA_MAXIMA = 0.78
const CAMAS_NA_PAREDE = 0.9
/** Até onde a cabeceira pintada entra na parede, em casas. */
const POSTE_NA_PAREDE = 0.2
/** A pegada encolhida para a prova de parede, em casas. */
const RECUO_DA_PROVA = 0.05
/** O tapete conta como "com móvel em cima" com pelo menos esta fração de um móvel sobre ele (a régua do P4). */
const SOBRE_O_TAPETE = 0.25
const TAPETES = new Set<string>(['tapete', 'tapeteLongo', 'esteiraDePalha'])
/** A régua da densidade (P5.1): sala, quarto, cozinha e jantar (o banheiro e a despensa são cheios por natureza). */
const USOS_DA_DENSIDADE = new Set<string>(['quarto', 'salaDeEstar', 'jantar', 'cozinha'])
/** Salas de prova por variante na conta da área ideal. */
const SEMENTES_DA_IDEAL = 10

type Quad = readonly RegionPoint[]

/** Os cantos da pegada no quadro de uma grade, em casas. */
function cantosEmCasas(g: GradeDaSala, p: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>, recuoEmCasas: number): Quad {
  return cantosDoObjeto(p, recuoEmCasas * g.lado)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
}

/** As casas da grade que a pegada cobre. */
function casasCobertas(g: GradeDaSala, q: Quad): number[] {
  const xs = q.map((c) => c.x)
  const ys = q.map((c) => c.y)
  const out: number[] = []
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l <= Math.min(g.linhas - 1, Math.floor(Math.max(...ys))); l += 1) {
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(g.colunas - 1, Math.floor(Math.max(...xs))); c += 1) {
      if (tocaACaixa(q, c, l, c + 1, l + 1)) out.push(l * g.colunas + c)
    }
  }
  return out
}

/** O segmento a-b entra no quadrilátero convexo (encostar não conta): separação por eixos. */
function cruza(q: Quad, a: RegionPoint, b: RegionPoint): boolean {
  const eixos: RegionPoint[] = []
  for (let k = 0; k < q.length; k += 1) eixos.push({ x: -(q[(k + 1) % q.length].y - q[k].y), y: q[(k + 1) % q.length].x - q[k].x })
  eixos.push({ x: -(b.y - a.y), y: b.x - a.x })
  for (const e of eixos) {
    const pq = q.map((p) => p.x * e.x + p.y * e.y)
    const ps = [a.x * e.x + a.y * e.y, b.x * e.x + b.y * e.y]
    const tam = Math.hypot(e.x, e.y)
    if (tam < 1e-9) continue
    if (Math.max(...pq) <= Math.min(...ps) + 1e-6 * tam || Math.max(...ps) <= Math.min(...pq) + 1e-6 * tam) return false
  }
  return true
}

interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

const caixaDe = (q: Quad): Caixa => ({ x1: Math.min(...q.map((c) => c.x)), y1: Math.min(...q.map((c) => c.y)), x2: Math.max(...q.map((c) => c.x)), y2: Math.max(...q.map((c) => c.y)) })
const areaDa = (c: Caixa): number => Math.max(0, c.x2 - c.x1) * Math.max(0, c.y2 - c.y1)
const sobreposicao = (a: Caixa, b: Caixa): number => Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1))

/** O lado da caixa rente à parede do recorte em todas as casas dele (a régua de `arranjo.test.ts`). */
function renteAParede(g: GradeDaSala, cx: Caixa, lado: Lado, folga = 0.1): boolean {
  const borda = lado === 'norte' ? cx.y1 : lado === 'sul' ? cx.y2 : lado === 'oeste' ? cx.x1 : cx.x2
  const linha = Math.round(borda)
  if (Math.abs(borda - linha) > folga) return false
  const horizontal = lado === 'norte' || lado === 'sul'
  const [de, ate] = horizontal ? [cx.x1, cx.x2] : [cx.y1, cx.y2]
  const casa = lado === 'norte' || lado === 'oeste' ? linha : linha - 1
  for (let k = Math.floor(de + 0.1); k <= Math.ceil(ate - 0.1) - 1; k += 1) {
    if (k < 0 || casa < 0 || (horizontal ? k >= g.colunas || casa >= g.linhas : k >= g.linhas || casa >= g.colunas)) return false
    const i = horizontal ? casa * g.colunas + k : k * g.colunas + casa
    if (g.dentro[i] === 0 || (g.encosto[i] & BIT_DO_LADO[lado]) === 0) return false
  }
  return true
}

/** O lado do quadro para onde vão as costas da peça. */
function costasNoQuadro(g: GradeDaSala, giro: number): Lado {
  return LADOS[Math.round((((giro - g.quadro.giro) % 360) + 360) % 360 / 90) % 4]
}

/** O maior quadrado de casas livres entre `casas` (as outras contam como ocupadas). */
function maiorQuadrado(colunas: number, casas: readonly number[], livre: (i: number) => boolean): number {
  const dele = new Set(casas)
  const dp = new Map<number, number>()
  let maior = 0
  for (const i of [...casas].sort((a, b) => a - b)) {
    if (!livre(i)) continue
    const c = i % colunas
    const em = (j: number, ok: boolean): number => (ok && dele.has(j) ? dp.get(j) ?? 0 : 0)
    const v = 1 + Math.min(em(i - 1, c > 0), em(i - colunas, true), em(i - colunas - 1, c > 0))
    dp.set(i, v)
    maior = Math.max(maior, v)
  }
  return maior
}

interface Medida {
  comodos: number
  abaixo: number
  /** Os cômodos conferidos na régua do Mobiliar e os que têm alguma falta nela. */
  naRegua: number
  comFalta: number
  vazios: number
  casasVazias: number
  casas: number
  cruzando: number
  tapando: number
  camas: number
  camasNaParede: number
  tapetes: number
  tapetesSoltos: number
  /** P5.1: as casas com os anexos acima de 40% da área útil, com anexo repetido e com a sala menor que o maior anexo. */
  anexosAcima: number
  anexoRepetido: number
  salaMenor: number
  /** P5.1: os anexos de trabalho e os que ficam abaixo de 20%. */
  anexos: number
  anexosRalos: number
  /** P5.1: os assentos (lugares de sentar) e os sem chegada alcançável da porta, com as portas de dentro abertas. */
  assentos: number
  assentosSemAcesso: number
  /** P5.2: cômodos acima de 1,5 vez o ideal da variante, casas com a sala acima de 2 vezes o maior quarto e quartos abaixo do mínimo. */
  acimaDe15: number
  salaAcimaDosQuartos: number
  quartoAbaixo: number
  ms: number[]
  exemplos: Map<string, string[]>
  /** A densidade de cada variante, para a lista do relatório. */
  porVariante: Map<string, number[]>
}

const novaMedida = (): Medida => ({
  comodos: 0, abaixo: 0, naRegua: 0, comFalta: 0, vazios: 0, casasVazias: 0, casas: 0, cruzando: 0, tapando: 0, camas: 0, camasNaParede: 0, tapetes: 0, tapetesSoltos: 0,
  anexosAcima: 0, anexoRepetido: 0, salaMenor: 0, anexos: 0, anexosRalos: 0, assentos: 0, assentosSemAcesso: 0, acimaDe15: 0, salaAcimaDosQuartos: 0, quartoAbaixo: 0, ms: [], exemplos: new Map(), porVariante: new Map(),
})

const CAMPOS_DA_SOMA = [
  'comodos', 'abaixo', 'naRegua', 'comFalta', 'vazios', 'casasVazias', 'casas', 'cruzando', 'tapando', 'camas', 'camasNaParede', 'tapetes', 'tapetesSoltos',
  'anexosAcima', 'anexoRepetido', 'salaMenor', 'anexos', 'anexosRalos', 'assentos', 'assentosSemAcesso', 'acimaDe15', 'salaAcimaDosQuartos', 'quartoAbaixo',
] as const

/** Os anexos de trabalho somados acima disto da área útil (a casa sem o corredor e o hall) reprovam a casa (P5.1). */
const ANEXOS_ATE = 0.4
/** O anexo de trabalho com menos que isto de casas com móvel é ralo (P5.1). */
const DENSIDADE_DO_ANEXO = 0.2
/**
 * A fração mínima dos cômodos dentro da régua: sala, quarto, cozinha e jantar com 25% ou mais, anexos com 20% ou mais, e
 * sem falta na régua do Mobiliar. Os anexos tinham um limite conhecido de 79% (P5.2); com a oficina refeita em 24/12/2026
 * eles valem a meta.
 */
const DENTRO_DA_REGUA = 0.95
/** Casas sem planta nenhuma, no máximo (P5.1). */
const SEM_PLANTA_ATE = 0.01
/** P5.2: a sala de estar até tantas vezes a área do maior quarto. */
const SALA_ATE_O_QUARTO = 2
/** O salão da casa sem corredor é a casa quase toda (24/12/2026, o conselho dos cômodos, item 8), e o de uso misto também. */
const SALAO_ATE_O_QUARTO = FAIXAS_DA_PLANTA.salaAteOQuarto.maximo
const OPCOES = opcoesDaPlanta()
const OPCOES_DO_MISTO = opcoesDaPlanta({ tetoPeloIdeal: FAIXAS_DA_PLANTA.tetoPeloIdeal.maximo })

/** P5.2: o tamanho de cada cômodo (até 1,5 vez o ideal; o quarto no mínimo dele) e a sala até 2 vezes o maior quarto. */
function medirOsTamanhos(casa: CasaPlanejada, m: Medida, exemplo: (t: string, tipo?: string) => void): void {
  const { colunas } = casa.grade
  for (const c of casa.planta.comodos) {
    // O quintal da sobra é o resto do lote (decisão do dono, 19/12), não cômodo esticado.
    if (c.comodo.modelo === null || ehQuintalDaSobra(c.comodo)) continue
    const cs = c.casas.map((i) => i % colunas)
    const ls = c.casas.map((i) => Math.floor(i / colunas))
    const w = Math.max(...cs) - Math.min(...cs) + 1
    const h = Math.max(...ls) - Math.min(...ls) + 1
    const ideal = areaIdeal(c.comodo.modelo, c.comodo.variante)
    if (ideal !== undefined && c.casas.length > maximoDoComodo(c.comodo.uso, Math.max(ideal, c.comodo.minimo[0] * c.comodo.minimo[1]), c.comodo.minimo, casa.planta.programa.tipo === 'umComodo' ? OPCOES_DO_MISTO : OPCOES)) {
      m.acimaDe15 += 1
      exemplo(`${c.comodo.uso} de ${w}x${h} acima de 1,5 vez o ideal ${ideal}`, 'acimaDe15')
    }
    const cat = categoriaDoMinimo(c.comodo.uso, c.comodo.variante)
    if (c.comodo.uso === 'quarto' && cat !== null && (Math.min(w, h) < OPCOES.minimoDoComodo[cat][0] || Math.max(w, h) < OPCOES.minimoDoComodo[cat][1])) m.quartoAbaixo += 1
  }
  const maiorQuarto = Math.max(0, ...casa.planta.comodos.filter((c) => c.comodo.uso === 'quarto').map((c) => c.casas.length))
  const sala = casa.planta.comodos.find((c) => c.comodo.uso === 'salaDeEstar')
  if (sala !== undefined && maiorQuarto > 0 && sala.casas.length > Math.max(sala.comodo.ideal, (casa.planta.estrategia === 'salao' ? SALAO_ATE_O_QUARTO : SALA_ATE_O_QUARTO) * maiorQuarto)) {
    m.salaAcimaDosQuartos += 1
    exemplo(`sala de ${sala.casas.length} casas com o maior quarto de ${maiorQuarto}`, 'salaGrande')
  }
}

/** P5.1: os anexos de trabalho (40% da área útil, nenhum repetido, nenhum maior que a sala) e os assentos sem acesso. */
function medirOPrograma(casa: CasaPlanejada, m: Medida, exemplo: (t: string, tipo?: string) => void): void {
  const { planta } = casa
  const anexos = planta.comodos.filter((c) => ANEXOS_DE_TRABALHO.has(c.comodo.uso) && !ehQuintalDaSobra(c.comodo))
  const circulacao = planta.comodos.filter((c) => c.comodo.uso === 'corredor' || c.comodo.uso === 'hall').reduce((s, c) => s + c.casas.length, 0)
  const util = planta.comodos.reduce((s, c) => s + c.casas.length, 0) - circulacao
  const deAnexo = anexos.reduce((s, c) => s + c.casas.length, 0)
  if (deAnexo > ANEXOS_ATE * util) {
    m.anexosAcima += 1
    exemplo(`anexos com ${((deAnexo / util) * 100).toFixed(0)}% da área útil`, 'anexos')
  }
  if (new Set(anexos.map((c) => c.comodo.uso)).size < anexos.length) {
    m.anexoRepetido += 1
    exemplo(`anexo repetido: ${anexos.map((c) => c.comodo.uso).join(', ')}`, 'repetido')
  }
  const sala = planta.comodos.find((c) => c.comodo.uso === 'salaDeEstar')
  const maior = Math.max(0, ...anexos.map((c) => c.casas.length))
  if (sala !== undefined && sala.casas.length < maior) {
    m.salaMenor += 1
    exemplo(`sala de ${sala.casas.length} casas com anexo de ${maior}`, 'salaMenor')
  }
  // Os assentos: cada lugar de sentar da casa tem de aparecer com chegada (a régua de `regras/vida/assentos.ts`).
  const mapa: MapData = {
    ...createEmptyMap('m', 'Vila', 60, 40, casa.mapa.grid),
    ...casa.mapa,
    walls: casa.mapa.walls.map((w) => (w.planta !== undefined && w.door !== null ? { ...w, door: { ...w.door, open: true } } : w)),
  }
  const comChegada = new Set(assentosDaSala(mapa, casa.grade.salaId).map((a) => a.objeto))
  const daCasa = new Set(casa.aplicada.moveis.map((p) => p.id))
  const objetos = new Set(lugaresDoPiso(mapa, casa.grade.piso).filter((l) => daCasa.has(l.objeto)).map((l) => l.objeto))
  for (const o of objetos) {
    m.assentos += 1
    if (!comChegada.has(o)) {
      m.assentosSemAcesso += 1
      exemplo(`assento sem acesso: ${casa.aplicada.moveis.find((p) => p.id === o)?.mobilia ?? o}`, 'assento')
    }
  }
}

/** A régua do Mobiliar no cômodo `k`, como numa sala do mapa. O quintal em L não é uma sala, e fica fora. */
function conferirNaRegua(casa: CasaPlanejada, k: number, m: Medida, exemplo: (t: string, tipo?: string) => void): void {
  const { comodo, casas } = casa.planta.comodos[k]
  const daCasa = casa.mapa.regions.find((r) => r.id === casa.grade.salaId)
  const sala = daCasa === undefined ? null : salaDoComodo(daCasa, casa.grade, casa.planta, k)
  if (sala === null || comodo.modelo === null || !ehModeloDaRegua(comodo.modelo) || comodo.uso === 'jantar') return
  m.naRegua += 1
  const faltas = conferirSala({ mapa: { ...casa.mapa, regions: [...casa.mapa.regions, sala] }, salaId: sala.id, modelo: comodo.modelo, epoca: casa.planta.programa.epoca }) ?? []
  if (faltas.length === 0) return
  m.comFalta += 1
  exemplo(`${comodo.uso} de ${casas.length} casas com ${faltas.map((f) => f.regra).join(', ')}`, 'regua')
}

function medir(casa: CasaPlanejada, m: Medida): void {
  const { grade: g, planta, aplicada, mapa } = casa
  const exemplo = (t: string, tipo = t.split(' ')[0]): void => {
    const lista = m.exemplos.get(tipo) ?? []
    m.exemplos.set(tipo, lista)
    if (lista.length < 3) lista.push(`${casa.nome}: ${t}`)
  }
  medirOPrograma(casa, m, exemplo)
  medirOsTamanhos(casa, m, exemplo)
  const porId = new Map(aplicada.moveis.map((p) => [p.id, p]))
  const paredes: Wall[] = mapa.walls.filter((w) => (w.piso ?? 0) === g.piso)
  const segmentos = paredes.map((w) => [w.x1, w.y1, w.x2, w.y2]).map(([x1, y1, x2, y2]) => [doMundoAoQuadro(g.quadro, { x: x1, y: y1 }), doMundoAoQuadro(g.quadro, { x: x2, y: y2 })].map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado })))
  const cobertas = new Set<number>()
  for (const p of aplicada.moveis) {
    if (ehMovelDoChao(p.mobilia)) continue
    const q = cantosEmCasas(g, p, RECUO_DA_PROVA)
    for (const i of casasCobertas(g, q)) cobertas.add(i)
    if (segmentos.some(([a, b]) => cruza(q, a, b))) {
      m.cruzando += 1
      exemplo(`${p.mobilia ?? p.id} cruza parede`)
    }
  }
  let dentro = 0
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] !== 1) continue
    dentro += 1
    if (!cobertas.has(i)) m.casasVazias += 1
  }
  m.casas += dentro
  if (1 - cobertas.size / dentro > CASA_VAZIA_MAXIMA) exemplo(`casa ${((1 - cobertas.size / dentro) * 100).toFixed(0)}% vazia`)
  for (const c of planta.comodos) {
    if (c.comodo.uso === 'corredor' || ehQuintalDaSobra(c.comodo)) continue
    const vazio = maiorQuadrado(g.colunas, c.casas, (i) => !cobertas.has(i))
    if (vazio > VAZIO_MAXIMO) {
      m.vazios += 1
      exemplo(`${c.comodo.uso} com vazio ${vazio}x${vazio}`)
    }
  }
  for (const cm of aplicada.comodos) {
    const c = planta.comodos[cm.indice]
    const r = cm.recorte
    const moveis = cm.moveis.map((id) => porId.get(id)).filter((p): p is Prop => p !== undefined)
    const deles = new Set<number>()
    for (const p of moveis) if (!ehMovelDoChao(p.mobilia)) for (const i of casasCobertas(g, cantosEmCasas(g, p, RECUO_DA_PROVA))) deles.add(i)
    const densidade = deles.size / c.casas.length
    conferirNaRegua(casa, cm.indice, m, exemplo)
    const variante = `${c.comodo.uso}/${cm.arranjo.variante ?? c.comodo.variante}`
    const daVariante = m.porVariante.get(variante) ?? []
    m.porVariante.set(variante, daVariante)
    daVariante.push(densidade)
    if (ehQuintalDaSobra(c.comodo)) exemplo(`quintal da sobra ${c.casas.length} casas com ${(densidade * 100).toFixed(0)}%`, 'quintalDaSobra')
    else if (ANEXOS_DE_TRABALHO.has(c.comodo.uso)) {
      m.anexos += 1
      if (densidade < DENSIDADE_DO_ANEXO) {
        m.anexosRalos += 1
        exemplo(`${variante} ${c.casas.length} casas com ${(densidade * 100).toFixed(0)}%`, 'anexoRalo')
      }
    }
    if (USOS_DA_DENSIDADE.has(c.comodo.uso)) {
      m.comodos += 1
      const nome = `${variante} ${c.casas.length} casas`
      if (densidade < DENSIDADE_MINIMA) {
        m.abaixo += 1
        exemplo(`${nome} com ${(densidade * 100).toFixed(0)}%`, 'abaixo')
      }
    }
    // Tapando porta: móvel que barra na casa colada a uma porta do cômodo.
    const coladas = new Set(r.portas.flatMap((p) => p.frente[0] ?? []))
    const modelo = c.comodo.modelo === null ? undefined : modeloDeInterior(c.comodo.modelo)
    const pecasDaVariante = modelo === undefined ? [] : varianteDoModelo(modelo, cm.arranjo.variante).pecas
    const caixas = moveis.map((p) => caixaDe(cantosEmCasas(r, p, 1 / r.lado)))
    moveis.forEach((p, k) => {
      const posta = cm.arranjo.pecas[k]
      const doModelo = pecasDaVariante.find((x) => x.id === posta.peca.split(':')[0])
      if (!ehMovelDoChao(p.mobilia) && casasCobertas(r, cantosEmCasas(r, p, RECUO_DA_PROVA)).some((i) => coladas.has(i))) {
        m.tapando += 1
        exemplo(`${p.mobilia ?? p.id} tapa porta no ${c.comodo.uso}`)
      }
      if (doModelo?.papel === 'cama' && posta.tipo !== 'berco' && doModelo.emFila !== true) {
        m.camas += 1
        // A cabeceira pintada na parede também é rente: os postes da cama de dossel passam 0,2 casa da pegada.
        const lado = costasNoQuadro(r, posta.giro)
        const d = desenhoDaPeca({ tipo: posta.tipo, x: p.x, y: p.y, largura: p.width, altura: p.height, giro: p.rotation ?? 0 }, r.lado)
        const pintada = caixaDe(cantosEmCasas(r, { x: d.x, y: d.y, width: d.largura, height: d.altura, rotation: d.giro }, 0))
        if (renteAParede(r, caixas[k], lado) || renteAParede(r, pintada, lado, POSTE_NA_PAREDE)) m.camasNaParede += 1
        else exemplo(`cama sem cabeceira na parede no ${c.comodo.uso}`)
      }
      // A esteira que é a cama do catre não é tapete, nem a de dormir da casa de um cômodo, encostada na parede.
      if (TAPETES.has(posta.tipo) && doModelo?.papel !== 'cama' && !(cm.arranjo.variante === 'casaDeUmComodo' && posta.peca.split(':')[0] === 'esteira')) {
        m.tapetes += 1
        const emCima = moveis.some((q, j) => j !== k && !ehMovelDoChao(q.mobilia) && sobreposicao(caixas[k], caixas[j]) >= SOBRE_O_TAPETE * areaDa(caixas[j]) - 1e-6)
        if (!emCima) {
          m.tapetesSoltos += 1
          exemplo(`tapete solto no ${variante} (${posta.peca})`)
        }
      }
    })
  }
}

/** A densidade mediana de uma variante na sala da área ideal (proporção perto de 1,4, a porta embaixo). */
function densidadeNaIdeal(modeloId: string, variante: string, ideal: number, epoca: Epoca, padrao: PadraoDaZona): number {
  const modelo = modeloDeInterior(modeloId)
  if (modelo === undefined) return 0
  const W = Math.max(2, Math.round(Math.sqrt(ideal * 1.4)))
  const H = Math.max(2, Math.round(ideal / W))
  const sala = salaDeProva({ nome: 'ideal', pontos: retangulo(W, H), portas: [{ aresta: 2, casa: 1 }] })
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) return 0
  const valores: number[] = []
  for (let s = 1; s <= SEMENTES_DA_IDEAL; s += 1) {
    const a: Arranjo = arranjar(g, modelo, { epoca, padrao, semente: s, variante, salaGrande: { ligada: false }, encostado: { tapeteSob: true, bancadaEmLinha: true } })
    const cobertas = new Set<number>()
    a.pecas.forEach((p, k) => {
      if (ehMovelDoChao(p.tipo)) return
      for (const i of casasCobertas(g, cantosEmCasas(g, movelDaPeca(p, sala.mapa.grid, `m${k}`, 0), RECUO_DA_PROVA))) cobertas.add(i)
    })
    valores.push(cobertas.size / (W * H))
  }
  valores.sort((a, b) => a - b)
  return valores[Math.floor(valores.length / 2)]
}

it.each(partesDasSementes(SEMENTES, SEMENTES_POR_PARTE))('robô dos móveis da planta, $nome: Casa de família, 3 tamanhos x 3 riquezas e a 31x15 pobre moderna', { timeout: 600_000 }, async ({ nome: daParte, de, ate }) => {
  const medidas = new Map<string, Medida>()
  const variantes = new Map<string, { modelo: string; variante: string; ideal: number; epoca: Epoca; padrao: PadraoDaZona }>()
  const doDesenho: Record<RegraDoDesenho, string[]> = {
    desenhoNaParede: [], paredeNaPortaDaRua: [], coisaDeMesaSemMesa: [], pocoNaCidade: [], ferroNoMedieval: [], escrivaninhaNoJantar: [], geladeiraNaDespensa: [], fraseFalsa: [],
  }
  let semPlanta = 0
  let casasPedidas = 0
  for (let s = de; s <= ate; s += 1) {
    const sorte = mulberry32(s * 3571)
    const epoca: Epoca = s % 2 === 0 ? 'medieval' : 'moderno'
    const porta = (W: number, H: number): PortaDaRua => {
      const aresta = Math.floor(sorte() * 4)
      const comprimento = aresta % 2 === 0 ? W : H
      return { aresta, casa: 1 + Math.floor(sorte() * (comprimento - 2)) }
    }
    const pedidos: { chave: string; W: number; H: number; porta: PortaDaRua; epoca: Epoca; padrao: PadraoDaZona }[] = []
    for (const padrao of RIQUEZAS) {
      pedidos.push({ chave: '10x8', W: 10, H: 8, porta: porta(10, 8), epoca, padrao })
      pedidos.push({ chave: '18x12', W: 18, H: 12, porta: porta(18, 12), epoca, padrao })
      pedidos.push({ chave: '31x15', W: 31, H: 15, porta: { aresta: 2, casa: 15 }, epoca: 'medieval', padrao })
    }
    pedidos.push({ chave: '31x15 pobre moderno', W: 31, H: 15, porta: { aresta: 2, casa: 15 }, epoca: 'moderno', padrao: 'pobre' })
    for (const p of pedidos) {
      casasPedidas += 1
      const casa = casaPlanejada(p.chave, p.W, p.H, p.porta, p.epoca, p.padrao, s)
      if (casa === null) {
        semPlanta += 1
        continue
      }
      const m = medidas.get(p.chave) ?? novaMedida()
      medidas.set(p.chave, m)
      m.ms.push(casa.msMobiliar)
      medir(casa, m)
      const frase = fraseDaPlanta(casa.planta, casa.grade.colunas, casa.entrada)
      for (const f of faltasDaPlanta({ ...casa, epoca: p.epoca }, frase, chaveDoMovel)) doDesenho[f.regra].push(`${p.chave} ${p.epoca} ${p.padrao} vez ${s}: ${f.quem}`)
      for (const c of casa.planta.comodos) {
        if (c.comodo.modelo === null) continue
        const chave = `${c.comodo.modelo}/${c.comodo.variante}`
        if (!variantes.has(chave)) variantes.set(chave, { modelo: c.comodo.modelo, variante: c.comodo.variante, ideal: c.comodo.ideal, epoca: p.epoca, padrao: p.padrao })
      }
    }
  }
  const abaixoNaIdeal = [...variantes].map(([chave, v]) => ({ chave, ideal: v.ideal, d: densidadeNaIdeal(v.modelo, v.variante, v.ideal, v.epoca, v.padrao) })).filter((v) => v.d < DENSIDADE_MINIMA)
  const total = novaMedida()
  const linhas = [...medidas].map(([nome, m]) => {
    for (const k of CAMPOS_DA_SOMA) total[k] += m[k]
    for (const [tipo, lista] of m.exemplos) total.exemplos.set(tipo, [...(total.exemplos.get(tipo) ?? []), ...lista].slice(0, 4))
    for (const [v, lista] of m.porVariante) total.porVariante.set(v, [...(total.porVariante.get(v) ?? []), ...lista])
    const ms = [...m.ms].sort((a, b) => a - b)
    return `${nome}: ${m.comodos} salas, quartos, cozinhas e jantares, densidade abaixo de 25% em ${m.abaixo}, com falta na régua do Mobiliar ${m.comFalta}/${m.naRegua}, vazio maior que 8 em ${m.vazios}, casa ${((m.casasVazias / m.casas) * 100).toFixed(0)}% sem móvel, cruzando ${m.cruzando}, tapando ${m.tapando}, camas na parede ${m.camasNaParede}/${m.camas}, tapetes soltos ${m.tapetesSoltos}/${m.tapetes}, anexos acima de 40% em ${m.anexosAcima}, anexo repetido em ${m.anexoRepetido}, sala menor que anexo em ${m.salaMenor}, anexos ralos ${m.anexosRalos}/${m.anexos}, assentos sem acesso ${m.assentosSemAcesso}/${m.assentos}, acima de 1,5 vez o ideal ${m.acimaDe15}, sala acima de 2 vezes o maior quarto em ${m.salaAcimaDosQuartos}, quartos abaixo do mínimo ${m.quartoAbaixo}, mobiliar ${ms[Math.floor(ms.length / 2)].toFixed(1)} ms mediana e ${ms[ms.length - 1].toFixed(0)} ms pior`
  })
  const texto = [
    `ROBÔ DOS MÓVEIS DA PLANTA, ${daParte}`,
    ...linhas,
    `sem planta: ${semPlanta} de ${casasPedidas}`,
    `total: abaixo de 25% ${total.abaixo} de ${total.comodos}, com falta na régua do Mobiliar ${total.comFalta} de ${total.naRegua}, anexos ralos ${total.anexosRalos} de ${total.anexos}, anexos acima de 40% ${total.anexosAcima}, anexo repetido ${total.anexoRepetido}, sala menor ${total.salaMenor}, assentos sem acesso ${total.assentosSemAcesso} de ${total.assentos}, acima de 1,5 vez o ideal ${total.acimaDe15}, sala acima de 2 vezes o maior quarto ${total.salaAcimaDosQuartos}, quartos abaixo do mínimo ${total.quartoAbaixo}`,
    `variantes abaixo de 25% já na área ideal (${abaixoNaIdeal.length} de ${variantes.size}): ${abaixoNaIdeal.map((v) => `${v.chave} (ideal ${v.ideal}, ${(v.d * 100).toFixed(0)}%)`).join('; ')}`,
    `densidade mediana por variante: ${[...total.porVariante].map(([v, l]) => [v, [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]] as const).sort((a, b) => a[1] - b[1]).map(([v, d]) => `${v} ${(d * 100).toFixed(0)}%`).join(', ')}`,
    `pelo desenho: ${Object.entries(doDesenho).map(([regra, quais]) => `${regra} ${quais.length}${quais.length === 0 ? '' : ` (${quais.slice(0, 3).join('; ')})`}`).join(', ')}`,
    'exemplos:',
    ...[...total.exemplos.values()].flat(),
  ].join('\n')
  console.info(texto)
  const arquivo: unknown = import.meta.env.PLANTA_RESUMO
  if (typeof arquivo === 'string' && arquivo !== '') {
    const nodeFs = await vi.importActual<{ writeFileSync(caminho: string, dados: string): void }>('node:fs')
    nodeFs.writeFileSync(`${arquivo}.${de}.txt`, texto)
  }
  for (const [regra, quais] of Object.entries(doDesenho)) expect(quais, regra).toEqual([])
  expect(total.cruzando, 'móveis cruzando parede').toBe(0)
  expect(total.tapando, 'móveis tapando porta').toBe(0)
  expect(total.tapetesSoltos, 'tapetes sem móvel em cima').toBe(0)
  expect(total.camasNaParede / Math.max(1, total.camas), 'camas com a cabeceira na parede').toBeGreaterThanOrEqual(CAMAS_NA_PAREDE)
  expect(total.casasVazias / total.casas, 'a casa sem móvel').toBeLessThanOrEqual(CASA_VAZIA_MAXIMA)
  expect(total.vazios, 'vazio maior que 8x8').toBe(0)
  // P5.1 (a régua nova, §7 do plano): as catracas do P5 viraram metas.
  expect(1 - total.abaixo / Math.max(1, total.comodos), 'sala, quarto, cozinha e jantar com 25% ou mais').toBeGreaterThanOrEqual(DENTRO_DA_REGUA)
  expect(1 - total.comFalta / Math.max(1, total.naRegua), 'cômodos sem falta na régua do Mobiliar').toBeGreaterThanOrEqual(DENTRO_DA_REGUA)
  expect(1 - total.anexosRalos / Math.max(1, total.anexos), 'anexos com 20% ou mais').toBeGreaterThanOrEqual(DENTRO_DA_REGUA)
  expect(total.anexosAcima, 'casas com os anexos acima de 40% da área útil').toBe(0)
  expect(total.anexoRepetido, 'casas com anexo repetido').toBe(0)
  expect(total.salaMenor, 'casas com a sala menor que o maior anexo').toBe(0)
  expect(total.assentosSemAcesso, 'assentos sem chegada da porta').toBe(0)
  expect(semPlanta / casasPedidas, 'casas sem planta').toBeLessThanOrEqual(SEM_PLANTA_ATE)
  // P5.2: nenhum cômodo esticado além de 1,5 vez o ideal, a sala na medida do maior quarto, o quarto no mínimo dele.
  expect(total.acimaDe15, 'cômodos acima de 1,5 vez o ideal').toBe(0)
  expect(total.salaAcimaDosQuartos, 'casas com a sala acima de 2 vezes o maior quarto').toBe(0)
  expect(total.quartoAbaixo, 'quartos abaixo do mínimo').toBe(0)
})
