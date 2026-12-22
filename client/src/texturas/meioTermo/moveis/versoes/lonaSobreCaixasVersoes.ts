/**
 * As outras versões da LONA SOBRE CAIXAS (a de partida, em estrela torta, está em `lonaSobreCaixas.ts`).
 *
 * Quem as separa de longe é o contorno: o RETÂNGULO PUXADO é a carga de porto, em fila, amarrada com duas cordas e com
 * os caixotes de fora aparecendo na beira de baixo; a MEIA-LUA foi jogada com pressa por cima de um caixote comprido e
 * rasgou, e pelo rasgo se veem as tábuas; o PANO SOZINHO não tem caixa nenhuma, para o mestre pousar em cima de outro
 * móvel. Neste os vincos são baixos e a sombra é curta, porque ele não pode dizer que há um caixote onde há uma mesa, e
 * quem diz pano é o canto virado com o avesso à mostra.
 */
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { cadeia, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { liso, noLugar } from '../apoioDosLivrosEPapeis'
import { corda, fio } from '../apoioDosFardosSacosEVasos'
import { avessoDaLona, contornoMacio, corDaLona, naLona, quina, type Aperto, type Tampo, type Vinco } from '../apoioDaLona'
import { caixoteQueEscapa, ilhos, porLona, tabuaQueEscapa } from '../lonaSobreCaixas'
import { curva } from '../apoioDaPolvoraCaixaEMochila'
import type { VersoesDesenhadas } from '.'

const NO_MEIO: Lugar = { x: 0, y: 0, ang: 0 }

// ---------- o retângulo puxado ----------

const retangulo: MontarMovel = (c, cena) => {
  naLona(c, cena, (alvo, { em }) => {
    const um: Tampo = { x: -33, y: -9, ang: 0.06, a: 11.5, b: 12.5, alto: 21 }
    const dois: Tampo = { x: -1.4, y: -7.4, ang: -0.05, a: 13, b: 14, alto: 29 }
    const tres: Tampo = { x: 30, y: -8.6, ang: 0.1, a: 11.5, b: 12, alto: 18 }
    const [no, ne, se, so]: Ponto[] = [em(-0.95, -0.84), em(0.8, -0.96), em(0.97, 0.62), em(-0.84, 0.6)]
    const deFora: readonly Tampo[] = [{ x: -15, y: 28, ang: -0.09, a: 10, b: 9.5, alto: 14 }, { x: 9, y: 29.6, ang: 0.13, a: 10, b: 9, alto: 14 }]
    deFora.forEach((t, i) => caixoteQueEscapa(c, alvo, t, 1420 + 20 * i))
    // As cordas passam nos vãos entre as caixas e puxam o pano para o fundo deles: é o que solta uma caixa da outra.
    const cordas: readonly Aperto[] = [
      { pontos: [em(-0.35, -0.86), em(-0.33, -0.2), em(-0.31, 0.52)], alto: 8 },
      { pontos: [em(0.27, -0.9), em(0.265, -0.2), em(0.31, 0.53)], alto: 7 },
    ]
    const malha = porLona(c, alvo, {
      pontas: [[...no, 3], [...ne, 5], [...se, 4], [...so, 5]],
      tampos: [um, dois, tres, ...deFora],
      vincos: [
        { de: quina(um, -1, -1), alto: um.alto, ate: no },
        { de: quina(tres, 1, -1), alto: tres.alto, ate: ne },
        { de: quina(tres, 1, 1), alto: tres.alto, ate: se },
        { de: quina(um, -1, 1), alto: um.alto, ate: so },
      ],
      apertos: cordas,
      pregas: 1.4,
      gasto: { manchas: [[31, 10, 13, 8]], furos: [[-40, 10, 1.9], [41, -20, 1.5]] },
      sem: 1400,
    })
    const por = porNoLugar(c, alvo, NO_MEIO)
    for (const { pontos } of cordas) {
      corda(c, por, NO_MEIO, curva(pontos, 6), 1.05, { cor: [0xa8, 0x86, 0x54], volta: 2.4, sobre: malha.alto, projeta: { dist: 1.3, forca: 0.42, suave: 0.8 } })
    }
    for (const p of [no, ne, se, so]) ilhos(c, alvo, p)
  })
}

// ---------- a meia-lua ----------

/**
 * O rasgo em esquadro, que é como pano grosso rasga quando prende num prego: dois talhos que se encontram numa ponta, e o
 * triângulo entre eles virado para cima. Aberto em amêndoa, com uma aba de cada lado, ele lia como boca.
 */
const DOBRA_DA_ABA: readonly [Ponto, Ponto] = [[-10, 2.6], [18, 7.4]]
const RASGO: readonly Ponto[] = [DOBRA_DA_ABA[0], DOBRA_DA_ABA[1], [16.4, 11], [13.4, 13.4], [12.4, 17], [9.4, 21.4], [6, 17.6], [1.6, 15], [-1.4, 11], [-6.4, 7.4]]
const ABA: readonly Ponto[] = [DOBRA_DA_ABA[0], [-6.4, -0.4], [-2.2, -2.2], [1.2, -5.4], [5.6, -8], [7.4, -8.8], [9, -6.4], [11.8, -3], [14, 1], [17.2, 4.4], DOBRA_DA_ABA[1], [14, 7.6], [-6, 4.2]]

const meiaLua: MontarMovel = (c, cena) => {
  naLona(c, cena, (alvo, { em }) => {
    const comprida: Tampo = { x: 4, y: 10, ang: 0.13, a: 27, b: 13, alto: 21 }
    const deLado: Tampo = { x: -36, y: 6, ang: -0.3, a: 9, b: 8.5, alto: 11 }
    const deFora: Tampo = { x: 18, y: -17.6, ang: 0.2, a: 10.5, b: 9.5, alto: 14 }
    const [oeste, leste, sudeste, sul, sudoeste]: Ponto[] = [em(-0.97, -0.5), em(0.96, -0.72), em(0.9, 0.36), em(0.22, 0.95), em(-0.68, 0.72)]
    tabuaQueEscapa(c, alvo, { x: -20, y: -16, ang: -1.05 }, 14, 3.4, 1530)
    caixoteQueEscapa(c, alvo, deFora, 1520)
    // Quem se vê pelo rasgo está na sombra do pano.
    caixoteQueEscapa(c, alvo, comprida, 1510, 0.8)
    porLona(c, alvo, {
      pontas: [[...oeste, 17], [...leste, 2], [...sudeste, -5], [...sul, -5], [...sudoeste, -3]],
      tampos: [comprida, deLado, deFora],
      vincos: [
        { de: quina(comprida, 1, -1), alto: comprida.alto, ate: leste },
        { de: quina(comprida, 1, 1), alto: comprida.alto, ate: sudeste },
        { de: quina(comprida, -1, 1), alto: comprida.alto, ate: sudoeste },
        { de: quina(comprida, 0.2, 1), alto: comprida.alto, ate: sul },
        { de: quina(deLado, -1, -1), alto: deLado.alto, ate: oeste },
        { de: quina(comprida, -1, -1), alto: comprida.alto, ate: quina(deLado, 1, -1), fim: deLado.alto, barriga: 2 },
      ],
      pregas: 1.5,
      gasto: { manchas: [[-30, 20, 12, 8], [38, 8, 8, 9]], furos: [[-16, 27, 1.8], [36, -14, 1.5]] },
      sem: 1500,
      rasgo: poligono(RASGO),
    })
    abaDoRasgo(c, alvo)
    for (const p of [oeste, leste]) ilhos(c, alvo, p)
  })
}

/** O quanto a dobra da aba clareia (ela sobe, redonda) e o quanto a aba escurece até a ponta, que desce do outro lado. */
const CLARO_DA_DOBRA = 0.09
const ESCURO_DA_PONTA = 0.24

/** Um canto do pano virado sobre ele mesmo, do lado do avesso: `dobra` é a linha em que ele vira, dada na volta do relógio. */
function abaVirada(c: ContextoDoMovel, cena: Cena, forma: Forma, [[ax, ay], [bx, by]]: readonly [Ponto, Ponto], funda: number, sem: number): void {
  const l = Math.hypot(bx - ax, by - ay)
  const trama = fio(sem)
  porNoLugar(c, cena, NO_MEIO)(forma, avessoDaLona(c.m.pano), {
    tabua: 0,
    bisel: 0,
    contorno: 0.24,
    semente: sem,
    projeta: { dist: 2.2, forca: 0.44, suave: 1 },
    textura: noLugar(NO_MEIO, (px, py, s, escala) => {
      trama(px, py, s, escala)
      const sobe = Math.abs((px - ax) * (ay - by) + (py - ay) * (bx - ax)) / l
      s[3] += CLARO_DA_DOBRA * Math.exp(-((sobe / 2.4) ** 2)) - ESCURO_DA_PONTA * (sobe / funda) ** 1.5 + ruido(px * 0.12 + sem, py * 0.12) * 0.16
    }),
  })
}

/** A aba do rasgo e os fios que ficaram soltos no talho. */
function abaDoRasgo(c: ContextoDoMovel, cena: Cena): void {
  const por = porNoLugar(c, cena, NO_MEIO)
  const fiapo = liso(corDaLona(c.m.pano))
  for (const pontos of [[[-3.4, 9], [0, 9.4], [1.8, 11.6]], [[14.6, 12.4], [11.4, 11.6], [9.6, 13]], [[5, 16.8], [6.4, 14.4], [5.4, 12.6]]] as readonly (readonly Ponto[])[]) {
    por(cadeia(curva(pontos, 4), 0.36), fiapo, { tabua: 0, bisel: 0.3, contorno: 0.1, tom: 0.98, projeta: { dist: 1.4, forca: 0.32, suave: 0.6 } })
  }
  abaVirada(c, cena, poligono(ABA), DOBRA_DA_ABA, 13, 1540)
}

// ---------- só o pano ----------

const soPano: MontarMovel = (c, cena) => {
  naLona(c, cena, (alvo, { em }) => {
    const [noroeste, dobraNorte, dobraLeste, sudeste, sul, sudoeste]: Ponto[] = [em(-0.96, -0.78), em(0.42, -0.94), em(0.96, -0.3), em(0.92, 0.84), em(-0.12, 0.95), em(-0.95, 0.72)]
    /**
     * Uma dobra que nasce rente ao chão, sobe até `alto` no meio e morre do outro lado. As compridas saem do mesmo canto,
     * como quem largou o pano segurando por ele, e correm atravessadas à luz: as que correm a favor dela não apareciam.
     */
    const dobra = (de: Ponto, ate: Ponto, alto: number): Vinco => ({ de, alto: 1.5, ate, fim: 1, barriga: 1.3 - alto })
    const canto = em(-0.84, 0.62)
    porLona(c, alvo, {
      pontas: [[...noroeste, 4], [...dobraNorte, 0], [...dobraLeste, 4], [...sudeste, 5], [...sul, 3], [...sudoeste, 6]],
      tampos: [],
      vincos: [
        dobra(canto, em(-0.44, -0.82), 9),
        dobra(canto, em(0.22, -0.72), 11.5),
        dobra(canto, em(0.86, 0.02), 10),
        dobra(em(-0.3, 0.86), em(0.66, 0.46), 7),
        dobra(em(0.1, 0.28), em(0.5, -0.34), 6.5),
      ],
      peso: 0.14,
      pregas: 1.6,
      gasto: { manchas: [[-26, 14, 13, 9], [30, 26, 10, 7]], furos: [[-38, -10, 1.9], [8, 28, 1.6]] },
      sem: 1600,
      beira: 3,
    })
    // O canto virado, com o avesso para cima: é ele que diz pano. Com seis pontas esticadas, ele lia como couro de bicho.
    const [[nx, ny], [lx, ly]] = [dobraNorte, dobraLeste]
    const [px, py] = [nx * 0.52 + lx * 0.48 - 20, ny * 0.52 + ly * 0.48 + 17]
    const aba: readonly Ponto[] = [dobraNorte, [(nx + px) / 2 + 0.6, (ny + py) / 2 - 1.4], [px, py - 0.6], [px + 1.4, py + 0.4], [(lx + px) / 2 + 1, (ly + py) / 2 + 0.8], dobraLeste, [(nx + lx) / 2 + 1, (ny + ly) / 2 - 1]]
    abaVirada(c, alvo, contornoMacio(aba), [dobraNorte, dobraLeste], 26, 1640)
    for (const p of [noroeste, sudeste, sudoeste]) ilhos(c, alvo, p)
    ilhos(c, alvo, [px + 3.4, py - 2.4], 0)
  })
}

export const versoesDaLonaSobreCaixas: VersoesDesenhadas = { retangulo, meiaLua, soPano }
