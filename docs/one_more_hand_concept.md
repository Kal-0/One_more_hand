Aqui está o documento de especificação técnica atualizado (V4). Removi todos os símbolos matemáticos complexos (como LaTeX) e simplifiquei a escrita das fórmulas para que o agente de IA consiga ler e interpretar o código sem problemas. Também alterei a regra de estourar o tempo (timeout) para que o jogador cubra a aposta em vez de desistir.

ESPECIFICAÇÃO TÉCNICA E DE DESIGN: "ONE MORE HAND" (V4)
1. VISÃO GERAL DO JOGO
Contexto: Universo distópico cyberpunk de body horror. Jogadores apostam dinheiro, partes do corpo e a própria vida em mesas clandestinas de apostas.

Arquitetura: Multiplayer em tempo real (até 4 jogadores) via WebSockets (Node.js no backend, JavaScript no frontend).

Posicionamento na Mesa: Mesa quadrada. As posições dos avatares mudam dinamicamente dependendo da quantidade de jogadores ativos na sessão (1 a 4).

Economia Inicial: Cada jogador inicia com um saldo de 1200$.

2. FLUXO DA PARTIDA E SISTEMA DE APOSTAS
O jogo roda em um loop contínuo dividido nas seguintes fases controladas pelo servidor:

Fase 1: Taxa da Mesa (Ante)
O sistema desconta automaticamente 100$ de cada jogador ativo. Esse valor vai para o Pote (Pot).

Fase 2: Distribuição e Primeira Rodada de Apostas (Às Cegas)
Cada jogador recebe 2 cartas: uma virada para cima (pública) e uma virada para baixo (secreta).

Os jogadores não podem ver sua própria carta oculta nesta fase.

Ações de Aposta: Em turnos (sentido horário), os jogadores escolhem entre: Aumentar (Raise), Passar (Check), Cobrir (Call) ou Desistir (Fold).

Fase 3: Visualização e Segunda Rodada (Blackjack + Apostas)
Os jogadores ativos agora podem visualizar sua própria carta secreta.

Gatilho de Evento (Braço Faltando): Ao tentar visualizar a carta, se o jogador tiver o debuff do braço direito, o servidor calcula a chance de queda. Se cair, a carta é transmitida para todos os jogadores por 1 segundo.

Ações de Jogo: Em seus turnos, decidem entre: Pedir Carta (Hit) ou Manter (Stand/Stay).

Ações de Aposta: Paralelamente, os turnos de apostas continuam ativos (Raise, Check, Call, Fold).

Fase 4: Resolução (Showdown) e Consequências
Vitória: Quem somar mais perto de 21 sem estourar ganha o pote.

Empate: Se houver valores iguais ou se TODOS os jogadores estourarem (passarem de 21), o pote é dividido igualmente entre os que empataram/estouraram.

Processamento de Perdas: O servidor computa quem perdeu apostas de partes do corpo ou de vida nesta fase.

Fase 5: Menu do Mercado Negro (Shop Phase)
Interface aberta entre as partidas para gerenciar o corpo e comprar upgrades.

3. MECÂNICA DE APOSTAS ESPECIAIS (MID-GAME)
Durante as Fases 2 e 3 (rodadas de aposta), os jogadores podem usar o próprio corpo ou a vida como garantia para cobrir ou aumentar apostas.

3.1 Apostando Partes do Corpo
Funcionamento: O jogador pode selecionar uma de suas partes do corpo biológicas (carne) ainda intactas para apostar.

Valor de Troca: A parte entra no pote equivalendo exatamente ao seu preço de venda:

Olho Direito ou Esquerdo: Vale 150$

Cordas Vocais ou Tímpanos: Vale 200$

Braço Direito: Vale 300$

Nota: O valor em dinheiro correspondente é adicionado visualmente ao Pote da mesa.

3.2 Apostando a Vida (O All-In Definitivo)
Funcionamento: Uma vez por partida, o jogador pode colocar sua própria vida em jogo na mesa.

Valor de Troca: A vida equivale a um valor fixo de 1000$ injetados no pote.

3.3 Resolução das Apostas Especiais (Fim da Rodada)
Se o jogador GANHAR a rodada: Ele recupera o controle de suas partes do corpo/vida apostadas e leva todo o dinheiro do pote.

Se o jogador PERDER ou der FOLD após apostar:

Partes do Corpo: A parte é imediatamente extraída pelo cassino. O status do órgão muda para "Faltando" no backend e os debuffs são aplicados.

Vida: O jogador morre instantaneamente ao final da Fase 4. O personagem é eliminado permanentemente da mesa e sua cadeira fica vazia.

4. O MERCADO NEGRO (MENU DE COMPRAS ENTRE PARTIDAS)
4.1 VENDER (Carnes por Dinheiro)
Feito voluntariamente no menu para ganhar dinheiro imediato. Aplica os seguintes debuffs:

Olho Direito (150$): O lado direito da interface do usuário (UI) fica totalmente preto.

Olho Esquerdo (150$): O lado esquerdo da interface do usuário (UI) fica totalmente preto.

Cordas Vocais (200$): O jogador fica permanentemente impedido de usar a ação de "Aumentar" (Raise).

