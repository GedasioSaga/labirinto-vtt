import { useEffect, useMemo, useState } from 'react'
import { Botao } from '../grimorio/Botao'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { desafiosDo } from '../../lib/desafios'
import { ArteSvg } from '../../puzzles/arte/ArteSvg'
import { desenhoDoModelo } from '../../puzzles/arte/modelos'
import { urlDaMiniatura } from '../../puzzles/maquinas/imagens'
import { situacaoDaCopia, type SituacaoDaCopia } from '../../puzzles/meusPuzzles'
import { puzzleDoModelo } from '../../puzzles/padroes'
import { urlDaBase, urlDoDisco } from '../../puzzles/giratorias/arte'
import { giratoriasDoPuzzle } from '../../puzzles/giratorias/giratorias'
import { urlDaBaseDoPainel } from '../../puzzles/interruptores/arte'
import { alvoDosInterruptores, interruptoresDoPuzzle } from '../../puzzles/interruptores/interruptores'
import { PainelDeInterruptores } from '../../puzzles/interruptores/PainelDeInterruptores'
import { urlDaBaseDaCooperacao } from '../../puzzles/cooperacao/arte'
import { cooperacaoDoPuzzle, cooperacaoNaVista } from '../../puzzles/cooperacao/cooperacao'
import { PainelDaCooperacao } from '../../puzzles/cooperacao/PainelDaCooperacao'
import { urlDoSvgDoPainel } from '../../puzzles/relevo/miniatura'
import { ALTURA_DO_QUADRO, CAIXA, LARGURA_DO_QUADRO, urlDaCaixa, urlDaMesaDaBolinha } from '../../puzzles/bolinha/arte'
import { bolinhaDoPuzzle, labirintoDaBolinha } from '../../puzzles/bolinha/bolinha'
import { urlDaBaseDaSombra } from '../../puzzles/sombra/arte'
import { urlDaBaseDosEspelhos } from '../../puzzles/espelhos/arte'
import { espelhosDoPuzzle, espelhosNaVista } from '../../puzzles/espelhos/espelhos'
import { PainelDosEspelhos } from '../../puzzles/espelhos/ParedeDosEspelhos'
import { urlDaBaseDosFios } from '../../puzzles/fios/arte'
import { fiosDoPuzzle, fiosNaVista } from '../../puzzles/fios/fios'
import { PainelDosFios } from '../../puzzles/fios/PainelDosFios'
import { urlDaCaixaDeMusica } from '../../puzzles/caixaDeMusica/arte'
import { caixaDeMusicaDoPuzzle, caixaDeMusicaNaVista } from '../../puzzles/caixaDeMusica/caixaDeMusica'
import { PainelDaCaixaDeMusica } from '../../puzzles/caixaDeMusica/PainelDaCaixaDeMusica'
import { SalaDasEstatuas, URL_DO_FUNDO_DAS_ESTATUAS } from '../../puzzles/estatuas/SalaDasEstatuas'
import { estatuasDoPuzzle, estatuasNaVista } from '../../puzzles/estatuas/estatuas'
import { urlDosOlhares } from '../../puzzles/olhares/imagens'
import { olharesDoPuzzle } from '../../puzzles/olhares/olhares'
import { balancaDoPuzzle } from '../../puzzles/balanca/balanca'
import { urlDaBalanca } from '../../puzzles/balanca/imagens'
import { barcoDoPuzzle } from '../../puzzles/barco/barco'
import { urlDoBarco } from '../../puzzles/barco/imagens'
import { TabuleiroDoXadrez, urlDoFundoDoXadrez } from '../../puzzles/xadrez/TabuleiroDoXadrez'
import { xadrezDoPuzzle, xadrezNaVista } from '../../puzzles/xadrez/xadrez'
import { NOTAS_DA_ESCALA } from '../../puzzles/caixaDeMusica/musica'
import { sombraDoPuzzle } from '../../puzzles/sombra/sombra'
import { ehDeMaquina, type IdDaPecaDesenhada, type MinigamePuzzle, type ModeloDePuzzle, type Puzzle } from '../../puzzles/tipos'
import { lerOAcervoSeFaltar } from '../../stores/acervoDeItensStore'
import { useDesafiosStore } from '../../stores/desafiosStore'
import { useMapStore } from '../../stores/mapStore'
import { useMeusPuzzlesStore } from '../../stores/meusPuzzlesStore'
import { useEditorDoPuzzleStore } from './editorDoPuzzleStore'
import { usePecasDoEditor } from './pecasDoEditor'
import './editorDoPuzzle.css'

