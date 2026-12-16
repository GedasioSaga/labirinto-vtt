/**
 * PLATAFORMAS E ELEVADORES NA MESMA CENA (mecânica 3b, `types/mapa/plataformas.ts`) na leitura do arquivo: campo
 * opcional, mapa sem ele abre igual. A plataforma torta (sem id, sem número, menos de 2 paradas) sai inteira; o
 * campo torto de uma boa sai só ele (a aparência volta à madeira, o tempo ao padrão). A viagem em curso nunca vem do
 * arquivo: é estado da sessão, e a plataforma abre parada no piso em que estava.
 */
import type { MapData } from '../../types/map'
import type { Plataforma } from '../../types/mapa/plataformas'
import { ehAparenciaDaPlataforma, paradasValidas, segundosDaPlataforma, SEGUNDOS_DA_PLATAFORMA, TETO_DE_PLATAFORMAS } from '../../regras/plataforma'

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function numeroFinito(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

function lerPlataforma(valor: unknown): Plataforma | null {
  if (!ehRegistro(valor)) return null
  const x = numeroFinito(valor.x)
  const y = numeroFinito(valor.y)
  const largura = numeroFinito(valor.largura)
  const altura = numeroFinito(valor.altura)
  const paradas = Array.isArray(valor.paradas) ? paradasValidas(valor.paradas) : null
  const { id, atual, sala } = valor
  if (typeof id !== 'string' || id === '' || x === null || y === null || largura === null || altura === null || largura <= 0 || altura <= 0 || paradas === null) return null
  const segundos = numeroFinito(valor.segundos)
  return {
    id,
    x,
    y,
    largura,
    altura,
    paradas,
    // O piso torto ou fora das paradas volta à primeira parada.
    atual: typeof atual === 'number' && paradas.includes(atual) ? atual : (paradas[0] ?? 0),
    segundos: segundos === null ? SEGUNDOS_DA_PLATAFORMA.padrao : segundosDaPlataforma(segundos),
    aparencia: ehAparenciaDaPlataforma(valor.aparencia) ? valor.aparencia : 'madeira',
    ...(valor.jogadorChama === true ? { jogadorChama: true as const } : {}),
    ...(typeof sala === 'string' && sala !== '' ? { sala } : {}),
    ...(valor.secret === true ? { secret: true } : {}),
  }
}

/** A lista do arquivo: não é lista = ausente; torta ou id repetido sai; acima do teto, corta; vazia = ausente. */
export function lerPlataformas(valor: unknown): Plataforma[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const vistos = new Set<string>()
  const lidas: Plataforma[] = []
  for (const item of valor) {
    if (lidas.length >= TETO_DE_PLATAFORMAS) break
    const p = lerPlataforma(item)
    if (p === null || vistos.has(p.id)) continue
    vistos.add(p.id)
    lidas.push(p)
  }
  return lidas.length > 0 ? lidas : undefined
}

/** A chave só entra no mapa lido quando há plataforma: mapa sem ela fica igual ao de antes. */
export function plataformasDoArquivo(valor: unknown): Pick<MapData, 'plataformas'> {
  const plataformas = lerPlataformas(valor)
  return plataformas === undefined ? {} : { plataformas }
}
