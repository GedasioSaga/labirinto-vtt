/**
 * A VISTA DO JOGADOR (`types/mapa/vista.ts`) na leitura do arquivo: os três campos são opcionais e o mapa sem eles
 * abre igual. Campo torto sai só ele (a divisa torta, a abertura sem pontos); o resto fica.
 */
import { PAISAGENS, type AberturaParaBaixo, type AjusteFinoDeFora, type AlturaDoPiso, type DivisaDoAndar, type LadoDeFora, type MapData, type RegionPoint, type RetratoDoPredio } from '../../types/map'
import { COR_DO_FUNDO, ehFundoDaCena, VIDA_MAX, VIDA_MIN } from '../../regras/fundoDaCena'
import { MAX_ANDARES_DO_RETRATO } from '../../regras/vistaDoPredio'
import { FUNDOS_DA_CENA } from '../../types/mapa/vista'
import { lerBancos } from '../agua/aneis'
import { cleanFloorLabel } from '../buildingFloors'
import { ehNumeroFinito, isRecord } from '../fio/validar'

/** A imagem do mestre guardada no mapa: até 8 MB de `data:image/...`. */
export const IMAGEM_DA_VISTA_MAX = 8 * 1024 * 1024
const RETRATOS = new Set(['farol', 'mina', 'observatorio'])
const PAISAGENS_PRONTAS: ReadonlySet<string> = new Set([...PAISAGENS, ...FUNDOS_DA_CENA])
export const ABERTURAS_MAX = 16
const PONTOS_MAX = 64

const ehAltura = (v: unknown): v is AlturaDoPiso => v === 'baixa' || v === 'media' || v === 'alta'

/** Uma imagem pronta (pelo id) ou a do mestre (`data:image/...`, até o teto). */
export function imagemDaVista(v: unknown, prontas: ReadonlySet<string>): string | null {
  if (typeof v !== 'string') return null
  if (prontas.has(v)) return v
  return v.startsWith('data:image/') && v.length <= IMAGEM_DA_VISTA_MAX ? v : null
}

function lerDivisas(v: unknown): DivisaDoAndar[] {
  if (!Array.isArray(v)) return []
  const vistas = new Set<string>()
  const divisas: DivisaDoAndar[] = []
  for (const d of v) {
    if (!isRecord(d) || typeof d.rotulo !== 'string' || !ehNumeroFinito(d.fim) || d.fim <= 0 || d.fim > 1) continue
    const rotulo = cleanFloorLabel(d.rotulo)
    if (rotulo === null || vistas.has(rotulo)) continue
    vistas.add(rotulo)
    divisas.push({ rotulo, fim: d.fim })
  }
  return divisas.slice(0, MAX_ANDARES_DO_RETRATO)
}

export function lerRetrato(v: unknown): RetratoDoPredio | undefined {
  if (!isRecord(v)) return undefined
  const imagem = imagemDaVista(v.imagem, RETRATOS)
  if (imagem === null) return undefined
  const a = v.ajuste
  const ajuste = isRecord(a) && ehNumeroFinito(a.cx) && ehNumeroFinito(a.cy) && ehNumeroFinito(a.k) && a.k > 0.1 && a.k <= 8 ? { cx: a.cx, cy: a.cy, k: a.k } : undefined
  return {
    imagem,
    ...(ajuste === undefined ? {} : { ajuste }),
    divisas: lerDivisas(v.divisas),
    ...(v.nomes === 'semNumero' ? { nomes: 'semNumero' as const } : {}),
    ...(v.desligado === true ? { desligado: true as const } : {}),
    em: ehNumeroFinito(v.em) ? v.em : 0,
  }
}

function lerFino(v: unknown): AjusteFinoDeFora | undefined {
  if (!isRecord(v)) return undefined
  const fino: AjusteFinoDeFora = {}
  const faixa = (x: unknown, min: number, max: number) => (ehNumeroFinito(x) && x >= min && x <= max ? x : undefined)
  const tamanho = faixa(v.tamanho, 40, 200)
  const desfoque = faixa(v.desfoque, 0, 12)
  const escuro = faixa(v.escuro, 0, 90)
  const mexe = faixa(v.mexe, 0, 100)
  if (tamanho !== undefined) fino.tamanho = tamanho
  if (desfoque !== undefined) fino.desfoque = desfoque
  if (escuro !== undefined) fino.escuro = escuro
  if (mexe !== undefined) fino.mexe = mexe
  if (typeof v.beirada === 'boolean') fino.beirada = v.beirada
  return Object.keys(fino).length === 0 ? undefined : fino
}

