/**
 * O CARVÃO E A MADEIRA (31/12/2026): o silo de ferro com a faixa pintada, o posto de carvão, a serraria a vapor e o trenó a vapor. Tudo vestido para o
 * frio: a neve fica no alto do que não esquenta e some de perto da caldeira.
 */
import { passoSuave, type Rgb } from '../../../ruido'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { COBRE, dentro, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import type { Cor } from '../dirigiveis/apoio'
import { ACO_ESCURO, BORRACHA, noConeAlto, porCacos, porCorrimao, porFarol, porLagarta, porVidro, sujo } from '../dieselpunk/apoio'
import { anel, barra, caixa, capsula, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { CARVAO, FULIGEM, juntos, naMedida, porCorpoDeitado, porCinta, porFornalha, porManometro, porRebites, porRegistro, porRodinha, rebitesEmRoda, type Desenho, type Estado, type VersoesDaMaquina } from '../vapor/apoio'
import { comGeada, emTabuas, monte, onda, porGelo, porNeve, porNeveNaBeira, porNeveNoPe, porPingentes, roda, salpicado } from './apoio'

const MADEIRA_CORTADA: Rgb = [0xc4, 0xa4, 0x78]
const SERRAGEM: Rgb = [0xcc, 0xb4, 0x88]

/** Pedras de carvão num monte: cada uma com a face dela, da beira para o alto. */
function porCarvao(o: Obra, [cx, cy]: Ponto, [rx, ry]: Ponto, z: number, n: number, camada: number, quantas = 34, neve = 0): void {
  o.sombra(monte(cx, cy, rx, ry, n), 9, 0.22, true)
  o.bloco(monte(cx, cy, rx, ry, n), z, z + 6, CARVAO, n, { camada, bisel: 4, contorno: 0.4, pincel: (x, y, s) => { s[3] += 0.3 * onda(x, y, 9, n) } })
  for (let i = 0; i < quantas; i += 1) {
    const d = Math.sqrt(1 - i / quantas) * 0.92
    const a = i * 2.4 + n
    const r = 5.5 + 4 * sorte(n + i)
    const [x, y] = [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d]
    const pontas = Array.from({ length: 6 }, (_nada, j): Ponto => { const b = (j / 6) * VOLTA + sorte(n + i * 7 + j); const q = r * (0.8 + 0.4 * sorte(n + i * 11 + j)); return [x + Math.cos(b) * q, y + Math.sin(b) * q] })
    o.bloco(poligono(pontas), z + 4 + (1 - d) * 16, z + 10 + (1 - d) * 18, sorte(n + i + 90) < 0.5 ? CARVAO : [0x46, 0x45, 0x4a], n + i, { camada, bisel: 2.6, contorno: 0.46, pincel: (px, py, s) => { s[3] -= 0.02 * (px - x + py - y); if (neve > 0) puxar(s, [0xd2, 0xdc, 0xe4], neve * dentro(px - x + py - y + 3, 2)) } })
  }
}

// ---------- o silo ----------

const SILO = naMedida(4.4, 4.4)
type DoSilo = Estado | 'congelada'
const RASGO: Forma = poligono([[18, 22], [120, 4], [130, 96], [40, 128], [44, 74]])

const silo = (estado: DoSilo): Desenho => (o, _a, _b, { m }) => {
  const [gelado, abriu] = [estado === 'congelada', estado === 'quebrada']
  const uso: Estado = estado === 'nova' ? 'nova' : 'gasta'
  const cai = (f: Forma): Forma => (abriu ? menos(f, RASGO) : f)
  const gela = gelado ? 0.4 : 0.05
  o.sombra(roda(114), 26)
  porNeveNoPe(o, 111, 10, gelado ? 14 : 7, gelado ? 0.22 : 0.16)
  if (abriu) porCarvao(o, [78, 58], [52, 40], 0, 40, 2, 30)
  // O costado aparece em degraus: a cinta de baixo, a faixa pintada e a cinta de cima.
  const degraus: readonly (readonly [number, Cor, number])[] = [[108, m.corpo, 0], [99, m.faixa, 1], [84, m.corpo, 2]]
  for (const [i, [r, cor, n]] of degraus.entries()) {
    o.bloco(cai(roda(r)), i * 20, 20 + i * 20, cor, 50 + n * 4, { camada: 3 + i, bisel: 2.4, contorno: 0.5, metal: i === 1 ? 0.08 : 0.2, pincel: juntos(noConeAlto(r, 0.34), sujo(uso, 50 + i), comGeada(gela, 50 + i), (x, y, s, _z, topo) => { if (topo) { const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 18, 1); s[3] -= 0.18 * dentro(Math.abs(u - 0.5) * r * 0.34 - 0.7, 0.6) } }) })
    porRebites(o, cai(rebitesEmRoda(0, 0, r - 4, 30, 1.6)), 20 + i * 20, cor, 52 + n * 4, 3 + i)
  }
  o.sombra(cai(roda(76)), 9, 0.26, true)
  // O telhado em gomos, que sobem até a tampa do meio.
  o.bloco(cai(roda(76)), 60, 74, m.corpo, 70, {
    camada: 6, bisel: 3, contorno: 0.5, metal: 0.2,
    pincel: juntos((x, y, s, _z, topo) => {
      if (!topo) return
      const u = naRepeticao((Math.atan2(y, x) / VOLTA) * 12, 1)
      s[3] += 0.2 * Math.cos((Math.floor((Math.atan2(y, x) / VOLTA) * 12) + 0.5) / 12 * VOLTA + 2.36)
      s[3] -= 0.2 * dentro(Math.abs(u - 0.5) * Math.hypot(x, y) * 0.52 - 0.7, 0.6)
    }, sujo(uso, 71), comGeada(gela, 71), salpicado(gelado ? 0.52 : 0.2, 72, 46)),
  })
  if (abriu) o.chapa(menos(menos(roda(72), roda(20)), menos(roda(200), RASGO)), 22, FULIGEM, 73, { camada: 3, contorno: 0.6 })
  o.bloco(roda(20), 70, 84, m.corpo, 76, { camada: 7, bisel: 2.4, contorno: 0.5, metal: 0.24, pincel: juntos(noConeAlto(20, 0.3), comGeada(gela, 76)) })
  o.bloco(roda(12), 84, 90, m.faixa, 78, { camada: 7, bisel: 2.4, contorno: 0.5, metal: 0.1 })
  // A escada e o corrimão que acompanham a beira do telhado.
  if (!abriu) porCorrimao(o, Array.from({ length: 8 }, (_nada, i): Ponto => [Math.cos(0.2 + i * 0.22) * 80, Math.sin(0.2 + i * 0.22) * 80]), 74, 80, 7, ACO_ESCURO)
  for (let i = 0; i < 6; i += 1) { const q = o.em(0, 0, 2.5); q.bloco(caixa(78 + i * 5.4, -7, 80 + i * 5.4, 7, 0.6), 62 - i * 10, 65 - i * 10, ACO_ESCURO, 100 + i, { camada: 7, bisel: 0.6, contorno: 0.44, metal: 0.3 }) }
  porNeve(o, monte(-28, -24, 34, 24, 110), 73, 111, { camada: 7, alto: 7 })
  porNeve(o, monte(-90, 30, 16, 9, 114), 40, 115, { camada: 6 })
  if (!gelado) return
  porNeve(o, monte(30, 28, 38, 26, 118), 73, 119, { camada: 7, alto: 8 })
  for (let i = 0; i < 6; i += 1) { const q = o.em(0, 0, 0.3 + i * 1.05); porGelo(q, monte(92, 0, 18, 11, 120 + i, 0.3), 42, 5, 124 + i, 6) }
}
export const siloComFaixa: VersoesDaMaquina = {
  novo: SILO.versao(silo('nova')), gasto: SILO.versao(silo('gasta')), congelado: SILO.versao(silo('congelada')), estourado: SILO.versao(silo('quebrada')),
}

// ---------- o posto de carvão ----------

const POSTO = naMedida(4, 3)

const posto = (tem: 'cheio' | 'vazio' | 'soterrado'): Desenho => (o, a, b, { m }) => {
  const nevou = tem === 'soterrado'
  o.sombra(caixa(-a + 6, -b + 6, a - 8, b - 8, 3), 10)
  // O piso de tábua preta de pó, com as três paredes de prancha.
  o.bloco(caixa(-a + 6, -b + 6, a - 34, b - 8, 2), 0, 4, m.madeira, 1, { camada: 1, bisel: 1.4, contorno: 0.48, pincel: juntos(emTabuas(17, 5), (x, y, s) => { puxar(s, FULIGEM, 0.4 + 0.5 * onda(x, y, 30, 5)) }) })
  if (tem !== 'vazio') porCarvao(o, [-26, 4], [66, 50], 3, 20, 2, 58, nevou ? 0.5 : 0)
  else porCarvao(o, [-58, 30], [22, 13], 3, 20, 2, 9)
  const paredes: readonly Forma[] = [caixa(-a + 4, -b + 4, a - 30, -b + 14, 2), caixa(-a + 4, b - 17, a - 60, b - 7, 2), caixa(-a + 4, -b + 4, -a + 14, b - 7, 2)]
  for (const [i, parede] of paredes.entries()) { o.sombra(parede, 18, 0.28); o.bloco(parede, 4, 26, m.madeira, 80 + i, { camada: 3, bisel: 1.6, contorno: 0.52, pincel: emTabuas(5.4, 30 + i, i !== 2), frente: 0.86 }) }
  for (const [i, [x, y]] of ([[-a + 9, -b + 9], [-26, -b + 9], [a - 34, -b + 9], [-a + 9, b - 12], [a - 64, b - 12]] as const).entries()) o.bloco(caixa(x - 7, y - 7, x + 7, y + 7, 1.6), 4, 32, m.metal, 90 + i, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.26 })
  // A calha de ferro por onde ele desce, com a roda que abre a boca.
  o.sombra(barra(a - 66, -26, a - 12, -12, 34), 12, 0.24, true)
  o.bloco(poligono([[a - 72, -50], [a - 22, -34], [a - 6, -22], [a - 10, 6], [a - 26, 8], [a - 74, -12]]), 10, 26, m.metal, 100, { camada: 5, bisel: 2.2, contorno: 0.5, metal: 0.26, pincel: juntos(sujo('gasta', 100), comGeada(nevou ? 0.4 : 0.06, 100)) })
  o.chapa(poligono([[a - 64, -42], [a - 24, -28], [a - 14, -18], [a - 17, -2], [a - 28, 0], [a - 66, -20]]), 26.4, tem === 'vazio' ? FULIGEM : CARVAO, 101, { camada: 5, contorno: 0.5, pincel: (x, y, s) => { s[3] += 0.34 * onda(x, y, 8, 40) } })
  porRegistro(o, a - 44, 24, 13, 20, 104, { camada: 5 })
  // O balde e a pá esquecidos do lado de fora.
  o.sombra(roda(11, a - 22, b - 26), 10)
  o.bloco(roda(11, a - 22, b - 26), 0, 15, m.metal, 110, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.3 })
  o.chapa(roda(8, a - 22, b - 26), 15.4, tem === 'vazio' ? FULIGEM : CARVAO, 111, { camada: 3, contorno: 0.5 })
  o.bloco(capsula(a - 72, b - 12, a - 40, b - 34, 1.8), 1, 4, m.madeira, 112, { camada: 3, bisel: 1, contorno: 0.48 })
  o.bloco(poligono([[a - 42, b - 40], [a - 28, b - 46], [a - 26, b - 36], [a - 38, b - 28]]), 1, 4, ACO_ESCURO, 113, { camada: 3, bisel: 1, contorno: 0.48, metal: 0.36 })
  porNeveNaBeira(o, [-a + 8, -b + 9], [a - 34, -b + 9], nevou ? 11 : 6, 26, 130, { camada: 5, falta: nevou ? 0.05 : 0.4 })
  if (!nevou) return
  porNeveNaBeira(o, [-a + 9, -b + 14], [-a + 9, b - 10], 10, 26, 140, { camada: 5, falta: 0.1 })
  porNeve(o, monte(-34, -14, 60, 32, 150), 30, 151, { camada: 5, alto: 9 })
  porNeve(o, monte(a - 44, b - 14, 40, 14, 154), 0, 155, { camada: 4, alto: 9 })
}
export const postoDeCarvao: VersoesDaMaquina = { cheio: POSTO.versao(posto('cheio')), vazio: POSTO.versao(posto('vazio')), soterrado: POSTO.versao(posto('soterrado')) }

