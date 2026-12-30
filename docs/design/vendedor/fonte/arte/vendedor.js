// O VENDEDOR, da cintura para cima, atrás do balcão. A cara é feita de números (sobrancelha, pálpebra, boca, cabeça, mãos): mudar de humor
// é levar os números de uma cara à outra, e por isso ele nunca troca de desenho num estalo. Origem no meio da beira do balcão; y sobe negativo.
import { alfa, contorno, criarPena, elipse, espelhar, linear, liso, mistura, pol, radial, ret, tom } from './pena.js'

const OMBRO = { magro: 112, medio: 134, largo: 164 }

/** As caras. Cada número tem par em todas: o que não aparece aqui vale o da neutra. */
const NEUTRA = {
  abre: 1, baixo: 0.15, sobE: 0, sobD: 0, angE: 0, angD: 0, olhaX: 0, olhaY: 0.1, curva: 0.18, boca: 0, larga: 1, torta: 0, inclina: 0, cabX: 0, cabY: 0, corpoX: 0, corpoY: 0, ombro: 0, rubor: 0, suor: 0,
  maoEx: -178, maoEy: 44, maoEg: 14, cotEx: -186, cotEy: -74, maoDx: 178, maoDy: 44, maoDg: -14, cotDx: 186, cotDy: -74, dedos: 0.35,
}
export const CARAS = {
  neutro: {},
  contente: { abre: 0.92, baixo: 0.75, sobE: -7, sobD: -7, angE: -5, angD: 5, curva: 1, boca: 0.42, larga: 1.2, inclina: 3, cabY: -3, ombro: -5, maoEx: -206, maoEy: 30, maoEg: 38, maoDx: 206, maoDy: 30, maoDg: -38, dedos: 0.85, cotEx: -190, cotDx: 190 },
  orgulho: { abre: 0.74, baixo: 0.3, sobE: -6, sobD: -3, angE: -3, angD: 7, olhaY: 0.35, curva: 0.45, larga: 0.9, torta: 0.5, inclina: -3, cabY: -9, ombro: -9, maoEx: 40, maoEy: -88, maoEg: 80, cotEx: -164, cotEy: -52, maoDx: -44, maoDy: -72, maoDg: -80, cotDx: 164, cotDy: -48, dedos: 0.1 },
  pensando: { abre: 0.8, baixo: 0.25, sobE: 4, sobD: -11, angE: 6, angD: 3, olhaX: 0.55, olhaY: -0.6, curva: -0.12, larga: 0.72, torta: 0.6, inclina: 5, cabX: 4, maoDx: 36, maoDy: -236, maoDg: -152, cotDx: 142, cotDy: -26, dedos: 0.15 },
  desconfiado: { abre: 0.55, baixo: 0.5, sobE: 9, sobD: -8, angE: 13, angD: -3, olhaX: -0.1, curva: -0.4, larga: 0.82, torta: -0.7, inclina: -6, cabX: -4, cabY: 5, corpoX: -4, maoEx: 40, maoEy: -88, maoEg: 80, cotEx: -164, cotEy: -52, maoDx: -44, maoDy: -72, maoDg: -80, cotDx: 164, cotDy: -48, dedos: 0.1 },
  ofendido: { abre: 1.06, baixo: 0.3, sobE: 13, sobD: 13, angE: 21, angD: -21, curva: -1, boca: 0.4, larga: 1.02, inclina: 0, cabY: 10, corpoY: 0, ombro: -13, rubor: 0.85, maoEx: -196, maoEy: 40, maoEg: 6, maoDx: 196, maoDy: 40, maoDg: -6, cotEx: -214, cotEy: -88, cotDx: 214, cotDy: -88, dedos: 0 },
  pressa: { abre: 1.02, baixo: 0.1, sobE: -4, sobD: 5, angE: -6, angD: -8, olhaX: 0.75, olhaY: 0.1, curva: -0.15, boca: 0.16, larga: 0.84, inclina: 4, cabX: 6, corpoX: 5, maoDx: 168, maoDy: 40, maoDg: -4, dedos: 0.2 },
  medo: { abre: 1.2, baixo: 0, sobE: -12, sobD: -12, angE: -19, angD: 19, olhaX: 0.2, curva: -0.62, boca: 0.2, larga: 0.7, inclina: -2, cabY: 14, ombro: -19, suor: 1, maoEx: -62, maoEy: -112, maoEg: 62, cotEx: -152, cotEy: -24, maoDx: 62, maoDy: -112, maoDg: -62, cotDx: 152, cotDy: -24, dedos: 0.1 },
  surpreso: { abre: 1.24, baixo: 0, sobE: -19, sobD: -19, angE: -6, angD: 6, curva: 0, boca: 0.75, larga: 0.6, cabY: -9, ombro: -8, dedos: 1, maoEx: -198, maoEy: 24, maoDx: 198, maoDy: 24, maoEg: 26, maoDg: -26 },
  abaixado: { corpoY: 420, cabY: 20, maoEx: -120, maoEy: 60, maoDx: 120, maoDy: 60 },
}
for (const k of Object.keys(CARAS)) CARAS[k] = { ...NEUTRA, ...CARAS[k] }

const ROSTO = {
  redondo: { w: 93, queixo: 98, maxila: 0.8, ponta: 36 }, quadrado: { w: 90, queixo: 106, maxila: 0.87, ponta: 46 },
  comprido: { w: 79, queixo: 124, maxila: 0.72, ponta: 27 }, oval: { w: 84, queixo: 112, maxila: 0.74, ponta: 27 },
}

