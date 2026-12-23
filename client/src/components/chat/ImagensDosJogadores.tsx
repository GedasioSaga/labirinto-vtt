import { IMAGENS_GUARDADAS_MAX, IMAGENS_GUARDADAS_MAX_BYTES } from '../../lib/imagem/guardaDasImagensDoChat'
import { useImagensDoChatStore } from '../../stores/imagensDoChatStore'
import './imagemDoChat.css'

const MB = 1024 * 1024
const emMB = (bytes: number): string => `${(bytes / MB).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
const quantoGuarda = (quantas: number, bytes: number): string =>
  quantas === 0 ? 'Agora não há nenhuma.' : `Agora ${quantas === 1 ? 'é 1' : `são ${quantas}`}, com ${bytes < MB ? 'menos de 1 MB' : emMB(bytes)}.`

/** No pé do chat do mestre: a chave dos jogadores e quanto a mesa já guarda. */
export function ImagensDosJogadores() {
  const { jogadoresPodem: podem, definirJogadoresPodem, uso } = useImagensDoChatStore()
  return (
    <details className="ic-ajustes">
      <summary>Imagens no chat{podem ? '' : ': só você manda'}</summary>
      <label className="ic-ajustes__chave">
        <input type="checkbox" checked={podem} onChange={(event) => definirJogadoresPodem(event.target.checked)} />
        Jogadores podem mandar imagem
      </label>
      <p className="ic-ajustes__nota">
        A mesa guarda as {IMAGENS_GUARDADAS_MAX} imagens mais novas, até {emMB(IMAGENS_GUARDADAS_MAX_BYTES)}. {quantoGuarda(uso.quantas, uso.bytes)} Passou disso, a mais antiga sai e a mensagem dela
        fica. As do sussurro saem quando a sala fecha.
      </p>
    </details>
  )
}
