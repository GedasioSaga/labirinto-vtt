import { useEffect, useRef, useState } from 'react'
import { pedidoDoLado } from '../../net/protocoloDoCanhao'
import type { VolanteDela } from '../../net/protocoloDoVolante'
import { LADOS_DO_CASCO } from '../../regras/veiculo/canhoesDeBordo'
import type { VolanteDaPagina } from '../conexao/volanteNaConexao'
import type { PlayerConnection } from '../playerConnection'
import { VEICULO_PENDENTE_MAX_MS } from '../PlayerVeiculo'
import { AlturaDoVeiculo } from './AlturaDoVeiculo'
import { quemDirigeNaTela, RECADO_DO_VOLANTE, textoDaEspera, textoDoGuindaste, textoDaPausa, textoDeLargar, textoDeLonge, textoDePassar, textoDePedir, textoDePegar, textoDoPedido, textoForaDaOrdem } from './textosDoVolante'
import { useRecado } from './useRecado'
import './volanteDaJogadora.css'

/**
 * O VOLANTE NA TELA DA JOGADORA (V2 dos veículos, 26/12/2026), na coluna das ações do lugar: quem dirige o veículo em que ela
 * está e o que ela pode fazer com isso. Pegar o que está vago, pedir a quem dirige, passar a um colega, largar, e responder a
 * quem pediu. Tudo vem pronto do mestre (`volante.estado`); quem está na rua não recebe nada, e isto não aparece.
 */
interface Props {
  readonly volante: VolanteDaPagina
  /** Cena pausada: ela lê quem dirige e que o jogo está em pausa; nenhum botão promete o que o mestre recusaria. */
  readonly paused: boolean
  /** Ela já está num canhão: a barra dele manda na tela, e os botões de pegar outro somem até ela largar. */
  readonly noCanhao?: boolean
  readonly connection: Pick<PlayerConnection, 'dirigir' | 'pedirVolante' | 'passarVolante' | 'responderVolante' | 'largarVolante' | 'mudarAltura' | 'usarGuindaste' | 'pegarCanhao'>
}

/** Os segundos que faltam, contados na tela a partir da chegada. */
function useFaltam(faltaS: number | undefined, desde: number): number {
  const [agora, setAgora] = useState(() => performance.now())
  useEffect(() => {
    if (faltaS === undefined) return undefined
    setAgora(performance.now())
    const relogio = window.setInterval(() => setAgora(performance.now()), 500)
    return () => window.clearInterval(relogio)
  }, [faltaS, desde])
  return Math.max(0, Math.ceil((faltaS ?? 0) - Math.max(0, agora - desde) / 1000))
}

export function VolanteDaJogadora({ volante, paused, noCanhao = false, connection }: Props) {
  const recado = useRecado(volante.aviso)
  if (volante.dela === null && recado === null) return null
  return (
    <div className="lb-volante-dela">
      {volante.dela !== null && <NoVeiculo dela={volante.dela} volante={volante} paused={paused} noCanhao={noCanhao} connection={connection} />}
      <p className="lb-volante-dela__recado" role="status">
        {recado === null ? '' : RECADO_DO_VOLANTE[recado.motivo]}
      </p>
    </div>
  )
}

