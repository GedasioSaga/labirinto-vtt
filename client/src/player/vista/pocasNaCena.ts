import { Container, Graphics } from 'pixi.js'
import { desenharPocas } from '../../pixi/pocasDoMapa'
import type { Poca } from '../../types/mapa/pocas'

/** A camada das poças na cena do jogador: só repinta quando o desenho do recorte muda. */
export interface PocasNaCena {
  atualizar: (pocas: readonly Poca[] | undefined, grid: number) => void
}

/** O que muda o desenho (o id do recorte é da ordem do envio e não conta). */
function chaveDoDesenho(pocas: readonly Poca[] | undefined, grid: number): string {
  if (pocas === undefined) return `${grid}|`
  return `${grid}|${pocas.map((p) => `${p.x},${p.y},${p.raio},${p.liquido},${p.cor ?? ''}`).join(';')}`
}

/**
 * POÇAS DE LÍQUIDO na tela do jogador (`types/mapa/pocas.ts`), num módulo ao
 * lado do `montarCena.ts` (o Passo 0 do plano das mecânicas: camada nova não
 * entra dentro dele). Só as poças do recorte dele (`lib/nevoa/pocasParaJogador.ts`:
 * as que ele conhece, sem as escondidas), sob a máscara do conhecido como os
 * objetos, e sob a névoa do lembrado, que as escurece. O desenho é o mesmo do
 * editor (`pixi/pocasDoMapa.ts`), parado: nada anda no ticker.
 *
 * Quem chama põe `pocasMask` e `pocasContainer` nas faixas de mesmo nome
 * (`FAIXAS_JOGADOR` em `lib/camadas/ordem.ts`) e chama `atualizar` no redesenho.
 */
export function montarPocasNaCena(el: HTMLElement, knownMask: Graphics) {
  const pocasMask = new Graphics(knownMask.context)
  const pocasContainer = new Container()
  pocasContainer.label = 'pocas'
  pocasContainer.eventMode = 'none'
  pocasContainer.interactiveChildren = false
  const corpo = new Graphics()
  pocasContainer.addChild(corpo)
  pocasContainer.mask = pocasMask
  let chave: string | null = null

  const pocas: PocasNaCena = {
    atualizar(lista, grid) {
      const nova = chaveDoDesenho(lista, grid)
      if (nova === chave || corpo.destroyed) return
      chave = nova
      desenharPocas(corpo, lista, { grid })
      el.dataset.pocas = String(lista?.length ?? 0)
    },
  }
  return { pocasMask, pocasContainer, pocas }
}
