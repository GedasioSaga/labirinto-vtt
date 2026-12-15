/**
 * GUARDA-CORPO DE AÇO (14/12/2026): dois tubos finos, um acima do outro, em montantes aparafusados no chão por uma
 * sapata. Os montantes dobram para fora do meio para cima: é por isso que, de cima, os dois tubos aparecem lado a lado,
 * com o chão entre eles.
 *
 * A PRUMO: na 3/4, o lance que corre de pé na tela (vem para quem olha) é visto de ponta, e aquela dobra sairia como uma
 * diagonal entre dois tubos lado a lado, um emaranhado. Nele os montantes sobem retos do meio da sapata, com os dois
 * tubos no mesmo plano, e a ponta de baixo acaba num montante inteiro à vista. Já o lance deitado na tela tem sempre o
 * tubo de cima atrás. Os dois jeitos valem em qualquer giro: é assim que uma peça encosta na outra sem degrau.
 *
 * VERSÕES: `reto` (a primeira), `canto` (dois lances em L) e `quebrado` (o tubo de cima torcido para fora e um montante
 * faltando). MATERIAL: `ferro`.
 *
 * ESTICA: no comprimento, com montantes novos a cada 0,75 casa. Os montantes ficam no meio de cada vão, e não nas pontas:
 * em fileira, o passo entre eles continua o mesmo de uma peça para a outra. Cada ponta leva meia luva, que sozinha lê
 * como tampa e, encostada na vizinha, como uma luva inteira.
 *
 * O CANTO numa pegada baixa (3 x 0,3) tem o primeiro braço na metade esquerda dela, e o segundo desce do meio; numa
 * pegada alta (1,5 x 1,5), os dois braços enchem a pegada. Cada braço acaba num montante.
 *
 * AS DUAS VISTAS saem das mesmas peças no espaço: a peça lê `c.giro` e `c.vista`. Perfil:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 0.7 * G }`.
 */
