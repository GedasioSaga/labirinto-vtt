/**
 * O MIRANTE (14/12/2026): a aba redonda de 1,8 casa, o piso de chapas em leque, a escotilha aberta com a tampa virada, o
 * guarda-corpo, a casinha do sinaleiro com o telhado de oito águas, e a antena de anel no cume.
 *
 * O que não é igual dos dois lados tem motivo: o guarda-corpo perdeu um pedaço e puseram uma corrente; a tinta do piso
 * gastou no caminho entre a escotilha e a casinha; o rolo de corda ficou do lado da luz. O piso é visto do mesmo jeito nas
 * duas vistas (é deitado): a 3/4 só o levanta.
 */
import { hash, type Rgb } from '../../../ruido'
import { elipse } from '../formas'
import { ruido, type Sombra, type Textura } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { iluminar, noOlhar, novaLuzNoCorpo, novoVistoNoCorpo, olharOCorpo, silhuetaDoCorpo, type Perfil, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, bolaDeFerro, caboNoAr } from '../doCorpoEmPe/barras'
import { BOSSA, cabecaDeRebite, quina, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { LADO_DA_ESCADA, RAIO_DA_ESCOTILHA } from './pe'
import { AQUI, arco, faceDeitada, peleDoAro, R, silhuetaDoPrisma, sobre, sombraDe, Z, type Obra } from './obra'

const VOLTA = Math.PI * 2

function escalado(perfil: Perfil, k: number): Perfil {
  return perfil.map(([r, z]) => [r * k, z * k] as const)
}

// ---------- a aba e o piso ----------

const ABA: Perfil = [[44, Z.aba], [49.6, Z.aba + 0.8], [R.aba, Z.aba + 2.4], [R.aba, Z.piso - 1.6], [R.aba - 1, Z.piso - 0.2], [R.piso - 0.6, Z.piso]]

function aba(o: Obra, olhar: Olhar): PecaNaVista {
  const perfil = escalado(ABA, o.k)
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: o.mirante,
    o: {
      bisel: 0,
      contorno: 0.38,
      metal: 0,
      semente: 71700,
      projeta: sobre(o, 13, 0.46, 2.2),
      textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar, tons: o.tons.tintaClara, k: o.k, semente: 71700 + o.semente, gomos: 5, ferrugem: 1.25 }),
    },
  }
}

/** Onde o anel de chapas de dentro encontra o de fora, e quantas chapas há em cada um. */
const EMENDA_DO_PISO = 29.5
const CHAPAS = { fora: 9, dentro: 6 } as const
const REBITES_DO_PISO = 22
const FERRO_DO_PISO: Rgb = [0x50, 0x44, 0x50]
/** O caminho que os pés gastaram: da escotilha para os dois lados da casinha. */
const ABRE_O_CAMINHO = 1.7