// ---------- a serraria ----------

const SERRARIA = naMedida(5, 3)
type DaSerra = Estado | 'congelada'
const [SERRA_X, SERRA_R] = [18, 30]

/** O tronco no carrinho: a casca, os anéis do topo e as duas garras. */
const tronco = (gela: number): Desenho => (o, _a, _b, { m }) => {
  o.sombra(caixa(-62, 10, 74, 42, 6), 14, 0.26, true)
  o.bloco(caixa(-58, 14, 70, 38, 2), 12, 16, ACO_ESCURO, 200, { camada: 3, bisel: 1.2, contorno: 0.48, metal: 0.24 })
  porCorpoDeitado(o, [-60, 26], [72, 26], 14, [16, 42], m.madeira, 202, { camada: 4, mais: (x, y, s) => { s[3] += 0.3 * onda(x * 0.24, y, 7, 33); puxar(s, [0xd2, 0xea, 0xf4], gela * passoSuave(-0.1, 0.4, onda(x, y, 20, 34))) } })
  o.bloco(caixa(70, 13, 76, 39, 5), 16, 41, MADEIRA_CORTADA, 206, { camada: 4, bisel: 1, contorno: 0.5, pincel: (_x, y, s) => { s[3] -= 0.12 * dentro(naRepeticao(Math.abs(y - 26), 4.4) - 0.8, 0.6) } })
  for (const x of [-38, 44]) o.bloco(caixa(x - 4, 9, x + 4, 43, 1.6), 38, 46, m.metal, 208 + x, { camada: 5, bisel: 1.4, contorno: 0.5, metal: 0.3 })
}
const lamina: Desenho = (o, _a, _b, { m }) => {
  o.bloco(formaDaSerra, 34, 36, m.metal, 220, { camada: 6, bisel: 0.8, contorno: 0.5, metal: 0.5, pincel: (x, y, s) => { const d = Math.hypot(x - SERRA_X, y + 12); s[3] += 0.12 * dentro(Math.abs(d - SERRA_R * 0.62) - 1, 0.8) - 0.1 * dentro(Math.abs(d - SERRA_R * 0.4) - 1, 0.8) } })
  for (let i = 0; i < 4; i += 1) o.chapa(elipse(SERRA_X + Math.cos(i * 1.57 + 0.5) * 15, -12 + Math.sin(i * 1.57 + 0.5) * 15, 3, 3), 36.4, FULIGEM, 222 + i, { camada: 6, contorno: 0.4 })
  o.bloco(elipse(SERRA_X, -12, 7, 7), 36, 41, ACO_ESCURO, 226, { camada: 6, bisel: 1.8, contorno: 0.5, metal: 0.36 })
}
/** A serra deitada, com os dentes inclinados para o lado em que ela corta. */
const formaDaSerra: Forma = poligono(Array.from({ length: 44 }, (_nada, i): Ponto => { const a = ((i + (i % 2 === 0 ? 0 : 0.7)) / 44) * VOLTA; const r = i % 2 === 0 ? SERRA_R : SERRA_R - 5; return [SERRA_X + Math.cos(a) * r, -12 + Math.sin(a) * r] }))
const volante: Desenho = (o, _a, _b, { m }) => porRodinha(o, -92, -36, 26, 2, 34, m.metal, 240, { camada: 6, raios: 6 })