import { hash } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { barraDeFerro, chapaRebitada, unitario } from './daTrelica/ferro'
import { sombraDaBarra } from './doCorpoEmPe/barras'
import type { Ponto3 } from './doCorpoEmPe/corpo'
import { comprimentoDe, novoVistoNoCano, pedacoDoCaminho, tuboNaTela } from './doFeixe/canoFino'
import { peleDaLuva, peleDeMetal, type CintaPorCima } from './doFeixe/peles'
import { assentar, degrau, enferrujar, PISO_DE_AMEIXA, pintarTom, puxar, tonsDoMetalVelho, type TonsDoMetal } from './doTubulao/chapa'
import { cadeia, type Ponto } from './formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type Sombra } from './motor'
import { montarNasDuasVistas, naTela, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

/** A pegada do desenho: 0,3 casa de largura. Acima de `PEGADA_ALTA` o canto enche a pegada. */
const LARGURA = 16.8
const PEGADA_ALTA = 40
/**
 * O tubo de cima e o do meio: quanto cada um está para fora do eixo (positivo = para fora), a altura e o raio. No lance a
 * prumo (`aPrumo`) os dois correm no mesmo plano, com só um fio do tubo do meio aparecendo ao lado, e o de cima vai mais
 * alto o que a inclinação do montante soma na tela: assim os montantes dos dois lances saem do mesmo tamanho.
 */
const DE_CIMA = { fora: 5.8, z: 39.2, raio: 2.1, aPrumo: { fora: 0, z: 45 } }
const DO_MEIO = { fora: -3.6, z: 20, raio: 1.9, aPrumo: { fora: -1.6, z: 20 } }
/** A sapata: meio comprimento, e de onde até onde ela vai para dentro e para fora do eixo. */
const SAPATA = { meia: 6.4, dentro: -7.9, fora: 4.8 }
const MEIO_DA_SAPATA = (SAPATA.dentro + SAPATA.fora) / 2
/** De um montante ao outro, e até onde o tubo corre antes de virar no canto. */
const PASSO_DOS_MONTANTES = 42
const RAIO_DA_CURVA = 11
/**
 * A sombra é mais comprida que a de verdade: num tubo tão fino é só ela que conta a altura. Neste tanto, a dos dois tubos
 * cai na mesma linha, um fio só, e as dos montantes descem até ela.
 */
const SOMBRA_COMPRIDA = 2.4
/** De quanto em quanto do tubo a dobra de um corrimão torcido se abre (px). */
const RAIO_DO_TORCIDO = 6

type Plano = readonly [number, number]

/** Um lance: o rumo dele na planta da peça e como a vista o mostra. */
interface Lance {
  readonly rumo: Plano
  /** Os montantes sobem retos, com os dois tubos no mesmo plano. */
  readonly aPrumo: boolean
  /** Para onde os montantes se abrem: 1 = para fora (a esquerda de quem segue o rumo), -1 = para dentro. */
  readonly lado: 1 | -1
}
type Olhada = (rumo: Plano) => Lance
const VISTO_DE_CIMA: Olhada = (rumo) => ({ rumo, aPrumo: false, lado: 1 })

/** Um montante: o pé dele no eixo do lance. */
interface Montante extends Lance {
  readonly em: Plano
  readonly falta?: boolean
}

/** Um tubo: o caminho dele, em quais pontas outra peça encosta, e se alguma ponta se rompeu. */
interface Corrimao {
  readonly caminho: readonly Ponto3[]
  readonly raio: number
  readonly emendas: readonly [boolean, boolean]
  readonly rota?: boolean
  readonly sorte: number
  /** Quanto as mãos poliram (0 a 1). */
  readonly polido: number
}

interface Desenho {
  readonly tubos: readonly Corrimao[]
  readonly montantes: readonly Montante[]
}

interface Obra {
  readonly k: number
  readonly olhar: Olhar
  readonly semente: number
  readonly girado: (p: Ponto3) => Ponto3
  readonly mat: MaterialDaPeca
  readonly tubo: TonsDoMetal
  readonly montante: TonsDoMetal
  readonly sapata: TonsDoMetal
}

/** O ponto que está a `fora` px do eixo de um lance, do lado de fora (a esquerda de quem segue o rumo). */
function deFora([x, y]: Plano, [ux, uy]: Plano, fora: number, z: number): Ponto3 {
  return [x + uy * fora, y - ux * fora, z]
}

function montantesDoLance(de: Plano, lance: Lance, comprido: number, k: number, falta = -1): Montante[] {
  const { rumo } = lance
  const n = Math.max(2, Math.round(comprido / (PASSO_DOS_MONTANTES * k)))
  return Array.from({ length: n }, (_, i) => {
    const t = ((i + 0.5) * comprido) / n
    return { ...lance, em: [de[0] + rumo[0] * t, de[1] + rumo[1] * t] as const, falta: i === falta }
  })
}

/** Os montantes de um braço do canto, do primeiro ao último (quanto cada um dista de `de`). */
function montantesDoBraco(de: Plano, lance: Lance, primeiro: number, ultimo: number, k: number): Montante[] {
  const { rumo } = lance
  const vaos = Math.max(1, Math.round((ultimo - primeiro) / (PASSO_DOS_MONTANTES * k)))
  return Array.from({ length: vaos + 1 }, (_, i) => {
    const t = primeiro + ((ultimo - primeiro) * i) / vaos
    return { ...lance, em: [de[0] + rumo[0] * t, de[1] + rumo[1] * t] as const }
  })
}

/** O caminho com cada quina aberta numa volta curta: tubo dobra, não quina. */
function comDobras(caminho: readonly Ponto3[], raio: number): Ponto3[] {
  const ate = (p: Ponto3, q: Ponto3): Ponto3 => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    const t = Math.min(0.48, raio / l)
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]
  }
  return caminho.flatMap((p, i) => {
    if (i === 0 || i === caminho.length - 1) return [p]
    const [a, b] = [ate(p, caminho[i - 1]), ate(p, caminho[i + 1])]
    return [0, 0.25, 0.5, 0.75, 1].map((t): Ponto3 => {
      const [u, v, w] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t]
      return [a[0] * u + p[0] * v + b[0] * w, a[1] * u + p[1] * v + b[1] * w, a[2] * u + p[2] * v + b[2] * w]
    })
  })
}

