/** A ANIMAÇÃO DO LUGAR na aba "O que acontece": a mesma seção da ficha de antes, com a que combina com este pino. */
import { CenarioSection } from '../../cenario/CenarioSection'
import { animacaoSugerida, podeTerLugar } from '../../regras/pinos/lugarNoPino'
import type { Pin } from '../../types/map'
import type { MudarOPino } from './AparenciaDoPino'
import { Bloco } from './pecas'

export function AnimacaoDoPino({ pin, mudar }: { pin: Pin; mudar: MudarOPino }) {
  if (!podeTerLugar(pin)) return null
  return (
    <Bloco nome="Animação do lugar">
      <CenarioSection
        cenario={pin.cenario}
        imagem={pin.image}
        nome={pin.nome}
        descricao={pin.description}
        combina={animacaoSugerida(pin)}
        comMoldura={pin.kind === 'exclamacao'}
        pinId={pin.id}
        onChange={(cenario, chave) => mudar((p) => ({ ...p, cenario }), chave === undefined ? undefined : `pino-lugar-${chave}:${pin.id}`)}
      />
    </Bloco>
  )
}
