/**
 * EM CIMA DA MURALHA NÃO HÁ ÁGUA (31/12/2026): o mar, o fosso e a lava passam por baixo da torre e da reta, e quem anda lá em cima não os toca. Vale
 * como a ponte e o cais (`lib/agua/regra.ts`): é a peça que diz, e por isso o mestre e a jogadora, que recebe a mesma peça, fazem a mesma conta. A
 * passarela do portão é ponte do relevo, e quem a conta é `relevo/altura.ts`. A montanha não entra: o lago pintado no alto dela é água. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Prop, RegionPoint } from '../../types/map'
import type { FaixaDaMuralha, PontoDoRelevo } from '../../types/mapa/relevo'
import { chaoNoPonto, relevoDoAndar, type MapaComAlturas, type RelevoDePe } from '../relevo/dePe'
import { celulaEm, type MalhaDoRelevo } from '../relevo/malha'
import { celulasDoAlto, ehPecaDeMuralha, muralhaDaPeca } from './geometria'

type MapaComMuralha = Partial<Pick<MapData, 'props'>> & MapaComAlturas

const guardadas = new WeakMap<MalhaDoRelevo, { readonly props: readonly Prop[]; readonly celulas: ReadonlySet<number> }>()

const contornoDaFaixa = ({ a, b, largura }: FaixaDaMuralha): PontoDoRelevo[] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const [vx, vy] = [((b[1] - a[1]) / l) * (largura / 2), ((b[0] - a[0]) / l) * (largura / 2)]
  return [[a[0] + vx, a[1] - vy], [b[0] + vx, b[1] - vy], [b[0] - vx, b[1] + vy], [a[0] - vx, a[1] + vy]]
}

/** As células da malha em que se pisa na muralha: o alto de cada peça e a escada da torre. As mesmas entradas devolvem a mesma lista. */
function celulasDaMuralha(props: readonly Prop[], piso: number, { malha, grade }: RelevoDePe): ReadonlySet<number> {
  const pronta = guardadas.get(malha)
  if (pronta !== undefined && pronta.props === props) return pronta.celulas
  const celulas = new Set<number>()
  for (const prop of props) {
    const muralha = pisoDe(prop) === piso ? muralhaDaPeca(prop, grade) : null
    if (muralha === null) continue
    for (const alto of muralha.altos) for (const q of celulasDoAlto(malha.L, malha.A, alto)) celulas.add(q)
    // A escada que não liga nada não existe, e ali embaixo é o chão de sempre.
    for (const escada of muralha.escadas ?? []) for (const q of celulasDoAlto(malha.L, malha.A, contornoDaFaixa(escada))) if (malha.pass[q] !== 0) celulas.add(q)
  }
  guardadas.set(malha, { props, celulas })
  return celulas
}

/** O ponto está no alto de uma muralha do andar, ou na escada dela? `null` = andar sem muralha. */
export function noAltoDaMuralha(map: MapaComMuralha, piso: number): ((p: RegionPoint) => boolean) | null {
  const { props } = map
  if (props === undefined || !props.some((p) => ehPecaDeMuralha(p.mobilia) && pisoDe(p) === piso)) return null
  const relevo = relevoDoAndar(map, piso)
  if (relevo === undefined) return null
  const { malha, grade } = relevo
  const celulas = celulasDaMuralha(props, piso, relevo)
  return (p) => {
    const q = celulaEm(malha, p.x / grade, p.y / grade)
    if (q < 0) return false
    if (celulas.has(q)) return true
    // Na beira, a linha que segura o passo passa por dentro da célula vizinha: quem diz onde se está é ela. Na face, é a pedra da muralha.
    const aoLado = [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => celulas.has(q + j * malha.L + i)))
    if (!aoLado) return false
    const chao = chaoNoPonto(relevo, p)
    return celulas.has(chao < 0 ? malha.origem[q] : chao)
  }
}
