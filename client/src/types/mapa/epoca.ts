/**
 * ÉPOCA E PADRÃO (Cidade viva, contrato da V1, `docs/planos/cidade-viva/PLANO.md`). Um tipo só de época para o
 * programa inteiro.
 *
 * A ÉPOCA DA CENA (28/12/2026) é `MapData.epoca`, escolhida na página Cena: veste a gente, muda a fachada dos prédios e diz
 * por onde o painel Objeto e o Interior abrem. Só esconde da lista, nunca tranca. A época da CIDADE (`Cidade.epoca`) é outra
 * coisa: vale para os nomes e os ofícios. O padrão é só da zona: o mapa não o guarda.
 */

/** A época de uma cena: antes da indústria (a fantasia conta como medieval) ou a de hoje. */
export type Epoca = 'medieval' | 'moderno'

/** As épocas, na ordem em que a tela mostra. */
export const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']

/**
 * O padrão de uma zona da cidade (parte 2: zona = uso + padrão). Muda a roupa, a fachada, quantos moram por casa e,
 * no interior pronto, a peça e a densidade (rico = cama de casal, tapete e enfeite; pobre = catre, menos peças).
 */
export type PadraoDaZona = 'rico' | 'medio' | 'pobre'

/** Os padrões, do mais rico ao mais pobre (a ordem da tela). */
export const PADROES_DA_ZONA: readonly PadraoDaZona[] = ['rico', 'medio', 'pobre']
