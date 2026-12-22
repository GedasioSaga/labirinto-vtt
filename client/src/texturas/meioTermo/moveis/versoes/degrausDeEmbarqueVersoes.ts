/**
 * As outras versões dos DEGRAUS DE EMBARQUE (22/12/2026, item 16 do goal): sem os rolos de corda, a larga (de 1,6 casa, com
 * corrimão de corda) e a velha, com um degrau faltando. As tábuas, os banzos e os postes são os da peça
 * (`degrausDeEmbarque.ts`).
 */
import { contato, type Cena } from '../motor'
import { type ContextoDoMovel, type MontarMovel } from '../contexto'
import { capsula, type Ponto } from '../formas'
import { curvaPor, ESCURO_DO_MAR, liso, madeiraDeMar, porCorda } from '../apoioDoBarcoENavio'
import { porTopoDeTora } from '../apoioDoBarcoAVela'
import { AFINA, lugarDoPoste, novaDescida, porBanzos, porDegrau, porEspuma, porPoste, porSombraDaDescida, RAIO_DO_POSTE, type Descida } from '../degrausDeEmbarque'
import type { VersoesDesenhadas } from '.'

const FOLGA = 2.8

function porEscada(c: ContextoDoMovel, cena: Cena, d: Descida, limo = 0): void {
  cena.corDoPiso = ESCURO_DO_MAR
  porSombraDaDescida(cena, d)
  porBanzos(c, cena, d)
  for (let i = d.degraus - 1; i >= 0; i -= 1) porDegrau(c, cena, d, i, limo)
  porEspuma(c, cena, d)
}

// ---------- sem os rolos ----------

const montarSemRolos: MontarMovel = (c, cena) => {
  const d = novaDescida(c, { afina: AFINA, folga: FOLGA, sem: 11 })
  porEscada(c, cena, d)
  for (const lado of [-1, 1]) porPoste(c, cena, d.tons, { x: lado * (d.hw - RAIO_DO_POSTE - 1.6), y: -d.hh + RAIO_DO_POSTE + 1.4, sem: 51 + lado * 4, rolo: false })
}

// ---------- a larga ----------

/** A larga desce quase reta: a de partida, esticada, viraria um funil. */
const AFINA_DA_LARGA = 0.86

const montarLarga: MontarMovel = (c, cena) => {
  const d = novaDescida(c, { afina: AFINA_DA_LARGA, folga: FOLGA + 1, sem: 17 })
  porEscada(c, cena, d)
  // O corrimão: um cabo de cada lado, do poste do alto ao toco que sai da água.
  for (const lado of [-1, 1]) {
    const [x, y] = lugarDoPoste(d, lado)
    const [bx, by]: Ponto = [lado * (d.meia(d.hh) + 1.6), d.hh - 7]
    const toco = capsula(bx, by, bx, by, 3)
    cena.sombras.push(contato(toco, 0.3), { forma: toco, z: 9 })
    porCorda(c, cena, curvaPor([[x + lado * 2, y + 3], [x + lado * 4.6, y + (by - y) * 0.38], [bx + lado * 2, y + (by - y) * 0.74], [bx, by]], 5), 1.5, { sem: 61 + lado, projeta: { dist: 5, forca: 0.32, suave: 1.1 } })
    porTopoDeTora(c, cena, d.tons, [bx, by], 3.3, 63 + lado, { dist: 2.6, forca: 0.4, suave: 1 })
    porPoste(c, cena, d.tons, { x, y, sem: 33 + lado * 6, rolo: true })
  }
}

// ---------- a velha ----------

/** O degrau que caiu, contado do alto, e até onde sobrou madeira de cada lado (de -1 a 1). */
const O_QUE_CAIU = 2
const TOCOS: readonly Ponto[] = [[-1, -0.62], [0.74, 1]]
const LIMO_NA_VELHA = 0.62

const montarVelha: MontarMovel = (c, cena) => {
  const d = novaDescida(c, { afina: AFINA, folga: FOLGA, sem: 23, tons: madeiraDeMar(c.m.madeira, 0.72) })
  cena.corDoPiso = ESCURO_DO_MAR
  porSombraDaDescida(cena, d)
  porBanzos(c, cena, d)
  for (let i = d.degraus - 1; i >= 0; i -= 1) {
    if (i === O_QUE_CAIU) for (const corta of TOCOS) porDegrau(c, cena, d, i, LIMO_NA_VELHA, corta)
    else porDegrau(c, cena, d, i, LIMO_NA_VELHA)
  }
  porEspuma(c, cena, d)
  // Um poste ainda guarda a corda; o outro perdeu a dele, e sobrou o fiapo.
  const [x, y] = lugarDoPoste(d, -1)
  porPoste(c, cena, d.tons, { x, y, sem: 37, rolo: true })
  const [bx, by]: Ponto = [d.hw - RAIO_DO_POSTE - 2, -d.hh + RAIO_DO_POSTE + 2]
  porCorda(c, cena, curvaPor([[bx - 3, by + 3], [bx - 8, by + 7], [bx - 6, by + 13], [bx - 12, by + 16]], 4), 1.3, { sem: 67, tom: 0.86, projeta: { dist: 1.4, forca: 0.38, suave: 0.8 } })
  porPoste(c, cena, d.tons, { x: bx, y: by, sem: 39, rolo: false })
  cena.partes.push(c.peca(capsula(bx - 12, by + 16, bx - 15.4, by + 17.6, 0.5), liso([0xb4, 0x9c, 0x6d]), { bisel: 0, contorno: 0, alfa: 0.8 }))
}

export const versoesDosDegrausDeEmbarque: VersoesDesenhadas = { semRolos: montarSemRolos, larga: montarLarga, velha: montarVelha }
