import { useId, useState } from 'react'
import type { RespostaDaQueda } from '../../lib/batalha/combate'
import type { QuedaNaTela, TecnicaNaQueda } from './dadosDaQueda'
import './batalha.css'
import './combate.css'
import './perguntaDaQueda.css'

/**
 * A HORA DA QUEDA (a peça "De pé"): "Você caiu. Ativar X?", com o preço, o dado e os turnos escritos, e "Cair". A mesma
 * caixa na tela do jogador, na do mestre (pelo NPC) e no site. A mesa não trava: quem não responde até o fim da vez dele
 * cai. Sem poder pagar, o Ativar fica apagado com o motivo.
 */

const NAO_SAIU = 'Não saiu: sem conexão com o mestre, ou a pergunta já fechou.'

function LinhasDaTecnica({ tecnica }: { tecnica: TecnicaNaQueda }) {
  return (
    <dl className="bt-queda__linhas">
      {tecnica.linhas.map((linha) => (
        <div key={linha.rotulo} className="bt-queda__linha">
          <dt>{linha.rotulo}</dt>
          <dd>{linha.texto}</dd>
        </div>
      ))}
    </dl>
  )
}

function UmaQueda({ item, onResponder }: { item: QuedaNaTela; onResponder: (pedido: RespostaDaQueda) => boolean }) {
  const id = useId()
  const [erro, setErro] = useState<string | null>(null)
  const { tokenId, tecnicas } = item
  const unica = tecnicas.length === 1 ? tecnicas[0] : undefined
  const responder = (cartaoId: string | null) => setErro(onResponder({ tokenId, cartaoId }) ? null : NAO_SAIU)
  const botaoDe = (tecnica: TecnicaNaQueda) => (
    <button type="button" className="bt-botao bt-botao--passiva" disabled={tecnica.motivo !== null} aria-describedby={tecnica.motivo === null ? undefined : `${id}-${tecnica.cartaoId}`} onClick={() => responder(tecnica.cartaoId)}>
      Ativar {tecnica.nome}
    </button>
  )
  const motivoDe = (tecnica: TecnicaNaQueda) =>
    tecnica.motivo === null ? null : (
      <p className="bt-lembrete__motivo" id={`${id}-${tecnica.cartaoId}`}>
        {tecnica.motivo}
      </p>
    )
  return (
    <li className="bt-queda" aria-labelledby={`${id}-tit`} data-queda={tokenId}>
      <h3 className="bt-queda__tit" id={`${id}-tit`} role="alert">
        {item.quem === null ? 'Você caiu.' : `${item.quem} caiu.`} {unica === undefined ? 'Ativar qual?' : `Ativar ${unica.nome}?`}
      </h3>
      {unica !== undefined && <LinhasDaTecnica tecnica={unica} />}
      {unica === undefined &&
        tecnicas.map((tecnica) => (
          <section key={tecnica.cartaoId} className="bt-queda__tecnica" aria-label={tecnica.nome}>
            <h4 className="bt-queda__nome">{tecnica.nome}</h4>
            <LinhasDaTecnica tecnica={tecnica} />
            {motivoDe(tecnica)}
            {botaoDe(tecnica)}
          </section>
        ))}
      {unica !== undefined && motivoDe(unica)}
      <div className="bt-queda__acoes" role="group" aria-labelledby={`${id}-tit`}>
        {unica !== undefined && botaoDe(unica)}
        <button type="button" className="bt-botao" onClick={() => responder(null)}>
          Cair
        </button>
      </div>
      {erro !== null && (
        <p className="bt-lembrete__motivo" role="alert">
          {erro}
        </p>
      )}
    </li>
  )
}

export interface PerguntaDaQuedaProps {
  itens: readonly QuedaNaTela[]
  onResponder: (pedido: RespostaDaQueda) => boolean
  /** `centro` = sobre o mapa, no meio da tela; ausente = na lista da aba do mestre. */
  lugar?: 'centro'
  /** Um corte do golpe ou a faixa da vez passando: a pergunta some e volta, como o menu. */
  palco?: 'sim' | undefined
}

export function PerguntaDaQueda({ itens, onResponder, lugar, palco }: PerguntaDaQuedaProps) {
  if (itens.length === 0) return null
  return (
    <ul className="bt-quedas" data-lugar={lugar} data-palco={palco} aria-label="Quem caiu">
      {itens.map((item) => (
        <UmaQueda key={item.tokenId} item={item} onResponder={onResponder} />
      ))}
    </ul>
  )
}
