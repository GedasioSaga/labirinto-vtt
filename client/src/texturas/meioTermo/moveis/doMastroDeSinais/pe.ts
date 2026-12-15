/**
 * DO CHÃO ATÉ O MIRANTE (14/12/2026): a sapata chumbada, a coluna que afina, a escada de mão até a escotilha, o colar de
 * onde saem os estais, e os quatro estais com o esticador e o bloco de ancoragem no canto.
 *
 * De cima só se veem os estais e os blocos: o mirante tapa o resto. Na 3/4 aparece tudo, e quem está ATRÁS da coluna
 * entra na fila antes dela (a conta é do lado da tela, e não da peça, porque a peça pode vir girada).
 */
import { hash, type Rgb } from '../../../ruido'
import { elipse, poligono } from '../formas'
import { contato, ruido, type Sombra } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom } from '../doTubulao/chapa'
import { andadoNoPerfil, noOlhar, silhuetaDaCinta, silhuetaDoCorpo, type Perfil, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, bolaDeFerro, caboNoAr, sombraDaBarra } from '../doCorpoEmPe/barras'
import { texturaDaChapaEmPe, texturaDoAnel } from '../doCorpoEmPe/chapaEmPe'
import { casco } from '../daTrelica/ferro'
import { faceDeitada, R, silhuetaDoPrisma, sobre, sombraDe, Z, type Obra } from './obra'

const RAIO_DO_PE = 21
const RAIO_DO_ALTO = 12.5
const RAIO_DA_SAPATA = 31
const COLUNA: Perfil = [[RAIO_DO_PE + 1.4, Z.pe - 1], [RAIO_DO_PE, Z.pe + 2], [RAIO_DO_ALTO, Z.aba]]
const SAPATA: Perfil = [[RAIO_DA_SAPATA, 0], [RAIO_DA_SAPATA, Z.pe - 2.4], [RAIO_DA_SAPATA - 1.6, Z.pe - 0.8], [RAIO_DO_PE - 1, Z.pe]]
/** A que alturas as chapas da coluna se encontram. */
const EMENDAS = [36, 72]

/** O canto onde cada estai morre, e quanto o bloco dele mede. */
const CANTO = 101
const MEIO_BLOCO = 7.4
const ALTO_DO_BLOCO = 7
const DIAGONAL = Math.PI / 4
/** De que lado a escada sobe (na planta da peça) e a que distância do eixo: logo abaixo da escotilha. */
export const LADO_DA_ESCADA = 0.98
export const RAIO_DA_ESCOTILHA = 32
const RAIO_DA_ESCADA = 25.5
const PEDRA_DO_BLOCO: Rgb = [0x58, 0x4e, 0x5a]
const PEDRA_NA_LUZ: Rgb = [0x7c, 0x6e, 0x76]

function escalado(perfil: Perfil, k: number): Perfil {
  return perfil.map(([r, z]) => [r * k, z * k] as const)
}

/** O raio da coluna numa altura. */
function raioEm(z: number): number {
  return RAIO_DO_PE + ((RAIO_DO_ALTO - RAIO_DO_PE) * (z - Z.pe - 2)) / (Z.aba - Z.pe - 2)
}

// ---------- os estais ----------

interface Estai {
  readonly lado: number
  readonly alto: Ponto3
  readonly baixo: Ponto3
  readonly atras: boolean
}

function estais(o: Obra): Estai[] {
  return Array.from({ length: 4 }, (_, i): Estai => {
    const lado = DIAGONAL + (i * Math.PI) / 2
    const baixo = o.em(Math.cos(lado) * CANTO * Math.SQRT2, Math.sin(lado) * CANTO * Math.SQRT2, ALTO_DO_BLOCO + 2)
    return { lado, alto: o.noRaio(lado, raioEm(Z.colar) + 3.4, Z.colar), baixo, atras: baixo[1] < 0 }
  })
}

/** Um ponto do cabo: ele cede um pouco no meio. */
function noEstai(e: Estai, t: number, k: number): Ponto3 {
  const cede = 4 * t * (1 - t) * 4.5 * k
  return [e.alto[0] + (e.baixo[0] - e.alto[0]) * t, e.alto[1] + (e.baixo[1] - e.alto[1]) * t, e.alto[2] + (e.baixo[2] - e.alto[2]) * t - cede]
}

