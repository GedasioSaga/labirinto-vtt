/**
 * O CLIMA NA TELA DA JOGADORA (31/12/2026; saiu de `montarCena.ts`): a neblina, o Ambiente (chuva, neve...) e a ATMOSFERA, com o som dos três. Sai
 * tudo do recorte: a atmosfera chega só em números, o seco só das salas que ela recebeu, e o lugar do raio só quando o host diz que ela o vê.
 */
import type { Application, Container, Graphics } from 'pixi.js'
import { vetorDoVento } from '../../lib/ambiente'
import { ouvirRaios } from '../../lib/raiosNaTela'
import { criarSomDaAtmosfera } from '../../lib/sons/somDaAtmosfera'
import { criarSomDaChuva } from '../../lib/sons/somDaChuva'
import { atualizarAmbienteDoJogador, juntarNeblinaEAmbiente } from '../../pixi/ambienteDoJogador'
import { criarAtmosferaNoPalco, type AtmosferaNoPalco } from '../../pixi/atmosfera/atmosferaNoPalco'
import { altosDaNevoa } from '../../pixi/atmosfera/nevoaBaixa'
import type { criarDesenhoSobPedido } from '../../pixi/desenhoSobPedido'
import { aquecerAmbiente, createAmbienteRenderer, type AmbienteRenderer } from '../../pixi/drawAmbiente'
import { createNeblinaRenderer, type NeblinaRenderer } from '../../pixi/drawNeblina'
import { quantoAbafa } from '../../regras/atmosfera/abafado'
import { ventoNaCena } from '../../regras/atmosfera/noClima'
import type { FloorPiece, MapData } from '../../types/map'
import { prefersReducedMotion } from './constantes'

export interface PedidoDoClima {
  readonly modoLeve: boolean
  /** "Efeitos do mapa" ligado. */
  readonly efeitos: boolean
  /** As peças do terreno que esta tela desenha; ausente = nenhuma. */
  readonly floor: FloorPiece[] | undefined
  readonly minhas: readonly string[]
}

export interface ClimaNaCena {
  readonly atmosfera: AtmosferaNoPalco
  readonly atualizar: (recorte: MapData, pedido: PedidoDoClima) => void
}

export function montarClimaNaCena({ app, el, world, desenho, chaoMolhadoMask }: {
  readonly app: Application
  readonly el: HTMLElement
  readonly world: Container
  readonly desenho: ReturnType<typeof criarDesenhoSobPedido>
  readonly chaoMolhadoMask: Graphics
}): { readonly neblina: NeblinaRenderer; readonly ambiente: AmbienteRenderer; readonly clima: ClimaNaCena } {
  const movimento = { ticker: desenho.relogio, reducedMotion: prefersReducedMotion }
  const soNeblina = createNeblinaRenderer(app.renderer, movimento, {
    aoMudar: (estado) => {
      el.dataset.neblina = estado.ligada ? (estado.movendo ? 'andando' : 'parada') : 'desligada'
      el.dataset.neblinaMascara = estado.mascara
    },
  })
  // O som da chuva segue o volume e o mudo da mesa deste jogador.
  const [daChuva, daAtmosfera] = [criarSomDaChuva(), criarSomDaAtmosfera()]
  // O chão secando pede um quadro a cada tanto (`pedir`), sem desenhar todo quadro.
  const ambiente = createAmbienteRenderer(app.renderer, { ...movimento, pedir: () => desenho.pedir() }, {
    aoMudar: (estado) => {
      el.dataset.ambiente = estado.ligado ? (estado.movendo ? 'andando' : 'parado') : 'desligado'
      el.dataset.ambienteInstancias = estado.instancias
    },
    som: daChuva,
  })
  ambiente.chao.mask = chaoMolhadoMask
  // O shader compila já, em segundo plano, e não no primeiro desenho (no protótipo travava 721 ms).
  void aquecerAmbiente(app.renderer)
  const atmosfera = criarAtmosferaNoPalco({ renderer: app.renderer, mundo: world, relogio: desenho.relogio, semMovimento: prefersReducedMotion, tela: app.canvas, el, alfaDaTinta: 1, casaProtege: 1 })
  const juntas = juntarNeblinaEAmbiente(soNeblina, ambiente, atmosfera)
  const pararDeOuvir = ouvirRaios(atmosfera.raio)
  const neblina: NeblinaRenderer = {
    ...juntas,
    destruir() {
      pararDeOuvir()
      daAtmosfera.destruir()
      juntas.destruir()
    },
  }

  let ultimo: { readonly recorte: MapData; readonly pedido: PedidoDoClima } | null = null
  function chover(): void {
    if (ultimo === null) return
    const { recorte, pedido: { modoLeve, efeitos, floor } } = ultimo
    const n = atmosfera.numeros()
    atualizarAmbienteDoJogador(ambiente, neblina, recorte, !modoLeve, !modoLeve && efeitos, floor, n)
    daAtmosfera.atualizar(n, ventoNaCena(recorte).forca / 100)
  }
  atmosfera.ligar({ aoMudar: chover, aoTrovejar: daAtmosfera.trovao })

  return {
    neblina,
    ambiente,
    clima: {
      atmosfera,
      atualizar(recorte, pedido) {
        ultimo = { recorte, pedido }
        atmosfera.definir(recorte.atmosferaNaTela ?? null, {
          id: recorte.id, largura: recorte.width * recorte.grid, altura: recorte.height * recorte.grid, grid: recorte.grid,
          vento: vetorDoVento(ventoNaCena(recorte)), efeitos: pedido.efeitos && !pedido.modoLeve,
        })
        chover()
        atmosfera.setAbrigo(ambiente.seco(), altosDaNevoa(recorte))
        const abafa = quantoAbafa(recorte, pedido.minhas)
        atmosfera.setAbafado(abafa)
        // Sem atmosfera, a chuva do mestre soa dentro de casa como sempre soou.
        daChuva.abafar(recorte.atmosferaNaTela === undefined ? 0 : abafa)
        daAtmosfera.abafar(abafa)
        atmosfera.setOuvidos(recorte.tokens.filter((t) => pedido.minhas.includes(t.id)))
      },
    },
  }
}
