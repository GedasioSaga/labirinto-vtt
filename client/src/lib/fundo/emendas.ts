/**
 * ONDE CADA REMENDO ENCOSTA (23/12/2026, item 27): o desenho copiado de outro canto da sala nunca tem o mesmo tom do que está
 * em volta, e a diferença desenhava o contorno do segredo. Para cada quarto tapado, a beira que se encontra andando para cada
 * lado; quem acerta o tom com isto é `acertoDoTom.ts`. Pura.
 */
import type { AparenciaDosQuartos } from './aparencia'
import { DE_VERDADE, REMENDO } from './conhecido'
import { fonteLivre, type Passo } from './passoDoRemendo'
import type { GradeDeQuartos } from './quartosDeCasa'

/** O canto de um quarto da imagem, em px do mapa. */
export interface Canto {
  readonly x: number
  readonly y: number
}

export type LadoDaEmenda = 'esquerda' | 'direita' | 'cima' | 'baixo'

export interface Emenda {
  readonly lado: LadoDaEmenda
  /** Quantos quartos há entre este e a beira: 0 = encostado nela. */
  readonly longe: number
  /** O que se vê do outro lado da beira, e o que este remendo mostraria ali se continuasse: a diferença é o tom a acertar. */
  readonly dele: Canto
  readonly meu: Canto
  /** O tom que o outro lado já ganhou, quando ele é um remendo que ela já recebeu. */
  readonly tomDele: readonly number[]
  /** Essa diferença na média das beiras vizinhas parecidas: a luz da sala, sem o acaso de uma tábua ou de uma pedra. */
  readonly tom: readonly number[]
  /** Quanto acertar: tudo contra o que ela já vê; metade contra outro remendo da mesma leva, que acerta a outra metade. */
  readonly forca: number
}

const LADOS: readonly { readonly lado: LadoDaEmenda; readonly dc: number; readonly dl: number }[] = [
  { lado: 'esquerda', dc: -1, dl: 0 },
  { lado: 'cima', dc: 0, dl: -1 },
  { lado: 'direita', dc: 1, dl: 0 },
  { lado: 'baixo', dc: 0, dl: 1 },
]

/** Quantas beiras para cada lado entram na média do tom, e até que diferença de cor: a trilha que entra no segredo não mancha a grama ao lado. */
const BEIRAS_NA_MEDIA = 4
/** Com menos beiras que isto, o tom é o de uma tábua só, e não o da luz: conta em parte. */
const BEIRAS_QUE_BASTAM = 5
const MESMO_TOM = 26
/** Entre dois remendos, a diferença maior que esta é a de dois pisos: cada um fica com o tom dele. */
const MESMO_PISO = 40

export interface RemendosNaTela {
  readonly grade: GradeDeQuartos
  readonly aparencia: AparenciaDosQuartos
  /** O que cada quarto mostra (`conhecido.ts`). */
  readonly quartos: Uint8Array
  /** De onde vem cada remendo. */
  readonly passos: ReadonlyMap<number, Passo>
  /** As dos remendos que ela já recebeu: não mudam mais, e o novo acerta o tom por eles. */
  readonly jaForam: ReadonlyMap<number, readonly Emenda[]>
  /** O `vizinho` diz o tom do remendo que está em `quarto`? O remendo de parede encosta também em parede. */
  readonly livre: (vizinho: number, quarto: number) => boolean
}

const SEM_TOM: readonly number[] = [0, 0, 0]

/** O quanto pesa a beira que está a esta distância, em quartos: a mais perto manda. */
export const pesoDaBeira = (distancia: number): number => 1 / distancia

/** O tom que um remendo ganha, no meio do quarto. */
function tomNoMeio(emendas: readonly Emenda[]): readonly number[] {
  if (emendas.length === 0) return SEM_TOM
  const pesos = emendas.map(({ longe }) => pesoDaBeira(longe + 0.5))
  const total = pesos.reduce((soma, peso) => soma + peso, 0)
  return SEM_TOM.map((_, canal) => emendas.reduce((soma, { forca, tom }, i) => soma + pesos[i] * forca * tom[canal], 0) / total)
}

type Beira = Pick<Emenda, 'dele' | 'meu' | 'tomDele' | 'forca'> & { readonly passo: Passo; readonly diferenca: readonly number[] }

