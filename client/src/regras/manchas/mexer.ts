/**
 * MEXER NUMA MANCHA PINTADA SÓ (01/01/2027): trocar, clarear, levar, copiar e apagar. Só ela muda: o que está por baixo aparece, e o que está por
 * cima continua por cima. Levada, ela passa por cima de um apagado antigo do lugar novo, senão sumiria lá. Puro.
 */
import { comAmbientePintado } from '../../lib/ambiente'
import { comNeblinaPintada, PINCELADAS_MAX } from '../../lib/neblina'
import { mapaDoPiso } from '../../lib/pisos'
import { caixaDoCaminho, caixasSeTocam, comTexturas, FORCA_MAX, FORCA_MIN, limitar, PONTOS_DA_AREA_MAX, type Caixa } from '../../lib/texturas'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { EfeitoDoAmbiente, PinceladaDeAmbiente, PinceladaDeNeblina } from '../../types/mapa/ambiente'
import type { GasDaCena, GasPintado } from '../../types/mapa/gas'
import { bytesDe, casasDoPiso, gradeQueCabe, gravarBits, lerBits, porBit, temBit, TETO_DE_GASES, type Casa } from '../gas'
import { casasLigadas, contornoDoBalde, gestoDe, pinceladasDaMancha, type Mancha, type ManchaDeGas, type ManchaPintada } from './achar'
import { apagarTerreno, copiarTerreno, levarTerreno, mudarTerreno, type MudaNoTerreno } from './terreno'

export type EfeitoDaMancha = 'neblina' | EfeitoDoAmbiente
export interface MudaNaMancha extends MudaNoTerreno {
  readonly textura?: string
  /** De `FORCA_MIN` a `FORCA_MAX`. */
  readonly forca?: number
  /** `null` = a cor de sempre. Só na neblina, na fumaça e no gás. */
  readonly cor?: string | null
  readonly efeito?: EfeitoDaMancha
}

export interface ManchaMexida {
  readonly map: MapData
  /** A mancha que fica escolhida. `null` = saiu do mapa. */
  readonly mancha: Mancha | null
  readonly aviso: string | null
}

const AREA_GRANDE = 'O contorno desta área tem pontos demais para andar. Apague e pinte no lugar novo.'
const MAPA_CHEIO = 'O mapa já tem o máximo de pinceladas de clima. Apague algumas para copiar.'
const JA_HA_GAS = 'Ali já há outro gás. Solte num lugar livre.'
const SEM_VAGA_DO_GAS = 'Não há lugar livre ao lado para a cópia deste gás.'
const GASES_DEMAIS = `O mapa já tem ${TETO_DE_GASES} gases, um de cada cor e força. Escolha uma cor e uma força que já estão em uso.`
const GAS_DE_OUTRO_JEITO = 'Já há um gás dessa cor e dessa força que os jogadores veem de outro jeito. Escolha outra cor ou outra força.'

const mesmo = (map: MapData, mancha: Mancha | null, aviso: string | null = null): ManchaMexida => ({ map, mancha, aviso })

/* ------------------------------------------------------------ textura, neblina e clima */

const comEla = <T extends { readonly id: string }>(lista: readonly T[], { ids }: ManchaPintada, muda: (t: T) => T): T[] => {
  const dela = new Set(ids)
  return lista.map((t) => (dela.has(t.id) ? muda(t) : t))
}

const semCor = <T extends { cor?: string }>(t: T): T => {
  const copia = { ...t }
  delete copia.cor
  return copia
}
const comCor = <T extends { cor?: string }>(t: T, cor: string | null | undefined): T => (cor === undefined || (cor ?? undefined) === t.cor ? t : cor === null ? semCor(t) : { ...t, cor })
const comForca = <T extends { forca: number }>(t: T, forca: number | undefined): T => {
  const nova = forca === undefined ? t.forca : Math.round(limitar(forca, FORCA_MIN, FORCA_MAX) * 100) / 100
  return nova === t.forca ? t : { ...t, forca: nova }
}

