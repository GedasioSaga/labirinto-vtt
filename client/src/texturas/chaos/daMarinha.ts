/**
 * OS CHÃOS DA MARINHA (31/12/2026, `docs/planos/marinha-bases/LISTA.md`): quatro cartões de duas formas. Como leem a 25% de zoom:
 *  - Convés de navio: tábuas claras e compridas com o calafeto escuro entre elas. O Convés de antes é o de madeira escura;
 *  - Chapa antiderrapante: aço em chapas grandes, com os losangos em relevo virados um para cada lado;
 *  - Pátio com rosa dos ventos: lajes claras com a rosa de oito pontas pintada, uma a cada oito casas;
 *  - Concreto do cais: placas fundidas de quatro casas com junta de piche, e a mancha de água na forma molhada.
 */
import { empacotar, fbm, hash, luz, misturar, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { CASAS, formaDaPeca, type CorDoChao } from './_pisosGastos'

/** Distância, em casas, da linha mais perto de uma malha de `lado` casas. */
const daLinha = (x: number, lado: number): number => {
  const f = x / lado - Math.floor(x / lado)
  return Math.min(f, 1 - f) * lado
}

/** O ponto em casas, dentro de um ladrilho só: a volta inteira cai na mesma tábua e na mesma laje. */
const emCasas = (u: number, v: number): readonly [number, number] => [(u - Math.floor(u)) * CASAS, (v - Math.floor(v)) * CASAS]

// ---------- o convés ----------

/** Duas tábuas por casa, de quatro casas de comprido. */
const TABUAS_POR_CASA = 2
const TABUA = 4
const CALAFETO: Rgb = rgb('#5d5348')

function conves(madeira: Rgb, clara: Rgb, gasto: number, semente: number): CorDoChao {
  return (u, v) => {
    // A beira do ladrilho cai no meio da tábua, e não no calafeto: a emenda some.
    const [x, y] = emCasas(u + 0.2 / CASAS, v + 0.25 / CASAS)
    const fila = Math.floor(y * TABUAS_POR_CASA)
    const desvio = Math.floor(hash(fila, 3, semente) * 8) * 0.5
    const nela = (x + desvio) / TABUA
    const tom = hash(fila, Math.floor(nela) % (CASAS / TABUA), semente + 1)
    const daBeira = daLinha(y, 1 / TABUAS_POR_CASA)
    const daPonta = daLinha(x + desvio, TABUA)
    // Cada tábua tem o veio dela: comprido no rumo da tábua, e nunca o da vizinha.
    const veio = valor(u * 16, v * 96, 16, semente + 10 + fila) - 0.5
    let c = misturar(madeira, clara, tom * 0.7 + 0.15)
    c = luz(c, veio * (0.1 + 0.05 * gasto) + fbm(u, v, 6, 3, semente + 2) * 0.12 + (hash(fila, 9, semente) - 0.5) * 0.05)
    const meio = y * TABUAS_POR_CASA - fila
    c = luz(c, passoSuave(0.2, 0.06, meio) * 0.08 - passoSuave(0.8, 0.95, meio) * 0.1)
    // As duas cavilhas de cada ponta.
    const cavilha = Math.hypot(daPonta - 0.13, Math.abs(meio - 0.5) / TABUAS_POR_CASA - 0.075)
    c = misturar(c, CALAFETO, passoSuave(0.05, 0.02, cavilha) * 0.5)
    return empacotar(misturar(c, CALAFETO, passoSuave(0.064, 0.006, Math.min(daBeira, daPonta)) * (0.66 - 0.14 * gasto)))
  }
}

// ---------- a chapa ----------

/** O passo dos losangos, em casas: graúdo, para ler no zoom de 100%. */
const PASSO = 0.25
const CHAPA = 4

function chapa(aco: Rgb, claro: Rgb, semente: number): CorDoChao {
  return (u, v) => {
    const [x, y] = emCasas(u, v)
    const [cx, cy] = [Math.floor(x / PASSO), Math.floor(y / PASSO)]
    const [dx, dy] = [x - (cx + 0.5) * PASSO, y - (cy + 0.5) * PASSO]
    // Um virado para cada lado, como a espinha de peixe.
    const lado = (cx + cy) % 2 === 0 ? 1 : -1
    const [ao, de] = [(dx + dy * lado) * Math.SQRT1_2, (dy * lado - dx) * Math.SQRT1_2]
    const dele = Math.abs(ao) / 0.105 + Math.abs(de) / 0.036
    const uso = passoSuave(-0.12, 0.3, fbm(u, v, 4, 3, semente))
    let c = misturar(aco, claro, 0.25 + hash(Math.floor(x / CHAPA), Math.floor(y / CHAPA), semente + 1) * 0.25)
    c = luz(c, fbm(u, v, 9, 3, semente + 2) * 0.14 + fbm(u, v, 80, 2, semente + 3) * 0.05)
    // A sombra do losango cai para baixo à direita; o lado da luz clareia, e onde se pisa mais o topo já está polido.
    c = luz(c, -0.16 * passoSuave(1.5, 0.9, Math.abs(ao - 0.01) / 0.115 + Math.abs(de - 0.012 * (lado === 1 ? 0 : -1)) / 0.05))
    const cobre = passoSuave(1.06, 0.86, dele)
    c = misturar(c, luz(misturar(aco, claro, 0.62 + uso * 0.3), 0.06 - (dx + dy) * 0.95), cobre * 0.78)
    const daJunta = Math.min(daLinha(x, CHAPA), daLinha(y, CHAPA))
    // A beira de cada chapa é lisa, com um parafuso por casa.
    c = misturar(c, luz(misturar(aco, claro, 0.35), fbm(u, v, 30, 2, semente + 4) * 0.08), passoSuave(0.15, 0.12, daJunta))
    const parafuso = Math.hypot(daJunta - 0.075, daLinha((daLinha(x, CHAPA) < daLinha(y, CHAPA) ? y : x) + 0.5, 1))
    c = misturar(c, luz(claro, 0.1), passoSuave(0.045, 0.03, parafuso) * 0.75)
    return empacotar(luz(c, -0.5 * passoSuave(0.022, 0.01, daJunta)))
  }
}

// ---------- o pátio ----------

const LAJE: Rgb = rgb('#b6b0a2')
const LAJE_CLARA: Rgb = rgb('#c4beb0')
const TINTA: Rgb = rgb('#5b7894')
const TINTA_CLARA: Rgb = rgb('#93a7b8')
/** A ponta do losango de quem sai do meio: `ao` no rumo dela, `de` para o lado. Positivo = dentro. */
const naPonta = (ao: number, de: number, comprida: number, larga: number): number => (ao <= 0 ? -1 : (ao < larga ? ao : (larga * (comprida - ao)) / (comprida - larga)) - Math.abs(de))

function patio(gasto: number, semente: number): CorDoChao {
  return (u, v) => {
    const [x, y] = emCasas(u, v)
    const tom = hash(Math.floor(x), Math.floor(y), semente)
    let c = luz(misturar(LAJE, LAJE_CLARA, tom), fbm(u, v, 7, 4, semente + 1) * 0.16 + fbm(u, v, 64, 2, semente + 2) * 0.06)
    const [dx, dy] = [x - CASAS / 2, y - CASAS / 2]
    const longe = Math.hypot(dx, dy)
    // As quatro pontas grandes por cima das quatro miúdas, cada uma metade clara e metade escura.
    let tinta: Rgb | null = null
    for (const [giro, comprida, larga] of [[Math.PI / 4, 1.95, 0.42], [0, 2.95, 0.5]] as const) { // as const: dois trios
      for (let k = 0; k < 4; k += 1) {
        const a = giro + (k * Math.PI) / 2
        const [ao, de] = [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)]
        if (naPonta(ao, de, comprida, larga) > 0) tinta = de > 0 ? TINTA : TINTA_CLARA
      }
    }
    const anel = Math.max(passoSuave(0.1, 0.085, Math.abs(longe - 3.3)), passoSuave(0.045, 0.032, Math.abs(longe - 2.2)))
    const pega = (1 - 0.42 * gasto) * (1 - gasto * 0.75 * passoSuave(0.02, 0.26, fbm(u, v, 9, 4, semente + 3))) * 0.88
    if (tinta === null && anel > 0) c = misturar(c, luz(TINTA, fbm(u, v, 40, 2, semente + 4) * 0.1), anel * pega)
    if (tinta !== null) c = misturar(c, luz(tinta, fbm(u, v, 40, 2, semente + 4) * 0.12), pega)
    const junta = Math.min(daLinha(x, 1), daLinha(y, 1))
    c = luz(c, 0.05 * passoSuave(0.06, 0.03, junta))
    return empacotar(misturar(c, rgb('#8b8679'), passoSuave(0.022, 0.012, junta) * 0.75))
  }
}

