/**
 * TAMBOR QUÍMICO (14/12/2026): o tambor de aço de uma casa, com dois anéis de rolar, a tampa de duas roscas e a tarja
 * vinho com o losango claro e a gota. De cima é o aro e a tampa; na 3/4, o corpo em pé com a tarja em volta da barriga.
 *
 * Três versões, cada uma com a sua construção: FECHADO (esta), ABERTO (a tampa encostada no corpo, a borra roxa até perto
 * da beira e um fio dela escorrido) e TOMBADO (deitado, com a língua de borra saindo da boca).
 *
 * FILEIRA. Os mapas os põem às dezenas, lado a lado: `c.variante` (0 a 4) vira o tambor, muda de lugar o amassado e a
 * ferrugem, para a fileira não parecer carimbo. Sem ela, todos saem como o primeiro.
 *
 * AS DUAS VISTAS saem da mesma descrição (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4:
 * `{ modo: 'derivado', espessura: 0, alturaSolta: 54 }` (a altura do tambor, em px do protótipo).
 */
import { capsula, dentroDe, elipse, menos, poligono, type Forma, type Ponto } from './formas'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ruido, SOMBRA_X, SOMBRA_Y, type Cena, type Sombra } from './motor'
import { contornoDaCorrente, luzDoTrecho, montarNasDuasVistas, naTela, novoPontoVisto, olharOTubo, type Olhar, type PecaNaVista, type Trecho } from './tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, PISO_DE_AMEIXA, puxar, tonsDoMetalVelho } from './doTubulao/chapa'
import { pintarBorra, pocaDeBorra, type DesenhoDaPoca, type PontoDaBorra } from './doTubulao/borra'
import { comReflexo } from './doTambor/reflexo'
import { ladoDaSombra, limitar, quina, texturaDoAnel } from './doCorpoEmPe/chapaEmPe'
import { iluminar, LADO_DA_FAIXA, novaLuzNoCorpo, novoVistoNoCorpo, olharOCorpo, silhuetaDoCorpo, sombraDoCorpo, type Perfil } from './doCorpoEmPe/corpo'
import { faceNaTela, NA_FACE, type Face } from './doCorpoEmPe/faces'
import { ALTURA_DO_TAMBOR, ANEIS, jeitoDoTambor, novoPontoDaPele, pintarPele, pintarTampa, type CoresDoTambor, type Escorre, type PeleDoTambor, type PontoDaTampa } from './doTambor/pele'

// ---------- as medidas (px do protótipo; 56 px = 1 casa) ----------

const LADO_DA_PEGADA = 56
const H = ALTURA_DO_TAMBOR
/** O corpo em pé: o pé virado, os dois anéis de rolar e o colarinho. */
const CORPO: Perfil = [
  [21.6, 0],
  [22.2, 0.8],
  [22.2, 2.2],
  [20.9, 3.6],
  [20.9, ANEIS[0] - 2.4],
  [22.4, ANEIS[0] - 0.9],
  [22.4, ANEIS[0] + 0.9],
  [20.9, ANEIS[0] + 2.4],
  [20.9, ANEIS[1] - 2.4],
  [22.4, ANEIS[1] - 0.9],
  [22.4, ANEIS[1] + 0.9],
  [20.9, ANEIS[1] + 2.4],
  [20.9, H - 3],
]
const ARO: Perfil = [[20.9, H - 3.4], [22.4, H - 2.6], [22.4, H - 0.8], [21.5, H], [20.4, H], [19.6, H - 0.8]]
const RAIO_DA_TAMPA = 20.2
const ALTURA_DA_TAMPA = H - 1.8
/** No aberto o corpo encolhe e recua um pouco, para a tampa caber encostada nele. */
const ABERTO = { encolhe: 0.93, x: -3.4, y: -4, nivel: H - 9 } as const
const ESCORRE: readonly Escorre[] = [
  { volta: -0.46, desce: 31, meia: 2.5 },
  { volta: -0.12, desce: 13, meia: 1.8 },
]
/** A tampa encostada: para que lado do corpo, quanto o pé dela se afasta da parede e o raio. */
const ENCOSTADA = { rumo: [0.66, 0.751], pe: 8, raio: 17.6 } as const
/** O tombado: onde a boca encosta no chão, o rumo, o comprimento e o raio. */
const TOMBADO = { boca: [11.8, 8.9], rumo: [0.8, 0.6], comprimento: 43, raio: 17 } as const
const ANEIS_DO_TOMBADO = [12, 31] as const
/**
 * O tombado na 3/4. Ali o que está deitado aparece inteiro para baixo da tela E engrossa, porque se vê o lombo e a frente
 * juntos: com as medidas de cima ele sairia inchado e empinado. O rumo se deita (`deita` = quanto sobra do que ele desce)
 * e o raio encolhe até a grossura na tela ser a de cima, vezes `grossura`.
 */
