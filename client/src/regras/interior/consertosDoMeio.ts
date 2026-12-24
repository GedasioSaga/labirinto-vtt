import type { TipoMobilia } from '../../types/map'
import type { Epoca } from '../../types/mapa/epoca'
import { ehMovelDeCimaDaMesa, tamanhoPadrao, ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { ContextoDaPosicao, RetanguloGirado } from '../posicaoValida'
import { caixaDa, cobertoPor, costasDa, firme, FRENTE, frenteDa, livreEm, medir, MOVEL, percorre, type Chao, type Ret } from './chaoDaSala'
import { semChegada } from './chegadaNaMalha'
import { DIRECAO_DO_LADO, type PecaPosta } from './colocacao'
import { LADOS, OPOSTO, type GradeDaSala, type Lado } from './gradeDaSala'
import { chaoAgora, deEmPe, dePe, lugaresNaParede, pecaEm } from './lugarDoGrupo'
import { ehAssento, ehTampo, FOGOS } from './regua/comodos'
import { ALVOS_DO_OLHAR, ESTOFADOS, FRENTE_DO_MOVEL, MESAS_BAIXAS, UMA_POR_SALA } from './regua/moveis'

/*
 * OS CONSERTOS DO MEIO (24/12/2026, item 17): o que a arrumação da loja, da cozinha, da taverna e da sala de estar às
 * vezes deixa errado, e que se vê na foto. O segundo piano sai; o fogão espremido atrás do balcão vai para uma parede
 * livre; as mesas iguais em tabuleiro saem do prumo, com as cadeiras e o que está em cima delas; e o sofá virado para o
 * nada ganha uma mesa na frente. Cada conserto só vale se a sala não perde a chegada a pé. Quem chama: `meioDaSala.ts`.
 */

export interface PedidoDosConsertos {
  readonly modeloId: string
  readonly epoca: Epoca
  readonly fixos: readonly RetanguloGirado[]
  readonly sorte: () => number
}

interface Cena extends PedidoDosConsertos { readonly g: GradeDaSala; readonly cx: ContextoDaPosicao; readonly k: Chao }

/** A parte da sala que uma peça só pode tomar (a régua reprova acima de 0,6), e a partir de quantas ela conta como enxame. */
const PARTE_DE_UMA_SO = 0.56
const ENXAME = 5
/** A estante que se repete parede afora sai da última para a primeira: doze iguais liam como estoque, e não como loja. */
export function semEnxame(pecas: readonly PecaPosta[]): PecaPosta[] {
  const atuais = pecas.filter((p) => !ehMovelDoChao(p.tipo) && !ehAssento(p.tipo))
  const demais = new Set<PecaPosta>()
  for (const tipo of new Set(atuais.map((p) => p.tipo))) {
    const iguais = atuais.filter((p) => p.tipo === tipo)
    while (iguais.length > ENXAME && iguais.length > PARTE_DE_UMA_SO * (atuais.length - demais.size)) {
      const sai = iguais.pop()
      if (sai !== undefined) demais.add(sai)
    }
  }
  return pecas.filter((p) => !demais.has(p))
}

export function comOsConsertos(g: GradeDaSala, cx: ContextoDaPosicao, k: Chao, pecas: readonly PecaPosta[], o: PedidoDosConsertos): PecaPosta[] {
  const c: Cena = { ...o, g, cx, k }
  const soltos = semMesasEmGrade(c, comOQueFalta(c, semTapados(c, semRepetidas(pecas))))
  return o.modeloId === 'salaDeEstar' ? comAlvo(c, comCadeiras(c, soltos)) : soltos
}

/** A peça de que a sala tem uma só: fica a primeira. */
function semRepetidas(pecas: readonly PecaPosta[]): PecaPosta[] {
  const ja = new Set<TipoMobilia>()
  return pecas.filter((p) => {
    if (!UMA_POR_SALA.has(p.tipo)) return true
    if (ja.has(p.tipo)) return false
    ja.add(p.tipo)
    return true
  })
}

/** Tapada a mais que isto, a frente do móvel não se usa (a régua: `frenteTapada`, 0,35). */
const FRENTE_TAPADA = 0.3

/** A parte da frente do móvel que outro móvel ou a parede tapa (0 a 1); a cadeira não conta, sai do lugar. */
function tapado(c: Cena, p: PecaPosta, em: Uint8Array): number {
  const fundo = FRENTE_DO_MOVEL[p.tipo] ?? 0
  if (fundo === 0) return 0
  let [total, cheios] = [0, 0]
  percorre(c.k, frenteDa(c.g, p, fundo), (i) => {
    total += 1
    if (c.k.pisa[i] === 0 || (em[i] & MOVEL) !== 0) cheios += 1
    return true
  })
  return total === 0 ? 1 : cheios / total
}

/** Sem parede livre, estes saem: ninguém sente falta do que não se abre. O fogo e a pia ficam onde estavam. */
const SAI_SE_TAPADO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['geladeira', 'cofre'])

