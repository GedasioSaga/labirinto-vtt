/**
 * LIXEIRA DE RUA (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna): o lixo da calçada, sem marca, em três versões na MESMA pegada (1,5 x 1 casa: a caçamba pequena cabe
 * inteira; as outras ficam no meio, no tamanho delas):
 *
 * - LIXEIRA (a 1ª, `montarLixeiraDeRua`): a lixeira dupla de poste da coleta seletiva, os dois cestos redondos presos
 *   ao poste de aço galvanizado; o da esquerda na cor escolhida, o da direita no marrom do orgânico. De cima: a boca
 *   aberta de cada cesto, a borda grossa e o lixo lá dentro (o papel amassado, a lata, o copo).
 * - CONTÊINER (`montarLixeiraDeRuaConteiner`): o contêiner de quatro rodas da rua, de plástico grosso: a tampa
 *   inteira com as nervuras de reforço, a pega da frente, as dobradiças atrás, as alças dos lados, a plaqueta e o
 *   pedal de abrir no pé; ao lado, o saco de lixo que alguém largou fora.
 * - CAÇAMBA DE ENTULHO (`montarLixeiraDeRuaCacamba`): a caçamba de aço da obra, a borda reforçada com as nervuras de
 *   fora, os ganchos de içar nas pontas e a fita refletiva vermelha e branca; dentro, o entulho: caco de tijolo,
 *   pedaço de concreto, tábua, azulejo, um cano e o balde de massa, cada pedaço com a sombra curta no de baixo.
 *
 * Na 3/4 (perfil `DERIVADO`) cada versão sobe pelas colunas dela (os cestos, o corpo do contêiner, as paredes da
 * caçamba); o entulho sobe até a borda. O que fica no chão (o pé do poste, o pedal, o saco) tem a caixa esticada para
 * trás ou fica fora das colunas. Material: `pintura` (o cesto da esquerda, o contêiner e a caçamba: vale o tom do
 * material, pintado liso como plástico ou aço); o aço galvanizado, o marrom do orgânico e o entulho são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import { caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

/** O aço galvanizado do poste, o marrom do cesto do orgânico, o fundo escuro dos cestos e o plástico escuro. */
const GALVANIZADO: MaterialDaPeca = { classe: 'metal', rgb: [0x8e, 0x90, 0x8e] }
const ORGANICO: MaterialDaPeca = { classe: 'liso', rgb: [0x70, 0x5e, 0x4c] }
const FUNDO: MaterialDaPeca = { classe: 'liso', rgb: [0x46, 0x42, 0x3d] }
const PLASTICO_ESCURO: MaterialDaPeca = { classe: 'liso', rgb: [0x4d, 0x4c, 0x4a] }
const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x5a, 0x56, 0x52] }
/** O lixo do cesto: o papel, a lata e o copo. */
const PAPEL: MaterialDaPeca = { classe: 'liso', rgb: [0xcf, 0xc8, 0xb4] }
const LATA: MaterialDaPeca = { classe: 'metal', rgb: [0x9b, 0x9a, 0x94] }
const COPO: MaterialDaPeca = { classe: 'liso', rgb: [0xd6, 0xd2, 0xc6] }
/** O saco de lixo largado: plástico verde-grafite, com o brilho na dobra. */
const SACO: MaterialDaPeca = { classe: 'liso', rgb: [0x4a, 0x50, 0x4b] }
const PLAQUETA: MaterialDaPeca = { classe: 'liso', rgb: [0xc9, 0xc6, 0xbc] }
/** A fita refletiva da caçamba. */
const FITA_VERMELHA: MaterialDaPeca = { classe: 'liso', rgb: [0x9a, 0x4c, 0x45] }
const FITA_BRANCA: MaterialDaPeca = { classe: 'liso', rgb: [0xd4, 0xd1, 0xc8] }
/** O entulho: a cama de pó e caliça, o tijolo, o concreto, a tábua, o azulejo, o cano e o balde. */
const CALICA: MaterialDaPeca = { classe: 'liso', rgb: [0x8c, 0x85, 0x79] }
const TIJOLO: MaterialDaPeca = { classe: 'liso', rgb: [0x9a, 0x62, 0x4b] }
const CONCRETO: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: [0xa4, 0xa1, 0x98] }
const TABUA: MaterialDaPeca = { classe: 'madeira', rgb: [0xa6, 0x8b, 0x63] }
const AZULEJO: MaterialDaPeca = { classe: 'liso', rgb: [0xc4, 0xc6, 0xbe] }
const CANO: MaterialDaPeca = { classe: 'liso', rgb: [0xc0, 0xbe, 0xb6] }
const BALDE: MaterialDaPeca = { classe: 'liso', rgb: [0x55, 0x55, 0x53] }
/** O escuro em que o pixel escuro demais é levantado: o cinza do fundo dos cestos. */
const ESCURO: Rgb = [0x40, 0x3e, 0x3b]

