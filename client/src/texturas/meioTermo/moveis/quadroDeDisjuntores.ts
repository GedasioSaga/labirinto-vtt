/**
 * QUADRO DE DISJUNTORES (14/12/2026, as máquinas pesadas da oficina). O quadro de força de uma casa de máquinas, visto
 * de frente: a PLACA de ardósia escura de 2 casas, presa na parede por quatro parafusos de fenda, com as quinas lascadas;
 * as SEIS CHAVES DE FACA de cobre em fila, cada uma com a garra de cima, a dobradiça no meio, o descanso de baixo, a
 * lâmina dupla, a travessa e o PUNHO de madeira na ponta; ao lado de cada chave, a lâmpada piloto (um ponto âmbar
 * pequeno); e um MEDIDOR redondo em cada ponta, com o aro de latão, o mostrador creme, a escala com a faixa vinho do
 * perigo no fim e o ponteiro.
 *
 * VERSÕES: `ligado` (a primeira, aqui): as seis chaves para cima, nas garras, os seis pontos âmbar acesos e os
 * ponteiros no meio da escala; `desligado` (`versoes/quadroDeDisjuntoresVersoes.ts`): as chaves para baixo, nos
 * descansos, os pontos apagados e os ponteiros no zero; `queimado`: a segunda e a terceira chave derretidas (uma lâmina
 * dobrada como vela, pingando; a outra soldada na garra num caroço de cobre), as gotas escorridas, os punhos
 * carbonizados, a fuligem subindo em línguas pela ardósia, as outras quatro caídas para baixo, os pontos apagados (um
 * rachado) e o medidor da esquerda com o vidro rachado, sujo do lado do fogo e o ponteiro preso no fim da escala.
 *
 * MATERIAIS: `painel` (a ardósia da placa; lista de pedras) e `chaves` (o cobre das lâminas, das garras e das
 * dobradiças). Fixos: o punho de nogueira, o aro de latão dos medidores, o mostrador creme, os parafusos de ferro e o
 * vidro âmbar das lâmpadas.
 *
 * ESCALA: o desenho é feito em 112 x 42 (2 x 0,75 casa) e escala inteiro com o lado mais apertado, centrado. Perfil
 * `EM_PE`: a 3/4 é a mesma imagem com a sombra de baixo.
 */
