import { useEffect, useId, useMemo, useState } from 'react'
import { comodosDaCasa, comodosDosPisos, type ModoDoInterior, type PedidoDoInterior } from '../../regras/interior/aplicar'
import { objetosDoComodo, type CitadoQueFicou } from '../../regras/interior/citados'
import { modeloDeInterior, nomeDoModelo, type ModeloDeInterior } from '../../regras/interior/modelos'
import { PRIMEIRA_VEZ } from '../../regras/interior/saidaDaVez'
import { modeloSugerido, modelosNaOrdem } from '../../regras/interior/sugestao'
import { useMapStore } from '../../stores/mapStore'
import type { ResultadoDaEscolha } from '../../stores/mapa/fatiaDoInterior'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { AjustesDoArranjo } from './AjustesDoArranjo'
import { casasDaSala, listasDeFora, modeloDaEpoca, novaChave, passoDosMoveisNoTopo } from './apoioDaEscolha'
import { AvisoDosCitados } from './AvisoDosCitados'
import { nomeDaVariante, plantaDaSala, type DesenhoDaMiniatura, type FaixaDaSala, type PlantaDaSala } from './desenhoDaMiniatura'
import { escolhaLembrada, lembrarEscolha, opcoesDaSaida, type AjustesDoArranjo as Ajustes } from './escolhaLembrada'
import { MiniaturaDoArranjo } from './MiniaturaDoArranjo'
import { MobiliarVarios } from './MobiliarVarios'
import * as R from './rotulosDoInterior'
import { useMiniaturas } from './useMiniaturas'
import './interior.css'

/*
 * A ESCOLHA DO INTERIOR (Cidade viva, parte 4, I3): os modelos em cartões, cada um com a miniatura do arranjo nesta
 * sala; a época, o padrão e os ajustes. Clicar num modelo enche a sala; "Outro" sorteia outro arranjo; outro modelo
 * troca. Tudo é um passo só do Ctrl+Z: a escolha aberta tem uma chave (`interior:<sala>:<n>`) e lembra os móveis do
 * último clique, que o seguinte tira antes de pôr.
 */

/** O que o último clique desta escolha pôs. */
interface Aplicado {
  readonly modeloId: string
  readonly modo: ModoDoInterior
  readonly vez: number
  readonly postos: readonly string[]
  readonly variante: string | null
}

interface Props {
  salaId: string
  onFechar: () => void
}

/** O que muda num clique além do modelo: o "Outro" e as opções novas (época, padrão, ajustes). */
interface Mudanca {
  readonly outro?: boolean
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly ajustes?: Ajustes
}

