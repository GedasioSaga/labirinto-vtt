/**
 * As VERSÕES dos TENTÁCULOS (22/12/2026, item 16 do goal): em S, em laço, o nó de oito, a ponta saindo da água e a ponta
 * saindo do piso rachado. A versão de partida (em C) é o `montarTentaculos` de `../tentaculos.ts`.
 *
 * O LAÇO deixa no meio um vão de uma casa: é onde fica a ficha agarrada. O NÓ é o bicho inteiro visto de cima: os oito
 * braços nascem numa roda, giram juntos em volta dela e cada um passa por cima do seguinte, até o oitavo passar por cima do
 * primeiro. Saindo do meio em raios, sem o giro, eles liam como estrela-do-mar. As duas PONTAS são curtas e grossas: a da
 * água se enrola como broto de samambaia, a do piso vira para o outro lado, levantando as lajes.
 */
import type { MontarMovel } from '../contexto'
import type { Ponto } from '../formas'
import { VOLTA } from '../apoioDoMarBravo'
import { caminhoComPonta, formaDoBraco, novoBraco, peleDe, porBocaNaAgua, porBraco, porCimaDeTudo, porLajesRachadas } from '../apoioDosTentaculos'
import { paraSombra, porSombraDoCorpo } from '../apoioDoBarcoENavio'
import { afinando, ALTURA_DOS_TENTACULOS, naPegada } from '../tentaculos'
import type { VersoesDesenhadas } from '.'

const emS: MontarMovel = (c, cena) => {
  const { k, em, limite } = naPegada(c)
  const pele = peleDe(c.m.pele)
  const pontos = [em(-96, -44), em(-108, -4), em(-88, 38), em(-46, 54), em(-8, 32), em(10, -8), em(32, -46), em(72, -58), em(106, -36), em(112, 6), em(94, 40)]
  const braco = novoBraco({ pontos: caminhoComPonta(pontos, 1, 1.15, 25 * k, 8 * k), grossura: afinando(26 * k, 2.5 * k), sem: 67 })
  const [x, y] = pontos[0]
  porBocaNaAgua(c, cena, x, y, 26 * k, k, limite, 430)
  porBraco(c, cena, braco, pele, { saida: 'agua', alto: ALTURA_DOS_TENTACULOS * c.g * k })
  cena.corDoPiso = pele.fundo
}

/** O vão do laço (px): uma casa, para a ficha caber. */
const VAO_DO_LACO = 28

const laco: MontarMovel = (c, cena) => {
  const { k, em, limite } = naPegada(c)
  const pele = peleDe(c.m.pele)
  // A volta é redonda em qualquer pegada: o meio dela anda com a pegada, o raio cresce com a grossura.
  const [mx, my] = em(42, -20)
  const raio = (VAO_DO_LACO + 17) * k
  const naVolta = ([graus, foge]: Ponto): Ponto => {
    const a = (graus * Math.PI) / 180
    return [mx + Math.cos(a) * (raio + foge * k), my + Math.sin(a) * (raio + foge * k)]
  }
  /** Chega abrindo, dá a volta redonda e sai para cruzar o próprio braço: os graus e quanto foge do raio (px). */
  const volta: readonly Ponto[] = [[100, 14], [66, 7], [30, 2], [-15, 0], [-60, 0], [-105, 0], [-150, 0], [-192, 0], [-228, 0], [-252, 9], [-268, 21]]
  const pontos: Ponto[] = [em(-100, -8), em(-86, 28), em(-46, 49), em(-4, 48), ...volta.map(naVolta)]
  const braco = novoBraco({ pontos: caminhoComPonta(pontos, 1, 1, 14 * k, 6 * k), grossura: afinando(25 * k, 2.4 * k, 0.8), sem: 93, torce: 0.8 })
  const [x, y] = pontos[0]
  porBocaNaAgua(c, cena, x, y, 25 * k, k, limite, 450)
  porBraco(c, cena, braco, pele, { saida: 'agua', alto: ALTURA_DOS_TENTACULOS * c.g * k, passaPorCima: { em: 0.55, de: 0.68, ate: 0.9 } })
  cena.corDoPiso = pele.fundo
}

/**
 * Os braços do nó, na ordem da roda: quanto cada um foge do compasso (em voltas), até onde vai (fração da pegada), a meia
 * grossura do pé (px), para que lado a ponta enrola e quantas voltas ela dá.
 */
