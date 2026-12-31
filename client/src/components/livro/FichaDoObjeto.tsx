import { useId } from 'react'
import type { ConteudoDoObjeto, Prop } from '../../types/map'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { nomeDaCamada } from '../../lib/camadas/mover'
import { meioTermoLigado } from '../../lib/estiloDoMapa'
import { saiComTextura } from '../../lib/mobilia/desenhoDoMovel'
import { objetoPodeTapar, tapaVisaoEscolhida } from '../../lib/obstaculosDeObjeto'
import { passagemMacica } from '../../regras/abreEFecha/estado'
import { formaNoChao } from '../../lib/itemNoMapa'
import { objetoMetalico } from '../../lib/metalDoMapa'
import { useMapStore } from '../../stores/mapStore'
import { BarraNaFicha } from '../barraAPassagem/BarraAPassagem'
import { Toggle } from '../Toggle'
import { Essencial } from '../grimorio/Cartoes'
import { Fichas } from '../grimorio/Ficha'
import { ItemNoChaoControls, type ItemNoChaoControlsProps } from '../ItemNoMapaControls'
import { ItemTransformControls, type ItemTransformControlsProps } from '../ItemTransformControls'
import { materiaisAEscolher, materiaisDaPeca, nomeDaOpcao } from '../MaterialDaPeca'
import { MobiliaControls, type MobiliaControlsProps } from '../MobiliaControls'
import { PropPlayerControls, type PropPlayerControlsProps } from '../PropPlayerControls'
import { FichaLembrada, type FichaLembradaProps } from './FichaLembrada'
import { BrilhoESomDoObjetoFicha, resumoDoBrilhoESom } from './BrilhoESomDoObjetoFicha'
import { ColheitaDoObjetoFicha, resumoDaColheita } from './ColheitaDoObjetoFicha'
import { ConteudoDoObjetoFicha } from './ConteudoDoObjetoFicha'
import { GuardaItens } from './conteudo/GuardaItens'
import { ComportaDoObjetoFicha, resumoDaComporta } from './ComportaDoObjetoFicha'
import { MudaOMundoFicha } from './MudaOMundoFicha'
import { AoAcionarFicha } from './AoAcionarFicha'
import { gestoDoAcionavel } from '../../regras/automacao/nomes'
import { resumoDaSecao } from '../aoAcionar/rotulosDoAoAcionar'
import { objetoComLista, objetoMudaOMundo } from '../../regras/mundoQueMuda'
import { AlarmeDoObjetoFicha } from '../vida/AlarmeDoObjetoFicha'
import { resumoDoAlarme, SECAO_DO_ALARME } from '../vida/rotulosDoAlarme'
import { alarmeLigado, alcanceDoAlarme } from '../../regras/vida/alarme'
import { canhaoLigado, ehPecaDeCanhao, resolverCanhao } from '../../regras/canhao'
import { CanhaoDoObjetoFicha } from '../canhao/CanhaoDoObjetoFicha'
import { ehPecaDeMuralha } from '../../regras/muralha/geometria'
import { MuralhaDoObjeto, resumoDaMuralha } from '../muralha/MuralhaDoObjeto'
import { resumoDoCanhao, SECAO_DO_CANHAO } from '../canhao/rotulosDoCanhao'
import { ehRalo, raloPadrao } from '../../regras/ralo'
import { RaloDoObjetoFicha } from '../ralo/RaloDoObjetoFicha'
import { resumoDoRalo, SECAO_DO_RALO } from '../ralo/rotulosDoRalo'
import { ehComporta } from '../../lib/agua/comporta'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import { AbreEFechaDoObjeto, resumoDoAbreEFecha } from '../abreEFecha/AbreEFechaDoObjeto'
import { ehPlaca, modoDaPlaca, placaLigada } from '../../regras/placa/estado'
import { PlacaDoObjeto, resumoDaPlaca } from '../placa/PlacaDoObjeto'
import { abreSemJogo, conteudoDe, ehMovelQueGuarda, minigameLigado, mobiliaDoConteudo, resumoDoConteudo } from '../../lib/conteudoDoObjeto'
import { temSecaoDeColheita } from '../../regras/colheita/moveis'
import { DaquiSePilota, resumoDeOndeSePilota, temDaquiSePilota, useVeiculoDaCena } from '../veiculo/DaquiSePilota'
import { temVirarVeiculo, VirarVeiculo } from '../veiculo/VirarVeiculo'
import { ehMesaDeJogo } from '../../lib/mesasDeJogo'
import { JogosDeMesaNaFicha, useResumoDosJogosDeMesa } from '../jogosDeMesa/JogosDeMesaNaFicha'
import { AlquimiaDoObjetoFicha, ehMesaDeAlquimia, useResumoDaAlquimia } from './AlquimiaDoObjetoFicha'
import { CassinoDoObjetoFicha, pecaDoCassino, useResumoDoCassino } from './CassinoDoObjetoFicha'
import { aceitaPintura, corProntaDe, paletaDoObjeto, pinturaEmVigor } from '../../lib/mobilia/pinturaDoObjeto'
import { alturaDoObjeto } from '../../regras/sombra/alturas'
import { ehExtintor } from '../../regras/extintor'
import { ehQuadro } from '../../regras/quadro/estado'
import { ExtintorNaFicha, resumoDoExtintor } from '../extintor/ExtintorNaFicha'
import { QuadroNaFicha, resumoDoQuadroNaFicha } from '../quadroDeInvestigacao/QuadroNaFicha'
import { AlturaDaSombra } from '../sombra/AlturaDaSombra'
import { VideoDoObjetoFicha } from './VideoDoObjetoFicha'
import './fichaDoItem.css'

