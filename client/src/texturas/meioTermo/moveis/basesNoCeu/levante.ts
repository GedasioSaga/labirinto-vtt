/**
 * O QUE SEGURA A BASE NO AR E O QUE SOBE NELA (30/12/2026, bases no céu): o balão de sustentação, enorme, preso à plataforma pela rede de
 * cabos; a turbina deitada no duto; a escada em caracol; e o jardim suspenso, a jardineira pendurada nas correntes.
 */
import { fbm, misturar, passoSuave, type Rgb } from '../../../ruido'
import { naRepeticao, tinta, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { beira, doLombo, lombo, mais, panoUsado, porAro, porCabo, porCorpo, porHelice, porRemendos, rgbDe, tabuado, type Cor } from '../dirigiveis/apoio'
import { anel, barra, cadeia, caixa, elipse, poligono, uniao, type Ponto } from '../formas'
import { ruido } from '../motor'
import {
  FULIGEM, juntos, naCupula, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, rebitesNaReta, usoDe, type Estado, type PecaDaVersao, type VersaoDaMaquina, type VersoesDaMaquina,
} from '../vapor/apoio'
import { porPonteira, sorte, VOLTA } from './apoio'

// ---------- o balão de sustentação ----------

const DO_BALAO = naMedida(12, 8)
const CASCA = lombo([[-306, 10], [-286, 62], [-228, 128], [-120, 176], [0, 188], [120, 176], [228, 128], [286, 62], [306, 10]])
/** Os aros de latão, de onde saem os cabos: o lugar no eixo. */
const AROS = [-196, -66, 66, 196] as const

/** Os gomos ao comprido e, na listrada, um sim, um não na segunda cor. */
const gomosDoBalao = (quantos: number, outra: Rgb | null): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const r = Math.max(3, CASCA.raio(x))
  const q = Math.max(-1, Math.min(1, y / r))
  const v = (Math.asin(q) / Math.PI + 0.5) * quantos
  if (outra !== null && Math.floor(v) % 2 === 1) tinta(s, outra)
  const t = naRepeticao(v, 1)
  const folga = ((Math.PI * r) / quantos) * Math.sqrt(1 - q * q)
  s[3] += 0.1 * Math.sin(t * Math.PI) - 0.06
  s[3] -= 0.24 * dentro(Math.min(t, 1 - t) * folga - 0.7, 1.2)
}

/** A rede de cabos por cima do pano, em losangos que apertam na beira. */
const rede: Pincel = (x, y, s, _z, topo) => {
  if (!topo) return
  const v = Math.asin(Math.max(-1, Math.min(1, y / Math.max(3, CASCA.raio(x)))))
  for (const lado of [1, -1]) {
    const passo = naRepeticao(x + lado * v * 150, 52)
    const d = Math.min(passo, 52 - passo) - 1.1
    puxar(s, [0x5c, 0x48, 0x34], 0.86 * dentro(d, 0.9))
    s[3] += 0.12 * dentro(d + 0.7, 0.6)
  }
}

