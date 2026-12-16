/**
 * O TANQUE QUEBRADO (14/12/2026): o vidro estourou pela frente e o líquido vazou. A parede de trás ficou inteira, com a
 * beira em dentes que descem para a frente; da frente sobrou um palmo de vidro preso no anel. Metade da tampa continua
 * presa no anel de cima, com o bocal. Lá dentro, o prato apagado com um resto de líquido e cacos; no chão, a poça e os
 * cacos que voaram. A lâmpada está apagada.
 *
 * O lado quebrado é a frente do objeto: com o giro, ele vai junto (`quartos`).
 */
import { hash, type Rgb } from '../../../ruido'
import { dentroDe, elipse, poligono, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, mistura, puxar } from '../doTubulao/chapa'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import { silhuetaDoCorpo } from '../doCorpoEmPe/corpo'
import { distanciaDosFios, type FioDeBorra } from '../doTubulao/borra'
import { arcoNaTampa, BEIRA_DO_VIDRO, CLARAO_DO_VIDRO, reflexoDePe } from '../doLaboratorio/vidro'
import { ALTO_DO_VIDRO, ALTURA_DA_TAMPA, escalado, PE_DO_VIDRO, RAIO_DA_TAMPA, RAIO_DO_VIDRO, type Tanque } from './obra'

const R = RAIO_DO_VIDRO
/** O fundo vazio: escuro (sai ~#3a3040 na tela). O lilás de antes (#5c5466 com o resto por cima) lia como líquido até meia altura. */
const PRATO: Rgb = [0x2e, 0x26, 0x34]
const PRATO_CLARO: Rgb = [0x4a, 0x40, 0x54]
/** O resto de líquido que ficou no pé das paredes: até ~0,15 da altura do vidro. */
const NIVEL_DO_RESTO = PE_DO_VIDRO + 0.15 * (ALTO_DO_VIDRO - PE_DO_VIDRO)
const RESTO: Rgb = [0x5a, 0x48, 0x6c]
const RESTO_CLARO: Rgb = [0x8c, 0x78, 0xa0]
const MARCA: Rgb = [0x76, 0x66, 0x86]
const CEU: Rgb = [0xa6, 0x9a, 0xb0]
/** O tanque vazio por dentro, visto pelo rombo: o mesmo escuro do prato apagado. */
const ESCURO_DE_DENTRO: Rgb = PRATO
/** O fio claro da beira quebrada: ~0,04 casa (2,2 px do protótipo), cheio até FIO_CHEIO e desfeito até FIO. */
const FIO = 2.4
const FIO_CHEIO = 1.4

/**
 * A altura da beira quebrada em cada lado da volta (radianos, 0 = a frente do objeto, positivo = a direita). A metade
 * esquerda ficou inteira, até o anel de cima; a metade da frente e da direita perdeu tudo do anel de cima até meia altura
 * (~0,45 a 0,55 do vidro), numa beira serrilhada que desce em degraus da quebra do meio e corre a meia altura, com cinco
 * pontas de vidro em pé. Do anel de cima até ela não sobra vidro nem na frente nem atrás. Antes a direita caía até um
 * palmo do anel de baixo, a quebra corria em pé pelo meio da tela e, na mesa, lia como rachadura numa parede inteira.
 *
 * Quarta crítica de 16/12 (a quebra virou uma boca dentada no meio da frente, com vidro tingido em volta): a frente
 * inteira perde a metade de cima, de flanco a flanco. A beira desce no flanco esquerdo (~-1,1 rad) e corre a ~0,4 da
 * altura do vidro (52 a 64 px) com dentes miúdos e desiguais, sem a fila de dentes grandes; no flanco direito ela sobe
 * de volta, e a parede de trás fica quase inteira, para o rombo mostrar o escuro de dentro e a parede de trás.
 */