/** O efeito de antes é outro: a pincelada passa para a lista do novo, com o mesmo lugar, a mesma força e o mesmo número. */
function comOutroEfeito(map: MapData, piso: number, m: ManchaPintada, efeito: EfeitoDaMancha): ManchaMexida {
  const dela = pinceladasDaMancha(map, piso, m).filter((t): t is PinceladaDeNeblina | PinceladaDeAmbiente => 'pontos' in t && !('textura' in t))
  const ids = new Set(dela.map((t) => t.id))
  const semEla = comAmbientePintado(comNeblinaPintada(map, (map.neblinaPintada ?? []).filter((t) => !ids.has(t.id))), (map.ambientePintado ?? []).filter((t) => !ids.has(t.id)))
  const limpas = dela.map(({ id, forca, raio, pontos, piso: andar, cor }) => ({ id, tipo: 'pincel' as const, forca, raio, pontos, ...(andar === undefined ? {} : { piso: andar }), ...(cor === undefined || (efeito !== 'neblina' && efeito !== 'fumaca') ? {} : { cor }) }))
  if (efeito === 'neblina') return mesmo(comNeblinaPintada(semEla, [...(semEla.neblinaPintada ?? []), ...limpas]), { onde: 'neblinaPintada', ids: m.ids })
  return mesmo(comAmbientePintado(semEla, [...(semEla.ambientePintado ?? []), ...limpas.map((t) => ({ ...t, efeito }))]), { onde: 'ambientePintado', ids: m.ids })
}

export const efeitoDaMancha = (map: MapData, m: ManchaPintada): EfeitoDaMancha | null =>
  m.onde === 'texturas' ? null : m.onde === 'neblinaPintada' ? 'neblina' : (map.ambientePintado?.find((t) => t.id === m.ids[0])?.efeito ?? null)

/** O mapa com a lista da mancha trocada; a mesma lista devolve o mesmo mapa. */
function comALista(map: MapData, m: ManchaPintada, muda: { texturas: (t: PinceladaDeTextura) => PinceladaDeTextura; clima: <T extends PinceladaDeNeblina>(t: T) => T }): MapData {
  const igual = <T>(antes: readonly T[] | undefined, agora: readonly T[]): boolean => antes !== undefined && agora.every((t, i) => t === antes[i])
  if (m.onde === 'texturas') {
    const lista = comEla(map.texturas ?? [], m, muda.texturas)
    return igual(map.texturas, lista) ? map : comTexturas(map, lista)
  }
  if (m.onde === 'neblinaPintada') {
    const lista = comEla(map.neblinaPintada ?? [], m, muda.clima)
    return igual(map.neblinaPintada, lista) ? map : comNeblinaPintada(map, lista)
  }
  const lista = comEla(map.ambientePintado ?? [], m, muda.clima)
  return igual(map.ambientePintado, lista) ? map : comAmbientePintado(map, lista)
}

function mudarPintada(map: MapData, piso: number, m: ManchaPintada, { textura, forca, cor, efeito }: MudaNaMancha): ManchaMexida {
  if (efeito !== undefined && m.onde !== 'texturas' && efeito !== efeitoDaMancha(map, m)) return comOutroEfeito(map, piso, m, efeito)
  return mesmo(
    comALista(map, m, {
      texturas: (t) => (t.tipo !== 'pincel' && t.tipo !== 'balde' ? t : comForca(textura === undefined || textura === t.textura ? t : { ...t, textura }, forca)),
      clima: (t) => comCor(comForca(t, forca), cor),
    }),
    m,
  )
}

