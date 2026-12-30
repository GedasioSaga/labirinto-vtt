/**
 * O PÁTIO DA BASE (30/12/2026): o poste com corrente e a mureta, que esticam, o portão que corre, o círculo de pouso e o poste de alto-falantes.
 *
 * ESTICAM só no comprimento (`a` cresce e as coisas ficam do tamanho delas, como em `../andaime.ts`): a corrente ganha um poste a cada 2,2
 * casas e a mureta, um pilar. O portão abre e fecha (`regras/abreEFecha/tabela.ts`): a folha é uma peça só, que corre para dentro do muro.
 */
import { fbm, passoSuave } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, LATAO, noEmblema, porLanterna, puxar } from '../apoioDaTransmissao'
import { porPonteira, sorte, VOLTA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { barra, caixa, cadeia, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porRebites, porSombraEmCima, rebitesEmRoda, rebitesNaReta, type Desenho, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import {
  comFolga, comTempo, CONCRETO, emBlocos, emLajes, faixaEmRoda, faixaNoLado, faixaReta, FERRO, LANTERNA_APAGADA, LUZ_DA_LANTERNA, pendente, porCorrente, porEntulho, porMato, VERMELHO,
} from './apoio'

/** Os lugares de uma ponta à outra, com `folga` px em cada ponta, nenhum vão maior que `vao`. */
function aoComprido(a: number, folga: number, vao: number): number[] {
  const longo = 2 * (a - folga)
  const vaos = Math.max(1, Math.ceil(longo / vao - 0.02))
  return Array.from({ length: vaos + 1 }, (_nada, i) => -a + folga + (i * longo) / vaos)
}

// ---------- o poste com corrente ----------

const VAO_DA_CORRENTE = 2.2 * 56

function porPosteBaixo(o: Obra, x: number, y: number, pedra: Cor, metal: Cor, n: number, tombado = false): void {
  if (tombado) {
    o.sombra(barra(x - 16, y, x + 14, y + 6, 14), 5)
    o.em(x, y + 2, 0.24).bloco(uniao(caixa(-15, -6.4, 12, 6.4, 2), elipse(13, 0, 6.4, 6.4)), 1, 11, pedra, n, { camada: 3, bisel: 3, contorno: 0.54, pincel: comTempo(0.6, n) })
    return
  }
  o.sombra(elipse(x, y, 10, 10), 22)
  o.bloco(caixa(x - 11.5, y - 11.5, x + 11.5, y + 11.5, 2.6), 0, 5, pedra, n, { camada: 2, bisel: 1.8, contorno: 0.52, pincel: comTempo(0.4, n) })
  o.bloco(elipse(x, y, 8.4, 8.4), 5, 26, pedra, n + 1, { camada: 3, bisel: 2, contorno: 0.52, pincel: comTempo(0.2, n + 1) })
  o.bloco(elipse(x, y, 7, 7), 26, 30, metal, n + 2, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.34 })
  o.bloco(elipse(x, y, 4.6, 4.6), 30, 35, metal, n + 3, { camada: 5, bisel: 3, contorno: 0.52, metal: 0.42 })
}

function comCorrente(feitio: 'corrente' | 'corda' | 'caida'): VersaoDaMaquina {
  return naMedida(3, 0.6).versao((o, a, _b, { m }) => {
    const { pedra, metal } = m
    const postes = aoComprido(a, 12, VAO_DA_CORRENTE)
    for (const [i, x1] of postes.slice(1).entries()) {
      const x0 = postes[i]
      const caiu = feitio === 'caida' && i % 2 === 0
      if (feitio === 'corda') {
        const pontos = pendente([x0 + 8, 0], [x1 - 8, 0], 8, 14)
        o.sombra(cadeia(pontos, 3), 9, 0.22, true)
        o.bloco(cadeia(pontos, 3.4), 18, 23, [0xb4, 0x96, 0x66], 40 + i, { camada: 4, bisel: 2.4, contorno: 0.54, pincel: (x, y, s) => { s[3] -= 0.26 * dentro(1 - Math.abs(naRepeticao(x + y * 1.6, 5) - 2.5) + 0.3, 1) } })
        continue
      }
      const pontos: Ponto[] = caiu ? [[x0 + 8, 2], [x0 + 20, 10], [(x0 + x1) / 2 - 14, 5], [(x0 + x1) / 2 + 4, 12], [(x0 + x1) / 2 + 20, 7]] : pendente([x0 + 8, 0], [x1 - 8, 0], 8, 14)
      if (!caiu) o.sombra(cadeia(pontos, 3), 9, 0.22, true)
      porCorrente(o, pontos, caiu ? () => 0.6 : (t) => 25 - 10 * Math.sin(Math.PI * t), 10.5, metal, 60 + i * 40, 4)
    }
    for (const [i, x] of postes.entries()) porPosteBaixo(o, x, 0, pedra, metal, 10 + i * 5, feitio === 'caida' && i % 2 === 1)
  })
}
export const posteComCorrente: VersoesDaMaquina = { comCorrente: comCorrente('corrente'), comCorda: comCorrente('corda'), caida: comCorrente('caida') }

// ---------- a mureta ----------

function mureta(feitio: 'lisa' | 'pilares' | 'gasta'): VersaoDaMaquina {
  const gasta = feitio === 'gasta' ? 1 : 0
  return naMedida(3, 0.6).versao((o, a, _b, { m }) => {
    const { corpo, faixa } = m
    let forma: Forma = caixa(-a, -12, a, 12, 1.4)
    if (gasta > 0) {
      for (let i = 0, x = -a + 30; x < a - 16; i += 1, x += 62 + sorte(i + 3) * 26) {
        const lado = i % 2 === 0 ? 1 : -1
        forma = menos(forma, uniao(elipse(x, lado * 13, 12 + sorte(i) * 7, 8), elipse(x + 9, lado * 14, 9, 6)))
        porEntulho(o, [[x + 6, lado * 13]], corpo, 0, 200 + i * 3, 1)
      }
    }
    o.sombra(forma, 20)
    o.bloco(forma, 0, 22, corpo, 1, { camada: 2, bisel: 2.6, contorno: 0.54, frente: 0.95, pincel: juntos(emBlocos(46, 3), faixaReta(4.6, faixa, gasta * 0.8), comTempo(0.25 + gasta * 0.65, 4)) })
    if (gasta > 0) for (let i = 0, x = -a + 58; x < a - 10; i += 1, x += 84) { porRachadura(o, [[x, -11], [x + 5, -3], [x - 2, 4], [x + 4, 11]], 22, 40 + i * 3, { camada: 3, r: 1 }); porMato(o, [[x + 24, 12]], 0.4, 60 + i * 11, 1) }
    if (feitio !== 'pilares') return
    for (const [i, x] of aoComprido(a, 13, 1.5 * 56).entries()) {
      o.sombra(caixa(x - 13, -14, x + 13, 14, 2), 30)
      o.bloco(caixa(x - 13, -15, x + 13, 15, 2.4), 0, 32, corpo, 80 + i * 6, { camada: 3, bisel: 3, contorno: 0.56, frente: 0.95, pincel: juntos(faixaNoLado(16, 24, faixa), comTempo(0.2, 80 + i)) })
      o.bloco(caixa(x - 9, -10, x + 9, 10, 2), 32, 36, faixa, 82 + i * 6, { camada: 4, bisel: 2.2, contorno: 0.54 })
      porPonteira(o, x, 0, 4, 36, LATAO, 84 + i * 6, 4)
    }
  })
}
export const muretaDaBase: VersoesDaMaquina = { lisa: mureta('lisa'), comPilares: mureta('pilares'), gasta: mureta('gasta') }

// ---------- o portão ----------

/** A meia folha, a mesma de `VAO_DE_DUAS_CASAS` (`regras/abreEFecha/chave.ts`), e o trilho em que ela corre, em px. */
const MEIA_FOLHA = 51.5
const TRILHO: Ponto = [23, 37]
/** Quanto a folha anda para a esquerda: `pixi/passagens/passagensAndando.ts` usa a mesma parte da largura. */
const PERCURSO = 0.46 * 224

const guardaDoPortao: Desenho = (o, a, _b, { m }) => {
  const { corpo, faixa } = m
  const meio = (TRILHO[0] + TRILHO[1]) / 2
  o.bloco(caixa(-a, meio - 3.4, MEIA_FOLHA + 4, meio + 3.4, 1), 0, 2, FERRO, 1, { bisel: 0.9, contorno: 0.5, metal: 0.3, pincel: (x, _y, s, _z, topo) => { if (topo) s[3] -= 0.2 * dentro(1 - Math.abs(naRepeticao(x, 14) - 7) + 0.4, 1) } })
  // A soleira gasta entre os dois pilares.
  o.bloco(caixa(-MEIA_FOLHA - 4, -30, MEIA_FOLHA + 4, 20, 1), 0, 1.6, CONCRETO, 3, { bisel: 1, contorno: 0.42, pincel: juntos(emBlocos(27, 9), comTempo(0.5, 3)) })
  for (const [i, lado] of [-1, 1].entries()) {
    const pilar = lado < 0 ? caixa(-a, -34, -MEIA_FOLHA - 1, 20, 3) : caixa(MEIA_FOLHA + 1, -34, a, 20, 3)
    const cx = lado * (a + MEIA_FOLHA) / 2
    o.sombra(pilar, 52)
    o.bloco(pilar, 0, 60, corpo, 6 + i, { camada: 2, bisel: 3, contorno: 0.56, frente: 0.95, pincel: juntos(emBlocos(30, 5 + i), faixaNoLado(34, 48, faixa), comTempo(0.3, 6 + i)) })
    // O capitel, a faixa em volta e a lanterna no alto.
    o.chapa(menos(caixa(cx - 25, -29, cx + 25, 15, 2), caixa(cx - 18, -22, cx + 18, 8, 2)), 60.4, faixa, 10 + i, { camada: 2, contorno: 0.4 })
    porSombraEmCima(o.em(3, 4), caixa(cx - 15, -20, cx + 15, 6, 3), 60, 12 + i, 3, 0.28)
    o.bloco(caixa(cx - 15, -20, cx + 15, 6, 3), 60, 66, mais(corpo, [0xff, 0xff, 0xf6], 0.14), 14 + i, { camada: 3, bisel: 2, contorno: 0.52 })
    porLanterna(o, cx, -7, 9.4, 66, 18 + i * 6, { camada: 4 })
  }
}

/** A folha na cor da faixa, com as travessas de latão e o medalhão do meio; `quanto` = já correu este tanto. */
function porFolha(o: Obra, quanto: number, a: number, corpo: Cor, faixa: Cor, n: number): void {
  const [x0, x1] = [Math.max(-a, -MEIA_FOLHA - quanto), MEIA_FOLHA - quanto]
  const forma = caixa(x0, TRILHO[0], x1, TRILHO[1], 1.6)
  o.sombra(forma, 34)
  o.bloco(forma, 2, 50, faixa, n, {
    camada: 4, bisel: 2.4, contorno: 0.56, frente: 0.94,
    pincel: (x, _y, s, z, topo) => {
      const u = x + quanto
      s[3] -= 0.2 * dentro(1 - Math.abs(naRepeticao(u, 13) - 6.5) + 0.3, 1)
      if (!topo && (Math.abs(z - 12) < 2.4 || Math.abs(z - 40) < 2.4)) puxar(s, LATAO, 0.95)
      if (!topo && Math.hypot(u, z - 26) < 9.4) puxar(s, rgbDe(corpo), 0.94)
    },
  })
  porRebites(o, rebitesNaReta([Math.max(x0 + 5, -MEIA_FOLHA - quanto + 5), TRILHO[0] + 3.4], [x1 - 5, TRILHO[0] + 3.4], Math.max(2, Math.round((x1 - x0) / 13)), 1.4), 50, LATAO, n + 2, 4)
  for (const [i, u] of [-34, 0, 34].entries()) if (u - quanto - 5 > x0) o.bloco(caixa(u - quanto - 4, TRILHO[0] - 1.4, u - quanto + 4, TRILHO[1] + 1.4, 1), 48, 52, LATAO, n + 4 + i, { camada: 4, bisel: 1.2, contorno: 0.52, metal: 0.36 })
}

export const montarPortaoDaBaseSemFolha = naPegada(4, 1.4, guardaDoPortao)
export const montarFolhaDoPortaoDaBase = naPegada(4, 1.4, (o, a, _b, { m }) => porFolha(o, 0, a, m.corpo, m.faixa, 60))

const doPortao = naMedida(4, 1.4)
export const portaoDaBase: VersoesDaMaquina = {
  fechado: doPortao.versao((o, a, b, c) => { guardaDoPortao(o, a, b, c); porFolha(o, 0, a, c.m.corpo, c.m.faixa, 60) }),
  aberto: doPortao.versao((o, a, b, c) => { guardaDoPortao(o, a, b, c); porFolha(o, PERCURSO, a, c.m.corpo, c.m.faixa, 60) }),
  arrombado: doPortao.versao((o, a, b, c) => {
    guardaDoPortao(o, a, b, c)
    const { faixa } = c.m
    // A folha saiu do trilho e tombou para dentro, partida em duas; o que sobrou dela ficou no trilho.
    const tabuas = (x: number, _y: number, s: Float32Array): void => { s[3] -= 0.24 * dentro(1 - Math.abs(naRepeticao(x, 11) - 5.5) + 0.3, 1) }
    o.sombra(barra(-34, 2, 22, -8, 34), 7)
    o.em(-9, -5, -0.16).bloco(poligono([[-32, -16], [20, -17], [27, -8], [19, -1], [28, 8], [22, 16], [-34, 15]]), 1.6, 6.4, faixa, 60, { camada: 2, bisel: 2, contorno: 0.56, pincel: juntos(tabuas, comTempo(0.5, 61)) })
    o.em(-9, -5, -0.16).bloco(caixa(-31, -10, 17, -5, 1), 6.4, 8, LATAO, 62, { camada: 2, bisel: 1, contorno: 0.5, metal: 0.34 })
    o.bloco(poligono([[-MEIA_FOLHA, TRILHO[0]], [-31, TRILHO[0]], [-25, TRILHO[0] + 6], [-33, TRILHO[1]], [-MEIA_FOLHA, TRILHO[1]]]), 2, 40, faixa, 64, { camada: 4, bisel: 2, contorno: 0.56, pincel: juntos(tabuas, comTempo(0.4, 65)) })
    for (const [i, [x, y, ang]] of ([[34, 8, 0.7], [40, -16, -0.3], [16, 30, 0.2]] as const).entries()) o.em(x, y, ang).bloco(caixa(-9, -2.6, 8, 2.6, 0.6), 1.6, 4.4, faixa, 66 + i, { camada: 2, bisel: 1, contorno: 0.54 })
    porRachadura(o, [[62, -30], [70, -16], [64, -6], [74, 8]], 60, 70, { camada: 3 })
  }),
}

// ---------- o círculo de pouso ----------

const LUZES_DO_POUSO = 12

function pouso(feitio: 'emblema' | 'comH' | 'lisa' | 'gasta' | 'imagem'): VersaoDaMaquina {
  const gasta = feitio === 'gasta' ? 1 : 0
  return naMedida(6, 6).versao((o, _a, _b, { m, apagada }) => {
    const ligado = apagada !== true
    const { corpo, faixa } = m
    const R = 165
    const H = uniao(uniao(caixa(-52, -66, -28, 66), caixa(28, -66, 52, 66)), caixa(-30, -12, 30, 12))
    const roida = (x: number, y: number): number => (gasta <= 0 ? 0 : 0.85 * passoSuave(-0.06, 0.26, fbm(x / 900 + 0.5, y / 900 + 0.5, 56, 3, 6407)))
    o.bloco(elipse(0, 0, R, R), 0, 2, mais(corpo, [0xa4, 0xa2, 0x98], 0.3), 1, {
      bisel: 1.8, contorno: 0.44,
      pincel: juntos(emLajes(R, 30, 62, 21), faixaEmRoda(122, 142, faixa, gasta * 0.9), (x, y, s, _z, topo) => {
        if (!topo) return
        if (feitio === 'comH' || feitio === 'gasta') puxar(s, rgbDe(faixa), dentro(H.d(x, y), 1.2) * (0.92 - roida(x, y)))
        if (feitio === 'emblema') puxar(s, rgbDe(faixa), noEmblema(x, y, 98) * 0.92)
        // As marcas de borracha e óleo de quem já pousou aqui.
        s[3] -= 0.1 * passoSuave(0.12, 0.44, fbm(x / 900 + 0.5, y / 900 + 0.5, 12, 3, 6409))
      }, comTempo(0.12 + gasta * 0.78, 3)),
    })
    for (let i = 0; i < LUZES_DO_POUSO; i += 1) {
      const a = ((i + 0.5) / LUZES_DO_POUSO) * VOLTA
      const [x, y] = [Math.cos(a) * 153, Math.sin(a) * 153]
      const acesa = ligado && !(gasta > 0 && i % 3 === 1)
      if (acesa) o.chapa(comFolga(elipse(x, y, 16, 16), 12), 2.2, LUZ_DA_LANTERNA, 20 + i, { camada: 1, alfa: 0.4, contorno: 0, bisel: 0, suave: 7, pincel: (_x, _y, s) => { s[4] = 0.8 } })
      o.bloco(elipse(x, y, 7, 7), 2, 4, LATAO, 40 + i, { camada: 1, bisel: 1.2, contorno: 0.5, metal: 0.36 })
      o.chapa(elipse(x, y, 4.4, 4.4), 4.4, acesa ? [0xff, 0xf0, 0xc4] : LANTERNA_APAGADA, 60 + i, { camada: 1, contorno: 0.4, pincel: (_x, _y, s) => { s[4] = acesa ? 1 : 0 } })
    }
    if (gasta > 0) {
      porRachadura(o, [[-120, -60], [-84, -42], [-60, -56], [-20, -30], [-6, -44]], 2, 80, { camada: 1 })
      porRachadura(o, [[60, 116], [72, 80], [58, 64], [84, 30]], 2, 82, { camada: 1 })
      porMato(o, [[-84, -42], [72, 80], [118, -92], [-128, 78]], 2, 84, 1)
    }
  })
}
export const circuloDePouso: VersoesDaMaquina = { comEmblema: pouso('emblema'), comH: pouso('comH'), lisa: pouso('lisa'), gasta: pouso('gasta'), imagemSua: pouso('imagem') }

// ---------- o poste de alto-falantes ----------

/** A corneta que abre para fora, da base (perto do mastro) à boca. */
function porCorneta(o: Obra, ang: number, z: number, k: number, corpo: Cor, faixa: Cor, n: number, camada: number): void {
  const q = o.em(0, 0, ang)
  q.bloco(caixa(4 * k, -3.6 * k, 13 * k, 3.6 * k, 1.4), z + 2, z + 9, FERRO, n, { camada, bisel: 1.4, contorno: 0.52, metal: 0.24 })
  q.bloco(poligono([[11 * k, -4 * k], [20 * k, -6 * k], [29 * k, -11 * k], [33 * k, -16 * k], [33 * k, 16 * k], [29 * k, 11 * k], [20 * k, 6 * k], [11 * k, 4 * k]]), z, z + 11, corpo, n + 1, {
    camada, bisel: 2.6, contorno: 0.56, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] += 0.12 - 0.22 * Math.abs(y / (6 + Math.max(0, x / k - 11) * 0.5)) }, comTempo(0.2, n)),
  })
  q.bloco(uniao(caixa(31.6 * k, -16.6 * k, 34 * k, 16.6 * k, 1), elipse(34 * k, 0, 4 * k, 16.6 * k)), z - 1, z + 12, faixa, n + 2, { camada, bisel: 1.6, contorno: 0.56 })
  q.chapa(elipse(34.6 * k, 0, 2.6 * k, 13 * k), z + 12.4, FULIGEM, n + 3, { camada, contorno: 0.4 })
}

