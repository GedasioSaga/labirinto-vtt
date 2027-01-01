import type { Agua, CorProntaDaAgua, MapData, RegionPoint, TipoDeAgua, TracoDeAreia } from '../../types/map'
import { pisoLido } from '../pisoDaEntidade'
import { lerBancos } from './aneis'
import { lerEnchenteDoArquivo } from '../doMapFile/enchenteDoArquivo'
import { lerMato } from '../doMapFile/matoDoArquivo'
import { lerDanoDaLava } from './danoDaLava'
import { lerViva, vivaDa } from './viva'

/**
 * ÁGUA (pedido de 12/11/2026, protótipo aprovado `docs/design/agua/`): o dado
 * de cada rio, lago e mar, as cores prontas e a leitura do arquivo. Nada aqui
 * desenha: o campo é `campo.ts`, o desenho `pixi/aguaDoMapa.ts`.
 */

/** As cores prontas, no estilo do mapa (Meio-Termo): contidas, nunca neon. A base é o meio da profundidade. */
export const CORES_DA_AGUA: readonly { id: CorProntaDaAgua; nome: string; cor: string }[] = [
  { id: 'rio', nome: 'Azul de rio', cor: '#4b87a8' },
  { id: 'mar', nome: 'Azul de mar fundo', cor: '#2d5f8c' },
  { id: 'verde', nome: 'Verde-mar', cor: '#3f8a78' },
  { id: 'turquesa', nome: 'Turquesa', cor: '#45a09c' },
  { id: 'pantano', nome: 'Água de pântano', cor: '#5d6b45' },
  // A de esgoto (pedido de 08/12/2026: "essa ponte que da para passar pela agua verde"): verde-escuro turvo, mais
  // escura, mais cinza e menos amarela que a de pântano (que é oliva). Logo depois dela no painel, para comparar.
  { id: 'esgoto', nome: 'Água de esgoto', cor: '#3b4c3c' },
  { id: 'barrenta', nome: 'Água barrenta', cor: '#8a7454' },
]

export const NOME_DO_TIPO_DE_AGUA: Record<TipoDeAgua, string> = { rio: 'Rio', lago: 'Lago', mar: 'Mar' }

/** A cor pronta com que cada tipo nasce. */
export const COR_PRONTA_DO_TIPO: Record<TipoDeAgua, CorProntaDaAgua> = { rio: 'rio', lago: 'rio', mar: 'mar' }

/** A "Lava fria": a crosta que esfriou. A cor pronta é o sinal, no desenho (`lavaNoShader.ts`) e na regra: não fere. */
export const ehLavaFria = ({ liquido, cor }: Pick<Agua, 'liquido' | 'cor'>): boolean => liquido === 'lava' && cor.toLowerCase() === corProntaDaLava('lavaFria')

/**
 * LAVA (pedido de 15/11/2026): o mesmo rio, lago ou mar, com outro líquido.
 * `Agua.liquido` ausente = água; no painel e na ferramenta, 'agua' | 'lava'.
 */
export type Liquido = 'agua' | 'lava'

export function liquidoDa(agua: Pick<Agua, 'liquido'>): Liquido {
  return agua.liquido === 'lava' ? 'lava' : 'agua'
}

/**
 * As cores prontas da lava: a base é o fundido; o miolo amarelo e a crosta
 * escura saem dela no shader. Contidas como as da água (Meio-Termo): o laranja
 * vivo só aparece nas rachaduras e nas bolhas, nunca neon.
 */
export type CorProntaDaLava = 'lavaViva' | 'lavaEscura' | 'magma' | 'lavaFria'
export const CORES_DA_LAVA: readonly { id: CorProntaDaLava; nome: string; cor: string }[] = [
  { id: 'lavaViva', nome: 'Lava viva', cor: '#c65a28' },
  { id: 'lavaEscura', nome: 'Lava escura', cor: '#8f3a22' },
  { id: 'magma', nome: 'Magma', cor: '#b13a2e' },
  // A crosta que já esfriou (30/12/2026, o vulcão que dorme): o vermelho tão baixo assim é o que o shader lê como "sem fogo por baixo".
  { id: 'lavaFria', nome: 'Lava fria', cor: '#3d3230' },
]
/** A cor com que toda lava nasce (rio, lago ou mar). */
export const COR_PRONTA_DA_LAVA: CorProntaDaLava = 'lavaViva'

export function corProntaDaLava(id: CorProntaDaLava): string {
  return CORES_DA_LAVA.find((c) => c.id === id)?.cor ?? CORES_DA_LAVA[0].cor
}