/** A caixa do que um passo cobre; `null` = a forma dele sumiu. */
function caixaDoPasso(doPiso: MapData, t: PinceladaDeTextura | PinceladaDeNeblina): Caixa | null {
  if ('pontos' in t) return caixaDoCaminho(t.pontos, t.raio)
  const pontos = t.tipo === 'sala' ? doPiso.regions.find((r) => r.id === t.regiao)?.points : contornoDoBalde(doPiso, t)
  return pontos === undefined || pontos === null ? null : caixaDoCaminho(pontos, 0)
}

/** A mancha logo depois do último apagado do lugar novo; sem nenhum, na vez em que já estava. */
function porCimaDoApagado<T extends PinceladaDeTextura | PinceladaDeNeblina>(doPiso: MapData, lista: readonly T[], piso: number, { ids }: ManchaPintada): readonly T[] {
  const dela = new Set(ids)
  const ela = lista.filter((t) => dela.has(t.id))
  const onde = ela.flatMap((t) => caixaDoPasso(doPiso, t) ?? [])
  const ultimo = lista.reduce((achado, t, i) => {
    if (pisoDe(t) !== piso || t.tipo === 'pincel' || t.tipo === 'balde') return achado
    const caixa = caixaDoPasso(doPiso, t)
    return caixa !== null && onde.some((c) => caixasSeTocam(c, caixa)) ? i : achado
  }, -1)
  if (ultimo < lista.findIndex((t) => dela.has(t.id))) return lista
  const depois = (t: T, i: number): boolean => !dela.has(t.id) && i > ultimo
  return [...lista.filter((t, i) => !dela.has(t.id) && !depois(t, i)), ...ela, ...lista.filter(depois)]
}

const andou = (dx: number, dy: number) => ({ x, y }: RegionPoint): RegionPoint => ({ x: x + dx, y: y + dy })

/** O passo neste outro lugar. O balde de uma sala ou de um desenho vira a área que ele enchia. `null` = a forma sumiu, ou não cabe. */
function texturaLevada(doPiso: MapData, t: PinceladaDeTextura, dx: number, dy: number): PinceladaDeTextura | null {
  if ('pontos' in t) return { ...t, pontos: t.pontos.map(andou(dx, dy)) }
  if (t.tipo !== 'balde') return t
  const pontos = contornoDoBalde(doPiso, t)
  return pontos === null || pontos.length > PONTOS_DA_AREA_MAX ? null : { ...t, alvo: { tipo: 'area', pontos: pontos.map(andou(dx, dy)) } }
}

function levarPintada(map: MapData, piso: number, m: ManchaPintada, dx: number, dy: number): ManchaMexida {
  const doPiso = mapaDoPiso(map, piso)
  if (m.onde === 'texturas' && pinceladasDaMancha(map, piso, m).some((t) => 'textura' in t && texturaLevada(doPiso, t, dx, dy) === null)) return mesmo(map, m, AREA_GRANDE)
  const levado = comALista(map, m, { texturas: (t) => texturaLevada(doPiso, t, dx, dy) ?? t, clima: (t) => ({ ...t, pontos: t.pontos.map(andou(dx, dy)) }) })
  const novo = mapaDoPiso(levado, piso)
  if (m.onde === 'texturas') return mesmo(comTexturas(levado, porCimaDoApagado(novo, levado.texturas ?? [], piso, m)), m)
  if (m.onde === 'neblinaPintada') return mesmo(comNeblinaPintada(levado, porCimaDoApagado(novo, levado.neblinaPintada ?? [], piso, m)), m)
  return mesmo(comAmbientePintado(levado, porCimaDoApagado(novo, levado.ambientePintado ?? [], piso, m)), m)
}

