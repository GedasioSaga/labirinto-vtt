/**
 * ENCOSTAR SEM CONTAR SEGREDO (28/12/2026): a parede que os jogadores veem não encosta na que eles não veem, nem a chama. O canto
 * das duas mostraria onde ela está, e a escondida que crescesse para fora da zona oculta apareceria na tela deles.
 *
 * Duas regras, para as ferramentas (`encostoDaMao`) e para o botão do mapa inteiro (`lib/frestasDoMapa.ts`): só se juntam paredes da
 * mesma classe (à vista com à vista, escondida com escondida), e nenhuma ponta sai de um lugar escondido para um à vista, nem o
 * contrário. Puro: sem store, sem Pixi.
 */
import type { MapData, RegionPoint, Wall } from '../types/map'
import { distanciaDoTrecho, pontasDaParede } from '../regras/fresta'
import { contextoDeCamadas } from './camadas/consulta'
import { JA_ENCOSTA_PX, paredePodeCrescer, type PodeIr, type PodeMexer } from './encostarParede'
import { visibleWalls } from './layers'
import { comCamadaApagadaOcultaDoJogador, lugarEscondidoNoPiso } from './nevoa/escondidoDosJogadores'
import { mapaDoPiso } from './pisos'

/**
 * O que os jogadores não veem: a parede invisível, a de camada escondida deles, a de Sala oculta e a que mora inteira numa zona
 * ou Sala oculta. `doPiso` é o mapa de um andar só (`mapaDoPiso`).
 */
export function criarEscondida(doPiso: MapData, lugarEscondido: (p: RegionPoint) => boolean): (w: Wall) => boolean {
  const dosJogadores = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(doPiso))
  const salasOcultas = new Set(doPiso.regions.filter((r) => r.secret === true || r.hidden === true).map((r) => r.id))
  return (w) => {
    // A parede de imagem importada nasce invisível porque a imagem já a mostra: não é segredo.
    if (w.hidden === true && w.naImagem !== true) return true
    if (!dosJogadores.jogadorVeItem('parede', w)) return true
    if (w.regionId !== undefined && salasOcultas.has(w.regionId)) return true
    const [a, b] = pontasDaParede(w)
    return lugarEscondido(a) && lugarEscondido(b) && lugarEscondido({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  }
}

/** As paredes a que uma classe de parede encosta, quais delas crescem e que ponta pode ir aonde (`lib/encostarParede.ts`). */
export interface EncostoDaClasse {
  readonly paredes: readonly Wall[]
  readonly mexe: PodeMexer<Wall>
  readonly podeIr: PodeIr
}

export interface EncostoDaMao {
  readonly casa: number
  /** A parede da mão, onde ela está agora, é das que os jogadores não veem? */
  readonly escondida: (daMao: Wall) => boolean
  readonly daClasse: (escondida: boolean) => EncostoDaClasse
}

/**
 * O encosto das ferramentas no `piso`. `naMao`: o id da parede puxada, que não encosta em si mesma, ou quais são as da mão (as
 * paredes da Sala que muda de forma).
 */
export function encostoDaMao(map: MapData, piso: number, naMao?: string | ((w: Wall) => boolean)): EncostoDaMao {
  const doPiso = mapaDoPiso(map, piso)
  const camadas = contextoDeCamadas(doPiso)
  const lugarEscondido = lugarEscondidoNoPiso(map)(piso)
  const escondida = criarEscondida(doPiso, lugarEscondido)
  const daMao = typeof naMao === 'function' ? naMao : (w: Wall): boolean => w.id === naMao
  const outras = visibleWalls(doPiso.walls, doPiso).filter((w) => !daMao(w))
  return {
    casa: map.grid,
    escondida,
    daClasse: (classe) => {
      const daOutra = outras.filter((w) => escondida(w) !== classe)
      return {
        paredes: outras.filter((w) => escondida(w) === classe),
        mexe: (w) => paredePodeCrescer(w, camadas),
        // A ponta que já toca uma parede da outra classe fica: ela não está solta.
        podeIr: (de, ate) => lugarEscondido(de) === lugarEscondido(ate) && !daOutra.some((w) => distanciaDoTrecho(de, ...pontasDaParede(w)) <= JA_ENCOSTA_PX),
      }
    },
  }
}