import { limitar01, passoSuave, type Rgb } from '../../ruido'
import { ESCURO_DA_FORJA, modulo, naEscala, por, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { disco } from './domoBlindado'
import { caixa, cadeia, capsula, elipse, uniao, type Ponto } from './formas'
import { ruido } from './motor'
import { tonsDoMetal } from './torneadoEmDuasVistas'

type Peca = Parameters<Pintura>[3]
export type EstadoDoQuadro = 'ligado' | 'desligado' | 'queimado'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 112
const ALTURA = 42
const GRAUS = Math.PI / 180

/** A placa de ardósia (as beiras e o raio da quina) e os parafusos de fenda das quinas. */
const PLACA = { oeste: -55, leste: 55, norte: -19.5, sul: 19.5, quina: 2.2 } as const
const PARAFUSOS: readonly Ponto[] = [[-51.6, -16.2], [51.6, -16.2], [-51.6, 16.2], [51.6, 16.2]]
const RAIO_DO_PARAFUSO = 1.7

/**
 * As chaves: o x da primeira e o passo (o grupo, com as lâmpadas à direita, fica centrado entre os medidores) e as
 * alturas da garra, da dobradiça e do descanso. A dobradiça fica no meio para o punho caber na placa nos dois lados.
 */
const PRIMEIRA_CHAVE = -28.65
const PASSO_DAS_CHAVES = 10.6
const CHAVES = 6
const GARRA = -10
const DOBRADICA = 0.8
const DESCANSO = 10.8
/** A lâmina dupla (o meio afastamento das duas tiras e o raio de cada uma) e o punho (o miolo, o raio e o vão até a travessa). */
const LAMINA = { afasta: 0.85, raio: 0.55 } as const
const PUNHO = { comprido: 2.6, raio: 1.8, folga: 1.9 } as const
/** A lâmpada piloto: à direita de cada chave, entre a garra e a dobradiça. */
const PILOTO = { dx: 5, y: -4.6, raio: 1.2, aro: 1.8 } as const
/** As chaves que derretem no queimado e a lâmpada que racha. */
const DERRETIDAS = [1, 2] as const
const PILOTO_RACHADO = 4

/** Os medidores: o meio de cada um e os raios; a escala vai de -120 a 120 graus a partir do alto, com o perigo no fim. */
const MEDIDORES: readonly Ponto[] = [[-45, -1], [45, -1]]
const MEDIDOR = { aro: 8.3, mostrador: 6.8, ponteiro: 5.4 } as const
const ESCALA = { de: -120 * GRAUS, ate: 120 * GRAUS, raio: 5, perigo: 0.8 } as const

/**
 * A sombra na parede: solta a esta distância (px do desenho), com a borda e a força. A força fica abaixo da sombra de
 * baixo da 3/4 (0,34): mais forte, ela já escurecia a faixa debaixo da placa e a 3/4 não somava sombra nenhuma.
 */
const SOMBRA_NA_PAREDE = { distancia: 8, borda: 1.6, forca: 0.27 } as const

// ---------- as cores ----------

const MOSTRADOR: Rgb = [0x9c, 0x91, 0x78]
const TINTA_DA_ESCALA: Rgb = [0x34, 0x2d, 0x2c]
const VINHO_DO_PERIGO: Rgb = [0x6d, 0x33, 0x37]
const AMBAR_ACESO: Rgb = [0xe0, 0xa8, 0x60]
const AMBAR_DA_BEIRA: Rgb = [0x9c, 0x62, 0x38]
const VIDRO_APAGADO: Rgb = [0x4a, 0x3a, 0x33]
const RACHADURA: Rgb = [0xae, 0xa6, 0x9c]
const NOGUEIRA: Rgb = [0x55, 0x3c, 0x2e]
const CARVAO: Rgb = [0x2e, 0x28, 0x2a]
const FULIGEM: Rgb = [0x24, 0x20, 0x23]
const COBRE_QUEIMADO: Rgb = [0x48, 0x32, 0x2c]
const LASCA: Rgb = [0x76, 0x7a, 0x80]

interface Tintas {
  readonly ardosia: EscalaDeTons
  readonly cobre: EscalaDeTons
  readonly latao: EscalaDeTons
  readonly ferro: EscalaDeTons
  readonly madeira: EscalaDeTons
}

/** A ardósia da ficha, mais escura e puxada para o cinza: a placa de quadro de força, não a telha azulada. */
function ardosiaEscura(cor: Rgb): EscalaDeTons {
  const cinza = (cor[0] + cor[1] + cor[2]) / 3
  const puxa = (v: number): number => (v + (cinza - v) * 0.35) * 0.84
  return tonsDe([puxa(cor[0]), puxa(cor[1]), puxa(cor[2])], [0.97, 0.97, 1], 0.42)
}

const xDaChave = (i: number): number => PRIMEIRA_CHAVE + i * PASSO_DAS_CHAVES
/** De onde a fuligem sobe: entre as duas chaves derretidas, na altura das dobradiças. */
const FONTE_DA_FULIGEM: Ponto = [(xDaChave(DERRETIDAS[0]) + xDaChave(DERRETIDAS[1])) / 2, DOBRADICA - 1]

// ---------- as pinturas ----------

/** A ardósia: fosca, com o folheado leve e irregular da pedra, a luz de cima à esquerda e as quinas lascadas. */
function pinturaDaPlaca(t: Tintas, queimado: boolean): Pintura {
  return (x, y, s, p) => {
    const luz = -0.04 * (x / 55) - 0.05 * (y / 19.5)
    const folheado = ruido(x * 0.045 + p.su, y * 0.42 + p.sv) * 0.045 + ruido(x * 0.012 + p.sv, y * 0.06 + p.su) * 0.1
    tingir(s, t.ardosia, 0.15 + luz + folheado + ruido(x * 0.5 + p.su, y * 0.5 + p.sv) * 0.025)
    // As lascas: a pedra clara aparece onde a quina quebrou (mais nas de baixo, onde se esbarra).
    const naQuina = modulo(Math.max(0, Math.abs(x) - 49), Math.max(0, Math.abs(y) - 13.5))
    if (naQuina > 3) {
      const lasca = passoSuave(3, 6.5, naQuina) * passoSuave(0.08, 0.2, ruido(x * 0.6 + p.sv, y * 0.6 + p.su) + (y > 0 ? 0.06 : 0))
      sujar(s, LASCA, 0.4 * lasca)
    }
    if (queimado) sujar(s, FULIGEM, 0.85 * fuligemSobe(x, y, p))
  }
}

/**
 * A fuligem das chaves derretidas: a mancha em volta da fonte e a pluma que sobe abrindo em leque, ondulando, com
 * línguas de pé (o ruído esticado na vertical) e mais rala perto do alto. Devolve quanto sujar (0 a 1).
 */
function fuligemSobe(x: number, y: number, p: Peca): number {
  const [fx, fy] = FONTE_DA_FULIGEM
  const halo = 0.42 * passoSuave(1, 0.2, modulo((x - fx) / 7.5, (y - fy) / 5))
  const sobe = fy + 1.5 - y
  if (sobe <= 0) return halo
  const largura = 5 + sobe * 0.75
  const lado = Math.abs(x - fx - Math.sin(sobe * 0.22 + 0.6) * 1.5) / largura
  if (lado >= 1) return halo
  const lingua = 0.5 + ruido(x * 0.32 + p.su, y * 0.08 + p.sv) + ruido(x * 0.9 + p.sv, y * 0.2 + p.su) * 0.3
  const pluma = (1 - lado) * Math.sqrt(1 - lado) * (1 - 0.35 * passoSuave(6, 21, sobe)) * limitar01(0.5 + 0.5 * lingua)
  return Math.max(pluma, halo)
}

/** O cobre: o tom pela luz da peça e um nada de pincelada; no queimado, o preto da queima. */
function pinturaDoCobre(t: Tintas, tom: number, queima: number): Pintura {
  return (x, y, s, p) => {
    tingir(s, t.cobre, tom + ruido(x * 0.4 + p.su, y * 0.4 + p.sv) * 0.07)
    if (queima > 0) sujar(s, COBRE_QUEIMADO, queima * (0.78 + 0.22 * passoSuave(-0.2, 0.2, ruido(x * 0.7 + p.sv, y * 0.7 + p.su))))
  }
}

/** O punho de nogueira: a luz da esquerda, o veio de pé; carbonizado no queimado. */
function pinturaDoPunho(t: Tintas, x0: number, carbonizado: boolean): Pintura {
  return (x, y, s, p) => {
    const lado = (x - x0) / PUNHO.raio
    tingir(s, t.madeira, 0.38 - 0.14 * lado + ruido(x * 1.8 + p.su, y * 0.25 + p.sv) * 0.1)
    if (carbonizado) sujar(s, CARVAO, 0.85)
  }
}

/**
 * O mostrador creme: a sombra do aro em cima à esquerda, o arco da escala com cinco traços e a faixa vinho do perigo
 * no fim; no medidor do fogo, a fuligem vinda da direita (do lado das chaves).
 */
function pinturaDoMostrador(cx: number, cy: number, sujo: boolean): Pintura {
  const volta = ESCALA.ate - ESCALA.de
  const passo = volta / 4
  return (x, y, s, p) => {
    const dx = x - cx
    const dy = y - cy
    const r = modulo(dx, dy)
    const sombraDoAro = passoSuave(MEDIDOR.mostrador - 2, MEDIDOR.mostrador, r) * passoSuave(0.2, -0.8, (dx + dy) / (r + 1e-3))
    const luz = 0.94 - 0.24 * sombraDoAro + ruido(x * 0.9 + p.su, y * 0.9 + p.sv) * 0.03
    s[0] = MOSTRADOR[0] * luz
    s[1] = MOSTRADOR[1] * luz
    s[2] = MOSTRADOR[2] * luz
    // A posição na escala (0 no começo, 1 no fim), medida do alto no sentido do relógio.
    const u = (Math.atan2(dx, -dy) - ESCALA.de) / volta
    if (u > -0.03 && u < 1.03) {
      const naFaixa = Math.abs(r - ESCALA.raio)
      if (u > ESCALA.perigo && u < 1 && r > ESCALA.raio - 0.2 && r < ESCALA.raio + 1.1) sujar(s, VINHO_DO_PERIGO, 0.8)
      const marca = Math.abs(u * 4 - Math.round(u * 4)) * passo * r
      const traco = passoSuave(0.45, 0.2, marca) * passoSuave(1.5, 0.9, Math.max(0, r - ESCALA.raio) + Math.max(0, ESCALA.raio - 1.6 - r) * 4)
      sujar(s, TINTA_DA_ESCALA, 0.85 * Math.max(passoSuave(0.36, 0.12, naFaixa), traco))
    }
    if (sujo) sujar(s, FULIGEM, 0.62 * passoSuave(-6, 6, dx + ruido(x * 0.35 + p.su, y * 0.35 + p.sv) * 5))
  }
}

/** A lâmpada piloto: âmbar aceso com o miolo claro, ou o vidro escuro apagado com o fio de reflexo (e a rachadura). */
function pinturaDoPiloto(cx: number, cy: number, aceso: boolean, rachado: boolean): Pintura {
  return (x, y, s) => {
    const dx = x - cx
    const dy = y - cy
    const r = modulo(dx, dy) / PILOTO.raio
    if (aceso) {
      const miolo = passoSuave(1, 0.1, r)
      for (let i = 0; i < 3; i += 1) s[i] = AMBAR_DA_BEIRA[i] + (AMBAR_ACESO[i] - AMBAR_DA_BEIRA[i]) * miolo
      s[4] = 0.5 + 0.3 * miolo
      return
    }
    const reflexo = passoSuave(0.55, 0.15, modulo(dx + 0.4, dy + 0.4) / PILOTO.raio)
    for (let i = 0; i < 3; i += 1) s[i] = VIDRO_APAGADO[i] + (170 - VIDRO_APAGADO[i]) * 0.32 * reflexo
    if (rachado && Math.abs(dy - dx * 0.8) < 0.16) for (let i = 0; i < 3; i += 1) s[i] = RACHADURA[i]
  }
}

/** O ferro de um tom só (parafusos, travessas, descansos). */
function ferroDeTom(tons: EscalaDeTons, tom: number): Pintura {
  return (x, y, s, p) => tingir(s, tons, tom + ruido(x * 0.6 + p.su, y * 0.6 + p.sv) * 0.06)
}

/** Uma cor chapada translúcida (o brilho do vidro, a rachadura). */
function veu(cor: Rgb, alfa: number): Pintura {
  return (_x, _y, s) => {
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    s[5] = alfa
  }
}

/** O véu de fuligem por cima das chaves derretidas (translúcido, para a placa e o cobre continuarem a aparecer). */
const pinturaDaFuligem: Pintura = (x, y, s, p) => {
  s[0] = FULIGEM[0]
  s[1] = FULIGEM[1]
  s[2] = FULIGEM[2]
  s[5] = 0.42 * fuligemSobe(x, y, p)
}

// ---------- as partes ----------

/** A placa, os parafusos e a sombra na parede. */
function porAPlaca(q: Prancheta, t: Tintas, estado: EstadoDoQuadro): void {
  const { cena, k } = q
  const placa = caixa(PLACA.oeste, PLACA.norte, PLACA.leste, PLACA.sul, PLACA.quina)
  cena.sombras.push({ forma: naEscala(placa, k), z: SOMBRA_NA_PAREDE.distancia * k, solta: true, suave: SOMBRA_NA_PAREDE.borda * k, forca: SOMBRA_NA_PAREDE.forca })
  por(q, placa, pinturaDaPlaca(t, estado === 'queimado'), { bisel: 1.8, contorno: 0.3, semente: 78000 })
  PARAFUSOS.forEach(([px, py], i) => {
    por(q, disco(px, py, RAIO_DO_PARAFUSO), ferroDeTom(t.ferro, 0.4), { bisel: 1.1, contorno: 0.24, metal: 0.35, semente: 78001 + i * 2, projeta: { dist: 0.5, forca: 0.3 } })
    // A fenda do parafuso, cada uma num ângulo.
    const a = (25 + i * 47) * GRAUS
    const [ux, uy] = [Math.cos(a) * 1.2, Math.sin(a) * 1.2]
    por(q, capsula(px - ux, py - uy, px + ux, py + uy, 0.28), ferroDeTom(t.ferro, 0.05), { bisel: 0, contorno: 0, semente: 78002 + i * 2 })
  })
}

/** Um medidor: o aro de latão, o mostrador, o ponteiro na leitura pedida, o pino e o brilho do vidro (ou a rachadura). */
function porOMedidor(q: Prancheta, t: Tintas, [cx, cy]: Ponto, leitura: number, sujo: boolean, semente: number): void {
  por(q, disco(cx, cy, MEDIDOR.aro), ferroDeTom(t.latao, 0.34), { bisel: 1.6, contorno: 0.28, metal: 0.45, semente, projeta: { dist: 1, forca: 0.36, suave: 0.6 } })
  por(q, disco(cx, cy, MEDIDOR.mostrador), pinturaDoMostrador(cx, cy, sujo), { bisel: 0, contorno: 0.22, semente: semente + 1 })
  // O ponteiro: de um nada atrás do pino até perto da escala (0 = começo da escala, 1 = fim).
  const a = ESCALA.de + (ESCALA.ate - ESCALA.de) * leitura
  const [ux, uy] = [Math.sin(a), -Math.cos(a)]
  por(q, capsula(cx - ux * 1.2, cy - uy * 1.2, cx + ux * MEDIDOR.ponteiro, cy + uy * MEDIDOR.ponteiro, 0.36), ferroDeTom(t.ferro, 0.08), { bisel: 0, contorno: 0, semente: semente + 2, projeta: { dist: 0.6, forca: 0.3 } })
  por(q, disco(cx, cy, 0.85), ferroDeTom(t.latao, 0.3), { bisel: 0.6, contorno: 0.2, semente: semente + 3 })
  if (sujo) {
    por(q, cadeia([[cx + 1.8, cy - 6.5], [cx + 0.4, cy - 2.4], [cx + 2.6, cy + 1.2], [cx + 1.1, cy + 6.4]], 0.2), veu(RACHADURA, 0.75), { bisel: 0, contorno: 0, semente: semente + 4 })
    return
  }
  // O brilho do vidro, em cima à esquerda.
  por(q, uniao(elipse(cx - 2.7, cy - 2.9, 2.4, 0.9), elipse(cx - 2.7, cy - 2.9, 0.9, 0.9)), veu([232, 224, 214], 0.26), { bisel: 0, contorno: 0, suave: 0.6, semente: semente + 4 })
}

/** Uma chave de faca: a garra de cima, o descanso, a dobradiça, a lâmpada piloto e, se não derreteu, a lâmina e o punho. */
function porAChave(q: Prancheta, t: Tintas, i: number, estado: EstadoDoQuadro): void {
  const x = xDaChave(i)
  const semente = 78100 + i * 20
  const queimada = estado === 'queimado' && (DERRETIDAS as readonly number[]).includes(i)
  // A garra de cima (as duas abas com a fenda no meio) e o descanso de baixo.
  por(q, caixa(x - 2.4, GARRA - 2.1, x + 2.4, GARRA + 2, 0.6), pinturaDoCobre(t, 0.3, queimada ? 0.9 : 0), { bisel: 0.9, contorno: 0.28, metal: 0.4, semente, projeta: { dist: 0.7, forca: 0.32 } })
  por(q, caixa(x - 0.38, GARRA - 1.6, x + 0.38, GARRA + 1.4), ferroDeTom(t.ferro, 0.02), { bisel: 0, contorno: 0, semente: semente + 1 })
  por(q, caixa(x - 2, DESCANSO - 1.2, x + 2, DESCANSO + 1.2, 0.5), ferroDeTom(t.ferro, 0.24), { bisel: 0.7, contorno: 0.26, metal: 0.3, semente: semente + 2, projeta: { dist: 0.6, forca: 0.3 } })
  // A dobradiça: o bloco de cobre.
  por(q, caixa(x - 2.6, DOBRADICA - 2.1, x + 2.6, DOBRADICA + 2.2, 0.6), pinturaDoCobre(t, 0.28, queimada ? 0.85 : 0), { bisel: 0.9, contorno: 0.28, metal: 0.4, semente: semente + 3, projeta: { dist: 0.7, forca: 0.32 } })
  // A lâmpada piloto, com o aro de ferro.
  const [lx, ly] = [x + PILOTO.dx, PILOTO.y]
  por(q, disco(lx, ly, PILOTO.aro), ferroDeTom(t.ferro, 0.34), { bisel: 0.7, contorno: 0.26, metal: 0.35, semente: semente + 4, projeta: { dist: 0.5, forca: 0.3 } })
  por(q, disco(lx, ly, PILOTO.raio), pinturaDoPiloto(lx, ly, estado === 'ligado', estado === 'queimado' && i === PILOTO_RACHADO), { bisel: 0.6, contorno: 0.15, semente: semente + 5 })
  if (queimada) {
    if (i === DERRETIDAS[0]) porAChaveDobrada(q, t, x, semente + 6)
    else porAChaveSoldada(q, t, x, semente + 6)
    return
  }
  // A lâmina dupla, a travessa e o punho: para cima na garra (ligada) ou para baixo no descanso.
  const cima = estado === 'ligado'
  const sentido = cima ? -1 : 1
  const ponta = cima ? GARRA - 1.2 : DESCANSO + 0.6
  const travessa = ponta + sentido * 0.6
  const lamina = uniao(capsula(x - LAMINA.afasta, DOBRADICA, x - LAMINA.afasta, ponta, LAMINA.raio), capsula(x + LAMINA.afasta, DOBRADICA, x + LAMINA.afasta, ponta, LAMINA.raio))
  por(q, lamina, pinturaDoCobre(t, cima ? 0.46 : 0.4, 0), { bisel: 0.5, contorno: 0.28, metal: 0.5, semente: semente + 6, projeta: { dist: 1.1, forca: 0.36, suave: 0.6 } })
  por(q, caixa(x - 1.7, travessa - 0.65, x + 1.7, travessa + 0.65, 0.3), ferroDeTom(t.ferro, 0.3), { bisel: 0.5, contorno: 0.26, metal: 0.35, semente: semente + 7, projeta: { dist: 1.2, forca: 0.34 } })
  const punho = travessa + sentido * PUNHO.folga
  por(q, capsula(x, punho, x, punho + sentido * PUNHO.comprido, PUNHO.raio), pinturaDoPunho(t, x, false), { bisel: 1.3, contorno: 0.28, semente: semente + 8, projeta: { dist: 1.5, forca: 0.4, suave: 0.7 } })
  por(q, disco(x, DOBRADICA, 0.95), ferroDeTom(t.ferro, 0.45), { bisel: 0.6, contorno: 0.2, metal: 0.4, semente: semente + 9 })
}

/** A gota de cobre escorrida: o fio que desce e a gota gorda na ponta. */
function porAGota(q: Prancheta, t: Tintas, x: number, y0: number, y1: number, raio: number, semente: number): void {
  por(q, uniao(capsula(x, y0, x + 0.1, y1 - raio * 0.6, raio * 0.62), elipse(x + 0.1, y1, raio, raio * 1.25)), pinturaDoCobre(t, 0.34, 0.6), { bisel: 0.6, contorno: 0.26, metal: 0.35, semente, projeta: { dist: 0.5, forca: 0.3 } })
}

/** A chave que derreteu ligada: a lâmina dobrada para a esquerda como vela, pingando, e o toco do punho carbonizado. */
function porAChaveDobrada(q: Prancheta, t: Tintas, x: number, semente: number): void {
  const curva: Ponto[] = [[x, DOBRADICA], [x - 0.3, DOBRADICA - 4.6], [x - 1.8, DOBRADICA - 7.4], [x - 3.7, DOBRADICA - 6.8], [x - 4.5, DOBRADICA - 4.4]]
  por(q, cadeia(curva, 1.25), pinturaDoCobre(t, 0.32, 0.74), { bisel: 0.9, contorno: 0.3, metal: 0.2, semente, projeta: { dist: 1, forca: 0.36 } })
  const [px, py] = curva[curva.length - 1]
  porAGota(q, t, px, py, py + 3.4, 0.95, semente + 1)
  por(q, elipse(x - 2.5, DOBRADICA - 7.8, 1.9, 1.4), pinturaDoPunho(t, x - 2.5, true), { bisel: 0.9, contorno: 0.28, semente: semente + 2, projeta: { dist: 1, forca: 0.36 } })
  porAGota(q, t, x - 0.4, DOBRADICA + 2.4, DOBRADICA + 6.6, 0.9, semente + 3)
  por(q, disco(x, DOBRADICA, 0.95), ferroDeTom(t.ferro, 0.12), { bisel: 0.6, contorno: 0.2, semente: semente + 4 })
}

/** A chave soldada na garra: a lâmina torta, o caroço de cobre derretido em cima e o punho que virou carvão. */
function porAChaveSoldada(q: Prancheta, t: Tintas, x: number, semente: number): void {
  const curva: Ponto[] = [[x, DOBRADICA], [x + 0.5, DOBRADICA - 4], [x + 1.2, DOBRADICA - 7.6], [x + 0.4, GARRA + 0.4]]
  por(q, cadeia(curva, 1.2), pinturaDoCobre(t, 0.34, 0.72), { bisel: 0.9, contorno: 0.3, metal: 0.2, semente, projeta: { dist: 1, forca: 0.36 } })
  por(q, uniao(elipse(x + 0.3, GARRA - 0.4, 3.1, 2.4), elipse(x + 1.4, GARRA + 2.2, 1.5, 1.6)), pinturaDoCobre(t, 0.36, 0.72), { bisel: 1.1, contorno: 0.3, metal: 0.3, semente: semente + 1, projeta: { dist: 0.9, forca: 0.36 } })
  por(q, capsula(x + 0.2, GARRA - 2.6, x - 0.4, GARRA - 5.4, 1.6), pinturaDoPunho(t, x, true), { bisel: 1, contorno: 0.28, semente: semente + 2, projeta: { dist: 1.2, forca: 0.38 } })
  porAGota(q, t, x + 0.6, DOBRADICA + 2.4, DOBRADICA + 5.2, 0.8, semente + 3)
  porAGota(q, t, x + 2.6, GARRA + 2, GARRA + 4.6, 0.7, semente + 4)
  por(q, disco(x, DOBRADICA, 0.95), ferroDeTom(t.ferro, 0.12), { bisel: 0.6, contorno: 0.2, semente: semente + 5 })
}

// ---------- a peça ----------

/** As leituras dos dois medidores (0 = começo da escala, 1 = fim) em cada estado. */
const LEITURAS: Readonly<Record<EstadoDoQuadro, readonly [number, number]>> = { ligado: [0.56, 0.47], desligado: [0, 0.02], queimado: [1, 0] }

/** O quadro inteiro no estado pedido. */
export function quadroDeDisjuntoresNo(estado: EstadoDoQuadro): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w / LARGURA, c.h / ALTURA)
    const q: Prancheta = { c, cena, k }
    const t: Tintas = {
      ardosia: ardosiaEscura(c.m.painel.rgb),
      cobre: tonsDoMetal(c.m.chaves.rgb),
      latao: tonsDoMetal(materialDaPeca('latao').rgb),
      ferro: tonsDoMetal(materialDaPeca('ferro').rgb),
      madeira: tonsDe(NOGUEIRA, [0.97, 0.93, 0.92], 0.4),
    }
    cena.corDoPiso = ESCURO_DA_FORJA
    porAPlaca(q, t, estado)
    MEDIDORES.forEach((m, i) => porOMedidor(q, t, m, LEITURAS[estado][i], estado === 'queimado' && i === 0, 78500 + i * 10))
    for (let i = 0; i < CHAVES; i += 1) porAChave(q, t, i, estado)
    // A fuligem por cima das chaves derretidas, translúcida e só dentro da placa (a de baixo delas é da própria placa).
    if (estado === 'queimado') {
      const [fx] = FONTE_DA_FULIGEM
      por(q, caixa(Math.max(PLACA.oeste, fx - 24), PLACA.norte + 0.6, fx + 24, DOBRADICA + 6, 1), pinturaDaFuligem, { bisel: 0, contorno: 0, semente: 78900 })
    }
  }
}

export const montarQuadroDeDisjuntores: MontarMovel = quadroDeDisjuntoresNo('ligado')