export function EscolhaDoInterior({ salaId, onFechar }: Props) {
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grade = useMapStore((s) => s.map.grid)
  const sala = regions.find((r) => r.id === salaId)
  const [chave] = useState(() => novaChave(salaId))
  const [epoca, setEpoca] = useState<Epoca>(() => escolhaLembrada().epoca)
  const [padrao, setPadrao] = useState<PadraoDaZona>(() => escolhaLembrada().padrao)
  const [ajustes, setAjustes] = useState<Ajustes>(() => escolhaLembrada().ajustes)
  const [modo, setModo] = useState<ModoDoInterior>('trocar')
  const [aplicado, setAplicado] = useState<Aplicado | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const [nota, setNota] = useState<string | null>(null)
  // O Desfazer volta a sala de antes enquanto o passo desta escolha for o último do Ctrl+Z; outra edição do mestre por
  // cima apaga o botão (desfaria ela, não a escolha).
  const podeDesfazer = useMapStore((s) => aplicado !== null && passoDosMoveisNoTopo(s.past, s.map, aplicado.postos))
  const idDaEpoca = useId()
  const idDoPadrao = useId()
  const idDoModo = useId()
  const idDaDicaDoModo = useId()
  const idDosModelos = useId()
  const idDoSugerido = useId()
  const idDaDicaDasAcoes = useId()

  // Antes do primeiro clique: a sala já tem móveis? Então a escolha pergunta se troca ou soma.
  const temMoveis = useMapStore((s) => aplicado === null && sala !== undefined && objetosDoComodo(s.map, sala).some((p) => p.mobilia !== undefined))
  // O Ctrl+Z levou os móveis do último clique: a escolha volta ao começo (o clique seguinte abre outro passo).
  const postosNoMapa = useMapStore((s) => aplicado === null || aplicado.postos.length === 0 || aplicado.postos.some((id) => s.map.props.some((p) => p.id === id)))
  useEffect(() => {
    if (postosNoMapa) return
    setAplicado(null)
    setFicaram([])
    setNota(null)
  }, [postosNoMapa])

  const sugerido = sala === undefined ? 'quarto' : modeloSugerido(sala.room?.name ?? '', casasDaSala(sala, grade))
  const modelos = useMemo(() => modelosNaOrdem(sugerido).filter((m) => modeloDaEpoca(m, epoca)), [sugerido, epoca])
  const casa = useMemo(() => comodosDaCasa({ regions }, salaId), [regions, salaId])
  const pisos = useMemo(() => comodosDosPisos({ regions }, salaId), [regions, salaId])
  const planta = useMemo(() => plantaDaSala({ regions, walls, grid: grade }, salaId), [regions, walls, grade, salaId])
  const opcoes = useMemo(() => opcoesDaSaida(epoca, padrao, ajustes), [epoca, padrao, ajustes])
  const temOutroPiso = sala !== undefined && pisos.some((r) => (r.piso ?? 0) !== (sala.piso ?? 0))

  // Cada cartão é o clique que ele faria agora: o mesmo modo, a mesma vez e os mesmos móveis a tirar.
  const modoDaVez = aplicado?.modo ?? modo
  const vezDaEscolha = aplicado?.vez ?? PRIMEIRA_VEZ
  const pedidoDe = (modeloId: string, o = opcoes): PedidoDoInterior => ({
    salaId,
    modeloId,
    modo: modoDaVez,
    vez: vezDaEscolha,
    tirarAntes: aplicado?.postos,
    opcoes: o,
    fora: listasDeFora(),
  })
  const pedidosDosCartoes = modelos.map((m) => pedidoDe(m.id))
  const chaveDosCartoes = JSON.stringify([modelos.map((m) => m.id), modoDaVez, vezDaEscolha, aplicado?.postos ?? [], opcoes])
  const miniaturas = useMiniaturas(salaId, pedidosDosCartoes, opcoes.faixa ?? {}, chaveDosCartoes)

  if (sala === undefined) return null

  const mostrar = (modelo: ModeloDeInterior, resultado: ResultadoDaEscolha | null, modoUsado: ModoDoInterior) => {
    if (resultado === null) return
    if (resultado.recusa !== undefined) {
      setNota(R.TEXTO_DA_RECUSA[resultado.recusa])
      return
    }
    setAplicado({ modeloId: modelo.id, modo: modoUsado, vez: resultado.vez, postos: resultado.postos, variante: nomeDaVariante(modelo, resultado.variante) })
    // O aviso dos citados vem do primeiro Trocar; os cliques seguintes da mesma escolha não tiram de novo.
    if (resultado.ficaram.length > 0) setFicaram(resultado.ficaram)
    setNota(R.textoDoQueFaltou(modelo, resultado.faltou, resultado.variante))
  }

  const aplicar = (modeloId: string, mudanca: Mudanca = {}) => {
    const modelo = modeloDeInterior(modeloId)
    if (modelo === undefined) return
    const modoUsado = aplicado?.modo ?? modo
    const o = opcoesDaSaida(mudanca.epoca ?? epoca, mudanca.padrao ?? padrao, mudanca.ajustes ?? ajustes)
    const pedido: PedidoDoInterior = { ...pedidoDe(modeloId, o), outro: mudanca.outro === true }
    mostrar(modelo, useMapStore.getState().mobiliarSala(pedido, chave), modoUsado)
  }

  const trocarEpoca = (nova: Epoca) => {
    setEpoca(nova)
    lembrarEscolha({ epoca: nova })
    // Trocar a época refaz o modelo aberto (a Ferraria só existe no Medieval: no Moderno, fica como está).
    const aberto = aplicado === null ? undefined : modeloDeInterior(aplicado.modeloId)
    if (aberto !== undefined && modeloDaEpoca(aberto, nova)) aplicar(aberto.id, { epoca: nova })
  }
  const trocarPadrao = (novo: PadraoDaZona) => {
    setPadrao(novo)
    lembrarEscolha({ padrao: novo })
    if (aplicado !== null) aplicar(aplicado.modeloId, { padrao: novo })
  }
  const mudarAjustes = (mudanca: Partial<Ajustes>) => {
    const novos = { ...ajustes, ...mudanca }
    setAjustes(novos)
    lembrarEscolha({ ajustes: novos })
    if (aplicado !== null) aplicar(aplicado.modeloId, { ajustes: novos })
  }
  const desfazer = () => {
    if (podeDesfazer) useMapStore.getState().undo()
  }

  const aberto = aplicado === null ? undefined : modeloDeInterior(aplicado.modeloId)
  const tamanho = miniaturas.faixa === null ? null : R.tamanhoDaSala(miniaturas.faixa.colunas, miniaturas.faixa.linhas)

  return (
    <div className="lb-interior">
      <p className="lb-field__hint">{tamanho === null ? R.DICA_ABERTA : `${tamanho} ${R.DICA_ABERTA}`}</p>
      <div className="lb-field">
        <span id={idDaEpoca} className="lb-label">
          {R.ROTULO_DA_EPOCA}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={idDaEpoca}>
          {R.EPOCAS.map((e) => (
            <button key={e} type="button" role="radio" aria-checked={epoca === e} className="lb-seg__option" onClick={() => trocarEpoca(e)}>
              {R.NOME_DA_EPOCA[e]}
            </button>
          ))}
        </div>
      </div>
      <div className="lb-field">
        <span id={idDoPadrao} className="lb-label">
          {R.ROTULO_DO_PADRAO}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={idDoPadrao}>
          {R.PADROES.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={padrao === p} className="lb-seg__option" onClick={() => trocarPadrao(p)}>
              {R.NOME_DO_PADRAO[p]}
            </button>
          ))}
        </div>
      </div>
      {temMoveis && (
        <div className="lb-field">
          <span id={idDoModo} className="lb-label">
            {R.ROTULO_DO_MODO}
          </span>
          <div className="lb-seg lb-seg--rows" role="radiogroup" aria-labelledby={idDoModo} aria-describedby={idDaDicaDoModo}>
            {R.MODOS.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={modo === m} className="lb-seg__option" onClick={() => setModo(m)}>
                {R.NOME_DO_MODO[m]}
              </button>
            ))}
          </div>
          <p id={idDaDicaDoModo} className="lb-field__hint">
            {R.DICA_DO_MODO}
          </p>
        </div>
      )}
      <div className="lb-field">
        <div className="lb-section__row">
          <span id={idDosModelos} className="lb-label">
            {R.ROTULO_DOS_MODELOS}
          </span>
          <span className="lb-interior__legenda" aria-hidden="true">
            <span className="lb-interior__ponto" />
            {R.LEGENDA_DO_SUGERIDO}
          </span>
        </div>
        <span id={idDoSugerido} className="lb-sr-only">
          {R.SUGERIDO}
        </span>
        <div className="lb-seg lb-seg--grid lb-interior__modelos" role="radiogroup" aria-labelledby={idDosModelos}>
          {modelos.map((m) => (
            <CartaoDoModelo
              key={m.id}
              nome={nomeDoModelo(m, epoca)}
              marcado={aplicado?.modeloId === m.id}
              sugerido={m.id === sugerido}
              idDoSugerido={idDoSugerido}
              planta={planta}
              desenho={miniaturas.desenhos.get(m.id) ?? null}
              faixa={miniaturas.faixa}
              onEscolher={() => aplicar(m.id)}
            />
          ))}
        </div>
      </div>
      <div className="lb-interior__status" role="status">
        {aberto !== undefined && aplicado !== null && (
          <p className="lb-interior__posto">{aplicado.postos.length > 0 ? R.textoDoPosto(nomeDoModelo(aberto, epoca), aplicado.variante) : R.nadaCoube(nomeDoModelo(aberto, epoca))}</p>
        )}
        {nota !== null && <p className="lb-field__hint">{nota}</p>}
        {aplicado !== null && aplicado.postos.length > 0 && <p className="lb-field__hint">{R.DICA_DEPOIS}</p>}
      </div>
      <AvisoDosCitados ficaram={ficaram} onDesfazer={desfazer} podeDesfazer={podeDesfazer} />
      <div className="lb-interior__acoes">
        <button type="button" className="lb-btn" disabled={aplicado === null} aria-describedby={idDaDicaDasAcoes} onClick={() => aplicado !== null && aplicar(aplicado.modeloId, { outro: true })}>
          {R.OUTRO}
        </button>
        <button type="button" className="lb-btn" disabled={!podeDesfazer} aria-describedby={idDaDicaDasAcoes} onClick={desfazer}>
          {R.DESFAZER}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" aria-describedby={idDaDicaDasAcoes} onClick={onFechar}>
          {R.FECHAR}
        </button>
      </div>
      <p id={idDaDicaDasAcoes} className="lb-field__hint">
        {R.DICA_DAS_ACOES}
      </p>
      <AjustesDoArranjo ajustes={ajustes} onMudar={mudarAjustes} />
      {casa.length > 1 && (
        <MobiliarVarios salaId={salaId} comodos={casa} titulo={R.MOBILIAR_A_CASA} dica={R.dicaDaCasa(casa.length)} epoca={epoca} opcoes={opcoes} modo={modo} grade={grade} />
      )}
      {temOutroPiso && <MobiliarVarios salaId={salaId} comodos={pisos} titulo={R.MOBILIAR_OS_PISOS} dica={R.DICA_DOS_PISOS} epoca={epoca} opcoes={opcoes} modo={modo} grade={grade} comPiso />}
    </div>
  )
}

