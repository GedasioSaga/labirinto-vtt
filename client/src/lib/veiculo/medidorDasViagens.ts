/**
 * O MEDIDOR DAS VIAGENS (28/12/2026): pela posição de cada veículo com mapa de dentro, agora e na última olhada, diz quais
 * andam e o que cada cena de dentro sente. Só a conta: quem chama dá as cenas e a hora, e marca a próxima olhada.
 * Quem chama: `doApp/vigiaDaViagem.tsx` (a mesa) e `net/visaoDeTeste/viagemDeTeste.ts` (a janela da Visão de jogador).
 */
import { comPasso, medir, ritmoQueVale, VEICULO_PARADO, viagemDaCena, viagemDe, type MedidaDoVeiculo, type RitmoDoVeiculo, type ViagemDaCena } from '../../regras/veiculo/viagem'
import type { Token } from '../../types/map'
import { cenasDeDentro, veiculosComPorta, type CenaDaAventura } from './mapaDeDentro'

interface VeiculoVisto {
  readonly cena: string
  readonly x: number
  readonly y: number
  readonly medida: MedidaDoVeiculo
}

export interface ViagensMedidas {
  /** O ritmo que vale para cada veículo, pelo id da ficha. O parado não está na lista. */
  readonly ritmos: ReadonlyMap<string, RitmoDoVeiculo>
  /** O que cada cena de dentro sente, pelo id dela. */
  readonly porCena: ReadonlyMap<string, ViagemDaCena>
  /** Quando olhar de novo mesmo sem ninguém mexer em nada: é assim que a parada sai. `null` = nada mais muda sozinho. */
  readonly conferirEm: number | null
}

export interface MedidorDasViagens {
  /** `conta`: a mudança de lugar deste veículo desde a última olhada é viagem (e não um desfazer, por exemplo). */
  olhar(cenas: readonly CenaDaAventura[], agora: number, conta: (veiculo: Token) => boolean): ViagensMedidas
}

export function criarMedidorDasViagens(): MedidorDasViagens {
  let vistos = new Map<string, VeiculoVisto>()
  return {
    olhar(cenas, agora, conta) {
      const deAgora = new Map<string, VeiculoVisto>()
      const ritmos = new Map<string, RitmoDoVeiculo>()
      const porCena = new Map<string, ViagemDaCena>()
      let conferirEm: number | null = null
      for (const { cena, token } of veiculosComPorta(cenas)) {
        if (cena.sceneId === null) continue
        const antes = vistos.get(token.id)
        const casas = antes?.cena === cena.sceneId && conta(token) ? Math.hypot(token.x - antes.x, token.y - antes.y) / cena.map.grid : 0
        const comOPasso = casas > 0 ? comPasso(antes?.medida ?? VEICULO_PARADO, casas, agora) : (antes?.medida ?? VEICULO_PARADO)
        const { medida, conferirEm: volta } = medir(comOPasso, agora)
        if (volta !== null) conferirEm = Math.min(conferirEm ?? volta, volta)
        deAgora.set(token.id, { cena: cena.sceneId, x: token.x, y: token.y, medida })
        const viagem = token.veiculo?.viagem
        const ritmo = ritmoQueVale(viagemDe(viagem).modo, medida.ritmo)
        if (ritmo === 0) continue
        ritmos.set(token.id, ritmo)
        const sente = viagemDaCena(viagem, medida.ritmo)
        if (sente !== null) for (const dentro of cenasDeDentro(cenas, cena.sceneId, token)) porCena.set(dentro, sente)
      }
      vistos = deAgora
      return { ritmos, porCena, conferirEm }
    },
  }
}