// ---------- o concreto ----------

const CIMENTO: Rgb = rgb('#a19f97')
const CIMENTO_CLARO: Rgb = rgb('#b4b1a7')
const MOLHADO: Rgb = rgb('#6f757a')
const PICHE: Rgb = rgb('#55544f')

function concreto(agua: number, semente: number): CorDoChao {
  return (u, v) => {
    const [x, y] = emCasas(u, v)
    const tom = hash(Math.floor(x / CHAPA), Math.floor(y / CHAPA), semente)
    let c = misturar(CIMENTO, CIMENTO_CLARO, 0.2 + tom * 0.5)
    c = luz(c, fbm(u, v, 5, 4, semente + 1) * 0.2 + fbm(u, v, 72, 2, semente + 2) * 0.08)
    // A marca das tábuas da forma, bem de leve, e as bolhas que o cimento guardou.
    c = luz(c, -0.05 * passoSuave(0.03, 0.012, daLinha(y, 0.5)))
    const poca = passoSuave(-0.04, 0.2, fbm(u, v, 4, 3, semente + 4) + fbm(u, v, 19, 2, semente + 5) * 0.12) * agua
    c = misturar(c, MOLHADO, poca * 0.6)
    // O claro do céu na água: fiapos largos, só no meio da poça.
    c = luz(c, passoSuave(0.6, 0.95, poca) * passoSuave(0.62, 0.8, valor(u * 16, v * 48, 16, semente + 6)) * 0.12)
    const junta = Math.min(daLinha(x, CHAPA), daLinha(y, CHAPA))
    c = luz(c, 0.06 * passoSuave(0.1, 0.05, junta))
    return empacotar(misturar(c, PICHE, passoSuave(0.045, 0.03, junta + fbm(u, v, 26, 2, semente + 7) * 0.012) * 0.8))
  }
}