function NoVeiculo({ dela, volante, paused, noCanhao, connection }: Props & { readonly dela: VolanteDela }) {
  // O pedido que saiu espera o estado novo ou o "não"; sem resposta, o botão volta a valer (`PlayerVeiculo.tsx`).
  const [esperando, setEsperando] = useState(false)
  const [escolhendo, setEscolhendo] = useState(false)
  const botaoPassar = useRef<HTMLButtonElement>(null)
  useEffect(() => setEsperando(false), [volante])
  useEffect(() => {
    if (!esperando) return undefined
    const relogio = window.setTimeout(() => setEsperando(false), VEICULO_PENDENTE_MAX_MS)
    return () => window.clearTimeout(relogio)
  }, [esperando])
  const passar = dela.passar ?? []
  const podePassar = dela.leme === 'eu' && (passar.length > 0 || dela.oferecer === true)
  useEffect(() => {
    if (!podePassar) setEscolhendo(false)
  }, [podePassar])
  const faltam = useFaltam(dela.recebi?.faltaS ?? dela.pedi?.faltaS, volante.desde)

  const pedir = (manda: () => boolean): void => {
    if (!esperando && manda()) setEsperando(true)
  }
  // `naLuta`: a linha da batalha esconde o resto do rótulo; o que muda o que o botão faz fica, mais curto (`volanteDaJogadora.css`).
  const botao = (texto: string, manda: () => boolean, resto = '', naLuta?: string) => (
    <button type="button" className="pp-escada__button" data-na-luta={naLuta} aria-disabled={esperando} aria-label={`${texto}${resto}`} onClick={() => pedir(manda)}>
      {texto}
      {resto !== '' && <span className="pp-rotulo-resto">{resto}</span>}
    </button>
  )
  // De dentro, só encostada no objeto de onde se pilota; por fora, a bordo já alcança.
  const caido = dela.altura?.caido === true
  // Destruído, ninguém o dirige: a linha da altura diz por quê, e nenhum botão promete o contrário.
  const alcanca = !paused && !caido && (dela.lugar === 'fora' || dela.alcanca === true)
  const espera = textoDaEspera(dela)
  const semBotao = caido ? null : paused ? textoDaPausa(dela) : dela.pedi !== undefined || dela.recebi !== undefined ? null : textoDeLonge(dela)

  return (
    <>
      {dela.recebi !== undefined && !paused && (
        <div className="lb-volante-dela__pedido" role="alert" aria-label={textoDoPedido(dela.recebi, dela)}>
          <p>
            {textoDoPedido(dela.recebi, dela)}
            <span aria-hidden="true"> · {faltam} s</span>
          </p>
          <div>
            <RespostaDoPedido id={dela.recebi.id} aceitar={dela.recebi.tipo === 'pedir' ? 'Passar' : 'Pegar'} esperando={esperando} pedir={pedir} connection={connection} />
          </div>
        </div>
      )}
      <span className="pp-veiculo__rotulo" role="status" data-leme={dela.leme}>
        {quemDirigeNaTela(dela)}
      </span>
      {dela.foraDaOrdem === true && (
        <span className="lb-volante-dela__espera" role="status">
          {textoForaDaOrdem(dela)}
        </span>
      )}
      {semBotao !== null && (
        <span className="lb-volante-dela__espera">
          {semBotao.comeco}
          <span className="pp-rotulo-resto">{semBotao.resto}</span>
        </span>
      )}
      {dela.altura !== undefined && <AlturaDoVeiculo agora={dela.altura.agora} mudar={!paused && dela.altura.pode === true ? (nivel) => pedir(() => connection.mudarAltura(nivel)) : null} esperando={esperando} caido={caido} />}
      {dela.canhoes === true && !paused && noCanhao !== true &&
        LADOS_DO_CASCO.map((lado) => (
          <button key={lado} type="button" className="pp-escada__button" onClick={() => connection.pegarCanhao(pedidoDoLado(lado))}>
            Canhão da {lado}
          </button>
        ))}
      {dela.guindaste !== undefined && !paused && botao(textoDoGuindaste(dela.guindaste), connection.usarGuindaste)}
      {alcanca && dela.leme === 'vago' && botao(textoDePegar(dela), connection.dirigir)}
      {alcanca && dela.leme === 'alguem' && dela.pedi === undefined && dela.recebi === undefined && botao(textoDePedir(dela), connection.pedirVolante)}
      {dela.pedi !== undefined && (
        <span className="lb-volante-dela__espera" role="status" aria-label={`${espera.comeco}${espera.resto}`}>
          {espera.comeco}
          <span className="pp-rotulo-resto">{espera.resto}</span> · {faltam} s
        </span>
      )}
      {!paused && podePassar && dela.pedi === undefined && (
        <button ref={botaoPassar} type="button" className="pp-escada__button" aria-expanded={escolhendo} aria-label={`${textoDePassar(dela)} para…`} onClick={() => setEscolhendo((antes) => !antes)}>
          {textoDePassar(dela)}
          <span className="pp-rotulo-resto"> para</span>…
        </button>
      )}
      {!paused && podePassar && dela.pedi === undefined && escolhendo && (
        <ul
          className="lb-volante-dela__colegas"
          aria-label={`${textoDePassar(dela)} para`}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.stopPropagation()
            setEscolhendo(false)
            botaoPassar.current?.focus()
          }}
        >
          {passar.map((colega) => (
            <li key={colega.id}>
              <button type="button" aria-disabled={esperando} onClick={() => pedir(() => connection.passarVolante(colega.id))}>
                {colega.nome}
              </button>
            </li>
          ))}
          {dela.oferecer === true && (
            <li>
              <button type="button" aria-disabled={esperando} onClick={() => pedir(() => connection.passarVolante())}>
                <span>Quem estiver lá dentro</span>
                <small>pega o primeiro que aceitar</small>
              </button>
            </li>
          )}
        </ul>
      )}
      {!paused && dela.leme === 'eu' && botao(textoDeLargar(dela), connection.largarVolante, dela.volta === true ? ' e voltar para dentro' : '', dela.volta === true ? ' e entrar' : undefined)}
    </>
  )
}

function RespostaDoPedido({ id, aceitar, esperando, pedir, connection }: { readonly id: string; readonly aceitar: string; readonly esperando: boolean; readonly pedir: (manda: () => boolean) => void } & Pick<Props, 'connection'>) {
  return (
    <>
      <button type="button" className="lb-volante-dela__sim" aria-disabled={esperando} onClick={() => pedir(() => connection.responderVolante(id, true))}>
        {aceitar}
      </button>
      <button type="button" className="lb-volante-dela__nao" aria-disabled={esperando} onClick={() => pedir(() => connection.responderVolante(id, false))}>
        Agora não
      </button>
    </>
  )
}
