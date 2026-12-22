/**
 * O ALVO DE CADA CASA DA BARRA (22/12/2026, item 45): como ele se chama agora e se ainda existe. A casa mostra o nome de
 * hoje (a cena renomeada muda na barra); o nome gravado é o de quem sumiu e o da rolagem. Pura: o mundo chega pronto.
 */
import { entradaDoObjeto, mapObjectKey, mapObjectOf } from '../mapObjects'
import { comMaiuscula } from '../../regras/automacao/frases'
import { nomeDoObjeto } from '../../regras/automacao/nomes'
import type { MapData } from '../../types/map'
import type { AcaoDaBarra, CasaDaBarra } from './tipos'

/** O que a barra pergunta ao programa. `undefined` = ainda não dá para saber (lendo): ninguém é dado como sumido. */
export interface MundoDaBarra {
  som: (id: string) => { nome: string; musica: boolean } | null | undefined
  cena: (id: string) => { nome: string } | null
  personagem: (id: string) => { nome: string } | null
  mapa: (cenaId: string) => MapData | undefined
}

export interface AlvoDaBarra {
  nome: string
  /** Por que a casa não faz nada; `null` = o alvo existe. */
  motivo: string | null
}

/** O que cada tipo é, para o balão da casa e o título do grupo no "Pôr aqui". */
export const TIPO_NA_BARRA: Readonly<Record<AcaoDaBarra['tipo'], string>> = {
  som: 'Som',
  cena: 'Cena',
  personagem: 'Ficha do personagem',
  peca: 'Ir até a peça',
  automacao: 'Acionar',
  rolagem: 'Rolagem',
}

export const NOME_DA_PECA = { ficha: 'Ficha', objeto: 'Objeto', pino: 'Pino' } as const

const primeiroCheio = (...nomes: readonly (string | undefined)[]): string => nomes.find((nome) => nome !== undefined && nome.trim() !== '')?.trim() ?? ''

/** O nome da peça no mapa dela; `null` = saiu do mapa. O objeto comum não tem rótulo: vale o nome do catálogo. */
function nomeNoMapa(map: MapData, peca: 'ficha' | 'objeto' | 'pino', id: string): string | null {
  if (peca === 'objeto') {
    const prop = map.props.find((p) => p.id === id)
    if (prop === undefined) return null
    return primeiroCheio(entradaDoObjeto(map, id)?.name, comMaiuscula(nomeDoObjeto(prop).nome))
  }
  if (peca === 'pino') {
    const pino = map.pins.find((p) => p.id === id)
    if (pino === undefined) return null
    return primeiroCheio(pino.nome, mapObjectOf(map, mapObjectKey('pin', id))?.name, NOME_DA_PECA.pino)
  }
  const ficha = map.tokens.find((t) => t.id === id)
  return ficha === undefined ? null : primeiroCheio(ficha.name, NOME_DA_PECA.ficha)
}

export function alvoDaCasa({ nome, acao }: Pick<CasaDaBarra, 'nome' | 'acao'>, mundo: MundoDaBarra): AlvoDaBarra {
  const achado = (atual: string): AlvoDaBarra => ({ nome: primeiroCheio(atual, nome, TIPO_NA_BARRA[acao.tipo]), motivo: null })
  const sumiu = (motivo: string): AlvoDaBarra => ({ nome: primeiroCheio(nome, TIPO_NA_BARRA[acao.tipo]), motivo })
  switch (acao.tipo) {
    case 'som': {
      const som = mundo.som(acao.somId)
      return som === null ? sumiu('Este som saiu da biblioteca.') : achado(som?.nome ?? '')
    }
    case 'cena': {
      const cena = mundo.cena(acao.cenaId)
      return cena === null ? sumiu('Esta cena saiu da aventura.') : achado(cena.nome)
    }
    case 'personagem': {
      const personagem = mundo.personagem(acao.personagemId)
      return personagem === null ? sumiu('Este personagem foi apagado.') : achado(personagem.nome)
    }
    case 'peca':
    case 'automacao': {
      if (mundo.cena(acao.cenaId) === null) return sumiu('A cena desta peça saiu da aventura.')
      const map = mundo.mapa(acao.cenaId)
      if (map === undefined) return achado('')
      const atual = nomeNoMapa(map, acao.tipo === 'peca' ? acao.peca : acao.onde, acao.id)
      return atual === null ? sumiu('Esta peça saiu do mapa.') : achado(atual)
    }
    case 'rolagem':
      return { nome: primeiroCheio(nome, acao.formula), motivo: null }
  }
}
