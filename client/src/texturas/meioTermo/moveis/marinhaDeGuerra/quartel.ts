/**
 * O QUARTEL (31/12/2026): a estátua do almirante, a pista de obstáculos, a arquibancada da formatura, o armário de armas, a mesa do rancho e o
 * painel de comando. Px de 56 por casa. A estátua é de ninguém: rosto liso, chapéu de bicos e capa.
 */
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, LATAO, porBotao, porChaves, porMostrador, porVisor, puxar, TELA_AMBAR } from '../apoioDaTransmissao'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, cadeia, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Ponto } from '../formas'
import { FULIGEM, juntos, naCupula, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comTempo, CONCRETO, faixaNoLado, FERRO, porEntulho, porMato, porMedalhao, VERMELHO } from '../basePorFora/apoio'

type Rgb = readonly [number, number, number]
const BRANCO: Rgb = [0xff, 0xff, 0xf6]
const TABUA: Rgb = [0xa8, 0x82, 0x58]
const TORA: Rgb = [0x8c, 0x6a, 0x48]
const BRONZE: Rgb = [0x8e, 0x7a, 0x54]
const PEDRA: Rgb = [0xb6, 0xb2, 0xa6]
const LOUCA: Rgb = [0xe6, 0xe2, 0xd6]

const emRipas = (largura: number, ao: 'x' | 'y' = 'x'): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const v = ao === 'x' ? y : x
  s[3] -= 0.22 * dentro(largura / 2 - Math.abs(naRepeticao(v, largura) - largura / 2) - 0.5, 1)
}

// ---------- a estátua do almirante ----------

function estatua(feitio: 'pedra' | 'bronze' | 'derrubada'): VersaoDaMaquina {
  const cor = feitio === 'bronze' ? BRONZE : PEDRA
  const metal = feitio === 'bronze' ? 0.3 : 0
  const sujo = feitio === 'derrubada' ? 0.9 : 0.3
  return naMedida(3, 3).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    for (const [i, r] of [80, 64].entries()) {
      o.sombra(caixa(-r, -r, r, r, 5), 5 + i * 5)
      o.bloco(caixa(-r, -r, r, r, 5), i * 6, 6 + i * 6, corpo, 1 + i, { camada: 1, bisel: 2.6, contorno: 0.56, pincel: comTempo(0.3 + sujo * 0.3, 1 + i) })
    }
    o.bloco(caixa(-46, -46, 46, 46, 4), 12, 38, corpo, 4, { camada: 2, bisel: 3.4, contorno: 0.6, frente: 0.95, pincel: juntos(faixaNoLado(28, 35, faixa), comTempo(0.15 + sujo * 0.4, 4)) })
    o.bloco(menos(caixa(-41, -41, 41, 41, 3), caixa(-37, -37, 37, 37, 2)), 38, 39.4, faixa, 6, { camada: 2, bisel: 0.8, contorno: 0.42 })
    const almirante = (q: Obra, z: number, n: number): void => {
      // A capa aberta atrás, os ombros, o chapéu de dois bicos e a espada na mão direita.
      const capa = poligono([[-26, -10], [-32, 18], [-26, 36], [0, 41], [26, 36], [32, 18], [26, -10]])
      porSombraEmCima(q.em(5, 7), capa, z, n, 3, 0.34)
      q.bloco(capa, z, z + 18, cor, n + 1, { camada: 3, bisel: 5, contorno: 0.6, metal, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += 0.16 * Math.sin(x / 4.6) * dentro(6 - y, 16) } })
      q.bloco(uniao(elipse(0, -4, 26, 14), uniao(elipse(-22, 0, 10, 12), elipse(22, 0, 10, 12))), z + 12, z + 32, cor, n + 3, { camada: 3, bisel: 5, contorno: 0.6, metal })
      for (const [i, x] of [-22, 22].entries()) q.bloco(elipse(x, -1, 7.6, 7.6), z + 32, z + 36, mais(cor, BRANCO, 0.2), n + 5 + i, { camada: 4, bisel: 2.4, contorno: 0.54, metal, pincel: (px, py, s) => { s[3] -= 0.2 * dentro(Math.abs(naRepeticao(Math.atan2(py + 1, px - x), 0.52) - 0.26) * 7 - 0.4, 0.8) } })
      q.bloco(capsula(23, 6, 34, -14, 5.4), z + 14, z + 26, cor, n + 8, { camada: 3, bisel: 3.4, contorno: 0.56, metal })
      q.bloco(uniao(capsula(34, -14, 40, -46, 2.4), barra(29, -20, 42, -17, 4)), z + 22, z + 27, mais(cor, BRANCO, 0.14), n + 10, { camada: 4, bisel: 1.4, contorno: 0.56, metal: 0.3 })
      q.bloco(elipse(0, -5, 12, 12), z + 34, z + 46, cor, n + 12, { camada: 5, bisel: 4, contorno: 0.58, metal, pincel: naCupula(0, -5, 12, 12, undefined, 0.4, 20) })
      q.bloco(poligono([[-30, -2], [-18, -15], [0, -19], [18, -15], [30, -2], [16, 0], [0, -4], [-16, 0]]), z + 44, z + 52, cor, n + 14, { camada: 6, bisel: 3.6, contorno: 0.6, metal })
      q.chapa(elipse(0, -11, 3.6, 3.6), z + 52.4, feitio === 'bronze' ? LATAO : mais(cor, FULIGEM, 0.3), n + 16, { camada: 6, contorno: 0.4 })
    }
    if (feitio !== 'derrubada') {
      almirante(o, 38, 10)
      o.bloco(caixa(-19, 48, 19, 58, 2), 12, 24, LATAO, 40, { camada: 2, bisel: 1.6, contorno: 0.54, metal: 0.36 })
      return
    }
    // Só as botas ficaram no pedestal; o resto caiu de costas.
    for (const [i, x] of [-11, 11].entries()) o.bloco(elipse(x, 4, 8, 12), 38, 50, cor, 10 + i, { camada: 3, bisel: 3, contorno: 0.58, pincel: comTempo(0.7, 10 + i) })
    almirante(o.em(48, 44, 2.2), 6, 14)
    porEntulho(o, [[-12, -20], [18, -16], [6, 30], [70, 6], [20, 74]], cor, 38, 50, 3)
    porMato(o, [[-70, 60], [-74, -50], [60, -72]], 6, 56, 1)
  })
}
export const estatuaDoAlmirante: VersoesDaMaquina = { dePedra: estatua('pedra'), deBronze: estatua('bronze'), derrubada: estatua('derrubada') }

