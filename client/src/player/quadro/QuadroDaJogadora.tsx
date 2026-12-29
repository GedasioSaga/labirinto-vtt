import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { focaveisEm } from '../../components/grimorio/comum'
import { ImagemOuIniciais, IniciaisDoNome } from '../../components/FichaPecas'
import { Cortica } from '../../components/quadroDeInvestigacao/Cortica'
import { rotuloDaCoisa } from '../../components/quadroDeInvestigacao/nomes'
import { MARCA_TEXTO_MAX } from '../../lib/marcas'
import type { VerbeteNaTela } from '../../net/protocolo/verbetesRevelados'
import { alcancaNaTela } from '../../regras/colheita/alcance'
import { QUADRO_VAZIO } from '../../regras/quadro/textos'
import type { CartaoNaVista, CoisaNaVista } from '../../regras/quadro/vista'
import type { MapData } from '../../types/map'
import type { PecasDeUsoDaPagina, QuadroAberto } from '../conexao/pecasDeUsoNaConexao'
import type { PlayerConnection } from '../playerConnection'
import { useRecado } from '../vista/useRecado'
import { textoDoRecado } from './PecasDeUsoDaJogadora'
import './quadroDaJogadora.css'

/**
 * O QUADRO DE INVESTIGAÇÃO GRANDE, NA TELA DA JOGADORA (29/12/2026): só o que o mestre revelou a ela, do jeito que a mensagem trouxe.
 * O que ele revela com ela olhando cai e prende na hora. Tocar numa coisa a traz para perto; Esc volta à cortiça e depois fecha;
 * andou para longe, fecha. Fica por baixo da caixa de REAÇÃO da batalha: a vez de alguém não espera ela ler.
 */
interface Props {
  /** O mapa do recorte dela; `null` = ela olha outro andar. */
  readonly map: MapData | null
  readonly minhasFichas: readonly string[]
  readonly usos: PecasDeUsoDaPagina | undefined
  /** Os cartões do Prelúdio que ela já recebeu: o retrato e o texto são destes. */
  readonly verbetes: readonly VerbeteNaTela[] | undefined
  /** A conexão caiu e está voltando: na volta, o mestre não lembra que ela olhava. */
  readonly caiu: boolean
  readonly connection: Pick<PlayerConnection, 'olharQuadro' | 'fecharQuadro' | 'prenderNoQuadro' | 'tirarDoQuadro'>
}

export function QuadroDaJogadora({ map, minhasFichas, usos, verbetes, caiu, connection }: Props) {
  const quadro = usos?.quadro
  const propId = quadro?.propId
  const noAlcance = useMemo(() => {
    const peca = map?.props.find(({ id }) => id === propId)
    return map !== null && peca?.quadroNaTela === true && map.tokens.some((t) => minhasFichas.includes(t.id) && alcancaNaTela(peca, t, map))
  }, [map, minhasFichas, propId])

  // Fecha quando ela SAI de perto. Só na mudança: se o mestre deixou abrir, quem manda é a conta dele.
  const estavaNoAlcance = useRef(false)
  useEffect(() => {
    if (propId !== undefined && estavaNoAlcance.current && !noAlcance) connection.fecharQuadro()
    estavaNoAlcance.current = propId !== undefined && noAlcance
  }, [propId, noAlcance, connection])

  const tinhaCaido = useRef(false)
  useEffect(() => {
    if (tinhaCaido.current && !caiu && propId !== undefined) void connection.olharQuadro(propId)
    tinhaCaido.current = caiu
  }, [caiu, propId, connection])

  if (quadro === undefined) return null
  return <JanelaDoQuadro key={quadro.propId} quadro={quadro} usos={usos} verbetes={verbetes ?? []} connection={connection} />
}

function JanelaDoQuadro({ quadro, usos, verbetes, connection }: { quadro: QuadroAberto; usos: Props['usos']; verbetes: readonly VerbeteNaTela[]; connection: Props['connection'] }) {
  const titulo = useId()
  const caixa = useRef<HTMLDivElement>(null)
  const [perto, setPerto] = useState<string | null>(null)
  // Só o que se recusou com a cortiça aberta: o recado de antes já foi lido no mapa.
  const [jaLido] = useState(usos?.recado?.n ?? 0)
  const recado = useRecado(usos?.recado)
  const { coisas, fios } = quadro.vista
  // O que o mestre escondeu de novo sai também da frente dela.
  const dePerto = coisas.find(({ id }) => id === perto)

  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    caixa.current?.focus({ preventScroll: true })
    return () => {
      if (antes?.isConnected) antes.focus({ preventScroll: true })
    }
  }, [])
  // A coisa que estava perto fechou: o foco volta à janela, e o Esc continua valendo aqui.
  useEffect(() => {
    if (dePerto === undefined && caixa.current?.contains(document.activeElement) !== true) caixa.current?.focus({ preventScroll: true })
  }, [dePerto])

  const verbeteDe = (cartao: CartaoNaVista): VerbeteNaTela | undefined => verbetes.find(({ id }) => id === cartao.verbeteId)
  const teclar = (evento: KeyboardEvent<HTMLDivElement>): void => {
    // Letra nenhuma daqui vira atalho do mapa atrás.
    evento.stopPropagation()
    if (evento.key === 'Escape') {
      evento.preventDefault()
      if (dePerto === undefined) connection.fecharQuadro()
      else setPerto(null)
      return
    }
    if (evento.key !== 'Tab') return
    const focaveis = focaveisEm(evento.currentTarget)
    const [primeiro, ultimo] = [focaveis[0], focaveis[focaveis.length - 1]]
    const ativo = document.activeElement
    const saindo = evento.shiftKey ? ativo === primeiro || ativo === evento.currentTarget : ativo === ultimo
    if (!saindo) return
    evento.preventDefault()
    ;(evento.shiftKey ? ultimo : primeiro)?.focus()
  }

  return (
    <div
      className="qj-fundo"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) connection.fecharQuadro()
      }}
    >
      <div ref={caixa} className="qj-janela" role="dialog" aria-modal="true" aria-labelledby={titulo} tabIndex={-1} onKeyDown={teclar}>
        <header className="qj-topo">
          <h2 id={titulo}>Quadro de investigação</h2>
          <button type="button" className="lb-colheita-dela__bt" onClick={() => connection.fecharQuadro()}>
            Fechar
          </button>
        </header>
        <div className="qj-meio">
          {/* Com uma coisa perto, a cortiça atrás não recebe foco nem toque. */}
          <div inert={dePerto !== undefined}>
            <Cortica coisas={coisas} fios={fios} rotulo="O que está preso no quadro" retratoDe={(cartao) => verbeteDe(cartao)?.imagem ?? null} aoTocar={setPerto} vazio={QUADRO_VAZIO} />
          </div>
          {dePerto !== undefined && (
            <DePerto
              key={dePerto.id}
              coisa={dePerto}
              verbete={dePerto.tipo === 'cartao' ? verbeteDe(dePerto) : undefined}
              aoVoltar={() => setPerto(null)}
              aoTirar={() => {
                if (connection.tirarDoQuadro(dePerto.id)) setPerto(null)
              }}
            />
          )}
        </div>
        <footer className="qj-pe">
          {quadro.podePrender && <PrenderBilhete coisas={coisas} connection={connection} />}
          <p role="status">{recado !== null && recado.n > jaLido ? textoDoRecado(recado) : ''}</p>
        </footer>
      </div>
    </div>
  )
}

