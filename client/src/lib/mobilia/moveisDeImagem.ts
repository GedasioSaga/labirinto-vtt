import type { PecaNova } from './pecasNovas'
import type { TipoMobilia } from './tipos'

/**
 * OS MÓVEIS DE IMAGEM (20/12/2026, lote 1 da taverna, aprovado pelo dono): o móvel cujo desenho é um PNG pronto do
 * estúdio, com a cor já pintada (não tinge por material), e não um desenho por código. O app só encaixa (regra do dono
 * de 07/11/2026: a arte é do estúdio).
 *
 * - O tipo é uma peça nova como as outras (`pecasNovas.ts`): a pegada de partida é o `tamanho` da ficha (o lugar único);
 *   aqui fica só o que a imagem tem a mais. O mapa salvo guarda o tipo: mapa antigo abre igual.
 * - A imagem mora em `texturas/moveisDeImagem/imagens/<tipo>.png` (com os créditos ao lado, `CREDITOS.md`) e vai dentro
 *   do app pelo Vite, como as folhas das paredes; o raster dos móveis a cola em qualquer estilo do mapa
 *   (`pixi/moveis/chaveDeImagem.ts`). Convenção do estúdio: 128 px por casa, 0,125 casa de margem em volta, o pivô no
 *   meio da imagem, que é o meio da pegada.
 * - Esticado pelo mestre, o desenho acompanha a pegada nos dois eixos (como o móvel esticado do Atual).
 *
 * Móvel de imagem novo: o PNG com o nome do tipo, a linha aqui e a peça nova em `pecasNovas.ts` com o grupo, a época,
 * as palavras e, se senta ou apoia, o uso (`CLAUDE.md` desta pasta).
 */

/** O que o móvel de imagem tem a mais que a ficha da peça nova. */
export interface MovelDeImagem {
  /** O PNG em `texturas/moveisDeImagem/imagens/`. */
  readonly arquivo: string
  /** As casas que a IMAGEM cobre sem a margem (a lareira central passa da pegada: o anel de lajes). */
  readonly casasDaImagem: { readonly largura: number; readonly altura: number }
  /** O lado que encosta na parede, SEM giro (`norte` = a beira de cima). `null` = solto no chão. */
  readonly encosta: 'norte' | null
  /** Onde ele fica: na parede, solto no chão, ou é uma mesa (com os assentos já desenhados). */
  readonly onde: 'parede' | 'chao' | 'mesa'
}

export const TIPOS_DE_IMAGEM = [
  'prateleiraDeGarrafas', 'bancoDeEncosto', 'barrilNoCavalete', 'lareiraDeCoifa', 'lareiraCentral', 'mesaRedondaDeSeis',
] as const satisfies readonly PecaNova[]

export type TipoDeImagem = (typeof TIPOS_DE_IMAGEM)[number]

/** A taverna, lote 1 (os `.json` do estúdio de 19-20/12/2026). */
export const MOVEIS_DE_IMAGEM: Readonly<Record<TipoDeImagem, MovelDeImagem>> = {
  prateleiraDeGarrafas: { arquivo: 'prateleiraDeGarrafas.png', casasDaImagem: { largura: 3, altura: 0.5 }, encosta: 'norte', onde: 'parede' },
  bancoDeEncosto: { arquivo: 'bancoDeEncosto.png', casasDaImagem: { largura: 2, altura: 0.5 }, encosta: 'norte', onde: 'parede' },
  // A torneira fica a leste.
  barrilNoCavalete: { arquivo: 'barrilNoCavalete.png', casasDaImagem: { largura: 1.2, altura: 0.8 }, encosta: 'norte', onde: 'parede' },
  lareiraDeCoifa: { arquivo: 'lareiraDeCoifa.png', casasDaImagem: { largura: 3, altura: 1.2 }, encosta: 'norte', onde: 'parede' },
  // A borda de pedra ocupa a pegada (2 x 2); o anel de lajes é piso de 3 casas em volta.
  lareiraCentral: { arquivo: 'lareiraCentral.png', casasDaImagem: { largura: 3, altura: 3 }, encosta: null, onde: 'chao' },
  mesaRedondaDeSeis: { arquivo: 'mesaRedondaDeSeis.png', casasDaImagem: { largura: 2, altura: 2 }, encosta: null, onde: 'mesa' },
}

export function ehMovelDeImagem(tipo: TipoMobilia | undefined): tipo is TipoDeImagem {
  return TIPOS_DE_IMAGEM.some((t) => t === tipo)
}
