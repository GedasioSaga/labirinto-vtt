# Cidades grandes: plano (27/12/2026, só leitura, nada editado nem testado)

Caminhos a partir de `client/src/`. **[M]** = medido no repo. **[E]** = conta minha com 3.000 casas sintéticas. O resto é meta a provar. "Quadrado" = casa da grade, para não confundir com a casa que se mora.

## 1. O que o dono vai ver
1. Ele contorna um bairro, solta o mouse e aparecem uns 300 telhados colados e meio tortos, de frente para a rua, com pátio no meio.
2. Ele puxa uma rua por cima: ela emenda no cruzamento e as casas do caminho abrem espaço. O resto do bairro não se mexe.
3. Ele clica num telhado, "Abrir esta casa", e no mesmo lugar há uma casa com cômodos e móveis.
4. Ele puxa a muralha: torre em cada quina e portão onde a rua passa.
5. **Na tela da jogadora:** ela anda pela rua e os telhados aparecem conforme os vê. Longe continua névoa, e nada diz qual casa tem algo dentro.

## 2. Como nasce um quarteirão
| Jeito | A favor | Contra |
|---|---|---|
| A. Fatiar o quarteirão ao meio até o tamanho da casa | Enche tudo | Sai lote torto. A planta recusa o que não é retângulo (`naoRetangular`, `regras/interior/planta/gerador.ts:747`), e "Abrir" falharia |
| **B. Andar pela beira da rua pondo casa por casa** | Frente sempre na rua, pátio de graça, casa sempre retângulo girado | Sobram cunhas nas quinas (viram quintal) |
| C. Grade com tremida | Simples | Parece grade |

**DECISÃO: B.** A conta, em `regras/cidade/` (pura, com semente):
1. **Chão livre:** bairro menos ruas, água, muralha, salas e paredes existentes, em malha de meio quadrado. Cada mancha é um quarteirão. Contorno por `marchingSquares` (`lib/floorContour.ts:76`).
2. **Beco:** quarteirão fundo demais ganha um beco de 1,5 quadrado (liga e desliga).
3. **1ª fila:** começa nas quinas e anda pela beira. Sorteia um de 12 modelos em quadrados inteiros (4x5 a 10x8), alinha à rua e entorta de 0 a 6 graus. Aceita se cabe na mancha e não cruza outra casa. Senão tenta um menor, depois anda meio quadrado.
4. **2ª fila:** só se sobrar fundo e houver passagem. O miolo de 6x6 ou mais vira pátio.
5. **Nunca iguais:** modelo, 3 pinturas, espelho, cor da paleta do bairro e tom. Vizinhas nunca repetem o par modelo e cor.

A sorte de cada casa sai de `semente + quarteirão + ordem` (`mulberry32`, `lib/dados3d/acaso.ts:12`), nunca de uma fila única: mexer num canto não muda o outro.

**Escolhas do mestre:** Apertado/Espaçado, Reto/Torto, Tamanho, Becos, Pátio, material e paleta, Sorteio novo.

**Quando ele mexe depois. DECISÃO: as casas são gravadas, não recalculadas ao abrir o mapa.**
- Mexeu numa rua: só os quarteirões tocados se refazem, com a mesma semente. Casa aberta, com nome ou mudada à mão é fixa e fica. Se a rua nova passa por cima de uma fixa, a rua fica e o app avisa.
- Apagou uma casa: o lote fica vazio de propósito, inclusive no Sorteio novo. "Encher os vazios" desfaz.
- Cada gesto é um Ctrl+Z.

## 3. A casa leve
```
MapData.cidade = { bairros[], casas[], muralhas[] }     // só do mestre: 'fica'
casa   = [n, x, y, giro, modelo, pintura, cor, bairro, marcas]   // n nunca é reusado
bairro = { id, nome?, contorno, semente, escolhas, paleta, zona?, vazios[] }
```
Fora de `regions` e `walls`, porque toda conta do programa percorre essas listas. Grava no próximo formato livre do mapa (`lib/formatoDosArquivos.ts`; hoje 14, e o 15 está reservado às grades).

**A casa leve segura passo e visão** pelas duas portas únicas: `visionSegments` (`lib/visibility.ts:222`, como já fazem as construções) e `paredesParaAndarDaFicha` (`regras/movimento/paredes.ts:30`). Entram só as casas ao alcance, por índice em blocos (molde: `porBloco`, `lib/nevoa/caixas.ts`). Sem o índice seriam 12.000 segmentos por recorte; o mapa real medido tem 442 paredes [M].

