/**
 * CALDEIRA COLOSSAL (14/12/2026): um sino de ferro de quatro casas, com a fornalha na frente. De cima são três círculos,
 * um dentro do outro (a borda do pé com 28 rebites, a cinta do ombro e a do pescoço), com o ombro abaulado entre eles; na
 * 3/4 é um sino que sobe três casas, com o cano de saída dobrando para trás.
 *
 * Três versões, cada uma com a sua construção: ACESA (esta: fogo atrás das cinco barras, braço da válvula erguido,
 * ponteiro na faixa de perigo, o ferro quente em volta da porta), FRIA (a grade erguida, a cinza no chão, o braço caído) e
 * RACHADA (a fenda em raio do pescoço à borda, o remendo e a borra roxa que desce até o chão).
 *
 * Não confundir com a `caldeiraAVapor.ts`: aquela é um cilindro deitado, de oficina.
 *
 * TAMANHO. Tudo acompanha o menor lado da pegada, a altura também. AS DUAS VISTAS saem da mesma descrição
 * (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 3 * G }`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { capsula } from './formas'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ruido, type Cena, type Sombra } from './motor'
import { montarNasDuasVistas, naTela, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { pregar, quartosDoGiro } from './pipaDeitada'
import { degrau, PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { texturaDaChapaEmPe, texturaDoAnel } from './doCorpoEmPe/chapaEmPe'
import { andadoNoPerfil, cintaNoPerfil, silhuetaDaCinta, silhuetaDoCorpo, sombraDoCorpo, type LuzNoCorpo, type Perfil, type VistoNoCorpo } from './doCorpoEmPe/corpo'
import { pintarFuligem } from './doChamine/boca'
import { calorNoMetal, cinzaNoChao, portaDaFornalha, sombraDaCinza, type PedidoDaPorta } from './doCaldeira/porta'
import { ANDADO_DO_REMENDO, andouAte, fendaDaCaldeira, type Fenda } from './doCaldeira/fenda'
import { ALTURA_DA_VALVULA, canoDeSaida, manometro, noLugar, sombraDoCanoDeSaida, valvula, type Caldeira } from './doCaldeira/topo'

/** O vapor que escapa da válvula, no alto e no meio da pegada: um fio a cada 2,4 s. Só na acesa. */
export const ANIMACAO_DA_CALDEIRA_COLOSSAL: AnimacaoDoMovel = { animador: 'vapor', pivo: { x: 0.5, y: 0.5 }, periodoMs: 2400 }

// ---------- as medidas (px do protótipo, numa caldeira de 4 casas; 56 px = 1 casa) ----------

const LADO_DA_PEGADA = 224
/** A borda do pé (o círculo de 3,6 casas), de cobre, com os rebites na face de cima. */
const BORDA_DO_PE: Perfil = [[100.8, 0], [100.8, 11.6], [99, 13.8], [87, 14.6]]
const REBITES_DA_BORDA = 28
/** O sino: abre no pé, quase reto na barriga, e fecha no ombro abaulado. */
const SINO: Perfil = [[92.6, 14], [88.4, 24], [84.4, 38], [81.8, 56], [80, 76], [77.6, 91], [73, 104], [65.4, 115.5], [55, 124.6], [43, 130.8], [32, 133.6]]
/** O pescoço (o círculo de 1,2 casa): a cinta de cobre e a calota de ferro em que a válvula se apoia. */
const PESCOCO: Perfil = [[33.6, 131], [35.6, 132.4], [35.6, 140], [33.6, 142], [28, 142.6]]
const CALOTA: Perfil = [[29.6, 142], [28.8, 148], [25, 153], [17.6, 156.6], [8, 158]]
/** Entre que alturas do sino fica a cinta do ombro (o círculo de 2,6 casas), e quanto ela é mais grossa. */
const CINTA_DO_OMBRO = { de: 96, ate: 105.5, alto: 2.2 } as const
/** Onde as chapas se emendam. */
const EMENDAS = [64, 120] as const
const CHAPAS_POR_VOLTA = 8
const RAIO_DA_PELE = 78

