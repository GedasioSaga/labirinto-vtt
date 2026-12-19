import { Graphics } from 'pixi.js'
import type { GasDaCena } from '../../types/mapa/gas'
import { criarPerigosDasSalas, malhasDoGas, type DependenciasDoGas, type OlhoNoGas } from '../../pixi/gasDoPerigo'

/** A camada do gás pintado na cena do jogador: só repinta quando o desenho do recorte ou os olhos mudam. */
export interface GasPintadoNaCena {
  /** `olhos`: as fichas dela (os olhares da visão); a que está numa casa do gás o abre em 2 casas. */
  atualizar: (gas: GasDaCena | undefined, grid: number, modo: { animar: boolean; leve: boolean; olhos?: readonly OlhoNoGas[] }) => void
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

  const gasPintado: GasPintadoNaCena = {
    atualizar(gas, grid, modo) {
      // O recorte já vem só com o andar do grupo: o andar desenhado é o das casas que chegaram.
      const piso = gas?.gases[0]?.casas[0]?.piso ?? 0
      const malhas = malhasDoGas(gas, piso)
      const olhos = malhas.length === 0 ? [] : (modo.olhos ?? [])
      const ondeOlham = olhos.map((o) => `${Math.round(o.x)},${Math.round(o.y)}`).join(' ')
      const nova = `${grid}|${modo.animar}|${modo.leve}|${ondeOlham}|${malhas.map((m) => m.chave).join(';')}`
      if (nova === chave) return
      chave = nova
      perigos.desenhar({ areas: [], malhas, grid, olhos, animar: modo.animar, leve: modo.leve })
      el.dataset.gasPintado = String(malhas.length)
    },
  }
  return { gasPintadoMask, gasPintadoContainer: perigos.camada, gasPintado }
}
