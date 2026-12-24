import type { ReactNode } from 'react'
import { fraseDeQuemNaoOuviu, type FalhaNaMesa } from '../../../lib/sons/aoVivo/naoTocouNaMesa'
import { useSonsNaMesaStore } from '../../../stores/sonsNaMesaStore'

/*
 * O QUE NÃO VALE AGORA, na página Sons (24/12/2026): o controle parado mostra ali o motivo e o que resolve. Com tudo
 * valendo, nada disto aparece.
 */

const SEM_FALHA: readonly FalhaNaMesa[] = []

/** Sem sala, o som sai só do computador do mestre. `abrirSala`: o "Abrir mesa online"; a janela dos sons não o tem. */
export function SalaFechadaNosSons({ abrirSala }: { abrirSala?: ReactNode }) {
  const salaAberta = useSonsNaMesaStore((estado) => estado.salaAberta)
  if (salaAberta) return null
  return (
    <div className="lb-sons__sala-fechada">
      <p className="lb-sons__nota lb-sons__nota--latao">Sala fechada: só você ouve.</p>
      {abrirSala}
    </div>
  )
}

/** Embaixo da linha do som: em que telas o último toque não soou e, com ele soando, a troca do Repetir que só vale depois. */
export function AvisosDaLinha({ somId, loop, loopDoToque }: { somId: string; loop: boolean; loopDoToque: boolean | undefined }) {
  const naoOuviram = fraseDeQuemNaoOuviu(useSonsNaMesaStore((estado) => estado.naoTocou[somId]) ?? SEM_FALHA)
  const repetirDepois = loopDoToque !== undefined && loopDoToque !== loop
  if (naoOuviram === null && !repetirDepois) return null
  return (
    <div className="lb-efeito__avisos" role="status">
      {naoOuviram !== null && <p className="lb-sons__nota lb-sons__nota--erro">{naoOuviram}</p>}
      {repetirDepois && <p className="lb-sons__nota lb-sons__nota--latao">Repetir {loop ? 'ligado' : 'desligado'}: vale no próximo toque.</p>}
    </div>
  )
}