// ---------- a pista de obstáculos ----------

function obstaculos(feitio: 'percurso' | 'cordas' | 'gasto'): VersaoDaMaquina {
  const gasto = feitio === 'gasto' ? 1 : 0
  return naMedida(7, 3).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    // A areia pisada em volta de tudo.
    o.chapa(caixa(-a + 8, -b + 10, a - 8, b - 10, 30), 0.3, [0xc6, 0xae, 0x80], 1, { camada: 1, alfa: 0.82, contorno: 0.16, bisel: 0, suave: 7, pincel: comTempo(0.3, 1) })
    // 1: o muro de tábuas de subir, com as cordas.
    const muro = o.em(-a + 48, 0)
    muro.sombra(caixa(-8, -62, 8, 62, 2), 44)
    muro.bloco(caixa(-9, -64, 9, 64, 2), 0, 46, TABUA, 4, { camada: 2, bisel: 2.4, contorno: 0.6, frente: 0.94, pincel: juntos(emRipas(14), comTempo(gasto * 0.8, 4)) })
    for (const [i, y] of [-58, 0, 58].entries()) muro.bloco(caixa(-15, y - 6, 15, y + 6, 2), 0, 49, TORA, 6 + i, { camada: 2, bisel: 2.4, contorno: 0.58 })
    for (const [i, y] of [-30, 30].entries()) muro.bloco(cadeia([[8, y], [20, y + 3], [32, y - 2]], 2.4), 2, 6, [0xc8, 0xb0, 0x7c], 10 + i, { camada: 3, bisel: 1.4, contorno: 0.54 })
    // 2: os pneus aos pares.
    for (let i = 0; i < 4; i += 1) for (const [j, y] of [-17, 17].entries()) {
      if (gasto > 0 && i === 2 && j === 0) continue
      const x = -58 + i * 31 + (j === 0 ? 0 : 9)
      o.sombra(elipse(x, y, 15, 15), 5)
      o.bloco(anel(x, y, 15.4, 15.4, 7, 7), 0, 7, [0x4e, 0x4c, 0x50], 20 + i * 2 + j, { camada: 2, bisel: 3.4, contorno: 0.54, pincel: (px, py, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(naRepeticao(Math.atan2(py - y, px - x), 0.4) - 0.2) * 12 - 0.6, 1) } })
    }
    // 3: a trave de equilíbrio em cima de dois cavaletes, ou a rede de cordas.
    const x0 = 78
    if (feitio === 'cordas') {
      const rede = caixa(x0, -56, a - 26, 56, 2)
      o.sombra(rede, 26, 0.2, true)
      for (let i = 0; i < 6; i += 1) o.bloco(capsula(x0 + 4 + i * 16, -54, x0 + 4 + i * 16, 54, 1.9), 26, 29, [0xc8, 0xb0, 0x7c], 40 + i, { camada: 3, bisel: 1.2, contorno: 0.5 })
      for (let i = 0; i < 7; i += 1) o.bloco(capsula(x0, -50 + i * 16.6, x0 + 88, -50 + i * 16.6, 1.9), 28, 31, [0xd2, 0xba, 0x86], 48 + i, { camada: 3, bisel: 1.2, contorno: 0.5 })
      for (const [i, [x, y]] of ([[x0, -56], [x0 + 88, -56], [x0, 56], [x0 + 88, 56]] as const).entries()) { o.sombra(elipse(x, y, 7, 7), 32); o.bloco(elipse(x, y, 7.4, 7.4), 0, 36, TORA, 58 + i, { camada: 3, bisel: 2.6, contorno: 0.58 }) }
    } else {
      for (const [i, y] of [-42, 0, 42].entries()) {
        const torta = gasto > 0 && i === 1 ? 0.2 : 0
        const q = o.em(x0 + 44, y, torta)
        q.sombra(caixa(-48, -6, 48, 6, 4), 14 + i * 5)
        q.bloco(caixa(-50, -6.4, 50, 6.4, 5), 12 + i * 4, 20 + i * 5, TORA, 60 + i, { camada: 2, bisel: 4, contorno: 0.58, pincel: juntos(emRipas(4), comTempo(gasto * 0.7, 60 + i)) })
        for (const [j, x] of [-34, 34].entries()) q.bloco(caixa(x - 5, -14, x + 5, 14, 2), 0, 15 + i * 4, TABUA, 66 + i * 2 + j, { camada: 2, bisel: 2, contorno: 0.56 })
      }
    }
    // As bandeirinhas da largada e da chegada.
    for (const [i, x] of [-a + 14, a - 14].entries()) for (const [j, y] of [-b + 14, b - 14].entries()) {
      o.sombra(elipse(x, y, 4, 4), 20)
      o.bloco(elipse(x, y, 4, 4), 0, 24, corpo, 80 + i * 2 + j, { camada: 3, bisel: 1.6, contorno: 0.54 })
      if (gasto === 0 || j === 0) o.bloco(poligono(i === 0 ? [[x, y - 5], [x + 21, y], [x, y + 5]] : [[x, y - 5], [x - 21, y], [x, y + 5]]), 21, 23, faixa, 86 + i * 2 + j, { camada: 3, bisel: 1.2, contorno: 0.54 })
    }
    if (gasto > 0) porMato(o, [[-70, 60], [20, -58], [130, 64], [-150, -54]], 0.5, 96, 1)
  })
}
export const obstaculosDeTreino: VersoesDaMaquina = { percurso: obstaculos('percurso'), comRede: obstaculos('cordas'), gasto: obstaculos('gasto') }