/** O texto só sai do campo quando o bilhete aparece preso: recusado, ela não escreve de novo. */
function PrenderBilhete({ coisas, connection }: { coisas: readonly CoisaNaVista[]; connection: Props['connection'] }) {
  const campo = useId()
  const [texto, setTexto] = useState('')
  const mandado = useRef<string | null>(null)
  const meus = coisas.filter((coisa) => coisa.tipo === 'bilhete' && coisa.meu === true).length
  const meusAntes = useRef(meus)
  useEffect(() => {
    const prendeu = meus > meusAntes.current
    meusAntes.current = meus
    const deAntes = mandado.current
    if (!prendeu || deAntes === null) return
    mandado.current = null
    // O que ela já começou a escrever depois fica.
    setTexto((agora) => (agora === deAntes ? '' : agora))
  }, [meus])
  const prender = (evento: FormEvent): void => {
    evento.preventDefault()
    if (texto.trim() !== '' && connection.prenderNoQuadro(texto.trim())) mandado.current = texto
  }
  return (
    <form className="qj-bilhete" onSubmit={prender}>
      <label htmlFor={campo}>Seu bilhete</label>
      <input id={campo} type="text" autoComplete="off" maxLength={MARCA_TEXTO_MAX} placeholder="Todos vão ler" value={texto} onChange={(evento) => setTexto(evento.currentTarget.value)} />
      <button type="submit" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" disabled={texto.trim() === ''}>
        Prender
      </button>
    </form>
  )
}

/** A coisa tocada, grande: a foto inteira, o bilhete inteiro, o que ela sabe do cartão. */
function DePerto({ coisa, verbete, aoVoltar, aoTirar }: { coisa: CoisaNaVista; verbete: VerbeteNaTela | undefined; aoVoltar: () => void; aoTirar: () => void }) {
  const voltar = useRef<HTMLButtonElement>(null)
  useEffect(() => voltar.current?.focus({ preventScroll: true }), [])
  return (
    <div
      className="qj-perto"
      role="group"
      aria-label={rotuloDaCoisa(coisa)}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoVoltar()
      }}
    >
      <div className={`qj-perto__papel qj-perto__papel--${coisa.tipo}`} data-dela={(coisa.tipo === 'bilhete' && coisa.de !== undefined) || undefined}>
        {coisa.tipo === 'foto' && (
          <>
            <ImagemOuIniciais imagem={coisa.imagem} nome={coisa.legenda ?? 'Foto'} alt={coisa.legenda ?? ''} />
            {coisa.legenda !== undefined && <p className="qj-perto__legenda">{coisa.legenda}</p>}
          </>
        )}
        {coisa.tipo === 'bilhete' && (
          <>
            <p className="qj-perto__texto">{coisa.texto}</p>
            {coisa.de !== undefined && <p className="qj-perto__de">{coisa.de}</p>}
          </>
        )}
        {coisa.tipo === 'cartao' && (
          <>
            <div className="qj-perto__retrato">{verbete?.imagem === undefined ? <IniciaisDoNome nome={coisa.nome} /> : <img src={verbete.imagem} alt="" />}</div>
            <div className="qj-perto__sabe">
              <h3>{coisa.nome}</h3>
              <p className="qj-perto__texto">{verbete === undefined || verbete.texto === '' ? 'Você só sabe o nome.' : verbete.texto}</p>
            </div>
          </>
        )}
      </div>
      <div className="qj-perto__acoes">
        {coisa.tipo === 'bilhete' && coisa.meu === true && (
          <button type="button" className="lb-colheita-dela__bt" onClick={aoTirar}>
            Tirar meu bilhete
          </button>
        )}
        <button ref={voltar} type="button" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" onClick={aoVoltar}>
          Voltar ao quadro
        </button>
      </div>
    </div>
  )
}