/** O resumo da seção fechada: o fechado com o minigame desligado diz isso antes ("Sem minigame · Vazio"). O cofre não tem minigame: só o que o mestre fechou ao jogador diz. */
function resumoDaFichaDeConteudo(prop: Prop, conteudo: ConteudoDoObjeto): string {
  const resumo = resumoDoConteudo(conteudo)
  if (conteudo.aberto !== undefined || minigameLigado(prop.conteudo)) return resumo
  const tipo = mobiliaDoConteudo(prop)
  if (tipo === null || !abreSemJogo(tipo, conteudo)) return `Sem minigame · ${resumo}`
  return conteudo.minigame === false ? `Só você abre · ${resumo}` : resumo
}

/*
 * FICHA DO OBJETO (fatia 16a do design consolidado; decisão 4.1: a gramática
 * da porta, sem perder controle). O essencial diz o que a peça É — Tipo, Vista
 * e Forma do móvel, ou o item no chão; a imagem solta não tem essencial — e as
 * fichas Aparência (só o móvel: Preencher, Cor, as cores da cama e Cor da
 * linha), No mapa (Rotação, Travado, Oculto no editor, Oculto para jogadores e,
 * desde 12/11/2026, "Barra a passagem", `lib/obstaculosDeObjeto.ts`;
 * a Camada mora no topo da ficha desde a fatia 8 das camadas, o resumo ainda a
 * diz) e Para os jogadores (rótulo e imagem; o item no chão não tem: a
 * imagem dele já é o que o jogador vê). "No mapa" nasce aberta: Travado e
 * Oculto são gestos de mesa e ficavam à vista, como na trava do token. Os
 * controles e os handlers são os de antes.
 */

/** Chave da escolha lembrada de cada ficha: a família `lb-section:<id>` das seções recolhíveis. */
const PREFIXO_LEMBRADO = 'lb-section:ficha-objeto-'

export interface FichaDoObjetoProps {
  prop: Prop
  mobilia: Omit<MobiliaControlsProps, 'prop'>
  /** Ligação do item no chão; ausente, o objeto de item cai no corpo do móvel, como antes. */
  itemNoChao?: Omit<ItemNoChaoControlsProps, 'item' | 'forma'>
  transform: Omit<ItemTransformControlsProps, 'title' | 'rotation' | 'locked' | 'hidden' | 'secret'>
  player: Omit<PropPlayerControlsProps, 'label' | 'showImage' | 'semArquivo'>
}

/** Ficha do objeto com a escolha lembrada: vale para todo objeto e entre sessões. */
function FichaDoObjetoLembrada(props: Omit<FichaLembradaProps, 'prefixo'>) {
  return <FichaLembrada prefixo={PREFIXO_LEMBRADO} {...props} />
}