// ---------- a arquibancada da formatura ----------

function formatura(feitio: 'toldo' | 'aberta' | 'gasta'): VersaoDaMaquina {
  const gasto = feitio === 'gasta' ? 1 : 0
  return naMedida(6, 2.6).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    const DEGRAUS = 3
    o.sombra(caixa(-a + 6, -b + 6, a - 6, b - 30, 2), 26)
    for (let i = 0; i < DEGRAUS; i += 1) {
      const y1 = b - 30 - i * 30
      o.bloco(caixa(-a + 6, -b + 6, a - 6, y1, 2), i * 10, 10 + i * 10, TABUA, 1 + i, { camada: 1, bisel: 2, contorno: 0.58, frente: 0.92, pincel: juntos(emRipas(10), comTempo(gasto * 0.8, 1 + i)) })
      o.bloco(caixa(-a + 12, y1 - 13, a - 12, y1 - 3, 2), 10 + i * 10, 15 + i * 10, faixa, 6 + i, { camada: 2, bisel: 2, contorno: 0.56, pincel: comTempo(gasto * 0.8, 6 + i) })
    }
    // O tapete e a tribuna de quem fala, na frente.
    o.chapa(caixa(-22, b - 34, 22, b - 2, 2), 1, faixa, 12, { camada: 1, contorno: 0.44, pincel: (x, _y, s) => { puxar(s, rgbDe(corpo), dentro(Math.abs(Math.abs(x) - 17) - 1.4, 1) * 0.9) } })
    o.sombra(caixa(-17, b - 26, 17, b - 8, 3), 18)
    o.bloco(caixa(-18, b - 27, 18, b - 8, 3), 0, 20, corpo, 14, { camada: 2, bisel: 2.8, contorno: 0.6, pincel: comTempo(gasto * 0.7, 14) })
    porMedalhao(o, 0, b - 17.5, 6.4, 20, corpo, faixa, 'emblema', 16, 3)
    if (feitio === 'aberta') {
      for (const [i, x] of [-a + 10, a - 10].entries()) { o.bloco(elipse(x, -b + 10, 5, 5), 20, 58, corpo, 20 + i * 2, { camada: 3, bisel: 2, contorno: 0.56 }); o.bloco(poligono(i === 0 ? [[x, -b + 4], [x + 34, -b + 10], [x, -b + 22]] : [[x, -b + 4], [x - 34, -b + 10], [x, -b + 22]]), 52, 55, faixa, 21 + i * 2, { camada: 3, bisel: 1.6, contorno: 0.56 }) }
      return
    }
    // O toldo listrado por cima dos dois degraus de trás.
    const toldo = caixa(-a + 2, -b + 2, a - 2, 0, 3)
    porSombraEmCima(o.em(4, 9), toldo, 20, 26, 3, 0.32)
    const rasgado = menos(menos(toldo, elipse(-70, -4, 34, 22)), poligono([[60, 4], [78, -34], [92, 4]]))
    o.bloco(gasto > 0 ? rasgado : toldo, 50, 56, corpo, 28, {
      camada: 4, bisel: 4, contorno: 0.6,
      pincel: juntos((x, _y, s) => { puxar(s, rgbDe(faixa), dentro(Math.abs(naRepeticao(x + 12, 48) - 24) - 12, 1.2) * 0.94) }, (x, _y, s, _z, topo) => { if (topo) s[3] += 0.09 * Math.sin((x * Math.PI) / 24) }, comTempo(gasto * 0.8, 28)),
    })
    for (const [i, x] of [-a + 6, a - 6].entries()) for (const [j, y] of [-b + 6, -4].entries()) o.bloco(elipse(x, y, 4.6, 4.6), 0, 60, LATAO, 34 + i * 2 + j, { camada: 4, bisel: 2, contorno: 0.54, metal: 0.36 })
    if (gasto > 0) porMato(o, [[-a + 20, b - 20], [a - 34, b - 16], [60, b - 22]], 0.4, 44, 1)
  })
}
export const arquibancadaDeFormatura: VersoesDaMaquina = { comToldo: formatura('toldo'), aberta: formatura('aberta'), gasta: formatura('gasta') }

