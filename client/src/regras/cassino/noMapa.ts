/** A MÁQUINA NO MAPA: enquanto alguém joga, o objeto aparece aceso. É só o que se vê: o mapa guardado não muda, e o Ctrl+Z não sabe disso. */
import { pecaDoObjeto } from '../../minigames/cassino/tipos'
import type { MapData, Prop } from '../../types/map'

const LIGADA = 'jogando'

/** O objeto tem o desenho aceso: as máquinas, a ilha, o painel de keno e o globo de bingo; o balcão, não. */
const acende = ({ mobilia }: Prop): boolean => {
  const peca = pecaDoObjeto(mobilia)
  return peca !== null && peca !== 'balcao'
}

interface Camera {
  x: number
  y: number
  escala: number
}

/** Onde a festa abre na tela: no meio do objeto, que é o `x`/`y` dele. `lado` = o maior lado, já na escala da câmera. */
export function lugarDaFesta(prop: Pick<Prop, 'x' | 'y' | 'width' | 'height'>, camera: Camera): { x: number; y: number; lado: number } {
  return { x: camera.x + prop.x * camera.escala, y: camera.y + prop.y * camera.escala, lado: Math.max(prop.width, prop.height) * camera.escala }
}

/** O mapa com as máquinas em que alguém joga acesas; nenhuma = o MESMO mapa. */
export function mapaComMaquinasAcesas(map: MapData, acesas: ReadonlySet<string>): MapData {
  if (acesas.size === 0 || !map.props.some((prop) => acesas.has(prop.id) && acende(prop))) return map
  // O painel de números do salão não tem jogo próprio: ele mostra as bolas do globo, e acende com ele.
  const comBingo = map.props.some(({ id, mobilia }) => acesas.has(id) && pecaDoObjeto(mobilia) === 'bingo')
  const acesa = (prop: Prop): boolean => (acesas.has(prop.id) && acende(prop)) || (comBingo && prop.mobilia === 'painelDeBingo')
  return { ...map, props: map.props.map((prop) => (acesa(prop) ? { ...prop, mobiliaVersao: LIGADA } : prop)) }
}
