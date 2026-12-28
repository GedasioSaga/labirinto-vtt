import { useId } from 'react'
import { soVaiONome, type LigacaoComVerbete } from '../../regras/reveladoNoPino'
import { revelarPeloMapa, usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { Botao } from '../grimorio/Botao'

interface RevelarNoMapaProps {
  fonte: LigacaoComVerbete
  rotulo: string
  /** O rótulo quando vai só o nome. */
  rotuloDoNome?: string
}

/** O "Revelar" das fichas do mapa, com a linha do que os jogadores passam a ler, antes do clique. */
export function RevelarNoMapa({ fonte, rotulo, rotuloDoNome = rotulo }: RevelarNoMapaProps) {
  const linhaId = useId()
  const partes = usePreludioNaMesa((estado) => estado.oQueVai?.([fonte]) ?? '')
  return (
    <>
      <Botao variante="latao" tamanho="p" aria-describedby={partes === '' ? undefined : linhaId} onClick={() => void revelarPeloMapa([fonte])}>
        {soVaiONome(partes) ? rotuloDoNome : rotulo}
      </Botao>
      {partes !== '' && (
        <p id={linhaId} className="lb-pino-ligado__ajuda">
          Vai: {partes}
        </p>
      )}
    </>
  )
}
