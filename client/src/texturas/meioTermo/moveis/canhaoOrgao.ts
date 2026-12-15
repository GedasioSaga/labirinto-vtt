/**
 * CANHÃO ÓRGÃO (14/12/2026, as peças de torre militar em ruína). Doze canos curtos de latão em duas fileiras de seis,
 * lado a lado, presos por três barras de ferro, a boca para a direita. Os comprimentos descem em escada, como tubos de
 * órgão: 1,4 casa no cano de cima do lado norte até 0,9 no de baixo do lado sul. A culatra de todos entra num cepo de
 * madeira com a canaleta de pólvora por cima, um ouvido por coluna. O bloco descansa pelos munhões em dois flancos de
 * madeira, sobre uma carreta de duas rodas de oito raios, e a flecha arrasta no chão atrás, com a argola de reboque. Em
 * cima do cepo fica a trave de mira (dois postes e a barra com o entalhe); na barra do meio, a massa de mira; no flanco
 * do sul, a manivela com o punho de madeira.
 *
 * Sem versões. MATERIAIS: `canos` (o latão dos doze canos) e `carreta` (a madeira do cepo, dos flancos, da travessa, da
 * flecha, das rodas e do punho); as barras, os aros das rodas, os munhões e a manivela são sempre de ferro.
 *
 * ESCALA: o desenho é feito em 112 x 84 (2 x 1,5 casas) e acompanha o lado mais apertado, centrado; o comprimento que
 * sobra vai para a FLECHA, e o resto guarda a forma.
 *
 * AS DUAS VISTAS saem da mesma conta (`torneadoEmDuasVistas.ts` e `montarNasDuasVistas`): na 3/4 o bloco sobe três
 * quartos de casa, as rodas de través aparecem redondas, com os raios vazados, e, virado para quem olha, aparecem as doze
 * bocas. A peça lê `c.giro` e `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { passoSuave, type Rgb } from '../../ruido'
import { batida, ESCURO_DA_FORJA, escorrido, FERRUGEM, modulo, naEscala, pincelada, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import { materialDaPeca, type MontarMovel } from './contexto'
import { por } from './domoBlindado'
import { caixa, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Sombra } from './motor'
import { aparece, argola, doEixoNaTela, ladosDaTela, lugar, naPlanta, noEspaco, novoEixo, porAFace, secao, type Eixo, porAFrente, porOFuro, porOParafuso, porOTampo, porOTorneado, projetada, rumo, tonsDoMetal, tronco, type DeAte, type Gomo, type Metal, type Mossa, type PinturaDaChapa, type Planta, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { montarNasDuasVistas, naTela, type PecaNaVista } from './tubosEmDuasVistas'

type Peca = Parameters<Pintura>[3]

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LARGURA = 112
const ALTURA = 84

/** Os canos: o raio, o da alma (6 décimos do cano), o meio de cada coluna (de través, do norte para o sul), a altura das duas fileiras e onde começam. */
const CANO = { raio: 3.5, alma: 2.1, colunas: [-20, -12, -4, 4, 12, 20], baixo: 27, cima: 34.6, comeca: -24 } as const
/**
 * A boca vista de lado (o cano de través para quem olha): a face da boca é pintada um pouco virada para cima, `tomba`
 * (tangente), para o furo aparecer. Sem isso a boca de lado é um risco e o cano lia como tora. `face` = o raio dela.
 */
const BOCA = { tomba: 0.75, face: 3.75, deLado: 0.35 } as const
/** O mais longo (1,4 casa) e o degrau da escada até o mais curto (0,9 casa), nos doze. */
const MAIS_LONGO = 78.4
const DEGRAU_DA_ESCADA = (78.4 - 50.4) / 11
/** As três barras: a que distância da face do cepo, a meia grossura e até onde vão (de través e na altura). */
const BARRAS: readonly number[] = [9, 26, 43]
const BARRA = { meia: 1.7, lado: 24.4, de: 22.4, ate: 39.4 } as const
/** O cepo da culatra e a canaleta de pólvora por cima dele. */
const CEPO = { de: -30.5, ate: -24, lado: 25, baixo: 21.5, alto: 40.5 } as const
const CANALETA = { ao: -27.3, meia: 1.25, lado: 22 } as const
/** A trave de mira: onde, a meia largura entre os postes e a altura da barra; a massa de mira na barra do meio. */
const TRAVE = { ao: -29.4, meia: 9, alto: 47 } as const
const MASSA = { alto: 42.6 } as const

/** Os flancos: a face de dentro e a de fora, e o perfil (ao, altura do alto), da rabeira para a frente; o pé. */
const FLANCO = { dentro: 25.5, fora: 29.5, pe: 11 } as const
const PERFIL_DO_FLANCO: readonly Ponto[] = [[-26, 21], [-6, 33], [8, 33], [14, 25]]
/** Os munhões: onde (na barra do meio), a altura, o raio e até onde saem. */
const MUNHAO = { ao: CANO.comeca + 26, z: (CANO.baixo + CANO.cima) / 2, raio: 2.3, sai: 30.7 } as const