**Abrir esta casa** (um passo do desfazer):
- Os 4 cantos viram `Region` com teto, na mesma cor, pintura e giro, e a porta fica onde já estava desenhada (`addRoom`, `lib/fabricaDoMapa/salas.ts:147`).
- Depois `gerarPlantas` (`gerador.ts:879`, já em `components/interior/plantas.worker.ts`) e `aplicarPlanta` (`aplicarPlanta.ts:210`), com a semente da casa.
- A planta pede 40 quadrados e lado 5 (`limitesDaPlanta.ts:75-76`): 8 dos 12 modelos se dividem. Os 4 menores viram um cômodo só, pelo `mobiliarSala` (`regras/interior/aplicar.ts:100`).
- A sala girada já é aceita (`giroDoQuadro`, `gradeDaSala.ts`).

| 3.000 casas | Como sala de hoje | Casa leve | Meta |
|---|---|---|---|
| Arquivo | 5,7 MB [E] | 115 KB [E] | até 200 KB a mais |
| Rede, tudo conhecido | 1,1 MB em gzip [E] | 124 KB, 55 em gzip [E] | até 250 KB, só do que ela viu |
| Rede, por passo | n/d | n/d | até 5 KB de casas |
| Placa | ~2 GB e ~28 s pintando [E] | 3 folhas de 2048, ~64 MB [E] | até 64 MB a mais e 200 MB no total |

Medido em 29/12/2026, numa cidade cheia de 3.000 casas: 191 KB no arquivo com casas, fundos e bairros, mais 164 KB das 657 ruas, que são Caminhos comuns. Sorteio novo, três vezes no modo de desenvolvimento: a tarefa mais longa foi de 181 ms, e a chegada do calçamento, de 200 ms.

**Desenho:** os telhados são carimbos pintados uma vez pelo `pintarTelhado` de hoje (`texturas/telhado.ts:733`), em fatias de 8 ms. As casas vão em `ParticleContainer`, um por folha mais a sombra, com cor e giro por casa (já usado em `pixi/bordas/desenhoDasBordas.ts:88`). De perto, até 40 telhados à vista trocam para o renderer nítido (`pixi/telhadosRenderer.ts:440`).

**Tamanho:** 3.000 casas de 36 quadrados em média tomam 43% de um mapa de 500x500. Cabe apertado, então o teto é 3.000 por cena, com aviso.

## 4. Rua e muralha
**Rua. DECISÃO: é o Caminho que já existe**, com a marca `rua` e "só pintura". Curva pronta (`pontosDoCorredor`, `lib/floorSdf.ts:38`), traço pronto (`buildCaminhoShape`, `lib/terrenoDoChao.ts:312`) e cruzamento que já se funde no mesmo material (`FUSAO_EM_CASAS`, `:328`). Falta: a marca, as casas abrirem espaço e o corte do jogador.

A rua sai cortada em trechos conhecidos, como o rio (`aguaParaJogador`, `lib/agua/recorte.ts:376`), entregues como corredores comuns com id opaco. A página dela desenha sem mudar.

**Muralha:** objeto próprio, não uma pilha de paredes.
- **Do rio:** curva, ponto mais perto e corte por trecho (`lib/agua/forma.ts:16,87`).
- **Do muro de fogo e do fio:** eixo, ponto no eixo e contorno da faixa (`lib/mobilia/muroDeFogo.ts:158,178,367`) e o gesto de traçar.
- **Torre:** em toda quina acima de 25 graus e a cada 20 quadrados na reta (os dois números se mudam).
- **Portão:** nasce onde a rua cruza. É uma `Wall` de verdade com porta `gate`, para abrir, trancar e alcançar funcionarem como já são. Sem rua, ele põe à mão.
- **Andar em cima:** chão no 1º piso com escada na torre, usando o terreno alto que existe (`docs/diagrams/muralha-terreno-alto.html`). Liga e desliga.

## 5. O que a jogadora recebe
- `casasVistas`: só casas com o contorno já conhecido (a régua de `conheceOContorno`, `lib/nevoa/faseDoPacote.ts:133`). Id sorteado por jogadora, novas no fim da lista, para o `diffItems` (`net/viewPatch.ts:415`) mandar só elas.
- **Nunca vão:** total, `n`, semente, bairro, zona, vazios, nome do bairro não visto. A semente deixaria refazer a cidade inteira.
- **Casa aberta de teto fechado sai igual à leve**, na mesma lista e sem `Region` nem `Wall`. Toda casa leve tem porta desenhada; tocar nela dá "Trancada" e um aviso ao mestre com "Abrir esta casa". Ela vira sala no pacote quando a porta abre ou o mestre a mostra.
- Casa em zona oculta não vai: o lugar é chão, como já é a regra.
- **Prova:** duas mesas, uma com 40 casas abertas e recheadas e outra só com telhados, mandam mensagens idênticas a quem anda pela rua (molde: `net/hostSession.zonaOculta.test.ts`).

