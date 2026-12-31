/**
 * A MURALHA COM ANDAR (31/12/2026): onde o chão sobe embaixo de cada peça de muralha. A muralha é RELEVO no mesmo piso, e não um 2º piso: quem está
 * no chão vê o canhão lá em cima, quem está em cima vê por cima da beira, e a escada, a queda e a bala seguem as regras que o relevo já tem.
 *
 * Tudo em quadrados do relevo. A peça tem 5 de largura e o alto andável, 3,4: a face da pedra (0,6 com altura 3) fica toda embaixo da arte. As
 * mesmas funções servem sem objeto nenhum, para quem quiser a muralha só na conta. Pura.
 */
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import type { FaixaDaMuralha, MuralhaDoRelevo, PontoDoRelevo } from '../../types/mapa/relevo'

/** Os tamanhos de fábrica, em casas. */
export const LARGURA_DA_MURALHA = 5
export const COMPRIDO_DA_RETA = 10
export const LADO_DA_TORRE = 7
/** Quanto do chão a face da pedra ocupa em volta do alto. */
const FACE = 0.6
/** Meia largura do alto em que se anda. */
const MEIO_ALTO = 1.7
/** O vão do portão, e o quanto a passarela entra em cada lado dele. */
export const VAO_DO_PORTAO = 4
const APOIO = 0.7
const LARGURA_DA_PASSARELA = 2
const LARGURA_DA_ESCADA = 2
/** A escada da torre anda isto para dentro; a mais alta, um quadrado por altura. */
const ESCADA_DA_TORRE = 3.2
/** O rombo da muralha rompida, de cada lado do meio. */
const ROMBO: readonly [number, number] = [-1.6, 1.9]
/** A barragem é mais larga, com a estrada em cima, e o rombo dela deixa passar o rio. */
export const MEIO_ALTO_DA_BARRAGEM = 2.2
export const ROMBO_DA_BARRAGEM: readonly [number, number] = [-3.2, 3.2]

/** De quantos quadrados a muralha sobe. Abaixo de 2 ninguém passa embaixo da passarela do portão. */
export const ALTURA_DA_MURALHA = { min: 2, max: 5, padrao: 3 } as const // as const: são os limites, e não números quaisquer

export const PECAS_DE_MURALHA = ['muralhaReta', 'muralhaQuina', 'muralhaTorre', 'muralhaPortao', 'barragemReta', 'barragemTorre'] as const satisfies readonly TipoMobilia[]
export type PecaDeMuralha = (typeof PECAS_DE_MURALHA)[number]
export const ehPecaDeMuralha = (tipo: TipoMobilia | undefined): tipo is PecaDeMuralha => tipo !== undefined && (PECAS_DE_MURALHA as readonly TipoMobilia[]).includes(tipo) // as: só para perguntar se está na lista

/** A muralha sem dono e sem altura: os lugares dela, com o meio da peça em 0,0. */
interface Molde {
  readonly altos: readonly (readonly PontoDoRelevo[])[]
  readonly escadas?: readonly FaixaDaMuralha[]
  readonly passarela?: FaixaDaMuralha
}

const bloco = (x0: number, x1: number, meio = MEIO_ALTO): PontoDoRelevo[] => [[x0, -meio], [x1, -meio], [x1, meio], [x0, meio]]
const LADOS_DA_TORRE = 28

/** A reta vai até a ponta da peça: encostada em outra, o alto continua. `rompida` = um rombo no meio, por onde se passa no chão. */
export const moldeDaReta = (comprido: number, rompida = false, meio = MEIO_ALTO, [de, ate] = ROMBO): Molde => {
  const m = comprido / 2
  return { altos: rompida && comprido > ate - de + 1.5 ? [bloco(-m, de, meio), bloco(ate, m, meio)] : [bloco(-m, m, meio)] }
}

/** A quina liga a reta que chega da esquerda à que desce. */
export const moldeDaQuina = (lado = LARGURA_DA_MURALHA): Molde => {
  const m = lado / 2
  return { altos: [[[-m, -MEIO_ALTO], [MEIO_ALTO, -MEIO_ALTO], [MEIO_ALTO, m], [-MEIO_ALTO, m], [-MEIO_ALTO, MEIO_ALTO], [-m, MEIO_ALTO]]] }
}

/** A torre redonda. A escada entra pelo lado de baixo da peça. */
export const moldeDaTorre = (lado: number, altura: number, comEscada: boolean): Molde => {
  const raio = lado / 2 - FACE
  const altos = [Array.from({ length: LADOS_DA_TORRE }, (_, i): PontoDoRelevo => [Math.cos((i / LADOS_DA_TORRE) * Math.PI * 2) * raio, Math.sin((i / LADOS_DA_TORRE) * Math.PI * 2) * raio])]
  const pe = lado / 2 + 0.1
  const comprida = Math.min(Math.max(ESCADA_DA_TORRE, altura), raio * 2 - 1)
  return comEscada ? { altos, escadas: [{ a: [0, pe], b: [0, pe - comprida], largura: LARGURA_DA_ESCADA }] } : { altos }
}

