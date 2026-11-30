import { acumuladoresDoPersonagem } from '../../../../lib/batalha/acumuladorNaBatalha'
import { CATEGORIAS_DO_TESTE, CD_DO_RESISTE_MAX, type CategoriaDoTeste, type PecaResiste as PecaResisteDoMotor } from '../../../../lib/batalha/mecanica/pecas'
import { Caixa, Escolher, Frase, Nota, Numero, Segmentos, Texto } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'
import { ATRIBUTOS_DAS_PECAS } from './vocabulario'

/** A CD de partida do "testa sempre". */
const CD_DE_PARTIDA = 12

/** As categorias marcadas, na ordem da tela; tirar a última não deixa (a peça precisa de uma). */
function comCategoria(contra: readonly CategoriaDoTeste[], categoria: CategoriaDoTeste, marcada: boolean): readonly CategoriaDoTeste[] {
  const novas = CATEGORIAS_DO_TESTE.filter((outra) => (outra === categoria ? marcada : contra.includes(outra)))
  return novas.length === 0 ? contra : novas
}

/**
 * RESISTE (kit magnético, docs/design/kit-magnetico/PLANO.md D7, E3; a Âncora Magnética): só na passiva. Nos testes
 * contra deslocamento, desarme ou derrubar, quem tem a passiva rola com vantagem, ou passa sem rolar (imune); "só
 * enquanto" o acumulador da ficha estiver no nível ou acima; "testa sempre" = até o deslocamento sem teste pede um. O
 * motor lê a mesma peça (`lib/batalha/resiste.ts`), e o resumo a escreve ("Enquanto Carga Magnética 1 ou mais: ...").
 */
export function PecaResiste({ peca, aoMudar, arredores }: PropsDaPeca<'resiste'>) {
  const acumuladores = arredores === undefined ? [] : acumuladoresDoPersonagem(arredores.personagem)
  const enquanto = peca.enquanto
  const sempre = peca.testaSempre
  const semEnquanto = (): PecaResisteDoMotor => {
    const { enquanto: _antes, ...sem } = peca
    return sem
  }
  const semSempre = (): PecaResisteDoMotor => {
    const { testaSempre: _antes, ...sem } = peca
    return sem
  }
  const opcoesDoAcumulador = acumuladores.map((acumulador) => ({ valor: acumulador.id, rotulo: acumulador.nome }))
  return (
    <>
      <Frase>
        <Texto>Nos testes contra</Texto>
        {CATEGORIAS_DO_TESTE.map((categoria) => (
          <Caixa key={categoria} rotulo={categoria} marcado={peca.contra.includes(categoria)} onChange={(marcada) => aoMudar({ ...peca, contra: comCategoria(peca.contra, categoria, marcada) })} />
        ))}
      </Frase>
      <Frase>
        <Segmentos
          rotulo="Vantagem ou imune"
          valor={peca.como}
          opcoes={[
            { valor: 'vantagem', rotulo: 'rola com vantagem' },
            { valor: 'imune', rotulo: 'é imune (passa sem rolar)' },
          ]}
          onChange={(como) => aoMudar({ ...peca, como })}
        />
      </Frase>
      {/* L4 (SOS 1, decisão do Claude): o "Enquanto…" de baixo (o mesmo do "Só se") é o lugar do estado; este controle
          de antes só aparece na peça gravada com ele, para editar sem mudar como ela é gravada. */}
      {enquanto !== undefined && (
      <Frase>
        <Caixa
          rotulo="Só enquanto um acumulador estiver em"
          marcado={enquanto !== undefined}
          onChange={(sim) => {
            const primeiro = acumuladores[0]
            aoMudar(sim && primeiro !== undefined ? { ...peca, enquanto: { acumulador: { id: primeiro.id, nome: primeiro.nome }, nivel: 1 } } : semEnquanto())
          }}
        />
        {enquanto !== undefined && opcoesDoAcumulador.length > 0 && (
          <>
            <Escolher
              rotulo="Qual acumulador"
              valor={enquanto.acumulador.id ?? opcoesDoAcumulador[0]?.valor ?? ''}
              opcoes={opcoesDoAcumulador}
              onChange={(id) => {
                const achado = acumuladores.find((acumulador) => acumulador.id === id)
                if (achado !== undefined) aoMudar({ ...peca, enquanto: { ...enquanto, acumulador: { id: achado.id, nome: achado.nome } } })
              }}
            />
            <Numero rotulo="Nível mínimo" valor={enquanto.nivel} minimo={1} maximo={99} onChange={(nivel) => aoMudar({ ...peca, enquanto: { ...enquanto, nivel } })} />
            <Texto>ou mais</Texto>
          </>
        )}
        {enquanto !== undefined && opcoesDoAcumulador.length === 0 && <Texto>{enquanto.acumulador.nome} {enquanto.nivel} ou mais</Texto>}
      </Frase>
      )}
      <Frase>
        <Caixa
          rotulo="Testa sempre: até o deslocamento sem teste pede um"
          marcado={sempre !== undefined}
          onChange={(sim) => aoMudar(sim ? { ...peca, testaSempre: { atributo: 'forca', cd: CD_DE_PARTIDA } } : semSempre())}
        />
        {sempre !== undefined && (
          <>
            <Escolher rotulo="Atributo do teste" valor={sempre.atributo} opcoes={ATRIBUTOS_DAS_PECAS} onChange={(atributo) => aoMudar({ ...peca, testaSempre: { ...sempre, atributo } })} />
            <Texto>contra CD</Texto>
            <Numero rotulo="CD do teste" valor={sempre.cd} minimo={1} maximo={CD_DO_RESISTE_MAX} onChange={(cd) => aoMudar({ ...peca, testaSempre: { ...sempre, cd } })} />
          </>
        )}
      </Frase>
      <Nota>Vale nos testes marcados "contra" (bloco Como acerta) e no teste de todo Mover, que é sempre contra deslocamento.</Nota>
    </>
  )
}
