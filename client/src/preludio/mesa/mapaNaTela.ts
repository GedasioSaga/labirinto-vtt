import { create } from 'zustand'

/**
 * O MAPA QUE ESTÁ MESMO ABERTO (24/12/2026). As lojas do editor não dizem: elas
 * nascem com um "Mapa sem título" e, ao voltar ao menu, guardam o último mapa.
 * Quem sabe é o App (a tela de agora e o arquivo do mapa), e ele conta aqui a
 * cada desenho. O Prelúdio e a mesa dele só tratam como aberto o que está na
 * tela do editor. Pequeno de propósito: mora no pacote principal.
 */
export interface MapaNaTela {
  /** O editor de mapas é a tela de agora. */
  readonly editor: boolean
  /** O map.json do mapa das lojas; `null` = nunca salvo (ou nenhum). */
  readonly caminho: string | null
}

export const useMapaNaTela = create<MapaNaTela>()(() => ({ editor: false, caminho: null }))

/** Só o App chama. */
export function contarMapaNaTela(editor: boolean, caminho: string | null): void {
  const antes = useMapaNaTela.getState()
  if (antes.editor !== editor || antes.caminho !== caminho) useMapaNaTela.setState({ editor, caminho })
}

/** Um link acha o mapa pela pasta dele: sem arquivo, ou num arquivo solto fora da pasta dos mapas, não há endereço para ligar. */
export function temEndereco(caminho: string | null, chave: string): boolean {
  return caminho !== null && caminho.split(/[\\/]/).slice(0, -1).includes(chave)
}
