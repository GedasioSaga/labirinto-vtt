import { Container } from 'pixi.js'
import { definirVentoDaCena } from '../lib/ventoDaCena'
import type { FloorPiece, MapData } from '../types/map'
import type { NumerosDaAtmosfera } from '../types/mapa/atmosfera'
import { abrigoDoJogador, comOQueFechaOCeu, prediosDela, SEM_ABRIGO, type AbrigoDoAmbiente } from '../lib/abrigoDoAmbiente'
import { ventoEscolhido } from '../regras/atmosfera/noClima'
import { celulasDaCaverna, type CelulasDoEscuro } from '../regras/caverna/escuro'
import type { AtmosferaNoPalco } from './atmosfera/atmosferaNoPalco'
import type { PredioDaObra } from '../regras/cidade/imperio/tetosDasObras'
import type { AmbienteRenderer } from './drawAmbiente'
import type { NeblinaRenderer } from './drawNeblina'
import { entradaDoAmbiente } from './neblinaNoEditor'

/**
 * O AMBIENTE NA TELA DO JOGADOR (`drawAmbiente.ts`). A neblina e as
 * partículas andam juntas numa camada só ("clima"): a tela do jogador já põe
 * a camada da neblina no lugar certo da pilha (acima da névoa e da tinta,
 * abaixo do contorno das fichas), e as partículas vão logo acima dela. O céu
 * da ATMOSFERA fica embaixo das duas, e o véu dela por cima.
 */
export function juntarNeblinaEAmbiente(neblina: NeblinaRenderer, ambiente: AmbienteRenderer, atmosfera: AtmosferaNoPalco): NeblinaRenderer {
  const clima = new Container()
  clima.label = 'clima'
  clima.eventMode = 'none'
  clima.interactiveChildren = false
  clima.addChild(atmosfera.ceu, neblina.camada, ambiente.camada, atmosfera.ar)
  return {
    camada: clima,
    atualizar: neblina.atualizar,
    setAbrigo: neblina.setAbrigo,
    setPeriodo(periodo) {
      neblina.setPeriodo(periodo)
      ambiente.setPeriodo(periodo)
      atmosfera.setPeriodo(periodo)
    },
    destruir() {
      neblina.destruir()
      ambiente.destruir()
      atmosfera.destruir()
      clima.destroy()
    },
  }
}

/** O último abrigo calculado: o recorte chega a cada passo de ficha, e salas e paredes quase nunca mudam. */
const abrigoLembrado = new WeakMap<
  AmbienteRenderer,
  { regions: MapData['regions']; walls: MapData['walls']; seco: string; coberto: MapData['ambienteCoberto']; paredes: MapData['atmosferaSeca']; predios: readonly PredioDaObra[]; caverna: CelulasDoEscuro | null; abrigo: AbrigoDoAmbiente }
>()

export function abrigoDoRecorte(ambiente: AmbienteRenderer, recorte: MapData): AbrigoDoAmbiente {
  const seco = (recorte.ambienteSeco ?? []).join(',')
  const coberto = recorte.ambienteCoberto
  const predios = prediosDela(recorte)
  const caverna = celulasDaCaverna(recorte, 0)
  const lembrado = abrigoLembrado.get(ambiente)
  if (lembrado !== undefined && lembrado.regions === recorte.regions && lembrado.walls === recorte.walls && lembrado.seco === seco && lembrado.coberto === coberto && lembrado.paredes === recorte.atmosferaSeca && lembrado.caverna === caverna && lembrado.predios.length === predios.length && lembrado.predios.every((p, i) => p === predios[i])) return lembrado.abrigo
  const abrigo = comOQueFechaOCeu(abrigoDoJogador(recorte, predios), recorte, 0)
  abrigoLembrado.set(ambiente, { regions: recorte.regions, walls: recorte.walls, seco, coberto, paredes: recorte.atmosferaSeca, predios, caverna, abrigo })
  return abrigo
}

/**
 * Liga o Ambiente do recorte. As partículas seguem a regra das partículas da
 * cena: saem no modo leve e com "Efeitos do mapa" desligado (`particulas` =
 * false). O abrigo vale também para a neblina (que fica à vista sem os efeitos).
 * Brasas e fumaça do mapa inteiro só saem daqui quando o host diz que a cena
 * não tem fogo (`particulasSemFogo`); com fogo, nascem dos fogos.
 */
export function atualizarAmbienteDoJogador(
  ambiente: AmbienteRenderer,
  neblina: NeblinaRenderer,
  recorte: MapData,
  abrigoLigado: boolean,
  particulas: boolean,
  floorDoTerreno: FloorPiece[] = SEM_PECAS,
  /** O que a atmosfera mostra neste instante (`AtmosferaNoPalco.numeros`). */
  n: NumerosDaAtmosfera | null = null,
): void {
  const largura = recorte.width * recorte.grid
  const altura = recorte.height * recorte.grid
  ambiente.setAbrigo(abrigoLigado ? abrigoDoRecorte(ambiente, recorte) : SEM_ABRIGO, largura, altura, recorte.grid)
  neblina.setAbrigo(ambiente.ar(), largura, altura)
  definirVentoDaCena(ventoEscolhido(recorte))
  ambiente.atualizar(particulas ? entradaDoAmbiente(recorte, recorte.ambientePintado, recorte.particulasSemFogo === true, true, 0, n) : null)
  // CHÃO MOLHADO: as poças saem só do que o recorte traz (Texturas e as peças do terreno que esta tela desenha, já
  // cortadas ao que o jogador conhece), e a camada mora sob a máscara do conhecido: nada de fora aparece.
  ambiente.setPocas(particulas ? { mapa: recorte, texturas: recorte.texturas, floor: floorDoTerreno } : null)
}

/** Sem terreno (modo leve, render fiel): nenhuma peça para as poças. Uma lista só, para a comparação por referência. */
const SEM_PECAS: FloorPiece[] = []