const TOMBADO_NA_FRENTE = { deita: 0.73, grossura: 1.05 } as const
/** No tombado o sinal fica entre o alto e a frente (radianos a partir do alto), para aparecer nas duas vistas. */
const LADO_DO_SINAL = 0.62

interface Tambor {
  readonly k: number
  readonly quartos: number
  readonly cores: CoresDoTambor
  readonly pele: PeleDoTambor
}

function escalado(perfil: Perfil, k: number, encolhe = 1): Perfil {
  return perfil.map(([r, z]): Ponto => [r * k * encolhe, z * k])
}

// ---------- em pé ----------

function corpoEmPe(q: Tambor, cx: number, cy: number, encolhe: number, olhar: Olhar): PecaNaVista[] {
  const { k, cores, pele } = q
  const perfil = escalado(CORPO, k, encolhe)
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(perfil, cx, cy, olhar, visto)
  const luz = novaLuzNoCorpo()
  const ponto = novoPontoDaPele()
  ponto.raio = 20.9 * encolhe
  const corpo: PecaNaVista = {
    forma: silhuetaDoCorpo(perfil, cx, cy, olhar),
    mat: cores.mat,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 65010,
      textura: (_u, _v, X, Y, _p, s, escala) => {
        olharAqui(X, Y)
        iluminar(visto, olhar, luz)
        ponto.ao = visto.z / k
        ponto.volta = visto.ang
        // O aro faz sombra logo embaixo dele.
        const naSombra = 0.55 * degrau(H - 8, H - 4, ponto.ao)
        ponto.direta = luz.direta * (1 - 0.6 * naSombra)
        ponto.deVolta = luz.volta
        ponto.aoLongo = luz.sobe
        ponto.longe = 1 - Math.cos(visto.ang - LADO_DA_FAIXA[olhar]) + naSombra * 0.2
        const fica = 0.62 * pintarPele(s, pele, ponto, escala)
        const r = s[0]
        const g = s[1]
        const b = s[2]
        ladoDaSombra(s, ponto.direta, visto.ux)
        // A tinta escurece menos que o metal: a tarja continua a dar a volta no lado da sombra.
        s[0] += (r - s[0]) * fica
        s[1] += (g - s[1]) * fica
        s[2] += (b - s[2]) * fica
        clarear(s, 1 - 0.24 * naSombra)
      },
    },
  }
  const doAro = escalado(ARO, k, encolhe)
  const aro: PecaNaVista = {
    forma: silhuetaDoCorpo(doAro, cx, cy, olhar),
    mat: cores.mat,
    o: { bisel: 0, contorno: 0.36, metal: 0, semente: 65020, textura: texturaDoAnel({ perfil: doAro, cx, cy, olhar, tons: cores.aro, k, semente: 65020 + pele.jeito.semente, gomos: 0, ferrugem: 0.9 * pele.jeito.ferrugem }) },
  }
  return olhar === 0 ? [aro] : [corpo, aro]
}

