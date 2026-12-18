import { useEffect, useId, useMemo, useState } from 'react'
import { NOME_DO_JOGO } from '../../minigames/mesa/comum'
import { nomeDoPiso } from '../../lib/pisos'
import { comodosDaCasa, comodosDosPisos, type ModoDoInterior, type PedidoDoInterior } from '../../regras/interior/aplicar'
import { EPOCA_PADRAO, PADRAO_PADRAO } from '../../regras/interior/arranjo'
import { objetosDoComodo, type CitadoQueFicou, type ListasDeFora } from '../../regras/interior/citados'
import { modeloDeInterior, nomeDoModelo, type ModeloDeInterior } from '../../regras/interior/modelos'
import { PRIMEIRA_VEZ } from '../../regras/interior/saidaDaVez'
import { modeloSugerido, modelosNaOrdem } from '../../regras/interior/sugestao'
import { useJogoDeMesaDoMestreStore } from '../../stores/jogoDeMesaDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import type { ResultadoDaEscolha } from '../../stores/mapa/fatiaDoInterior'
import type { Region } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { AvisoDosCitados } from './AvisoDosCitados'
import * as R from './rotulosDoInterior'
import './interior.css'

/*
 * A ESCOLHA DO INTERIOR (Cidade viva, parte 4, I3): os 12 modelos, a época e o padrão. Clicar num modelo enche a sala;
 * "Outro" sorteia outro arranjo; outro modelo troca. Tudo é um passo só do Ctrl+Z: a escolha aberta tem uma chave
 * (`interior:<sala>:<n>`) e lembra os móveis do último clique, que o seguinte tira antes de pôr.
 */

/** A época e o padrão escolhidos, lembrados na sessão (a próxima escolha abre com eles). */
const lembrada: { epoca: Epoca; padrao: PadraoDaZona } = { epoca: EPOCA_PADRAO, padrao: PADRAO_PADRAO }

let escolhasAbertas = 0
/** A chave de um passo do Ctrl+Z: cada escolha aberta (e cada "Mobiliar a casa") tem a sua. */
function novaChave(onde: string): string {
  escolhasAbertas += 1
  return `interior:${onde}:${escolhasAbertas}`
}

/** As mesas com convite ou partida aberta: o Trocar não tira a mesa do jogo de ninguém. */
function listasDeFora(): ListasDeFora {
  const { jogos } = useJogoDeMesaDoMestreStore.getState()
  const partidas = jogos.partidas.filter((p) => !p.acabou).map((p) => ({ propId: p.propId, jogo: NOME_DO_JOGO[p.jogo] }))
  const convites = jogos.convites.map((c) => ({ propId: c.propId, jogo: NOME_DO_JOGO[c.jogo] }))
  return { mesasComJogo: [...partidas, ...convites] }
}

/** Quantas casas cabem na sala (área do polígono sobre a casa): a sugestão pelo tamanho. */
function casasDaSala(sala: Region, grade: number): number {
  let dobro = 0
  for (let i = 0; i < sala.points.length; i += 1) {
    const a = sala.points[i]
    const b = sala.points[(i + 1) % sala.points.length]
    dobro += a.x * b.y - b.x * a.y
  }
  return grade > 0 ? Math.abs(dobro) / 2 / (grade * grade) : 0
}

const modeloDaEpoca = (m: ModeloDeInterior, epoca: Epoca): boolean => m.epoca === 'ambas' || m.epoca === epoca

/** O que o último clique desta escolha pôs. */
interface Aplicado {
  readonly modeloId: string
  readonly modo: ModoDoInterior
  readonly vez: number
  readonly postos: readonly string[]
}

interface Props {
  salaId: string
  onFechar: () => void
}

