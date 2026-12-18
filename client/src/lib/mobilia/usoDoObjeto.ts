import type { TipoMobilia } from './tipos'

/**
 * PARA QUE SERVE O OBJETO quando alguém senta ou se apoia (Cidade viva, parte 1, decisão 5 e etapa C1): o papel de
 * cada tipo do catálogo (`assento`, `mesa` ou `balcao`), quantos sentam no assento e a frente da peça. É dado do
 * catálogo, não regra pela forma: pela forma, um caixote viraria cadeira. No molde de `GRUPO_DO_OBJETO`
 * (`gruposDoObjeto.ts`): um registro parcial por `TipoMobilia`, e tipo fora da tabela não senta nem apoia.
 *
 * Quem lê: os interiores prontos (`regras/interior/`, a mesa com cadeiras e o balcão), a lista do `conversa` e do
 * balcão do `atende` do palpite (`lib/vida/jeitos/moveis.ts`) e, na V2, o assento (`regras/vida/assentos.ts`). Peça
 * nova que senta ou apoia ganha uma linha aqui pelo integrador da parte 3. Os papéis `atende` (as barracas),
 * `trabalha` e `deita` ficam em `lib/vida/jeitos/moveis.ts` até alguém precisar deles nesta tabela.
 */

/**
 * Um lado da pegada do objeto SEM giro, como o desenho sai: `sul` é a beira de baixo na tela (o y cresce para baixo),
 * `norte` a de cima. O giro do objeto (`Prop.rotation`, graus no sentido do relógio) roda o lado junto: girado 90°, o
 * `sul` olha para o oeste.
 */
export type LadoDoObjeto = 'norte' | 'sul' | 'leste' | 'oeste'

/** Os quatro lados, na ordem do relógio a partir do norte (o assento e a mesa que servem de todo lado). */
export const LADOS_DO_OBJETO: readonly LadoDoObjeto[] = ['norte', 'leste', 'sul', 'oeste']

/** O papel do objeto: onde se senta, onde se apoia para comer ou jogar, onde se é atendido. */
export type PapelDoUso = 'assento' | 'mesa' | 'balcao'

/**
 * O uso de um tipo do catálogo. A `frente` é a lista de lados (sem giro) que servem, e cada papel lê assim:
 * - `assento`: o lado para onde olha quem senta. A cadeira tem o encosto em cima e olha para o `sul`; o banco sem
 *   encosto serve dos dois lados compridos; a banqueta redonda, de todos.
 * - `mesa`: os lados em que cabe gente sentada (a mesa encostada na parede só tem a frente livre).
 * - `balcao`: o lado do freguês (quem serve fica do lado oposto).
 */
export type UsoDoObjeto =
  | {
      readonly papel: 'assento'
      /** Quantos sentam lado a lado; mais de 1 é banco (o sofá, o banco corrido, a fileira da capela). */
      readonly lugares: number
      readonly frente: readonly LadoDoObjeto[]
    }
  | { readonly papel: 'mesa'; readonly frente: readonly LadoDoObjeto[] }
  | { readonly papel: 'balcao'; readonly frente: readonly LadoDoObjeto[] }

/** A tabela: uma linha por tipo que senta ou apoia. Os dados entram na etapa C1 (os 28 tipos da parte 1). */
export const USO_DO_OBJETO: Readonly<Partial<Record<TipoMobilia, UsoDoObjeto>>> = {}

/** O uso do tipo, ou `undefined` quando ele não senta nem apoia (a maioria do catálogo). */
export function usoDoObjeto(tipo: TipoMobilia): UsoDoObjeto | undefined {
  return USO_DO_OBJETO[tipo]
}
