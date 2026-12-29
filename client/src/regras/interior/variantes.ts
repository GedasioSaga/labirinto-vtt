import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { GradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior, PecaDoModelo, TamanhoEmCasas, VarianteDoInterior } from './modelos'

/*
 * A ESCOLHA DA VARIANTE (18/12/2026): cada modelo tem a variante de base (as `pecas` dele) e as da pesquisa
 * (`modelo.variantes`). O arranjo escolhe pela semente, entre as que servem à época, ao padrão e ao tamanho da sala:
 * a vez 1 é sempre a base (o comportamento de antes), e o "Outro" (a semente seguinte) passa à variante seguinte.
 */

/** O id da variante de base, a de `modelo.pecas`. */
export const VARIANTE_DE_BASE = 'base'

/** A sala ideal da base, para a folha das variantes e a sala grande, quando o modelo não diz a dele (`ModeloDeInterior.ideal`). */
const IDEAL_DA_BASE: TamanhoEmCasas = [6, 5]

/** O modelo de base como variante: serve em qualquer sala. */
export function varianteDeBase(modelo: ModeloDeInterior): VarianteDoInterior {
  return { id: VARIANTE_DE_BASE, codigo: '', nome: modelo.nome, epoca: modelo.epoca, minimo: [1, 1], ideal: modelo.ideal ?? IDEAL_DA_BASE, principal: modelo.principal, pecas: modelo.pecas, ...(modelo.arrumacao === undefined ? {} : { arrumacao: modelo.arrumacao }), ...(modelo.arrumacaoDaSala === undefined ? {} : { arrumacaoDaSala: modelo.arrumacaoDaSala }), ...(modelo.arrumacaoDoQuarto === undefined ? {} : { arrumacaoDoQuarto: modelo.arrumacaoDoQuarto }), ...(modelo.arrumacaoDaCozinha === undefined ? {} : { arrumacaoDaCozinha: modelo.arrumacaoDaCozinha }), ...(modelo.arrumacaoDoBanheiro === undefined ? {} : { arrumacaoDoBanheiro: modelo.arrumacaoDoBanheiro }), ...(modelo.arrumacaoDaLoja === undefined ? {} : { arrumacaoDaLoja: modelo.arrumacaoDaLoja }), ...(modelo.arrumacaoDaOficina === undefined ? {} : { arrumacaoDaOficina: modelo.arrumacaoDaOficina }) }
}

/** A base e as variantes da pesquisa, nessa ordem. A Casa inteira não tem base: só as versões dela (os planos). */
export function todasAsVariantes(modelo: ModeloDeInterior): readonly VarianteDoInterior[] {
  if (modelo.casaInteira === true && (modelo.variantes?.length ?? 0) > 0) return modelo.variantes ?? []
  return [varianteDeBase(modelo), ...(modelo.variantes ?? [])]
}

/** A variante pelo id; desconhecida ou ausente, a base (na Casa inteira, a primeira versão). */
export function varianteDoModelo(modelo: ModeloDeInterior, id: string | undefined): VarianteDoInterior {
  return (id === undefined ? undefined : modelo.variantes?.find((v) => v.id === id)) ?? todasAsVariantes(modelo)[0] ?? varianteDeBase(modelo)
}

/** A peça tem algum candidato nesta época e neste padrão. */
function temCandidato(peca: PecaDoModelo, epoca: Epoca, padrao: PadraoDaZona): boolean {
  if (peca.padroes !== undefined && !peca.padroes.includes(padrao)) return false
  return peca.candidatos.some((c) => (c.padroes === undefined || c.padroes.includes(padrao)) && (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca))
}

/** O tamanho livre da sala: a caixa das casas de dentro (colunas x linhas) e quantas estão livres. */
export interface TamanhoDaSala {
  readonly largura: number
  readonly altura: number
  readonly casas: number
}

