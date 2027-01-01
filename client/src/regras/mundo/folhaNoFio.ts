/**
 * A FOLHA NO FIO: o que é nome e traço vai em JSON; o que é chão, em bytes, só das células conhecidas e pela diferença da célula
 * anterior, que comprime bem. Tudo em gzip e base64. Um mundo inteiro revelado fica por volta de 300 KB.
 *
 * Quem abre confere tudo, com tetos: a página da jogadora não confia no tamanho nem na forma do que chegou.
 */
import { ehNumeroFinito, ehTextoAte, isRecord } from '../../lib/fio/validar'
import type { PontoDoMundo } from '../../types/mapa/mundo'
import { ALT, FINA, GROSSA, LARG } from './base'
import { BIOMAS } from './clima'
import { LISTA_DE_ESTILOS, ligasDe } from './escolhas'
import type { FolhaDaJogadora, LugarNaFolha, MarNaFolha, RegiaoNaFolha, ReinoNaFolha, RioNaFolha, SoltoNaFolha } from './folha'
import { AS_PECAS, ESCALA_MAXIMA, OS_SOLTOS, OS_TIPOS } from './leitura'
import { TEMAS } from './reinos'
import type { Disco } from './tipos'

/** Caracteres da folha inteira no fio, e bytes dela aberta. */
export const FOLHA_NO_FIO_MAX = 1_500_000
const ABERTA_MAX = 6_000_000
const PEDACO_BASE64 = 0x8000
const VERSAO = 1
const CELULAS = GROSSA.w * GROSSA.h
/** As camadas de uma por célula, na ordem em que vão. */
const CAMADAS = ['altura', 'serra', 'T', 'bioma', 'dono'] as const // as const: cada nome é uma chave da folha

const TETO = { texto: 80, traco: 12_000, tracos: 4_000, lugares: 2_000, reinos: 250, brasao: 60_000 }
const COR = /^#[0-9a-f]{6}$/i
const BRASAO = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/

async function passar(bytes: Uint8Array<ArrayBuffer>, por: CompressionStream | DecompressionStream, teto: number): Promise<Uint8Array> {
  const entrada = new ReadableStream<Uint8Array<ArrayBuffer>>({ start: (c) => { c.enqueue(bytes); c.close() } })
  const leitor = entrada.pipeThrough(por).getReader(), partes: Uint8Array[] = []
  let total = 0
  for (let r = await leitor.read(); !r.done; r = await leitor.read()) {
    total += r.value.length
    if (total > teto) { await leitor.cancel(); throw new Error('A folha do mapa do mundo veio grande demais.') }
    partes.push(r.value)
  }
  const tudo = new Uint8Array(total)
  let em = 0
  for (const p of partes) { tudo.set(p, em); em += p.length }
  return tudo
}
function emBase64(bytes: Uint8Array): string {
  let t = ''
  for (let i = 0; i < bytes.length; i += PEDACO_BASE64) t += String.fromCharCode(...bytes.subarray(i, i + PEDACO_BASE64))
  return btoa(t)
}

export async function folhaParaOFio(f: FolhaDaJogadora): Promise<string> {
  const { chao, altura: _a, serra: _s, T: _t, bioma: _b, dono: _d, nota, ...escrito } = f
  const conhecidas = chao.reduce((q, v) => q + v, 0), texto = new TextEncoder().encode(JSON.stringify({ v: VERSAO, ...escrito }))
  const mascara = Math.ceil(CELULAS / 8), saida = new Uint8Array(4 + texto.length + mascara + conhecidas * (CAMADAS.length + 9))
  new DataView(saida.buffer).setUint32(0, texto.length)
  saida.set(texto, 4)
  let em = 4 + texto.length
  for (let k = 0; k < CELULAS; k += 1) if (chao[k]) saida[em + (k >> 3)] |= 1 << (k & 7)
  em += mascara
  for (const c of CAMADAS) { let antes = 0; for (let k = 0; k < CELULAS; k += 1) if (chao[k]) { saida[em] = f[c][k] - antes; antes = f[c][k]; em += 1 } }
  // A nota vai linha a linha da malha fina: vizinha de vizinha, a diferença é quase sempre pequena.
  let antes = 0
  for (let y = 0; y < FINA.h; y += 1) for (let x = 0; x < GROSSA.w; x += 1) if (chao[Math.floor(y / 3) * GROSSA.w + x]) for (let i = 0; i < 3; i += 1) { const v = nota[y * FINA.w + x * 3 + i]; saida[em] = v - antes; antes = v; em += 1 }
  return emBase64(await passar(saida, new CompressionStream('gzip'), ABERTA_MAX))
}