/** As rodas: onde ficam, o raio, a face de dentro, a largura da banda, o aro de ferro, a camba de madeira, o cubo. */
const RODA = { ao: 2, raio: 18.5, dentro: 31.5, largura: 4.4, aro: 1.9, camba: 3, cubo: 4.3, sai: 3.6 } as const
const FURO_DA_RODA = RODA.raio - RODA.aro - RODA.camba
/** Os oito raios são quatro retas pelo centro: a distância a cada uma sai sem ângulo. */
const RETAS_DOS_RAIOS: readonly number[] = [0, 1, 2, 3].map((i) => 0.2 + (i * Math.PI) / 4)
const SENO_DO_RAIO = RETAS_DOS_RAIOS.map(Math.sin)
const COSSENO_DO_RAIO = RETAS_DOS_RAIOS.map(Math.cos)
/** Para que lado de cada reta fica a luz, na face de pé (de cima à esquerda). */
const LUZ_DO_RAIO = RETAS_DOS_RAIOS.map((_, i) => 0.62 * (COSSENO_DO_RAIO[i] - SENO_DO_RAIO[i]))

/** A travessa entre os flancos e a flecha que arrasta no chão (a ponta anda para trás quando a pegada sobra). */
const TRAVESSA = { de: -23, ate: -17, baixo: 12, alto: 19.5 } as const
const FLECHA = { meia: 5.5, frente: -20, alto: 19.5, grossa: 6.5, ponta: -54 } as const

/** A manivela do flanco do sul: o eixinho, o braço e o punho (ao, a, z). */
const MANIVELA = { ao: -20, z: 22, sai: 33.6, desce: [-23.5, 13] as const, punho: 40.2 } as const

// ---------- as cores ----------

const TINTA_DA_MADEIRA: Rgb = [0.94, 0.84, 0.8]
/** Quanto a madeira velha perde da cor para o cinza da própria luz. */
const CINZA_DA_MADEIRA = 0.22
/** A fuligem da canaleta e da boca. */
const FULIGEM: Rgb = [0x2e, 0x29, 0x2d]

/** Para onde o latão clareia: palha clara, e não a luz rosada da forja (com ela o latão saía cobre rosado). */
const PALHA_CLARA: Rgb = [226, 210, 160]

/**
 * Os tons do metal dos canos. O metal amarelo (o latão) fica na própria cor, da sombra em 6 décimos dela (`#5e4d29` no
 * latão) à luz um nada acima (`#a58747`), e clareia para a palha: a tinta da forja o puxava para o rosa e ele se misturava
 * com a nogueira da carreta. Os outros metais saem como no resto da peça; os de cor no meio, no meio das duas escalas.
 */
function tonsDosCanos(cor: Rgb): EscalaDeTons {
  const doMetal = tonsDoMetal(cor)
  const amarelo = passoSuave(0.12, 0.3, (cor[1] - cor[2]) / Math.max(1, cor[0]))
  if (amarelo <= 0) return doMetal
  const vezes = (f: number): Rgb => [cor[0] * f, cor[1] * f, cor[2] * f]
  const mistura = (a: Rgb, b: Rgb, q: number): Rgb => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]
  const paradas: readonly (readonly [number, Rgb])[] = [
    [0, mistura(vezes(0.42), ESCURO_DA_FORJA, 0.4)],
    [0.22, vezes(0.6)],
    [0.5, vezes(0.86)],
    [0.74, vezes(1.06)],
    [1, mistura(vezes(1.06), PALHA_CLARA, 0.3)],
  ]
  const tons = new Float32Array(doMetal.length)
  const degraus = doMetal.length / 3
  for (let i = 0; i < degraus; i += 1) {
    const t = i / (degraus - 1)
    let j = 1
    while (j < paradas.length - 1 && t > paradas[j][0]) j += 1
    const [de, corDe] = paradas[j - 1]
    const [ate, corAte] = paradas[j]
    const c = mistura(corDe, corAte, Math.min(1, Math.max(0, (t - de) / (ate - de))))
    for (let k = 0; k < 3; k += 1) tons[i * 3 + k] = doMetal[i * 3 + k] + (c[k] - doMetal[i * 3 + k]) * amarelo
  }
  return tons
}

function tonsDaMadeira(cor: Rgb): EscalaDeTons {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const velha = (i: 0 | 1 | 2): number => cor[i] + (cinza - cor[i]) * CINZA_DA_MADEIRA
  return tonsDe([velha(0), velha(1), velha(2)], TINTA_DA_MADEIRA, 0.3)
}

interface Tintas {
  readonly canos: Metal
  readonly madeira: EscalaDeTons
  readonly ferro: EscalaDeTons
}

// ---------- as pinturas ----------

/** A madeira: veio comprido em `ao`, rachas finas e a madeira cansada. `v` = de través no veio. */
function veio(tons: EscalaDeTons, ao: number, v: number, tom: number, s: Float32Array, p: Peca): void {
  const racha = ruido(ao * 0.034 + p.sv, v * 0.62 + p.su)
  const t = tom + pincelada(ao * 1.2, v * 2.1, p) * 0.95 + ruido(ao * 0.07 + p.su, v * 1.5 + p.sv) * 0.09 - 0.2 * passoSuave(0.27, 0.34, racha)
  tingir(s, tons, t)
}

/** O ferro batido, com a ferrugem que escorre para baixo (`desce` cresce para baixo). */
function ferroGasto(tons: EscalaDeTons, ao: number, desce: number, tom: number, ferrugem: number, s: Float32Array, p: Peca): void {
  tingir(s, tons, tom + batida(ao * 1.5, desce * 1.5, p))
  sujar(s, FERRUGEM, ferrugem * escorrido(ao * 1.4, desce * 2, 0.4, p))
}

// ---------- as rodas ----------

/**
 * Uma roda de oito raios. De través na 3/4 a face fica de frente, redonda, e os vãos entre os raios ficam vazados: vê-se
 * por eles a carreta e o chão. De cima, ou de perfil, ela é a banda de ferro com o cubo saindo dos dois lados.
 */
