/**
 * A LUZ DA CAVERNA. Quem acende: lampião de rua, janela, cristal, cogumelo, fornalha, lava e o dia que entra pelo teto.
 * Só a lista das fontes; quem as soma na folha da luz é `folhaDaLuz.js`.
 */
import { dentroDoContorno, medirLinha, mistura, sorte } from '../contas.js'
import { ehEscavada, estaAberta, meioDaFrente } from '../cidade.js'
import { linhaDaRua, partesDaRua } from '../ruas.js'

/** Por quanto cada cor se multiplica no escuro: mais claro e mais quente que a noite de fora, para a cidade se ler. */
export const TINTA_DA_CAVERNA = [92, 90, 112]
const LAMPIAO = [255, 190, 112]
const JANELA = [255, 172, 88]
const DIA = [196, 222, 240]
export const BRASA = [255, 128, 58]
const DOS_CRISTAIS = [[96, 178, 220], [158, 132, 226], [104, 214, 176]]
const DOS_COGUMELOS = [[110, 206, 190], [226, 144, 104], [150, 130, 226]]
const CADA_LAMPIAO = 9

/** As fontes de uma caverna: `{ tipo, x, y, r, cor, forca }`. O `tipo` 'lampiao' também se vê: é o poste na beira da rua. */
export function luzesDaCaverna(estado, relevo, enfeites) {
  const luzes = []
  const curto = (v) => Math.round(v * 100) / 100
  const por = (tipo, x, y, r, cor, forca) => luzes.push({ tipo, x: curto(x), y: curto(y), r: curto(r), cor, forca: curto(forca) })
  for (const rua of estado.ruas) {
    const cada = rua.beco ? CADA_LAMPIAO * 1.7 : CADA_LAMPIAO
    const { chao, pontes, lances } = partesDaRua(estado, rua)
    for (const linha of chao) {
      const medida = medirLinha(linha)
      let lado = sorte(241, Math.round(linha[0][0] * 4)) < 0.5 ? 1 : -1
      for (let s = cada * mistura(0.3, 0.7, sorte(242, Math.round(linha[0][0] * 4))); s < medida.total - 1; s += cada) {
        const { x, y, giro } = pontoEGiro(medida, s)
        const longe = rua.largura / 2 + 0.25
        const [px, py] = [x - Math.sin(giro) * longe * lado, y + Math.cos(giro) * longe * lado]
        // A praça já tem o dia: poste nenhum no meio da feira.
        if (estado.pracas.some((v) => dentroDoContorno(v.p, px, py))) continue
        por(rua.beco ? 'lanterna' : 'lampiao', px, py, rua.beco ? 4.4 : 6.8, LAMPIAO, rua.beco ? 0.62 : 0.95)
        lado = -lado
      }
    }
    for (const { linha } of [...pontes, ...lances]) for (const [x, y] of [linha[0], linha[linha.length - 1]]) por('lampiao', x + rua.largura / 2 + 0.2, y, 6.4, LAMPIAO, 0.9)
  }
  for (const f of relevo.fachadas) por('janela', f.x + f.nx * 0.5, f.y + f.ny * 0.5, 4.8, JANELA, 1)
  for (const casa of estado.casas) {
    if (ehEscavada(casa) || estaAberta(casa) || sorte(243, Math.round(casa[1] * 4), Math.round(casa[2] * 4)) < 0.38) continue
    const [x, y] = meioDaFrente(estado, casa)
    por('janela', x, y, 3.6, JANELA, 0.85)
  }
  for (const m of estado.marcos || []) {
    if (m.tipo === 'fornalha') por('fornalha', m.x + Math.cos(m.giro || 0) * 1.6, m.y + Math.sin(m.giro || 0) * 1.6, 10, BRASA, 1.15)
    else if (m.tipo === 'claraboia') por('dia', m.x, m.y, 17, DIA, 0.86)
    else if (m.tipo === 'mina') por('lampiao', m.x + Math.cos(m.giro) * 0.6, m.y + Math.sin(m.giro) * 0.6, 6, LAMPIAO, 0.8)
  }
  for (const e of enfeites) {
    if (!e.peca) continue
    const qual = Number(e.peca.slice(-1))
    if (e.peca.startsWith('cristal')) por('cristal', e.x, e.y, 5.4 * e.tam, DOS_CRISTAIS[qual], 0.8)
    else if (e.peca.startsWith('cogumelo')) por('cogumelo', e.x, e.y, 3.8 * e.tam, DOS_COGUMELOS[qual], 0.62)
  }
  // A boca do túnel deixa entrar um pouco do dia.
  for (const rua of estado.ruas) {
    if (rua.beco) continue
    const linha = linhaDaRua(rua)
    for (const [x, y] of [linha[0], linha[linha.length - 1]]) if (x < 3 || y < 3 || x > estado.largura - 3 || y > estado.altura - 3) por('dia', x, y, 15, DIA, 0.9)
  }
  return luzes
}

function pontoEGiro(medida, s) {
  const [a, b] = [medida.em(Math.max(0, s - 0.3)), medida.em(Math.min(medida.total, s + 0.3))]
  const [ax, ay, bx, by] = [a.x ?? a[0], a.y ?? a[1], b.x ?? b[0], b.y ?? b[1]]
  return { x: (ax + bx) / 2, y: (ay + by) / 2, giro: Math.atan2(by - ay, bx - ax) }
}
