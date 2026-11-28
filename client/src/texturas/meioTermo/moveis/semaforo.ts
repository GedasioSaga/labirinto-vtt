/**
 * SEMÁFORO (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade moderna):
 * o semáforo de coluna da esquina, sem marca. O poste de aço com a flange e os quatro parafusos no chão, a botoeira
 * amarela do pedestre a meia altura e, no alto, a CABEÇA DEITADA de três focos (vermelho à esquerda, amarelo no meio,
 * verde à direita), virada para a rua (o sul da pegada, giro 0), com a placa de fundo escura de borda clara. As
 * versões:
 *
 * - VERDE (a 1ª, `montarSemaforo`), AMARELO e VERMELHO: o foco aceso (a cor quente no meio do vidro), o brilho em
 *   volta dele e o clarão da cor no chão da frente; os outros dois apagados, o vidro tingido escuro com o reflexo;
 * - CICLO: troca do vermelho para o verde e volta, quatro segundos cada (animador `piscar` de
 *   `lib/mobilia/animadores.ts`, `ANIMACAO_DO_SEMAFORO`). A parte parada (`montarSemaforoCicloParado`) é o semáforo
 *   inteiro no verde; a peça que mexe (`montarSemaforoQueMexe`) é a cabeça inteira no vermelho (a placa, a caixa e os
 *   três focos, para cobrir a de baixo em qualquer giro), desenhada no mesmo quadro: acesa na 1ª metade do ciclo, ela
 *   tampa o verde. A imagem inteira (`montarSemaforoCiclo`, a de "menos movimento") é o vermelho. O piscar só liga e
 *   desliga, então o amarelo fica de fora do ciclo; o ciclo não tem brilho nem clarão (eles não trocam de cor).
 *
 * Sem pala sobre os focos, de propósito: vista de cima, a pala esconderia a cor, e a cor é o que diz o estado do
 * semáforo no mapa. Os vidros saltam em domo da frente da caixa, e de cima aparece a meia-lua colorida de cada um.
 *
 * As duas vistas saem da PILHA DE FATIAS (`pilhaDeFatias.ts`): de cima, a caixa escura com as três meias-luas na
 * beira da frente, o fio claro da placa atrás, o brilho e o clarão da cor; na 3/4, o poste sobe e a cabeça mostra a
 * frente com os três focos e o aro de cada um; girado, os focos vão para o lado (ou para trás, escondidos pela caixa).
 *
 * Pegada de partida: 1 x 0,5 casa; o desenho escala por inteiro com o menor dos dois lados. Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0 }`. Material: `metal` (o poste e a flange); a caixa, a placa, os vidros e a
 * botoeira são fixos.
 */
