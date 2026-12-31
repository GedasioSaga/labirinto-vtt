/**
 * A LUZ DA PEÇA (29/12/2026, as cavernas): a cor, o alcance e a força que o mestre escolheu para a tocha, o lampião, o cristal, o facho e toda
 * peça que ilumina. `Prop.luz` guarda só o que ele mudou; ausente = a luz da tabela (`lib/luzDoFogo.ts`), e o mapa antigo abre igual.
 *
 * A peça que já tem lâmpada (`Prop.luminoso`: o cristal, o lampião, a luminária) e a máquina que clareia por um efeito (`Prop.efeitos`: a
 * fornalha, os vidros, a faísca) guardam a força lá, onde a ficha delas já a mostra: aqui ela não se repete. Quem soma a escolha à tabela é
 * `luzDoObjeto`. Pura.
 */
import type { LuzDaPeca, Prop } from '../../types/mapa/objetos'
import { LUZ_DOS_OBJETOS } from '../luzDoFogo'
import { corDaChamaDoMovel, TONS_DA_CHAMA } from './corDaChama'
import { clareiaPeloEfeito } from './efeitosDaPeca'
import { ehLuminoso, FORCA_DAS_LUZES, luminosoEmVigor } from './luminosos'
import type { TipoMobilia } from './tipos'

/** Em casas, além da borda da peça. */
export const ALCANCE_DA_LUZ = { minimo: 0.5, maximo: 20, passo: 0.5 } as const
export const FORCA_DA_LUZ = { minimo: FORCA_DAS_LUZES.minima, maximo: FORCA_DAS_LUZES.maxima } as const
const COR = /^#[0-9a-f]{6}$/i

/** A peça ilumina em alguma versão. */
export const temLuz = (tipo: TipoMobilia | undefined): boolean => tipo !== undefined && LUZ_DOS_OBJETOS[tipo] !== undefined

/** A força da luz desta peça já tem o lugar dela na ficha: a lâmpada ou o efeito. */
export const forcaEmOutroCampo = (tipo: TipoMobilia | undefined): boolean => ehLuminoso(tipo) || clareiaPeloEfeito(tipo)

function lerNumero(valor: unknown, { minimo, maximo }: { readonly minimo: number; readonly maximo: number }): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  return Math.round(Math.min(maximo, Math.max(minimo, valor)) * 100) / 100
}

/** O que vale do campo lido do disco, da rede ou do painel; o torto e o que a peça não tem não se gravam. */
export function lerLuzDaPeca(tipo: TipoMobilia | undefined, valor: unknown): LuzDaPeca | undefined {
  if (!temLuz(tipo) || typeof valor !== 'object' || valor === null) return undefined
  const cor = 'cor' in valor && typeof valor.cor === 'string' && COR.test(valor.cor) ? valor.cor.toLowerCase() : undefined
  const alcance = 'alcance' in valor ? lerNumero(valor.alcance, ALCANCE_DA_LUZ) : undefined
  const forca = 'forca' in valor && !forcaEmOutroCampo(tipo) ? lerNumero(valor.forca, FORCA_DA_LUZ) : undefined
  if (cor === undefined && alcance === undefined && forca === undefined) return undefined
  return { ...(cor === undefined ? {} : { cor }), ...(alcance === undefined ? {} : { alcance }), ...(forca === undefined ? {} : { forca }) }
}

/** O objeto com o campo lido (ou sem ele). Nada a mudar: o mesmo objeto. */
export function comLuzDaPeca(prop: Prop, valor: unknown): Prop {
  const luz = lerLuzDaPeca(prop.mobilia, valor)
  if (luz === undefined) {
    if (!('luz' in prop)) return prop
    const { luz: _luz, ...sem } = prop
    return sem
  }
  const antes = prop.luz
  const igual = antes !== undefined && antes.cor === luz.cor && antes.alcance === luz.alcance && antes.forca === luz.forca && Object.keys(antes).length === Object.keys(luz).length
  return igual ? prop : { ...prop, luz }
}

/** O que a ficha muda: só o que mudou. `null` volta ao da peça. */
export interface MudancaDaLuz {
  readonly cor?: string | null
  readonly alcance?: number | null
  readonly forca?: number | null
}

export interface LuzEmVigor {
  /** `#rrggbb`: a escolhida, ou o tom de fábrica. */
  readonly cor: string
  readonly corEscolhida: boolean
  readonly alcance: number
  readonly forca: number
  /** A força desta peça mora na lâmpada (`Prop.luminoso`). */
  readonly naLampada: boolean
}

/** O que vale agora na peça que ilumina; `null` = ela não ilumina. */
export function luzEmVigor(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'luminoso' | 'luz'>): LuzEmVigor | null {
  const deFabrica = prop.mobilia === undefined ? undefined : LUZ_DOS_OBJETOS[prop.mobilia]
  if (deFabrica === undefined) return null
  // A chama azul, verde ou roxa muda o tom, como em `luzDoObjeto`: a ficha mostra a cor que se vê no mapa.
  const daVersao = TONS_DA_CHAMA[corDaChamaDoMovel(prop)].luz ?? (prop.mobiliaVersao === undefined ? undefined : deFabrica.corDaVersao?.[prop.mobiliaVersao])
  const naLampada = ehLuminoso(prop.mobilia)
  return {
    cor: prop.luz?.cor ?? `#${(daVersao ?? deFabrica.cor).toString(16).padStart(6, '0')}`,
    corEscolhida: prop.luz?.cor !== undefined,
    alcance: prop.luz?.alcance ?? deFabrica.alcanceEmCasas,
    forca: naLampada ? luminosoEmVigor(prop).forca : (prop.luz?.forca ?? deFabrica.forca),
    naLampada,
  }
}