export function EscolhaDoInterior({ salaId, onFechar }: Props) {
  const regions = useMapStore((s) => s.map.regions)
  const grade = useMapStore((s) => s.map.grid)
  const sala = regions.find((r) => r.id === salaId)
  const [chave] = useState(() => novaChave(salaId))
  const [epoca, setEpoca] = useState<Epoca>(lembrada.epoca)
  const [padrao, setPadrao] = useState<PadraoDaZona>(lembrada.padrao)
  const [modo, setModo] = useState<ModoDoInterior>('trocar')
  const [aplicado, setAplicado] = useState<Aplicado | null>(null)
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const [nota, setNota] = useState<string | null>(null)
  const idDaEpoca = useId()
  const idDoPadrao = useId()
  const idDoModo = useId()
  const idDosModelos = useId()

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
  const temOutroPiso = sala !== undefined && pisos.some((r) => (r.piso ?? 0) !== (sala.piso ?? 0))

  if (sala === undefined) return null

  const mostrar = (modelo: ModeloDeInterior, resultado: ResultadoDaEscolha | null, modoUsado: ModoDoInterior) => {
    if (resultado === null) return
    if (resultado.recusa !== undefined) {
      setNota(R.TEXTO_DA_RECUSA[resultado.recusa])
      return
    }
    setAplicado({ modeloId: modelo.id, modo: modoUsado, vez: resultado.vez, postos: resultado.postos })
    // O aviso dos citados vem do primeiro Trocar; os cliques seguintes da mesma escolha não tiram de novo.
    if (resultado.ficaram.length > 0) setFicaram(resultado.ficaram)
    setNota(R.textoDoQueFaltou(modelo, resultado.faltou))
  }

  const aplicar = (modeloId: string, mudanca: { outro?: boolean; epoca?: Epoca; padrao?: PadraoDaZona } = {}) => {
    const modelo = modeloDeInterior(modeloId)
    if (modelo === undefined) return
    const modoUsado = aplicado?.modo ?? modo
    const pedido: PedidoDoInterior = {
      salaId,
      modeloId,
      modo: modoUsado,
      vez: aplicado?.vez ?? PRIMEIRA_VEZ,
      outro: mudanca.outro === true,
      tirarAntes: aplicado?.postos,
      opcoes: { epoca: mudanca.epoca ?? epoca, padrao: mudanca.padrao ?? padrao },
      fora: listasDeFora(),
    }
    mostrar(modelo, useMapStore.getState().mobiliarSala(pedido, chave), modoUsado)
  }

  const trocarEpoca = (nova: Epoca) => {
    setEpoca(nova)
    lembrada.epoca = nova
    // Trocar a época refaz o modelo aberto (a Ferraria só existe no Medieval: no Moderno, fica como está).
    const aberto = aplicado === null ? undefined : modeloDeInterior(aplicado.modeloId)
    if (aberto !== undefined && modeloDaEpoca(aberto, nova)) aplicar(aberto.id, { epoca: nova })
  }
  const trocarPadrao = (novo: PadraoDaZona) => {
    setPadrao(novo)
    lembrada.padrao = novo
    if (aplicado !== null) aplicar(aplicado.modeloId, { padrao: novo })
  }

  return (
    <div className="lb-interior">
      <p className="lb-field__hint">{R.DICA_ABERTA}</p>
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
          <div className="lb-seg" role="radiogroup" aria-labelledby={idDoModo}>
            {R.MODOS.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={modo === m} className="lb-seg__option" onClick={() => setModo(m)}>
                {R.NOME_DO_MODO[m]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="lb-field">
        <span id={idDosModelos} className="lb-label">
          {R.ROTULO_DOS_MODELOS}
        </span>
        <div className="lb-seg lb-seg--grid lb-interior__modelos" role="radiogroup" aria-labelledby={idDosModelos}>
          {modelos.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={aplicado?.modeloId === m.id} className="lb-seg__option" data-sugerido={m.id === sugerido ? 'sim' : undefined} onClick={() => aplicar(m.id)}>
              {nomeDoModelo(m, epoca)}
            </button>
          ))}
        </div>
      </div>
      {nota !== null && <p className="lb-field__hint">{nota}</p>}
      <AvisoDosCitados ficaram={ficaram} onDesfazer={() => useMapStore.getState().undo()} />
      <div className="lb-interior__acoes">
        <button type="button" className="lb-btn" disabled={aplicado === null} onClick={() => aplicado !== null && aplicar(aplicado.modeloId, { outro: true })}>
          {R.OUTRO}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onFechar}>
          {R.FECHAR}
        </button>
      </div>
      {casa.length > 1 && <MobiliarVarios salaId={salaId} comodos={casa} titulo={R.MOBILIAR_A_CASA} dica={R.DICA_DA_CASA} epoca={epoca} padrao={padrao} modo={modo} grade={grade} />}
      {temOutroPiso && <MobiliarVarios salaId={salaId} comodos={pisos} titulo={R.MOBILIAR_OS_PISOS} dica={R.DICA_DOS_PISOS} epoca={epoca} padrao={padrao} modo={modo} grade={grade} comPiso />}
    </div>
  )
}

interface PropsDosVarios {
  salaId: string
  comodos: readonly Region[]
  titulo: string
  dica: string
  epoca: Epoca
  padrao: PadraoDaZona
  modo: ModoDoInterior
  grade: number
  /** Mostra o piso na frente do nome ("Mobiliar todos os pisos"). */
  comPiso?: boolean
}

/** "Mobiliar a casa" e "Mobiliar todos os pisos": uma linha por cômodo, com o modelo sugerido e trocável. */
function MobiliarVarios({ salaId, comodos, titulo, dica, epoca, padrao, modo, grade, comPiso = false }: PropsDosVarios) {
  const [escolhidos, setEscolhidos] = useState<Readonly<Record<string, string>>>({})
  const [ficaram, setFicaram] = useState<readonly CitadoQueFicou[]>([])
  const idBase = useId()
  const modelos = modelosNaOrdem('').filter((m) => modeloDaEpoca(m, epoca))
  const modeloDe = (r: Region): string => escolhidos[r.id] ?? modeloSugerido(r.room?.name ?? '', casasDaSala(r, grade))
  const mobiliar = () => {
    const pedidos: PedidoDoInterior[] = comodos.map((r) => ({ salaId: r.id, modeloId: modeloDe(r), modo, vez: PRIMEIRA_VEZ, opcoes: { epoca, padrao }, fora: listasDeFora() }))
    const resultados = useMapStore.getState().mobiliarComodos(pedidos, novaChave(`varios:${salaId}`))
    if (resultados !== null) setFicaram(resultados.flatMap((r) => r.ficaram))
  }
  return (
    <div className="lb-interior__varios">
      <span className="lb-label">{titulo}</span>
      <p className="lb-field__hint">{dica}</p>
      {comodos.map((r, i) => (
        <div key={r.id} className="lb-interior__linha">
          <label htmlFor={`${idBase}-${i}`}>{comPiso ? `${nomeDoPiso(r.piso ?? 0)} · ${r.room?.name ?? ''}` : (r.room?.name ?? '')}</label>
          <select id={`${idBase}-${i}`} className="lb-input" value={modeloDe(r)} onChange={(e) => setEscolhidos({ ...escolhidos, [r.id]: e.target.value })}>
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {nomeDoModelo(m, epoca)}
              </option>
            ))}
          </select>
        </div>
      ))}
      <button type="button" className="lb-btn lb-btn--block" onClick={mobiliar}>
        {titulo}
      </button>
      <AvisoDosCitados ficaram={ficaram} onDesfazer={() => useMapStore.getState().undo()} />
    </div>
  )
}