function texturaDoPiso(o: Obra, cy: number): Textura {
  const { tinta } = o.tons
  return (_u, _v, X, Y, peca, s, escala) => {
    const [dx, dy] = [X, Y - cy]
    o.ler(dx, dy)
    const { x, y } = AQUI
    const r = Math.sqrt(x * x + y * y)
    const a = Math.atan2(y, x)
    const fora = r > EMENDA_DO_PISO
    const n = fora ? CHAPAS.fora : CHAPAS.dentro
    const passo = VOLTA / n
    const g = (a + Math.PI + (fora ? 0.22 : 0.6)) / passo
    const qual = Math.floor(g) % n
    const f = g - Math.floor(g)
    const daJunta = (f < 0.5 ? f : f - 1) * passo * r
    const doAnel = r - EMENDA_DO_PISO
    const tom = hash(qual, fora ? 3 : 5, 71710) - 0.5
    // O piso cai um pouco para fora, para a água correr: o lado da luz fica mais claro.
    const paraALuz = (-0.79 * dx - 0.61 * dy) / (R.piso * o.k)
    let direta = 0.36 + 0.17 * paraALuz + tom * 0.16
    let escuro = 0
    const perto = Math.min(Math.abs(daJunta), Math.abs(doAnel))
    escuro += 0.5 * quina(perto, 1.15)
    direta += 0.2 * quina(daJunta - 1.6, 1.2) + 0.16 * quina(doAnel - 1.7, 1.2)
    const passoDoRebite = VOLTA / REBITES_DO_PISO
    const v = (a / passoDoRebite - Math.round(a / passoDoRebite)) * passoDoRebite * r
    cabecaDeRebite(v, doAnel - 4.2, 1.35)
    direta += (-0.79 * BOSSA.x - 0.61 * BOSSA.y) * 1.1
    escuro += 0.26 * BOSSA.pe
    pintarTom(tinta, direta, s)

    // A tinta gasta: o ferro aparece onde pisam, com a beira da tinta mais clara.
    const manchado = ruido(x * 0.085 + peca.su, y * 0.085) + 0.45 * ruido(x * 0.23, y * 0.23 + peca.sv)
    let doCaminho = Math.abs(a - LADO_DA_ESCADA)
    if (doCaminho > Math.PI) doCaminho = VOLTA - doCaminho
    const noCaminho = degrau(ABRE_O_CAMINHO, 0.4, doCaminho) * degrau(17, 5, Math.abs(r - 30))
    const gasto = manchado + 0.3 * noCaminho - 0.27
    const raspado = degrau(-0.02, 0.05, gasto)
    puxar(s, FERRO_DO_PISO, 0.72 * raspado)
    clarear(s, 1 + 0.2 * quina(gasto + 0.02, 0.05))

    // A ferrugem mora nas juntas e escorre para fora, com a água.
    const bolor = degrau(0.02, 0.4, ruido(a * 3.1 + 7, r * 0.06) + (fora ? 0.08 : 0))
    const daAgua = degrau(13, 0.5, Math.abs(daJunta) + (fora ? 0 : 3)) * bolor
    const risco = degrau(0.12, 0.4, ruido(a * 13 + peca.sv, r * 0.035)) * degrau(24, 46, r)
    enferrujar(s, Math.min(0.8, 0.62 * daAgua + 0.4 * risco), 0.4 + 0.5 * raspado, direta)

    // A beira da aba faz um fio de sombra no piso, do lado da luz.
    escuro += 0.4 * degrau(R.piso - 3.4, R.piso, r) * degrau(-0.15, 0.6, paraALuz)
    clarear(s, (1 + ruido(x * 0.5, y * 0.5) * 0.13) * (1 - Math.min(0.62, escuro)))
    s[3] += ruido(X * 0.9 + 3, Y * 0.9) * (escala < 1.5 ? 0.02 : 0.034)
    assentar(s)
  }
}

function piso(o: Obra, olhar: Olhar): PecaNaVista {
  const cy = -olhar * Z.piso * o.k
  return {
    forma: elipse(0, cy, R.piso * o.k, R.piso * o.k),
    mat: o.mirante,
    o: { bisel: 0, contorno: 0.3, metal: 0, semente: 71720, textura: texturaDoPiso(o, cy) },
  }
}

// ---------- o rolo de corda ----------

const CORDA: Rgb = [0x74, 0x5e, 0x5c]
const CORDA_ESCURA: Rgb = [0x4a, 0x38, 0x42]

function roloDeCorda(o: Obra, olhar: Olhar): PecaNaVista {
  const { k } = o
  const [cx, cy, z] = o.noRaio(-2.62, 34.5, Z.piso)
  const raio = 6.8 * k
  const centro = cy - olhar * (z + 3 * k)
  return {
    forma: elipse(cx, centro, raio, raio),
    mat: o.mastro,
    o: {
      bisel: 1.6 * k,
      contorno: 0.34,
      metal: 0,
      semente: 71732,
      projeta: sobre(o, 6, 0.44, 1.2),
      textura: (_u, _v, X, Y, _p, s) => {
        const [dx, dy] = [(X - cx) / k, (Y - centro) / k]
        const r = Math.sqrt(dx * dx + dy * dy)
        const a = Math.atan2(dy, dx)
        // Três voltas, cada uma um lombo; a espiral anda uma volta a cada giro.
        const t = r / 2.3 - a / VOLTA
        const lombo = Math.abs(t - Math.floor(t) - 0.5) * 2
        for (let q = 0; q < 3; q += 1) s[q] = CORDA[q] + (CORDA_ESCURA[q] - CORDA[q]) * degrau(0.35, 1, lombo)
        const luz = (-0.79 * dx - 0.61 * dy) / (r || 1)
        clarear(s, 0.94 + 0.2 * luz + 0.07 * Math.sin(a * 15 + r * 2.4) * degrau(2, 4, r))
        if (r < 1.9) puxar(s, [0x3c, 0x30, 0x3c], 0.9)
        assentar(s)
      },
    },
  }
}

