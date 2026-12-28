import { criarMedidorDasViagens } from '../../lib/veiculo/medidorDasViagens'
import { veiculosComPorta } from '../../lib/veiculo/mapaDeDentro'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import type { HostScene, HostWorld } from '../hostSession'

/**
 * A VIAGEM NA VISÃO DE JOGADOR (28/12/2026): o passo do teste mora na camada da janela, e o vigia da mesa
 * (`doApp/vigiaDaViagem.tsx`) não o vê. Aqui a mesma conta corre sobre o mundo do teste: quem pilota na janela faz o veículo
 * andar para quem está lá dentro, só na janela.
 *
 * O veículo que o mestre mexe já vem medido em `HostScene.viagem`, com o desfazer de fora: o passo dele não conta de novo.
 */

export interface ContextoDaViagemDeTeste {
  /** O veículo parou ou mudou de ritmo sozinho: a ponte de agora difunde. */
  avisar: () => void
  esperar: (ms: number, rodar: () => void) => () => void
  agora: () => number
}

export interface ViagemDeTeste {
  /** O mundo do teste com o que as cenas de dentro sentem pelos passos do teste. Nada andando = o mesmo mundo. `mesa`: sem o teste. */
  noMundo(mundo: HostWorld, mesa: HostWorld): HostWorld
}

const cenasDe = (mundo: HostWorld): HostScene[] => [mundo.open, ...mundo.background]
const emTexto = (lista: ReadonlyMap<string, ViagemDaCena>): string => JSON.stringify([...lista])

export function criarViagemDeTeste(ctx: ContextoDaViagemDeTeste): ViagemDeTeste {
  const medidor = criarMedidorDasViagens()
  /** Onde a mesa tem cada veículo, na última olhada. */
  let naMesa = new Map<string, string>()
  /** A mesma referência enquanto nada muda: a sessão compara por ela. */
  let porCena: ReadonlyMap<string, ViagemDaCena> = new Map()
  let pararDeEsperar: (() => void) | null = null

  function medir(mundo: HostWorld, mesa: HostWorld): void {
    const antes = naMesa
    naMesa = new Map(veiculosComPorta(cenasDe(mesa)).map(({ cena, token }) => [token.id, `${cena.sceneId}|${token.x}|${token.y}`]))
    const agora = ctx.agora()
    const medidas = medidor.olhar(cenasDe(mundo), agora, ({ id }) => antes.get(id) === naMesa.get(id))
    if (emTexto(medidas.porCena) !== emTexto(porCena)) porCena = medidas.porCena
    pararDeEsperar?.()
    pararDeEsperar = medidas.conferirEm === null ? null : ctx.esperar(Math.max(0, medidas.conferirEm - agora), ctx.avisar)
  }

  const comViagem = (cena: HostScene): HostScene => {
    const doTeste = cena.sceneId === null ? undefined : porCena.get(cena.sceneId)
    return doTeste === undefined || (cena.viagem !== undefined && cena.viagem.ritmo >= doTeste.ritmo) ? cena : { ...cena, viagem: doTeste }
  }

  return {
    noMundo(mundo, mesa) {
      medir(mundo, mesa)
      return porCena.size === 0 ? mundo : { ...mundo, open: comViagem(mundo.open), background: mundo.background.map(comViagem) }
    },
  }
}
