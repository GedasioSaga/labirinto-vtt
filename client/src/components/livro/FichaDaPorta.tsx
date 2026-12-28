import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { DoorKind, DoorSide, DoorState } from '../../types/map'
import type { CopiaPequena } from '../../lib/fundo/aparencia'
import { lerCopiaDoFundo } from '../../lib/fundo/cortadorDoFundo'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { ladosComAPortaNaImagem, portaPodeEstarNaImagem } from '../../lib/fundo/portaNaImagem'
import { fundoQueVaiAoJogador } from '../../lib/fundoDoJogador'
import { CampoDaFechadura, resumoDaFechadura } from '../fechaduras/CampoDaFechadura'
import { assinarAnimacoesDePorta, listarAnimacoesDePorta, type AnimacaoDePorta } from '../../portas/animacoesDePorta'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { DOOR_LENGTH_BY_KIND, useMapStore } from '../../stores/mapStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { CampoSel, type OpcaoDoSel } from '../grimorio/CampoTexto'
import { Essencial } from '../grimorio/Cartoes'
import { Fichas } from '../grimorio/Ficha'
import { Nota } from '../grimorio/Nota'
import { ControleParado } from '../controleParado/ControleParado'
import { DOOR_KIND_OPTIONS } from '../DoorKindControls'
import { BotaoProcurarAnimacoes } from '../ProcurarAnimacoes'
import { CorDaPorta } from './CorDaPorta'
import { Toggle } from '../Toggle'
import { DoorKeyField, type WallDoorControlsProps } from '../WallDoorControls'
import { InteriorDasParedes } from '../interior/InteriorDasParedes'
import { FichaLembrada, type FichaLembradaProps } from './FichaLembrada'
import { IconeDoLivro } from './icones'
import { notaDoLado, porQueOLadoNaoVale, resumoDeQuemAbre } from './quemAbreAPorta'
import './fichaDaPorta.css'

/*
 * FICHA DA PORTA (fatia 11 do design consolidado, docs/design/consolidado/PLANO.md):
 * abaixo da cabeça (a medalha com a folha que gira), o bloco essencial —
 * Estado, Trancada, Secreta com "Revelar passagem" e Espiar — e as fichas
 * recolhidas Quem abre, Aparência, Parede em volta e Depende do estado. "Virar
 * parede sólida", "Abrir agora" e "Trancar" moram no "Mais ações" da cabeça
 * (`doorActions`). Os controles e os handlers são os de antes: muda o lugar e
 * o visual. A "Animação ao abrir" é um seletor (decisão 2 do plano): Sem
 * animação, Girar, Deslizar e as do pacote.
 */

/** Chave da escolha lembrada de cada ficha: a família `lb-section:<id>` das seções recolhíveis. */
const PREFIXO_LEMBRADO = 'lb-section:ficha-porta-'

export interface FichaDaPortaProps extends Omit<WallDoorControlsProps, 'door' | 'onToggleDoor'> {
  door: DoorState
  /** Largura do vão, em px de mundo (o comprimento da parede-porta). Ausente: a ficha confia no tipo. */
  largura?: number
  /** A parede em que a porta mora: a casa feita só de paredes ganha a ficha Interior. Ausente: sem ela. */
  paredeId?: string
  /** Tipo da porta selecionada (`setWallDoorKind`, com histórico). */
  onKindChange: (kind: DoorKind) => void
  /** O bloco "Parede" da parede em que a porta mora (espessura e estilo). */
  paredeEmVolta?: ReactNode
  /** "Depende do estado" (`EstadoDaPorta`): só com uma aventura aberta. */
  estadoDaPorta?: ReactNode
  /** FECHADURA (docs/design/fechaduras/PLANO.md): a fechadura nova; `null` tira. `chave` junta a digitação num Ctrl+Z. */
  onFechaduraChange?: (fechadura: Fechadura | null, chave?: string) => void
}

/** Da porta secreta, por quantos lados a imagem do mapa ainda a mostra: onde não há parede lisa para pôr por cima do desenho dela. */
const O_QUE_OS_JOGADORES_VEEM: Readonly<Record<0 | 1 | 2, string>> = {
  0: 'Os jogadores veem parede até você revelar.',
  1: 'De um dos lados, a imagem do mapa ainda mostra esta porta: ali não há parede lisa para copiar por cima dela.',
  2: 'A imagem do mapa ainda mostra esta porta: não há parede lisa ao lado para copiar por cima dela.',
}

