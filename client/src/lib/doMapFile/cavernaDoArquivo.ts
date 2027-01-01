/** A leitura tolerante da CAVERNA (`types/mapa/caverna.ts`) do `map.json`: o bloco torto sai, e o resto dela fica. */
import { APARENCIA_PADRAO, ROCHAS_DA_CAVERNA } from '../../regras/caverna/aparencia'
import { LIGACOES, TIPOS_DE_LIGACAO } from '../../regras/caverna/apoio'
import { ENFEITES, marcaMaxDe } from '../../regras/caverna/enfeites'
import { LARGURA_LIVRE_DO_TUNEL, ROCHA_EM_VOLTA } from '../../regras/caverna/gestos'
import { caberNaLargura, LIGACOES_MAX } from '../../regras/caverna/ligacoes'
import { ALTO, FUNDO_DA_CAVERNA, MAIS_ALTO, lugarDoBloco, lerBloco } from '../../regras/caverna/malha'
import { prontaDoArquivo } from '../../regras/caverna/pronta/escolhas'
import { LINHA, lerMancha } from '../../regras/relevo/celulas'
import type { MapData } from '../../types/map'
import type { AparenciaDaCaverna, BlocoDaCaverna, CavernaDoMapa, CavernaPronta, EnfeitesDaCaverna, LigacaoDaCaverna, NascimentoDaPronta, ParteDaCaverna, TipoDeParte } from '../../types/mapa/caverna'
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
    ...(numero(a.cogumelos) ? { cogumelos: fracao(a.cogumelos, 0) } : {}),
    ...(numero(a.estalagmites) ? { estalagmites: fracao(a.estalagmites, 0) } : {}),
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

function lerBlocosDoArquivo(v: unknown, serve: (celulas: Uint8Array) => boolean = () => true): BlocoDaCaverna[] {
  const vistos = new Set<string>()
  return lista(v).slice(0, TETO_DE_BLOCOS).flatMap((b): BlocoDaCaverna[] => {
    if (!isRecord(b) || typeof b.id !== 'string' || typeof b.p !== 'string' || lugarDoBloco(b.id) === null || vistos.has(b.id)) return []
    const bloco = { id: b.id, p: b.p }
    const celulas = lerBloco(bloco)
    if (celulas === null || !serve(celulas)) return []
    vistos.add(bloco.id)
    return [bloco]
  })
}

/** O que se tirou e se pôs à mão: o bloco com um número que não é marca sai, e ali volta a valer a régua. */
function lerEnfeites(v: unknown): EnfeitesDaCaverna | null {
  if (!isRecord(v)) return null
  const lidos = ENFEITES.flatMap((que) => {
    const blocos = lerBlocosDoArquivo(v[que], (celulas) => celulas.every((c) => c <= marcaMaxDe(que)))
    return blocos.length === 0 ? [] : [[que, blocos] as const] // as const: o par, e não uma lista
  })
  return lidos.length === 0 ? null : Object.fromEntries(lidos)
}

const TETO_DE_PARTES = 2_000
const TETO_DE_PONTOS = 2_000
const TIPOS_DE_PARTE: readonly TipoDeParte[] = ['salao', 'tunel', 'nivel', 'abismo']
const NIVEIS: readonly unknown[] = [FUNDO_DA_CAVERNA, ALTO, MAIS_ALTO]

/** A parte torta sai, e o lugar dela continua como está desenhado: o clique a acha de novo. */
function lerPartes(v: unknown): ParteDaCaverna[] {
  const vistas = new Set<string>()
  return lista(v).slice(0, TETO_DE_PARTES).flatMap((p): ParteDaCaverna[] => {
    if (!isRecord(p) || typeof p.id !== 'string' || !/^p\d{1,6}$/.test(p.id) || vistas.has(p.id) || !isRecord(p.celulas)) return []
    const que = TIPOS_DE_PARTE.find((t) => t === p.que)
    const { i, j, w, p: bits } = p.celulas
    if (que === undefined || !numero(i) || !numero(j) || !numero(w) || i < 0 || j < 0 || w < 1 || i + w > LINHA || typeof bits !== 'string') return []
    const celulas = { i: Math.trunc(i), j: Math.trunc(j), w: Math.trunc(w), p: bits }
    if (lerMancha(celulas) === null || (que === 'nivel' && !NIVEIS.includes(p.nivel))) return []
    vistas.add(p.id)
    const linha = lista(p.linha).slice(0, TETO_DE_PONTOS).map(ponto).filter((q): q is PontoDoRelevo => q !== null)
    return [{
      id: p.id, que, celulas,
      ...(que === 'nivel' && numero(p.nivel) ? { nivel: p.nivel } : {}),
      ...(que === 'tunel' && linha.length > 1 && numero(p.largura) ? { linha, largura: Math.min(LARGURA_LIVRE_DO_TUNEL.max, Math.max(LARGURA_LIVRE_DO_TUNEL.min, p.largura)) } : {}),
      ...(p.trancada === true ? { trancada: p.trancada } : {}),
    }]
  })
}

/** O 2 é o de fábrica, e quem o tem não o guarda. */
const lerDegrau = (v: unknown): Pick<CavernaDoMapa, 'degrau'> => (v === 1 || v === 3 ? { degrau: v } : {})

/** Como ela era antes da mão do mestre. Com um bloco torto não dá mais para comparar: sai inteiro, e o programa diz que não sabe. */
function lerNascimento(v: unknown): NascimentoDaPronta | null {
  if (!isRecord(v)) return null
  const blocos = lerBlocosDoArquivo(v.blocos)
  if (blocos.length !== lista(v.blocos).length) return null
  const ligacoes = lerLigacoes(v.ligacoes)
  return { aparencia: lerAparencia(v.aparencia), ...lerDegrau(v.degrau), ...(ligacoes.length === 0 ? {} : { ligacoes }), blocos }
}

function lerPronta(v: unknown): CavernaPronta | null {
  const pronta = prontaDoArquivo(v)
  const nasceu = pronta === null || !isRecord(v) ? null : lerNascimento(v.nasceu)
  return pronta === null || nasceu === null ? pronta : { ...pronta, nasceu }
}

function lerCaverna(v: unknown): CavernaDoMapa | null {
  if (!isRecord(v)) return null
  const blocos = lerBlocosDoArquivo(v.blocos)
  if (blocos.length === 0) return null
  const enfeites = lerEnfeites(v.enfeites)
  const ligacoes = lerLigacoes(v.ligacoes)
  const pronta = lerPronta(v.pronta)
  const partes = lerPartes(v.partes)
  const embaixo = partes.length === 0 ? [] : lerBlocosDoArquivo(v.embaixo)
  return {
    ...(numero(v.piso) && Math.trunc(v.piso) !== 0 ? { piso: Math.trunc(v.piso) } : {}),
    grade: numero(v.grade) && v.grade > 0 ? v.grade : 64,
    grao: numero(v.grao) ? Math.trunc(v.grao) : 1,
    aparencia: lerAparencia(v.aparencia),
    ...lerDegrau(v.degrau),
    ...(enfeites === null ? {} : { enfeites }),
    blocos,
    ...(numero(v.casca) ? { casca: Math.min(ROCHA_EM_VOLTA.max, Math.max(ROCHA_EM_VOLTA.min, Math.round(v.casca))) } : {}),
    ...(partes.length === 0 ? {} : { partes }),
    ...(embaixo.length === 0 ? {} : { embaixo }),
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
