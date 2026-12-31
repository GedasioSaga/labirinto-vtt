import { CENAS_PRONTAS, comACenaPronta } from '../../regras/relevo/cenasProntas'
import { CARA_PADRAO, dizerAltura, TETO } from '../../regras/relevo/medidas'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { usePlantasDoRelevo } from '../../stores/plantasDoRelevo'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { Regua } from '../cidade/Regua'
import { Chave, Material } from './EscolhasDoRelevo'
import { ReguasDasPlantas } from './PlantasDoRelevo'

const NEVE_PADRAO = 6
const COR_DA_PEDRA_PADRAO = '#8b8379'
const porCento = (v: number): string => `${Math.round(v * 100)}%`

const REGUAS = [
  { campo: 'nevoa', rotulo: 'Névoa nos andares de baixo' },
  { campo: 'sombra', rotulo: 'Sombra da altura' },
  { campo: 'beiraClara', rotulo: 'Beira clara' },
] as const

function CenasProntas() {
  const noRelevo = useMapStore((s) => s.noRelevo)
  const dizer = useFerramentaDoRelevo((s) => s.dizer)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">Cena pronta</p>
      {CENAS_PRONTAS.map((cena) => (
        <div key={cena.id}>
          <button type="button" className="lb-btn lb-btn--block" onClick={() => dizer(noRelevo((map, piso) => comACenaPronta(map, piso, cena, undefined, usePlantasDoRelevo.getState().escolhidas))?.avisos.join(' ') ?? '')}>{cena.nome}</button>
          <p className="lb-field__hint">{cena.dica} Entra por cima do que já existe, e Ctrl+Z tira tudo.</p>
        </div>
      ))}
    </div>
  )
}

function CorDaPedra({ valor, aoMudar }: { readonly valor: string | undefined; readonly aoMudar: (cor: string | undefined) => void }) {
  return (
    <div className="lb-field lb-relevo-cor">
      <label className="lb-label" htmlFor="lb-relevo-pedra">Cor da pedra</label>
      <CampoDeCorComPipeta id="lb-relevo-pedra" value={valor ?? COR_DA_PEDRA_PADRAO} onChange={aoMudar} rotuloDaPipeta="Pegar do mapa a cor da pedra" />
      {valor !== undefined && <button type="button" className="lb-btn" onClick={() => aoMudar(undefined)}>Voltar à do material</button>}
    </div>
  )
}

/** A cara do relevo deste andar. Nada daqui muda a altura nem por onde a ficha passa. */
export function AparenciaDoRelevo() {
  const alturas = useMapStore((s) => alturasDoAndar(s.map, s.pisoAtivo))
  const mudar = useMapStore((s) => s.mudarACaraDoRelevo)
  const mudarBase = useMapStore((s) => s.mudarABaseDoRelevo)
  const alturaEscrita = useFerramentaDoRelevo((s) => s.alturaEscrita)
  const setAlturaEscrita = useFerramentaDoRelevo((s) => s.setAlturaEscrita)
  const cara = alturas?.cara ?? CARA_PADRAO
  return (
    <>
      <CenasProntas />
      <Material rotulo="Chão do piso inteiro" semNenhum="O que já tem" valor={alturas?.base} aoEscolher={mudarBase}>
        <p className="lb-field__hint">Vai embaixo de tudo: sala, caminho e o que você pintou continuam por cima.</p>
      </Material>
      <ReguasDasPlantas />
      {alturas !== undefined && (
        <>
          <Chave ligada={cara.neveAcimaDe !== undefined} aoMudar={(sim) => mudar({ neveAcimaDe: sim ? NEVE_PADRAO : undefined })} dica="O topo fica branco e o resto continua como está.">Neve só no alto</Chave>
          {cara.neveAcimaDe !== undefined && <Regua id="lb-relevo-neve" rotulo="Neve a partir da altura" limites={[-4, TETO]} passo={1} dizer={dizerAltura} valor={cara.neveAcimaDe} aoMudar={(neveAcimaDe, juntar) => mudar({ neveAcimaDe }, juntar)} />}
          {REGUAS.map(({ campo, rotulo }) => (
            <Regua key={campo} id={`lb-relevo-${campo}`} rotulo={rotulo} limites={[0, 1]} passo={0.05} dizer={porCento} valor={cara[campo]} aoMudar={(v, juntar) => mudar({ [campo]: v }, juntar)} />
          ))}
          <CorDaPedra valor={cara.corDaPedra} aoMudar={(corDaPedra) => mudar({ corDaPedra }, 'cor-da-pedra-do-relevo')} />
          <Chave ligada={cara.veLonge} aoMudar={(veLonge) => mudar({ veLonge })} dica="De dia e a céu aberto, cada 1 de altura soma 2 quadrados à visão da ficha.">Do alto se vê mais longe</Chave>
        </>
      )}
      <Chave ligada={alturaEscrita} aoMudar={setAlturaEscrita} dica="Um número por andar, só para você, com esta ferramenta na mão.">Altura escrita</Chave>
    </>
  )
}