/** Com a imagem do mapa à vista dos jogadores: a busca não reconhece toda folha aberta nem todo arco fino, e a ficha não promete o que não sabe. */
const PAREDE_NO_LUGAR_DA_PORTA =
  'Os jogadores veem parede no lugar da porta até você revelar. Se o desenho do mapa mostra a folha aberta ou o arco dela, essa parte continua à vista.'

/** O que a ficha diz da porta secreta; `null` enquanto a imagem do mapa abre: até lá ela não promete nada. */
function useOQueOsJogadoresVeem(door: DoorState): string | null {
  const src = useMapStore((s) => (door.secret === true ? fundoQueVaiAoJogador(s.map) : null))
  const [lida, setLida] = useState<{ readonly src: string; readonly copia: CopiaPequena | null } | null>(null)
  useEffect(() => {
    if (src === null) return
    let vale = true
    void lerCopiaDoFundo(src).then((copia) => {
      if (vale) setLida({ src, copia })
    })
    return () => {
      vale = false
    }
  }, [src])
  const copia = lida !== null && lida.src === src ? lida.copia : undefined
  const lados = useMapStore((s) => ladosComAPortaNaImagem(s.map, door, copia ?? null))
  const naImagem = useMapStore((s) => portaPodeEstarNaImagem(s.map, door))
  if (src !== null && copia === undefined) return null
  return lados === 0 && naImagem ? PAREDE_NO_LUGAR_DA_PORTA : O_QUE_OS_JOGADORES_VEEM[lados]
}

type Estado = 'aberta' | 'fechada'
const OPCOES_DO_ESTADO: readonly OpcaoDoSeg<Estado>[] = [
  { valor: 'aberta', rotulo: 'Aberta', icone: <IconeDoLivro nome="portaAberta" /> },
  { valor: 'fechada', rotulo: 'Fechada', icone: <IconeDoLivro nome="portaFechada" /> },
]

type Lados = 'dois' | 'um'
const OPCOES_DO_LADO: readonly OpcaoDoSeg<Lados>[] = [
  { valor: 'dois', rotulo: 'Os dois lados' },
  { valor: 'um', rotulo: 'Só deste lado' },
]

const OPCOES_DO_TIPO: readonly OpcaoDoSeg<DoorKind>[] = DOOR_KIND_OPTIONS.map((opcao) => ({ valor: opcao.kind, rotulo: opcao.label }))

/** Lado que "Só deste lado" liga primeiro; "Trocar o lado" inverte. */
const PRIMEIRO_LADO: DoorSide = 'right'

function outroLado(lado: DoorSide): DoorSide {
  return lado === 'right' ? 'left' : 'right'
}

/** Valor de "Sem animação" na lista: fora da forma de id, não colide com nenhuma animação. */
const SEM_ANIMACAO = ''

/** Meio px de folga: a porta posta pelo tipo tem a largura exata dele; a alça a deixa em qualquer valor. */
const FOLGA_DA_LARGURA = 0.5

/**
 * O tipo marcado na ficha: o da porta, só quando a largura é a dele. Alargada
 * pela alça de ponta (pedido de 12/11/2026), ela fica sob medida e nenhum tipo
 * fica marcado; o tipo continua no dado (o Portão deixa a visão passar, o
 * Desenhado desenha cada tipo), por isso a largura sozinha não troca o tipo.
 */
function tipoMarcado(door: DoorState, largura: number | undefined): DoorKind | undefined {
  if (largura === undefined) return door.kind
  return Math.abs(largura - DOOR_LENGTH_BY_KIND[door.kind]) <= FOLGA_DA_LARGURA ? door.kind : undefined
}

function resumoDaAparencia(door: DoorState, largura: number | undefined, animacoes: readonly AnimacaoDePorta[]): string {
  const rotulo = OPCOES_DO_TIPO.find((opcao) => opcao.valor === door.kind)?.rotulo ?? 'Normal'
  const tipo = tipoMarcado(door, largura) === undefined ? `${rotulo} sob medida` : rotulo
  if (door.animacao === undefined) return `${tipo}, sem animação`
  return animacoes.some((animacao) => animacao.id === door.animacao) ? tipo : `${tipo}, animação não instalada`
}