function escalado(perfil: Perfil, k: number): Perfil {
  return perfil.map(([r, z]): readonly [number, number] => [r * k, z * k])
}

/** Quanto se anda pelo sino até a altura `z` (px do protótipo). */
function andadoAteAltura(z: number): number {
  const andado = andadoNoPerfil(SINO)
  const i = Math.max(1, SINO.findIndex((p) => p[1] >= z))
  const t = (z - SINO[i - 1][1]) / (SINO[i][1] - SINO[i - 1][1])
  return andado[i - 1] + (andado[i] - andado[i - 1]) * t
}

/** A altura do sino em que fica o meio do remendo da rachada. */
function alturaDoRemendo(): number {
  for (let i = 1; i < SINO.length; i += 1) {
    const [a, b] = [andouAte(...SINO[i - 1]), andouAte(...SINO[i])]
    if (ANDADO_DO_REMENDO <= b) return SINO[i - 1][1] + ((SINO[i][1] - SINO[i - 1][1]) * (ANDADO_DO_REMENDO - a)) / (b - a)
  }
  return SINO[SINO.length - 1][1]
}

// ---------- as partes ----------

type PorCima = (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void

/** Um anel de cobre em volta do corpo. */
function anelDeCobre(q: Caldeira, perfil: Perfil, acima: Perfil | undefined, olhar: Olhar, semente: number, gomos: number, rebites: number, porCima?: PorCima): PecaNaVista {
  const { k, kd } = q
  return {
    forma: acima === undefined ? silhuetaDoCorpo(perfil, 0, 0, olhar) : silhuetaDaCinta(perfil, acima, olhar),
    mat: q.matCobre,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente,
      // A sombra que ele faz no corpo está na textura do corpo.
      textura: texturaDoAnel({
        perfil,
        cx: 0,
        cy: 0,
        olhar,
        tons: q.cobre,
        k,
        semente: semente + q.semente,
        gomos,
        porcas: rebites > 0 ? { r: 94.6 * k, quantas: rebites, raio: 2.5 * kd } : undefined,
        sombra: rebites > 0 ? (v) => 0.7 * degrau(91.5 * k, 87.5 * k, v.r) : undefined,
        ferrugem: q.versao === 'acesa' ? 0.9 : 1.3,
        porCima,
      }),
    },
  }
}

/** A fumaça que escapa da porta encardiu a parede acima dela, num penacho que se abre e some. */
function encardidoDaPorta(v: VistoNoCorpo, angDaPorta: number, k: number): number {
  const alto = v.z / k
  if (alto < 40 || alto > 128) return 0
  let dif = v.ang - angDaPorta
  dif -= Math.round(dif / (Math.PI * 2)) * Math.PI * 2
  const meia = 22 + (alto - 40) * 0.3
  if (Math.abs(dif * v.r) / k > meia * 1.7 + 8) return 0
  const lado = (dif * v.r) / k + ruido(alto * 0.05, 7.3) * 14
  return degrau(1.15, 0.2, Math.abs(lado) / meia + ruido(lado * 0.07, alto * 0.04) * 0.9) * degrau(124, 62, alto)
}

