import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { RespostaDaQueda } from '../../lib/batalha/combate'
import { trazerQuemCaiu } from '../../pixi/cameraDaBatalha'
import type { QuedaNaTela, TecnicaNaQueda } from './dadosDaQueda'
import { lugarDaQueda, type FichaCoberta, type LugarDaQueda } from './lugarDaQueda'
import type { ConsultaDaFicha } from './MiraDoGolpe'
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
    <li className="bt-queda" aria-labelledby={`${id}-tit`} data-queda={tokenId} data-varias={unica === undefined ? 'sim' : undefined}>
      <h3 className="bt-queda__tit" id={`${id}-tit`} role="alert">
        {item.quem === null ? 'Você caiu.' : `${item.quem} caiu.`} {unica === undefined ? 'Ativar qual?' : `Ativar ${unica.nome}?`}
      </h3>
      {unica !== undefined && <LinhasDaTecnica tecnica={unica} />}
      {unica === undefined && (
        <div className="bt-queda__tecnicas">
          {tecnicas.map((tecnica) => (
            <section key={tecnica.cartaoId} className="bt-queda__tecnica" aria-label={tecnica.nome}>
              <h4 className="bt-queda__nome">{tecnica.nome}</h4>
              <LinhasDaTecnica tecnica={tecnica} />
              {motivoDe(tecnica)}
              {botaoDe(tecnica)}
            </section>
          ))}
        </div>
      )}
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
  /** Onde cada ficha está na tela: no `centro`, a caixa escolhe o pé ou o alto, o que não cobre quem caiu. Ausente = o pé. */
  consulta?: ConsultaDaFicha
}

/**
 * O pé ou o alto da tela, medido ao abrir, a cada `resize`, quando a lista muda e quando o corte do golpe sai (a câmera pode
 * ter andado). Lê a caixa pelo `offset*`: a entrada dela (transform) não entra na conta. Cobrindo quem caiu nos dois lugares,
 * a câmera traz a ficha para fora da caixa.
 */
function useLugarDaCaixa(itens: readonly QuedaNaTela[], ligado: boolean, palco: 'sim' | undefined, consulta: ConsultaDaFicha | undefined) {
  const lista = useRef<HTMLUListElement>(null)
  const [onde, setOnde] = useState<LugarDaQueda>('pe')
  const [coberta, setCoberta] = useState<FichaCoberta | null>(null)
  const quemCaiu = useRef(itens)
  quemCaiu.current = itens
  const chave = itens.map((item) => `${item.tokenId}:${item.tecnicas.length}`).join(' ')
  useLayoutEffect(() => {
    const raiz = lista.current
    if (!ligado || consulta === undefined || raiz === null || palco === 'sim') return
    const medir = () => {
      const caixas = [...raiz.children].filter((filho): filho is HTMLElement => filho instanceof HTMLElement)
      const primeira = caixas[0]
      const ultima = caixas[caixas.length - 1]
      if (primeira === undefined || ultima === undefined) return
      const tela = raiz.getBoundingClientRect()
      const estilo = getComputedStyle(raiz)
      const esquerda = tela.left + Math.min(...caixas.map((caixa) => caixa.offsetLeft))
      const lugar = lugarDaQueda(
        {
          esquerda,
          direita: esquerda + Math.max(...caixas.map((caixa) => caixa.offsetWidth)),
          altura: ultima.offsetTop + ultima.offsetHeight - primeira.offsetTop,
          alto: tela.top + (Number.parseFloat(estilo.paddingTop) || 0),
          pe: tela.bottom - (Number.parseFloat(estilo.paddingBottom) || 0),
        },
        quemCaiu.current.flatMap(({ tokenId }) => {
          const ponto = consulta(tokenId)
          return ponto === null ? [] : [{ ...ponto, tokenId }]
        }),
      )
      setOnde(lugar.onde)
      // A mesma ficha do mesmo tamanho não chama a câmera de novo.
      setCoberta((antes) => (antes?.tokenId === lugar.coberta?.tokenId && antes?.raio === lugar.coberta?.raio ? antes : lugar.coberta))
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [chave, ligado, palco, consulta])
  // Depois da pintura do lugar escolhido: a câmera pergunta à tela onde o mapa aparece, e a caixa já tem de estar lá.
  useEffect(() => {
    if (coberta !== null && palco !== 'sim') trazerQuemCaiu(coberta.tokenId, coberta.raio)
  }, [coberta, onde, palco])
  return { lista, onde }
}

export function PerguntaDaQueda({ itens, onResponder, lugar, palco, consulta }: PerguntaDaQuedaProps) {
  const { lista, onde } = useLugarDaCaixa(itens, lugar === 'centro', palco, consulta)
  if (itens.length === 0) return null
  return (
    <ul ref={lista} className="bt-quedas" data-lugar={lugar} data-onde={lugar === 'centro' ? onde : undefined} data-palco={palco} aria-label="Quem caiu">
      {itens.map((item) => (
        <UmaQueda key={item.tokenId} item={item} onResponder={onResponder} />
      ))}
    </ul>
  )
}