function balao(jeito: 'comRede' | 'listrado' | 'remendado'): VersaoDaMaquina {
  const estado: Estado = jeito === 'remendado' ? 'gasta' : 'nova'
  return DO_BALAO.versao((o, _a, b, { m }) => {
    o.sombra(doLombo(CASCA), 60, 0.24, true)
    // Os cabos descem dos aros até os ganchos da beira, onde a plataforma se prende.
    for (const [i, x] of AROS.entries()) for (const lado of [1, -1] as const) {
      const pe: Ponto = [x * 1.1, lado * (b - 12)]
      for (const abre of [-9, 9]) porCabo(o, [x + abre, lado * (CASCA.raio(x) - 8)], pe, 8, 10 + i, 1, 1.7)
      o.bloco(elipse(pe[0], pe[1], 8, 8), 2, 9, m.detalhes, 20 + i * 2 + lado, { camada: 2, bisel: 2, contorno: 0.5, metal: 0.36 })
      o.chapa(elipse(pe[0], pe[1], 3, 3), 9.2, FULIGEM, 30 + i, { camada: 2, contorno: 0.3 })
    }
    porCorpo(o, CASCA, [20, 58], m.balao, 40, {
      camada: 3, forca: 0.5, reflexo: 22,
      pincel: juntos(gomosDoBalao(9, jeito === 'listrado' ? rgbDe(m.faixa) : null), jeito === 'comRede' ? rede : undefined, panoUsado(estado, 41)),
    })
    for (const [i, x] of AROS.entries()) porAro(o, CASCA, x, 9, 58, m.detalhes, 50 + i, 4)
    for (const lado of [1, -1] as const) o.bloco(elipse(lado * 292, 0, 22, 34), 52, 58, m.faixa, 60 + lado, { camada: 4, bisel: 3, contorno: 0.5, pincel: naCupula(lado * 292, 0, 24, 36, undefined, 0.5, 28) })
    // A válvula do alto, com a roda de latão, e o passadiço que chega nela.
    o.bloco(caixa(-150, -9, 150, 9, 3), 60, 63, m.passadico, 64, { camada: 5, bisel: 1, contorno: 0.46, pincel: tabuado(6, 5) })
    for (const y of [-11, 11]) o.bloco(barra(-152, y, 152, y, 1.6), 63, 67, m.detalhes, 65 + y, { camada: 5, bisel: 0.9, contorno: 0.46, metal: 0.36 })
    porSombraEmCima(o.em(4, 5), elipse(0, 0, 34, 34), 62, 66, 5)
    o.bloco(elipse(0, 0, 32, 32), 60, 68, m.detalhes, 68, { camada: 6, bisel: 2.4, contorno: 0.5, metal: 0.32 })
    o.bloco(elipse(0, 0, 22, 22), 68, 73, m.faixa, 70, { camada: 6, bisel: 2, contorno: 0.48, pincel: naCupula(0, 0, 22, 22, undefined, 0.6, 34) })
    porRebites(o, rebitesEmRoda(0, 0, 27, 14, 1.6), 68, m.detalhes, 72, 6)
    porPonteira(o, 0, 0, 5, 73, m.detalhes, 74, 6)
    if (jeito === 'remendado') porRemendos(o, [[-130, 66, 26, 19, 0.2], [40, -92, 30, 20, -0.16], [150, 44, 22, 17, 0.3], [-30, 118, 20, 14, -0.1], [-222, -44, 18, 14, 0.4]], 58.6, 80, 4)
  })
}
export const balaoDeSustentacao: VersoesDaMaquina = { comRede: balao('comRede'), listrado: balao('listrado'), remendado: balao('remendado') }

// ---------- a turbina deitada ----------

const DA_TURBINA = naMedida(3, 3)

const R_DO_DUTO = 80

/** A grade por cima das pás: não anda, e por isso é a tampa. */
const A_GRADE: PecaDaVersao = {
  desenhar: (o, _a, _b, { m }) => {
    for (let i = 0; i < 8; i += 1) o.em(0, 0, (i / 8) * VOLTA).bloco(barra(15, 0, R_DO_DUTO - 17, 0, 1.7), 22, 25, m.friso, 60 + i, { camada: 7, bisel: 0.8, contorno: 0.44, metal: 0.26 })
    for (const r of [28, 46]) o.bloco(beira(elipse(0, 0, r, r), 1.5), 22, 25, m.friso, 70 + r, { camada: 7, bisel: 0.8, contorno: 0.44, metal: 0.26 })
  },
  animacao: DA_TURBINA.anda(0, 0, 1.4),
}