// ---------- a escotilha ----------

/** Meias medidas da braçola, do buraco e da tampa (para fora do eixo, e de lado), e quanto a braçola sobe. */
const BRACOLA = { fora: 8.8, lado: 9 } as const
const BURACO = { fora: 6.5, lado: 6.8 } as const
const TAMPA = { fora: 7.9, de: 9.8, ate: 24.4 } as const
const SOBE_A_BRACOLA = 3.2
const FUNDO_DO_BURACO: Rgb = [0x3a, 0x30, 0x3e]
const PAREDE_DO_BURACO: Rgb = [0x62, 0x48, 0x50]

function escotilha(o: Obra, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mirante, mastro } = o
  const [co, se] = [Math.cos(LADO_DA_ESCADA), Math.sin(LADO_DA_ESCADA)]
  const p = (fora: number, lado: number, z: number): Ponto3 => o.em(co * (RAIO_DA_ESCOTILHA + fora) - se * lado, se * (RAIO_DA_ESCOTILHA + fora) + co * lado, z)
  const quadro = (f: number, l: number, z: number, canto: number): Ponto3[] => {
    const c = canto
    return [p(f, l - c, z), p(f - c, l, z), p(-f + c, l, z), p(-f, l - c, z), p(-f, -l + c, z), p(-f + c, -l, z), p(f - c, -l, z), p(f, -l + c, z)]
  }
  const emCima = Z.piso + SOBE_A_BRACOLA
  const meio = p(0, 0, emCima)
  const tampaBaixo = [p(TAMPA.fora, TAMPA.de, emCima - 2), p(TAMPA.fora - 1, TAMPA.ate, emCima - 1), p(-TAMPA.fora + 1.6, TAMPA.ate + 0.8, emCima - 1), p(-TAMPA.fora, TAMPA.de, emCima - 2)]
  const grossa = 1.8
  const tampaAlto = tampaBaixo.map(([x, y, z]): Ponto3 => [x, y, z + grossa * k])
  /** Lê em `AQUI` o lugar a partir do meio da escotilha: x = para fora do eixo, y = de lado. */
  const lerNoQuadro = (X: number, Y: number, alto: number): void => {
    o.ler(X, Y + olhar * alto)
    const [x, y] = [AQUI.x, AQUI.y]
    AQUI.x = x * co + y * se - RAIO_DA_ESCOTILHA
    AQUI.y = -x * se + y * co
  }
  return [
    {
      forma: silhuetaDoPrisma(quadro(BRACOLA.fora, BRACOLA.lado, Z.piso, 2.4), SOBE_A_BRACOLA * k, olhar),
      mat: mirante,
      o: {
        bisel: 1.5 * k,
        contorno: 0.4,
        metal: 0,
        semente: 71740,
        projeta: sobre(o, 7, 0.44, 1.2),
        textura: (_u, _v, X, Y, peca, s) => {
          pintarTom(tons.tintaClara, 0.56 + ruido(X * 0.1, Y * 0.1) * 0.2, s)
          enferrujar(s, 0.6 * degrau(0.04, 0.3, ruido(X * 0.17 + peca.su, Y * 0.17)), 0.5, 0.5)
          assentar(s)
        },
      },
    },
    {
      forma: faceDeitada(quadro(BURACO.fora, BURACO.lado, emCima, 1.6), olhar),
      mat: mastro,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: 71741,
        textura: (_u, _v, X, Y, _p, s) => {
          lerNoQuadro(X, Y, emCima * k)
          const [x, y] = [AQUI.x, AQUI.y]
          for (let q = 0; q < 3; q += 1) s[q] = FUNDO_DO_BURACO[q]
          // A parede de dentro do lado de lá da luz pega um resto de claridade.
          const [dx, dy] = [X - meio[0], Y - meio[1] + olhar * meio[2]]
          const daParede = Math.min(BURACO.fora - Math.abs(x), BURACO.lado - Math.abs(y))
          const iluminada = degrau(1, 7, (0.79 * dx + 0.61 * dy) / k) * degrau(3.8, 0.4, daParede)
          puxar(s, PAREDE_DO_BURACO, 0.85 * iluminada)
          assentar(s)
        },
      },
    },
    // O alto da escada, que aparece dentro do buraco.
    barraNoAr(p(-4.4, 5, emCima - 2), p(-4.4, -5, emCima - 2), 1.05 * kd, olhar, tons.ferro, mastro, { semente: 71742, claro: 0.5 }),
    barraNoAr(p(-0.8, 5, emCima - 7), p(-0.8, -5, emCima - 7), 0.95 * kd, olhar, tons.ferro, mastro, { semente: 71743, claro: 0.16 }),
    ...[5.2, -5.2].map((l, i) => bolaDeFerro(p(-5, l, emCima + 0.6), 1.7 * kd, olhar, tons.ferroFino, mastro, 71744 + i)),
    // A tampa, virada para o lado, mostrando as costas.
    { forma: silhuetaDoPrisma(tampaBaixo, grossa * k, olhar), mat: mirante, o: { bisel: 0, contorno: 0.36, metal: 0, semente: 71750, projeta: sobre(o, 8, 0.46, 1.3), textura: (_u, _v, X, Y, _p, s) => {
      pintarTom(tons.tinta, 0.1 + ruido(X * 0.1, Y * 0.1) * 0.2, s)
      assentar(s)
    } } },
    {
      forma: faceDeitada(tampaAlto, olhar),
      mat: mirante,
      o: {
        bisel: 1.2 * k,
        contorno: 0.34,
        metal: 0,
        semente: 71751,
        textura: (_u, _v, X, Y, peca, s) => {
          lerNoQuadro(X, Y, (emCima + 1) * k)
          const [x, y] = [AQUI.x, AQUI.y - (TAMPA.de + TAMPA.ate) / 2]
          // As costas da tampa são de ferro sem tinta, com duas nervuras de um lado ao outro.
          const nervura = Math.abs(Math.abs(x) - 3.7)
          pintarTom(tons.ferro, 0.5 + 0.3 * quina(nervura - 0.3, 1) - 0.3 * quina(nervura - 1.9, 1) + ruido(X * 0.09, Y * 0.09) * 0.2, s)
          enferrujar(s, 0.75 * degrau(0.02, 0.26, ruido(X * 0.15 + peca.su, Y * 0.15) + degrau(5, 9, Math.max(Math.abs(x), Math.abs(y))) * 0.16), 0.55, 0.5)
          assentar(s)
        },
      },
    },
    // O puxador, uma alça de través perto da beira, e as duas dobradiças.
    barraNoAr(p(-3.2, TAMPA.ate - 3.4, emCima + 3), p(3.2, TAMPA.ate - 3.4, emCima + 3), 1.1 * kd, olhar, tons.ferroFino, mastro, { semente: 71752, claro: 0.8, afastada: 1.4 * k }),
    ...[-4.6, 4.6].map((f, i) => barraNoAr(p(f - 1.5, TAMPA.de - 0.7, emCima + 0.6), p(f + 1.5, TAMPA.de - 0.7, emCima + 0.6), 1.5 * kd, olhar, tons.ferro, mastro, { semente: 71753 + i, claro: 0.6 })),
  ]
}