const serraria = (estado: DaSerra): Desenho => (o, a, b, { m, apagada }) => {
  const gelada = estado === 'congelada'
  const uso: Estado = estado === 'nova' ? 'nova' : 'gasta'
  const gela = gelada ? 0.4 : 0.05
  o.sombra(caixa(-a + 5, -b + 5, a - 5, b - 5, 3), 9)
  o.bloco(caixa(-a + 5, -b + 5, a - 5, b - 5, 3), 0, 7, m.madeira, 1, { camada: 1, bisel: 2, contorno: 0.5, pincel: juntos(emTabuas(16, 3), (x, y, s) => { puxar(s, SERRAGEM, 0.6 * passoSuave(70, 12, Math.hypot(x - SERRA_X - 14, (y - 12) * 1.3) + 18 * onda(x, y, 14, 3))) }, comGeada(gela, 1), salpicado(gelada ? 0.4 : 0, 2)) })
  // Os trilhos do carrinho e a mesa da serra.
  for (const y of [15, 37]) o.bloco(caixa(-a + 14, y - 1.8, a - 14, y + 1.8, 0.6), 7, 11, ACO_ESCURO, 4 + y, { camada: 2, bisel: 0.8, contorno: 0.46, metal: 0.34 })
  o.sombra(caixa(-22, -48, 58, 6, 3), 18, 0.26, true)
  o.bloco(caixa(-22, -48, 58, 6, 3), 7, 32, m.metal, 12, { camada: 2, bisel: 2, contorno: 0.5, metal: 0.24, pincel: juntos(sujo(uso, 12), comGeada(gela, 12)) })
  o.chapa(capsula(SERRA_X - 34, -12, SERRA_X + 34, -12, 3), 32.4, FULIGEM, 14, { camada: 2, contorno: 0.4 })
  // A caldeira deitada, a fornalha e a chaminé, à esquerda; a correia leva a força até a serra.
  porCorpoDeitado(o, [-122, -52], [-54, -52], 20, [7, 46], m.metal, 20, { camada: 3, bojo: 0.4, mais: juntos(sujo(uso, 20), comGeada(gela, 20)) })
  for (const u of [0.22, 0.74]) porCinta(o, [-122, -52], [-54, -52], u, 21, 47, COBRE, 26 + u * 10, 5, 4)
  porFornalha(o, -122, -52, [8, 10], 47, m.metal, 30, { acesa: !gelada && estado !== 'quebrada' && apagada !== true, camada: 5 })
  o.sombra(roda(10, -84, -58), 16, 0.26, true)
  o.bloco(menos(roda(10, -84, -58), roda(6, -84, -58)), 46, 66, ACO_ESCURO, 40, { camada: 6, bisel: 1.8, contorno: 0.52, metal: 0.26 })
  o.chapa(roda(6.4, -84, -58), 50, FULIGEM, 41, { camada: 6, contorno: 0.5 })
  porManometro(o, -62, -36, 6.4, 40, 44, 0.8, 5)
  o.bloco(barra(-92, -44, SERRA_X, -20, 5), 30, 32, BORRACHA, 46, { camada: 5, bisel: 0.8, contorno: 0.46 })
  o.bloco(barra(-92, -28, SERRA_X, -4, 5), 30, 32, BORRACHA, 47, { camada: 5, bisel: 0.8, contorno: 0.46 })
  // As pranchas prontas, empilhadas tortas à direita.
  for (const [i, [x, y, ang]] of ([[104, -40, 0.02], [106, -30, -0.05], [102, -20, 0.04], [105, -34, 0.09], [103, -26, -0.02]] as const).entries()) { const q = o.em(x, y, ang); q.sombra(caixa(-30, -6, 30, 6, 1), 6, 0.2, true); q.bloco(caixa(-30, -5.4, 30, 5.4, 1), 7 + i * 4, 12 + i * 4, MADEIRA_CORTADA, 60 + i, { camada: 3, bisel: 1.2, contorno: 0.5, tabua: 40, pincel: comGeada(gela, 60 + i) }) }
  if (estado === 'quebrada') porCacos(o, [[-10, 54], [34, 58], [70, 50]], m.metal, 90, 4, 9)
  if (!gelada) { porNeveNaBeira(o, [-a + 12, b - 8], [-20, b - 8], 7, 5, 120, { camada: 2, falta: 0.4 }); return }
  porNeve(o, monte(104, -31, 34, 17, 130), 30, 131, { camada: 5, alto: 7 })
  porNeve(o, monte(-104, -58, 17, 13, 134), 45, 135, { camada: 6, alto: 6 })
  porNeveNaBeira(o, [-a + 10, b - 11], [a - 10, b - 11], 13, 6, 140, { camada: 2, falta: 0.1, alto: 7 })
  porNeve(o, monte(38, -38, 24, 12, 144), 32, 145, { camada: 4 })
  porPingentes(o, [-20, 56], 6, 30, 150, { longo: 14, passo: 9, camada: 3 })
}
const andaNaSerra = (estado: DaSerra, s: number) => SERRARIA.versao(serraria(estado), {
  pecas: [{ desenhar: tronco(0), animacao: SERRARIA.anda(-26, 0, s * 6, 0.12) }, { desenhar: volante, animacao: SERRARIA.gira(-92, -36, s * 1.6) }, { desenhar: lamina, animacao: SERRARIA.gira(SERRA_X, -12, s) }],
  vapor: { x: -84, y: -58 },
})
const paradaNaSerra: Desenho = (o, a, b, c) => { serraria('congelada')(o, a, b, c); tronco(0.6)(o, a, b, c); volante(o, a, b, c); lamina(o, a, b, c); porNeve(o, monte(10, 24, 40, 9, 160), 42, 161, { camada: 6, alto: 6 }) }
export const serrariaAVapor: VersoesDaMaquina = { serrando: andaNaSerra('nova', 1.5), gasta: andaNaSerra('gasta', 2.6), congelada: SERRARIA.versao(paradaNaSerra) }