const TUBOS = [
  { ...DO_MEIO, polido: 0.2 },
  { ...DE_CIMA, polido: 1 },
] as const

/** Quanto um tubo está para fora do eixo naquele lance, e a que altura. */
function lugarDoTubo(t: Pick<typeof DE_CIMA, 'fora' | 'z' | 'aPrumo'>, lance: Lance): { readonly fora: number; readonly z: number } {
  const { fora, z } = lance.aPrumo ? t.aPrumo : t
  return { fora: fora * lance.lado, z }
}

const PARA_A_DIREITA: Plano = [1, 0]
const PARA_BAIXO: Plano = [0, 1]

function desenhoReto(c: ContextoDoMovel, k: number, olhada: Olhada): Desenho {
  const { hw, w } = c
  const lance = olhada(PARA_A_DIREITA)
  const em = (t: (typeof TUBOS)[number], x: number): Ponto3 => {
    const { fora, z } = lugarDoTubo(t, lance)
    return [x, -fora * k, z * k]
  }
  return {
    tubos: TUBOS.map((t, i) => ({ caminho: [em(t, -hw), em(t, hw)], raio: t.raio * k, emendas: [true, true], sorte: i + 1, polido: t.polido })),
    montantes: montantesDoLance([-hw, 0], lance, w, k),
  }
}

/** O canto: anda para a direita e desce. */
function desenhoDoCanto(c: ContextoDoMovel, k: number, olhada: Olhada): Desenho {
  const [primeiroLance, segundoLance] = [olhada(PARA_A_DIREITA), olhada(PARA_BAIXO)]
  const alta = c.h > PEGADA_ALTA
  const meia = (LARGURA / 2) * k
  const quina: Plano = alta ? [c.hw - meia, -c.hh + meia] : [0, 0]
  const [deitado, dePe] = alta ? [c.w - meia, c.h - meia] : [c.hw, c.hw]
  const curva = (t: (typeof TUBOS)[number]): Ponto3[] => {
    const [antes, depois] = [lugarDoTubo(t, primeiroLance), lugarDoTubo(t, segundoLance)]
    const [x, y] = [quina[0] + depois.fora * k, quina[1] - antes.fora * k]
    const r = Math.max(3, RAIO_DA_CURVA + t.fora * 0.5) * k
    const arco = Array.from({ length: 7 }, (_, i): Ponto3 => {
      const a = (i / 6) * (Math.PI / 2)
      const [nesteLance, noOutro] = [Math.sin(a), 1 - Math.cos(a)]
      // A altura muda no passo de quem vem para quem olha: de outro jeito o tubo faria um cotovelo na volta.
      const quanto = primeiroLance.aPrumo ? nesteLance : noOutro
      return [x - r + nesteLance * r, y + noOutro * r, (antes.z + (depois.z - antes.z) * quanto) * k]
    })
    return [[quina[0] - deitado, y, antes.z * k], ...arco, [x, quina[1] + dePe, depois.z * k]]
  }
  // Na ponta de cada braço, um montante com a sapata rente à borda; junto da quina, meio passo de cada lado dela.
  const [daPonta, daQuina] = [SAPATA.meia * k, (PASSO_DOS_MONTANTES / 2) * k]
  return {
    tubos: TUBOS.map((t, i) => ({ caminho: curva(t), raio: t.raio * k, emendas: [true, true], sorte: i + 4, polido: t.polido })),
    montantes: [
      ...montantesDoBraco([quina[0] - deitado, quina[1]], primeiroLance, daPonta, deitado - daQuina, k),
      ...montantesDoBraco(quina, segundoLance, daQuina, dePe - daPonta, k),
    ],
  }
}

