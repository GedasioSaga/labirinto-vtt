/**
 * ABRIR O MAPA sem uma tarefa longa só (otimização 200x200, fatia F8).
 *
 * Perfil da abertura no mapa real (200x200, 27/10/2026): a montagem do canvas
 * do mestre era uma tarefa de 600-850 ms, e o maior pedaço dela era o contorno
 * do chão (marching squares sobre o campo de distância, 150-340 ms) da
 * primeira pintura. Aqui o contorno sai numa tarefa PRÓPRIA enquanto o Pixi
 * inicia, e fica guardado (`buildFloorOutline`, cache da F5 pela lista de
 * peças): a primeira pintura acha o contorno pronto. Os bytes são os mesmos,
 * a mesma função calcula; só muda em que tarefa.
 */
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { buildFloorOutline, mapFloorClip } from '../lib/floorContour'
import { pecasLisas } from '../lib/terrenoDoChao'
import type { MapData } from '../types/map'

/** Uma tarefa nova do navegador (não microtarefa): o que vem depois não soma na tarefa de agora. */
export function proximaTarefa(): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, 0))
}

/** O teto da espera pela GPU: passou disso, o Pixi inicia como antes (e espera do jeito dele, travando). */
const ESPERA_MAXIMA_DA_GPU_MS = 2000
/** Quadro que chega em até isto veio no ritmo normal (60 Hz = 16,7 ms, com folga para 50 Hz e atraso pequeno). */
const QUADRO_NO_RITMO_MS = 24
/** Quantos quadros seguidos no ritmo dizem que a GPU já deu conta da tela nova. */
const QUADROS_NO_RITMO_SEGUIDOS = 3

/**
 * Espera, SEM travar a página, a GPU dar conta da tela nova antes do `app.init` do Pixi (etapa Pixi-646ms, 01/12/2026).
 *
 * POR QUE EXISTE. Ao abrir o editor, a GPU passa ~0,4-0,6 s pintando (raster) a tela nova do editor. O `app.init`
 * do Pixi cria o contexto WebGL e faz perguntas SÍNCRONAS a ele (`getContext`, `getString`, `getParameter`), e a
 * primeira delas esperava a GPU terminar com a página parada: a tarefa longa de 400-650 ms (traço do Chromium em
 * docs/performance/pixi-abertura-do-editor.md: `GLES2::GetString` -> `CommandBufferHelper::Finish` no renderer,
 * enquanto o `CrGpuMain` da GPU rodava `RasterDecoderImpl::DoEndRasterCHROMIUM`). Enquanto a GPU está presa nesse
 * raster, os quadros não saem; quando voltam a sair no ritmo (3 seguidos em até 24 ms), ela está livre e o Pixi
 * inicia sem esperar. O canvas aparece mais ou menos na mesma hora; a diferença é a página seguir respondendo.
 *
 * Passados 2 s, resolve de qualquer jeito, pelo relógio e não pelos quadros (janela escondida não tem quadro): o Pixi
 * inicia como antes. Nunca rejeita. A espera fica no painel Performance como `abertura:espera-da-gpu`.
 */
export function esperarAGpuSossegar(): Promise<void> {
  const inicio = performance.now()
  return new Promise((resolver) => {
    let acabou = false
    const acabar = (): void => {
      if (acabou) return
      acabou = true
      clearTimeout(teto)
      try {
        performance.measure('abertura:espera-da-gpu', { start: inicio })
      } catch {
        // Só a marca para quem mede; sem ela a abertura segue igual.
      }
      resolver()
    }
    const teto = setTimeout(acabar, ESPERA_MAXIMA_DA_GPU_MS)
    let anterior = -1
    let seguidos = 0
    const quadro = (agora: number): void => {
      if (acabou) return
      seguidos = anterior >= 0 && agora - anterior <= QUADRO_NO_RITMO_MS ? seguidos + 1 : 0
      anterior = agora
      if (seguidos >= QUADROS_NO_RITMO_SEGUIDOS) acabar()
      else requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

/** A primeira pintura do editor vai contornar o chão deste mapa? (o mesmo teste de `paintFloor`) */
function vaiContornar(map: MapData): boolean {
  return map.floorStyle.renderMode !== 'raster' && pecasLisas(map.floor).length > 0 && contextoDeCamadas(map).mestreVe('chao')
}

/**
 * Calcula, numa tarefa própria, o contorno do chão que a primeira pintura do
 * editor vai pedir (mesma lista, mesmo passo, mesmo recorte de `paintFloor`).
 * A peça com material fica fora, como lá: ela é do terreno, que conta no
 * worker. Com as ruas de uma cidade, contorná-las aqui parava a página por
 * segundos, para um contorno que ninguém pedia.
 * Resolve `true` quando calculou (quem chama começa a montagem noutra tarefa)
 * e `false`, na hora e sem tarefa nova, quando não há o que contornar (mapa
 * sem chão, render fiel). Nunca rejeita: se algo falhar aqui, a pintura refaz
 * e mostra o erro dela.
 */
export function preaquecerContornoDoChao(lerMapa: () => MapData): Promise<boolean> {
  let map: MapData
  try {
    map = lerMapa()
    if (!vaiContornar(map)) return Promise.resolve(false)
  } catch {
    return Promise.resolve(false)
  }
  return new Promise((resolver) => {
    setTimeout(() => {
      try {
        // Só as peças lisas: a com material é do terreno, e a lista inteira guardaria um contorno que ninguém pede.
        buildFloorOutline(pecasLisas(map.floor), { step: map.floorStyle.sampleStep, clip: mapFloorClip(map) })
      } catch {
        // A primeira pintura chama a mesma função e trata o erro onde sempre tratou.
      }
      resolver(true)
    }, 0)
  })
}
