/** A leitura tolerante das ESTAÇÕES (`types/mapa/estacoes.ts`) do `map.json`: a torta e a de linha que não existe saem, e o resto fica. */
import type { MapData } from '../../types/map'
import type { Estacao } from '../../types/mapa/estacoes'
import { ESPERA_NA_ESTACAO, TETO_DE_ESTACOES, TETO_DO_NOME_DA_ESTACAO } from '../../regras/ferrovia/estacao'
import { PLATAFORMA } from '../../regras/ferrovia/plataforma'
import { isRecord } from '../fio/validar'

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const entre = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))

function lerEstacao(valor: unknown, linhas: ReadonlySet<string>): Estacao | null {
  if (!isRecord(valor) || typeof valor.id !== 'string' || valor.id === '' || typeof valor.trilho !== 'string' || !linhas.has(valor.trilho)) return null
  const { plataforma } = valor
  return {
    id: valor.id,
    nome: typeof valor.nome === 'string' ? valor.nome.slice(0, TETO_DO_NOME_DA_ESTACAO) : '',
    trilho: valor.trilho,
    pos: numero(valor.pos) ? Math.max(0, valor.pos) : 0,
    lado: valor.lado === -1 ? -1 : 1,
    esperaS: numero(valor.esperaS) ? entre(valor.esperaS, ESPERA_NA_ESTACAO.minima, ESPERA_NA_ESTACAO.maxima) : ESPERA_NA_ESTACAO.fabrica,
    ...(numero(plataforma) ? { plataforma: plataforma <= 0 ? 0 : Math.round(entre(plataforma, PLATAFORMA.minima, PLATAFORMA.maxima)) } : {}),
    ...(valor.secret === true ? { secret: true as const } : {}),
  }
}

/** `trilhos`: as linhas já lidas deste mapa. */
export function estacoesDoArquivo(valor: unknown, trilhos: MapData['trilhos']): Pick<MapData, 'estacoes'> {
  if (!Array.isArray(valor)) return {}
  const linhas = new Set((trilhos ?? []).map((t) => t.id))
  const vistas = new Set<string>()
  const estacoes = valor
    .flatMap((crua) => {
      const estacao = lerEstacao(crua, linhas)
      if (estacao === null || vistas.has(estacao.id)) return []
      vistas.add(estacao.id)
      return [estacao]
    })
    .slice(0, TETO_DE_ESTACOES)
  return estacoes.length === 0 ? {} : { estacoes }
}
