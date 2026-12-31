/**
 * O DESENHO DE CADA TIPO DE COISA, numa caixa de 100 x 100, com o pé em y = 97 e a luz de cima à esquerda. É o que aparece quando a coisa do
 * mestre não tem imagem: a tinta, no cartão escrito, e sozinho nos quadrinhos.
 */
import type { DesenhoDaCoisa } from '../../regras/loja/desenhoDaCategoria'
import { misturar, sorteio, type Sorte } from '../../regras/loja/sorteio'
import { contorno, criarPena, elipse, espelhar, linear, liso, mistura, pol, ret, tom, veios, type Passo, type Pena } from './pena'

const metalClaro = (p: Pena, d: string, op = 0.75): Pena => p.brilho(d, 1.7, op, '#fbfbf4')

function espada(p: Pena, { lamina, cabo, guarda, comp }: { lamina: string; cabo: string; guarda: string; comp: number }): void {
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
}
function escudo(p: Pena, { madeira, aro, tinta }: Record<'madeira' | 'aro' | 'tinta', string>, r: Sorte): void {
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
}
function martelo(p: Pena, { ferro, cabo }: Record<'ferro' | 'cabo', string>, r: Sorte): void {
  p.grupo({ giro: -14, px: 50, py: 60 }, () => {
    p.volume(liso([[46, 34], [54, 34], [54.5, 60], [56, 92], [53, 97], [47, 97], [45, 92], [46, 60]]), cabo, { larg: 2.2, dentro: () => veios(p, 45, 34, 11, 62, cabo, r, { n: 2, no: 0 }) })
    p.volume(ret(24, 13, 52, 23, [4, 7, 7, 4]), ferro, { larg: 4 })
    p.volume(ret(20, 10.5, 12, 28, 3), tom(ferro, 0.05), { larg: 2.6 })
    p.volume(ret(44, 11, 12, 27, 2), tom(ferro, -0.05), { larg: 2 })
    metalClaro(p, pol([[36, 17], [42, 17]], false), 0.6)
  })
}
function frasco(p: Pena, { liquido, rolha }: Record<'liquido' | 'rolha', string>): void {
  const corpo = liso(espelhar([[50, 26], [58, 26], [58, 40], [72, 49], [81, 66], [76, 86], [62, 96], [50, 97]]), true, 0.7)
  const vidro = '#cfdcd6'
  p.cheio(corpo, vidro, { op: 0.5 })
  p.grupo({ corta: corpo }, () => {
    const y = 54
    p.cheio(liso([[0, y], [30, y + 1.6], [50, y], [70, y - 1.4], [100, y], [100, 100], [0, 100]]), linear(10, y, 80, 100, [[0, tom(liquido, 0.1)], [0.5, liquido], [1, tom(liquido, -0.12)]]))
    p.cheio(elipse(50, y, 40, 4), tom(liquido, 0.13), { op: 0.65 })
    for (const [x, yy, s] of [[42, 76, 2.4], [58, 84, 1.8], [52, 68, 1.4], [62, 72, 1.6]]) p.cheio(elipse(x, yy, s), tom(liquido, 0.2), { op: 0.55 })
    p.traco(corpo, tom(liquido, -0.18), 9, { op: 0.22, dx: -3, dy: -3 })
  })
  p.traco(corpo, contorno(mistura(liquido, vidro, 0.35)), 1.8)
  const e = 30
  p.brilho(liso([[e, 82], [e - 2.5, 72], [e + 1.5, 60]], false), 3.2, 0.72)
  p.brilho(pol([[45.5, 30], [45.5, 40]], false), 1.8, 0.7)
  p.volume(ret(41, 22.5, 18, 5.4, 2), '#dfe5dc', { larg: 1.4 })
  p.volume(liso([[43, 9], [57, 9], [55.5, 23], [44.5, 23]], true, 0.5), rolha, { larg: 2.2 })
}
function maco(p: Pena, { folha, fita }: Record<'folha' | 'fita', string>, r: Sorte): void {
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
}
function queijo(p: Pena, { massa, casca }: Record<'massa' | 'casca', string>): void {
  p.volume(liso([[12, 62], [30, 46], [62, 40], [88, 52], [88, 84], [58, 97], [12, 88]], true, 0.4), casca, { larg: 4 })
  p.volume(pol([[12, 63], [58, 70], [58, 96], [12, 88]]), massa, { larg: 3 })
  p.volume(liso([[12, 62], [30, 46], [62, 40], [88, 52], [58, 70]], true, 0.35), tom(massa, 0.05), { larg: 3 })
  for (const [x, y, s] of [[24, 74, 3.4], [40, 84, 4.4], [47, 76, 2.4], [28, 84, 2]]) p.cheio(elipse(x, y, s, s * 0.85), tom(massa, -0.16)).traco(elipse(x + 0.6, y + 0.8, s, s * 0.85), tom(massa, 0.12), 0.9, { op: 0.7 })
}
function caneca(p: Pena, { corpo, aro, espuma }: Record<'corpo' | 'aro' | 'espuma', string>, r: Sorte): void {
  p.traco(liso([[72, 45], [91, 47], [92, 76], [71, 80]], false), contorno(corpo), 9.4).traco(liso([[72, 45], [91, 47], [92, 76], [71, 80]], false), tom(corpo, 0.03), 6)
  p.volume(liso([[19, 34], [73, 34], [76, 92], [70, 97], [22, 97], [16, 92]], true, 0.4), corpo, { larg: 5, dentro: () => { for (let i = 1; i < 6; i++) p.traco(pol([[17 + i * 9.9, 34], [17 + i * 9.9, 97]], false), tom(corpo, -0.14), 1.3, { op: 0.7 }) ; veios(p, 17, 36, 58, 60, corpo, r, { deitado: false, n: 6, no: 0 }) } })
  for (const y of [44, 82]) p.volume(ret(16, y, 60, 7, 2), aro, { larg: 2 })
  p.volume(liso([[14, 34], [17, 23], [28, 25], [34, 16], [46, 21], [56, 15], [66, 22], [77, 23], [78, 35], [70, 41], [62, 36], [52, 43], [42, 37], [30, 42], [22, 37]]), espuma, { larg: 3.4 })
}
function livro(p: Pena, { capa, detalhe }: Record<'capa' | 'detalhe', string>): void {
  p.volume(pol([[20, 22], [70, 14], [82, 20], [82, 90], [32, 97], [20, 91]]), tom(capa, -0.08), { larg: 2 })
  p.volume(pol([[32, 29], [79, 22], [79, 86], [32, 93]]), '#ece2c8', { larg: 2 })
  for (let i = 0; i < 7; i++) p.traco(pol([[33, 34 + i * 8.4], [79, 27 + i * 8.4]], false), '#b9a883', 0.7, { op: 0.35 })
  const frente = liso([[17, 24], [20, 20], [66, 12.5], [70, 15], [70, 84], [66, 88], [21, 95], [17, 92]], true, 0.35)
  p.volume(frente, capa, { larg: 4.4 })
  p.cheio(pol([[17, 24], [26, 20.5], [26, 94], [17, 92]]), tom(capa, -0.1), { op: 0.7 })
  for (const y of [32, 56, 80]) p.traco(pol([[17.5, y + 1], [26, y - 0.6]], false), detalhe, 2.2, { op: 0.9 })
  p.traco(pol([[32, 27], [64, 21.6], [64, 80], [32, 85.6]]), detalhe, 1.6, { op: 0.85 })
  p.cheio(liso([[48, 42], [55, 53], [48, 64], [41, 54]], true, 0.6), detalhe)
}
function pergaminho(p: Pena, { papel, fita }: Record<'papel' | 'fita', string>): void {
  p.grupo({ giro: -24, px: 50, py: 60 }, () => {
    p.volume(ret(10, 48, 80, 23, 3), papel, { larg: 5 })
    for (const x of [10, 90]) p.volume(elipse(x, 59.5, 5.4, 11.6), tom(papel, 0.04), { larg: 2 }).traco(liso([[x + 2, 52], [x - 2, 58], [x + 2, 64], [x, 60]], false), tom(papel, -0.2), 1.2)
    p.volume(ret(44, 46.5, 11, 26, 2), fita, { larg: 2 }).volume(elipse(49.5, 60, 7, 7), tom(fita, 0.04), { larg: 2 })
  })
}
function anel(p: Pena, { metal, gema }: Record<'metal' | 'gema', string>): void {
  p.traco(elipse(50, 67, 26, 27), contorno(metal), 11.4).traco(elipse(50, 67, 26, 27), linear(24, 40, 76, 94, [[0, tom(metal, 0.12)], [0.5, metal], [1, tom(metal, -0.13)]]), 8)
  p.traco(liso([[26, 62], [31, 48], [42, 41]], false), tom(metal, 0.2), 2.4)
  p.volume(liso([[36, 38], [64, 38], [60, 47], [40, 47]], true, 0.4), metal, { larg: 2 })
  const g = pol([[35, 24], [43, 13], [57, 13], [65, 24], [50, 41]])
  p.volume(g, gema, { larg: 2.4 }).cheio(pol([[43, 13], [50, 24], [35, 24]]), tom(gema, 0.17), { op: 0.8 }).cheio(pol([[50, 24], [65, 24], [50, 41]]), tom(gema, -0.12), { op: 0.7 })
  p.traco(pol([[35, 24], [65, 24]], false), tom(gema, 0.12), 1).brilho(pol([[43, 17.6], [47, 17.6]], false), 2, 0.9)
}
function tecido(p: Pena, { cor, borda }: Record<'cor' | 'borda', string>): void {
  p.volume(ret(12, 42, 76, 32, 12), cor, { larg: 7 })
  p.volume(elipse(83, 58, 9, 16), tom(cor, 0.04), { larg: 2.4 }).traco(liso([[84, 48], [79, 58], [84, 67], [87, 58], [83, 54]], false), tom(cor, -0.16), 1.3)
  p.volume(liso([[14, 60], [36, 66], [58, 62], [62, 84], [66, 97], [40, 93], [16, 97], [10, 80]]), tom(cor, 0.03), { larg: 5, dentro: () => { p.traco(liso([[12, 90], [40, 87], [68, 91]], false), borda, 3.4); for (const x of [24, 40, 54]) p.traco(liso([[x, 66], [x - 2, 80], [x + 1, 96]], false), tom(cor, -0.12), 2.2, { op: 0.45 }) } })
  for (const x of [22, 36, 50, 64]) p.cheio(liso([[x, 49], [x + 3.4, 53], [x, 57], [x - 3.4, 53]], true, 0.5), borda, { op: 0.85 })
}
function panela(p: Pena, { ferro }: Record<'ferro', string>): void {
  p.traco(liso([[17, 44], [22, 12], [50, 4], [78, 12], [83, 44]], false), contorno(ferro), 5.4).traco(liso([[17, 44], [22, 12], [50, 4], [78, 12], [83, 44]], false), tom(ferro, 0.05), 2.8)
  p.volume(liso([[13, 44], [87, 44], [89, 66], [79, 88], [62, 95], [38, 95], [21, 88], [11, 66]]), ferro, { larg: 8 })
  p.volume(elipse(50, 44, 39, 9), tom(ferro, 0.05), { larg: 2.6 }).cheio(elipse(50, 45.5, 33, 6.4), tom(ferro, -0.17))
  metalClaro(p, liso([[21, 62], [24, 76], [32, 85]], false), 0.4)
  for (const x of [30, 70]) p.volume(liso([[x - 4, 92], [x + 4, 92], [x + 3, 98], [x - 3, 98]]), tom(ferro, -0.05), { larg: 1 })
}
function mascara(p: Pena, { cor, detalhe }: Record<'cor' | 'detalhe', string>): void {
  for (const [a, c] of [[-34, detalhe], [-14, cor], [8, detalhe], [28, cor]] as const) p.grupo({ giro: a, px: 50, py: 50 }, () => p.volume(liso([[50, 2], [56, 18], [53, 40], [47, 40], [44, 18]]), tom(c, 0.03), { larg: 2.4 }).traco(pol([[50, 8], [50, 38]], false), contorno(c), 1.1, { op: 0.7 }))
  p.volume(liso([[8, 46], [28, 38], [50, 44], [72, 38], [92, 46], [88, 66], [72, 80], [57, 72], [50, 64], [43, 72], [28, 80], [12, 66]]), cor, { larg: 5 })
  for (const [x, g] of [[30, 12], [70, -12]]) p.volume(elipse(x, 58, 11, 6.6, g), '#3d2e33', { larg: 0 }).traco(elipse(x, 58, 12.6, 8.4, g), detalhe, 2.2)
  p.volume(liso([[50, 44], [55, 51], [50, 60], [45, 51]], true, 0.6), detalhe, { larg: 1.6 })
  for (const [x, y] of [[17, 53], [83, 53], [27, 72], [73, 72]]) p.cheio(elipse(x, y, 2), detalhe)
}
function gazuas(p: Pena, { metal, couro }: Record<'metal' | 'couro', string>): void {
  p.volume(liso([[8, 56], [50, 50], [92, 56], [90, 92], [50, 97], [10, 92]], true, 0.4), couro, { larg: 6 })
  for (let i = 0; i < 7; i++) {
    const x = 18 + i * 10.6
    const topo = 12 + ((i * 13) % 5) * 4
    p.traco(pol([[x, 78], [x, topo + 6]], false), contorno(metal), 4.4).traco(liso([[x, topo + 8], [x + (i % 2 ? 5 : -4), topo], [x + (i % 3 ? 7 : 2), topo + 5]], false), contorno(metal), 4)
    p.traco(pol([[x - 0.4, 78], [x - 0.4, topo + 6]], false), tom(metal, 0.06), 2.1).traco(liso([[x, topo + 8], [x + (i % 2 ? 5 : -4), topo], [x + (i % 3 ? 7 : 2), topo + 5]], false), tom(metal, 0.09), 1.8)
  }
  p.volume(liso([[8, 70], [50, 65], [92, 70], [90, 92], [50, 97], [10, 92]], true, 0.4), tom(couro, 0.04), { larg: 4 })
  p.traco(liso([[12, 75], [50, 70], [88, 75]], false), tom(couro, 0.2), 1.2, { trace: [3.4, 3], op: 0.85 })
}

