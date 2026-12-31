/** AS COISAS DO BALCÃO que respondem a ela na pechincha: a balança de latão, em peças para o travessão poder pender, e a sineta. */
import { FAIXAS_DA_BALANCA } from '../../regras/loja/pechincha'
import { alfa, criarPena, elipse, liso, pol, tom, type Passo } from './pena'

const LATAO = '#c9964a'
const ACO = '#8d8373'
const BEIRA_DO_LATAO = '#5a3d17'
/** O ponteiro abre até aqui, para cada lado, quando a balança pende tudo. */
export const ABRE_O_PONTEIRO = 52

const arco = (cx: number, cy: number, r: number, de: number, ate: number, n = 10): number[][] => Array.from({ length: n + 1 }, (_, i) => { const a = ((90 + de + ((ate - de) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] })
const setor = (cx: number, cy: number, r0: number, r1: number, de: number, ate: number): string => liso([...arco(cx, cy, r1, de, ate), ...arco(cx, cy, r0, ate, de)], true, 0.3)

/** Cada peça: a caixa dela e como se pinta. O travessão gira no meio da caixa; o prato pende do alto da dele. */
export type PecaDoBalcao = 'pe' | 'ponteiro' | 'travessao' | 'prato' | 'sineta'
export const PECAS: Readonly<Record<PecaDoBalcao, { w: number; h: number; pintar: () => Passo[] }>> = {
  pe: { w: 320, h: 430, pintar() {
    const p = criarPena()
    p.chao(160, 414, 150, 15, 0.5)
    p.volume(liso([[36, 414], [44, 392], [108, 380], [212, 380], [276, 392], [284, 414], [160, 420]], true, 0.4), LATAO, { larg: 6, esp: 2.2 })
    p.volume(liso([[96, 384], [118, 362], [202, 362], [224, 384]], true, 0.4), tom(LATAO, 0.02), { larg: 5, esp: 2 })
    p.volume(liso([[146, 366], [150, 300], [142, 284], [150, 268], [152, 150], [146, 138], [152, 56], [168, 56], [174, 138], [168, 150], [170, 268], [178, 284], [170, 300], [174, 366]], true, 0.5), LATAO, { larg: 4, esp: 2 })
    p.brilho(liso([[155, 350], [156, 300], [156, 160], [157, 80]], false), 3, 0.55)
    // o mostrador: perto, longe e onde quase sempre ofende
    const [a, b] = FAIXAS_DA_BALANCA.map((f) => f * ABRE_O_PONTEIRO)
    p.volume(setor(160, 60, 40, 112, -ABRE_O_PONTEIRO - 7, ABRE_O_PONTEIRO + 7), '#f0e2bf', { larg: 4, esp: 2.2, contorno: '#6b4a1f' })
    for (const [de, ate, cor] of [[-a, a, '#7fa35c'], [a, b, '#e0ab45'], [-b, -a, '#e0ab45'], [b, ABRE_O_PONTEIRO, '#b9493f'], [-ABRE_O_PONTEIRO, -b, '#b9493f']] as const) p.cheio(setor(160, 60, 84, 103, de, ate), cor, { op: 0.92 })
    for (let g = -45; g <= 45; g += 15) { const [[x0, y0]] = arco(160, 60, 72, g, g, 1); const [[x1, y1]] = arco(160, 60, 81, g, g, 1); p.traco(pol([[x0, y0], [x1, y1]], false), '#6b4a1f', 2) }
    return p.passos
  } },
  ponteiro: { w: 24, h: 120, pintar() { const p = criarPena(); p.volume(pol([[8, 8], [16, 8], [13.4, 104], [10.6, 104]]), '#4a3a2c', { larg: 1.4, esp: 1.4 }); return p.passos } },
  travessao: { w: 520, h: 90, pintar() {
    const p = criarPena()
    p.volume(liso([[14, 40], [90, 34], [180, 26], [260, 18], [340, 26], [430, 34], [506, 40], [508, 52], [430, 52], [340, 50], [260, 56], [180, 50], [90, 52], [12, 52]], true, 0.6), LATAO, { larg: 5, esp: 2.2 })
    p.brilho(liso([[60, 39], [170, 31], [256, 25]], false), 3, 0.6)
    for (const x of [18, 502]) p.volume(elipse(x, 47, 11), tom(LATAO, 0.03), { larg: 3, esp: 2 }).cheio(elipse(x, 50, 4), BEIRA_DO_LATAO)
    p.volume(elipse(260, 45, 20), tom(LATAO, 0.04), { larg: 5, esp: 2.2 }).volume(elipse(260, 45, 8), '#7d5a26', { larg: 2, esp: 1.4 })
    return p.passos
  } },
  prato: { w: 230, h: 210, pintar() {
    const p = criarPena()
    for (const x of [22, 115, 208]) p.traco(pol([[115, 8], [x, 168]], false), tom(ACO, -0.16), 4.6).traco(pol([[115, 8], [x, 168]], false), tom(ACO, 0.1), 2.6, { trace: [5, 4] })
    p.traco(elipse(115, 10, 8), BEIRA_DO_LATAO, 5).traco(elipse(115, 10, 8), LATAO, 3)
    p.volume(liso([[10, 168], [115, 164], [220, 168], [196, 194], [115, 204], [34, 194]], true, 0.7), LATAO, { larg: 6, esp: 2.2 })
    p.volume(elipse(115, 168, 105, 11), tom(LATAO, -0.05), { larg: 3, esp: 1.8 }).cheio(elipse(115, 170, 92, 7), tom(LATAO, -0.13), { op: 0.7 })
    return p.passos
  } },
  sineta: { w: 120, h: 120, pintar() {
    const p = criarPena()
    p.chao(60, 108, 52, 8, 0.45)
    p.volume(liso([[14, 104], [20, 94], [100, 94], [106, 104], [60, 110]], true, 0.4), '#6b4a30', { larg: 4, esp: 2 })
    p.volume(liso([[20, 92], [26, 58], [44, 36], [76, 36], [94, 58], [100, 92], [60, 97]], true, 0.7), '#d5a452', { larg: 7, esp: 2.2 })
    p.brilho(liso([[33, 80], [38, 60], [50, 47]], false), 5, 0.7)
    p.volume(elipse(60, 29, 8, 7), '#b98a43', { larg: 2.4, esp: 1.8 })
    p.cheio(elipse(60, 91, 38, 4), alfa('#5a3d17', 0.5))
    return p.passos
  } },
}