function resumoDaAparencia(prop: Prop): string {
  const pintura = pinturaEmVigor(prop)
  if (pintura !== null) return corProntaDe(pintura, paletaDoObjeto(prop.mobilia))?.nome ?? 'Sua cor'
  // O móvel com textura (a peça nova sempre; os de antes com o Meio-Termo, fora da versão em linhas) tem material,
  // não cor livre nem "Preencher": o nome do material de cada lugar.
  if (prop.mobilia !== undefined && saiComTextura(prop, meioTermoLigado())) return materiaisDaPeca(prop, prop.mobilia).map(({ material }) => nomeDaOpcao(material)).join(', ')
  if (prop.mobiliaPreenchido === false) return 'Sem fundo'
  const corPropria = [prop.mobiliaCor, prop.mobiliaCorDaLinha, prop.mobiliaCorDoTravesseiro, prop.mobiliaCorDoCobertor].some((cor) => cor !== undefined)
  return corPropria ? 'Cor própria' : 'Padrão'
}

/**
 * A ficha Aparência tem o que mostrar? O desenho em linhas sempre tem (a "Cor da linha", no mínimo); o
 * móvel com textura, só com um lugar que seja escolha (`materiaisAEscolher`). Sem nenhum (a geladeira de
 * inox, o fogo, o muro de fogo, o moinho de torre), a seção não aparece: ficha vazia é controle morto.
 */
function aparenciaTemEscolha(prop: Prop): boolean {
  if (prop.mobilia === undefined) return false
  if (!saiComTextura(prop, meioTermoLigado()) || aceitaPintura(prop.mobilia, prop.mobiliaVersao)) return true
  return materiaisAEscolher(prop, prop.mobilia).length > 0
}

/** O que pesa no mapa, numa palavra: oculto e travado antes da camada (a escolhida, que o seletor do topo da ficha troca). */
function resumoNoMapa(prop: Prop, camada: string): string {
  if (prop.secret === true) return 'Oculto'
  if (prop.locked === true) return 'Travado'
  return camada
}

function resumoParaOsJogadores(prop: Prop): string {
  const rotulo = prop.playerLabel?.trim() ?? ''
  if (rotulo !== '') return rotulo
  if (prop.playerImage !== undefined) return 'Com imagem'
  return prop.mobilia !== undefined ? 'O desenho' : 'Só a silhueta'
}