const BRACOS_DO_NO: readonly (readonly [foge: number, longe: number, pe: number, vira: 1 | -1, voltas: number])[] = [
  [0, 1, 16.5, 1, 1.05],
  [0.014, 0.84, 12.5, 1, 1.25],
  [-0.018, 0.98, 14.5, -1, 0.95],
  [0.01, 0.9, 12.5, 1, 1.2],
  [-0.006, 1, 16, 1, 1],
  [0.02, 0.86, 13, -1, 1.05],
  [-0.014, 0.97, 15, 1, 1.15],
  [0.004, 0.88, 13, -1, 1],
]
/** O raio da roda em que eles nascem (px) e quanto cada um anda em volta dela até a ponta (rad). */
const RODA_DO_NO = 23
const GIRO_DO_NO = 1.9

const noDeOito: MontarMovel = (c, cena) => {
  const { k, limite } = naPegada(c)
  const pele = peleDe(c.m.pele)
  const [rx, ry] = [c.hw - 31 * k, c.hh - 27 * k]
  const bracos = BRACOS_DO_NO.map(([foge, longe, pe, vira, voltas], i) => {
    const pontos = [0, 0.2, 0.4, 0.6, 0.8, 1].map((q): Ponto => {
      const a = (i / BRACOS_DO_NO.length + foge) * VOLTA + GIRO_DO_NO * Math.pow(q, 0.8)
      const abre = Math.pow(q, 1.5)
      const perto = (RODA_DO_NO + 20 * q) * k * (1 - abre)
      return [Math.cos(a) * (perto + rx * longe * abre), Math.sin(a) * (perto + ry * longe * abre)]
    })
    return novoBraco({ pontos: caminhoComPonta(pontos, vira, voltas, 13 * k, 4.4 * k), grossura: afinando(pe * k, 1.9 * k, 0.8), sem: 120 + i * 13 })
  })
  porBocaNaAgua(c, cena, 0, 0, 30 * k, k, limite, 470, 1.25)
  porSombraDoCorpo(cena, paraSombra(bracos.map(formaDoBraco)), ALTURA_DOS_TENTACULOS * c.g * k * 0.6)
  // Do último ao primeiro, cada um cobre o seguinte; e o último volta por cima do primeiro, para fechar a roda.
  for (const b of [...bracos].reverse()) porBraco(c, cena, b, pele, { saida: 'agua', alto: 0, projeta: { dist: 5 * k, forca: 0.4, suave: 2 } })
  porCimaDeTudo(c, cena, bracos[bracos.length - 1], pele, { em: 0.27, de: 0.33, ate: 0.8 })
  cena.corDoPiso = pele.fundo
}

const pontaNaAgua: MontarMovel = (c, cena) => {
  const { k, em, limite } = naPegada(c)
  const pele = peleDe(c.m.pele)
  const pontos = [em(-78, 22), em(-52, -10), em(-14, -34), em(30, -40), em(66, -22)]
  const braco = novoBraco({ pontos: caminhoComPonta(pontos, 1, 1.75, 44 * k, 11 * k), grossura: afinando(34 * k, 3 * k, 1.05), sem: 151, torce: 0.9 })
  const [x, y] = pontos[0]
  porBocaNaAgua(c, cena, x, y, 34 * k, k, limite, 490, 1.35)
  porBraco(c, cena, braco, pele, { saida: 'agua', alto: ALTURA_DOS_TENTACULOS * c.g * k * 1.1 })
  cena.corDoPiso = pele.fundo
}

const pontaNoPiso: MontarMovel = (c, cena) => {
  const { k, em } = naPegada(c)
  const pele = peleDe(c.m.pele)
  const pontos = [em(65, 21), em(50, -15), em(14, -42), em(-34, -48), em(-74, -26), em(-88, 14)]
  const braco = novoBraco({ pontos: caminhoComPonta(pontos, -1, 1.05, 26 * k, 8 * k), grossura: afinando(31 * k, 2.8 * k), sem: 177 })
  const [x, y] = pontos[0]
  porLajesRachadas(c, cena, x, y, 31 * k, k, 510)
  porBraco(c, cena, braco, pele, { saida: 'piso', alto: ALTURA_DOS_TENTACULOS * c.g * k * 1.1 })
  cena.corDoPiso = pele.fundo
}

export const versoesDosTentaculos: VersoesDesenhadas = { emS, laco, noDeOito, pontaNaAgua, pontaNoPiso }