function altoFalantes(feitio: 'quatro' | 'dois' | 'torto'): VersaoDaMaquina {
  return naMedida(1.4, 1.4).versao((o, _a, _b, { m }) => {
    const { corpo, faixa } = m
    const torto = feitio === 'torto'
    o.sombra(elipse(0, 0, 13, 13), 40)
    o.bloco(caixa(-15, -15, 15, 15, 3), 0, 5, CONCRETO, 1, { bisel: 1.8, contorno: 0.52, pincel: comTempo(torto ? 0.8 : 0.4, 1) })
    porRebites(o, uniao(rebitesNaReta([-11, -11], [11, -11], 2, 1.8), rebitesNaReta([-11, 11], [11, 11], 2, 1.8)), 5, FERRO, 2, 1)
    const q = torto ? o.em(3, -2, 0.3) : o
    for (let z = 5; z <= 58; z += 3) (torto ? o.em((z - 5) * 0.06, -(z - 5) * 0.04) : o).chapa(elipse(0, 0, 6, 6), z, Math.floor(z / 11) % 2 === 0 ? corpo : faixa, 4 + z, { camada: 2, contorno: 0.44 })
    const rumos = feitio === 'quatro' ? [0.35, 0.35 + VOLTA / 4, 0.35 + VOLTA / 2, 0.35 - VOLTA / 4] : feitio === 'dois' ? [0.2, 0.2 + VOLTA / 2] : [0.1, 2.5]
    for (const [i, a] of rumos.entries()) porCorneta(q, a, 46, feitio === 'dois' ? 1.06 : 1, corpo, faixa, 70 + i * 6, 3)
    if (torto) {
      o.sombra(elipse(-20, 24, 14, 12), 6)
      porCorneta(o.em(-8, 32, 3.5), 0, 1, 0.8, corpo, faixa, 100, 1)
      o.chapa(cadeia([[2, 6], [-4, 18], [2, 28], [-8, 32]], 1.5), 2, VERMELHO, 108, { camada: 1, contorno: 0.44 })
    }
    q.bloco(elipse(0, 0, 10, 10), 56, 61, faixa, 110, { camada: 4, bisel: 2.4, contorno: 0.56 })
    q.bloco(elipse(0, 0, 4.6, 4.6), 61, 66, LATAO, 112, { camada: 5, bisel: 2.2, contorno: 0.52, metal: 0.38 })
    porRebites(q, rebitesEmRoda(0, 0, 7.4, 6, 1), 61, LATAO, 114, 4)
  })
}
export const posteDeAltoFalantes: VersoesDaMaquina = { quatro: altoFalantes('quatro'), dois: altoFalantes('dois'), torto: altoFalantes('torto') }
