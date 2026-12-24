import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { movelDaPeca } from '../aplicar'
import { arranjar, type Arranjo, type OpcoesDoArranjo } from '../arranjo'
import type { PecaPosta } from '../colocacao'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, PASSO_DO_LADO, type GradeDaSala, type Lado } from '../gradeDaSala'
import type { ModeloDeInterior, VarianteDoInterior } from '../modelos'
import { tocaACaixa } from '../paredeTorta'
import { variantesQueServem, VARIANTE_DE_BASE, varianteDoModelo } from '../variantes'
import { ANEXOS_DE_TRABALHO } from './acesso'
import { comAsPecas, mesaNoMeio, pecasComApoio } from './apoio'
import type { ComodoDoPrograma, UsoDoComodo } from './programa'

/*
 * O CÔMODO MOBILIADO PELA RÉGUA (P5.1, §3 e §7 do plano): o `arranjar` comum, mas o resultado tem de ficar na régua de
 * densidade (casas com móvel que barra ÷ casas do cômodo; o de chão não conta, a conta do robô dos móveis):
 * - sala, quarto, cozinha e jantar de 25% a 45% (o cômodo de até 12 casas sem o teto de cima: pequeno é cheio mesmo);
 *   os anexos de trabalho com 20% ou mais; o resto, de 25% a 45% quando dá.
 * A escolha, em ordem, até uma ficar na régua (senão, a mais perto dela):
 * 1. a variante do programa e, na sala, no quarto e na cozinha, as outras que servem (época, riqueza, tamanho). A base
 *    de 6x5 só até 30 casas; acima do ideal da variante, ela só fica se passar de 25% (§2.1, a escolha pela área);
 * 2. abaixo da régua, a mesma variante com as peças de apoio encostadas (`apoio.ts`), na conta da falta;
 * 3. acima, a mesma com a quantidade Pouca.
 * O jantar e o escritório têm a mesa principal no meio e o resto encostado (`mesaNoMeio`). Por fim, o assento sem uma
 * casa livre ao lado que se alcance da porta do cômodo sai (a cadeira cercada da 1ª folha).
 */

export interface PedidoDoComodo {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly semente: number
  /** Põe as peças de apoio mesmo com a densidade na régua (a oficina de uma bancada só, que fecha a conta e fica nua). */
  readonly comApoio?: boolean
}

/** A régua de densidade (P5.1). */
export const REGUA_DA_DENSIDADE = {
  minima: 0.25,
  maxima: 0.45,
  /** Os anexos de trabalho com pelo menos isto. */
  minimaDoAnexo: 0.2,
  /** O cômodo de até tantas casas não tem o teto de cima. */
  pequenoAte: 12,
  /** A falta de apoio é contada até esta densidade (um pouco acima do mínimo, para a peça que não coube). */
  alvoDoApoio: 0.32,
  /** A variante de base (6x5) só entra até tantas casas (§2.1, a escolha pela área). */
  baseAte: 30,
} as const

/** As variantes que a planta não usa numa casa de família: a casa inteira num cômodo (com o fogo e a esteira de dormir) e as camas em fila. */
export const FORA_DA_PLANTA: ReadonlySet<string> = new Set(['quitinete', 'dormitorio', 'casaDeUmComodo'])
/** Os usos em que a planta troca de variante pela área (nos outros, a do programa fica e ganha apoio). */
const TROCA_DE_VARIANTE: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['salaDeEstar', 'quarto', 'cozinha'])
/** Quantas variantes a planta experimenta por cômodo, a do programa inclusive. */
const VARIANTES_POR_COMODO = 3
/** A pegada encolhida para a conta das casas, em casas (a do robô). */
const RECUO = 0.05
/**
 * As arrumações das referências desligadas (`arrumacoes.ts`): elas não leem as peças de apoio nem a quantidade Pouca,
 * então a 2ª e a 3ª tentativa do cômodo fora da régua vão peça a peça (20/12/2026: com elas, o robô dos móveis caiu de
 * 96,6% para 92,3% dos cômodos na régua). A 1ª tentativa segue com a arrumação, que fica quando está na régua.
 */
const SEM_ARRUMACAO: Partial<OpcoesDoArranjo> = {
  salaDeEstar: { ligado: false },
  quarto: { ligado: false },
  cozinha: { ligado: false },
  banheiro: { ligado: false },
  loja: { ligado: false },
  adega: { ligado: false },
  oficina: { ligado: false },
}

