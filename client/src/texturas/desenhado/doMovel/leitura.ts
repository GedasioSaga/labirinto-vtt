/**
 * A LEITURA do `textura.json` de um móvel do pacote (`../movel.ts`): dado de fora, cada campo é conferido, e o que
 * não serve devolve `null` (o móvel fica no Atual). Saiu de `movel.ts` na Fase 3 da arrumação (11/12/2026), sem
 * mudar nada; `movel.ts` a reexporta.
 */
import {
  PX_POR_CASA,
  type Esticar,
  type FormaDoMovel,
  type ParamsDoMovel,
  type PecasDaCerca,
  type Rampa,
  type Rgb,
  type SombraDoMovel,
  type VarianteDoMovel,
  type Vista,
  type VistaDoMovel,
} from './tipos'

// ---------- leitura do textura.json (dado de fora: confere cada campo) ----------

function campo(o: unknown, k: string): unknown {
  return typeof o === 'object' && o !== null && k in o ? Reflect.get(o, k) : undefined
}

function numero(o: unknown, k: string): number | null {
  const v = campo(o, k)
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

function texto(o: unknown, k: string): string | null {
  const v = campo(o, k)
  return typeof v === 'string' ? v : null
}

function par(o: unknown, k: string): [number, number] | null {
  const v = campo(o, k)
  if (!Array.isArray(v) || v.length !== 2) return null
  const [a, b]: unknown[] = v
  return typeof a === 'number' && typeof b === 'number' && Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null
}

function nos(o: unknown, k: string): [number, number][] | null {
  const v = campo(o, k)
  if (!Array.isArray(v) || v.length < 2) return null
  const lista: [number, number][] = []
  for (let i = 0; i < v.length; i += 1) {
    const p = par(v, String(i))
    if (p === null) return null
    lista.push(p)
  }
  return lista
}

const COR_HEX = /^#[0-9a-f]{6}$/i

export function rgbDoHex(hex: string): Rgb {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function lerEsticar(bruto: unknown): Esticar | null | undefined {
  if (bruto === undefined) return undefined
  const eixo = texto(bruto, 'eixo')
  const pontas = par(bruto, 'pontasCasas')
  const pontasY = campo(bruto, 'pontasCasasY') === null || campo(bruto, 'pontasCasasY') === undefined ? null : par(bruto, 'pontasCasasY')
  if ((eixo !== 'x' && eixo !== 'xy') || pontas === null) return null
  const periodo = numero(bruto, 'periodoCasas')
  const centro = numero(bruto, 'centroCasas')
  const centroY = numero(bruto, 'centroCasasY')
  return {
    eixo,
    pontasCasas: pontas,
    pontasCasasY: pontasY,
    ladoMaior: campo(bruto, 'ladoMaior') === true,
    ...(periodo !== null && periodo > 0 ? { periodoCasas: periodo } : {}),
    ...(centro !== null && centro > 0 ? { centroCasas: centro } : {}),
    ...(centroY !== null && centroY > 0 ? { centroCasasY: centroY } : {}),
  }
}

function lerVista(bruto: unknown): VistaDoMovel | null | undefined {
  if (bruto === undefined) return undefined
  const casas = par(bruto, 'casas')
  const viradas = numero(bruto, 'viradas')
  const esticar = lerEsticar(campo(bruto, 'esticar'))
  if (casas === null || !(casas[0] > 0 && casas[1] > 0) || (viradas !== 1 && viradas !== 2 && viradas !== 4) || esticar === null) return null
  return { casas, viradas, ...(esticar !== undefined ? { esticar } : {}) }
}

function lerVistas(bruto: unknown): Partial<Record<Vista, VistaDoMovel>> | null {
  const frente = lerVista(campo(bruto, 'frente'))
  const lado = lerVista(campo(bruto, 'lado'))
  if (frente === null || lado === null) return null
  return { ...(frente !== undefined ? { frente } : {}), ...(lado !== undefined ? { lado } : {}) }
}

function lerQuando(bruto: unknown): Record<string, string> | null {
  if (typeof bruto !== 'object' || bruto === null) return null
  const quando: Record<string, string> = {}
  for (const [k, v] of Object.entries(bruto)) {
    if (typeof v !== 'string') return null
    quando[k] = v
  }
  return quando
}

function lerVariantes(bruto: unknown): VarianteDoMovel[] | null {
  if (!Array.isArray(bruto) || bruto.length === 0) return null
  const lista: VarianteDoMovel[] = []
  for (const v of bruto) {
    const nome = texto(v, 'nome')
    const quando = lerQuando(campo(v, 'quando'))
    const vistasBrutas = campo(v, 'vistas')
    const vistas = vistasBrutas === undefined ? undefined : lerVistas(vistasBrutas)
    if (nome === null || quando === null || vistas === null) return null
    lista.push({ nome, quando, ...(vistas !== undefined ? { vistas } : {}) })
  }
  return lista
}

function lerFormas(bruto: unknown): FormaDoMovel[] | null {
  if (!Array.isArray(bruto) || bruto.length === 0) return null
  const lista: FormaDoMovel[] = []
  for (const f of bruto) {
    const nome = texto(f, 'nome')
    const vista = texto(f, 'vista')
    const variante = texto(f, 'variante')
    const virada = numero(f, 'virada')
    const casas = par(f, 'casas')
    const valor = texto(f, 'valor')
    const partes = texto(f, 'partes')
    const cor = texto(f, 'cor')
    const larguraPx = numero(f, 'larguraPx')
    const alturaPx = numero(f, 'alturaPx')
    if (nome === null || (vista !== 'frente' && vista !== 'lado') || variante === null || virada === null || casas === null) return null
    if (valor === null || partes === null || larguraPx === null || alturaPx === null || larguraPx < 1 || alturaPx < 1 || larguraPx > 2048 || alturaPx > 2048) return null
    lista.push({ nome, vista, variante, virada, casas, valor, partes, larguraPx, alturaPx, ...(cor !== null ? { cor } : {}) })
  }
  return lista
}

function lerRampa(bruto: unknown): Rampa | null {
  const escuro = nos(bruto, 'escuro')
  const claro = nos(bruto, 'claro')
  const cromaNaSombra = numero(bruto, 'cromaNaSombra')
  const amareloNaLuz = numero(bruto, 'amareloNaLuz')
  const cromaNaLuz = numero(bruto, 'cromaNaLuz')
  const escuroAte = numero(bruto, 'escuroAte')
  const claroDesde = numero(bruto, 'claroDesde')
  if (escuro === null || claro === null || cromaNaSombra === null || amareloNaLuz === null || cromaNaLuz === null || escuroAte === null || claroDesde === null) return null
  return { escuro, claro, cromaNaSombra, amareloNaLuz, cromaNaLuz, escuroAte, claroDesde }
}

function lerSombra(bruto: unknown): SombraDoMovel | null {
  const jeito = texto(bruto, 'jeito')
  const direcao = par(bruto, 'direcao')
  const deslocamento = numero(bruto, 'deslocamentoCasas') ?? 0
  const borrao = numero(bruto, 'borraoCasas') ?? 0
  const alfa = numero(bruto, 'alfa')
  const cor = texto(bruto, 'cor')
  if ((jeito !== 'deslocada' && jeito !== 'nenhuma') || direcao === null || !(Math.hypot(direcao[0], direcao[1]) > 0)) return null
  if (alfa === null || alfa < 0 || alfa > 1 || cor === null || !COR_HEX.test(cor) || deslocamento < 0 || deslocamento > 0.5 || borrao < 0 || borrao > 0.25) return null
  return { jeito, direcao, deslocamentoCasas: deslocamento, borraoCasas: borrao, alfa, cor: rgbDoHex(cor) }
}

function lerPecas(bruto: unknown): PecasDaCerca | null | undefined {
  if (bruto === undefined) return undefined
  const mourao = par(bruto, 'mouraoCasas')
  const raio = numero(bruto, 'raioCasas')
  const coluna = numero(bruto, 'colunaCasas')
  const virada = numero(bruto, 'viradaDaLuz')
  if (mourao === null || raio === null || coluna === null || virada === null || !(raio > 0) || !(virada > 0)) return null
  return { mouraoCasas: mourao, raioCasas: raio, colunaCasas: coluna, viradaDaLuz: virada }
}

/** O `textura.json` de um móvel do pacote, conferido; `null` = não serve (o móvel fica no Atual). */
export function lerParamsDoMovel(bruto: unknown): ParamsDoMovel | null {
  const id = texto(bruto, 'id')
  const idDoApp = texto(bruto, 'idDoApp')
  if (numero(bruto, 'contrato') !== 1 || texto(bruto, 'tipo') !== 'movel' || numero(bruto, 'pxPorCasa') !== PX_POR_CASA) return null
  if (id === null || !id.startsWith('movel-') || idDoApp === null) return null
  const margem = numero(bruto, 'margemCasas')
  const lugaresBrutos = campo(bruto, 'lugares')
  const lugares = Array.isArray(lugaresBrutos) && lugaresBrutos.every((l): l is string => typeof l === 'string') && lugaresBrutos.length <= 3 ? lugaresBrutos : null
  const variantes = lerVariantes(campo(bruto, 'variantes'))
  const vistas = lerVistas(campo(bruto, 'vistas'))
  const formas = lerFormas(campo(bruto, 'formas'))
  const sombra = lerSombra(campo(bruto, 'sombra'))
  const tingir = lerRampa(campo(bruto, 'tingir'))
  const pecas = lerPecas(campo(bruto, 'pecas'))
  const teto = numero(campo(bruto, 'memoria'), 'tetoMemoriaBytes')
  if (margem === null || margem < 0 || margem > 0.5 || lugares === null || variantes === null || vistas === null || vistas.frente === undefined) return null
  if (formas === null || sombra === null || tingir === null || pecas === null || teto === null || teto <= 0) return null
  return { id, idDoApp, margemCasas: margem, lugares, variantes, vistas, formas, sombra, tingir, tetoPorVista: teto, ...(pecas !== undefined ? { pecas } : {}) }
}