/** Quebrado: falta o montante do meio para a direita; ali o tubo de cima rompeu e a ponta da esquerda torceu para fora. */
function desenhoQuebrado(c: ContextoDoMovel, k: number, olhada: Olhada): Desenho {
  const { hw, w } = c
  const lance = olhada(PARA_A_DIREITA)
  const n = Math.max(2, Math.round(w / (PASSO_DOS_MONTANTES * k)))
  const falta = Math.floor(n / 2)
  const passo = w / n
  const aqui = -hw + (falta + 0.5) * passo
  const antes = aqui - passo
  const [deCima, deBaixo] = [lugarDoTubo(DE_CIMA, lance), lugarDoTubo(DO_MEIO, lance)]
  const y = -deCima.fora * k
  const z = deCima.z * k
  const ponto = (x: number, dy: number, dz: number): Ponto3 => [x, y + dy * k, z + dz * k]
  const doMeio = deBaixo.z * k
  const yDoMeio = -deBaixo.fora * k
  return {
    tubos: [
      // O do meio aguentou, mas cedeu onde perdeu o apoio.
      {
        caminho: comDobras([[-hw, yDoMeio, doMeio], [antes + 4 * k, yDoMeio, doMeio], [aqui - 0.1 * passo, yDoMeio - 1 * k, doMeio - 2 * k], [aqui + passo - 4 * k, yDoMeio, doMeio], [hw, yDoMeio, doMeio]], 2 * RAIO_DO_TORCIDO * k),
        raio: DO_MEIO.raio * k,
        emendas: [true, true],
        sorte: 7,
        polido: 0.2,
      },
      { caminho: comDobras([[hw, y, z], ponto(aqui + passo * 0.8, 0, 0), ponto(aqui + passo * 0.5, 1.4, -4)], RAIO_DO_TORCIDO * k), raio: DE_CIMA.raio * k, emendas: [true, false], rota: true, sorte: 8, polido: 1 },
      { caminho: comDobras([[-hw, y, z], ponto(antes + passo * 0.24, 0, 0), ponto(antes + passo * 0.56, -5.4, -1.6), ponto(antes + passo * 0.82, -18, -9)], RAIO_DO_TORCIDO * k), raio: DE_CIMA.raio * k, emendas: [true, false], rota: true, sorte: 9, polido: 1 },
    ],
    montantes: montantesDoLance([-hw, 0], lance, w, k, falta),
  }
}

/** O tubo: a pele de metal, mais clara onde as mãos passam, e o corte escuro por dentro quando ele se rompeu. */
function tuboNaVista(o: Obra, t: Corrimao, cintas: readonly CintaPorCima[]): PecaNaVista {
  const { k, olhar, tubo: tons } = o
  const tela = tuboNaTela(t.caminho.map(o.girado), t.raio, olhar, t.emendas)
  const pele = peleDeMetal({ tubo: tela, tons, raio: t.raio, k, cintas, vizinhos: [], sorte: t.sorte + (o.semente % 97) * 0.37 })
  const visto = novoVistoNoCano()
  const fim = tela.comprimento
  return {
    forma: tela.forma,
    mat: o.mat,
    o: {
      bisel: 0,
      contorno: 0.38,
      metal: 0,
      semente: o.semente + t.sorte * 31,
      projeta: { dist: 2 * k, forca: 0.3, suave: 0.9 * k },
      textura: (u, v, X, Y, peca, s, escala) => {
        pele(u, v, X, Y, peca, s, escala)
        if (s[5] === 0) return
        tela.ler(X, Y, visto)
        if (t.rota === true && visto.passou > 0.3) {
          // A boca do tubo rompido: a beira em metal vivo e o escuro de dentro.
          pintarTom(tons, -0.2, s)
          puxar(s, tons.faixa, 0.5 * degrau(0.62, 0.95, Math.abs(visto.c)))
          assentar(s)
          return
        }
        // A mão gasta a tinta no alto do corrimão, em trechos: ali o ferro fica liso e claro.
        const gasto = t.polido * degrau(-0.16, 0.3, ruido((visto.s * 0.021) / k + t.sorte * 5.7 + peca.su, 4.2)) * degrau(0.6, 0.96, visto.lombo)
        if (gasto > 0.02) puxar(s, tons.faixa, 0.5 * gasto * visto.ganho)
        if (t.rota === true) {
          const daPonta = fim - visto.s
          enferrujar(s, 0.75 * degrau(13 * k, 2 * k, daPonta) * (0.8 + ruido(visto.s * 0.4, visto.c * 3)), 0.5, Math.max(0.1, visto.direta))
          puxar(s, tons.faixa, 0.6 * degrau(1.8 * k, 0.4 * k, daPonta))
        }
        assentar(s)
      },
    },
  }
}