/** Ficha da porta com a escolha lembrada: todas nascem fechadas, como no protótipo. */
function FichaDaPortaLembrada(props: Omit<FichaLembradaProps, 'prefixo' | 'padrao'>) {
  return <FichaLembrada prefixo={PREFIXO_LEMBRADO} padrao={false} {...props} />
}

export function FichaDaPorta({
  door,
  onToggleOpen,
  onToggleLocked,
  onToggleSemEspiar,
  onToggleSecret,
  onRevealPassage,
  onKeyChange,
  onOpensFromChange,
  onAnimacaoChange,
  onCorChange,
  onKindChange,
  largura,
  paredeId,
  paredeEmVolta,
  estadoDaPorta,
  onFechaduraChange,
}: FichaDaPortaProps) {
  const secretaAjudaId = `${useId()}-secreta`
  const marcado = tipoMarcado(door, largura)
  const animacoes = useSyncExternalStore(assinarAnimacoesDePorta, listarAnimacoesDePorta)
  const secreta = door.secret === true
  const oQueOsJogadoresVeem = useOQueOsJogadoresVeem(door)
  const lado = door.opensFrom
  const umLado = lado !== undefined
  const espiarRef = useRef<HTMLDivElement>(null)
  const abrePorRef = useRef<HTMLDivElement>(null)
  return (
    <div className="lb-ficha-da-porta">
      <Essencial>
        <CampoSeg
          rotulo="Estado"
          opcoes={OPCOES_DO_ESTADO}
          valor={door.open ? 'aberta' : 'fechada'}
          onChange={(estado) => {
            // O handler alterna: só chama quando a escolha muda o estado.
            if ((estado === 'aberta') !== door.open) onToggleOpen()
          }}
        />
        <Toggle label="Trancada" checked={door.locked} onChange={onToggleLocked} />
        {/* A ajuda fica na linha da Secreta, embaixo do rótulo (o liga com ajuda do protótipo), e fora do <label>: o nome do interruptor segue "Secreta". */}
        <div className="lb-switch-com-ajuda">
          <Toggle label="Secreta" checked={secreta} onChange={onToggleSecret} describedBy={secretaAjudaId} />
          <p id={secretaAjudaId} className="gr-nota">
            {oQueOsJogadoresVeem}
          </p>
        </div>
        {secreta && (
          <Acoes>
            <Botao variante="latao" tamanho="p" onClick={onRevealPassage}>
              <IconeDoLivro nome="olho" />
              Revelar passagem
            </Botao>
          </Acoes>
        )}
        {/* Na porta secreta não há o que espiar: para o jogador ela é parede. */}
        {!secreta && (
          <div ref={espiarRef}>
            <Toggle label="Jogador pode espiar" checked={door.semEspiar !== true} onChange={onToggleSemEspiar} disabled={door.open} />
          </div>
        )}
        {!secreta && door.open && (
          <ControleParado botao="Fechar a porta" aoResolver={onToggleOpen} controle={espiarRef}>
            Espiar vale com a porta fechada. Aberta, o jogador já vê o outro lado.
          </ControleParado>
        )}
      </Essencial>
      <Fichas>
        <FichaDaPortaLembrada id="quem-abre" titulo="Quem abre" icone="chave" resumo={resumoDeQuemAbre(door)}>
          {/* "Abre com" só vale para a porta trancada: destrancada, qualquer jogador encostado abre. */}
          {door.locked && onKeyChange !== undefined && (
            <DoorKeyField value={door.abreCom ?? ''} onChange={onKeyChange} placeholder="Vazio: só o mestre abre" />
          )}
          <div ref={abrePorRef}>
            <CampoSeg
              rotulo="Abre por"
              opcoes={OPCOES_DO_LADO}
              valor={umLado ? 'um' : 'dois'}
              onChange={(lados) => {
                if ((lados === 'um') === umLado) return
                onOpensFromChange(lados === 'um' ? PRIMEIRO_LADO : null)
              }}
            />
          </div>
          {door.locked ? (
            <ControleParado botao="Destrancar" aoResolver={onToggleLocked} controle={abrePorRef}>
              {porQueOLadoNaoVale(door)}
            </ControleParado>
          ) : (
            <Nota>{notaDoLado(door)}</Nota>
          )}
          {lado !== undefined && (
            <Acoes>
              <Botao onClick={() => onOpensFromChange(outroLado(lado))}>
                <IconeDoLivro nome="troca" />
                Trocar o lado
              </Botao>
            </Acoes>
          )}
        </FichaDaPortaLembrada>
        {onFechaduraChange !== undefined && (
          <FichaDaPortaLembrada id="fechadura" titulo="Fechadura" icone="chave" resumo={resumoDaFechadura(door.fechadura)}>
            <CampoDaFechadura fechadura={door.fechadura} trancada={door.locked} onChange={onFechaduraChange} />
          </FichaDaPortaLembrada>
        )}
        <FichaDaPortaLembrada id="aparencia" titulo="Aparência" icone="porta" resumo={resumoDaAparencia(door, largura, animacoes)}>
          <CampoSeg
            rotulo="Tipo de porta"
            opcoes={OPCOES_DO_TIPO}
            valor={marcado}
            onChange={(kind) => {
              // Sob medida, o próprio tipo também vale: leva a porta de volta à largura dele.
              if (kind !== marcado) onKindChange(kind)
            }}
          />
          {onCorChange !== undefined && <CorDaPorta cor={door.cor ?? null} onCorChange={onCorChange} />}
          {onAnimacaoChange !== undefined && <AnimacaoAoAbrir animacao={door.animacao} animacoes={animacoes} onAnimacaoChange={onAnimacaoChange} />}
        </FichaDaPortaLembrada>
        {paredeEmVolta !== undefined && (
          <FichaDaPortaLembrada id="parede" titulo="Parede em volta" icone="parede">
            {paredeEmVolta}
          </FichaDaPortaLembrada>
        )}
        {estadoDaPorta !== undefined && (
          <FichaDaPortaLembrada id="estado" titulo="Depende do estado" icone="pulso" resumo={door.porEstado === undefined ? 'Sempre' : 'Muda com o estado'}>
            {estadoDaPorta}
            <Nota ir={{ rotulo: 'Ir para Aventura', onClick: (evento) => useLivroDoMestreStore.getState().abrirPagina('aventura', evento.detail > 0) }}>
              Os valores vêm do Estado do mundo, no marcador Aventura.
            </Nota>
          </FichaDaPortaLembrada>
        )}
        {paredeId !== undefined && <InteriorDasParedes key={paredeId} clique={{ parede: paredeId }} prefixo={PREFIXO_LEMBRADO} />}
      </Fichas>
    </div>
  )
}

