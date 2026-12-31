import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { NOMES_DOS_TIPOS } from '../../regras/marinha/escolhas'
import { useFerramentaDaMarinha } from '../../stores/ferramentaDaMarinha'
import { TIPOS_DE_BASE, type TipoDeBase } from '../../types/mapa/marinha'

/** O que a busca do Objeto aceita para cada base, além do nome dela. */
const DE_TODAS = ['base', 'marinha', 'militar', 'quartel', 'naval', 'forte', 'canhão', 'muralha']
const APELIDOS: Readonly<Record<TipoDeBase, readonly string[]>> = {
  simples: ['posto', 'vigia', 'fortim', 'pequena'],
  media: ['pátio', 'doca', 'guarnição'],
  gigante: ['estaleiro', 'quartel-general', 'arsenal', 'doca seca', 'hangar', 'enorme'],
  fortaleza: ['castelo', 'torre', 'cidadela', 'ponte levadiça', 'estrela', 'anéis'],
  ilha: ['porto', 'praia', 'farol', 'vila', 'baía', 'arquipélago'],
}
const NOME = (tipo: TipoDeBase): string => (tipo === 'fortaleza' || tipo === 'ilha' ? NOMES_DOS_TIPOS[tipo].nome : `Base ${NOMES_DOS_TIPOS[tipo].nome.toLowerCase()}`)

export interface BaseAchada {
  readonly tipo: TipoDeBase
  readonly nome: string
}

/** As bases com todas as palavras da busca, no nome ou no apelido, pelo começo da palavra. */
export function acharBases(consulta: string): readonly BaseAchada[] {
  const pedacos = normalizarParaBusca(consulta).split(/\s+/).filter((p) => p !== '')
  if (pedacos.length === 0) return []
  return TIPOS_DE_BASE.filter((tipo) => {
    const texto = ` ${normalizarParaBusca([NOME(tipo), ...APELIDOS[tipo], ...DE_TODAS].join(' '))}`
    return pedacos.every((pedaco) => texto.includes(` ${pedaco}`))
  }).map((tipo) => ({ tipo, nome: NOME(tipo) }))
}

/** Abre a seção com a base já escolhida; a ferramenta na mão continua a mesma. */
export function escolherBase(id: string): void {
  const tipo = TIPOS_DE_BASE.find((t) => t === id)
  if (tipo !== undefined) useFerramentaDaMarinha.getState().abrirCom(tipo)
}