/** A tampa fechada, um dedo abaixo do aro. */
function tampaFechada(q: Tambor, olhar: Olhar): PecaNaVista {
  const { k, cores, pele } = q
  const cy = -olhar * ALTURA_DA_TAMPA * k
  const R = RAIO_DA_TAMPA
  const giro = pele.jeito.tarjaDaTampa + (q.quartos * Math.PI) / 2
  const [co, se] = [Math.cos(giro), Math.sin(giro)]
  const p: PontoDaTampa = { x: 0, y: 0, direta: 0.56, luzX: -0.79 * co - 0.61 * se, luzY: 0.61 * co - 0.79 * se }
  const disco = elipse(0, cy, R * k, R * k)
  return {
    // Ela fica um dedo abaixo do aro: na 3/4 a beira da frente dele cobre um pedaço dela.
    forma: olhar === 0 ? disco : dentroDe(disco, elipse(0, -H * k, R * k, R * k)),
    mat: cores.mat,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 65030,
      textura: (_u, _v, X, Y, _p, s, escala) => {
        const x = X / k
        const y = (Y - cy) / k
        p.x = x * co + y * se
        p.y = x * se - y * co
        // O aro faz sombra na tampa do lado da luz.
        const r = Math.sqrt(x * x + y * y)
        const sombra = degrau(R - 3.6, R - 0.4, r) * degrau(-0.2, 0.7, (-0.79 * x - 0.61 * y) / (r || 1))
        p.direta = 0.56 - 0.5 * sombra
        pintarTampa(s, pele, p, R, escala)
        clarear(s, 1 - 0.22 * sombra)
        assentar(s)
      },
    },
  }
}

const REFLEXO_DO_CEU: readonly [number, number, number] = [0xa8, 0x92, 0xae]

/** A boca aberta: a parede de dentro atrás e a borra fosca, com o reflexo. */
function bocaAberta(q: Tambor, cx: number, cy: number, olhar: Olhar): PecaNaVista {
  const { k, cores } = q
  const R = RAIO_DA_TAMPA * ABERTO.encolhe
  const naBoca = cy - olhar * (H - 0.6) * k
  const noNivel = cy - olhar * ABERTO.nivel * k
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }
  return {
    forma: elipse(cx, naBoca, R * k, R * k),
    mat: cores.mat,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 65040,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = (X - cx) / k
        const y = (Y - noNivel) / k
        const r = Math.sqrt(x * x + y * y)
        if (r > R) {
          // A parede do fundo, entre a beira e a borra, com a marca de até onde ela já esteve.
          const alto = (naBoca - Y) / k + Math.sqrt(Math.max(0, R * R - x * x))
          pintarTom(cores.ferro, 0.2 + 0.36 * degrau(-0.6, 0.9, x / R), s)
          enferrujar(s, 0.5 * degrau(0, 0.4, ruido(x * 0.2 + 3, y * 0.1)), 0.4, 0.3)
          ponto.dentro = 3 * k
          ponto.encosta = 0
          ponto.base = -0.1
          ponto.onda = 0
          pintarBorra(s, ponto, k, 0.75 * degrau(0.8, -2.4, alto - 5 + ruido(x * 0.3, 2.2) * 4))
          clarear(s, 0.8)
          assentar(s)
          return
        }
        // A borra parada: fosca, com a nata que o vento juntou e um reflexo largo do céu.
        const nata = ruido(x * 0.09 + ruido(y * 0.1, 3.3) * 2.2, y * 0.2 + ruido(x * 0.08, 7.1) * 1.6)
        ponto.dentro = (R - r) * k + 2.2 * k
        ponto.encosta = r > 0.01 ? (0.79 * x + 0.61 * y) / r : 0
        ponto.base = 0.3 + 0.3 * degrau(0.06, 0.4, nata)
        ponto.onda = nata * 0.7
        pintarBorra(s, ponto, k, 1)
        const doReflexo = quina(x * 0.61 - y * 0.79 - 1.4 + nata * 5, 4.6) * degrau(R * 0.86, R * 0.3, Math.abs(x * 0.79 + y * 0.61 + 3))
        puxar(s, REFLEXO_DO_CEU, 0.5 * doReflexo)
        // A sombra da beira, do lado da luz.
        clarear(s, 1 - 0.36 * degrau(R - 6, R, r) * degrau(-0.1, 0.8, (-0.79 * x - 0.61 * y) / (r || 1)))
      },
    },
  }
}

