import type { QuadroDaPeca } from '../../types/mapa/quadro'
import { leituraDaFonte, soONome, type LeitorDoPreludio } from '../reveladoNoPino'
import { chaveDoNome, jaVe } from './estado'

/**
 * O QUADRO COMO UMA PESSOA O VÊ (29/12/2026). A PORTA ÚNICA DO SEGREDO: a mensagem à jogadora, o aviso de novidade e o "Ver como"
 * do mestre saem todos daqui. Monta do zero, campo a campo: coisa escondida, quantas são, quem mais vê e a cópia do nome não têm
 * por onde sair. O barbante só sai com as duas pontas na lista dela.
 *
 * O CARTÃO DO PRELÚDIO tem duas travas: revelado no quadro E o nome revelado a ela no Prelúdio. O quadro nunca alarga o Prelúdio.
 */

interface NaVista {
  id: string
  x: number
  y: number
}

export interface FotoNaVista extends NaVista {
  tipo: 'foto'
  imagem: string
  legenda?: string
}
export interface BilheteNaVista extends NaVista {
  tipo: 'bilhete'
  texto: string
  de?: string
  /** Foi ela quem prendeu: pode tirar. */
  meu?: true
}
export interface CartaoNaVista extends NaVista {
  tipo: 'cartao'
  /** O título de agora. */
  nome: string
  /** O verbete, quando ela tem o cartão dele: o retrato e o texto a página já recebeu pelo Prelúdio. */
  verbeteId?: string
}
export type CoisaNaVista = FotoNaVista | BilheteNaVista | CartaoNaVista

export interface FioNaVista {
  id: string
  de: string
  para: string
  palavra?: string
}

export interface VistaDoQuadro {
  coisas: CoisaNaVista[]
  fios: FioNaVista[]
}

/** Quem olha: a chave do nome dela, o que ela lê do Prelúdio e os verbetes de que já tem o cartão. */
export interface QuemOlha {
  chave: string
  le: LeitorDoPreludio | undefined
  cartoes: ReadonlySet<string>
}

export function vistaDoQuadro(quadro: QuadroDaPeca, { chave, le, cartoes }: QuemOlha): VistaDoQuadro {
  const coisas = quadro.itens.flatMap((coisa): CoisaNaVista[] => {
    if (!jaVe(coisa.vistoPor, chave)) return []
    const lugar = { id: coisa.id, x: coisa.x, y: coisa.y }
    if (coisa.tipo === 'foto') return [{ ...lugar, tipo: 'foto', imagem: coisa.imagem, ...(coisa.legenda === undefined ? {} : { legenda: coisa.legenda }) }]
    if (coisa.tipo === 'bilhete') {
      const dela = coisa.de === undefined ? {} : { de: coisa.de, ...(chaveDoNome(coisa.de) === chave ? { meu: true as const } : {}) }
      return [{ ...lugar, tipo: 'bilhete', texto: coisa.texto, ...dela }]
    }
    const { nome, titulo } = leituraDaFonte(le, soONome(coisa.verbeteId))
    if (!nome || titulo === undefined || titulo.trim() === '') return []
    return [{ ...lugar, tipo: 'cartao', nome: titulo.trim(), ...(cartoes.has(coisa.verbeteId) ? { verbeteId: coisa.verbeteId } : {}) }]
  })
  const vistas = new Set(coisas.map(({ id }) => id))
  const fios = quadro.fios.filter(({ de, para }) => vistas.has(de) && vistas.has(para)).map(({ id, de, para, palavra }) => ({ id, de, para, ...(palavra === undefined ? {} : { palavra }) }))
  return { coisas, fios }
}
