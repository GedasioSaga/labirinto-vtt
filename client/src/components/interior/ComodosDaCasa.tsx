import { useId, useMemo, useState } from 'react'
import type { ModoDoInterior } from '../../regras/interior/aplicar'
import { modeloDeInterior, nomeDoModelo, type ModeloDeInterior } from '../../regras/interior/modelos'
import type { LugarDosComodos } from '../../regras/interior/planta/comodosAchados'
import { useMapStore } from '../../stores/mapStore'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { Toggle } from '../Toggle'
import { AjustesDoArranjo } from './AjustesDoArranjo'
import { AvisoDosCitados } from './AvisoDosCitados'
import { desenhoDosComodos, moveisDosComodos } from './desenhoDosComodos'
import { EpocaERiqueza } from './EpocaERiqueza'
import { escolhaLembrada, lembrarEscolha, type AjustesDoArranjo as Ajustes } from './escolhaLembrada'
import { MiniaturaDosComodos } from './MiniaturaDosComodos'
import * as C from './rotulosDosComodos'
import * as R from './rotulosDoInterior'
import { useComodosDaCasa, type LinhaDoComodo } from './useComodosDaCasa'
import './interior.css'
import './comodos.css'

/*
 * OS CÔMODOS QUE A CASA JÁ TEM (27/12/2026; pedido do dono: "Se a casa já tiver paredes internas desenhadas por ele, o app
 * mobilia cada cômodo que já existe"). A casa em miniatura com os cômodos numerados, uma linha por cômodo com o que ele
 * parece ser e o modelo trocável, "Mobiliar" em cada linha e um botão para todos. Nada mexe nas paredes nem nas portas.
 */

interface Props {
  lugar: LugarDosComodos
  onFechar: () => void
}

/** Somar vem marcado: o que o dono já pôs dentro não some sem ele pedir. */
const MODOS: readonly ModoDoInterior[] = ['somar', 'trocar']

export function ComodosDaCasa({ lugar, onFechar }: Props) {
  const [epoca, setEpoca] = useState<Epoca>(() => escolhaLembrada().epoca)
  const [padrao, setPadrao] = useState<PadraoDaZona>(() => escolhaLembrada().padrao)
  const [ajustes, setAjustes] = useState<Ajustes>(() => escolhaLembrada().ajustes)
  const [janelasLivres, setJanelasLivres] = useState(() => escolhaLembrada().janelasLivres)
  const [vaoSepara, setVaoSepara] = useState(() => escolhaLembrada().vaoSepara)
  const [modo, setModo] = useState<ModoDoInterior>('somar')
  const [aceso, setAceso] = useState<string | null>(null)
  const tela = useComodosDaCasa(lugar, { epoca, padrao, ajustes, modo, janelasLivres, vaoSepara })
  const { comodos, linhas, rodando } = tela
  const grid = useMapStore((s) => s.map.grid)
  const walls = useMapStore((s) => s.map.walls)
  const regions = useMapStore((s) => s.map.regions)
  const props = useMapStore((s) => s.map.props)
  const desenho = useMemo(() => desenhoDosComodos({ walls, grid }, comodos), [walls, grid, comodos])
  const moveis = useMemo(() => moveisDosComodos({ regions, props }, comodos), [regions, props, comodos])
  const idDoModo = useId()
  const idDaDicaDoModo = useId()
  const idDasJanelas = useId()
  const idDoVao = useId()
  const idDaDicaDasAcoes = useId()

  const faltam = linhas.filter((l) => l.falta).length
  const nadaEscolhido = linhas.every((l) => l.modelo === null)

  if (desenho === null) {
    return (
      <div className="lb-interior">
        <p className="lb-field__hint lb-field__hint--fixa">{C.SUMIRAM}</p>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onFechar}>
          {R.FECHAR}
        </button>
      </div>
    )
  }

  return (
    <div className="lb-interior lb-comodos">
      <p className="lb-field__hint lb-field__hint--fixa">{C.DICA}</p>
      <EpocaERiqueza
        epoca={epoca}
        padrao={padrao}
        onEpoca={(nova) => {
          setEpoca(nova)
          lembrarEscolha({ epoca: nova })
        }}
        onPadrao={(novo) => {
          setPadrao(novo)
          lembrarEscolha({ padrao: novo })
        }}
      />
      {tela.temMoveis && (
        <div className="lb-field">
          <span id={idDoModo} className="lb-label">
            {C.JA_TEM_MOVEIS}
          </span>
          <div className="lb-seg lb-seg--rows" role="radiogroup" aria-labelledby={idDoModo} aria-describedby={idDaDicaDoModo}>
            {MODOS.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={modo === m} className="lb-seg__option" onClick={() => setModo(m)}>
                {R.NOME_DO_MODO[m]}
              </button>
            ))}
          </div>
          <p id={idDaDicaDoModo} className="lb-field__hint">
            {C.DICA_DO_MODO}
          </p>
        </div>
      )}
      <MiniaturaDosComodos desenho={desenho} moveis={moveis} modelos={linhas.map((l) => l.modelo)} aceso={aceso} />
      <ol className="lb-comodos__lista">
        {linhas.map((linha) => (
          <Linha
            key={linha.comodo.id}
            linha={linha}
            modelos={tela.modelos}
            epoca={epoca}
            rodando={rodando}
            onAcender={(acende) => setAceso((antes) => (acende ? linha.comodo.id : antes === linha.comodo.id ? null : antes))}
            onEscolher={(modelo) => tela.escolher(linha.comodo.id, modelo)}
            onMobiliar={() => tela.mobiliarUm(linha)}
          />
        ))}
      </ol>
      {tela.passagens > 0 && (
        <div className="lb-field">
          <Toggle
            label={C.VAO_SEPARA}
            checked={vaoSepara}
            describedBy={idDoVao}
            onChange={(ligado) => {
              setVaoSepara(ligado)
              lembrarEscolha({ vaoSepara: ligado })
            }}
          />
          <p id={idDoVao} className="lb-field__hint">
            {C.DICA_DO_VAO}
          </p>
        </div>
      )}
      <button type="button" className="lb-btn lb-btn--block" disabled={nadaEscolhido} aria-busy={rodando} onClick={tela.mobiliarTodos}>
        {rodando ? C.MOBILIANDO : nadaEscolhido ? C.NADA_ESCOLHIDO : faltam === 0 ? C.OUTRA_VERSAO_EM_TODOS : C.botaoDeTodos(faltam)}
      </button>
      <div className="lb-interior__status" role="status">
        {tela.nota !== null && <p className="lb-interior__posto">{tela.nota}</p>}
      </div>
      <AvisoDosCitados ficaram={tela.ficaram} />
      <div className="lb-interior__acoes">
        <button type="button" className="lb-btn" disabled={!tela.podeDesfazer || rodando} aria-describedby={idDaDicaDasAcoes} onClick={tela.desfazer}>
          {R.DESFAZER}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onFechar}>
          {R.FECHAR}
        </button>
      </div>
      <p id={idDaDicaDasAcoes} className="lb-field__hint">
        {C.DICA_DO_CTRL_Z}
      </p>
      <div className="lb-field">
        <Toggle
          label={C.JANELAS_LIVRES}
          checked={janelasLivres}
          describedBy={idDasJanelas}
          onChange={(livres) => {
            setJanelasLivres(livres)
            lembrarEscolha({ janelasLivres: livres })
          }}
        />
        <p id={idDasJanelas} className="lb-field__hint">
          {C.DICA_DAS_JANELAS}
        </p>
      </div>
      <AjustesDoArranjo
        ajustes={ajustes}
        avisoDeCima={null}
        onMudar={(mudanca) => {
          const novos = { ...ajustes, ...mudanca }
          setAjustes(novos)
          lembrarEscolha({ ajustes: novos })
        }}
      />
    </div>
  )
}

