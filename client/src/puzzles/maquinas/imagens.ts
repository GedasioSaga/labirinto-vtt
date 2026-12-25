import type { CSSProperties } from 'react'
import type { ModeloDeMaquina } from '../tipos'
import { LARGURA_DO_QUADRO, medidaDaParte, VISUAL_DA_MAQUINA } from './maquinas'

/** As imagens dos visuais de máquina, feitas no estúdio e levadas dentro do app pelo Vite. */
const URLS = import.meta.glob<string>('./imagens/*/*.webp', { eager: true, query: '?url', import: 'default' })

export function urlDaMaquina(modelo: ModeloDeMaquina, imagem: string): string | null {
  return URLS[`./imagens/${modelo}/${imagem}.webp`] ?? null
}

/** Tudo o que o quadro deste visual mostra, do começo ao fim: é o que se espera antes de mostrar. */
export function imagensDoVisual(modelo: ModeloDeMaquina): readonly string[] {
  const { partes, fim } = VISUAL_DA_MAQUINA[modelo]
  return ['base', ...partes.map((parte) => parte.id), ...(modelo === 'comporta' ? ['agua'] : []), ...(fim === undefined ? [] : ['luz']), 'bocal-redondo', 'bocal-quadrado']
}

/** A miniatura do modelo, para o editor e o "Meus puzzles". */
export const urlDaMiniatura = (modelo: ModeloDeMaquina): string | null => urlDaMaquina(modelo, 'mini')

/** O lado do encaixe de fábrica (9,4% da largura): foi nesse tamanho que o estúdio fez os bocais. */
const LADO_DO_BOCAL = LARGURA_DO_QUADRO * 0.094

/**
 * O bocal de cada máquina, para o CSS dos encaixes: a imagem e o tamanho dela em relação ao botão. Fica no quadro, e não
 * na arte, porque o encaixe é um botão por cima dela e anda para onde o mestre o puser.
 */
export function estiloDosBocais(modelo: ModeloDeMaquina): CSSProperties {
  const estilo: Record<string, string> = {}
  for (const forma of ['redondo', 'quadrado'] as const) {
    const src = urlDaMaquina(modelo, `bocal-${forma}`)
    const medida = medidaDaParte(modelo, `bocal-${forma}`)
    if (src === null || medida === null) continue
    estilo[`--qmq-${forma}`] = `url(${src})`
    estilo[`--qmq-${forma}-lado`] = `${((medida[2] / LADO_DO_BOCAL) * 100).toFixed(2)}%`
  }
  const giro = VISUAL_DA_MAQUINA[modelo].giraAsPecas
  if (giro !== undefined) {
    estilo['--qmq-peca'] = `rotate(${giro.graus}deg)`
    estilo['--qmq-peca-volta'] = `rotate(${-giro.graus}deg)`
    estilo['--qmq-peca-curva'] = `var(--qmq-curva-${giro.curva})`
    estilo['--qmq-peca-dura'] = `${giro.duraMs}ms`
  }
  return estilo
}
