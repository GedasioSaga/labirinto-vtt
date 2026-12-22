/**
 * As VERSÕES das ferramentas de bancada (22/12/2026, item 16 do goal): a 1ª, o martelo, a tenaz, o serrote e o formão, é
 * o desenho de `../ferramentasSoltas.ts`.
 *
 * - `ferreiro`: a marreta, a tenaz comprida, a ferradura, a talhadeira e três cravos. Quase tudo ferro escuro.
 * - `carpinteiro`: a plaina, as aparas que ela soltou, o esquadro, o formão e o lápis. Quase tudo madeira clara.
 * - `cirurgiao`: a serra de arco, a faca, a pinça e a agulha com linha, em cima de um pano de linho manchado.
 * - `cozinha`: a faca atravessada no cepo de tronco e a colher de pau.
 *
 * Cada ofício se separa dos outros pela mancha antes do detalhe: ferro escuro, madeira clara, pano branco, cepo redondo.
 */
import { hash, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca } from '../motor'
import { madeiraCrua, mancha } from '../apoioDosCaixotes'
import { claridade, liso, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { ACO, coisaEm, cravo, dentes, ESCURO_DO_FERRO, FERRO, formao, LATAO, prego, SOMBRA_DA_FERRAMENTA, texDaLamina, torneado, type Posto } from '../apoioDasMiudezasDeMesa'
import { PEGADA_DAS_FERRAMENTAS } from '../ferramentasSoltas'
import type { VersoesDesenhadas } from '.'

// ---------- o ferreiro ----------

/** A marreta, do pé do cabo (-12) à cabeça (11): o bloco de ferro de quinas chanfradas, muito maior que o do martelo. */
function marreta(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const haste = poligono([[-12, -1.4], [-11, -1.7], [-5, -1.5], [2, -1.15], [8, -1.1], [8, 1.1], [2, 1.15], [-5, 1.5], [-11, 1.7], [-12, 1.4]])
  const cabeca = poligono([[6.4, -5], [10.4, -5], [11, -4.2], [11.1, 4.2], [10.4, 5], [6.4, 5], [5.7, 4.2], [5.8, -4.2]])
  sombra(uniao(haste, cabeca), 5)
  torneado(por, haste, cabo, 1.5, 8300)
  por(cabeca, FERRO, { tabua: 0, bisel: 1.5, contorno: 0.3, metal: 0.28, semente: 8301, projeta: { dist: 2, forca: 0.42, suave: 0.9 } })
  for (const lado of [-1, 1]) por(caixa(6.3, lado < 0 ? -4.9 : 3.7, 10.5, lado < 0 ? -3.7 : 4.9, 0.4), ACO, { tabua: 0, bisel: 0.5, contorno: 0.12, metal: 0.08, tom: 0.88, semente: 8302 + lado })
  por(caixa(7.5, -0.9, 9.3, 0.9, 0.3), cabo, { tabua: 0, bisel: 0.4, contorno: 0.26, tom: 1.1, semente: 8304 })
}

/** A tenaz de forja, das pontas das hastes (-14) aos mordentes chatos (11,6). */
function tenazDeForja(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const braco = (q: 1 | -1): Forma => uniao(cadeia([[-14, 2.2 * q], [-4, 1.6 * q], [2, 0.8 * q], [4.6, 0]], 0.72), cadeia([[4.6, 0], [6.6, -1.5 * q], [8, -1.3 * q], [11.4, -1 * q]], 0.95))
  sombra(uniao(braco(1), braco(-1)), 3.4)
  for (const [i, q] of ([1, -1] as const).entries()) por(braco(q), FERRO, { tabua: 0, bisel: 0.9, contorno: 0.3, metal: 0.34, tom: 1 + 0.12 * i, semente: 8310 + i, projeta: SOMBRA_DA_FERRAMENTA })
  cravo(por, 4.6, 0, 1.3, FERRO, 8312, 1.4)
}

/** A ferradura: o arco chato, com o sulco e os furos dos cravos. */
function ferradura(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra } = coisa
  const volta = (r: number, f: number): Ponto[] => Array.from({ length: 13 }, (_, i): Ponto => {
    const t = (0.5 + ((i / 12) * 2 - 1) * f) * Math.PI
    // Os ramos fecham um pouco nas pontas: um arco de compasso lê como argola partida.
    return [Math.cos(t) * r * 0.95, -Math.sin(t) * r * 1.1]
  })
  const arco = cadeia(volta(3.4, 0.74), 1.15)
  sombra(arco, 2.6)
  const sulco = volta(3.5, 0.6)
  por(arco, FERRO, {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.3,
    metal: 0.34,
    tom: 1.12,
    semente: 8320,
    textura: coisa.pintada((px, py, s, escala) => {
      const a = Math.atan2(-py / 1.1, px / 0.95)
      const r = Math.hypot(px / 0.95, py / 1.1)
      s[3] += ruido(px * 0.7, py * 0.7) * 0.16 - 0.24 * traco(r - 3.5, 0.24, escala) * (Math.abs(a - Math.PI / 2) < 0.6 * Math.PI ? 1 : 0)
    }),
  })
  for (const i of [1, 3, 5, 7, 9, 11]) por(elipse(sulco[i][0], sulco[i][1], 0.42, 0.42), liso(ESCURO_DO_FERRO), { bisel: 0, contorno: 0, semente: 8321 })
}

