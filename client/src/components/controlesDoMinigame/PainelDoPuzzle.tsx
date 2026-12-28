import { useId, useState } from 'react'
import { certosNoProgresso, combinacaoDoPuzzle, mecanicaDesconhecida, NOME_DA_COMBINACAO, notaNoProgresso } from '../../puzzles/combinacao'
import { melodiaDoPianoEmNotas } from '../../puzzles/piano/piano'
import { NOME_DO_MODELO, puzzleAbrePorta } from '../../puzzles/padroes'
import { aneisNoLugar, giratoriasDoPuzzle, NOME_DAS_GIRATORIAS, NOME_DO_MATERIAL } from '../../puzzles/giratorias/giratorias'
import { misturaDoPuzzle, NOME_DA_MISTURA, NOME_DO_AO_ERRAR, NOME_DO_MODO, textoDaBancada } from '../../puzzles/mistura/mistura'
import { passosMinimos } from '../../puzzles/mistura/solucao'
import { camadasDoPuzzle, NOME_DA_FIGURA, NOME_DAS_CAMADAS, NOME_DO_MATERIAL_DAS_CAMADAS, quantasLaminas, textoDaMesa } from '../../puzzles/camadas/camadas'
import { deslizantesDoPuzzle, NOME_DA_FIGURA_DAS_DESLIZANTES, NOME_DAS_DESLIZANTES, NOME_DO_MATERIAL_DAS_DESLIZANTES, NOME_DO_MODO_DAS_DESLIZANTES, textoDoTabuleiro } from '../../puzzles/deslizantes/deslizantes'
import { NOME_DA_FIGURA_DA_SOMBRA, NOME_DA_SOMBRA, NOME_DO_MATERIAL_DA_SOMBRA, sombraDoPuzzle, textoDaBancada as textoDaBancadaDaSombra } from '../../puzzles/sombra/sombra'
import { bolinhaDoPuzzle, labirintoDaBolinha, minimoDeInclinacoes, NOME_DA_BOLINHA, textoDaCaixa, textoDasInclinacoes, textoDoLabirinto } from '../../puzzles/bolinha/bolinha'
import { espelhosDoPuzzle, NOME_DOS_ESPELHOS, textoDaConferencia, textoDoTabuleiro as textoDoTabuleiroDeLuz, textoDosEspelhos } from '../../puzzles/espelhos/espelhos'
import { fiosDoPuzzle, NOME_DOS_FIOS, textoDaConferencia as textoDaConferenciaDosFios, textoDaPlaca, textoDosFios } from '../../puzzles/fios/fios'
import { caixaDeMusicaDoPuzzle, melodiaEmNotas, gradeDaCaixa, NOME_DA_CAIXA_DE_MUSICA, textoDaCaixaDeMusica, textoDaMelodia } from '../../puzzles/caixaDeMusica/caixaDeMusica'
import { estatuasDoPuzzle, NOME_DAS_ESTATUAS, textoDasEstatuas, textoDaSala } from '../../puzzles/estatuas/estatuas'
import { NOME_DO_OBJETIVO as NOME_DO_OBJETIVO_DO_XADREZ, NOME_DO_XADREZ, textoDoTabuleiro as textoDoTabuleiroDoXadrez, textoDoXadrez, xadrezDoPuzzle } from '../../puzzles/xadrez/xadrez'
import { barcoDoPuzzle, NOME_DO_BARCO, textoDoBarco, textoDosMateriais } from '../../puzzles/barco/barco'
import { interruptoresDoPuzzle, lampioesCertos, NOME_DA_LIGACAO, NOME_DO_MATERIAL_DO_PAINEL, NOME_DO_OBJETIVO, NOME_DOS_INTERRUPTORES } from '../../puzzles/interruptores/interruptores'
import { NOME_DA_CENA } from '../../puzzles/relevo/arte'
import { nomeDoRelevo } from '../../puzzles/relevo/relevo'
import { contagemDoPuzzle, pecasPostas, progressoInicial } from '../../puzzles/motor'
import { desafiosDo, mapaComProgressoDoPuzzle } from '../../lib/desafios'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { comecarTroca } from '../../stores/trocasAbertas'
import { devolverAsPecas, useEditorDoPuzzleStore } from '../puzzles/editorDoPuzzleStore'
import { TEXTO_DA_RECUSA, VERSAO_DO_PUZZLE, type CastigoDoPuzzle, type DesfechoDoPuzzle, type EncaixeDoPuzzle, type MinigamePuzzle, type ProgressoDoPuzzle, type RegraDoPuzzle, type TipoDeCastigo, type VisualDoPuzzle } from '../../puzzles/tipos'
import { BarcoDoMapa } from './BarcoDoMapa'
import type { MinigameControlsProps } from './props'

