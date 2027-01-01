import { create } from 'zustand'
import type { FormaDoTraco } from '../regras/formaDoTraco/formaDoTraco'
import type { DrawingTool } from '../types/tools'
import { useMapStore } from './mapStore'
import { formaFechada, useTracadoDaParede } from './tracadoDaParede'

/**
 * COM QUE FORMA CADA FERRAMENTA FAZ A PRÓXIMA ÁREA (31/12/2026): a última escolhida em cada uma, enquanto o programa está aberto. Preferência da
 * ferramenta, fora do mapa e do desfazer, no molde de `tracadoDaParede`. O seletor é `components/formaDoTraco/FazerCom`; o gesto,
 * `pixi/canvas/ponteiro/porForma.ts`.
 */

/** A linha é das ferramentas de pincel: uma pincelada reta de um ponto ao outro. */
export type FormaDaFerramenta = FormaDoTraco | 'linha'

export type FerramentaComForma = 'sala' | 'regiao' | 'chao' | 'texturas' | 'zonaOculta' | 'revelar' | 'carimbos' | 'abismo' | 'barranco' | 'clima' | 'gas'

/** As formas de cada ferramenta, na ordem do seletor. A primeira é a que ela sempre teve. */
export const FORMAS_DA: Readonly<Record<FerramentaComForma, readonly FormaDaFerramenta[]>> = {
  sala: ['poligono', 'retangulo', 'circulo', 'mao', 'pincel'],
  regiao: ['poligono', 'retangulo', 'circulo', 'mao', 'pincel'],
  chao: ['poligono', 'mao', 'pincel'],
  texturas: ['pincel', 'retangulo', 'circulo', 'poligono', 'mao', 'linha'],
  zonaOculta: ['retangulo', 'circulo', 'poligono', 'mao', 'pincel'],
  revelar: ['pincel', 'retangulo', 'circulo', 'poligono', 'mao', 'linha'],
  carimbos: ['pincel', 'retangulo', 'circulo', 'poligono', 'mao'],
  abismo: ['mao', 'pincel', 'retangulo', 'circulo', 'poligono'],
  barranco: ['pincel', 'retangulo', 'circulo', 'poligono', 'mao', 'linha'],
  clima: ['pincel', 'retangulo', 'circulo', 'poligono', 'mao', 'linha'],
  gas: ['pincel', 'retangulo', 'circulo', 'poligono', 'mao', 'linha'],
}

/** As que já tinham gesto próprio antes do seletor: seguem por ele, e gravam o mesmo de sempre. */
const DE_ANTES: Readonly<Record<FerramentaComForma, readonly FormaDaFerramenta[]>> = {
  sala: ['poligono'],
  regiao: ['poligono'],
  chao: ['poligono'],
  texturas: ['pincel'],
  zonaOculta: ['retangulo'],
  revelar: ['pincel'],
  carimbos: ['pincel'],
  abismo: ['mao', 'pincel'],
  barranco: ['pincel'],
  clima: ['pincel'],
  gas: ['pincel'],
}

/** Diâmetro do pincel, em quadrados, das ferramentas que não tinham pincel nenhum. */
export const TAMANHO_DA_FORMA = { min: 1, max: 16, padrao: 3 } as const

/** Com uma área escolhida: o pincel faz outra, soma um pedaço a ela ou tira um pedaço dela. */
export type MexerNaForma = 'nao' | 'somar' | 'tirar'

interface FormaDasFerramentas {
  readonly forma: Readonly<Record<FerramentaComForma, FormaDaFerramenta>>
  readonly tamanho: number
  readonly mexer: MexerNaForma
  readonly escolher: (ferramenta: FerramentaComForma, forma: FormaDaFerramenta) => void
  readonly mudarTamanho: (tamanho: number) => void
  readonly mudarMexer: (mexer: MexerNaForma) => void
}

export const useFormaDasFerramentas = create<FormaDasFerramentas>((set) => ({
  forma: {
    sala: 'poligono',
    regiao: 'poligono',
    chao: 'poligono',
    texturas: 'pincel',
    zonaOculta: 'retangulo',
    revelar: 'pincel',
    carimbos: 'pincel',
    abismo: 'mao',
    barranco: 'pincel',
    clima: 'pincel',
    gas: 'pincel',
  },
  tamanho: TAMANHO_DA_FORMA.padrao,
  mexer: 'nao',
  escolher: (ferramenta, forma) => set((s) => (s.forma[ferramenta] === forma ? s : { forma: { ...s.forma, [ferramenta]: forma } })),
  mudarTamanho: (tamanho) => set({ tamanho: Math.min(TAMANHO_DA_FORMA.max, Math.max(TAMANHO_DA_FORMA.min, tamanho)) }),
  mudarMexer: (mexer) => set({ mexer }),
}))

/** Qual das listas vale com esta ferramenta na mão, do jeito que ela está; `null` = agora ela não faz área por forma. */
export function ferramentaComForma(
  tool: DrawingTool,
  { floorShapeKind, texturaModo, carimboModo, barrancoModo }: Pick<ReturnType<typeof useMapStore.getState>, 'floorShapeKind' | 'texturaModo' | 'carimboModo' | 'barrancoModo'>,
): FerramentaComForma | null {
  if (tool === 'roomFree') return 'sala'
  if (tool === 'region') return 'regiao'
  if (tool === 'floor') return floorShapeKind === 'livre' ? 'chao' : null
  if (tool === 'texturas') return texturaModo === 'balde' ? null : 'texturas'
  if (tool === 'concealZone') return 'zonaOculta'
  if (tool === 'revealBrush') return 'revelar'
  if (tool === 'carimbos') return carimboModo === 'traco' ? null : 'carimbos'
  if (tool === 'abismo') return 'abismo'
  // O risco e a rampa não fazem área: só a Área alta.
  if (tool === 'barranco') return barrancoModo === 'area' ? 'barranco' : null
  if (tool === 'neblina') return 'clima'
  return tool === 'gas' ? 'gas' : null
}

/** A forma nova na mão; `null` = a ferramenta segue no gesto de antes. */
export function formaNaMao(tool: DrawingTool): FormaDaFerramenta | null {
  // A Parede escolhe a forma no "Traçar" dela, junto da Reta e da Curva.
  if (tool === 'wall') return formaFechada(useTracadoDaParede.getState().tracado)
  const ferramenta = ferramentaComForma(tool, useMapStore.getState())
  if (ferramenta === null) return null
  const forma = useFormaDasFerramentas.getState().forma[ferramenta]
  return DE_ANTES[ferramenta].includes(forma) ? null : forma
}

/** A Sala livre está com uma forma sem canto vivo? Aí não há o que arredondar. */
export function salaSemCanto(): boolean {
  const forma = formaNaMao('roomFree')
  return forma !== null && forma !== 'retangulo'
}

/** O mesmo que `formaNaMao`, para a tela acompanhar. */
export function useFormaNaMao(tool: DrawingTool): FormaDaFerramenta | null {
  const ferramenta = useMapStore((s) => ferramentaComForma(tool, s))
  const forma = useFormaDasFerramentas((s) => (ferramenta === null ? null : s.forma[ferramenta]))
  const daParede = useTracadoDaParede((s) => formaFechada(s.tracado))
  if (tool === 'wall') return daParede
  return ferramenta === null || forma === null || DE_ANTES[ferramenta].includes(forma) ? null : forma
}