/** A talhadeira: a barra de aço com a cabeça amassada e o corte aberto. */
function talhadeira(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const barra = poligono([[-5, -1.2], [-4.2, -1.05], [2.4, -0.95], [4.6, -1.5], [5, -1.5], [5, 1.5], [4.6, 1.5], [2.4, 0.95], [-4.2, 1.05], [-5, 1.2]])
  sombra(barra, 2.8)
  por(barra, FERRO, { tabua: 0, bisel: 0.8, contorno: 0.28, metal: 0.4, tom: 1.18, semente: 8330 })
  por(caixa(4.1, -1.3, 4.95, 1.3, 0.1), ACO, { tabua: 0, bisel: 0, contorno: 0, tom: 1.16, semente: 8331 })
}

// ---------- o carpinteiro ----------

const APARA: Rgb = [0xe0, 0xc4, 0x94]

/** A plaina, do pé (-10) ao bico (10): o bloco de madeira, a boca funda com o ferro e a cunha, a pega de trás e o botão. */
function plaina(c: ContextoDoMovel, cena: Cena, posto: Posto, madeira: MaterialDaPeca): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const corpo = caixa(-10, -3.7, 10, 3.7, 1.1)
  sombra(corpo, 6)
  por(corpo, madeira, { tabua: 0, bisel: 1.1, contorno: 0.26, tom: 1.06, semente: 8400, projeta: SOMBRA_DA_FERRAMENTA })
  // A boca: o vão escuro que atravessa o bloco, o ferro saindo dele e a cunha que o prende.
  por(caixa(-1.6, -2.7, 5, 2.7, 0.4), madeira, { tabua: 0, bisel: 0, contorno: 0, tom: 0.36, semente: 8401 })
  por(caixa(-1.4, -2.2, 3.3, 2.2, 0.3), ACO, { tabua: 0, bisel: 0.5, contorno: 0.2, metal: 0.06, tom: 1.06, semente: 8402, projeta: { dist: 0.9, forca: 0.4, suave: 0.5 } })
  por(poligono([[-3.2, -1.7], [0.9, -1.4], [0.9, 1.4], [-3.2, 1.7]]), madeira, { tabua: 0, bisel: 0.8, contorno: 0.28, tom: 0.74, semente: 8403, projeta: { dist: 1, forca: 0.4, suave: 0.6 } })
  // A pega de trás e o botão da frente, mais altos e mais escuros de tanta mão.
  por(capsula(-8, 0, -4.8, 0, 1.25), madeira, { tabua: 0, bisel: 1.2, contorno: 0.3, tom: 0.7, semente: 8404, projeta: { dist: 2, forca: 0.44, suave: 0.8 } })
  por(elipse(7.5, 0, 1.45, 1.45), madeira, { tabua: 0, bisel: 1.3, contorno: 0.3, tom: 0.7, semente: 8405, projeta: { dist: 1.8, forca: 0.44, suave: 0.7 } })
}

