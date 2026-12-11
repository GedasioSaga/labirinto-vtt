import { useEffect, useId, useRef, useState } from 'react'
import { Botao } from '../grimorio/Botao'
import type { RoomPanelProps } from '../RoomPanel'
import { TUNNEL_WARNING, qrDataUrl, downloadLabel } from './textos'

/** "Tornar pública" (túnel), com o download, a conexão, o erro e o link pronto com o QR dele. Mora no pop Convidar. */
export function TunnelSection({ tunnel, onStartTunnel, onStopTunnel }: Pick<RoomPanelProps, 'tunnel' | 'onStartTunnel' | 'onStopTunnel'>) {
  if (tunnel.kind === 'ready') {
    return (
      <div className="gr-campo lb-room__public">
        <span className="gr-campo__rot">Link público</span>
        <strong className="lb-room__link">{tunnel.url}</strong>
        <img className="lb-room__qr" src={qrDataUrl(tunnel.qrSvg)} alt="QR do link público" />
        <p className="lb-room__warning">{TUNNEL_WARNING}</p>
        <Botao largo tamanho="p" onClick={onStopTunnel}>
          Encerrar link público
        </Botao>
      </div>
    )
  }
  const busy = tunnel.kind === 'downloading' || tunnel.kind === 'connecting'
  return (
    <div className="gr-campo">
      {tunnel.kind === 'error' && (
        <p className="lb-room__error" role="alert">
          {tunnel.message}
        </p>
      )}
      {tunnel.kind === 'downloading' && (
        <p className="gr-nota" role="status">
          {downloadLabel(tunnel.progress)}
        </p>
      )}
      {tunnel.kind === 'connecting' && (
        <p className="gr-nota" role="status">
          Conectando ao túnel…
        </p>
      )}
      <Botao largo tamanho="p" onClick={onStartTunnel} disabled={busy}>
        Tornar pública
      </Botao>
      {/* Download (55 MB) e conexão podem levar dezenas de segundos: o mestre precisa poder desistir. */}
      {busy && (
        <Botao largo tamanho="p" variante="fantasma" onClick={onStopTunnel}>
          Cancelar
        </Botao>
      )}
    </div>
  )
}

/**
 * "Abrir sala". Com mesa guardada, o botão vira a pergunta "Retomar a mesa?"
 * no próprio painel: Retomar devolve as fichas pelo nome, "Mesa nova" é a sala
 * de hoje, "Voltar" desiste sem abrir nada.
 */
export function OpenRoom({ savedTableNames, onStart, convite = false }: Pick<RoomPanelProps, 'savedTableNames' | 'onStart'> & { convite?: boolean }) {
  const [asking, setAsking] = useState(false)
  const resumeRef = useRef<HTMLButtonElement>(null)
  const openRef = useRef<HTMLButtonElement>(null)
  /** "Voltar" devolve o foco ao "Abrir sala"; a primeira montagem não rouba foco de ninguém. */
  const backRef = useRef(false)
  const titleId = useId()
  useEffect(() => {
    // O foco segue a pergunta: quem abriu pelo teclado responde sem caçar o botão.
    if (asking) resumeRef.current?.focus()
    else if (backRef.current) {
      backRef.current = false
      openRef.current?.focus()
    }
  }, [asking])

  if (!asking || savedTableNames === undefined || savedTableNames === null) {
    const abrir = () => {
      if (savedTableNames === undefined || savedTableNames === null) onStart(false)
      else setAsking(true)
    }
    // No topo da Sala é a ação da folha (latão, alto, a linha toda); no Chat sem sala, o convite pequeno.
    return convite ? (
      <Botao ref={openRef} variante="latao" tamanho="p" onClick={abrir}>
        Abrir mesa online
      </Botao>
    ) : (
      <Botao ref={openRef} variante="primario" tamanho="alto" largo onClick={abrir}>
        Abrir mesa online
      </Botao>
    )
  }
  const answer = (resume: boolean) => {
    setAsking(false)
    onStart(resume)
  }
  return (
    <div className="lb-room__retomar" role="group" aria-labelledby={titleId}>
      <strong id={titleId}>Retomar a mesa?</strong>
      <p className="gr-nota">Quem voltar com o mesmo nome reencontra a própria ficha: {savedTableNames}.</p>
      <Botao ref={resumeRef} variante="primario" largo onClick={() => answer(true)}>
        Retomar a mesa
      </Botao>
      <Botao largo onClick={() => answer(false)}>
        Mesa nova
      </Botao>
      <Botao
        variante="fantasma"
        largo
        onClick={() => {
          backRef.current = true
          setAsking(false)
        }}
      >
        Voltar
      </Botao>
    </div>
  )
}