/**
 * Uma luva num pedaço do tubo: na ponta de emendar ela é cortada na borda, sem contorno. Quando o tubo vem para quem olha,
 * a testa dela aparece, e o tubo (`daPele`) sai do meio dessa testa.
 */
function luvaNaVista(o: Obra, t: Corrimao, de: number, ate: number, engrossa: number, emendas: readonly [boolean, boolean], semente: number, daPele: PecaNaVista['o']['textura']): PecaNaVista {
  const { k, olhar } = o
  const raio = t.raio + engrossa * k
  const caminho = pedacoDoCaminho(t.caminho, de, ate).map(o.girado)
  const tela = tuboNaTela(caminho, raio, olhar, emendas)
  const pele = peleDaLuva(tela, o.sapata, raio, k, [])
  const visto = novoVistoNoCano()
  // A ponta que está mais perto de quem olha, e se ali o tubo acaba (a tampa) ou continua.
  const ultimo = caminho.length - 1
  const naPonta = caminho[ultimo][1] > caminho[0][1] ? ultimo : 0
  const [cx, cy] = [caminho[naPonta][0], caminho[naPonta][1] - olhar * caminho[naPonta][2]]
  const tampa = emendas[naPonta === 0 ? 0 : 1]
  return {
    forma: tela.forma,
    mat: o.mat,
    o: {
      bisel: 0,
      contorno: 0.38,
      metal: 0,
      semente,
      textura: (u, v, X, Y, peca, s, escala) => {
        if (tela.sobra(X, Y)) {
          s[5] = 0
          return
        }
        tela.ler(X, Y, visto)
        if (visto.passou <= 0.3) {
          pele(u, v, X, Y, peca, s, escala)
          return
        }
        const [dx, dy] = [X - cx, Y - cy]
        if (!tampa && Math.abs(dx) < t.raio && dy > -Math.sqrt(t.raio * t.raio - dx * dx)) {
          daPele?.(u, v, X, Y, peca, s, escala)
          return
        }
        pintarTom(o.sapata, tampa ? 0.16 - 0.1 * (dy / raio) : 0.02, s)
        assentar(s)
      },
    },
  }
}

/** A sapata de um montante: chapa no chão com quatro parafusos. Onde o montante falta, ficam o toco e a ferrugem. */
function sapataNaVista(o: Obra, m: Montante, i: number): PecaNaVista[] {
  const { k, olhar, girado } = o
  const torta = (hash(i, o.semente, 661) - 0.5) * 0.1
  const [ux, uy] = [m.rumo[0] * Math.cos(torta) - m.rumo[1] * Math.sin(torta), m.rumo[1] * Math.cos(torta) + m.rumo[0] * Math.sin(torta)]
  const em = (ao: number, fora: number, z = 0): Ponto3 => girado(deFora([m.em[0] + ux * ao * k, m.em[1] + uy * ao * k], [ux, uy], fora * m.lado * k, z * k))
  const { meia, dentro, fora } = SAPATA
  const contorno = [em(-meia + 1.4, fora, 1.6), em(meia - 1.4, fora, 1.6), em(meia, fora - 1.4, 1.6), em(meia, dentro, 1.6), em(-meia, dentro, 1.6), em(-meia, fora - 1.4, 1.6)]
  const faltou = m.falta === true
  // Um dos parafusos de vez em quando caiu, e fica o furo.
  const parafusos = [em(-4.2, 2.8, 1.6), em(4.2, 2.8, 1.6), em(-4.2, -6.2, 1.6), em(4.2, -6.2, 1.6)]
  const caiu = faltou ? 1 : hash(i, o.semente, 662) > 0.8 ? 0 : -1
  const chapa = chapaRebitada(
    { contorno, vira: [0, 0, 1], rebites: parafusos.filter((_, j) => j !== caiu), furos: parafusos.filter((_, j) => j === caiu), grossa: 1.6 * k, raioDoRebite: 1.35 * k },
    olhar,
    o.sapata,
    o.mat,
    { semente: o.semente + 400 + i, k, ferrugem: faltou ? 1.1 : 0.8 },
  )
  const doPe = m.aPrumo ? MEIO_DA_SAPATA : DO_MEIO.fora
  const toco = faltou ? [barraDeFerro({ a: em(0.4, doPe, 0), b: em(1.4, doPe - 0.4, 6.4), vira: unitario(girado([-uy, ux, 0.2])), larg: 3.6 * k, alto: 3 * k }, olhar, o.montante, o.mat, { semente: o.semente + 440 + i, k, ferrugem: 1.2, dasPontas: 7, claro: 0.8 })] : []
  return [...(chapa === null ? [] : [chapa]), ...toco]
}