/** A meia pegada de partida (px do protótipo): 1,5 x 1 casa. */
const MEIA_LARGURA = 42
const MEIA_FUNDURA = 28
/** As alturas, em casas: o cesto, o poste, o contêiner, o saco e a borda da caçamba. */
const ALTURA_DO_CESTO = 0.62
const ALTURA_DO_POSTE = 0.95
const ALTURA_DO_CONTEINER = 0.85
const ALTURA_DO_SACO = 0.24
const ALTURA_DA_CACAMBA = 0.72

/** A escala da pegada: o menor dos dois lados contra o de partida (o desenho não se deforma). */
function escala(c: ContextoDoMovel): number {
  return Math.min(c.hw / MEIA_LARGURA, c.hh / MEIA_FUNDURA)
}

/** A forma com a caixa esticada para trás: o meio dela sai da coluna e a 3/4 a deixa no chão. */
function noChao(f: Forma, atras: number): Forma {
  return { b: [f.b[0], f.b[1] - atras, f.b[2], f.b[3]], d: f.d }
}

/** O retângulo (meias medidas a, b) girado de `giro` em volta de (cx, cy), como polígono. */
function retanguloGirado(cx: number, cy: number, a: number, b: number, giro: number): Forma {
  const [co, se] = [Math.cos(giro), Math.sin(giro)]
  const cantos: Ponto[] = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]): Ponto => [cx + x * co - y * se, cy + x * se + y * co])
  return poligono(cantos)
}

/** O caco irregular de `n` pontas em volta de (cx, cy), de raio `r` (cada ponta sorteada pela semente). */
function caco(cx: number, cy: number, r: number, n: number, semente: number): Forma {
  const giro = hash(semente, 1, 7401) * Math.PI * 2
  const pontos: Ponto[] = Array.from({ length: n }, (_, i) => {
    const a = giro + (i / n) * Math.PI * 2
    const rr = r * (0.62 + hash(semente, i + 2, 7402) * 0.5)
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]
  })
  return poligono(pontos)
}

/** O plástico grosso e o aço pintado: o grão miúdo e a mancha larga do uso. */
const texUsado: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += ruido(x * 0.7 + 3, y * 0.7) * 0.03 + ruido(x * 0.12 + 9, y * 0.12) * 0.04
}

// ---------------------------------------------------------------------------------------------------------------
// LIXEIRA dupla de poste
// ---------------------------------------------------------------------------------------------------------------