const TEXTO_DA_REGRA: Readonly<Record<RegraDoPuzzle, string>> = {
  qualquerLugar: 'Qualquer peça do conjunto em qualquer encaixe',
  lugarCerto: 'Cada encaixe aceita só a peça dele',
  ordem: 'Ordem certa: cada peça no seu número',
}

const TEXTO_DO_CASTIGO: Readonly<Record<TipoDeCastigo, string>> = {
  nada: 'Nenhum',
  dano: 'Dano',
  armadilha: 'Armadilha',
  barulho: 'Barulho: avisa você',
}

function textoDoVisual(visual: VisualDoPuzzle): string {
  if (visual.tipo === 'imagem') return visual.imagem === null ? 'Imagem própria (ainda sem imagem)' : 'Imagem própria'
  if (visual.tipo === 'relevo') return nomeDoRelevo(visual)
  const nome = NOME_DO_MODELO[visual.modelo]
  return visual.moldura === 'porta' ? `${nome}, na moldura Porta` : nome
}

function textoDosEncaixes(encaixes: readonly EncaixeDoPuzzle[]): string {
  if (encaixes.length === 0) return 'Nenhum encaixe'
  const semPeca = encaixes.filter((e) => (e.jeito === 'peca' ? e.itemId === null : e.metades.some((metade) => metade === null))).length
  const total = encaixes.length === 1 ? '1 encaixe' : `${encaixes.length} encaixes`
  if (semPeca === 0) return `${total}, todos com a peça certa`
  return `${total}, ${semPeca === 1 ? '1 sem a peça certa' : `${semPeca} sem a peça certa`}`
}

function textoDoDesfecho(desfecho: DesfechoDoPuzzle, abre: boolean): string {
  const partes = [desfecho.modo === 'cena' ? 'Cena e texto' : 'Só texto']
  if (desfecho.itens.length > 0) partes.push(desfecho.itens.length === 1 ? '1 item' : `${desfecho.itens.length} itens`)
  if (desfecho.moedas > 0) partes.push(desfecho.moedas === 1 ? '1 moeda' : `${desfecho.moedas} moedas`)
  if (abre && desfecho.abrePorta) partes.push('abre a porta ligada')
  return partes.join(' · ')
}

function textoDoCastigo(castigo: CastigoDoPuzzle): string {
  const nome = TEXTO_DO_CASTIGO[castigo.tipo]
  return castigo.tipo === 'dano' || castigo.tipo === 'armadilha' ? `${nome}: ${castigo.pv} PV` : nome
}

