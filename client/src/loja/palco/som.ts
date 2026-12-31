/**
 * O SOM NA PÁGINA. Cada som é um arquivo pequeno feito pelo pintor de fundo e tocado por um elemento de áudio: abrir uma saída de som própria
 * (`AudioContext`) prendia a página no protótipo. Toca só depois do primeiro gesto dela, como o navegador manda.
 */
import type { Fotos } from './fotos'
import type { NomeDoSom } from './pedidos'

const VOLUME = 0.55
const DE_UMA_VEZ = 6

export interface SomDaLoja {
  tocar(nome: NomeDoSom, forca?: number): void
  fechar(): void
}

export function criarSom(fotos: Pick<Fotos, 'som'>, mudo: () => boolean): SomDaLoja {
  const enderecos = new Map<NomeDoSom, Promise<string | null>>()
  let tocando = 0
  let fechado = false
  const endereco = (nome: NomeDoSom): Promise<string | null> => {
    const tem = enderecos.get(nome) ?? fotos.som(nome).then((onda) => (onda === null || fechado ? null : URL.createObjectURL(onda)))
    enderecos.set(nome, tem)
    return tem
  }
  return {
    tocar(nome, forca = 1) {
      if (mudo() || document.hidden || tocando >= DE_UMA_VEZ) return
      void endereco(nome).then(async (url) => {
        if (url === null || fechado) return
        const audio = new Audio(url)
        audio.volume = Math.min(1, VOLUME * forca)
        tocando++
        audio.addEventListener('ended', () => void tocando--, { once: true })
        try {
          await audio.play()
        } catch {
          // O navegador ainda não deixa tocar: o som se perde, a loja segue.
          tocando--
        }
      })
    },
    fechar() {
      fechado = true
      for (const promessa of enderecos.values()) void promessa.then((url) => url !== null && URL.revokeObjectURL(url))
      enderecos.clear()
    },
  }
}