/** A tampa tirada, em pé no chão e encostada no corpo. */
function tampaEncostada(q: Tambor, cx: number, cy: number, olhar: Olhar): { pecas: PecaNaVista[]; atras: boolean; pe: Ponto; rumo: Ponto } {
  const { k, cores, pele } = q
  const [dx, dy] = naTela(q.quartos, ENCOSTADA.rumo[0], ENCOSTADA.rumo[1])
  const R = ENCOSTADA.raio
  const daParede = 22.4 * ABERTO.encolhe
  const tomba = ENCOSTADA.pe / (2 * R)
  const sobe = Math.sqrt(1 - tomba * tomba)
  const pe: Ponto = [cx + dx * (daParede + ENCOSTADA.pe) * k, cy + dy * (daParede + ENCOSTADA.pe) * k]
  const face: Face = { o: [pe[0] - dx * tomba * R * k, pe[1] - dy * tomba * R * k, sobe * R * k], u: [dy, -dx, 0], v: [-dx * tomba, -dy * tomba, sobe] }
  const f = faceNaTela(face, olhar)
  const roda = (r: number, recuo: number): Forma => {
    const pontos = Array.from({ length: 48 }, (_, i): Ponto => {
      const a = (i / 48) * Math.PI * 2
      const [x, y] = f.ponto(Math.cos(a) * r * k, Math.sin(a) * r * k)
      return [x - dx * sobe * recuo * k, y - dy * sobe * recuo * k + olhar * tomba * recuo * k]
    })
    return poligono(pontos)
  }
  const giro = 0.5
  const [co, se] = [Math.cos(giro), Math.sin(giro)]
  const p: PontoDaTampa = { x: 0, y: 0, direta: f.direta, luzX: -0.5 * co + 0.62 * se, luzY: 0.5 * se + 0.62 * co }
  const beira: PecaNaVista = {
    forma: roda(R, 1.9),
    mat: cores.mat,
    o: { bisel: 0, contorno: 0.34, metal: 0, semente: 65050, projeta: { dist: 5 * k, forca: 0.36, suave: 2 * k }, textura: (_u, _v, X, Y, _p, s) => {
      pintarTom(cores.ferro, 0.1 + ruido(X * 0.1, Y * 0.1) * 0.2, s)
      assentar(s)
    } },
  }
  const chapa: PecaNaVista = {
    forma: roda(R, 0),
    mat: cores.mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 65051,
      textura: (_u, _v, X, Y, _p, s, escala) => {
        f.ler(X, Y)
        const x = NA_FACE.u / k
        const y = NA_FACE.v / k
        const r = Math.sqrt(x * x + y * y)
        p.x = x * co + y * se
        p.y = -x * se + y * co
        // O aro da tampa, virado para fora, pega luz na beira de cima.
        const noAro = degrau(R - 2.6, R - 1.4, r)
        p.direta = 0.16 + f.direta * 0.62 + noAro * 0.3 * ((y * 0.8 - x * 0.6) / (r || 1))
        pintarTampa(s, pele, p, R, escala)
        clarear(s, 1 - 0.3 * quina(r - (R - 2.4), 0.9))
        // A borra que ficou na beira de baixo, de quando ela foi tirada.
        assentar(s)
      },
    },
  }
  return { pecas: f.visivel ? [beira, chapa] : [beira], atras: olhar === 1 && dy < 0, pe, rumo: [dx, dy] }
}

// ---------- tombado ----------