/** Das costas à parede, ou às costas do móvel vizinho, em casas: acima disto a peça está solta (a régua: `costasLonge`, 0,25). */
const COSTAS_SOLTAS = 0.25

/** As costas do móvel de parede estão no ar: nem parede nem outro móvel atrás dele. */
function deCostasSoltas(c: Cena, p: PecaPosta, em: Uint8Array): boolean {
  if (FRENTE_DO_MOVEL[p.tipo] === undefined) return false
  const r = caixaDa(c.g, p)
  const d = DIRECAO_DO_LADO[costasDa(c.g, p)]
  const [x, y] = [(r.x1 + r.x2) / 2 + (d.x * (r.x2 - r.x1)) / 2, (r.y1 + r.y2) / 2 + (d.y * (r.y2 - r.y1)) / 2]
  const atras = { x1: x - 0.1 + Math.min(0, d.x) * COSTAS_SOLTAS, x2: x + 0.1 + Math.max(0, d.x) * COSTAS_SOLTAS, y1: y - 0.1 + Math.min(0, d.y) * COSTAS_SOLTAS, y2: y + 0.1 + Math.max(0, d.y) * COSTAS_SOLTAS }
  // A beira da grade é a parede.
  if (atras.x1 < 0 || atras.y1 < 0 || atras.x2 > c.g.colunas || atras.y2 > c.g.linhas) return false
  let solto = true
  percorre(c.k, atras, (i) => {
    if (c.k.pisa[i] === 0 || (em[i] & MOVEL) !== 0) solto = false
    return solto
  })
  return solto
}

/** O móvel numa parede livre, o mais perto possível de `perto`, sem tirar a chegada de ninguém; `null` = não há lugar. */
function naParedeLivre(c: Cena, resto: readonly PecaPosta[], peca: string, tipo: TipoMobilia, perto: Ret, antes: number): PecaPosta | null {
  const em = cobertoPor(c.g, c.k, resto, c.fixos)
  const lugares = lugaresNaParede(c.g, chaoAgora(c.k, em, medir(c.k, em)), { id: peca, pecas: [{ tipo, x: 0, y: 0, costas: 'norte' }], naParede: true }, c.sorte)
  lugares.sort((a, b) => Math.hypot(a.x - perto.x1, a.y - perto.y1) - Math.hypot(b.x - perto.x1, b.y - perto.y1))
  for (const l of lugares) {
    const novas = dePe(c.g, c.cx, resto, c.fixos, l, c.sorte)
    if (novas !== null && semChegada(c.g, c.k, [...resto, ...novas], c.fixos) <= antes) return { ...novas[0], peca }
  }
  return null
}

/** O móvel de parede com a frente tapada, ou com as costas no ar, vai para uma parede livre; sem lugar, sai ou fica onde estava. */
function semTapados(c: Cena, pecas: readonly PecaPosta[]): PecaPosta[] {
  let atuais = [...pecas]
  for (const p of pecas) {
    if (!firme(p)) continue
    const resto = atuais.filter((q) => q !== p)
    const semAssentos = cobertoPor(c.g, c.k, resto.filter((q) => !ehAssento(q.tipo)), c.fixos)
    const solto = deCostasSoltas(c, p, semAssentos)
    if (!solto && tapado(c, p, semAssentos) <= FRENTE_TAPADA) continue
    const nova = naParedeLivre(c, resto, p.peca, p.tipo, caixaDa(c.g, p), semChegada(c.g, c.k, atuais, c.fixos))
    if (nova !== null) atuais = atuais.map((q) => (q === p ? nova : q))
    // A estante solta sai se a sala tem outra igual: o meio ganha depois um grupo que se lê.
    else if (SAI_SE_TAPADO.has(p.tipo) || (solto && resto.some((q) => q.tipo === p.tipo))) atuais = resto
  }
  return atuais
}

