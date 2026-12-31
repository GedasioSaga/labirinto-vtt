import { ENFEITES, quantoHa } from '../../regras/caverna/enfeites'
import { PINCEL_DA_CAVERNA } from '../../regras/caverna/gestos'
import { useFerramentaDaCaverna, type JeitoDosEnfeites } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import { nasceNaRocha } from '../../texturas/caverna/soltos'
import type { CavernaDoMapa, EnfeiteDaCaverna } from '../../types/mapa/caverna'
import { Toggle } from '../Toggle'
import { Cabeca } from '../cidade/Cabeca'
import { Escolha } from '../cidade/Escolha'
import { Regua } from '../cidade/Regua'
import { ReguaDeMedida } from './ReguaDeMedida'

/** AS PLANTAS, OS COGUMELOS E AS PEDRAS DO CHÃO, à vista em todos os modos: cada um com a chave e a régua dele. E o cartão do pincel que os tira e põe num lugar só. */

const NOMES: Readonly<Record<EnfeiteDaCaverna, { readonly nome: string; readonly nenhum: string; readonly muito: string }>> = {
  plantas: { nome: 'Plantas', nenhum: 'Nenhuma', muito: 'Muitas' },
  cogumelos: { nome: 'Cogumelos e raízes', nenhum: 'Nenhum', muito: 'Muitos' },
  pedras: { nome: 'Pedras', nenhum: 'Nenhuma', muito: 'Muitas' },
  estalagmites: { nome: 'Pontas de pedra', nenhum: 'Nenhuma', muito: 'Muitas' },
}

export function PlantasEPedras({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const { aparencia: daMao, setAparencia, enfeitesDeAntes, guardarEnfeite } = useFerramentaDaCaverna()
  const mudarACaverna = useMapStore((s) => s.mudarACaverna)
  const aparencia = caverna?.aparencia ?? daMao
  const ha = quantoHa(aparencia)
  function mudar(que: EnfeiteDaCaverna, valor: number, juntar?: string): void {
    // As que seguiam a régua das plantas ficam com o que valia: mexer numa não leva as outras.
    const { plantas, cogumelos, estalagmites } = ha
    const muda = que === 'pedras' ? { pedras: valor } : { plantas, cogumelos, estalagmites, [que]: valor }
    if (caverna === undefined) setAparencia(muda)
    else mudarACaverna({ aparencia: muda }, juntar)
  }
  function trocar(que: EnfeiteDaCaverna, ligado: boolean): void {
    if (!ligado) guardarEnfeite(que, ha[que])
    mudar(que, ligado ? enfeitesDeAntes[que] : 0)
  }
  return (
    <div className="lb-field lb-caverna-enfeites" role="group" aria-label="Plantas e pedras no chão">
      <p className="lb-label lb-cidade-titulo">Plantas e pedras no chão</p>
      {ENFEITES.map((que) => (
        <div key={que}>
          <Toggle label={NOMES[que].nome} checked={ha[que] > 0} onChange={(ligado) => trocar(que, ligado)} />
          <Regua id={`lb-caverna-${que}`} rotulo={`Quanto de ${NOMES[que].nome.toLowerCase()}`} menos={NOMES[que].nenhum} mais={NOMES[que].muito} valor={ha[que]} aoMudar={(v, juntar) => mudar(que, v, juntar)} />
          {!nasceNaRocha(aparencia.rocha, que) && <p className="lb-field__hint">Nesta rocha não nasce sozinho. Para pôr, use o modo Plantas e pedras.</p>}
        </div>
      ))}
    </div>
  )
}

const JEITOS: readonly { readonly id: JeitoDosEnfeites; readonly nome: string }[] = [{ id: 'tirar', nome: 'Tirar' }, { id: 'por', nome: 'Pôr' }, { id: 'voltar', nome: 'Como estava' }]
const QUANTAS = [{ id: 'poucas', nome: 'Poucas' }, { id: 'muitas', nome: 'Muitas' }] as const // as const: os dois ids, e não um texto qualquer

export function CartaoDosEnfeites({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const { enfeites: { tocam, jeito, muitas }, setEnfeites, pincel, setPincel } = useFerramentaDaCaverna()
  const porEnfeites = useMapStore((s) => s.porEnfeitesNaCaverna)
  return (
    <>
      <Cabeca titulo="Plantas e pedras">Muda só onde o pincel passa</Cabeca>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">O que o pincel toca</p>
        <div className="lb-caverna-tocam" role="group" aria-label="O que o pincel toca">
          {ENFEITES.map((que) => (
            <button key={que} type="button" className="lb-btn lb-btn--compact" aria-pressed={tocam.includes(que)} onClick={() => setEnfeites({ tocam: ENFEITES.filter((e) => tocam.includes(e) !== (e === que)) })}>
              {NOMES[que].nome}
            </button>
          ))}
        </div>
      </div>
      <Escolha rotulo="O que ele faz" opcoes={JEITOS} valor={jeito} aoEscolher={(novo) => setEnfeites({ jeito: novo })} />
      {jeito === 'por' && <Escolha rotulo="Quantas" opcoes={QUANTAS} valor={muitas ? 'muitas' : 'poucas'} aoEscolher={(quantas) => setEnfeites({ muitas: quantas === 'muitas' })} />}
      <ReguaDeMedida id="lb-caverna-pincel" rotulo="Pincel" faixa={PINCEL_DA_CAVERNA} valor={pincel} aoMudar={setPincel} />
      <p className="lb-field__hint">{jeito === 'voltar' ? 'Onde passar, volta a valer o sorteio e as réguas de baixo.' : 'O que você tira não volta com outra rocha nem com outro sorteio. Alt troca tirar por pôr.'}</p>
      {caverna?.enfeites !== undefined && <button type="button" className="lb-btn lb-btn--block" onClick={() => porEnfeites(undefined)}>Voltar tudo ao sorteio</button>}
    </>
  )
}
