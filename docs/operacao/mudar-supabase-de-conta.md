# Passar o Supabase para outra conta

> Camada 2 (operação). Vale a partir da **fase B**.
> Documentação oficial consultada em **2026-12-30**. Confira de novo antes de fazer: o Supabase muda. O que não foi confirmado está como **a validar**.
> **Nunca escreva senhas, chaves ou conexões aqui nem no repositório.**

**Resposta curta:** sim, dá para mudar com segurança. O projeto é criado numa conta pessoal ([ADR-0018](../tecnica/adr/0018-supabase-em-conta-pessoal.md)) e pode ser passado adiante sem perder dados.

## Qual caminho usar

| Caminho | Quando | O que muda para quem usa o app |
|---|---|---|
| **1. Trocar o dono** | A outra pessoa só precisa passar a mandar. **É o recomendado** | Nada |
| **2. Transferir o projeto** | O projeto precisa ir para **outra organização** | Nada, ou um instante sem conseguir entrar |
| **3. Copiar para um projeto novo** | A transferência não é possível (ex.: conta bloqueada ou cota estourada) | Todos entram de novo, e o app precisa ser publicado com o endereço novo |

## Antes de qualquer caminho

1. Escolha um dia **sem retiro, encontro ou inscrição aberta**.
2. Faça um backup e guarde fora do Supabase (passo 2 do caminho 3).
3. Anote, num lugar privado, quantas pessoas há no app e quantos usuários em **Authentication › Users**, para comparar depois.
4. Avise a coordenação.

## Caminho 1: trocar o dono (nada se move)

