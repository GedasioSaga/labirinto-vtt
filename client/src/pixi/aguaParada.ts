import { Ticker, type Container } from 'pixi.js'
import { quedasDoAndar } from '../lib/agua/cachoeiraNoRelevo'
import { secosDasAguas } from '../lib/agua/comporta'
import { entornoDaAgua } from '../lib/agua/entorno'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { pecasLisas } from '../lib/terrenoDoChao'
import { relevosDoMapa, soORelevo } from '../regras/relevo/dePe'
import type { MapData } from '../types/map'
import { criarAguaDoMapa, type AguaDoMapa } from './aguaDoMapa'
import { criarAreiaDoFundoNoMapa } from './areiaDoFundoNoMapa'
import { criarCachoeiraDoMapa } from './cachoeiraDoMapa'

/**
 * A ÁGUA DE UM MAPA, PARADA (saiu de `andarDeBaixo/cenaDoAndar.ts` em 28/12/2026): os rios, lagos e mares com a areia
 * deles, e a areia pintada no mar do fundo. Para o que não é o palco de agora: o andar visto de cima, o Exportar imagem e a
 * miniatura da cena. O relógio só dela nunca começa.
 */
export interface AguaParada {
  /** A areia do mar do fundo da cena: embaixo de todo o Chão. */
  readonly fundo: Container
  readonly agua: Container
  readonly sobreAsPontes: Container
  /** As cachoeiras do relevo: acima da pedra dele. */
  readonly quedas: Container
  /** O campo ainda se faz: a água não apareceu. */
  readonly falta: () => boolean
  readonly destruir: () => void
}

type Placa = Parameters<typeof criarAguaDoMapa>[0]['renderer']

/** `mapa`: o de um piso só, já sem o que não pode aparecer. `null` = não tem água nem areia à vista. */
export function criarAguaParada(renderer: Placa, mapa: MapData, cena: string): AguaParada | null {
  const camadas = contextoDeCamadas(mapa)
  if (!camadas.mestreVe('chao')) return null
  const parada = { renderer, ticker: new Ticker(), pedir: () => undefined, reducedMotion: () => true }
  const areia = criarAreiaDoFundoNoMapa(parada)
  areia.mostrar(mapa, { aVista: true })
  const agua = criarAguaDoMapa(parada)
  const cachoeira = criarCachoeiraDoMapa({ ...parada, jogador: false, doRelevo: true })
  const aguas = mapa.aguas ?? []
  const quedas = camadas.mestreVe('terreno') ? quedasDoAndar(relevosDoMapa(soORelevo(mapa)).at(0), mapa.grid, mapa.aguas) : []
  if (aguas.length > 0) {
    agua.setMargem(mapa.bordas?.margem)
    agua.setSecos(secosDasAguas(aguas, mapa.props, mapa.grid))
    agua.setPontes(camadas.mestreVe('objetos') ? mapa.props : undefined)
    const entorno = entornoDaAgua({
      largura: mapa.width * mapa.grid,
      altura: mapa.height * mapa.grid,
      regioes: mapa.regions,
      ocultas: mapa.hiddenLayers,
      chao: pecasLisas(mapa.floor),
      passo: mapa.floorStyle.sampleStep,
      props: mapa.props,
    })
    agua.atualizar({ cena, aguas, grid: mapa.grid, entorno })
    cachoeira.atualizar({ cena, aguas, quedas, abismos: undefined, piso: 0, grid: mapa.grid })
  }
  const destruir = (): void => {
    agua.destruir()
    cachoeira.destruir()
    areia.agua.destruir()
  }
  const comAreia = areia.mostrando()
  if (aguas.length === 0 && !comAreia) {
    destruir()
    return null
  }
  const semCampo = (a: AguaDoMapa): boolean => a.medidas.campos === 0
  return {
    fundo: areia.agua.camada,
    agua: agua.camada,
    sobreAsPontes: agua.camadaSobreAsPontes,
    quedas: cachoeira.camada,
    falta: () => (aguas.length > 0 && semCampo(agua)) || (quedas.length > 0 && cachoeira.medidas.cortinas === 0) || (comAreia && semCampo(areia.agua)),
    destruir,
  }
}

/** O campo de um mapa grande leva até ~1 s; passou disto, a imagem sai sem a água em vez de ficar presa. */
const ESPERA_MAXIMA_MS = 8000
const PASSO_DA_ESPERA_MS = 16

/** A água da imagem, já pronta para o `extract`. */
export async function aguaProntaParaImagem(renderer: Placa, mapa: MapData, cena: string): Promise<AguaParada | null> {
  const agua = criarAguaParada(renderer, mapa, cena)
  const ate = performance.now() + ESPERA_MAXIMA_MS
  while (agua?.falta() === true && performance.now() < ate) await new Promise((pronto) => setTimeout(pronto, PASSO_DA_ESPERA_MS))
  return agua
}
