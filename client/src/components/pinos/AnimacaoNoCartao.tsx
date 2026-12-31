/** A ANIMAÇÃO DO LUGAR no cartão do pino: qual é, "Ver" em tela cheia e a bandeja ali mesmo. O resto das escolhas mora em Mais escolhas. */
import { useEffect, useId, useState } from 'react'
import { CenarioOverlay } from '../../cenario/CenarioOverlay'
import { aquecerNaFolga } from '../../cenario/lugares/aquecerNaFolga'
import { infoDoLugar } from '../../cenario/lugares/dados'
import { BandejaDeLugares } from '../../cenario/lugares/tela/BandejaDeLugares'
import { MiniDoLugar } from '../../cenario/lugares/tela/MiniDoLugar'
import { usarEscolhaDoLugar } from '../../cenario/lugares/tela/usarEscolhaDoLugar'
import { revelacaoDoPino } from '../../cenario/revelacao/doPino'
import { animacaoSugerida, cenarioParaElas } from '../../regras/pinos/lugarNoPino'
import type { Pin } from '../../types/map'
import type { MudarOPino } from './AparenciaDoPino'
import './animacaoNoCartao.css'

export interface AnimacaoNoCartaoProps {
  pin: Pin
  mudar: MudarOPino
  aberta: boolean
  aoAbrir: (aberta: boolean) => void
}

export function AnimacaoNoCartao({ pin, mudar, aberta, aoAbrir }: AnimacaoNoCartaoProps) {
  const bandejaId = useId()
  const [vendo, setVendo] = useState(false)
  const { cenario, image: imagem } = pin
  const combina = animacaoSugerida(pin)
  const { valor, escolher } = usarEscolhaDoLugar(cenario, combina, (novo) => mudar((p) => ({ ...p, cenario: novo })))
  const temLugar = valor !== 'nenhuma' && valor !== 'antes'
  // A mesma conta da jogadora: o que ela não veria aqui também não abre.
  const revelacao = cenario === undefined ? null : revelacaoDoPino({ ...pin, cenario: cenarioParaElas(pin) })
  // Antes de ele escolher: o "Ver" logo em seguida já acha a placa pronta.
  useEffect(() => aquecerNaFolga(), [])
  const nome = temLugar ? infoDoLugar(valor).nome : valor === 'antes' ? 'A moldura de antes' : 'Nenhuma: abre direto no cartão'
  const trocar = valor === 'nenhuma' ? 'Escolher' : 'Trocar'
  return (
    <div className="pn-animacao">
      <div className="pn-animacao__linha">
        {temLugar && (
          <span className="pn-animacao__mini">
            <MiniDoLugar id={valor} imagem={imagem} cor={cenario?.lugar?.cor} />
          </span>
        )}
        <span className="pn-animacao__nomes">
          <span className="pn-cartao__tipo">Animação do lugar</span>
          <span className="pn-animacao__nome">{nome}</span>
        </span>
        {revelacao !== null && (
          <button type="button" className="pn-animacao__bt" aria-label={`Ver a animação ${nome} em tela cheia`} onClick={() => setVendo(true)}>
            Ver
          </button>
        )}
        {/* A imagem do pino também tem um "Trocar" neste cartão: o nome diz qual é este. */}
        <button type="button" className="pn-animacao__bt" aria-label={aberta ? undefined : `${trocar} a animação do lugar`} aria-expanded={aberta} aria-controls={bandejaId} onClick={() => aoAbrir(!aberta)}>
          {aberta ? 'Pronto' : trocar}
        </button>
      </div>
      <div id={bandejaId} hidden={!aberta}>
        {aberta && (
          <BandejaDeLugares
            compacta
            valor={valor}
            combina={combina}
            imagem={imagem}
            cor={cenario?.lugar?.cor}
            moldura={pin.kind === 'exclamacao' || valor === 'antes' ? (imagem === null ? 'sem imagem' : 'pode') : undefined}
            aoEscolher={escolher}
          />
        )}
      </div>
      {vendo && revelacao !== null && <CenarioOverlay imagem={revelacao.imagem} nome={revelacao.nome} descricao={revelacao.descricao} lugar={revelacao.lugar} onFim={() => setVendo(false)} />}
    </div>
  )
}