// ---------- o armário de armas ----------

function porMosquete(o: Obra, x: number, z: number, n: number, ang = 0): void {
  const q = o.em(x, 0, ang)
  q.bloco(poligono([[-4.4, 15], [4.4, 15], [3, 3], [2.2, -4], [-2.2, -4], [-3, 3]]), z, z + 4, TORA, n, { camada: 4, bisel: 1.8, contorno: 0.56 })
  q.bloco(capsula(0, 2, 0, -18, 1.7), z + 1, z + 5, [0x5c, 0x62, 0x6a], n + 1, { camada: 4, bisel: 1.2, contorno: 0.54, metal: 0.36 })
  q.bloco(caixa(-3, 0, 3, 5, 1), z + 3, z + 6, LATAO, n + 2, { camada: 4, bisel: 0.9, contorno: 0.48, metal: 0.36 })
}

function armario(feitio: 'cheio' | 'vazio' | 'arrombado'): VersaoDaMaquina {
  const quebrado = feitio === 'arrombado'
  return naMedida(2.4, 0.9).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1, 2), 32)
    o.bloco(caixa(-a + 1, -b + 1, a - 1, b - 1, 2), 0, 26, mais(faixa, CONCRETO, 0.14), 1, { camada: 1, bisel: 2.6, contorno: 0.6, frente: 0.92, pincel: comTempo(quebrado ? 0.5 : 0.1, 1) })
    // O fundo de feltro, com os encaixes, e a moldura.
    o.chapa(caixa(-a + 6, -b + 5, a - 6, b - 5, 1), 26.3, mais(faixa, FULIGEM, 0.5), 3, { camada: 2, contorno: 0.5, pincel: (x, _y, s) => { s[3] -= 0.16 * dentro(1.4 - (6 - Math.abs(naRepeticao(x + 100, 12) - 6)), 1) } })
    const quantos = 8
    for (let i = 0; i < quantos; i += 1) {
      if (feitio === 'vazio' || (quebrado && i !== 1 && i !== 5)) continue
      porMosquete(o, -a + 15 + (i * (2 * a - 30)) / (quantos - 1), 26, 10 + i * 4, quebrado ? 0.34 : 0)
    }
    o.bloco(menos(caixa(-a + 1, -b + 1, a - 1, b - 1, 2), caixa(-a + 6, -b + 5, a - 6, b - 5, 1)), 26, 33, corpo, 50, { camada: 5, bisel: 2, contorno: 0.58, pincel: comTempo(quebrado ? 0.6 : 0, 50) })
    porRebites(o, rebitesNaReta([-a + 5, b - 3], [a - 5, b - 3], 9, 1.4), 33, LATAO, 52, 5)
    if (quebrado) {
      o.em(24, b + 1, 0.3).bloco(caixa(-26, -4, 26, 4, 1), 0, 5, corpo, 60, { camada: 6, bisel: 1.6, contorno: 0.58, pincel: comTempo(0.6, 60) })
      porRachadura(o, [[-40, -14], [-28, -6], [-34, 4], [-22, 14]], 27, 62, { camada: 5 })
    } else o.bloco(uniao(caixa(-4, b - 7, 4, b, 1.4), anel(0, b - 8, 3.4, 3.4, 2, 2)), 33, 37, LATAO, 60, { camada: 6, bisel: 1.2, contorno: 0.52, metal: 0.36 })
  })
}
export const armarioDeArmas: VersoesDaMaquina = { cheio: armario('cheio'), vazio: armario('vazio'), arrombado: armario('arrombado') }

