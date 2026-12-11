/**
 * AS CHAVES DOS AJUSTES DA MIRA (D8): a Surpresa (fora do contra-ataque) e o Perfurante, com o quanto perfura e o texto
 * do que ele faz. Saiu de `MiraDoGolpe.tsx` no corte da Fase 3: o estado continua na mira, que passa o que as chaves
 * mostram e ouve o que elas mudam.
 */

import { MULTIPLICADOR_DA_SURPRESA, PERFURACAO_MAX } from '../../../lib/batalha/combate'
import { formatarNumero, textoDoPerfurante } from '../dadosDoMenu'

export interface ChavesDosAjustesProps {
  idBase: string
  /** Contra-ataque (Q6): sem Surpresa. */
  contra: boolean | undefined
  surpresa: boolean
  perfurante: boolean
  perfuracaoTexto: string
  /** A porcentagem lida do texto (1 a 100); `null` = torta. */
  perfuracao: number | null
  onSurpresa: (ligada: boolean) => void
  onPerfurante: (ligado: boolean) => void
  onPerfuracaoTexto: (texto: string) => void
}

export function ChavesDosAjustes({ idBase, contra, surpresa, perfurante, perfuracaoTexto, perfuracao, onSurpresa, onPerfurante, onPerfuracaoTexto }: ChavesDosAjustesProps) {
  return (
    <div className="bt-npc__chaves">
      {!contra && (
        <label className="bt-chave">
          <input type="checkbox" role="switch" checked={surpresa} onChange={(evento) => onSurpresa(evento.target.checked)} />
          <span className="bt-chave__trilho" aria-hidden="true" />
          Surpresa <small>×{formatarNumero(MULTIPLICADOR_DA_SURPRESA)}, sem reação</small>
        </label>
      )}
      <span className="bt-perfura">
        <label className="bt-chave">
          <input type="checkbox" role="switch" checked={perfurante} aria-describedby={`${idBase}-perfura`} onChange={(evento) => onPerfurante(evento.target.checked)} />
          <span className="bt-chave__trilho" aria-hidden="true" />
          Perfurante
        </label>
        {perfurante && (
          <label className="bt-perfura__quanto">
            <span className="bt-sr">Quanto perfura, em %</span>
            <input
              className="bt-num"
              inputMode="numeric"
              maxLength={3}
              value={perfuracaoTexto}
              aria-invalid={perfuracao === null ? true : undefined}
              aria-describedby={`${idBase}-perfura`}
              onFocus={(evento) => evento.target.select()}
              onChange={(evento) => onPerfuracaoTexto(evento.target.value)}
            />
            <span aria-hidden="true">%</span>
          </label>
        )}
        <small id={`${idBase}-perfura`} className="bt-perfura__texto">
          {!perfurante ? textoDoPerfurante(PERFURACAO_MAX) : perfuracao === null ? 'de 1 a 100%: quanto vai direto no HP' : textoDoPerfurante(perfuracao)}
        </small>
      </span>
    </div>
  )
}