/** Para onde o tombado aponta na tela, e quanto a grossura dele vale naquela vista. */
function poseDoTombado(q: Tambor, olhar: Olhar): { readonly ux: number; readonly uy: number; readonly fino: number } {
  const [ux, desce] = naTela(q.quartos, TOMBADO.rumo[0], TOMBADO.rumo[1])
  if (olhar === 0) return { ux, uy: desce, fino: 1 }
  const uy = desce * TOMBADO_NA_FRENTE.deita
  const l = Math.hypot(ux, uy)
  return { ux: ux / l, uy: uy / l, fino: TOMBADO_NA_FRENTE.grossura / Math.sqrt(1 + (ux / l) ** 2) }
}

/** O pedaço do tombado entre `de` e `ate` px do fundo. A boca fica no mesmo lugar do chão nas duas vistas: é dela que a borra sai. */
function trechoTombado(q: Tambor, de: number, ate: number, raio: number, olhar: Olhar): Trecho {
  const { k } = q
  const { ux, uy, fino } = poseDoTombado(q, olhar)
  const [x, y] = naTela(q.quartos, TOMBADO.boca[0] * k, TOMBADO.boca[1] * k)
  const recua = (TOMBADO.comprimento - de) * k
  return { ax: x - ux * recua, ay: y - uy * recua, ux, uy, comprimento: (ate - de) * k, raio: raio * fino * k, altura: (TOMBADO.raio + 1) * fino * k, desde: de * k }
}

/**
 * A silhueta de uma faixa que abraça o tombado (o anel de rolar, a beira virada do fundo). Na 3/4 o corpo continua por
 * dentro dela para o lado de quem olha: só sobra a metade da volta que se vê, e não o disco inteiro por cima do corpo.
 */
function silhuetaDaFaixa(q: Tambor, de: number, ate: number, raio: number, olhar: Olhar): Forma {
  const inteira = contornoDaCorrente([trechoTombado(q, de, ate, raio, olhar)], olhar)
  const paraQuemOlha = olhar * poseDoTombado(q, olhar).uy
  const [a, b] = paraQuemOlha > 0 ? [ate, TOMBADO.comprimento] : [0, de]
  if (paraQuemOlha === 0 || b - a <= 0) return inteira
  return menos(inteira, contornoDaCorrente([trechoTombado(q, a, b, TOMBADO.raio, olhar)], olhar))
}


/** A sombra do tambor deitado, de pontas redondas: com as quinas do corpo, ela saía pontuda no chão claro. */
function sombraDoTombado(t: Trecho, largura: number, altura: number, suave: number, forca: number): Sombra {
  const r = t.raio * largura
  const [x, y] = [t.ax + SOMBRA_X * altura, t.ay + SOMBRA_Y * altura]
  const [de, ate] = [r * 0.72, t.comprimento - r * 0.72]
  return { forma: capsula(x + t.ux * de, y + t.uy * de, x + t.ux * ate, y + t.uy * ate, r), z: 0, suave, forca }
}

/**
 * O escuro firme de onde o tombado encosta no chão. Segue o eixo da 3/4, em que ele aparece ao longo de todo o lado de
 * baixo (sem ele o tambor flutua); de cima o corpo, mais largo, o tapa.
 */
function contatoDoTombado(q: Tambor): Sombra {
  const { k } = q
  const t = trechoTombado(q, 0, TOMBADO.comprimento, TOMBADO.raio, 1)
  const [x, y] = [t.ax + 0.8 * k, t.ay + 1.6 * k]
  // Do lado do fundo ele começa mais para dentro: de cima, sobraria fora do corpo.
  const [de, ate] = [9.5 * k, t.comprimento - 5 * k]
  return { forma: capsula(x + t.ux * de, y + t.uy * de, x + t.ux * ate, y + t.uy * ate, 8.4 * k), z: 0, suave: 4.4 * k, forca: 0.58 }
}

