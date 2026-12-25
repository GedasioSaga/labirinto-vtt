import { createRoot } from 'react-dom/client'
import { ImagemDaMesa } from '../../ImagemDaMesa'
import { resolverComBase, URL_DA_MIDIA_NA_SALA, type ResolverDeImagem } from '../../../lib/midia'
import { giratoriasPadrao } from '../../../puzzles/giratorias/giratorias'
import { interruptoresPadrao } from '../../../puzzles/interruptores/interruptores'
import { cooperacaoPadrao } from '../../../puzzles/cooperacao/cooperacao'
import { puzzleDoModelo } from '../../../puzzles/padroes'
import { puzzleDoRelevo, visualDoRelevo } from '../../../puzzles/relevo/relevo'
import { CENAS_DO_RELEVO, METAIS_DO_RELEVO } from '../../../puzzles/tipos'
import { themeCss } from '../../../theme'
import { EditorDoPuzzleNaTela } from '../EditorDoPuzzle'
import { MiniaturaDoPuzzle } from '../MeusPuzzles'
import { MinigameControls } from '../../MinigameControls'
import { caixaDeMusicaPadrao } from '../../../puzzles/caixaDeMusica/caixaDeMusica'
import { estatuasPadrao } from '../../../puzzles/estatuas/estatuas'
import { olharesPadrao } from '../../../puzzles/olhares/olhares'
import { balancaPadrao } from '../../../puzzles/balanca/balanca'
import { POSICOES_PRONTAS } from '../../../puzzles/xadrez/prontas'
import { xadrezDaPronta, xadrezPadrao } from '../../../puzzles/xadrez/xadrez'
import { combinacaoPadrao } from '../../../puzzles/combinacao'
import { VERSAO_DO_PUZZLE, type Puzzle } from '../../../puzzles/tipos'
import { useEditorDoPuzzleStore } from '../editorDoPuzzleStore'

/**
 * VITRINE DO EDITOR DO PUZZLE — só para desenvolvimento e provas, fora do build
 * (não está nas entradas do vite.config.ts). Abre o editor num rascunho de
 * Painel em relevo, sem mapa nem disco: fora do app, as placas não gravam no
 * acervo (a lista mostra "indo para o acervo…").
 *
 *   npm run dev  ->  http://localhost:1420/src/components/puzzles/vitrine/vitrine.html
 *   ?cena=dragao (padrão) | cavaleiro | navio | leao | serpente | solELua   &metal=bronze | ferro | prata
 *   ?modelo=giratorias  o medalhão das peças giratórias (&desenho=simbolos)
 *   ?modelo=interruptores  o painel de lampiões (&ligacao=propria mostra a grade de quem vira quem)
 *   ?modelo=cooperacao  os dois pontos da cooperação (a Cripta e a Ponte)
 *   ?mestre=1  sem o editor: a miniatura de Meus puzzles e o painel do desafio do mestre
 *              (o da ficha em Jogos, sem mapa) das caixas de música e do piano
 */

const parametros = new URLSearchParams(location.search)

const estilo = document.createElement('style')
estilo.textContent = `${themeCss()}\nbody { font-family: var(--lb-font-sans); color: var(--lb-color-parchment); }`
document.head.append(estilo)

const daSala = resolverComBase(URL_DA_MIDIA_NA_SALA)
const resolverDaVitrine: ResolverDeImagem = (valor) => (typeof valor === 'string' && valor.startsWith('data:image/') ? valor : daSala(valor))

const cena = CENAS_DO_RELEVO.find((candidata) => candidata === parametros.get('cena')) ?? 'dragao'
const metal = METAIS_DO_RELEVO.find((candidato) => candidato === parametros.get('metal')) ?? 'bronze'
// ?modelo=fonte abre a Fonte, para comparar a abertura do editor sem o painel.
const puzzle = parametros.get('modelo') === 'fonte' ? puzzleDoModelo('fonte') : parametros.get('modelo') === 'giratorias' ? medalhao() : parametros.get('modelo') === 'interruptores' ? lampioes() : parametros.get('modelo') === 'cooperacao' ? doisLugares() : puzzleDoRelevo(visualDoRelevo(cena, metal), 4)

