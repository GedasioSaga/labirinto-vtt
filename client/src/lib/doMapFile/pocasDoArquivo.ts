/**
 * POÇAS DE LÍQUIDO na leitura do arquivo (`types/mapa/pocas.ts`): campo
 * opcional, mapa sem ele abre igual. A poça torta sai inteira; o campo torto de
 * uma poça boa sai só ele (a cor livre, um efeito, o piso).
 */
import type { MapData } from '../../types/map'
import type { EfeitoComValor, EfeitosDaPoca, Poca } from '../../types/mapa/pocas'
import { DANO, ESCORREGA, ehCorDaPoca, ehLiquidoDaPoca, limitarRaioDaPoca, limitarValor } from '../../regras/pocas'
import { pisoLido } from '../pisoDaEntidade'

/** Mais que isto vira peso na tela do jogador sem ganho para a mesa. */
export const TETO_DE_POCAS = 300

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function numeroFinito(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

function efeitoLido(valor: unknown, faixa: { minimo: number; maximo: number; padrao: number }): EfeitoComValor | undefined {
  if (!ehRegistro(valor) || typeof valor.ligado !== 'boolean') return undefined
  const numero = numeroFinito(valor.valor)
  return { ligado: valor.ligado, valor: numero === null ? faixa.padrao : limitarValor(numero, faixa) }
}

function efeitosLidos(valor: unknown): EfeitosDaPoca | undefined {
  if (!ehRegistro(valor)) return undefined
  const escorrega = efeitoLido(valor.escorrega, ESCORREGA)
  const dano = efeitoLido(valor.dano, DANO)
  const lidos: EfeitosDaPoca = {
    ...(valor.avisaAoPisar === true ? { avisaAoPisar: true } : {}),
    ...(escorrega === undefined ? {} : { escorrega }),
    ...(dano === undefined ? {} : { dano }),
  }
  return Object.keys(lidos).length > 0 ? lidos : undefined
}

export function lerPoca(valor: unknown): Poca | null {
  if (!ehRegistro(valor)) return null
  const x = numeroFinito(valor.x)
  const y = numeroFinito(valor.y)
  const raio = numeroFinito(valor.raio)
  const { id, liquido, cor } = valor
  if (typeof id !== 'string' || id === '' || x === null || y === null || raio === null || raio <= 0 || !ehLiquidoDaPoca(liquido)) return null
  const efeitos = efeitosLidos(valor.efeitos)
  return {
    id,
    x,
    y,
    raio: limitarRaioDaPoca(raio),
    liquido,
    ...(ehCorDaPoca(cor) ? { cor: cor.toLowerCase() } : {}),
    ...(efeitos === undefined ? {} : { efeitos }),
    ...(valor.secret === true ? { secret: true } : {}),
    ...pisoLido(valor),
  }
}

/** A lista do arquivo: não é lista = ausente; poça torta ou id repetido sai; acima do teto, corta; vazia = ausente. */
export function lerPocas(valor: unknown): Poca[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const vistos = new Set<string>()
  const pocas: Poca[] = []
  for (const item of valor) {
    if (pocas.length >= TETO_DE_POCAS) break
    const poca = lerPoca(item)
    if (poca === null || vistos.has(poca.id)) continue
    vistos.add(poca.id)
    pocas.push(poca)
  }
  return pocas.length > 0 ? pocas : undefined
}

/** A chave só entra no mapa lido quando há poça: mapa sem poça fica igual ao de antes. */
export function pocasDoArquivo(valor: unknown): Pick<MapData, 'pocas'> {
  const pocas = lerPocas(valor)
  return pocas === undefined ? {} : { pocas }
}