const VIDA = { tom: [2, 1, -1], luz: 0.02, moita: [-6, -6, -6], broto: [6, 6, 6], ralo: 0.3 } as const // as const: os trios da vida do chão

const MADEIRA: Rgb = rgb('#ab9069')
const CINZENTA: Rgb = rgb('#938a7b')
const ACO: Rgb = rgb('#6c7278')
const AZULADO: Rgb = rgb('#56697c')

export const convesClaro = formaDaPeca('conves-de-navio', 'Convés de navio', 'conves-de-navio', 'Lavado', conves(MADEIRA, rgb('#c0a67f'), 0, 8110), { ...VIDA, meio: MADEIRA })
export const convesCinzento = formaDaPeca('conves-de-navio', 'Convés de navio', 'conves-de-navio-cinzento', 'Cinzento de sol', conves(CINZENTA, rgb('#aaa191'), 1, 8110), { ...VIDA, meio: CINZENTA })
export const chapaCinza = formaDaPeca('chapa-antiderrapante', 'Chapa antiderrapante', 'chapa-antiderrapante', 'Cinza', chapa(ACO, rgb('#959a9e'), 8130), { ...VIDA, meio: ACO })
export const chapaAzul = formaDaPeca('chapa-antiderrapante', 'Chapa antiderrapante', 'chapa-antiderrapante-azul', 'Azul', chapa(AZULADO, rgb('#7f91a2'), 8130), { ...VIDA, meio: AZULADO })
export const patioPintado = formaDaPeca('patio-rosa-dos-ventos', 'Pátio com rosa dos ventos', 'patio-rosa-dos-ventos', 'Pintado', patio(0, 8150), { ...VIDA, meio: LAJE })
export const patioGasto = formaDaPeca('patio-rosa-dos-ventos', 'Pátio com rosa dos ventos', 'patio-rosa-dos-ventos-gasto', 'Gasto', patio(1, 8150), { ...VIDA, meio: LAJE })
export const cimentoSeco = formaDaPeca('concreto-do-cais', 'Concreto do cais', 'concreto-do-cais', 'Seco', concreto(0, 8170), { ...VIDA, meio: CIMENTO })
export const cimentoMolhado = formaDaPeca('concreto-do-cais', 'Concreto do cais', 'concreto-do-cais-molhado', 'Molhado', concreto(1, 8170), { ...VIDA, meio: CIMENTO })
