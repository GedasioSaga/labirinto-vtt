/**
 * BALCÃO COM CAIXA visto de cima (lote M2 da Cidade viva, 28/12/2026): a bancada da loja com a caixa registradora, a maquininha
 * de cartão e o mostruário de doces. As teclas ficam ao norte, do lado de quem atende; o visor, ao sul, para quem paga.
 *
 * Como lê de longe: o tampo comprido com a máquina escura de teclas claras e o visor verde. Estica no comprimento: a registradora
 * fica do tamanho dela e sobra tampo. Material: `tampo`. A gaveta aberta, o caixa de mercado, com a esteira, e o de tampo livre
 * moram em `versoes/balcaoComCaixaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { VERDE_LED } from './apoioDosAparelhos'
import { ACO, BRANCO_GELO, comObra, embalagem, entre, naRepeticao, PRETO_DE_PLASTICO, tinta, type Obra } from './apoioDaLoja'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, type Ponto } from './formas'

export const PEGADA_DO_BALCAO: Ponto = [G, 0.3 * G]
/** A altura do tampo. */
export const ALTO_DO_BALCAO = 36
const CORPO: Rgb = [0xcc, 0xc8, 0xbc]
const FAIXA: Rgb = [0x86, 0x9c, 0x9e]
const TECLA: Rgb = [0xd6, 0xd2, 0xc4]
const NOTA: Rgb = [0x9c, 0xac, 0x86]
const MOEDA: Rgb = [0xc6, 0xa8, 0x66]

/** A bancada: o corpo claro com a faixa da frente, o rodapé e o tampo por cima. */
export function porBancadaDaLoja(o: Obra, c: ContextoDoMovel, a: number, b: number): void {
  const pe = caixa(-a + 1, -b + 1, a - 1, b - 1.4, 1)
  o.sombra(pe, ALTO_DO_BALCAO)
  o.bloco(pe, 0, ALTO_DO_BALCAO - 3, CORPO, 1, {
    pincel: (x, _y, s, z) => {
      if (z < 4) tinta(s, GRAFITE)
      else if (entre(z, 20, 26)) tinta(s, FAIXA)
      else if (naRepeticao(x, 28) < 1) s[3] -= 0.12
    },
  })
  o.bloco(caixa(-a, -b, a, b, 1.6), ALTO_DO_BALCAO - 3, ALTO_DO_BALCAO, c.m.tampo, 2, { bisel: 1.3 })
}

/** O teclado: teclas claras em fileiras, com as três de cor no canto. */
const teclas = (x0: number, x1: number, y0: number, y1: number) => (x: number, y: number, s: Float32Array): void => {
  if (!entre(x, x0, x1) || !entre(y, y0, y1)) return
  const [i, j] = [Math.floor((x - x0) / 4), Math.floor((y - y0) / 3.6)]
  if (naRepeticao(x - x0, 4) > 3.1 || naRepeticao(y - y0, 3.6) > 2.7) return
  tinta(s, i >= 5 ? ([[0xb2, 0x62, 0x54], [0xce, 0xa8, 0x5c], [0x84, 0xa0, 0x7c]] as const)[j] ?? TECLA : TECLA)
}