1. A nova pessoa precisa ter **2 vagas de projeto gratuito** livres (ver [limite](dar-e-tirar-acesso.md#o-que-cada-papel-faz-no-plano-gratuito)).
2. [Convide-a](dar-e-tirar-acesso.md#dar-acesso) como **Owner** da organização.
3. Ela aceita, liga o MFA e entra nos dois projetos.
4. Confira o e-mail de cobrança e de avisos da organização e troque, se precisar (**a validar** onde fica).
5. Só depois de alguns dias de uso, a pessoa antiga sai (**Leave team**) e se faz a [limpeza](dar-e-tirar-acesso.md#depois-de-tirar-alguém).

## Caminho 2: transferir o projeto

### O que precisa estar certo

- Você é **Owner** da organização de origem. Administrator não transfere.
- A **mesma conta** que transfere é membro da organização de destino (Owner, Administrator ou Developer). Peça ao dono do destino que convide.
- Cada Owner e Administrator do destino tem **vaga** para o projeto no limite de 2 gratuitos. Para os dois projetos, 2 vagas.
- O projeto **não** está ligado ao GitHub pela integração do Supabase. Se estiver, desligue e religue depois.
- A organização de origem não está com **cota estourada**, em período de carência ou restrita, e não há fatura em aberto.
- Não há recursos pagos ligados ao projeto (ex.: envio de registros para fora, MFA por telefone, branches).

### Passos

Faça primeiro com o projeto de **testes**.

1. Abra o projeto, vá em **Project Settings › General** e ache **Transfer project**.
2. Toque em **Transfer project** e escolha a organização de destino.
3. Leia os avisos. Se algum item bloquear, resolva antes.
4. Confirme em **Transfer Project**.
5. Confira (lista abaixo) e repita com o de produção.

### O que muda

| Continua igual | Muda |
|---|---|
| Endereço (URL), região, chaves da API e de assinatura | Quem tem acesso: passa a valer a lista da organização de destino. Quem não estiver nela perde o acesso |
| Conexão e senha do banco | Chaves pessoais (tokens) presas à organização antiga param de funcionar |
| Usuários do app e quem já está logado | Entre organizações gratuitas não há parada, mas o login **reinicia** (um instante) |
| Arquivos, funções, tarefas agendadas | — |

**Não há "desfazer".** Para voltar, é preciso transferir de novo, passando pelas mesmas conferências.

## Caminho 3: copiar para um projeto novo (plano B)

O "restaurar num projeto novo" com um clique só existe em **planos pagos**. No gratuito, é feito à mão, por quem sabe usar o terminal.

**Ensaie antes** no projeto de testes. Este roteiro ainda **não foi testado** com o nosso sistema (**a validar** na fase B).

### 1. Preparar
1. Instale o **Supabase CLI**, o **Docker** e o **psql**.
2. Crie o projeto novo, na mesma região (São Paulo). Se não houver vaga gratuita, use a conta nova ou pause o projeto de testes (pausado não conta).
3. No projeto novo, ligue as mesmas extensões e Webhooks que o antigo usa.
4. Pegue a conexão de cada projeto em **Connect**. Guarde só no terminal ou no gerenciador de senhas.

### 2. Copiar o banco antigo
Rode numa pasta **fora do repositório**: os arquivos têm dados reais.

```bash
supabase db dump --remote="$OLD_DB_URL" -f roles.sql --role-only
```

```bash
supabase db dump --remote="$OLD_DB_URL" -f schema.sql
```

```bash
supabase db dump --remote="$OLD_DB_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
```

**Contas de quem entra no app (`auth`):** a documentação não deixa claro se os comandos acima levam os usuários. Abra o `data.sql` e procure `auth.users`. Se não estiver, copie o esquema `auth` à parte (`--data-only --schema auth`, **a validar**). Sem isso, as pessoas precisam ser cadastradas de novo.

### 3. Restaurar no projeto novo

```bash
psql --single-transaction --variable ON_ERROR_STOP=1 --file roles.sql --file schema.sql --command 'SET session_replication_role = replica' --file data.sql --dbname "$NEW_DB_URL"
```

Se o sistema passar a usar o **Vault** ou colunas criptografadas, há um passo a mais, com o projeto antigo **ainda ativo** (ver a fonte). Regras ou gatilhos criados nos esquemas `auth` e `storage` também são copiados à parte.

### 4. Refazer o que não vai junto

| O quê | O que fazer |
|---|---|
| Endereço e chaves | São **novos**. Colocar no app e nos segredos do GitHub, e publicar de novo |
| Login com Google | No Google Cloud, adicionar o **novo endereço de retorno** (copie da tela do provedor Google no Supabase). No Supabase novo, colar o ID e o segredo do cliente |
| Envio de e-mail (SMTP) | Configurar de novo, com uma senha de app nova. Conferir o limite de envios |
| Configurações de login | Endereços permitidos, provedores, modelos de e-mail |
| Atualização em tempo real | Ligar de novo em **Database › Publications** |
| Arquivos e funções de servidor | Copiar à parte, se existirem |
| Backup semanal | Apontar para o projeto novo e rodar uma vez |

**Quem usa o app** precisa entrar de novo. A senha do Google não muda. O que os aparelhos guardaram do projeto antigo precisa ser limpo pelo app (**a validar** ao construir a fase B).

### 5. Trocar e encerrar
1. Publique o app com o endereço novo.
2. Confira (lista abaixo).
3. **Pause** o projeto antigo. Não apague por pelo menos um mês. Um projeto pausado pode ser religado por até **1 ano**.
4. Apague os arquivos `.sql` do computador.

## O que conferir depois

- [ ] Entrar com Google funciona, numa conta de cada perfil.
- [ ] O código por e-mail chega.
- [ ] O número de pessoas e de usuários bate com o anotado.
- [ ] Um servo vê só o que deve ver.
- [ ] Salvar uma mudança funciona, e ela aparece em outro aparelho.
- [ ] O backup roda e o arquivo abre.
- [ ] Os avisos do Supabase chegam para quem cuida agora.
- [ ] A tabela em [contas-e-acessos.md](contas-e-acessos.md) está atualizada.

## Cuidados
- **Cota estourada:** pode bloquear a transferência. Não espere chegar perto do limite para resolver quem é o dono (ver [limites](limites-supabase.md)).
- **Projeto pausado:** religue antes de transferir ou copiar.
- **Sem backup, não comece.**

## Fontes
- [Transferir projeto](https://supabase.com/docs/guides/platform/project-transfer)
- [Copiar e restaurar pelo CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Restaurar num projeto novo (planos pagos)](https://supabase.com/docs/guides/platform/clone-project)
- [Levar usuários de um projeto a outro](https://supabase.com/docs/guides/troubleshooting/migrating-auth-users-between-projects)
- [Comando `db dump`](https://supabase.com/docs/reference/cli/supabase-db-dump)
- [Pausa de projetos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing)
