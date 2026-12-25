/** As medidas do estúdio, em px do quadro de 1600 x 1000. Feito por `pos_barco.py`: não edite à mão. */
import type { DesenhoDoBarco } from '../tipos'

/** `[x, y, largura, altura]`, pelo canto. */
export type CantoETamanho = readonly [number, number, number, number]
type Par = readonly [number, number]

export interface MedidasDoBarco {
  camadas: Readonly<Record<'amarra-cortada' | 'amarra-nova' | 'amarra' | 'buraco' | 'cabine' | 'canhao' | 'casco' | 'conves-novo' | 'conves-quebrado' | 'cordame' | 'ferragem' | 'figura' | 'lanterna' | 'leme' | 'mastro' | 'pano' | 'porao' | 'reforco' | 'remendo' | 'remos' | 'tala' | 'toco' | 'vela-maior' | 'vela' | 'vela-rasgada', CantoETamanho>> & { readonly outros?: CantoETamanho }
  pivos: Readonly<Record<'mastro' | 'leme' | 'lanterna', Par>>
  medidas: { buraco: Par; rasgo: Par; cabeco: Par; cunho: Par; topo: number; quilha: number }
}

export const AGUA: CantoETamanho = [0, 819, 1600, 261]

export const MEDIDAS_DOS_BARCOS: Readonly<Record<DesenhoDoBarco, MedidasDoBarco>> = {
  bote: {
    camadas: {
      'amarra-cortada': [889, 571, 267, 273],
      'amarra-nova': [889, 571, 267, 207],
      amarra: [889, 571, 267, 154],
      buraco: [432, 629, 181, 155],
      cabine: [267, 474, 212, 177],
      canhao: [599, 566, 171, 88],
      casco: [223, 567, 729, 246],
      'conves-novo': [642, 579, 234, 85],
      'conves-quebrado': [626, 536, 264, 130],
      cordame: [265, 228, 663, 409],
      ferragem: [216, 682, 69, 67],
      figura: [896, 491, 101, 139],
      lanterna: [803, 469, 71, 138],
      leme: [194, 577, 131, 235],
      mastro: [344, 198, 305, 434],
      pano: [456, 362, 115, 110],
      porao: [658, 567, 154, 62],
      reforco: [243, 603, 677, 168],
      remendo: [427, 648, 190, 109],
      remos: [314, 599, 449, 296],
      tala: [605, 511, 50, 105],
      toco: [617, 513, 30, 150],
      'vela-maior': [471, 207, 447, 383],
      vela: [366, 226, 258, 339],
      'vela-rasgada': [366, 226, 258, 339],
    },
    pivos: { mastro: [632, 556], leme: [250, 594], lanterna: [846, 522] },
    medidas: { buraco: [535, 693], rasgo: [520, 420], cabeco: [1112, 690], cunho: [916, 580], topo: 214, quilha: 802 },
  },
  pesca: {
    camadas: {
      'amarra-cortada': [1010, 519, 146, 325],
      'amarra-nova': [1010, 519, 146, 259],
      amarra: [1010, 519, 146, 205],
      buraco: [410, 605, 232, 178],
      cabine: [163, 383, 270, 234],
      canhao: [624, 520, 209, 97],
      casco: [114, 473, 1017, 350],
      'conves-novo': [676, 531, 292, 105],
      'conves-quebrado': [663, 480, 316, 147],
      cordame: [171, 110, 945, 492],
      ferragem: [115, 652, 69, 107],
      figura: [1011, 421, 123, 169],
      lanterna: [897, 420, 71, 138],
      leme: [82, 547, 142, 275],
      mastro: [226, 76, 422, 520],
      pano: [357, 277, 146, 139],
      porao: [691, 511, 192, 80],
      reforco: [138, 554, 900, 218],
      remendo: [403, 621, 244, 140],
      remos: [255, 560, 570, 340],
      tala: [601, 461, 50, 131],
      toco: [610, 477, 35, 167],
      'vela-maior': [393, 95, 715, 416],
      vela: [247, 114, 369, 410],
      'vela-rasgada': [247, 114, 369, 410],
    },
    pivos: { mastro: [628, 520], leme: [150, 564], lanterna: [938, 473] },
    medidas: { buraco: [541, 680], rasgo: [438, 352], cabeco: [1112, 690], cunho: [1036, 528], topo: 96, quilha: 812 },
  },
  navio: {
    camadas: {
      'amarra-cortada': [984, 490, 172, 354],
      'amarra-nova': [984, 490, 172, 288],
      amarra: [984, 490, 172, 234],
      buraco: [375, 604, 234, 180],
      cabine: [62, 313, 250, 203],
      canhao: [589, 504, 209, 97],
      casco: [42, 402, 1100, 432],
      'conves-novo': [606, 522, 289, 104],
      'conves-quebrado': [593, 469, 313, 149],
      cordame: [450, 66, 676, 518],
      ferragem: [54, 688, 69, 81],
      figura: [991, 393, 123, 168],
      lanterna: [877, 383, 70, 138],
      leme: [22, 583, 142, 249],
      mastro: [456, 32, 277, 457],
      outros: [223, 98, 733, 494],
      pano: [483, 292, 145, 139],
      porao: [339, 515, 196, 79],
      reforco: [68, 514, 942, 263],
      remendo: [368, 621, 247, 141],
      remos: [193, 620, 635, 344],
      tala: [568, 416, 51, 131],
      toco: [578, 433, 35, 170],
      'vela-maior': [313, 144, 799, 330],
      vela: [478, 260, 234, 197],
      'vela-rasgada': [478, 260, 234, 197],
    },
    pivos: { mastro: [596, 476], leme: [90, 600], lanterna: [918, 437] },
    medidas: { buraco: [511, 679], rasgo: [560, 366], cabeco: [1112, 690], cunho: [1010, 500], topo: 52, quilha: 822 },
  },
}