/** O progresso do puzzle na ficha: "2 de 3 encaixes", "resolvido por Lia", os erros. */
function textoDoProgresso(puzzle: MinigamePuzzle['puzzle'], progresso: ProgressoDoPuzzle | undefined): string {
  if (progresso === undefined) return 'Ninguém mexeu ainda'
  if (progresso.resolvido !== null) return `Resolvido por ${progresso.resolvido.por}`
  // O medalhão não tem erro: só quantos anéis já estão no lugar (o mestre pode ver; o jogador não).
  const giratorias = giratoriasDoPuzzle(puzzle)
  if (giratorias !== null) return `${aneisNoLugar(giratorias, progresso)} de ${giratorias.aneis} anéis no lugar`
  // O painel também: quantos lampiões já estão como o objetivo pede.
  const interruptores = interruptoresDoPuzzle(puzzle)
  if (interruptores !== null) return `${lampioesCertos(interruptores, progresso)} de ${interruptores.quantos} lampiões certos`
  // A bancada: o que cada recipiente tem agora, e os erros no receptáculo.
  const mistura = misturaDoPuzzle(puzzle)
  if (mistura !== null) return `${textoDaBancada(mistura, progresso)}${progresso.erros === 0 ? '' : progresso.erros === 1 ? ' · 1 erro' : ` · ${progresso.erros} erros`}`
  // A mesa de luz: quantas lâminas estão na mesa e quantas tortas (mexer não é erro).
  const camadas = camadasDoPuzzle(puzzle)
  if (camadas !== null) return textoDaMesa(puzzle, camadas, progresso)
  // O tabuleiro deslizante: os lances feitos e quantos faltam (o mestre vê o mínimo; o jogador não).
  const deslizantes = deslizantesDoPuzzle(puzzle)
  if (deslizantes !== null) return textoDoTabuleiro(deslizantes, progresso)
  // A sombra projetada: os movimentos e quantos recortes estão no lugar (só o mestre vê isso).
  const sombraProjetada = sombraDoPuzzle(puzzle)
  if (sombraProjetada !== null) return textoDaBancadaDaSombra(sombraProjetada, progresso)
  // As estátuas: os empurrões, quantas marcas têm estátua e se a sala travou (só o mestre vê isso).
  const daMesa = xadrezDoPuzzle(puzzle)
  if (daMesa !== null) return textoDoXadrez(daMesa, progresso)
  const salaDasEstatuas = estatuasDoPuzzle(puzzle)
  if (salaDasEstatuas !== null) return textoDasEstatuas(salaDasEstatuas, progresso)
  // A caixa de música: os movimentos e quantos furos do tambor já estão como a partitura pede (só o mestre vê isso).
  const caixaDeMusica = caixaDeMusicaDoPuzzle(puzzle)
  if (caixaDeMusica !== null) return textoDaCaixaDeMusica(caixaDeMusica, progresso)
  // Os fios: os movimentos e quantas lâmpadas acendem (ou quantos pares ligam) agora.
  const placaDosFios = fiosDoPuzzle(puzzle)
  if (placaDosFios !== null) return textoDosFios(placaDosFios, progresso)
  // Os espelhos: os movimentos e quantos olhos o feixe acende agora.
  const tabuleiroDeLuz = espelhosDoPuzzle(puzzle)
  if (tabuleiroDeLuz !== null) return textoDosEspelhos(tabuleiroDeLuz, progresso)
  // O labirinto da bolinha: as inclinações, as quedas e a quantas inclinações da saída a bolinha está (só o mestre vê isso).
  const caixaDaBolinha = bolinhaDoPuzzle(puzzle)
  if (caixaDaBolinha !== null) return textoDaCaixa(caixaDaBolinha, progresso)
  // O piano: quantas das últimas notas já formam o começo da melodia (só o mestre vê isso).
  const doPiano = combinacaoDoPuzzle(puzzle)
  if (doPiano?.forma === 'piano') return `${certosNoProgresso(progresso, doPiano.resposta.length)} de ${doPiano.resposta.length} notas da melodia seguidas, ${notaNoProgresso(progresso).tocadas} tocadas`
  if (combinacaoDoPuzzle(puzzle) !== null) return progresso.erros === 0 ? 'Ainda não abriu' : progresso.erros === 1 ? 'Ainda não abriu · 1 erro' : `Ainda não abriu · ${progresso.erros} erros`
  const { postos, total } = contagemDoPuzzle(puzzle, progresso)
  const erros = progresso.erros === 0 ? '' : progresso.erros === 1 ? ' · 1 erro' : ` · ${progresso.erros} erros`
  const doBarco = barcoDoPuzzle(puzzle)
  const nome = doBarco === null ? 'encaixes' : doBarco.modo === 'reparar' ? 'consertos' : 'melhorias'
  return `${postos} de ${total} ${nome}${erros}`
}

/**
 * O PUZZLE do desafio na ficha (plano dos puzzles, P6): o resumo, o progresso
 * do mapa, a porta ligada, "Abrir editor" (a tela cheia) e "Zerar progresso".
 */