/**
 * Os usos que nunca levam a arrumação das referências (20/12/2026): o jantar usa o modelo da sala de estar, e a
 * arrumação dela punha o sofá, a lareira do grupo e a esteira na sala de jantar (389 de 416 jantares em 60 sementes).
 * Ele vai peça a peça, com a mesa no meio e sem o grupo da sala (`mesaNoMeio` em `apoio.ts`).
 */
const SEM_ARRUMACAO_NO_USO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['jantar'])

/** As casas do cômodo cobertas por móvel que barra (o de chão não conta). */
export function casasComMovel(g: GradeDaSala, pecas: readonly PecaPosta[]): Set<number> {
  const out = new Set<number>()
  for (const p of pecas) {
    if (ehMovelDoChao(p.tipo)) continue
    for (const i of casasDaPeca(g, p)) if (g.dentro[i] === 1) out.add(i)
  }
  return out
}

/** As casas que a pegada da peça toca (girada, encolhida `RECUO`), como o robô as conta. */
function casasDaPeca(g: GradeDaSala, p: PecaPosta): number[] {
  const q = cantosDoObjeto(movelDaPeca(p, g.lado, 'conta', g.piso), RECUO * g.lado)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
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

function areaLivre(g: GradeDaSala): number {
  let n = 0
  for (let i = 0; i < g.dentro.length; i += 1) if (g.dentro[i] === 1 && g.ocupada[i] === 0) n += 1
  return n
}

interface Regua {
  readonly minima: number
  readonly maxima: number
}

function reguaDoUso(uso: UsoDoComodo, area: number): Regua {
  const R = REGUA_DA_DENSIDADE
  const maxima = area <= R.pequenoAte ? Number.POSITIVE_INFINITY : R.maxima
  return { minima: ANEXOS_DE_TRABALHO.has(uso) ? R.minimaDoAnexo : R.minima, maxima }
}

/** Quanto a densidade fica fora da régua (0 = dentro). */
const foraDaRegua = (d: number, r: Regua): number => (d < r.minima ? r.minima - d : d > r.maxima ? d - r.maxima : 0)

interface Tentativa {
  readonly arranjo: Arranjo
  readonly densidade: number
  readonly principalFaltou: boolean
}

/** As variantes na ordem em que a planta as experimenta: a do programa primeiro. */
function variantesDoComodo(recorte: GradeDaSala, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, pedido: PedidoDoComodo, area: number): VarianteDoInterior[] {
  const baseServe = (v: VarianteDoInterior): boolean => v.id !== VARIANTE_DE_BASE || modelo.ideal !== undefined || area <= REGUA_DA_DENSIDADE.baseAte
  const doPrograma = varianteDoModelo(modelo, comodo.variante)
  const lista = [doPrograma]
  if (TROCA_DE_VARIANTE.has(comodo.uso)) {
    for (const v of variantesQueServem(recorte, modelo, pedido.epoca, pedido.padrao)) if (!lista.some((x) => x.id === v.id) && !FORA_DA_PLANTA.has(v.id)) lista.push(v)
  }
  const servem = lista.filter(baseServe)
  return (servem.length > 0 ? servem : lista).slice(0, VARIANTES_POR_COMODO)
}

/**
 * Mobilia o cômodo da planta pela régua. `modelo` é o do programa; a variante dele é o ponto de partida. Sempre devolve
 * um arranjo (o mais perto da régua quando nenhum fica nela).
 */
export function mobiliarOComodo(recorte: GradeDaSala, modelo: ModeloDeInterior, comodo: ComodoDoPrograma, pedido: PedidoDoComodo): Arranjo {
  const area = Math.max(1, areaLivre(recorte))
  const regua = reguaDoUso(comodo.uso, area)
  const opcoes: OpcoesDoArranjo = {
    epoca: pedido.epoca,
    padrao: pedido.padrao,
    semente: pedido.semente,
    salaGrande: { ligada: false },
    encostado: { tapeteSob: true, bancadaEmLinha: true },
    ...(SEM_ARRUMACAO_NO_USO.has(comodo.uso) ? SEM_ARRUMACAO : {}),
  }
  const tentar = (m: ModeloDeInterior, v: VarianteDoInterior, extra: Partial<OpcoesDoArranjo> = {}): Tentativa => {
    const arranjo = arranjar(recorte, m, { ...opcoes, ...extra, variante: v.id })
    return { arranjo, densidade: casasComMovel(recorte, arranjo.pecas).size / area, principalFaltou: arranjo.faltou.some((f) => f.peca === v.principal) }
  }
  let melhor: Tentativa | null = null
  const nota = (t: Tentativa): number => foraDaRegua(t.densidade, regua) + (t.principalFaltou ? 1 : 0)
  const guardar = (t: Tentativa): boolean => {
    if (melhor === null || nota(t) < nota(melhor)) melhor = t
    return nota(t) === 0
  }
  for (const v of variantesDoComodo(recorte, modelo, comodo, pedido, area)) {
    const comMesa = mesaNoMeio(v, comodo.uso)
    if (comMesa === null) continue
    const { meioLivre: _semMeioLivre, ...semMeio } = v
    const daPlanta: VarianteDoInterior = comMesa.principal === v.principal ? v : { ...semMeio, principal: comMesa.principal }
    const m = comAsPecas(modelo, daPlanta, comMesa.pecas, comMesa.principal)
    const primeira = tentar(m, daPlanta)
    if (guardar(primeira) && pedido.comApoio !== true) break
    if (primeira.densidade < regua.minima || pedido.comApoio === true) {
      const falta = Math.ceil(REGUA_DA_DENSIDADE.alvoDoApoio * area) - Math.round(primeira.densidade * area)
      const comApoio = tentar(comAsPecas(modelo, daPlanta, pecasComApoio({ ...daPlanta, pecas: comMesa.pecas }, comodo.uso, falta), comMesa.principal), daPlanta, SEM_ARRUMACAO)
      if (pedido.comApoio === true && nota(comApoio) === 0) melhor = comApoio
      if (guardar(comApoio)) break
    } else if (primeira.densidade > regua.maxima) {
      if (guardar(tentar(m, daPlanta, { ...SEM_ARRUMACAO, quantidade: 'pouca' }))) break
      // Ainda cheio (o quarto de 4x5 com a lareira e as poltronas): só a principal e as obrigatórias, na quantidade pouca.
      const essenciais = comMesa.pecas.filter((p) => p.obrigatoria || p.id === comMesa.principal)
      if (essenciais.length < comMesa.pecas.length && guardar(tentar(comAsPecas(modelo, daPlanta, essenciais, comMesa.principal), daPlanta, { ...SEM_ARRUMACAO, quantidade: 'pouca' }))) break
    }
  }
  const escolhida: Tentativa = melhor ?? tentar(modelo, varianteDoModelo(modelo, comodo.variante))
  return semAssentoCercado(recorte, escolhida.arranjo)
}

/** As casas livres que se alcançam da frente das portas do cômodo (a parede barra; o móvel que barra ocupa a casa). */
function alcancadas(g: GradeDaSala, ocupadas: ReadonlySet<number>): Uint8Array {
  const visto = new Uint8Array(g.dentro.length)
  const livre = (i: number): boolean => g.dentro[i] === 1 && g.ocupada[i] === 0 && !ocupadas.has(i)
  const fila: number[] = []
  for (const p of g.portas) for (const i of p.frente[0] ?? []) if (livre(i) && visto[i] === 0) { visto[i] = 1; fila.push(i) }
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      if (j === null || visto[j] === 1 || !livre(j) || (g.barra[i] & BIT_DO_LADO[lado]) !== 0) continue
      visto[j] = 1
      fila.push(j)
    }
  }
  return visto
}