/**
 * Uma apara de madeira, a fita clara que a plaina solta: o `caracol` fechado, a `cachada` que saiu comprida (voltas
 * deitadas uma na outra) e a `meia` lua que quebrou. Três caracóis iguais liam como três arrobas.
 */
function apara(c: ContextoDoMovel, cena: Cena, posto: Posto, feitio: 'caracol' | 'cachada' | 'meia', sem: number): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const n = 22
  const ponto = (t: number): Ponto => {
    if (feitio === 'caracol') return [Math.cos(t * 8.4) * (0.6 + 1.7 * t) * 1.15, Math.sin(t * 8.4) * (0.6 + 1.7 * t)]
    if (feitio === 'cachada') return [6.4 * (t - 0.5) - 1.15 * Math.sin(t * 17), 1.35 * Math.cos(t * 17)]
    return [Math.cos(0.4 + t * 3.6) * 1.7, Math.sin(0.4 + t * 3.6) * 1.4]
  }
  const fita = cadeia(Array.from({ length: n + 1 }, (_, i) => ponto(i / n)), 0.48)
  sombra(fita, 1.8, 0.28)
  por(fita, liso(APARA), { bisel: 0.4, contorno: 0.3, tom: 0.94 + 0.1 * hash(sem, 1, 8410), semente: sem })
}

/** O esquadro: a base grossa de madeira e a lâmina de aço em ângulo reto, com a régua riscada. */
function esquadro(c: ContextoDoMovel, cena: Cena, posto: Posto, madeira: MaterialDaPeca): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra } = coisa
  const lamina = caixa(0, -1.15, 13.4, 1.15, 0.2)
  const base = caixa(-1.5, -1.5, 1.5, 9, 0.5)
  sombra(uniao(lamina, base), 2.4)
  por(lamina, ACO, {
    tabua: 0,
    bisel: 0.3,
    contorno: 0.22,
    metal: 0.2,
    semente: 8420,
    textura: coisa.pintada((px, py, s, escala) => {
      s[3] += 0.1 * Math.cos(py * 2.2) - 0.02
      const passo = px / 1.3
      if (py > 0.2) s[3] -= 0.34 * traco((passo - Math.round(passo)) * 1.3, 0.2, escala)
    }),
  })
  por(base, madeira, { eixo: Math.PI / 2, tabua: 0, bisel: 0.9, contorno: 0.26, tom: 0.84, semente: 8421, projeta: SOMBRA_DA_FERRAMENTA })
  for (const y of [-0.3, 1.1]) cravo(por, 0, y, 0.45, LATAO, 8422)
}

/** O lápis de carpinteiro: chato e vermelho, com a ponta afiada a faca. */
function lapis(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const corpo = caixa(-4.6, -0.75, 2.6, 0.75, 0.2)
  const ponta = poligono([[2.5, -0.75], [4.4, -0.2], [4.4, 0.2], [2.5, 0.75]])
  sombra(uniao(corpo, ponta), 1.8)
  por(ponta, liso(APARA), { bisel: 0.3, contorno: 0.2, semente: 8430 })
  por(poligono([[3.9, -0.36], [4.9, 0], [3.9, 0.36]]), liso([0x4a, 0x46, 0x44]), { bisel: 0, contorno: 0, semente: 8431 })
  por(corpo, liso([0xa2, 0x4e, 0x3e]), { bisel: 0.5, contorno: 0.26, semente: 8432 })
}