import type { Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { caixa, elipse, menos } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { alturas, luzDoCilindro, naTela, novoFatiador, sombraDoCilindro, sombraNoAr, type Fatiador } from './pilhaDeFatias'
import { disco, lisa, luzDaNormal } from './apoioDasReferencias'

/** A caixa dos focos e a placa de fundo: grafite fosco, a placa um nada mais escura, com a borda clara. */
const CAIXA_DOS_FOCOS: MaterialDaPeca = { classe: 'metal', rgb: [0x4a, 0x4c, 0x4d] }
const PLACA: MaterialDaPeca = { classe: 'liso', rgb: [0x40, 0x42, 0x43] }
const BORDA: Rgb = [0xc4, 0xc0, 0xb4]
const ARO: MaterialDaPeca = { classe: 'liso', rgb: [0x37, 0x39, 0x3a] }
/** A botoeira do pedestre: o amarelo contido, com o botão escuro de aro claro. */
const BOTOEIRA: MaterialDaPeca = { classe: 'liso', rgb: [0xae, 0x95, 0x58] }
const BOTAO: Rgb = [0x3c, 0x3d, 0x3d]
const PARAFUSO: MaterialDaPeca = { classe: 'metal', rgb: [0x5c, 0x5d, 0x5e] }

/** Os três focos, da esquerda para a direita: a cor acesa (nenhum canal acima de 245) e o vidro apagado. */
interface Foco {
  readonly aceso: Rgb
  readonly apagado: Rgb
}
const FOCOS: readonly Foco[] = [
  { aceso: [0xd8, 0x6e, 0x60], apagado: [0x5e, 0x3e, 0x3a] },
  { aceso: [0xdc, 0xac, 0x5e], apagado: [0x5e, 0x52, 0x3c] },
  { aceso: [0x8a, 0xc8, 0xa8], apagado: [0x3c, 0x52, 0x4a] },
]
const VERMELHO = 0
const AMARELO = 1
const VERDE = 2

/** A meia pegada de partida (px do protótipo): 1 x 0,5 casa. */
const MEIA_LARGURA = 28
const MEIA_FUNDURA = 14
/** A altura do pé da cabeça, em casas (uns 2,4 m: a cabeça fica acima de quem passa). */
const PE_DA_CABECA = 1.6
/** A cabeça (px do protótipo, antes da escala): meio comprimento, meia fundura e altura; a placa de fundo. */
const CABECA = { meio: 23, fundura: 4.5, altura: 16 } as const
const PLACA_DE_FUNDO = { meio: 27, grossura: 1.2, sobra: 3.5, borda: 1.2 } as const
/** Os focos: onde ficam (x), o raio do vidro, o quanto o domo salta da caixa e o aro escuro em volta. */
const XS_DOS_FOCOS = [-14, 0, 14] as const
const RAIO_DO_FOCO = 5.2
const BOJO = 2.6
const ARO_A_MAIS = 1.1
const BOJO_DO_ARO = 0.8
/** O brilho em volta do foco aceso e o clarão no chão da frente (raios em casas, força no centro). */
const BRILHO = { raio: 8, forca: 0.42 } as const
const CLARAO = { longe: 0.34, rx: 0.5, ry: 0.34, forca: 0.14 } as const
/** O poste e a botoeira (px antes da escala). */
const RAIO_DO_POSTE = 2.1
const BOTOEIRA_DE = 34
const BOTOEIRA_ATE = 43
/** O passo das fatias: fino na cabeça (os domos), largo no poste liso. */
const PASSO_DA_CABECA = 0.8
const PASSO_DO_POSTE = 2

/** Um ciclo inteiro do CICLO: quatro segundos no vermelho, quatro no verde. */
const PERIODO_DO_CICLO = 8000

/** CICLO: a cabeça no vermelho acende e apaga sobre o verde; o pivô é o meio da pegada (o piscar não gira). */
export const ANIMACAO_DO_SEMAFORO: AnimacaoDoMovel = { animador: 'piscar', pivo: { x: 0.5, y: 0.5 }, periodoMs: PERIODO_DO_CICLO }

function pintar(s: Float32Array, rgb: Rgb): void {
  s[0] = rgb[0]
  s[1] = rgb[1]
  s[2] = rgb[2]
}

/** A face da caixa mais perto do ponto: a normal dela (de lado se está na beira, de cima no meio). */
function faceDaCaixa(b: readonly [number, number, number, number], x: number, y: number, m: number): [number, number, number] {
  if (y > b[3] - m) return [0, 1, 0]
  if (y < b[1] + m) return [0, -1, 0]
  if (x > b[2] - m) return [1, 0, 0]
  if (x < b[0] + m) return [-1, 0, 0]
  return [0, 0, 1]
}

/** O semáforo: `aceso` é o foco aceso; `comBrilho` põe o brilho e o clarão; `soCabeca` deixa só a cabeça (a peça que mexe). */
function semaforo(c: ContextoDoMovel, cena: Cena, aceso: number, comBrilho: boolean, soCabeca: boolean): void {
  const k = Math.min(c.hw / MEIA_LARGURA, c.hh / MEIA_FUNDURA)
  const f = novoFatiador(c.peca, cena, c.giro)
  const z0 = PE_DA_CABECA * c.g * k
  if (!soCabeca) base(c, f, k, z0)
  cabeca(c, f, k, z0, aceso, comBrilho)
  f.fechar()
  if (soCabeca) return
  // A sombra comprida do poste, a da cabeça solta no ar e o contato da flange.
  const q = f.q
  const [hx, hy] = [PLACA_DE_FUNDO.meio * k, (CABECA.fundura + PLACA_DE_FUNDO.grossura) * k]
  cena.sombras.push(
    sombraDoCilindro(0, 0, RAIO_DO_POSTE * k, z0, q, 0.24, 1.4),
    sombraNoAr(caixa(-hx, -hy, hx, CABECA.fundura * k, 1.5 * k), z0 + (CABECA.altura * k) / 2, q, 0.2, 2.4),
    contato(elipse(0, 0, 4.8 * k, 4.8 * k), 0.32),
  )
}

/** O pé: a flange com os quatro parafusos, o poste de aço e a botoeira do pedestre do lado da rua. */
function base(c: ContextoDoMovel, f: Fatiador, k: number, z0: number): void {
  const q = f.q
  const metal = c.m.metal
  const R = RAIO_DO_POSTE * k
  // A FLANGE e os PARAFUSOS.
  f.fatia(1, 0.6 * k, disco(0, 0, 4.4 * k), metal, lisa(0.9, undefined, 7701))
  f.fatia(1, 1.2 * k, disco(0, 0, 4.4 * k), metal, { tabua: 0, bisel: 0.9 * k, contorno: 0.24, tom: 0.94, metal: 0.3, semente: 7702 })
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    f.fatia(1, 1.9 * k, disco(Math.cos(a) * 3.3 * k, Math.sin(a) * 3.3 * k, 0.65 * k), PARAFUSO, { tabua: 0, bisel: 0.4 * k, contorno: 0.3, metal: 0.4, semente: 7703 + i })
  }
  // O POSTE: o tubo de aço com a luz do cilindro NA TELA (a esquerda clara, o reflexo e a beira escura).
  const xDoEixo = naTela(0, 0, q)[0]
  const tubo: Textura = (_u, _v, x, y, _p, s) => {
    s[3] += luzDoCilindro((naTela(x, y, q)[0] - xDoEixo) / R, 0.2)
  }
  for (const z of alturas(1.4 * k, z0 + 1 * k, PASSO_DO_POSTE * k)) f.fatia(1, z, disco(0, 0, R), metal, { ...lisa(1, tubo, 7710), metal: 0.3 })
  // A BOTOEIRA do pedestre, presa no poste do lado da rua, com o botão de aro claro na frente.
  const bx = 1.7 * k
  const [by0, by1] = [1.4 * k, 4.4 * k]
  const [bz0, bz1] = [BOTOEIRA_DE * k, BOTOEIRA_ATE * k]
  const botoeira = (z: number): Textura => (_u, _v, x, y, _p, s) => {
    const [nx, ny, nz] = faceDaCaixa([-bx, by0, bx, by1], x, y, 0.6 * k)
    s[3] += luzDaNormal(nx, ny, nz, q) * 1.3
    if (ny > 0) {
      const d = Math.hypot(x, z - (bz0 + bz1) / 2) / k
      if (d < 0.9) pintar(s, BOTAO)
      else if (d < 1.3) s[3] += 0.12
    }
  }
  for (const z of alturas(bz0, bz1, 0.8 * k)) {
    const topo = z >= bz1 - 1e-6
    f.fatia(1, z, caixa(-bx, by0, bx, by1, 0.5 * k), BOTOEIRA, topo ? { tabua: 0, bisel: 0.5 * k, contorno: 0.26, textura: botoeira(z), semente: 7720 } : lisa(1, botoeira(z), 7721))
  }
}