/**
 * MEUS PUZZLES na aba Puzzles da página Jogos (protótipo aprovado, aba "Meus
 * puzzles"): os modelos do mestre, que valem para qualquer mapa e campanha.
 * "Pôr aqui" põe uma cópia própria neste mapa; mexer na cópia não muda o
 * modelo, e salvar o modelo não muda as cópias.
 */

const TEXTO_DA_SITUACAO: Readonly<Record<SituacaoDaCopia, string>> = {
  feitaAqui: 'feito aqui',
  modeloApagado: 'o modelo foi apagado; a cópia continua',
  igual: 'igual ao modelo',
  mudadaAqui: 'mudada só aqui',
  modeloMudou: 'o modelo mudou depois',
}

/** A situação da cópia de um lugar, para a linha da lista: "cópia de “Fonte”, mudada só aqui". */
export function textoDaCopia(minigame: MinigamePuzzle, modelos: readonly ModeloDePuzzle[]): string {
  const situacao = situacaoDaCopia(minigame, modelos)
  if (situacao === 'feitaAqui' || situacao === 'modeloApagado') return TEXTO_DA_SITUACAO[situacao]
  const modelo = modelos.find((candidato) => candidato.id === minigame.modeloId)
  return `cópia de “${modelo?.puzzle.nome ?? ''}”, ${TEXTO_DA_SITUACAO[situacao]}`
}

/** As peças desenhadas que já estão no acervo, para o modelo novo já nascer com as peças certas. */
export function usePecasLigadas(): Partial<Record<IdDaPecaDesenhada, string>> {
  const { biblioteca } = usePecasDoEditor()
  return useMemo(() => {
    const ligadas: Partial<Record<IdDaPecaDesenhada, string>> = {}
    for (const peca of biblioteca) if (peca.desenhada !== null && peca.noAcervo) ligadas[peca.desenhada] = peca.itemId
    return ligadas
  }, [biblioteca])
}