/** O que a sala não pode deixar de ter e a arrumação às vezes não acha onde pôr: vai à parede livre mais perto do fogo. */
const NAO_PODE_FALTAR: Readonly<Record<string, Partial<Record<Epoca, TipoMobilia>>>> = { cozinha: { moderno: 'pia' } }

function comOQueFalta(c: Cena, pecas: readonly PecaPosta[]): PecaPosta[] {
  const tipo = NAO_PODE_FALTAR[c.modeloId]?.[c.epoca]
  if (tipo === undefined || pecas.some((p) => p.tipo.startsWith(tipo))) return [...pecas]
  const nova = naParedeLivre(c, pecas, 'meio:falta', tipo, caixaDa(c.g, pecas.find((p) => FOGOS(p.tipo)) ?? pecas[0]), semChegada(c.g, c.k, pecas, c.fixos))
  return nova === null ? [...pecas] : [...pecas, nova]
}

/** Da mesa à cadeira que ela ganha, em casas, e quantas ela ganha. */
const FOLGA_DA_CADEIRA = 0.08
const CADEIRAS_DA_MESA = 2

/** Na sala de estar, a mesa que ficou sem lugar nenhum ganha duas cadeiras; sem espaço para elas, fica como estava. */
function comCadeiras(c: Cena, pecas: readonly PecaPosta[]): PecaPosta[] {
  let atuais = [...pecas]
  for (const mesa of pecas.filter((p) => ehMesa(p) && !MESAS_BAIXAS.has(p.tipo) && (usoDoObjeto(p.tipo)?.lugares ?? 0) === 0)) {
    const r = caixaDa(c.g, mesa)
    if (atuais.some((p) => ehAssento(p.tipo) && distancia(caixaDa(c.g, p), r) <= DA_MESA)) continue
    const antes = semChegada(c.g, c.k, atuais, c.fixos)
    let postas = 0
    for (const lado of [...LADOS].sort(() => c.sorte() - 0.5)) {
      if (postas === CADEIRAS_DA_MESA) break
      // A cadeira olha para a mesa: as costas dela ficam do lado de fora.
      const cadeira = naFrente(c.g, 'cadeira', r, OPOSTO[lado], FOLGA_DA_CADEIRA, 0, 'meio:cadeira', lado)
      const em = cobertoPor(c.g, c.k, atuais, c.fixos)
      if (!livreEm(c.k, em, caixaDa(c.g, cadeira), MOVEL, 1) || !deEmPe(c.cx, [cadeira], [...atuais.filter(firme), ...c.fixos]) || semChegada(c.g, c.k, [...atuais, cadeira], c.fixos) > antes) continue
      atuais = [...atuais, cadeira]
      postas += 1
    }
  }
  return atuais
}

/** Mesas iguais com menos que isto de desalinho formam grade (`objetos-e-paredes.md`, regra 9; a régua: 0,15). */
const DESALINHO = 0.2
const ehMesa = (p: PecaPosta): boolean => usoDoObjeto(p.tipo)?.papel === 'mesa'

function formaGrade(g: GradeDaSala, iguais: readonly PecaPosta[]): boolean {
  const em = iguais.map((p) => caixaDa(g, p)).map((r) => ({ x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }))
  const junto = (a: number, b: number): boolean => Math.abs(a - b) < DESALINHO
  return em.some((p) => em.some((q) => q !== p && em.some((r) => r !== p && r !== q
    && ((junto(p.y, q.y) && junto(q.y, r.y) && junto(q.x - p.x, r.x - q.x)) || (junto(p.x, q.x) && junto(q.x, r.x) && junto(q.y - p.y, r.y - q.y)) || (junto(p.y, q.y) && junto(p.x, r.x))))))
}

/** Alguma mesa do tipo das `novas` ficou em grade: três iguais em linha com o mesmo passo, ou num canto de tabuleiro. */
export function mesasEmGrade(g: GradeDaSala, pecas: readonly PecaPosta[], novas: readonly PecaPosta[]): boolean {
  return [...new Set(novas.filter(ehMesa).map((p) => p.tipo))].some((tipo) => formaGrade(g, pecas.filter((p) => p.tipo === tipo)))
}