/** O sino, com as chapas emendadas. */
function corpo(q: Caldeira, olhar: Olhar, fenda: Fenda | undefined): PecaNaVista {
  const { k } = q
  const [px, py] = naTela(q.quartos, 0, 1)
  const angDaPorta = Math.atan2(px, py)
  const perfil = escalado(SINO, k)
  return {
    forma: silhuetaDoCorpo(perfil, 0, 0, olhar),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.32,
      metal: 0,
      semente: 64010,
      textura: texturaDaChapaEmPe({
        perfil,
        cx: 0,
        cy: 0,
        olhar,
        tons: q.ferro,
        // De cima a barriga quase em pé se espreme num fio: só a emenda do ombro aparece.
        emendas: (olhar === 0 ? EMENDAS.slice(1) : EMENDAS).map((z) => andadoAteAltura(z) * k),
        topo: andadoAteAltura(132) * k,
        raio: RAIO_DA_PELE * k,
        chapas: CHAPAS_POR_VOLTA,
        k,
        semente: 64010 + q.semente,
        ferrugem: q.versao === 'acesa' ? 0.9 : q.versao === 'fria' ? 1.25 : 1.4,
        remendo: fenda?.remendo,
        // A cinta do ombro e o pescoço fazem sombra logo embaixo deles.
        sombra: (v) => {
          const z = v.z / k
          if (z > CINTA_DO_OMBRO.de) return 0.5 * degrau(43, 36, v.r / k)
          return 0.6 * degrau(CINTA_DO_OMBRO.de - 9, CINTA_DO_OMBRO.de - 2, z)
        },
        porCima: (v, luz, s) => {
          pintarFuligem(s, encardidoDaPorta(v, angDaPorta, k) * (q.versao === 'acesa' ? 0.5 : 0.72), q.ferro, luz.direta)
          if (q.versao === 'acesa') {
            let dif = v.ang - angDaPorta
            dif -= Math.round(dif / (Math.PI * 2)) * Math.PI * 2
            calorNoMetal((dif * v.r) / k, v.z / k - 34, s)
          }
          fenda?.pintar(v, luz, s)
        },
      }),
    },
  }
}

/** Os dois manômetros, do lado direito da porta: em que lado da volta, a que altura e o que cada um marca. */
const MANOMETROS = [
  { ang: 0.84, z: 66, leitura: 0.8 },
  { ang: 1.32, z: 84, leitura: 0.66 },
] as const

function manometros(q: Caldeira, olhar: Olhar, atras: boolean): PecaNaVista[] {
  return MANOMETROS.flatMap((m, i) => {
    const longe = (r: number, z: number): readonly [number, number, number] => [Math.sin(m.ang) * r, Math.cos(m.ang) * r, z]
    const em = noLugar(q, ...longe(93, m.z))
    const deCostas = olhar === 1 && em[1] < -20 * q.k
    if (deCostas !== atras) return []
    return manometro(q, { em, doCorpo: noLugar(q, ...longe(78, m.z - 10)), raio: 11.4 * q.k, leitura: q.versao === 'acesa' ? m.leitura : i * 0.04, semente: 64200 + i * 10 }, olhar)
  })
}

// ---------- a montagem ----------

function pecasDaCaldeira(q: Caldeira, olhar: Olhar): PecaNaVista[] {
  const { k, versao } = q
  const fenda = versao === 'rachada' ? fendaDaCaldeira({ k, quartos: q.quartos, olhar, ferro: q.ferro, cobre: q.cobre, raio: RAIO_DA_PELE * k, andadoNoRemendo: andadoAteAltura(alturaDoRemendo()) * k }) : undefined
  const porta: PedidoDaPorta = {
    fogo: versao === 'acesa' ? 'aceso' : versao === 'fria' ? 'erguida' : 'fechada',
    olhar,
    quartos: q.quartos,
    k,
    kd: q.kd,
    ferro: q.ferro,
    moldura: q.moldura,
    cobre: q.cobre,
    matFerro: q.matFerro,
    matCobre: q.matCobre,
  }
  const sino = escalado(SINO, k)
  const { cinta, acima } = cintaNoPerfil(sino, andadoAteAltura(CINTA_DO_OMBRO.de) * k, andadoAteAltura(CINTA_DO_OMBRO.ate) * k, CINTA_DO_OMBRO.alto * k)
  const pintarFenda: PorCima | undefined = fenda === undefined ? undefined : (v, luz, s) => fenda.pintar(v, luz, s)
  const cano = canoDeSaida(q, olhar)
  const [, canoAtras] = naTela(q.quartos, 0, -1)
  const doPescoco = escalado(PESCOCO, k)
  const daCalota = escalado(CALOTA, k)
  const deFerro: PecaNaVista = {
    forma: silhuetaDoCorpo(daCalota, 0, 0, olhar),
    mat: q.matFerro,
    o: { bisel: 0, contorno: 0.34, metal: 0, semente: 64060, textura: texturaDoAnel({ perfil: daCalota, cx: 0, cy: 0, olhar, tons: q.moldura, k, semente: 64060 + q.semente, gomos: 0 }) },
  }
  return [
    ...(versao === 'fria' ? cinzaNoChao(porta) : []),
    ...(fenda?.poca(q.matFerro) ?? []),
    // Na 3/4, o que desce por trás do corpo é tapado por ele.
    ...(olhar === 1 && canoAtras < 0 ? cano : []),
    ...manometros(q, olhar, true),
    anelDeCobre(q, escalado(BORDA_DO_PE, k), undefined, olhar, 64000, 4, REBITES_DA_BORDA, pintarFenda),
    corpo(q, olhar, fenda),
    anelDeCobre(q, cinta, acima, olhar, 64040, 4, 0, pintarFenda),
    ...(olhar === 1 && canoAtras < 0 ? [] : cano),
    anelDeCobre(q, doPescoco, undefined, olhar, 64050, 3, 0, pintarFenda),
    deFerro,
    ...portaDaFornalha(porta),
    ...manometros(q, olhar, false),
    ...valvula(q, olhar),
  ]
}