/** A face larga do montante a prumo, virada para quem olha, como a dos montantes do lance deitado na tela. */
const DE_FRENTE = unitario([0, 0.9, 0.5])

/** As barras de um montante: as que o tubo do meio tapa e as que passam na frente dele. */
interface MontanteNaVista {
  readonly atras: readonly PecaNaVista[]
  readonly naFrente: readonly PecaNaVista[]
}

/**
 * O montante: sobe até o tubo do meio e dali dobra para fora até o de cima; no lance a prumo, segue reto. Ali, do tubo do
 * meio para cima ele está mais perto de quem olha que o tubo que chega por trás.
 */
function montanteNaVista(o: Obra, m: Montante, i: number): MontanteNaVista {
  if (m.falta === true) return { atras: [], naFrente: [] }
  const { k, olhar, girado } = o
  const em = (fora: number, z: number): Ponto3 => girado(deFora(m.em, m.rumo, fora * m.lado * k, z * k))
  const vira = unitario(girado([-m.rumo[1] * 0.9 * m.lado, m.rumo[0] * 0.9 * m.lado, 0.5]))
  const barra = (a: Ponto3, b: Ponto3, semente: number, claro: number, afastada?: number): PecaNaVista =>
    barraDeFerro({ a, b, vira: m.aPrumo ? DE_FRENTE : vira, larg: 3.7 * k, alto: 2.6 * k }, olhar, o.montante, o.mat, { semente: o.semente + semente + i, k, ferrugem: 0.8, dasPontas: 6, claro, afastada })
  const [pe, alto] = m.aPrumo ? [MEIO_DA_SAPATA, MEIO_DA_SAPATA] : [DO_MEIO.fora, DE_CIMA.fora]
  const ate = lugarDoTubo(DE_CIMA, m).z - 1
  const deBaixo = olhar === 1 ? [barra(em(pe, 1), em(pe, DO_MEIO.z), 500, 0.9)] : []
  const deCima = barra(em(pe, DO_MEIO.z), em(alto, ate), 540, 1, 2.6 * k)
  return m.aPrumo ? { atras: deBaixo, naFrente: [deCima] } : { atras: [...deBaixo, deCima], naFrente: [] }
}

