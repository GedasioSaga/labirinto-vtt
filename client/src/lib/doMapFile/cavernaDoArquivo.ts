/** A leitura tolerante da CAVERNA (`types/mapa/caverna.ts`) do `map.json`: o bloco torto sai, e o resto dela fica. */
import { APARENCIA_PADRAO, ROCHAS_DA_CAVERNA } from '../../regras/caverna/aparencia'
import { LIGACOES, TIPOS_DE_LIGACAO } from '../../regras/caverna/apoio'
import { caberNaLargura, LIGACOES_MAX } from '../../regras/caverna/ligacoes'
import { lugarDoBloco, lerBloco } from '../../regras/caverna/malha'
import { prontaDoArquivo } from '../../regras/caverna/pronta/escolhas'
import type { MapData } from '../../types/map'
import type { AparenciaDaCaverna, BlocoDaCaverna, CavernaDoMapa, LigacaoDaCaverna } from '../../types/mapa/caverna'
import type { PontoDoRelevo } from '../../types/mapa/relevo'
import { isRecord } from '../fio/validar'

const TETO_DE_BLOCOS = 20_000
const TETO_DE_ANDARES = 60
const COR = /^#[0-9a-f]{6}$/i

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const fracao = (v: unknown, padrao: number): number => (numero(v) ? Math.min(1, Math.max(0, v)) : padrao)
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

function lerAparencia(v: unknown): AparenciaDaCaverna {
  const a = isRecord(v) ? v : {}
  return {
    rocha: ROCHAS_DA_CAVERNA.find((r) => r.id === a.rocha)?.id ?? APARENCIA_PADRAO.rocha,
    enrugada: fracao(a.enrugada, APARENCIA_PADRAO.enrugada),
    pedras: fracao(a.pedras, APARENCIA_PADRAO.pedras),
    plantas: fracao(a.plantas, APARENCIA_PADRAO.plantas),
    umidade: fracao(a.umidade, APARENCIA_PADRAO.umidade),
    ...(typeof a.corDaPedra === 'string' && COR.test(a.corDaPedra) ? { corDaPedra: a.corDaPedra } : {}),
    ...(typeof a.corDoChao === 'string' && COR.test(a.corDoChao) ? { corDoChao: a.corDoChao } : {}),
    // Sem valor padrão: a caverna gravada antes do escuro abre clara, como estava.
    ...(numero(a.escuro) ? { escuro: fracao(a.escuro, 0) } : {}),
    ...(typeof a.corDoEscuro === 'string' && COR.test(a.corDoEscuro) ? { corDoEscuro: a.corDoEscuro } : {}),
    ...(numero(a.patamares) ? { patamares: fracao(a.patamares, 0) } : {}),
  }
}

/** Longe disto, em quadrados, nenhum mapa chega. */
const LONGE_DEMAIS = 10_000
const ponto = (v: unknown): PontoDoRelevo | null => (Array.isArray(v) && v.length === 2 && numero(v[0]) && numero(v[1]) && Math.abs(v[0]) < LONGE_DEMAIS && Math.abs(v[1]) < LONGE_DEMAIS ? [v[0], v[1]] : null)

/** As pontes e escadas: a torta e a de id repetido saem. Se ela ainda tem chão embaixo, quem diz é a malha. */
function lerLigacoes(v: unknown): LigacaoDaCaverna[] {
  const vistas = new Set<string>()
  return lista(v).slice(0, LIGACOES_MAX).flatMap((l): LigacaoDaCaverna[] => {
    if (!isRecord(l) || typeof l.id !== 'string' || !/^c\d{1,6}$/.test(l.id) || vistas.has(l.id)) return []
    const que = TIPOS_DE_LIGACAO.find((t) => t === l.que)
    const [a, b] = [ponto(l.a), ponto(l.b)]
    if (que === undefined || a === null || b === null) return []
    vistas.add(l.id)
    return [{ id: l.id, que, a, b, largura: caberNaLargura(numero(l.largura) ? l.largura : LIGACOES[que].largura), ...(typeof l.cor === 'string' && COR.test(l.cor) ? { cor: l.cor } : {}) }]
  })
}

function lerCaverna(v: unknown): CavernaDoMapa | null {
  if (!isRecord(v)) return null
  const vistos = new Set<string>()
  const blocos = lista(v.blocos).slice(0, TETO_DE_BLOCOS).flatMap((b): BlocoDaCaverna[] => {
    if (!isRecord(b) || typeof b.id !== 'string' || typeof b.p !== 'string' || lugarDoBloco(b.id) === null || vistos.has(b.id)) return []
    const bloco = { id: b.id, p: b.p }
    if (lerBloco(bloco) === null) return []
    vistos.add(bloco.id)
    return [bloco]
  })
  if (blocos.length === 0) return null
  const ligacoes = lerLigacoes(v.ligacoes)
  const pronta = prontaDoArquivo(v.pronta)
  return {
    ...(numero(v.piso) && Math.trunc(v.piso) !== 0 ? { piso: Math.trunc(v.piso) } : {}),
    grade: numero(v.grade) && v.grade > 0 ? v.grade : 64,
    grao: numero(v.grao) ? Math.trunc(v.grao) : 1,
    aparencia: lerAparencia(v.aparencia),
    // O 2 é o de fábrica, e quem o tem não o guarda.
    ...(v.degrau === 1 || v.degrau === 3 ? { degrau: v.degrau } : {}),
    blocos,
    ...(ligacoes.length === 0 ? {} : { ligacoes }),
    ...(pronta === null ? {} : { pronta }),
  }
}

/** Os campos da caverna do arquivo, prontos para entrar no mapa. Uma por andar: a segunda do mesmo andar sai. */
export function cavernaDoArquivo(cavernas: unknown): Pick<MapData, 'cavernas'> {
  const andares = new Set<number>()
  const lidas = lista(cavernas).slice(0, TETO_DE_ANDARES).flatMap((v) => {
    const caverna = lerCaverna(v)
    if (caverna === null || andares.has(caverna.piso ?? 0)) return []
    andares.add(caverna.piso ?? 0)
    return [caverna]
  })
  return lidas.length === 0 ? {} : { cavernas: lidas }
}