function porARoda(q: Praca, lado: 1 | -1, t: Tintas, semente: number): void {
  const { raio, dentro, largura, aro, cubo, sai } = RODA
  const e = novoEixo(q.olhar, lugar(q, RODA.ao, lado * dentro, raio), rumo(q, 0, lado, 0))
  const banda: Metal = { tons: t.ferro, brilho: 0.72, ferrugem: 0.3 }
  const madeira: Metal = { tons: t.madeira, brilho: 0.5, ferrugem: 0 }
  const tampa = (de: number, ate: number): void =>
    porOTorneado(q, e, [{ de, ate, r0: 2.6, r1: 2.3 }], { tons: t.ferro, brilho: 0.8, ferrugem: 0.2 }, semente + 8, { altura: 1, forca: 0.3 })
  if (Math.abs(e.D[0]) < 0.5) {
    porOTorneado(q, e, [{ de: 0, ate: largura, r0: raio, r1: raio }], banda, semente, { altura: 4, forca: 0.3 })
    porOTorneado(q, e, [{ de: -3, ate: largura + sai, r0: cubo, r1: cubo * 0.9 }], madeira, semente + 6, { altura: 2, forca: 0.3 })
    tampa(largura + sai - 0.6, largura + sai + 0.8)
    return
  }
  const naFrente = e.D[0] > 0
  const [cx, cy] = doEixoNaTela(e, naFrente ? largura : 0)
  const [fx, fy] = doEixoNaTela(e, naFrente ? 0 : largura)
  const [lx, ly] = aparece(q.olhar, e.L)
  const [ux, uy] = aparece(q.olhar, e.U)
  const det = lx * uy - ly * ux
  const [, luzL, luzU] = e.luz
  const casca = tronco(e, 0, largura, raio, raio)
  // O aro: a banda inteira menos o vão que atravessa a roda de uma face à outra.
  const aroForma: Forma = { b: casca.b, d: (x, y) => Math.max(casca.d(x, y), FURO_DA_RODA - Math.max(modulo(x - cx, y - cy), modulo(x - fx, y - fy))) }
  por(q, aroForma, (X, Y, s, p) => {
    const dx = X - cx
    const dy = Y - cy
    const l = (dx * uy - dy * ux) / det
    const u = (dy * lx - dx * ly) / det
    const r = modulo(l, u)
    const paraALuz = (l * luzL + u * luzU) / Math.max(r, 0.5)
    if (r > raio + 0.05) {
      // A banda vista por cima, gasta de rodar: clara no alto.
      ferroGasto(t.ferro, l, -u, 0.36 + 0.1 * paraALuz, 0.25, s, p)
      return
    }
    if (r > raio - aro) {
      ferroGasto(t.ferro, l, -u, 0.26 + 0.12 * paraALuz, 0.35, s, p)
      return
    }
    const volta = Math.atan2(u, l)
    if (r > FURO_DA_RODA) {
      // A camba: oito pedaços de madeira, com a emenda escura entre eles e o veio dando a volta.
      const pedaco = (volta / Math.PI) * 4 + 0.3
      const daEmenda = Math.abs(pedaco - Math.round(pedaco)) * (Math.PI / 4) * r
      veio(t.madeira, volta * r, r * 2, 0.3 + 0.1 * paraALuz - 0.16 * passoSuave(0.9, 0.2, daEmenda), s, p)
      return
    }
    // O lado de dentro da camba, visto pelo vão: no escuro.
    veio(t.madeira, volta * 12, r, 0.1, s, p)
  }, { bisel: 0.7, contorno: 0.3, semente, projeta: projetada(3.4, 0.3, 1.4) })
  // Os raios e o cubo, numa peça só: o vão entre eles fica vazio.
  const raiosForma: Forma = {
    b: [cx - FURO_DA_RODA - 1, cy - FURO_DA_RODA - 1, cx + FURO_DA_RODA + 1, cy + FURO_DA_RODA + 1],
    d(X, Y) {
      const dx = X - cx
      const dy = Y - cy
      const r = modulo(dx, dy)
      let reta = Infinity
      for (let i = 0; i < 4; i += 1) {
        const d = Math.abs(dx * SENO_DO_RAIO[i] - dy * COSSENO_DO_RAIO[i])
        if (d < reta) reta = d
      }
      const meia = 1.15 + 0.7 * passoSuave(FURO_DA_RODA, cubo, r)
      return Math.min(Math.max(reta - meia, r - FURO_DA_RODA - 0.8), r - cubo)
    },
  }
  por(q, raiosForma, (X, Y, s, p) => {
    const dx = X - cx
    const dy = Y - cy
    const r = modulo(dx, dy)
    if (r < cubo) {
      // A cabeça do cubo: o topo da madeira, com os anéis, e a tampa de ferro no meio.
      if (r < 2.6) {
        ferroGasto(t.ferro, dx, dy, 0.3 - 0.05 * (dx + dy) * 0.3, 0.3, s, p)
        return
      }
      tingir(s, t.madeira, 0.24 - 0.025 * (dx + dy) + ruido(r * 1.6 + p.su, 2.3) * 0.08)
      return
    }
    let melhor = 0
    let corte = Infinity
    for (let i = 0; i < 4; i += 1) {
      const c = dx * SENO_DO_RAIO[i] - dy * COSSENO_DO_RAIO[i]
      if (Math.abs(c) < Math.abs(corte)) {
        corte = c
        melhor = i
      }
    }
    const meia = 1.15 + 0.7 * passoSuave(FURO_DA_RODA, cubo, r)
    const deLado = Math.max(-1, Math.min(1, corte / meia))
    veio(t.madeira, r * 1.4 + melhor * 9, corte, 0.27 + 0.2 * deLado * LUZ_DO_RAIO[melhor] - 0.08 * deLado * deLado, s, p)
  }, { bisel: 0.5, contorno: 0.3, semente: semente + 2 })
  // O cubo sai da face para quem olha, com a tampa de ferro na ponta.
  if (naFrente) {
    porOTorneado(q, e, [{ de: largura - 0.5, ate: largura + sai, r0: cubo, r1: cubo * 0.9 }], madeira, semente + 6, { altura: 2, forca: 0.3 })
    tampa(largura + sai - 0.6, largura + sai + 0.8)
  } else porOTorneado(q, e, [{ de: -3, ate: 0.5, r0: cubo * 0.9, r1: cubo }], madeira, semente + 6, { altura: 2, forca: 0.3 })
}