function tombado(q: Tambor, olhar: Olhar): PecaNaVista[] {
  const { k, cores, pele } = q
  const ponto = novoPontoDaPele()
  ponto.raio = 20.9
  // A pele foi desenhada para o tambor em pé, mais comprido e mais grosso: aqui ela encolhe junto.
  const porPx = H / TOMBADO.comprimento
  const peca = (de: number, ate: number, raio: number, ondas: number, semente: number, projeta: boolean): PecaNaVista => {
    const t = trechoTombado(q, de, ate, raio, olhar)
    const visto = novoPontoVisto()
    const olharAqui = olharOTubo([t], olhar, visto)
    const luz = luzDoTrecho(t, olhar)
    // O lado da volta que está de frente para quem olha troca de sinal com o rumo do tambor.
    const deFrente = t.ux >= 0 ? 1 : -1
    return {
      forma: silhuetaDaFaixa(q, de, ate, raio, olhar),
      mat: cores.mat,
      o: {
        bisel: 0,
        contorno: 0.36,
        metal: 0,
        semente,
        projeta: projeta ? { dist: 1.6 * k, forca: 0.3, suave: 0.8 * k } : undefined,
        textura: (_u, _v, X, Y, _p, s, escala) => {
          olharAqui(X, Y)
          const na = visto.a / t.raio
          const nw = visto.w / t.raio
          ponto.ao = (visto.ao / k) * porPx
          // 0 = o lado do sinal, entre o alto e a frente.
          ponto.volta = Math.atan2(visto.a, visto.w) - LADO_DO_SINAL * deFrente
          // O anel é roliço: as beiras dele caem ao longo do tambor.
          const cai = ondas > 0 ? limitar((visto.ao - t.desde - t.comprimento / 2) / (t.comprimento / 2), -1, 1) * ondas : 0
          ponto.direta = (na * luz.a + nw * luz.w) * Math.sqrt(1 - cai * cai * 0.5) + cai * luz.s * 0.7
          ponto.deVolta = nw * luz.a - na * luz.w
          ponto.aoLongo = luz.s
          ponto.longe = Math.max(0, 1 - (na * luz.fa + nw * luz.fw)) + (1 - luz.ganho) * 0.06
          pintarPele(s, pele, ponto, escala)
          // A volta de baixo, encostada no chão.
          clarear(s, 1 - 0.34 * degrau(-0.2, -0.95, nw))
        },
      },
    }
  }
  const R = TOMBADO.raio
  const L = TOMBADO.comprimento
  const corpo = peca(0.6, L - 0.6, R, 0, 65100, false)
  const aneis = ANEIS_DO_TOMBADO.map((em, i) => peca(em - 2, em + 2, R + 1.1, 0.8, 65110 + i, true))
  const fundo = peca(0, 2.6, R + 1, 0.6, 65120, true)
  const colarinho = peca(L - 2.8, L, R + 1, 0.6, 65121, true)
  return [corpo, ...aneis, fundo, colarinho, ...ponta(q, olhar, true), ...ponta(q, olhar, false)]
}

