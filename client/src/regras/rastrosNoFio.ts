/**
 * RASTROS NO FIO: as marcas como vão à jogadora na tela (`snapshot.rastros`,
 * `patch.rastros`), e a leitura tolerante do lado dela. Pura, igual nos dois
 * lados (`net/rastrosNoHost.ts` monta; `player/conexao/` lê).
 *
 * Cada marca é `[x, y, a, t, i]` ou `[x, y, a, t, i, l]`: posição em px inteiro
 * do mundo, ângulo em 1/64 de volta, o tipo (índice de `TIPOS_NO_FIO`), a idade
 * em segundos inteiros e, só na molhada, o líquido (índice de
 * `ORDEM_DOS_LIQUIDOS`). Nunca vai o `id`, a ficha nem o piso.
 */
import type { MarcaDeRastro, TipoDeMarca } from '../types/mapa/rastros'
import { isRecord } from '../lib/fio/validar'
import { ORDEM_DOS_LIQUIDOS } from './pocas'
import { DURACAO_MAXIMA_MIN, DURACAO_MINIMA_MIN, limitarDuracao, TETO_DE_MARCAS } from './rastros'

export const TIPOS_NO_FIO: readonly TipoDeMarca[] = ['pegada', 'sangue', 'arrasto', 'molhada']
export const PASSOS_DO_ANGULO_DO_RASTRO = 64
/** O teto do fio é o teto da cena: nada além disso é legítimo. */
export const RASTROS_NO_FIO_MAX = TETO_DE_MARCAS

export type MarcaNoFio = [x: number, y: number, a: number, t: number, i: number, l?: number]

export interface RastrosNoFio {
  /** A duração da cena em minutos: a página desbota sozinha. */
  d: number
  m: MarcaNoFio[]
}

/** O que a página da jogadora guarda (`PlayerState.rastros`): o fio e quando chegou, no relógio dela. */
export interface RastrosRecebidos {
  fio: RastrosNoFio
  recebidoEm: number
}

/** O que o desenho (`pixi/rastrosDoMapa.ts`) precisa de uma marca, nos dois lados. */
export type MarcaParaDesenho = Pick<MarcaDeRastro, 'x' | 'y' | 'ang' | 'tipo' | 'nasceu' | 'liquido'>

const VOLTA = Math.PI * 2
/** A idade vai ao fio em segundos inteiros. */
const MS_POR_SEGUNDO = 1000

function anguloNoFio(ang: number): number {
  const passo = Math.round((ang / VOLTA) * PASSOS_DO_ANGULO_DO_RASTRO)
  return ((passo % PASSOS_DO_ANGULO_DO_RASTRO) + PASSOS_DO_ANGULO_DO_RASTRO) % PASSOS_DO_ANGULO_DO_RASTRO
}

/** As marcas (já recortadas) como vão ao fio, com a idade contada de `agora`. */
export function rastrosParaOFio(marcas: readonly MarcaDeRastro[], agora: number, duracaoMin: number): RastrosNoFio {
  return {
    d: limitarDuracao(duracaoMin),
    m: marcas.slice(-RASTROS_NO_FIO_MAX).map((marca) => {
      const x = Math.round(marca.x)
      const y = Math.round(marca.y)
      const a = anguloNoFio(marca.ang)
      const t = TIPOS_NO_FIO.indexOf(marca.tipo)
      const i = Math.max(0, Math.floor((agora - marca.nasceu) / MS_POR_SEGUNDO))
      const liquido = marca.liquido === undefined ? -1 : ORDEM_DOS_LIQUIDOS.indexOf(marca.liquido)
      const noFio: MarcaNoFio = liquido < 0 ? [x, y, a, t, i] : [x, y, a, t, i, liquido]
      return noFio
    }),
  }
}

function inteiroEntre(valor: unknown, min: number, max: number): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : null
}

function marcaLida(valor: unknown): MarcaNoFio | null {
  if (!Array.isArray(valor) || valor.length < 5 || valor.length > 6) return null
  const [x, y, a, t, i, l] = valor
  if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) return null
  const angulo = inteiroEntre(a, 0, PASSOS_DO_ANGULO_DO_RASTRO - 1)
  const tipo = inteiroEntre(t, 0, TIPOS_NO_FIO.length - 1)
  const idade = inteiroEntre(i, 0, Number.MAX_SAFE_INTEGER)
  if (angulo === null || tipo === null || idade === null) return null
  const base: MarcaNoFio = [x, y, angulo, tipo, idade]
  if (l === undefined) return base
  const liquido = inteiroEntre(l, 0, ORDEM_DOS_LIQUIDOS.length - 1)
  return liquido === null ? base : [x, y, angulo, tipo, idade, liquido]
}

/**
 * A leitura da jogadora: torto inteiro = `null` (o chamador fica com o de antes,
 * `leitorTolerante`); a marca torta sai sozinha; além do teto, nada entra.
 */
export function lerRastrosNoFio(valor: unknown): RastrosNoFio | null {
  if (!isRecord(valor)) return null
  const { d, m } = valor
  const duracao = inteiroEntre(d, DURACAO_MINIMA_MIN, DURACAO_MAXIMA_MIN)
  if (duracao === null || !Array.isArray(m) || m.length > RASTROS_NO_FIO_MAX) return null
  const marcas: MarcaNoFio[] = []
  for (const item of m) {
    const marca = marcaLida(item)
    if (marca !== null) marcas.push(marca)
  }
  return { d: duracao, m: marcas }
}

/** As marcas do fio para o desenho, com o nascimento no relógio da página (`recebidoEm` menos a idade). */
export function marcasDoFio(fio: RastrosNoFio, recebidoEm: number): MarcaParaDesenho[] {
  return fio.m.map(([x, y, a, t, i, l]) => {
    const liquido = l === undefined ? undefined : ORDEM_DOS_LIQUIDOS[l]
    return {
      x,
      y,
      ang: (a / PASSOS_DO_ANGULO_DO_RASTRO) * VOLTA,
      tipo: TIPOS_NO_FIO[t] ?? 'pegada',
      nasceu: recebidoEm - i * MS_POR_SEGUNDO,
      ...(liquido === undefined ? {} : { liquido }),
    }
  })
}