/** Lança erro quando a folha veio torta: quem chama mantém a que já estava na tela. */
export async function folhaDoFio(fio: string): Promise<FolhaDaJogadora> {
  if (fio.length > FOLHA_NO_FIO_MAX) throw new Error('A folha do mapa do mundo veio grande demais.')
  const cru = atob(fio), fechado = new Uint8Array(cru.length)
  for (let i = 0; i < cru.length; i += 1) fechado[i] = cru.charCodeAt(i)
  const bytes = await passar(fechado, new DecompressionStream('gzip'), ABERTA_MAX), tamanho = bytes.length < 4 ? 0 : new DataView(bytes.buffer).getUint32(0), mascara = Math.ceil(CELULAS / 8)
  let em = 4 + tamanho
  if (em + mascara > bytes.length) throw new Error('A folha do mapa do mundo veio cortada.')
  const escrito: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(4, em))), chao = new Uint8Array(CELULAS)
  let conhecidas = 0
  for (let k = 0; k < CELULAS; k += 1) if (bytes[em + (k >> 3)] & (1 << (k & 7))) { chao[k] = 1; conhecidas += 1 }
  em += mascara
  if (bytes.length !== em + conhecidas * (CAMADAS.length + 9)) throw new Error('A folha do mapa do mundo veio cortada.')
  const camada = (): Uint8Array => { const c = new Uint8Array(CELULAS); let antes = 0; for (let k = 0; k < CELULAS; k += 1) if (chao[k]) { antes = (antes + bytes[em]) & 255; c[k] = antes; em += 1 } return c }
  const altura = camada(), serra = camada(), T = camada(), bioma = camada(), dono = camada(), nota = new Int8Array(FINA.w * FINA.h)
  let antes = 0
  for (let y = 0; y < FINA.h; y += 1) for (let x = 0; x < GROSSA.w; x += 1) if (chao[Math.floor(y / 3) * GROSSA.w + x]) for (let i = 0; i < 3; i += 1) { antes = (antes + bytes[em]) & 255; nota[y * FINA.w + x * 3 + i] = antes; em += 1 }
  const lido = lerEscrito(escrito)
  if (!lido || bioma.some((b) => b % 16 >= BIOMAS.length) || dono.some((d) => d > lido.reinos.length)) throw new Error('A folha do mapa do mundo veio torta.')
  return { ...lido, chao, altura, serra, T, bioma, dono, nota }
}

/* ---- a parte escrita ---- */

type Escrito = Omit<FolhaDaJogadora, 'chao' | 'nota' | typeof CAMADAS[number]>
type Lido<T> = (v: unknown) => T | null
const FOLGA_DA_FOLHA = 600
const medida = (v: unknown, teto: number): v is number => ehNumeroFinito(v) && v >= 0 && v <= teto
const naFolha = (x: unknown, y: unknown): boolean => ehNumeroFinito(x) && ehNumeroFinito(y) && Math.abs(x) <= LARG + FOLGA_DA_FOLHA && Math.abs(y) <= ALT + FOLGA_DA_FOLHA
const numeros = (v: unknown, menos: number): v is number[] => Array.isArray(v) && v.length >= menos && v.length <= TETO.traco && v.every(ehNumeroFinito)
const traco = (v: unknown): v is number[] => numeros(v, 4) && v.length % 2 === 0
function lista<T>(v: unknown, teto: number, ler: Lido<T>): T[] | null {
  if (!Array.isArray(v) || v.length > teto) return null
  const l: T[] = []
  for (const q of v) { const lido = ler(q); if (lido === null) return null; l.push(lido) }
  return l
}
const umDe = <T extends string>(nomes: readonly T[], v: unknown): T | undefined => nomes.find((n) => n === v)
const objeto = <T>(ler: (o: Record<string, unknown>) => T | null): Lido<T> => (v) => (isRecord(v) ? ler(v) : null)