## 6. Quem mora
- O bairro aponta para uma zona da População e congela quantos moram por casa. O app oferece "usar 1.240 moradores"; não troca o número sozinho.
- Moradores da casa `n` = pessoas `n × p` até `n × p + p - 1` do censo (`pessoaDoCenso`, `regras/populacao/censo.ts:121`). "Quem mora aqui?" responde na hora, sem ficha e sem gravar. Só o consultado é gravado, como hoje. **Como ficou (29/12/2026):** a vaga da casa `n` é a `n`-ésima, dando a volta no total da zona; vaga tomada anda ao próximo número livre, da casa mais antiga para a mais nova, e a que sobra fica vazia. A conta mora em `regras/cidade/quemMora.ts`.
- Ao abrir a casa nasce a `CasaMorada`, e os moradores dela dormem nas camas reais.
- Gente na rua: espera o pincel livre (B5) e respeita `TETO_DE_GENTE_POR_CENA = 80` (`lib/vida/tipos.ts:39`). Nunca são 3.000 bonecos.

## 7. As fatias (1 dono em sequência; o trabalho é interligado)
| Fatia | O que ele joga | Pronto quando |
|---|---|---|
| **F0 Protótipo**, `docs/design/cidades/` | Página com ~300 telhados num bairro de ~160x150: puxar rua e muralha, apagar casa, mexer nas escolhas, Sorteio novo, "ver como jogadora" | 200 sementes: 0 casas sobrepostas, 0 na rua; 95% ou mais com a frente a até 1 quadrado da rua; 0 vizinhas repetidas; sorteio em até 300 ms |
| **F1 Bairro e telhados no app** (feita em 29/12/2026) | Contorna e vê 300 casas; salva e reabre | Ida e volta igual no teste da campanha; 3.000 casas com p95 até 20 ms no pan e zoom, nenhuma tarefa de 200 ms, placa e arquivo dentro da tabela |
| **F2 A jogadora vê** (publica junto com a F1; feita em 29/12/2026) | Ela anda e descobre telhados | Prova das duas mesas; até 5 KB de casas por passo; até 3 ms a mais no recorte com 3.000 |
| **F3 Rua viva (feita em 29/12/2026)** | Puxa rua e as casas se afastam | Quarteirões não tocados byte a byte iguais; 0 casas na rua; a isca da rua não vista fora do pacote |
| **F4 Abrir esta casa (feita em 29/12/2026)** | Clica e entra | 200 casas, 12 modelos, vários giros: cantos a até 1 px, 0 recusas; resposta em até 1 s; Ctrl+Z volta igual |
| **F5 Muralha** (feita em 29/12/2026, com a praça; falta andar em cima) | Muro, torre, portão, praça; andar em cima fica para depois | 100 traços: torre em toda quina, portão em todo cruzamento, 0 furos por onde a ficha passa |
| **F6 Quem mora** (feita em 29/12/2026) | "Quem mora aqui?" e zona no bairro | Mesma casa, mesma família depois de reabrir; ninguém em duas casas |

**DECISÃO:** o F0 vai ao dono para mexer, mas não trava a fila. O dado e a contagem do F1 não dependem do gosto dele, e o que ele disser muda números e pinturas. A ordem da População segue como está; só o "gente na rua" espera o B5.

## 8. Riscos, reaproveito e o que ficou fora
**Riscos, e como ver cedo**
- **Bonito é o maior.** 300 telhados podem parecer carimbo. Folha de 6 sementes ao lado dos mapas de referência, no F0, antes de qualquer código no app.
- **Muita rua no terreno** pode pesar no contorno (`campoDoTerreno`, `terrenoDoChao.ts:561`). Medir 60 ruas no começo da F1; se passar de 200 ms, partir por blocos.
- **Lugar que lê `walls` direto** e esquece a casa leve: caminho dos NPCs (`lib/caminhamento/malha.ts`), luz, som, tiro, imagem exportada, minimapa. Levantar todos antes da F1; um teste por família.
- **Troca carimbo/nítido no zoom** pode piscar. Desbotar em 150 ms e conferir em folha de contato.
- **Muitas casas abertas** voltam ao peso de sala. Aviso a partir de 200.

**Reaproveito extra:** `regras/predio.ts:252` já calcula a fachada, mas ninguém da tela a chama. A casa leve nasce só com o telhado de cima e ganha fachada quando a A2 da População sair.

**Fora de propósito:** nome que acompanha a rua, altura com número, ícone de lugar e lista, cais (pontos 4, 7, 8 e 9 do pedido, seguem na fila); casa leve em outro piso; voltar uma casa aberta a telhado (o Ctrl+Z cobre); lote que não é retângulo; época moderna. A cor por bairro (ponto 6) entra já na F1.

## Próximo passo
`designer-opus` faz o F0 com as seções 2 e 4 e as metas da linha F0, separando a conta (`cidade.js`, sem tela) do desenho, porque a conta vira `regras/cidade/` na F1. Depois `programador-frontend` na F1 e F2 seguidas, e `auditor-seguranca` ou `revisor` só na prova das duas mesas. Este plano ainda não está em arquivo: sugiro anexá-lo a `docs/planos/cidades-2026-12-25.md`, com uma linha no `PEDIDOS.md` para o vazamento da rua, que já vale para o Caminho de hoje.