/** Poucos trechos bastam: o cabo quase não cede, e cada trecho a mais é pago na diagonal inteira da pegada. */
const PASSOS_DO_CABO = 4

function umEstai(o: Obra, e: Estai, i: number, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  const cabo = Array.from({ length: PASSOS_DO_CABO + 1 }, (_, j) => noEstai(e, j / PASSOS_DO_CABO, k))
  // O esticador, perto do chão: cada um ficou apertado num ponto.
  const comeca = 0.8 + 0.05 * hash(i, 2, 71200)
  return [
    caboNoAr(cabo, 1.05 * kd, olhar, tons.cabo, mastro, { semente: 71200 + i, claro: 0.62, ferrugem: 0.55 }),
    barraNoAr(noEstai(e, comeca, k), noEstai(e, comeca + 0.09, k), 2 * kd, olhar, tons.ferroFino, mastro, { semente: 71210 + i, claro: 0.6, ferrugem: 0.7 }),
  ]
}

/** O bloco de pedra fundida onde o estai morre, com a argola. */
function umBloco(o: Obra, e: Estai, i: number, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  const torto = (hash(i, 4, 71220) - 0.5) * 0.24
  const meio = CANTO * Math.SQRT2
  const planta = [0, 1, 2, 3].map((q): Ponto3 => {
    const a = e.lado + torto + DIAGONAL + (q * Math.PI) / 2
    const r = MEIO_BLOCO * Math.SQRT2 * (0.94 + 0.12 * hash(i, 10 + q, 71220))
    return o.em(Math.cos(e.lado) * meio + Math.cos(a) * r, Math.sin(e.lado) * meio + Math.sin(a) * r, 0)
  })
  const emCima = planta.map(([x, y]): Ponto3 => [x, y, ALTO_DO_BLOCO * k])
  const pedra = (direta: number) =>
    ({
      bisel: 0.9 * kd,
      contorno: 0.34,
      metal: 0,
      semente: 71230 + i,
      textura: (_u: number, _v: number, X: number, Y: number, peca: { su: number; sv: number }, s: Float32Array): void => {
        const grao = ruido(X * 0.09 + peca.su, Y * 0.09)
        for (let q = 0; q < 3; q += 1) s[q] = PEDRA_DO_BLOCO[q] + (PEDRA_NA_LUZ[q] - PEDRA_DO_BLOCO[q]) * degrau(0.3, 1, direta + grao * 0.7)
        clarear(s, (direta < 0.3 ? 0.7 : 1) * (1 + ruido(X * 0.5, Y * 0.5 + peca.sv) * 0.14))
        // A ferrugem da argola escorreu em volta dela.
        const d = Math.hypot(X - emCima.reduce((m, p) => m + p[0], 0) / 4, Y - emCima.reduce((m, p) => m + p[1] - olhar * p[2], 0) / 4) / k
        enferrujar(s, 0.6 * degrau(6.4, 2, d + grao * 4), 0.35, direta)
        assentar(s)
      },
    }) as const
  const argola: Ponto3 = [e.baixo[0], e.baixo[1], (ALTO_DO_BLOCO + 1) * k]
  const lados: PecaNaVista[] = olhar === 0 ? [] : [{ forma: silhuetaDoPrisma(planta, ALTO_DO_BLOCO * k, olhar), mat: mastro, o: pedra(0.12) }]
  return [...lados, { forma: faceDeitada(emCima, olhar), mat: mastro, o: pedra(0.62) }, bolaDeFerro(argola, 2.7 * kd, olhar, tons.ferro, mastro, 71240 + i)]
}

// ---------- a coluna ----------

function sapata(o: Obra): PecaNaVista {
  const perfil = escalado(SAPATA, o.k)
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, 1),
    mat: o.mastro,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 71010,
      textura: texturaDoAnel({
        perfil,
        cx: 0,
        cy: 0,
        olhar: 1,
        tons: o.tons.coluna,
        k: o.k,
        semente: 71010 + o.semente,
        gomos: 4,
        porcas: { r: 26.6 * o.k, quantas: 8, raio: 2.1 * o.kd },
        ferrugem: 1.5,
        // A borda de pé da sapata fica um tom abaixo da face deitada: é o que mostra a grossura dela.
        sombra: (v) => (v.nz < 0.5 ? 0.62 : 0.7 * degrau((RAIO_DO_PE + 4) * o.k, (RAIO_DO_PE + 0.5) * o.k, v.r)),
      }),
    },
  }
}