/**
 * Até onde a sombra do sino vai: o raio e a altura do alto dela (px do protótipo). É mais comprida que a de verdade, que
 * mal sairia da borda do pé: cai meia casa para a direita, como a da chaminé ao lado, e é isso que dá o peso.
 */
const TOPO_DA_SOMBRA = [84, 176] as const
/** A força da sombra larga, a mesma da chaminé. */
const FORCA_DA_SOMBRA = 0.34

/** As sombras no chão: a larga, do sino e do cano de saída, e o escuro firme em volta do pé e debaixo da porta. */
function sombrasDaCaldeira(q: Caldeira): Sombra[] {
  const { k } = q
  const [ax, ay] = naTela(q.quartos, -42 * k, 108 * k)
  const [bx, by] = naTela(q.quartos, 42 * k, 108 * k)
  return [
    sombraDoCorpo(0, 0, 98 * k, [TOPO_DA_SOMBRA[0] * k, TOPO_DA_SOMBRA[1] * k], 7 * k, FORCA_DA_SOMBRA),
    sombraDoCanoDeSaida(q, FORCA_DA_SOMBRA),
    sombraDoCorpo(0, 0, 101 * k, [101 * k, 13 * k], 4 * k, 0.5),
    { forma: capsula(ax + 5 * k, ay + 4 * k, bx + 5 * k, by + 4 * k, 7 * k), z: 0, suave: 4 * k, forca: 0.46 },
    ...(q.versao === 'fria' ? [sombraDaCinza(q.quartos, k)] : []),
  ]
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: Caldeira['versao']): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const semente = sementeDoObjeto(c)
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Caldeira = {
      versao,
      k,
      kd: Math.sqrt(k),
      quartos,
      ferro: tonsDoMetalVelho(c.m.corpo),
      moldura: tonsDoMetalVelho(c.m.corpo, 1.14),
      cobre: tonsDoMetalVelho(c.m.cintas, 0.88),
      matFerro: c.m.corpo,
      matCobre: c.m.cintas,
      semente,
    }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDaCaldeira(q), pecas: (olhar) => pecasDaCaldeira(q, olhar) }
  })
  // A altura da boca da válvula, para o vapor do programa: o furo dela é a última peça da vista de cima, no meio do objeto.
  if (c.vista === undefined && quartosDoGiro(c.giro) === 0) pregar(cena, { x: 0, y: 0, z: ALTURA_DA_VALVULA * k, ordem: -c.hh })
}

/** A acesa: o fogo atrás das barras, a válvula no ponto de abrir e o ferro quente em volta da porta. Com a fornalha desligada na ficha, o desenho é o da fria. */
export const montarCaldeiraColossal: MontarMovel = (c, cena) => montarVersao(c, cena, c.apagada === true ? 'fria' : 'acesa')
/** A fria: a grade erguida, a cinza derramada, o braço da válvula caído e os ponteiros no zero. */
export const montarCaldeiraFria: MontarMovel = (c, cena) => montarVersao(c, cena, 'fria')
/** A rachada: a fenda do pescoço à borda, o remendo e a borra roxa até o chão. */
export const montarCaldeiraRachada: MontarMovel = (c, cena) => montarVersao(c, cena, 'rachada')
