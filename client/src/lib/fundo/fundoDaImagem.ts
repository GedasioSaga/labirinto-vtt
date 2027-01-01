/**
 * A IMAGEM DE FUNDO NA IMAGEM DOS JOGADORES (23/12/2026): o mapa pronto que o mestre importou traz a sala secreta, a porta
 * secreta e o que há na zona oculta pintados nele. "Exportar imagem" sem os objetos do mestre tapa esses quartos de casa com os
 * mesmos remendos que a jogadora vê na mesa (`remendar.ts`), e o que está debaixo de telhado fechado sai vazio, como lá.
 *
 * Vale com o "Mostrar a imagem aos jogadores" desligado também: exportar é o mestre entregando a imagem por fora da mesa.
 */
import type { MapData } from '../../types/map'
import { SEM_CASAS } from '../exploration'
import { tetosDosJogadores } from '../mapImageExport'
import { salasFechadasPara } from '../nevoa/escondidoDela'
import { activeConcealZones } from '../nevoa/salaSecreta'
import { aparenciaDe, esquecerCopia, guardarCopia } from './aparencia'
import { comodosDosQuartos } from './comodos'
import { DE_VERDADE, quartosComParede, quartosDaJogadora } from './conhecido'
import { abrirImagem, copiaPequenaDe, imagemComRemendos, type QuartoTapado } from './cortadorDoFundo'
import type { Emenda } from './emendas'
import { paredesTapadas } from './paredesTapadas'
import type { Passo } from './passoDoRemendo'
import { type GradeDeQuartos, gradeDeQuartos } from './quartosDeCasa'
import { remendar, tapadosDe } from './remendar'

/** A cópia desta imagem fica fora da da mesa: quem a abre e a esquece é a exportação. */
const CHAVE_DA_IMAGEM = 'imagem-exportada'

/** O que ninguém pode ver, na cena inteira: sem névoa, a "visão" é o mapa todo. */
function quartosDaCena(map: MapData, grade: GradeDeQuartos, portas: Uint8Array) {
  const [largura, altura] = [map.width * map.grid, map.height * map.grid]
  return quartosDaJogadora(grade, {
    explorado: { cell: map.grid, cols: 0, rows: 0, blocos: SEM_CASAS, rings: [], ringVertices: 0 },
    visao: [
      [
        { x: 0, y: 0 },
        { x: largura, y: 0 },
        { x: largura, y: altura },
        { x: 0, y: altura },
      ],
    ],
    tetos: tetosDosJogadores(map).map((r) => r.points),
    secretas: salasFechadasPara(map, undefined).secretRooms.map((r) => r.points),
    zonas: activeConcealZones(map),
    portas,
  })
}

/**
 * A imagem de `src` com os segredos de `map` (a cena do mestre, só o térreo) tapados. `null` = não há o que tapar, e a do palco
 * serve. Falha se a imagem não abrir: quem chama esconde o fundo, porque mostrá-lo contaria o segredo.
 */
export async function fundoSemOSegredo(map: MapData, src: string): Promise<HTMLCanvasElement | null> {
  const grade = gradeDeQuartos(map)
  const tapadas = paredesTapadas(map)
  const vista = quartosDaCena(map, grade, tapadas.daPorta)
  if (vista.quartos.every((quarto) => quarto === DE_VERDADE)) return null
  const imagem = await abrirImagem(src)
  try {
    const copia = copiaPequenaDe(imagem)
    if (copia === null) throw new Error('o navegador não deu a tela para ler a imagem de fundo')
    guardarCopia(CHAVE_DA_IMAGEM, copia)
    const passos = new Map<number, Passo>()
    const tapados = tapadosDe(vista.quartos)
    const emendas: ReadonlyMap<number, readonly Emenda[]> =
      remendar({
        grade,
        aparencia: aparenciaDe(CHAVE_DA_IMAGEM, grade),
        vista,
        emVolta: { tapados, emprestam: vista.emprestam, paredes: quartosComParede(grade, map.walls), comodos: comodosDosQuartos(grade, map.walls) },
        tapadas,
        passos,
        deParede: new Set(),
        jaForam: new Map(),
      }) ?? new Map()
    const porTapar: QuartoTapado[] = []
    vista.quartos.forEach((quarto, q) => {
      if (quarto === DE_VERDADE) return
      const passo = passos.get(q)
      porTapar.push({
        quarto: q,
        de: passo === undefined ? null : { x: ((q % grade.colunas) + passo.dx) * grade.lado, y: (Math.floor(q / grade.colunas) + passo.dy) * grade.lado, emendas: emendas.get(q) ?? [] },
      })
    })
    const tela = imagemComRemendos(imagem, grade, porTapar)
    if (tela === null) throw new Error('o navegador não deu a tela para tapar a imagem de fundo')
    return tela
  } finally {
    imagem.close()
    esquecerCopia(CHAVE_DA_IMAGEM)
  }
}