/** Um membro: contorno, cor, luz de um lado e sombra do outro. */
function membro(p, pontos, larg, cor, ponta = 'round') {
  const d = liso(pontos, false)
  p.traco(d, contorno(cor), larg + 4.4, { ponta })
  p.traco(d, cor, larg, { ponta })
  p.traco(d, tom(cor, -0.12), larg * 0.42, { op: 0.42, dx: larg * 0.19, dy: larg * 0.2, ponta })
  p.traco(d, tom(cor, 0.12), larg * 0.24, { op: 0.55, dx: -larg * 0.24, dy: -larg * 0.2, ponta })
}
const ponto = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** Ombro, cotovelo e mão de cada lado, já no tamanho do corpo dele. */
function juntas(a, c, sobe) {
  const S = OMBRO[a.corpo]
  const ajuste = (S - 134) * 0.75
  return [[-1, c.cotEx, c.cotEy, c.maoEx, c.maoEy, c.maoEg], [1, c.cotDx, c.cotDy, c.maoDx, c.maoDy, c.maoDg]].map(([s, ex, ey, hx, hy, giro]) => {
    const naMesa = Math.min(1, Math.max(0, (hy + 10) / 34))
    return { s, giro, naMesa, ombro: [s * (S - 20), -163 + sobe], cotovelo: [ex + s * ajuste, ey + sobe * 0.5 * (1 - naMesa)], mao: [hx + s * ajuste * 0.8 * naMesa, hy + sobe * 0.6 * (1 - naMesa)] }
  })
}
const GROSSURA = { magro: 36, medio: 43, largo: 53 }

function mao(p, x, y, giro, abertos, pele, lado, s) {
  p.grupo({ x, y, giro, ex: lado * s, ey: s }, () => {
    p.volume(elipse(-23, 0, 11, 7.6, 42), pele, { larg: 2.4 })
    for (let i = 0; i < 4; i++) p.grupo({ giro: (1.5 - i) * 13 * abertos, px: 0, py: -4 }, () => p.volume(ret(-20 + i * 10.4, 3, 10.4, 17 + 11 * abertos - (i === 3 ? 4 : i === 0 ? 2 : 0), 5), pele, { larg: 2 }))
    p.volume(liso([[-22, -15], [0, -20], [22, -14], [23, 6], [12, 13], [-12, 13], [-23, 6]]), pele, { larg: 3.4 })
    for (const k of [-9, 1.4, 11.6]) p.traco(pol([[k, 6], [k - 0.4, 12.6]], false), contorno(pele), 1.1, { op: 0.55 })
  })
}