// ---------- o cirurgião ----------

const LINHO: Rgb = [0xd8, 0xcf, 0xb8]
const SANGUE_SECO: Rgb = [0x92, 0x48, 0x3a]
const EBANO: MaterialDaPeca = { classe: 'liso', rgb: [0x56, 0x3c, 0x32] }

/** O pano de linho aberto debaixo do ferro: as dobras de quem veio dobrado em quatro e as manchas que não saem mais. */
function panoDoCirurgiao(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra, luz } = coisa
  const pano = mancha([[-15.4, -9.4], [-8, -9.8], [0, -9.3], [8, -9.9], [15.2, -9.3], [15.6, -3], [15.1, 3], [15.5, 8.6], [8, 9.3], [1, 8.9], [-7, 9.6], [-15, 9], [-15.7, 3], [-15.2, -3]])
  sombra(pano, 1.4, 0.24)
  por(pano, liso(LINHO), {
    bisel: 0.5,
    contorno: 0.16,
    semente: 8500,
    textura: coisa.pintada((px, py, s) => {
      // As duas dobras em cruz e as ondas largas do pano mal esticado.
      const dobra = (d: number): number => (Math.abs(d) < 1.6 ? -0.5 * Math.sign(d) * (1 - Math.abs(d) / 1.6) : 0)
      const gx = dobra(px - 4.4) + 0.12 * Math.cos(px * 0.5 + py * 0.22)
      const gy = dobra(py + 0.6) * 0.8 + 0.12 * Math.cos(py * 0.6 - px * 0.18 + 1)
      s[3] += Math.min(0.03, claridade(luz, gx, gy)) + ruido(px * 0.9, py * 0.9) * 0.03
      const suja = ruido(px * 0.3 + 5, py * 0.3) * 1.3
      const longe = Math.hypot((px - 9.6) / 4.6, (py - 3.6) / 3.4) + suja * 0.4
      tingir(s, SANGUE_SECO, 0.5 * Math.max(0, Math.min(1, (1 - longe) * 2.4)))
      const outra = Math.hypot((px + 10.6) / 2.6, (py - 5.4) / 1.8) + suja * 0.4
      tingir(s, SANGUE_SECO, 0.32 * Math.max(0, Math.min(1, (1 - outra) * 2.4)))
    }),
  })
}

/** Os cabos do cirurgião: a madeira escolhida, escura de tanto óleo. */
const TOM_DO_CABO_ESCURO = 0.52

/** A serra de arco, do cabo (-12) à ponta (11): o arco de aço em U e a lâmina fina de dentes embaixo. */
function serraDeArco(c: ContextoDoMovel, cena: Cena, posto: Posto, madeira: MaterialDaPeca): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const arco = cadeia([[-5.6, 1], [-5.4, -2.6], [-4.2, -3.6], [9, -3.6], [10.4, -2.6], [10.6, 1.4]], 0.72)
  const lamina = poligono([[-5.6, 0.5], [10.8, 0.5], ...dentes(10.8, 1.5, -5.6, 1.5, 1.2, 0.6)])
  const cabo = mancha([[-5, -1.4], [-7.4, -1.9], [-10.4, -1.7], [-12.4, 0], [-12.2, 2.6], [-10.4, 3.4], [-9.2, 2.2], [-7, 2.3], [-5, 2.2]])
  sombra([lamina, cabo].reduce(uniao, arco), 3)
  por(lamina, ACO, { tabua: 0, bisel: 0.2, contorno: 0.24, metal: 0.2, tom: 0.9, semente: 8510, projeta: SOMBRA_DA_FERRAMENTA })
  por(arco, FERRO, { tabua: 0, bisel: 0.7, contorno: 0.28, metal: 0.26, tom: 1.2, semente: 8511, projeta: SOMBRA_DA_FERRAMENTA })
  por(cabo, madeira, { tabua: 0, bisel: 1.3, contorno: 0.28, tom: TOM_DO_CABO_ESCURO, semente: 8512, projeta: SOMBRA_DA_FERRAMENTA })
  cravo(por, -7.4, 0.2, 0.5, LATAO, 8513)
}