// ---------- a mesa do rancho ----------

/** As bandejas da mesa, de cada lado, em frente a quem senta no banco. */
const LUGARES_DO_RANCHO: readonly number[] = [-78, -26, 26, 78]

function rancho(feitio: 'servida' | 'limpa' | 'revirada'): VersaoDaMaquina {
  const revirada = feitio === 'revirada'
  return naMedida(4, 1.8).versao((o, a, b, { m }) => {
    const { corpo, faixa } = m
    for (const [i, lado] of [-1, 1].entries()) {
      const q = o.em(0, lado * (b - 11), revirada && i === 1 ? 0.12 : 0)
      q.sombra(caixa(-a + 10, -8, a - 10, 8, 3), 14)
      for (const x of [-a + 30, 0, a - 30]) q.bloco(caixa(x - 3, -7, x + 3, 7, 1), 0, 12, FERRO, 1 + i, { camada: 1, bisel: 1, contorno: 0.5 })
      q.bloco(caixa(-a + 10, -9, a - 10, 9, 3), 12, 17, TABUA, 3 + i, { camada: 2, bisel: 2.4, contorno: 0.58, pincel: juntos(emRipas(9), comTempo(0.2, 3 + i)) })
    }
    o.sombra(caixa(-a + 4, -26, a - 4, 26, 3), 24)
    o.bloco(caixa(-a + 4, -27, a - 4, 27, 3), 20, 27, TABUA, 8, { camada: 3, bisel: 2.6, contorno: 0.6, frente: 0.9, pincel: juntos(emRipas(13.5), comTempo(0.15, 8)) })
    o.chapa(caixa(-a + 4, -4.6, a - 4, 4.6), 27.3, faixa, 10, { camada: 3, contorno: 0.36, pincel: comTempo(0.3, 10) })
    if (feitio === 'limpa') { o.bloco(elipse(0, 0, 8, 8), 27, 36, LATAO, 12, { camada: 4, bisel: 2.6, contorno: 0.56, metal: 0.36 }); return }
    for (const [i, x] of LUGARES_DO_RANCHO.entries()) for (const [j, y] of [-16, 16].entries()) {
      const n = 20 + i * 8 + j * 4
      if (revirada && (i + j) % 3 === 0) continue
      const q = o.em(x + (revirada ? (i - 1.5) * 5 : 0), y, revirada ? 0.5 * (j === 0 ? 1 : -1) : 0)
      // A bandeja de lata, com o prato, o pão e a caneca.
      q.bloco(caixa(-15, -8.6, 15, 8.6, 2.4), 27, 29.4, [0xb0, 0xb4, 0xb6], n, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.26 })
      q.bloco(elipse(-3, 0, 6.6, 6.6), 29.4, 31.4, LOUCA, n + 1, { camada: 4, bisel: 1.6, contorno: 0.5 })
      q.chapa(elipse(-3, 0, 4, 4), 31.8, i % 2 === 0 ? [0xb4, 0x7c, 0x46] : [0xc8, 0xa8, 0x5c], n + 2, { camada: 4, contorno: 0.38 })
      q.bloco(elipse(9.6, -2.6, 3.4, 3.4), 29.4, 35, corpo, n + 3, { camada: 4, bisel: 1.6, contorno: 0.52 })
    }
    for (const [i, x] of [-52, 52].entries()) { o.bloco(elipse(x, 0, 8.4, 8.4), 27, 34, FERRO, 60 + i * 2, { camada: 4, bisel: 2.6, contorno: 0.56, metal: 0.26 }); o.chapa(elipse(x, 0, 5.8, 5.8), 34.4, [0xa8, 0x6c, 0x42], 61 + i * 2, { camada: 4, contorno: 0.4 }) }
    o.bloco(elipseGirada(0, 0, 13, 5.4, 0.2), 27, 34, [0xc2, 0x92, 0x58], 66, { camada: 4, bisel: 3.4, contorno: 0.56, pincel: (x, _y, s) => { s[3] -= 0.16 * dentro(1.2 - (3 - Math.abs(naRepeticao(x, 6) - 3)), 1) } })
    if (revirada) o.chapa(elipseGirada(-60, 6, 17, 9, 0.4), 27.6, [0x8c, 0x58, 0x3c], 70, { camada: 3, alfa: 0.7, contorno: 0.2, suave: 2 })
  })
}
export const bancadaDeRancho: VersoesDaMaquina = { servida: rancho('servida'), limpa: rancho('limpa'), revirada: rancho('revirada') }