const BEIRA: readonly Ponto[] = [
  [-Math.PI, 121], [-1.28, 121], [-1.14, 104], [-1.02, 96], [-0.9, 78], [-0.72, 68], [-0.62, 64], [-0.44, 60], [-0.36, 63],
  [-0.12, 57], [0.1, 60], [0.17, 79], [0.23, 61], [0.46, 56], [0.52, 59], [0.8, 54], [0.98, 57], [1.04, 72], [1.1, 58],
  [1.34, 55], [1.5, 66], [1.6, 78], [1.72, 72], [1.84, 96], [1.96, 90], [2.12, 112], [2.3, 121], [Math.PI, 121],
]

function alturaDaBeira(ang: number): number {
  let a = ang - Math.round(ang / (Math.PI * 2)) * Math.PI * 2
  if (a <= -Math.PI) a += Math.PI * 2
  let i = 1
  while (i < BEIRA.length - 1 && BEIRA[i][0] < a) i += 1
  const [[a0, z0], [a1, z1]] = [BEIRA[i - 1], BEIRA[i]]
  return z0 + ((z1 - z0) * (a - a0)) / (a1 - a0)
}

/** O ângulo levado para (-π, π]. */
function naVolta(a: number): number {
  let v = a - Math.round(a / (Math.PI * 2)) * Math.PI * 2
  if (v <= -Math.PI) v += Math.PI * 2
  return v
}

/** Quantos pedaços em cada trecho da beira: a beira é reta no ângulo, mas na tela da 3/4 ela curva com o cilindro. */
const PEDACOS_POR_TRECHO = 3

/**
 * A beira da frente na tela da 3/4 (px do protótipo, y da tela): os dentes da BEIRA que caem na metade da frente, já com o
 * giro, em ordem da esquerda para a direita. Serve para medir a distância de verdade até a beira, em qualquer direção: medida
 * só na altura, o fio ficava fino nos dentes em pé e virava um pontilhado que sumia na mesa.
 */
function beiraDaFrenteNaTela(vira: number): Ponto[] {
  const angulos: number[] = [-Math.PI / 2, Math.PI / 2]
  for (const [a] of BEIRA) {
    const naFrente = naVolta(a - vira)
    if (Math.abs(naFrente) < Math.PI / 2) angulos.push(naFrente)
  }
  angulos.sort((a, b) => a - b)
  const pontos: Ponto[] = []
  for (let i = 0; i < angulos.length; i += 1) {
    const ate = i + 1 < angulos.length ? PEDACOS_POR_TRECHO : 1
    for (let j = 0; j < ate; j += 1) {
      const ang = i + 1 < angulos.length ? angulos[i] + ((angulos[i + 1] - angulos[i]) * j) / PEDACOS_POR_TRECHO : angulos[i]
      pontos.push([R * Math.sin(ang), R * Math.cos(ang) - alturaDaBeira(ang + vira)])
    }
  }
  return pontos
}

