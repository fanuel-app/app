# Glossário

Termos usados **igualmente** nas telas, no código de domínio e em toda a documentação. Se um termo novo surgir, adicione aqui antes de usá-lo.

| Termo | Significado | No código | Evitar |
|---|---|---|---|
| **Fanuel** | O grupo de jovens como um todo | — | — |
| **App** (nome: **FanuApp**) | O sistema do Fanuel, do jeito que as pessoas o chamam e usam (instalado no celular ou no computador) | — | "sistema", "plataforma" (na tela) |
| **Grupo** | Cada frente do Fanuel: Persê, Crisma, Goff, Master, Inter, Acorda | `grupos` | "setor", "departamento" |
| **Persê** | Grupo de 10 a 15 anos. Encontros às terças e 2 retiros/ano | `perse` | — |
| **Crisma** | Preparação de 1 ano para o sacramento. Encontros aos domingos, 2 retiros, presença controlada | `crisma` | — |
| **Goff** | Grupo pós-crisma, de 15 a 20 anos. Encontros às quintas | `goff` | — |
| **Master** | Grupo 20+. Encontros às quartas | `master` | — |
| **Inter** (Intercessão) | Grupo interno de oração. Só os servos participam. Participa dos retiros | `inter` | — |
| **Acorda** | Grupo de caridade. Ações nos fins de semana, com vagas | `acorda` | — |
| **Ano** | Temporada. Equipes, turmas e células pertencem a um ano | `anos` | "ciclo", "período" |
| **Pessoa** | Qualquer pessoa que já passou pelo Fanuel (participante ou servo) | `pessoas` | "registro", "usuário", "cadastro" (como substantivo) |
| **Ficha da pessoa** | Tela única com tudo sobre uma pessoa | — | "perfil", "detalhe do registro" |
| **Respostas da inscrição** | O que a pessoa respondeu no formulário e não é campo da ficha (ex.: ano escolar, "já participou do Fanuel?"). Fica na ficha, por grupo e ano | `inscricao_respostas` | "campos extras", "metadados" |
| **Inscrições** | Tela em que se confere quem se inscreveu antes de entrar na turma (hoje, só na Crisma). Três situações: **Para conferir**, **Confirmada** e **Não aceita** | `inscricoes` | "triagem", "pré-cadastro" (na tela) |
| **Lista de espera** | Quem aguarda abrir vaga na turma (Crisma) ou num retiro (Persê e Goff), na ordem em que respondeu o formulário próprio da espera. Na tela, o quadro **Lista de espera** | `lista_espera` | "fila de reserva", "suplentes" |
| **Vaga aberta** | Lugar que sobra na turma ou no retiro: o número de vagas menos quem está nela | `lista_espera_config.vagas` | — |
| **Regra de idade** | Idade mínima, máxima e o dia em que a idade é contada, por grupo e ano | `regras_inscricao` | "critério", "filtro de idade" |
| **Aceitar como exceção** | Pôr na turma mesmo com o problema | `decisao = 'aceita'` | "forçar", "ignorar erro" |
| **Apagar de vez** | Apagar os dados sem volta (LGPD). Só em quem não foi aceito | — | "deletar", "excluir permanentemente" |
| **Servo** | Quem serve na equipe de um grupo num ano | papel `servo` (não é perfil de acesso) | "voluntário", "staff" |
| **Equipe** | Conjunto de servos de um grupo num ano | `equipe_membros` | "time" |
| **Ministério** | Divisão interna da equipe: secretaria, braço, mídia, decoração, acolhida, animação, música, coordenação, células. Cada grupo tem a sua lista, que a coordenação geral pode ampliar, renomear e **encerrar** (nunca "apagar") | `ministerios` | "área", "departamento" |
| **Sem ministério** | Quem entrou na equipe do ano (ex.: pela inscrição de servos) e ainda não foi distribuído | `equipe_membros.ministerio_id` vazio | "não alocado" |
| **Coordenação geral (do grupo)** | 2 ou 3 pessoas que coordenam um grupo num ano | papel `coord_geral` | "admin", "gestor" |
| **Coordenação de ministério** | Quem coordena um ministério dentro da equipe | papel `coord_ministerio` | — |
| **Coordenador geral do Fanuel** | Coordenação acima de todos os grupos | papel `coord_geral_fanuel` | — |
| **Núcleo** | Todas as coordenações gerais dos grupos + o coordenador geral do Fanuel. É o nível mais alto de acesso | derivado de `equipe_membros` | **"admin"** |
| **Manutenção técnica** | Quem mantém o sistema funcionando. Papel técnico, fora da hierarquia do grupo | flag `manutencao_tecnica` | "admin", "superusuário" |
| **Célula** | Encontro em casa, com ~20 pessoas, por região. Na Crisma é semanal; no Goff e no Master, quinzenal. É um ministério da equipe | `celulas` | — |
| **Líder de célula** | Servo que conduz uma célula. No app é o caminho para virar servo de uma equipe ("Novos: líderes de célula" em Montar a equipe) | `celula_membros.funcao = 'conduz'` | Condutor, "conduz a célula" |
| **Encontro** | Reunião semanal de um grupo | evento tipo `encontro` | "aula", "sessão" |
| **Cronograma** | As datas do grupo no ano: encontros, retiros, celebrações, ações e reuniões | `eventos` | "agenda", "calendário de eventos" |
| **Reunião** | Conversa marcada de servos, pais ou coordenação. Não tem chamada | evento tipo `reuniao` | — |
| **Retiro** | Evento maior do grupo (2 por ano na maioria) | evento tipo `retiro` | — |
| **Escala** | Tarefa em que os servos se revezam no retiro: limpeza, refeitório, banho, intercessão | `escalas`, `escala_turnos` | — |
| **Pontos** (da escala) | O quanto cada momento ou horário é difícil. Servem para dividir o peso entre todos | `escala_turnos.pontos` | — |
| **Ação** | Atividade do Acorda | evento tipo `acao` | — |
| **Chamada** | Marcar quem faltou num encontro; quem fica sem marca está presente. **Só existe na Crisma e só a Secretaria faz** | `presencas` | "check", "registro de frequência" |
| **Saiu** | Situação de quem deixou o grupo no ano (com data e motivo). Botão: "Marcar que saiu" (só na Crisma) | `status = 'desistente'` | "desistente" (na tela) |
| **Crismando** | Pessoa matriculada na Crisma no ano | `crisma_matriculas` | "aluno" |
| **Salinha** | Subgrupo fixo da catequese da Crisma, usado nos encontros de domingo em formato "salinhas". É conduzido por catequistas e é diferente da célula. Montado no começo do ano em **Inscrições › Salinhas** | `salinhas` | — |
| **Casa** | Divisão da turma da Crisma em 4 (Eucaristia, Juventude, Cruz, Virgem Maria), cada uma com Claro e Escuro. Usada no credenciamento, nos crachás (cores) e no controle de faltas | `casas` | "equipe" (já tem outro sentido) |
| **Secrê** | Ministério da secretaria (forma usada no dia a dia) | ministério `secretaria` | — |
| **Quem acompanha** (carteira) | Crismandos que um servo da secretaria acompanha | `carteira_acompanhamento` | — |
| **Intensivão** | Encontro de reposição para quem tem muitas faltas | `formato = 'reposicao'` | — |
| **Credenciamento** | Recepção e conferência na chegada do retiro | `credenciamento_pessoas` | "check-in" (na tela) |
| **Mesa** (do credenciamento) | Onde uma parte dos inscritos é recebida: um intervalo de letras ou uma casa | `credenciamento_config` | — |
| **Vai direto** | Inscrito que não passa no credenciamento e chega direto na casa de retiro | `credenciamento_pessoas.vai_direto` | — |
| **Líder de ônibus** | Servo responsável por um ônibus na ida e na volta do retiro | `onibus_lideres` | — |
| **Transporte da equipe** | Como cada servo vai e volta do retiro: de ônibus, dirigindo ou de carona | `transporte_servos` | — |
| **Lote** | Faixa de preço da inscrição no retiro (1º lote, 2º lote) | `participacoes.lote` | — |
| **Pregação** | Encontro de domingo da Crisma com todos juntos e uma pessoa falando | `eventos.formato = 'pregacao'` | — |
| **Catequista** | Servo da Crisma que conduz uma salinha | `salinha_membros.funcao = 'catequista'` | "professor" |
| **Grupinho** | Pessoas com uma regra na divisão das salinhas: ficar juntas, separadas ou em duplas | `salinha_grupinhos` | "panelinha" |
| **Apoio** | Outro servo da equipe que ajuda numa salinha, sem ser catequista | `salinha_membros.funcao = 'apoio'` | "monitor" |
| **Kerigma / Jovens Sarados** | Os dois retiros da Crisma, com esses nomes todo ano | `eventos.serie` | — |
| **Pendência (de evento)** | Algo que cada participante precisa entregar ou fazer, como o envelope da família no retiro | `pendencias_evento` | "tarefa" |
| **Contato com a família** | Ligação ou mensagem para os responsáveis, registrada na ficha | `contatos_familia` | — |
| **Avaliação do servo** | Registro da coordenação geral sobre cada servo no ano: recomendação para o próximo ano (continuar, trocar de grupo, trocar de ministério, pausar), pontos fortes, a desenvolver | `avaliacoes_servo` | "nota" |
| **Caminho do servo** | Sequência típica: crismou → retiros do Goff → serve na Persê → dá célula de Crisma → entra em equipe | — | — |
| **Filtro pronto** | Busca por histórico que já vem no app, em frases, para planejar o ano escolhido olhando o ano anterior: "crismou e foi aos dois retiros do Goff em 2026 e não serviu na Persê" | `filtrosProntos` | "query", "segmento" (na tela) |
| **Filtro criado** | Filtro montado e guardado com nome pelo Núcleo (na tela: **Filtros criados**). Vale para todo o Núcleo e aparece também em Montar a equipe | `filtros_salvos` | "visão" (é outra coisa: a da lista de Pessoas) |
| **Participantes** | Tela com quem participa do grupo no ano, em lista ou em fotos. Na Crisma, os crismandos; nos outros grupos, quem se inscreveu, foi a um retiro ou está em célula | `ehParticipante` | "Pessoas" (nome antigo da tela) |
| **Servos** | Aba com a equipe do grupo no ano, por ministério. Coordenação geral e Acolhida veem | `equipe_membros` | "Equipe" (nome antigo da aba) |
| **Carômetro** | Participantes ou Servos vistos em **Fotos**: foto, nome e apelido das pessoas do grupo, separadas por salinha, célula ou ministério. No Núcleo, abre a partir de **Filtros** | — | — |
| **Visão salva** | Filtros de Participantes guardados com um nome, só naquele aparelho | — | "view" |
| **Participante** | Quem participa de um grupo num ano sem ser da equipe. Na Crisma é crismando; no Acorda a tela usa "voluntário" (**a confirmar**) | `grupo_participantes` | "membro" |
| **Planilha conectada** | Planilha do Google que o app acompanha pelo link, sem alterar | `planilhas_conectadas` | "sync", "integração" |
| **Faixa de faltas** | Grupo de alerta pela quantidade de faltas (3 seguidas, 5, mais de 5, mais de 10) | `alertas_faltas` | "nível de risco" |
| **Importar** | Trazer respostas de um Google Form (planilha) para o app. Começa por "Que formulário é este?": inscrição no grupo, num retiro ou de servos | `importacoes` | "upload", "carga" |
| **Trazer histórico** | Trazer planilhas de anos anteriores, já organizadas, em modelos fixos (salinhas e células, quem saiu e quem crismou, presenças, retiros passados) | `importacoes.tipo = historico_*` | "migração", "carga legada" |
| **Modelo de formulário de retiro** | As perguntas, com títulos fixos, que todos os grupos usam no Form de inscrição de retiro | `modelo-retiro.ts` | — |
| **Ano (seletor)** | O ano que o app está mostrando. Escolhido uma vez, vale para todas as telas | contexto `ano` | "período", "exercício" |
| **Atualizado há…** | Indicador de quando a cópia local foi atualizada | — | "sincronizar" (na tela) |
| **Modo demonstração** | Protótipo em que os dados ficam só no computador | — | — |