/** LIXEIRA: a lixeira dupla de poste, os dois cestos e o poste galvanizado entre eles. */
export const montarLixeiraDeRua: MontarMovel = (c, cena) => {
  const P = c.peca
  const k = escala(c)
  const L = cena.partes
  const r = 11.4 * k
  const xs = [-13.6 * k, 13.6 * k]
  const y = 2.2 * k
  cena.corDoPiso = ESCURO
  cena.sombras.push(contato(elipse(0, y, 26 * k, r), 0.3), { forma: elipse(0, -2.4 * k, 2.3 * k, 2.3 * k), z: ALTURA_DO_POSTE * c.g })
  // O pé do poste no chão, atrás dos cestos.
  L.push(P(noChao(elipse(0, -2.4 * k, 3.8 * k, 3.8 * k), 10 * k), GALVANIZADO, { tabua: 0, bisel: 0.8 * k, contorno: 0.24, tom: 0.9, metal: 0.3, semente: 7410 }))
  xs.forEach((cx, i) => {
    const mat: MaterialDaPeca = i === 0 ? { classe: 'liso', rgb: c.m.pintura.rgb } : ORGANICO
    const s = 7420 + i * 20
    cena.sombras.push({ forma: elipse(cx, y, r, r), z: ALTURA_DO_CESTO * c.g })
    // A borda grossa do cesto, a boca escura com a sombra da borda dentro e o lixo.
    L.push(P(elipse(cx, y, r, r), mat, { tabua: 0, bisel: 1.6 * k, contorno: 0.26, tom: 1.06, textura: texUsado, semente: s }))
    L.push(P(elipse(cx, y, r - 2.3 * k, r - 2.3 * k), FUNDO, { tabua: 0, bisel: 0.4 * k, contorno: 0.16, recesso: { k: 2.2 * k, forca: 0.5 }, semente: s + 1 }))
    const lado = i === 0 ? 1 : -1
    L.push(P(caco(cx - lado * 2.4 * k, y + 1.4 * k, 4 * k, 7, s + 2), PAPEL, { tabua: 0, bisel: 1.2 * k, contorno: 0.2, tom: 0.9, semente: s + 2, projeta: { dist: 0.7 * k, forca: 0.3 } }))
    L.push(P(i === 0 ? elipse(cx + 3.2 * k, y - 2.6 * k, 2.2 * k, 2.2 * k) : capsula(cx + 1 * k, y - 3.4 * k, cx + 4.4 * k, y - 1.2 * k, 1.5 * k), i === 0 ? COPO : LATA, { tabua: 0, bisel: 0.7 * k, contorno: 0.22, metal: i === 0 ? 0 : 0.4, tom: 0.88, semente: s + 3, projeta: { dist: 0.6 * k, forca: 0.3 } }))
    // A etiqueta da coleta na borda da frente.
    L.push(P(caixa(cx - 3.2 * k, y + r - 1.9 * k, cx + 3.2 * k, y + r - 0.6 * k, 0.4 * k), PLAQUETA, { tabua: 0, bisel: 0.2 * k, contorno: 0.1, tom: 0.95, semente: s + 4 }))
  })
  // O poste entre os cestos, mais alto que eles, com o tampão e o brilho do aço.
  L.push(P(elipse(0, -2.4 * k, 2.3 * k, 2.3 * k), GALVANIZADO, { tabua: 0, bisel: 1.1 * k, contorno: 0.26, tom: 1.08, metal: 0.45, semente: 7460 }))
}

// ---------------------------------------------------------------------------------------------------------------
// CONTÊINER de quatro rodas
// ---------------------------------------------------------------------------------------------------------------

