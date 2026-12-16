import { Graphics } from 'pixi.js'
import type { GasDaCena } from '../../types/mapa/gas'
import { criarPerigosDasSalas, malhasDoGas, type DependenciasDoGas } from '../../pixi/gasDoPerigo'

/** A camada do gás pintado na cena do jogador: só repinta quando o desenho do recorte muda. */
export interface GasPintadoNaCena {
  atualizar: (gas: GasDaCena | undefined, grid: number, modo: { animar: boolean; leve: boolean }) => void
}

/**
 * GÁS PINTADO na tela do jogador (Perigo › Gás, `types/mapa/gas.ts`), num
 * módulo ao lado do `montarCena.ts`. Só as casas do recorte dele
 * (`lib/nevoa/gasParaJogador.ts`: as que ele conhece, do andar do grupo, sem o
 * gás oculto), com o mesmo desenho do gás da zona de perigo (`pixi/gasDoPerigo.ts`),
 * sob a máscara da visão de agora (a mesma da zona de perigo): ele vê o gás só
 * onde enxerga.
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
      const nova = `${grid}|${modo.animar}|${modo.leve}|${malhas.map((m) => m.chave).join(';')}`
      if (nova === chave) return
      chave = nova
      perigos.desenhar({ areas: [], malhas, grid, animar: modo.animar, leve: modo.leve })
      el.dataset.gasPintado = String(malhas.length)
    },
  }
  return { gasPintadoMask, gasPintadoContainer: perigos.camada, gasPintado }
}
