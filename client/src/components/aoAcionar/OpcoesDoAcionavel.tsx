/**
 * AS OPÇÕES DO ACIONÁVEL (automação dos acionáveis, fatia d1; plano §3 e §4): "Quem aciona" fica à vista (é a decisão
 * que o mestre mais troca: "eu aprovo" nos que quer vigiar); o raro mora em "Mais opções", fechado: só de perto,
 * puxar de novo, a trava e "emperrada quando" com a frase. Cada mudança é um passo do Ctrl+Z; o texto digitado junta
 * num passo só.
 */
import { useEffect, useId, useRef } from 'react'
import type { AutomacaoDoAcionavel, DeNovoDaLista, EmperradaQuando, QuemAciona } from '../../types/map'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import { comMaiuscula, type GestoDoAcionavel } from '../../regras/automacao/frases'
import { cortarFrase, DE_NOVO_DA_LISTA, FRASE_DA_AUTOMACAO_MAX, ID_DA_AUTOMACAO_MAX, novaAutomacao, QUEM_ACIONA, TRAVA_S } from '../../regras/automacao/limites'
import { useMapStore, type AcionavelDoMapa, type OpcoesDaAutomacao } from '../../stores/mapStore'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Nota } from '../grimorio/Nota'
import { irParaOMestre } from '../livro/irPara'
import { Toggle } from '../Toggle'
import { NumeroComPassos } from './LinhaDoEfeito'
import * as R from './rotulosDoAoAcionar'

export interface OpcoesDoAcionavelProps {
  acionavel: AcionavelDoMapa
  automacao: AutomacaoDoAcionavel | undefined
  gesto: GestoDoAcionavel
  estados: readonly EstadoDoMundo[]
  /** Fatia d2: muda quando o modelo "emperrada" liga a opção; "Mais opções" abre e vai à vista. */
  abrirMais?: number
}

/** O "emperrada quando" que nasce do interruptor: o primeiro estado, ou "falta um item" sem estado nenhum. */
function emperradaNova(estados: readonly EstadoDoMundo[]): EmperradaQuando {
  const estado = estados[0]
  return {
    ligada: true,
    quando: estado === undefined ? { tipo: 'semItem', item: '' } : { tipo: 'estado', estadoId: estado.id, valor: estado.valores[0] ?? estado.atual },
    frase: '',
    fraseAoJogador: false,
  }
}