/** Uma faca, do pé do cabo (-de) à ponta da lâmina: a lâmina de fio curvo, a virola e o cabo com dois cravos. */
function faca(c: ContextoDoMovel, cena: Cena, posto: Posto, lamina: readonly Ponto[], meia: number, cabo: MaterialDaPeca, sem: number, tomDoCabo: number): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra } = coisa
  const aco = mancha(lamina)
  const pega = poligono([[-9.4, -0.9], [-8.6, -1.45], [-5, -1.25], [-1.4, -1.05], [-1.4, 1.05], [-5, 1.3], [-8.4, 1.75], [-9.6, 1.1]])
  sombra(uniao(aco, pega), 2.6)
  por(aco, ACO, { tabua: 0, bisel: 0.4, contorno: 0.24, metal: 0.06, tom: 0.98, textura: texDaLamina(coisa, -meia, meia, 0.5), semente: sem, projeta: SOMBRA_DA_FERRAMENTA })
  torneado(por, pega, cabo, 1.2, sem + 1, tomDoCabo)
  por(caixa(-1.7, -1.2, -0.7, 1.2, 0.2), LATAO, { tabua: 0, bisel: 0.5, contorno: 0.24, metal: 0.1, tom: 0.92, semente: sem + 2 })
  for (const x of [-7, -4]) cravo(por, x, 0.05, 0.4, LATAO, sem + 3)
}

/** A pinça: as duas pernas finas de aço, juntas no pé (-7) e abertas na boca (7). */
function pinca(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const perna = (q: 1 | -1): Forma => cadeia([[-7, 0.2 * q], [-3, 1.3 * q], [2, 1.6 * q], [5.6, 0.9 * q], [7, 0.5 * q]], 0.52)
  sombra(uniao(perna(1), perna(-1)), 2.4)
  por(uniao(perna(1), perna(-1)), ACO, { tabua: 0, bisel: 0.5, contorno: 0.28, metal: 0.34, tom: 0.94, semente: 8530 })
}

/** A agulha curva e a linha que ficou enfiada nela, largada em voltas: reta ou em onda, ela lia como um rasgo no pano. */
function agulhaComLinha(c: ContextoDoMovel, cena: Cena, posto: Posto): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const agulha = cadeia(Array.from({ length: 8 }, (_, i): Ponto => [Math.cos(-0.2 + i * 0.38) * 2, Math.sin(-0.2 + i * 0.38) * -2]), 0.36)
  const linha = cadeia(Array.from({ length: 28 }, (_, i): Ponto => {
    const t = i * 0.36
    return [1.96 - 0.15 * t + 1.25 * (Math.cos(t) - 1), 0.4 + 0.56 * t - 1.2 * Math.sin(t) * Math.min(1, t)]
  }), 0.27)
  sombra(agulha, 1.4, 0.26)
  por(linha, liso([0x54, 0x46, 0x40]), { bisel: 0, contorno: 0, semente: 8540 })
  por(agulha, ACO, { tabua: 0, bisel: 0.3, contorno: 0.3, metal: 0.1, tom: 0.9, semente: 8541 })
}

// ---------- a cozinha ----------

const CASCA: MaterialDaPeca = { classe: 'casca', rgb: [0x74, 0x56, 0x3c] }
const TOPO_DO_CEPO: Rgb = [0xc4, 0x9c, 0x6a]
const CENOURA: Rgb = [0xb8, 0x7c, 0x4a]