export function FichaDoObjeto({ prop, mobilia, itemNoChao, transform, player }: FichaDoObjetoProps) {
  const veiculoDaCena = useVeiculoDaCena()
  const camada = useMapStore((state) => nomeDaCamada(state.map, contextoDeCamadas(state.map).camadaDe('objeto', prop)))
  // "Tapa a visão" (construções, 12/11/2026): direto à cena aberta (a mesma de onde a camada acima é lida), com um Ctrl+Z.
  const setPropTapaVisao = useMapStore((state) => state.setPropTapaVisao)
  // L7g: "Metálico" (o "Há metal ali?" do Passo de Tração), também direto à cena aberta, com um Ctrl+Z.
  const setPropMetalico = useMapStore((state) => state.setPropMetalico)
  const explicacaoDoMetalId = useId()
  const explicacaoDaVisaoId = useId()
  const ehItem = prop.item !== undefined
  // A mesma escolha de antes: o item no chão com a ligação montada mostra o item; o resto, o móvel (se for móvel).
  const item = ehItem && itemNoChao !== undefined ? prop.item : undefined
  const movel = item === undefined && prop.mobilia !== undefined
  const forma = formaNoChao(prop)
  const titulo = !ehItem ? 'Objeto' : forma === 'estrela' ? 'Estrela no chão' : 'Imagem no chão'
  const conteudoDoObjeto = ehItem ? null : conteudoDe(prop)
  const resumoDosJogosDeMesa = useResumoDosJogosDeMesa(prop.id)
  const resumoDaAlquimia = useResumoDaAlquimia(prop.id)
  const resumoDoCassino = useResumoDoCassino(prop.id)
  const doCassino = pecaDoCassino(prop)
  return (
    <section className="lb-ficha-do-objeto">
      {/* O título do bloco de antes, só para o leitor de tela: a cabeça já diz o tipo. */}
      {/* "Objeto" também no móvel desenhado (caça 12/11, E20: um nome só para a mesma coisa). */}
      <h2 className="gr-sr">{titulo}</h2>
      <Essencial>
        <BarraNaFicha
          prop={prop}
          onMostrar={() => {
            if (prop.hidden === true) transform.onHiddenChange?.(false)
            if (prop.secret === true) transform.onSecretChange?.(false)
          }}
        />
      </Essencial>
      {item !== undefined && itemNoChao !== undefined && (
        <Essencial>
          <ItemNoChaoControls item={item} forma={forma} {...itemNoChao} />
        </Essencial>
      )}
      {movel && (
        <Essencial>
          <MobiliaControls prop={prop} {...mobilia} parte="essencial" />
        </Essencial>
      )}
      <Fichas>
        {/* AO ACIONAR (automação, fatia d1, 19/12/2026): a lista de eventos que a alavanca, a válvula ou a roda roda sozinha.
            No alto, como o canhão: é para isto que a peça existe. */}
        {ehPlaca(prop) && (
          <FichaDoObjetoLembrada id="placa" titulo="Placa de pressão" icone="alavanca" padrao resumo={resumoDaPlaca(prop)}>
            <PlacaDoObjeto prop={prop} esconder={transform.onSecretChange} />
          </FichaDoObjetoLembrada>
        )}
        {objetoComLista(prop.mobilia) && (!ehPlaca(prop) || placaLigada(prop)) && (
          <FichaDoObjetoLembrada id="ao-acionar" titulo="Ao acionar" icone="alavanca" padrao resumo={resumoDaSecao(prop.automacao?.efeitos.length ?? 0)}>
            <AoAcionarFicha acionavel={{ tipo: 'objeto', id: prop.id }} gesto={gestoDoAcionavel(prop.mobilia)} enquanto={ehPlaca(prop) && modoDaPlaca(prop) === 'enquanto'} />
          </FichaDoObjetoLembrada>
        )}
        {/* O MUNDO QUE MUDA (ideia 8): alavanca, roda de válvula, painel e disjuntor trocam um estado da aventura. */}
        {objetoMudaOMundo(prop.mobilia) && (
          <FichaDoObjetoLembrada id="muda-o-mundo" titulo="Muda o mundo" icone="cadeado" padrao resumo={prop.mudaOMundo === undefined ? 'Nada' : 'Ligado'}>
            <MudaOMundoFicha alvo={{ tipo: 'objeto', id: prop.id }} />
          </FichaDoObjetoLembrada>
        )}
        {/* CANHÃO QUE ATIRA (ideia 18): só nos objetos-canhão do catálogo. No alto: é para isto que a peça existe. */}
        {ehPecaDeCanhao(prop.mobilia) && (
          <FichaDoObjetoLembrada id="canhao" titulo={SECAO_DO_CANHAO} icone="mira" padrao resumo={resumoDoCanhao(canhaoLigado(prop), prop.canhao === undefined ? '' : resolverCanhao(prop.canhao).nome, prop.canhao === undefined ? 0 : resolverCanhao(prop.canhao).max)}>
            <CanhaoDoObjetoFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* MURALHA COM ANDAR (31/12/2026): a altura em que se anda e onde o canhão fica. */}
        {ehPecaDeMuralha(prop.mobilia) && (
          <FichaDoObjetoLembrada id="muralha" titulo="Muralha" icone="parede" padrao resumo={resumoDaMuralha(prop)}>
            <MuralhaDoObjeto prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* VIRAR VEÍCULO (V3 dos veículos, 26/12/2026): o bote, o carro e as outras peças que andam (`regras/veiculo/corpo.ts`). */}
        {!ehItem && temVirarVeiculo(prop) && (
          <FichaDoObjetoLembrada id="veiculo" titulo="Veículo" icone="carroca" padrao resumo="Parado">
            <VirarVeiculo key={prop.id} prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* DAQUI SE PILOTA (V2 dos veículos, 26/12/2026): o timão ou o painel do mapa de dentro de um veículo. */}
        {!ehItem && temDaquiSePilota(prop, veiculoDaCena) && (
          <FichaDoObjetoLembrada id="pilotar" titulo="Pilotar" icone="carroca" padrao={prop.mobilia === 'timao'} resumo={resumoDeOndeSePilota(prop, veiculoDaCena)}>
            <DaquiSePilota prop={prop} veiculo={veiculoDaCena} />
          </FichaDoObjetoLembrada>
        )}
        {/* O QUE SE COLHE AQUI (ideia 5 do dono, 25/12/2026): a lista é do mestre; vazia, o objeto é só enfeite. */}
        {!ehItem && temSecaoDeColheita(prop) && (
          <FichaDoObjetoLembrada id="colheita" titulo="O que se colhe aqui" icone="joia" padrao resumo={resumoDaColheita(prop)}>
            <ColheitaDoObjetoFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* CONTEÚDO (baú, cofre, caixa, barril e os destroços deles, 15/11/2026): nasce aberta, como no protótipo. O móvel de escritório (29/12/2026) a tem com "Guarda itens". */}
        {!ehItem && (conteudoDoObjeto !== null || ehMovelQueGuarda(prop.mobilia)) && (
          <FichaDoObjetoLembrada id="conteudo" titulo="Conteúdo" icone="joia" padrao resumo={conteudoDoObjeto === null ? 'Não guarda itens' : resumoDaFichaDeConteudo(prop, conteudoDoObjeto)}>
            {ehMovelQueGuarda(prop.mobilia) && <GuardaItens prop={prop} />}
            {conteudoDoObjeto !== null && <ConteudoDoObjetoFicha prop={prop} />}
          </FichaDoObjetoLembrada>
        )}
        {/* QUADRO DE INVESTIGAÇÃO (29/12/2026): as fotos, os bilhetes e os cartões que o mestre prende e revela aos poucos. */}
        {!ehItem && ehQuadro(prop.mobilia) && (
          <FichaDoObjetoLembrada id="quadro" titulo="Quadro" icone="busca" padrao resumo={resumoDoQuadroNaFicha(prop)}>
            <QuadroNaFicha key={prop.id} prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* O EXTINTOR QUE APAGA (29/12/2026): cargas, alcance e o "Usar agora" do mestre. */}
        {!ehItem && ehExtintor(prop.mobilia) && (
          <FichaDoObjetoLembrada id="extintor" titulo="Extintor" icone="degelo" padrao resumo={resumoDoExtintor(prop)}>
            <ExtintorNaFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* MESA DE ALQUIMIA (23/12/2026, docs/design/alquimia/ENCAIXE.md): liga e desliga o preparo de poções nesta mesa. */}
        {ehMesaDeAlquimia(prop) && (
          <FichaDoObjetoLembrada id="alquimia" titulo="Alquimia" icone="mesa" padrao resumo={resumoDaAlquimia}>
            <AlquimiaDoObjetoFicha propId={prop.id} />
          </FichaDoObjetoLembrada>
        )}
        {/* CASSINO (26/12/2026, docs/planos/cassino-2026-12-26.md): a máquina e o balcão que se jogam. */}
        {doCassino !== null && (
          <FichaDoObjetoLembrada id="cassino" titulo="Cassino" icone="mesa" padrao resumo={resumoDoCassino}>
            <CassinoDoObjetoFicha propId={prop.id} peca={doCassino} />
          </FichaDoObjetoLembrada>
        )}
        {/* JOGOS DE MESA (09/12/2026, docs/design/jogos-de-mesa/PLANO.md): só nas mesas (`lib/mesasDeJogo.ts`). */}
        {ehMesaDeJogo(prop) && (
          <FichaDoObjetoLembrada id="jogos-de-mesa" titulo="Jogos de mesa" icone="mesa" padrao resumo={resumoDosJogosDeMesa}>
            <JogosDeMesaNaFicha propId={prop.id} />
          </FichaDoObjetoLembrada>
        )}
        {movel && aparenciaTemEscolha(prop) && (
          <FichaDoObjetoLembrada id="aparencia" titulo="Aparência" icone="imagem" padrao={false} resumo={resumoDaAparencia(prop)}>
            <MobiliaControls prop={prop} {...mobilia} parte="aparencia" />
          </FichaDoObjetoLembrada>
        )}
        <FichaDoObjetoLembrada id="no-mapa" titulo="No mapa" icone="cadeado" padrao resumo={resumoNoMapa(prop, camada)}>
          <ItemTransformControls
            title={titulo}
            semTitulo
            rotation={prop.rotation ?? 0}
            locked={prop.locked === true}
            hidden={prop.hidden === true}
            secret={prop.secret === true}
            {...transform}
          />
          {/* TAPA A VISÃO: só a construção (decisão do mestre de 12/11/2026) e o portão de rocha têm a chave. */}
          {objetoPodeTapar(prop) && (
            <div className="lb-field">
              <Toggle label="Tapa a visão" checked={tapaVisaoEscolhida(prop)} onChange={(tapa) => setPropTapaVisao(prop.id, tapa)} describedBy={explicacaoDaVisaoId} />
              <p id={explicacaoDaVisaoId} className="lb-field__hint">
                {passagemMacica(prop.mobilia)
                  ? 'Os jogadores não veem o que está atrás da pedra, como numa parede. Aberto, veem pelo vão. Escondido, ele não tapa nada.'
                  : 'Os jogadores não veem o que está atrás desta construção, como numa parede. Escondida, ela não tapa nada.'}
              </p>
            </div>
          )}
          {/* METÁLICO (L7g): o item no chão não mostra (ele é do jogador que o pega, não do mapa). */}
          {!ehItem && (
            <div className="lb-field">
              <Toggle label="Metálico" checked={objetoMetalico(prop)} onChange={(metalico) => setPropMetalico(prop.id, metalico)} describedBy={explicacaoDoMetalId} />
              <p id={explicacaoDoMetalId} className="lb-field__hint">
                Conta como metal no “Há metal ali?” das técnicas: a casa dele e as coladas nela.
              </p>
            </div>
          )}
          <AlturaDaSombra alvo={{ tipo: 'objeto', id: prop.id }} valor={prop.alturaDaSombra} doTipo={alturaDoObjeto({ mobilia: prop.mobilia })} travado={prop.locked === true} />
        </FichaDoObjetoLembrada>
        {/* A GRADE, A JAULA E O PORTÃO (26/12/2026): abrir, fechar e quem move. */}
        {pecaQueAbre(prop.mobilia) !== undefined && (
          <FichaDoObjetoLembrada id="abre-e-fecha" titulo="Abre e fecha" icone="cadeado" padrao resumo={resumoDoAbreEFecha(prop)}>
            <AbreEFechaDoObjeto prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {ehComporta(prop) && (
          <FichaDoObjetoLembrada id="comporta" titulo="Comporta" icone="cadeado" padrao resumo={resumoDaComporta(prop)}>
            <ComportaDoObjetoFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* O RALO QUE SUGA O GÁS (21/12/2026): só no ralo de masmorra (`regras/ralo.ts`). */}
        {ehRalo(prop) && (
          <FichaDoObjetoLembrada id="ralo" titulo={SECAO_DO_RALO} icone="nevoa" padrao resumo={resumoDoRalo(prop.ralo ?? raloPadrao())}>
            <RaloDoObjetoFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* R4.3 da rotina de NPC: qualquer peça vira alarme (o item no chão, não). */}
        {!ehItem && (
          <FichaDoObjetoLembrada id="alarme" titulo={SECAO_DO_ALARME} icone="som" padrao={false} resumo={resumoDoAlarme(alarmeLigado(prop), alcanceDoAlarme(prop))}>
            <AlarmeDoObjetoFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        {/* BRILHO E SOM (0.6.41): o item no chão tem a luz dele na ficha do item. */}
        {!ehItem && (
          <FichaDoObjetoLembrada id="brilho-e-som" titulo="Brilho e som" icone="som" padrao={false} resumo={resumoDoBrilhoESom(prop)}>
            <BrilhoESomDoObjetoFicha prop={prop} />
          </FichaDoObjetoLembrada>
        )}
        <VideoDoObjetoFicha prop={prop} />
        {!ehItem && (
          <FichaDoObjetoLembrada id="jogadores" titulo="Para os jogadores" icone="pessoa" padrao={false} resumo={resumoParaOsJogadores(prop)}>
            <PropPlayerControls label={prop.playerLabel ?? ''} showImage={prop.playerImage !== undefined} semArquivo={prop.mobilia !== undefined && prop.src === ''} {...player} />
          </FichaDoObjetoLembrada>
        )}
      </Fichas>
    </section>
  )
}
