# Cidade viva: o plano geral

Índice das 4 partes, as ondas de construção e quem é dono de cada ponto disputado. Escrito em 17/12/2026. Quando uma parte disser outra coisa, vale este arquivo.
- [Parte 1: prédio e assento](PARTE-1-PREDIO-E-ASSENTO.md): prédio com andares, fachada, corte e véu (A0 a A6); a gente que senta (C1 a C6).
- [Parte 2: zonas, População e continente](PARTE-2-ZONAS-POPULACAO-CONTINENTE.md): contrato (E0), zona = uso + padrão, aba População, censo, estabelecimento (B1 a B8); continente (D1 a D5).
- [Parte 3: catálogo, época e modernos](PARTE-3-CATALOGO-EPOCA-MODERNOS.md): categorias novas, etiqueta de época, `MapData.epoca` e o filtro (etapas 1 a 4); lotes M1 a M10.
- [Parte 4: interiores prontos](PARTE-4-INTERIORES-PRONTOS.md): o modelo que mobilia a sala (I1 a I6).

## Decisões do dono
- 17/12 22:31 (literal no PEDIDOS): a cidade viva. Zonas de moradia, comércio, porto, obra e parque; NPC que senta na cadeira e usa a mesa; mapa de até 1000x1000 (continente); coisas modernas para investigação no ano atual; categorias melhores.
-  17/12 (entre 22:31 e 22:43, PEDIDOS.md): fazer TUDO. As 4 partes entram, nada é cortado.
- 17/12: o continente é leve e vem com as cidades (bioma por bloco, pino de cidade; sem viagem simulada).
- 17/12: a época é filtro misturável no painel Objeto ("posso querer usar algo moderno no medieval e virce versa"), nunca categoria.
- 17/12: zona = uso + padrão (rico, médio, pobre).
- 17/12 22:43 (literal no PEDIDOS): interiores prontos, escolher o modelo e ir mudando.

## Conflitos entre as partes, resolvidos aqui
1. **`usoDoObjeto.ts` tinha dois criadores** (parte 1, C1; parte 3, etapa 3) com duas formas. Vence a parte 1 (papel assento, mesa, atende, trabalha, deita, mais a frente), com o `lugares` da parte 3 no lugar do papel `banco` (banco = assento com `lugares` maior que 1). A C1 cria e preenche o catálogo de hoje; a etapa 3 cria só `epocaDoObjeto.ts`; peça nova ganha a linha pelo integrador da parte 3.
2. **Época com dois nomes.** Parte 2: `Cidade.epoca` "medieval ou moderna"; parte 3: `MapData.epoca` "medieval ou moderno". Vence a parte 3: um tipo só, `Epoca` = `medieval` ou `moderno`. A roupa da gente e a fachada leem `MapData.epoca`, porque a jogadora recebe o mapa e nunca a aventura. `Cidade.epoca` serve só aos nomes e ofícios do censo e é o padrão da cena nova da cidade.
3. **Época própria por prédio ou por grupo de gente** (recomendada na parte 3): não entra agora. A fachada lê a época do material e o painel do prédio filtra os materiais por `MapData.epoca`.
4. **A placa da fachada.** A parte 1 lê `predio.placa`; a parte 2 dizia que a fachada lê `estabelecimento.funcao`. Vence a parte 1: o estabelecimento nunca vai à jogadora, então a placa pública é `predio.placa`. A função só sugere a placa quando o mestre a marca.
5. **`FAZERES_DA_GENTE`, `genteDeFundo.ts` e `GenteDaSala.tsx`.** Cada parte dizia que a outra é a dona. Resolvido: o `senta` entra no contrato da Onda 0 e o arquivo tem um dono por vez, a trilha C até a C6 e depois a trilha B (a B4 só começa com a C6 na main).
6. **Três contratos no mesmo arquivo.** A A0 (parte 1), o E0 (parte 2) e a etapa 4 (parte 3) mexiam em `types/map.ts`, `lib/mapFile.ts` e `pacoteDoRecorte.ts`. Vence um contrato só, o E0 ampliado às 4 partes. A A0 fica só com o leitor e o setter do prédio.
7. **Teto de escritores.** A parte 3 deixava os desenhistas "a qualquer hora, até 5". Vence `docs/REGRAS-DE-TRABALHO.md`: 5 agentes em voo, no máximo 3 escritores, e o desenhista conta.
8. **A B6 lia `lib/vida/jeitos/moveis.ts`**, que a C1 troca pela tabela. A B6 lê `usoDoObjeto.ts`.
9. **`regras/predio.ts` (parte 1) e o `regras/vistaDoPredio.ts` que já existe** ficam separados, mas o teto de 20 andares é um só: `MAX_ANDARES_DO_RETRATO`.

## Pontos de contenção (um dono por vez)
| Ponto | Dono | Quando |
|---|---|---|
| Contrato: `types/map.ts`, `types/mapa/*`, `types/populacao.ts`, `lib/adventure.ts` (`populacao`, `interiores`), `lib/mapFile.ts`, `pacoteDoRecorte.ts` | o escritor único da Onda 0 | depois, cada tipo é do dono da trilha que o pediu |
| `lib/mobilia/tipos.ts`, `pecasNovas.ts`, `components/icons.tsx`, `doGrupoDoObjeto/`, `epocaDoObjeto.ts`, linhas novas de `usoDoObjeto.ts` | o integrador da parte 3, um por vez | toda onda com lote |
| `genteDeFundo.ts` e `GenteDaSala.tsx` | trilha C, depois trilha B | Onda 2, depois Onda 5 |
| `stores/vidaStore.ts` | C3, depois B8, depois D4 | Ondas 2, 6 e 7 |
| `MapData.epoca` chegando ao jogador | etapa 4 da parte 3 (`fica` vira `vai`, e a página lê) | Onda 3; a fachada e a roupa só leem depois |
| `stores/aventura/estado.ts` e `persistenciaDaAventura.ts` | I4, depois B2 | Onda 3, depois Onda 4 |
| `RoomControls.tsx` (896 linhas) | uma linha por parte: I3, depois A4 | Onda 2, depois Onda 5 |
| `lib/vida/sala.ts` | B5, com a C já fechada | Onda 7 |
Toda chave nova nasce `fica` no recorte, e o campo novo dentro de sala ou ficha sai do recorte já no contrato. Quem precisa dela na jogadora a libera na etapa dele (A5 o prédio, etapa 4 a época), com o teste de segredo.

