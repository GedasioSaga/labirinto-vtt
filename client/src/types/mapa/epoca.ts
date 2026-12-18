/**
 * ÉPOCA E PADRÃO (Cidade viva, contrato da V1, `docs/planos/cidade-viva/PLANO.md`). Um tipo só de época para o
 * programa inteiro: o interior pronto (V1), o filtro do painel Objeto e a roupa e a fachada (a partir da V3, quando a
 * cena ganha `MapData.epoca`). Na V1 é só tipo: o arranjo do interior recebe a época e o padrão, e o mapa não guarda
 * nenhum dos dois.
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
