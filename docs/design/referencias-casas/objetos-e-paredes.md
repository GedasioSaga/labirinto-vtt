# Objetos e paredes: as regras que as referências mostram

Rodada 2, 19/12/2026. O dono disse: "Os objetos ficam em lugares estranhos, alguns parecem até ficar dentro da parede. É como se você não visse onde tinha colocado." Abaixo estão 12 regras verificáveis, tiradas de plantas vistas uma a uma (códigos `R..` na seção "Rodada 2" do `README.md`; detalhe por imagem em `taverna.md`).

**Unidade:** 1 casa = 1,5 m = 5 pés (`medidas-e-folgas.md` §0). Nos mapas de Dyson Logos e da 2-Minute Tabletop, 1 quadrado = 5 pés (escrito em R6 e R25), então os números foram contados direto em casas. Os móveis desses mapas estão perto da escala real; o catálogo do jogo é ~1,6 vez maior em linha. Por isso as folgas abaixo são o mínimo **no catálogo**, onde a folga real de 0,75 a 1,1 m já vira 1 casa.

## As regras

| # | Regra (verificável) | Número | Referências |
|---|---|---|---|
| 1 | **Encostado é encostado.** A costa do móvel fica na face INTERNA da parede: nunca invade a espessura dela, nunca fica com vão. | pegada ∩ parede = 0; da costa à face interna, de 0 a 0,1 casa | R3 e R5 (parede grossa hachurada, de ~0,5 casa: todo móvel na face de dentro); R1, R2 |
| 2 | **O arco da porta é livre.** Nada de móvel no quarto de círculo que a folha varre, nem na casa logo depois dele. | 1 casa de fundo x a largura da porta, nas portas de dentro | R5 (o arco desenhado em cada porta, vazio), R17, R18, R19 (o arco nos levantamentos HABS) |
| 3 | **A porta da rua tem entrada.** Da porta principal sai uma faixa livre até o centro do salão (o balcão ou o fogo). Balcão, mesa, barril e lareira nunca ficam nela. | faixa de 2 casas de largura (salão de 9x7 ou mais; 3 casas no de 12x10 ou mais), da porta até o primeiro móvel principal | R1, R7 (2 casas), R6 (2-3), R9 (3, com vestíbulo) |
| 4 | **Corredor entre grupos.** Entre um grupo de mesa e outro, e entre o grupo e a parede, há passagem. No andar dos quartos, o corredor é contínuo. | 1 casa entre grupos e até a parede; corredor de quartos com 1 a 1,5 casa | R2, R5 (1 casa), R3 e R4 (corredor de 1), R16 (1,5) |
| 5 | **O balcão não cola na parede.** Ele fica paralelo a ela, com o corredor de quem serve atrás, e a parede atrás leva a prateleira ou os barris. | 1 casa entre o balcão e a parede ou a prateleira de trás | R1, R6, R7, R8, R26 |
| 6 | **Banquinho do balcão:** um por casa de frente, colado à frente, só do lado do cliente. | de 0 a 0,25 casa da beira; 1 por casa | R6 (8 em 8 casas), R7, R9 (6), R26 |
| 7 | **A boca da lareira é livre.** Na parede, a casa da frente fica vazia (a soleira de pedra). A lareira central tem uma casa livre em toda a volta, e os bancos ficam virados para ela. | 1 casa na frente da boca; central: 1 casa em volta (círculo de ~3 casas) | R1, R2, R3, R5 (parede); R8, R9 (central) |
| 8 | **Cadeira só junto de mesa.** Ela encosta na beira, virada para a mesa, uma por lado ou por lugar. O lado da mesa que encosta na parede fica sem cadeira. Grupo de cadeiras sem mesa não existe. | da beira da mesa à cadeira, de 0 a 0,25 casa; giro solto de 0 a 20° | R3, R15 (lado da parede sem cadeira), R7 e R8 (cadeiras puxadas e tortas) |
| 9 | **Fila só de mesa comprida, e grade nunca.** A fila vale para mesas compridas com banco dos dois lados, perpendiculares a uma parede. As mesas soltas ficam em xadrez irregular, misturando tamanhos. | ponta da mesa comprida de 0 a 0,5 casa da parede; 1 casa entre grupos; nunca 3 ou mais mesas iguais na mesma linha e coluna ao mesmo tempo | R2, R4 (filas), R6 (redondas em xadrez), R4 e R2 (mistura) |
| 10 | **Barril encosta ou se junta.** Barril fica na parede, em fila ou pilha no depósito, atrás do balcão ou na adega. A única exceção é o barril em pé que serve de mesa, com banquinhos em volta. | centro a até 0,5 casa de uma parede ou de outro barril; adega em baias com corredor de 1 casa | R2 (5 + 4 em fila), R7 (pilha no canto), R25 (baias), R20 e R24 (a exceção) |
| 11 | **Estante é volume.** Ela tem fundo, prateleiras e coisas dentro, e só encosta em parede de verdade, nunca em divisa. | fundo de 0,5 casa ou mais no desenho; costas a 0 da parede | R27 (folha da Kenney: a estante com fundo e livros), R8 (garrafas na parede inteira) |
| 12 | **Coisa pequena não flutua.** Banquinho, cadeira, barril, balde, jarro: perto de algo maior ou de uma parede. Móvel pequeno solto no meio de sala grande não aparece em nenhuma referência. | centro a até 0,5 casa de uma parede ou de um móvel maior (mesa, balcão, lareira) | todas as 16 plantas; nas pinturas R20 a R24, os jarros, tinas e vassouras ficam junto à parede |

