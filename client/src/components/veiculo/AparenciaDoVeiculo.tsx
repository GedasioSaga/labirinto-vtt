import type { AparenciaDoMovelPatch } from '../../lib/mobilia'
import { efeitoEmVigor } from '../../lib/mobilia/efeitosDaPeca'
import { opcoesDoPainel, versaoEmVigor, versoesDoMovel } from '../../lib/mobilia/versoes'
import { DESTRUIDO } from '../../lib/mobilia/destrocos'
import { quemVaiABordo } from '../../lib/veiculo/naveQueCai'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { estaCaido } from '../../regras/veiculo/caido'
import type { FichaComCorpo } from '../../regras/veiculo/corpo'
import { estaNoAr } from '../../regras/veiculo/noAr'
import { danoDaQueda } from '../../regras/veiculo/queda'
import { avisarNaveDestruida } from '../../stores/avisoDaQueda'
import { useMapStore } from '../../stores/mapStore'
import { usePatrulhaAndandoStore } from '../../stores/patrulhaAndandoStore'
import type { Token } from '../../types/map'
import { EfeitosDaPeca } from '../EfeitosDaPeca'
import { LuzDaPeca } from '../LuzDaPeca'
import { MaterialDaPeca } from '../MaterialDaPeca'
import { FormaDoDirigivelControls } from './FormaDoDirigivelControls'
import '../TokenControls.css'

/** A CARA DO QUE VOA (30/12/2026), no cartão Veículo: a versão, os gomos, as hélices, o emblema, os efeitos, a luz das lanternas e os materiais, sem voltar a objeto. */
export function AparenciaDoVeiculo({ token }: { token: Token & FichaComCorpo }) {
  const { objeto } = token.corpo
  const mudar = (patch: AparenciaDoMovelPatch) => useMapStore.getState().mudarAparenciaDoVeiculo(token.id, patch)
  const versoes = versoesDoMovel(objeto.mobilia)
  const trocarVersao = (versao: string) => {
    const { map, trocarVersaoDoVeiculo } = useMapStore.getState()
    const quem = quemVaiABordo(map, token.id)
    trocarVersaoDoVeiculo(token.id, versao)
    if (versao !== DESTRUIDO || estaCaido(token)) return
    // A patrulha que o levava sozinho para: destruído, só a mão do mestre o move.
    usePatrulhaAndandoStore.getState().desligar(token.id)
    // A altura e o dano são os de antes da troca, e o mapa é o de agora: quem estava nele já está no chão.
    avisarNaveDestruida(useMapStore.getState().map, { nave: token.name.trim() || 'O veículo', casas: estaNoAr(token) ? alturaDaFicha(token) : 0, dano: danoDaQueda(token), quem })
  }
  return (
    <>
      <section className="lb-section">
        {versoes !== undefined && (
          <div className="lb-field">
            <span className="lb-label">{versoes.rotulo}</span>
            {/* Em pares, como no painel do objeto: quatro nomes numa fila só cortavam o "Destruído". */}
            <div className="lb-seg lb-seg--pairs" role="radiogroup" aria-label={versoes.rotulo}>
              {opcoesDoPainel(objeto.mobilia, objeto.mobiliaVersao).map((opcao) => (
                <button
                  key={opcao.id}
                  type="button"
                  role="radio"
                  aria-checked={versaoEmVigor(objeto.mobilia, objeto.mobiliaVersao) === opcao.id}
                  className="lb-seg__option"
                  onClick={() => trocarVersao(opcao.id)}
                >
                  {opcao.nome}
                </button>
              ))}
            </div>
          </div>
        )}
        <FormaDoDirigivelControls prop={objeto} onMudar={mudar} />
        <EfeitosDaPeca prop={objeto} onMudar={(efeitos) => mudar({ efeitos })} noVeiculo />
        {efeitoEmVigor(objeto, 'janela')?.ligado === true && <LuzDaPeca prop={{ ...objeto, id: token.id }} semForca onMudar={(luz) => mudar({ luz })} />}
      </section>
      {objeto.mobilia !== undefined && <MaterialDaPeca prop={objeto} tipo={objeto.mobilia} onAparenciaChange={(_id, patch) => mudar(patch)} />}
    </>
  )
}