// ---------- o painel de comando ----------

/** O leque do sonar na tela, com o traço que varre. */
const varredura = (cor: Cor): Pincel => (x, y, s) => {
  const d = Math.hypot(x, y)
  puxar(s, rgbDe(cor), 0.7 * dentro(Math.abs(naRepeticao(d, 7) - 3.5) - 0.5, 0.8))
  puxar(s, [0xd8, 0xff, 0xe2], 0.7 * dentro(naRepeticao(Math.atan2(y, x) + 1.1, Math.PI * 2) * 9 - 5, 5))
}

function painel(feitio: 'ligado' | 'desligado' | 'quebrado'): VersaoDaMaquina {
  const quebrado = feitio === 'quebrado'
  return naMedida(3, 1.2).versao((o, a, b, { m, apagada }) => {
    const { corpo } = m
    // Um nada mais clara: é a cor que mais aparece aqui, e o estilo tem teto de saturação.
    const faixa = mais(m.faixa, BRANCO, 0.03)
    const ligado = feitio === 'ligado' && apagada !== true
    const corpoDoPainel = poligono([[-a + 2, -b + 3], [a - 2, -b + 3], [a - 2, 10], [a - 26, b - 3], [-a + 26, b - 3], [-a + 2, 10]])
    o.sombra(corpoDoPainel, 28)
    o.bloco(corpoDoPainel, 0, 24, faixa, 1, { camada: 1, bisel: 3, contorno: 0.6, frente: 0.92, pincel: comTempo(quebrado ? 0.6 : 0.08, 1) })
    // O encosto de trás, mais alto, com os mostradores, e a mesa inclinada da frente.
    o.bloco(caixa(-a + 2, -b + 3, a - 2, -b + 19, 2), 24, 40, corpo, 4, { camada: 2, bisel: 2.6, contorno: 0.6, pincel: comTempo(quebrado ? 0.5 : 0, 4) })
    for (let i = 0; i < 5; i += 1) porMostrador(o, -56 + i * 28, -b + 11, 6.2, 40, 10 + i * 6, { rumo: quebrado ? 2.4 : -2.4 + i * 0.5, camada: 3 })
    const TELA: Rgb = ligado ? [0x4e, 0x9a, 0x78] : [0x36, 0x46, 0x42]
    o.bloco(elipse(0, 8, 20, 20), 24, 28, LATAO, 44, { camada: 3, bisel: 2, contorno: 0.56, metal: 0.36 })
    o.em(0, 8).chapa(elipse(0, 0, 16.4, 16.4), 28.4, TELA, 45, { camada: 3, contorno: 0.44, pincel: (x, y, s, z, topo) => { s[4] = ligado ? 0.75 : 0; if (ligado) varredura([0x8c, 0xe2, 0xb0])(x, y, s, z, topo) } })
    for (const [i, lado] of [-1, 1].entries()) {
      porVisor(o, lado * 47, 0, [14, 8], 24, 50 + i * 6, { camada: 3, onda: ligado ? 0.85 : 0, ...(i === 1 && ligado ? { tela: TELA_AMBAR } : {}) })
      porChaves(o, lado < 0 ? [-64, -32] : [32, 64], 16, 24, 64 + i * 8, { camada: 3 })
      porBotao(o, lado * 27, 20, 3.4, 24, 82 + i * 3, -0.8, i === 0 ? VERMELHO : LATAO, 3)
    }
    // A manete do telégrafo de máquinas, em pé no canto.
    o.bloco(elipse(a - 13, -2, 8, 8), 24, 32, LATAO, 90, { camada: 3, bisel: 2.6, contorno: 0.56, metal: 0.36 })
    o.bloco(capsula(a - 13, -2, a - 21, -10, 2.2), 32, 37, LATAO, 91, { camada: 4, bisel: 1.2, contorno: 0.54, metal: 0.4 })
    if (!quebrado) return
    const vidro: readonly Ponto[] = [[-11, -1], [-3, 8], [-7, 13], [5, 20]]
    porRachadura(o, vidro, 28.6, 96, { camada: 4 })
    porRachadura(o, [[-3, 8], [9, 4], [14, -2]], 28.6, 98, { camada: 4 })
    for (const [i, [x, y]] of ([[58, 22], [64, 14], [50, 26]] as const).entries()) o.bloco(cadeia([[x - 16, y - 12], [x - 6, y - 4], [x, y]], 1.6), 24, 30, i === 1 ? VERMELHO : [0x4c, 0x60, 0x80], 100 + i, { camada: 4, bisel: 0.9, contorno: 0.5 })
  })
}
export const painelDeComando: VersoesDaMaquina = { ligado: painel('ligado'), desligado: painel('desligado'), quebrado: painel('quebrado') }
