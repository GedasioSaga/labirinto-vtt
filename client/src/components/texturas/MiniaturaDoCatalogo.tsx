/** A MINIATURA DE UMA TEXTURA do catálogo: gerada uma por vez, fora da página quando dá (senão em fatias), e guardada. O painel das Texturas e a barrinha da mancha usam a mesma. */
import { useEffect, useRef } from 'react'
import { FATIA_DO_LADRILHO_MS, LADO_DA_MINIATURA, parteDoLadrilho, pixelsEmFatias } from '../../texturas/ladrilhos'
import { ladrilhoNoWorker } from '../../texturas/ladrilhosNoWorker'
import type { TexturaDoCatalogo } from '../../texturas/catalogo'

const miniaturas = new Map<string, Uint8ClampedArray>()
let filaDeMiniaturas: Promise<void> = Promise.resolve()
/** 2×2 amostras por pixel: a borda da copa não serrilha no tamanho pequeno. */
const AMOSTRAS_DA_MINIATURA = 2
/**
 * Quanto do mundo a miniatura mostra, no máximo (em px do protótipo do
 * relevo, o metro da `escala`). As de ladrilho grande (Bosque, Pântano, Terra)
 * mostram só um pedaço dele: inteiro, a árvore e a poça saíam miúdas ao lado
 * das outras miniaturas.
 */
const ESCALA_DA_MINIATURA = 64

/** As de chão de masmorra (medidas em casas) mostram duas casas: a tábua e a lajota com o tamanho de ler. */
const CASAS_DA_MINIATURA = 2

function parteDaMiniatura(textura: TexturaDoCatalogo): number {
  return Math.min(1, textura.casas !== undefined ? CASAS_DA_MINIATURA / textura.casas : ESCALA_DA_MINIATURA / textura.escala)
}

/** `aindaQuer`: o cartão que saiu da tela (a busca filtrou a lista) perde a vez. Sem isto os da busca esperavam o catálogo inteiro. */
function miniaturaDe(textura: TexturaDoCatalogo, aindaQuer: () => boolean): Promise<Uint8ClampedArray | null> {
  const chave = `${textura.origem}:${textura.id}`
  const pronta = miniaturas.get(chave)
  if (pronta !== undefined) return Promise.resolve(pronta)
  // Uma por vez e em fatias de poucos ms: a miniatura da Serra inteira custava
  // ~170 ms numa tarefa só, e abrir o painel somava ~750 ms de travadas.
  // No worker (22/12/2026) porque as gramas de lâminas e os chãos de terra
  // preparam o ladrilho inteiro na 1ª cor, 100 a 265 ms que fatia nenhuma divide.
  const vez = filaDeMiniaturas.then(async () => {
    const ja = miniaturas.get(chave)
    if (ja !== undefined) return ja
    if (!aindaQuer()) return null
    const parte = parteDaMiniatura(textura)
    const fora = () => ladrilhoNoWorker(textura.id, LADO_DA_MINIATURA, AMOSTRAS_DA_MINIATURA, parte)
    const dados = await pixelsEmFatias(parteDoLadrilho(textura.cor, parte), LADO_DA_MINIATURA, () => false, FATIA_DO_LADRILHO_MS, AMOSTRAS_DA_MINIATURA, fora)
    // Cor de um pacote que lança: sem miniatura (o quadro fica vazio), e a fila segue.
    if (dados !== null) miniaturas.set(chave, dados)
    return dados
  })
  filaDeMiniaturas = vez.then(() => undefined)
  return vez
}

export function MiniaturaDoCatalogo({ textura }: { textura: TexturaDoCatalogo }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let vivo = true
    void miniaturaDe(textura, () => vivo).then((dados) => {
      if (!vivo || dados === null) return
      const g = ref.current?.getContext('2d')
      if (g) g.putImageData(new ImageData(new Uint8ClampedArray(dados), LADO_DA_MINIATURA, LADO_DA_MINIATURA), 0, 0)
    })
    return () => {
      vivo = false
    }
  }, [textura])
  return <canvas ref={ref} className="lb-texturas__miniatura" width={LADO_DA_MINIATURA} height={LADO_DA_MINIATURA} aria-hidden="true" />
}