/** O tronco e a roupa. */
function corpo(p, a, S) {
  const { corRoupa: c, corFrente: f, pele } = a
  const metade = [[0, -226], [30, -230], [S * 0.56, -214], [S * 0.92, -184], [S * 1.02, -128], [S * 0.96, -40], [S * 0.98, 60], [0, 64]]
  const tronco = liso(espelhar(metade, 0), true, 0.8)
  const camisa = a.roupa === 'colete' ? f : c
  p.volume(tronco, camisa, { larg: 11, esp: 2.4 })
  for (const s of [-1, 1]) p.traco(liso([[s * S * 0.62, -196], [s * S * 0.7, -110], [s * S * 0.64, 0]], false), tom(camisa, -0.1), 5, { op: 0.35 })
  // o pescoço nasce de dentro da gola
  p.volume(liso([[-31, -300], [31, -300], [35, -232], [22, -208], [0, -198], [-22, -208], [-35, -232]]), pele, { larg: 5 })
  p.cheio(liso([[-31, -278], [0, -258], [31, -278], [33, -242], [0, -226], [-33, -242]]), tom(pele, -0.15), { op: 0.5 })
  if (a.roupa === 'avental') {
    p.traco(liso([[-36, -224], [-20, -206], [0, -200], [20, -206], [36, -224]], false), contorno(c), 10).traco(liso([[-36, -224], [-20, -206], [0, -200], [20, -206], [36, -224]], false), tom(c, 0.04), 6.4)
    for (const s of [-1, 1]) p.traco(liso([[s * 52, -218], [s * 57, -186], [s * 58, -156]], false), contorno(f), 15).traco(liso([[s * 52, -218], [s * 57, -186], [s * 58, -156]], false), tom(f, -0.03), 11.4)
    p.volume(liso(espelhar([[0, -162], [58, -165], [66, -154], [72, -84], [S * 0.84, -52], [S * 0.86, 60], [0, 66]], 0), true, 0.55), f, { larg: 7, esp: 2.2, dentro: () => { for (const x of [-44, 6, 48]) p.traco(liso([[x, -90], [x * 1.15, -20], [x * 1.1, 60]], false), tom(f, -0.09), 4, { op: 0.4 }) } })
    p.volume(ret(-34, -112, 68, 42, [4, 4, 12, 12]), tom(f, 0.02), { larg: 4 }).traco(pol([[-30, -103], [30, -103]], false), tom(f, -0.16), 1.6, { trace: [5, 4], op: 0.8 })
    for (const s of [-1, 1]) p.volume(elipse(s * 57, -153, 5), '#b89552', { larg: 1.8 })
  } else if (a.roupa === 'tunica') {
    p.volume(liso([[-38, -228], [-21, -206], [0, -160], [21, -206], [38, -228], [46, -214], [26, -180], [0, -138], [-26, -180], [-46, -214]], true, 0.6), f, { larg: 3 })
    p.traco(pol([[0, -138], [0, 60]], false), tom(c, -0.14), 2.6, { op: 0.6 })
    for (const y of [-116, -84]) p.volume(elipse(0, y, 5), f, { larg: 1.8 })
    p.volume(liso([[-S * 0.99, -44], [0, -30], [S * 0.99, -44], [S * 0.99, -12], [0, 4], [-S * 0.99, -12]], true, 0.6), f, { larg: 5 })
  } else if (a.roupa === 'colete') {
    p.volume(liso([[-34, -230], [0, -196], [34, -230], [40, -212], [22, -190], [0, -194], [-22, -190], [-40, -212]], true, 0.5), tom(f, 0.03), { larg: 3 })
    for (const s of [-1, 1]) p.volume(liso([[s * 40, -224], [s * S * 0.66, -206], [s * S * 0.8, -150], [s * S * 0.86, -40], [s * S * 0.9, 62], [s * 5, 62], [s * 5, -96], [s * 22, -160]], true, 0.5), c, { larg: 7, esp: 2.2 })
    for (const y of [-78, -44, -10]) p.volume(elipse(-13, y, 5), '#b89552', { larg: 1.8 })
    p.volume(liso([[-18, -190], [18, -190], [10, -178], [16, -140], [0, -124], [-16, -140], [-10, -178]], true, 0.5), a.corChapeu, { larg: 3 })
    p.traco(liso([[13, -56], [40, -36], [60, -58]], false), '#b89552', 2.4)
  } else if (a.roupa === 'manto') {
    p.volume(liso([[0, -120], [40, -150], [34, 64], [-34, 64], [-40, -150]], true, 0.5), f, { larg: 5 })
    for (const s of [-1, 1]) p.volume(liso([[s * 34, -238], [s * S * 0.72, -214], [s * S * 1.05, -168], [s * S * 1.09, 62], [s * 26, 64], [s * 34, -60], [s * 14, -164]], true, 0.7), c, { larg: 9, esp: 2.3, dentro: () => { for (const k of [0.5, 0.78]) p.traco(liso([[s * S * k * 0.8, -200], [s * S * k, -90], [s * S * k * 0.94, 62]], false), tom(c, -0.12), 6, { op: 0.4 }) } })
    p.volume(liso([[-62, -236], [-30, -252], [0, -226], [30, -252], [62, -236], [50, -196], [18, -176], [0, -170], [-18, -176], [-50, -196]], true, 0.8), tom(c, 0.03), { larg: 6 })
    p.volume(elipse(0, -176, 11), '#c9a052', { larg: 3 }).cheio(elipse(0, -176, 5), a.corChapeu)
  } else {
    p.volume(liso([[0, -190], [40, -206], [42, 64], [-42, 64], [-40, -206]], true, 0.5), f, { larg: 5 })
    for (const y of [-92, -58, -24, 10]) p.volume(elipse(0, y, 4.4), '#b89552', { larg: 1.6 })
    for (const s of [-1, 1]) {
      p.volume(liso([[s * 38, -230], [s * S * 0.66, -210], [s * S * 0.99, -176], [s * S, 62], [s * 20, 64], [s * 24, -70], [s * 14, -130]], true, 0.55), c, { larg: 8, esp: 2.3 })
      p.volume(pol([[s * 34, -236], [s * 62, -204], [s * 72, -168], [s * 52, -160], [s * 60, -144], [s * 16, -92], [s * 12, -140]]), tom(c, 0.04), { larg: 4 })
    }
    p.volume(liso([[-22, -206], [0, -214], [22, -206], [26, -184], [14, -164], [18, -140], [0, -130], [-18, -140], [-14, -164], [-26, -184]], true, 0.8), '#f0e8d6', { larg: 4 })
  }
  if (a.enfeite === 'colar') { const d = liso([[-40, -222], [-26, -176], [0, -152], [26, -176], [40, -222]], false); p.traco(d, contorno('#b89552'), 4.4).traco(d, '#c9a052', 2.4).volume(liso([[0, -156], [12, -142], [0, -122], [-12, -142]]), a.corChapeu, { larg: 3 }) }
  if (a.enfeite === 'cachecol') { p.volume(liso([[-52, -240], [0, -218], [52, -240], [58, -214], [30, -192], [0, -186], [-30, -192], [-58, -214]]), a.corChapeu, { larg: 6 }).volume(liso([[14, -204], [42, -206], [50, -140], [44, -104], [18, -106], [22, -140]], true, 0.6), tom(a.corChapeu, -0.02), { larg: 5 }); for (let i = 0; i < 5; i++) p.traco(pol([[21 + i * 5.4, -106], [20 + i * 5.6, -95]], false), a.corChapeu, 2.6) }
}