/** O assento até esta distância é da mesa. */
const DA_MESA = 0.5
const distancia = (a: Ret, b: Ret): number => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2))
/** Da mesa a esta distância, a cadeira já não é dela (a régua: `cadeiraLongeDaMesa`, de 0,5 a 1,5). */
const PERTO_DEMAIS = 1.5

/** Uma mesa nova parou ao lado de um assento que não é dela, e ele parece uma cadeira que alguém esqueceu. */
export function deixaCadeiraPerdida(g: GradeDaSala, atuais: readonly PecaPosta[], novas: readonly PecaPosta[]): boolean {
  const caixas = (pecas: readonly PecaPosta[]): Ret[] => pecas.filter((p) => ehTampo(p.tipo)).map((p) => caixaDa(g, p))
  const [antigas, chegaram] = [caixas(atuais), caixas(novas)]
  if (chegaram.length === 0) return false
  return atuais.some((p) => {
    if (!ehAssento(p.tipo) || ESTOFADOS.has(p.tipo) || p.largura > g.lado) return false
    const r = caixaDa(g, p)
    const ate = (lista: readonly Ret[]): number => Math.min(Number.POSITIVE_INFINITY, ...lista.map((m) => distancia(r, m)))
    return ate(antigas) > PERTO_DEMAIS && ate(chegaram) > DA_MESA && ate(chegaram) <= PERTO_DEMAIS
  })
}

/** Quanto a mesa anda para sair do prumo, em casas, do menor passo ao maior. */
const DESVIOS: readonly { readonly x: number; readonly y: number }[] = [-0.7, -0.5, -0.3, 0, 0.3, 0.5, 0.7]
  .flatMap((x) => [-0.7, -0.5, -0.3, 0, 0.3, 0.5, 0.7].map((y) => ({ x, y })))
  .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
/** As mesas iguais em tabuleiro andam meia casa, cada uma com os lugares e as coisas dela. */
function semMesasEmGrade(c: Cena, pecas: readonly PecaPosta[]): PecaPosta[] {
  let atuais = [...pecas]
  for (const tipo of new Set(pecas.filter(ehMesa).map((p) => p.tipo))) {
    const iguais = (): PecaPosta[] => atuais.filter((p) => p.tipo === tipo)
    const total = iguais().length
    if (total < 3 || !formaGrade(c.g, iguais())) continue
    for (let n = 2; n < total; n += 1) {
      const mesa = iguais()[n]
      const antes = iguais().slice(0, n)
      const caixa = caixaDa(c.g, mesa)
      const mesas = atuais.filter(ehMesa).map((p) => ({ p, r: caixaDa(c.g, p) }))
      const dela = new Set(atuais.filter((p) => {
        if (p === mesa) return true
        const r = caixaDa(c.g, p)
        if (ehMovelDeCimaDaMesa(p.tipo)) return distancia(r, caixa) === 0
        return ehAssento(p.tipo) && distancia(r, caixa) <= DA_MESA && mesas.every((m) => m.p === mesa || distancia(r, m.r) >= distancia(r, caixa))
      }))
      const resto = atuais.filter((p) => !dela.has(p))
      const chegada = semChegada(c.g, c.k, atuais, c.fixos)
      const rumo = c.sorte() < 0.5 ? -1 : 1
      for (const d of DESVIOS) {
        const andou = (p: PecaPosta): PecaPosta => {
          const v = noMundo(c.g, rumo * d.x, rumo * d.y)
          return { ...p, x: p.x + v.x, y: p.y + v.y }
        }
        if (formaGrade(c.g, [...antes, andou(mesa)])) continue
        const novas = [...dela].map(andou)
        if (!deEmPe(c.cx, novas, [...resto.filter(firme), ...c.fixos])) continue
        const todas = atuais.map((p) => (dela.has(p) ? andou(p) : p))
        if (semChegada(c.g, c.k, todas, c.fixos) > chegada) continue
        atuais = todas
        break
      }
    }
  }
  return atuais
}