/** A ponta que se vê do tombado: a boca com a borra saindo, ou o fundo de ferro. */
function ponta(q: Tambor, olhar: Olhar, boca: boolean): PecaNaVista[] {
  const { cores } = q
  const t = trechoTombado(q, 0, TOMBADO.comprimento, TOMBADO.raio + 1, olhar)
  // O que está pintado na ponta encolhe com ela.
  const k = q.k * poseDoTombado(q, olhar).fino
  const sinal = boca ? 1 : -1
  const [nx, ny] = [t.ux * sinal, t.uy * sinal]
  const ao = boca ? t.comprimento : 0
  const f = faceNaTela({ o: [t.ax + t.ux * ao, t.ay + t.uy * ao, t.altura], u: [ny, -nx, 0], v: [0, 0, 1] }, olhar)
  if (!f.visivel) return []
  const roda = (r: number): Forma => poligono(Array.from({ length: 44 }, (_, i): Ponto => f.ponto(Math.cos((i / 44) * Math.PI * 2) * r, Math.sin((i / 44) * Math.PI * 2) * r)))
  const R = t.raio
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }
  const aro: PecaNaVista = {
    forma: roda(R),
    mat: cores.mat,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 65130,
      textura: (_u, _v, X, Y, _p, s) => {
        f.ler(X, Y)
        const r = Math.sqrt(NA_FACE.u * NA_FACE.u + NA_FACE.v * NA_FACE.v) || 1
        const paraALuz = (NA_FACE.v * 0.8 - NA_FACE.u * 0.6 * Math.sign(ny || 1)) / r
        pintarTom(cores.aro, 0.36 + 0.34 * paraALuz * quina((r - R * 0.95) / R, 0.07), s)
        enferrujar(s, 0.6 * degrau(0, 0.4, ruido(X * 0.14 + 3, Y * 0.14)), 0.5, 0.4)
        // A borra passa por cima do lábio, no ponto mais baixo da boca, e desce para a poça.
        const noLabio = 8 + ruido(NA_FACE.v * 0.2 + 2, 5.1) * 3 - Math.abs(NA_FACE.u / k)
        if (boca && NA_FACE.v < 0 && noLabio > 0) {
          ponto.dentro = noLabio * 1.4 * k
          ponto.encosta = NA_FACE.u > 0 ? -0.5 : 0.8
          ponto.base = 0.36
          ponto.onda = 0
          pintarBorra(s, ponto, k, degrau(0, 0.8, noLabio))
        }
        assentar(s)
      },
    },
  }
  const dentro: PecaNaVista = {
    forma: roda(R * 0.89),
    mat: cores.mat,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 65131,
      textura: (_u, _v, X, Y, _p, s) => {
        f.ler(X, Y)
        const x = NA_FACE.u / k
        const y = NA_FACE.v / k
        const r = Math.sqrt(x * x + y * y)
        if (!boca) {
          // O fundo: chapa lisa com a valeta em volta, e a ferrugem de quem ficou anos no chão molhado.
          const friso = quina(r - 12, 1.6) * 0.3
          pintarTom(cores.ferro, 0.24 + f.direta * 0.5 + friso * (y / (r || 1)), s)
          enferrujar(s, limitar(0.5 * degrau(-0.05, 0.35, ruido(x * 0.1 + 4, y * 0.1)) + 0.4 * degrau(2, -13, y), 0, 0.84), 0.45, 0.3)
          assentar(s)
          return
        }
        puxar(s, PISO_DE_AMEIXA, 1)
        // A parede de dentro pega um resto de claridade em cima.
        puxar(s, cores.ferro.meio, 0.6 * degrau(9.5, 15, r) * degrau(-4, 12, y))
        const nivel = -3.4 + ruido(x * 0.16 + 2, 1.4) * 4 - y
        ponto.dentro = nivel * 1.3 * k
        ponto.encosta = 0.7
        ponto.base = 0.3
        ponto.onda = ruido(x * 0.12, y * 0.2)
        pintarBorra(s, ponto, k, degrau(0, 0.9, nivel))
      },
    },
  }
  return [aro, dentro]
}

/** A língua de borra: sai do lábio da boca, engorda e dobra para a frente (0,6 casa de ponta a ponta). */
const LINGUA: DesenhoDaPoca = {
  barrigas: [
    { de: [9, 7], ate: [20, 16.4], r0: 5.6, r1: 5 },
    { de: [20, 16.4], ate: [17.4, 27], r0: 5.2, r1: 3.2 },
    { de: [20, 16.4], ate: [29.4, 17.6], r0: 4, r1: 2 },
    { de: [16, 24], ate: [8.6, 26.6], r0: 2.4, r1: 1.6 },
  ],
  gotas: [
    { x: 27.6, y: 25.4, r: 1.7 },
    { x: 24.4, y: 29, r: 1.1 },
  ],
}

// ---------- a montagem ----------