/** O eixo das rodas, de ferro, que atravessa os flancos. */
function porOEixo(q: Praca, t: Tintas, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, RODA.ao, -RODA.dentro, RODA.raio), rumo(q, 0, 1, 0))
  porOTorneado(q, e, [{ de: 0, ate: RODA.dentro * 2, r0: 2.6, r1: 2.6 }], { tons: t.ferro, brilho: 0.7, ferrugem: 0.3 }, semente, { altura: 4, forca: 0.3 })
}

// ---------- a carreta ----------

/** Uma face de madeira por cima de quatro ou mais cantos; o veio corre no rumo `veioEm` ('ao' ou 'z'). */
function faceDeMadeira(q: Praca, t: Tintas, cantos: readonly Vetor[], dentro: Vetor, veioEm: 'ao' | 'z', semente: number, o: PecaNaVista['o'] = {}): void {
  const pintura: PinturaDaChapa = (ao, a, z, luz, s, p) => {
    const gasto = 0.05 * passoSuave(0.6, 0.9, ruido(ao * 0.09 + p.su, z * 0.09 + a * 0.05))
    if (veioEm === 'ao') veio(t.madeira, ao, z + a, luz - 0.06 + gasto, s, p)
    else veio(t.madeira, z * 1.3, ao + a, luz - 0.08 + gasto, s, p)
  }
  porAFace(q, cantos, dentro, pintura, { contorno: 0.32, semente, ...o })
}

/** Um flanco: a chapa grossa de madeira em pé, com o alto em arco onde assenta o munhão. */
function porOFlanco(q: Praca, t: Tintas, lado: 1 | -1, semente: number): void {
  const [aDentro, aFora] = [lado * FLANCO.dentro, lado * FLANCO.fora]
  const perfil = (a: number): Vetor[] => [[PERFIL_DO_FLANCO[0][0], a, FLANCO.pe], [PERFIL_DO_FLANCO[3][0], a, FLANCO.pe], ...[...PERFIL_DO_FLANCO].reverse().map(([ao, z]): Vetor => [ao, a, z])]
  const meio: Vetor = [-6, lado * (FLANCO.dentro + FLANCO.fora) * 0.5, 20]
  const sombra = { projeta: projetada(3, 0.32, 1.2) }
  faceDeMadeira(q, t, perfil(aFora), meio, 'ao', semente, sombra)
  faceDeMadeira(q, t, perfil(aDentro), meio, 'ao', semente + 1)
  const [tras, frente] = [PERFIL_DO_FLANCO[0], PERFIL_DO_FLANCO[3]]
  faceDeMadeira(q, t, [[tras[0], aDentro, FLANCO.pe], [tras[0], aFora, FLANCO.pe], [tras[0], aFora, tras[1]], [tras[0], aDentro, tras[1]]], meio, 'z', semente + 2)
  faceDeMadeira(q, t, [[frente[0], aDentro, FLANCO.pe], [frente[0], aFora, FLANCO.pe], [frente[0], aFora, frente[1]], [frente[0], aDentro, frente[1]]], meio, 'z', semente + 3)
  for (let i = 0; i < PERFIL_DO_FLANCO.length - 1; i += 1) {
    const [[ao0, z0], [ao1, z1]] = [PERFIL_DO_FLANCO[i], PERFIL_DO_FLANCO[i + 1]]
    faceDeMadeira(q, t, [[ao0, aDentro, z0], [ao1, aDentro, z1], [ao1, aFora, z1], [ao0, aFora, z0]], meio, 'ao', semente + 4 + i, { bisel: 0.6, ...sombra })
  }
  // As duas cavilhas de ferro que atravessam o flanco, do lado de fora.
  for (const [ao, z] of [[-17, 17], [9, 15]] as const) porOParafuso(q, [ao, aFora, z], [0, lado, 0], 1.5, t.ferro, semente + (ao > 0 ? 11 : 10))
}

/** O munhão de um lado: o pino de ferro da ponta da barra do meio até fora do flanco. */
function porOMunhao(q: Praca, t: Tintas, lado: 1 | -1, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, MUNHAO.ao, lado * BARRA.lado, MUNHAO.z), rumo(q, 0, lado, 0))
  const ferro: Metal = { tons: t.ferro, brilho: 0.82, ferrugem: 0.35 }
  porOTorneado(q, e, [{ de: 0, ate: MUNHAO.sai - BARRA.lado, r0: MUNHAO.raio, r1: MUNHAO.raio }, { de: MUNHAO.sai - BARRA.lado - 1.1, ate: MUNHAO.sai - BARRA.lado + 0.4, r0: 3.1, r1: 2.9, anel: true }], ferro, semente, { altura: 2, forca: 0.32 })
}