/** `semente`: a do desenho aprovado, para o veio da madeira e as folhas saírem iguais em toda parte. */
const DESENHOS: Readonly<Record<DesenhoDaCoisa, { semente: string; pintar: (p: Pena, r: Sorte) => void }>> = {
  arma: { semente: 'espadaCurta', pintar: (p) => espada(p, { lamina: '#b9c2c6', cabo: '#6f4a30', guarda: '#b08a4a', comp: 0.86 }) },
  armadura: { semente: 'escudo', pintar: (p, r) => escudo(p, { madeira: '#8a5f3c', aro: '#8b9397', tinta: '#5d7f93' }, r) },
  ferramenta: { semente: 'martelo', pintar: (p, r) => martelo(p, { ferro: '#6f787d', cabo: '#92683f' }, r) },
  remedio: { semente: 'pocaoVermelha', pintar: (p) => frasco(p, { liquido: '#b7504b', rolha: '#a57a4c' }) },
  erva: { semente: 'ervaSeca', pintar: (p, r) => maco(p, { folha: '#7f9f74', fita: '#b98a52' }, r) },
  comida: { semente: 'queijo', pintar: (p) => queijo(p, { massa: '#e0bf6b', casca: '#b98a42' }) },
  bebida: { semente: 'cerveja', pintar: (p, r) => caneca(p, { corpo: '#9a7045', aro: '#8b9397', espuma: '#f1e8d2' }, r) },
  livro: { semente: 'livroVerde', pintar: (p) => livro(p, { capa: '#5f7f5b', detalhe: '#d6b56a' }) },
  papel: { semente: 'pergaminho', pintar: (p) => pergaminho(p, { papel: '#e6d8b4', fita: '#8e3f3f' }) },
  joia: { semente: 'anelOuro', pintar: (p) => anel(p, { metal: '#d6ab55', gema: '#a34d4a' }) },
  tecido: { semente: 'seda', pintar: (p) => tecido(p, { cor: '#8a5f86', borda: '#d8b25f' }) },
  casa: { semente: 'panela', pintar: (p) => panela(p, { ferro: '#5b6468' }) },
  curiosidade: { semente: 'mascara', pintar: (p) => mascara(p, { cor: '#a8504a', detalhe: '#dcb45e' }) },
  segredo: { semente: 'gazua', pintar: (p) => gazuas(p, { metal: '#8b9498', couro: '#5a4030' }) },
}

/** Os passos do desenho, com a sombra que ele deita na tábua. */
export function pintarItem(desenho: DesenhoDaCoisa): Passo[] {
  const p = criarPena()
  const { semente, pintar } = DESENHOS[desenho]
  p.chao(52, 96.5, 40, 4.4, 0.3)
  pintar(p, sorteio(misturar(semente, 'desenho')))
  return p.passos
}
