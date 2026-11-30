import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { urlDoDisco } from '../../../puzzles/giratorias/arte'
import { comecoDasGiratorias, giratoriasDoPuzzle, lerGiratorias, NOME_DO_MATERIAL, NOME_DO_SIMBOLO_DO_ANEL, problemaDoComecoAMao, sementeNova } from '../../../puzzles/giratorias/giratorias'
import { NOME_DA_CENA } from '../../../puzzles/relevo/arte'
import { ANEIS_MAX, ANEIS_MIN, CENAS_DO_RELEVO, MATERIAIS_DAS_GIRATORIAS, PASSOS_DO_GIRO, SIMBOLOS_DO_ANEL, type DesenhoDasGiratorias, type GiratoriasDoPuzzle, type MaterialDasGiratorias, type SimboloDoAnel } from '../../../puzzles/tipos'

/** O começo (29/11): o sorteado pela semente ou montado à mão, anel por anel. */
const OPCOES_DO_COMECO: readonly { valor: 'sorteado' | 'mao'; rotulo: string }[] = [
  { valor: 'sorteado', rotulo: 'Sorteado' },
  { valor: 'mao', rotulo: 'Montado à mão' },
]
/** Quantos graus cada dente do giro vale (8 dentes na volta). */
const GRAUS_DO_DENTE = 360 / PASSOS_DO_GIRO
import { comGiratorias } from '../edicao'
import { CampoDoCastigoACada, Secao, type PropsDaSecao } from './comum'
import { useUmaPorQuadro } from './SecaoRelevo'

/**
 * AS PEÇAS GIRATÓRIAS NA FICHA DO EDITOR (28/11): o desenho do medalhão (uma
 * cena em relevo, uma imagem sua ou os símbolos que cada anel precisa mostrar
 * sob a marca), o material, quantos anéis, o modo difícil (cada anel leva os do
 * lado) e um embaralho novo. O que destrava ao fechar fica em "Ao resolver".
 */

const OPCOES_DO_DESENHO: readonly { valor: DesenhoDasGiratorias; rotulo: string }[] = [
  { valor: 'cena', rotulo: 'Cena em relevo' },
  { valor: 'imagem', rotulo: 'Imagem sua' },
  { valor: 'simbolos', rotulo: 'Símbolos' },
]

const OPCOES_DO_MATERIAL: readonly { valor: MaterialDasGiratorias; rotulo: string }[] = MATERIAIS_DAS_GIRATORIAS.map((material) => ({ valor: material, rotulo: NOME_DO_MATERIAL[material] }))

const OPCOES_DE_ANEIS: readonly { valor: string; rotulo: string }[] = Array.from({ length: ANEIS_MAX - ANEIS_MIN + 1 }, (_, i) => {
  const n = String(ANEIS_MIN + i)
  return { valor: n, rotulo: n }
})

function nomeDoAnel(anel: number, total: number): string {
  if (anel === 0) return 'Anel 1, o de fora'
  if (anel === total - 1) return `Anel ${anel + 1}, o de dentro`
  return `Anel ${anel + 1}`
}

function ehSimbolo(valor: string): valor is SimboloDoAnel {
  return (SIMBOLOS_DO_ANEL as readonly string[]).includes(valor)
}