/** As emendas de cada quarto tapado que ela ainda não recebeu, por quarto. */
export function emendasDosRemendos({ grade, aparencia: { cor }, quartos, passos, jaForam, livre }: RemendosNaTela): Map<number, readonly Emenda[]> {
  const { colunas, linhas, lado: px } = grade
  const tapados = [...passos.keys()].filter((quarto) => quartos[quarto] === REMENDO && !jaForam.has(quarto)).sort((a, b) => a - b)
  const deTrasParaFrente = [...tapados].reverse()
  const emendas = new Map<number, Emenda[]>(tapados.map((quarto) => [quarto, []]))
  const cantoDe = (quarto: number, { dx, dy }: Passo): Canto => ({ x: ((quarto % colunas) + dx) * px, y: (Math.floor(quarto / colunas) + dy) * px })
  const corDe = (quarto: number, { dx, dy }: Passo, canal: number): number => cor[(quarto + Math.round(dy) * colunas + Math.round(dx)) * 3 + canal]
  const mesmo = (a: Passo, b: Passo): boolean => a.dx === b.dx && a.dy === b.dy

  for (const { lado, dc, dl } of LADOS) {
    const beiras = new Map<number, Beira>()
    /** De cada quarto: em qual deles está a beira, e a quantos quartos. */
    const ate = new Map<number, { readonly naBeira: number; readonly longe: number }>()
    // A beira é achada uma vez e passa de um quarto ao seguinte: quem está mais perto dela é visto antes.
    for (const quarto of dc + dl < 0 ? tapados : deTrasParaFrente) {
      const passo = passos.get(quarto)
      const [coluna, linha] = [(quarto % colunas) + dc, Math.floor(quarto / colunas) + dl]
      if (passo === undefined || coluna < 0 || linha < 0 || coluna >= colunas || linha >= linhas) continue
      const vizinho = linha * colunas + coluna
      const passoDele = quartos[vizinho] === REMENDO ? passos.get(vizinho) : undefined
      const pronta = jaForam.get(vizinho)
      if (passoDele !== undefined && pronta === undefined && mesmo(passoDele, passo)) {
        const seguida = ate.get(vizinho)
        if (seguida !== undefined) ate.set(quarto, { ...seguida, longe: seguida.longe + 1 })
        continue
      }
      // Encostado na parede não há tom a acertar: o escuro dela não é a luz da sala.
      const daqui = (outro: number): boolean => livre(outro, quarto)
      const mostraChao = passoDele !== undefined || (quartos[vizinho] === DE_VERDADE && daqui(vizinho))
      if (!mostraChao || !fonteLivre(vizinho, passo, grade, daqui)) continue
      const deOnde = passoDele ?? { dx: 0, dy: 0 }
      const tomDele = passoDele === undefined || pronta === undefined ? SEM_TOM : tomNoMeio(pronta)
      const diferenca = tomDele.map((tom, canal) => corDe(vizinho, deOnde, canal) + tom - corDe(vizinho, passo, canal))
      if (passoDele !== undefined && Math.hypot(...diferenca) > MESMO_PISO) continue
      ate.set(quarto, { naBeira: quarto, longe: 0 })
      beiras.set(quarto, { dele: cantoDe(vizinho, deOnde), meu: cantoDe(vizinho, passo), tomDele, forca: passoDele !== undefined && pronta === undefined ? 0.5 : 1, passo, diferenca })
    }
    const tons = new Map<number, readonly number[]>()
    for (const [quarto, { passo, diferenca: [r, g, b] }] of beiras) {
      const juntas: Beira[] = []
      for (let k = -BEIRAS_NA_MEDIA; k <= BEIRAS_NA_MEDIA; k += 1) {
        const outra = beiras.get(quarto + k * (dc === 0 ? 1 : colunas))
        if (outra === undefined || !mesmo(outra.passo, passo)) continue
        if (Math.hypot(outra.diferenca[0] - r, outra.diferenca[1] - g, outra.diferenca[2] - b) <= MESMO_TOM) juntas.push(outra)
      }
      tons.set(quarto, SEM_TOM.map((_, canal) => juntas.reduce((soma, { diferenca }) => soma + diferenca[canal], 0) / Math.max(juntas.length, BEIRAS_QUE_BASTAM)))
    }
    for (const [quarto, { naBeira, longe }] of ate) {
      const [beira, tom] = [beiras.get(naBeira), tons.get(naBeira)]
      if (beira === undefined || tom === undefined) continue
      const { dele, meu, tomDele, forca } = beira
      emendas.get(quarto)?.push({ lado, longe, dele, meu, tomDele, tom, forca })
    }
  }
  return emendas
}