/** Onde, andando pelo caminho de um tubo, ele passa pelo montante. */
function ondePassa(caminho: readonly Ponto3[], m: Montante): number {
  let [menor, onde, andou] = [Infinity, 0, 0]
  for (let i = 1; i < caminho.length; i += 1) {
    const [a, b] = [caminho[i - 1], caminho[i]]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(dx, dy, b[2] - a[2])
    const t = Math.min(1, Math.max(0, ((m.em[0] - a[0]) * dx + (m.em[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    const longe = Math.hypot(a[0] + dx * t - m.em[0], a[1] + dy * t - m.em[1])
    if (longe < menor) [menor, onde] = [longe, andou + l * t]
    andou += l
  }
  // O tubo rompido não chega a todos os montantes.
  return menor < 9 ? onde : -1
}

/** Onde cada montante prende o tubo, andando por ele. */
function ondePrende(d: Desenho, t: Corrimao): number[] {
  return d.montantes.filter((m) => m.falta !== true).map((m) => ondePassa(t.caminho, m)).filter((s) => s >= 0)
}

/**
 * O tubo do meio, cortado no último montante da ponta de um lance a prumo que vem para quem olha: inteiro, ele passaria
 * por cima da sapata e taparia o pé do montante. O de cima vai até a borda, onde encosta na peça vizinha.
 */
function ateOUltimoMontante(o: Obra, d: Desenho, t: Corrimao): Corrimao {
  const { caminho } = t
  const presos = ondePrende(d, t)
  const vem = (ponta: Ponto3, antes: Ponto3): boolean => {
    const [a, b] = [o.girado(ponta), o.girado(antes)]
    return Math.abs(a[0] - b[0]) < 0.1 * (a[1] - b[1])
  }
  if (o.olhar === 0 || presos.length === 0) return t
  const [n, sai] = [caminho.length, 2.6 * o.k]
  if (vem(caminho[n - 1], caminho[n - 2])) return { ...t, caminho: pedacoDoCaminho(caminho, 0, Math.max(...presos) + sai) }
  if (vem(caminho[0], caminho[1])) return { ...t, caminho: pedacoDoCaminho(caminho, Math.min(...presos) - sai, comprimentoDe(caminho)) }
  return t
}

function pecasDoGuardaCorpo(o: Obra, d: Desenho): PecaNaVista[] {
  const { k } = o
  const naOrdem = d.montantes.map((m, i) => ({ m, i, y: o.girado([m.em[0], m.em[1], 0])[1] })).sort((p, q) => p.y - q.y)
  const doTubo = (t: Corrimao, n: number): PecaNaVista[] => {
    const presos = ondePrende(d, t)
    const l = comprimentoDe(t.caminho)
    const cintas = [...presos.map((em) => ({ em, meia: 2.6 * k, z: t.raio + 0.8 * k })), ...t.emendas.flatMap((e, j) => (e ? [{ em: j === 0 ? 0 : l, meia: 3.4 * k, z: t.raio + 0.8 * k }] : []))]
    const tubo = tuboNaVista(o, t, cintas)
    const pele = tubo.o.textura
    return [
      tubo,
      ...presos.map((s, j) => luvaNaVista(o, t, s - 2.5 * k, s + 2.5 * k, 0.75, [false, false], o.semente + 600 + n * 40 + j, pele)),
      ...t.emendas.flatMap((e, j) => (e ? [luvaNaVista(o, t, j === 0 ? 0 : l - 3.6 * k, j === 0 ? 3.6 * k : l, 0.75, [j === 0, j === 1], o.semente + 700 + n * 4 + j, pele)] : [])),
    ]
  }
  const [doMeio, ...deCima] = d.tubos
  const montantes = naOrdem.map(({ m, i }) => montanteNaVista(o, m, i))
  const [tuboDoMeio, ...luvasDoMeio] = doTubo(ateOUltimoMontante(o, d, doMeio), 0)
  // De baixo para cima: as sapatas, os montantes com o tubo do meio por cima, e o corrimão.
  return [
    ...naOrdem.flatMap(({ m, i }) => sapataNaVista(o, m, i)),
    ...montantes.flatMap((m) => m.atras),
    tuboDoMeio,
    ...montantes.flatMap((m) => m.naFrente),
    ...luvasDoMeio,
    ...deCima.flatMap((t, i) => doTubo(t, i + 1)),
  ]
}

function sombrasDoGuardaCorpo(o: Obra, d: Desenho, simetrico: boolean): Sombra[] {
  const { k, girado } = o
  const alta = (p: Ponto3): Ponto3 => [p[0], p[1], p[2] * SOMBRA_COMPRIDA]
  // No reto deitado a sombra do tubo do meio cai em cima da do outro; desenhada também, ela dobraria em cada emenda da
  // fileira. A prumo elas caem separadas, e vão as duas, como as do canto.
  const soOCorrimao = simetrico && !d.montantes[0].aPrumo
  const dosTubos = (soOCorrimao ? d.tubos.filter((t) => t.polido > 0.5) : d.tubos).map((t): Sombra => {
    const chao = t.caminho.map((p): Ponto => {
      const [x, y, z] = alta(girado(p))
      return [x + SOMBRA_X * z, y + SOMBRA_Y * z]
    })
    // Cortada reta nas pontas: em fileira, a sombra de uma peça acaba onde começa a da outra.
    const fio = cadeia(chao, t.raio)
    const pontas = [[chao[1], chao[0]], [chao[chao.length - 2], chao[chao.length - 1]]].map(([a, b]) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return { x: b[0], y: b[1], ux: (b[0] - a[0]) / l, uy: (b[1] - a[1]) / l }
    })
    return { forma: { b: fio.b, d: (x, y) => pontas.reduce((d0, p) => Math.max(d0, (x - p.x) * p.ux + (y - p.y) * p.uy), fio.d(x, y)) }, z: 0, forca: t.polido > 0.5 ? 0.44 : 0.36, suave: 1.5 * k }
  })
  const dosMontantes = d.montantes.flatMap((m) => {
    const em = (fora: number, z: number): Ponto3 => alta(girado(deFora(m.em, m.rumo, fora * k, z * k)))
    const [deBaixo, deCima] = [lugarDoTubo(DO_MEIO, m), lugarDoTubo(DE_CIMA, m)]
    const meio = em(deBaixo.fora, m.falta === true ? 6 : deBaixo.z)
    return [sombraDaBarra(em(deBaixo.fora, 0), meio, 1.7 * k, 0.4), ...(m.falta === true ? [] : [sombraDaBarra(meio, em(deCima.fora, deCima.z), 1.7 * k, 0.4)])]
  })
  return [...dosTubos, ...dosMontantes]
}

function montarGuardaCorpo(c: ContextoDoMovel, cena: Cena, desenhar: (c: ContextoDoMovel, k: number, olhada: Olhada) => Desenho, simetrico: boolean): void {
  const k = c.h > PEGADA_ALTA ? 1 : c.h / LARGURA
  const semente = sementeDoObjeto(c) + c.variante * 1009
  const mat = c.m.ferro
  montarNasDuasVistas(c, cena, (quartos) => {
    // O reto é igual dos dois lados: em meia volta ele se espelha, e também de cima o tubo alto fica sempre atrás, com a sombra solta.
    const lado = simetrico && (quartos === 1 || quartos === 2) ? -1 : 1
    const girado = (q: Ponto3): Ponto3 => [...naTela(quartos, q[0], q[1] * lado), q[2]]
    const obra = (olhar: Olhar): Obra => ({ k, olhar, semente, girado, mat, tubo: tonsDoMetalVelho(mat, 1.26), montante: tonsDoMetalVelho(mat, 1.08), sapata: tonsDoMetalVelho(mat, 1.14) })
    const deCima = desenhar(c, k, VISTO_DE_CIMA)
    const daFrente = desenhar(c, k, (rumo) => {
      const aPrumo = Math.abs(girado([rumo[0], rumo[1], 0])[0]) < 0.5
      // Onde o lado de fora do lance cai na tela. Os montantes se abrem sempre para o mesmo: para trás ou, a prumo, para a direita.
      const [direita, desce] = girado([rumo[1], -rumo[0], 0])
      return { rumo, aPrumo, lado: (aPrumo ? direita < 0 : desce > 0) ? -1 : 1 }
    })
    // A sombra é uma só para as duas vistas, e sai do desenho da 3/4: nele o canto e o reto têm os tubos no mesmo lugar, e ela emenda.
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDoGuardaCorpo(obra(0), daFrente, simetrico), pecas: (olhar) => pecasDoGuardaCorpo(obra(olhar), olhar === 1 ? daFrente : deCima) }
  })
}

/** O lance reto. */
export const montarGuardaCorpoDeAco: MontarMovel = (c, cena) => montarGuardaCorpo(c, cena, desenhoReto, true)

/** Dois lances em L. */
export const montarGuardaCorpoDeAcoCanto: MontarMovel = (c, cena) => montarGuardaCorpo(c, cena, desenhoDoCanto, false)

/** O corrimão rompido, com um montante faltando. */
export const montarGuardaCorpoDeAcoQuebrado: MontarMovel = (c, cena) => montarGuardaCorpo(c, cena, desenhoQuebrado, false)
