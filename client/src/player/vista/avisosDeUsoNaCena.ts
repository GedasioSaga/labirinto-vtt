/**
 * O AVISO DE QUE DÁ PARA USAR na tela da jogadora (23/12/2026): desenha o que o mestre mandou pronto em cada peça
 * (`avisoNaTela`, `regras/avisoDeUso.ts`), com a mesma camada do editor (`pixi/avisoDeUso/`). A peça sob a copa fechada,
 * que ela não vê, também não avisa.
 */
import { criarAvisosNoMapa, type AvisoNoMapa, type AvisosNoMapa, type ContextoDosAvisos } from '../../pixi/avisoDeUso/avisosNoMapa'
import type { MapData, RegionPoint } from '../../types/map'
import { prefersReducedMotion } from './constantes'
import { folhagemFechada } from './copasNaCena'

export interface AvisosDeUsoNaCena extends Omit<AvisosNoMapa, 'mostrar'> {
  mostrar(map: MapData, proprias: readonly string[], visao: readonly (readonly RegionPoint[])[]): void
}

export function criarAvisosDeUsoNaCena(contexto: Omit<ContextoDosAvisos, 'reducedMotion'>): AvisosDeUsoNaCena {
  const camada = criarAvisosNoMapa({ ...contexto, reducedMotion: prefersReducedMotion })
  return {
    ...camada,
    mostrar(map, proprias, visao) {
      const avisos: AvisoNoMapa[] = [
        ...map.props.flatMap((peca) => (peca.avisoNaTela === undefined ? [] : [{ alvo: { tipo: 'objeto' as const, peca }, aviso: peca.avisoNaTela }])),
        ...map.pins.flatMap((peca) => (peca.avisoNaTela === undefined ? [] : [{ alvo: { tipo: 'pino' as const, peca }, aviso: peca.avisoNaTela }])),
      ]
      const naFolhagem = avisos.length === 0 ? null : folhagemFechada(map, proprias, visao)
      // O (x, y) do objeto já é o meio dele, como o do pino é o pé.
      const coberta = ({ alvo: { peca } }: AvisoNoMapa): boolean => naFolhagem !== null && naFolhagem({ x: peca.x, y: peca.y })
      camada.mostrar(avisos.filter((aviso) => !coberta(aviso)), map.grid)
    },
  }
}
