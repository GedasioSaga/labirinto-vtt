/**
 * O QUE ESTÁ EM CIMA DE UM MÓVEL (22/12/2026, item 15; `Prop.emCima`): o que anda junto com ele e o que sai junto do
 * recorte. Pura. Conta o que o mestre vê em cima: a peça marcada (`emCima`) e a que por tipo já fica em cima (o prato, a
 * vela), com o centro na pegada girada do móvel, no mesmo piso. Sem id guardado: apagar a mesa não deixa referência
 * pendurada, e nenhum id de móvel secreto vai ao jogador.
 */
import { ehMovelDoChao, ficaEmCima } from '../../lib/doMobilia/catalogo'
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import type { MapData, Prop } from '../../types/map'

const pisoDe = (p: Pick<Prop, 'piso'>): number => p.piso ?? 0

/** Folga de conta, em px. */
const EPS = 1e-6

/** O centro da peça cai na pegada girada do móvel. */
function centroNaPegada(peca: Pick<Prop, 'x' | 'y'>, movel: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>): boolean {
  const a = (-(movel.rotation ?? 0) * Math.PI) / 180
  const dx = peca.x - movel.x
  const dy = peca.y - movel.y
  return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= movel.width / 2 + EPS && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= movel.height / 2 + EPS
}

/** O objeto segura coisas em cima: não é de chão, não é um prédio inteiro nem está, ele mesmo, em cima de outro. */
const segura = (p: Prop): boolean => !ficaEmCima(p) && !ehMovelDoChao(p.mobilia) && !ehConstrucao(p.mobilia)

/**
 * Os ids pedidos mais os das peças de cima com o centro na pegada de um deles, no mesmo piso. O vaso entre duas mesas
 * coladas é da mesa em que o centro dele cai; o que está em cima do tapete não anda com ele.
 */
export function comOsDeCima(map: Pick<MapData, 'props'>, ids: readonly string[]): readonly string[] {
  const pedidos = new Set(ids)
  const moveis = map.props.filter((p) => pedidos.has(p.id) && segura(p))
  if (moveis.length === 0) return ids
  const juntos = map.props.filter((p) => !pedidos.has(p.id) && ficaEmCima(p) && moveis.some((m) => pisoDe(m) === pisoDe(p) && centroNaPegada(p, m)))
  return juntos.length === 0 ? ids : [...ids, ...juntos.map((p) => p.id)]
}

/**
 * A peça está em cima de um móvel escondido ou secreto? O recorte a tira junto: sozinha no ar, ela denunciaria a mesa. Na
 * dúvida (o centro cai num à vista e num escondido), esconde.
 */
export function emCimaDeEscondido(peca: Prop, props: readonly Prop[]): boolean {
  if (!ficaEmCima(peca)) return false
  return props.some((m) => (m.hidden === true || m.secret !== undefined) && m.id !== peca.id && pisoDe(m) === pisoDe(peca) && segura(m) && centroNaPegada(peca, m))
}

/**
 * Os objetos com o móvel girado para `rotation` e o que está em cima dele junto, em volta do mesmo centro: girar a mesa
 * não deixa o prato no ar. Ausente = sem giro. Mesmo giro ou objeto que sumiu: a lista que entrou.
 */
export function giradoComOsDeCima(props: Prop[], id: string, rotation: number | undefined): Prop[] {
  const movel = props.find((p) => p.id === id)
  if (movel === undefined || movel.rotation === rotation) return props
  const graus = (rotation ?? 0) - (movel.rotation ?? 0)
  const a = (graus * Math.PI) / 180
  const juntos = new Set(comOsDeCima({ props }, [id]))
  const comGiro = (p: Prop, giro: number | undefined): Prop => {
    const { rotation: _antes, ...semGiro } = p
    return giro === undefined ? semGiro : { ...p, rotation: giro }
  }
  return props.map((p) => {
    if (p.id === id) return comGiro(p, rotation)
    if (!juntos.has(p.id)) return p
    const dx = p.x - movel.x
    const dy = p.y - movel.y
    const giro = ((((p.rotation ?? 0) + graus) % 360) + 360) % 360
    return { ...comGiro(p, giro === 0 ? undefined : giro), x: movel.x + dx * Math.cos(a) - dy * Math.sin(a), y: movel.y + dx * Math.sin(a) + dy * Math.cos(a) }
  })
}