/** A menor distância (px) do ponto à linha que passa pelos pontos. */
function ateALinha(pontos: readonly Ponto[], x: number, y: number): number {
  let menor = 1e3
  for (let i = 1; i < pontos.length; i += 1) {
    const [ax, ay] = pontos[i - 1]
    const [dx, dy] = [pontos[i][0] - ax, pontos[i][1] - ay]
    const t = limitar(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    menor = Math.min(menor, Math.hypot(x - ax - dx * t, y - ay - dy * t))
  }
  return menor
}

/** As rachaduras que sobem dos dentes pela metade que ficou: o lado da volta e a altura de onde saem, e para onde vão. */
const RACHAS: readonly (readonly [number, number, number, number])[] = [[1.84, 96, 2.24, 114], [1.96, 90, 2.5, 104], [-3.1, 112, -2.7, 119]]

function ateARacha(ang: number, z: number): number {
  let menor = 1e3
  for (const [a0, z0, a1, z1] of RACHAS) {
    const [dx, dz] = [(a1 - a0) * R, z1 - z0]
    const [px, pz] = [(ang - a0) * R, z - z0]
    const t = limitar((px * dx + pz * dz) / (dx * dx + dz * dz), 0, 1)
    const torto = ruido(t * 6 + a0, z0) * 2.2 * t
    menor = Math.min(menor, Math.hypot(px - dx * t + torto, pz - dz * t))
  }
  return menor
}

// ---------- o que ficou dentro ----------

/**
 * Os cacos caídos no prato (x, y no objeto, px), com o tamanho e o giro: juntos na metade da frente, para onde o vidro
 * caiu, um grande, uns médios e uns miúdos (iguais e espalhados por igual liam como confete).
 */
const CACOS_DO_PRATO: readonly (readonly [number, number, number, number])[] = [
  [-13, 17, 8.6, 0.4], [7, 25, 4.2, 2.1], [-2, 9, 2.4, 1.2], [17, 13, 6.4, 3.9], [-24, 9, 3, 5.1], [25, 23, 2.2, 0.9], [-5, 29, 5.4, 4.4],
]

/**
 * Uma lasca de vidro, do tamanho `t`: de 3 a 5 quinas a raios desiguais, mais ou menos comprida (o feitio sai da
 * semente: cada caco é um).
 */
function lasca(cx: number, cy: number, t: number, giro: number, semente: number): Forma {
  const quinas = 3 + Math.floor(hash(semente, 0, 915) * 2.99)
  const comprida = 0.5 + 0.8 * hash(semente, 1, 916)
  const [cg, sg] = [Math.cos(giro), Math.sin(giro)]
  const pontos: Ponto[] = Array.from({ length: quinas }, (_, i): Ponto => {
    const a = (i / quinas) * Math.PI * 2 + (hash(semente, i, 913) - 0.5) * 0.9
    const r = t * (0.5 + 0.6 * hash(semente, i, 914))
    const [lx, ly] = [Math.cos(a) * r, Math.sin(a) * r * comprida]
    return [cx + lx * cg - ly * sg, cy + (lx * sg + ly * cg) * 0.8]
  })
  return poligono(pontos)
}

/** O resto de líquido no prato: uma meia-lua rasa junto da parede de trás; o resto do fundo fica seco e escuro. */
function noResto(x: number, y: number): number {
  return 0.5 * degrau(0.05, 0.45, ruido(x * 0.05 + 7, y * 0.05) * 0.6 + (-y / R) * 0.9 - 0.2)
}

/** O prato no fundo, com o resto de líquido e os cacos; `cacos` já estão no lugar da tela, sem a altura. */
function pintarPrato(s: Float32Array, x: number, y: number, cacos: readonly Forma[]): void {
  const r = Math.hypot(x, y) / R
  for (let c = 0; c < 3; c += 1) s[c] = PRATO[c] + (PRATO_CLARO[c] - PRATO[c]) * (0.3 + 0.3 * ruido(x * 0.08, y * 0.08))
  // O vidro fosco do prato tem um aro torneado.
  puxar(s, PRATO_CLARO, 0.5 * quina(r - 0.82, 0.04))
  const resto = noResto(x, y)
  if (resto > 0) {
    puxar(s, mistura(RESTO, RESTO_CLARO, 0.15 + 0.25 * degrau(0.2, 0.5, resto)), resto * 1.3)
    puxar(s, CEU, 0.16 * degrau(0.3, 0.5, resto) * degrau(0.1, 0.4, ruido(x * 0.03 - y * 0.05, 3)))
  }
  // A parede faz sombra no prato, do lado da luz.
  clarear(s, 1 - 0.34 * degrau(0.66, 1, r) * degrau(-0.2, 0.7, (-0.79 * x - 0.61 * y) / (Math.hypot(x, y) || 1)))
  for (const caco of cacos) {
    if (x < caco.b[0] - 1 || x > caco.b[2] + 1 || y < caco.b[1] - 1 || y > caco.b[3] + 1) continue
    const d = caco.d(x, y)
    if (d < 0.6) pintarCaco(s, x, y, d, 1 - degrau(-0.2, 0.6, d))
  }
}

/**
 * Um caco: o vidro some no que está embaixo, um tom mais fosco, e um lado pega a luz numa faixa. Sem contorno claro em
 * volta (a beira acesa fazia de cada caco um triângulo desenhado). `quanto` = quanto dele cobre.
 */
function pintarCaco(s: Float32Array, x: number, y: number, _d: number, quanto: number): void {
  // Claro o bastante para ler sobre o fundo escuro e na poça, com o brilho numa faixa (sem contorno em volta).
  const faixa = degrau(0.1, 0.45, ruido(x * 0.3 - y * 0.2, x * 0.1 + y * 0.3))
  puxar(s, BEIRA_DO_VIDRO, 0.4 * quanto)
  puxar(s, CLARAO_DO_VIDRO, quanto * (0.3 + 0.4 * faixa))
}

/** O que se vê dentro do tanque: o prato, a parede de trás por dentro, a marca do líquido e as rachas. */
export function interiorQuebrado(q: Tanque, olhar: Olhar): PecaNaVista {
  const { k } = q
  const vira = (q.quartos * Math.PI) / 2
  const cacos = CACOS_DO_PRATO.map(([x, y, t, g], i) => {
    const [tx, ty] = naTela(q.quartos, x, y)
    return lasca(tx, ty, t, g + vira, 920 + i)
  })
  return {
    forma: olhar === 0 ? elipse(0, 0, R * k, R * k) : silhuetaDoCorpo(escalado([[R, PE_DO_VIDRO - 1], [R, ALTO_DO_VIDRO]], k), 0, 0, 1),
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.24,
      metal: 0,
      semente: 66200,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = X / k
        const naTela = Y / k
        if (olhar === 0) {
          pintarPrato(s, x, naTela, cacos)
          // De cima, o fundo pelo vão da tampa é um buraco: mais escuro que a metade da tampa que ficou.
          clarear(s, 0.84)
          assentar(s)
          return
        }
        const meia = Math.sqrt(Math.max(0, R * R - x * x))
        // Onde a frente se foi, o olhar entra direto no tanque vazio: o que ele encontra fica na sombra de dentro.
        const furo = degrau(-0.6, 0.6, meia - naTela - alturaDaBeira(Math.asin(limitar(x / R, -1, 1)) + vira))
        // A parede de trás, vista por dentro: o olhar passa pelo vão da frente e bate nela.
        const z = -meia - naTela
        if (z >= PE_DO_VIDRO) {
          const ang = Math.atan2(x, -meia)
          const beira = alturaDaBeira(ang + vira)
          if (z > beira + 0.6) {
            s[5] = 0
            return
          }
          // Vidro de dentro: deixa ver o chão atrás, escurecido, com a marca de até onde o líquido chegou.
          for (let c = 0; c < 3; c += 1) s[c] = BEIRA_DO_VIDRO[c]
          puxar(s, CEU, (0.14 + 0.1 * degrau(0.5, 1, Math.abs(x / R))) * (1 - 0.9 * furo))
          // Rodada 4 (15/12): pelo rombo o tanque é escuro por dentro, mais ainda debaixo do anel de cima. Antes a parede de
          // trás tinha o mesmo véu do vidro da frente, e a meia parede que falta lia como vidro inteiro e tingido. Rodada 5
          // (16/12): ainda lia tingida; pelo rombo agora é quase só o escuro de dentro, com um reflexo fraco na parede.
          puxar(s, ESCURO_DE_DENTRO, furo * (0.9 + 0.08 * degrau(70, 116, z)))
          clarear(s, 1 - 0.22 * furo)
          puxar(s, MARCA, 0.6 * (1 - 0.7 * furo) * degrau(108, 104, z + ruido(x * 0.2, 4) * 3) * degrau(-0.1, 0.3, ruido(x * 0.12, z * 0.03 + 2)))
          // O resto de líquido no pé da parede, até ~0,15 da altura: o resto do tanque está vazio.
          puxar(s, RESTO, 0.55 * degrau(NIVEL_DO_RESTO + 1.5, NIVEL_DO_RESTO - 1.5, z + ruido(x * 0.15, 6) * 2))
          reflexoDePe(s, -Math.asin(x / R), (z - PE_DO_VIDRO) / (ALTO_DO_VIDRO - PE_DO_VIDRO), 0.8 * (1 - 0.8 * furo))
          puxar(s, CLARAO_DO_VIDRO, 0.6 * quina(beira - z, 1.4) + 0.5 * quina(ateARacha(ang + vira, z), 0.7))
          s[5] = 0.68 + 0.26 * furo + 0.32 * quina(beira - z, 1.4)
          return
        }
        const y = naTela + PE_DO_VIDRO
        if (x * x + y * y > R * R) {
          s[5] = 0
          return
        }
        pintarPrato(s, x, y, cacos)
        // Pelo rombo, o olhar desce até o fundo junto da parede de trás: lá o resto de líquido fica na sombra das paredes e
        // não lê mais como vidro tingido.
        puxar(s, ESCURO_DE_DENTRO, 0.85 * furo)
        clarear(s, 1 - 0.25 * furo)
        assentar(s)
      },
    },
  }
}