function turbina(comGrade: boolean, estado: Estado): VersaoDaMaquina {
  const R = R_DO_DUTO
  const pas = (o: Obra, cor: Cor, cubo: Cor): void => {
    porHelice(o, 0, 0, R - 17, 10, cor, 30, { pas: 8, cubo, camada: 5, faltam: estado === 'quebrada' ? [2, 3] : [], parada: estado === 'quebrada' })
  }
  return DA_TURBINA.versao((o, _a, _b, { m }) => {
    o.sombra(elipse(0, 0, R, R), 20)
    for (let i = 0; i < 4; i += 1) {
      const q = o.em(0, 0, (i / 4) * VOLTA + Math.PI / 4)
      q.bloco(caixa(R - 8, -13, R + 14, 13, 3), 0, 9, m.corpo, 2 + i, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.24 })
      porRebites(q, rebitesNaReta([R + 7, -7], [R + 7, 7], 2, 2.2), 9, m.friso, 6 + i, 1)
    }
    // O duto: por dentro ele é fundo, e lá embaixo passa o céu.
    o.chapa(elipse(0, 0, R - 8, R - 8), 0.4, FULIGEM, 10, { camada: 2, contorno: 0.6, pincel: (x, y, s) => { puxar(s, [0x8c, 0xa6, 0xbc], 0.66 * passoSuave(1, 0.2, Math.hypot(x + 9, y + 9) / (R - 12))) } })
    o.bloco(anel(0, 0, R, R, R - 15, R - 15), 0, 20, m.corpo, 12, { camada: 3, bisel: 2.6, contorno: 0.52, metal: 0.22, pincel: usoDe(estado, 13) })
    o.bloco(beira(elipse(0, 0, R - 2, R - 2), 2.2), 20, 23, m.friso, 14, { camada: 3, bisel: 1.2, contorno: 0.48, metal: 0.36 })
    o.bloco(beira(elipse(0, 0, R - 15, R - 15), 1.8), 19, 22, m.friso, 15, { camada: 3, bisel: 1, contorno: 0.48, metal: 0.36 })
    porRebites(o, rebitesEmRoda(0, 0, R - 8.5, 20, 1.9), 20, m.friso, 16, 3)
    o.bloco(uniao(barra(-R + 14, 0, R - 14, 0, 3), barra(0, -R + 14, 0, R - 14, 3)), 4, 8, m.corpo, 18, { camada: 4, bisel: 1.2, contorno: 0.48, metal: 0.24 })
    if (estado !== 'quebrada') return
    pas(o, m.pas, m.friso)
    porRachadura(o, [[-66, -28], [-60, -40], [-50, -44], [-44, -56]], 20.4, 40, { camada: 3, r: 1.6 })
  }, estado === 'quebrada' ? {} : {
    pecas: [
      { desenhar: (o, _a, _b, { m }) => pas(o, m.pas, m.friso), animacao: DA_TURBINA.gira(0, 0, 1.4) },
      ...(comGrade ? [A_GRADE] : []),
    ],
  })
}
export const turbinaDeSustentacao: VersoesDaMaquina = { aberta: turbina(false, 'nova'), comGrade: turbina(true, 'nova'), avariada: turbina(false, 'quebrada') }

// ---------- a escada em caracol ----------

const DO_CARACOL = naMedida(2, 2)
const DEGRAUS = 13