interface PropsDaLinha {
  linha: LinhaDoComodo
  modelos: readonly ModeloDeInterior[]
  epoca: Epoca
  rodando: boolean
  onAcender: (acende: boolean) => void
  onEscolher: (modelo: string | null) => void
  onMobiliar: () => void
}

/** Um cômodo: o número do desenho, o tamanho, o que ele parece (ou quantos móveis ganhou), o modelo e o botão dele. */
function Linha({ linha, modelos, epoca, rodando, onAcender, onEscolher, onMobiliar }: PropsDaLinha) {
  const { comodo, numero, modelo, palpite, moveis } = linha
  const idDoTexto = useId()
  const nome = comodo.emprestada ? '' : (comodo.regiao.room?.name?.trim() ?? '')
  const parece = palpite.modelo === null ? undefined : modeloDeInterior(palpite.modelo)
  const botao = moveis !== null && !linha.falta ? C.OUTRA_VERSAO : C.MOBILIAR
  return (
    <li className="lb-comodos__linha" onPointerEnter={() => onAcender(true)} onPointerLeave={() => onAcender(false)} onFocus={() => onAcender(true)} onBlur={() => onAcender(false)}>
      <span className="lb-comodos__titulo">{C.tituloDoComodo(numero, nome, comodo.colunas, comodo.linhas)}</span>
      <span id={idDoTexto} className="lb-comodos__texto" data-pronto={moveis !== null && moveis > 0 ? '' : undefined}>
        {moveis === null ? C.textoDoPalpite(parece === undefined ? null : nomeDoModelo(parece, epoca), palpite.porque) : C.mobiliadoCom(moveis)}
      </span>
      <select className="lb-input" aria-label={C.rotuloDoModelo(numero)} aria-describedby={idDoTexto} value={modelo ?? ''} onChange={(e) => onEscolher(e.target.value === '' ? null : e.target.value)}>
        {modelos.map((m) => (
          <option key={m.id} value={m.id}>
            {nomeDoModelo(m, epoca)}
          </option>
        ))}
        <option value="">{C.DEIXAR_COMO_ESTA}</option>
      </select>
      <button type="button" className="lb-btn" disabled={modelo === null} aria-busy={rodando} aria-label={C.doComodo(botao, numero)} onClick={onMobiliar}>
        {botao}
      </button>
    </li>
  )
}