function copiarPintada(map: MapData, piso: number, m: ManchaPintada, novoId: () => string): ManchaMexida {
  const doPiso = mapaDoPiso(map, piso)
  const gesto = novoId()
  // Com sufixo sorteado: número em fila contaria quantas partes há.
  const numero = new Map(m.ids.map((id) => [id, m.ids.length === 1 ? gesto : `${gesto}~${novoId()}`]))
  const copias = <T extends { readonly id: string }>(lista: readonly T[] | undefined, leva: (t: T) => T | null): T[] =>
    (lista ?? []).flatMap((t) => {
      const id = numero.get(t.id)
      const copia = id === undefined ? null : leva(t)
      return id === undefined || copia === null ? [] : [{ ...copia, id }]
    })
  const passo = map.grid
  const clima = <T extends PinceladaDeNeblina>(t: T): T => ({ ...t, pontos: t.pontos.map(andou(passo, passo)) })
  const ela = { onde: m.onde, ids: [...numero.values()] }
  if (m.onde === 'texturas') {
    const novas = copias(map.texturas, (t) => texturaLevada(doPiso, t, passo, passo))
    return novas.length < numero.size ? mesmo(map, m, AREA_GRANDE) : mesmo(comTexturas(map, [...(map.texturas ?? []), ...novas]), ela)
  }
  if ((map[m.onde] ?? []).length + numero.size > PINCELADAS_MAX) return mesmo(map, m, MAPA_CHEIO)
  if (m.onde === 'neblinaPintada') return mesmo(comNeblinaPintada(map, [...(map.neblinaPintada ?? []), ...copias(map.neblinaPintada, clima)]), ela)
  return mesmo(comAmbientePintado(map, [...(map.ambientePintado ?? []), ...copias(map.ambientePintado, clima)]), ela)
}

function semAPintada(map: MapData, m: ManchaPintada): MapData {
  const dela = new Set(m.ids.map(gestoDe))
  const fica = (t: { readonly id: string; readonly tipo: string }): boolean => !(t.tipo === 'pincel' || t.tipo === 'balde') || !dela.has(gestoDe(t.id))
  if (m.onde === 'texturas') return comTexturas(map, (map.texturas ?? []).filter(fica))
  if (m.onde === 'neblinaPintada') return comNeblinaPintada(map, (map.neblinaPintada ?? []).filter(fica))
  return comAmbientePintado(map, (map.ambientePintado ?? []).filter(fica))
}

/* ------------------------------------------------------------ gás */

const comGas = (map: MapData, gas: GasDaCena): MapData => {
  if (gas.gases.length > 0) return { ...map, gas }
  const { gas: _gas, ...resto } = map
  return resto
}

/** O gás `id` do andar sem umas casas e com outras; o que ficou sem casa nenhuma sai da cena. */
function comCasas(gas: GasDaCena, id: string, piso: number, tira: readonly Casa[], poe: readonly Casa[]): GasDaCena {
  const total = gas.colunas * gas.linhas
  const gases = gas.gases.flatMap((g): GasPintado[] => {
    if (g.id !== id) return [g]
    const doPiso = casasDoPiso(g, piso)
    const bits = doPiso === undefined ? new Uint8Array(bytesDe(total)) : Uint8Array.from(lerBits(doPiso.bits, total))
    for (const [c, l] of tira) porBit(bits, l * gas.colunas + c, false)
    for (const [c, l] of poe) porBit(bits, l * gas.colunas + c, true)
    const casas = [...g.casas.filter((c) => c !== doPiso), ...(bits.every((b) => b === 0) ? [] : [{ ...(piso === 0 ? {} : { piso }), bits: gravarBits(bits) }])]
    return casas.length === 0 ? [] : [{ ...g, casas }]
  })
  return { ...gas, gases }
}

/** Há gás nesta casa? `menos` diz quais não contam. A nuvem do frasco some sozinha. */
function haGasEm(gas: GasDaCena, piso: number, conta: (g: GasPintado) => boolean): (c: Casa) => boolean {
  const grades = gas.gases.filter((g) => g.nuvem === undefined && conta(g)).flatMap((g) => {
    const doPiso = casasDoPiso(g, piso)
    return doPiso === undefined ? [] : [lerBits(doPiso.bits, gas.colunas * gas.linhas)]
  })
  return ([c, l]) => c >= 0 && l >= 0 && c < gas.colunas && l < gas.linhas && grades.some((bits) => temBit(bits, l * gas.colunas + c))
}