function vizinha(g: GradeDaSala, i: number, lado: Lado): number | null {
  const { dc, dl } = PASSO_DO_LADO[lado]
  const c = (i % g.colunas) + dc
  const l = Math.floor(i / g.colunas) + dl
  return c < 0 || l < 0 || c >= g.colunas || l >= g.linhas ? null : l * g.colunas + c
}

/**
 * O assento (o que senta, pela tabela `usoDoObjeto`) sem nenhuma casa livre colada a ele que se alcance da porta sai do
 * arranjo, um por vez, até todos terem acesso (tirar um pode abrir caminho para o outro).
 */
function semAssentoCercado(g: GradeDaSala, arranjo: Arranjo): Arranjo {
  let pecas = [...arranjo.pecas]
  for (let volta = 0; volta < pecas.length; volta += 1) {
    const ocupadas = casasComMovel(g, pecas)
    const visto = alcancadas(g, ocupadas)
    const cercado = pecas.findIndex((p) => usoDoObjeto(p.tipo)?.papel === 'assento' && !casasDaPeca(g, p).some((i) => LADOS.some((lado) => {
      const j = vizinha(g, i, lado)
      return j !== null && visto[j] === 1 && (g.barra[i] & BIT_DO_LADO[lado]) === 0
    })))
    if (cercado < 0) break
    pecas = pecas.filter((_, k) => k !== cercado)
  }
  return pecas.length === arranjo.pecas.length ? arranjo : { ...arranjo, pecas }
}
