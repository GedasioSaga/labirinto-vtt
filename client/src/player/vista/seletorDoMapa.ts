/**
 * O MAPA EM QUE ELA JOGA. Num piso alto a página monta dois mapas, e o de baixo (`data-vista-de-baixo`, borrado e sem toque)
 * vem antes no DOM: procurar só por `canvas[data-camera]` acha o errado. Quem lê a câmera do mapa na página dela usa este.
 */
export const MAPA_DA_JOGADORA = 'canvas[data-camera]:not([data-vista-de-baixo] canvas)'