/** O que fica atrás da cabeça. */
function cabeloDeTras(p, a, R) {
  const c = a.corCabelo
  if (a.chapeu === 'capuz') { p.volume(liso([[0, -146], [70, -126], [118, -54], [122, 36], [96, 118], [52, 156], [0, 166], [-52, 156], [-96, 118], [-122, 36], [-118, -54], [-70, -126]]), tom(a.corChapeu, -0.05), { larg: 10, esp: 2.4 }); return }
  if (a.cabelo === 'longo') p.volume(liso([[0, -118], [74, -100], [R.w + 20, -30], [R.w + 26, 60], [R.w + 16, 146], [58, 164], [40, 90], [-40, 90], [-58, 164], [-R.w - 16, 146], [-R.w - 26, 60], [-R.w - 20, -30], [-74, -100]]), c, { larg: 9, esp: 2.2, dentro: () => { for (const x of [-94, -80, 80, 94]) p.traco(liso([[x, -20], [x * 1.05, 60], [x * 0.92, 150]], false), tom(c, -0.1), 3, { op: 0.5 }) } })
  if (a.cabelo === 'cacheado') for (const [x, y, s] of [[-88, -60, 40], [88, -60, 40], [-104, -8, 36], [104, -8, 36], [-50, -100, 42], [50, -100, 42], [0, -112, 42], [-98, 40, 30], [98, 40, 30]]) p.volume(elipse(x, y, s), c, { larg: 7, esp: 2 })
  if (a.cabelo === 'coque') p.volume(elipse(0, -128, 42, 36), c, { larg: 7 }).traco(liso([[-24, -124], [0, -146], [24, -126], [4, -112]], false), tom(c, -0.13), 3, { op: 0.6 })
  if (a.cabelo === 'tranca') { const x = R.w + 6; for (let i = 0; i < 6; i++) p.volume(elipse(x + (i % 2 ? 5 : -4) - i * 2, 30 + i * 25, 18 - i, 16, i % 2 ? 24 : -24), c, { larg: 4 }); p.volume(ret(x - 22, 168, 20, 10, 4), a.corChapeu, { larg: 2 }).volume(liso([[x - 20, 178], [x - 4, 178], [x - 6, 204], [x - 14, 208], [x - 22, 200]]), c, { larg: 3 }) }
  if (a.chapeu === 'turbante') p.volume(liso([[-R.w - 2, -40], [-R.w - 18, 60], [-R.w - 6, 128], [-R.w + 24, 118], [-R.w + 14, 20]]), tom(a.corChapeu, -0.06), { larg: 5 })
}

function cabeloDaFrente(p, a, R) {
  const c = a.corCabelo
  const w = R.w
  if (a.chapeu === 'capuz') {
    p.cheio(liso([[-w - 2, -20], [-w * 0.8, -78], [0, -110], [w * 0.8, -78], [w + 2, -20], [w * 0.7, -58], [0, -78], [-w * 0.7, -58]]), tom(c, -0.02))
    return
  }
  if (a.cabelo === 'careca') { p.brilho(liso([[-46, -76], [-28, -92], [-6, -98]], false), 7, 0.28); return }
  if (a.cabelo === 'ralo') { for (const s of [-1, 1]) p.volume(liso([[s * (w + 3), 4], [s * (w + 5), -34], [s * (w - 6), -62], [s * (w - 16), -44], [s * (w - 12), -8]]), c, { larg: 3 }); for (const x of [-14, 0, 12]) p.traco(liso([[x - 18, -100], [x, -116], [x + 26, -104]], false), c, 3); p.brilho(liso([[-46, -76], [-28, -92]], false), 6, 0.25); return }
  const base = (pontos) => p.volume(liso(pontos, true, 0.8), c, { larg: 7, esp: 2.1, dentro: () => { for (const k of [-0.6, -0.2, 0.25, 0.62]) p.traco(liso([[k * 20, -124], [k * w, -96], [k * w * 1.25, -58]], false), tom(c, k > 0 ? -0.1 : 0.08), 3, { op: 0.45 }) } })
  if (a.cabelo === 'repicado') base([[-w - 4, 14], [-w - 8, -44], [-w * 0.86, -100], [-40, -130], [-22, -120], [6, -140], [24, -122], [58, -126], [w * 0.92, -92], [w + 8, -42], [w + 3, 14], [w - 10, -30], [w - 30, -52], [44, -34], [30, -62], [4, -36], [-14, -64], [-42, -32], [-50, -60], [-w + 12, -26]])
  else if (a.cabelo === 'curto') base([[-w - 3, 6], [-w - 7, -40], [-w * 0.84, -94], [-36, -124], [14, -128], [60, -114], [w * 0.98, -72], [w + 7, -30], [w + 3, 6], [w - 9, -20], [w - 16, -58], [52, -76], [0, -70], [-46, -58], [-w + 14, -48], [-w + 8, -18]])
  else base([[-w - 4, 20], [-w - 8, -44], [-w * 0.8, -100], [-30, -124], [30, -124], [w * 0.8, -100], [w + 8, -44], [w + 4, 20], [w - 10, -24], [54, -62], [10, -92], [-6, -88], [-50, -58], [-w + 10, -22]])
}

