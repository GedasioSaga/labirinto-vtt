import { describe, expect, it } from 'vitest'
import type { TipoMobilia } from '../../../../types/map'
import { criarMovel } from '../../../../lib/mobilia'
import { ehMovelDeImagem } from '../../../../lib/mobilia/moveisDeImagem'
import { TIPOS_MOBILIA } from '../../../../lib/mobilia/tipos'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel } from '../index'
import { digitalDosPixels } from '../medidas.testkit'

/**
 * CARACTERIZAÇÃO do motor (Fase 3 da arrumação, 11/12/2026): a digital dos pixels de todo tipo do catálogo, de cima
 * e na 3/4, gravada antes de partir `motor.ts`. As texturas de cada classe, a luz, as sombras, o levantamento do
 * preto e o recorte da imagem passam por aqui; mover um pedaço do motor sem mudar nada deixa a digital igual.
 */

const FNV_BASE = 0x811c9dc5
const FNV_PRIMO = 0x01000193

function digitalDoTexto(texto: string): number {
  let h = FNV_BASE
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), FNV_PRIMO)
  return h >>> 0
}

function linhaDoTipo(tipo: TipoMobilia, vista: 'tres-quartos' | undefined): string {
  const chave = chaveDoMovel(criarMovel(tipo, { x: 0, y: 0 }, GRADE_DE_REFERENCIA, `m-${tipo}`), 1, 1, vista)
  if (chave === null) return `${tipo}:-`
  const { limites, pixels } = pintarMovel(chave.desenho, escalaDoNivel(1))
  return `${tipo}:${limites.W}x${limites.H}@${limites.x0},${limites.y0}=${digitalDosPixels(pixels)}`
}