/** Dois blocos com o vão no meio, e a passarela por cima dele. */
export const moldeDoPortao = (comprido: number): Molde => {
  const [m, v] = [comprido / 2, VAO_DO_PORTAO / 2]
  return { altos: [bloco(-m, -v), bloco(v, m)], passarela: { a: [-v - APOIO, 0], b: [v + APOIO, 0], largura: LARGURA_DA_PASSARELA } }
}

const curto = (v: number): number => Math.round(v * 1000) / 1000

/** O molde no lugar: girado `graus` e com o meio em `x,y`. */
export function muralhaNoLugar({ altos, escadas, passarela }: Molde, onde: { readonly x: number; readonly y: number; readonly graus: number }, altura: number, id: string, objeto?: string): MuralhaDoRelevo {
  const a = (onde.graus * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const no = ([x, y]: PontoDoRelevo): PontoDoRelevo => [curto(onde.x + x * c - y * s), curto(onde.y + x * s + y * c)]
  const faixa = (f: FaixaDaMuralha): FaixaDaMuralha => ({ a: no(f.a), b: no(f.b), largura: f.largura })
  return {
    id, tipo: 'muralha', ...(objeto === undefined ? {} : { objeto }), altos: altos.map((p) => p.map(no)), altura,
    ...(escadas === undefined ? {} : { escadas: escadas.map(faixa) }), ...(passarela === undefined ? {} : { passarela: faixa(passarela) }),
  }
}

export const alturaDaPeca = ({ alturaDaMuralha }: Pick<Prop, 'alturaDaMuralha'>): number => Math.min(ALTURA_DA_MURALHA.max, Math.max(ALTURA_DA_MURALHA.min, Math.round(alturaDaMuralha ?? ALTURA_DA_MURALHA.padrao)))

/** O id da altura de uma peça: é por ele que ela a acha de novo. */
export const idDaMuralha = (propId: string): string => `muralha-${propId}`

function moldeDaPeca(tipo: PecaDeMuralha, versao: string | undefined, comprido: number, altura: number): Molde {
  if (tipo === 'muralhaReta') return moldeDaReta(comprido, versao === 'rompida')
  if (tipo === 'barragemReta') return moldeDaReta(comprido, versao === 'rompida', MEIO_ALTO_DA_BARRAGEM, ROMBO_DA_BARRAGEM)
  if (tipo === 'muralhaQuina') return moldeDaQuina(comprido)
  return tipo === 'muralhaPortao' ? moldeDoPortao(comprido) : moldeDaTorre(comprido, altura, versao !== 'semEscada')
}

/** A altura que esta peça põe no chão; `null` = ela não é muralha. `grade` = o quadrado do relevo, em px de mundo. */
export function muralhaDaPeca(prop: Prop, grade: number): MuralhaDoRelevo | null {
  if (!ehPecaDeMuralha(prop.mobilia)) return null
  const altura = alturaDaPeca(prop)
  const molde = moldeDaPeca(prop.mobilia, prop.mobiliaVersao, prop.width / grade, altura)
  return muralhaNoLugar(molde, { x: prop.x / grade, y: prop.y / grade, graus: prop.rotation ?? 0 }, altura, idDaMuralha(prop.id), prop.id)
}

/** O meio das células de meio quadrado que caem dentro de um contorno, na conta da malha `L` por `A`. */
export function celulasDoAlto(L: number, A: number, pontos: readonly PontoDoRelevo[]): number[] {
  const o: number[] = []
  const ys = pontos.map((p) => p[1])
  for (let j = Math.max(0, Math.floor(Math.min(...ys) * 2)); j < Math.min(A, Math.ceil(Math.max(...ys) * 2)); j += 1) {
    const y = (j + 0.5) / 2
    const cruza: number[] = []
    for (let k = 0; k < pontos.length; k += 1) {
      const [a, b] = [pontos[k], pontos[(k + 1) % pontos.length]]
      if (a[1] > y !== b[1] > y) cruza.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]))
    }
    cruza.sort((a, b) => a - b)
    for (let k = 1; k < cruza.length; k += 2) for (let i = Math.max(0, Math.ceil(cruza[k - 1] * 2 - 0.5)); i < L && (i + 0.5) / 2 < cruza[k]; i += 1) o.push(j * L + i)
  }
  return o
}

/** O mapa tem alguma peça de muralha? */
export const temMuralha = ({ props }: Pick<MapData, 'props'>): boolean => props.some((p) => ehPecaDeMuralha(p.mobilia))