export function lerLadoDeFora(v: unknown): LadoDeFora | undefined {
  if (!isRecord(v)) return undefined
  const paisagem = imagemDaVista(v.paisagem, PAISAGENS_PRONTAS)
  if (paisagem === null) return undefined
  const fino = lerFino(v.fino)
  const altura = ehAltura(v.altura) || (v.altura === 'rente' && ehFundoDaCena(paisagem)) ? v.altura : 'media'
  const cor = typeof v.cor === 'string' && COR_DO_FUNDO.test(v.cor) ? v.cor : undefined
  const areia = lerBancos(v.areia)
  const hora = v.hora === 'dia' || v.hora === 'tarde' || v.hora === 'noite' ? v.hora : undefined
  const vida = ehNumeroFinito(v.vida) && v.vida >= VIDA_MIN && v.vida <= VIDA_MAX ? v.vida : undefined
  return {
    paisagem,
    altura,
    ...(cor === undefined ? {} : { cor }),
    ...(hora === undefined ? {} : { hora }),
    ...(fino === undefined ? {} : { fino }),
    ...(typeof v.noEscuro === 'boolean' ? { noEscuro: v.noEscuro } : {}),
    ...(vida === undefined ? {} : { vida }),
    ...(v.desligado === true ? { desligado: true as const } : {}),
    ...(areia === undefined ? {} : { areia }),
  }
}

function lerPonto(v: unknown): RegionPoint | null {
  return isRecord(v) && ehNumeroFinito(v.x) && ehNumeroFinito(v.y) ? { x: v.x, y: v.y } : null
}

function lerAbertura(v: unknown): AberturaParaBaixo | null {
  if (!isRecord(v) || typeof v.id !== 'string' || v.id === '' || !Array.isArray(v.pontos)) return null
  const pontos = v.pontos.slice(0, PONTOS_MAX).map(lerPonto).filter((p): p is RegionPoint => p !== null)
  if (pontos.length < 3) return null
  const prumo = lerPonto(v.prumo)
  const fundo = v.fundo === 'nada' || v.fundo === 'brasa' || v.fundo === 'verde' ? v.fundo : 'andar'
  return {
    id: v.id,
    tipo: v.tipo === 'buraco' ? 'buraco' : 'sacada',
    pontos,
    fundo,
    mostrar: v.mostrar === 'aoVivo' ? 'aoVivo' : 'parada',
    deOnde: v.deOnde === 'qualquer' ? 'qualquer' : 'beira',
    altura: ehAltura(v.altura) ? v.altura : 'media',
    ...(typeof v.cenaDeBaixo === 'string' && v.cenaDeBaixo !== '' ? { cenaDeBaixo: v.cenaDeBaixo } : {}),
    ...(prumo === null ? {} : { prumo }),
  }
}

export function lerAberturas(v: unknown): AberturaParaBaixo[] | undefined {
  if (!Array.isArray(v)) return undefined
  const lista = v.map(lerAbertura).filter((a): a is AberturaParaBaixo => a !== null).slice(0, ABERTURAS_MAX)
  return lista.length === 0 ? undefined : lista
}

/** Os três campos da vista, só os que vieram bons (`lib/mapFile.ts`). */
export function vistaDoArquivo(retratoCru: unknown, foraCru: unknown, aberturasCruas: unknown): Pick<MapData, 'retrato' | 'ladoDeFora' | 'aberturas'> {
  const retrato = lerRetrato(retratoCru)
  const ladoDeFora = lerLadoDeFora(foraCru)
  const aberturas = lerAberturas(aberturasCruas)
  return { ...(retrato === undefined ? {} : { retrato }), ...(ladoDeFora === undefined ? {} : { ladoDeFora }), ...(aberturas === undefined ? {} : { aberturas }) }
}