function caracol(jeito: 'deFerro' | 'comCorrimao' | 'gasta'): VersaoDaMaquina {
  const R = 50
  const estado: Estado = jeito === 'gasta' ? 'gasta' : 'nova'
  const deg = (i: number): number => -Math.PI / 2 + (i / (DEGRAUS + 1)) * VOLTA
  return DO_CARACOL.versao((o, _a, _b, { m }) => {
    o.sombra(elipse(0, 0, R, R), 22, 0.3)
    o.chapa(elipse(0, 0, R + 1, R + 1), 0.4, FULIGEM, 1, { camada: 1, contorno: 0.55 })
    for (let i = 0; i < DEGRAUS; i += 1) {
      if (jeito === 'gasta' && (i === 4 || i === 9)) continue
      const [a0, a1] = [deg(i), deg(i + 1.16)]
      const arco = Array.from({ length: 5 }, (_, k): Ponto => { const a = a0 + ((a1 - a0) * k) / 4; return [Math.cos(a) * R, Math.sin(a) * R] })
      const z = 3 + i * 2.4
      // O de baixo fica no escuro; cada degrau clareia até o de cima.
      const fundo = (1 - i / (DEGRAUS - 1)) * 0.5
      o.bloco(poligono([[Math.cos(a0) * 5, Math.sin(a0) * 5], ...arco, [Math.cos(a1) * 5, Math.sin(a1) * 5]]), z, z + 2, mais(mais(m.degrau, [0xd8, 0xdc, 0xe0], 0.3), FULIGEM, fundo), 4 + i, {
        camada: 2, bisel: 1, contorno: 0.52, metal: 0.16,
        pincel: juntos((x, y, s, _z, topo) => {
          if (!topo) return
          const d = Math.hypot(x, y)
          // A grelha do degrau e a sombra do de cima, que cobre a beira de trás.
          s[3] -= 0.13 * dentro(Math.abs(naRepeticao(d, 6) - 3) - 2.4, 0.8)
          const a = Math.atan2(y, x)
          const ate = (((a1 - a) % VOLTA) + VOLTA) % VOLTA
          s[3] -= 0.24 * dentro(ate * d - 5, 5)
        }, usoDe(estado, 5 + i)),
      })
      o.chapa(barra(Math.cos(a0) * 9, Math.sin(a0) * 9, Math.cos(a0) * (R - 3), Math.sin(a0) * (R - 3), 1.2), z + 2.4, mais(m.friso, FULIGEM, fundo * 0.8), 30 + i, { camada: 2, bisel: 0.5, contorno: 0.36 })
    }
    const corrimao = Array.from({ length: 30 }, (_, i): Ponto => { const a = deg((i / 29) * DEGRAUS); return [Math.cos(a) * (R + 0.6), Math.sin(a) * (R + 0.6)] })
    o.bloco(cadeia(jeito === 'gasta' ? corrimao.slice(0, 21) : corrimao, 2.1), 34, 37, m.friso, 50, { camada: 3, bisel: 1.2, contorno: 0.5, metal: 0.38 })
    if (jeito === 'comCorrimao') {
      o.bloco(cadeia(corrimao.map(([x, y]): Ponto => [x * 0.36, y * 0.36]), 1.6), 36, 39, m.friso, 52, { camada: 3, bisel: 1, contorno: 0.46, metal: 0.38 })
      porRebites(o, rebitesEmRoda(0, 0, R + 0.6, DEGRAUS + 1, 3, -Math.PI / 2), 37, m.friso, 54, 3)
    }
    o.bloco(elipse(0, 0, 8, 8), 4, 42, m.degrau, 56, { camada: 4, bisel: 1.6, contorno: 0.52, metal: 0.26 })
    porPonteira(o, 0, 0, 3.6, 42, m.friso, 58, 4)
  })
}
export const escadaEmCaracol: VersoesDaMaquina = { deFerro: caracol('deFerro'), comCorrimao: caracol('comCorrimao'), gasta: caracol('gasta') }

// ---------- o jardim suspenso ----------

const DO_JARDIM = naMedida(4, 2)
const FOLHA: Rgb = [0x5e, 0x80, 0x46]
const FOLHA_FUNDA: Rgb = [0x35, 0x52, 0x34]
const FOLHA_SECA: Rgb = [0x94, 0x7c, 0x4c]
const FLORES: readonly Rgb[] = [[0xe4, 0x7c, 0x6e], [0xf0, 0xc4, 0x5c], [0xe8, 0xe2, 0xd8], [0xb8, 0x7e, 0xc0]]

/** Um tufo de folhas miúdas, visto de cima. */
function porTufo(o: Obra, x: number, y: number, r: number, z: number, cor: Rgb, funda: Rgb, n: number, camada: number): void {
  const forma = { b: [x - r * 1.3, y - r * 1.3, x + r * 1.3, y + r * 1.3] as [number, number, number, number], d: (px: number, py: number) => Math.hypot(px - x, py - y) - r * (1 + 0.24 * ruido(px * 0.16 + n, py * 0.16)) }
  o.bloco(forma, z, z + 6, cor, n, { camada, bisel: 3.4, contorno: 0.4, pincel: (px, py, s, _z, topo) => {
    if (!topo) return
    const folhas = fbm(px / 256 + 0.5, py / 256 + 0.5, 52, 2, 6100 + n)
    puxar(s, funda, passoSuave(0.1, -0.4, folhas) * 0.8)
    s[3] += 0.26 * passoSuave(0.1, 0.5, folhas) - 0.3 * passoSuave(-0.4, 1, ((px - x) * 0.7 + (py - y) * 0.7) / r)
  } })
}

