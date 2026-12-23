import { useCallback, useState, type CSSProperties } from 'react'
import type { ImagemDoChat } from '../../regras/imagemDoChat'
import { useImagemDaMesa } from '../ImagemDaMesa'
import './imagemDoChat.css'
import { VisorDeImagem } from './VisorDeImagem'

/** O maior espaço que a miniatura ocupa na conversa, em px. */
const LARGURA_MAX = 220
const ALTURA_MAX = 200

export interface ImagemNaConversaProps {
  imagem: ImagemDoChat
  /** A legenda; `null` = veio sem. */
  legenda: string | null
  /** Quem mandou, como a linha o chama. */
  de: string
}

/**
 * A imagem de uma linha da conversa. O lugar dela é reservado pelas medidas que vêm na linha: a conversa não pula quando a
 * miniatura chega. A grande só é buscada quando alguém a abre.
 */
export function ImagemNaConversa({ imagem, legenda, de }: ImagemNaConversaProps) {
  const resolver = useImagemDaMesa()
  const [aberta, setAberta] = useState<{ instantaneo: boolean } | null>(null)
  const [semArquivo, setSemArquivo] = useState(false)
  const fechar = useCallback(() => setAberta(null), [])
  const mini = resolver(imagem.mini)
  const grande = resolver(imagem.grande)
  if (semArquivo || mini === null || grande === null) return <p className="ic-saiu">Esta imagem não está mais guardada.</p>
  const escala = Math.min(1, LARGURA_MAX / imagem.largura, ALTURA_MAX / imagem.altura)
  const lugar: CSSProperties = { width: Math.max(1, Math.round(imagem.largura * escala)), aspectRatio: `${imagem.largura} / ${imagem.altura}` }
  return (
    <>
      <button
        type="button"
        className="ic-mini"
        style={lugar}
        aria-label={legenda === null ? `Abrir a imagem de ${de}` : `Abrir a imagem de ${de}: ${legenda}`}
        // `detail` 0 = Enter ou Espaço: quem usa o teclado não espera animação.
        onClick={(event) => setAberta({ instantaneo: event.detail === 0 })}
      >
        <img src={mini} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setSemArquivo(true)} />
      </button>
      {aberta !== null && <VisorDeImagem grande={grande} mini={mini} largura={imagem.largura} altura={imagem.altura} legenda={legenda} de={de} instantaneo={aberta.instantaneo} onFechar={fechar} />}
    </>
  )
}