/** A travessa entre os flancos, onde a flecha se prende. */
function porATravessa(q: Praca, t: Tintas, semente: number): void {
  const ao: DeAte = [TRAVESSA.de, TRAVESSA.ate]
  const a: DeAte = [-FLANCO.dentro, FLANCO.dentro]
  porAFrente(q, ao, a, [TRAVESSA.baixo, TRAVESSA.alto], (x, y, z, s, p) => veio(t.madeira, y, z + x, 0.16, s, p), { contorno: 0.3, semente })
  porOTampo(q, ao, a, TRAVESSA.alto, (x, y, _z, s, p) => veio(t.madeira, y, x, 0.3, s, p), { bisel: 0.8, contorno: 0.3, semente: semente + 1 })
}

/** A flecha: a viga que desce da travessa até o chão, com a sapata de ferro e a argola de reboque na ponta. */
function porAFlecha(q: Praca, t: Tintas, ponta: number, semente: number): void {
  const { meia, frente, alto, grossa } = FLECHA
  const baixo = alto - grossa
  const naPonta = grossa * 0.95
  const dentro: Vetor = [(frente + ponta) / 2, 0, 6]
  const face = (cantos: readonly Vetor[], veioEm: 'ao' | 'z', i: number, o: PecaNaVista['o'] = {}): void => faceDeMadeira(q, t, cantos, dentro, veioEm, semente + i, o)
  face([[ponta, -meia, 0], [frente, -meia, baixo], [frente, -meia, alto], [ponta, -meia, naPonta]], 'ao', 0)
  face([[ponta, meia, 0], [frente, meia, baixo], [frente, meia, alto], [ponta, meia, naPonta]], 'ao', 1)
  face([[ponta, -meia, 0], [ponta, meia, 0], [ponta, meia, naPonta], [ponta, -meia, naPonta]], 'z', 2)
  face([[ponta, -meia, naPonta], [frente, -meia, alto], [frente, meia, alto], [ponta, meia, naPonta]], 'ao', 3, { bisel: 0.8, projeta: projetada(2.5, 0.32, 1) })
  // A sapata: a chapa de ferro dobrada na ponta, com dois cravos.
  const subida = (alto - naPonta) / (frente - ponta)
  const zDe = (ao: number): number => naPonta + (ao - ponta) * subida + 0.3
  const pintura: PinturaDaChapa = (ao, a, z, luz, s, p) => ferroGasto(t.ferro, ao + a, -z, luz - 0.08, 0.45, s, p)
  porAFace(q, [[ponta - 0.4, -meia - 0.4, zDe(ponta)], [ponta + 7, -meia - 0.4, zDe(ponta + 7)], [ponta + 7, meia + 0.4, zDe(ponta + 7)], [ponta - 0.4, meia + 0.4, zDe(ponta)]], dentro, pintura, { contorno: 0.3, semente: semente + 5 })
  for (const a of [-2.8, 2.8]) porOParafuso(q, [ponta + 4.6, a, zDe(ponta + 4.6)], [0, 0, 1], 0.9, t.ferro, semente + (a > 0 ? 7 : 6))
  // A argola de reboque, deitada em cima da ponta.
  const onde = lugar(q, ponta + 2.4, 0, zDe(ponta + 2.4) + 0.8)
  por(q, argola(q.olhar, onde, [0, 0, 1], 2.6, 0.9), (X, Y, s, p) => ferroGasto(t.ferro, X, Y, 0.36, 0.3, s, p), { bisel: 0.8, contorno: 0.32, semente: semente + 9, projeta: projetada(1, 0.34, 0.6) })
}

/** A manivela do flanco do sul: o eixinho, o braço de ferro e o punho de madeira, que gira na mão. */
function porAManivela(q: Praca, t: Tintas, semente: number): void {
  const ferro: Metal = { tons: t.ferro, brilho: 0.8, ferrugem: 0.35 }
  const eixinho = novoEixo(q.olhar, lugar(q, MANIVELA.ao, FLANCO.fora - 0.5, MANIVELA.z), rumo(q, 0, 1, 0))
  porOTorneado(q, eixinho, [{ de: 0, ate: MANIVELA.sai - FLANCO.fora + 1, r0: 1.5, r1: 1.4 }, { de: -0.2, ate: 1, r0: 2.6, r1: 2.6, anel: true }], ferro, semente, { altura: 2, forca: 0.32 })
  const [aoBraco, zBraco] = MANIVELA.desce
  const de = lugar(q, MANIVELA.ao, MANIVELA.sai, MANIVELA.z)
  const ate = lugar(q, aoBraco, MANIVELA.sai, zBraco)
  const braco = novoEixo(q.olhar, de, [ate[0] - de[0], ate[1] - de[1], ate[2] - de[2]])
  porOTorneado(q, braco, [{ de: -1.2, ate: modulo(modulo(ate[0] - de[0], ate[1] - de[1]), ate[2] - de[2]) + 1.2, r0: 1.25, r1: 1.1 }], ferro, semente + 3, { altura: 3, forca: 0.32 })
  const punho = novoEixo(q.olhar, lugar(q, aoBraco, MANIVELA.sai, zBraco), rumo(q, 0, 1, 0))
  // O punho, alisado pela mão: mais claro e sem veio aberto.
  porOTorneado(q, punho, [{ de: 0, ate: MANIVELA.punho - MANIVELA.sai, r0: 1.7, r1: 1.95, tom: 0.06 }], { tons: t.madeira, brilho: 0.66, ferrugem: 0 }, semente + 5, { altura: 3, forca: 0.32 })
  porOTorneado(q, punho, [{ de: MANIVELA.punho - MANIVELA.sai - 0.3, ate: MANIVELA.punho - MANIVELA.sai + 0.9, r0: 1.4, r1: 1.2 }], ferro, semente + 7, { altura: 3, forca: 0.3 })
}

