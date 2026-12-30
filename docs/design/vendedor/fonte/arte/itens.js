// As mercadorias, desenhadas uma a uma numa caixa de 100 x 100, com o pé em y = 97. Luz de cima à esquerda em todas.
import { alfa, contorno, criarPena, elipse, espelhar, linear, liso, mistura, pol, radial, ret, tom, veios } from './pena.js'
import { ITENS } from '../conta/catalogo.js'
import { misturar, sorteio } from '../conta/sorteio.js'

const COURO = '#7a573a'
const metalClaro = (p, d, o = 0.75) => p.brilho(d, 1.7, o, '#fbfbf4')

export const PINTORES = {
  espada(p, { lamina, cabo, guarda, comp }) {
    const alto = 74 * comp
    const g = 97 - 25 * Math.min(1, comp + 0.12)
    const ponta = Math.max(2, g - alto + 12)
    p.grupo({ giro: comp > 0.7 ? 16 : 30, px: 50, py: 80, ex: comp > 0.7 ? 1.12 : 1.4 }, () => {
      const l = 6.4 + (comp < 0.7 ? 0 : 1)
      p.volume(pol([[50 - l, g], [50 - l * 0.92, ponta + 11], [50, ponta], [50 + l * 0.92, ponta + 11], [50 + l, g]]), lamina, { larg: 3 })
      p.cheio(pol([[50, ponta + 1], [50 + l * 0.88, ponta + 11], [50 + l, g], [50, g]]), tom(lamina, -0.12), { op: 0.5 })
      p.traco(pol([[50, ponta + 12], [50, g - 2]], false), tom(lamina, -0.2), 1.5, { op: 0.65 })
      metalClaro(p, pol([[50 - l * 0.55, ponta + 13], [50 - l * 0.55, g - 8]], false))
      p.volume(ret(47, g + 3, 6, 21 * Math.min(1, comp + 0.15), 2), cabo, { larg: 1.6 })
      for (let i = 0; i < 4; i++) p.traco(pol([[47.4, g + 8 + i * 4.4], [52.6, g + 6 + i * 4.4]], false), tom(cabo, -0.13), 1.1, { op: 0.8 })
      const a = 12 + comp * 4
      p.volume(liso([[50 - a, g - 1], [50 - a * 0.5, g - 2.6], [50, g - 3], [50 + a * 0.5, g - 2.6], [50 + a, g - 1], [50 + a, g + 3], [50, g + 4], [50 - a, g + 3]]), guarda, { larg: 1.8 })
      p.volume(elipse(50, g + 25 * Math.min(1, comp + 0.12), 4, 3.8), guarda, { larg: 1.6 })
    })
  },
  machado(p, { ferro, cabo }, r) {
    p.grupo({ giro: 12, px: 50, py: 60 }, () => {
      p.volume(liso([[47, 12], [53, 11], [53.5, 50], [55, 92], [54, 97], [48, 97], [47, 92], [46.5, 50]]), cabo, { larg: 2, dentro: () => veios(p, 46, 12, 9, 85, cabo, r, { n: 2, no: 0 }) })
      p.volume(liso([[46, 14], [57, 14], [62, 12], [73, 5], [80, 14], [82, 27], [78, 40], [72, 46], [63, 34], [57, 32], [46, 32]], true, 0.8), ferro, { larg: 4 })
      p.traco(liso([[74, 6], [81, 16], [82, 28], [77, 41], [73, 45]], false), tom(ferro, 0.2), 2.4, { op: 0.9 })
      p.cheio(elipse(51, 23, 2, 2), tom(ferro, -0.2))
    })
  },
  martelo(p, { ferro, cabo }, r) {
    p.grupo({ giro: -14, px: 50, py: 60 }, () => {
      p.volume(liso([[46, 34], [54, 34], [54.5, 60], [56, 92], [53, 97], [47, 97], [45, 92], [46, 60]]), cabo, { larg: 2.2, dentro: () => veios(p, 45, 34, 11, 62, cabo, r, { n: 2, no: 0 }) })
      p.volume(ret(24, 13, 52, 23, [4, 7, 7, 4]), ferro, { larg: 4 })
      p.volume(ret(20, 10.5, 12, 28, 3), tom(ferro, 0.05), { larg: 2.6 })
      p.volume(ret(44, 11, 12, 27, 2), tom(ferro, -0.05), { larg: 2 })
      metalClaro(p, pol([[36, 17], [42, 17]], false), 0.6)
    })
  },
  escudo(p, { madeira, aro, tinta }, r) {
    p.volume(elipse(50, 54, 41, 42), aro, { larg: 5 })
    const dentro = elipse(50, 54, 34.5, 35.5)
    p.volume(dentro, madeira, { larg: 3, dentro: () => {
      for (let i = 0; i < 5; i++) { const x = 15.5 + i * 13.8; p.cheio(ret(x, 16, 13.8, 76), tom(madeira, (r() - 0.5) * 0.05), { op: 0.7 }); veios(p, x, 18, 13.8, 72, madeira, r, { n: 2, no: 0.1 }); p.traco(pol([[x, 16], [x, 92]], false), tom(madeira, -0.17), 1.2, { op: 0.8 }) }
      p.cheio(pol([[14, 40], [86, 40], [86, 52], [14, 52]]), tinta, { op: 0.72 })
      p.cheio(pol([[44, 16], [56, 16], [56, 92], [44, 92]]), tinta, { op: 0.72 })
    } })
    p.volume(elipse(50, 53, 11, 11), aro, { larg: 4 })
    metalClaro(p, liso([[43.5, 50], [46, 46], [50, 44.6]], false))
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; p.cheio(elipse(50 + Math.cos(a) * 37.8, 54 + Math.sin(a) * 38.8, 1.7), tom(aro, 0.13)).traco(elipse(50 + Math.cos(a) * 37.8, 54 + Math.sin(a) * 38.8, 1.7), contorno(aro), 0.8) }
  },
  elmo(p, { ferro, faixa }) {
    p.cheio(liso([[22, 74], [50, 80], [78, 74], [76, 94], [50, 97], [24, 94]]), tom('#5b4336', -0.05))
    p.volume(liso([[50, 14], [70, 20], [82, 42], [83, 68], [78, 92], [64, 95], [61, 74], [50, 71], [39, 74], [36, 95], [22, 92], [17, 68], [18, 42], [30, 20]]), ferro, { larg: 7 })
    p.volume(liso([[16, 58], [34, 61], [50, 62], [66, 61], [84, 58], [84, 67], [66, 71], [50, 72], [34, 71], [16, 67]]), faixa, { larg: 2.4 })
    p.volume(liso([[46, 14], [54, 14], [54.5, 62], [54, 86], [50, 90], [46, 86], [45.5, 62]]), faixa, { larg: 2.2 })
    metalClaro(p, liso([[27, 50], [28.5, 36], [36, 24]], false))
    for (const x of [24, 36, 64, 76]) p.cheio(elipse(x, 65.5, 1.5), tom(faixa, 0.16))
  },
  couraca(p, { ferro, couro }) {
    p.volume(liso(espelhar([[50, 20], [59, 17], [68, 8], [82, 13], [86, 30], [79, 44], [82, 64], [77, 84], [64, 94], [50, 97]]), true, 0.85), ferro, { larg: 7 })
    p.traco(liso([[50, 22], [50.6, 55], [50, 95]], false), tom(ferro, -0.18), 1.8, { op: 0.75 })
    p.traco(liso([[25, 52], [37, 60], [50, 57], [63, 60], [75, 52]], false), tom(ferro, -0.15), 1.7, { op: 0.6 })
    p.traco(liso([[26, 72], [50, 80], [74, 72]], false), tom(ferro, -0.13), 1.5, { op: 0.55 })
    metalClaro(p, liso([[29, 47], [31, 34], [39, 28]], false)); metalClaro(p, liso([[56, 40], [60, 33], [65, 30]], false), 0.45)
    for (const [x, g] of [[26, -16], [74, 16]]) p.grupo({ giro: g, px: x, py: 14 }, () => p.volume(ret(x - 6, 5, 12, 20, 3), couro, { larg: 2 }).volume(ret(x - 4, 15, 8, 6, 1), '#b89552', { larg: 1.2 }))
  },
  ferradura(p, { ferro }) {
    const d = liso([[27, 92], [17, 66], [22, 34], [50, 18], [78, 34], [83, 66], [73, 92], [62, 90], [68, 66], [64, 46], [50, 36], [36, 46], [32, 66], [38, 90]], true, 0.9)
    p.volume(d, ferro, { larg: 4.4 })
    for (const [x, y] of [[25, 68], [27, 48], [38, 32], [62, 32], [73, 48], [75, 68]]) p.cheio(ret(x - 2, y - 2, 4, 4, 1), tom(ferro, -0.24)).traco(pol([[x - 2, y + 2.4], [x + 2, y + 2.4]], false), tom(ferro, 0.17), 0.9)
  },
  picareta(p, { ferro, cabo }, r) {
    p.grupo({ giro: 10, px: 50, py: 60 }, () => {
      p.volume(liso([[46.5, 16], [53.5, 16], [54, 56], [55.5, 93], [53, 97], [47, 97], [45, 93], [46, 56]]), cabo, { larg: 2.2, dentro: () => veios(p, 45, 18, 11, 78, cabo, r, { n: 2, no: 0 }) })
      p.volume(liso([[8, 42], [22, 24], [42, 14], [58, 14], [78, 24], [93, 44], [77, 33], [60, 27], [40, 27], [23, 32]], true, 0.8), ferro, { larg: 3.4 })
      p.volume(ret(42, 11, 16, 20, 3), tom(ferro, -0.04), { larg: 2.4 })
      metalClaro(p, liso([[22, 26], [32, 20], [40, 17.6]], false), 0.55)
    })
  },
  saco(p, { pano, dentro }, r) {
    p.volume(liso([[30, 40], [22, 54], [14, 74], [18, 93], [36, 97], [64, 97], [83, 93], [86, 74], [78, 54], [69, 40], [50, 44]]), pano, { larg: 7, dentro: () => { for (let i = 0; i < 6; i++) p.traco(liso([[34 + i * 7, 46], [28 + i * 9, 66], [26 + i * 10, 94]], false), tom(pano, i % 2 ? -0.08 : 0.05), 1.6, { op: 0.4 }) } })
    p.volume(liso([[26, 38], [33, 25], [50, 21], [68, 25], [75, 38], [66, 47], [50, 50], [34, 47]]), tom(pano, 0.03), { larg: 4 })
    p.volume(elipse(50, 35, 17.5, 8.5), tom(dentro, -0.05), { larg: 0 })
    for (let i = 0; i < 26; i++) { const a = r() * 6.28; const k = Math.sqrt(r()); p.cheio(elipse(50 + Math.cos(a) * 15 * k, 34 + Math.sin(a) * 6.6 * k, 1.6 + r(), 1.2 + r() * 0.7, r() * 180), tom(dentro, (r() - 0.45) * 0.16)) }
    p.traco(liso([[24, 60], [50, 65], [76, 60]], false), tom(pano, -0.16), 1, { op: 0.25 })
  },
  panela(p, { ferro }) {
    p.traco(liso([[17, 44], [22, 12], [50, 4], [78, 12], [83, 44]], false), contorno(ferro), 5.4).traco(liso([[17, 44], [22, 12], [50, 4], [78, 12], [83, 44]], false), tom(ferro, 0.05), 2.8)
    p.volume(liso([[13, 44], [87, 44], [89, 66], [79, 88], [62, 95], [38, 95], [21, 88], [11, 66]]), ferro, { larg: 8 })
    p.volume(elipse(50, 44, 39, 9), tom(ferro, 0.05), { larg: 2.6 }).cheio(elipse(50, 45.5, 33, 6.4), tom(ferro, -0.17))
    metalClaro(p, liso([[21, 62], [24, 76], [32, 85]], false), 0.4)
    for (const x of [30, 70]) p.volume(liso([[x - 4, 92], [x + 4, 92], [x + 3, 98], [x - 3, 98]]), tom(ferro, -0.05), { larg: 1 })
  },
  frasco(p, { forma, liquido, rolha }) {
    const F = {
      redondo: [[50, 26], [58, 26], [58, 40], [72, 49], [81, 66], [76, 86], [62, 96], [50, 97]],
      alto: [[50, 24], [57, 24], [57, 38], [66, 45], [68, 60], [68, 90], [62, 97], [50, 97]],
      conico: [[50, 22], [57, 22], [57, 44], [66, 62], [79, 86], [76, 96], [62, 97], [50, 97]],
      quadrado: [[50, 26], [57, 26], [57, 38], [70, 42], [73, 50], [73, 92], [68, 97], [50, 97]],
    }[forma]
    const corpo = liso(espelhar(F), true, 0.7)
    const vidro = '#cfdcd6'
    p.cheio(corpo, vidro, { op: 0.5 })
    p.grupo({ corta: corpo }, () => {
      const y = forma === 'conico' ? 58 : 54
      p.cheio(liso([[0, y], [30, y + 1.6], [50, y], [70, y - 1.4], [100, y], [100, 100], [0, 100]]), linear(10, y, 80, 100, [[0, tom(liquido, 0.1)], [0.5, liquido], [1, tom(liquido, -0.12)]]))
      p.cheio(elipse(50, y, 40, 4), tom(liquido, 0.13), { op: 0.65 })
      for (const [x, yy, s] of [[42, 76, 2.4], [58, 84, 1.8], [52, 68, 1.4], [62, 72, 1.6]]) p.cheio(elipse(x, yy, s), tom(liquido, 0.2), { op: 0.55 })
      p.traco(corpo, tom(liquido, -0.18), 9, { op: 0.22, dx: -3, dy: -3 })
    })
    p.traco(corpo, contorno(mistura(liquido, vidro, 0.35)), 1.8)
    const e = { redondo: 30, alto: 38, conico: 34, quadrado: 33 }[forma]
    p.brilho(liso([[e, 82], [e - 2.5, 72], [e + 1.5, 60]], false), 3.2, 0.72)
    p.brilho(pol([[45.5, 30], [45.5, 40]], false), 1.8, 0.7)
    p.volume(ret(41, forma === 'conico' ? 20 : 22.5, 18, 5.4, 2), '#dfe5dc', { larg: 1.4 })
    p.volume(liso([[43, 9], [57, 9], [55.5, 23], [44.5, 23]], true, 0.5), rolha, { larg: 2.2 })
  },
  pote(p, { barro, tampa }) {
    p.volume(liso([[23, 44], [77, 44], [84, 62], [80, 88], [70, 97], [30, 97], [20, 88], [16, 62]]), barro, { larg: 7 })
    p.volume(ret(33, 60, 34, 21, 3), tom('#ece3cb', 0), { larg: 1.6 })
    for (const [y, w] of [[66, 22], [70.5, 26], [75, 16]]) p.traco(pol([[50 - w / 2, y], [50 + w / 2, y]], false), '#8a7355', 1.3, { op: 0.7 })
    p.volume(ret(19, 31, 62, 15, 5), tampa, { larg: 3.4 }).volume(ret(41, 21, 18, 11, 5), tampa, { larg: 2.4 })
  },
  rolo(p, { pano, fita }) {
    for (const [x, y, s] of [[32, 78, 1], [67, 79, 0.96], [49, 51, 0.98]]) {
      p.volume(ret(x - 19 * s, y - 17 * s, 38 * s, 34 * s, 9), pano, { larg: 5 })
      p.volume(elipse(x + 1, y - 13 * s, 17 * s, 6.5 * s), tom(pano, 0.03), { larg: 2 })
      p.traco(liso([[x - 9, y - 13 * s], [x, y - 17 * s], [x + 10, y - 13 * s], [x + 1, y - 9.6 * s], [x - 4, y - 13 * s], [x + 2, y - 14.4 * s]], false), tom(pano, -0.17), 1.2, { op: 0.75 })
      p.cheio(ret(x - 19 * s, y - 1, 38 * s, 7), fita, { op: 0.85 })
    }
  },
  maco(p, { folha, fita }, r) {
    for (let i = 0; i < 13; i++) {
      const a = -74 + i * 12.4 + (r() - 0.5) * 8
      const c = tom(folha, (r() - 0.5) * 0.13)
      p.grupo({ giro: a, px: 50, py: 74 }, () => {
        const alto = 26 + r() * 16
        p.traco(liso([[50, 78], [50.6, 50], [50, alto - 14]], false), tom(folha, -0.14), 1.7)
        for (let k = 0; k < 4; k++) for (const l of [-1, 1]) p.volume(elipse(50 + l * 5.2, alto - 10 + k * 9, 5.6, 3, l * -34), c, { larg: 1.1, esp: 0.9 })
        p.volume(elipse(50, alto - 17, 3.4, 6), tom(c, 0.05), { larg: 1.1, esp: 0.9 })
      })
    }
    p.volume(liso([[43, 72], [57, 72], [61, 97], [50, 95], [39, 97]]), tom(folha, -0.1), { larg: 2.4 })
    p.volume(ret(39, 68, 22, 9, 4), fita, { larg: 2 }).traco(liso([[55, 75], [64, 81], [61, 89]], false), fita, 2.6)
  },
  cogumelo(p, { chapeu, haste }) {
    for (const [x, y, s] of [[70, 97, 0.62], [40, 97, 1]]) {
      p.volume(liso([[x - 8 * s, y - 40 * s], [x + 8 * s, y - 40 * s], [x + 9 * s, y - 14 * s], [x + 13 * s, y], [x - 13 * s, y], [x - 8 * s, y - 14 * s]]), haste, { larg: 4 * s })
      p.volume(liso([[x - 34 * s, y - 40 * s], [x - 28 * s, y - 66 * s], [x, y - 84 * s], [x + 28 * s, y - 66 * s], [x + 34 * s, y - 40 * s], [x, y - 33 * s]]), chapeu, { larg: 7 * s })
      for (const [dx, dy, q] of [[-15, -58, 5], [6, -67, 4], [17, -52, 4.4], [-2, -48, 3]]) p.cheio(elipse(x + dx * s, y + dy * s, q * s, q * 0.75 * s), tom(chapeu, 0.17), { op: 0.85 })
      p.traco(liso([[x - 25 * s, y - 40 * s], [x, y - 36 * s], [x + 25 * s, y - 40 * s]], false), tom(haste, -0.1), 1.6, { op: 0.8 })
    }
  },
  almofariz(p, { pedra }) {
    p.grupo({ giro: 32, px: 56, py: 46 }, () => p.volume(liso([[51, 6], [60, 6], [60, 40], [63, 56], [48, 56], [51, 40]]), tom(pedra, 0.03), { larg: 3 }))
    p.volume(liso([[17, 50], [83, 50], [78, 74], [64, 86], [66, 97], [34, 97], [36, 86], [22, 74]]), pedra, { larg: 7 })
    p.volume(elipse(50, 50, 34, 8), tom(pedra, 0.05), { larg: 2.4 }).cheio(elipse(50, 51, 27, 5.4), tom(pedra, -0.2))
    p.grupo({ giro: 32, px: 56, py: 46 }, () => p.cheio(liso([[52, 20], [59.4, 20], [60, 40], [50.6, 40]]), tom(pedra, 0.06)))
  },
  caneca(p, { corpo, aro, espuma }, r) {
    p.traco(liso([[72, 45], [91, 47], [92, 76], [71, 80]], false), contorno(corpo), 9.4).traco(liso([[72, 45], [91, 47], [92, 76], [71, 80]], false), tom(corpo, 0.03), 6)
    p.volume(liso([[19, 34], [73, 34], [76, 92], [70, 97], [22, 97], [16, 92]], true, 0.4), corpo, { larg: 5, dentro: () => { for (let i = 1; i < 6; i++) p.traco(pol([[17 + i * 9.9, 34], [17 + i * 9.9, 97]], false), tom(corpo, -0.14), 1.3, { op: 0.7 }) ; veios(p, 17, 36, 58, 60, corpo, r, { deitado: false, n: 6, no: 0 }) } })
    for (const y of [44, 82]) p.volume(ret(16, y, 60, 7, 2), aro, { larg: 2 })
    p.volume(liso([[14, 34], [17, 23], [28, 25], [34, 16], [46, 21], [56, 15], [66, 22], [77, 23], [78, 35], [70, 41], [62, 36], [52, 43], [42, 37], [30, 42], [22, 37]]), espuma, { larg: 3.4 })
  },
  garrafa(p, { vidro, rotulo, lacre }) {
    const d = liso(espelhar([[50, 10], [56.5, 10], [57, 34], [70, 48], [73, 62], [72, 93], [66, 97], [50, 97]]), true, 0.6)
    p.volume(d, vidro, { larg: 5 })
    p.cheio(ret(56, 50, 12, 44, 5), tom(vidro, -0.1), { op: 0.35 })
    p.volume(ret(28.5, 60, 43, 24, 1.5), rotulo, { larg: 1.8 })
    p.cheio(elipse(50, 69, 6, 5), alfa(lacre, 0.85)).traco(pol([[36, 78], [64, 78]], false), tom(rotulo, -0.3), 1.2, { op: 0.7 })
    p.volume(ret(42, 5, 16, 16, 3), lacre, { larg: 2.4 })
    p.brilho(liso([[33, 57], [34, 51], [42, 42], [44.4, 30]], false), 2.4, 0.55)
  },
  pao(p, { massa }) {
    p.volume(liso([[9, 80], [12, 62], [28, 50], [50, 46], [72, 50], [88, 62], [91, 80], [80, 94], [50, 97], [20, 94]]), massa, { larg: 9 })
    for (const x of [27, 45, 63]) { const c = liso([[x, 76], [x + 5, 62], [x + 13, 54], [x + 12, 63], [x + 7, 77]]); p.cheio(c, tom(massa, 0.15)).traco(c, tom(massa, -0.13), 1.2, { op: 0.8 }) }
  },
  queijo(p, { massa, casca }) {
    p.volume(liso([[12, 62], [30, 46], [62, 40], [88, 52], [88, 84], [58, 97], [12, 88]], true, 0.4), casca, { larg: 4 })
    p.volume(pol([[12, 63], [58, 70], [58, 96], [12, 88]]), massa, { larg: 3 })
    p.volume(liso([[12, 62], [30, 46], [62, 40], [88, 52], [58, 70]], true, 0.35), tom(massa, 0.05), { larg: 3 })
    for (const [x, y, s] of [[24, 74, 3.4], [40, 84, 4.4], [47, 76, 2.4], [28, 84, 2]]) p.cheio(elipse(x, y, s, s * 0.85), tom(massa, -0.16)).traco(elipse(x + 0.6, y + 0.8, s, s * 0.85), tom(massa, 0.12), 0.9, { op: 0.7 })
  },
  presunto(p, { carne, gordura }) {
    p.grupo({ giro: -18, px: 50, py: 60 }, () => {
      p.volume(ret(76, 53, 20, 9, 4), '#efe6d2', { larg: 2.2 }).volume(elipse(96, 54, 4.6), '#efe6d2', { larg: 1.6 }).volume(elipse(96, 61.5, 4.6), '#efe6d2', { larg: 1.6 })
      p.volume(liso([[8, 62], [14, 38], [38, 28], [62, 38], [80, 51], [80, 64], [62, 78], [38, 90], [14, 84]]), tom(carne, -0.09), { larg: 7 })
      p.volume(elipse(30, 60, 21, 27, 8), gordura, { larg: 3 }).volume(elipse(31, 60, 15.6, 20.6, 8), carne, { larg: 3 })
      p.volume(elipse(32, 58, 4.4, 4), '#efe6d2', { larg: 1.2 })
    })
  },
  torta(p, { massa, recheio }) {
    p.volume(liso([[10, 72], [90, 72], [80, 94], [66, 97], [34, 97], [20, 94]], true, 0.5), tom('#8f9397', 0), { larg: 4 })
    p.volume(liso([[8, 72], [16, 54], [50, 44], [84, 54], [92, 72], [50, 80]]), recheio, { larg: 5 })
    for (let i = -2; i <= 2; i++) { p.traco(liso([[50 + i * 15 - 14, 76], [50 + i * 13, 60], [50 + i * 11 + 12, 49]], false), contorno(massa), 7).traco(liso([[50 + i * 15 - 14, 76], [50 + i * 13, 60], [50 + i * 11 + 12, 49]], false), massa, 4.6); p.traco(liso([[50 + i * 15 + 14, 76], [50 + i * 13, 60], [50 + i * 11 - 12, 49]], false), contorno(massa), 7).traco(liso([[50 + i * 15 + 14, 76], [50 + i * 13, 60], [50 + i * 11 - 12, 49]], false), tom(massa, 0.03), 4.6) }
    for (let i = 0; i < 11; i++) { const a = Math.PI * (i / 10); p.volume(elipse(50 - Math.cos(a) * 41, 72 + Math.sin(a) * 7, 5.4, 4.4), massa, { larg: 1.6, esp: 1.2 }) }
  },
  tigela(p, { barro, caldo }) {
    for (const [x, d] of [[38, -3], [52, 3], [64, -2]]) p.traco(liso([[x, 44], [x + d, 34], [x - d, 24], [x + d, 12]], false), '#fff8ea', 3, { op: 0.35, borrao: 1 })
    p.volume(liso([[9, 56], [91, 56], [84, 78], [68, 91], [66, 97], [34, 97], [32, 91], [16, 78]]), barro, { larg: 7 })
    p.volume(elipse(50, 56, 41, 9.5), tom(barro, 0.05), { larg: 2.6 }).volume(elipse(50, 57, 34.5, 6.8), caldo, { larg: 1.8, esp: 1 })
    for (const [x, y, c] of [[36, 57, '#c98a4a'], [48, 60, '#8fa05a'], [60, 56, '#c9653f'], [54, 54.5, '#d8b25f'], [42, 54, '#b4504a']]) p.volume(elipse(x, y, 4, 2.2), c, { larg: 1, esp: 0.8 })
  },
  chave(p, { metal, etiqueta }) {
    p.grupo({ giro: 24, px: 50, py: 55 }, () => {
      p.volume(`${elipse(50, 26, 17, 17)}${elipse(50, 26, 8.6, 8.6)}`, metal, { larg: 0 })
      p.cheio(elipse(50, 26, 8.6), '#5f4a36', { op: 0.55 }).traco(elipse(50, 26, 8.6), contorno(metal), 1.4).traco(elipse(50, 26, 12.8), tom(metal, 0.14), 2, { op: 0.7 })
      p.volume(ret(46.4, 42, 7.2, 52, 2), metal, { larg: 2 }).volume(ret(53, 76, 12, 6, 1), metal, { larg: 1.4 }).volume(ret(53, 86, 9, 6, 1), metal, { larg: 1.4 })
    })
    p.traco(liso([[38, 36], [28, 46], [25, 58]], false), '#8a7355', 1.6)
    p.grupo({ giro: 8, px: 24, py: 70 }, () => p.volume(pol([[14, 62], [24, 56], [34, 62], [34, 88], [14, 88]]), etiqueta, { larg: 2 }).cheio(elipse(24, 62, 2), '#7a5f45').traco(pol([[19, 74], [29, 74]], false), '#7a5f45', 1.6))
  },
  livro(p, { capa, detalhe, selo }) {
    p.volume(pol([[20, 22], [70, 14], [82, 20], [82, 90], [32, 97], [20, 91]]), tom(capa, -0.08), { larg: 2 })
    p.volume(pol([[32, 29], [79, 22], [79, 86], [32, 93]]), '#ece2c8', { larg: 2 })
    for (let i = 0; i < 7; i++) p.traco(pol([[33, 34 + i * 8.4], [79, 27 + i * 8.4]], false), '#b9a883', 0.7, { op: 0.35 })
    const frente = liso([[17, 24], [20, 20], [66, 12.5], [70, 15], [70, 84], [66, 88], [21, 95], [17, 92]], true, 0.35)
    p.volume(frente, capa, { larg: 4.4 })
    p.cheio(pol([[17, 24], [26, 20.5], [26, 94], [17, 92]]), tom(capa, -0.1), { op: 0.7 })
    for (const y of [32, 56, 80]) p.traco(pol([[17.5, y + 1], [26, y - 0.6]], false), detalhe, 2.2, { op: 0.9 })
    p.traco(pol([[32, 27], [64, 21.6], [64, 80], [32, 85.6]]), detalhe, 1.6, { op: 0.85 })
    if (selo === 'estrela') { const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283 - 1.57; const q = i % 2 ? 4 : 10; return [48 + Math.cos(a) * q, 53 + Math.sin(a) * q] }); p.cheio(pol(pts), detalhe) }
    else if (selo === 'olho') p.traco(liso([[37, 54], [48, 46], [59, 52], [48, 60]]), detalhe, 1.8).cheio(elipse(48, 53, 3.6), detalhe)
    else p.cheio(liso([[48, 42], [55, 53], [48, 64], [41, 54]], true, 0.6), detalhe)
  },
  pergaminho(p, { papel, fita }) {
    p.grupo({ giro: -24, px: 50, py: 60 }, () => {
      p.volume(ret(10, 48, 80, 23, 3), papel, { larg: 5 })
      for (const x of [10, 90]) p.volume(elipse(x, 59.5, 5.4, 11.6), tom(papel, 0.04), { larg: 2 }).traco(liso([[x + 2, 52], [x - 2, 58], [x + 2, 64], [x, 60]], false), tom(papel, -0.2), 1.2)
      p.volume(ret(44, 46.5, 11, 26, 2), fita, { larg: 2 }).volume(elipse(49.5, 60, 7, 7), tom(fita, 0.04), { larg: 2 })
    })
  },
  mapa(p, { papel, tinta }) {
    p.grupo({ giro: -6, px: 50, py: 60 }, () => {
      const partes = [[8, 34], [30, 26], [51, 34], [72, 26], [93, 34]]
      const d = pol([...partes, [93, 86], [72, 79], [51, 87], [30, 79], [8, 87]])
      p.volume(d, papel, { larg: 4 })
      p.grupo({ corta: d }, () => {
        p.cheio(pol([[30, 26], [51, 34], [51, 87], [30, 79]]), tom(papel, -0.09), { op: 0.5 }).cheio(pol([[72, 26], [93, 34], [93, 86], [72, 79]]), tom(papel, -0.09), { op: 0.5 })
        p.traco(liso([[14, 74], [26, 60], [40, 66], [54, 52], [66, 58], [80, 44]], false), '#a5473f', 2, { trace: [4, 4] })
        p.traco(liso([[10, 48], [24, 44], [38, 50], [50, 46]], false), tinta, 1.6, { op: 0.75 })
        for (const [x, y] of [[60, 72], [66, 69], [72, 73]]) p.traco(pol([[x - 4, y + 3], [x, y - 4], [x + 4, y + 3]], false), tinta, 1.5, { op: 0.8 })
        p.traco(pol([[77, 40], [84, 48]], false), '#a5473f', 2.4).traco(pol([[84, 40], [77, 48]], false), '#a5473f', 2.4)
      })
    })
  },
  tinteiro(p, { vidro, pena }) {
    p.grupo({ giro: 22, px: 56, py: 60 }, () => {
      const d = liso([[56, 70], [54, 46], [46, 26], [50, 8], [60, 3], [68, 18], [66, 36], [59, 50]])
      p.volume(d, pena, { larg: 3 }).traco(liso([[56, 76], [57.4, 40], [59, 8]], false), tom(pena, -0.22), 1.5)
      for (let i = 0; i < 5; i++) p.traco(pol([[57.6, 42 - i * 7], [50 + i * 0.8, 36 - i * 7]], false), tom(pena, -0.13), 1, { op: 0.6 })
    })
    p.volume(liso([[24, 68], [40, 60], [60, 60], [76, 68], [80, 90], [72, 97], [28, 97], [20, 90]], true, 0.6), vidro, { larg: 5 })
    p.volume(ret(38, 52, 24, 11, 3), tom(vidro, 0.04), { larg: 2 }).cheio(elipse(50, 53.4, 9, 2.6), '#2f3346')
    p.brilho(liso([[28, 86], [27, 76], [33, 70]], false), 2.6, 0.55)
  },
  luneta(p, { metal, couro }) {
    p.grupo({ giro: -28, px: 50, py: 60 }, () => {
      p.volume(ret(70, 52, 24, 17, 2), metal, { larg: 3 }).volume(ret(43, 49, 30, 23, 2), metal, { larg: 3.6 }).volume(ret(8, 45, 38, 31, 3), couro, { larg: 5 })
      for (const [x, y, h] of [[6, 43, 35], [41, 45, 31], [70, 49, 23], [91, 50, 21]]) p.volume(ret(x, y, 6, h, 2), tom(metal, 0.04), { larg: 1.8 })
      p.brilho(pol([[14, 51], [38, 51]], false), 2, 0.35)
    })
  },
  lupa(p, { metal, cabo }) {
    p.grupo({ giro: 38, px: 50, py: 50 }, () => {
      p.volume(ret(44.6, 62, 10.8, 42, 4), cabo, { larg: 3 }).volume(ret(43.6, 58, 12.8, 9, 2), metal, { larg: 2 })
      p.cheio(elipse(50, 34, 24), radial(42, 26, 34, [[0, '#f4fbf8'], [0.6, '#c5dad8'], [1, '#93b0b2']]), { op: 0.75 })
      p.traco(elipse(50, 34, 26), contorno(metal), 7.6).traco(elipse(50, 34, 26), metal, 4.8).traco(liso([[27, 28], [34, 14], [48, 8.6]], false), tom(metal, 0.18), 2)
      p.brilho(liso([[34, 36], [37, 25], [46, 19]], false), 3.4, 0.85)
    })
  },
  anel(p, { metal, gema }) {
    p.traco(elipse(50, 67, 26, 27), contorno(metal), 11.4).traco(elipse(50, 67, 26, 27), linear(24, 40, 76, 94, [[0, tom(metal, 0.12)], [0.5, metal], [1, tom(metal, -0.13)]]), 8)
    p.traco(liso([[26, 62], [31, 48], [42, 41]], false), tom(metal, 0.2), 2.4)
    p.volume(liso([[36, 38], [64, 38], [60, 47], [40, 47]], true, 0.4), metal, { larg: 2 })
    const g = pol([[35, 24], [43, 13], [57, 13], [65, 24], [50, 41]])
    p.volume(g, gema, { larg: 2.4 }).cheio(pol([[43, 13], [50, 24], [35, 24]]), tom(gema, 0.17), { op: 0.8 }).cheio(pol([[50, 24], [65, 24], [50, 41]]), tom(gema, -0.12), { op: 0.7 })
    p.traco(pol([[35, 24], [65, 24]], false), tom(gema, 0.12), 1).brilho(pol([[43, 17.6], [47, 17.6]], false), 2, 0.9)
  },
  colar(p, { fio, gema }) {
    p.volume(liso([[30, 92], [38, 40], [44, 18], [56, 18], [62, 40], [70, 92], [50, 97]]), '#6d5a66', { larg: 6 })
    const pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [31 + t * 38, 30 + Math.sin(t * Math.PI) * 42] })
    p.traco(liso(pts, false), contorno(fio), 2.6).traco(liso(pts, false), fio, 1.3)
    pts.forEach(([x, y], i) => { const s = 2.6 + Math.sin((i / 12) * Math.PI) * 2.6; const c = tom(gema, ((i * 7) % 5 - 2) * 0.03); p.volume(elipse(x, y, s), c, { larg: 1.6, esp: 1.1 }).cheio(elipse(x - s * 0.35, y - s * 0.35, s * 0.26), '#fffdf4', { op: 0.85 }) })
    p.volume(liso([[50, 74], [56, 82], [50, 92], [44, 82]]), tom(gema, 0.03), { larg: 2 })
  },
  broche(p, { metal, gema }) {
    p.grupo({ giro: 24, px: 50, py: 56 }, () => {
      const d = liso([[50, 8], [64, 20], [73, 40], [70, 62], [50, 84], [30, 62], [27, 40], [36, 20]])
      p.volume(d, metal, { larg: 4.6 }).traco(liso([[50, 14], [51, 50], [50, 97]], false), contorno(metal), 4.4).traco(liso([[50, 14], [51, 50], [50, 96]], false), tom(metal, 0.12), 2)
      for (let i = 0; i < 4; i++) for (const l of [-1, 1]) p.traco(liso([[50.6, 34 + i * 12], [50 + l * 9, 27 + i * 11], [50 + l * 15, 25 + i * 10]], false), tom(metal, -0.17), 1.4)
      for (const [x, y] of [[42, 46], [59, 40], [58, 60]]) p.volume(elipse(x, y, 4), gema, { larg: 1.4, esp: 1.1 }).cheio(elipse(x - 1.3, y - 1.3, 1), '#fffdf4', { op: 0.9 })
    })
  },
  gema(p, { cor }) {
    p.volume(liso([[12, 82], [88, 82], [92, 92], [80, 97], [20, 97], [8, 92]]), '#5c4a5a', { larg: 4 })
    const T = [[24, 42], [36, 24], [64, 24], [76, 42], [50, 86]]
    p.volume(pol(T), cor, { larg: 3 })
    p.cheio(pol([[36, 24], [50, 42], [24, 42]]), tom(cor, 0.15)).cheio(pol([[36, 24], [64, 24], [50, 42]]), tom(cor, 0.21)).cheio(pol([[64, 24], [76, 42], [50, 42]]), tom(cor, 0.04))
    p.cheio(pol([[24, 42], [50, 42], [50, 86]]), tom(cor, 0.02)).cheio(pol([[38, 42], [62, 42], [50, 86]]), tom(cor, 0.09), { op: 0.8 }).cheio(pol([[62, 42], [76, 42], [50, 86]]), tom(cor, -0.13))
    p.traco(pol(T), contorno(cor), 1.8).traco(pol([[24, 42], [76, 42]], false), tom(cor, 0.2), 1.1, { op: 0.8 }).brilho(pol([[40, 29], [47, 29]], false), 2.6, 0.95)
    p.cheio(elipse(50, 90, 18, 3), tom(cor, 0.1), { op: 0.35 })
  },
  relogio(p, { metal, mostrador }) {
    p.traco(liso([[50, 22], [66, 8], [86, 14], [90, 34], [82, 46]], false), contorno(metal), 3.6).traco(liso([[50, 22], [66, 8], [86, 14], [90, 34], [82, 46]], false), tom(metal, 0.08), 1.8, { trace: [3, 2.6] })
    p.volume(ret(45, 16, 10, 12, 3), metal, { larg: 2 }).traco(elipse(50, 14, 7, 6), contorno(metal), 4).traco(elipse(50, 14, 7, 6), metal, 2)
    p.volume(elipse(50, 61, 35, 35), metal, { larg: 6 }).volume(elipse(50, 61, 27.6), mostrador, { larg: 2.4 })
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.traco(pol([[50 + Math.sin(a) * 23, 61 - Math.cos(a) * 23], [50 + Math.sin(a) * (i % 3 ? 21 : 18.6), 61 - Math.cos(a) * (i % 3 ? 21 : 18.6)]], false), '#5e4a3a', i % 3 ? 1.1 : 2) }
    p.traco(pol([[50, 61], [50, 45]], false), '#4e3c30', 2.2).traco(pol([[50, 61], [61, 67]], false), '#4e3c30', 2.8).cheio(elipse(50, 61, 2.4), '#a5473f')
    p.brilho(liso([[31, 54], [36, 44], [45, 38.6]], false), 2.6, 0.75)
  },
  corda(p, { fibra }) {
    for (const [y, rx, ry] of [[82, 38, 14], [70, 37, 13.4], [58, 36, 13]]) {
      p.traco(elipse(50, y, rx - 5, ry - 3), contorno(fibra), 13).traco(elipse(50, y, rx - 5, ry - 3), linear(12, y - 12, 88, y + 14, [[0, tom(fibra, 0.08)], [1, tom(fibra, -0.1)]]), 10)
      for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283; const [x, yy] = [50 + Math.cos(a) * (rx - 5), y + Math.sin(a) * (ry - 3)]; p.traco(pol([[x - 2.6, yy + 3.4], [x + 2.6, yy - 3.4]], false), tom(fibra, -0.15), 1.2, { op: 0.65 }) }
    }
    p.cheio(elipse(50, 56, 20, 5.4), tom(fibra, -0.24), { op: 0.75 })
    p.traco(liso([[78, 66], [92, 74], [88, 92], [76, 95]], false), contorno(fibra), 8).traco(liso([[78, 66], [92, 74], [88, 92], [76, 95]], false), tom(fibra, 0.03), 5.4)
  },
  lampiao(p, { metal, luz }) {
    p.cheio(elipse(50, 56, 47, 45), radial(50, 56, 47, [[0, alfa(luz, 0.42)], [0.55, alfa(luz, 0.13)], [1, alfa(luz, 0)]]))
    p.traco(liso([[34, 24], [36, 6], [50, 2], [64, 6], [66, 24]], false), contorno(metal), 4).traco(liso([[34, 24], [36, 6], [50, 2], [64, 6], [66, 24]], false), metal, 2)
    p.cheio(ret(31, 32, 38, 50, 5), radial(50, 60, 30, [[0, '#fff6d8'], [0.45, luz], [1, tom(luz, -0.17)]]))
    p.cheio(liso([[50, 44], [57, 60], [54, 72], [46, 72], [43, 60]]), '#fffbe9')
    for (const x of [31, 44, 56, 69]) p.traco(pol([[x, 32], [x, 82]], false), contorno(metal), 3.2).traco(pol([[x - 0.5, 32], [x - 0.5, 82]], false), tom(metal, 0.06), 1.3)
    p.volume(liso([[26, 34], [36, 20], [64, 20], [74, 34]], true, 0.4), metal, { larg: 3 }).volume(ret(23, 80, 54, 9, 3), metal, { larg: 2.6 }).volume(ret(29, 88, 42, 9, 3), tom(metal, -0.03), { larg: 2.6 })
  },
  tocha(p, { cabo }, r) {
    p.grupo({ giro: 13, px: 50, py: 70 }, () => {
      p.volume(liso([[44, 42], [56, 42], [54, 94], [50, 98], [46, 94]], true, 0.5), cabo, { larg: 3, dentro: () => veios(p, 44, 42, 12, 54, cabo, r, { n: 3, no: 0 }) })
      p.volume(liso([[39, 26], [61, 26], [59, 47], [41, 47]], true, 0.6), '#c2ab84', { larg: 3 })
      for (const y of [31, 37, 43]) p.traco(pol([[40, y + 2], [60, y - 2]], false), '#7d684a', 1.7, { op: 0.8 })
      p.cheio(liso([[38, 27], [42, 21], [50, 24], [57, 20], [62, 27], [50, 31]]), '#4c4039')
    })
  },
  manta(p, { cor, faixa, franja }) {
    for (let i = 0; i < 3; i++) {
      const y = 82 - i * 19
      const d = liso([[11, y - 5], [20, y - 11], [80, y - 11], [90, y - 4], [90, y + 7], [82, y + 13], [18, y + 13], [10, y + 7]], true, 0.6)
      p.volume(d, i === 1 ? tom(cor, 0.03) : cor, { larg: 5, dentro: () => { for (const x of [24, 66]) p.cheio(pol([[x, y - 12], [x + 5, y - 12], [x + 5, y + 14], [x, y + 14]]), faixa, { op: 0.85 }).cheio(pol([[x + 8, y - 12], [x + 10, y - 12], [x + 10, y + 14], [x + 8, y + 14]]), faixa, { op: 0.6 }) } })
      p.traco(liso([[90, y - 3], [83, y + 1], [90, y + 6]], false), tom(cor, -0.15), 1.4, { op: 0.8 })
      if (franja) for (let k = 0; k < 6; k++) p.traco(pol([[90, y - 5 + k * 3], [96, y - 5.6 + k * 3.1]], false), faixa, 1.5)
    }
  },
  mochila(p, { couro, fivela }) {
    p.traco(liso([[38, 20], [42, 7], [58, 7], [62, 20]], false), contorno(couro), 5).traco(liso([[38, 20], [42, 7], [58, 7], [62, 20]], false), couro, 2.6)
    for (const x of [6, 80]) p.volume(ret(x, 54, 14, 32, 5), tom(couro, -0.04), { larg: 3 })
    p.volume(liso([[17, 30], [30, 17], [70, 17], [83, 30], [86, 80], [78, 97], [22, 97], [14, 80]], true, 0.6), couro, { larg: 7 })
    p.volume(ret(25, 64, 50, 27, 6), tom(couro, 0.02), { larg: 3 })
    p.volume(liso([[15, 32], [30, 16], [70, 16], [85, 32], [83, 52], [50, 60], [17, 52]], true, 0.6), tom(couro, 0.04), { larg: 4 })
    for (const x of [33, 67]) p.volume(ret(x - 4, 40, 8, 34, 2), tom(couro, -0.1), { larg: 1.6 }).volume(ret(x - 5.4, 60, 10.8, 9, 2), fivela, { larg: 1.8 })
    p.traco(liso([[19, 50], [50, 57], [81, 50]], false), tom(couro, 0.16), 1, { trace: [3, 3], op: 0.8 })
  },
  sabao(p, { cor }) {
    p.volume(pol([[14, 68], [30, 56], [88, 60], [88, 82], [72, 95], [14, 90]]), cor, { larg: 3 }).volume(liso([[14, 68], [30, 56], [88, 60], [72, 73]], true, 0.25), tom(cor, 0.05), { larg: 2.4 })
    p.cheio(pol([[72, 74], [88, 61], [88, 82], [72, 95]]), tom(cor, -0.09), { op: 0.7 }).traco(ret(24, 75, 38, 12, 4), tom(cor, -0.14), 1.6, { op: 0.8 })
    for (const [x, y, s] of [[70, 46, 6], [82, 38, 4], [62, 36, 3.4]]) p.cheio(elipse(x, y, s), '#eaf3f0', { op: 0.6 }).traco(elipse(x, y, s), '#9fb5b2', 0.9, { op: 0.8 }).brilho(liso([[x - s * 0.5, y], [x - s * 0.3, y - s * 0.5]], false), 1.2, 0.9)
  },
  velas(p, { cera }) {
    for (const [x, y] of [[26, 24], [42, 17], [58, 20], [74, 26], [34, 34], [66, 35]]) { p.traco(pol([[x, y], [x + 0.6, y - 8]], false), '#5a4a3c', 1.6); p.volume(ret(x - 7.4, y, 14.8, 96 - y, 3), cera, { larg: 3.4 }) }
    p.volume(ret(15, 60, 70, 10, 4), '#a9524a', { larg: 2.4 }).volume(elipse(50, 65, 7, 6.4), '#b65d54', { larg: 2 })
  },
  balde(p, { madeira, aro }, r) {
    p.traco(liso([[14, 42], [22, 8], [50, 0], [78, 8], [86, 42]], false), contorno(aro), 4.4).traco(liso([[14, 42], [22, 8], [50, 0], [78, 8], [86, 42]], false), tom(aro, 0.05), 2)
    p.volume(liso([[12, 40], [88, 40], [80, 92], [72, 97], [28, 97], [20, 92]], true, 0.35), madeira, { larg: 6, dentro: () => { for (let i = 1; i < 7; i++) p.traco(pol([[12 + i * 10.9, 40], [20 + i * 8.6, 97]], false), tom(madeira, -0.15), 1.4, { op: 0.8 }); veios(p, 14, 44, 72, 50, madeira, r, { deitado: false, n: 7, no: 0.4 }) } })
    p.volume(elipse(50, 40, 38, 9), tom(madeira, 0.05), { larg: 2.4 }).cheio(elipse(50, 41.4, 32, 6), '#6f98a5').brilho(liso([[30, 40], [42, 38.4], [54, 39]], false), 1.6, 0.6)
    p.volume(liso([[14.6, 54], [50, 61], [85.4, 54], [84.4, 61], [50, 68], [15.6, 61]], true, 0.6), aro, { larg: 1.6 }).volume(liso([[19, 80], [50, 87], [81, 80], [80, 86], [50, 93], [20, 86]], true, 0.6), aro, { larg: 1.6 })
  },
  tecido(p, { cor, borda }) {
    p.volume(ret(12, 42, 76, 32, 12), cor, { larg: 7 })
    p.volume(elipse(83, 58, 9, 16), tom(cor, 0.04), { larg: 2.4 }).traco(liso([[84, 48], [79, 58], [84, 67], [87, 58], [83, 54]], false), tom(cor, -0.16), 1.3)
    p.volume(liso([[14, 60], [36, 66], [58, 62], [62, 84], [66, 97], [40, 93], [16, 97], [10, 80]]), tom(cor, 0.03), { larg: 5, dentro: () => { p.traco(liso([[12, 90], [40, 87], [68, 91]], false), borda, 3.4); for (const x of [24, 40, 54]) p.traco(liso([[x, 66], [x - 2, 80], [x + 1, 96]], false), tom(cor, -0.12), 2.2, { op: 0.45 }) } })
    for (const x of [22, 36, 50, 64]) p.cheio(liso([[x, 49], [x + 3.4, 53], [x, 57], [x - 3.4, 53]], true, 0.5), borda, { op: 0.85 })
  },
  temperos(p, { a, b, d }, r) {
    for (const [x, y, c, s] of [[28, 62, a, 0.84], [72, 63, b, 0.84], [50, 78, d, 1]]) {
      p.volume(liso([[x - 24 * s, y - 4], [x + 24 * s, y - 4], [x + 18 * s, y + 15 * s], [x - 18 * s, y + 15 * s]], true, 0.6), '#9d7349', { larg: 3 })
      p.volume(liso([[x - 21 * s, y - 4], [x - 9 * s, y - 18 * s], [x, y - 27 * s], [x + 10 * s, y - 17 * s], [x + 21 * s, y - 4], [x, y + 1]]), c, { larg: 4 })
      for (let i = 0; i < 16; i++) p.cheio(elipse(x + (r() - 0.5) * 26 * s, y - 4 - r() * 13 * s, 0.9), tom(c, r() < 0.5 ? 0.13 : -0.12), { op: 0.8 })
      p.volume(elipse(x, y - 3.4, 24 * s, 4), '#b18656', { larg: 1.2 }).cheio(elipse(x, y - 4.6, 21 * s, 3), tom(c, -0.05))
    }
  },
  caixinha(p, { cor, selo }) {
    p.volume(pol([[12, 46], [34, 32], [90, 38], [90, 80], [68, 97], [12, 90]]), cor, { larg: 3 }).volume(pol([[12, 46], [34, 32], [90, 38], [68, 53]]), tom(cor, 0.06), { larg: 2.4 }).cheio(pol([[68, 53], [90, 38], [90, 80], [68, 97]]), tom(cor, -0.09), { op: 0.75 })
    p.traco(pol([[12, 46], [68, 53], [90, 38]], false), contorno(cor), 1.4).traco(pol([[68, 53], [68, 97]], false), contorno(cor), 1.4)
    p.volume(pol([[28, 52], [52, 55], [52, 90], [28, 87]]), '#e6d8b4', { larg: 1.8 }).volume(elipse(40, 71, 8), selo, { larg: 2 }).traco(liso([[36, 72], [40, 67], [44, 72], [40, 76]]), tom(selo, 0.2), 1.3)
  },
  bussola(p, { metal, fundo }) {
    p.volume(elipse(50, 62, 38, 34), metal, { larg: 6 }).volume(elipse(50, 60, 30, 26.6), fundo, { larg: 2.4 })
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; p.traco(pol([[50 + Math.sin(a) * 26, 60 - Math.cos(a) * 23], [50 + Math.sin(a) * (i % 2 ? 23.6 : 21), 60 - Math.cos(a) * (i % 2 ? 21 : 18.6)]], false), '#6e5843', i % 2 ? 1.1 : 2) }
    p.grupo({ giro: 28, px: 50, py: 60 }, () => p.volume(pol([[50, 40], [54, 60], [46, 60]]), '#b04b45', { larg: 1, esp: 1 }).volume(pol([[50, 80], [54, 60], [46, 60]]), '#54626b', { larg: 1, esp: 1 }))
    p.cheio(elipse(50, 60, 2.6), metal).brilho(liso([[27, 54], [32, 44], [42, 38]], false), 2.6, 0.7)
    p.volume(ret(44, 20, 12, 11, 4), metal, { larg: 2 })
  },
  mascara(p, { cor, detalhe }) {
    for (const [a, c] of [[-34, detalhe], [-14, cor], [8, detalhe], [28, cor]]) p.grupo({ giro: a, px: 50, py: 50 }, () => p.volume(liso([[50, 2], [56, 18], [53, 40], [47, 40], [44, 18]]), tom(c, 0.03), { larg: 2.4 }).traco(pol([[50, 8], [50, 38]], false), contorno(c), 1.1, { op: 0.7 }))
    p.volume(liso([[8, 46], [28, 38], [50, 44], [72, 38], [92, 46], [88, 66], [72, 80], [57, 72], [50, 64], [43, 72], [28, 80], [12, 66]]), cor, { larg: 5 })
    for (const [x, g] of [[30, 12], [70, -12]]) p.volume(elipse(x, 58, 11, 6.6, g), '#3d2e33', { larg: 0 }).traco(elipse(x, 58, 12.6, 8.4, g), detalhe, 2.2)
    p.volume(liso([[50, 44], [55, 51], [50, 60], [45, 51]], true, 0.6), detalhe, { larg: 1.6 })
    for (const [x, y] of [[17, 53], [83, 53], [27, 72], [73, 72]]) p.cheio(elipse(x, y, 2), detalhe)
  },
  sino(p, { metal }) {
    p.traco(liso([[40, 22], [42, 6], [58, 6], [60, 22]], false), contorno(metal), 7).traco(liso([[40, 22], [42, 6], [58, 6], [60, 22]], false), COURO, 4.4)
    p.volume(elipse(50, 92, 7.4, 6.4), tom(metal, -0.09), { larg: 2 })
    p.volume(liso([[36, 20], [64, 20], [74, 42], [79, 74], [88, 86], [84, 92], [16, 92], [12, 86], [21, 74], [26, 42]], true, 0.8), metal, { larg: 8 })
    p.traco(liso([[20, 77], [50, 82], [80, 77]], false), tom(metal, -0.17), 2, { op: 0.7 }).traco(liso([[27, 46], [50, 50], [73, 46]], false), tom(metal, 0.13), 1.8, { op: 0.6 })
    metalClaro(p, liso([[29, 68], [33, 46], [39, 31]], false), 0.6)
  },
  gazuas(p, { metal, couro }) {
    p.volume(liso([[8, 56], [50, 50], [92, 56], [90, 92], [50, 97], [10, 92]], true, 0.4), couro, { larg: 6 })
    for (let i = 0; i < 7; i++) {
      const x = 18 + i * 10.6
      const topo = 12 + ((i * 13) % 5) * 4
      p.traco(pol([[x, 78], [x, topo + 6]], false), contorno(metal), 4.4).traco(liso([[x, topo + 8], [x + (i % 2 ? 5 : -4), topo], [x + (i % 3 ? 7 : 2), topo + 5]], false), contorno(metal), 4)
      p.traco(pol([[x - 0.4, 78], [x - 0.4, topo + 6]], false), tom(metal, 0.06), 2.1).traco(liso([[x, topo + 8], [x + (i % 2 ? 5 : -4), topo], [x + (i % 3 ? 7 : 2), topo + 5]], false), tom(metal, 0.09), 1.8)
    }
    p.volume(liso([[8, 70], [50, 65], [92, 70], [90, 92], [50, 97], [10, 92]], true, 0.4), tom(couro, 0.04), { larg: 4 })
    p.traco(liso([[12, 75], [50, 70], [88, 75]], false), tom(couro, 0.2), 1.2, { trace: [3.4, 3], op: 0.85 })
  },
  carta(p, { papel, selo }) {
    p.grupo({ giro: -9, px: 50, py: 64 }, () => {
      p.volume(ret(9, 38, 82, 54, 2), papel, { larg: 4 }).volume(pol([[9, 38], [91, 38], [50, 71]]), tom(papel, 0.03), { larg: 2.4 })
      p.traco(pol([[10, 91], [40, 63]], false), tom(papel, -0.15), 1.4, { op: 0.6 }).traco(pol([[90, 91], [60, 63]], false), tom(papel, -0.15), 1.4, { op: 0.6 })
      p.volume(liso([[50, 57], [58, 60], [61, 68], [58, 76], [50, 79], [42, 76], [39, 68], [42, 60]]), selo, { larg: 2.6 }).traco(elipse(50, 68, 5.6), tom(selo, -0.15), 1.6).traco(pol([[47, 68], [53, 68]], false), tom(selo, 0.18), 1.6)
    })
  },
  capa(p, { cor, fecho }) {
    p.traco(pol([[50, 4], [50, 14]], false), '#6f787b', 3)
    p.volume(liso([[50, 9], [63, 13], [70, 28], [84, 50], [92, 90], [72, 97], [50, 93], [28, 97], [8, 90], [16, 50], [30, 28], [37, 13]]), cor, { larg: 7, dentro: () => { for (const [a, b, c] of [[42, 34, 26], [58, 66, 75], [50, 50, 50]]) p.traco(liso([[a, 38], [b, 64], [c, 97]], false), tom(cor, -0.12), 3, { op: 0.55 }) } })
    p.volume(liso([[36, 18], [50, 9], [64, 18], [67, 34], [50, 44], [33, 34]]), tom(cor, 0.04), { larg: 3 }).cheio(elipse(50, 27, 11, 11.4), tom(cor, -0.16))
    p.volume(elipse(50, 44, 4.6), fecho, { larg: 1.8 })
  },
  dados(p, { osso }) {
    for (const [x, y, g, pts] of [[33, 72, -12, [[0, 0], [-8, -8], [8, 8], [-8, 8], [8, -8], [0, -8]]], [67, 76, 15, [[-8, -8], [8, -8], [-8, 0], [8, 0], [-8, 8], [8, 8]]]]) p.grupo({ giro: g, px: x, py: y }, () => {
      p.volume(ret(x - 19, y - 19, 38, 38, 7), osso, { larg: 5 })
      for (const [dx, dy] of pts) p.cheio(elipse(x + dx, y + dy, 3), '#5a4438').traco(liso([[x + dx - 1.4, y + dy + 2.6], [x + dx + 2.4, y + dy + 1.4]], false), tom(osso, 0.05), 0.9)
    })
    p.volume(liso([[30, 14], [66, 10], [72, 44], [36, 48]], true, 0.4), COURO, { larg: 5 }).volume(elipse(48, 12.6, 18.4, 5.4, -6), tom(COURO, 0.06), { larg: 2 }).cheio(elipse(48, 13, 14.6, 3.6, -6), '#3f2d22')
  },
  estatueta(p, { metal }) {
    p.volume(ret(22, 85, 56, 12, 3), '#6f5a47', { larg: 3 }).volume(ret(30, 77, 40, 9, 2), '#806950', { larg: 2.4 })
    p.volume(liso([[33, 30], [16, 36], [31, 40], [33, 52], [38, 66], [44, 78], [58, 78], [66, 70], [86, 76], [76, 58], [68, 40], [57, 24], [45, 18], [35, 21]]), metal, { larg: 5 })
    p.volume(liso([[52, 38], [68, 48], [84, 74], [66, 68], [52, 58]]), tom(metal, -0.05), { larg: 3 })
    for (const [a, b] of [[58, 50], [64, 58], [70, 65]]) p.traco(liso([[a, b - 6], [a + 6, b], [a + 7, b + 6]], false), tom(metal, 0.15), 1.4, { op: 0.8 })
    p.cheio(elipse(40, 29, 2.8), '#e6c779').cheio(elipse(40, 29, 1.3), '#33261e')
    for (const x of [47, 54]) p.traco(pol([[x, 72], [x - 1, 80]], false), contorno(metal), 3)
    metalClaro(p, liso([[38, 46], [42, 58], [47, 66]], false), 0.35)
  },
  coroa(p, { metal, gema }) {
    p.volume(liso([[14, 70], [50, 60], [86, 70], [84, 88], [50, 97], [16, 88]], true, 0.5), '#7a4650', { larg: 3 })
    p.volume(pol([[12, 34], [30, 56], [36, 24], [50, 50], [64, 24], [70, 56], [88, 34], [84, 86], [16, 86]]), metal, { larg: 4 })
    p.volume(liso([[14, 74], [50, 82], [86, 74], [84, 88], [50, 96], [16, 88]], true, 0.6), tom(metal, 0.04), { larg: 2.4 })
    for (const [x, y] of [[12, 32], [36, 22], [64, 22], [88, 32]]) p.volume(elipse(x, y, 5), tom(metal, 0.05), { larg: 1.8 })
    for (const [x, y, s] of [[30, 83.6, 3.6], [50, 87.6, 5], [70, 83.6, 3.6]]) p.volume(elipse(x, y, s), gema, { larg: 1.6, esp: 1.1 }).cheio(elipse(x - s * 0.35, y - s * 0.35, s * 0.28), '#fffdf4', { op: 0.9 })
    metalClaro(p, pol([[19, 48], [21, 70]], false), 0.6)
  },
  vaso(p, { barro, tinta }) {
    const d = liso(espelhar([[50, 9], [63, 9], [60, 22], [66, 34], [80, 50], [78, 72], [64, 91], [64, 97], [50, 97]]), true, 0.85)
    p.volume(d, barro, { larg: 7, dentro: () => {
      p.traco(liso([[20, 44], [50, 49], [80, 44]], false), tinta, 2.4).traco(liso([[20, 76], [50, 82], [80, 76]], false), tinta, 2.4)
      for (const [x, y] of [[34, 61], [51, 65], [68, 60]]) { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; p.cheio(elipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3, 2, (a * 180) / Math.PI), tinta) } p.cheio(elipse(x, y, 2), '#d8b25f') }
      p.traco(liso([[37, 26], [50, 29], [63, 26]], false), tinta, 2)
    } })
    p.volume(elipse(50, 10, 13.6, 3.6), tom(barro, 0.03), { larg: 1.4 }).cheio(elipse(50, 10.4, 10, 2.2), tom(barro, -0.3))
    p.brilho(liso([[27, 66], [27, 54], [34, 45]], false), 3, 0.7)
  },
  quadro(p, { moldura, fundo }) {
    p.volume(ret(14, 6, 72, 91, 2), moldura, { larg: 5 }).volume(ret(21, 13, 58, 77, 1), tom(moldura, -0.09), { larg: 2.4 })
    const tela = ret(25, 17, 50, 69)
    p.cheio(tela, linear(25, 17, 75, 86, [[0, tom(fundo, 0.03)], [1, tom(fundo, -0.17)]]))
    p.grupo({ corta: tela }, () => {
      p.cheio(liso([[24, 88], [30, 66], [44, 60], [58, 60], [71, 66], [77, 88]]), '#6a4350').cheio(liso([[45, 58], [56, 58], [55, 67], [46, 67]]), '#d5a97f')
      p.cheio(elipse(50.5, 45, 10, 13), '#dfb68b').cheio(elipse(54, 46, 6.6, 12), '#b98a62', { op: 0.45 })
      p.cheio(liso([[38, 48], [38, 32], [50, 27], [63, 32], [63, 48], [59, 38], [48, 36], [42, 40]]), '#5a3f33')
      p.traco(pol([[45, 45], [48, 45]], false), '#4a342a', 1.6).traco(pol([[53, 45], [56, 45]], false), '#4a342a', 1.6).traco(liso([[47, 53], [50.5, 54], [54, 53]], false), '#8f4f45', 1.4)
    })
    p.traco(tela, contorno(moldura), 1.6)
    for (const [x, y] of [[17.5, 9.5], [82.5, 9.5], [17.5, 93.5], [82.5, 93.5]]) p.volume(elipse(x, y, 3.4), tom(moldura, 0.05), { larg: 1.4, esp: 1 })
  },
}

/** Pinta uma mercadoria do catálogo na caixa de 100. */
export function pintarItem(id) {
  const [pintor, cores] = ITENS[id].desenho
  const p = criarPena()
  p.chao(52, 96.5, 40, 4.4, 0.3)
  PINTORES[pintor](p, cores, sorteio(misturar(id, 'desenho')))
  return p.passos
}
