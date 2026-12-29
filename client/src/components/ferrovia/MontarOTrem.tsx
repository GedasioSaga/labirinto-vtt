import { type CSSProperties, useState } from 'react'
import { CARROS_QUE_ENTRAM, comVagao, podeMover, podeTirar } from '../../regras/ferrovia/fila'
import { lugarComEstesVagoes } from '../../regras/ferrovia/porNaLinha'
import { AVISO_NO_TRILHO, avisoDeFabrica, ESPERA_NA_PONTA, forcaDoEfeito, TETO_DE_VAGOES, VELOCIDADE, type EfeitoDoTrem } from '../../regras/ferrovia/trem'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { mapaComOsTrensDeAgora, useTrensStore } from '../../stores/trensStore'
import { COR_DE_FABRICA, CORES_DO_TREM } from '../../texturas/meioTermo/trem'
import type { CargaDoMinerio, TipoDeVagao, Trem } from '../../types/mapa/trens'
import { Toggle } from '../Toggle'
import { Regua } from '../TrilhosControls'
import { MapaDeDentroDoTrem } from './MapaDeDentroDoTrem'
import { linhaDoTrem, NOME_DA_CARGA, NOME_DA_LINHA, NOME_DO_VAGAO } from './nomes'
import { armarMudanca, novoVagao, porqueNaoCabe } from './porTrem'

/** MONTAR O TREM: a fila de vagões, a cor e a carga do escolhido, a velocidade, as opções e as forças. */
const CARGAS: readonly CargaDoMinerio[] = ['carvao', 'ferro', 'areia', 'vazio']
const FORCAS: readonly { qual: EfeitoDoTrem; nome: string }[] = [
  { qual: 'fumaca', nome: 'Fumaça' },
  { qual: 'balanco', nome: 'Balanço' },
  { qual: 'som', nome: 'Som das rodas e do motor' },
  { qual: 'apito', nome: 'Apito' },
]
const NOME_DA_COR = ['Verde-azulado', 'Azul', 'Verde', 'Ocre', 'Ferrugem', 'Vinho', 'Cinza', 'Aço claro'] as const

const emPorcento = (valor: number): string => (valor === 0 ? 'Desligado' : `${valor}%`)
const pintado = (cor: string): CSSProperties => ({ '--lb-cor-do-vagao': cor }) as CSSProperties // a variável é nossa: o tipo do React não a conhece

