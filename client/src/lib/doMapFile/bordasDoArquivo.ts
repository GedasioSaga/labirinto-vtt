/** A leitura tolerante das BORDAS VIVAS (`types/mapa/bordas.ts`) do `map.json`: a parte torta sai inteira, o resto fica. */
import { FORCA_DAS_BORDAS, SEMENTE_MAXIMA, TETO_DE_TEXTURAS_COM_BORDA } from '../../regras/bordas/limites'
import { limitarNaFaixa } from '../../regras/faixa'
import type { MapData } from '../../types/map'
import type { BordasDoMapa, EncontroDeChaos, EscolhaDaBorda } from '../../types/mapa/bordas'
import type { EfeitoComValor } from '../../types/mapa/pocas'
import { isRecord } from '../fio/validar'
import { lerMaterial } from '../terrenoDoChao'

/** Liga, força e os interruptores (só `false` conta). `ligado` torto = a parte sai inteira. */
function lerParte<C extends string>(valor: unknown, chaves: readonly C[]): (EfeitoComValor & Partial<Record<C, false>>) | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  const desligadas: Partial<Record<C, false>> = {}
  for (const chave of chaves) if (valor[chave] === false) desligadas[chave] = false
  return { ligado: valor.ligado, valor: limitarNaFaixa(typeof valor.valor === 'number' ? valor.valor : Number.NaN, FORCA_DAS_BORDAS), ...desligadas }
}

function lerEscolhas(valor: unknown): Record<string, EscolhaDaBorda> | undefined {
  if (!isRecord(valor)) return undefined
  const escolhas: Record<string, EscolhaDaBorda> = {}
  let quantas = 0
  for (const [id, escolha] of Object.entries(valor)) {
    if (quantas >= TETO_DE_TEXTURAS_COM_BORDA) break
    if (lerMaterial(id) === undefined || (escolha !== 'quebrada' && escolha !== 'reta')) continue
    escolhas[id] = escolha
    quantas++
  }
  return quantas > 0 ? escolhas : undefined
}

function lerEncontro(valor: unknown): EncontroDeChaos | undefined {
  const base = lerParte(valor, ['faixa'])
  if (base === undefined) return undefined
  const texturas = isRecord(valor) ? lerEscolhas(valor.texturas) : undefined
  return { ...base, ...(texturas === undefined ? {} : { texturas }) }
}

export function lerBordas(valor: unknown): BordasDoMapa | undefined {
  if (!isRecord(valor)) return undefined
  const { semente } = valor
  const beira = lerParte(valor.beira, ['capim', 'pedras', 'folhas'])
  const parede = lerParte(valor.parede, ['fora', 'dentro', 'teias'])
  const encontro = lerEncontro(valor.encontro)
  const margem = lerParte(valor.margem, ['pedras'])
  const lidas: BordasDoMapa = {
    ...(typeof semente === 'number' && Number.isInteger(semente) && semente >= 0 && semente <= SEMENTE_MAXIMA ? { semente } : {}),
    ...(beira === undefined ? {} : { beira }),
    ...(parede === undefined ? {} : { parede }),
    ...(encontro === undefined ? {} : { encontro }),
    ...(margem === undefined ? {} : { margem }),
  }
  return Object.keys(lidas).length > 0 ? lidas : undefined
}

export function bordasDoArquivo(valor: unknown): Pick<MapData, 'bordas'> {
  const bordas = lerBordas(valor)
  return bordas === undefined ? {} : { bordas }
}