/** O palmo de vidro da frente que ficou preso no anel, com a beira em dentes. Só na 3/4. */
export function frenteQuebrada(q: Tanque): PecaNaVista {
  const { k } = q
  const vira = (q.quartos * Math.PI) / 2
  const linhaDaBeira = beiraDaFrenteNaTela(vira)
  // A faixa da tela onde a beira corre: fora dela nem se mede a distância.
  const altoDaLinha = Math.min(...linhaDaBeira.map((p) => p[1]))
  const baixoDaLinha = Math.max(...linhaDaBeira.map((p) => p[1]))
  return {
    forma: silhuetaDoCorpo(escalado([[R, PE_DO_VIDRO - 1], [R, ALTO_DO_VIDRO]], k), 0, 0, 1),
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0,
      metal: 0,
      semente: 66210,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = limitar(X / k, -R, R)
        const meia = Math.sqrt(Math.max(0, R * R - x * x))
        const z = meia - Y / k
        const ang = Math.asin(x / R)
        const beira = alturaDaBeira(ang + vira)
        if (z < PE_DO_VIDRO - 1) {
          s[5] = 0
          return
        }
        // Rodada 4 (15/12): a beira quebrada é um serrilhado contínuo, com um fio claro de ~0,04 casa do lado do vidro,
        // medido na tela (a distância de verdade à linha dos dentes). Antes era medida só na altura e virava pontilhado.
        const perto = Y / k > altoDaLinha - FIO * 2 && Y / k < baixoDaLinha + FIO * 2
        const ateABeira = perto ? ateALinha(linhaDaBeira, X / k, Y / k) : FIO * 3
        // Rodada 5 (16/12): o fio acende em trechos (de 0,5 a 1): branco por igual de um flanco ao outro, ele desenhava
        // uma boca dentada.
        const acende = 0.5 + 0.5 * degrau(-0.35, 0.35, ruido(x * 0.08 + 3, 1.7))
        if (z > beira) {
          // Fora do vidro só a meia quina de fora do fio, para a beira não serrilhar em escada.
          const fora = degrau(0.7, 0, ateABeira) * acende
          if (fora <= 0) {
            s[5] = 0
            return
          }
          for (let c = 0; c < 3; c += 1) s[c] = CLARAO_DO_VIDRO[c]
          s[5] = 0.9 * fora
          return
        }
        const fio = degrau(FIO, FIO_CHEIO, ateABeira) * acende
        for (let c = 0; c < 3; c += 1) s[c] = BEIRA_DO_VIDRO[c]
        const lado = Math.abs(x / R)
        // Um véu do céu fosco no vidro que ficou: mais presente que o vão aberto, para a metade que falta ler como falta
        // (0,26 desde a rodada 4: com o rombo escuro, o vidro que ficou tem de ler mais claro que ele).
        puxar(s, CEU, 0.26)
        reflexoDePe(s, ang, (z - PE_DO_VIDRO) / (ALTO_DO_VIDRO - PE_DO_VIDRO), 1)
        // O resto de líquido visto pelo vidro, no pé: até ~0,15 da altura.
        const noLiquido = degrau(NIVEL_DO_RESTO + 1.5, NIVEL_DO_RESTO - 1.5, z + ruido(x * 0.15, 7) * 2)
        puxar(s, RESTO, 0.5 * noLiquido)
        // O corte pega a luz; a grossura do vidro escurece os lados.
        puxar(s, CLARAO_DO_VIDRO, 0.9 * fio)
        s[5] = Math.min(1, 0.42 + 0.45 * degrau(0.8, 0.99, lado) + 0.58 * fio + 0.25 * noLiquido)
      },
    },
  }
}

