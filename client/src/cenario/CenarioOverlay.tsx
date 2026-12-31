import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useVolumeDoCanal } from '../stores/somStore'
import type { CenarioDoPino } from './catalogo'
import type { RevelacaoDoLugarProps } from './lugares/tela/RevelacaoDoLugar'
import { RevelacaoDoLocal, type ImagemDoLocal } from './revelacao/RevelacaoDoLocal'
import './cenario.css'

interface CenarioOverlayProps {
  /** A imagem do pino com a animação do cenário; `null` = pino "!" sem imagem (só o painel). */
  imagem: ImagemDoLocal | null
  /** "Nome do local" do pino: o título do painel. */
  nome: string
  descricao: string
  /** Uma das animações de lugar, que toca em vez da moldura. */
  lugar?: { src: string | null; cenario: CenarioDoPino }
  /** Quem já viu o lugar vê a versão de 1 segundo. */
  curta?: boolean
  /** O texto é o motivo desta abertura ("Ler agora", "Ao chegar"): escreve mesmo que o mestre tenha deixado só a animação. */
  escreve?: boolean
  /** A TV da mesa: o volume é o dela, e ela fecha sozinha. */
  tv?: { volume: number }
  /** O texto mudou com ela aberta: cada número novo refaz o painel já escrito, sem datilografar nem tocar de novo. */
  refeita?: number
  /** Um aviso no canto, por cima da tela escura; recebe o fechar dela, com a mesma saída do "Fechar". */
  aviso?: (fechar: () => void) => ReactNode
  /** O jogador fechou: quem chamou mostra o cartão. */
  onFim: () => void
}

/** O motor das animações de lugar só baixa quando uma vai tocar. Não baixou (a rede caiu), a tela sai da frente e o cartão abre. */
const RevelacaoDoLugar = lazy<ComponentType<RevelacaoDoLugarProps>>(() =>
  import('./lugares/tela/RevelacaoDoLugar').then(
    ({ RevelacaoDoLugar: Tela }) => ({ default: Tela }),
    () => ({ default: SaiDaFrente }),
  ),
)
function SaiDaFrente({ onFechar }: RevelacaoDoLugarProps) {
  const fechar = useRef(onFechar)
  useEffect(() => fechar.current(), [])
  return null
}

/** Saída curta: a tela escura some e o cartão do pino aparece por baixo. */
const SAIDA_MS = 260

/**
 * REVELAÇÃO DO LOCAL na tela do jogador: por cima de tudo, até o jogador
 * fechar ("Pular" leva ao fim e vira "Fechar"). O som segue o "Som da mesa"
 * (volume e mudo); o vento, também o interruptor do próprio pino.
 */
export function CenarioOverlay({ imagem, nome, descricao, lugar, curta, escreve = false, tv, refeita = 0, aviso, onFim }: CenarioOverlayProps) {
  const [saindo, setSaindo] = useState(false)
  const onFimRef = useRef(onFim)
  onFimRef.current = onFim
  const volumeDaqui = useVolumeDoCanal('efeitos')
  const volume = tv?.volume ?? volumeDaqui

  useEffect(() => {
    if (!saindo) return
    const id = setTimeout(() => onFimRef.current(), SAIDA_MS)
    return () => clearTimeout(id)
  }, [saindo])

  const titulo = nome.trim()
  const fechar = () => setSaindo(true)
  return createPortal(
    <div className="lb-revelacao-jogo" data-saindo={saindo} role="dialog" aria-modal="true" aria-label={titulo === '' ? 'Local revelado' : titulo}>
      {lugar === undefined ? (
        <RevelacaoDoLocal key={refeita} jaEscrita={refeita > 0} imagem={imagem} nome={nome} descricao={descricao} volume={volume} onFechar={fechar} />
      ) : (
        <Suspense fallback={null}>
          <RevelacaoDoLugar
            imagem={lugar.src}
            cenario={lugar.cenario}
            animacao={lugar.cenario.lugar?.animacao ?? 'quadro-na-parede'}
            nome={titulo}
            texto={escreve || lugar.cenario.lugar?.texto === true ? descricao.trim() : ''}
            curta={curta}
            volume={volume}
            saindo={saindo}
            sozinha={tv !== undefined}
            onFechar={fechar}
          />
        </Suspense>
      )}
      {aviso?.(fechar)}
    </div>,
    document.body,
  )
}
