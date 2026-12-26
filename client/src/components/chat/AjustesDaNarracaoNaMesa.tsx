import { AJUSTES_DE_FABRICA, FAIXAS_DA_NARRACAO, letraDaNarracaoPx, tempoDaParteMs } from '../../regras/narracao'
import { useNarracaoStore } from '../../stores/narracaoStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { Ficha } from '../grimorio/Ficha'
import { IconeDoLivro } from '../livro/icones'
import './narracaoDoMestre.css'

const AMOSTRA = 'A porta range e o frio entra antes de vocês.'
/** Largura da tela em que a amostra é desenhada: a menor do PC. */
const TELA_DA_AMOSTRA = 1280
const PASSO = 10

const porCento = (valor: number): string => `${valor}%`
const segundos = (ms: number): string => (ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** A ficha "Narração na tela" da página Mesa: como a frase aparece. Subir ou não é a chave junto do campo do chat. */
export function AjustesDaNarracaoNaMesa() {
  const ajustes = useNarracaoStore((estado) => estado.ajustes)
  const mudar = useNarracaoStore((estado) => estado.mudar)
  const { letra, tempo, som } = FAIXAS_DA_NARRACAO
  const deFabrica = ajustes.letra === letra.padrao && ajustes.tempo === tempo.padrao && ajustes.som === som.padrao
  return (
    <Ficha titulo="Narração na tela" icone={<IconeDoLivro nome="filme" />} resumo={deFabrica ? undefined : `Letra ${porCento(ajustes.letra)}`}>
      <p className="gr-nota">No chat, fale como Narrador com "Mostrar na tela" ligado: a frase sobe no alto da tela de quem lê e some.</p>
      <CampoFaixa rotulo="Tamanho da letra" valor={ajustes.letra} onChange={(valor) => mudar({ letra: valor })} min={letra.minimo} max={letra.maximo} passo={PASSO} formatar={porCento} />
      <CampoFaixa rotulo="Tempo na tela" valor={ajustes.tempo} onChange={(valor) => mudar({ tempo: valor })} min={tempo.minimo} max={tempo.maximo} passo={PASSO} formatar={porCento} />
      <CampoFaixa rotulo="Som da frase" valor={ajustes.som} onChange={(valor) => mudar({ som: valor })} min={som.minimo} max={som.maximo} passo={PASSO} formatar={(valor) => (valor === 0 ? 'Sem som' : porCento(valor))} />
      <p className="nr-amostra" style={{ fontSize: letraDaNarracaoPx(TELA_DA_AMOSTRA, ajustes.letra) }}>
        {AMOSTRA}
      </p>
      <p className="gr-nota">Esta frase fica {segundos(tempoDaParteMs(AMOSTRA, ajustes.tempo))} s na tela. A comprida fica mais, e sobe em partes.</p>
      <Acoes>
        <Botao tamanho="p" disabled={deFabrica} onClick={() => mudar(AJUSTES_DE_FABRICA)}>
          Voltar ao padrão
        </Botao>
      </Acoes>
    </Ficha>
  )
}