// ---------- o bloco dos canos ----------

interface CanoDoBloco {
  readonly coluna: number
  readonly deCima: boolean
  readonly a: number
  readonly z: number
  readonly comprimento: number
}

/** O comprimento de cada cano: a escada desce do norte para o sul, e o de baixo é um degrau mais curto que o de cima. */
function comprimento(coluna: number, deCima: boolean): number {
  return MAIS_LONGO - (coluna * 2 + (deCima ? 0 : 1)) * DEGRAU_DA_ESCADA
}

const CANOS: readonly CanoDoBloco[] = CANO.colunas.flatMap((a, coluna) =>
  [false, true].map((deCima): CanoDoBloco => ({ coluna, deCima, a, z: deCima ? CANO.cima : CANO.baixo, comprimento: comprimento(coluna, deCima) })),
)

/** Amassados de quem caiu de cima do bloco, em três canos só: (coluna, de cima, onde, ângulo, raio). */
const MOSSAS_DOS_CANOS: readonly (readonly [number, boolean, Mossa])[] = [
  [1, true, [30, -0.3, 1.8]],
  [3, true, [41, 0.5, 1.5]],
  [5, false, [22, 0.9, 1.6]],
]

function gomosDoCano(L: number): Gomo[] {
  return [
    { de: 0, ate: 3.4, r0: 4, r1: 4, anel: true },
    { de: 3.2, ate: L - 3.6, r0: CANO.raio, r1: CANO.raio * 0.9 },
    { de: L - 3.8, ate: L, r0: 3.8, r1: 3.75, anel: true },
  ]
}

function porOCano(q: Praca, t: Tintas, c: CanoDoBloco, semente: number): void {
  const e = novoEixo(q.olhar, lugar(q, CANO.comeca, c.a, c.z), rumo(q, 1, 0, 0))
  const mossas = MOSSAS_DOS_CANOS.filter(([coluna, deCima]) => coluna === c.coluna && deCima === c.deCima).map(([, , m]) => m)
  const metal: Metal = { ...t.canos, mossas, fogo: { em: c.comprimento, alcance: 11, forca: 0.6 } }
  porOTorneado(q, e, gomosDoCano(c.comprimento), metal, semente, { altura: 3, forca: 0.34 })
  porOFuro(q, e, c.comprimento, CANO.alma, metal.tons, semente + 5)
  if (Math.abs(e.D[0]) < BOCA.deLado) porABocaDeLado(q, e, c.comprimento, metal.tons, semente + 6)
}

/**
 * A boca do cano de través para quem olha (de cima, e na 3/4 com a boca para o lado): a face da boca virada um pouco para
 * cima, o aro de latão com a beira de cima acesa e a fuligem, e o furo escuro da alma, que desce até a parede de lá.
 */
function porABocaDeLado(q: Praca, e: Eixo, em: number, tons: EscalaDeTons, semente: number): void {
  const virada: Vetor = [e.F[0] + BOCA.tomba * e.U[0], e.F[1] + BOCA.tomba * e.U[1], e.F[2] + BOCA.tomba * e.U[2]]
  const boca = novoEixo(q.olhar, noEspaco(e, em - 0.3, 0, 0), virada)
  const face = secao(boca, 0, BOCA.face)
  if (face === null) return
  const [cx, cy] = doEixoNaTela(boca, 0)
  por(q, face, (X, Y, s, p) => {
    // A beira de cima (para a luz) acesa; a de baixo, no escuro da boca.
    const paraALuz = -((X - cx) * 0.62 + (Y - cy) * 0.48) / BOCA.face
    tingir(s, tons, 0.4 + 0.24 * paraALuz + ruido(X * 0.9 + p.su, Y * 0.9 + p.sv) * 0.06)
    sujar(s, FULIGEM, 0.3)
  }, { bisel: 0.5, contorno: 0.32, semente })
  porOFuro(q, boca, 0, CANO.alma, tons, semente + 1)
}

/** As barras de ferro que abraçam o bloco: a frente (só na 3/4) e o tampo, juntas ou separadas. */
function porAsBarras(q: Praca, t: Tintas, partes: 'frente' | 'tampo' | 'tudo', semente: number): void {
  const a: DeAte = [-BARRA.lado, BARRA.lado]
  BARRAS.forEach((s, i) => {
    const centro = CANO.comeca + s
    const ao: DeAte = [centro - BARRA.meia, centro + BARRA.meia]
    if (partes !== 'tampo')
      porAFrente(q, ao, a, [BARRA.de, BARRA.ate], (x, y, z, s2, p) => ferroGasto(t.ferro, x + y, BARRA.ate - z, 0.22, 0.55, s2, p), { contorno: 0.3, semente: semente + i * 10 })
    if (partes === 'frente') return
    porOTampo(q, ao, a, BARRA.ate, (x, y, _z, s2, p) => ferroGasto(t.ferro, y, x, 0.34, 0.3, s2, p), { bisel: 0.6, contorno: 0.3, semente: semente + i * 10 + 1, projeta: projetada(1.4, 0.36, 0.8) }, 0.4)
    for (const lado of [-1, 1]) porOParafuso(q, [centro, lado * (BARRA.lado - 2.2), BARRA.ate], [0, 0, 1], 1.15, t.ferro, semente + i * 10 + 3 + lado)
    if (i === 1) {
      // A massa de mira: a lâmina em pé na barra do meio.
      const lamina: DeAte = [centro - 0.8, centro + 0.8]
      porAFrente(q, lamina, [-0.7, 0.7], [BARRA.ate, MASSA.alto], (_x, _y, _z, s2, p) => ferroGasto(t.ferro, 0, 0, 0.3, 0.2, s2, p), { contorno: 0.3, semente: semente + 7 })
      porOTampo(q, lamina, [-0.7, 0.7], MASSA.alto, (_x, _y, _z, s2) => tingir(s2, t.ferro, 0.42), { contorno: 0.3, semente: semente + 8, projeta: projetada(1.2, 0.34, 0.6) })
    }
  })
}

