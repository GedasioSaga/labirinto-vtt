import { useState } from 'react'
import { useImagemDaMesa } from '../ImagemDaMesa'

/**
 * D9, o cartão único (docs/design/transformacoes/PLANO.md, T1): a imagem do cartão só quando há imagem que abre. Sem
 * imagem, ou com uma que não carrega (a sala caiu, o arquivo sumiu), não há quadrado com a inicial: nada aparece e o
 * texto usa a largura toda, igual na técnica e na forma. Decorativa (`alt` vazio): o nome já está no título do cartão.
 */
export function ImagemDoCartao({ imagem, className }: { imagem: string | null | undefined; className: string }) {
  const src = useImagemDaMesa()(imagem)
  const [falhou, setFalhou] = useState<string | null>(null)
  if (src === null || falhou === src) return null
  return (
    <span className={className}>
      <img src={src} alt="" onError={() => setFalhou(src)} />
    </span>
  )
}