function Emperrada({ acionavel, emperrada, estados }: { acionavel: AcionavelDoMapa; emperrada: EmperradaQuando; estados: readonly EstadoDoMundo[] }) {
  const ids = useId()
  const gravar = (nova: EmperradaQuando, juntar?: string) => useMapStore.getState().mudarOpcaoDaAutomacao(acionavel, { emperrada: nova }, juntar)
  const { quando } = emperrada
  const estado = quando.tipo === 'estado' ? estados.find((e) => e.id === quando.estadoId) : undefined
  return (
    <>
      <CampoSeg
        nomeAcessivel={R.EMPERRADA}
        opcoes={[
          { valor: 'estado', rotulo: R.EMPERRA_POR_ESTADO },
          { valor: 'semItem', rotulo: R.EMPERRA_SEM_ITEM },
        ]}
        valor={quando.tipo}
        onChange={(tipo) => {
          if (tipo === quando.tipo) return
          const primeiro = estados[0]
          gravar({ ...emperrada, quando: tipo === 'semItem' || primeiro === undefined ? { tipo: 'semItem', item: '' } : { tipo: 'estado', estadoId: primeiro.id, valor: primeiro.valores[0] ?? primeiro.atual } })
        }}
      />
      {quando.tipo === 'estado' && estados.length === 0 && <Nota ir={{ rotulo: R.IR_PARA_AVENTURA, onClick: irParaOMestre('aventura') }}>{R.SEM_ESTADOS}</Nota>}
      {quando.tipo === 'estado' && estados.length > 0 && (
        <div className="lb-ao-acionar__linha">
          <label className="lb-label" htmlFor={`${ids}-estado`}>
            {R.ESTADO}
          </label>
          <select
            id={`${ids}-estado`}
            className="gr-entrada"
            value={estado?.id ?? ''}
            onChange={(e) => {
              const escolhido = estados.find((s) => s.id === e.target.value)
              if (escolhido !== undefined) gravar({ ...emperrada, quando: { tipo: 'estado', estadoId: escolhido.id, valor: escolhido.valores[0] ?? escolhido.atual } })
            }}
          >
            {estado === undefined && <option value="">—</option>}
            {estados.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
          {estado !== undefined && (
            <select className="gr-entrada" aria-label={`${R.VALOR}: ${estado.nome}`} value={quando.valor} onChange={(e) => gravar({ ...emperrada, quando: { ...quando, valor: e.target.value } })}>
              {estado.valores.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {quando.tipo === 'semItem' && (
        <div className="lb-field">
          <label className="lb-label" htmlFor={`${ids}-item`}>
            {R.ITEM}
          </label>
          <input id={`${ids}-item`} className="gr-entrada" maxLength={ID_DA_AUTOMACAO_MAX} value={quando.item} onChange={(e) => gravar({ ...emperrada, quando: { tipo: 'semItem', item: e.target.value } }, `emperrada:${acionavel.id}:item`)} />
        </div>
      )}
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${ids}-frase`}>
          {R.FRASE_DA_EMPERRADA}
        </label>
        <input
          id={`${ids}-frase`}
          className="gr-entrada"
          maxLength={FRASE_DA_AUTOMACAO_MAX}
          placeholder="A válvula não gira: o eixo-mestre está parado."
          value={emperrada.frase}
          onChange={(e) => gravar({ ...emperrada, frase: cortarFrase(e.target.value) }, `emperrada:${acionavel.id}:frase`)}
        />
      </div>
      <Toggle label={R.FRASE_AO_JOGADOR} checked={emperrada.fraseAoJogador} describedBy={`${ids}-dica-frase`} onChange={(fraseAoJogador) => gravar({ ...emperrada, fraseAoJogador })} />
      <p className="lb-field__hint" id={`${ids}-dica-frase`}>
        {R.DICA_DA_FRASE}
      </p>
    </>
  )
}

export function OpcoesDoAcionavel({ acionavel, automacao, gesto, estados, abrirMais = 0 }: OpcoesDoAcionavelProps) {
  const ids = useId()
  const mais = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (abrirMais === 0 || mais.current === null) return
    mais.current.open = true
    mais.current.scrollIntoView({ block: 'nearest' })
  }, [abrirMais])
  const a = automacao ?? novaAutomacao()
  const mudar = (opcoes: OpcoesDaAutomacao, juntar?: string) => useMapStore.getState().mudarOpcaoDaAutomacao(acionavel, opcoes, juntar)
  const emperradaLigada = a.emperrada?.ligada === true
  const rotuloDoDeNovo = `${comMaiuscula(gesto)} de novo`
  return (
    <>
      <div className="lb-field">
        <CampoSeg<QuemAciona> rotulo={R.QUEM_ACIONA_ROTULO} opcoes={QUEM_ACIONA.map((valor) => ({ valor, rotulo: R.ROTULO_DO_QUEM[valor] }))} valor={a.quem} onChange={(quem) => mudar({ quem })} />
        <p className="lb-field__hint">{R.DICA_DO_QUEM[a.quem]}</p>
      </div>
      <details ref={mais} className="lb-ao-acionar__mais">
        <summary>
          <b>{R.MAIS_OPCOES}</b> · {R.resumoDasOpcoes(a.soDePerto, a.deNovo, a.travaS, emperradaLigada)}
        </summary>
        <div className="lb-ao-acionar__mais-corpo">
          <div className="lb-field">
            <Toggle label={R.SO_DE_PERTO} checked={a.soDePerto} describedBy={`${ids}-perto`} onChange={(soDePerto) => mudar({ soDePerto })} />
            <p className="lb-field__hint" id={`${ids}-perto`}>
              {R.DICA_SO_DE_PERTO}
            </p>
          </div>
          <CampoSeg<DeNovoDaLista> rotulo={rotuloDoDeNovo} opcoes={DE_NOVO_DA_LISTA.map((valor) => ({ valor, rotulo: R.ROTULO_DO_DE_NOVO[valor] }))} valor={a.deNovo} onChange={(deNovo) => mudar({ deNovo })} />
          <div className="lb-field">
            <div className="lb-ao-acionar__linha">
              <span className="lb-label">{R.TRAVA_ROTULO}</span>
              <NumeroComPassos rotulo={R.TRAVA_ROTULO} valor={a.travaS} faixa={TRAVA_S} passo={1} mostrar={(s) => (s === 0 ? 'sem trava' : `${s} s`)} onChange={(travaS) => mudar({ travaS }, `trava:${acionavel.id}`)} />
            </div>
            <p className="lb-field__hint">{R.DICA_DA_TRAVA}</p>
          </div>
          <Toggle
            label={R.EMPERRADA}
            checked={emperradaLigada}
            onChange={(liga) => mudar({ emperrada: a.emperrada === undefined ? (liga ? emperradaNova(estados) : null) : { ...a.emperrada, ligada: liga } })}
          />
          {a.emperrada !== undefined && emperradaLigada && <Emperrada acionavel={acionavel} emperrada={a.emperrada} estados={estados} />}
        </div>
      </details>
    </>
  )
}
