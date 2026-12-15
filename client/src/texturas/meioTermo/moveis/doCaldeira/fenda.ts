/**
 * A FENDA DA CALDEIRA RACHADA (14/12/2026): o rasgo em raio que vai do pescoço até a borda do pé
 * (`caldeiraColossal.ts`). Ele corre em dentes, com dois galhos; a chapa abriu para fora, e por isso um lábio pega luz e o
 * outro não. No ombro, um remendo de cobre rebitado tapa o pior pedaço; dali para baixo a borra roxa achou caminho e
 * desce até o chão.
 */
import { hash, type Rgb } from '../../../ruido'
import { ruido, type MaterialDaPeca } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { pintarBorra, pintarCrosta, pocaDeBorra, type DesenhoDaPoca, type PontoDaBorra } from '../doTubulao/borra'
import { limitar, quina, type RemendoEmPe } from '../doCorpoEmPe/chapaEmPe'
import { comReflexo } from '../doTambor/reflexo'
import type { LuzNoCorpo, VistoNoCorpo } from '../doCorpoEmPe/corpo'

/** Em que lado da volta ela corre (radianos, 0 = a porta, negativo = à esquerda dela). */
const LADO_DA_FENDA = -0.82
/** O raio da borda do pé: a conta de quanto se andou sai dela (px do protótipo). */
const BORDA = 100.8
/** Até onde a fenda sobe (o pescoço), onde a barriga vira ombro e onde a borra começa a sair (px andados da borda). */
const FIM = 216
const OMBRO = 118
const COMECO_DA_BORRA = 152
/** Um dente a cada tantos px, e quanto cada um desvia (radianos). */
const PASSO_DOS_DENTES = 10
const DESVIO_DO_DENTE = 0.17
/** O remendo: onde está o meio dele (px andados) e as meias medidas. */
const REMENDO = { ao: 160, meiaVolta: 15, meiaAltura: 10.5 } as const

/** O fundo do rasgo: o escuro com um resto de roxo. */
const DE_DENTRO: Rgb = [0x45, 0x38, 0x4e]
const VOLTA_INTEIRA = Math.PI * 2

/** Quanto se andou da borda do pé para o alto (px do protótipo): subir conta, e chegar mais perto do eixo também. */
function andou(v: VistoNoCorpo, k: number): number {
  return (v.z + BORDA * k - v.r) / k
}

/** O desvio da fenda (radianos) a `ao` px: dentes ligados por retas. */
function dente(ao: number): number {
  const q = ao / PASSO_DOS_DENTES
  const i = Math.floor(q)
  const a = (hash(i, 3, 6471) - 0.5) * DESVIO_DO_DENTE
  const b = (hash(i + 1, 3, 6471) - 0.5) * DESVIO_DO_DENTE
  return a + (b - a) * (q - i)
}

export interface Fenda {
  /** Pinta o rasgo e a borra num ponto do corpo ou de uma cinta. */
  pintar(v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array): void
  readonly remendo: RemendoEmPe
  poca(mat: MaterialDaPeca): PecaNaVista[]
}

export interface PedidoDaFenda {
  readonly k: number
  readonly quartos: number
  readonly olhar: Olhar
  readonly ferro: TonsDoMetal
  readonly cobre: TonsDoMetal
  /** Quantos px vale um radiano da pele do corpo, e quanto ela andou (px, pelo perfil) no meio do remendo. */
  readonly raio: number
  readonly andadoNoRemendo: number
}

const DO_REMENDO = new Float32Array(7)

