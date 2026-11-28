# Kit do Vagn ("Punho Magnético"): o que o editor monta hoje e o que falta

Análise de 28/11/2026, só leitura do código (`client/src`). Pergunta do dono: o editor de habilidades
atual monta TODO o kit novo do Vagn? Resposta curta: **não**. Monta a "casca" de quase tudo (custo,
ação, alcance, teste com CD, recarga, carga necessária), mas o coração do kit (puxar, empurrar,
colidir, material metálico, zona) ainda vira lembrete ao mestre ("à mão").

Atenção ao nome: no kit antigo, "Polaridade" era o medidor (o acumulador). No kit novo o medidor é a
**Carga Magnética** e Polaridade é só a escolha Atração/Repulsão. O kit antigo ainda tem regras
escritas à mão no código (`lib/batalha/mecanicasAMao.ts:604-636`: Campo de Contenção, Atração
Relâmpago, a CD da fruta); a técnica montada no editor passa na frente delas.

## Item por item

| Item | Situação | O que dá hoje (onde) | O que falta |
|---|---|---|---|
| A. Carga Magnética | PARCIAL | Acumulador máx. 3, sobe 1 em "Acertar um golpe" e "Receber dano", zera no fim da batalha, "+10 por nível" ou marcos 10/20/30, "Vale em: só estas técnicas" (`requisitos/modelo.ts:331-426`, editor `pecas/PecaAcumulador.tsx`). A carga do golpe só entra depois que ele resolve (`stores/batalha/nucleo.ts:411,429`). | Subir só no corpo a corpo e só com material magnético; teto de 1 carga por rodada; o bônus vale pelo nível que existe, não pelo que foi gasto (ver I e L). |
| B. Polaridade | MONTÁVEL (a escolha) | "Pergunta na hora" com 2 respostas, sem custo (`mecanica/pecas.ts:114-137`). | O que cada resposta faz (puxar ou empurrar) não existe: ver I. |
| C. Alvo Polarizado | PARCIAL | Passiva com "Dispara sozinha / Ao acertar", "Pergunta antes" (= "pode") e "Condição no alvo: Polarizado, 1 turno" (`pecas.ts:165-192`, `passivas.ts:877-896`). Repulsão pode exigir o selo (`alvo.exigeSelo`, `mecanica/modelo.ts:126`). | Filtro "só corpo a corpo" no gatilho; prazo "até o fim do próximo turno de QUEM PÔS" (hoje conta na vez de quem tem, `modelo.ts:224`); "só 1 polarizado por vez, marcar outro tira do anterior". |
| D. Campo Magnético | PARCIAL | Cada técnica recebe alcance 2 ou área raio 2 em volta (`modelo.ts:108-131`). Carga não mexe no alcance (padrão). | Um "Campo" único da ficha que todas as técnicas magnéticas leem; hoje, evoluir o Campo = editar técnica por técnica. |
| E. Testes de resistência | MONTÁVEL (com ressalvas) | "O alvo testa contra uma CD", atributo por técnica, CD por fórmula `10 + 1 + mod(Espírito)` e "Pela Concentração": carga 1 = 11, carga 2 = 14, carga 3 = "pega sem teste" (`modelo.ts:149-174`, `blocos/BlocoDoTeste.tsx:40-91`). | A Proficiência em Fruta não é variável: vira o número 1 digitado em cada técnica. Não existe Destreza no sistema One Piece (só no DBT): use Agilidade ou crie o atributo. A CD pela Concentração é recusada se a técnica tiver dano que não multiplica com a Concentração (`modelo.ts:840`). |
| F. Âncora Magnética | FALTA | Nada útil (os marcos do acumulador só dão dano e atributo, `requisitos/modelo.ts:383`). | Testes "contra empurrão/puxão/desarme/derrubar" não existem como tipo de teste; nem vantagem condicional neles; nem "só é deslocado se falhar". Depende do deslocamento forçado (lacuna 1). |
| G. Atração Brutal | PARCIAL | Simples, 15 SP, área raio 2, teste de Força com a CD da fruta, recarga 1 (`modelo.ts:95-99`; a recarga roda em `golpe.ts:751` e `turnos.ts:598`). | Puxar 2 casas na direção do Vagn (a técnica só lembra; `modelo.ts:569` recusa `mover`); colisão entre dois alvos (10 cada); vantagem no próximo corpo a corpo do Vagn "se puxado para perto". |
| H. Repulsão Violenta | PARCIAL | Igual à G, mais "só em quem tem o selo Polarizado" (`modelo.ts:126`). | Empurrar 2 casas; "ou quem tem metal" (não há etiqueta); colisão com parede = 10. |
| I. Punho de Massa | PARCIAL | Simples, 10 SP, alcance 1, dano "Força + Espírito", requisito "Carga 1 ou mais, gasta tudo" (`requisitos/modelo.ts:123`): o golpe lê o bônus antes de gastar, então dá +10/+20/+30 certo (`acumuladorNaBatalha.ts:266-270`). Pergunta Atração/Repulsão. Imbuir (vale em todo golpe com a "Ligar e manter" ligada, `golpe.ts:1218`). Recarga 3. | Puxar ou empurrar 1 casa pela resposta, com teste de Força. Hoje o Impacto só escreve "empurra N (o mestre move a ficha)" (`mecanica/golpe.ts:70-72`) e põe Atordoado. |
| J. Passo de Tração | FALTA (casca montável) | 10 SP, recarga 1, alcance 4, "só em alvo Polarizado". | "Ação de Movimento" não é opção da técnica (`modelo.ts:92`), embora a vez conte Movimento (`acoes.ts:48`); mover o PRÓPRIO Vagn até 3 casas rumo à âncora, sem atravessar obstáculo; âncora em metal do mapa. |
| K. Campo de Arrasto | PARCIAL (pouco) | Simples, 20 SP, "Carga 1 ou mais", área raio 2 em volta, teste de Espírito, condição própria "Arrastado" por 2 turnos, recarga 2. | Os 3 efeitos: arma metálica ataca com desvantagem; armadura metálica = deslocamento pela metade; projétil metálico que entra fica suspenso (anulado). A zona também não fica no chão: quem entra depois não é afetado (a aura existe, mas sem teste, `lib/batalha/aura.ts`). |
| L. Estilhaço Guiado | PARCIAL | Simples, 20 SP, alcance 4, dano "Espírito + 20", Imbuir, recarga 2. | "Pode gastar até 2 cargas": o gasto é fixo (N ou tudo) e o bônus é o do nível inteiro; com 3 cargas daria +30 gastando 2, e sem gastar ainda ganharia o bônus. |

