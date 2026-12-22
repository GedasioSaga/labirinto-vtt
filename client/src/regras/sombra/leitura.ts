/**
 * A LEITURA DAS SOMBRAS NOVAS (22/12/2026, itens 1 a 5; `types/mapa/sombras.ts`): do `map.json`, da rede e da mudança que
 * a tela pede. Valor torto dentro do objeto volta ao padrão, número fora da faixa vai ao limite. Pura.
 */
import { isRecord } from '../../lib/fio/validar'
import type { MapData } from '../../types/map'
import { MODOS_DO_SOL, type ModoDoSol, type MudancaDasSombras, type SombrasDoMapa } from '../../types/mapa/sombras'
import { limitarComPasso, type Faixa } from '../faixa'

/** O que o mapa novo traz. */
export const SOMBRAS_PADRAO: SombrasDoMapa = {
  ligado: true,
  pe: { largura: 0.4, forca: 0.45 },
  sol: { modo: 'hora', direcao: 58, comprimento: 0.45, desfoque: 0.12, forca: 0.3 },
  fichas: { ligado: true, forca: 0.35 },
  luzes: { ligado: true, forca: 0.6 },
}

export const FAIXAS_DA_SOMBRA: Readonly<Record<'largura' | 'forca' | 'direcao' | 'comprimento' | 'desfoque' | 'altura', Faixa>> = {
  largura: { minimo: 0, maximo: 1.2, padrao: SOMBRAS_PADRAO.pe.largura },
  forca: { minimo: 0, maximo: 1, padrao: SOMBRAS_PADRAO.pe.forca },
  direcao: { minimo: 0, maximo: 359, padrao: SOMBRAS_PADRAO.sol.direcao },
  comprimento: { minimo: 0, maximo: 2, padrao: SOMBRAS_PADRAO.sol.comprimento },
  desfoque: { minimo: 0, maximo: 1, padrao: SOMBRAS_PADRAO.sol.desfoque },
  altura: { minimo: 0, maximo: 8, padrao: 1 },
}

/** Um centésimo, e não 0,05: o desfoque de fábrica é 0,12 e tem de voltar igual do arquivo. */
const PASSO_DA_FRACAO = 0.01
/** A altura anda de 0,05 em 0,05 casa. */
export const PASSO_DA_ALTURA_DA_SOMBRA = 0.05
const VOLTA_EM_GRAUS = 360

function fracao(valor: unknown, faixa: Faixa, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? limitarComPasso(valor, faixa, PASSO_DA_FRACAO) : padrao
}

/** O ângulo dá a volta: 370 é 10, -90 é 270. */
function grausNaVolta(valor: unknown): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return SOMBRAS_PADRAO.sol.direcao
  return ((Math.round(valor) % VOLTA_EM_GRAUS) + VOLTA_EM_GRAUS) % VOLTA_EM_GRAUS
}

function modoDoSol(valor: unknown): ModoDoSol {
  return MODOS_DO_SOL.find((modo) => modo === valor) ?? SOMBRAS_PADRAO.sol.modo
}

const grupo = (valor: unknown): Record<string, unknown> => (isRecord(valor) ? valor : {})

function sombrasLidas(valor: Record<string, unknown>): SombrasDoMapa {
  const { comprimento, desfoque, forca, largura } = FAIXAS_DA_SOMBRA
  const pe = grupo(valor.pe)
  const sol = grupo(valor.sol)
  const fichas = grupo(valor.fichas)
  const luzes = grupo(valor.luzes)
  return {
    ligado: valor.ligado === true,
    pe: { largura: fracao(pe.largura, largura, largura.padrao), forca: fracao(pe.forca, forca, SOMBRAS_PADRAO.pe.forca) },
    sol: {
      modo: modoDoSol(sol.modo),
      direcao: grausNaVolta(sol.direcao),
      comprimento: fracao(sol.comprimento, comprimento, comprimento.padrao),
      desfoque: fracao(sol.desfoque, desfoque, desfoque.padrao),
      forca: fracao(sol.forca, forca, SOMBRAS_PADRAO.sol.forca),
    },
    fichas: { ligado: fichas.ligado === true, forca: fracao(fichas.forca, forca, SOMBRAS_PADRAO.fichas.forca) },
    luzes: { ligado: luzes.ligado === true, forca: fracao(luzes.forca, forca, SOMBRAS_PADRAO.luzes.forca) },
  }
}

/** Não é objeto = `null` (sem o campo, as sombras de antes). `ligado` que não é booleano = desligado. */
export function lerSombras(valor: unknown): SombrasDoMapa | null {
  return isRecord(valor) ? sombrasLidas(valor) : null
}

/** Para o `...` do `lib/mapFile.ts`: vazio quando não há campo. */
export function sombrasDoArquivo(valor: unknown): Pick<MapData, 'sombras'> {
  const sombras = lerSombras(valor)
  return sombras === null ? {} : { sombras }
}

/** A altura para a sombra, limitada; torta = ausente. O 0 é valor ("sem sombra"): compare com `undefined`. */
export function alturaLida(valor: unknown): { alturaDaSombra?: number } {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return {}
  return { alturaDaSombra: limitarComPasso(valor, FAIXAS_DA_SOMBRA.altura, PASSO_DA_ALTURA_DA_SOMBRA) }
}

/** O objeto ou a parede do arquivo: altura torta sai, a que passa vai ao limite. Sem o campo, a MESMA peça. */
export function lerAlturaDaSombra<T extends { alturaDaSombra?: number }>(peca: T): T {
  if (!Object.hasOwn(peca, 'alturaDaSombra')) return peca
  const lida = alturaLida(peca.alturaDaSombra)
  if (lida.alturaDaSombra === peca.alturaDaSombra && lida.alturaDaSombra !== undefined) return peca
  const copia: T = { ...peca, ...lida }
  if (lida.alturaDaSombra === undefined) delete copia.alturaDaSombra
  return copia
}

/** As sombras com a mudança, já nos limites. Sem sombras antes, parte do padrão do mapa novo. */
export function comMudancaNasSombras(antes: SombrasDoMapa | undefined, mudanca: MudancaDasSombras): SombrasDoMapa {
  const base = antes ?? SOMBRAS_PADRAO
  return sombrasLidas({
    ligado: mudanca.ligado ?? base.ligado,
    pe: { ...base.pe, ...mudanca.pe },
    sol: { ...base.sol, ...mudanca.sol },
    fichas: { ...base.fichas, ...mudanca.fichas },
    luzes: { ...base.luzes, ...mudanca.luzes },
  })
}

/** O mapa com as sombras novas, se ainda não tem o campo; quem já escolheu (ligadas ou não) volta igual. */
export function comSombrasNovas(map: MapData): MapData {
  return map.sombras === undefined ? { ...map, sombras: SOMBRAS_PADRAO } : map
}
