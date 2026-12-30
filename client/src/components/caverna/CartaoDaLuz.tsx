import { luzTocada, LUZES_DA_CAVERNA, movelDaLuz, tamanhoDaLuz, tipoDaLuz, TAMANHO_DA_LUZ, type LuzNaMao, type MudaNaLuz, type TipoDeLuz } from '../../regras/caverna/luzDaCaverna'
import { comLuminoso, ehLuminoso } from '../../lib/mobilia/luminosos'
import { comLuzDaPeca } from '../../lib/mobilia/luzDaPeca'
import { opcoesDoPainel, versaoEmVigor, versoesDoMovel } from '../../lib/mobilia/versoes'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { Prop, TipoMobilia } from '../../types/map'
import { ApagarNoFim, Cabeca } from '../cidade/Cabeca'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { Regua } from '../cidade/Regua'
import { LuzDaPeca } from '../LuzDaPeca'
import { Toggle } from '../Toggle'

/** O CARTÃO DA LUZ DA CAVERNA (tecla L): a próxima luz, ou a que o clique escolheu. */

const TIPOS = LUZES_DA_CAVERNA.map(({ id, nome }) => ({ valor: id, nome }))
const DICAS: Readonly<Record<TipoDeLuz, string>> = {
  tocha: 'Perto da rocha ela se prende na parede e ilumina para o lado aberto. No meio do salão, nasce de pé.',
  lampiao: 'Clique onde ele fica.',
  cristal: 'Clique onde ele nasce, na beira ou no meio do salão.',
  cogumelo: 'Clique onde a moita nasce.',
  facho: 'A luz que cai por um buraco no teto. Clique onde ela bate no chão.',
}
const emVezes = (v: number): string => `${Math.round(v * 100)}%`

function Versao({ movel, versao, mudar }: { readonly movel: TipoMobilia; readonly versao: string | undefined; readonly mudar: (versao: string) => void }) {
  const opcoes = opcoesDoPainel(movel, versao).map(({ id, nome }) => ({ valor: id, nome }))
  if (opcoes.length < 2) return null
  const rotulo = versoesDoMovel(movel)?.rotulo ?? 'Versão'
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">{rotulo}</p>
      <GrupoDeEscolha rotulo={rotulo} className="lb-seg lb-seg--grid" opcaoClassName="lb-seg__option" opcoes={opcoes} valor={versaoEmVigor(movel, versao) ?? opcoes[0].valor} aoEscolher={mudar} />
    </div>
  )
}

/** O que há em comum na próxima luz e na escolhida. `peca`: a do mapa, ou uma de mentira com o que está na mão. */
function CaraDaLuz({ peca, movel, tamanho, mudar }: { readonly peca: Parameters<typeof LuzDaPeca>[0]['prop']; readonly movel: TipoMobilia; readonly tamanho: number; readonly mudar: (muda: MudaNaLuz, juntar?: string) => void }) {
  return (
    <>
      <Versao movel={movel} versao={peca.mobiliaVersao} mudar={(versao) => mudar({ versao })} />
      <LuzDaPeca prop={peca} onMudar={mudar} />
      <Regua id="lb-caverna-luz-tamanho" rotulo="Tamanho" limites={[TAMANHO_DA_LUZ.minimo, TAMANHO_DA_LUZ.maximo]} passo={TAMANHO_DA_LUZ.passo} dizer={emVezes} valor={tamanho} aoMudar={(novo, juntar) => mudar({ tamanho: novo }, juntar)} />
    </>
  )
}

/** A próxima luz como peça, para o cartão ler o que vale nela. */
function pecaDaMao(movel: TipoMobilia, mao: LuzNaMao): Prop {
  const crua: Prop = { id: 'mao', src: '', x: 0, y: 0, width: 1, height: 1, linkedMapPath: null, mobilia: movel, ...(mao.versao === undefined ? {} : { mobiliaVersao: mao.versao }) }
  return comLuzDaPeca(ehLuminoso(movel) ? comLuminoso(crua, { forca: mao.forca }) : crua, { cor: mao.cor, alcance: mao.alcance, forca: mao.forca })
}

export function CartaoDaLuz() {
  const map = useMapStore((s) => s.map)
  const mudarALuz = useMapStore((s) => s.mudarALuzDaCaverna)
  const removeProp = useMapStore((s) => s.removeProp)
  const { tipoDeLuz, setTipoDeLuz, luzes, setLuz, tocada, tocar } = useFerramentaDaCaverna()
  const escolhida = luzTocada(map, tocada)
  if (escolhida?.mobilia !== undefined) {
    const { id, mobilia } = escolhida
    const tipo = TIPOS.find((t) => t.valor === tipoDaLuz(escolhida))
    return (
      <>
        <Cabeca titulo={tipo?.nome ?? 'Luz'}>O que você mudar aqui vale já nesta luz</Cabeca>
        <button type="button" className="lb-btn lb-btn--block" onClick={() => tocar(null)}>Voltar para a próxima luz</button>
        <CaraDaLuz peca={escolhida} movel={mobilia} tamanho={tamanhoDaLuz(escolhida, map.grid)} mudar={(muda, juntar) => mudarALuz(id, muda, juntar)} />
        <p className="lb-field__hint">Para mudar de lugar, arraste com a Selecionar.</p>
        <ApagarNoFim onClick={() => removeProp(id)}>Apagar esta luz</ApagarNoFim>
      </>
    )
  }
  const mao = luzes[tipoDeLuz]
  const movel = movelDaLuz(tipoDeLuz, mao)
  return (
    <>
      <Cabeca titulo="Luz nova">Cada clique põe uma</Cabeca>
      <div className="lb-field">
        <GrupoDeEscolha rotulo="Qual luz" className="lb-seg lb-seg--grid" opcaoClassName="lb-seg__option" opcoes={TIPOS} valor={tipoDeLuz} aoEscolher={setTipoDeLuz} />
        <p className="lb-field__hint">{DICAS[tipoDeLuz]}</p>
      </div>
      {tipoDeLuz === 'cogumelo' && <Toggle label="Cogumelo gigante" checked={mao.grande === true} onChange={(grande) => setLuz('cogumelo', { grande, versao: null })} />}
      <CaraDaLuz peca={pecaDaMao(movel, mao)} movel={movel} tamanho={mao.tamanho} mudar={(muda) => setLuz(tipoDeLuz, muda)} />
      <p className="lb-field__hint">Um clique numa luz que já está no mapa escolhe ela para mudar aqui.</p>
    </>
  )
}