interface PropsDoCartao {
  nome: string
  marcado: boolean
  sugerido: boolean
  idDoSugerido: string
  planta: PlantaDaSala | null
  desenho: DesenhoDaMiniatura | null
  faixa: FaixaDaSala | null
  onEscolher: () => void
}

/**
 * Um cartão de modelo: a miniatura do arranjo nesta sala, o nome e, quando a regra der, o nome do arranjo sorteado.
 * O nome acessível é só o do modelo (`aria-label`): a jornada e o leitor de tela acham "Quarto", e o arranjo vai na
 * descrição.
 */
function CartaoDoModelo({ nome, marcado, sugerido, idDoSugerido, planta, desenho, faixa, onEscolher }: PropsDoCartao) {
  const idDaVariante = useId()
  const idDoNaoCabe = useId()
  const variante = desenho?.variante ?? null
  // Desenho pronto sem nenhuma peça posta: o modelo não cabe nesta sala (o clique diria o que faltou).
  const naoCabe = desenho !== null && desenho.postas === 0
  const descricao = [sugerido ? idDoSugerido : null, variante !== null ? idDaVariante : null, naoCabe ? idDoNaoCabe : null].filter((id) => id !== null).join(' ')
  return (
    <button
      type="button"
      role="radio"
      aria-checked={marcado}
      aria-label={nome}
      aria-describedby={descricao.length > 0 ? descricao : undefined}
      className="lb-seg__option lb-interior__cartao"
      data-sugerido={sugerido ? 'sim' : undefined}
      data-pronta={desenho !== null ? '' : undefined}
      onClick={onEscolher}
    >
      <span className="lb-interior__quadro" data-nao-cabe={naoCabe ? '' : undefined}>
        {planta !== null && <MiniaturaDoArranjo planta={planta} desenho={desenho} faixa={faixa} />}
        {naoCabe && (
          <span id={idDoNaoCabe} className="lb-interior__nao-cabe">
            {R.NAO_CABE}
          </span>
        )}
      </span>
      <span className="lb-interior__nome">{nome}</span>
      {variante !== null && (
        <span id={idDaVariante} className="lb-interior__variante">
          {variante}
        </span>
      )}
    </button>
  )
}