export function MontarOTrem({ trem, caminhoDoMapa }: { trem: Trem; caminhoDoMapa: string | null }) {
  const { mudarTrem, porVagao, mudarVagao, tirarVagao, moverVagao, apagarTrem } = useMapStore.getState()
  const [escolhido, setEscolhido] = useState(trem.vagoes[0]?.id)
  const i = Math.max(0, trem.vagoes.findIndex((v) => v.id === escolhido))
  const vagao = trem.vagoes[i]
  const linha = linhaDoTrem(trem)
  // O metrô é elétrico: não tem fumaça.
  const forcas = linha === 'metro' ? FORCAS.filter(({ qual }) => qual !== 'fumaca') : FORCAS

  const por = (tipo: TipoDeVagao): void => {
    const map = mapaComOsTrensDeAgora(useMapStore.getState().map)
    const novo = novoVagao(tipo)
    const lugar = lugarComEstesVagoes(map, map.trens?.find((t) => t.id === trem.id) ?? trem, comVagao(trem.vagoes, novo))
    if (lugar.tipo !== 'cabe') {
      useToastStore.getState().push('info', porqueNaoCabe(lugar, trem.vagoes))
      return
    }
    porVagao(trem.id, novo)
    setEscolhido(novo.id)
  }

  return (
    <div className="lb-trem__montar">
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-trem-nome">
          Nome (só você vê)
        </label>
        <input id="lb-trem-nome" className="lb-input" type="text" maxLength={60} value={trem.nome ?? ''} placeholder={NOME_DA_LINHA[linha]} onChange={(e) => mudarTrem(trem.id, ({ nome: _antes, ...resto }) => (e.target.value === '' ? resto : { ...resto, nome: e.target.value }), 'nome')} />
      </div>

      <div className="lb-trem__fila" role="radiogroup" aria-label="Vagões, da frente para trás">
        {trem.vagoes.map((v, onde) => (
          <button key={v.id} type="button" role="radio" aria-checked={onde === i} className="lb-trem__vagao" data-tipo={v.tipo} style={pintado(v.cor ?? COR_DE_FABRICA[v.tipo])} onClick={() => setEscolhido(v.id)}>
            <i aria-hidden="true" />
            {NOME_DO_VAGAO[v.tipo]}
          </button>
        ))}
      </div>

      {vagao !== undefined && (
        <div className="lb-field">
          <span className="lb-label" id="lb-trem-cor">
            Cor: {NOME_DO_VAGAO[vagao.tipo].toLowerCase()}
          </span>
          <div className="lb-trem__cores" role="radiogroup" aria-labelledby="lb-trem-cor">
            {CORES_DO_TREM.map((cor, c) => (
              <button key={cor} type="button" role="radio" aria-checked={(vagao.cor ?? COR_DE_FABRICA[vagao.tipo]) === cor} aria-label={NOME_DA_COR[c]} title={NOME_DA_COR[c]} className="lb-trem__cor" style={pintado(cor)} onClick={() => mudarVagao(trem.id, vagao.id, (v) => ({ ...v, cor }))} />
            ))}
          </div>
          {vagao.tipo === 'minerio' && (
            <div className="lb-seg" role="radiogroup" aria-label="Carga">
              {CARGAS.map((carga) => (
                <button key={carga} type="button" role="radio" aria-checked={(vagao.carga ?? 'carvao') === carga} className="lb-seg__option" onClick={() => mudarVagao(trem.id, vagao.id, (v) => ({ ...v, carga }))}>
                  {NOME_DA_CARGA[carga]}
                </button>
              ))}
            </div>
          )}
          {podeTirar(trem.vagoes, i) && (
            <div className="lb-trem__linha">
              <button type="button" className="lb-btn lb-btn--compact" disabled={!podeMover(trem.vagoes, i, -1)} onClick={() => moverVagao(trem.id, vagao.id, -1)}>
                Para a frente
              </button>
              <button type="button" className="lb-btn lb-btn--compact" disabled={!podeMover(trem.vagoes, i, 1)} onClick={() => moverVagao(trem.id, vagao.id, 1)}>
                Para trás
              </button>
              <button type="button" className="lb-btn lb-btn--compact" onClick={() => tirarVagao(trem.id, vagao.id)}>
                Tirar
              </button>
            </div>
          )}
        </div>
      )}

      <div className="lb-field">
        <span className="lb-label">{linha === 'metro' ? 'Pôr mais um' : 'Pôr no fim'}</span>
        {trem.vagoes.length >= TETO_DE_VAGOES ? (
          <p className="lb-field__hint">Um trem leva até {TETO_DE_VAGOES} carros.</p>
        ) : (
          <div className="lb-trem__linha">
            {CARROS_QUE_ENTRAM[linha].map((tipo) => (
              <button key={tipo} type="button" className="lb-btn lb-btn--compact" onClick={() => por(tipo)}>
                {NOME_DO_VAGAO[tipo]}
              </button>
            ))}
          </div>
        )}
      </div>

      <Regua id="lb-trem-velocidade" rotulo="Velocidade" valor={trem.velocidade} min={VELOCIDADE.minima} max={VELOCIDADE.maxima} passo={1} texto={`${trem.velocidade} casas por segundo`} onChange={(velocidade) => mudarTrem(trem.id, (t) => ({ ...t, velocidade }), 'velocidade')} />
      {trem.sozinho !== undefined && (
        <Regua id="lb-trem-espera" rotulo="Espera na ponta da linha" valor={trem.sozinho.esperaS} min={ESPERA_NA_PONTA.minima} max={ESPERA_NA_PONTA.maxima} passo={1} texto={`${trem.sozinho.esperaS} s`} onChange={(esperaS) => mudarTrem(trem.id, (t) => ({ ...t, sozinho: { esperaS } }), 'espera')} />
      )}
      <Toggle label="Parar nas estações" checked={trem.passaDireto !== true} onChange={(liga) => mudarTrem(trem.id, ({ passaDireto: _antes, ...resto }) => (liga ? resto : { ...resto, passaDireto: true }))} />
      <Toggle label="Passar por cima de quem estiver no trilho" checked={trem.passa === true} onChange={(liga) => mudarTrem(trem.id, ({ passa: _antes, ...resto }) => (liga ? { ...resto, passa: true } : resto))} />
      <Toggle label="Avisar quem está no trilho" checked={trem.aviso !== undefined} onChange={(liga) => mudarTrem(trem.id, ({ aviso: _antes, ...resto }) => (liga ? { ...resto, aviso: avisoDeFabrica() } : resto))} />
      {trem.aviso !== undefined && (
        <>
          <Regua id="lb-trem-aviso" rotulo="Quanto antes" valor={trem.aviso.antesS} min={AVISO_NO_TRILHO.antesS.minima} max={AVISO_NO_TRILHO.antesS.maxima} passo={1} texto={`${trem.aviso.antesS} s`} onChange={(antesS) => mudarTrem(trem.id, (t) => ({ ...t, aviso: { ...avisoDeFabrica(), ...t.aviso, antesS } }), 'aviso')} />
          <Regua id="lb-trem-tremor" rotulo="Força do tremor" valor={trem.aviso.tremor} min={0} max={100} passo={5} texto={emPorcento(trem.aviso.tremor)} onChange={(tremor) => mudarTrem(trem.id, (t) => ({ ...t, aviso: { ...avisoDeFabrica(), ...t.aviso, tremor } }), 'tremor')} />
        </>
      )}
      <Toggle label="Oculto para jogadores" checked={trem.secret === true} onChange={(liga) => mudarTrem(trem.id, ({ secret: _antes, ...resto }) => (liga ? { ...resto, secret: true } : resto))} />
      {forcas.map(({ qual, nome }) => {
        const valor = forcaDoEfeito(trem.efeitos, qual)
        return <Regua key={qual} id={`lb-trem-${qual}`} rotulo={nome} valor={valor} min={0} max={100} passo={5} texto={emPorcento(valor)} onChange={(forca) => mudarTrem(trem.id, (t) => ({ ...t, efeitos: { ...t.efeitos, [qual]: forca } }), qual)} />
      })}
      {linha === 'metro' && <MapaDeDentroDoTrem trem={trem} caminhoDoMapa={caminhoDoMapa} />}
      <div className="lb-trem__linha">
        <button type="button" className="lb-btn lb-btn--compact" onClick={() => armarMudanca(trem)}>
          Mudar de lugar
        </button>
        <button
          type="button"
          className="lb-btn lb-btn--compact"
          onClick={() => {
            // Com jogador lá dentro ele fica, e o console também.
            if (apagarTrem(trem.id)) useTrensStore.getState().abrir(null)
          }}
        >
          Apagar o trem
        </button>
      </div>
    </div>
  )
}