/** A metade esquerda da tampa, presa no anel, em cima da parede que ficou; a linha da quebra gira com o objeto. */
const QUEBRA_DA_TAMPA: readonly Ponto[] = [[0.06, -1.4], [0.14, -0.72], [-0.1, -0.5], [0.2, -0.22], [-0.04, 0.04], [0.24, 0.3], [0.02, 0.5], [0.18, 0.8], [0.04, 1.4], [-1.4, 1.4], [-1.4, -1.4]]

export function tampaQuebrada(q: Tanque, olhar: Olhar): PecaNaVista {
  const { k } = q
  const cy = -olhar * ALTURA_DA_TAMPA
  const raio = RAIO_DA_TAMPA * k
  const quebra = poligono(QUEBRA_DA_TAMPA.map(([x, y]): Ponto => {
    const [tx, ty] = naTela(q.quartos, x * raio, y * raio)
    return [tx, ty + cy * k]
  }))
  return {
    forma: dentroDe(elipse(0, cy * k, raio, raio), quebra),
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.2,
      metal: 0,
      semente: 66220,
      textura: (_u, _v, X, Y, _p, s) => {
        const [tx, ty] = [X / raio, (Y - cy * k) / raio]
        // A metade que ficou é vidro de verdade: mais cheia e com o céu fosco nela, para o lado aberto ler como vão.
        for (let c = 0; c < 3; c += 1) s[c] = BEIRA_DO_VIDRO[c]
        puxar(s, CEU, 0.32)
        s[5] = 0.64
        arcoNaTampa(s, tx, ty, 1)
        // O corte do vidro pega a luz, mais grosso num ponto e mais fino noutro (de largura igual lia como risco).
        const grosso = 0.6 + 0.9 * degrau(-0.3, 0.5, ruido(X * 0.09 / k + 5, Y * 0.09 / k))
        const corte = quina(quebra.d(X, Y) / k + 0.5 * grosso, grosso)
        puxar(s, CLARAO_DO_VIDRO, 0.5 * corte)
        s[5] = Math.max(s[5], 0.56 + 0.4 * corte + 0.5 * (s[0] - BEIRA_DO_VIDRO[0]) / 150)
      },
    },
  }
}