const OS_TEMAS = TEMAS.map((t) => t.id), clima = (v: unknown): v is number => medida(v, BIOMAS.length - 1) && Number.isInteger(v)
const reino = objeto<ReinoNaFolha>(({ nome, cor, tema, brasao }) => { const t = umDe(OS_TEMAS, tema); return t && ehTextoAte(nome, 0, TETO.texto) && ehTextoAte(cor, 7, 7) && COR.test(cor) && (brasao === undefined || (ehTextoAte(brasao, 1, TETO.brasao) && BRASAO.test(brasao))) ? { nome, cor, tema: t, ...(brasao === undefined ? {} : { brasao }) } : null })
const lugar = objeto<LugarNaFolha>(({ tipo, x, y, nome, bioma }) => { const t = umDe(OS_TIPOS, tipo); return t && naFolha(x, y) && ehNumeroFinito(x) && ehNumeroFinito(y) && ehTextoAte(nome, 0, TETO.texto) && clima(bioma) ? { tipo: t, x, y, nome, bioma } : null })
const rio = objeto<RioNaFolha>(({ pts, larg, foz, grande, nome }) => (traco(pts) && numeros(larg, 2) && larg.length === pts.length / 2 && ehTextoAte(nome, 0, TETO.texto) ? { pts, larg, foz: foz === true, grande: grande === true, nome } : null))
const serra = objeto<{ pts: number[]; nome: string }>(({ pts, nome }) => (traco(pts) && ehTextoAte(nome, 0, TETO.texto) ? { pts, nome } : null))
const regiao = objeto<RegiaoNaFolha>(({ nome, bioma, area, x, y }) => (ehTextoAte(nome, 0, TETO.texto) && clima(bioma) && medida(area, CELULAS) && naFolha(x, y) && ehNumeroFinito(x) && ehNumeroFinito(y) ? { nome, bioma, area, x, y } : null))
const mar = objeto<MarNaFolha>(({ nome, x, y, folga, oceano }) => (ehTextoAte(nome, 0, TETO.texto) && medida(folga, LARG) && naFolha(x, y) && ehNumeroFinito(x) && ehNumeroFinito(y) ? { nome, x, y, folga, oceano: oceano === true } : null))
const disco = objeto<Disco>(({ x, y, r }) => (naFolha(x, y) && ehNumeroFinito(x) && ehNumeroFinito(y) && medida(r, LARG) ? { x, y, r } : null))
const estrada = objeto<FolhaDaJogadora['estradas'][number]>(({ tipo, pts }) => (traco(pts) ? { tipo: tipo === 'real' ? 'real' : 'trilha', pts } : null))
const canion = objeto<{ pts: number[]; largura: number }>(({ pts, largura }) => (traco(pts) && medida(largura, 200) ? { pts, largura } : null))
const solto = objeto<SoltoNaFolha>(({ qual, x, y, escala }) => { const q = umDe(OS_SOLTOS, qual); return q && naFolha(x, y) && ehNumeroFinito(x) && ehNumeroFinito(y) && medida(escala, ESCALA_MAXIMA) ? { qual: q, x, y, escala } : null })
const ponto = objeto<PontoDoMundo>(({ x, y }) => (naFolha(x, y) && ehNumeroFinito(x) && ehNumeroFinito(y) ? { x, y } : null))

function lerEscrito(v: unknown): Escrito | null {
  if (!isRecord(v) || v.v !== VERSAO) return null
  const { titulo, largura, latitudes, pele, ligas } = v, estilo = umDe(LISTA_DE_ESTILOS, v.estilo)
  if (!estilo || !ehTextoAte(titulo, 0, TETO.texto) || !medida(largura, 1_000_000) || !ehNumeroFinito(pele) || !numeros(latitudes, 2) || !isRecord(ligas) || !isRecord(v.pecas)) return null
  const reinos = lista(v.reinos, TETO.reinos, reino), lugares = lista(v.lugares, TETO.lugares, lugar), rios = lista(v.rios, TETO.tracos, rio), serras = lista(v.serras, TETO.tracos, serra), regioes = lista(v.regioes, TETO.tracos, regiao), mares = lista(v.mares, TETO.lugares, mar)
  const vulcoes = lista(v.vulcoes, TETO.lugares, disco), crateras = lista(v.crateras, TETO.lugares, disco), redemoinho = lista(v.redemoinho, TETO.lugares, disco), furacao = lista(v.furacao, TETO.lugares, disco)
  const estradas = lista(v.estradas, TETO.tracos, estrada), rotas = lista<number[]>(v.rotas, TETO.tracos, (p) => (traco(p) ? p : null))
  if (!reinos || !lugares || !rios || !serras || !regioes || !mares || !vulcoes || !crateras || !redemoinho || !furacao || !estradas || !rotas) return null
  const soltos = v.soltos === undefined ? undefined : lista(v.soltos, TETO.lugares, solto)
  if (soltos === null) return null
  const pecas: FolhaDaJogadora['pecas'] = {}
  for (const id of AS_PECAS) { const p = ponto(v.pecas[id]); if (p) pecas[id] = p }
  const desligadas = Object.fromEntries(Object.entries(ligas).filter((l): l is [string, boolean] => typeof l[1] === 'boolean'))
  return { titulo, tamanho: v.tamanho === 'mundi' ? 'mundi' : 'continente', largura, latitudes: [latitudes[0], latitudes[1]], estilo, ligas: ligasDe(desligadas), pele, reinos, lugares, rios, serras, regioes, mares, vulcoes, crateras, redemoinho, furacao, canion: canion(v.canion), estradas, rotas, ...(soltos && { soltos }), pecas }
}