/** O cepo da culatra: o bloco de madeira, a canaleta de pólvora com os seis ouvidos e a trave de mira. */
function porOCepo(q: Praca, t: Tintas, semente: number): void {
  const ao: DeAte = [CEPO.de, CEPO.ate]
  const a: DeAte = [-CEPO.lado, CEPO.lado]
  porAFrente(q, ao, a, [CEPO.baixo, CEPO.alto], (x, y, z, s, p) => veio(t.madeira, z * 1.2, x + y, 0.17, s, p), { contorno: 0.32, semente })
  porOTampo(q, ao, a, CEPO.alto, (x, y, _z, s, p) => {
    const daCanaleta = Math.abs(x - CANALETA.ao)
    const soprado = passoSuave(6, 0.5, daCanaleta) * (0.6 + 0.4 * ruido(y * 0.3 + p.su, x * 0.2))
    if (daCanaleta < CANALETA.meia && Math.abs(y) < CANALETA.lado) {
      let ouvido = 9
      for (const coluna of CANO.colunas) ouvido = Math.min(ouvido, modulo(x - CANALETA.ao, y - coluna))
      tingir(s, t.ferro, 0.1 + 0.08 * (x - CANALETA.ao) / CANALETA.meia - 0.1 * passoSuave(0.9, 0.4, ouvido) + batida(y * 2, x * 2, p) * 0.4)
      sujar(s, FULIGEM, 0.45)
      return
    }
    veio(t.madeira, y, x * 1.6, 0.33 + 0.04 * passoSuave(2, 0.3, CEPO.ate - x), s, p)
    sujar(s, FULIGEM, 0.42 * soprado)
  }, { bisel: 1, contorno: 0.32, semente: semente + 1, projeta: projetada(3, 0.34, 1.2) }, 0.8)
  // A trave de mira: dois postes, a barra por cima e o entalhe no meio dela.
  const ferro: Metal = { tons: t.ferro, brilho: 0.8, ferrugem: 0.3 }
  for (const lado of [-1, 1]) {
    const poste = novoEixo(q.olhar, lugar(q, TRAVE.ao, lado * TRAVE.meia, CEPO.alto - 0.5), [0, 0, 1])
    porOTorneado(q, poste, [{ de: 0, ate: TRAVE.alto - CEPO.alto + 0.5, r0: 0.95, r1: 0.85 }], ferro, semente + 4 + lado, { altura: 3, forca: 0.32 })
  }
  for (const lado of [-1, 1]) {
    const barra = novoEixo(q.olhar, lugar(q, TRAVE.ao, lado * 0.9, TRAVE.alto), rumo(q, 0, lado, 0))
    porOTorneado(q, barra, [{ de: 0, ate: TRAVE.meia + 0.4, r0: 1.05, r1: 1.05 }], ferro, semente + 8 + lado, { altura: 2.5, forca: 0.32 })
  }
  const entalhe = novoEixo(q.olhar, lugar(q, TRAVE.ao, -1.6, TRAVE.alto - 1.6), rumo(q, 0, 1, 0))
  porOTorneado(q, entalhe, [{ de: 0, ate: 3.2, r0: 0.9, r1: 0.9, tom: -0.08 }], ferro, semente + 11, { altura: 2, forca: 0.3 })
}

/** O bloco inteiro, na ordem certa para cada vista. */
function porOBloco(q: Praca, t: Tintas, semente: number): void {
  const { deTraves } = ladosDaTela(q)
  const aoComprido = q.olhar === 1 && !deTraves
  // Na 3/4, com a boca para quem olha, o cepo fica no fundo; com a boca para lá, ele fica na frente de tudo.
  const cepoAtras = aoComprido && q.uy > 0
  if (cepoAtras) porOCepo(q, t, semente + 300)
  if (aoComprido) porAsBarras(q, t, 'frente', semente + 200)
  const fundura = (c: CanoDoBloco): number => {
    const [, y] = lugar(q, CANO.comeca + c.comprimento / 2, c.a, c.z)
    return q.olhar * y + c.z
  }
  const fila = [...CANOS].sort((x, y) => fundura(x) - fundura(y))
  for (const c of fila) porOCano(q, t, c, semente + c.coluna * 20 + (c.deCima ? 10 : 0))
  porAsBarras(q, t, aoComprido ? 'tampo' : 'tudo', semente + 200)
  if (!cepoAtras) porOCepo(q, t, semente + 300)
}

// ---------- a peça ----------

