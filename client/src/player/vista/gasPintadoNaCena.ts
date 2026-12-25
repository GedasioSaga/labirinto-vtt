import { Graphics } from 'pixi.js'
import type { Prop } from '../../types/map'
import type { GasDaCena } from '../../types/mapa/gas'
import { criarPerigosDasSalas, malhasDoGas, type DependenciasDoGas, type OlhoNoGas, type PedidoDoPuxao } from '../../pixi/gasDoPerigo'
import { casasQueSairam, ehRalo, pedacosDoPuxao, RALO_ALCANCE } from '../../regras/ralo'

/** O que a camada do gás lê do recorte além do gás (o puxão do ralo). */
export interface ModoDoGasPintado {
  animar: boolean
  leve: boolean
  olhos?: readonly OlhoNoGas[]
  /** Os objetos do recorte: os ralos que ela vê dão o ponto do puxão. */
  props?: readonly Prop[]
  /** A cena do recorte: o gás de outra cena nunca anda para um ralo daqui. */
  cena?: string
}

/** A camada do gás pintado na cena do jogador: só repinta quando o desenho do recorte ou os olhos mudam. */
export interface GasPintadoNaCena {
  /** `olhos`: as fichas dela (os olhares da visão); a que está numa casa do gás o abre em 2 casas. */
  atualizar: (gas: GasDaCena | undefined, grid: number, modo: ModoDoGasPintado) => void
}

/** O que foi desenhado por último, para achar as casas que deixaram de vir. */
interface Desenhado {
  gas: GasDaCena | undefined
  piso: number
  cena: string | undefined
  /** As chaves das malhas desenhadas (mudam quando as casas mudam). */
  casas: string
}

/**
 * O PUXÃO DO RALO na jogadora (R5, `pixi/puxaoDoGas.ts`): só as casas que DEIXARAM de vir no recorte (nada novo vai
 * ao fio), e só as que ficam a até o alcance máximo de um ralo que ela vê no andar. Sem ralo à vista, a casa some na
 * hora, como antes: a borracha do mestre, a válvula que desliga o gás e a troca de andar não viram puxão. A casa que
 * passa a vir (ela viu mais do mapa, ou o ralo parou) entra na hora: explorar não pode parecer o gás voltando.
 */
function puxaoDaJogadora(antes: Desenhado | null, gas: GasDaCena | undefined, piso: number, modo: ModoDoGasPintado): PedidoDoPuxao | undefined {
  if (antes === null || !modo.animar || modo.leve || antes.piso !== piso || antes.cena !== modo.cena) return undefined
  const ralos = (modo.props ?? []).filter((p) => ehRalo(p) && (p.piso ?? 0) === piso).map((p) => ({ x: p.x, y: p.y }))
  if (ralos.length === 0) return undefined
  const saiu = casasQueSairam(antes.gas, gas, piso)
  const partes = pedacosDoPuxao(saiu, piso, ralos, RALO_ALCANCE.maximo).map((p) => ({ sentido: 'saida' as const, ponto: p.ponto, malhas: malhasDoGas(p.casas, piso) }))
  return partes.length === 0 ? undefined : { partes }
}

/**
 * GÁS PINTADO na tela do jogador (Perigo › Gás, `types/mapa/gas.ts`), num
 * módulo ao lado do `montarCena.ts`. Só as casas do recorte dele
 * (`lib/nevoa/gasParaJogador.ts`: as que ele conhece, do andar do grupo, sem o
 * gás oculto), com a mesma fumaça do mestre (`pixi/gasDoPerigo.ts`: a máscara
 * nasce aqui das casas que chegaram), sob a máscara da visão de agora (a mesma
 * da zona de perigo): ele vê o gás só onde enxerga, e o vazamento da borda
 * também. A ficha dela numa casa do gás abre o olho de 2 casas (o mestre não
 * tem olho: vê o gás inteiro).
 *
 * Quem chama põe `gasPintadoMask` e `gasPintadoContainer` nas faixas de mesmo
 * nome (`FAIXAS_JOGADOR` em `lib/camadas/ordem.ts`) e chama `atualizar` no redesenho.
 */
export function montarGasPintadoNaCena(el: HTMLElement, dep: DependenciasDoGas, mascaraDaVisao: Graphics) {
  const perigos = criarPerigosDasSalas(dep)
  const gasPintadoMask = new Graphics(mascaraDaVisao.context)
  perigos.recortada.mask = gasPintadoMask
  perigos.camada.label = 'gasPintado'
  let chave: string | null = null
  let desenhado: Desenhado | null = null

  const gasPintado: GasPintadoNaCena = {
    atualizar(gas, grid, modo) {
      // O recorte já vem só com o andar do grupo: o andar desenhado é o das casas que chegaram.
      const piso = gas?.gases[0]?.casas[0]?.piso ?? desenhado?.piso ?? 0
      const malhas = malhasDoGas(gas, piso)
      const olhos = malhas.length === 0 ? [] : (modo.olhos ?? [])
      const ondeOlham = olhos.map((o) => `${Math.round(o.x)},${Math.round(o.y)}`).join(' ')
      const casas = malhas.map((m) => m.chave).join(';')
      const nova = `${grid}|${modo.animar}|${modo.leve}|${ondeOlham}|${casas}|${malhas.map((m) => m.nuvem ?? '').join(',')}`
      if (nova === chave) return
      chave = nova
      // Só os olhos andaram: o gás é o mesmo, nada a puxar.
      const puxao = desenhado?.casas === casas ? undefined : puxaoDaJogadora(desenhado, gas, piso, modo)
      desenhado = { gas, piso, cena: modo.cena, casas }
      perigos.desenhar({ areas: [], malhas, grid, olhos, animar: modo.animar, leve: modo.leve, ...(puxao === undefined ? {} : { puxao }) })
      el.dataset.gasPintado = String(malhas.length)
    },
  }
  return { gasPintadoMask, gasPintadoContainer: perigos.camada, gasPintado }
}