function chapeuDele(p, a, R) {
  const c = a.corChapeu
  const w = R.w
  if (a.chapeu === 'boina') { p.volume(liso([[-w - 14, -66], [-w - 6, -112], [-30, -146], [40, -148], [w + 20, -118], [w + 22, -76], [40, -64], [-40, -60]]), c, { larg: 9, esp: 2.3 }); p.volume(liso([[-w - 2, -64], [0, -78], [w + 6, -70], [w + 2, -54], [0, -62], [-w, -48]], true, 0.7), tom(c, -0.05), { larg: 4 }); p.volume(elipse(8, -148, 7, 5), tom(c, 0.03), { larg: 2 }) }
  if (a.chapeu === 'lenco') { p.volume(liso([[-w - 6, -34], [-w * 0.9, -98], [-30, -130], [30, -130], [w * 0.9, -98], [w + 6, -34], [40, -62], [-40, -62]], true, 0.8), c, { larg: 8, esp: 2.2 }); for (const [x, y] of [[-52, -84], [-20, -104], [14, -88], [46, -104], [66, -72], [-72, -62]]) p.cheio(elipse(x, y, 5), tom(c, 0.2), { op: 0.8 }); p.volume(liso([[w - 2, -40], [w + 26, -34], [w + 32, -6], [w + 12, -14], [w + 10, 12], [w - 2, -16]]), tom(c, -0.03), { larg: 4 }) }
  if (a.chapeu === 'turbante') {
    p.volume(liso([[-w - 14, -46], [-w - 10, -100], [-46, -150], [20, -160], [w - 4, -134], [w + 18, -84], [w + 10, -44], [40, -58], [-40, -58]]), c, { larg: 11, esp: 2.4 })
    for (const [x, y, z] of [[[-w - 8, -78], [-10, -98], [w + 4, -52]], [[-w + 6, -114], [10, -118], [w + 12, -78]], [[-52, -144], [20, -138], [w - 2, -112]]].map((q) => q)) p.traco(liso([x, y, z], false), tom(c, -0.14), 4, { op: 0.6 }).traco(liso([x, y, z], false), tom(c, 0.13), 2.4, { op: 0.55, dy: -5 })
    p.volume(elipse(-4, -84, 15, 17), '#c9a052', { larg: 4 }).volume(elipse(-4, -84, 8, 9.6), a.corFrente, { larg: 2.4 })
  }
  if (a.chapeu === 'capuz') {
    p.volume(`${liso([[0, -148], [72, -128], [118, -56], [120, 34], [94, 116], [66, 150], [w * 0.72, 112], [w + 1, 40], [w + 2, -24], [w * 0.74, -80], [0, -104], [-w * 0.74, -80], [-w - 2, -24], [-w - 1, 40], [-w * 0.72, 112], [-66, 150], [-94, 116], [-120, 34], [-118, -56], [-72, -128]], true, 0.9)}`, c, { larg: 10, esp: 2.4 })
    p.traco(liso([[-w - 1, 40], [-w - 2, -24], [-w * 0.74, -80], [0, -104], [w * 0.74, -80], [w + 2, -24], [w + 1, 40]], false), tom(c, 0.13), 3, { op: 0.6 })
  }
  if (a.chapeu === 'gorro') { p.volume(liso([[-w - 6, -56], [-w * 0.86, -112], [-10, -166], [44, -160], [w + 34, -112], [w + 40, -72], [w + 20, -88], [w * 0.9, -66], [0, -72]]), c, { larg: 9, esp: 2.3 }); p.volume(liso([[-w - 10, -58], [0, -80], [w + 8, -62], [w + 6, -38], [0, -54], [-w - 8, -34]], true, 0.7), tom(c, 0.06), { larg: 5 }); p.volume(elipse(w + 40, -64, 13), a.corFrente, { larg: 4 }) }
  if (a.chapeu === 'cartola') { p.volume(liso([[-66, -92], [-74, -196], [-40, -208], [44, -208], [76, -196], [66, -92]], true, 0.4), c, { larg: 10, esp: 2.4 }); p.volume(liso([[-68, -116], [0, -108], [68, -116], [66, -92], [0, -84], [-66, -92]], true, 0.6), a.corFrente, { larg: 4 }); p.volume(liso([[-w - 30, -92], [-60, -104], [0, -98], [60, -104], [w + 30, -92], [w + 14, -74], [0, -70], [-w - 14, -74]]), tom(c, -0.02), { larg: 5, esp: 2.3 }) }
  if (a.chapeu === 'palha') { const y = '#d3b06a'; p.volume(liso([[-62, -92], [-52, -148], [0, -160], [52, -148], [62, -92]], true, 0.8), y, { larg: 8, esp: 2.3 }); p.volume(liso([[-64, -112], [0, -104], [64, -112], [64, -92], [0, -84], [-64, -92]], true, 0.6), c, { larg: 4 }); p.volume(liso([[-w - 54, -78], [-60, -104], [0, -98], [60, -104], [w + 54, -78], [0, -58]]), y, { larg: 6, esp: 2.3 }); for (let i = -4; i <= 4; i++) p.traco(liso([[i * 16, -90], [i * 27, -72]], false), tom(y, -0.13), 1.5, { op: 0.5 }) }
}

function olho(p, lado, c, a, pisca) {
  const x = lado * 36
  const abre = Math.max(0.02, c.abre * (1 - pisca))
  const cima = -15.5 * abre
  const baixo = 9.5 * (1 - 0.75 * c.baixo) * Math.min(1, abre * 1.6)
  const d = liso([[x - 20, 1.5], [x - 9, cima * 0.86], [x + 2 * lado, cima], [x + 12, cima * 0.8], [x + 20, 0.5], [x + 10, baixo * 0.92], [x - 8, baixo]], true, 0.95)
  p.cheio(elipse(x, -2, 27, 22), radial(x, -2, 27, [[0, alfa(tom(a.pele, -0.13), 0.5)], [1, alfa(tom(a.pele, -0.13), 0)]]))
  if (abre > 0.12) {
    p.cheio(d, '#f6f0e2')
    p.grupo({ corta: d }, () => {
      const [ix, iy] = [x + c.olhaX * 8, -1 + c.olhaY * 5]
      const iris = a.corCabelo === '#4a3a34' ? '#6d7f4e' : a.idade > 0.5 ? '#5f7f92' : '#7a5638'
      p.cheio(elipse(ix, iy, 9.4), tom(iris, -0.07)).cheio(elipse(ix, iy + 1, 7.4), iris).cheio(elipse(ix, iy, 4.6), '#33282a').cheio(elipse(ix - 3.2, iy - 3.6, 2.5), '#ffffff').cheio(elipse(ix + 3, iy + 3.6, 1.2), '#ffffff', { op: 0.6 })
      p.cheio(ret(x - 24, cima - 4, 48, 8.4), tom(a.pele, -0.26), { op: 0.34 })
    })
  }
  p.traco(liso([[x - 21, 1.5], [x - 9, cima * 0.86], [x + 2 * lado, cima], [x + 12, cima * 0.8], [x + 21, 0.5]], false), contorno(a.corCabelo), 3.6)
  p.traco(liso([[x - 14, baixo * 0.75 + 1], [x, baixo + 0.6], [x + 14, baixo * 0.7]], false), contorno(a.pele), 1.3, { op: 0.55 })
  if (c.baixo > 0.35) p.traco(liso([[x - 14, baixo + 7], [x, baixo + 9.4], [x + 14, baixo + 6]], false), tom(a.pele, -0.15), 2, { op: (c.baixo - 0.35) * 1.1 })
}

