/** AS VISTAS NA TELA: os botões e a legenda no canto do mapa, e a gaveta Vistas. Clicar de novo na ligada a tira. Só o mestre vê as cores. */
import { rampaDa, VISTAS_DA_CIDADE, type VistaDaCidade } from '../../../regras/construtor/vistas'
import { useMaoDoConstrutor } from '../../../stores/construtor/maoDoConstrutor'
import { Icone } from '../pecas'
import { useConta, useOlhar } from '../useOlhar'
import { tonsDaVista } from './desenharVista'
import './vistas.css'

function Botoes({ rotulo }: { readonly rotulo: string }) {
  const vista = useMaoDoConstrutor((s) => s.vista)
  const verCom = useMaoDoConstrutor((s) => s.verCom)
  return (
    <div className="lb-ctr-vistas__botoes" role="group" aria-label={rotulo}>
      {VISTAS_DA_CIDADE.map(({ id, nome, dica }) => <button key={id} type="button" className="lb-ctr-bt" aria-pressed={vista === id} title={dica} onClick={() => verCom(vista === id ? null : id)}>{nome}</button>)}
    </div>
  )
}

export function VistasNoCanto() {
  const vista = useMaoDoConstrutor((s) => s.vista)
  const naGaveta = useMaoDoConstrutor((s) => s.gaveta === 'vistas' && !s.fechada)
  // Com a gaveta aberta os botões já estão nela: no canto fica só a legenda.
  return (
    <div className="lb-ctr-vistas">
      {!naGaveta && <Botoes rotulo="Ver a cidade por" />}
      {vista !== null && <Legenda vista={vista} />}
    </div>
  )
}

export const GavetaDasVistas = () => (
  <>
    <p className="lb-ctr-dica">Cores no mapa para enxergar a cidade de outro jeito. Clique de novo para tirar. Só você vê.</p>
    <div className="lb-ctr-controles"><Botoes rotulo="Ver a cidade por" /></div>
  </>
)

function Legenda({ vista }: { readonly vista: VistaDaCidade }) {
  const olhar = useOlhar()
  const conta = useConta()
  const verCom = useMaoDoConstrutor((s) => s.verCom)
  const nome = VISTAS_DA_CIDADE.find((v) => v.id === vista)?.nome ?? ''
  const rampa = rampaDa(vista)
  return (
    <section className="lb-ctr-legenda" aria-label={`Legenda: ${nome}`}>
      <header>
        <b>{nome}</b>
        <button type="button" aria-label="Tirar as cores do mapa" title="Tirar as cores do mapa" onClick={() => verCom(null)}><Icone nome="fechar" /></button>
      </header>
      {rampa !== null ? (
        <>
          <i className="lb-ctr-legenda__rampa" style={{ background: `linear-gradient(90deg, ${rampa.rampa.join(', ')})` }} />
          <p><span>{rampa.pouco}</span><span>{rampa.muito}</span></p>
        </>
      ) : (
        <ul>
          {olhar !== null && conta !== null && tonsDaVista(olhar, conta, vista).map((t) => <li key={t.nome}><i className="lb-ctr-ponto" style={{ background: t.cor }} /><span>{t.nome}</span><small>{t.casas.length.toLocaleString('pt-BR')}</small></li>)}
        </ul>
      )}
    </section>
  )
}