export const montarLixeiraDeRuaConteiner: MontarMovel = (c, cena) => {
  const P = c.peca
  const k = escala(c)
  const L = cena.partes
  const plastico: MaterialDaPeca = { classe: 'liso', rgb: c.m.pintura.rgb }
  const [a, b] = [31 * k, 22.5 * k]
  const cx = -4 * k
  cena.corDoPiso = ESCURO
  cena.sombras.push(contato(caixa(cx - a, -b, cx + a, b, 4 * k), 0.32), { forma: caixa(cx - a, -b, cx + a, b, 4 * k), z: ALTURA_DO_CONTEINER * c.g })
  // O saco de lixo largado ao lado, no chão (fora da coluna do contêiner).
  const [sx, sy] = [cx + a + 6.2 * k, 12.5 * k]
  cena.sombras.push({ forma: elipse(sx, sy, 5.4 * k, 4.6 * k), z: ALTURA_DO_SACO * c.g })
  L.push(P(caco(sx, sy, 6 * k, 9, 7470), SACO, { tabua: 0, bisel: 2.6 * k, contorno: 0.24, tom: 1.05, metal: 0.3, semente: 7470 }))
  L.push(P(capsula(sx - 1.2 * k, sy - 4.6 * k, sx + 0.4 * k, sy - 6.6 * k, 1.1 * k), SACO, { tabua: 0, bisel: 0.6 * k, contorno: 0.26, tom: 0.92, semente: 7471 }))
  // O pedal de abrir a tampa, rente ao chão na frente.
  L.push(P(capsula(cx - 9 * k, b + 2.4 * k, cx + 9 * k, b + 2.4 * k, 1.3 * k), PLASTICO_ESCURO, { tabua: 0, bisel: 0.6 * k, contorno: 0.26, metal: 0.2, semente: 7472 }))
  // As alças dos lados.
  for (const lado of [-1, 1]) L.push(P(capsula(cx + lado * (a + 1.6 * k), -8 * k, cx + lado * (a + 1.6 * k), 8 * k, 1.3 * k), PLASTICO_ESCURO, { tabua: 0, bisel: 0.6 * k, contorno: 0.26, semente: 7473 + lado }))
  // O corpo (a beira que aparece em volta da tampa), a TAMPA, as nervuras e a pega da frente.
  L.push(P(caixa(cx - a, -b, cx + a, b, 4 * k), plastico, { tabua: 0, bisel: 1.4 * k, contorno: 0.26, tom: 0.9, textura: texUsado, semente: 7480 }))
  L.push(P(caixa(cx - a + 1.6 * k, -b + 1.4 * k, cx + a - 1.6 * k, b - 1.8 * k, 3.2 * k), plastico, { tabua: 0, bisel: 2 * k, contorno: 0.2, tom: 1.04, textura: texUsado, semente: 7481 }))
  for (let i = 0; i < 4; i += 1) {
    const x = cx + (-18 + i * 12) * k
    L.push(P(caixa(x - 1.3 * k, -b + 4 * k, x + 1.3 * k, b - 5 * k, 1 * k), plastico, { tabua: 0, bisel: 0.7 * k, contorno: 0.12, tom: 1.1, textura: texUsado, semente: 7482 + i, projeta: { dist: 0.6 * k, forca: 0.22 } }))
  }
  L.push(P(caixa(cx - 14 * k, b - 3.6 * k, cx + 14 * k, b - 0.4 * k, 1.3 * k), plastico, { tabua: 0, bisel: 0.8 * k, contorno: 0.26, tom: 0.84, textura: texUsado, semente: 7490 }))
  // As dobradiças atrás e a plaqueta na tampa.
  for (const lado of [-1, 1]) L.push(P(caixa(cx + lado * 19 * k - 3 * k, -b - 1 * k, cx + lado * 19 * k + 3 * k, -b + 1.6 * k, 0.6 * k), PLASTICO_ESCURO, { tabua: 0, bisel: 0.5 * k, contorno: 0.28, semente: 7491 + lado }))
  L.push(P(caixa(cx - a + 6 * k, 9 * k, cx - a + 15 * k, 14.5 * k, 0.6 * k), PLAQUETA, { tabua: 0, bisel: 0.3 * k, contorno: 0.12, tom: 0.94, semente: 7494 }))
  // A sujeira escorrida da beira da tampa.
  for (let i = 0; i < 3; i += 1) {
    const x = cx + (hash(i, 1, 7495) - 0.5) * 2 * (a - 8 * k)
    L.push(P(caixa(x - 2.6 * k, b - 6 * k, x + 2.6 * k, b - 2 * k, 1.6 * k), FUNDO, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.18, suave: 1.4 * k, semente: 7496 + i }))
  }
}

// ---------------------------------------------------------------------------------------------------------------
// CAÇAMBA DE ENTULHO
// ---------------------------------------------------------------------------------------------------------------

/** A cama de caliça: o pó claro e escuro manchado, de onde saem os cacos. */
const texCalica: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += ruido(x * 0.5 + 1, y * 0.5) * 0.07 + ruido(x * 1.6, y * 1.6 + 4) * 0.04
}

