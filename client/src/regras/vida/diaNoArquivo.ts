import type { Periodo } from '../../types/map'
import { isRecord } from '../../lib/fio/validar'
import { type DiaDaFicha, FAZERES_DO_DIA, type MarcasDoJeito, type FazerDoDia, JEITOS_DA_FICHA, type JeitoDaFicha, type LinhaDoDia, type OndeDoDia, type PontoDaRonda, type PontoDoDia } from '../../types/mapa/diaDaFicha'

/**
 * O JEITO E O DIA LIDOS DO ARQUIVO (R2.1 da rotina de NPC): a leitura tolerante dos campos novos do `Token.vida`.
 * Torto devolve `undefined` e o campo sai sozinho; a vida e o resto do mapa ficam. Quem chama é
 * `lib/doMapFile/vidaDoArquivo.ts`. Puro (muro `regras-puras`).
 */

/** Teto do tamanho de um id lido do disco (sala, objeto, área): ids são curtos. */
export const ID_MAXIMO = 200
/** Teto de pontos de uma ronda lida do disco (o palpite faz até 5; o lápis do R2.4, mais). */
export const PONTOS_DA_RONDA_NO_ARQUIVO = 32
/** Teto do raio do "passeia por perto", em casas. */
const RAIO_MAXIMO_CASAS = 50
const PERIODOS_DO_DIA: readonly Periodo[] = ['dia', 'tarde', 'noite']

function numero(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor)
}

/** Um id do disco: texto não vazio de até `ID_MAXIMO` letras. */
export function idBom(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= ID_MAXIMO
}

function umDe<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

/** O jeito; `undefined` = ausente ou torto. */
export function lerJeito(valor: unknown): JeitoDaFicha | undefined {
  return umDe(JEITOS_DA_FICHA, valor)
}

function lerPonto(valor: unknown): PontoDoDia | null {
  if (!isRecord(valor) || !numero(valor.x) || !numero(valor.y)) return null
  return { x: valor.x, y: valor.y }
}

/** Teto da espera num ponto da ronda lida do disco (s). */
export const ESPERA_DA_RONDA_MAXIMA_S = 600

/**
 * Um ponto da ronda: o ponto e, opcionais, a espera (0 a 600 s) e o olhar (radianos, levado a -π..π). A espera ou o
 * olhar torto sai sozinho; o ponto fica.
 */
function lerPontoDaRonda(valor: unknown): PontoDaRonda | null {
  const ponto = lerPonto(valor)
  if (ponto === null || !isRecord(valor)) return null
  const lido: PontoDaRonda = { ...ponto }
  if (numero(valor.espera) && valor.espera >= 0 && valor.espera <= ESPERA_DA_RONDA_MAXIMA_S) lido.espera = valor.espera
  if (numero(valor.olha)) lido.olha = Math.atan2(Math.sin(valor.olha), Math.cos(valor.olha))
  return lido
}

function lerOnde(valor: unknown): OndeDoDia | null {
  if (!isRecord(valor)) return null
  const ponto = lerPonto(valor)
  switch (valor.t) {
    case 'ponto':
      return ponto === null ? null : { t: 'ponto', ...ponto }
    case 'movel':
      return ponto === null || !idBom(valor.id) ? null : { t: 'movel', id: valor.id, ...ponto }
    case 'sala':
      return idBom(valor.id) ? { t: 'sala', id: valor.id } : null
    case 'perto':
      return ponto === null || !numero(valor.raio) || valor.raio <= 0 || valor.raio > RAIO_MAXIMO_CASAS ? null : { t: 'perto', ...ponto, raio: valor.raio }
    case 'ronda': {
      if (!Array.isArray(valor.pontos) || valor.pontos.length < 2 || valor.pontos.length > PONTOS_DA_RONDA_NO_ARQUIVO) return null
      const pontos = valor.pontos.map(lerPontoDaRonda)
      if (!pontos.every((p): p is PontoDaRonda => p !== null)) return null
      // R2.4: a ronda do lápis; ausente = a do palpite.
      return valor.desenhada === true ? { t: 'ronda', pontos, desenhada: true } : { t: 'ronda', pontos }
    }
    default:
      return null
  }
}

function lerLinha(valor: unknown): LinhaDoDia | null {
  if (!isRecord(valor)) return null
  const faz: FazerDoDia | undefined = umDe(FAZERES_DO_DIA, valor.faz)
  const onde = lerOnde(valor.onde)
  return faz === undefined || onde === null ? null : { faz, onde }
}

/** O dia; `undefined` = ausente ou torto (uma hora torta tira o dia inteiro: meio dia não vale). */
export function lerDia(valor: unknown): DiaDaFicha | undefined {
  if (!isRecord(valor)) return undefined
  const [dia, tarde, noite] = PERIODOS_DO_DIA.map((periodo) => lerLinha(valor[periodo]))
  if (dia === null || dia === undefined || tarde === null || tarde === undefined || noite === null || noite === undefined) return undefined
  const lido: DiaDaFicha = { dia, tarde, noite }
  if (valor.sempreIgual === true) lido.sempreIgual = true
  return lido
}

/** Uma cor `#rrggbb` (a da ficha e a do jeito salvo); `undefined` = ausente ou torta. */
export function lerCor(valor: unknown): string | undefined {
  return typeof valor === 'string' && /^#[0-9a-fA-F]{6}$/.test(valor) ? valor.toLowerCase() : undefined
}

/** As marcas do jeito (R2.4: o jeito salvo de onde veio, a cor e o cone); cada uma torta sai sozinha. */
export function lerMarcasDoJeito(valor: Record<string, unknown>): MarcasDoJeito {
  const marcas: MarcasDoJeito = {}
  if (idBom(valor.meuJeito)) marcas.meuJeito = valor.meuJeito
  const cor = lerCor(valor.cor)
  if (cor !== undefined) marcas.cor = cor
  if (typeof valor.cone === 'boolean') marcas.cone = valor.cone
  return marcas
}