## As ondas
Cada onda tem até 3 escritores (W1 a W3) em caminhos que não se cruzam, mais até 2 leitores (`testador`, `verificador-realidade`). Tudo direto na main, sem worktree, commit só dos próprios caminhos. Rust: nenhum previsto; se aparecer, 1 escritor por vez. Piso de 8 GB no C: antes de cada onda. Antes da Onda 0, o conselho lê este plano (no máximo 3 voltas).
- **Onda 0, o contrato:** W1 contrato das 4 partes (`programador-frontend`); W2 etapa 1 da parte 3 (partir `gruposDoObjeto.ts`); W3 desenhos do M7 (`designer-opus`, só arquivo novo). Leitor: mapa e aventura antigos gravam byte a byte iguais.
- **Onda 1, as regras puras:** W1 C1, depois C2; W2 etapas 2 e 3 da parte 3; W3 B1.
- **Onda 2, a casa pronta e a gente sentada:** W1 C3 a C6; W2 I1 a I3; W3 desenhos do M1, depois integração M7 + M1. Leitor: o robô da C3 e a folha da I2. Fecha a **V1**.
- **Onda 3, a investigação:** W1 etapa 4 da parte 3 (época da cena e filtro); W2 I4 e a I5 do M1 (escritório, delegacia); W3 pintura das fachadas no estúdio (arte da A2). Fecha a **V2**.
- **Onda 4, o prédio começa:** W1 A1 a A3; W2 B2 e B3; W3 desenhos e integração M8 + M9.
- **Onda 5, prédios e zonas:** W1 A4 a A6; W2 B4; W3 desenhos e integração M2 + M3. Fecha a **V3**.
- **Onda 6, a cidade com gente de nome:** W1 B6, B7 e B8; W2 D1 e D2; W3 desenhos e integração M4 + M5, mais I5 e I6. Fecha a **V4**.
- **Onda 7, o continente:** W1 D3 a D5; W2 B5 (o pincel livre); W3 desenhos e integração M6 + M10. Fecha a **V5**, com a suíte uma vez e a auditoria contra os dois pedidos literais.

## As versões (cada uma: teste da campanha inteira, guarda, jornada só de cliques, auditoria item por item, `publicar-versao.cjs`)
Os números supõem que nenhuma outra versão saia antes (a última é a 0.6.48).
- **V1 (0.6.49):** interiores prontos medievais e ambas (12 modelos, Outro, Ctrl+Z, Mobiliar a casa); a gente que senta; as categorias novas com a etiqueta de época; os objetos do M7 e do M1.
- **V2 (0.6.50):** a época da cena e o filtro Medieval, Moderno e Tudo, com "De outra época"; Meus modelos; escritório e delegacia modernos. A primeira cena de investigação inteira.
- **V3 (0.6.51):** prédios com andares, fachada, corte e véu; a aba População com cidades e o pincel de zona; os lotes M8, M9, M2 e M3.
- **V4 (0.6.52):** estabelecimento, "Pôr a equipe", "Falo com aquele ali" pelo censo, orçamento e eventos; a sugestão do interior pela função; o M4 e o M5 e os modernos completos.
- **V5 (0.6.53):** o continente com cidades; o pincel livre na rua (se o robô da B5 passar; senão vai ao PEDIDOS como pendência); M6 e M10.

## A primeira coisa jogável
A V1, ao fim da Onda 2: cerca de 3 dias de trabalho depois do começo (estimativa, não medida). Na Vila Tasmaturi, o dono clica numa das duas casas vazias, escolhe Quarto ou Taverna, aperta Outro até gostar e muda os móveis à mão. Liga "Senta" na taverna e, em até 30 s, a gente senta nas cadeiras que o modelo pôs.

## Perguntas abertas que sobraram, já decididas (DECISÃO DO CLAUDE; o detalhe fica em cada parte)
- Parte 1: o disco não muda ao sentar; a jogadora não manda a ficha sentar (vai ao PEDIDOS); prédio liga o teto; altura Baixa, Média ou Alta; telhado `laje` no moderno; janelas acesas não seguem a lotação; andares não se ajustam pelos pisos.
- Parte 2: a sessão sobe no "Abrir sala" sem retomar; "Pôr a equipe" cria NPC da Rotina com `Token.censo`; cidade na campanha e o que é do lugar no mapa; mapa solto sem cidade; 5.000 moradores (100 a 50.000); uma cena por cidade; viagem pelo continente fora (PEDIDOS); usos `campo` e `serviço` acrescentados.
- Parte 3: época na cena; sem época = Tudo; a busca mostra "De outra época"; sem títulos de seção por enquanto; steampunk = ambas; a lista dos lotes passa pelo conselho e segue para o desenho.
- Parte 4: Ctrl+Z volta à sala de antes; móveis sem grupo; Meus modelos na campanha; sem época = Medieval na escolha; trocar ou somar pergunta; o interior não põe gente; modelo entre campanhas fora (PEDIDOS).
- Este plano: os 9 conflitos acima, resolvidos como estão.
