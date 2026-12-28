/** As versões da PRATELEIRA DE LOJA (28/12/2026): a 1ª, de mercearia, é o desenho de `../prateleiraDeLoja.ts`. */
import { PAPEL_BRANCO } from '../apoioDaDelegacia'
import { comObra, embalagem, entre, naRepeticao, sorteado, tinta, type Obra } from '../apoioDaLoja'
import { G } from '../contexto'
import { caixa, elipse } from '../formas'
import { DEGRAUS, PEGADA_DA_PRATELEIRA, porEstante, porMercadoria, type Degrau } from '../prateleiraDeLoja'
import type { VersoesDesenhadas } from '.'

/** As revistas de um degrau, deitadas para o freguês: a tarja do título em cima e a foto embaixo, em blocos. */
function porRevistas(o: Obra, a: number, { y, z }: Degrau, semente: number): void {
  const quantas = Math.floor((2 * a - 6) / 9.4)
  const passo = (2 * a - 6) / quantas
  for (let i = 0; i < quantas; i += 1) {
    const x = -a + 3 + i * passo
    const n = semente * 13 + i
    const foto = embalagem(n + 5)
    o.bloco(caixa(x + 0.5, y - 3.6, x + passo - 0.5, y + 4, 0.3), z, z + 2.4, embalagem(n), 20 + i, {
      camada: 2,
      bisel: 0.4,
      contorno: 0.26,
      pincel: (px, py, s, _z, topo) => {
        const u = (px - x) / passo
        if (topo && entre(py, y - 2.6, y - 1.4) && entre(u, 0.16, 0.8)) tinta(s, PAPEL_BRANCO)
        else if (topo && py > y - 0.4 && entre(u, 0.2, 0.62 + sorteado(n) * 0.2)) tinta(s, foto)
      },
    })
  }
}

export const versoesDaPrateleiraDeLoja = {
  revistas: (c, cena) => comObra(c, cena, PEGADA_DA_PRATELEIRA, (o, a, b) => {
    porEstante(o, a, b)
    for (const [i, degrau] of DEGRAUS.entries()) porRevistas(o, a, degrau, 2 + i)
  }),
  // Só a lata, o pó e duas coisas que ninguém levou.
  vazia: (c, cena) => comObra(c, cena, PEGADA_DA_PRATELEIRA, (o, a, b) => {
    porEstante(o, a, b)
    for (const { y, z } of DEGRAUS) o.chapa(caixa(-a + 3, y - 3.6, a - 3, y + 3.4, 0.4), z + 0.2, [0xac, 0xaa, 0xa0], 10, { contorno: 0.1, pincel: (x, _y, s) => { if (naRepeticao(x + a, 28) < 0.9) s[3] -= 0.14 } })
    o.bloco(elipse(-17, 0.4, 2.8, 2.8), DEGRAUS[1].z, DEGRAUS[1].z + 8, embalagem(3), 12, { camada: 3 })
    o.bloco(caixa(24, 5.6, 33, 11, 0.6), DEGRAUS[2].z, DEGRAUS[2].z + 4, embalagem(8), 13, { camada: 3 })
  }),
  // Meio saqueada: buracos nos degraus e a mercadoria no chão, na frente.
  revirada: (c, cena) => comObra(c, cena, [G, 0.45 * G], (raiz, a, b) => {
    const o = raiz.em(0, -b + PEGADA_DA_PRATELEIRA[1])
    porEstante(o, a, PEGADA_DA_PRATELEIRA[1])
    for (const [i, degrau] of DEGRAUS.entries()) porMercadoria(o, a, degrau, 3 + i, 0.34)
    for (let i = 0; i < 13; i += 1) {
      const [x, y, lado] = [-a + 6 + i * 8.2 + sorteado(i) * 4, 5 + sorteado(i + 20) * 16, 2.4 + sorteado(i + 50) * 1.6]
      const caida = raiz.em(x, y, sorteado(i + 70) * 3)
      caida.sombra(caixa(-lado, -2.2, lado, 2.2, 0.6), 4, 0.14)
      caida.bloco(i % 3 === 0 ? elipse(0, 0, lado, lado) : caixa(-lado - 1, -2.4, lado + 1, 2.4, 0.7), 0, 3.4, embalagem(i * 3 + 2), 60 + i, { camada: 3, pincel: (px, _py, s, _z, topo) => { if (topo && Math.abs(px) < 1.1) tinta(s, PAPEL_BRANCO) } })
    }
  }),
} as const satisfies VersoesDesenhadas