/** A carreta com o bloco, na ordem em que cada vista os empilha. */
function porOConjunto(q: Praca, t: Tintas, ponta: number): void {
  const { deTraves, sul } = ladosDaTela(q)
  const norte: 1 | -1 = sul === 1 ? -1 : 1
  const roda = (lado: 1 | -1): void => porARoda(q, lado, t, 71000 + (lado + 1) * 20)
  const flanco = (lado: 1 | -1): void => {
    porOFlanco(q, t, lado, 71100 + (lado + 1) * 20)
    porOMunhao(q, t, lado, 71150 + (lado + 1) * 10)
  }
  if (q.olhar === 1 && deTraves) {
    if (norte === 1) porAManivela(q, t, 71500)
    roda(norte)
    porOEixo(q, t, 71060)
    porAFlecha(q, t, ponta, 71200)
    porATravessa(q, t, 71250)
    flanco(norte)
    porOBloco(q, t, 71300)
    flanco(sul)
    roda(sul)
    if (sul === 1) porAManivela(q, t, 71500)
    return
  }
  // De cima, ou na 3/4 ao comprido: a manivela fica atrás da roda quando a boca vem para quem olha.
  const manivelaAtras = q.olhar === 1 && q.uy > 0
  if (manivelaAtras) porAManivela(q, t, 71500)
  roda(-1)
  roda(1)
  porOEixo(q, t, 71060)
  const flechaNaFrente = q.olhar === 1 && q.uy < 0
  if (!flechaNaFrente) {
    porAFlecha(q, t, ponta, 71200)
    porATravessa(q, t, 71250)
  }
  flanco(-1)
  flanco(1)
  porOBloco(q, t, 71300)
  if (flechaNaFrente) {
    porATravessa(q, t, 71250)
    porAFlecha(q, t, ponta, 71200)
  }
  if (!manivelaAtras) porAManivela(q, t, 71500)
}

/** O retângulo arrastado do pé até a altura `z`, para onde a sombra cai. */
function arrastado([x0, y0, x1, y1]: Caixa, z: number): Forma {
  const [dx, dy] = [SOMBRA_X * z, SOMBRA_Y * z]
  return poligono([[x0, y0], [x1, y0], [x1 + dx, y0 + dy], [x1 + dx, y1 + dy], [x0 + dx, y1 + dy], [x0, y1]])
}

/** As sombras no chão: o pé das rodas e da flecha, a carreta, e o bloco com a escada das bocas, lá no alto. */
function sombrasDoOrgao(p: Planta, k: number, ponta: number): Sombra[] {
  const sombras: Sombra[] = []
  for (const lado of [-1, 1]) {
    const a: DeAte = lado > 0 ? [RODA.dentro, RODA.dentro + RODA.largura] : [-RODA.dentro - RODA.largura, -RODA.dentro]
    const [x0, y0, x1, y1] = naPlanta(p, [RODA.ao - 4, RODA.ao + 4], a)
    sombras.push(contato(naEscala(caixa(x0, y0, x1, y1, 1.5), k), 0.46))
    sombras.push({ forma: naEscala(arrastado(naPlanta(p, [RODA.ao - RODA.raio, RODA.ao + RODA.raio], a), 24), k), z: 0, suave: 2 * k, forca: 0.2 })
  }
  const [x0, y0, x1, y1] = naPlanta(p, [ponta, ponta + 9], [-FLECHA.meia, FLECHA.meia])
  sombras.push(contato(naEscala(caixa(x0, y0, x1, y1, 2), k), 0.44))
  sombras.push({ forma: naEscala(arrastado(naPlanta(p, [ponta, TRAVESSA.ate], [-FLECHA.meia, FLECHA.meia]), 9), k), z: 0, suave: 1.8 * k, forca: 0.28 })
  sombras.push({ forma: naEscala(arrastado(naPlanta(p, [-26, 14], [-FLANCO.fora, FLANCO.fora]), 20), k), z: 0, suave: 2.6 * k, forca: 0.26 })
  // O bloco: a planta com a escada das bocas, caída de onde ele está.
  const planta: Ponto[] = [[CEPO.de, -BARRA.lado]]
  CANO.colunas.forEach((a, coluna) => {
    const fim = CANO.comeca + comprimento(coluna, true)
    planta.push([fim, coluna === 0 ? -BARRA.lado : a - 4], [fim, coluna === CANO.colunas.length - 1 ? BARRA.lado : a + 4])
  })
  planta.push([CEPO.de, BARRA.lado])
  const z = 30
  const caida = planta.map(([ao, a]): Ponto => {
    const [x, y] = lugar(p, ao, a, 0)
    return [x + SOMBRA_X * z, y + SOMBRA_Y * z]
  })
  sombras.push({ forma: naEscala(poligono(caida), k), z: 0, suave: 3.4 * k, forca: 0.34 })
  return sombras
}

/** O canhão órgão inteiro (sem versões). */
export const montarCanhaoOrgao: MontarMovel = (c, cena) => {
  const k = Math.min(c.w / LARGURA, c.h / ALTURA)
  const sobra = Math.max(0, c.w / k - LARGURA)
  const t: Tintas = {
    canos: { tons: tonsDosCanos(c.m.canos.rgb), brilho: 0.92, ferrugem: 0.06 },
    madeira: tonsDaMadeira(c.m.carreta.rgb),
    ferro: tonsDe(materialDaPeca('ferro').rgb),
  }
  const ponta = FLECHA.ponta - sobra
  montarNasDuasVistas(c, cena, (quartos) => {
    const [ux, uy] = naTela(quartos, 1, 0)
    const planta: Planta = { ux, uy, anda: sobra / 2 }
    return {
      pecas(olhar) {
        const pecas: PecaNaVista[] = []
        const q: Praca = { ...planta, k, pecas, olhar }
        porOConjunto(q, t, ponta)
        return pecas
      },
      sombras: sombrasDoOrgao(planta, k, ponta),
      corDoPiso: ESCURO_DA_FORJA,
    }
  })
}
