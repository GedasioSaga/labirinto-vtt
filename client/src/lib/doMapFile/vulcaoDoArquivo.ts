/** A leitura tolerante do vulcão de uma montanha (`types/mapa/vulcao.ts`): a escolha torta volta à de fábrica. */
import { LIMITES_DA_ERUPCAO, LIMITES_DO_VULCAO, VULCAO_PADRAO } from '../../regras/relevo/medidas'
import type { MontanhaDoRelevo } from '../../types/mapa/relevo'
import type { AtividadeDoVulcao, EscolhasDaErupcao } from '../../types/mapa/vulcao'
import { isRecord } from '../fio/validar'
import { voltasDoArquivo } from './contornosDoRelevo'

const ATIVIDADES: readonly AtividadeDoVulcao[] = ['dormindo', 'fumegando', 'erupcao']
/** A cinza, cinco rios e o lago, com folga. */
const TETO_DE_PARTES = 20
const COR = /^#[0-9a-f]{6}$/i
const NUMEROS = ['forca', 'duracao', 'intervalo', 'quantasPedras', 'alcance', 'tempoDaMarca', 'quantoDano'] as const satisfies readonly (keyof EscolhasDaErupcao)[]
const CHAVES = ['fumaca', 'pedras', 'marcas', 'cinza', 'tremor', 'clarao', 'longe', 'dano', 'umaVez'] as const satisfies readonly (keyof EscolhasDaErupcao)[]

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const dentroDe = (v: unknown, [min, max]: readonly [number, number], padrao: number): number => (numero(v) ? Math.min(max, Math.max(min, v)) : padrao)

function lerErupcao(v: unknown): { erupcao?: Partial<EscolhasDaErupcao> } {
  if (!isRecord(v)) return {}
  const lida: Partial<EscolhasDaErupcao> = {}
  for (const k of NUMEROS) if (numero(v[k])) lida[k] = dentroDe(v[k], LIMITES_DA_ERUPCAO[k], 0)
  for (const k of CHAVES) {
    const chave = v[k]
    if (typeof chave === 'boolean') lida[k] = chave
  }
  if (numero(v.desde) && v.desde > 0) lida.desde = Math.trunc(v.desde)
  if (typeof v.corDaFumaca === 'string' && COR.test(v.corDaFumaca)) lida.corDaFumaca = v.corDaFumaca
  return Object.keys(lida).length === 0 ? {} : { erupcao: lida }
}

export function lerVulcao(v: unknown): Pick<MontanhaDoRelevo, 'vulcao'> {
  if (!isRecord(v)) return {}
  const de = (k: keyof typeof LIMITES_DO_VULCAO): number => dentroDe(v[k], LIMITES_DO_VULCAO[k], VULCAO_PADRAO[k])
  const ids = (lista: unknown): string[] => (Array.isArray(lista) ? lista.filter((id): id is string => typeof id === 'string').slice(0, TETO_DE_PARTES) : [])
  const partes = ids(v.partes)
  const daMao = ids(v.partesDaMao).filter((id) => partes.includes(id))
  const boca = voltasDoArquivo(v.bocaDaMao)
  return {
    vulcao: {
      cratera: de('cratera'), fundo: Math.round(de('fundo')), rios: Math.round(de('rios')), larguraDoRio: de('larguraDoRio'), cinza: de('cinza'),
      atividade: ATIVIDADES.find((a) => a === v.atividade) ?? 'fumegando', partes, ...(daMao.length === 0 ? {} : { partesDaMao: daMao }), ...(boca === null ? {} : { bocaDaMao: boca }), ...lerErupcao(v.erupcao),
    },
  }
}
