/** A COR DE UM LUGAR PRONTO: a mesma escolha vira a lona, o toldo, o estofado, a cortina e a telha, cada um no tom do material dele. Pura. */
import { PALETA_DO_TETO } from '../../lib/telhado/paletas'
import { LUGARES_DE_MATERIAL, MATERIAIS, type IdDoMaterial } from '../../texturas/meioTermo/materiais'
import type { Prop, TipoMobilia } from '../../types/map'
import type { CorDoLugar } from '../../types/mapa/lugares'

interface TintasDoLugar {
  readonly nome: string
  readonly pano: IdDoMaterial
  /** Os ids da paleta de cada telhado (`lib/telhado/paletas.ts`). */
  readonly lona: string
  readonly telhas: string
}

/** A segunda cor de toda paleta: o creme das listras. */
export const CREME_DO_LUGAR = '#f1e3c2'

export const TINTAS_DO_LUGAR: Readonly<Record<CorDoLugar, TintasDoLugar>> = {
  vinho: { nome: 'Vermelho e creme', pano: 'vinho', lona: 'vermelho', telhas: 'terracota-escura' },
  azul: { nome: 'Azul e creme', pano: 'azul', lona: 'azul', telhas: 'azul-colonial' },
  verde: { nome: 'Verde e creme', pano: 'musgo', lona: 'verde', telhas: 'verde-musgo' },
  ocre: { nome: 'Mostarda e creme', pano: 'ocre', lona: 'mostarda', telhas: 'barro' },
  roxo: { nome: 'Roxo e creme', pano: 'roxo', lona: 'roxo', telhas: 'ardosia' },
  cinza: { nome: 'Grafite e creme', pano: 'cinza', lona: 'grafite', telhas: 'ardosia' },
}

export const corDoTelhado = (cor: CorDoLugar, modelo: 'lona' | 'telhas'): string | undefined => PALETA_DO_TETO[modelo].find((c) => c.id === TINTAS_DO_LUGAR[cor][modelo])?.hex
export const corDoPano = (cor: CorDoLugar): string => MATERIAIS[TINTAS_DO_LUGAR[cor].pano].hex

/** Os lugares da peça que levam a cor: o pano dela, com o nome que tiver. */
const DE_PANO: ReadonlySet<string> = new Set(['pano', 'toldo', 'tecido', 'telhado'])
/** Onde o mapa guarda a primeira e a segunda cor de um objeto. */
const CAMPOS = ['mobiliaCor', 'mobiliaCorDaLinha'] as const

/** A cor no campo certo da peça: vazio quando ela não tem pano. */
export function tingir(tipo: TipoMobilia, cor: CorDoLugar): Pick<Prop, 'mobiliaCor' | 'mobiliaCorDaLinha'> {
  const lugares = LUGARES_DE_MATERIAL[tipo] ?? []
  const campo = CAMPOS[lugares.findIndex(({ id }) => DE_PANO.has(id))]
  return campo === undefined ? {} : { [campo]: corDoPano(cor) }
}
