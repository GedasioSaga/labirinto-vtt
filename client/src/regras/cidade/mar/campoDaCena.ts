/** O CAMPO DO MAR DESTA CENA (P46): quem põe casa, muro, praça ou píer pergunta aqui onde a água começa. Pura. */
import type { CenaDaCidade, MarDaCena, RuaDaCena } from '../terreno'
import { campoGuardado } from './aneisDoMar'
import type { CampoDoMar } from './campo'

const feitos = new WeakMap<MarDaCena, { readonly cais: readonly RuaDaCena[]; readonly campo: CampoDoMar }>()

/** `null` = o mapa não tem mar com terra. O mesmo mar com o mesmo cais devolve o mesmo campo, sem conta nenhuma. */
export function campoDaCena({ mar, ruas }: Pick<CenaDaCidade, 'mar' | 'ruas'>): CampoDoMar | null {
  if (mar === undefined) return null
  const cais = ruas.filter((r) => r.obra?.feitio === 'cais')
  const pronto = feitos.get(mar)
  if (pronto !== undefined && pronto.cais.length === cais.length && pronto.cais.every((r, i) => r.linha === cais[i].linha && r.largura === cais[i].largura)) return pronto.campo
  const { contorno, ilhas, bancos, deCais, largura, altura } = mar
  const campo = campoGuardado({ contorno, ilhas, bancos, deCais }, largura, altura, cais.map((r) => ({ p: r.linha, largura: r.largura })))
  feitos.set(mar, { cais, campo })
  return campo
}

/** O campo sem calçamento nenhum: é nele que o cais novo procura a margem. */
export const campoSemCais = ({ mar }: Pick<CenaDaCidade, 'mar'>): CampoDoMar | null =>
  mar === undefined ? null : campoGuardado({ contorno: mar.contorno, ilhas: mar.ilhas, bancos: mar.bancos, deCais: mar.deCais }, mar.largura, mar.altura, [])
