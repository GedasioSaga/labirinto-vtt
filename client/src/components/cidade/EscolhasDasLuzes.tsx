import { LUZES_DE_FABRICA, RUAS_ACESAS_DE_FABRICA } from '../../regras/cidade/estilo'
import { mudarLuzes, mudarRuasAcesas } from '../../stores/cidade/aparencia'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { useMapStore } from '../../stores/mapStore'
import { CorDaHora } from './CorDaHora'
import { Chave } from './Escolha'
import { Regua } from './Regua'

/** As janelas, as lanternas e a cor da hora, em qualquer tipo de cidade. Quem diz a hora é o Período da sessão, e só a cena externa o segue. */
export function EscolhasDasLuzes() {
  const luzes = useObraDaCidade((s) => s.escolhas.luzes) ?? 0
  const ruas = useObraDaCidade((s) => s.escolhas.ruasAcesas) ?? 0
  const soDeDia = useMapStore((s) => s.map.externa !== true && s.map.periodoFixo === undefined)
  const seguirOPeriodo = useMapStore((s) => s.setOutdoor)
  return (
    <>
      <Chave nome="Luzes acesas à tarde e à noite" ajuda="Janelas, lanternas da rua e do cais, e o farolete. De dia ficam apagadas." valor={luzes > 0} aoMudar={(acesas) => mudarLuzes(acesas ? LUZES_DE_FABRICA : 0)} />
      {luzes > 0 && <Regua id="lb-cidade-luzes" rotulo="Força da luz" comTitulo menos="Fraca" mais="Forte" valor={luzes} aoMudar={mudarLuzes} />}
      <Chave nome="Ruas acesas" ajuda="À tarde e à noite, um fio de luz corre pelas ruas e se vê de longe." valor={ruas > 0} aoMudar={(acesas) => mudarRuasAcesas(acesas ? RUAS_ACESAS_DE_FABRICA : 0)} />
      {ruas > 0 && <Regua id="lb-cidade-ruas-acesas" rotulo="Força das ruas acesas" comTitulo menos="Fraca" mais="Forte" valor={ruas} aoMudar={mudarRuasAcesas} />}
      <CorDaHora />
      {soDeDia && (
        <div className="lb-field">
          <p className="lb-field__hint lb-field__hint--fixa">Nesta cena é sempre dia, e as luzes e a cor da hora não aparecem. Ela não segue o Período da sessão.</p>
          <button type="button" className="lb-btn lb-btn--block" onClick={() => seguirOPeriodo(true)}>Fazer esta cena seguir o Período</button>
        </div>
      )}
    </>
  )
}