// ---------- no chão ----------

/**
 * A poça que saiu pela frente à direita, do lado que estourou, em px no objeto (a frente para baixo, 56 px = 1 casa):
 * nasce debaixo do anel e sai da sombra do tanque para a frente e a direita, com ~0,9 x 0,6 casa fora do anel, em
 * línguas. Antes ela ficava quase toda debaixo da sombra e mal aparecia na mesa.
 */
const POCA: readonly FioDeBorra[] = [
  { de: [30, 38], ate: [50, 54], r0: 14, r1: 12 },
  { de: [50, 54], ate: [66, 58], r0: 9, r1: 5 },
  { de: [30, 38], ate: [16, 58], r0: 11, r1: 7.5 },
  { de: [16, 58], ate: [8, 65], r0: 6, r1: 3 },
  { de: [44, 38], ate: [66, 44], r0: 9, r1: 5.5 },
  { de: [38, 60], ate: [48, 67], r0: 7, r1: 3.4 },
]

/**
 * Os cacos que voaram: onde (no objeto), o tamanho e o giro. Cinco, de 0,05 a 0,1 casa (`t` de 2 a 3,6), todos fora do
 * anel e quase todos na frente à direita, por cima da poça ou no chão em volta, com brilho.
 */
const CACOS_DO_CHAO: readonly (readonly [number, number, number, number])[] = [
  [60, 32, 3.2, 0.4], [44, 63, 3.6, 2.6], [67, 52, 2.4, 1.9], [24, 66, 2.8, 4.1], [-14, 60, 2.2, 5.6],
]