Mais duas, que valem para os quartos e para o tapete (vistas na taverna, a conferir na rodada do quarto):
- **Cama:** a cabeceira na parede, o baú no pé, a mesinha ao lado; o tapete fica sob a cama e sai ~1 casa pelo pé (R16, R9, R3, R1). Isto bate com o Lifetime Homes do pacote (`como-se-mobilia-um-comodo.md`, Quarto 1).
- **Tapete:** sob um grupo (mesa e cadeiras, cama, poltronas) ou no meio de área livre; nunca na frente do balcão nem no arco da porta (R8, R10, R14, R16).

## Como conferir no gerador

- O robô de hoje (`client/src/regras/interior/arranjo.test.ts`, teste 1) já confere a pegada fora do contorno, a sobreposição, a faixa da porta e a chegada.
- As regras 5, 6, 7, 8, 9, 10 e 12 viram contagens novas no mesmo robô: "balcão com 1 casa atrás", "barril a até 0,5 casa de parede ou barril", "cadeira a até 0,25 casa de uma mesa", "3 mesas iguais em grade".
- A regra 1 é do desenho na tela (a parede tem espessura; o arranjo trabalha por casa). Ela pede a medição na folha, não no arranjo.
- **Nada disto foi aplicado.** Cada mudança no gerador é decisão do dono, fora desta pesquisa.

## O que as referências mostram que o nosso mapa não tem

- **Peso e sombra de contato.** Nas plantas coloridas (R7 a R10), todo móvel tem uma sombra escura e curta embaixo, deslocada para um lado, e a mesa escurece o chão sob o tampo. O móvel parece apoiado, não colado no chão. Na folha do jogo (`docs/design/cidade-viva/p4-tapete-canto.png`) as peças são glifos sem sombra.
- **Desgaste.** Mesas com tábua rachada ou solta (R2, R4), barril quebrado, chão sujo de cascas, palha e restos nas pinturas (R22, R21). Nada é novo e igual.
- **Uso visível.** Cadeiras puxadas e tortas, canecas e pratos diferentes em cada mesa, velas acesas, um chapéu esquecido (R7, R8, R20). A mesa vazia e as cadeiras alinhadas dizem "loja de móveis".
- **Variação de piso por zona.** Pedra na entrada, no depósito e na cozinha; tábua no salão de mesas e atrás do balcão (R7, R8). A troca de piso marca a zona sem parede.
- **Tapete com função.** Sob um grupo, ou para quebrar uma área livre grande (R8, R10, R16), nunca solto num canto.
- **Coisa na parede e no teto.** Prateleira alta com jarros, chapéu no prego, nicho com garrafa, escudo, cesto e peixe pendurados, arandela (R20 a R24, R9). Nas pinturas, a parede da taverna nunca está vazia.
- **Coisa no chão junto à parede.** Tina, jarro grande, panela, lenha, vassoura (R20, R23, R24): o "enchimento" que faz a parede parecer usada.
- **Luz com ponto.** Velas nas mesas, tochas na parede e o fogo fazem manchas de luz quente (R8, R9). O salão não é iluminado por igual.

## O que é PALPITE nesta página

- O "giro solto de 0 a 20°" da cadeira (regra 8): medido a olho nas plantas coloridas, não em grau.
- O "3 casas no salão de 12x10 ou mais" (regra 3): só R9 mostra 3; as outras mostram 2.
- A soma "0,5 casa" das regras 10 e 12: é a menor distância vista; nenhuma fonte a escreve.