export function SecaoGiratorias({ puzzle, mudar, onImagem }: PropsDaSecao & { onImagem: () => void }) {
  const giratorias = giratoriasDoPuzzle(puzzle)
  // As miniaturas do disco saem uma por quadro, como as do painel em relevo (cada SVG do disco pesa).
  const prontas = useUmaPorQuadro(giratorias?.desenho === 'cena' ? CENAS_DO_RELEVO.length : 0)
  if (giratorias === null) return null
  /** Uma mudança no medalhão, relida pelo leitor (os símbolos acompanham o número de anéis). */
  const trocar = (mudanca: Partial<GiratoriasDoPuzzle>) => mudar((atual) => comGiratorias(atual, (antes) => lerGiratorias({ ...antes, ...mudanca }) ?? antes))
  const trocarSimbolo = (anel: number, valor: string) => {
    if (!ehSimbolo(valor)) return
    trocar({ simbolos: giratorias.simbolos.map((simbolo, k) => (k === anel ? valor : simbolo)) })
  }

  return (
    <Secao titulo="Medalhão">
      <CampoSeg rotulo="Desenho" opcoes={OPCOES_DO_DESENHO} valor={giratorias.desenho} onChange={(desenho) => desenho !== giratorias.desenho && trocar({ desenho })} />
      {giratorias.desenho === 'cena' && (
        <div className="gr-campo">
          <span className="gr-campo__rot">Cena</span>
          <div className="pze-modelos">
            {CENAS_DO_RELEVO.map((cena, i) => (
              <button key={cena} type="button" className="pze-modelo pze-modelo--disco" aria-pressed={giratorias.cena === cena} aria-label={`Medalhão: ${NOME_DA_CENA[cena]}`} onClick={() => cena !== giratorias.cena && trocar({ cena })}>
                {i < prontas && <img className="pze-modelo__arte" src={urlDoDisco('cena', cena, giratorias.material, giratorias.aneis)} alt="" draggable={false} />}
                <span className="pze-modelo__nome">{NOME_DA_CENA[cena]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {giratorias.desenho === 'imagem' && (
        <div className="gr-campo">
          <Botao variante="latao" tamanho="p" className="pze-alinha-inicio" onClick={onImagem}>
            {giratorias.imagem === null ? 'Escolher a imagem do medalhão' : 'Trocar a imagem do medalhão'}
          </Botao>
          <p className="pze-nota">A imagem é cortada num círculo e dividida nos anéis; o miolo fica parado. Também dá para soltar o arquivo sobre o quadro.</p>
        </div>
      )}
      {giratorias.desenho === 'simbolos' && (
        <div className="gr-campo">
          <span className="gr-campo__rot">O símbolo que cada anel mostra sob a marca</span>
          <div className="pze-simbolos">
            {giratorias.simbolos.map((simbolo, anel) => (
              <select key={anel} className="gr-entrada" value={simbolo} aria-label={nomeDoAnel(anel, giratorias.aneis)} title={nomeDoAnel(anel, giratorias.aneis)} onChange={(evento) => trocarSimbolo(anel, evento.currentTarget.value)}>
                {SIMBOLOS_DO_ANEL.map((opcao) => (
                  <option key={opcao} value={opcao}>
                    {NOME_DO_SIMBOLO_DO_ANEL[opcao]}
                  </option>
                ))}
              </select>
            ))}
          </div>
          <p className="pze-nota">Do anel de fora para o de dentro. Cada anel traz os oito símbolos, em ordem diferente: só um fica sob a marca.</p>
        </div>
      )}
      <CampoSeg rotulo="Material" opcoes={OPCOES_DO_MATERIAL} valor={giratorias.material} onChange={(material) => material !== giratorias.material && trocar({ material })} />
      <CampoSeg
        rotulo="Anéis"
        opcoes={OPCOES_DE_ANEIS}
        valor={String(giratorias.aneis)}
        onChange={(valor) => {
          const aneis = Number(valor)
          if (aneis !== giratorias.aneis) trocar({ aneis })
        }}
      />
      <CampoLiga
        rotulo="Cada anel gira os do lado junto (modo difícil)"
        ajuda={giratorias.vizinhas ? 'Girar um anel leva o de fora e o de dentro no mesmo sentido: o jogador precisa pensar na ordem.' : 'Cada anel gira sozinho.'}
        ligado={giratorias.vizinhas}
        onChange={(vizinhas) => trocar({ vizinhas })}
      />
      <CampoSeg
        rotulo="Começo"
        opcoes={OPCOES_DO_COMECO}
        valor={giratorias.comeco !== undefined ? 'mao' : 'sorteado'}
        onChange={(valor) => {
          // À mão, os anéis partem do sorteado de agora; de volta ao sorteado, o começo à mão sai.
          if (valor === 'mao' && giratorias.comeco === undefined) trocar({ comeco: comecoDasGiratorias({ ...giratorias, comeco: undefined }) })
          else if (valor === 'sorteado' && giratorias.comeco !== undefined) trocar({ comeco: undefined })
        }}
      />
      {giratorias.comeco !== undefined ? (
        <div className="gr-campo">
          <span className="gr-campo__rot">Quanto cada anel começa girado (o quadro mostra o começo)</span>
          <div className="pze-comeco-aneis">
            {giratorias.comeco.map((dentes, anel) => {
              const nome = nomeDoAnel(anel, giratorias.aneis)
              const girar = (passo: 1 | -1) => trocar({ comeco: (giratorias.comeco ?? []).map((d, k) => (k === anel ? (d + passo + PASSOS_DO_GIRO) % PASSOS_DO_GIRO : d)) })
              return (
                <div key={anel} className="pze-comeco-anel" role="group" aria-label={nome}>
                  <span className="pze-comeco-anel__nome">{nome}</span>
                  <Botao tamanho="p" soIcone aria-label={`${nome}: girar o começo para a esquerda`} onClick={() => girar(-1)}>
                    ‹
                  </Botao>
                  <span className="pze-comeco-anel__valor">{dentes === 0 ? 'no lugar' : `${dentes * GRAUS_DO_DENTE}°`}</span>
                  <Botao tamanho="p" soIcone aria-label={`${nome}: girar o começo para a direita`} onClick={() => girar(1)}>
                    ›
                  </Botao>
                </div>
              )
            })}
          </div>
          {problemaDoComecoAMao(giratorias) !== null && (
            <p className="pze-nota pze-nota--perigo" role="status">
              {problemaDoComecoAMao(giratorias) === 'resolvido'
                ? 'Todos os anéis estão no lugar: o jogador começaria pelo sorteado. Gire pelo menos um.'
                : 'Com cinco anéis girando os do lado, esse começo não tem volta: o jogador começaria pelo sorteado. Gire mais um anel.'}
            </p>
          )}
        </div>
      ) : (
        <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ embaralho: sementeNova() })}>
          Embaralhar de novo
        </Botao>
      )}
      <CampoDoCastigoACada aCada={giratorias.castigoACada ?? 0} movimentos="giros" onChange={(castigoACada) => trocar({ castigoACada })} />
      <p className="pze-nota">O jogador começa do embaralho que o quadro mostra, e sempre tem volta. O medalhão fechado destrava o que você escolher em Ao resolver.</p>
    </Secao>
  )
}
