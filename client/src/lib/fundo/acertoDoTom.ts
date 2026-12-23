/**
 * O TOM DO REMENDO (23/12/2026, item 27): a tábua copiada ganha, na beira, o tom da tábua que ela continua, e o de dentro fica
 * no meio-termo das quatro beiras: a luz pintada na imagem atravessa o remendo sem degrau. Só o tom muda; o desenho copiado fica
 * inteiro, sem borrar. Pura: quem lê e pinta os px é `cortadorDoFundo.ts`.
 */
import { type Emenda, pesoDaBeira } from './emendas'

/** Até onde o tom de cada tábua entra no remendo, em quartos: dali para dentro vale só o tom da beira toda. */
const ALCANCE_DO_DETALHE = 1.5
/** O que é mais fino que isto, em parte do quarto, é risco, e não tom: o rejunte de fora não vira uma listra aqui dentro. */
const RISCO = 0.4
/** Quanto do quarto, a partir da beira, diz o tom de cada tábua: mais fundo já podia ser a pedra seguinte. */
const RENTE = 0.15
/** A diferença maior que esta, em cada cor, é o rejunte encostado numa pedra: desenho, e não tom. */
const TOM_DEMAIS = 26

const doMeio = (valores: Float32Array): number => valores.sort()[valores.length >> 1]

/**
 * O quanto o tom de cada px ao longo da beira foge do tom dela (`tom`): vermelho, verde e azul de cada um, em fila. `dele` e
 * `meu` são dois quartos de `lado` px, em RGBA.
 */
export function detalheDaBeira(dele: Uint8ClampedArray, meu: Uint8ClampedArray, lado: number, { lado: doLado, tom, tomDele }: Pick<Emenda, 'lado' | 'tom' | 'tomDele'>): Float32Array {
  const emPe = doLado === 'esquerda' || doLado === 'direita'
  const cru = new Float32Array(lado * 3)
  const fila = new Float32Array(Math.max(1, Math.round(lado * RENTE)))
  const daBeira = doLado === 'esquerda' || doLado === 'cima' ? (fundo: number) => lado - 1 - fundo : (fundo: number) => fundo
  for (let i = 0; i < cru.length; i += 1) {
    const [aoLongo, canal] = [Math.floor(i / 3), i % 3]
    for (let k = 0; k < fila.length; k += 1) {
      const p = (emPe ? aoLongo * lado + daBeira(k) : daBeira(k) * lado + aoLongo) * 4 + canal
      fila[k] = dele[p] - meu[p]
    }
    const foge = doMeio(fila) + tomDele[canal] - tom[canal]
    cru[i] = Math.abs(foge) > TOM_DEMAIS ? 0 : foge
  }
  const raio = Math.floor((lado * RISCO) / 2)
  return cru.map((_, i) => {
    const [aoLongo, canal] = [Math.floor(i / 3), i % 3]
    const [de, ate] = [Math.max(0, aoLongo - raio), Math.min(lado - 1, aoLongo + raio)]
    return doMeio(Float32Array.from({ length: ate - de + 1 }, (__, k) => cru[(de + k) * 3 + canal]))
  })
}

/** Acerta o tom de um quarto da folha (`lado` px, RGBA), no lugar. */
export function acertarTom(px: Uint8ClampedArray, lado: number, emendas: readonly (Pick<Emenda, 'lado' | 'longe' | 'forca' | 'tom'> & { readonly detalhe: Float32Array })[]): void {
  if (emendas.length === 0) return
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const soma = [0, 0, 0]
      let pesos = 0
      for (const { lado: doLado, longe, forca, tom, detalhe } of emendas) {
        const emPe = doLado === 'esquerda' || doLado === 'direita'
        const daBeira = doLado === 'esquerda' ? x : doLado === 'direita' ? lado - 1 - x : doLado === 'cima' ? y : lado - 1 - y
        const distancia = longe + (daBeira + 0.5) / lado
        const peso = pesoDaBeira(distancia)
        const some = Math.max(0, 1 - distancia / ALCANCE_DO_DETALHE)
        const aoLongo = (emPe ? y : x) * 3
        for (let canal = 0; canal < 3; canal += 1) soma[canal] += peso * forca * (tom[canal] + detalhe[aoLongo + canal] * some)
        pesos += peso
      }
      const i = (y * lado + x) * 4
      for (let canal = 0; canal < 3; canal += 1) px[i + canal] += soma[canal] / pesos
    }
  }
}