/** A registradora com o meio em `o`, apoiada na altura `z`. Com a gaveta aberta, ela corre para o lado de quem atende. */
export function porRegistradora(o: Obra, z: number, gavetaAberta = false): void {
  if (gavetaAberta) {
    o.bloco(caixa(-12.6, -19, 12.6, -4, 1), z, z + 3.6, ACO, 10, { camada: 2 })
    o.chapa(caixa(-11.4, -17.8, 11.4, -6, 0.6), z + 3.6, [0x6a, 0x6a, 0x66], 11, {
      camada: 3,
      pincel: (x, y, s) => {
        const vao = naRepeticao(x + 11.4, 5.7)
        if (vao < 0.8 || entre(y, -10.4, -9.7)) tinta(s, ACO)
        else if (y < -10.4) tinta(s, x > 5 ? [0xb0, 0x9e, 0x8e] : NOTA)
        else if (Math.hypot(vao - 3.2, y + 7.8) < 1.5) tinta(s, MOEDA)
      },
    })
  }
  o.bloco(caixa(-14, -9.6, 14, 9.6, 1.8), z, z + 6, PRETO_DE_PLASTICO, 12, { camada: 2, pincel: teclas(-12.4, 11.6, -8.6, 2.2) })
  // O corpo de trás, com o visor deitado para quem paga e a tira do recibo saindo.
  o.bloco(caixa(-14, 2.6, 14, 9.6, 1.4), z + 6, z + 13, [0x5e, 0x60, 0x62], 13, {
    camada: 3,
    pincel: (x, y, s, alto, topo) => {
      if (!entre(x, -10.6, 3.4) || (topo ? !entre(y, 4.4, 8) : !entre(alto, z + 7.5, z + 11.5))) return
      tinta(s, entre(naRepeticao(x + 10.6, 3.5), 0.8, 2.6) ? VERDE_LED : [0x46, 0x5a, 0x4c])
      s[4] = 0.55
    },
  })
  o.chapa(caixa(6.4, -4, 11.4, 6.4, 0.5), z + 13.6, BRANCO_GELO, 14, { camada: 4, pincel: (x, y, s) => { if (naRepeticao(y, 2) < 0.7 && x < 10) tinta(s, [0x9a, 0x9a, 0x98]) } })
}

/** A maquininha de cartão, com a telinha e as teclas. */
export function porMaquininha(o: Obra, z: number): void {
  o.bloco(caixa(-3.6, -6, 3.6, 6, 1.4), z, z + 3, GRAFITE, 20, {
    camada: 2,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      if (entre(y, -4.6, -1.4) && Math.abs(x) < 2.6) tinta(s, [0xa8, 0xc0, 0xb8])
      else if (y > 0 && y < 5 && naRepeticao(x + 2.7, 1.8) < 1.2 && naRepeticao(y, 1.7) < 1.1) tinta(s, y > 3.4 ? [0x8c, 0xb0, 0x7c] : TECLA)
    },
  })
}

/** O mostruário de doces: a caixa de acrílico em dois degraus, com os pacotinhos em fila. */
export function porDoces(o: Obra, z: number, semente: number): void {
  for (const [i, [y0, y1, alto]] of ([[-8, 0, 12], [0, 8, 6]] as const).entries()) {
    o.bloco(caixa(-10, y0, 10, y1, 0.8), z, z + alto, [0xb6, 0xb2, 0xa8], 21 + i, {
      camada: 2 + i,
      pincel: (x, y, s, _z, topo) => {
        const n = Math.floor((x + 10) / 5)
        if (!topo || (naRepeticao(x + 10, 5) > 0.8 && entre(y, y0 + 1, y1 - 1))) tinta(s, embalagem(semente + n + i * 7))
        if (topo && naRepeticao(x + 10, 5) > 1.8 && naRepeticao(x + 10, 5) < 4 && Math.abs(y - (y0 + y1) / 2) < 0.8) s[3] += 0.22
      },
    })
  }
}

/** O balcão com a registradora, a maquininha e os doces, com a gaveta fechada ou aberta. */
export const comRegistradora = (gavetaAberta: boolean): MontarMovel => (c, cena) => comObra(c, cena, PEGADA_DO_BALCAO, (o, a, b) => {
  porBancadaDaLoja(o, c, a, b)
  porRegistradora(o.em(-a + 40, gavetaAberta ? 4.6 : 1.4), ALTO_DO_BALCAO, gavetaAberta)
  porMaquininha(o.em(-a + 66, 5, 0.12), ALTO_DO_BALCAO)
  porDoces(o.em(a - 17, 3.6), ALTO_DO_BALCAO, 5)
  // O sininho e a caneta, no canto livre.
  o.bloco(elipse(-a + 11, 6, 3.4, 3.4), ALTO_DO_BALCAO, ALTO_DO_BALCAO + 3, MOEDA, 30, { camada: 2, bisel: 1.6 })
  o.chapa(capsula(-a + 8, -8, -a + 17, -6, 0.8), ALTO_DO_BALCAO + 0.6, [0x6c, 0x84, 0xa0], 31)
})

export const montarBalcaoComCaixa = comRegistradora(false)