function medalhao() {
  const base = puzzleDoModelo('fonte')
  return { ...base, nomePublico: 'Medalhão do Dragão', encaixes: [], futuro: { ...giratoriasPadrao(424242), ...(parametros.get('desenho') === 'simbolos' ? { desenho: 'simbolos' as const } : {}) } }
}
function lampioes() {
  const base = puzzleDoModelo('fonte')
  const ligacao = parametros.get('ligacao') === 'propria' ? ('propria' as const) : ('vizinhos' as const)
  return { ...base, nomePublico: 'Lampiões da Cripta', encaixes: [], futuro: { ...interruptoresPadrao(777), ligacao, objetivo: 'desenho' as const, desenho: [true, false, true, false, true, false], ligados: [[1], [], [], [], [], []] } }
}
function doisLugares() {
  const base = puzzleDoModelo('fonte')
  return { ...base, nomePublico: 'Portão das Duas Salas', encaixes: [], futuro: { ...cooperacaoPadrao(), pontos: [{ arte: 'alavanca' as const, rotulo: 'Cripta' }, { arte: 'placa' as const, rotulo: 'Ponte' }] } }
}
useEditorDoPuzzleStore.getState().abrir({ tipo: 'rascunho', puzzle })

/** `?mestre=1`: o que o mestre vê fora do editor, para cada amostra (a miniatura e o painel do desafio, sem progresso). */
function AmostrasDoMestre() {
  const base = puzzleDoModelo('fonte')
  const amostras: Puzzle[] = [
    { ...base, nome: 'Caixa da Bailarina', nomePublico: 'Caixa da Bailarina', encaixes: [], futuro: caixaDeMusicaPadrao(2911) },
    { ...base, nome: 'Caixa do Faroleiro', nomePublico: 'Caixa do Faroleiro', encaixes: [], futuro: { ...caixaDeMusicaPadrao(2911), fabrica: 'farol', material: 'ebano', nomesDasNotas: false } },
    { ...base, nome: 'Caixa do Relojoeiro', nomePublico: 'Caixa do Relojoeiro', encaixes: [], futuro: { ...caixaDeMusicaPadrao(2911), fabrica: 'relojoeiro', partituraNaTampa: false } },
    { ...base, nome: 'Cofre da Tesouraria', nomePublico: 'Cofre da Tesouraria', encaixes: [], futuro: olharesPadrao() },
    { ...base, nome: 'Balança do Mercador', nomePublico: 'Balança do Mercador', encaixes: [], futuro: balancaPadrao() },
    { ...base, nome: 'Galeria das Estátuas', nomePublico: 'Galeria das Estátuas', encaixes: [], futuro: estatuasPadrao(2911) },
    { ...base, nome: 'Mesa do Estrategista', nomePublico: 'Mesa do Estrategista', encaixes: [], futuro: xadrezPadrao() },
    { ...base, nome: 'Ronda das Sentinelas', nomePublico: 'Ronda das Sentinelas', encaixes: [], futuro: xadrezDaPronta(POSICOES_PRONTAS.find((p) => p.id === 'ronda') ?? (POSICOES_PRONTAS[0] as (typeof POSICOES_PRONTAS)[number]), 'pedra') },
    { ...base, nome: 'Piano da Sala de Música', nomePublico: 'Piano da Sala de Música', encaixes: [], futuro: combinacaoPadrao('piano') },
  ]
  return (
    <main style={{ display: 'grid', gap: 24, padding: 16, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
      {amostras.map((amostra) => (
        <section key={amostra.nome} data-amostra={amostra.nome} style={{ display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 12, alignItems: 'start' }}>
          <div style={{ width: 220 }}>
            <MiniaturaDoPuzzle puzzle={amostra} prefixo={amostra.nome} />
          </div>
          <MinigameControls pinId="vitrine" minigame={{ jogo: 'puzzle', versao: VERSAO_DO_PUZZLE, npc: '', modeloId: null, puzzle: amostra }} onChange={() => undefined} porta={{ value: null, options: [], onChange: () => undefined }} aoVivo={null} naFicha />
        </section>
      ))}
    </main>
  )
}

const raiz = document.getElementById('raiz')
if (raiz !== null) {
  // Sem exports, o Fast Refresh recarrega a página inteira em vez de montar uma segunda raiz.
  if (Reflect.get(window, '__vitrineDoEditorMontada') === true) location.reload()
  else {
    Reflect.set(window, '__vitrineDoEditorMontada', true)
    createRoot(raiz).render(
      <ImagemDaMesa.Provider value={resolverDaVitrine}>
        {parametros.get('mestre') === '1' ? <AmostrasDoMestre /> : <EditorDoPuzzleNaTela />}
      </ImagemDaMesa.Provider>,
    )
  }
}
