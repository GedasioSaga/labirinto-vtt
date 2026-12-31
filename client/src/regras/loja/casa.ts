import type { FaixaDaAmizade, RegrasDaCasa } from '../../types/mapa/loja'

/**
 * OS VALORES DAS REGRAS DA CASA (31/12/2026): o que cada regra nova tem além do liga e do número dela (`escolhas.ts`). O arquivo guarda só o que
 * difere da fábrica; aqui a casa está sempre completa e dentro das faixas.
 */

export interface CasaDaLoja {
  /** `volta`: quanto do caixa cheio volta por dia, em %. */
  caixa: { volta: number; quandoAcaba: 'espera' | 'troca' }
  amizade: { faixas: FaixaDaAmizade[]; porCompra: number; porPresente: number }
  /** `prazo` em dias; `sobe` em %, quando quem não paga compra mais caro. */
  fiado: { prazo: number; quemNaoPaga: 'nada' | 'sobe' | 'naoVende'; sobe: number }
  /** `sinal`: quanto do preço ela adianta, em %. O mestre muda em cada encomenda. */
  encomenda: { sinal: number }
  pericia: { nome: string; muda: 'paciencia' | 'piso' }
  disputa: { modo: 'antes' | 'lance' }
  leilao: { passo: number }
}

export const FAIXAS_MAX = 6
export const FAIXA_NOME_MAX = 24
export const PERICIA_NOME_MAX = 40
export const AMIZADE_MAX = 100

/** Entre quanto e quanto cada número pode ficar. */
export const LIMITES_DA_CASA = {
  volta: [0, 100], porCompra: [0, 50], porPresente: [0, 50], prazo: [1, 365], sobe: [5, 100], sinal: [0, 100], passo: [1, 9999], desconto: [0, 50], folga: [0, 20], de: [0, AMIZADE_MAX],
} as const satisfies Record<string, readonly [number, number]>

export const CASA_DE_FABRICA: CasaDaLoja = {
  caixa: { volta: 50, quandoAcaba: 'espera' },
  amizade: {
    faixas: [
      { id: 'f0', nome: 'Estranho', de: 0, desconto: 0, folga: 0 },
      { id: 'f1', nome: 'Conhecido', de: 20, desconto: 3, folga: 2 },
      { id: 'f2', nome: 'Amigo', de: 50, desconto: 6, folga: 4 },
      { id: 'f3', nome: 'Da casa', de: 80, desconto: 10, folga: 6 },
    ],
    porCompra: 3,
    porPresente: 5,
  },
  fiado: { prazo: 7, quemNaoPaga: 'nada', sobe: 20 },
  encomenda: { sinal: 50 },
  pericia: { nome: 'Persuasão', muda: 'paciencia' },
  disputa: { modo: 'antes' },
  leilao: { passo: 10 },
}

const naFaixa = (chave: keyof typeof LIMITES_DA_CASA, valor: number | undefined, fabrica: number): number => {
  const [min, max] = LIMITES_DA_CASA[chave]
  return valor === undefined || !Number.isFinite(valor) ? fabrica : Math.min(max, Math.max(min, Math.round(valor)))
}

/** As faixas em ordem, uma por ponto de partida, e a primeira sempre no zero: toda pessoa está em alguma. */
export function faixasEmOrdem(faixas: readonly FaixaDaAmizade[]): FaixaDaAmizade[] {
  const vistos = new Set<string>()
  const boas = faixas.flatMap((faixa) => {
    if (faixa.id === '' || vistos.has(faixa.id)) return []
    vistos.add(faixa.id)
    return [{ id: faixa.id, nome: faixa.nome.slice(0, FAIXA_NOME_MAX), de: naFaixa('de', faixa.de, 0), desconto: naFaixa('desconto', faixa.desconto, 0), folga: naFaixa('folga', faixa.folga, 0) }]
  }).slice(0, FAIXAS_MAX).sort((a, b) => a.de - b.de)
  if (boas.length === 0) return CASA_DE_FABRICA.amizade.faixas
  return boas.map((faixa, i) => (i === 0 ? { ...faixa, de: 0 } : faixa))
}

