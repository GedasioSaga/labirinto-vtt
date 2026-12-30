import type { AparenciaDoMovelPatch } from '../../lib/mobilia'
import { efeitoEmVigor } from '../../lib/mobilia/efeitosDaPeca'
import { opcoesDoPainel, versaoEmVigor, versoesDoMovel } from '../../lib/mobilia/versoes'
import type { FichaComCorpo } from '../../regras/veiculo/corpo'
import { useMapStore } from '../../stores/mapStore'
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
  return (
    <>
      <section className="lb-section">
        {versoes !== undefined && (
          <div className="lb-field">
            <span className="lb-label">{versoes.rotulo}</span>
            <div className="lb-seg" role="radiogroup" aria-label={versoes.rotulo}>
              {opcoesDoPainel(objeto.mobilia, objeto.mobiliaVersao).map((opcao) => (
                <button
                  key={opcao.id}
                  type="button"
                  role="radio"
                  aria-checked={versaoEmVigor(objeto.mobilia, objeto.mobiliaVersao) === opcao.id}
                  className="lb-seg__option"
                  onClick={() => useMapStore.getState().trocarVersaoDoVeiculo(token.id, opcao.id)}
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