/**
 * A cor pronta da lava com esta cor, ou `null` (cor livre). O arquivo não
 * guarda o id da cor da lava (`Agua.corPronta` só conhece as da água): o
 * painel acha a amostra pela própria cor.
 */
export function corProntaDaLavaPelaCor(cor: string): CorProntaDaLava | null {
  const hex = cor.toLowerCase()
  return CORES_DA_LAVA.find((c) => c.cor === hex)?.id ?? null
}

/** A régua de sempre. */
export const LARGURA_DO_RIO = { min: 0.5, max: 6, padrao: 2 } as const
/** Até onde um rio do Construtor de cidade pode alargar, em casas. */
export const TETO_DA_LARGURA_DO_RIO = 60
export const AJUSTE_PADRAO = { velocidade: 45, ondas: 50, espuma: 60 } as const

/** Teto de águas por mapa e de pontos por água: o arquivo torto não vira campo gigante. */
export const AGUAS_MAX = 200
export const PONTOS_MAX = 2000
/** Teto do pincel de areia por água, e de pontos por traço. */
export const TRACOS_DE_AREIA_MAX = 200
export const PONTOS_DO_TRACO_MAX = 2000
/** O raio do traço de areia em px de mundo, grampeado na leitura (o arquivo torto não vira pincel do tamanho do mapa). */
export const RAIO_DA_AREIA = { min: 1, max: 2000 } as const

const TIPOS: readonly TipoDeAgua[] = ['rio', 'lago', 'mar']
const COR_HEX = /^#[0-9a-f]{6}$/i

export function corProntaDaAgua(id: CorProntaDaAgua): string {
  return CORES_DA_AGUA.find((c) => c.id === id)?.cor ?? CORES_DA_AGUA[0].cor
}

/** É uma das cores prontas da água (e não uma da lava)? */
export function ehCorProntaDaAgua(id: string): id is CorProntaDaAgua {
  return CORES_DA_AGUA.some((c) => c.id === id)
}

/** A largura do rio em casas, grampeada; ausente = 2. */
export function larguraDoRio(agua: Pick<Agua, 'largura'>): number {
  const v = agua.largura ?? LARGURA_DO_RIO.padrao
  return Math.min(TETO_DA_LARGURA_DO_RIO, Math.max(LARGURA_DO_RIO.min, v))
}

/** Os três ajustes, de 0 a 1. */
export function ajustesDaAgua(agua: Pick<Agua, 'velocidade' | 'ondas' | 'espuma'>): { velocidade: number; ondas: number; espuma: number } {
  const umDe = (v: number | undefined, padrao: number) => Math.min(100, Math.max(0, v ?? padrao)) / 100
  return {
    velocidade: umDe(agua.velocidade, AJUSTE_PADRAO.velocidade),
    ondas: umDe(agua.ondas, AJUSTE_PADRAO.ondas),
    espuma: umDe(agua.espuma, AJUSTE_PADRAO.espuma),
  }
}

/** O nome que aparece no painel: o do mestre, ou "Rio 2", "Lago 1", "Rio de lava 1"... pela ordem no mapa (a lava conta à parte). */
export function nomeDaAgua(agua: Agua, todas: readonly Agua[]): string {
  if (agua.nome !== undefined && agua.nome.trim() !== '') return agua.nome
  const liquido = liquidoDa(agua)
  const doTipo = todas.filter((a) => a.tipo === agua.tipo && liquidoDa(a) === liquido)
  const i = doTipo.findIndex((a) => a.id === agua.id)
  return `${NOME_DO_TIPO_DE_AGUA[agua.tipo]}${liquido === 'lava' ? ' de lava' : ''} ${i < 0 ? doTipo.length + 1 : i + 1}`
}

/** O mapa com esta lista de águas; vazia tira o campo (o mapa volta a ser o de antes). */
export function comAguas(map: MapData, aguas: Agua[]): MapData {
  if (aguas.length === 0) {
    if (map.aguas === undefined) return map
    const { aguas: _fora, ...resto } = map
    return resto
  }
  return { ...map, aguas }
}

