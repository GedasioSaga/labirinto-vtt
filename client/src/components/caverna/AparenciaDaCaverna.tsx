import { COR_DO_ESCURO, ROCHAS_DA_CAVERNA } from '../../regras/caverna/aparencia'
import { outraSemente } from '../../stores/cidade/fazerACidade'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import { tintaDaCaverna } from '../../texturas/caverna/cores'
import type { AparenciaDaCaverna as Aparencia, CavernaDoMapa, RochaDaCaverna } from '../../types/mapa/caverna'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import arenito from './amostras/arenito.webp'
import cinza from './amostras/cinza.webp'
import cristal from './amostras/cristal.webp'
import gelo from './amostras/gelo.webp'
import parda from './amostras/parda.webp'
import vulcanica from './amostras/vulcanica.webp'
import { emHex } from './corDaCaverna'

const AMOSTRAS: Readonly<Record<RochaDaCaverna, string>> = { cinza, parda, vulcanica, gelo, arenito, cristal }
const ROCHAS = ROCHAS_DA_CAVERNA.map(({ id, nome }) => ({ valor: id, nome }))

const REGUAS: readonly { readonly campo: 'enrugada' | 'pedras' | 'plantas' | 'umidade'; readonly rotulo: string; readonly menos: string; readonly mais: string; readonly muda: (v: number) => Partial<Aparencia> }[] = [
  { campo: 'enrugada', rotulo: 'Parede', menos: 'Lisa', mais: 'Enrugada', muda: (enrugada) => ({ enrugada }) },
  { campo: 'pedras', rotulo: 'Pedra solta', menos: 'Nenhuma', mais: 'Muita', muda: (pedras) => ({ pedras }) },
  { campo: 'plantas', rotulo: 'Plantas na beira', menos: 'Nenhuma', mais: 'Muitas', muda: (plantas) => ({ plantas }) },
  { campo: 'umidade', rotulo: 'Umidade', menos: 'Seca', mais: 'Molhada', muda: (umidade) => ({ umidade }) },
]

const emPorcento = (v: number): string => `${Math.round(v * 100)}%`

export function CorDaCaverna({ campo, rotulo, valor, daRocha, voltar = 'Voltar à da rocha', aoMudar }: {
  readonly campo: string
  readonly rotulo: string
  /** Ausente = a da rocha. */
  readonly valor: string | undefined
  readonly daRocha: string
  readonly voltar?: string
  readonly aoMudar: (cor: string | undefined) => void
}) {
  const id = `lb-caverna-${campo}`
  return (
    <div className="lb-field lb-caverna-cor">
      <label className="lb-label" htmlFor={id}>{rotulo}</label>
      <CampoDeCorComPipeta id={id} value={valor ?? daRocha} onChange={aoMudar} rotuloDaPipeta={`Pegar do mapa a ${rotulo.toLowerCase()}`} />
      {valor !== undefined && <button type="button" className="lb-btn" onClick={() => aoMudar(undefined)}>{voltar}</button>}
    </div>
  )
}

/** A cara da caverna do andar, ou a da que ainda vai nascer. O que se cavou não muda com nada daqui. */
export function AparenciaDaCaverna({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const daMao = useFerramentaDaCaverna((s) => s.aparencia)
  const setAparencia = useFerramentaDaCaverna((s) => s.setAparencia)
  const mudarACaverna = useMapStore((s) => s.mudarACaverna)
  const valor = caverna?.aparencia ?? daMao
  const mudar = (muda: Partial<Aparencia>, juntar?: string): void => {
    if (caverna === undefined) setAparencia(muda)
    else mudarACaverna({ aparencia: muda }, juntar)
  }
  const { face, chao } = tintaDaCaverna({ ...valor, corDaPedra: undefined, corDoChao: undefined })
  return (
    <>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">
          Rocha
          <output>{ROCHAS.find((r) => r.valor === valor.rocha)?.nome}</output>
        </p>
        <GrupoDeEscolha
          rotulo="Rocha"
          className="lb-caverna-rochas"
          opcaoClassName="lb-caverna-rocha"
          opcoes={ROCHAS}
          valor={valor.rocha}
          aoEscolher={(rocha) => mudar({ rocha })}
          desenhar={(id) => <img src={AMOSTRAS[id]} alt="" width={162} height={93} draggable={false} />}
        />
      </div>
      {REGUAS.map(({ campo, rotulo, menos, mais, muda }) => (
        <div key={campo}>
          <p className="lb-label lb-caverna-rotulo" aria-hidden="true">{rotulo}</p>
          <Regua id={`lb-caverna-${campo}`} rotulo={rotulo} menos={menos} mais={mais} valor={valor[campo]} aoMudar={(v, juntar) => mudar(muda(v), juntar)} />
        </div>
      ))}
      <CorDaCaverna campo="pedra" rotulo="Cor da pedra" valor={valor.corDaPedra} daRocha={emHex(face)} aoMudar={(corDaPedra) => mudar({ corDaPedra }, 'cor-da-pedra')} />
      <CorDaCaverna campo="chao" rotulo="Cor do chão" valor={valor.corDoChao} daRocha={emHex(chao)} aoMudar={(corDoChao) => mudar({ corDoChao }, 'cor-do-chao-da-caverna')} />
      <Regua id="lb-caverna-escuro" rotulo="Escuridão" limites={[0, 1]} passo={0.05} dizer={emPorcento} valor={valor.escuro ?? 0} aoMudar={(escuro, juntar) => mudar({ escuro }, juntar)} />
      {(valor.escuro ?? 0) > 0 && (
        <>
          <CorDaCaverna campo="cor-do-escuro" rotulo="Cor do escuro" valor={valor.corDoEscuro} daRocha={COR_DO_ESCURO} voltar="Voltar à cor de sempre" aoMudar={(corDoEscuro) => mudar({ corDoEscuro }, 'cor-do-escuro')} />
          <p className="lb-field__hint">Só dentro da caverna, de dia também. A tocha, o cristal e a lava abrem claros nela. Para a jogadora ver só o que a luz alcança, ligue Cena escura na página da Cena.</p>
        </>
      )}
      {caverna !== undefined && (
        <div className="lb-field">
          <button type="button" className="lb-btn lb-btn--block" onClick={() => mudarACaverna({ grao: outraSemente() })}>Sorteio novo</button>
          <p className="lb-field__hint">Muda só as dobras da pedra, o cascalho e as plantas. O que você cavou fica igual.</p>
        </div>
      )}
    </>
  )
}