const limitesDas = (casas: readonly Casa[]): { c0: number; l0: number; c1: number; l1: number } =>
  casas.reduce((k, [c, l]) => ({ c0: Math.min(k.c0, c), l0: Math.min(k.l0, l), c1: Math.max(k.c1, c), l1: Math.max(k.l1, l) }), { c0: Infinity, l0: Infinity, c1: 0, l1: 0 })

const medidaDoMapa = (map: MapData, gas: GasDaCena) => ({ casa: gas.casa, largura: map.width * map.grid, altura: map.height * map.grid })

interface CenaDoGas {
  readonly gas: GasDaCena
  readonly casas: readonly Casa[]
}
/** O gás na grade do mapa de hoje, e as casas da mancha. */
function cenaDoGas(map: MapData, piso: number, m: ManchaDeGas): CenaDoGas | null {
  if (map.gas === undefined) return null
  const gas = gradeQueCabe(map.gas, [], medidaDoMapa(map, map.gas))
  const casas = casasLigadas(gas, m.gas, piso, m.semente)
  return casas === null ? null : { gas, casas }
}

/** O gás com outra cor ou outra força. A inteira não fica escrita: é o gás de antes. */
function comACara({ forca: _forca, ...g }: GasPintado, cor: string, forca: number | undefined): GasPintado {
  return { ...g, cor, ...(forca === undefined ? {} : { forca }) }
}

/** Outra cor ou outra força só nesta mancha: ela passa para o gás que já é assim, ou vira um. */
function mudarGas(map: MapData, piso: number, m: ManchaDeGas, { gas, casas }: CenaDoGas, muda: { readonly cor: string | undefined; readonly forca: number | undefined }, novoId: () => string): ManchaMexida {
  const ele = gas.gases.find((g) => g.id === m.gas)
  if (ele === undefined) return mesmo(map, m)
  const cor = muda.cor ?? ele.cor
  const pedida = comForca({ forca: ele.forca ?? FORCA_MAX }, muda.forca).forca
  const forca = pedida === FORCA_MAX ? undefined : pedida
  if (ele.cor === cor && ele.forca === forca) return mesmo(map, m)
  const outro = gas.gases.find((g) => g.id !== ele.id && g.cor === cor && g.forca === forca && g.nuvem === undefined)
  if (outro !== undefined) {
    // Entrar num gás que elas veem de outro jeito mostraria, ou esconderia, a mancha sem o mestre pedir.
    if ((outro.secret === true) !== (ele.secret === true) || (outro.desligado === true) !== (ele.desligado === true)) return mesmo(map, m, GAS_DE_OUTRO_JEITO)
    return mesmo(comGas(map, comCasas(comCasas(gas, outro.id, piso, [], casas), ele.id, piso, casas, [])), { ...m, gas: outro.id })
  }
  const sobra = comCasas(gas, ele.id, piso, casas, []).gases.some((g) => g.id === ele.id)
  if (!sobra) return mesmo(comGas(map, { ...gas, gases: gas.gases.map((g) => (g.id === ele.id ? comACara(g, cor, forca) : g)) }), m)
  if (gas.gases.length >= TETO_DE_GASES) return mesmo(map, m, GASES_DEMAIS)
  const novo: GasPintado = { ...comACara(ele, cor, forca), id: novoId(), casas: [] }
  const comONovo = { ...gas, gases: [...gas.gases, novo] }
  return mesmo(comGas(map, comCasas(comCasas(comONovo, novo.id, piso, [], casas), ele.id, piso, casas, [])), { ...m, gas: novo.id })
}