export function MeusPuzzles() {
  const modelos = useMeusPuzzlesStore((estado) => estado.modelos)
  const aviso = useMeusPuzzlesStore((estado) => estado.aviso)
  const podeGravar = useMeusPuzzlesStore((estado) => estado.podeGravar)
  const map = useMapStore((estado) => estado.map)
  const ligadas = usePecasLigadas()
  const [confirmarApagar, setConfirmarApagar] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    void useMeusPuzzlesStore.getState().recarregar()
    lerOAcervoSeFaltar()
  }, [])

  const lugares = (modeloId: string) => desafiosDo(map).filter((desafio) => desafio.minigame.jogo === 'puzzle' && desafio.minigame.modeloId === modeloId).length
  const montarNovo = () => useEditorDoPuzzleStore.getState().abrir({ tipo: 'rascunho', puzzle: puzzleDoModelo('fonte', ligadas) })
  const porAqui = (modelo: ModeloDePuzzle) => {
    const id = useMeusPuzzlesStore.getState().porNoLugar(modelo.id)
    // A ficha abre já pedindo o lugar: o puzzle precisa de um ponto ou de um objeto para o jogador encostar.
    if (id !== null) {
      useDesafiosStore.getState().abrir(id)
      useDesafiosStore.getState().marcar(id, 'ponto')
    }
  }
  const apagar = (modelo: ModeloDePuzzle) => {
    if (confirmarApagar !== modelo.id) {
      setConfirmarApagar(modelo.id)
      return
    }
    setConfirmarApagar(null)
    useMeusPuzzlesStore
      .getState()
      .apagarModelo(modelo.id)
      .catch((causa: unknown) => setErro(causa instanceof Error ? causa.message : String(causa)))
  }

  return (
    <>
      <h3 className="mg-secao">
        Meus puzzles <small>{modelos.length}</small>
      </h3>
      <p className="pzm-intro">Cada puzzle salvo vira um modelo seu. “Pôr aqui” põe uma cópia própria neste mapa: mexer na cópia não muda o modelo.</p>
      {aviso !== null && (
        <p className="pzm-aviso" role="alert">
          {aviso}
        </p>
      )}
      {erro !== null && (
        <p className="pzm-aviso" role="alert">
          {erro}
        </p>
      )}
      {modelos.length === 0 ? (
        <p className="mg-vazio">{podeGravar ? 'Nenhum puzzle salvo. Monte um e use “Salvar nos meus puzzles”.' : 'Meus puzzles mora no disco do app: aqui fora dele, a lista fica vazia.'}</p>
      ) : (
        <ul className="pzm-lista">
          {modelos.map((modelo) => {
            const n = lugares(modelo.id)
            return (
              <li key={modelo.id} className="pzm-cartao">
                <MiniaturaDoPuzzle puzzle={modelo.puzzle} prefixo={`pzm-${modelo.id}`} />
                <div className="pzm-cartao__corpo">
                  <span className="pzm-cartao__nome">{modelo.puzzle.nome}</span>
                  <span className="mg-linha__tags">
                    <span className="mg-tag">{modelo.puzzle.encaixes.length === 1 ? '1 encaixe' : `${modelo.puzzle.encaixes.length} encaixes`}</span>
                    <span className="mg-tag mg-tag--latao">{n === 0 ? 'em nenhum lugar deste mapa' : n === 1 ? 'em 1 lugar deste mapa' : `em ${n} lugares deste mapa`}</span>
                  </span>
                </div>
                <div className="pzm-cartao__acoes">
                  <Botao tamanho="p" onClick={() => useEditorDoPuzzleStore.getState().abrir({ tipo: 'modelo', modeloId: modelo.id })}>
                    Editar modelo
                  </Botao>
                  <Botao variante="latao" tamanho="p" onClick={() => porAqui(modelo)}>
                    Pôr aqui
                  </Botao>
                  {podeGravar && (
                    <Botao variante="perigo" tamanho="p" onClick={() => apagar(modelo)} onBlur={() => setConfirmarApagar(null)}>
                      {confirmarApagar === modelo.id ? 'Apagar mesmo?' : 'Apagar'}
                    </Botao>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <div className="mg-nota-pe">
        <Botao variante="latao" largo onClick={montarNovo}>
          Montar um puzzle novo
        </Botao>
      </div>
    </>
  )
}

/** A arte do puzzle em miniatura, com os encaixes como pontos (o `cartao-mp__arte` do v2). */
export function MiniaturaDoPuzzle({ puzzle, prefixo }: { puzzle: Puzzle; prefixo: string }) {
  const resolver = useImagemDaMesa()
  const { visual } = puzzle
  const arte = useMemo(() => (visual.tipo === 'modelo' && !ehDeMaquina(visual.modelo) ? desenhoDoModelo({ ...visual, modelo: visual.modelo }, prefixo) : null), [visual, prefixo])
  // O painel em relevo: a cena em SVG (o navegador desenha no tamanho da miniatura), ou a imagem do mestre.
  const src = visual.tipo === 'modelo' ? (ehDeMaquina(visual.modelo) ? urlDaMiniatura(visual.modelo) : null) : visual.tipo === 'imagem' ? resolver(visual.imagem) : visual.tipo === 'relevo' ? (visual.cena !== null ? urlDoSvgDoPainel(visual.cena, visual.metal) : resolver(visual.imagem)) : null
  // Os interruptores: o painel com os lampiões como o objetivo pede, no lugar do visual (que o painel não usa).
  const interruptores = interruptoresDoPuzzle(puzzle)
  if (interruptores !== null) {
    const desenho = interruptores.objetivo === 'desenho' && interruptores.desenhoNoPainel ? interruptores.desenho : null
    const vista = { material: interruptores.material, luzes: alvoDosInterruptores(interruptores), objetivo: interruptores.objetivo, desenho, controle: interruptores.controle ?? 'alavanca' }
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBaseDoPainel(interruptores.material, interruptores.quantos, desenho, interruptores.controle)} alt="" draggable={false} />
        <PainelDeInterruptores interruptores={vista} resolvido={false} />
      </span>
    )
  }
  // A cooperação: os pontos na chapa, todos acesos (como fica quando todos acionam juntos).
  const cooperacao = cooperacaoDoPuzzle(puzzle)
  if (cooperacao !== null) {
    const vista = cooperacaoNaVista(cooperacao, { resolvido: null }, undefined, null)
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBaseDaCooperacao(cooperacao.material, cooperacao.pontos.map((ponto) => ponto.arte))} alt="" draggable={false} />
        <PainelDaCooperacao cooperacao={vista} resolvido />
      </span>
    )
  }
  // O xadrez: o tabuleiro como o jogador o encontra, na mesa.
  const daMesa = xadrezDoPuzzle(puzzle)
  if (daMesa !== null) {
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDoFundoDoXadrez(daMesa.acabamento)} alt="" draggable={false} />
        <TabuleiroDoXadrez xadrez={xadrezNaVista(daMesa, undefined)} resolvido={false} miniatura />
      </span>
    )
  }
  // A Balança: a foto dela com os pratos presos.
  const balanca = balancaDoPuzzle(puzzle)
  if (balanca !== null) {
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBalanca(balanca.material, 'mini')} alt="" draggable={false} />
      </span>
    )
  }
  // O barco no estaleiro: a foto dele fora da água.
  const barco = barcoDoPuzzle(puzzle)
  if (barco !== null) {
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDoBarco(barco.barco, 'mini')} alt="" draggable={false} />
      </span>
    )
  }
  // Cada um vê uma parte: a foto do painel fechado (as teclas não se contam neste tamanho).
  const daParte = olharesDoPuzzle(puzzle)
  if (daParte !== null) {
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDosOlhares(daParte.material, 'mini')} alt="" draggable={false} />
      </span>
    )
  }
  // As estátuas: a galeria vista de cima, como o jogador a encontra.
  const daSala = estatuasDoPuzzle(puzzle)
  if (daSala !== null) {
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={URL_DO_FUNDO_DAS_ESTATUAS} alt="" draggable={false} />
        <SalaDasEstatuas estatuas={estatuasNaVista(daSala, undefined)} resolvido={false} miniatura />
      </span>
    )
  }
  // A caixa de música: a caixa aberta na mesa, com a partitura na tampa e o tambor como o jogador o encontra.
  const daCaixaDeMusica = caixaDeMusicaDoPuzzle(puzzle)
  if (daCaixaDeMusica !== null) {
    const caixa = caixaDeMusicaNaVista(daCaixaDeMusica, undefined)
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaCaixaDeMusica(caixa.material, caixa.passos, NOTAS_DA_ESCALA[caixa.escala].length, caixa.partitura !== null)} alt="" draggable={false} />
        <PainelDaCaixaDeMusica caixa={caixa} resolvido={false} miniatura />
      </span>
    )
  }
  // Os fios: a parede com o painel, e as peças (ou os terminais) como o jogador os encontra.
  const daPlaca = fiosDoPuzzle(puzzle)
  if (daPlaca !== null) {
    const painel = fiosNaVista(daPlaca, {})
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBaseDosFios(painel.lado, painel.modo, painel.material)} alt="" draggable={false} />
        <PainelDosFios fios={painel} resolvido={false} />
      </span>
    )
  }
  // Os espelhos: a parede com a grade, e as peças e o feixe como o jogador os encontra.
  const espelhos = espelhosDoPuzzle(puzzle)
  if (espelhos !== null) {
    const grade = espelhosNaVista(espelhos, {})
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBaseDosEspelhos(grade.lado, grade.material)} alt="" draggable={false} />
        <PainelDosEspelhos espelhos={grade} resolvido={false} />
      </span>
    )
  }
  // O labirinto da bolinha: a caixa sobre a mesa, no lugar do visual (que a caixa não usa).
  const bolinha = bolinhaDoPuzzle(puzzle)
  if (bolinha !== null) {
    const lugar = { left: `${(CAIXA.x / LARGURA_DO_QUADRO) * 100}%`, top: `${(CAIXA.y / ALTURA_DO_QUADRO) * 100}%`, width: `${(CAIXA.lado / LARGURA_DO_QUADRO) * 100}%`, height: `${(CAIXA.lado / ALTURA_DO_QUADRO) * 100}%` }
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaMesaDaBolinha()} alt="" draggable={false} />
        <img className="pzm-mini__caixa" style={lugar} src={urlDaCaixa(labirintoDaBolinha(bolinha), bolinha.material)} alt="" draggable={false} />
      </span>
    )
  }
  // A sombra projetada: a parede com a moldura e a bancada com os trilhos (os recortes e o bilhete são da camada da tela).
  const sombra = sombraDoPuzzle(puzzle)
  if (sombra !== null) {
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBaseDaSombra(sombra.pecas, sombra.luzMove)} alt="" draggable={false} />
      </span>
    )
  }
  // As peças giratórias: o medalhão fechado na parede, no lugar do visual (que o medalhão não usa).
  const giratorias = giratoriasDoPuzzle(puzzle)
  if (giratorias !== null) {
    const disco = giratorias.desenho === 'imagem' ? resolver(giratorias.imagem) : urlDoDisco(giratorias.desenho, giratorias.cena, giratorias.material, giratorias.aneis)
    return (
      <span className="pzm-mini" aria-hidden="true">
        <img className="pzm-mini__arte" src={urlDaBase(giratorias.material)} alt="" draggable={false} />
        {disco !== null && <img className="pzm-mini__disco" src={disco} alt="" draggable={false} />}
      </span>
    )
  }
  return (
    <span className="pzm-mini" aria-hidden="true">
      {arte !== null ? (
        <span className="pzm-mini__arte">
          <ArteSvg arte={arte} />
        </span>
      ) : src !== null ? (
        <img className="pzm-mini__arte" src={src} alt="" draggable={false} />
      ) : null}
      {puzzle.encaixes.map((encaixe) => (
        <span key={encaixe.id} className="pzm-mini__ponto" style={{ left: `${encaixe.x}%`, top: `${encaixe.y}%`, width: `${Math.max(4, encaixe.t * 0.6)}%` }} />
      ))}
    </span>
  )
}