function jardim(jeito: 'florido' | 'verde' | 'seco'): VersaoDaMaquina {
  const seco = jeito === 'seco'
  const [folha, funda] = seco ? [FOLHA_SECA, [0x5e, 0x4c, 0x34] as Rgb] : [FOLHA, FOLHA_FUNDA]
  return DO_JARDIM.versao((o, a, b, { m }) => {
    const [x, y] = [a - 8, b - 10]
    o.sombra(caixa(-x, -y, x, y, 7), 26, 0.3)
    o.bloco(caixa(-x, -y, x, y, 7), 4, 18, m.caixa, 2, { camada: 1, bisel: 2.2, contorno: 0.52, metal: 0.2 })
    o.bloco(beira(caixa(-x, -y, x, y, 7), 2, 4), 18, 21, m.friso, 4, { camada: 1, bisel: 1.1, contorno: 0.48, metal: 0.36 })
    o.chapa(caixa(-x + 8, -y + 8, x - 8, y - 8, 4), 17, [0x6a, 0x4e, 0x38], 6, { camada: 1, contorno: 0.5, pincel: (px, py, s) => { s[3] += 0.34 * fbm(px / 256 + 0.5, py / 256 + 0.5, 40, 3, 6050) } })
    // O que cai pela beira, por fora da caixa.
    if (jeito !== 'seco') for (let i = 0; i < 9; i += 1) {
      const px = -x + 14 + ((2 * x - 28) * i) / 8 + 6 * (sorte(6010 + i) - 0.5)
      porTufo(o, px, y - 1 + 5 * sorte(6020 + i), 7 + 4 * sorte(6030 + i), 12, misturar(folha, funda, 0.35), funda, 8 + i, 2)
    }
    const tufos = seco ? 11 : 24
    for (let i = 0; i < tufos; i += 1) {
      const px = (sorte(6040 + i * 3) * 2 - 1) * (x - 20)
      const py = (sorte(6041 + i * 3) * 2 - 1) * (y - 18)
      porTufo(o, px, py, (seco ? 8 : 11) + 8 * sorte(6042 + i * 3), 18, misturar(folha, funda, 0.4 * sorte(6043 + i * 3)), funda, 20 + i, 3)
    }
    if (jeito === 'verde') for (const px of [-x * 0.52, x * 0.52]) {
      porSombraEmCima(o.em(px + 5, 6), elipse(0, 0, 21, 21), 24, 48, 4)
      porTufo(o, px, 0, 20, 26, misturar(folha, [0x9a, 0xb4, 0x62], 0.25), funda, 50 + Math.round(px), 5)
    }
    if (jeito === 'florido') for (let i = 0; i < 34; i += 1) {
      const px = (sorte(6200 + i * 2) * 2 - 1) * (x - 14)
      const py = (sorte(6201 + i * 2) * 2 - 1) * (y - 10)
      const [cor, r] = [FLORES[i % FLORES.length], 3.4 + 1.8 * sorte(6300 + i)]
      const petalas = uniao(uniao(elipse(px - r * 0.6, py, r * 0.7, r * 0.7), elipse(px + r * 0.6, py, r * 0.7, r * 0.7)), uniao(elipse(px, py - r * 0.6, r * 0.7, r * 0.7), elipse(px, py + r * 0.6, r * 0.7, r * 0.7)))
      o.chapa(petalas, 26, cor, 60 + i, { camada: 6, bisel: 0.7, contorno: 0.4 })
      o.chapa(elipse(px, py, r * 0.34, r * 0.34), 26.4, [0xf4, 0xd8, 0x78], 100 + i, { camada: 6, contorno: 0.2 })
    }
    // As quatro correntes, que sobem dos cantos para o braço da plataforma.
    for (const [i, [cx, cy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
      for (let k = 0; k < 5; k += 1) {
        const t = k / 4
        const elo = o.em(cx * (x - 7 - t * 20), cy * (y - 7 - t * 9), Math.atan2(cy * 9, cx * 20) + (k % 2) * 0.5)
        elo.chapa(k % 2 === 0 ? beira(elipse(0, 0, 4.4, 3), 0.9) : caixa(-4, -0.9, 4, 0.9, 0.8), 30 + k, m.friso, 140 + i * 6 + k, { camada: 7, bisel: 0.6, contorno: 0.46, metal: 0.36 })
      }
      o.bloco(elipse(cx * (x - 7), cy * (y - 7), 4.6, 4.6), 20, 26, m.friso, 170 + i, { camada: 7, bisel: 1.4, contorno: 0.48, metal: 0.36 })
    }
  })
}
export const jardimSuspenso: VersoesDaMaquina = { florido: jardim('florido'), verde: jardim('verde'), seco: jardim('seco') }