describe('caracterização do motor dos móveis', () => {
  it('os pixels de todo tipo do catálogo, de cima e na 3/4, ficam iguais', () => {
    // O móvel de imagem (20/12/2026) não passa pelo motor: o desenho é o PNG do estúdio (`moveisDeImagem.test.ts`).
    const doCodigo = TIPOS_MOBILIA.filter((t) => !ehMovelDeImagem(t))
    const deCima = doCodigo.map((t) => linhaDoTipo(t, undefined))
    const tresQuartos = doCodigo.map((t) => linhaDoTipo(t, 'tres-quartos'))
    // 23/12/2026: 526 -> 575 tipos, com os 48 da arte nova (item 16) e a mesa de alquimia (079b55619). A digital só dos 526
    // de antes, medida à parte, continua 58315499 de cima e 335884541 na 3/4: nenhum móvel antigo mudou.
    // 27/12/2026 (a chave `GRADES_QUE_ABREM` ligada): só `jaulaDeChao`, porque a jaula nova nasce vazia, para caber uma ficha. Com ela na
    // versão de partida (o preso desenhado, a das jaulas já postas), as digitais seguem 3274289694 e 177462952.
    // 28/12/2026: 575 -> 585, com os 10 da cena do crime. Medida à parte, a digital dos 575 de antes continua 2509973878 de
    // cima e 2942116061 na 3/4.
    // 28/12/2026: 585 -> 597, com os 12 da delegacia. Medida à parte, a digital dos 585 de antes continua 3395457396 de cima e
    // 2672578269 na 3/4.
    // 28/12/2026: 597 -> 616, com os 9 do transporte e os 10 aparelhos. A pistola, o celular e o extintor cresceram de
    // fábrica (o desenho é o mesmo); sem os três, a digital dos outros 594 de antes continua 1257726292 de cima e 185447677 na 3/4.
    // 28/12/2026: 616 -> 636, com os 10 da loja e os 10 da rua. Medida à parte, a digital dos 616 de antes continua 2988822797 de
    // cima e 1410605229 na 3/4 (a bicicleta do bicicletário saiu do desenho da bicicleta sem mudar um pixel dela).
    // 28/12/2026: 636 -> 654, com os 9 da casa e os 9 do hospital. Medida à parte, a digital dos 636 de antes continua 2072808679 de
    // cima e 1097182310 na 3/4 (o Armário de cozinha na versão de partida é o mesmo desenho).
    // 29/12/2026: 654 -> 670, com os 8 do laboratório e os 8 da obra. Só o monitor cardíaco mudou, e de propósito: a linha do batimento
    // passou para a luz. Medida à parte, com ele de volta ao desenho de antes, a digital dos 654 continua 1466415436 de cima e 596970125
    // na 3/4.
    // 29/12/2026: só as pegadas no chão, que ganharam a beira de barro seco para aparecer no calçamento e no asfalto. Comparados um a
    // um, os outros 669 tipos têm a mesma digital de antes, de cima e na 3/4.
    // 29/12/2026: só a ambulância e o caminhão, e só na 3/4 (a carroceria virada para cima). Comparados um a um, os outros 668 não mudaram.
    // 29/12/2026: só a cela com grade, a cela moderna e a gaiola mudaram, de propósito (de cima as barras eram fracas). Comparado móvel
    // a móvel com o desenho de antes, os outros 667 estão iguais, de cima e na 3/4.
    // 29/12/2026, com os dois acertos de cima juntos: comparados um a um com o desenho que já tinha as pegadas, a ambulância e o caminhão,
    // só a cela com grade, a cela moderna e a gaiola são outras; os outros 667 estão iguais, de cima e na 3/4.
    // 29/12/2026: 670 -> 694, com os 24 da sala de rádio. Medida à parte, a digital dos 670 de antes continua 409003273 de cima e
    // 4043888396 na 3/4 (a cadeira giratória e o gaveteiro de arquivo, que ganharam versões, são os mesmos na de partida).
    // 29/12/2026, depois: o radar de parede e a bancada de rádio mudaram de propósito (a plaqueta e o visor cresceram, para o nome se ler
    // com o zoom em 100%). Comparados linha a linha com o desenho de antes, os outros 692 estão iguais, de cima e na 3/4.
    // 29/12/2026: 694 -> 722, com os 14 da mina e os 14 da caverna. Medida à parte, a digital dos 694 de antes continua 4249709026 de cima e
    // 1607397457 na 3/4 (a pilha de minério, o carrinho, a escora e a bigorna, que ganharam versões, são os mesmos na de partida).
    // 29/12/2026: 722 -> 744, com as 20 máquinas a vapor, o cano grosso e a engrenagem de parede. Medida à parte, a digital dos 722 de antes
    // continua 306430379 de cima e 2707442296 na 3/4 (a engrenagem, o cano, a caldeira, a bomba, o fole, o painel de válvulas, o respiro e a
    // chaminé, que ganharam versões, são os mesmos na de partida).
    // 30/12/2026: 744 -> 756, com os seis que voam, a torre de atracar e as cinco peças avulsas. Medida à parte, a digital dos 744 de antes
    // continua 4152923976 de cima e 1006061806 na 3/4: nenhum móvel de antes mudou.
    // 30/12/2026: 756 -> 766, com as 10 das bases no céu. Medida à parte, a digital dos 756 de antes continua 3601483641 de cima e 2406986422
    // na 3/4: nenhum móvel de antes mudou.
    // 30/12/2026: 766 -> 782, com os 16 da base de transmissão por fora. Medida à parte, a digital dos 766 de antes continua 3266107848 de cima
    // e 696660637 na 3/4 (a antena giratória, a torre de hastes e os sacos de areia, que ganharam versões, são os mesmos na de partida).
    // 30/12/2026: 782 -> 793, com as 11 dos pontos turísticos. Medida à parte, a digital dos 782 de antes continua 1582508901 de cima e 2686563272
    // na 3/4: nenhum móvel de antes mudou.
    // 30/12/2026: 793 -> 803, com as 10 do vulcão. Medida à parte, a digital dos 793 de antes continua 3847090513 de cima e 1046035455
    // na 3/4: nenhum móvel de antes mudou.
    // 31/12/2026: 803 -> 819, com as 16 do dieselpunk. Medida à parte, a digital dos 803 de antes continua 602269807 de cima e 3389945897
    // na 3/4: as que ganharam versão ou cor são as mesmas na de partida.
    // 31/12/2026: 819 -> 845, com as 26 da muralha com andar e das bases da Marinha. Medida à parte, a digital dos 819 de antes continua
    // 696373113 de cima e 1096404100 na 3/4: nenhum móvel de antes mudou.
    // 31/12/2026: 845 -> 862, com as 17 da 2ª parte dos pontos turísticos. Medida à parte, a digital dos 845 de antes continua 503785644 de cima e
    // 947554219 na 3/4: nenhum móvel de antes mudou.
    // 31/12/2026: 862 -> 875, com as 13 do frostpunk. Medida à parte, a digital dos 862 de antes continua 1141869069 de cima e 3212472169
    // na 3/4: as que ganharam versão gelada são as mesmas na de partida.
    // No mesmo dia: 875 -> 884, com as 9 das megaestruturas. Medida à parte, a digital dos 875 de antes continua 2900704294 de cima e 246324921
    // na 3/4: nenhum móvel de antes mudou.
    expect({
      tipos: deCima.length,
      deCima: digitalDoTexto(deCima.join(';')),
      tresQuartos: digitalDoTexto(tresQuartos.join(';')),
    }).toMatchInlineSnapshot(`
      {
        "deCima": 2470487877,
        "tipos": 884,
        "tresQuartos": 2814144651,
      }
    `)
  }, 600_000)
})