// ---------- o guarda-corpo ----------

/** O vão onde o ferro caiu (na planta da peça): o meio e a meia abertura, em radianos. */
const VAO = { meio: 2.5, meia: 0.34 } as const
const MONTANTES = 11

function guardaCorpo(o: Obra, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  const pecas: PecaNaVista[] = []
  const [de, ate] = [VAO.meio + VAO.meia, VAO.meio + VOLTA - VAO.meia]
  const giro = Math.atan2(o.em(1, 0, 0)[1], o.em(1, 0, 0)[0])
  for (let i = 0; i < MONTANTES; i += 1) {
    const naPonta = i === 0 || i === MONTANTES - 1
    const a = de + ((ate - de) * (i + (naPonta ? 0 : 0.34 * (hash(i, 1, 71760) - 0.5)))) / (MONTANTES - 1)
    // O montante do vão entortou para fora quando o resto caiu.
    const cai = i === 0 ? 3.2 : 0
    pecas.push(barraNoAr(o.noRaio(a, R.corrimao + 0.4, Z.piso), o.noRaio(a, R.corrimao + cai, Z.corrimao), 1.35 * kd, olhar, tons.ferroFino, mastro, { semente: 71760 + i, claro: 0.6, ferrugem: 0.7 }))
    pecas.push(bolaDeFerro(o.noRaio(a, R.corrimao + 0.6, Z.piso + 0.6), 2.5 * kd, olhar, tons.ferro, mastro, 71780 + i))
  }
  const aro = (z: number, meia: number, sombra: number): PecaNaVista => {
    const cy = -olhar * z * k
    return {
      forma: arco(0, cy, R.corrimao * k, meia * kd, de + giro, ate + giro),
      mat: mastro,
      o: { bisel: 0, contorno: 0.34, metal: 0, semente: 71800 + z, projeta: sobre(o, sombra, 0.34, 1.4), textura: peleDoAro(0, cy, R.corrimao * k, meia * kd, tons.ferroFino, 0.6) },
    }
  }
  if (olhar === 1) pecas.push(aro(Z.piso + 11, 0.9, 10))
  pecas.push(aro(Z.corrimao, 1.6, 20))
  // A corrente que puseram no lugar.
  const corrente = [0, 0.25, 0.5, 0.75, 1].map((t): Ponto3 => {
    const [a, b] = [o.noRaio(de, R.corrimao + 3, Z.corrimao - 2), o.noRaio(ate, R.corrimao, Z.corrimao - 2)]
    const cede = 4 * t * (1 - t) * 8 * k
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] - cede]
  })
  const fio = caboNoAr(corrente, 1.15 * kd, olhar, tons.cabo, mastro, { semente: 71830, claro: 0.4, ferrugem: 1 })
  const [pontaX, pontaY] = noOlhar(corrente[0], olhar)
  pecas.push({
    ...fio,
    o: {
      ...fio.o,
      projeta: sobre(o, 14, 0.34, 1),
      textura: (_u, _v, X, Y, _p, s) => {
        // Elo deitado, elo de pé: claro e escuro se revezam ao longo dela.
        const elo = Math.sin((Math.hypot(X - pontaX, Y - pontaY) / k) * 1.9)
        pintarTom(tons.ferroFino, 0.34 + 0.34 * elo, s)
        enferrujar(s, 0.5, 0.6, 0.4)
        assentar(s)
      },
    },
  })
  return pecas
}