export function tamanhoDaSala(g: GradeDaSala): TamanhoDaSala {
  let c1 = Number.POSITIVE_INFINITY
  let c2 = -1
  let l1 = Number.POSITIVE_INFINITY
  let l2 = -1
  let casas = 0
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] !== 1) continue
    const c = i % g.colunas
    const l = Math.floor(i / g.colunas)
    c1 = Math.min(c1, c)
    c2 = Math.max(c2, c)
    l1 = Math.min(l1, l)
    l2 = Math.max(l2, l)
    if (g.ocupada[i] === 0) casas += 1
  }
  return casas === 0 ? { largura: 0, altura: 0, casas: 0 } : { largura: c2 - c1 + 1, altura: l2 - l1 + 1, casas }
}

/** O mínimo cabe na sala, num sentido ou no outro. */
export function cabeOMinimo(t: TamanhoDaSala, [a, b]: TamanhoEmCasas): boolean {
  if (t.casas < a * b) return false
  return (t.largura >= a && t.altura >= b) || (t.largura >= b && t.altura >= a)
}

/** A variante serve nesta época e neste padrão (a principal tem candidato), sem olhar o tamanho. */
function serveNaCena(v: VarianteDoInterior, epoca: Epoca, padrao: PadraoDaZona, comPadrao: boolean): boolean {
  if (v.epoca !== 'ambas' && v.epoca !== epoca) return false
  if (comPadrao && v.padroes !== undefined && !v.padroes.includes(padrao)) return false
  // A versão da Casa inteira não tem peça principal: cada zona é de um modelo, que dá a falta dele.
  if (v.zonas !== undefined) return true
  const principal = v.pecas.find((p) => p.id === v.principal)
  if (principal === undefined) return false
  // A principal sem candidato no padrão ainda serve quando o padrão já foi largado (a última volta).
  return temCandidato(principal, epoca, padrao) || (!comPadrao && (['rico', 'medio', 'pobre'] as const).some((p) => temCandidato(principal, epoca, p)))
}

/**
 * As variantes que servem: época, padrão e tamanho mínimo. Nenhuma: larga o tamanho; ainda nenhuma, larga o padrão;
 * ainda nenhuma, só a base (o modelo de antes, que pode dar falta).
 */
export function variantesQueServem(g: GradeDaSala, modelo: ModeloDeInterior, epoca: Epoca, padrao: PadraoDaZona): readonly VarianteDoInterior[] {
  const todas = todasAsVariantes(modelo)
  const t = tamanhoDaSala(g)
  const comTudo = todas.filter((v) => serveNaCena(v, epoca, padrao, true) && cabeOMinimo(t, v.minimo))
  if (comTudo.length > 0) return comTudo
  const semTamanho = todas.filter((v) => serveNaCena(v, epoca, padrao, true))
  if (semTamanho.length > 0) return semTamanho
  const semPadrao = todas.filter((v) => serveNaCena(v, epoca, padrao, false))
  return semPadrao.length > 0 ? semPadrao : [todas[0]]
}

/**
 * A variante da vez: a forçada (`id`: a versão que o mestre escolheu), senão a que o nome da sala diz (`doNome`), senão a da
 * semente entre as que servem e estão no sorteio (semente 1 = a primeira, a base quando ela serve;
 * `VarianteDoInterior.foraDoSorteio`). Não gasta o sorteio do arranjo.
 */
export function varianteDaVez(g: GradeDaSala, modelo: ModeloDeInterior, epoca: Epoca, padrao: PadraoDaZona, semente: number, id?: string, doNome?: string): VarianteDoInterior {
  if (id !== undefined) return varianteDoModelo(modelo, id)
  // A de fora do sorteio sai ANTES da conta de tamanho: a oficina de casa (F8) era a única que cabia na sala moderna
  // pequena e tomava o lugar da oficina mecânica que o Mobiliar sempre deu ali (24/12/2026).
  const lista = variantesQueServem(g, { ...modelo, variantes: modelo.variantes?.filter((v) => v.foraDoSorteio !== true) }, epoca, padrao)
  // Sala pequena demais para a que o nome diz: a primeira, nunca outra do sorteio (o segundo consultório sairia uma recepção).
  if (doNome !== undefined) return lista.find((v) => v.id === doNome) ?? lista[0]
  return lista[Math.max(0, Math.floor(semente) - 1) % lista.length]
}