/** O cepo: a fatia grossa de tronco, com a casca, os anéis tortos, a rachadura e os cortes de faca no meio. */
function cepo(c: ContextoDoMovel, cena: Cena, posto: Posto, r: number): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra } = coisa
  const volta = (raio: number): Forma => mancha(Array.from({ length: 14 }, (_, i): Ponto => {
    const t = (i / 14) * 2 * Math.PI
    const q = raio * (1 + 0.05 * Math.sin(3 * t + 0.7) + 0.03 * Math.sin(5 * t))
    return [Math.cos(t) * q, Math.sin(t) * q]
  }))
  sombra(volta(r), 7)
  por(volta(r), CASCA, { tabua: 0, bisel: 1.4, contorno: 0.28, semente: 8600 })
  por(volta(r - 1.3), liso(TOPO_DO_CEPO), {
    bisel: 0.5,
    contorno: 0.16,
    tom: 0.88,
    semente: 8601,
    textura: coisa.pintada((px, py, s, escala) => {
      const [dx, dy] = [px + 0.9, py - 0.5]
      const t = Math.atan2(dy, dx)
      const longe = Math.hypot(dx, dy) * (1 + 0.05 * Math.sin(3 * t + 0.7)) + ruido(px * 0.3, py * 0.3) * 0.8
      const anel = longe / 1.45
      // O claro da madeira cortada fica só no miolo do tampo: na beira ele somava com a luz do chanfro e estourava.
      s[3] += (Math.hypot(px, py) < r - 2.3 ? 0.13 : 0) + ruido(px * 0.25, py * 0.25) * 0.1 - 0.15 * traco((anel - Math.round(anel)) * 1.45, 0.3, escala) - (longe < 1 ? 0.1 : 0)
      // A rachadura do miolo para a beira e os cortes de faca, todos quase no mesmo rumo.
      s[3] -= 0.42 * traco((t - 2.3 - 0.08 * Math.sin(longe * 1.4)) * longe, 0.12 + longe * 0.045, escala) * (longe > 1.4 ? 1 : 0)
      const corte = px * 0.86 + py * 0.5
      const ao = py * 0.86 - px * 0.5
      const i = Math.round(corte / 1.7)
      if (Math.abs(ao - 2.4 * (hash(i, 3, 8602) - 0.5)) < 1.6 + 2 * hash(i, 4, 8602)) s[3] += 0.12 * traco(corte - i * 1.7, 0.2, escala)
    }),
  })
}

/** A colher de pau, do pé do cabo (-9) à concha (9,4). */
function colherDePau(c: ContextoDoMovel, cena: Cena, posto: Posto, madeira: MaterialDaPeca): void {
  const { por, sombra } = coisaEm(c, cena, posto)
  const cabo = capsula(-8.6, 0, 5, 0, 0.8)
  const concha = elipse(7, 0, 3.2, 2.5)
  const inteira = uniao(cabo, concha)
  sombra(inteira, 3)
  por(inteira, madeira, { tabua: 0, bisel: 0.8, contorno: 0.26, tom: 1.04, semente: 8610, projeta: SOMBRA_DA_FERRAMENTA })
  por(elipse(7.1, 0, 2.3, 1.7), madeira, { tabua: 0, bisel: 0, contorno: 0, tom: 0.84, recesso: { k: 0.9, forca: 0.34 }, semente: 8611 })
}