// ---------- a casinha e a antena ----------

const CASINHA: Perfil = [[R.casinha, Z.piso], [R.casinha, Z.telhado - 2.8], [R.beiral, Z.telhado - 1.8], [R.beiral, Z.telhado], [2.4, Z.cume]]
const AGUAS = 8
const JANELA = { de: Z.piso + 5, ate: Z.piso + 12.6, meia: 3.1 } as const
const AMBAR: Rgb = [0xc6, 0x8e, 0x52]
const AMBAR_FUNDO: Rgb = [0x7e, 0x4a, 0x38]
const JANELA_MORTA: Rgb = [0x40, 0x38, 0x4a]

function casinha(o: Obra, olhar: Olhar): PecaNaVista {
  const { k, tons } = o
  const perfil = escalado(CASINHA, k)
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(perfil, 0, 0, olhar, visto)
  const luz = novaLuzNoCorpo()
  const gomo = VOLTA / AGUAS
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: o.mirante,
    o: {
      bisel: 0,
      contorno: 0.38,
      metal: 0,
      semente: 71850,
      projeta: sobre(o, 19, 0.5, 2.2),
      textura: (_u, _v, X, Y, peca, s) => {
        olharAqui(X, Y)
        iluminar(visto, olhar, luz)
        const z = visto.z / k
        const r = visto.r / k
        o.ler(visto.ux * k, visto.uy * k)
        const g = (Math.atan2(AQUI.y, AQUI.x) + Math.PI) / gomo
        const qual = Math.floor(g) % AGUAS
        const daAresta = (g - Math.round(g)) * gomo * r
        const suja = ruido(X * 0.11 + peca.su, Y * 0.11)
        if (z > Z.telhado - 2.9) {
          // O telhado: cada água é uma chapa, com a aresta clara e a ferrugem descendo dela.
          const tom = (hash(qual, 2, 71851) - 0.5) * 0.2
          pintarTom(tons.tintaClara, luz.direta * 0.92 + tom + 0.22 * quina(daAresta - 0.6, 1.1) - 0.3 * quina(daAresta + 0.7, 0.9), s)
          puxar(s, tons.tintaClara.faixa, 0.5 * quina(r - R.beiral + 0.7, 1.2) * degrau(0.3, 0.75, luz.direta))
          enferrujar(s, 0.66 * degrau(0.04, 0.34, suja + 0.16 * degrau(12, 19, r)), 0.5, luz.direta)
        } else {
          pintarTom(tons.tinta, luz.direta * 0.9, s)
          puxar(s, tons.tinta.faixa, 0.42 * Math.exp(-(1 - Math.cos(visto.ang + 0.54)) / 0.03))
          // O beiral escurece o alto da parede.
          clarear(s, 1 - 0.46 * degrau(Z.telhado - 7, Z.telhado - 3, z) + suja * 0.2)
          const meio = (g - Math.floor(g) - 0.5) * gomo * r
          const daJanela = Math.max(Math.abs(meio) - JANELA.meia, JANELA.de - z, z - JANELA.ate)
          if (daJanela < 0.9) {
            const acesa = hash(qual, 8, 71852) > 0.24
            const dentro = degrau(0.1, -0.5, daJanela)
            puxar(s, tons.tinta.sombra, 0.8)
            puxar(s, acesa ? AMBAR_FUNDO : JANELA_MORTA, dentro)
            if (acesa) {
              puxar(s, AMBAR, dentro * degrau(JANELA.ate, JANELA.de + 1, z + Math.abs(meio)))
              s[4] = 0.7 * dentro
            }
            // O montante da vidraça.
            if (Math.abs(meio) < 0.55) clarear(s, 0.6)
          }
        }
        assentar(s)
      },
    },
  }
}

