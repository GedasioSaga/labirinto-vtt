import { useEffect, useRef } from 'react'
import type { CarimboImportado } from '../../types/map'
import { assarDesenho, assarImagem, miniaturaDaArte, type ArteEmTela } from '../../carimbos/arte'
import type { CarimboDoCatalogo } from '../../carimbos/catalogo'

/** De onde sai a miniatura: o carimbo do catálogo ou a imagem que o mestre importou. */
export type FonteDaMiniatura = CarimboDoCatalogo | CarimboImportado

/** Lado da miniatura em px de CSS; a tela tem o dobro (nítida em tela de alta densidade). */
const LADO_DA_MINIATURA = 64
const LADO_DA_TELA = LADO_DA_MINIATURA * 2
/** O desenho do visto de lado: o de 45°, que mostra a luz e a sombra bem. */
const VARIANTE_DE_LADO = 1
/** O do visto de cima: sem giro, como a peça de lado certo nasce no mapa. */
const VARIANTE_DE_CIMA = 0

/** Feitas uma vez e guardadas pela referência do carimbo: o do pacote que chega de novo (desenho novo) é outro objeto. */
const miniaturas = new WeakMap<FonteDaMiniatura, Promise<HTMLCanvasElement | null>>()

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolver) => {
    const img = new Image()
    img.onload = () => resolver(img)
    img.onerror = () => resolver(null)
    img.src = src
  })
}

async function arteDe(fonte: FonteDaMiniatura): Promise<ArteEmTela | null> {
  if ('imagem' in fonte) {
    const img = await carregarImagem(fonte.imagem)
    return img === null ? null : assarImagem(img, img.naturalWidth, img.naturalHeight, LADO_DA_TELA)
  }
  if ('pintar' in fonte) return fonte.pintar(VARIANTE_DE_CIMA, LADO_DA_TELA)
  return assarDesenho(fonte.desenhar, fonte.sombra, (VARIANTE_DE_LADO * Math.PI) / 4, VARIANTE_DE_LADO, LADO_DA_TELA)
}

function miniaturaDe(fonte: FonteDaMiniatura): Promise<HTMLCanvasElement | null> {
  const pronta = miniaturas.get(fonte)
  if (pronta !== undefined) return pronta
  const feita = arteDe(fonte).then((arte) => (arte === null ? null : miniaturaDaArte(arte, LADO_DA_TELA)))
  miniaturas.set(fonte, feita)
  return feita
}

/** O objeto no chão, com a sombra, como vai ficar no mapa. `null` = quadrado vazio (o importado que saiu do mapa). */
export function MiniaturaDoCarimbo({ fonte }: { fonte: FonteDaMiniatura | null }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let vivo = true
    const g = ref.current?.getContext('2d')
    if (fonte === null || !g) return
    void miniaturaDe(fonte).then((tela) => {
      if (!vivo || tela === null) return
      g.clearRect(0, 0, LADO_DA_TELA, LADO_DA_TELA)
      g.drawImage(tela, 0, 0)
    })
    return () => {
      vivo = false
    }
  }, [fonte])
  return <canvas ref={ref} className="lb-carimbos__miniatura" width={LADO_DA_TELA} height={LADO_DA_TELA} aria-hidden="true" />
}