export function PainelDoPuzzle({ pinId, porta, minigame }: Pick<MinigameControlsProps, 'pinId' | 'porta'> & { minigame: MinigamePuzzle }) {
  const { puzzle } = minigame
  const desafio = useMapStore((estado) => desafiosDo(estado.map).find((candidato) => candidato.id === pinId))
  const progresso = desafio?.progressoDoPuzzle
  const [confirmarZerar, setConfirmarZerar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const portaId = useId()
  const ehPorta = puzzleAbrePorta(puzzle)
  const zerado = progresso === undefined || (progresso.resolvido === null && progresso.erros === 0 && !progresso.trocaFeita && pecasPostas(progresso).length === 0)
  const zerar = () => {
    if (!confirmarZerar) {
      setConfirmarZerar(true)
      return
    }
    setConfirmarZerar(false)
    if (progresso === undefined) return
    // As peças postas voltam a quem pôs ANTES de o progresso recomeçar (a P7 liga a devolução).
    const terminarTroca = comecarTroca(useAdventureStore.getState)
    devolverAsPecas(pinId, pecasPostas(progresso))
      .then(() => {
        const novo = { ...progressoInicial(puzzle), rev: progresso.rev + 1 }
        useMapStore.getState().applyPlayerChange((map) => mapaComProgressoDoPuzzle(map, pinId, novo))
        terminarTroca()
        setErro(null)
      })
      .catch((causa: unknown) => setErro(causa instanceof Error ? causa.message : String(causa)))
  }
  const versaoNova = minigame.versao > VERSAO_DO_PUZZLE || mecanicaDesconhecida(puzzle)
  const combinacao = combinacaoDoPuzzle(puzzle)
  const giratorias = giratoriasDoPuzzle(puzzle)
  const interruptores = interruptoresDoPuzzle(puzzle)
  const mistura = misturaDoPuzzle(puzzle)
  const minimo = mistura === null ? null : passosMinimos(mistura)
  const camadas = camadasDoPuzzle(puzzle)
  const deslizantes = deslizantesDoPuzzle(puzzle)
  const sombraProjetada = sombraDoPuzzle(puzzle)
  const caixaDaBolinha = bolinhaDoPuzzle(puzzle)
  const minimoDaCaixa = caixaDaBolinha === null ? null : minimoDeInclinacoes(labirintoDaBolinha(caixaDaBolinha), caixaDaBolinha.aoCair)
  const gradeDeLuz = espelhosDoPuzzle(puzzle)
  const painelDosFios = fiosDoPuzzle(puzzle)
  const caixaDeMusica = caixaDeMusicaDoPuzzle(puzzle)
  const daSala = estatuasDoPuzzle(puzzle)
  const daMesaDeXadrez = xadrezDoPuzzle(puzzle)
  const barco = barcoDoPuzzle(puzzle)
  const linhas: readonly { rotulo: string; valor: string }[] = barco !== null ? [
    // O barco: o que está por fazer e o que o grupo precisa achar (o jogador só vê as partes que conhece).
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DO_BARCO}: ${textoDoBarco(barco)}` },
    { rotulo: 'Materiais', valor: textoDosMateriais(barco) },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : daMesaDeXadrez !== null ? [
    // O xadrez: o tabuleiro e o objetivo (o jogador vê o tabuleiro inteiro; a solução fica com o mestre).
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DO_XADREZ}: ${textoDoTabuleiroDoXadrez(daMesaDeXadrez)}` },
    { rotulo: 'Objetivo', valor: NOME_DO_OBJETIVO_DO_XADREZ[daMesaDeXadrez.objetivo] },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : daSala !== null ? [
    // As estátuas: a sala e a regra de puxar (o jogador vê a sala inteira).
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    // No mapa (01/12): a sala da tela não vale; as estátuas e as marcas são objetos da cena.
    { rotulo: 'Mecânica', valor: daSala.noMapa === undefined ? `${NOME_DAS_ESTATUAS}: ${textoDaSala(daSala)}` : `${NOME_DAS_ESTATUAS} no mapa: ${daSala.noMapa.estatuas.length} ${daSala.noMapa.estatuas.length === 1 ? 'estátua' : 'estátuas'}, ${daSala.noMapa.marcas.length} ${daSala.noMapa.marcas.length === 1 ? 'marca' : 'marcas'}` },
    { rotulo: 'Regra', valor: daSala.puxar ? 'Empurrar e puxar' : 'Só empurrar (com espaço atrás)' },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : caixaDeMusica !== null ? [
    // A caixa de música: o mestre lê a melodia por extenso (o jogador só tem a partitura, se ela estiver na tampa).
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DA_CAIXA_DE_MUSICA}: ${textoDaMelodia(caixaDeMusica)}` },
    { rotulo: 'Melodia', valor: melodiaEmNotas(gradeDaCaixa(caixaDeMusica).melodia, gradeDaCaixa(caixaDeMusica).escala) },
    { rotulo: 'Partitura', valor: caixaDeMusica.partituraNaTampa ? `Na tampa, ${caixaDeMusica.nomesDasNotas ? 'com' : 'sem'} os nomes das notas` : 'Fora da caixa: entregue de outro jeito' },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : painelDosFios !== null ? [
    // Os fios: o visual do quadro é o do painel, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DOS_FIOS}: ${textoDaPlaca(painelDosFios)}` },
    { rotulo: 'Solução', valor: textoDaConferenciaDosFios(painelDosFios) },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : gradeDeLuz !== null ? [
    // Os espelhos: o visual do quadro é o da grade, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DOS_ESPELHOS}: ${textoDoTabuleiroDeLuz(gradeDeLuz)}` },
    { rotulo: 'Solução', valor: textoDaConferencia(gradeDeLuz) },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : caixaDaBolinha !== null ? [
    // O labirinto da bolinha: o visual do quadro é o da caixa, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DA_BOLINHA}: ${textoDoLabirinto(caixaDaBolinha)}` },
    { rotulo: 'Mínimo', valor: minimoDaCaixa === null ? 'Sem saída alcançável' : textoDasInclinacoes(minimoDaCaixa) },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : sombraProjetada !== null ? [
    // A sombra projetada: o visual do quadro é o dela, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DA_SOMBRA}: ${sombraProjetada.pecas === 1 ? '1 recorte' : `${sombraProjetada.pecas} recortes`} de ${NOME_DO_MATERIAL_DA_SOMBRA[sombraProjetada.material].toLowerCase()}, ${sombraProjetada.luzMove ? 'o lampião corre' : 'o lampião parado'}` },
    { rotulo: 'Figura', valor: sombraProjetada.figura === 'imagem' ? (sombraProjetada.imagem === null ? 'Imagem própria (ainda por escolher)' : 'Imagem própria') : NOME_DA_FIGURA_DA_SOMBRA[sombraProjetada.figura] },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : deslizantes !== null ? [
    // O tabuleiro deslizante: o visual do quadro é o dele, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DAS_DESLIZANTES}: ${deslizantes.lado} x ${deslizantes.lado} em ${NOME_DO_MATERIAL_DAS_DESLIZANTES[deslizantes.material].toLowerCase()}, ${NOME_DO_MODO_DAS_DESLIZANTES[deslizantes.modo].toLowerCase()}` },
    ...(deslizantes.modo === 'figura' ? [{ rotulo: 'Figura', valor: deslizantes.figura === 'imagem' ? (deslizantes.imagem === null ? 'Imagem própria (ainda por escolher)' : 'Imagem própria') : NOME_DA_FIGURA_DAS_DESLIZANTES[deslizantes.figura] }] : []),
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : camadas !== null ? [
    // A mesa de luz: o visual do quadro é o dela, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Figura', valor: camadas.figura === 'codigo' ? `${NOME_DA_FIGURA.codigo}: ${camadas.codigo}` : camadas.figura === 'imagem' ? (camadas.imagem === null ? 'Imagem própria (ainda por escolher)' : 'Imagem própria') : NOME_DA_FIGURA[camadas.figura] },
    { rotulo: 'Mecânica', valor: `${NOME_DAS_CAMADAS}: ${quantasLaminas(puzzle)} lâminas de ${NOME_DO_MATERIAL_DAS_CAMADAS[camadas.material].toLowerCase()}${camadas.rotacaoImporta ? ', o giro importa' : ''}${camadas.ordemImporta ? ', a ordem importa' : ''}` },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : mistura !== null ? [
    // A bancada da mistura: o visual do quadro é o dela, sem troca de peso.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DA_MISTURA}: ${NOME_DO_MODO[mistura.modo].toLowerCase()}, ${mistura.recipientes.length} recipientes (${mistura.recipientes.map((r) => `${r.capacidade} L`).join(', ')})${mistura.fonte ? ', com torneira' : ''}` },
    { rotulo: 'Mínimo', valor: minimo === null ? 'Sem solução' : `${minimo} passos` },
    { rotulo: 'Errar', valor: NOME_DO_AO_ERRAR[mistura.aoErrar] },
  ] : interruptores !== null ? [
    // O painel de lampiões: o visual do quadro é o dele, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Mecânica', valor: `${NOME_DOS_INTERRUPTORES}: ${interruptores.quantos} lampiões na chapa de ${NOME_DO_MATERIAL_DO_PAINEL[interruptores.material].toLowerCase()}, cada alavanca vira: ${NOME_DA_LIGACAO[interruptores.ligacao].toLowerCase()}` },
    { rotulo: 'Objetivo', valor: interruptores.objetivo === 'todas' ? NOME_DO_OBJETIVO.todas : `${NOME_DO_OBJETIVO.desenho} (${interruptores.desenhoNoPainel ? 'na plaqueta do painel' : 'só com você'})` },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : giratorias !== null ? [
    // O medalhão: o visual do quadro é o dele, sem troca de peso e sem castigo.
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Desenho', valor: giratorias.desenho === 'cena' ? `Cena em relevo: ${NOME_DA_CENA[giratorias.cena]}` : giratorias.desenho === 'imagem' ? 'Imagem própria' : 'Símbolos sob a marca' },
    { rotulo: 'Mecânica', valor: `${NOME_DAS_GIRATORIAS}: ${giratorias.aneis} anéis de ${NOME_DO_MATERIAL[giratorias.material].toLowerCase()}${giratorias.vizinhas ? ', cada um leva os do lado' : ''}` },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ] : [
    { rotulo: 'Nome para o jogador', valor: puzzle.nomePublico.trim() === '' ? 'Sem título' : puzzle.nomePublico },
    { rotulo: 'Visual', valor: textoDoVisual(puzzle.visual) },
    ...(combinacao !== null
      ? [{ rotulo: 'Mecânica', valor: combinacao.forma === 'piano' ? `Piano, a melodia: ${combinacao.resposta.length === 0 ? 'vazia' : melodiaDoPianoEmNotas(combinacao.resposta, combinacao.bemois)}` : `Combinação: ${NOME_DA_COMBINACAO[combinacao.forma].toLowerCase()}` }]
      : [
          { rotulo: 'Regra', valor: TEXTO_DA_REGRA[puzzle.regra] },
          { rotulo: 'Encaixes', valor: textoDosEncaixes(puzzle.encaixes) },
        ]),
    { rotulo: 'Troca de peso', valor: puzzle.troca === null ? 'Sem troca' : `A bandeja pede ${puzzle.troca.peso}` },
    { rotulo: 'Ao resolver', valor: textoDoDesfecho(puzzle.desfecho, ehPorta) },
    { rotulo: 'Castigo', valor: textoDoCastigo(puzzle.castigo) },
    { rotulo: 'Progresso', valor: textoDoProgresso(puzzle, progresso) },
  ]
  const portaAtual = porta.value !== null && porta.options.some((opcao) => opcao.id === porta.value) ? porta.value : ''
  return (
    <fieldset className="lb-minigame__grupo">
      <legend className="lb-label">{puzzle.nome}</legend>
      {versaoNova && (
        <p className="lb-minigame__aviso" role="alert">
          {TEXTO_DA_RECUSA.versao_nova}
        </p>
      )}
      <div className="lb-minigame__grade">
        <dl className="lb-minigame__medidas">
          {linhas.map((linha) => (
            <div key={linha.rotulo} className="lb-minigame__medida">
              <dt>{linha.rotulo}</dt>
              <dd className="lb-minigame__valor">{linha.valor}</dd>
            </div>
          ))}
        </dl>
      </div>
      {desafio !== undefined && !versaoNova && (
        <button type="button" className="lb-btn" onClick={() => useEditorDoPuzzleStore.getState().abrir({ tipo: 'copia', desafioId: pinId })}>
          Abrir editor
        </button>
      )}
      {ehPorta && puzzle.desfecho.abrePorta && (
        <>
          <label className="lb-label" htmlFor={portaId}>
            Abre a porta
          </label>
          <select id={portaId} className="lb-input" value={portaAtual} disabled={porta.options.length === 0} onChange={(event) => porta.onChange(event.target.value === '' ? null : event.target.value)}>
            <option value="">Nenhuma</option>
            {porta.options.map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.label}
              </option>
            ))}
          </select>
          <span className="lb-label">{porta.options.length === 0 ? 'Ponha uma porta no mapa para o puzzle abrir.' : 'Abre para todos quando o puzzle cede.'}</span>
        </>
      )}
      {desafio !== undefined && <BarcoDoMapa desafioId={pinId} puzzle={puzzle} />}
      {desafio !== undefined && !zerado && (
        <button type="button" className="lb-btn" onClick={zerar} onBlur={() => setConfirmarZerar(false)}>
          {confirmarZerar ? 'Zerar mesmo? As peças voltam a quem pôs' : 'Zerar progresso'}
        </button>
      )}
      {erro !== null && (
        <p className="lb-minigame__aviso" role="alert">
          {erro}
        </p>
      )}
      <span className="lb-label">O jogador encosta no selo e examina.</span>
    </fieldset>
  )
}