export function fendaDaCaldeira(p: PedidoDaFenda): Fenda {
  const { k, quartos, ferro, cobre, andadoNoRemendo } = p
  const [fx, fy] = naTela(quartos, Math.sin(LADO_DA_FENDA), Math.cos(LADO_DA_FENDA))
  const lado = Math.atan2(fx, fy)
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0, onda: 0 }
  // De cima a barriga se espreme num fio: ali a fenda desce reta, senão os dentes viram salpico.
  const deCima = p.olhar === 0
  const alvo = (ao: number): number => lado + dente(deCima && ao < OMBRO ? OMBRO : ao)
  const meioDoRemendo = alvo(REMENDO.ao)

  /** Quantos px de través, para a direita, do ponto até o lado `ang` da volta. */
  const deTraves = (v: VistoNoCorpo, ang: number): number => {
    let dif = v.ang - ang
    dif -= Math.round(dif / VOLTA_INTEIRA) * VOLTA_INTEIRA
    return (dif * v.r) / k
  }

  const pintarRasgo = (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array, ao: number, d: number): void => {
    if (ao > FIM) return
    const meia = (1.3 + 2.7 * degrau(FIM, OMBRO, ao)) * (1 + (deCima ? 0 : ruido(ao * 0.16, 2.4) * 0.8))
    let fora = Math.abs(d) * 0.86 - meia
    let deQueLado = d
    // Os galhos: um sobe para a direita, o outro desce para a esquerda; os dois morrem afinando.
    const galho = (de: number, comprido: number, sobe: number, inclina: number): void => {
      const t = ((ao - de) * sobe) / comprido
      if (t < 0 || t > 1) return
      const doGalho = deTraves(v, alvo(de)) - inclina * t * comprido - ruido(t * 4 + de, 1.3) * 6
      const f = Math.abs(doGalho) * 0.78 - 2.3 * (1 - t)
      if (f < fora) {
        fora = f
        deQueLado = doGalho
      }
    }
    galho(136, 30, 1, 0.95)
    galho(176, 24, -1, -0.9)
    if (!deCima) galho(74, 32, -1, -0.62)
    if (fora > 9) return
    if (fora > 0) enferrujar(s, 0.55 * degrau(9, 1, fora) * degrau(-0.2, 0.3, ruido(v.ang * 9 + 3, ao * 0.11)), 0.4, luz.direta)
    if (fora >= 0) {
      // A chapa abriu para fora: o lábio da direita olha para a luz, o da esquerda está de costas.
      const perto = 1 - Math.min(1, fora / 5)
      clarear(s, 1 + (deQueLado > 0 ? 0.26 : -0.3) * perto)
      puxar(s, ferro.faixa, quina(fora - 0.5, 1) * (deQueLado > 0 ? 0.5 : 0.1) * degrau(-0.3, 0.1, ruido(ao * 0.3, 8.2)))
      return
    }
    puxar(s, DE_DENTRO, Math.min(1, -fora / 0.8))
  }

  /** A borra que desce pela fenda abaixo do remendo e se abre no pé; e um fio solto, que sai do galho da esquerda. */
  const pintarDescida = (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array, ao: number, d: number): void => {
    if (ao > COMECO_DA_BORRA) return
    const solta = deCima ? 0.2 : 1
    const largura = 0.8 + 7.4 * degrau(COMECO_DA_BORRA, 18, ao) + ruido(ao * 0.13, 6.1) * 2.6 * solta
    const doMeio = d + ruido(ao * 0.06, 9.2) * 4 * solta
    let dentro = largura - Math.abs(doMeio)
    let encosta = -doMeio / Math.max(1, largura)
    if (!deCima && ao < 62) {
      const doFio = deTraves(v, lado - 0.27) + ruido(ao * 0.08, 4.4) * 3
      const noFio = Math.min(2.6 - Math.abs(doFio), ao - 33)
      if (noFio > dentro) {
        dentro = noFio * 1.6
        encosta = -doFio / 2.6
      }
    }
    if (dentro <= -4) return
    if (dentro <= 0) {
      pintarCrosta(s, -dentro * k, k, ruido(v.ang * 23, ao * 0.2))
      return
    }
    ponto.dentro = dentro * k
    ponto.encosta = limitar(encosta * 1.2, -1, 1)
    ponto.base = luz.direta * 0.8
    ponto.onda = ruido(v.ang * 11 + 1, ao * 0.07)
    pintarBorra(s, ponto, k, Math.min(1, dentro / 0.9))
  }

  return {
    remendo: { ang: meioDoRemendo, s: andadoNoRemendo, meiaVolta: REMENDO.meiaVolta * k, meiaAltura: REMENDO.meiaAltura * k },
    pintar(v, luz, s) {
      const ao = andou(v, k)
      const d = deTraves(v, alvo(ao))
      if (d > 60 || d < -60) return
      const noRemendo = ao > OMBRO + 18 && ao < 200 && Math.abs(v.s - andadoNoRemendo) < REMENDO.meiaAltura * k && Math.abs(deTraves(v, meioDoRemendo)) * k * (p.raio / v.r) < REMENDO.meiaVolta * k
      if (noRemendo) {
        // O remendo veio de outra chapa, de cobre: o relevo dele já está em `s`, e aqui muda só a cor.
        const luma = 0.3 * s[0] + 0.59 * s[1] + 0.11 * s[2]
        pintarTom(cobre, luz.direta, DO_REMENDO)
        const daqui = 0.3 * DO_REMENDO[0] + 0.59 * DO_REMENDO[1] + 0.11 * DO_REMENDO[2]
        const ajuste = limitar(luma / daqui, 0.7, 1.3)
        for (let i = 0; i < 3; i += 1) s[i] += (DO_REMENDO[i] * ajuste - s[i]) * 0.78
        return
      }
      pintarRasgo(v, luz, s, ao, d)
      pintarDescida(v, luz, s, ao, d)
    },
    // O corpo, do lado da luz, ainda deixa a poça num tom mais fundo que o da borra ao sol.
    poca: (mat) => comReflexo(pocaDeBorra(POCA, 0, 0, (x, y) => naTela(quartos, x, y), k, mat, (x, y) => 0.34 + 0.4 * degrau(116 * k, 98 * k, Math.sqrt(x * x + y * y))), k),
  }
}

/** Quanto se andou (a medida de `andou`) no ponto do corpo a `r` do eixo e `z` do chão, e onde fica o meio do remendo. */
export function andouAte(r: number, z: number): number {
  return z + BORDA - r
}
export const ANDADO_DO_REMENDO = REMENDO.ao

/** A poça no chão, no pé da fenda: presa na borda do pé, com barrigas para o canto da frente à esquerda. */
const POCA: DesenhoDaPoca = {
  barrigas: [
    { de: [-70, 66], ate: [-80, 78], r0: 11, r1: 14 },
    { de: [-80, 78], ate: [-98, 78], r0: 12, r1: 8 },
    { de: [-78, 80], ate: [-84, 99], r0: 11, r1: 7.5 },
    { de: [-70, 78], ate: [-57, 96], r0: 9, r1: 4.6 },
    { de: [-92, 84], ate: [-101, 93], r0: 8, r1: 4 },
  ],
  gotas: [
    { x: -110, y: 100, r: 3 },
    { x: -69, y: 106, r: 2.6 },
    { x: -106, y: 64, r: 2.2 },
  ],
}
