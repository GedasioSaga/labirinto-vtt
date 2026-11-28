import type { LabirintoDeFabrica } from '../tipos'

/**
 * OS LABIRINTOS DE FÁBRICA DA BOLINHA (28/11): cinco desenhos nossos, do 5 x 5
 * ao 9 x 9, tirados do gerador (`gerarLabirinto`) e congelados aqui em texto
 * para nunca mudarem (o progresso guardado aponta para as casas). Cada um tem a
 * saída alcançável de toda casa aonde a bolinha chega, e os buracos (`o`, só
 * com os buracos ligados) ficam fora do caminho mais curto; o teste confere os
 * dois jeitos.
 *
 * Em texto: (2L+1) linhas de (2L+1) letras, as casas nas posições ímpares; `#`
 * é parede, espaço é passagem, `S` o começo, `E` a saída e `o` um buraco.
 */
export interface DesenhoDeFabrica {
  nome: string
  dificuldade: string
  linhas: readonly string[]
}

export const DESENHOS_DE_FABRICA: Readonly<Record<LabirintoDeFabrica, DesenhoDeFabrica>> = {
  // 5 x 5, 7 inclinações no mínimo.
  primeiro: {
    nome: 'Primeiro declive',
    dificuldade: 'Fácil',
    linhas: [
      '###########',
      '#   #     #',
      '# # # # # #',
      '# #  E# # #',
      '##### # # #',
      '#         #',
      '# #########',
      '#         #',
      '### # ### #',
      '#     #o S#',
      '###########',
    ],
  },
  // 6 x 6, 11 inclinações.
  claustro: {
    nome: 'Claustro',
    dificuldade: 'Médio',
    linhas: [
      '#############',
      '#  o   o   S#',
      '##### # # # #',
      '#     # #   #',
      '# ### ### # #',
      '#   #E      #',
      '# # # ##### #',
      '#o#         #',
      '####### # # #',
      '#         # #',
      '# # ##### # #',
      '#           #',
      '#############',
    ],
  },
  // 7 x 7, 15 inclinações.
  relojoeiro: {
    nome: 'Relojoeiro',
    dificuldade: 'Médio',
    linhas: [
      '###############',
      '#  o   o#    S#',
      '# ### # # # ###',
      '#o    #   #   #',
      '# ### # ##### #',
      '# #   #  E    #',
      '### # # ### ###',
      '#   #o    #   #',
      '# ####### ### #',
      '#   # #   #   #',
      '##### # # # ###',
      '#         #   #',
      '# # # ### ### #',
      '#   #o        #',
      '###############',
    ],
  },
  // 8 x 8, 19 inclinações.
  cripta: {
    nome: 'Cripta das velas',
    dificuldade: 'Difícil',
    linhas: [
      '#################',
      '#   #      o   o#',
      '# # ### # ##### #',
      '# #   #o        #',
      '# ### ##### # # #',
      '# #o    #   #   #',
      '# # ### # # # # #',
      '#     # # #o  # #',
      '##### # # ##### #',
      '#     #   # #   #',
      '# ######### # # #',
      '#         #   # #',
      '# # # # # ##### #',
      '# #   #     #   #',
      '# ##### ##### ###',
      '#S o  #      E  #',
      '#################',
    ],
  },
  // 9 x 9, 23 inclinações.
  serpente: {
    nome: 'Ninho da serpente',
    dificuldade: 'Muito difícil',
    linhas: [
      '###################',
      '#S      #     #   #',
      '# ### # ##### # # #',
      '# # #    o#  E# # #',
      '# # # ### # ### # #',
      '#   #   # #     # #',
      '####### # ### ### #',
      '#   #   #       # #',
      '# # # ##### ##### #',
      '# #   #o          #',
      '# ##### # ####### #',
      '#       #       #o#',
      '# # ### ####### # #',
      '# # #o   o    # # #',
      '# # # ##### ### # #',
      '#   #   # #   # #o#',
      '# ### # # ### # # #',
      '#               # #',
      '###################',
    ],
  },
}
