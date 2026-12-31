import type { ReactNode } from 'react'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { ALERTA_DA_CENA_NA_TELA, ROTULO_ALERTA } from '../../lib/faccoes'
import { AmbienteDaCenaControls, resumoDoAmbiente, type AmbienteDaCenaControlsProps } from '../AmbienteDaCenaControls'
import { FloorLayersList, type FloorLayersListProps } from '../FloorLayersList'
import { FloorStyleControls, type FloorStyleControlsProps } from '../FloorStyleControls'
import { GridQuickToggles, TransparenteDosTelhados, type GridControlsProps } from '../GridControls'
import { LayersPanel, type LayersPanelProps } from '../LayersPanel'
import { TerritorioControls, type TerritorioControlsProps } from '../TerritorioControls'
import { Fichas } from '../grimorio/Ficha'
import { Nota } from '../grimorio/Nota'
import { AlavancasDoMapa, useResumoDasAlavancas } from './AlavancasDoMapa'
import { ChaveCliqueParaAndar } from './ChaveCliqueParaAndar'
import { NivelDaCenaEscolha } from '../vida/AlarmeNoCartao'
import { FurtividadeDaCena } from '../vida/FurtividadeDaCena'
import { AvisosDeUsoDaCena } from './AvisosDeUsoDaCena'
import { RastrosDaCena } from './RastrosDaCena'
import { CartaoDaAtmosfera } from '../atmosfera/CartaoDaAtmosfera'
import { FundoDaCena } from '../fundo/FundoDaCena'
import { VistaDoJogadorDaCena } from '../vista/VistaDoJogadorDaCena'
import { EpocaDaCena } from './EpocaDaCena'
import { EscolhaDoEstilo } from './EscolhaDoEstilo'
import { FichaDaPagina } from './FichaDaPagina'
import { TituloDaPagina } from './FolhaDoLivro'
import { GolpesDaCena } from '../batalha/GolpesDaCena'
import { BordasDoMapaControls } from '../bordas/BordasDoMapaControls'
import { FundoParaJogadores } from '../importarMapa/FundoParaJogadores'
import { CoberturasDaCena } from './CoberturasDaCena'
import { PrediosDaCena } from '../predio/PrediosDaCena'
import { CorpoNaTelaDaCena } from './CorpoNaTelaDaCena'
import { EfeitosNasFichasDaCena } from './EfeitosNasFichasDaCena'
import { FichasDaCena } from './FichasDaCena'
import { LigarVisualNovo } from './LigarVisualNovo'
import { SombrasDaCena } from './SombrasDaCena'

export interface PaginaCenaProps {
  mapName: string
  mapWidth: number
  mapHeight: number
  mapGrid: number
  /** Objetos do mapa (com a busca do Ctrl+K), Locais e Marcas: cada um já é a ficha dele. */
  objetos?: ReactNode
  /** O cartão "Fora do mapa" (28/12/2026), pronto: não desenha nada com tudo dentro da borda. */
  foraDoMapa?: ReactNode
  territorio?: TerritorioControlsProps
  floorStyle: FloorStyleControlsProps
  floorLayers?: FloorLayersListProps
  layers: LayersPanelProps
  grid: GridControlsProps
  /** Leitura do "Mapa vivo" da cena e quem abre o "Configurar cena" nessa seção; ausente, a linha não aparece. */
  mapaVivo?: MapaVivoDaCena
  /** "Ambiente da cena" (Luz L4c): tarde e noite desta cena; ausente, a ficha não aparece. */
  ambiente?: AmbienteDaCenaControlsProps
}

export interface MapaVivoDaCena {
  /** Alguma chave do Mapa vivo (Relevo, Nomes dos lugares, Nuvens) está ligada. */
  ligado: boolean
  onAbrir: () => void
}

/** "13 de 13 visíveis": quantas camadas da lista o mestre vê (conta pelo modelo, pelo ponto único). */
function resumoDasCamadas(layers: LayersPanelProps): string {
  const camadas = contextoDeCamadas(layers.camadas)
  const total = camadas.ordem.length
  return `${camadas.ordem.filter((id) => camadas.mestreVe(id)).length} de ${total} visíveis`
}

/**
 * Página Cena do livro do mestre (fatia 18): o que é da cena aberta, do que há
 * nela (Objetos do mapa, Locais, Marcas) ao jeito dela (Território, Chão do
 * mapa, Camadas), cada parte numa ficha recolhível do Grimório
 * com o resumo à vista. As fichas lembram aberta/fechada nas chaves de antes
 * (`lb-section:<id>`), nascem como nasciam e ficam na ordem de antes; dentro
 * delas, os mesmos controles. A página mostra tudo sempre, sem o "momento de mapa" que escondia
 * seções conforme a ferramenta: quem abriu o marcador Cena veio ver a cena.
 */
