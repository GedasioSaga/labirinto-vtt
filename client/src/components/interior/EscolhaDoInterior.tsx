import { useEffect, useId, useMemo, useState } from 'react'
import { nadaEmCima } from '../../regras/interior/acabamento/nadaEmCima'
import { comodosDaCasa, comodosDosPisos, type ModoDoInterior, type PedidoDoInterior } from '../../regras/interior/aplicar'
import { objetosDoComodo, type CitadoQueFicou } from '../../regras/interior/citados'
import { modeloDeInterior, nomeDoModelo, type ModeloDeInterior } from '../../regras/interior/modelos'
import type { ArranjoSalvo, ReceitaDoArranjo } from '../../regras/interior/meusArranjos'
import { pedidoDaReceita, type OndeAplicar } from '../../regras/interior/receita'
import { PRIMEIRA_VEZ, type OpcoesDaSaida } from '../../regras/interior/saidaDaVez'
import { modeloSugerido, modelosNaOrdem } from '../../regras/interior/sugestao'
import { todasAsVariantes, VARIANTE_DE_BASE } from '../../regras/interior/variantes'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { ResultadoDaEscolha } from '../../stores/mapa/fatiaDoInterior'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { AjustesDoArranjo } from './AjustesDoArranjo'
import { casasDaSala, listasDeFora, modeloDaEpoca, novaChave, passoDosMoveisNoTopo } from './apoioDaEscolha'
import { AvisoDosCitados } from './AvisoDosCitados'
import { nomeDaVariante, plantaDaSala, type DesenhoDaMiniatura, type FaixaDaSala, type PlantaDaSala } from './desenhoDaMiniatura'
import { escolhaLembrada, lembrarEscolha, opcoesDaSaida, type AjustesDoArranjo as Ajustes } from './escolhaLembrada'
import { GuardarArranjo } from './GuardarArranjo'
import { LegendaDaMiniatura, MiniaturaDoArranjo } from './MiniaturaDoArranjo'
import { MeusArranjos } from './MeusArranjos'
import { MobiliarVarios } from './MobiliarVarios'
import * as R from './rotulosDoInterior'
import { useMiniaturas, type ItemDaMiniatura } from './useMiniaturas'
import { proximaVersao, versaoServe, versoesDasReceitas, versoesDaSala } from './versoesDaSala'
import { VersoesDoModelo } from './VersoesDoModelo'
import './interior.css'

/*
 * A ESCOLHA DO INTERIOR (Cidade viva, parte 4, I3): os modelos em cartões, cada um com a miniatura do arranjo nesta
 * sala; a época, a riqueza e os ajustes. Clicar num modelo enche a sala e abre as versões dele (`VersoesDoModelo`):
 * clicar numa versão a põe; "Outra versão", ou o mesmo cartão de novo, passa à próxima; outro modelo troca. Tudo é um passo só do Ctrl+Z: a
 * escolha aberta tem uma chave (`interior:<sala>:<n>`) e lembra os móveis do último clique, que o seguinte tira antes
 * de pôr.
 */

/** O que o último clique desta escolha pôs. */
interface Aplicado {
  readonly modeloId: string
  readonly modo: ModoDoInterior
  readonly vez: number
  readonly postos: readonly string[]
  /** O id da versão posta (`VARIANTE_DE_BASE` na base): fica marcada, e a época ou a riqueza nova a mantém se servir. */
  readonly variante: string
  /** Só da Casa inteira: o modelo de cada zona, na ordem (o status diz "sala, cozinha, 2 quartos"). */
  readonly zonas?: readonly string[]
  /** A época, a riqueza e os ajustes com que o clique saiu: com o modelo, a versão e a vez, a receita da estrela. */
  readonly usadas: Usadas
}

interface Usadas {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly ajustes: Ajustes
}

/** O clique que veio de um cartão de "Meus arranjos": ele fica marcado, e o aviso da versão que caiu vai ao status. */
interface DaReceita {
  readonly id: string
  readonly aviso: string | null
}

interface Props {
  salaId: string
  onFechar: () => void
}

/** O que muda num clique além do modelo: a versão escolhida, o sorteio de outro arranjo e as opções novas. */
interface Mudanca {
  readonly variante?: string
  readonly outro?: boolean
  /** A vez em que a procura do `outro` começa; ausente = a da escolha. */
  readonly vez?: number
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly ajustes?: Ajustes
}