// ---------- o trenó a vapor ----------

const TRENO = naMedida(4, 2)

const treno = (estado: DaSerra): Desenho => (o, a, _b, { m, apagada }) => {
  const gelado = estado === 'congelada'
  const uso: Estado = estado === 'nova' ? 'nova' : 'gasta'
  const gela = gelado ? 0.42 : 0.05
  const aceso = !gelado && apagada !== true
  o.sombra(caixa(-a + 6, -40, a - 12, 42, 8), 13)
  // Os esquis da frente, curvos na ponta, e as duas lagartas de trás.
  for (const lado of [-1, 1]) {
    o.bloco(poligono([[22, lado * 42 - 6], [88, lado * 42 - 6], [104, lado * 42 - 3], [109, lado * 42 + 1], [103, lado * 42 + 5], [88, lado * 42 + 6], [22, lado * 42 + 6]]), 0, 5, ACO_ESCURO, 2 + lado, { camada: 1, bisel: 2, contorno: 0.5, metal: 0.34, pincel: comGeada(gela, 2) })
    o.bloco(barra(52, lado * 20, 52, lado * 44, 6), 5, 14, m.metal, 6 + lado, { camada: 2, bisel: 1.2, contorno: 0.48, metal: 0.3 })
    porLagarta(o, [-100, 4], lado * 39, 11, 0, 10 + lado, 1, uso)
  }
  o.bloco(poligono([[-98, -28], [70, -28], [88, -16], [88, 16], [70, 28], [-98, 28]]), 8, 18, m.pintura, 20, { camada: 3, bisel: 2.4, contorno: 0.5, pincel: juntos(sujo(uso, 20), comGeada(gela, 20)) })
  // A caldeira na frente, com as cintas, a chaminé e o farol.
  o.sombra(caixa(6, -20, 82, 20, 9), 14, 0.26, true)
  porCorpoDeitado(o, [14, 0], [70, 0], 19, [18, 46], m.metal, 30, { camada: 4, bojo: 0.5, mais: juntos(sujo(uso, 30), comGeada(gela, 30)) })
  for (const u of [0.1, 0.42]) porCinta(o, [14, 0], [70, 0], u, 20, 47, COBRE, 34 + u * 10, 4, 5)
  o.sombra(roda(11, 58, 0), 15, 0.28, true)
  o.bloco(menos(roda(11, 58, 0), roda(6.6, 58, 0)), 44, 68, ACO_ESCURO, 44, { camada: 6, bisel: 2, contorno: 0.52, metal: 0.28 })
  o.chapa(roda(7, 58, 0), 50, FULIGEM, 45, { camada: 6, contorno: 0.5 })
  porFarol(o, 87, 0, 7.4, 22, 46, 5, aceso)
  // A cabine aberta: o para-brisa, dois bancos de couro e o porta-malas com lenha.
  o.sombra(caixa(-44, -26, 6, 26, 4), 10, 0.22, true)
  o.chapa(caixa(-42, -23, 4, 23, 3), 18.4, FULIGEM, 50, { camada: 4, contorno: 0.5, pincel: (_x, _y, s) => { s[3] += 0.12 } })
  for (const [i, y] of [-11.5, 11.5].entries()) { o.bloco(caixa(-34, y - 9.4, -14, y + 9.4, 4), 18, 27, [0x82, 0x52, 0x3e], 52 + i * 2, { camada: 5, bisel: 3, contorno: 0.48 }); o.bloco(caixa(-41, y - 9.8, -33, y + 9.8, 3), 18, 38, [0x82, 0x52, 0x3e], 53 + i * 2, { camada: 5, bisel: 2.6, contorno: 0.5 }) }
  porVidro(o, [2, -24, 7, 24], 40, 58, 6, false)
  o.bloco(anel(-7, 11.5, 6.4, 6.4, 4.4, 4.4), 32, 34, ACO_ESCURO, 60, { camada: 6, bisel: 0.8, contorno: 0.46, metal: 0.3 })
  o.bloco(caixa(-98, -26, -48, 26, 3), 18, 30, m.pintura, 62, { camada: 4, bisel: 2, contorno: 0.5, pincel: juntos(sujo(uso, 62), comGeada(gela, 62)) })
  for (const [i, y] of [-15, -5, 6, 16].entries()) porCorpoDeitado(o, [-90 + sorte(i) * 5, y], [-56 + sorte(i + 5) * 4, y], 5.2, [30, 40], [0x8a, 0x68, 0x4c], 66 + i, { camada: 5 })
  o.bloco(barra(-74, -24, -74, 24, 3), 40, 42, [0xa8, 0x90, 0x64], 72, { camada: 6, bisel: 0.8, contorno: 0.44 })
  if (!gelado) { porNeve(o, monte(-88, -20, 13, 7, 80), 30, 81, { camada: 6, alto: 4 }); return }
  porNeve(o, monte(-72, 0, 28, 22, 84), 40, 85, { camada: 7, alto: 7 })
  porNeve(o, monte(28, -5, 19, 12, 88), 46, 89, { camada: 6, alto: 6 })
  porNeve(o, monte(-22, 2, 18, 19, 92), 27, 93, { camada: 7, alto: 6 })
  porPingentes(o, [-96, 66], 29, 16, 96, { longo: 14, passo: 10, camada: 3 })
}
export const trenoAVapor: VersoesDaMaquina = {
  novo: TRENO.versao(treno('nova'), { vapor: { x: 58, y: 0 } }), gasto: TRENO.versao(treno('gasta'), { vapor: { x: 58, y: 0 } }), congelado: TRENO.versao(treno('congelada')),
}