function coluna(o: Obra): PecaNaVista {
  const { k } = o
  const perfil = escalado(COLUNA, k)
  const andado = andadoNoPerfil(perfil)
  const emS = (z: number): number => andado[1] + ((z * k - perfil[1][1]) * (andado[2] - andado[1])) / (perfil[2][1] - perfil[1][1])
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, 1),
    mat: o.mastro,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 71020,
      textura: texturaDaChapaEmPe({
        perfil,
        cx: 0,
        cy: 0,
        olhar: 1,
        tons: o.tons.coluna,
        emendas: EMENDAS.map(emS),
        topo: andado[2],
        raio: 17 * k,
        chapas: 2,
        k: k * 0.7,
        semente: 71020 + o.semente,
        ferrugem: 1.2,
        // O mirante faz sombra no alto da coluna, mais comprida do lado de lá da luz.
        sombra: (v) => 0.85 * degrau(66 * k, 84 * k, v.z + v.ux * 5 * k),
      }),
    },
  }
}

function colar(o: Obra): PecaNaVista {
  const r = raioEm(Z.colar)
  const perfil = escalado([[r + 0.4, Z.colar - 4], [r + 2.8, Z.colar - 3], [r + 2.8, Z.colar + 2.4], [r - 0.2, Z.colar + 3.6]], o.k)
  // O disco de cima do colar não existe: ali sobe a coluna.
  const acima = escalado([[raioEm(Z.colar + 3.6), Z.colar + 3.6], [RAIO_DO_ALTO, Z.aba]], o.k)
  return {
    forma: silhuetaDaCinta(perfil, acima, 1),
    mat: o.mastro,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: 71030,
      projeta: sobre(o, 9, 0.36, 1.4),
      textura: texturaDoAnel({ perfil, cx: 0, cy: 0, olhar: 1, tons: o.tons.ferro, k: o.k, semente: 71030, gomos: 2, ferrugem: 1.2 }),
    },
  }
}

const ALETAS = 8
const ALETA = { de: RAIO_DO_PE - 2, ate: RAIO_DA_SAPATA - 1.6, alta: 25, meia: 1.3 } as const

/** As aletas que escoram a coluna na sapata: chapas em triângulo, de pé, uma a cada oitavo de volta. */
function aletas(o: Obra): { atras: PecaNaVista[]; frente: PecaNaVista[] } {
  const { k, tons, mastro } = o
  const todas = Array.from({ length: ALETAS }, (_, i) => {
    const a = ((i + 0.5) * 2 * Math.PI) / ALETAS
    const canto = (r: number, lado: number, z: number): Ponto3 => o.em(Math.cos(a) * r - Math.sin(a) * lado * ALETA.meia, Math.sin(a) * r + Math.cos(a) * lado * ALETA.meia, z)
    const pontos = [-1, 1].flatMap((lado) => [canto(ALETA.de, lado, Z.pe), canto(ALETA.ate, lado, Z.pe), canto(ALETA.ate, lado, Z.pe + 2.6), canto(ALETA.de, lado, ALETA.alta)])
    const rumo = o.em(Math.cos(a), Math.sin(a), 0)
    // A chapa de lado mostra a face; a luz vem da esquerda, e a da direita fica no escuro.
    const direta = 0.42 - 0.34 * (rumo[0] / k)
    const [bx, by] = noOlhar(canto(ALETA.ate, 0, Z.pe + 2.6), 1)
    const [cx, cy] = noOlhar(canto(ALETA.de, 0, ALETA.alta), 1)
    const l = Math.hypot(cx - bx, cy - by) || 1
    const peca: PecaNaVista = {
      forma: poligono(casco(pontos.map((p) => noOlhar(p, 1)))),
      mat: mastro,
      o: {
        bisel: 0,
        contorno: 0.36,
        metal: 0,
        semente: 71050 + i,
        projeta: sobre(o, 10, 0.32, 1.4),
        textura: (_u, _v, X, Y, peca, s) => {
          // A quina inclinada, que pega a luz de cima.
          const daQuina = Math.abs(((X - bx) * (cy - by) - (Y - by) * (cx - bx)) / l) / k
          pintarTom(tons.coluna, direta + 0.5 * degrau(2.4, 0.6, daQuina), s)
          enferrujar(s, 0.7 * degrau(0.02, 0.3, ruido(X * 0.14 + peca.su, Y * 0.14)), 0.5, direta)
          assentar(s)
        },
      },
    }
    return { peca, y: rumo[1] }
  })
  return { atras: todas.filter((q) => q.y < 0).map((q) => q.peca), frente: todas.filter((q) => q.y >= 0).map((q) => q.peca) }
}

