import { documentosDoMapa } from '../documentos/noMapa'
import { topoDoObjeto } from '../regras/topoDoObjeto'
import type { MapData } from '../types/map'
import { abrivelParaJogador } from './conteudoDoObjeto'
import { pinosDosDesafios } from './desafios'

/*
 * ONDE ESTÁ CADA COISA PRESA A UM OBJETO (28/12/2026, "arrastar o objeto não repinta o selo"): o selo do jogo, o do baú, da
 * caixa, do barril e do cofre, e o papel de documento. Todos moram na camada dos pinos, e quem anda, gira, muda de tamanho
 * ou passa para a 3/4 é o objeto, em `map.props`. Puro.
 */

type MapaDosSelos = Pick<MapData, 'props' | 'desafios' | 'documentos' | 'vistaDosMoveis' | 'estiloVisual'>

const LIDOS = ['props', 'desafios', 'documentos', 'vistaDosMoveis', 'estiloVisual'] as const satisfies readonly (keyof MapaDosSelos)[]

function lugares(map: MapaDosSelos): string {
  const comPapel = new Set(documentosDoMapa(map).flatMap(({ lugar }) => (lugar.tipo === 'objeto' ? [lugar.propId] : [])))
  const dosObjetos = map.props.flatMap((prop) => {
    const abrivel = abrivelParaJogador(prop)
    if (abrivel === undefined && !comPapel.has(prop.id)) return []
    // Aberto, o cofre mostra a porta por cima do desenho: o tamanho e o giro dele também contam.
    return [[prop.id, prop.x, prop.y, prop.width, prop.height, prop.rotation ?? 0, abrivel ?? '', topoDoObjeto(prop, map)]]
  })
  return JSON.stringify([pinosDosDesafios(map, 'mestre').map(({ id, x, y, topoDoObjeto: topo }) => [id, x, y, topo ?? null]), dosObjetos])
}

let lembrado: { map: MapaDosSelos; lugares: string } | null = null

/**
 * Um texto que só muda quando um deles muda de lugar: a assinatura das formas (`stores/shapesSubscription.ts`) o compara a
 * cada mudança do mapa, e o arrasto de um móvel sem selo não redesenha nada. As mesmas listas devolvem a mesma conta.
 */
export function lugaresDosSelos(map: MapaDosSelos): string {
  const antes = lembrado
  if (antes !== null && LIDOS.every((campo) => antes.map[campo] === map[campo])) return antes.lugares
  const agora = lugares(map)
  lembrado = { map, lugares: agora }
  return agora
}