/** A cabeça: a placa de fundo, a caixa dos três módulos e os focos em domo com o aro; o brilho e o clarão do aceso. */
function cabeca(c: ContextoDoMovel, f: Fatiador, k: number, z0: number, aceso: number, comBrilho: boolean): void {
  const q = f.q
  const [hx, hy] = [CABECA.meio * k, CABECA.fundura * k]
  const z1 = z0 + CABECA.altura * k
  const zm = (z0 + z1) / 2
  const passo = PASSO_DA_CABECA * k

  // A PLACA DE FUNDO atrás da caixa: escura, com a borda clara na frente e no alto.
  const px = PLACA_DE_FUNDO.meio * k
  const [py0, py1] = [-hy - PLACA_DE_FUNDO.grossura * k, -hy]
  const [pz0, pz1] = [z0 - PLACA_DE_FUNDO.sobra * k, z1 + PLACA_DE_FUNDO.sobra * k]
  const borda = PLACA_DE_FUNDO.borda * k
  const placa = (z: number): Textura => (_u, _v, x, y, _p, s) => {
    const [nx, ny, nz] = faceDaCaixa([-px, py0, px, py1], x, y, 0.5 * k)
    s[3] += luzDaNormal(nx, ny, nz, q) * 1.2
    const naBorda = Math.abs(x) > px - borda || z > pz1 - borda || z < pz0 + borda
    if (naBorda && (ny > 0 || nz > 0)) {
      pintar(s, BORDA)
      s[3] -= 0.04
    }
  }
  for (const z of alturas(pz0, pz1, passo)) {
    const topo = z >= pz1 - 1e-6
    f.fatia(1, z, caixa(-px, py0, px, py1, 0.4 * k), PLACA, topo ? { tabua: 0, bisel: 0.3 * k, contorno: 0.2, textura: placa(z), semente: 7730 } : lisa(1, placa(z), 7731))
  }

  // A CAIXA: os três módulos (a costura entre eles), a luz de cada face e o tampo com o bisel.
  const daCaixa = [-hx, -hy, hx, hy] as const
  const costura = 7 * k
  const texCaixa: Textura = (_u, _v, x, y, _p, s) => {
    const [nx, ny, nz] = faceDaCaixa(daCaixa, x, y, 1.2 * k)
    let luz = luzDaNormal(nx, ny, nz, q) * 1.2
    if (Math.abs(Math.abs(x) - costura) < 0.35 * k) luz -= 0.1
    s[3] += luz
  }
  for (const z of alturas(z0, z1, passo)) {
    const topo = z >= z1 - 1e-6
    f.fatia(1, z, caixa(-hx, -hy, hx, hy, 1.6 * k), CAIXA_DOS_FOCOS, topo ? { tabua: 0, bisel: 1.1 * k, contorno: 0.26, metal: 0.2, textura: texCaixa, semente: 7740 } : lisa(1, texCaixa, 7741))
  }

  // Os FOCOS: o aro escuro e o vidro em domo, em meias-elipses que saltam da frente da caixa.
  const rl = RAIO_DO_FOCO * k
  const ra = rl + ARO_A_MAIS * k
  XS_DOS_FOCOS.forEach((x0, i) => {
    const xl = x0 * k
    const ligado = i === aceso
    const cor = ligado ? FOCOS[i].aceso : FOCOS[i].apagado
    const vidro: MaterialDaPeca = { classe: 'liso', rgb: cor }
    for (const z of alturas(zm - ra, zm + ra, passo)) {
      const meiaDoAro = Math.sqrt(Math.max(0, ra * ra - (z - zm) * (z - zm)))
      if (meiaDoAro > 0.4 * k) {
        const by = (BOJO_DO_ARO * k * meiaDoAro) / ra
        const aro = menos(elipse(xl, hy, meiaDoAro, by), caixa(xl - meiaDoAro - 1, hy - by - 1, xl + meiaDoAro + 1, hy))
        f.fatia(1, z, aro, ARO, lisa(0.95, undefined, 7750 + i))
      }
      const meia = Math.sqrt(Math.max(0, rl * rl - (z - zm) * (z - zm)))
      if (meia < 0.4 * k) continue
      const by = (BOJO * k * meia) / rl
      const domo = menos(elipse(xl, hy, meia, by), caixa(xl - meia - 1, hy - by - 1, xl + meia + 1, hy))
      const lente: Textura = (_u, _v, x, _y, _p, s) => {
        const dx = (x - xl) / rl
        const dz = (z - zm) / rl
        const t = Math.min(1, Math.hypot(dx, dz))
        pintar(s, cor)
        if (ligado) {
          s[4] = 0.9 - 0.3 * t * t
          s[3] += 0.05 - 0.12 * t * t
        } else {
          s[3] += -0.05 * t + 0.22 * Math.exp(-((dx + 0.38) ** 2 + (dz - 0.4) ** 2) / 0.05)
        }
      }
      f.fatia(1, z, domo, vidro, lisa(1, lente, 7760 + i))
    }
  })

  if (!comBrilho) return
  // O BRILHO em volta do foco aceso (depois da cabeça na 3/4, ou antes dela quando o foco fica de costas na tela) e o
  // CLARÃO da cor no chão da frente.
  const xl = XS_DOS_FOCOS[aceso] * k
  const cor = FOCOS[aceso].aceso
  const luzDoFoco: MaterialDaPeca = { classe: 'liso', rgb: cor }
  const deCostas = naTela(0, 1, q)[1] < -0.5
  const halo = (cx: number, cy: number, rx: number, ry: number, forca: number): Textura => (_u, _v, x, y, _p, s) => {
    const t = Math.min(1, ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
    pintar(s, cor)
    s[4] = 1
    s[5] = forca * (1 - t) * (1 - t)
  }
  const rb = BRILHO.raio * k
  const yb = hy + 1.2 * k
  f.fatia(deCostas ? 0 : 3, zm, disco(xl, yb, rb), luzDoFoco, { tabua: 0, bisel: 0, contorno: 0, textura: halo(xl, yb, rb, rb, BRILHO.forca), semente: 7770 })
  const gk = c.g * k
  const [cx, cy, rx, ry] = [xl, hy + CLARAO.longe * gk, CLARAO.rx * gk, CLARAO.ry * gk]
  f.fatia(0, 0, elipse(cx, cy, rx, ry), luzDoFoco, { tabua: 0, bisel: 0, contorno: 0, textura: halo(cx, cy, rx, ry, CLARAO.forca), semente: 7771 })
}

/** VERDE (a 1ª): o foco verde aceso, com o brilho e o clarão verde-água no chão. */
export const montarSemaforo: MontarMovel = (c, cena) => semaforo(c, cena, VERDE, true, false)
/** AMARELO: o foco do meio aceso. */
export const montarSemaforoAmarelo: MontarMovel = (c, cena) => semaforo(c, cena, AMARELO, true, false)
/** VERMELHO: o foco da esquerda aceso. */
export const montarSemaforoVermelho: MontarMovel = (c, cena) => semaforo(c, cena, VERMELHO, true, false)
/** CICLO, a parte parada: o semáforo inteiro no verde, sem brilho nem clarão (a cabeça vermelha acende por cima). */
export const montarSemaforoCicloParado: MontarMovel = (c, cena) => semaforo(c, cena, VERDE, false, false)
/** CICLO, a peça que mexe (`piscar`): a cabeça inteira no vermelho, em repouso, no mesmo quadro. */
export const montarSemaforoQueMexe: MontarMovel = (c, cena) => semaforo(c, cena, VERMELHO, false, true)
/** CICLO numa imagem só (a parte parada com a cabeça vermelha por cima): a de "menos movimento" e a da versão. */
export const montarSemaforoCiclo: MontarMovel = (c, cena) => semaforo(c, cena, VERMELHO, false, false)
