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
  /** Quantos elementos de áudio ainda leem cada endereço: soltar antes do fim deixa o som mudo e um erro no registro da página. */
  const emUso = new Map<string, number>()
  let tocando = 0
  let fechado = false
  const soltar = (url: string): void => {
    tocando--
    const resta = (emUso.get(url) ?? 1) - 1
    emUso.set(url, resta)
    if (fechado && resta === 0) URL.revokeObjectURL(url)
  }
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
        emUso.set(url, (emUso.get(url) ?? 0) + 1)
        let vivo = true
        const acabou = (): void => {
          if (vivo) soltar(url)
          vivo = false
        }
        audio.addEventListener('ended', acabou, { once: true })
        audio.addEventListener('error', acabou, { once: true })
        try {
          await audio.play()
        } catch {
          // O navegador ainda não deixa tocar: o som se perde, a loja segue.
          acabou()
        }
      })
    },
    fechar() {
      fechado = true
      // O sino da porta ainda toca quando a loja some: quem o solta é o fim dele.
      for (const promessa of enderecos.values()) void promessa.then((url) => url !== null && (emUso.get(url) ?? 0) === 0 && URL.revokeObjectURL(url))
      enderecos.clear()
    },
  }
}
