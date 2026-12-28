/**
 * A leitura tolerante dos TRILHOS (`types/mapa/ferrovia.ts`) do `map.json`: a linha torta sai, o resto fica. Mapa sem o campo abre
 * igual. Os blocos prontos (`trilhosVistos`) são só do recorte: vindos do arquivo, somem.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { TrechoDoTrilho, Trilho } from '../../types/mapa/ferrovia'
import { bitolaValida, BITOLA_DE_FABRICA, TETO_DE_LINHAS, TETO_DE_PONTOS, TETO_DE_PONTOS_NO_MAPA, TIPOS_DE_TRILHO } from '../../regras/ferrovia/tabelas'
import { comTrechos } from '../../regras/ferrovia/trechos'
import { isRecord } from '../fio/validar'
import { pisoLido } from '../pisoDaEntidade'

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function lerPontos(valor: unknown): RegionPoint[] {
  if (!Array.isArray(valor)) return []
  const pontos: RegionPoint[] = []
  for (const p of valor.slice(0, TETO_DE_PONTOS)) {
    if (!isRecord(p) || !numero(p.x) || !numero(p.y)) continue
    const antes = pontos[pontos.length - 1]
    // Dois pontos no mesmo lugar não têm direção entre eles.
    if (antes === undefined || Math.hypot(antes.x - p.x, antes.y - p.y) > 0.01) pontos.push({ x: p.x, y: p.y })
  }
  return pontos
}

function lerTrechos(valor: unknown, fim: number): TrechoDoTrilho[] {
  if (!Array.isArray(valor)) return []
  const trechos: TrechoDoTrilho[] = []
  for (const t of [...valor].filter(isRecord).sort((a, b) => Number(a.de) - Number(b.de))) {
    if ((t.jeito !== 'ponte' && t.jeito !== 'tunel') || !numero(t.de) || !numero(t.ate)) continue
    const de = Math.max(0, t.de, trechos[trechos.length - 1]?.ate ?? 0)
    const ate = Math.min(fim, t.ate)
    if (ate > de) trechos.push({ jeito: t.jeito, de, ate })
  }
  return trechos
}

function lerTrilho(valor: unknown): Trilho | null {
  if (!isRecord(valor) || typeof valor.id !== 'string' || valor.id === '') return null
  const pontos = lerPontos(valor.pontos)
  if (pontos.length < 2) return null
  const tipo = TIPOS_DE_TRILHO.find((t) => t === valor.tipo) ?? 'carga'
  const anel = valor.anel === true && pontos.length >= 3
  const trilho: Trilho = {
    id: valor.id,
    ...pisoLido(valor),
    pontos,
    tipo,
    bitola: numero(valor.bitola) ? bitolaValida(valor.bitola) : BITOLA_DE_FABRICA[tipo],
    ...(anel ? { anel: true } : {}),
    ...(typeof valor.nome === 'string' && valor.nome.trim() !== '' ? { nome: valor.nome } : {}),
    ...(valor.secret === true ? { secret: true } : {}),
  }
  const trechos = lerTrechos(valor.trechos, anel ? pontos.length : pontos.length - 1)
  return trechos.length === 0 ? trilho : comTrechos(trilho, trechos)
}

export function trilhosDoArquivo(valor: unknown): Pick<MapData, 'trilhos'> {
  if (!Array.isArray(valor)) return {}
  const vistos = new Set<string>()
  const trilhos: Trilho[] = []
  let pontos = 0
  for (const cru of valor) {
    const trilho = lerTrilho(cru)
    if (trilho === null || vistos.has(trilho.id)) continue
    pontos += trilho.pontos.length
    if (trilhos.length >= TETO_DE_LINHAS || pontos > TETO_DE_PONTOS_NO_MAPA) break
    vistos.add(trilho.id)
    trilhos.push(trilho)
  }
  return trilhos.length === 0 ? {} : { trilhos }
}