function levarGas(map: MapData, piso: number, m: ManchaDeGas, { gas, casas }: CenaDoGas, dx: number, dy: number): ManchaMexida {
  const { c0, l0, c1, l1 } = limitesDas(casas)
  const dc = limitar(Math.round(dx / gas.casa), -c0, Math.max(-c0, gas.colunas - 1 - c1))
  const dl = limitar(Math.round(dy / gas.casa), -l0, Math.max(-l0, gas.linhas - 1 - l1))
  if (dc === 0 && dl === 0) return mesmo(map, m)
  const levadas = casas.map(([c, l]): Casa => [c + dc, l + dl])
  if (levadas.some(haGasEm(gas, piso, (g) => g.id !== m.gas))) return mesmo(map, m, JA_HA_GAS)
  return mesmo(comGas(map, comCasas(gas, m.gas, piso, casas, levadas)), { ...m, semente: [m.semente[0] + dc, m.semente[1] + dl] })
}

function copiarGas(map: MapData, piso: number, m: ManchaDeGas, { gas, casas }: CenaDoGas): ManchaMexida {
  const { c0, l0, c1, l1 } = limitesDas(casas)
  const [largo, alto] = [c1 - c0 + 2, l1 - l0 + 2]
  const ocupada = haGasEm(gas, piso, () => true)
  const lugar = ([[largo, 0], [0, alto], [-largo, 0], [0, -alto]] as const).find(([dc, dl]) => {
    if (c0 + dc < 0 || l0 + dl < 0 || c1 + dc >= gas.colunas || l1 + dl >= gas.linhas) return false
    return !casas.some(([c, l]) => ocupada([c + dc, l + dl]))
  })
  if (lugar === undefined) return mesmo(map, m, SEM_VAGA_DO_GAS)
  const [dc, dl] = lugar
  return mesmo(comGas(map, comCasas(gas, m.gas, piso, [], casas.map(([c, l]): Casa => [c + dc, l + dl]))), { ...m, semente: [m.semente[0] + dc, m.semente[1] + dl] })
}

/* ------------------------------------------------------------ o que a barrinha faz */

export function mudarMancha(map: MapData, piso: number, m: Mancha, muda: MudaNaMancha, corDeSempre: string, novoId: () => string): ManchaMexida {
  if ('ids' in m) return mudarPintada(map, piso, m, muda)
  if (m.onde !== 'gas') return mesmo(mudarTerreno(map, piso, m, muda), m)
  const cena = cenaDoGas(map, piso, m)
  return cena === null ? mesmo(map, m) : mudarGas(map, piso, m, cena, { cor: muda.cor === null ? corDeSempre : muda.cor, forca: muda.forca }, novoId)
}

export function levarMancha(map: MapData, piso: number, m: Mancha, dx: number, dy: number): ManchaMexida {
  if ('ids' in m) return levarPintada(map, piso, m, dx, dy)
  if (m.onde !== 'gas') return levarTerreno(map, piso, m, dx, dy)
  const cena = cenaDoGas(map, piso, m)
  return cena === null ? mesmo(map, null) : levarGas(map, piso, m, cena, dx, dy)
}

export function copiarMancha(map: MapData, piso: number, m: Mancha, novoId: () => string): ManchaMexida {
  if ('ids' in m) return copiarPintada(map, piso, m, novoId)
  if (m.onde !== 'gas') return copiarTerreno(map, piso, m, novoId)
  const cena = cenaDoGas(map, piso, m)
  return cena === null ? mesmo(map, null) : copiarGas(map, piso, m, cena)
}

export function apagarMancha(map: MapData, piso: number, m: Mancha): ManchaMexida {
  if ('ids' in m) return mesmo(semAPintada(map, m), null)
  if (m.onde !== 'gas') return mesmo(apagarTerreno(map, piso, m), null)
  const cena = cenaDoGas(map, piso, m)
  return mesmo(cena === null ? map : comGas(map, comCasas(cena.gas, m.gas, piso, cena.casas, [])), null)
}