const RAIO_DA_ANTENA = 23
const VARAS = 3

function antena(o: Obra, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  const cy = -olhar * Z.antena * k
  const eixo = (z: number): Ponto3 => [0, 0, z * k]
  const raio = RAIO_DA_ANTENA * k
  const lado = (i: number): number => 1.35 + (i * VOLTA) / VARAS
  const varas = Array.from({ length: VARAS }, (_, i) => barraNoAr(eixo(Z.antena), o.noRaio(lado(i), RAIO_DA_ANTENA, Z.antena), 0.95 * kd, olhar, tons.antena, mastro, { semente: 71900 + i, claro: 0.7, afastada: 6 * k, ferrugem: 0.4 }))
  const tirantes = Array.from({ length: VARAS }, (_, i) => barraNoAr(eixo(Z.topo - 2), o.noRaio(lado(i), RAIO_DA_ANTENA - 1, Z.antena + 1), 0.55 * kd, olhar, tons.antena, mastro, { semente: 71910 + i, claro: 0.6, ferrugem: 0.2 }))
  return [
    barraNoAr(eixo(Z.cume - 1), eixo(Z.topo - 3), 2.1 * kd, olhar, tons.antena, mastro, { semente: 71920, claro: 0.8 }),
    ...varas,
    {
      forma: arco(0, cy, raio, 1.5 * kd, 0, VOLTA),
      mat: mastro,
      o: { bisel: 0, contorno: 0.36, metal: 0, semente: 71930, projeta: sobre(o, 30, 0.32, 2), textura: peleDoAro(0, cy, raio, 1.5 * kd, tons.antena, 0.35) },
    },
    ...(olhar === 1 ? tirantes : []),
    ...Array.from({ length: VARAS }, (_, i) => bolaDeFerro(o.noRaio(lado(i), RAIO_DA_ANTENA, Z.antena), 2.3 * kd, olhar, tons.antena, mastro, 71940 + i)),
    bolaDeFerro(eixo(Z.topo - 2), 3 * kd, olhar, tons.antena, mastro, 71950),
  ]
}

// ---------- a fila ----------

export function partesDoMirante(o: Obra, olhar: Olhar): PecaNaVista[] {
  return [aba(o, olhar), piso(o, olhar), roloDeCorda(o, olhar), ...escotilha(o, olhar), ...guardaCorpo(o, olhar), casinha(o, olhar), ...antena(o, olhar)]
}

/** A sombra redonda do mirante, longe do pé: é ela que conta a altura para quem olha de cima. */
export function sombraDoMirante(o: Obra): Sombra {
  const [x, y] = sombraDe([0, 0, Z.piso * o.k])
  return { forma: elipse(x, y, R.aba * o.k, R.aba * o.k), z: 0, suave: 5 * o.k, forca: 0.44 }
}