export function casaCompleta(mudada: RegrasDaCasa | undefined): CasaDaLoja {
  const { caixa, amizade, fiado, encomenda, pericia, disputa, leilao } = CASA_DE_FABRICA
  if (mudada === undefined) return CASA_DE_FABRICA
  const nome = mudada.pericia?.nome?.trim().slice(0, PERICIA_NOME_MAX) ?? ''
  return {
    caixa: { volta: naFaixa('volta', mudada.caixa?.volta, caixa.volta), quandoAcaba: mudada.caixa?.quandoAcaba ?? caixa.quandoAcaba },
    amizade: {
      faixas: mudada.amizade?.faixas === undefined ? amizade.faixas : faixasEmOrdem(mudada.amizade.faixas),
      porCompra: naFaixa('porCompra', mudada.amizade?.porCompra, amizade.porCompra),
      porPresente: naFaixa('porPresente', mudada.amizade?.porPresente, amizade.porPresente),
    },
    fiado: { prazo: naFaixa('prazo', mudada.fiado?.prazo, fiado.prazo), quemNaoPaga: mudada.fiado?.quemNaoPaga ?? fiado.quemNaoPaga, sobe: naFaixa('sobe', mudada.fiado?.sobe, fiado.sobe) },
    encomenda: { sinal: naFaixa('sinal', mudada.encomenda?.sinal, encomenda.sinal) },
    pericia: { nome: nome === '' ? pericia.nome : nome, muda: mudada.pericia?.muda ?? pericia.muda },
    disputa: { modo: mudada.disputa?.modo ?? disputa.modo },
    leilao: { passo: naFaixa('passo', mudada.leilao?.passo, leilao.passo) },
  }
}

const igual = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Só as chaves de `agora` que não são as de fábrica; `undefined` = todas são. */
function soODiferente<T extends object>(agora: T, fabrica: T): Partial<T> | undefined {
  const fica: Partial<T> = {}
  for (const chave in agora) if (!igual(agora[chave], fabrica[chave])) fica[chave] = agora[chave]
  return Object.keys(fica).length === 0 ? undefined : fica
}

/** O que o arquivo guarda; `undefined` = tudo de fábrica, e a chave não nasce. */
export function soODaCasaMudado(casa: CasaDaLoja): RegrasDaCasa | undefined {
  const { caixa, amizade, fiado, encomenda, pericia, disputa, leilao } = CASA_DE_FABRICA
  const partes = {
    caixa: soODiferente(casa.caixa, caixa), amizade: soODiferente(casa.amizade, amizade), fiado: soODiferente(casa.fiado, fiado), encomenda: soODiferente(casa.encomenda, encomenda),
    pericia: soODiferente(casa.pericia, pericia), disputa: soODiferente(casa.disputa, disputa), leilao: soODiferente(casa.leilao, leilao),
  }
  const fica: RegrasDaCasa = {
    ...(partes.caixa === undefined ? {} : { caixa: partes.caixa }), ...(partes.amizade === undefined ? {} : { amizade: partes.amizade }), ...(partes.fiado === undefined ? {} : { fiado: partes.fiado }),
    ...(partes.encomenda === undefined ? {} : { encomenda: partes.encomenda }), ...(partes.pericia === undefined ? {} : { pericia: partes.pericia }), ...(partes.disputa === undefined ? {} : { disputa: partes.disputa }),
    ...(partes.leilao === undefined ? {} : { leilao: partes.leilao }),
  }
  return Object.keys(fica).length === 0 ? undefined : fica
}

/** A casa com uma parte mudada, pronta para o arquivo. */
export function comACasaMudada(antes: RegrasDaCasa | undefined, muda: RegrasDaCasa): RegrasDaCasa | undefined {
  const casa = casaCompleta(antes)
  return soODaCasaMudado(casaCompleta({
    caixa: { ...casa.caixa, ...muda.caixa }, amizade: { ...casa.amizade, ...muda.amizade }, fiado: { ...casa.fiado, ...muda.fiado }, encomenda: { ...casa.encomenda, ...muda.encomenda },
    pericia: { ...casa.pericia, ...muda.pericia }, disputa: { ...casa.disputa, ...muda.disputa }, leilao: { ...casa.leilao, ...muda.leilao },
  }))
}