function sobrancelha(p, lado, c, a) {
  const [y, ang] = lado < 0 ? [c.sobE, c.angE] : [c.sobD, c.angD]
  const grossa = a.barba === 'cheia' || a.barba === 'longa' || a.corpo === 'largo' ? 1.25 : 0.95
  const cor = a.cabelo === 'careca' && a.barba === 'nenhuma' ? tom(a.corCabelo, 0) : a.corCabelo
  p.grupo({ giro: ang, px: lado * 36, py: -34 + y }, () => p.volume(liso([[lado * 16, -33 + y], [lado * 24, -38.6 * 1 + y - grossa], [lado * 42, -41 + y - grossa * 2], [lado * 59, -33 + y], [lado * 42, -34.4 + y + grossa * 2.4], [lado * 22, -30.5 + y + grossa * 2]]), cor, { larg: 2, esp: 1.4 }))
}

function nariz(p, a) {
  const c = tom(a.pele, 0.005)
  const F = {
    batata: [[-7, -4], [-10, 16], [-20, 27], [-16, 39], [0, 43], [16, 39], [20, 27], [10, 16], [7, -4]],
    pequeno: [[-4, 6], [-6, 20], [-12, 27], [-9, 34], [0, 36.6], [9, 34], [12, 27], [6, 20], [4, 6]],
    fino: [[-4, -10], [-6, 16], [-11, 29], [-7, 37], [0, 41], [7, 37], [11, 29], [6, 16], [4, -10]],
    adunco: [[-5, -12], [-11, 6], [-10, 24], [-13, 33], [-5, 41], [4, 48], [9, 39], [14, 31], [9, 20], [10, 4], [5, -12]],
  }[a.nariz]
  const d = liso(F)
  p.cheio(d, linear(-18, -10, 16, 44, [[0, tom(c, 0.045)], [0.55, c], [1, tom(c, -0.11)]]))
  p.traco(liso(F.slice(2, -2), false), contorno(a.pele), 2.1, { op: 0.85 })
  p.cheio(elipse(-4, F[3][1] - 8, 3.4, 2.6), '#fff4e2', { op: 0.42 })
}

function barbaDele(p, a, R, c) {
  const cor = tom(a.corCabelo, 0.02)
  const q = R.queixo
  const w = R.w
  if (a.barba === 'cheia' || a.barba === 'longa') {
    const fim = a.barba === 'longa' ? q + 82 : q + 26
    p.volume(liso([[-w - 2, 10], [-w + 12, 30], [-52, 44], [-26, 40], [0, 44], [26, 40], [52, 44], [w - 12, 30], [w + 2, 10], [w + 2, 58], [w * 0.8, q * 0.94], [a.barba === 'longa' ? 40 : 46, fim - 16], [0, fim + 8], [a.barba === 'longa' ? -40 : -46, fim - 16], [-w * 0.8, q * 0.94], [-w - 2, 58]], true, 0.8), cor, { larg: 9, esp: 2.2, dentro: () => { for (const x of [-56, -34, -12, 12, 34, 56]) p.traco(liso([[x * 1.1, 50], [x, 84], [x * 0.7, fim]], false), tom(cor, x % 4 ? -0.1 : 0.09), 3, { op: 0.45 }) } })
  }
  if (a.barba === 'cavanhaque') p.volume(liso([[-20, q - 26], [0, q - 20], [20, q - 26], [17, q + 2], [0, q + 26], [-17, q + 2]]), cor, { larg: 4 })
  if (a.barba === 'rala') p.cheio(liso([[-w + 3, 22], [-46, 50], [0, 46], [46, 50], [w - 3, 22], [w * 0.8, q * 0.84], [26, q - 1], [0, q + 1], [-26, q - 1], [-w * 0.8, q * 0.84]], true, 0.8), tom(a.corCabelo, -0.16), { op: 0.17 })
  return () => {
    if (['bigode', 'cavanhaque', 'cheia', 'longa'].includes(a.barba)) {
      const s = a.barba === 'bigode' ? 1.12 : a.barba === 'cavanhaque' ? 0.8 : 0.98
      const pontas = c.curva * 5
      p.volume(liso([[0, 46], [-16 * s, 41], [-38 * s, 50], [-56 * s, 60 - pontas], [-40 * s, 63], [-18 * s, 59], [0, 55], [18 * s, 59], [40 * s, 63], [56 * s, 60 - pontas], [38 * s, 50], [16 * s, 41]]), tom(cor, 0.03), { larg: 4, esp: 2 })
    }
  }
}