/** A água sem os campos opcionais que a mudança deixou `undefined` (o arquivo não guarda chave vazia). */
export function semCamposVazios(agua: Agua): Agua {
  const limpa: Agua = { id: agua.id, tipo: agua.tipo, pontos: agua.pontos, cor: agua.cor }
  // A cor pronta da água não vale na lava (a da lava é achada pela cor, `corProntaDaLavaPelaCor`).
  if (agua.corPronta !== undefined && agua.liquido !== 'lava') limpa.corPronta = agua.corPronta
  if (agua.tipo === 'rio' && agua.largura !== undefined) limpa.largura = agua.largura
  if (agua.barra === true) limpa.barra = true
  if (agua.liquido === 'lava') limpa.liquido = 'lava'
  if (agua.velocidade !== undefined) limpa.velocidade = agua.velocidade
  if (agua.ondas !== undefined) limpa.ondas = agua.ondas
  if (agua.espuma !== undefined) limpa.espuma = agua.espuma
  if (agua.nome !== undefined && agua.nome.trim() !== '') limpa.nome = agua.nome
  if (agua.tipo !== 'rio' && agua.areia !== undefined && agua.areia.length > 0) limpa.areia = agua.areia
  if (agua.tipo !== 'rio' && agua.bancos !== undefined && agua.bancos.length > 0) limpa.bancos = agua.bancos
  if (agua.tipo !== 'rio' && agua.ilhas !== undefined && agua.ilhas.length > 0) limpa.ilhas = agua.ilhas
  if (agua.tipo === 'rio' && agua.cai === true) limpa.cai = true
  if (agua.tipo !== 'rio' && agua.reto === true) limpa.reto = true
  // NÍVEL, MARGEM, PARADA E ANEL (08/12/2026): só o valor fora do padrão, e só no tipo em que vale.
  if (agua.nivel === 'alta') limpa.nivel = 'alta'
  if (agua.tipo === 'rio' && agua.beira === 'pedra') limpa.beira = 'pedra'
  if (agua.tipo === 'lago' && agua.parada === true) limpa.parada = true
  if (agua.tipo === 'rio' && agua.anel === true) limpa.anel = true
  // A SALA QUE INUNDA (6a): a enchente segue a água que o painel muda (a cor, o nome).
  if (agua.tipo === 'lago' && agua.enchente !== undefined) limpa.enchente = agua.enchente
  // A lava não tem mato, mas a escolha espera a água voltar.
  if (agua.mato !== undefined) limpa.mato = agua.mato
  if (agua.daCaverna === true) limpa.daCaverna = true
  if (agua.margemMolhada !== undefined && agua.margemMolhada > 0) limpa.margemMolhada = agua.margemMolhada
  // Só a lava brilha: virou água, o brilho sai.
  if (agua.liquido === 'lava' && agua.brilhoDaLava !== undefined && agua.brilhoDaLava > 0) limpa.brilhoDaLava = agua.brilhoDaLava
  if (agua.liquido === 'lava' && agua.dano !== undefined) limpa.dano = agua.dano
  Object.assign(limpa, vivaDa(agua))
  if (agua.som !== undefined) limpa.som = agua.som
  if (agua.secret === true) limpa.secret = true
  if (agua.piso !== undefined) limpa.piso = agua.piso
  return limpa
}

/** Menor número de pontos de controle que forma cada tipo. */
export function pontosMinimos(tipo: TipoDeAgua): number {
  return tipo === 'rio' ? 2 : 3
}

// ---------- leitura do arquivo ----------

function lerPonto(raw: unknown): RegionPoint | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { x, y } = raw as { x?: unknown; y?: unknown }
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}

function numeroEntre(raw: unknown, min: number, max: number): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined
  return Math.min(max, Math.max(min, raw))
}

/** Um traço do pincel de areia, ou `null` (modo fora da lista, raio torto, sem ponto). */
function lerTracoDeAreia(raw: unknown): TracoDeAreia | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown> // objeto não nulo: cada campo é lido como unknown e conferido abaixo
  if (r.modo !== 'tirar' && r.modo !== 'por') return null
  const raio = numeroEntre(r.raio, RAIO_DA_AREIA.min, RAIO_DA_AREIA.max)
  if (raio === undefined || !Array.isArray(r.pontos)) return null
  const pontos: RegionPoint[] = []
  for (const p of r.pontos.slice(0, PONTOS_DO_TRACO_MAX)) {
    const ponto = lerPonto(p)
    if (ponto !== null) pontos.push(ponto)
  }
  return pontos.length === 0 ? null : { modo: r.modo, raio, pontos }
}

/** Os traços de areia do arquivo, na ordem; torto sai, vazio = ausente. */
function lerAreia(raw: unknown): TracoDeAreia[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const tracos: TracoDeAreia[] = []
  for (const item of raw.slice(0, TRACOS_DE_AREIA_MAX)) {
    const traco = lerTracoDeAreia(item)
    if (traco !== null) tracos.push(traco)
  }
  return tracos.length === 0 ? undefined : tracos
}