Resumo: 2 montáveis, 8 parciais, 2 faltam. Recarga por turnos, custo em SP, carga necessária,
CD pela Concentração, "só em quem tem o selo" e a escolha na hora **já existem**.

## O que falta no programa (sem repetição, do mais útil ao menos útil)

Tamanho: P = pequeno (campo novo, motor quase pronto), M = médio, G = grande.

1. **Deslocamento forçado na técnica (empurrar e puxar N casas, com teste)**: M. O motor do ITEM já
   empurra de verdade, sem atravessar parede (`aoAcertarDoItem.ts:169`, `stores/batalha/selos.ts:293`);
   a técnica só lembra. Entraria como o efeito `mover` já reservado (`modelo.ts:569`), com direção
   "para longe de quem usa / na direção de quem usa", casas e o teste do selo; e a resposta da
   Pergunta na hora poderia levar um `mover`. Serve a G, H, I e a qualquer kit de empurrão.
2. **Acumulador "por carga gasta" e "gasta até N, escolhe na hora"**: M. Hoje o bônus vale pelo nível
   presente em todo golpe do "Vale em" (`acumuladorNaBatalha.ts:270`) e o gasto é fixo
   (`requisitos/modelo.ts:123`). Entraria como campo do acumulador (ganho "só ao gastar", pelo que
   gastou) e campo do requisito Carga ("gasta de 0 a N", a mira pergunta). Serve a I, L e a todo kit
   de "consumir cargas".
