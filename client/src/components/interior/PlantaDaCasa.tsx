import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { CitadoQueFicou } from '../../regras/interior/citados'
import type { AjustesDoAcabamento } from '../../regras/interior/meusArranjos'
import { oQueATrocaDesfaz, plantaNaVez, type JeitoDeRefazer } from '../../stores/mapa/plantaNaCasa'
import type { PlantaGerada, RecusaDaPlanta } from '../../regras/interior/planta/gerador'
import { casaDividida } from '../../regras/interior/planta/casaDividida'
import type { EscolhaQueServe, OQueCabe } from '../../regras/interior/planta/oQueCabe'
import { quantasMudancas, type MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import { TIPOS_DE_CASA, type TipoDeCasa } from '../../regras/interior/planta/programa'
import { porQueNaoServe } from '../../regras/interior/planta/tipoDaCasa'
import { useMapStore } from '../../stores/mapStore'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { MotivoDeEstarParado } from '../controleParado/ControleParado'
import { Toggle } from '../Toggle'
import { listasDeFora } from './apoioDaEscolha'
import { AvisoDosCitados } from './AvisoDosCitados'
import { CoisasEmCimaDosMoveis } from './CoisasEmCimaDosMoveis'
import type { DesenhoDaMiniatura, PlantaDaSala, TracadoDaPlanta } from './desenhoDaMiniatura'
import { EpocaERiqueza } from './EpocaERiqueza'
import { escolhaLembrada, lembrarEscolha } from './escolhaLembrada'
import { LegendaDaMiniatura, MiniaturaDoArranjo } from './MiniaturaDoArranjo'
import { ParedesQueNaoFecham } from './ParedesQueNaoFecham'
import { reconhecerAPlanta } from './plantaReconhecida'
import { casaDaPlanta, casaTemPlanta, motivoDaCasa, naoCoube, novaChaveDaPlanta, paredesNoMapa, paredesNoTopo, separarOQueNaoCoube, temParedeDoMestre, type EscolhaDaPlanta, type FaltouNaPlanta } from './plantasDaCasa'
import * as P from './rotulosDaPlanta'
import { oQueSaiNoClique, VOLTAR_AS_SUAS_PAREDES } from './rotulosDosComodos'
import { TiposDeCasa } from './TiposDeCasa'
import { TrocarDePlanta } from './TrocarDePlanta'
import { cancelar, quandoOcioso } from './useMiniaturas'
import { mobiliarEmFatias, usePlantasDaCasa } from './usePlantasDaCasa'
import './interior.css'

/*
 * A PLANTA DA CASA, A TELA MÍNIMA (Cidade viva, parte 5, P7a; plano `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §6 e
 * a volta 3 do conselho): Época e Riqueza no topo, o Tipo (só a Casa de família por enquanto), a grade "Planta 1" a
 * "Planta N" com a frase de cada uma, e as ações. Cada planta posta é um passo do Ctrl+Z (`porPlanta`, com uma chave
 * por planta); "Outros móveis" emenda no passo dela; "Voltar à planta anterior" é o Ctrl+Z enquanto o passo da planta
 * for o último; "Tirar a planta" vale em qualquer dia e tira só o que a planta pôs.
 *
 * A tela lembra as plantas que pôs nesta escolha (uma pilha, a do topo é a da casa agora). O Ctrl+Z do teclado também
 * conta: a planta cujas paredes saíram do mapa sai da pilha.
 */

/** Uma planta que esta escolha pôs. */
interface PlantaPosta {
  /** A chave do passo dela no Ctrl+Z (`planta:<sala>:<n>`): "Outros móveis" emenda nela. */
  readonly chave: string
  readonly planta: PlantaGerada
  /** O índice no conjunto dela: "Planta 2" é o 1. */
  readonly indice: number
  readonly chaveDoConjunto: string
  /** A casa em que ela nasceu: noutro tamanho, os cômodos dela não caem mais no lugar. */
  readonly chaveDaCasa: string
  readonly escolha: EscolhaDaPlanta
  /** As paredes que ela pôs (as portas inclusive): dizem se ela ainda está no mapa e se o passo dela é o último. */
  readonly paredes: readonly string[]
  /** A parede de cada porta, na ordem de `planta.portas`: a chave das portas acha nelas as que a planta abre. */
  readonly portas: readonly string[]
  /** A vez dos móveis: 1 = os do clique na planta; cada "Outros móveis" passa à seguinte. */
  readonly vezDosMoveis: number
  /** A casa já tinha planta antes desta: o Ctrl+Z volta a ela, não à casa vazia. */
  readonly antesTinhaPlanta: boolean
}

interface Props {
  salaId: string
  /** Veio do botão "Outros móveis" da ficha fechada: assim que acha a planta da casa, já troca os móveis. */
  arrumarAoAbrir?: boolean
  /** Já trocou: quem abriu esquece o pedido. A troca de época (e o Ctrl+Z dela) monta esta tela de novo, e ele valeria outra vez. */
  onArrumou?: () => void
  /** O dono já disse, em "Trocar a planta", que as paredes dele saem quando a 1ª planta entrar. */
  refazerParedes?: boolean
  /** Na mesma pergunta, ele pediu que os móveis soltos saiam junto com as paredes. */
  tirarSoltos?: boolean
  onFechar: () => void
}

/** O tipo que abre, sempre. */
const TIPO_QUE_ABRE: TipoDeCasa = 'familia'
const PRIMEIRA_VEZ = 1

export function PlantaDaCasa({ salaId, arrumarAoAbrir = false, onArrumou, refazerParedes = false, tirarSoltos = false, onFechar }: Props) {
  // A casa dividida abre na escolha dela, gravada na marca: é nesse conjunto que a planta de agora está.
  const [gravada] = useState(() => useMapStore.getState().map.regions.find((r) => r.id === salaId)?.planta)
  const [epoca, setEpoca] = useState<Epoca>(() => gravada?.epoca ?? escolhaLembrada().epoca)
  const [padrao, setPadrao] = useState<PadraoDaZona>(() => gravada?.padrao ?? escolhaLembrada().padrao)
  const [pedido, setPedido] = useState<TipoDeCasa>(() => TIPOS_DE_CASA.find((t) => t === gravada?.tipo) ?? TIPO_QUE_ABRE)
  const contorno = useMapStore((s) => s.map.regions.find((r) => r.id === salaId)?.points)
  const casas = useMemo(() => (contorno === undefined ? null : (casaDaPlanta(useMapStore.getState().map, salaId)?.casas ?? null)), [salaId, contorno])
  // O tipo que a época, a riqueza ou o tamanho deixou de aceitar volta à Casa de família.
  const tipo = casas === null || porQueNaoServe(pedido, epoca, padrao, casas) === null ? pedido : TIPO_QUE_ABRE
  const [vez, setVez] = useState(gravada?.vez ?? PRIMEIRA_VEZ)
  const escolha = useMemo<EscolhaDaPlanta>(() => ({ tipo, epoca, padrao }), [tipo, epoca, padrao])
  const [acabamento, setAcabamento] = useState<AjustesDoAcabamento>(() => escolhaLembrada().ajustes.acabamento)
  const [portasAbertas, setPortasAbertas] = useState(() => escolhaLembrada().portasAbertas)
  const [portao, setPortao] = useState(() => escolhaLembrada().portao)
  const [chaoPorComodo, setChaoPorComodo] = useState(() => escolhaLembrada().chaoPorComodo)
  // Com a planta posta, a parede que ele puser a mais fica, como em toda casa dividida.
  const refazendo = useMapStore((s) => refazerParedes && s.map.regions.find((r) => r.id === salaId)?.planta === undefined)
  const refazer = useMemo<JeitoDeRefazer>(() => ({ refazerParedes: refazendo, tirarSoltos }), [refazendo, tirarSoltos])
  const tela = usePlantasDaCasa(salaId, escolha, vez, acabamento, portasAbertas, portao, refazer)
  const [postas, setPostas] = useState<readonly PlantaPosta[]>([])
  const [nota, setNota] = useState<string | null>(null)
  /**
   * A planta clicada que ainda não está no mapa: espera os móveis, que saem em fatias, e vai num quadro só dela. O cartão
   * diz que está pondo e não aceita o segundo clique; o clique noutra planta troca o pedido.
   */
  const [pondo, setPondo] = useState<{ readonly chave: string; readonly indice: number } | null>(null)
  /** O clique que desfaria o que o mestre mudou na planta de agora: espera a resposta dele. */
  const [perguntando, setPerguntando] = useState<{ readonly indice: number; readonly perde: MudancasNaPlanta } | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  /** Os móveis de "Outros móveis" saem em fatias; a escolha seguinte (ou fechar a ficha) para a de antes. */
  const [arrumando, setArrumando] = useState(false)
  const pararDeArrumar = useRef<(() => void) | null>(null)
  useEffect(() => () => pararDeArrumar.current?.(), [])
  const topo = postas.length === 0 ? undefined : postas[postas.length - 1]

  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const temPlanta = useMapStore((s) => casaTemPlanta(s.map, salaId))
  const temPortaAberta = useMapStore((s) => s.map.walls.some((w) => w.planta?.casa === salaId && w.door?.open === true && w.door.locked !== true && w.door.secret !== true))
  // O Ctrl+Z (o do teclado também) levou as paredes da planta do topo: ela sai da pilha e a anterior volta a valer.
  const topoNoMapa = useMapStore((s) => topo === undefined || paredesNoMapa(s.map, topo.paredes))
  const podeVoltar = useMapStore((s) => topo !== undefined && paredesNoTopo(s.past, s.map, topo.paredes))
  useEffect(() => {
    if (!topoNoMapa) setPostas((antes) => antes.slice(0, -1))
  }, [topoNoMapa])

  const idDasPlantas = useId()
  const idDoVoltar = useId()
  const idDosOutros = useId()
  const idDoTirar = useId()
  const idDasPortas = useId()
  const idDoPortao = useId()
  const idDoChao = useId()

  const sala = regions.find((r) => r.id === salaId)
  const motivo = useMemo(
    () => (sala === undefined || tela.casa === null ? null : motivoDaCasa({ regions, walls, grid }, sala, tela.casa, escolha, refazendo)),
    [sala, tela.casa, regions, walls, grid, escolha, refazendo],
  )

  const { conjunto } = tela
  const naoCouberam = useMemo(
    () => (conjunto === null || tela.casa === null ? [] : conjunto.plantas.map((p) => naoCoube(p, tela.casa ?? { casas: 0 }, conjunto.escolha))),
    [conjunto, tela.casa],
  )
  const marcada = topo !== undefined && conjunto !== null && topo.chaveDoConjunto === conjunto.chave ? topo.indice : null

  const porPlanta = (indice: number) => {
    const planta = conjunto?.plantas[indice]
    if (conjunto === null || planta === undefined || indice === marcada) return
    const chave = novaChaveDaPlanta(salaId)
    const antesTinhaPlanta = casaTemPlanta(useMapStore.getState().map, salaId)
    const resultado = useMapStore.getState().porPlanta({ salaId, planta, epoca: conjunto.escolha.epoca, padrao: conjunto.escolha.padrao, fora: listasDeFora(), ajustes: acabamento, portasAbertas, portao, chaoPorComodo, ...refazer }, chave)
    // `null`: a camada Paredes, Portas ou Objetos recusou (a store já mostrou o aviso com o botão que libera).
    if (resultado === null) return setNota(P.CAMADA_RECUSOU)
    if (resultado.recusa !== undefined) return setNota(P.RECUSA_DA_STORE[resultado.recusa])
    setPostas((antes) => [...antes, { chave, planta, indice, chaveDoConjunto: conjunto.chave, chaveDaCasa: conjunto.chaveDaCasa, escolha: conjunto.escolha, paredes: resultado.paredes, portas: resultado.portas, vezDosMoveis: 1, antesTinhaPlanta }])
    setFicaram(resultado.ficaram)
    setNota(null)
  }

  const escolherPlanta = (indice: number) => {
    if (conjunto === null || indice === pondo?.indice) return
    if (indice === marcada) return setPondo(null)
    const perde = oQueATrocaDesfaz(useMapStore.getState().map, salaId, listasDeFora())
    if (quantasMudancas(perde) > 0) return setPerguntando({ indice, perde })
    pedirPlanta(indice)
  }
  const pedirPlanta = (indice: number) => {
    if (conjunto === null) return
    tela.adiantar(indice)
    setNota(null)
    setPondo({ chave: conjunto.chave, indice })
  }
  useEffect(() => {
    if (pondo === null) return
    // O conjunto mudou enquanto ela esperava: o clique era na planta de antes.
    if (conjunto?.chave !== pondo.chave) {
      setPondo(null)
      return setNota(P.PLANTAS_TROCARAM)
    }
    if (!tela.moveis.has(pondo.indice)) return
    // Depois de a tela dizer que está pondo: na casa grande, pôr no mapa redesenha paredes, móveis e sombras.
    const alca = quandoOcioso(() => {
      setPondo(null)
      porPlanta(pondo.indice)
    })
    return () => cancelar(alca)
  }, [pondo, conjunto, tela.moveis])
  /** A ficha reaberta: a planta que já está na casa entra na pilha, com as ações dela. */
  const jaArrumou = useRef(!arrumarAoAbrir)
  const pilhaVazia = topo === undefined
  useEffect(() => {
    if (!pilhaVazia || conjunto === null || tela.casa === null) return
    const { map, past } = useMapStore.getState()
    const achada = reconhecerAPlanta(map, salaId, tela.casa.grade, conjunto)
    if (achada === null) return
    const anterior = past[past.length - 1]
    const posta: PlantaPosta = { ...achada, chave: novaChaveDaPlanta(salaId), planta: conjunto.plantas[achada.indice], chaveDoConjunto: conjunto.chave, chaveDaCasa: conjunto.chaveDaCasa, escolha: conjunto.escolha, antesTinhaPlanta: anterior !== undefined && casaTemPlanta(anterior, salaId) }
    setPostas([posta])
    if (jaArrumou.current) return
    jaArrumou.current = true
    onArrumou?.()
    refazerMoveis(posta, posta.vezDosMoveis + 1, acabamento, P.OUTROS_MOVEIS_POSTOS)
  }, [pilhaVazia, conjunto?.chave, sala?.planta])
  if (sala === undefined) return null

  /** Os móveis da planta posta, na vez e com as coisas em cima pedidas; as paredes ficam. Emenda no passo dela do Ctrl+Z. */
  const refazerMoveis = (posta: PlantaPosta, vezDosMoveis: number, ajustes: AjustesDoAcabamento, aviso: string | null) => {
    pararDeArrumar.current?.()
    setArrumando(true)
    const { epoca: daPosta, padrao: riqueza } = posta.escolha
    pararDeArrumar.current = mobiliarEmFatias(salaId, plantaNaVez(posta.planta, vezDosMoveis), { epoca: daPosta, padrao: riqueza, ajustes }, () => {
      pararDeArrumar.current = null
      setArrumando(false)
      // O Ctrl+Z levou a planta enquanto os móveis saíam.
      if (paredesNoMapa(useMapStore.getState().map, posta.paredes)) porOsMoveis(posta, vezDosMoveis, ajustes, aviso)
    })
  }
  const porOsMoveis = (posta: PlantaPosta, vezDosMoveis: number, ajustes: AjustesDoAcabamento, aviso: string | null) => {
    const pedido = { salaId, planta: posta.planta, epoca: posta.escolha.epoca, padrao: posta.escolha.padrao, fora: listasDeFora(), vez: vezDosMoveis, ajustes }
    const resultado = useMapStore.getState().outrosMoveis(pedido, posta.chave)
    if (resultado === null) return setNota(P.CAMADA_DOS_MOVEIS_RECUSOU)
    if (resultado.recusa !== undefined) return setNota(P.RECUSA_DA_STORE[resultado.recusa])
    setPostas((antes) => antes.map((p, i) => (i === antes.length - 1 ? { ...p, vezDosMoveis } : p)))
    if (resultado.ficaram.length > 0) setFicaram(resultado.ficaram)
    setNota(aviso)
  }

  const dividida = casaDividida({ regions }, salaId)
  /** A planta do topo ainda é a desta casa: os cômodos dela caem no lugar. */
  const serve = topo !== undefined && topoNoMapa && topo.chaveDaCasa === tela.chaveDaCasa
  const outrosMoveis = () => {
    if (serve) refazerMoveis(topo, topo.vezDosMoveis + 1, acabamento, P.OUTROS_MOVEIS_POSTOS)
  }

  const mudarAcabamento = (novo: AjustesDoAcabamento) => {
    setAcabamento(novo)
    lembrarEscolha({ ajustes: { ...escolhaLembrada().ajustes, acabamento: novo } })
    if (!serve) return
    // Refazer os móveis apagaria o que o mestre mexeu depois da planta: aí a escolha só vale no próximo clique dele.
    if (podeVoltar) refazerMoveis(topo, topo.vezDosMoveis, novo, null)
    else setNota(P.ACABAMENTO_NO_PROXIMO)
  }

  const mudarPortas = (abertas: boolean) => {
    setPortasAbertas(abertas)
    lembrarEscolha({ portasAbertas: abertas })
    if (topo === undefined || !topoNoMapa) return
    // Só as que a planta abre: a porta do quarto que o mestre abriu à mão fica como está.
    const quais = topo.portas.filter((_, i) => topo.planta.portas[i]?.aberta === true)
    useMapStore.getState().abrirPortasDaPlanta(salaId, quais, abertas, podeVoltar ? topo.chave : undefined)
  }

  const mudarPortao = (ligado: boolean) => {
    setPortao(ligado)
    lembrarEscolha({ portao: ligado })
    if (topo === undefined || !topoNoMapa) return
    useMapStore.getState().porPortaoDaPlanta(salaId, topo.planta, ligado, podeVoltar ? topo.chave : undefined)
  }

  const mudarChao = (ligado: boolean) => {
    setChaoPorComodo(ligado)
    lembrarEscolha({ chaoPorComodo: ligado })
    if (topo === undefined || !topoNoMapa) return
    useMapStore.getState().porChaoDosComodos(salaId, topo.planta, topo.escolha.padrao, ligado, podeVoltar ? topo.chave : undefined)
  }

  const voltar = () => {
    if (!podeVoltar) return
    useMapStore.getState().undo()
    setNota(null)
    setFicaram([])
  }

  const tirar = () => {
    const resultado = useMapStore.getState().tirarAPlanta(salaId, { fora: listasDeFora() })
    if (resultado === null) return setNota(P.CAMADA_RECUSOU)
    setPostas([])
    setFicaram(resultado.ficaram)
    setNota(P.textoDoTirar(resultado))
  }

  const trocarEpoca = (nova: Epoca) => {
    setEpoca(nova)
    lembrarEscolha({ epoca: nova })
  }
  const trocarPadrao = (novo: PadraoDaZona) => {
    setPadrao(novo)
    lembrarEscolha({ padrao: novo })
  }

  const naPrimeira = postas.length === 1 && topo !== undefined && !topo.antesTinhaPlanta
  const status =
    topo === undefined || !topoNoMapa
      ? null
      : marcada !== null
        ? P.textoDaPlantaPosta(topo.escolha.tipo, topo.indice + 1, topo.planta.comodos.map((c) => c.comodo.uso))
        : P.textoDaPlantaDeAntes(topo.escolha.tipo, topo.planta.comodos.map((c) => c.comodo.uso))

  return (
    <div className="lb-interior lb-planta">
      <p className="lb-field__hint">{P.DICA_ABERTA}</p>
      <p className="lb-field__hint lb-field__hint--fixa">{P.VALE_PARA_A_CASA}</p>
      {refazendo && <p className="lb-field__hint lb-field__hint--fixa">{oQueSaiNoClique(tirarSoltos)}</p>}
      <ParedesQueNaoFecham salaId={salaId} />
      <EpocaERiqueza epoca={epoca} padrao={padrao} onEpoca={trocarEpoca} onPadrao={trocarPadrao} />
      <TiposDeCasa tipo={tipo} epoca={epoca} padrao={padrao} casas={casas} onEscolher={setPedido} />
      <CoisasEmCimaDosMoveis acabamento={acabamento} onMudar={mudarAcabamento} />
      <div className="lb-field">
        <Toggle label={P.PORTAS_ABERTAS} checked={portasAbertas} describedBy={idDasPortas} onChange={mudarPortas} />
        <p id={idDasPortas} className="lb-field__hint">
          {P.DICA_DAS_PORTAS}
        </p>
        {temPortaAberta && (
          <button type="button" className="lb-btn" onClick={() => useMapStore.getState().abrirPortasDaPlanta(salaId, 'todas', false)}>
            {P.FECHAR_AS_PORTAS}
          </button>
        )}
      </div>

      <div className="lb-field">
        <Toggle label={P.PORTAO_DO_QUINTAL} checked={portao} describedBy={idDoPortao} onChange={mudarPortao} />
        <p id={idDoPortao} className="lb-field__hint">
          {P.DICA_DO_PORTAO}
        </p>
      </div>
      <div className="lb-field">
        <Toggle label={P.CHAO_POR_COMODO} checked={chaoPorComodo} describedBy={idDoChao} onChange={mudarChao} />
        <p id={idDoChao} className="lb-field__hint">
          {P.DICA_DO_CHAO}
        </p>
      </div>

      {motivo !== null ? (
        <p className="lb-planta__motivo">{P.MOTIVO_DO_BOTAO[motivo]}</p>
      ) : (
        <div className="lb-field">
          <div className="lb-section__row">
            <span id={idDasPlantas} className="lb-label">
              {P.ROTULO_DAS_PLANTAS}
            </span>
            <button type="button" className="lb-btn lb-btn--compact" disabled={conjunto === null || tela.desenhando} aria-busy={tela.desenhando} onClick={() => setVez((v) => v + 1)}>
              {tela.desenhando ? P.FAZENDO_PLANTAS : P.MAIS_PLANTAS}
            </button>
          </div>
          {sala.planta !== undefined && temParedeDoMestre({ walls, grid }, sala) && <p className="lb-field__hint lb-field__hint--fixa">{P.PAREDE_SUA_FICA}</p>}
          <GradeDasPlantas
            idDoRotulo={idDasPlantas}
            sala={tela.sala}
            plantas={conjunto?.plantas ?? []}
            tracados={conjunto?.tracados ?? []}
            frases={conjunto?.frases ?? []}
            naoCouberam={naoCouberam}
            moveis={tela.moveis}
            marcada={marcada}
            pondo={pondo !== null && pondo.chave === conjunto?.chave ? pondo.indice : null}
            desenhando={tela.desenhando}
            vazia={conjunto !== null && conjunto.plantas.length === 0 && !tela.desenhando}
            recusa={conjunto?.recusa ?? null}
            onEscolher={escolherPlanta}
            onTentarDeNovo={() => setVez((v) => v + 1)}
          />
          {tela.cabe !== null && (
            <OQueCabeNaCasa
              tipo={tipo}
              padrao={padrao}
              plantas={conjunto?.plantas.length ?? 0}
              cabe={tela.cabe}
              onEscolher={(serve) => {
                if (serve.padrao !== padrao) trocarPadrao(serve.padrao)
                setPedido(serve.tipo)
              }}
            />
          )}
        </div>
      )}

      <div className="lb-interior__status" role="status">
        {pondo !== null && <p className="lb-interior__posto">{P.pondoAPlanta(pondo.indice + 1)}</p>}
        {pondo === null && status !== null && <p className="lb-interior__posto">{status}</p>}
        {nota !== null && <p className="lb-field__hint">{nota}</p>}
      </div>
      <AvisoDosCitados ficaram={ficaram} />
      <TrocarDePlanta
        perde={perguntando?.perde ?? null}
        onCancelar={() => setPerguntando(null)}
        onTrocar={() => {
          setPerguntando(null)
          if (perguntando !== null) pedirPlanta(perguntando.indice)
        }}
      />

      {(topo !== undefined || dividida) && (
        <div className="lb-planta__acoes">
          <div className="lb-interior__acoes">
            <button type="button" className="lb-btn" disabled={!serve || arrumando || pondo !== null} aria-busy={arrumando} aria-describedby={serve ? undefined : idDosOutros} onClick={outrosMoveis}>
              {arrumando ? P.ARRUMANDO : P.OUTROS_MOVEIS}
            </button>
            <button type="button" className="lb-btn" disabled={!podeVoltar} aria-describedby={podeVoltar ? undefined : idDoVoltar} onClick={voltar}>
              {!naPrimeira ? P.VOLTAR_A_ANTERIOR : refazerParedes ? VOLTAR_AS_SUAS_PAREDES : P.VOLTAR_A_VAZIA}
            </button>
          </div>
          {!serve && pondo === null && <MotivoDeEstarParado id={idDosOutros}>{tela.desenhando ? P.PROCURANDO_A_PLANTA : P.OUTROS_MOVEIS_PARADO}</MotivoDeEstarParado>}
          {!podeVoltar && (
            <p id={idDoVoltar} className="lb-field__hint lb-planta__porque">
              {P.VOLTAR_DESLIGADO}
            </p>
          )}
        </div>
      )}
      {temPlanta && (
        <div className="lb-planta__tirar">
          <button type="button" className="lb-btn" aria-describedby={idDoTirar} onClick={tirar}>
            {P.TIRAR}
          </button>
          <p id={idDoTirar} className="lb-field__hint lb-field__hint--fixa">
            {P.DICA_DO_TIRAR}
          </p>
        </div>
      )}
      <button type="button" className="lb-btn lb-btn--ghost" onClick={onFechar}>
        {P.FECHAR}
      </button>
    </div>
  )
}

interface PropsDaGrade {
  idDoRotulo: string
  sala: PlantaDaSala | null
  plantas: readonly PlantaGerada[]
  tracados: readonly TracadoDaPlanta[]
  frases: readonly string[]
  /** O que não coube em cada uma, na ordem das plantas. */
  naoCouberam: readonly (readonly FaltouNaPlanta[])[]
  moveis: ReadonlyMap<number, DesenhoDaMiniatura>
  marcada: number | null
  /** A planta clicada que ainda vai ao mapa. */
  pondo: number | null
  desenhando: boolean
  /** O gerador não deu planta nesta vez: o estado vazio, com "Tentar de novo" (nunca uma grade vazia muda). */
  vazia: boolean
  recusa: RecusaDaPlanta | null
  onEscolher: (indice: number) => void
  onTentarDeNovo: () => void
}

interface PropsDoQueCabe {
  tipo: TipoDeCasa
  padrao: PadraoDaZona
  /** Quantas plantas a casa deu: nenhuma ou uma. */
  plantas: number
  cabe: OQueCabe
  onEscolher: (serve: EscolhaQueServe) => void
}

/** O tamanho em que o tipo cabe e o botão do que serve nesta casa. Chega depois dos cartões: fica embaixo deles, sem empurrar nada. */
function OQueCabeNaCasa({ tipo, padrao, plantas, cabe, onEscolher }: PropsDoQueCabe) {
  const { serve } = cabe
  return (
    <div className="lb-planta__cabe">
      <p className="lb-field__hint lb-field__hint--fixa">{P.textoDoQueCabe(tipo, plantas, cabe)}</p>
      {serve !== null && (
        <button type="button" className="lb-btn" onClick={() => onEscolher(serve)}>
          {P.verOQueServe(serve, padrao)}
        </button>
      )}
    </div>
  )
}

/** A grade "Plantas": a miniatura de cada planta nesta casa e a frase dela; antes da 1ª, a linha de espera. */
function GradeDasPlantas({ idDoRotulo, sala, plantas, tracados, frases, naoCouberam, moveis, marcada, pondo, desenhando, vazia, recusa, onEscolher, onTentarDeNovo }: PropsDaGrade) {
  if (vazia) {
    const texto = recusa === null || recusa === 'semArrumacao' ? P.SEM_PLANTA : P.RECUSA_DO_GERADOR[recusa]
    return (
      <div className="lb-planta__vazia">
        <p className="lb-field__hint">{texto}</p>
        {(recusa === null || recusa === 'semArrumacao') && (
          <button type="button" className="lb-btn" onClick={onTentarDeNovo}>
            {P.TENTAR_DE_NOVO}
          </button>
        )}
      </div>
    )
  }
  if (plantas.length === 0) {
    return (
      <p className="lb-field__hint lb-planta__espera" aria-busy={desenhando}>
        {P.DESENHANDO}
      </p>
    )
  }
  const { emNenhuma, porPlanta } = separarOQueNaoCoube(naoCouberam)
  // A moldura de cada miniatura tem a proporção da casa: a 31x15 não encolhe num quadro de 4:3.
  const proporcao: CSSProperties | undefined = sala === null ? undefined : { aspectRatio: `${sala.caixa.largura} / ${sala.caixa.altura}` }
  return (
    <>
      {emNenhuma.length > 0 && <p className="lb-field__hint lb-field__hint--fixa">{P.textoDoQueNaoCoubeEmNenhuma(emNenhuma)}</p>}
      <div
        className="lb-seg lb-seg--grid lb-planta__grade"
        role="radiogroup"
        aria-labelledby={idDoRotulo}
        aria-busy={desenhando}
        data-desenhando={desenhando ? '' : undefined}
      >
        {plantas.map((planta, indice) => (
          <CartaoDaPlanta
            key={`${indice}:${planta.estrategia}:${planta.espelho ? 'e' : ''}:${planta.semente}`}
            numero={indice + 1}
            frase={frases[indice] ?? ''}
            comodos={P.listaDosComodos(planta.comodos.map((c) => c.comodo.uso))}
            naoCoube={porPlanta[indice] ?? []}
            marcada={indice === marcada}
            pondo={indice === pondo}
            sala={sala}
            tracado={tracados[indice] ?? null}
            desenho={moveis.get(indice) ?? null}
            proporcao={proporcao}
            onEscolher={() => onEscolher(indice)}
          />
        ))}
      </div>
      <LegendaDaMiniatura planta={sala} faixa={null} daPlanta />
    </>
  )
}

interface PropsDoCartao {
  numero: number
  frase: string
  /** "sala, cozinha, 3 quartos, banheiro": o que separa duas plantas da mesma frase. */
  comodos: string
  naoCoube: readonly FaltouNaPlanta[]
  marcada: boolean
  pondo: boolean
  sala: PlantaDaSala | null
  tracado: TracadoDaPlanta | null
  desenho: DesenhoDaMiniatura | null
  proporcao: CSSProperties | undefined
  onEscolher: () => void
}

/** Uma planta: a miniatura (chão, paredes, portas e, quando a fila chegar, os móveis), o nome e a frase. */
function CartaoDaPlanta({ numero, frase, comodos, naoCoube: semLugar, marcada, pondo, sala, tracado, desenho, proporcao, onEscolher }: PropsDoCartao) {
  const idDaFrase = useId()
  return (
    <button
      type="button"
      role="radio"
      aria-checked={marcada}
      aria-label={P.nomeDaPlanta(numero)}
      aria-describedby={idDaFrase}
      className="lb-seg__option lb-interior__cartao lb-planta__cartao"
      aria-busy={pondo}
      data-pronta={desenho !== null ? '' : undefined}
      data-pondo={pondo ? '' : undefined}
      onClick={onEscolher}
    >
      <span className="lb-interior__quadro lb-planta__quadro" style={proporcao}>
        {sala !== null && <MiniaturaDoArranjo planta={sala} desenho={desenho} faixa={null} tracado={tracado} />}
      </span>
      <span className="lb-interior__texto lb-planta__texto">
        <span className="lb-interior__nome">{P.nomeDaPlanta(numero)}</span>
        <span id={idDaFrase} className="lb-planta__descricao">
          <span className="lb-interior__variante lb-planta__frase">{pondo ? P.PONDO_NO_CARTAO : frase}</span>
          {comodos.length > 0 && <span className="lb-planta__comodos">{comodos}</span>}
          {semLugar.length > 0 && <span className="lb-planta__comodos">{P.textoDoQueNaoCoube(semLugar)}</span>}
        </span>
      </span>
    </button>
  )
}
