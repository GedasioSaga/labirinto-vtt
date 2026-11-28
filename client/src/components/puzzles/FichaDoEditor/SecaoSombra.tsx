import { Botao } from '../../grimorio/Botao'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { sementeNova } from '../../../puzzles/giratorias/giratorias'
import { SILHUETAS } from '../../../puzzles/sombra/arte'
import { lerSombra, NOME_DA_FIGURA_DA_SOMBRA, NOME_DO_MATERIAL_DA_SOMBRA, sombraDoPuzzle } from '../../../puzzles/sombra/sombra'
import { FIGURAS_DA_SOMBRA, MATERIAIS_DA_SOMBRA, PECAS_DA_SOMBRA_MAX, PECAS_DA_SOMBRA_MIN, type FiguraDaSombra, type SombraDoPuzzle } from '../../../puzzles/tipos'
import { comSombra } from '../edicao'
import { Secao, type PropsDaSecao } from './comum'

/**
 * A SOMBRA PROJETADA NA FICHA DO EDITOR (28/11): a figura (uma das quatro de
 * fábrica ou uma imagem sua), quantos recortes (1 a 4), o material, se o
 * lampião também corre e um embaralho novo. A solução existe sempre: cada
 * recorte em pé na casa dele e o lampião no lugar dele; Ver resolvido mostra.
 */

type LuzDoEditor = 'parado' | 'corre'

const OPCOES_DO_MATERIAL = MATERIAIS_DA_SOMBRA.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL_DA_SOMBRA[material] }))
const OPCOES_DOS_RECORTES = Array.from({ length: PECAS_DA_SOMBRA_MAX - PECAS_DA_SOMBRA_MIN + 1 }, (_, i) => {
  const n = PECAS_DA_SOMBRA_MIN + i
  return { valor: String(n), rotulo: n === 1 ? '1 recorte' : `${n} recortes` }
})
const OPCOES_DA_LUZ: { valor: LuzDoEditor; rotulo: string }[] = [
  { valor: 'parado', rotulo: 'Parado' },
  { valor: 'corre', rotulo: 'Corre no trilho' },
]
const FIGURAS_DE_FABRICA = FIGURAS_DA_SOMBRA.filter((figura): figura is Exclude<FiguraDaSombra, 'imagem'> => figura !== 'imagem')

export function SecaoSombra({ puzzle, mudar, onImagem }: PropsDaSecao & { onImagem: () => void }) {
  const sombra = sombraDoPuzzle(puzzle)
  if (sombra === null) return null
  /** Uma mudança na bancada, relida pelo leitor (o que não vale fica como estava). */
  const trocar = (mudanca: Partial<SombraDoPuzzle>) => mudar((atual) => comSombra(atual, (antes) => lerSombra({ ...antes, ...mudanca }) ?? antes))

  return (
    <Secao titulo="Sombra">
      <div className="gr-campo">
        <span className="gr-campo__rot">Figura</span>
        <div className="pze-modelos">
          {FIGURAS_DE_FABRICA.map((figura) => (
            <button key={figura} type="button" className="pze-modelo pze-modelo--disco" aria-pressed={sombra.figura === figura} aria-label={`Figura: ${NOME_DA_FIGURA_DA_SOMBRA[figura]}`} onClick={() => figura !== sombra.figura && trocar({ figura })}>
              <span className="pze-modelo__arte" aria-hidden="true">
                {/* Folga embaixo: o nome da figura passa por cima do rodapé do cartão, não da silhueta. */}
                <svg viewBox="-15 -5 130 130">
                  <path d={SILHUETAS[figura]} fill="currentColor" />
                </svg>
              </span>
              <span className="pze-modelo__nome">{NOME_DA_FIGURA_DA_SOMBRA[figura]}</span>
            </button>
          ))}
          <button type="button" className="pze-modelo" aria-pressed={sombra.figura === 'imagem'} onClick={() => (sombra.figura === 'imagem' ? onImagem() : trocar({ figura: 'imagem' }))}>
            <span className="pze-modelo__nome">{NOME_DA_FIGURA_DA_SOMBRA.imagem}</span>
          </button>
        </div>
        {sombra.figura === 'imagem' && (
          <>
            <Botao variante="latao" tamanho="p" className="pze-alinha-inicio" onClick={onImagem}>
              {sombra.imagem === null ? 'Escolher a imagem da sombra' : 'Trocar a imagem da sombra'}
            </Botao>
            <p className="pze-nota">O escuro da imagem vira sombra. Use um desenho escuro que preencha o quadro: cada recorte leva uma faixa em pé dela, e uma faixa vazia vira um recorte sem sombra. Também dá para soltar o arquivo sobre o quadro.</p>
          </>
        )}
      </div>
      <CampoSeg rotulo="Recortes" opcoes={OPCOES_DOS_RECORTES} valor={String(sombra.pecas)} onChange={(valor) => Number(valor) !== sombra.pecas && trocar({ pecas: Number(valor) })} />
      <CampoSeg rotulo="Material" opcoes={OPCOES_DO_MATERIAL} valor={sombra.material} onChange={(material) => material !== sombra.material && trocar({ material })} />
      <CampoSeg rotulo="O lampião" opcoes={OPCOES_DA_LUZ} valor={sombra.luzMove ? 'corre' : 'parado'} onChange={(valor) => (valor === 'corre') !== sombra.luzMove && trocar({ luzMove: valor === 'corre' })} />
      <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ embaralho: sementeNova() })}>
        Embaralhar de novo
      </Botao>
      <p className="pze-nota">
        O jogador encontra os recortes tortos e fora do lugar, mas a solução existe sempre: cada recorte em pé na casa dele{sombra.luzMove ? ', e o lampião no lugar dele' : ''}. Quanto mais longe da parede, maior e mais borrada a sombra. Mexer não castiga: a sombra certa destrava o que você escolher em Ao resolver.
      </p>
    </Secao>
  )
}