export function pocaECacos(q: Tanque): PecaNaVista[] {
  const { k } = q
  const vira = (q.quartos * Math.PI) / 2
  const noChao = (p: Ponto): Ponto => naTela(q.quartos, p[0] * k, p[1] * k)
  const fios = POCA.map((f): FioDeBorra => ({ de: noChao(f.de), ate: noChao(f.ate), r0: f.r0 * k, r1: f.r1 * k }))
  const pontas = fios.flatMap((f) => [f.de, f.ate])
  const folga = 12 * k
  const liga = 9 * k
  const forma: Forma = {
    b: [Math.min(...pontas.map((p) => p[0])) - folga, Math.min(...pontas.map((p) => p[1])) - folga, Math.max(...pontas.map((p) => p[0])) + folga, Math.max(...pontas.map((p) => p[1])) + folga],
    d: (x, y) => distanciaDosFios(fios, liga, x, y) + ruido(x * 0.12 / k, y * 0.12 / k) * 1.6 * k,
  }
  const poca: PecaNaVista = {
    forma,
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.14,
      metal: 0,
      semente: 66230,
      textura: (_u, _v, X, Y, _p, s) => {
        const dentro = -forma.d(X, Y) / k
        // Rasa: na beira o chão aparece, no meio o líquido junta e espelha o céu fosco.
        for (let c = 0; c < 3; c += 1) s[c] = RESTO[c] + (RESTO_CLARO[c] - RESTO[c]) * 0.24
        puxar(s, CEU, 0.36 * degrau(2, 6, dentro) * degrau(0.04, 0.3, ruido((X * 0.61 - Y * 0.79) * 0.05 / k + 3, (X * 0.79 + Y * 0.61) * 0.02 / k)))
        puxar(s, CLARAO_DO_VIDRO, 0.32 * quina(dentro - 1.4, 0.8) * degrau(0, 0.6, (-0.79 * X - 0.61 * Y) / (Math.hypot(X, Y) || 1)))
        clarear(s, 0.86 + 0.14 * degrau(0, 3, dentro))
        // A beira mais clara (#8c78a0): o líquido raso pega a luz onde afina, e a poça se separa do chão e da sombra.
        puxar(s, RESTO_CLARO, 0.7 * (1 - degrau(0.6, 3.2, dentro)))
        s[5] = 0.6 + 0.3 * degrau(0, 4, dentro)
      },
    },
  }
  const cacos = CACOS_DO_CHAO.map(([x, y, t, g], i): PecaNaVista => {
    const [cx, cy] = noChao([x, y])
    const f = lasca(cx, cy, t * k, g + vira, 940 + i)
    return {
      forma: f,
      mat: q.matLatao,
      o: {
        bisel: 0,
        contorno: 0.2,
        metal: 0,
        semente: 66240 + i,
        textura: (_u, _v, X, Y, _p, s) => {
          for (let c = 0; c < 3; c += 1) s[c] = BEIRA_DO_VIDRO[c]
          pintarCaco(s, X / k, Y / k, f.d(X, Y) / k, 1)
          s[5] = 0.7
        },
      },
    }
  })
  return [poca, ...cacos]
}