export const montarLixeiraDeRuaCacamba: MontarMovel = (c, cena) => {
  const P = c.peca
  const k = escala(c)
  const L = cena.partes
  const aco: MaterialDaPeca = { classe: 'metal', rgb: c.m.pintura.rgb }
  const [a, b] = [40 * k, 25 * k]
  const borda = 2.4 * k
  cena.corDoPiso = ESCURO
  cena.sombras.push(contato(caixa(-a, -b, a, b, 1.2 * k), 0.34), { forma: caixa(-a, -b, a, b, 1.2 * k), z: ALTURA_DA_CACAMBA * c.g })
  // As nervuras de fora nos lados compridos e os ganchos de içar nas pontas.
  for (const x of [-27, -9, 9, 27]) {
    for (const lado of [-1, 1]) L.push(P(caixa(x * k - 1.7 * k, lado * b - 1.5 * k, x * k + 1.7 * k, lado * b + 1.5 * k, 0.4 * k), aco, { tabua: 0, bisel: 0.5 * k, contorno: 0.24, tom: 0.86, metal: 0.2, semente: 7501 }))
  }
  for (const lx of [-1, 1]) {
    for (const ly of [-1, 1]) L.push(P(caixa(lx * a - 2 * k, ly * 15 * k - 2.2 * k, lx * a + 2 * k, ly * 15 * k + 2.2 * k, 0.6 * k), FERRO, { tabua: 0, bisel: 0.6 * k, contorno: 0.28, metal: 0.4, semente: 7502 }))
  }
  // A borda reforçada e a cama de caliça dentro.
  L.push(P(caixa(-a, -b, a, b, 1.2 * k), aco, { tabua: 0, bisel: 1 * k, contorno: 0.26, tom: 1.02, metal: 0.2, textura: texUsado, semente: 7503 }))
  L.push(P(caixa(-a + borda, -b + borda, a - borda, b - borda, 0.6 * k), CALICA, { tabua: 0, bisel: 0.4 * k, contorno: 0.2, recesso: { k: 2 * k, forca: 0.45 }, textura: texCalica, semente: 7504 }))
  // A fita refletiva vermelha e branca na borda das pontas.
  for (const lx of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const y0 = -b + 2.4 * k + i * 7.4 * k
      L.push(P(caixa(lx * (a - 1.2 * k) - 0.9 * k, y0, lx * (a - 1.2 * k) + 0.9 * k, y0 + 7 * k), i % 2 === 0 ? FITA_VERMELHA : FITA_BRANCA, { tabua: 0, bisel: 0.2 * k, contorno: 0.06, semente: 7505 + i }))
    }
  }
  // O ENTULHO: os cacos sorteados dentro da borda, maiores no meio, cada um com a sombra curta no de baixo.
  const [ia, ib] = [a - borda - 3 * k, b - borda - 3 * k]
  const cacos = 46
  for (let i = 0; i < cacos; i += 1) {
    const x = (hash(i, 0, 7510) - 0.5) * 2 * ia
    const y = (hash(i, 1, 7511) - 0.5) * 2 * ib
    const perto = 1 - Math.max(Math.abs(x) / ia, Math.abs(y) / ib) * 0.45
    const tipo = hash(i, 2, 7512)
    const giro = hash(i, 3, 7513) * Math.PI
    const s = 7520 + i
    const projeta = { dist: 0.8 * k, forca: 0.32 }
    if (tipo < 0.36) L.push(P(retanguloGirado(x, y, 3.4 * k * perto, 1.7 * k, giro), TIJOLO, { tabua: 0, bisel: 0.6 * k, contorno: 0.24, tom: 0.9 + hash(i, 4, 7514) * 0.2, semente: s, projeta }))
    else if (tipo < 0.68) L.push(P(caco(x, y, 3.8 * k * perto, 6, s), CONCRETO, { tabua: 0, bisel: 0.9 * k, contorno: 0.22, tom: 0.92 + hash(i, 4, 7514) * 0.16, semente: s, projeta }))
    else if (tipo < 0.82) L.push(P(retanguloGirado(x, y, 1.8 * k, 1.8 * k, giro), AZULEJO, { tabua: 0, bisel: 0.3 * k, contorno: 0.2, tom: 0.92, semente: s, projeta }))
    else L.push(P(caco(x, y, 2.4 * k, 5, s), CALICA, { tabua: 0, bisel: 0.8 * k, contorno: 0.18, tom: 1.12, semente: s, projeta }))
  }
  // As peças grandes por cima: duas tábuas, o cano e o balde de massa.
  L.push(P(retanguloGirado(-14 * k, -4 * k, 13 * k, 2 * k, 0.32), TABUA, { tabua: 0, eixo: 0.32, bisel: 0.6 * k, contorno: 0.26, semente: 7580, projeta: { dist: 1 * k, forca: 0.34 } }))
  L.push(P(retanguloGirado(12 * k, 7 * k, 11 * k, 1.8 * k, -0.5), TABUA, { tabua: 0, eixo: -0.5, bisel: 0.6 * k, contorno: 0.26, tom: 0.9, semente: 7581, projeta: { dist: 1 * k, forca: 0.34 } }))
  L.push(P(capsula(2 * k, -13 * k, 20 * k, -9 * k, 1.5 * k), CANO, { tabua: 0, bisel: 0.9 * k, contorno: 0.26, semente: 7582, projeta: { dist: 0.9 * k, forca: 0.32 } }))
  L.push(P(elipse(-26 * k, 10 * k, 4.2 * k, 4.2 * k), BALDE, { tabua: 0, bisel: 0.9 * k, contorno: 0.28, semente: 7583, projeta: { dist: 1 * k, forca: 0.34 } }))
  L.push(P(elipse(-26 * k, 10 * k, 3.1 * k, 3.1 * k), CALICA, { tabua: 0, bisel: 0.6 * k, contorno: 0.16, tom: 1.08, recesso: { k: 1.2 * k, forca: 0.4 }, semente: 7584 }))
}