/** Uma água do arquivo, ou `null` (tipo fora da lista, cor torta, pontos de menos). O que é opcional e torto sai. */
export function lerAgua(raw: unknown): Agua | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || r.id === '') return null
  if (typeof r.tipo !== 'string' || !TIPOS.includes(r.tipo as TipoDeAgua)) return null
  const tipo = r.tipo as TipoDeAgua
  if (typeof r.cor !== 'string' || !COR_HEX.test(r.cor)) return null
  if (!Array.isArray(r.pontos)) return null
  const pontos: RegionPoint[] = []
  for (const p of r.pontos.slice(0, PONTOS_MAX)) {
    const ponto = lerPonto(p)
    if (ponto !== null) pontos.push(ponto)
  }
  if (pontos.length < pontosMinimos(tipo)) return null
  const agua: Agua = { id: r.id, tipo, pontos, cor: r.cor.toLowerCase() }
  // Só 'lava' vale; outro valor é água. O app antigo (0.5.68) ignora o campo: mostra água na cor da lava.
  if (r.liquido === 'lava') agua.liquido = 'lava'
  if (agua.liquido !== 'lava' && typeof r.corPronta === 'string' && CORES_DA_AGUA.some((c) => c.id === r.corPronta)) agua.corPronta = r.corPronta as CorProntaDaAgua
  const largura = numeroEntre(r.largura, LARGURA_DO_RIO.min, TETO_DA_LARGURA_DO_RIO)
  if (tipo === 'rio' && largura !== undefined) agua.largura = largura
  if (r.barra === true) agua.barra = true
  const velocidade = numeroEntre(r.velocidade, 0, 100)
  if (velocidade !== undefined) agua.velocidade = velocidade
  const ondas = numeroEntre(r.ondas, 0, 100)
  if (ondas !== undefined) agua.ondas = ondas
  const espuma = numeroEntre(r.espuma, 0, 100)
  if (espuma !== undefined) agua.espuma = espuma
  if (typeof r.nome === 'string' && r.nome.trim() !== '') agua.nome = r.nome.slice(0, 80)
  if (tipo !== 'rio') {
    const areia = lerAreia(r.areia)
    if (areia !== undefined) agua.areia = areia
    const bancos = lerBancos(r.bancos)
    if (bancos !== undefined) agua.bancos = bancos
    const ilhas = lerBancos(r.ilhas)
    if (ilhas !== undefined) agua.ilhas = ilhas
    if (r.reto === true) agua.reto = true
  }
  // NÍVEL, MARGEM, PARADA E ANEL (08/12/2026): só o valor conhecido, no tipo em que vale; o resto é o padrão.
  if (r.nivel === 'alta') agua.nivel = 'alta'
  if (tipo === 'rio' && r.beira === 'pedra') agua.beira = 'pedra'
  if (tipo === 'lago' && r.parada === true) agua.parada = true
  if (tipo === 'rio' && r.anel === true) agua.anel = true
  const enchente = tipo === 'lago' ? lerEnchenteDoArquivo(r.enchente) : undefined
  if (enchente !== undefined) agua.enchente = enchente
  const mato = lerMato(r.mato)
  if (mato !== undefined) agua.mato = mato
  if (r.daCaverna === true) agua.daCaverna = true
  if (tipo === 'rio' && r.cai === true) agua.cai = true
  const margemMolhada = numeroEntre(r.margemMolhada, 0, 100)
  if (margemMolhada !== undefined && margemMolhada > 0) agua.margemMolhada = margemMolhada
  const brilhoDaLava = agua.liquido === 'lava' ? numeroEntre(r.brilhoDaLava, 0, 100) : undefined
  if (brilhoDaLava !== undefined && brilhoDaLava > 0) agua.brilhoDaLava = brilhoDaLava
  const dano = agua.liquido === 'lava' ? lerDanoDaLava(r.dano) : undefined
  if (dano !== undefined) agua.dano = dano
  if (r.secret === true) agua.secret = true
  return { ...agua, ...lerViva(r), ...pisoLido(r) }
}

/** A lista do arquivo: água torta sai; vazia (ou ausente) abre sem o campo. O `recorte` nunca vem do arquivo. */
export function aguasDoArquivo(raw: unknown): Pick<MapData, 'aguas'> {
  if (!Array.isArray(raw)) return {}
  const aguas: Agua[] = []
  const vistos = new Set<string>()
  for (const item of raw.slice(0, AGUAS_MAX)) {
    const agua = lerAgua(item)
    if (agua === null || vistos.has(agua.id)) continue
    vistos.add(agua.id)
    aguas.push(agua)
  }
  return aguas.length === 0 ? {} : { aguas }
}