function boca(p, a, c, fala) {
  const y = 68
  const larg = 27 * c.larga
  const curva = c.curva * 12
  const abre = Math.min(1, Math.max(c.boca, fala * 0.75))
  const [e, d] = [y - curva * 0.55 + c.torta * 5, y - curva * 0.55 - c.torta * 5]
  if (abre > 0.06) {
    const f = 19 * abre
    const forma = liso([[-larg, e], [-larg * 0.5, y - 1 + curva * 0.12], [0, y + curva * 0.2 - f * 0.12], [larg * 0.5, y - 1 + curva * 0.12], [larg, d], [larg * 0.55, y + curva * 0.5 + f * 0.86], [0, y + curva * 0.62 + f], [-larg * 0.55, y + curva * 0.5 + f * 0.86]], true, 0.95)
    p.cheio(forma, '#6b322f')
    p.grupo({ corta: forma }, () => { p.cheio(ret(-larg, y - 9 - curva * 0.2, larg * 2, 9 + 6 * abre, 3), '#f4ecdb'); p.cheio(elipse(0, y + curva * 0.6 + f + 2, larg * 0.6, f * 0.5), '#c4716a') })
    p.traco(forma, contorno(a.pele), 2.4)
  } else p.traco(liso([[-larg, e], [-larg * 0.45, y + curva * 0.42], [larg * 0.45, y + curva * 0.42], [larg, d]], false), contorno(a.pele), 3.2)
  p.traco(liso([[-13, y + 13 + abre * 17 + curva * 0.5], [0, y + 15.4 + abre * 17 + curva * 0.5], [13, y + 13 + abre * 17 + curva * 0.5]], false), tom(a.pele, -0.14), 2.2, { op: 0.6 })
  if (c.curva > 0.5) for (const s of [-1, 1]) p.traco(liso([[s * (larg + 3), y - 13], [s * (larg + 8), y - 6], [s * (larg + 4), y + 2]], false), contorno(a.pele), 1.9, { op: (c.curva - 0.4) * 0.8 })
}

/**
 * Pinta ele. `parte`: 'corpo' (atrás do balcão) ou 'bracos' (por cima). `vivo`: respiração, piscada e fala, de 0 a 1.
 */
