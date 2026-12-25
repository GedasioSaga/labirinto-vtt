import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ImagemDaMesa } from '../../../components/ImagemDaMesa'
import { idDoItemDaPeca } from '../../../lib/acervoDeItens'
import { resolverComBase, URL_DA_MIDIA_NA_SALA, type ResolverDeImagem } from '../../../lib/midia'
import { IDS_DAS_PECAS_DESENHADAS, urlDaPeca } from '../../../puzzles/arte/pecas'
import { agirNoPuzzle, progressoInicial } from '../../../puzzles/motor'
import { camadasPadrao, descricaoDaLamina, idDoItemDaLamina, marcasDas, nomeDaLamina, puzzleDasCamadas } from '../../../puzzles/camadas/camadas'
import { figuraDeFabrica, pngDaLamina } from '../../../puzzles/camadas/raster'
import { combinacaoPadrao } from '../../../puzzles/combinacao'
import { giratoriasPadrao } from '../../../puzzles/giratorias/giratorias'
import { interruptoresDoPuzzle, interruptoresPadrao } from '../../../puzzles/interruptores/interruptores'
import { comFusivelDoPainel, descricaoDoFusivelDoPainel, idDoItemDoFusivelDoPainel, nomeDoFusivelDoPainel } from '../../../puzzles/interruptores/fusivel'
import { misturaPadrao } from '../../../puzzles/mistura/mistura'
import { cooperacaoPadrao } from '../../../puzzles/cooperacao/cooperacao'
import { NOME_DO_MODELO, PADROES_DOS_MODELOS, PECAS_DESENHADAS, puzzleDoModelo } from '../../../puzzles/padroes'
import { canvasDoPainel, pngDaPlaca } from '../../../puzzles/relevo/raster'
import { poligonoDaPlaca } from '../../../puzzles/relevo/placas'
import { descricaoDaPlaca, idDoItemDaPlaca, nomeDaPlaca, placasDoPuzzle, puzzleDoRelevo, visualDoRelevo } from '../../../puzzles/relevo/relevo'
import { CATEGORIA_DA_PECA_DE_PUZZLE, CENAS_DO_RELEVO, DESENHOS_DO_BARCO, METAIS_DO_RELEVO, MODELOS_DE_MAQUINA, type ModeloDeMaquina } from '../../../puzzles/tipos'
import type { CamadasDoPuzzle, CooperacaoDoPuzzle, DeslizantesDoPuzzle, IdDaPecaDesenhada, PecaDoAcervo, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../../../puzzles/tipos'
import { comPecaQueFalta, descricaoDaPecaQueFalta, deslizantesDoPuzzle, deslizantesPadrao, idDoItemDaPecaQueFalta, nomeDaPecaQueFalta, pecasQueDeslizam, tabuleiroNoProgresso } from '../../../puzzles/deslizantes/deslizantes'
import { pngDaPecaQueFalta } from '../../../puzzles/deslizantes/raster'
import { sombraPadrao } from '../../../puzzles/sombra/sombra'
import { bolinhaPadrao, labirintoDaBolinha, solucaoDaBolinha } from '../../../puzzles/bolinha/bolinha'
import { comEspelhoQueFalta, descricaoDoEspelhoQueFalta, espelhoQueFalta, espelhosCertos, espelhosDoPuzzle, espelhosPadrao, espelhosResolvidos, idDoItemDoEspelhoQueFalta, indicesMoveis, nomeDoEspelhoQueFalta, tabuleiroDosEspelhos } from '../../../puzzles/espelhos/espelhos'
import { comFusivelQueFalta, descricaoDoFusivelQueFalta, fiosDoPuzzle, fiosNoProgresso, fiosPadrao, fiosResolvidos, idDoItemDoFusivelQueFalta, indicesQueGiram, nomeDoFusivelQueFalta, placaDosFios } from '../../../puzzles/fios/fios'
import { pngDoSvg, svgDoEspelhoQueFalta, svgDoFusivelDeRosca, svgDoFusivelQueFalta } from '../../../puzzles/pecaQueFaltaEmPng'
import type { EstatuasDoPuzzle, XadrezDoPuzzle } from '../../../puzzles/tipos'
import { DIRECOES_DA_BOLINHA } from '../../../puzzles/tipos'
import type { BolinhaDoPuzzle, CaixaDeMusicaDoPuzzle, EspelhosDoPuzzle, FiosDoPuzzle, SombraDoPuzzle } from '../../../puzzles/tipos'
import { caixaDeMusicaPadrao, caixaDeMusicaResolvida } from '../../../puzzles/caixaDeMusica/caixaDeMusica'
import { estatuasNaVista, estatuasPadrao, umEmpurraoDoFim } from '../../../puzzles/estatuas/estatuas'
import { comecoDosOlhares, comOPronto, olharesPadrao, PRONTOS_DOS_OLHARES } from '../../../puzzles/olhares/olhares'
import { balancaPadrao, comAPronta, PRONTAS_DA_BALANCA } from '../../../puzzles/balanca/balanca'
import { barcoFeito, barcoPadrao, DESCRICAO_DO_MATERIAL, materiaisDoPuzzle, materialDoItem, PRONTOS_DO_BARCO } from '../../../puzzles/barco/barco'
import { urlDoMaterial } from '../../../puzzles/barco/imagens'
import { POSICOES_PRONTAS } from '../../../puzzles/xadrez/prontas'
import { umLanceDoFim, xadrezDaPronta } from '../../../puzzles/xadrez/xadrez'
import { themeCss } from '../../../theme'
import type { CarriedItem } from '../../../types/map'
import { useJogoLocalDoPuzzle, type JogoLocalDoPuzzle } from '../jogoLocal'
import { TelaDoPuzzle } from '../TelaDoPuzzle'

/**
 * VITRINE DA TELA DO JOGADOR NO PUZZLE — só para desenvolvimento e provas, fora
 * do build (não está nas entradas do vite.config.ts). O motor e o recorte de
 * verdade rodam no navegador (`jogoLocal.ts`), no lugar do host, até a ligação
 * com a rede (onda 4). Sair mostra o puzzle "de fora"; Examinar volta com
 * tudo guardado.
 *
 *   npm run dev  ->  http://localhost:1420/src/player/puzzle/vitrine/vitrine.html
 *   ?puzzle=fonte (padrão) | porta | altar | imagem | relevo (com &cena=dragao &metal=bronze)
 *   ?puzzle=giro (o medalhão da cena) | giroSimbolos | giroVizinhas (6 anéis, cada um leva os do lado)
 *   ?puzzle=luzes (6 lampiões, os do lado) | luzesDesenho (9 em 3 x 3, igual à plaqueta) | luzesRegra (5 em fila, a regra do mestre, ferro)
 *   ?puzzle=liquidos (jarras de 3 e 5, medir 4 L) | liquidosCores (o laranja 2:1) | liquidosReceita (erva e enxofre, ferro)
 *   ?puzzle=coop (dois pontos, a Lara na Cripta) | coopTres (três pontos, ferro); &ponto=2 põe a Lara no ponto 2
 *   ?puzzle=camadas (o farol em vidro, 3 lâminas que giram) | camadasPapel (a rosa, 4, giro e ordem) | camadasFerro (o código K7X2, só a ordem)
 *   ?puzzle=engrenagens | oficina | caldeiras | disjuntores | portaDeAco | comporta | relojoeiro | portaDePedra
 *           | farol | planetario | orgao | elevador | navio | moinho | centralTelefonica | temploDoSol (os visuais de máquina)
 *   ?desfecho=texto | cena   (troca o modo do desfecho do puzzle escolhido)
 *   window.__vitrinePuzzle.estado()  o progresso, a mochila e os PV de agora
 */

const parametros = new URLSearchParams(location.search)

const estilo = document.createElement('style')
estilo.textContent = `${themeCss()}\nbody { font-family: var(--lb-font-sans); color: var(--lb-color-parchment); }`
document.head.append(estilo)

// A vitrine desenha as peças pelo SVG de `arte/pecas.ts`, sem gravar na mídia; o resto como na sala.
const daSala = resolverComBase(URL_DA_MIDIA_NA_SALA)
// As placas do relevo saem do canvas do painel como blob: (no app, elas vão para a mídia do acervo).
const resolverDaVitrine: ResolverDeImagem = (valor) => (typeof valor === 'string' && (valor.startsWith('data:image/svg+xml') || valor.startsWith('blob:')) ? valor : daSala(valor))

// ------------------------------------------------------------------ o acervo de mentira

function pecaDesenhada(id: IdDaPecaDesenhada): PecaDoAcervo {
  return { nome: PECAS_DESENHADAS[id].nome, descricao: PECAS_DESENHADAS[id].descricao, imagem: urlDaPeca(id), categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDaPeca(id) }
}

function pecaSemDesenho(itemId: string, nome: string): PecaDoAcervo {
  return { nome, categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId }
}

const PEDRAS = {
  leve: pecaSemDesenho('item_pedra_leve', 'Pedra de rio'),
  media: pecaSemDesenho('item_pedra_media', 'Pedra de muro'),
  pesada: pecaSemDesenho('item_pedra_pesada', 'Pedra de moinho'),
}
const METADES = {
  dentes: pecaSemDesenho('item_metade_dentes', 'Metade com dentes'),
  eixo: pecaSemDesenho('item_metade_eixo', 'Metade com eixo'),
}
const CORDA: PecaDoAcervo = { nome: 'Corda de cânhamo', categoria: 'Ferramenta', itemId: 'item_corda' }
const POCAO: PecaDoAcervo = { nome: 'Poção vermelha', categoria: 'Consumível', itemId: 'item_pocao', quantidade: 2 }

const ACERVO = new Map<string, PecaDoAcervo>(
  [...IDS_DAS_PECAS_DESENHADAS.map(pecaDesenhada), ...Object.values(PEDRAS), ...Object.values(METADES), CORDA, POCAO].flatMap((peca) =>
    peca.itemId === undefined ? [] : [[peca.itemId, peca] as const],
  ),
)

function pecaDoAcervo(itemId: string): PecaDoAcervo | null {
  return ACERVO.get(itemId) ?? null
}

let vagas = 0
function vaga(peca: PecaDoAcervo): CarriedItem {
  vagas += 1
  return { ...peca, id: `vaga-${vagas}` }
}

const EU: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
const BENTO: QuemMexe = { personagemId: 'p-bento', tokenId: 't-bento', nome: 'Bento' }
const CORA: QuemMexe = { personagemId: 'p-cora', tokenId: 't-cora', nome: 'Cora' }

// ------------------------------------------------------------------ os puzzles de exemplo (os do protótipo)

interface Exemplo {
  puzzle: Puzzle
  mochila: CarriedItem[]
  progresso?: ProgressoDoPuzzle
  /** A cooperação: o ponto onde a Lara está (o host conferiria pela ficha). */
  ponto?: number
}

function pecasDoModelo(ids: IdDaPecaDesenhada[]): Partial<Record<IdDaPecaDesenhada, string>> {
  return Object.fromEntries(ids.map((id) => [id, idDoItemDaPeca(id)]))
}

function fonte(): Exemplo {
  const puzzle = puzzleDoModelo('fonte', pecasDoModelo(['med-garca', 'med-sapo', 'med-junco']))
  puzzle.nomePublico = 'Fonte das Três Garças'
  puzzle.dica = { tipo: 'texto', texto: 'Três bicos secos. Cada um espera um medalhão.' }
  puzzle.desfecho = {
    modo: 'cena',
    texto: 'A água volta a correr pelos três bicos. No fundo da bacia, uma chave pequena brilha.',
    itens: [{ item: pecaDesenhada('chave-jardim'), quantidade: 1 }],
    moedas: 12,
    documentos: [],
    abrePorta: false,
  }
  // Bento já pôs o Sapo no encaixe do meio: o "posto por Bento".
  const progresso = progressoInicial(puzzle)
  progresso.encaixes.e2 = { vaga: vaga(pecaDesenhada('med-sapo')), por: BENTO }
  progresso.rev = 1
  const mochila = [vaga(pecaDesenhada('med-garca')), vaga(CORDA), vaga(pecaDesenhada('med-junco')), vaga(pecaDesenhada('chave-latao')), vaga(POCAO), vaga(pecaDesenhada('engr-ferro'))]
  return { puzzle, mochila, progresso }
}

function porta(): Exemplo {
  const puzzle = puzzleDoModelo('porta', pecasDoModelo(['bra-carvalho', 'bra-lobo', 'bra-lua', 'bra-sol']))
  puzzle.nomePublico = 'Porta dos Quatro Brasões'
  puzzle.dica = { tipo: 'texto', texto: 'Da sombra à aurora.' }
  puzzle.castigo = { tipo: 'dano', pv: 3, texto: 'Dardos saem das frestas da porta.' }
  puzzle.desfecho = { modo: 'cena', texto: 'Os quatro brasões afundam juntos. A tranca cede e a porta range para dentro.', itens: [], moedas: 0, documentos: [], abrePorta: true }
  const mochila = (['bra-sol', 'bra-lua', 'bra-lobo', 'bra-carvalho', 'chave-latao'] as const).map((id) => vaga(pecaDesenhada(id)))
  return { puzzle, mochila }
}

function altar(): Exemplo {
  const puzzle = puzzleDoModelo('altar', pecasDoModelo(['joia-ambar', 'joia-safira', 'engr-bronze']))
  puzzle.nomePublico = 'Altar da Roda'
  const [primeiro, segundo, terceiro] = puzzle.encaixes
  if (primeiro !== undefined && segundo !== undefined && terceiro !== undefined) {
    // O terceiro encaixe pede as duas metades: juntas, viram a engrenagem de bronze.
    puzzle.encaixes = [primeiro, segundo, { ...terceiro, jeito: 'metades', metades: [METADES.dentes.itemId ?? null, METADES.eixo.itemId ?? null], vira: { nome: 'Engrenagem de bronze', imagem: urlDaPeca('engr-bronze') } }]
  }
  puzzle.troca = {
    guarda: idDoItemDaPeca('joia-ambar'),
    peso: 4,
    pesos: { [PEDRAS.leve.itemId ?? '']: 1, [PEDRAS.media.itemId ?? '']: 2, [PEDRAS.pesada.itemId ?? '']: 3 },
    x: 79,
    y: 54,
  }
  puzzle.dica = { tipo: 'texto', texto: 'O fogo, o céu e a roda. A joia quente só sai por um peso igual.' }
  puzzle.castigo = { tipo: 'armadilha', pv: 2, texto: 'Uma lâmina corre rente ao pedestal.' }
  puzzle.desfecho = {
    modo: 'texto',
    texto: 'O altar range. Uma gaveta de pedra desliza para fora com um cálice e uma poção.',
    itens: [
      { item: { nome: 'Cálice de prata', categoria: 'Tesouro', itemId: 'item_calice' }, quantidade: 1 },
      { item: { ...POCAO, quantidade: undefined }, quantidade: 1 },
    ],
    moedas: 0,
    documentos: [],
    abrePorta: false,
  }
  const mochila = [vaga(pecaDesenhada('joia-safira')), vaga(METADES.dentes), vaga(METADES.eixo), vaga(PEDRAS.leve), vaga(PEDRAS.media), vaga(PEDRAS.pesada), vaga(pecaDesenhada('engr-ferro'))]
  return { puzzle, mochila }
}

function imagem(): Exemplo {
  const base = puzzleDoModelo('fonte', pecasDoModelo(['chave-jardim', 'chave-latao']))
  const puzzle: Puzzle = {
    ...base,
    nomePublico: 'Baú do escrivão',
    regra: 'lugarCerto',
    visual: { tipo: 'imagem', imagem: null },
    encaixes: [
      { id: 'e1', x: 40, y: 50, t: 9, forma: 'quadrado', jeito: 'peca', itemId: idDoItemDaPeca('chave-jardim') },
      { id: 'e2', x: 60, y: 50, t: 9, forma: 'quadrado', jeito: 'peca', itemId: idDoItemDaPeca('chave-latao') },
    ],
    desfecho: { modo: 'cena', texto: 'As duas fechaduras cedem ao mesmo tempo.', itens: [], moedas: 5, documentos: [], abrePorta: false },
  }
  const mochila = [vaga(pecaDesenhada('chave-latao')), vaga(pecaDesenhada('chave-jardim')), vaga(pecaDesenhada('joia-safira'))]
  return { puzzle, mochila }
}

/** O Cofre do Capitão do v2 (passo "Cadeia"): rodas de números, código 318, com dano ao errar. */
function cofre(): Exemplo {
  const puzzle = puzzleDoModelo('cofre')
  puzzle.nomePublico = 'Cofre do Capitão'
  puzzle.dica = { tipo: 'texto', texto: 'Conte os degraus antes de dormir.' }
  puzzle.castigo = { tipo: 'dano', pv: 3, texto: '' }
  puzzle.desfecho = { modo: 'cena', texto: 'A porta do cofre gira nas dobradiças. Dentro, um diário encadernado em couro.', itens: [], moedas: 30, documentos: [], abrePorta: false }
  return { puzzle, mochila: [vaga(CORDA), vaga(POCAO)] }
}

/**
 * O piano de duas oitavas com bemóis (29/11): `?puzzle=pianoDuas`. O Bento toca
 * pelo `window.__vitrinePuzzle.colegaToca(tecla)`, e a placa com o nome dele
 * aparece sobre a tecla.
 */
function pianoDeDuasOitavas(): Exemplo {
  const exemplo = combinacaoNoCofre('piano', 'Piano do Salão de Baile', { tipo: 'nada' })()
  const piano = combinacaoPadrao('piano')
  if (piano.forma !== 'piano') throw new Error('o padrão do piano mudou de forma')
  exemplo.puzzle.futuro = { ...piano, oitavas: 2, bemois: true }
  return exemplo
}

/** As outras três combinações do v2, sobre o mesmo Cofre (`?puzzle=simbolos`, `relogio`, `botoes`). */
function combinacaoNoCofre(forma: 'simbolos' | 'relogio' | 'botoes' | 'piano', nome: string, castigo: Puzzle['castigo']): () => Exemplo {
  return () => {
    const exemplo = cofre()
    exemplo.puzzle.futuro = combinacaoPadrao(forma)
    exemplo.puzzle.nomePublico = nome
    exemplo.puzzle.castigo = castigo
    return exemplo
  }
}

/**
 * O painel em relevo (28/11): `?puzzle=relevo&cena=dragao&metal=bronze`. As placas são recortadas do mesmo
 * painel que o jogador vê, como no editor. Bento já pôs uma; na mochila, as outras três e duas coisas que não são placa.
 */
async function relevo(): Promise<Exemplo> {
  const cena = CENAS_DO_RELEVO.find((candidata) => candidata === parametros.get('cena')) ?? 'dragao'
  const metal = METAIS_DO_RELEVO.find((candidato) => candidato === parametros.get('metal')) ?? 'bronze'
  const visual = visualDoRelevo(cena, metal)
  const base = puzzleDoRelevo(visual, 4)
  const puzzle: Puzzle = { ...base, desfecho: { ...base.desfecho, abrePorta: true } }
  const painel = await canvasDoPainel(cena, metal)
  const placas = await Promise.all(
    placasDoPuzzle(puzzle).map(async (placa): Promise<PecaDoAcervo> => {
      const bytes = await pngDaPlaca(painel, poligonoDaPlaca(cena, placa))
      const imagem = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
      return { nome: nomeDaPlaca(visual, placa), descricao: descricaoDaPlaca(visual), imagem, categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDaPlaca(visual, placa) ?? undefined }
    }),
  )
  const [primeira, segunda, terceira, quarta] = placas
  const [vao] = puzzle.encaixes
  if (primeira === undefined || segunda === undefined || terceira === undefined || quarta === undefined || vao === undefined) throw new Error('o painel da vitrine nasceu sem as 4 placas')
  const progresso = progressoInicial(puzzle)
  progresso.encaixes[vao.id] = { vaga: vaga(primeira), por: BENTO }
  progresso.rev = 1
  return { puzzle, mochila: [vaga(terceira), vaga(CORDA), vaga(quarta), vaga(segunda), vaga(POCAO)], progresso }
}

/** As peças giratórias (28/11): o medalhão do dragão, o de símbolos em pedra e o difícil de 6 anéis. Semente fixa. */
function medalhao(nomePublico: string, mudar: Partial<ReturnType<typeof giratoriasPadrao>>): () => Exemplo {
  return () => {
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = { ...giratoriasPadrao(424242), ...mudar }
    puzzle.dica = { tipo: 'texto', texto: 'O que foi partido volta a ser inteiro quando tudo olha para cima.' }
    puzzle.desfecho = { modo: 'cena', texto: 'O último anel encaixa com um estalo surdo. O medalhão afunda na parede e a passagem se abre.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    return { puzzle, mochila: [vaga(CORDA)] }
  }
}

/** Os interruptores com estado (28/11): o painel de latão dos lados, o 3 x 3 da plaqueta e a fila de ferro com regra própria. Semente fixa. */
/** O castigo de "Se errar" (29/11): a armadilha de 2 PV, para o castigo a cada N aparecer na tela. */
function comCastigo(fazer: () => Exemplo): () => Exemplo {
  return () => {
    const exemplo = fazer()
    exemplo.puzzle.castigo = { tipo: 'armadilha', pv: 2, texto: '' }
    return exemplo
  }
}

function painel(nomePublico: string, mudar: Partial<ReturnType<typeof interruptoresPadrao>>): () => Exemplo {
  return () => {
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = { ...interruptoresPadrao(777), ...mudar }
    puzzle.dica = { tipo: 'texto', texto: 'O gás corre pelos canos de um lampião ao outro: quem abre um, mexe nos vizinhos.' }
    puzzle.desfecho = { modo: 'cena', texto: 'O último lampião pega e a chapa inteira estala. A parede range e a passagem se abre.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    return { puzzle, mochila: [vaga(CORDA)] }
  }
}

/** A mistura de líquidos (28/11): as jarras de 3 e 5 com torneira, as tintas do laranja e a receita com dois itens na mochila. */
function bancada(nomePublico: string, mudar: Partial<ReturnType<typeof misturaPadrao>>, mochila: CarriedItem[] = [vaga(CORDA)]): () => Exemplo {
  return () => {
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = { ...misturaPadrao(), ...mudar }
    puzzle.dica = { tipo: 'texto', texto: 'Só a medida exata abre o funil.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A mistura desce pelo funil e o visor acende. Algo destrava atrás da parede.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    return { puzzle, mochila }
  }
}

/**
 * Sobrepor camadas (28/11): `?puzzle=camadas` (o farol em vidro pintado, 3
 * lâminas que giram), `camadasPapel` (a rosa em papel vegetal, 4 lâminas, giro
 * e ordem) e `camadasFerro` (o código K7X2 na grade de ferro, só a ordem). As
 * lâminas saem com o PNG de verdade (`raster.ts`); o Bento já pôs uma na mesa
 * (pelo motor, como o host faria). Na mochila, as outras e uma corda.
 */
async function camadas(nomePublico: string, mudar: Partial<CamadasDoPuzzle>, quantas: number): Promise<Exemplo> {
  const mesa: CamadasDoPuzzle = { ...camadasPadrao(1847), ...mudar }
  const base = puzzleDasCamadas(puzzleDoModelo('fonte'), mesa, quantas)
  const puzzle: Puzzle = { ...base, nomePublico, desfecho: { ...base.desfecho, abrePorta: true } }
  const figura = await figuraDeFabrica(mesa)
  const laminas = await Promise.all(
    marcasDas(mesa, quantas).map(async (marca): Promise<PecaDoAcervo> => {
      const bytes = await pngDaLamina(mesa, quantas, marca, figura)
      const imagem = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
      const peca: PecaDoAcervo = { nome: nomeDaLamina(mesa, marca), descricao: descricaoDaLamina(mesa), imagem, categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDaLamina(mesa, quantas, marca) }
      ACERVO.set(idDoItemDaLamina(mesa, quantas, marca), peca)
      return peca
    }),
  )
  const [doBento, ...minhas] = laminas
  if (doBento === undefined) throw new Error('a mesa da vitrine nasceu sem lâminas')
  const daMesa = vaga(doBento)
  let n = 0
  const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => `vitrine-${++n}` }
  const posta = agirNoPuzzle(puzzle, progressoInicial(puzzle), [daMesa], { tipo: 'empilhar', vagaId: daMesa.id }, pelo)
  // A ordem embaralhada (a semente fixa), para a mochila não entregar a ordem certa.
  const [a, b, c, d] = minhas
  const mochila = [c, a, d, b].flatMap((peca) => (peca === undefined ? [] : [vaga(peca)]))
  return { puzzle, mochila: [...mochila.slice(0, 1), vaga(CORDA), ...mochila.slice(1)], progresso: posta.progresso }
}

const ERVA: PecaDoAcervo = { nome: 'Erva verde', categoria: 'Ingrediente', itemId: 'item_erva' }
const PO: PecaDoAcervo = { nome: 'Pó de enxofre', categoria: 'Ingrediente', itemId: 'item_po' }

/**
 * A cooperação em dois lugares (28/11): a Lara está num ponto; o Bento, no
 * outro, aciona pelo `window.__vitrinePuzzle.colega(ponto)`. `&ponto=2` põe a
 * Lara no ponto 2.
 */
function cooperacao(nomePublico: string, mudar: Partial<CooperacaoDoPuzzle>): () => Exemplo {
  return () => {
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = { ...cooperacaoPadrao(), ...mudar }
    puzzle.dica = { tipo: 'texto', texto: 'Uma alavanca sozinha não segura o portão: alguém precisa estar do outro lado.' }
    puzzle.desfecho = { modo: 'cena', texto: 'Os dois lampiões ardem juntos. As correntes do portão correm pelas roldanas e a grade sobe.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    const ponto = Number(parametros.get('ponto') ?? '1') - 1
    return { puzzle, mochila: [vaga(CORDA)], ponto: Number.isInteger(ponto) && ponto >= 0 ? ponto : 0 }
  }
}

/**
 * As peças deslizantes (28/11): `?puzzle=deslizantes` (o farol em madeira
 * entalhada, 3 x 3), `deslizantesBronze` (a mariposa em bronze, 4 x 4) e
 * `deslizantesChave` (levar a peça-chave à saída, 4 x 4, bronze). O Bento já
 * deslizou uma peça (pelo motor, como o host faria): ela fica acesa com o nome.
 */
function deslizantes(nomePublico: string, mudar: Partial<DeslizantesDoPuzzle>): () => Exemplo {
  return () => {
    const tabuleiro: DeslizantesDoPuzzle = { ...deslizantesPadrao(1847), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = tabuleiro
    puzzle.dica = { tipo: 'texto', texto: tabuleiro.modo === 'chave' ? 'A peça com a fechadura precisa chegar à saída: abra caminho para ela.' : 'A figura está toda ali, só fora do lugar.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A última peça desliza para o lugar. Algo estala por trás do painel e a porta destrava.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    const comeco = progressoInicial(puzzle)
    const [peca] = pecasQueDeslizam(tabuleiroNoProgresso(comeco, tabuleiro).casas, tabuleiro.lado)
    if (peca === undefined) throw new Error('o tabuleiro da vitrine nasceu sem peça que deslize')
    let n = 0
    const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => `vitrine-${++n}` }
    const movida = agirNoPuzzle(puzzle, comeco, [], { tipo: 'deslizar', peca }, pelo)
    return { puzzle, mochila: [vaga(CORDA)], progresso: movida.progresso }
  }
}

/**
 * A peça que falta fora do quadro (29/11): `?puzzle=deslizantesPecaFora`. O farol
 * em madeira, 3 x 3, com a casa vazia como encaixe; a peça que falta está na
 * mochila, com o mesmo PNG do item do acervo. `&quase=1` começa com a figura a
 * um lance de fechar (para ver a peça assentar).
 */
async function deslizantesComAPecaFora(): Promise<Exemplo> {
  const exemplo = deslizantes('Painel do Farol', { pecaFora: true })()
  const puzzle = comPecaQueFalta(exemplo.puzzle)
  puzzle.dica = { tipo: 'texto', texto: 'Falta uma peça no tabuleiro. Alguém a guardou longe daqui.' }
  const tabuleiro = deslizantesDoPuzzle(puzzle)
  if (tabuleiro === null) throw new Error('o tabuleiro da vitrine nasceu sem as peças deslizantes')
  const bytes = await pngDaPecaQueFalta(tabuleiro)
  const imagem = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
  const peca: PecaDoAcervo = { nome: nomeDaPecaQueFalta(tabuleiro), descricao: descricaoDaPecaQueFalta(tabuleiro), imagem, categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDaPecaQueFalta(tabuleiro) ?? undefined }
  const total = tabuleiro.lado * tabuleiro.lado
  // A figura pronta com a vazia e a última peça trocadas: um lance para fechar.
  const quase = Array.from({ length: total }, (_, casa) => (casa === total - 2 ? total - 1 : casa === total - 1 ? total - 2 : casa))
  const progresso = parametros.get('quase') === '1' ? { ...(exemplo.progresso ?? progressoInicial(puzzle)), deslizantes: { casas: quase, lances: 23, ultimas: [] } } : exemplo.progresso
  return { puzzle, mochila: [vaga(peca), vaga(CORDA)], progresso }
}

/**
 * A sombra projetada (28/11): `?puzzle=sombra` (o corvo em 2 recortes de
 * madeira) e `sombraLuz` (o lobo em 3 recortes de ferro, com o lampião que
 * corre). O Bento já girou um recorte (pelo motor, como o host faria).
 */
function bancadaDeSombra(nomePublico: string, mudar: Partial<SombraDoPuzzle>): () => Exemplo {
  return () => {
    const bancada: SombraDoPuzzle = { ...sombraPadrao(2611), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = bancada
    puzzle.dica = { tipo: 'texto', texto: bancada.luzMove ? 'Quando tudo parece certo e a sombra ainda não fecha, olhe para o lampião.' : 'Cada recorte é um pedaço do bilhete: em pé, no lugar certo.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A sombra fecha na moldura. A pedra range, e a porta ao lado cede um palmo.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    let n = 0
    const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => `vitrine-${++n}` }
    const comeco = progressoInicial(puzzle)
    const girado = agirNoPuzzle(puzzle, comeco, [], { tipo: 'mexerSombra', alvo: 0, giro: ((comeco.sombra?.giros[0] ?? 1) + 1) % 8 }, pelo)
    return { puzzle, mochila: [vaga(CORDA)], progresso: girado.progresso }
  }
}

/**
 * O labirinto da bolinha (28/11): `?puzzle=bolinha` (o Claustro de fábrica, em
 * madeira, sem buracos) e `bolinhaBuracos` (um 8 por 8 gerado, de latão, com
 * buracos e 90 s por tentativa). O Bento já inclinou uma vez (pelo motor).
 */
function caixaDaBolinha(nomePublico: string, mudar: Partial<BolinhaDoPuzzle>): () => Exemplo {
  return () => {
    const caixa: BolinhaDoPuzzle = { ...bolinhaPadrao(4242), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = caixa
    puzzle.dica = { tipo: 'texto', texto: caixa.buracos ? 'Antes de inclinar, siga com o olho até onde a bolinha vai parar.' : 'A bolinha só para quando encosta numa parede.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A bolinha cai no copo de latão. Um trinco estala dentro da caixa, e a porta ao lado destrava.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    let n = 0
    const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => `vitrine-${++n}` }
    const comeco = progressoInicial(puzzle)
    const primeira = solucaoDaBolinha(labirintoDaBolinha(caixa), caixa.aoCair)?.direcoes[0] ?? 'direita'
    const inclinado = agirNoPuzzle(puzzle, comeco, [], { tipo: 'inclinar', direcao: primeira }, pelo)
    return { puzzle, mochila: [vaga(CORDA)], progresso: inclinado.progresso }
  }
}

/**
 * Os espelhos e o feixe de luz (28/11): `?puzzle=espelhos` (Dois olhos, de
 * bronze: o prisma divide o feixe) e `espelhosCores` (o Vitral, de prata, com
 * cores e peças que mudam de casa). O Bento já girou um espelho (pelo motor).
 */
function paredeDosEspelhos(nomePublico: string, mudar: Partial<EspelhosDoPuzzle>): () => Exemplo {
  return () => {
    const parede: EspelhosDoPuzzle = { ...espelhosPadrao(5150), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = parede
    puzzle.dica = { tipo: 'texto', texto: parede.cores ? 'O vidro de cor tinge a luz que passa; cada olho só acende com a cor da gema dele.' : 'O prisma deixa metade da luz seguir reto e manda a outra metade para o lado.' }
    puzzle.desfecho = { modo: 'cena', texto: 'O último olho de cristal acende. A luz corre pelos veios da pedra, e a porta ao lado destrava.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    let n = 0
    const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => `vitrine-${++n}` }
    const comeco = progressoInicial(puzzle)
    const moveis = indicesMoveis(tabuleiroDosEspelhos(parede).pecas)
    const ultima = moveis.length - 1
    const girado = agirNoPuzzle(puzzle, comeco, [], { tipo: 'mexerEspelho', peca: ultima, giro: ((comeco.espelhos?.giros[ultima] ?? 0) + 1) % 4 }, pelo)
    return { puzzle, mochila: [vaga(CORDA)], progresso: girado.progresso }
  }
}

/**
 * Os fios e conexões (28/11): `?puzzle=fios` (o Painel do elevador, de latão:
 * gire as peças de cano), `fiosCores` (a Casa de máquinas, de ferro, com duas
 * fontes de cor: o curto acende se as cores se encontram) e `fiosPares` (a
 * Central da pensão: ligue os pares sem cruzar). O Bento já mexeu (pelo motor).
 */
function painelDosFios(nomePublico: string, mudar: Partial<FiosDoPuzzle>): () => Exemplo {
  return () => {
    const painel: FiosDoPuzzle = { ...fiosPadrao(6120), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = painel
    puzzle.dica = { tipo: 'texto', texto: painel.modo === 'pares' ? 'Cada fio vai de um terminal ao outro da mesma cor; nenhum fio passa por cima de outro.' : painel.cores ? 'Cada lâmpada só acende com a corrente da cor dela; duas cores na mesma rede dão curto.' : 'Gire os canos de cobre até a corrente da fonte chegar às lâmpadas.' }
    puzzle.desfecho = { modo: 'cena', texto: 'O ponteiro do amperímetro sobe, o painel zumbe e, no corredor, a fechadura elétrica destrava.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    let n = 0
    const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => `vitrine-${++n}` }
    const comeco = progressoInicial(puzzle)
    const placa = placaDosFios(painel)
    if (placa.modo === 'pares') {
      // O Bento puxou meio fio do primeiro par (a solução guardada, só o começo).
      const meio = (placa.solucao?.[0] ?? []).slice(0, 3)
      const puxado = meio.length >= 2 ? agirNoPuzzle(puzzle, comeco, [], { tipo: 'ligarFio', par: 0, caminho: meio }, pelo) : null
      return { puzzle, mochila: [vaga(CORDA)], progresso: puxado?.progresso ?? comeco }
    }
    const moveis = indicesQueGiram(placa.pecas)
    const ultima = moveis.length - 1
    const girado = agirNoPuzzle(puzzle, comeco, [], { tipo: 'girarFio', peca: ultima, giro: ((fiosNoProgresso(comeco, painel).giros[ultima] ?? 0) + 1) % 4 }, pelo)
    return { puzzle, mochila: [vaga(CORDA)], progresso: girado.progresso }
  }
}

/**
 * A caixa de música (29/11): `?puzzle=caixaDeMusica` (a Canção de ninar na
 * nogueira, com os nomes das notas), `caixaDeMusicaEbano` (a Canção do
 * faroleiro, 16 passos, no ébano, sem os nomes) e `caixaDeMusicaSemPartitura`
 * (a partitura está em outro lugar). `&quase=1` começa com a melodia quase
 * certa: falta só o último pino. `&outro=1`: o Bento já mexeu num pino, e o
 * furo dele fica marcado com o nome.
 */
function caixaDeMusica(nomePublico: string, mudar: Partial<CaixaDeMusicaDoPuzzle>): () => Exemplo {
  return () => {
    const caixa: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(2911), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = caixa
    puzzle.dica = { tipo: 'texto', texto: caixa.partituraNaTampa ? 'A partitura da tampa diz a melodia: um pino por nota, na coluna do passo e na lâmina da nota.' : 'A melodia está escrita em algum lugar da casa.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A última nota soa, e a gaveta secreta da caixa se abre com um estalo.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    const resolvida = caixaDeMusicaResolvida(caixa)
    if (parametros.get('outro') === '1') {
      const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => 'vitrine-pino' }
      const comeco = progressoInicial(puzzle)
      // O furo 3: o Bento põe o pino se está vazio, ou tira se já tem.
      const posto = agirNoPuzzle(puzzle, comeco, [], { tipo: 'pino', casa: 3, ligado: true }, pelo).progresso
      const mexido = (posto.caixaDeMusica?.ultimas?.length ?? 0) > 0 ? posto : agirNoPuzzle(puzzle, comeco, [], { tipo: 'pino', casa: 3, ligado: false }, pelo).progresso
      return { puzzle, mochila: [], progresso: mexido }
    }
    if (parametros.get('quase') !== '1' || resolvida === null) return { puzzle, mochila: [], progresso: progressoInicial(puzzle) }
    return { puzzle, mochila: [], progresso: { ...progressoInicial(puzzle), caixaDeMusica: { ...resolvida, pinos: resolvida.pinos.slice(0, -1) } } }
  }
}

/**
 * Empurrar estátuas (29/11, 2ª leva): `?puzzle=estatuas` (a Galeria, 6 x 6, 2
 * estátuas de mármore), `estatuasPuxar` (7 x 7, 3 de bronze, muitos pilares, dá
 * para puxar) e `estatuasCastigo` (castigo a cada 3 empurrões). `&quase=1`
 * começa a um empurrão do fim; `&outro=1`: o Bento já empurrou uma estátua.
 */
function estatuas(nomePublico: string, mudar: Partial<EstatuasDoPuzzle>): () => Exemplo {
  return () => {
    const sala: EstatuasDoPuzzle = { ...estatuasPadrao(2911), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = sala
    puzzle.dica = { tipo: 'texto', texto: 'Cada marca do chão pede uma estátua. Cuidado com os cantos: a estátua encostada na parede não volta.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A última estátua assenta na marca; um mecanismo range embaixo do chão e a porta da galeria se abre.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    if (mudar.castigoACada !== undefined) puzzle.castigo = { tipo: 'armadilha', pv: 2, texto: '' }
    const comeco = progressoInicial(puzzle)
    if (parametros.get('outro') === '1') {
      const pelo = { quem: BENTO, agora: Date.now(), modo: 'jogo' as const, pecaDoAcervo, novoId: () => 'vitrine-estatua' }
      for (const casa of estatuasNaVista(sala, undefined).casas) {
        for (const direcao of DIRECOES_DA_BOLINHA) {
          const feito = agirNoPuzzle(puzzle, comeco, [], { tipo: 'empurrar', casa, direcao }, pelo).progresso
          if (feito.estatuas !== undefined) return { puzzle, mochila: [], progresso: feito }
        }
      }
    }
    const quase = parametros.get('quase') === '1' ? umEmpurraoDoFim(sala) : null
    return { puzzle, mochila: [], progresso: quase === null ? comeco : { ...comeco, estatuas: quase } }
  }
}

/**
 * Xadrez com regras (29/11, 4ª leva): `?puzzle=xadrez` (a Escada de torres,
 * mate em 2, na Mesa do Estrategista), `xadrezEmboscada` (mate em 3, 5 x 5),
 * `xadrezCerco` (mate em 2, 8 x 8, peças de pedra), `xadrezRonda` (as marcas,
 * 6 x 6) e `xadrezCastigo` (castigo a cada 2 lances). Desde 30/11:
 * `xadrezRoque` (mate em 3, a chave é o roque), `xadrezPromocao` (mate em 2,
 * o peão vira torre), `xadrezQuatro` (mate em 4) e `xadrezPatrulha` (as
 * sentinelas andam). `&quase=1` começa a um lance do fim.
 */
function xadrez(nomePublico: string, pronta: string, mudar: Partial<XadrezDoPuzzle>): () => Exemplo {
  return () => {
    const mesa: XadrezDoPuzzle = { ...xadrezDaPronta(POSICOES_PRONTAS.find((p) => p.id === pronta) ?? (POSICOES_PRONTAS[0] as (typeof POSICOES_PRONTAS)[number])), ...mudar }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = mesa
    puzzle.dica = { tipo: 'texto', texto: mesa.objetivo === 'mate' ? 'Nem sempre o primeiro lance é um xeque: às vezes é preciso fechar a saída antes.' : mesa.regras?.sentinelasAndam === true ? 'As sentinelas vêm atrás da peça que você mexe: leve-as para longe da marca antes de ir até ela.' : 'As sentinelas não andam, mas veem longe: uma casa que elas atacam não serve de parada.' }
    puzzle.desfecho = { modo: 'cena', texto: mesa.objetivo === 'mate' ? 'O rei preto tomba no tabuleiro; algo estala dentro da mesa e a porta destrava.' : 'A última peça assenta na marca; o tampo da mesa gira e a porta destrava.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    if (mudar.castigoACada !== undefined) puzzle.castigo = { tipo: 'armadilha', pv: 2, texto: '' }
    const comeco = progressoInicial(puzzle)
    const quase = parametros.get('quase') === '1' ? umLanceDoFim(mesa) : null
    return { puzzle, mochila: [], progresso: quase === null ? comeco : { ...comeco, xadrez: quase } }
  }
}

/** A imagem do item como a mochila a mostra: o mesmo PNG que o editor põe no acervo. */
async function urlDoPng(svg: string): Promise<string> {
  return URL.createObjectURL(new Blob([new Uint8Array(await pngDoSvg(svg))], { type: 'image/png' }))
}

/**
 * O espelho que falta fora da grade (29/11): `?puzzle=espelhosEspelhoFora`. Dois
 * olhos, de bronze, com a casa do primeiro espelho tracejada; o espelho está na
 * mochila, com o mesmo PNG do item do acervo, junto da corda (que não encaixa).
 * `&quase=1` começa com as outras peças no giro da solução (só falta o espelho).
 */
async function espelhosComOEspelhoFora(): Promise<Exemplo> {
  const exemplo = paredeDosEspelhos('Galeria dos Dois Olhos', { pecaFora: true })()
  const puzzle = comEspelhoQueFalta(exemplo.puzzle)
  puzzle.dica = { tipo: 'texto', texto: 'Falta um espelho na grade. Alguém o guardou longe daqui.' }
  const parede = espelhosDoPuzzle(puzzle)
  if (parede === null || espelhoQueFalta(parede) === null) throw new Error('a grade da vitrine nasceu sem o espelho que falta')
  const peca: PecaDoAcervo = { nome: nomeDoEspelhoQueFalta(parede), descricao: descricaoDoEspelhoQueFalta(parede), imagem: await urlDoPng(svgDoEspelhoQueFalta(parede.material)), categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDoEspelhoQueFalta(parede) }
  const resolvido = espelhosResolvidos(parede)
  const m = indicesMoveis(tabuleiroDosEspelhos(parede).pecas).indexOf(espelhoQueFalta(parede) ?? -1)
  const tortos = resolvido === null ? [] : [1, 2, 3].map((passo) => ({ ...resolvido, giros: resolvido.giros.map((giro, i) => (i === m ? (giro + passo) % 4 : giro)) }))
  // O espelho que falta num giro que não fecha a grade (um giro vizinho às vezes também acende tudo).
  const torto = tortos.find((estado) => !espelhosCertos(estado, parede))
  const progresso = parametros.get('quase') === '1' && torto !== undefined ? { ...progressoInicial(puzzle), espelhos: torto } : exemplo.progresso
  return { puzzle, mochila: [vaga(peca), vaga(CORDA)], progresso }
}

/**
 * O fusível que falta fora do painel (29/11): `?puzzle=fiosFusivelFora`. O
 * Painel do elevador, de latão, com o soquete vazio; o fusível está na mochila,
 * com o mesmo PNG do item do acervo, junto da corda. `&quase=1` começa com os
 * canos no giro da solução (só falta o fusível).
 */
async function fiosComOFusivelFora(): Promise<Exemplo> {
  const exemplo = painelDosFios('Painel do Elevador', { pecaFora: true })()
  const puzzle = comFusivelQueFalta(exemplo.puzzle)
  puzzle.dica = { tipo: 'texto', texto: 'Falta o fusível do painel. Alguém o tirou e levou embora.' }
  const painel = fiosDoPuzzle(puzzle)
  if (painel === null) throw new Error('o painel da vitrine nasceu sem os fios')
  const peca: PecaDoAcervo = { nome: nomeDoFusivelQueFalta(painel), descricao: descricaoDoFusivelQueFalta(painel), imagem: await urlDoPng(svgDoFusivelQueFalta(painel.material)), categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDoFusivelQueFalta(painel) }
  const resolvido = fiosResolvidos(painel)
  const progresso = parametros.get('quase') === '1' && resolvido !== null ? { ...progressoInicial(puzzle), fios: resolvido } : exemplo.progresso
  return { puzzle, mochila: [vaga(peca), vaga(CORDA)], progresso }
}

/** O painel de lampiões sem o fusível de rosca (29/11): `?puzzle=luzesFusivelFora`; o fusível está na mochila, com a corda. */
async function luzesComOFusivelFora(): Promise<Exemplo> {
  const exemplo = painel('Painel da Caldeira', { controle: 'botao', pecaFora: true })()
  const puzzle = comFusivelDoPainel(exemplo.puzzle)
  puzzle.dica = { tipo: 'texto', texto: 'O painel está morto: a caixa do fusível, ao lado, está vazia.' }
  const lampioes = interruptoresDoPuzzle(puzzle)
  if (lampioes === null) throw new Error('o painel da vitrine nasceu sem os lampiões')
  const peca: PecaDoAcervo = { nome: nomeDoFusivelDoPainel(lampioes), descricao: descricaoDoFusivelDoPainel(lampioes), imagem: await urlDoPng(svgDoFusivelDeRosca(lampioes.material)), categoria: CATEGORIA_DA_PECA_DE_PUZZLE, itemId: idDoItemDoFusivelDoPainel(lampioes) }
  return { puzzle, mochila: [vaga(peca), vaga(CORDA)] }
}

/** A Balança (25/12/2026): `?puzzle=balanca` (o mercador) e `balancaTemplo`; `&pronta=feira` troca o jogo e `&carga=1` escreve o peso nela. */
function balanca(nomePublico: string, material: 'mercador' | 'templo'): () => Exemplo {
  return () => {
    const pronta = PRONTAS_DA_BALANCA.find((p) => p.id === parametros.get('pronta'))
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = { ...(pronta === undefined ? balancaPadrao() : comAPronta(balancaPadrao(), pronta)), material, mostraCarga: parametros.get('carga') === '1' }
    puzzle.dica = { tipo: 'texto', texto: 'Cada pesagem tem três respostas: desce de um lado, do outro, ou fica igual.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A tampa corre, e o cofrinho mostra o que guardava.', itens: [], moedas: 0, documentos: [], abrePorta: false }
    return { puzzle, mochila: [], progresso: progressoInicial(puzzle) }
  }
}

/** O barco (25/12/2026): `?puzzle=barco`; `&pronto=tempestade` troca o jogo, `&desenho=navio` o barco e `&quase=1` deixa só a última parte por fazer. */
function barcoNoEstaleiro(): Exemplo {
  const puzzle = puzzleDoModelo('fonte')
  const base = { ...barcoPadrao(), barco: DESENHOS_DO_BARCO.find((nome) => nome === parametros.get('desenho')) ?? barcoPadrao().barco }
  const barco = PRONTOS_DO_BARCO.find(({ id }) => id === parametros.get('pronto'))?.mudar(base) ?? base
  puzzle.nomePublico = 'O barco do pescador'
  puzzle.encaixes = []
  puzzle.futuro = barco
  puzzle.dica = { tipo: 'texto', texto: 'O galpão da praia guarda madeira e corda.' }
  puzzle.desfecho = { modo: 'cena', texto: 'O barco desce dos toros e flutua. Cabe todo mundo.', itens: [], moedas: 0, documentos: [], abrePorta: false }
  const mochila = materiaisDoPuzzle(barco).map(({ itemId, nome, quantidade }) => {
    const material = materialDoItem(itemId)
    return { ...vaga({ nome, itemId, categoria: CATEGORIA_DA_PECA_DE_PUZZLE, ...(material === null ? {} : { imagem: urlDoMaterial(material), descricao: DESCRICAO_DO_MATERIAL[material] }) }), quantidade }
  })
  const feito = barcoFeito(barco)
  const quase = { ...feito, obras: feito.obras.slice(0, -1) }
  return { puzzle, mochila, progresso: { ...progressoInicial(puzzle), ...(parametros.get('quase') === '1' ? { barco: quase } : {}) } }
}

/**
 * Cada um vê uma parte (24/12/2026): `?puzzle=olhares` (o cofre, trio) e
 * `olharesPedra`; `&pronto=quarteto` troca o painel e `&quase=1` deixa só a
 * última tecla. Aqui se joga com todas as partes abertas, como no teste do editor.
 */
function olhares(nomePublico: string, material: 'cofre' | 'pedra'): () => Exemplo {
  return () => {
    const pronto = PRONTOS_DOS_OLHARES.find((p) => p.id === parametros.get('pronto'))
    const painel = { ...(pronto === undefined ? olharesPadrao() : comOPronto(olharesPadrao(), pronto)), material }
    const puzzle = puzzleDoModelo('fonte')
    puzzle.nomePublico = nomePublico
    puzzle.encaixes = []
    puzzle.futuro = painel
    puzzle.dica = { tipo: 'texto', texto: 'A placa diz a cor e as marcas de cada tecla, na ordem.' }
    puzzle.desfecho = { modo: 'cena', texto: 'A última trava cede e a porta redonda se abre.', itens: [], moedas: 0, documentos: [], abrePorta: true }
    const comeco = progressoInicial(puzzle)
    const jogo = comecoDosOlhares(painel)
    const quase = { ...jogo, feitos: painel.passos.map((passo, i) => (i === painel.passos.length - 1 ? -1 : passo)) }
    return { puzzle, mochila: [], progresso: parametros.get('quase') === '1' ? { ...comeco, olhares: quase } : comeco }
  }
}

const EXEMPLOS = {
  olhares: olhares('Cofre da Tesouraria', 'cofre'),
  olharesPedra: olhares('Câmara da Mó', 'pedra'),
  barco: barcoNoEstaleiro,
  balanca: balanca('Balança do Mercador', 'mercador'),
  balancaTemplo: balanca('Balança do Templo', 'templo'),
  caixaDeMusica: caixaDeMusica('Caixa da Bailarina', {}),
  estatuas: estatuas('Galeria das Estátuas', {}),
  estatuasPuxar: estatuas('Jardim das Estátuas', { lado: 7, estatuas: 3, pilares: 'muitos', material: 'bronze', puxar: true }),
  estatuasCastigo: estatuas('Galeria das Estátuas', { castigoACada: 3 }),
  xadrez: xadrez('Mesa do Estrategista', 'escada', {}),
  xadrezEmboscada: xadrez('Mesa do Estrategista', 'emboscada', {}),
  xadrezCerco: xadrez('Mesa da Biblioteca', 'cerco', { acabamento: 'pedra' }),
  xadrezRonda: xadrez('Ronda das Sentinelas', 'ronda', {}),
  xadrezCastigo: xadrez('Mesa do Estrategista', 'escada', { castigoACada: 2 }),
  // As regras de 30/11: o roque como chave, a promoção à escolha, o mate em 4 e as sentinelas que andam.
  xadrezRoque: xadrez('Mesa do Estrategista', 'roque', {}),
  xadrezPromocao: xadrez('Mesa do Estrategista', 'promocao', {}),
  xadrezQuatro: xadrez('Mesa do Estrategista', 'quatro', { acabamento: 'pedra' }),
  xadrezPatrulha: xadrez('Ronda das Sentinelas', 'patrulha', {}),
  caixaDeMusicaEbano: caixaDeMusica('Caixa do Faroleiro', { fabrica: 'farol', material: 'ebano', nomesDasNotas: false }),
  caixaDeMusicaSemPartitura: caixaDeMusica('Caixa do Relojoeiro', { fabrica: 'relojoeiro', partituraNaTampa: false }),
  fios: painelDosFios('Painel do Elevador', {}),
  fiosCores: painelDosFios('Casa de Máquinas', { fabrica: 'maquinas', material: 'ferro', cores: true }),
  fiosPares: painelDosFios('Central da Pensão', { modo: 'pares', fabrica: 'central' }),
  espelhos: paredeDosEspelhos('Galeria dos Dois Olhos', {}),
  espelhosCores: paredeDosEspelhos('Capela do Vitral', { fabrica: 'vitral', material: 'prata', cores: true, mover: true }),
  bolinha: caixaDaBolinha('Caixa do Claustro', {}),
  bolinhaBuracos: caixaDaBolinha('Caixa do Ferreiro', { desenho: 'gerado', lado: 8, semente: 4242, material: 'latao', buracos: true, tempo: 90 }),
  sombra: bancadaDeSombra('Parede do Corvo', {}),
  sombraLuz: bancadaDeSombra('Sala do Lobo', { figura: 'lobo', material: 'ferro', pecas: 3, luzMove: true }),
  fonte,
  porta,
  altar,
  imagem,
  cofre,
  simbolos: combinacaoNoCofre('simbolos', 'Cofre das Marés', { tipo: 'barulho', texto: '' }),
  relogio: combinacaoNoCofre('relogio', 'Relógio da Torre', { tipo: 'armadilha', pv: 2, texto: '' }),
  botoes: combinacaoNoCofre('botoes', 'Painel dos Quatro Botões', { tipo: 'nada' }),
  // O piano (29/11): a Canção de ninar da caixa de música, com os nomes nas teclas.
  piano: combinacaoNoCofre('piano', 'Piano da Sala de Música', { tipo: 'nada' }),
  pianoDuas: pianoDeDuasOitavas,
  giro: medalhao('Medalhão do Dragão', {}),
  giroSimbolos: medalhao('Selo das Marés', { desenho: 'simbolos', material: 'pedra', aneis: 4, simbolos: ['lua', 'peixe', 'estrela', 'olho'] }),
  giroVizinhas: medalhao('Medalhão do Cavaleiro', { cena: 'cavaleiro', material: 'ferro', aneis: 6, vizinhas: true }),
  luzes: painel('Lampiões da Cripta', {}),
  luzesDesenho: painel('Painel do Farol', { quantos: 9, objetivo: 'desenho', desenho: [false, true, false, true, true, true, false, true, false] }),
  // Os outros controles do painel (29/11): o botão de apertar e o disjuntor.
  luzesBotao: painel('Painel da Casa de Força', { controle: 'botao' }),
  luzesDisjuntor: painel('Quadro de Disjuntores', { controle: 'disjuntor', material: 'ferro', quantos: 6 }),
  // O castigo a cada N (29/11): o medalhão castiga no 3º giro e o painel de botões no 3º aperto.
  giroCastigo: comCastigo(medalhao('Medalhão da Serpente', { castigoACada: 3 })),
  luzesCastigo: comCastigo(painel('Casa de Força dos Fundos', { controle: 'botao', castigoACada: 3 })),
  luzesRegra: painel('Corredor dos Lampiões', { quantos: 5, material: 'ferro', ligacao: 'propria', ligados: [[1], [2], [3], [4], [0]] }),
  liquidos: bancada('Bancada do Alquimista', {}),
  liquidosCores: bancada('Tintas da Capela', { modo: 'cores', fonte: false, litros: null, cor: [0, 2, 1, 0, 0], recipientes: [{ capacidade: 4, comeca: 'vermelho', quanto: 4 }, { capacidade: 3, comeca: 'amarelo', quanto: 3 }, { capacidade: 6, comeca: null, quanto: 0 }] }),
  liquidosReceita: bancada('Antídoto do Pântano', { modo: 'receita', material: 'ferro', litros: null, ingredientes: [{ itemId: 'item_erva', nome: 'Erva verde' }, { itemId: 'item_po', nome: 'Pó de enxofre' }], recipientes: [{ capacidade: 4, comeca: 'agua', quanto: 0 }, { capacidade: 6, comeca: 'agua', quanto: 0 }, { capacidade: 3, comeca: 'agua', quanto: 0 }] }, [vaga(ERVA), vaga(CORDA), vaga(PO)]),
  coop: cooperacao('Portão das Duas Salas', { pontos: [{ arte: 'alavanca', rotulo: 'Cripta' }, { arte: 'placa', rotulo: 'Ponte' }] }),
  coopTres: cooperacao('Comporta do Esgoto', { material: 'ferro', janela: 8, pontos: [{ arte: 'alavanca', rotulo: 'Casa das bombas' }, { arte: 'placa', rotulo: 'Galeria' }, { arte: 'painel', rotulo: 'Torre' }] }),
  deslizantes: deslizantes('Painel do Farol', {}),
  deslizantesBronze: deslizantes('Placa da Mariposa', { material: 'bronze', figura: 'mariposa', lado: 4 }),
  deslizantesChave: deslizantes('Cofre do Ourives', { modo: 'chave', material: 'bronze', lado: 4, chave: 0, alvo: 15 }),
} as const
type NomeDoExemplo = keyof typeof EXEMPLOS

/** Os visuais de máquina (24/12/2026), cada um com as peças de fábrica na mochila e uma que não serve. */
function maquina(modelo: ModeloDeMaquina): Exemplo {
  const puzzle = puzzleDoModelo(modelo)
  const pecas = PADROES_DOS_MODELOS[modelo].encaixes.map((encaixe) => encaixe.peca)
  puzzle.encaixes = puzzle.encaixes.map((encaixe, i) => ({ ...encaixe, itemId: idDoItemDaPeca(pecas[i]) }))
  puzzle.nomePublico = NOME_DO_MODELO[modelo]
  puzzle.desfecho = { ...puzzle.desfecho, texto: 'O mecanismo destravou.' }
  return { puzzle, mochila: [...pecas.map((id) => vaga(pecaDesenhada(id))), vaga(CORDA)] }
}

function ehNomeDoExemplo(valor: string): valor is NomeDoExemplo {
  return Object.hasOwn(EXEMPLOS, valor)
}

const pedido = parametros.get('puzzle') ?? 'fonte'

/** As mesas de luz da vitrine (assíncronas: as lâminas viram PNG antes). */
const MESAS_DE_LUZ: Readonly<Record<string, () => Promise<Exemplo>>> = {
  camadas: () => camadas('Vitral do Farol', { material: 'vidro', figura: 'farol', rotacaoImporta: true, ordemImporta: false }, 3),
  camadasPapel: () => camadas('Planta da Estufa', { material: 'papel', figura: 'rosa', rotacaoImporta: true, ordemImporta: true }, 4),
  camadasFerro: () => camadas('Cofre da Grade', { material: 'ferro', figura: 'codigo', codigo: 'K7X2', rotacaoImporta: false, ordemImporta: true }, 3),
}

/** O exemplo pedido; o relevo espera o painel virar bitmap para recortar as placas (e as camadas, as lâminas). */
async function exemploPedido(): Promise<Exemplo> {
  const mesaDeLuz = MESAS_DE_LUZ[pedido]
  const maquinaPedida = MODELOS_DE_MAQUINA.find((modelo) => modelo === pedido)
  const escolhido = pedido === 'relevo' ? await relevo() : pedido === 'deslizantesPecaFora' ? await deslizantesComAPecaFora() : pedido === 'espelhosEspelhoFora' ? await espelhosComOEspelhoFora() : pedido === 'fiosFusivelFora' ? await fiosComOFusivelFora() : pedido === 'luzesFusivelFora' ? await luzesComOFusivelFora() : mesaDeLuz !== undefined ? await mesaDeLuz() : maquinaPedida !== undefined ? maquina(maquinaPedida) : EXEMPLOS[ehNomeDoExemplo(pedido) ? pedido : 'fonte']()
  const modo = parametros.get('desfecho')
  if (modo === 'texto' || modo === 'cena') escolhido.puzzle.desfecho.modo = modo
  return escolhido
}

// ------------------------------------------------------------------ a mesa

function Vitrine({ exemplo }: { exemplo: Exemplo }) {
  const jogo = useJogoLocalDoPuzzle({ desafioId: 'vitrine', puzzle: exemplo.puzzle, mochila: exemplo.mochila, quem: EU, pv: { atual: 20, max: 20 }, pecaDoAcervo, progresso: exemplo.progresso, ...(exemplo.ponto !== undefined ? { ponto: exemplo.ponto } : {}) })
  const [dentro, setDentro] = useState(true)
  // O colega da cooperação: o Bento (ou a Cora, para o terceiro ponto), no ponto pedido, aciona como o host deixaria.
  const colega = (ponto: number, nome: 'Bento' | 'Cora' = 'Bento') => jogo.agir({ tipo: 'apertar', botao: ponto }, jogo.progresso.rev, { quem: nome === 'Cora' ? CORA : BENTO, ponto })
  // O Bento tocando uma tecla do piano, como o host deixaria (29/11: a placa com o nome dele).
  const colegaToca = (tecla: number) => jogo.agir({ tipo: 'apertar', botao: tecla }, jogo.progresso.rev, { quem: BENTO })
  Reflect.set(window, '__vitrinePuzzle', { estado: () => ({ progresso: jogo.progresso, mochila: jogo.vista.mochila, pv: jogo.pv, dentro }), colega, colegaToca })
  return (
    <ImagemDaMesa.Provider value={resolverDaVitrine}>
      {dentro ? (
        <TelaDoPuzzle vista={jogo.vista} eu={EU.nome} pv={jogo.pv} acontecimentos={jogo.acontecimentos} onAgir={jogo.agir} onSair={() => setDentro(false)} />
      ) : (
        <Fora jogo={jogo} onExaminar={() => setDentro(true)} />
      )}
    </ImagemDaMesa.Provider>
  )
}

/** O puzzle visto do mapa (o `.fora__cartao` do v2): o progresso continua lá. */
function Fora({ jogo, onExaminar }: { jogo: JogoLocalDoPuzzle; onExaminar: () => void }) {
  const { vista } = jogo
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ display: 'grid', gap: 10, width: 'min(460px, 90vw)', padding: '14px 16px', borderRadius: 14, background: 'rgba(19, 19, 23, 0.94)', border: '1px solid var(--lb-color-line-panel)' }}>
        <h2 style={{ margin: 0, font: '400 15px/1.25 var(--lb-font-display)' }}>{vista.titulo}</h2>
        <p data-fora style={{ margin: 0, fontSize: 11.5, color: 'var(--lb-color-parchment-dim)' }}>
          {vista.resolvido ? 'Resolvido.' : `${vista.contagem.postos} de ${vista.contagem.total} no lugar. O que você pôs fica guardado.`}
        </p>
        <button type="button" onClick={onExaminar} style={{ justifySelf: 'start', minHeight: 32, padding: '0 12px', borderRadius: 6, border: '1px solid var(--lb-gr-filete-latao)', background: 'transparent', color: 'var(--lb-color-brass-bright)', font: 'inherit', cursor: 'pointer' }}>
          Examinar
        </button>
        <p style={{ margin: 0, fontSize: 10.5, color: 'var(--lb-color-parchment-faint)' }}>
          Outros exemplos: <a href="?puzzle=fonte">Fonte</a> · <a href="?puzzle=porta">Porta</a> · <a href="?puzzle=altar">Altar</a> · <a href="?puzzle=imagem">Imagem própria</a> · <a href="?puzzle=cofre">Cofre</a> · <a href="?puzzle=simbolos">Símbolos</a> ·{' '}
          <a href="?puzzle=relogio">Relógio</a> · <a href="?puzzle=botoes">Botões</a> · <a href="?puzzle=piano">Piano</a> · <a href="?puzzle=relevo">Relevo</a> · <a href="?puzzle=giro">Medalhão</a> · <a href="?puzzle=giroSimbolos">Selo</a> · <a href="?puzzle=giroVizinhas">Medalhão difícil</a> · <a href="?puzzle=luzes">Lampiões</a> · <a href="?puzzle=luzesDesenho">Plaqueta</a> · <a href="?puzzle=luzesRegra">Regra própria</a> · <a href="?puzzle=coop">Dois lugares</a> · <a href="?puzzle=coopTres">Três lugares</a>
        </p>
      </div>
    </main>
  )
}

/**
 * No app e no site, as três fontes do tema já estão carregadas quando o puzzle
 * abre (a casca usa todas). A vitrine abre direto no puzzle: sem isto, o 1º
 * layout carrega as três juntas (Segoe UI Variable, 1,8 MB, Bahnschrift e
 * Sitka) e vira uma tarefa de ~220 ms que não é da tela (medido em 28/11 pelo
 * trace do Edge). Cada peso de uma fonte variável é uma carga à parte, então
 * vai um peso por tarefa, como a casca faz ao abrir.
 */
async function aquecerFontes(): Promise<void> {
  const PESOS = ['400', '500', '600', '700', 'italic 400'] as const
  for (const familia of ['--lb-font-sans', '--lb-font-utility', '--lb-font-display']) for (const peso of PESOS) {
    // Primeiro cede: a primeira amostra também sai da tarefa que avalia os módulos.
    await new Promise((pronto) => setTimeout(pronto, 0))
    const amostra = document.createElement('span')
    amostra.textContent = 'Aa Çã 0123'
    amostra.style.cssText = `position:fixed;left:-9999px;top:0;font:${peso} 14px var(${familia})`
    document.body.append(amostra)
    void amostra.offsetWidth
    amostra.remove()
  }
}

const raiz = document.getElementById('raiz')
if (raiz !== null) {
  // Sem exports, o Fast Refresh recarrega a página inteira em vez de montar uma segunda raiz.
  if (Reflect.get(window, '__vitrinePuzzleMontada') === true) location.reload()
  else {
    Reflect.set(window, '__vitrinePuzzleMontada', true)
    void aquecerFontes()
      .then(exemploPedido)
      .then((exemplo) => {
        // As provas medem a abertura da tela a partir daqui (o preparo do exemplo não é da tela).
        performance.mark('vitrine:montar')
        createRoot(raiz).render(<Vitrine exemplo={exemplo} />)
      })
  }
}