/** Um passo do quadro da sala, em casas, no mundo. */
function noMundo(g: GradeDaSala, x: number, y: number): { x: number; y: number } {
  const a = (g.quadro.giro * Math.PI) / 180
  return { x: (x * Math.cos(a) - y * Math.sin(a)) * g.lado, y: (x * Math.sin(a) + y * Math.cos(a)) * g.lado }
}

/** Até onde o sofá olha, e a folga da mesa que se põe na frente dele, em casas. */
const ALCANCE_DO_OLHAR = 2.8
const FOLGAS: readonly number[] = [0.35, 0.45, 0.25]
const AO_LADO: readonly number[] = [0, 0.25, -0.25, 0.5, -0.5]

/** Entra de verdade na faixa do olhar: a poltrona encostada no braço do sofá não está olhando para ele. */
const pisa = (r: Ret, faixa: Ret): boolean => r.x1 < faixa.x2 - RASPAO && faixa.x1 < r.x2 - RASPAO && r.y1 < faixa.y2 - RASPAO && faixa.y1 < r.y2 - RASPAO
const RASPAO = 0.05

/** O sofá e a poltrona virados para o nada ganham uma mesa na frente; sem espaço para ela, um banquinho. */
function comAlvo(c: Cena, pecas: readonly PecaPosta[]): PecaPosta[] {
  let atuais = [...pecas]
  const tipos: readonly TipoMobilia[] = c.epoca === 'moderno' ? ['mesaDeCentro', 'mesaQuadrada', 'banqueta'] : ['mesaQuadrada', 'mesaDeCaixote', 'banqueta']
  for (const p of pecas.filter((q) => ESTOFADOS.has(q.tipo))) {
    const vista = frenteDa(c.g, p, ALCANCE_DO_OLHAR)
    const ve = (q: PecaPosta): boolean => q !== p && (ehTampo(q.tipo) || ehAssento(q.tipo) || ALVOS_DO_OLHAR.has(q.tipo)) && pisa(caixaDa(c.g, q), vista)
    if (atuais.some(ve)) continue
    const costas = costasDa(c.g, p)
    const r = caixaDa(c.g, p)
    const em = cobertoPor(c.g, c.k, atuais, c.fixos)
    const antes = semChegada(c.g, c.k, atuais, c.fixos)
    // A segunda mesa de centro, ao lado da primeira, parecia sobra: ela é a última tentada.
    const naOrdem = atuais.some((q) => q.tipo === 'mesaDeCentro') ? [...tipos].sort((x, y) => Number(x === 'mesaDeCentro') - Number(y === 'mesaDeCentro')) : tipos
    const nova = naOrdem.flatMap((tipo) => FOLGAS.flatMap((folga) => AO_LADO.map((ao) => ({ tipo, folga, ao })))).map(({ tipo, folga, ao }) => naFrente(c.g, tipo, r, costas, folga, ao))
      .find((m) => livreEm(c.k, em, caixaDa(c.g, m), MOVEL | FRENTE, 1) && deEmPe(c.cx, [m], [...atuais.filter(firme), ...c.fixos]) && semChegada(c.g, c.k, [...atuais, m], c.fixos) <= antes)
    if (nova !== undefined) atuais = [...atuais, nova]
    // A poltrona sem lugar para a mesa olharia para a parede: sai. O sofá fica, é ele que diz o que a sala é.
    else if (p.tipo === 'poltrona') atuais = atuais.filter((q) => q !== p)
  }
  return atuais
}

/** A peça diante da caixa `r`, do lado oposto às `costas` dela, a `folga` casas; `de` = para onde ficam as costas da peça nova. */
function naFrente(g: GradeDaSala, tipo: TipoMobilia, r: Ret, costas: Lado, folga: number, ao: number, peca = 'meio:naFrente', de: Lado = costas): PecaPosta {
  const d = DIRECAO_DO_LADO[costas]
  const fundo = tamanhoPadrao(tipo, 'frente', 1).height
  const longe = (d.x === 0 ? r.y2 - r.y1 : r.x2 - r.x1) / 2 + folga + fundo / 2
  return pecaEm(g, peca, tipo, (r.x1 + r.x2) / 2 - d.x * longe + (d.x === 0 ? ao : 0), (r.y1 + r.y2) / 2 - d.y * longe + (d.x === 0 ? 0 : ao), de)
}