export function pintarVendedor(a, c, parte, vivo = { respira: 0, pisca: 0, fala: 0, tamborila: 0 }) {
  const p = criarPena()
  const S = OMBRO[a.corpo]
  const R = ROSTO[a.rosto]
  const sobe = -vivo.respira * 2.4 + c.ombro
  if (parte === 'corpo') {
    p.grupo({ x: c.corpoX, y: c.corpoY }, () => {
      const topo = { x: c.corpoX * 0.3 + c.cabX, y: -345 + c.cabY - vivo.respira * 1.6 - (R.queixo - 98) * 0.7 }
      const cabeca = (fn) => p.grupo({ ...topo, giro: c.inclina, px: 0, py: 90 }, fn)
      cabeca(() => cabeloDeTras(p, a, R))
      const manga = a.roupa === 'colete' ? a.corFrente : a.corRoupa
      for (const j of juntas(a, c, sobe)) membro(p, [j.ombro, [(j.ombro[0] + j.cotovelo[0]) / 2 + j.s * 5, (j.ombro[1] + j.cotovelo[1]) / 2], j.cotovelo], GROSSURA[a.corpo], manga)
      p.grupo({ y: sobe * 0.5 }, () => corpo(p, a, S))
      cabeca(() => {
        const w = R.w
        const q = R.queixo
        for (const s of [-1, 1]) {
          p.volume(liso([[s * (w - 6), -18], [s * (w + 12), -20], [s * (w + 17), 2], [s * (w + 9), 25], [s * (w - 4), 26]]), a.pele, { larg: 4 }).traco(liso([[s * (w + 3), -9], [s * (w + 10), 0], [s * (w + 4), 14]], false), tom(a.pele, -0.17), 2.2, { op: 0.7 })
          if (a.enfeite === 'brinco') p.traco(elipse(s * (w + 8), 33, 6, 7), contorno('#c9a052'), 4).traco(elipse(s * (w + 8), 33, 6, 7), '#d9b45e', 2)
        }
        const rosto = liso(espelhar([[0, -110], [52, -100], [w * 0.95, -52], [w, 0], [w * 0.95, 44], [w * R.maxila, q * 0.76], [R.ponta, q - 1], [0, q + 2]], 0), true, 0.95)
        p.volume(rosto, a.pele, { larg: 12, esp: 2.4, forca: 0.9, dentro: () => {
          for (const s of [-1, 1]) p.cheio(elipse(s * 54, 34, 27, 20), radial(s * 54, 34, 27, [[0, alfa('#cf6a55', 0.34)], [1, alfa('#cf6a55', 0)]]))
          if (c.rubor > 0.01) p.cheio(elipse(0, -10, w + 14, q + 10), radial(0, 10, w + 30, [[0, alfa('#b8402f', 0.42 * c.rubor)], [0.7, alfa('#b8402f', 0.3 * c.rubor)], [1, alfa('#b8402f', 0.12 * c.rubor)]]))
          p.cheio(liso([[20, -108], [w + 10, -60], [w + 10, 70], [40, q + 8], [w * 0.7, 40], [w * 0.74, -30]]), tom(a.pele, -0.12), { op: 0.3 })
          if (a.chapeu !== 'nenhum') p.cheio(ret(-w - 4, -76, 2 * w + 8, 38, 12), tom(a.pele, -0.18), { op: 0.36, borrao: 0 })
        } })
        const v = 0.2 + a.idade * 0.6
        for (const s of [-1, 1]) p.traco(liso([[s * 22, 30], [s * 35, 44], [s * 37, 60]], false), tom(a.pele, -0.15), 2.1, { op: v * 0.8 }).traco(liso([[s * 20, 17], [s * 34, 21], [s * 48, 17]], false), tom(a.pele, -0.14), 1.7, { op: v * 0.7 })
        if (a.idade > 0.35) for (const y of [-66, -77]) p.traco(liso([[-34, y + 2], [0, y - 2], [34, y + 2]], false), tom(a.pele, -0.13), 1.9, { op: (a.idade - 0.2) * 0.8 })
        if ((c.angE > 6 && c.angD < -6) || c.sobE > 7) for (const s of [-1, 1]) p.traco(liso([[s * 6, -40], [s * 4.6, -30], [s * 6, -22]], false), contorno(a.pele), 2, { op: 0.6 })
        const bigode = barbaDele(p, a, R, c)
        boca(p, a, c, vivo.fala)
        bigode()
        olho(p, -1, c, a, vivo.pisca); olho(p, 1, c, a, vivo.pisca)
        nariz(p, a)
        cabeloDaFrente(p, a, R)
        chapeuDele(p, a, R)
        sobrancelha(p, -1, c, a); sobrancelha(p, 1, c, a)
        if (a.enfeite === 'cicatriz') p.traco(liso([[50, -50], [57, -20], [53, 16]], false), tom(a.pele, 0.12), 4.4).traco(liso([[50, -50], [57, -20], [53, 16]], false), '#b5665a', 1.7, { op: 0.8 })
        if (a.oculos === 'redondo') {
          for (const s of [-1, 1]) p.cheio(elipse(s * 36, -1, 26), '#eef7f6', { op: 0.17 }).traco(elipse(s * 36, -1, 26), contorno('#a98c52'), 5).traco(elipse(s * 36, -1, 26), '#c4a262', 2.6).brilho(liso([[s * 36 - 17, -7], [s * 36 - 11, -15]], false), 3, 0.65).traco(pol([[s * 62, -5], [s * R.w, -10]], false), contorno('#a98c52'), 4)
          p.traco(liso([[-10.6, -4], [0, -9], [10.6, -4]], false), contorno('#a98c52'), 4.6).traco(liso([[-10.6, -4], [0, -9], [10.6, -4]], false), '#c4a262', 2.2)
        }
        if (a.oculos === 'monoculo') p.cheio(elipse(36, -1, 26), '#eef7f6', { op: 0.2 }).traco(elipse(36, -1, 26), contorno('#c9a052'), 6).traco(elipse(36, -1, 26), '#d9b45e', 3.2).brilho(liso([[19, -8], [25, -16]], false), 3, 0.7).traco(liso([[58, 14], [70, 60], [64, 118]], false), '#c9a052', 2)
        if (c.suor > 0.03) for (const [x, y, s] of [[-64, -70, 1], [72, -46, 0.8]]) p.grupo({ op: c.suor }, () => p.volume(liso([[x, y - 13 * s], [x + 7 * s, y + 2], [x, y + 8 * s], [x - 7 * s, y + 2]]), '#b9dbe4', { larg: 2, esp: 1.2 }))
      })
    })
    return p.passos
  }
  // do cotovelo para a mão, por cima de tudo; a manga de cima já foi pintada atrás do tronco
  const manga = a.roupa === 'colete' ? a.corFrente : a.corRoupa
  const arregaca = a.roupa === 'avental'
  const g = GROSSURA[a.corpo]
  p.grupo({ x: c.corpoX * 0.6, y: c.corpoY }, () => {
    for (const j of juntas(a, c, sobe)) {
      const { s, ombro: O, cotovelo: E, mao: H, naMesa } = j
      if (naMesa > 0) p.cheio(elipse(H[0] + 6, H[1] + 15, 46, 13), radial(H[0] + 6, H[1] + 15, 46, [[0, alfa('#2c1f1c', 0.36 * naMesa)], [1, alfa('#2c1f1c', 0)]]))
      const punho = ponto(E, H, 0.8)
      if (arregaca) {
        membro(p, [ponto(E, H, 0.06), ponto(E, H, 0.5), H], g * 0.64, a.pele)
        membro(p, [ponto(O, E, 0.72), E, ponto(E, H, 0.2)], g, manga, 'butt')
        const barra = (Math.atan2(H[1] - E[1], H[0] - E[0]) * 180) / Math.PI
        const b = ponto(E, H, 0.2)
        p.grupo({ x: b[0], y: b[1], giro: barra }, () => p.volume(ret(-7, -g * 0.57, 14, g * 1.14, 5), tom(manga, 0.03), { larg: 3 }))
      } else {
        membro(p, [ponto(O, E, 0.72), E, ponto(E, H, 0.45), punho], g, manga, 'butt')
        const an = (Math.atan2(H[1] - E[1], H[0] - E[0]) * 180) / Math.PI
        p.grupo({ x: punho[0], y: punho[1], giro: an }, () => p.volume(ret(-9, -g * 0.58, 20, g * 1.16, 6), a.roupa === 'colete' ? tom(manga, 0.02) : mistura(a.corFrente, manga, 0.15), { larg: 4 }))
      }
      mao(p, H[0], H[1] - (s > 0 ? vivo.tamborila * 5 * naMesa : 0), j.giro, c.dedos, a.pele, -s, a.corpo === 'largo' ? 1.24 : a.corpo === 'medio' ? 1.1 : 1)
    }
  })
  return p.passos
}

/** Leva uma cara à outra: `t` de 0 a 1. */
export function entreCaras(a, b, t) { const c = {}; for (const k of Object.keys(NEUTRA)) c[k] = a[k] + (b[k] - a[k]) * t; return c }