3. **Filtros na subida do acumulador e nos gatilhos**: P/M. "Só corpo a corpo", "só se o alvo/arma
   tiver a etiqueta X" e "no máximo N por rodada". Hoje a subida só olha o evento
   (`requisitos/modelo.ts:331`) e o gatilho não tem filtro (`pecas.ts:181`); o "limite por rodada" já
   está reservado como "ainda não roda" (`modelo.ts:564`). Campo em peça existente.
4. **Etiqueta de material (metálico, magnético...)** em arma, armadura, munição e na ficha/NPC: M.
   Hoje a arma só tem `categoria` em texto livre, lida só na arma de quem usa
   (`requisitos/avaliar.ts:373`). Entraria no item do Acervo e no NPC, mais um requisito "alvo tem a
   etiqueta" e o filtro da lacuna 3. Serve a A, H, J, K e a kits elementais.
5. **"Golpe corpo a corpo" na técnica montada**: P. Hoje só a tabela à mão e o Atacar sabem
   (`mecanicasAMao.ts:1541`, `golpe.ts:1529`). Sairia do alcance 1 sem tiro, ou de uma caixa no bloco
   Alvo. É base das lacunas 3 e 6.
6. **Vantagem no próximo ataque de quem pôs**: P. A peça Marca já tem "só de quem pôs", "sai no golpe"
   e "desvia com desvantagem", mas exige dobrar o dano (mínimo x2, `condicoes/modelo.ts:222`,
   `pecas.ts:739`). Basta aceitar x1 e o filtro corpo a corpo. Campo em peça existente.
7. **Prazo "até o fim do próximo turno de quem pôs"**: P. Hoje o prazo conta na vez de quem tem
   (`modelo.ts:224`). Modo novo no prazo da condição.
8. **"Só 1 alvo com esta condição por vez" (pôr em outro tira do anterior)**: P. Caixa na condição e
   uma regra no motor ao pôr o selo.
9. **Colisão**: P (em cima da 1). Dano ao parar contra parede ou ficha (as duas fichas tomam). O
   caminho do empurrão já sabe onde parou. Campo no efeito `mover`.
10. **Valor nomeado da ficha (o "Campo" e a "CD da fruta")**: M. Um número do personagem que as técnicas
    citam e o mestre evolui num lugar só. Hoje o alcance é número fixo (`modelo.ts:131`) e a fórmula
    não tem variável de proficiência. Motor da fórmula e do alcance.
11. **Testes com categoria e resistência condicional**: M. Marcar o teste como "contra deslocamento /
    desarme / derrubar" e deixar uma passiva ou um marco do acumulador dar vantagem neles, ou "só move
    se falhar". Depende da 1. Campo no teste + peça nova na passiva.
12. **Ação de Movimento como custo da técnica e mover o próprio usuário até uma âncora**: M. Opção
    `movimento` na Ação (P), efeito "quem usa anda até N casas rumo ao alvo/casa", reusando o caminho do
    empurrão; âncora em objeto metálico do mapa depende da 4.
13. **Zona que fica no chão, com teste e efeitos por etiqueta**: G. Área por N rodadas (ou presa a quem
    usa) com teste ao entrar, e peças novas de condição: "ataca com desvantagem (com arma X)",
    "deslocamento -50%" e "anula projétil (só se tiver X)", o inverso do "exceto" do Anula
    (`anulaODano.ts:34`). Hoje: aura sem teste, Anula só em quem tem a condição, sem desvantagem de
    ataque, sem deslocamento em %. Condição nova + motor.
14. **Imbuir por técnica ("aceita Imbuir")**: P. Hoje vale em todo golpe do dono com a "Ligar e
    manter" ligada (`golpe.ts:1218`). Só importa se alguma técnica NÃO deve imbuir.

Não conferido: se o app deixa Concentrar durante o Campo de Arrasto (item K). Não é lacuna do
programa: Destreza (é do sistema; criar ou usar Agilidade).

## Ordem sugerida

1 e 2 destravam metade do kit (G, H, I, L) e servem a muitos outros jogadores. Depois 5, 6, 7 e 8
(pequenos) fecham C e a vantagem da G. 3 e 4 juntos fecham A e o "metal" de H. 9 a 13 fecham F, J e
K. Até lá, o kit pode ser montado com a casca e lembretes "à mão" para o mestre mover as fichas.
