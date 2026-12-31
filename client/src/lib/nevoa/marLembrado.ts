/**
 * O MAR COMO ELA O VIU (P58): o mestre leva, refaz ou apaga uma ilha, e quem está longe continua com o mar de antes até passar lá de
 * novo, como já acontece com a parede e a casa. Só para o mar com terra. Enquanto o mar é o mesmo, isto não custa nada: a lembrança
 * guarda só qual era ele, e as casas velhas só existem depois de uma mudança num lugar que ela conhece.
 */
import type { Agua, RegionPoint } from '../../types/map'
import { numeroDaCelula } from '../agua/celulasDoRecorte'

/** Uma casa que mudou sem ela ver: o meio dela, em px, e o mar que ela viu ali. */
export interface CasaVelha extends RegionPoint {
  readonly mar: Agua
}

export interface MarLembrado {
  /** O mar inteiro do último recorte, também com o que a zona oculta tapa: outro no recorte seguinte, e algo mudou. */
  readonly ultimo: Agua
  readonly velhas: ReadonlyMap<number, CasaVelha>
}

/** O que o recorte da água precisa: onde vale outro mar, e como tirar dele a ilha que a zona de hoje esconde. */
export interface MarVelho {
  readonly id: string
  readonly velhas: ReadonlyMap<number, CasaVelha>
  readonly cortar: (mar: Agua) => Agua
}

const NENHUMA: ReadonlyMap<number, CasaVelha> = new Map()
const iguala = (mar: Agua): Agua => mar
/** Quem conhece só um canto da casa também a conhece: as provas são o meio, quatro em volta e as quatro pontas, as mesmas do recorte. */
const PROVAS = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8], [0, 0], [1, 0], [0, 1], [1, 1]] as const // as const: os nove pares exatos

const mesmaTerra = (a: Agua, b: Agua): boolean => a === b || (a.ilhas === b.ilhas && a.bancos === b.bancos && a.pontos === b.pontos)

/** Os anéis de terra e de areia que só um dos dois mares tem. */
function aneisQueMudaram(antes: Agua, agora: Agua): (readonly number[])[] {
  const de = ({ ilhas = [], bancos = [] }: Agua): (readonly number[])[] => [...ilhas, ...bancos]
  const soNo = (um: Agua, outro: Agua): (readonly number[])[] => {
    const [iguais, textos] = [new Set(de(outro)), new Set(de(outro).map((anel) => anel.join()))]
    return de(um).filter((anel) => !iguais.has(anel) && !textos.has(anel.join()))
  }
  return [...soNo(antes, agora), ...soNo(agora, antes)]
}

export interface OlharNoMar {
  /** O mar com terra do mapa inteiro; `undefined` = não há. */
  readonly mar: Agua | undefined
  readonly lembrado: MarLembrado | undefined
  readonly grid: number
  readonly conhece: (p: RegionPoint) => boolean
  readonly aVista: (p: RegionPoint) => boolean
  readonly cortar: ((mar: Agua) => Agua) | undefined
}

/** As casas que ela conhece, fora da vista, onde a terra mudou: nelas fica o mar de antes. A que já guardava um mais velho o mantém. */
function comAsQueMudaram({ grid, conhece, aVista }: OlharNoMar, { ultimo, velhas }: MarLembrado, mar: Agua): ReadonlyMap<number, CasaVelha> {
  const saida = new Map(velhas)
  const jaVistas = new Set<number>()
  for (const anel of aneisQueMudaram(ultimo, mar)) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i + 1 < anel.length; i += 2) [x0, y0, x1, y1] = [Math.min(x0, anel[i]), Math.min(y0, anel[i + 1]), Math.max(x1, anel[i]), Math.max(y1, anel[i + 1])]
    for (let lin = Math.floor(y0 / grid) - 1; lin <= Math.floor(y1 / grid) + 1; lin += 1) {
      for (let col = Math.floor(x0 / grid) - 1; col <= Math.floor(x1 / grid) + 1; col += 1) {
        const numero = numeroDaCelula(col, lin)
        if (jaVistas.has(numero)) continue
        jaVistas.add(numero)
        if (saida.has(numero) || !PROVAS.some(([u, v]) => conhece({ x: (col + u) * grid, y: (lin + v) * grid }))) continue
        saida.set(numero, { x: (col + 0.5) * grid, y: (lin + 0.5) * grid, mar: ultimo })
      }
    }
  }
  return saida.size === velhas.size ? velhas : new Map([...saida].filter(([, casa]) => !aVista(casa)))
}

/** O mar que ela lembra depois deste olhar, e as casas em que o recorte usa o de antes. */
export function marParaJogador(olhar: OlharNoMar): { readonly plano: { readonly mar?: MarLembrado }; readonly velho?: MarVelho } {
  const { mar, lembrado, aVista, cortar = iguala } = olhar
  if (mar === undefined) return { plano: {} }
  // Sem lembrança (a tela da mesa, a mesa retomada), vale o mar de agora.
  if (lembrado === undefined) return { plano: { mar: { ultimo: mar, velhas: NENHUMA } } }
  let velhas = mesmaTerra(lembrado.ultimo, mar) ? lembrado.velhas : comAsQueMudaram(olhar, lembrado, mar)
  if (velhas.size > 0) {
    // Viu de novo, ou o mestre desfez: a casa volta a ser a de agora.
    const ficam = [...velhas].filter(([, casa]) => !mesmaTerra(casa.mar, mar) && !aVista(casa))
    if (ficam.length !== velhas.size) velhas = ficam.length === 0 ? NENHUMA : new Map(ficam)
  }
  const plano = { mar: velhas === lembrado.velhas && mar === lembrado.ultimo ? lembrado : { ultimo: mar, velhas } }
  return velhas.size === 0 ? { plano } : { plano, velho: { id: mar.id, velhas, cortar } }
}

/** A lembrança de duas jogadoras numa só: onde qualquer uma guardava o mar de antes, ele fica até ser visto. */
export function maresSomados(antiga: MarLembrado | undefined, nova: MarLembrado | undefined): MarLembrado | undefined {
  if (antiga === undefined || nova === undefined) return antiga ?? nova
  return nova.velhas.size === 0 ? antiga : { ultimo: antiga.ultimo, velhas: new Map([...nova.velhas, ...antiga.velhas]) }
}
