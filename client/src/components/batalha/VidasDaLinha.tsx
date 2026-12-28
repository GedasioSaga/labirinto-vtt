import type { VidaNaLinha } from '../../lib/batalha/registro'
import './registroFixo.css'

/**
 * O HP e o Escudo, antes e depois, de cada ficha que a linha do registro mudou: "Ilo HP 450 → 190". Uma peça só para o
 * registro da faixa e o da mesa encostada (que também abre em janela à parte, sem a folha da faixa).
 */
export function VidasDaLinha({ vidas }: { vidas: readonly VidaNaLinha[] }) {
  return (
    <span className="bt-registro__vidas">
      {vidas.map((vida, indice) => (
        <span key={`${indice}-${vida.nome}-${vida.rotulo}`} className="bt-registro__vida" data-sentido={vida.para < vida.de ? 'desceu' : 'subiu'}>
          {vida.nome} {vida.rotulo}{' '}
          <b>
            {vida.de} → {vida.para}
          </b>
        </span>
      ))}
    </span>
  )
}
