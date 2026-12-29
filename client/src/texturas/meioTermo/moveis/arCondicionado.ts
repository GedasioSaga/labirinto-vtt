/**
 * AR-CONDICIONADO visto de cima (lote M4 da Cidade viva, 28/12/2026): o aparelho comprido de parede, com as costas ao norte e a
 * frente deitada para se ver a boca de ar com as aletas e a luzinha. Pende na parede, como a câmera e o letreiro.
 *
 * Como lê de longe: uma barra branca com um risco escuro embaixo. Sem marca. Material: nenhum. O de janela e a condensadora moram
 * em `versoes/arCondicionadoVersoes.ts`.
 */
import { porTela, VERDE_LED, type Conteudo } from './apoioDosAparelhos'
import { naPegada } from './apoioDaCasaEDoHospital'
import { BRANCO_GELO, entre, naRepeticao, tinta } from './apoioDaLoja'
import { caixa } from './formas'

/** De onde a onde ele fica na parede. */
export const NA_PAREDE = [30, 46] as const

const painel: Conteudo = (u, v, s) => {
  tinta(s, BRANCO_GELO)
  if (entre(v, 0.08, 0.36) && entre(u, 0.05, 0.95)) {
    tinta(s, [0x5e, 0x66, 0x6c])
    if (entre(v, 0.18, 0.24)) tinta(s, [0xb4, 0xba, 0xbc])
    else if (naRepeticao(u, 0.09) < 0.014) s[3] += 0.2
  } else if (entre(v, 0.42, 0.46)) s[3] -= 0.16
  else if (entre(v, 0.56, 0.68) && entre(u, 0.86, 0.9)) { tinta(s, VERDE_LED); s[4] = 0.6 }
}

export const montarArCondicionado = naPegada(0.9, 0.4, (o, a, b) => {
  const [z0, z1] = NA_PAREDE
  o.sombra(caixa(-a + 1, -b + 1, a - 1, b - 1, 2), z0, 0.24, true)
  o.bloco(caixa(-a + 0.8, -b + 0.4, a - 0.8, b - 10, 2.4), z0, z1, BRANCO_GELO, 1, { bisel: 1.8, contorno: 0.36, pincel: (x, y, s, _z, topo) => { if (topo && y > -b + 2.6 && Math.abs(x) < a - 4 && naRepeticao(y, 2.2) < 0.8) s[3] -= 0.16 } })
  const { f, k } = o.pilha()
  porTela(f, { x0: -a + 0.8, x1: a - 0.8, y: b - 0.8, z0, z1, recuo: 10, espessura: 2.4, moldura: 0.6, corpo: BRANCO_GELO, mostra: painel, semente: 10 }, k)
})
