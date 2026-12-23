/**
 * A SOMBRA EM CIMA DO TAPETE no editor (22/12/2026, item 1): o tapete é um objeto e mora acima da sombra do chão, então
 * a mesa posta nele ficaria solta. A parte que cai nos tapetes (`SombraDoChao.noTapete`) entra como o último filho do
 * contêiner do chão dos objetos (`FLOOR_LABEL`, `drawProps.ts`): por cima de todo tapete, embaixo de todo móvel.
 */
import type { Container } from 'pixi.js'
import { FLOOR_LABEL } from '../drawProps'
import type { SombraDoChao } from './sombraDoChao'

/** O chão dos objetos mora no nó da camada, um ou dois níveis abaixo do mundo. */
const NIVEIS_DA_BUSCA = 3

function acharChaoDosObjetos(no: Container, niveis: number): Container | null {
  for (const filho of no.children) {
    if (filho.label === FLOOR_LABEL) {
      if (filho.children.length > 0) return filho
    } else if (niveis > 1 && filho.children.length > 0) {
      const achado = acharChaoDosObjetos(filho, niveis - 1)
      if (achado !== null) return achado
    }
  }
  return null
}

/** Põe (ou tira) a parte dos tapetes no lugar dela. Barato com ela já no lugar: só confere se continua a última. */
export function porNoTapete(mundo: Container | null, sombra: SombraDoChao, temTapete: boolean): void {
  const { noTapete } = sombra
  if (noTapete.destroyed) return
  const dono = noTapete.parent
  if (!temTapete || mundo === null) {
    if (dono !== null) dono.removeChild(noTapete)
    return
  }
  if (dono !== null && dono.parent !== null && dono.children[dono.children.length - 1] === noTapete) return
  const chao = dono?.parent != null ? dono : acharChaoDosObjetos(mundo, NIVEIS_DA_BUSCA)
  if (chao !== null) chao.addChild(noTapete)
}
