import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useVolumeDoCanal } from '../stores/somStore'
import { RevelacaoDoLocal, type ImagemDoLocal } from './revelacao/RevelacaoDoLocal'
import './cenario.css'

interface CenarioOverlayProps {
  /** A imagem do pino com a animação do cenário; `null` = pino "!" sem imagem (só o painel). */
  imagem: ImagemDoLocal | null
  /** "Nome do local" do pino: o título do painel. */
  nome: string
  descricao: string
  /** O texto mudou com ela aberta: cada número novo refaz o painel já escrito, sem datilografar nem tocar de novo. */
  refeita?: number
  /** Um aviso no canto, por cima da tela escura; recebe o fechar dela, com a mesma saída do "Fechar". */
  aviso?: (fechar: () => void) => ReactNode
  /** O jogador fechou: quem chamou mostra o cartão. */
  onFim: () => void
}

/** Saída curta: a tela escura some e o cartão do pino aparece por baixo. */
const SAIDA_MS = 260

/**
 * REVELAÇÃO DO LOCAL na tela do jogador: por cima de tudo, até o jogador
 * fechar ("Pular" leva ao fim e vira "Fechar"). O som segue o "Som da mesa"
 * (volume e mudo); o vento, também o interruptor do próprio pino.
 */
export function CenarioOverlay({ imagem, nome, descricao, refeita = 0, aviso, onFim }: CenarioOverlayProps) {
  const [saindo, setSaindo] = useState(false)
  const onFimRef = useRef(onFim)
  onFimRef.current = onFim
  const volume = useVolumeDoCanal('efeitos')

  useEffect(() => {
    if (!saindo) return
    const id = setTimeout(() => onFimRef.current(), SAIDA_MS)
    return () => clearTimeout(id)
  }, [saindo])

  const titulo = nome.trim()
  const fechar = () => setSaindo(true)
  return createPortal(
    <div className="lb-revelacao-jogo" data-saindo={saindo} role="dialog" aria-modal="true" aria-label={titulo === '' ? 'Local revelado' : titulo}>
      <RevelacaoDoLocal key={refeita} jaEscrita={refeita > 0} imagem={imagem} nome={nome} descricao={descricao} volume={volume} onFechar={fechar} />
      {aviso?.(fechar)}
    </div>,
    document.body,
  )
}