/**
 * PORTA ANIMADA: "Animação ao abrir". A lista vem do registro e acompanha as
 * que chegarem depois (pacote baixado) sem reabrir o painel. Id gravado que
 * este app não conhece (pacote ainda não baixado) aparece como opção própria
 * em vez de virar "Sem animação" calado: a lista não mente sobre o mapa, e
 * escolher outra coisa é que troca o campo.
 */
function AnimacaoAoAbrir({
  animacao,
  animacoes,
  onAnimacaoChange,
}: {
  animacao: string | undefined
  animacoes: readonly AnimacaoDePorta[]
  onAnimacaoChange: (id: string | null) => void
}) {
  const desconhecida = animacao !== undefined && !animacoes.some((a) => a.id === animacao)
  const opcoes: OpcaoDoSel<string>[] = [
    { valor: SEM_ANIMACAO, rotulo: 'Sem animação' },
    ...animacoes.map((a) => ({ valor: a.id, rotulo: a.nome })),
    ...(desconhecida ? [{ valor: animacao, rotulo: `Não instalada (${animacao})` }] : []),
  ]
  return (
    <>
      <CampoSel rotulo="Animação ao abrir" opcoes={opcoes} valor={animacao ?? SEM_ANIMACAO} onChange={(id) => onAnimacaoChange(id === SEM_ANIMACAO ? null : id)} />
      <BotaoProcurarAnimacoes />
    </>
  )
}
