import type { VantagemDoDado } from '../../../lib/batalha/combate'
import { CD_MAX, FORMULA_MAX, type CdDoTeste, type MecanicaV1, type NumeroDaCd, type NumeroSimples, type QuemRolaNoTeste, type Teste, type TesteNoAcerto } from '../../../lib/batalha/mecanica/modelo'
import { ehAjuda, testeNovo } from '../../../lib/batalha/mecanica/modelos'
import { CATEGORIAS_DO_TESTE, type CategoriaDoTeste } from '../../../lib/batalha/mecanica/pecas'
import { fraseDoTeste, previaDaCd, type FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import { valoresDaFicha } from '../../../lib/batalha/valoresDaFicha'
import { Bloco, Escolha, Marcar, numeroDoTexto, Texto, textoDoNumero, type BlocosProps, type Opcao } from './controles'

/** O bloco 5 da mecânica: como acerta (reage, não erra, teste contra CD com "metade se passar", disputa). */

type DadoDoTeste = 'normal' | VantagemDoDado

const DADOS: readonly Opcao<DadoDoTeste>[] = [
  { valor: 'normal', rotulo: '1 d20' },
  { valor: 'vantagem', rotulo: 'Com vantagem' },
  { valor: 'desvantagem', rotulo: 'Com desvantagem' },
]

/** Quem rola num teste: o atributo (os do sistema da ficha) e o dado (vantagem: 2 d20, fica o maior; desvantagem: o menor). */
function QuemRolaNoBloco({ legenda, quem, ficha, onChange }: { legenda: string; quem: QuemRolaNoTeste; ficha: FichaDaPrevia; onChange: (quem: QuemRolaNoTeste) => void }) {
  return (
    <div className="lb-mec__linha lb-mec__linha--recuo">
      <Escolha legenda={legenda} opcoes={ficha.sistema.atributos.map((atributo) => ({ valor: atributo.id, rotulo: atributo.nome }))} valor={quem.atributo} onChange={(atributo) => onChange({ ...quem, atributo })} />
      <Escolha legenda="O dado" opcoes={DADOS} valor={quem.vantagem ?? 'normal'} onChange={(dado) => onChange(dado === 'normal' ? { atributo: quem.atributo } : { atributo: quem.atributo, vantagem: dado })} />
    </div>
  )
}

/** O texto da fórmula com mais um nome somado no fim ("10" + Campo = "10 + Campo"). */
function somadoNaFormula(texto: string, nome: string): string {
  const limpo = texto.trim()
  return limpo === '' ? nome : `${limpo} + ${nome}`
}

/**
 * Uma CD (de uma carga, do teste, do Mover, da zona): o número ou a fórmula num campo só ("12", "12 + mod(Carisma)"),
 * com a prévia na ficha. Kit magnético (D8): embaixo, os valores da ficha de quem usa como atalho; o clique soma o
 * nome na fórmula ("10 + Proficiência em Fruta"), e a fórmula lê o número na hora.
 */
export function CampoDaCd({ rotulo, numero, ficha, onChange }: { rotulo: string; numero: NumeroSimples; ficha: FichaDaPrevia; onChange: (numero: NumeroSimples) => void }) {
  const previa = 'formula' in numero ? previaDaCd(numero.formula, ficha) : null
  const valores = valoresDaFicha(ficha.personagem)
  const texto = textoDoNumero(numero)
  return (
    <span className="lb-mec__cd">
      <Texto rotulo={rotulo} valor={texto} maximo={FORMULA_MAX} placeholder="Ex.: 12 + mod(Carisma)" onChange={(novo) => onChange(numeroDoTexto(novo, CD_MAX))} />
      {previa !== null && <span className="lb-mec__numero-depois">{previa}</span>}
      {valores.length > 0 && (
        <span className="lb-mec__linha" role="group" aria-label={`Valores da ficha para somar em ${rotulo}`}>
          {valores.map((valor) => (
            <button key={valor.nome} type="button" className="lb-ed__link" onClick={() => onChange(numeroDoTexto(somadoNaFormula(texto, valor.nome), CD_MAX))}>
              + {valor.nome} ({valor.n})
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

const CD_DE_PARTIDA = 12

/** A tabela da CD pela Concentração: sem carga sempre testa; da carga 1 à 3, um número ou "pega sem teste". */
function CdPorCarga({ cd, ficha, onChange }: { cd: Extract<CdDoTeste, { porCarga: unknown }>; ficha: FichaDaPrevia; onChange: (cd: CdDoTeste) => void }) {
  const [zero, um, dois, tres] = cd.porCarga
  const comCarga: readonly { rotulo: string; numero: NumeroDaCd; trocar: (numero: NumeroDaCd) => CdDoTeste }[] = [
    { rotulo: 'Carga 1', numero: um, trocar: (numero) => ({ porCarga: [zero, numero, dois, tres] }) },
    { rotulo: 'Carga 2', numero: dois, trocar: (numero) => ({ porCarga: [zero, um, numero, tres] }) },
    { rotulo: 'Carga 3', numero: tres, trocar: (numero) => ({ porCarga: [zero, um, dois, numero] }) },
  ]
  return (
    <div className="lb-mec__cargas">
      <CampoDaCd rotulo="Sem carga" numero={zero} ficha={ficha} onChange={(numero) => onChange({ porCarga: [numero, um, dois, tres] })} />
      {comCarga.map((carga) => (
        <div key={carga.rotulo} className="lb-mec__carga">
          {carga.numero === 'automatico' ? <span className="lb-mec__numero-rotulo">{carga.rotulo}</span> : <CampoDaCd rotulo={carga.rotulo} numero={carga.numero} ficha={ficha} onChange={(numero) => onChange(carga.trocar(numero))} />}
          <Marcar rotulo="pega sem teste" marcado={carga.numero === 'automatico'} onChange={(sim) => onChange(carga.trocar(sim ? 'automatico' : { fixo: CD_DE_PARTIDA }))} />
        </div>
      ))}
    </div>
  )
}

const TESTES: readonly { valor: Teste['tipo']; rotulo: string }[] = [
  { valor: 'reacao', rotulo: 'O alvo reage normal (d20)' },
  { valor: 'naoErra', rotulo: 'Não erra' },
  { valor: 'resistencia', rotulo: 'O alvo testa contra uma CD' },
  { valor: 'disputa', rotulo: 'Disputa (d20 contra d20)' },
]

type SePassar = Extract<Teste, { tipo: 'resistencia' }>['sePassar']
/** P2: o motivo das opções de "se passar" que o teste depois do acerto não tem. */
const NO_ACERTO_SO_NADA = 'Depois do acerto o dano já pegou: se passar, só não leva a condição.'

/** O teste de resistência: quem testa, a CD (um valor ou pela Concentração) e o que acontece se o alvo passar. */
function TesteDeResistencia({ teste, mecanica, ficha, onChange }: { teste: Extract<Teste, { tipo: 'resistencia' }>; mecanica: MecanicaV1; ficha: FichaDaPrevia; onChange: (teste: Teste) => void }) {
  const porCarga = 'porCarga' in teste.cd
  // A CD pela Concentração pede a carga, que o dano sem Concentração não gasta (a leitura recusa).
  const semConcentracao = mecanica.dano !== undefined && !mecanica.dano.multiplicadores.concentracao ? 'O dano não multiplica com a Concentração (bloco 6): a CD não pode depender dela.' : null
  const valor: NumeroSimples = 'porCarga' in teste.cd ? teste.cd.porCarga[0] : teste.cd
  // Fase 5 (B16): a metade só faz sentido com dano.
  const semDano = mecanica.dano === undefined ? 'Sem dano (bloco 6), não há metade para dar.' : null
  return (
    <>
      <QuemRolaNoBloco legenda="O alvo testa" quem={teste.alvo} ficha={ficha} onChange={(alvo) => onChange({ ...teste, alvo })} />
      <div className="lb-mec__linha lb-mec__linha--recuo">
        <Escolha<'valor' | 'porCarga'>
          legenda="A CD"
          opcoes={[
            { valor: 'valor', rotulo: 'Um valor' },
            { valor: 'porCarga', rotulo: 'Pela Concentração', bloqueio: porCarga ? null : semConcentracao },
          ]}
          valor={porCarga ? 'porCarga' : 'valor'}
          onChange={(como) => onChange({ ...teste, cd: como === 'valor' ? valor : { porCarga: [valor, valor, valor, 'automatico'] } })}
        />
        {'porCarga' in teste.cd ? <CdPorCarga cd={teste.cd} ficha={ficha} onChange={(cd) => onChange({ ...teste, cd })} /> : <CampoDaCd rotulo="CD" numero={teste.cd} ficha={ficha} onChange={(cd) => onChange({ ...teste, cd })} />}
      </div>
      <p className="lb-field__hint">O app rola o d20 do alvo + o mod do atributo (metade do rank). Passa com o total igual ou acima da CD. Na fórmula, mod(Carisma) é o mod de quem usa, e um valor da ficha (o Campo) entra pelo nome.</p>
      <Escolha<SePassar>
        legenda="Se o alvo passar"
        opcoes={[
          { valor: 'nada', rotulo: 'Nada acontece' },
          // Migração das habilidades (P2): no teste depois do acerto o dano já pegou: só "nada acontece" (a leitura recusa o resto).
          { valor: 'devolveCusto', rotulo: 'Nada, e a técnica não gasta', bloqueio: teste.noAcerto === undefined || teste.sePassar === 'devolveCusto' ? null : NO_ACERTO_SO_NADA },
          { valor: 'metade', rotulo: 'Toma metade do dano', bloqueio: teste.sePassar === 'metade' ? null : teste.noAcerto !== undefined ? NO_ACERTO_SO_NADA : semDano },
        ]}
        valor={teste.sePassar}
        onChange={(sePassar) => onChange({ ...teste, sePassar })}
      />
      {teste.sePassar === 'metade' && <p className="lb-field__hint">Quem passa toma metade (para baixo) e não leva o selo do golpe.</p>}
      {/* Migração das habilidades (P2): só no teste ao usar (no acerto, o teste decide só a condição). */}
      {teste.noAcerto === undefined && (
        <Escolha<SeFalhar>
          legenda="Se o alvo falhar"
          opcoes={[
            { valor: 'soOGolpe', rotulo: 'Leva o golpe' },
            { valor: 'dobraDebuffs', rotulo: 'Leva o golpe e as condições negativas dobram' },
          ]}
          valor={teste.seFalhar ?? 'soOGolpe'}
          onChange={(seFalhar) => {
            const { seFalhar: _antes, ...sem } = teste
            onChange(seFalhar === 'soOGolpe' ? sem : { ...sem, seFalhar })
          }}
        />
      )}
    </>
  )
}

/** P2: "Leva o golpe" = o teste sem `seFalhar`. */
type SeFalhar = 'soOGolpe' | 'dobraDebuffs'

/** P2: quando o teste rola: ao usar (no lugar da reação, como antes) ou depois do acerto, sem ou com a reação do alvo. */
type QuandoTesta = 'aoUsar' | TesteNoAcerto
function QuandoOTesteRola({ teste, onChange }: { teste: Extract<Teste, { tipo: 'resistencia' | 'disputa' }>; onChange: (teste: Teste) => void }) {
  return (
    <>
      <Escolha<QuandoTesta>
        legenda="Quando testa"
        opcoes={[
          { valor: 'aoUsar', rotulo: 'Ao usar, no lugar da reação' },
          { valor: 'semReacao', rotulo: 'Depois do acerto, sem reação' },
          { valor: 'comReacao', rotulo: 'Depois do acerto, o alvo reage antes' },
        ]}
        valor={teste.noAcerto ?? 'aoUsar'}
        onChange={(quando) => {
          // No acerto o teste decide só a condição: o "se passar" volta a "nada" e o "dobra os debuffs" sai (a leitura recusa os dois).
          const { noAcerto: _antes, ...sem } = teste
          if (quando === 'aoUsar') return onChange(sem)
          if (sem.tipo === 'disputa') return onChange({ ...sem, noAcerto: quando })
          const { seFalhar: _dobra, ...semDobrar } = sem
          onChange({ ...semDobrar, sePassar: 'nada', noAcerto: quando })
        }}
      />
      {teste.noAcerto !== undefined && <p className="lb-field__hint">O dano pega no acerto; o teste só decide se a condição do golpe pega.</p>}
    </>
  )
}

type ContraNoBloco = CategoriaDoTeste | 'nenhuma'

const CONTRAS: readonly Opcao<ContraNoBloco>[] = [
  { valor: 'nenhuma', rotulo: 'Teste comum' },
  ...CATEGORIAS_DO_TESTE.map((categoria): Opcao<ContraNoBloco> => ({ valor: categoria, rotulo: `Contra ${categoria}` })),
]

/** Kit magnético (E3): "Teste contra: comum / deslocamento / desarme / derrubar". E4: também no teste da zona (`PecasDaZona`). */
export function CategoriaNoBloco({ contra, onChange }: { contra: CategoriaDoTeste | undefined; onChange: (contra: CategoriaDoTeste | undefined) => void }) {
  return (
    <>
      <Escolha<ContraNoBloco> legenda="Teste contra" opcoes={CONTRAS} valor={contra ?? 'nenhuma'} onChange={(valor) => onChange(valor === 'nenhuma' ? undefined : valor)} />
      {contra !== undefined && <p className="lb-field__hint">Quem tem uma passiva com Resiste em {contra} rola com vantagem, ou passa sem rolar se for imune.</p>}
    </>
  )
}

export function BlocoDoTeste({ mecanica, ficha, onChange }: Pick<BlocosProps, 'mecanica' | 'ficha' | 'onChange'>) {
  const ajuda = ehAjuda(mecanica.alvo.quem)
  const { teste } = mecanica
  const semAtributos = ficha.sistema.atributos.length === 0 ? 'O sistema da ficha não tem atributos para testar.' : null
  const trocarTeste = (novo: Teste) => onChange({ ...mecanica, teste: novo })
  return (
    <Bloco numero={5} titulo="Como acerta" frase={fraseDoTeste(mecanica, ficha)} abertoAoMontar={!ajuda}>
      {ajuda ? (
        <p className="lb-field__hint">Em aliado ou em quem usa, não há teste: a ajuda sempre pega.</p>
      ) : (
        <>
          <Escolha
            legenda="O teste"
            opcoes={TESTES.map((opcao) => ({ ...opcao, bloqueio: (opcao.valor === 'resistencia' || opcao.valor === 'disputa') && opcao.valor !== teste.tipo ? semAtributos : null }))}
            valor={teste.tipo}
            onChange={(tipo) => trocarTeste(testeNovo(tipo, teste, ficha.sistema))}
          />
          {teste.tipo === 'resistencia' && <TesteDeResistencia teste={teste} mecanica={mecanica} ficha={ficha} onChange={trocarTeste} />}
          {/* Kit magnético (E3): a categoria do teste; a Resiste de quem testa (a Âncora) dá vantagem ou imunidade nela. */}
          {(teste.tipo === 'resistencia' || teste.tipo === 'disputa') && (
            <CategoriaNoBloco
              contra={teste.contra}
              onChange={(contra) => {
                const { contra: _antes, ...semCategoria } = teste
                trocarTeste(contra === undefined ? semCategoria : { ...semCategoria, contra })
              }}
            />
          )}
          {(teste.tipo === 'resistencia' || teste.tipo === 'disputa') && <QuandoOTesteRola teste={teste} onChange={trocarTeste} />}
          {teste.tipo === 'disputa' && (
            <>
              <QuemRolaNoBloco legenda="Quem usa rola" quem={teste.usuario} ficha={ficha} onChange={(usuario) => trocarTeste({ ...teste, usuario })} />
              <QuemRolaNoBloco legenda="O alvo rola" quem={teste.alvo} ficha={ficha} onChange={(alvo) => trocarTeste({ ...teste, alvo })} />
              <p className="lb-field__hint">O app rola os dois d20 + o mod do atributo (metade do rank). Quem usa só vence com o total maior: o empate fica com o alvo.</p>
            </>
          )}
        </>
      )}
    </Bloco>
  )
}