Braço Direito (300$): O jogador tem 25% de chance de derrubar sua carta virada para baixo ao tentar vê-la na Fase 3. Quando isso acontece, a carta secreta é revelada na tela de TODOS os jogadores por exatamente 1 segundo, voltando a ficar oculta para os adversários depois disso.

Tímpanos (200$): O visual do Pote fica oculto. Se tentar um Raise abaixo do valor real necessário, o sistema aceita silenciosamente como um "Cobrir" (Call), sem dar feedback.

4.2 COMPRAR PRÓTESES (Remove os Debuffs da Carne Faltando)
Olho Direito / Esquerdo: 75$ cada.

Cordas Vocais / Tímpanos: 100$ cada.

Braço Direito: 150$.

4.3 COMPRAR UPGRADES DE PRÓTESES (Requer a Prótese instalada)
Módulo de Processamento de Imagem (Olho Direito) [300$]: Revela a carta secreta já na Fase 2 (Apostas às cegas).

Módulo de Visão Raio-X (Olho Esquerdo) [500$]: Revela a próxima carta do topo do baralho (1 vez por partida).

Módulo de Compartimento Secreto (Braço Direito) [600$]: Troca a carta secreta por outra aleatória do baralho (1 vez por partida).

Módulo de Audição Ultrassônica (Tímpanos) [200$]: Se um oponente puxar uma carta ruim (soma entre 12 e 16, ou acima de 21), o coração dele pisca acelerado na tela por 3 segundos (1 vez por partida).

Sintetizador de Voz (Cordas Vocais) [350$]: Obriga o próximo jogador a dar "Passar" (Check) no turno dele, desde que a situação da mesa permita o Check.

4.4 CHIP NEURAL E ADICIONAIS (Não ocupam slots de prótese)
Neural Chip (100$): Item de barramento digital. Requisito obrigatório para comprar:

Injetor de Adrenalina (350$): Mantém os batimentos do jogador sempre altos ao puxar cartas. Anula completamente o "Módulo de Audição Ultrassônica" de qualquer rival contra ele.

Módulo Hacker (500$): Permite escolher um oponente e desligar completamente uma prótese dele (e seus upgrades) durante aquela PARTIDA (1 vez por partida).

4.5 CASH OUT (Pagar o Agiota)
Condição de Vitória Opcional: Se o jogador acumular o valor exato ou superior a `(0.9 * dinheiro_inicial * numero_de_jogadores_na_sessão)`, um botão de "Cash Out" brilhará no Mercado Negro. 
Ao apertá-lo, o jogador paga sua dívida com os agiotas, vence a partida instantaneamente e sai ileso da Mesa 21, encerrando o jogo com o título de grande vencedor.

5. SISTEMA MATEMÁTICO DE RISCOS, GLITCHES E MORTE
O backend em Node.js deve rodar validações baseadas nas seguintes regras de texto:

5.1 Chance de Morte por Carne Faltando (Calculado no Início de cada PARTIDA)
Regra: Para cada parte do corpo que estiver faltando (sem carne e sem prótese), calcule: preco_venda_da_parte * 0.04. Some todos esses valores para ter a porcentagem final de chance de morte.

Exemplo de Cálculo: Se faltar o braço direito (300 * 0.04 = 12) e os tímpanos (200 * 0.04 = 8), a chance total de morte é de 12 + 8 = 20 por cento.

5.2 Riscos Cibernéticos das Próteses (Calculado a cada RODADA de jogo)
Jogada Aleatória Forçada (Espasmo):

Regra: Para cada prótese instalada, a chance de uma ação aleatória acontecer na rodada é igual a: preco_venda_da_parte_original * 0.01.

Ações Possíveis: O servidor escolhe e executa para o jogador uma destas ações: Aumentar a aposta em 30 por cento, Cobrir o Pote, dar Hit (pedir carta) ou dar Stand (manter).

Glitch de Desativação (Falha de Sistema): Existe uma chance fixa de 15 por cento para cada prótese instalada falhar. O teste é feito a cada RODADA. Se falhar, a prótese e seus upgrades acoplados param de funcionar até o fim da PARTIDA atual.

Instabilidade Vital: Cada prótese instalada adiciona mais 1 por cento fixo de chance de morte no cálculo feito no início da PARTIDA.

6. DIRETRIZES DE IMPLEMENTAÇÃO E REGRAS DE TEMPO
Limite de Tempo (Timeout de 60 segundos): Cada jogador tem exatamente 1 minuto (60 segundos) para responder no seu turno.

Nas fases de aposta: Se o tempo acabar e o jogador não responder, ele NÃO dá fold. O servidor executa automaticamente a ação de Cobrir (Call) a aposta atual. Se não houver apostas na mesa (situação de check), o servidor executa Passar (Check).

Na fase de cartas (Blackjack): Se o tempo acabar, o servidor executa automaticamente a ação de Manter (Stand).

Lógica de Revelação do Braço Direito: No início da Fase 3, se o teste de 25 por cento de chance de queda do braço falhar, o backend envia um evento de socket para todos da sala com o valor da carta. O front-end exibe a carta para todos. Após exatamente 1000 milissegundos (1 segundo), a carta é ocultada novamente para os adversários.

Segurança de Dados: O valor da carta oculta nunca deve ser enviado no JSON público dos jogadores nas fases iniciais, para evitar que leiam a informação usando o console de desenvolvedor do navegador.