export function EscolhaDoInterior({ salaId, onFechar }: Props) {
  const props = useMapStore((s) => s.map.props)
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
  // O arranjo de "Meus arranjos" que o último clique aplicou (marcado no cartão); outro clique tira a marca.
  const [receitaAplicada, setReceitaAplicada] = useState<string | null>(null)
  const meus = useAdventureStore((s) => s.adventure?.arranjos)
  // O Desfazer volta a sala de antes enquanto o passo desta escolha for o último do Ctrl+Z; outra edição do mestre por
  // cima apaga o botão (desfaria ela, não a escolha).
  const podeDesfazer = useMapStore((s) => aplicado !== null && passoDosMoveisNoTopo(s.past, s.map, aplicado.postos))
  // A chave e a régua das coisas em cima não mudam nada nesta sala? A tela diz por quê, ao lado delas.
  const semNadaEmCima = useMapStore((s) => {
    if (aplicado === null) return null
    const postos = new Set(aplicado.postos)
    return nadaEmCima(s.map.props.filter((p) => postos.has(p.id)))
  })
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
    setReceitaAplicada(null)
  }, [postosNoMapa])

  const casa = useMemo(() => comodosDaCasa({ regions }, salaId), [regions, salaId])
  // A Casa inteira (zonas sem parede) saiu da lista em 18/12/2026 (parte 5, P7a): o dono a achou horrível, e a casa
  // grande agora se divide em cômodos de verdade pelo "Dividir em cômodos" da ficha. O arranjo guardado dela em
  // "Meus arranjos" ainda se aplica, e o status dela continua abaixo.
  const casasLivres = sala === undefined ? 0 : casasDaSala(sala, grade)
  const nomeDaSala = sala?.room?.name ?? ''
  const sugerido = sala === undefined ? 'quarto' : modeloSugerido(nomeDaSala, casasLivres)
  const modelos = useMemo(() => modelosNaOrdem(sugerido).filter((m) => modeloDaEpoca(m, epoca)), [sugerido, epoca])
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
  const comVariante = (variante: string): OpcoesDaSaida => ({ ...opcoes, variante })

  // As versões do modelo aberto nesta sala, da mesma grade que o clique usa. O mapa entra pelas referências da sala:
  // a ficha que anda não refaz a lista.
  const versoes = useMemo(
    () => (aplicado === null ? [] : versoesDaSala(useMapStore.getState().map, { salaId, modeloId: aplicado.modeloId, modo: aplicado.modo, vez: aplicado.vez, tirarAntes: aplicado.postos, opcoes, fora: listasDeFora() })),
    [aplicado, opcoes, salaId, props, regions, walls, grade],
  )
  // A versão posta continua forçada enquanto servir: o cartão do modelo aberto mostra a sala que está posta.
  const varianteAberta = aplicado !== null && versaoServe(versoes, aplicado.variante) ? aplicado.variante : undefined

  // A fila das miniaturas: as versões primeiro (é para onde o mestre olha depois do clique), depois os modelos.
  const idDaVersao = (varianteId: string): string => `${aplicado?.modeloId ?? ''}:${varianteId}`
  const itensDasVersoes: ItemDaMiniatura[] =
    aplicado === null || versoes.length < 2 ? [] : versoes.map((v) => ({ id: idDaVersao(v.id), pedido: pedidoDe(aplicado.modeloId, comVariante(v.id)) }))
  const itensDosCartoes: ItemDaMiniatura[] = modelos.map((m) => ({
    id: m.id,
    pedido: m.id === aplicado?.modeloId && varianteAberta !== undefined ? pedidoDe(m.id, comVariante(varianteAberta)) : pedidoDe(m.id),
  }))
  // "Meus arranjos": só os de modelo que esta versão do app conhece. Cada cartão é o clique que ele faria agora.
  const conhecidos = useMemo(() => (meus ?? []).filter((a) => modeloDeInterior(a.modeloId) !== undefined), [meus])
  const ondeDaReceita = (): OndeAplicar => ({ salaId, modo: modoDaVez, tirarAntes: aplicado?.postos, fora: listasDeFora() })
  const servemDasReceitas = useMemo(
    () => (conhecidos.length === 0 ? new Map<string, readonly string[]>() : versoesDasReceitas(useMapStore.getState().map, ondeDaReceita(), conhecidos)),
    [conhecidos, aplicado, modoDaVez, salaId, props, regions, walls, grade],
  )
  const idDoMeu = (id: string): string => `meu:${id}`
  const itensDosMeus: ItemDaMiniatura[] = conhecidos.map((a) => ({ id: idDoMeu(a.id), pedido: pedidoDaReceita(a, ondeDaReceita(), servemDasReceitas.get(a.id) ?? []).pedido }))
  const itens = [...itensDasVersoes, ...itensDosMeus, ...itensDosCartoes]
  const chaveDosCartoes = JSON.stringify([itens.map((i) => i.id), modoDaVez, vezDaEscolha, aplicado?.postos ?? [], opcoes, varianteAberta ?? null, conhecidos])
  const miniaturas = useMiniaturas(salaId, itens, opcoes.faixa ?? {}, chaveDosCartoes)

  if (sala === undefined) return null

  const mostrar = (modelo: ModeloDeInterior, resultado: ResultadoDaEscolha | null, modoUsado: ModoDoInterior, usadas: Usadas, daReceita?: DaReceita) => {
    // `null`: a camada Objetos recusou (travada ou escondida). O clique não fica mudo: diz o porquê.
    if (resultado === null) {
      setNota(R.CAMADA_RECUSOU)
      return
    }
    if (resultado.recusa !== undefined) {
      setNota(R.TEXTO_DA_RECUSA[resultado.recusa])
      return
    }
    const zonas = resultado.zonas?.map((z) => z.modelo)
    setAplicado({ modeloId: modelo.id, modo: modoUsado, vez: resultado.vez, postos: resultado.postos, variante: resultado.variante ?? VARIANTE_DE_BASE, usadas, ...(zonas === undefined ? {} : { zonas }) })
    setReceitaAplicada(daReceita?.id ?? null)
    // O aviso dos citados vem do primeiro Trocar; os cliques seguintes da mesma escolha não tiram de novo.
    if (resultado.ficaram.length > 0) setFicaram(resultado.ficaram)
    const partes = [daReceita?.aviso ?? null, R.textoDoQueFaltou(modelo, resultado.faltou, resultado.variante)].filter((t) => t !== null)
    setNota(partes.length === 0 ? null : partes.join(' '))
  }

  const aplicar = (modeloId: string, mudanca: Mudanca = {}) => {
    const modelo = modeloDeInterior(modeloId)
    if (modelo === undefined) return
    const modoUsado = aplicado?.modo ?? modo
    const usadas: Usadas = { epoca: mudanca.epoca ?? epoca, padrao: mudanca.padrao ?? padrao, ajustes: mudanca.ajustes ?? ajustes }
    const o = opcoesDaSaida(usadas.epoca, usadas.padrao, usadas.ajustes)
    const semVersao = pedidoDe(modeloId, o)
    const variante = mudanca.variante ?? versaoQueFica(modeloId, semVersao)
    const pedido: PedidoDoInterior = { ...semVersao, vez: mudanca.vez ?? semVersao.vez, opcoes: variante === undefined ? o : { ...o, variante }, outro: mudanca.outro === true }
    mostrar(modelo, useMapStore.getState().mobiliarSala(pedido, chave), modoUsado, usadas)
  }

  /**
   * Um cartão de "Meus arranjos": a receita na grade desta sala, no mesmo passo do Ctrl+Z da escolha. A escolha passa a
   * ter a época, a riqueza e os ajustes da receita (o mestre segue mexendo dali). A versão que não serve aqui cai como
   * hoje, e o status diz qual saiu.
   */
  const aplicarReceita = (arranjo: ArranjoSalvo) => {
    const modelo = modeloDeInterior(arranjo.modeloId)
    if (modelo === undefined) return
    const onde = ondeDaReceita()
    const servem = versoesDasReceitas(useMapStore.getState().map, onde, [arranjo]).get(arranjo.id) ?? []
    const { pedido, versaoCaiu } = pedidoDaReceita(arranjo, onde, servem)
    const usadas: Usadas = { epoca: arranjo.epoca, padrao: arranjo.padrao, ajustes: arranjo.ajustes }
    setEpoca(usadas.epoca)
    setPadrao(usadas.padrao)
    setAjustes(usadas.ajustes)
    lembrarEscolha(usadas)
    const resultado = useMapStore.getState().mobiliarSala(pedido, chave)
    const saiu = resultado?.variante ?? VARIANTE_DE_BASE
    const aviso = versaoCaiu && resultado !== null && resultado.recusa === undefined ? R.versaoNaoServe(nomeDaVariante(modelo, arranjo.variante), nomeDaVariante(modelo, saiu)) : null
    mostrar(modelo, resultado, onde.modo, usadas, { id: arranjo.id, aviso })
  }

  /** No mesmo modelo, a versão posta fica enquanto servir às opções novas (a Câmara do nobre é só Rica). */
  const versaoQueFica = (modeloId: string, pedido: PedidoDoInterior): string | undefined => {
    if (aplicado === null || aplicado.modeloId !== modeloId) return undefined
    return versaoServe(versoesDaSala(useMapStore.getState().map, pedido), aplicado.variante) ? aplicado.variante : undefined
  }

  /**
   * "Outra versão", e o clique de novo no cartão do modelo aberto: a próxima versão da grade, na mesma vez (a sala da
   * miniatura dela). Dada a volta na lista, ou com uma versão só, a vez seguinte. A sala nunca se repete enquanto houver
   * outra: se a versão daria a que já está posta, a regra procura adiante (`regras/interior/outraSala.ts`).
   */
  const outraVersao = () => {
    if (aplicado === null) return
    const proxima = proximaVersao(versoes, aplicado.variante)
    const deuAVolta = proxima === null || proxima === versoes[0].id
    aplicar(aplicado.modeloId, { ...(proxima === null ? {} : { variante: proxima }), outro: true, vez: aplicado.vez + (deuAVolta ? 1 : 0) })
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
  const receitaPosta: ReceitaDoArranjo | null =
    aplicado === null || aplicado.postos.length === 0 ? null : { modeloId: aplicado.modeloId, variante: aplicado.variante, vez: aplicado.vez, ...aplicado.usadas }
  const descricaoDe = (a: ArranjoSalvo): string => {
    const m = modeloDeInterior(a.modeloId)
    return m === undefined ? '' : R.descricaoDoArranjo(nomeDoModelo(m, a.epoca), nomeDaVariante(m, a.variante), a.epoca, a.padrao)
  }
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
      <MeusArranjos
        arranjos={conhecidos}
        marcado={receitaAplicada}
        planta={planta}
        faixa={miniaturas.faixa}
        desenhoDe={(id) => miniaturas.desenhos.get(idDoMeu(id)) ?? null}
        descricaoDe={descricaoDe}
        onAplicar={aplicarReceita}
      />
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
              onEscolher={() => (aplicado?.modeloId === m.id ? outraVersao() : aplicar(m.id))}
            />
          ))}
        </div>
        <LegendaDaMiniatura planta={planta} faixa={miniaturas.faixa} />
      </div>
      {aberto !== undefined && aplicado !== null && (
        <VersoesDoModelo
          versoes={versoes}
          total={todasAsVariantes(aberto).length}
          marcada={aplicado.variante}
          planta={planta}
          faixa={miniaturas.faixa}
          desenhoDe={(id) => miniaturas.desenhos.get(idDaVersao(id)) ?? null}
          onEscolher={(variante) => aplicar(aberto.id, { variante })}
          onOutra={outraVersao}
        />
      )}
      <div className="lb-interior__status" role="status">
        {aberto !== undefined && aplicado !== null && (
          <p className="lb-interior__posto">
            {aplicado.postos.length === 0
              ? R.nadaCoube(nomeDoModelo(aberto, epoca))
              : aberto.casaInteira === true
                ? R.textoDaCasaInteira(nomeDaVariante(aberto, aplicado.variante), (aplicado.zonas ?? []).map((id) => ({ id, nome: modeloDeInterior(id)?.nome ?? id })))
                : R.textoDoPosto(nomeDoModelo(aberto, epoca), nomeDaVariante(aberto, aplicado.variante))}
          </p>
        )}
        {nota !== null && <p className="lb-field__hint">{nota}</p>}
        {aplicado !== null && aplicado.postos.length > 0 && <p className="lb-field__hint">{R.DICA_DEPOIS}</p>}
      </div>
      {receitaPosta !== null && aberto !== undefined && (
        <GuardarArranjo receita={receitaPosta} sugestao={R.nomeSugerido(nomeDoModelo(aberto, receitaPosta.epoca), nomeDaVariante(aberto, receitaPosta.variante))} />
      )}
      <AvisoDosCitados ficaram={ficaram} />
      <div className="lb-interior__acoes">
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
      <AjustesDoArranjo ajustes={ajustes} avisoDeCima={semNadaEmCima === null ? null : R.NADA_EM_CIMA[semNadaEmCima]} onMudar={mudarAjustes} />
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
      <span className="lb-interior__texto">
        <span className="lb-interior__nome">{nome}</span>
        {variante !== null && (
          <span id={idDaVariante} className="lb-interior__variante">
            {variante}
          </span>
        )}
      </span>
    </button>
  )
}