type Versao = 'fechado' | 'aberto' | 'tombado'

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: Versao): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const jeito = jeitoDoTambor(c.variante)
  const cores: CoresDoTambor = { ferro: tonsDoMetalVelho(c.m.tambor, 1.04), aro: tonsDoMetalVelho(c.m.tambor, 1.2), tarja: c.m.tarja.rgb, mat: c.m.tambor }
  montarNasDuasVistas(c, cena, (quartos) => {
    if (versao === 'tombado') {
      const q: Tambor = { k, quartos, cores, pele: { cores, k, jeito: { ...jeito, sinal: 0, amassado: [-0.9, 44], ferrugem: 1.5 }, deitado: true } }
      const inteiro = trechoTombado(q, 0, TOMBADO.comprimento, TOMBADO.raio, 0)
      const naLingua = (x: number, y: number): Ponto => naTela(quartos, x, y)
      // O tambor faz sombra no começo da língua.
      const [bx, by] = [inteiro.ax + inteiro.ux * inteiro.comprimento, inteiro.ay + inteiro.uy * inteiro.comprimento]
      const escurece = (x: number, y: number): number => 0.2 + 0.5 * degrau(9 * k, -2 * k, (x - bx) * inteiro.ux + (y - by) * inteiro.uy)
      return {
        corDoPiso: PISO_DE_AMEIXA,
        sombras: [sombraDoTombado(inteiro, 0.86, 2 * TOMBADO.raio * k * 0.8, 4 * k, 0.32), sombraDoTombado(inteiro, 0.62, 4 * k, 3.4 * k, 0.42), contatoDoTombado(q)],
        pecas: (olhar) => [...comReflexo(pocaDeBorra(LINGUA, 0, 0, naLingua, k, cores.mat, escurece), k), ...tombado(q, olhar)],
      }
    }
    const aberto = versao === 'aberto'
    const [cx, cy] = aberto ? naTela(quartos, ABERTO.x * k, ABERTO.y * k) : [0, 0]
    const encolhe = aberto ? ABERTO.encolhe : 1
    const vira = (quartos * Math.PI) / 2
    const q: Tambor = { k, quartos, cores, pele: { cores, k, jeito: { ...jeito, sinal: jeito.sinal - vira }, escorre: aberto ? ESCORRE : undefined } }
    const sombras: Sombra[] = [sombraDoCorpo(cx, cy, 21.4 * k * encolhe, [21 * k * encolhe, H * k], 3 * k, 0.34), sombraDoCorpo(cx, cy, 22.4 * k * encolhe, [22.4 * k * encolhe, 6 * k], 2 * k, 0.46)]
    if (aberto) {
      const { pe, rumo } = tampaEncostada(q, cx, cy, 0)
      const r = ENCOSTADA.raio * k
      const [sx, sy] = [pe[0] + 2 * k, pe[1] + 1.4 * k]
      sombras.push({ forma: capsula(sx + rumo[1] * r * 0.4, sy - rumo[0] * r * 0.4, sx - rumo[1] * r * 0.4, sy + rumo[0] * r * 0.4, 3.4 * k), z: 0, suave: 3 * k, forca: 0.36 })
    }
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras,
      pecas: (olhar) => {
        const emPe = corpoEmPe(q, cx, cy, encolhe, olhar)
        if (!aberto) return [...emPe, tampaFechada(q, olhar)]
        const tampa = tampaEncostada(q, cx, cy, olhar)
        return [...(tampa.atras ? tampa.pecas : []), ...emPe, bocaAberta(q, cx, cy, olhar), ...(tampa.atras ? [] : tampa.pecas)]
      },
    }
  })
}

/** O fechado: a tampa de duas roscas, a tarja e o sinal. */
export const montarTamborQuimico: MontarMovel = (c, cena) => montarVersao(c, cena, 'fechado')
/** O aberto: a borra à mostra, um fio dela escorrido e a tampa encostada no corpo. */
export const montarTamborAberto: MontarMovel = (c, cena) => montarVersao(c, cena, 'aberto')
/** O tombado: deitado, enferrujado, com a língua de borra saindo da boca. */
export const montarTamborTombado: MontarMovel = (c, cena) => montarVersao(c, cena, 'tombado')