export const versoesDasFerramentasSoltas: VersoesDesenhadas = {
  ferreiro(c, cena) {
    const cabo = madeiraCrua(c.m.cabo)
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DAS_FERRAMENTAS, (alvo) => {
      tenazDeForja(c, alvo, { x: -1.6, y: -7.6, ang: 0.04 })
      ferradura(c, alvo, { x: 11.7, y: 5.4, ang: 0.45 })
      talhadeira(c, alvo, { x: 0.4, y: 9, ang: 0.08 })
      marreta(c, alvo, { x: -3.6, y: 3.2, ang: -0.42 }, cabo)
      prego(c, alvo, { x: 14, y: -9.4, ang: -0.25 }, 8340)
      prego(c, alvo, { x: 14.6, y: -3.6, ang: 1.15 }, 8342)
      prego(c, alvo, { x: -11.8, y: -2.8, ang: 0.6 }, 8344)
    })
  },
  carpinteiro(c, cena) {
    const madeira = madeiraCrua(c.m.cabo)
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DAS_FERRAMENTAS, (alvo) => {
      esquadro(c, alvo, { x: 14.6, y: 8.6, ang: Math.PI + 0.05 }, madeira)
      formao(c, alvo, { x: -7.6, y: 6.8, ang: 0.12 }, madeira, 8440)
      apara(c, alvo, { x: 7.2, y: -7, ang: 0.2 }, 'caracol', 8450)
      apara(c, alvo, { x: 7.2, y: 0.2, ang: -0.5 }, 'cachada', 8451)
      apara(c, alvo, { x: 1.4, y: 2.6, ang: 0.6 }, 'meia', 8452)
      plaina(c, alvo, { x: -5.6, y: -4.2, ang: -0.16 }, madeira)
      lapis(c, alvo, { x: 13, y: -6.2, ang: 1.15 })
      prego(c, alvo, { x: 7.6, y: 5.2, ang: 0.15 }, 8460)
      prego(c, alvo, { x: -14.2, y: 3.4, ang: 1.25 }, 8462)
    })
  },
  cirurgiao(c, cena) {
    const madeira = madeiraCrua(c.m.cabo)
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DAS_FERRAMENTAS, (alvo) => {
      panoDoCirurgiao(c, alvo, { x: 0, y: 0, ang: 0.03 })
      serraDeArco(c, alvo, { x: -1.6, y: -4.4, ang: -0.05 }, madeira)
      faca(c, alvo, { x: -2, y: 2.4, ang: 0.06 }, [[-1, -1], [4, -1.1], [10, -0.9], [12.6, 0.4], [9.4, 1.1], [4, 1.3], [-1, 1.1]], 1.3, madeira, 8520, TOM_DO_CABO_ESCURO)
      pinca(c, alvo, { x: 0.6, y: 6.8, ang: -0.1 })
      agulhaComLinha(c, alvo, { x: 12.7, y: -4.8, ang: 0 })
    })
  },
  cozinha(c, cena) {
    const madeira = madeiraCrua(c.m.cabo)
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DAS_FERRAMENTAS, (alvo) => {
      cepo(c, alvo, { x: -5.4, y: -0.2, ang: 0.4 }, 10.2)
      for (const [i, [x, y, r]] of ([[-9.4, -4.6, 1.5], [-6.6, -6.2, 1.35], [-6.8, -3, 1.2]] as const).entries()) {
        const { por, sombra } = coisaEm(c, alvo, { x, y, ang: i })
        const rodela = elipse(0, 0, r, r * 0.94)
        sombra(rodela, 1, 0.2)
        por(rodela, liso(CENOURA), { bisel: 0.35, contorno: 0.24, tom: 0.88 + 0.04 * i, semente: 8620 + i, projeta: { dist: 0.6, forca: 0.32, suave: 0.4 } })
        por(menos(elipseGirada(0, 0, r * 0.5, r * 0.45, 0.4), elipse(0, 0, r * 0.2, r * 0.2)), liso([0xe0, 0xa8, 0x62]), { bisel: 0, contorno: 0, alfa: 0.7, semente: 8624 })
      }
      faca(c, alvo, { x: -4.4, y: 3.4, ang: -0.5 }, [[-1, -1.4], [4, -1.6], [9, -1.4], [12.4, 0.6], [9, 2], [4, 2.6], [-1, 2.4]], 2.3, EBANO, 8630, 1)
      colherDePau(c, alvo, { x: 11.6, y: 0.6, ang: -1.35 }, madeira)
    })
  },
}
