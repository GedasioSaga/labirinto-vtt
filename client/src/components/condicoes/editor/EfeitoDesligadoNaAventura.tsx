import { useMapaNaTela } from '../../../preludio/mesa/mapaNaTela'
import type { CorpoNaTela } from '../../../regras/corpoNaTela'
import { useAdventureStore } from '../../../stores/adventureStore'
import { corpoNaTelaQueVale, useCorpoPorPadrao } from '../../../stores/corpoNaTelaPadraoStore'
import type { EfeitoNaTela } from '../../../types/mapa/fichas'
import { ControleParado } from '../../controleParado/ControleParado'
import { comEfeitoLigado, nomeDoEfeito } from '../../CorpoNaTelaSection'
import type { AvisoDoEfeitoProps } from './EfeitoNaTelaDaCondicao'

/** O efeito da condição e a chave dele em Cena › O corpo na tela. */
const CHAVE_DO_EFEITO: Readonly<Record<EfeitoNaTela, keyof CorpoNaTela>> = { vidaBaixa: 'vidaBaixa', veneno: 'veneno', balanco: 'bebado' }

/**
 * O EFEITO DESLIGADO NA AVENTURA: a condição o pede, e a tela de quem joga não muda. Liga daqui mesmo, sem sair do editor com
 * a condição por salvar. Só com o mapa na tela: pelos Livros da tela inicial, a loja ainda guarda a última aventura.
 */
export function EfeitoDesligadoNaAventura({ efeito, controle }: AvisoDoEfeitoProps) {
  const chave = CHAVE_DO_EFEITO[efeito]
  const mapaNaTela = useMapaNaTela((tela) => tela.editor)
  const padrao = useCorpoPorPadrao((s) => s.padrao)
  const corpo = useAdventureStore((s) => corpoNaTelaQueVale(s.adventure, padrao))
  if (!mapaNaTela || corpo?.[chave]?.ligado === true) return null
  return (
    <ControleParado botao="Ligar agora" aoResolver={() => useAdventureStore.getState().setCorpoNaTela(comEfeitoLigado(corpo, chave))} controle={controle}>
      “{nomeDoEfeito(chave)}” está desligado em Cena › O corpo na tela: ninguém vê este efeito. Ligar vale para a aventura toda.
    </ControleParado>
  )
}