export function PaginaCena({ mapName, mapWidth, mapHeight, mapGrid, objetos, foraDoMapa, territorio, floorStyle, floorLayers, layers, grid, mapaVivo, ambiente }: PaginaCenaProps) {
  // Com o pincel do chão na mão a lista aparece mesmo sem peça: é nela que se vê onde a primeira pincelada cai.
  const temCamadasDoChao = floorLayers !== undefined && (floorLayers.floor.length > 0 || floorLayers.pincel !== undefined)
  const resumoDasAlavancas = useResumoDasAlavancas()
  return (
    <>
      <TituloDaPagina titulo="Esta cena" sub={`${mapName}, ${mapWidth} × ${mapHeight} casas de ${mapGrid} px`} />
      {/* O que ficou além da borda: é aviso, e lá embaixo ninguém o veria. */}
      {foraDoMapa}
      {/* VISUAL NOVO (22/12/2026): só no mapa de antes, enquanto faltar algum campo novo. */}
      <LigarVisualNovo />
      {/* Só leitura: as chaves moram no "Configurar cena", seção Mapa vivo, que o link abre. */}
      {mapaVivo !== undefined && (
        <div className="gr-paginas__mapa-vivo">
          <Nota ir={{ rotulo: 'Configurar', onClick: mapaVivo.onAbrir }}>Mapa vivo: {mapaVivo.ligado ? 'ligado' : 'desligado'}.</Nota>
        </div>
      )}
      {/* A ÉPOCA DA CENA (28/12/2026): no começo, porque muda por onde os outros painéis abrem. */}
      <EpocaDaCena />
      {/* O FUNDO DA CENA (26/12/2026): mar, campo, nuvens, túnel e os outros, atrás do mapa. No começo da página desde 27/12/2026:
          lá embaixo, depois das molduras, o dono não achava. */}
      <FundoDaCena />
      {/* A ATMOSFERA (31/12/2026): o clima inteiro num clique, logo depois do fundo: é o outro jeito de mudar a cara da cena. */}
      <CartaoDaAtmosfera />
      {/* CLICAR PARA ANDAR: a chave é desta cena e o mestre a mexe durante o jogo, então fica à vista, fora das fichas. */}
      <ChaveCliqueParaAndar />
      <div className="gr-paginas__vida">
        {/* R4.3: o nível da cena (Calmo, Atento, Caçada), da sessão. */}
        <NivelDaCenaEscolha />
        {/* R5.1: a furtividade do jogador nesta cena, desligada de fábrica. */}
        <FurtividadeDaCena />
        {/* RASTROS (mecânica 1): quem anda deixa pegadas que somem com o tempo, desligado de fábrica. */}
        <RastrosDaCena />
        {/* AVISO DE QUE DÁ PARA USAR (23/12/2026): o contorno e a seta em tudo que tem evento, desligado de fábrica. */}
        <AvisosDeUsoDaCena />
      </div>
      {/* Itens 33 e 34, 31 e 35 (22/12/2026): o que se vê em cima e em volta das fichas desta cena. */}
      <FichasDaCena />
      <EfeitosNasFichasDaCena />
      <GolpesDaCena />
      {/* O corpo na tela (24/12/2026; veio da página Grupo): da aventura toda, recolhido, com o que está ligado no resumo. */}
      <div className="gr-paginas gr-paginas__corpo">
        <CorpoNaTelaDaCena />
      </div>
      {/* A VISTA DO JOGADOR (item 10): o retrato do prédio e a abertura para o andar de baixo. */}
      <VistaDoJogadorDaCena />
      {/* A imagem de fundo do mestre também para os jogadores (item 27). */}
      <FundoParaJogadores />
      {/* ESTILO DO MAPA: também desta cena e também à vista, ao lado da chave de andar. */}
      <EscolhaDoEstilo />
      {/* O desenho do mapa (22/12/2026): sombras, bordas vivas e telhado e copa. */}
      <SombrasDaCena />
      <BordasDoMapaControls />
      <CoberturasDaCena />
      {/* PRÉDIO POR FORA (27/12/2026): só na cena que tem um. */}
      <PrediosDaCena />
      <div className="lb-zona gr-paginas">
        <Fichas>
          {objetos}
          {/* Nasce fechada (o mestre mexe nela durante o jogo) e antes do Chão do mapa, como antes; o resumo já diz o alerta. */}
          {territorio !== undefined && (
            <FichaDaPagina id="territorio" titulo="Território" icone="bandeira" padrao={false} resumo={ALERTA_DA_CENA_NA_TELA ? `Alerta ${ROTULO_ALERTA[territorio.alerta].toLowerCase()}` : undefined}>
              <TerritorioControls {...territorio} />
            </FichaDaPagina>
          )}
          {/* "Chão do mapa", não "Chão": o botão da ferramenta na barra já se chama "Chão". */}
          <FichaDaPagina id="floor" titulo="Chão do mapa" icone="chao" padrao resumo={floorStyle.style.strokeColor === null ? 'Sem contorno' : 'Com contorno'}>
            <FloorStyleControls {...floorStyle} />
          </FichaDaPagina>
          {/* Nasce fechada e só existe aberta (`lazy`): fechar a ficha desliga a prévia do período no mapa. */}
          {ambiente !== undefined && (
            <FichaDaPagina id="ambiente" titulo="Ambiente da cena" icone="luz" padrao={false} lazy resumo={resumoDoAmbiente(ambiente.cena)}>
              <AmbienteDaCenaControls {...ambiente} />
            </FichaDaPagina>
          )}
          {/* Automação dos acionáveis, fatia d2: todas as alavancas da cena e a frase de cada uma. Fechada de fábrica. */}
          <FichaDaPagina id="alavancas" titulo="Alavancas do mapa" icone="alavanca" padrao={false} lazy resumo={resumoDasAlavancas}>
            <AlavancasDoMapa />
          </FichaDaPagina>
          <FichaDaPagina id="layers" titulo="Camadas" icone="cenas" padrao resumo={resumoDasCamadas(layers)}>
            <LayersPanel
              {...layers}
              quickToggles={<GridQuickToggles {...grid} />}
              chao={
                temCamadasDoChao ? (
                  <>
                    <h3 className="lb-camadas__titulo-aninhado">Camadas do chão</h3>
                    <FloorLayersList {...floorLayers} />
                  </>
                ) : undefined
              }
              telhados={<TransparenteDosTelhados />}
            />
          </FichaDaPagina>
        </Fichas>
      </div>
    </>
  )
}