/** A escada de mão: duas longarinas e os degraus, presa à coluna por dois braços curtos. Um degrau caiu. */
function escada(o: Obra): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  const meia = 5.2 / RAIO_DA_ESCADA
  const alto = Z.aba + 1
  const pecas: PecaNaVista[] = []
  for (const z of [30, 58]) {
    pecas.push(barraNoAr(o.noRaio(LADO_DA_ESCADA, raioEm(z) - 1, z), o.noRaio(LADO_DA_ESCADA, RAIO_DA_ESCADA, z), 1.3 * kd, 1, tons.ferro, mastro, { semente: 71300 + z, claro: 0.4 }))
  }
  const passo = 7.6 / Math.sqrt(kd)
  for (let z = Z.pe + 5, i = 0; z < alto - 4; z += passo, i += 1) {
    if (i === 4) continue
    pecas.push(barraNoAr(o.noRaio(LADO_DA_ESCADA + meia, RAIO_DA_ESCADA, z), o.noRaio(LADO_DA_ESCADA - meia, RAIO_DA_ESCADA, z), 0.95 * kd, 1, tons.ferroFino, mastro, { semente: 71320 + i, claro: 0.74 }))
  }
  for (const lado of [meia, -meia]) {
    pecas.push(barraNoAr(o.noRaio(LADO_DA_ESCADA + lado, RAIO_DA_ESCADA, 3), o.noRaio(LADO_DA_ESCADA + lado, RAIO_DA_ESCADA, alto), 1.25 * kd, 1, tons.ferroFino, mastro, { semente: 71340 + (lado > 0 ? 0 : 1), claro: 0.8, afastada: 3 * k, ferrugem: 0.6 }))
  }
  return pecas
}

// ---------- a fila ----------

/** O que fica atrás da coluna na tela, ela, e o que fica na frente. */
export function partesDoPe(o: Obra, olhar: Olhar): { atras: PecaNaVista[]; meio: PecaNaVista[]; frente: PecaNaVista[] } {
  const todos = estais(o)
  const blocos = todos.flatMap((e, i) => umBloco(o, e, i, olhar))
  const de = (atras: boolean): PecaNaVista[] => todos.flatMap((e, i) => (e.atras === atras ? umEstai(o, e, i, olhar) : []))
  if (olhar === 0) return { atras: [...blocos, ...de(true), ...de(false)], meio: [], frente: [] }
  const aEscada = escada(o)
  const asAletas = aletas(o)
  const escadaAtras = o.noRaio(LADO_DA_ESCADA, RAIO_DA_ESCADA, 0)[1] < 0
  return {
    atras: [...blocos, ...de(true)],
    meio: [sapata(o), ...asAletas.atras, ...(escadaAtras ? aEscada : []), coluna(o), ...asAletas.frente, colar(o), ...(escadaAtras ? [] : aEscada)],
    frente: de(false),
  }
}

/** Em que ponto do cabo a sombra dele sai de baixo da do mirante: duas sombras somadas fariam um nó escuro. */
function saiDaSombra(o: Obra, e: Estai): number {
  const [mx, my] = sombraDe([0, 0, Z.piso * o.k])
  for (let t = 0; t < 1; t += 0.02) {
    const [x, y] = sombraDe(noEstai(e, t, o.k))
    if (Math.hypot(x - mx, y - my) > (R.aba - 1) * o.k) return t
  }
  return 1
}

export function sombrasDoPe(o: Obra): Sombra[] {
  const { k, kd } = o
  return [
    contato(elipse(1.4 * k, 1.6 * k, (RAIO_DA_SAPATA + 1) * k, (RAIO_DA_SAPATA + 1) * k), 0.4),
    ...estais(o).flatMap((e): Sombra[] => {
      const [x, y] = sombraDe(e.baixo)
      return [sombraDaBarra(noEstai(e, saiDaSombra(o, e), k), noEstai(e, 1, k), 1.1 * kd, 0.26), { forma: elipse(x, y, 9.4 * k, 8.8 * k), z: 0, suave: 3 * k, forca: 0.34 }]
    }),
  ]
}
