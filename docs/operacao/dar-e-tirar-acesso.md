# Dar e tirar acesso de outra pessoa

> Camada 2 (operação). Para quem cuida do sistema. Para os perfis **dentro do app** (Núcleo, coordenação, secretaria), veja [quem vê o quê](../acessos/perfis-de-acesso.md).
> Documentação oficial consultada em **2026-12-30**. Os nomes dos botões mudam: o que não foi conferido está como **a validar**.
> **Nunca escreva senhas, chaves ou códigos de recuperação aqui.** O repositório é público.

## Antes de convidar

1. Quem entra no **Supabase**, com qualquer papel, pode ver **todos os dados**, inclusive saúde e dados de menores. As regras de perfil do app não valem ali. Convide só quem cuida do sistema.
2. Cada pessoa usa **a própria conta**. Não passe a sua senha.
3. Peça que a pessoa ligue a **verificação em 2 passos** na conta dela **antes** de receber o acesso.
4. Depois de dar ou tirar um acesso, atualize a tabela em [contas-e-acessos.md](contas-e-acessos.md).

## Supabase (a partir da fase B)

O acesso é dado na **organização** (a "pasta" que guarda os projetos de produção e de testes), e vale para os dois.

### O que cada papel faz no plano gratuito

| Papel | Pode | Não pode | Conta no limite de 2 projetos gratuitos da pessoa? |
|---|---|---|---|
| **Owner** | Tudo, inclusive adicionar outros Owners e transferir projetos | — | **Sim** |
| **Administrator** | Quase tudo: cuida dos projetos, convida e remove Administrators e Developers | Mudar as configurações da organização, transferir projeto para fora dela, adicionar Owners | **Sim** |
| **Developer** | Ver e mexer nos dados, reiniciar o projeto | Mudar configurações do projeto (API, login, arquivos), pausar ou religar o projeto | Não |

Os papéis **Read-only** e os de um projeto só existem apenas em planos pagos.

**Atenção ao limite:** cada pessoa pode ser Owner ou Administrator de no máximo **2 projetos gratuitos ativos**, somando todas as organizações. Os nossos 2 (produção e testes) ocupam a cota inteira de **cada** Owner e Administrator. Quem vai ser segundo Owner precisa estar sem nenhum outro projeto gratuito ativo. Projeto pausado não conta.

### Dar acesso
1. A pessoa cria a própria conta em https://supabase.com e liga o MFA (ver [Verificação em 2 passos](#verificação-em-2-passos-mfa-de-cada-pessoa)).
2. Entre no Supabase e abra a organização do Fanuel.
3. Abra **Team** (nas configurações da organização) e toque em **Invite** (**a validar**).
4. Escreva o e-mail da conta da pessoa, escolha o papel e envie.
5. A pessoa precisa aceitar em até **24 horas**. Passou disso, envie de novo.
6. Confirme que o nome aparece na lista com o papel certo.

### Verificação em 2 passos (MFA) de cada pessoa
1. No Supabase, abra **Account › Security › Multi-factor authentication**.
2. Cadastre um aplicativo autenticador (ex.: Google Authenticator).
3. Guarde os **10 códigos de recuperação** num lugar seguro. Eles aparecem uma vez só.
4. Se puder, cadastre um **segundo** autenticador, em outro aparelho.

No plano gratuito, o Supabase **não obriga** os membros a ligar o MFA: precisa combinar e conferir.

### Tirar acesso
1. Confirme que continua existindo **pelo menos um outro Owner**.
2. Em **Team**, abra o menu ao lado da pessoa e remova (**a validar**). Para sair você mesma, use **Leave team**.
3. Faça a [limpeza depois de tirar alguém](#depois-de-tirar-alguém).

## GitHub (Organization `fanuel-app`)

Guarda o código, publica o site e (na fase B) guarda os backups num repositório privado. **Quem vê o repositório de backups vê os dados.**

| Papel | Pode |
|---|---|
| **Owner** | Tudo: pessoas, repositórios, configurações e apagar a organização |
| **Member** | Participar. Por padrão, pode criar repositórios. O que vê em cada repositório depende das permissões dele (**a validar** ao criar o de backups) |

O GitHub recomenda **no mínimo 2 Owners**.

### Dar acesso
1. A pessoa cria a própria conta em https://github.com, com a verificação em 2 passos, e guarda os **códigos de recuperação**.
2. Abra https://github.com/fanuel-app, depois **People › Invite member**.
3. Escreva o usuário ou o e-mail da pessoa e toque em **Invite**.
4. Escolha **Owner** ou **Member** e toque em **Send invitation**.
5. A pessoa precisa aceitar em até **7 dias**.

**Mudar o papel:** em **People**, marque a pessoa, abra **… members selected**, toque em **Change role**, escolha e confirme. Você não muda o próprio papel.

### Tirar acesso
1. Em **People**, marque a pessoa.
2. Abra **… members selected › Remove from organization** e confirme.
3. Se a pessoa foi adicionada direto num repositório como colaboradora externa, tire também em **Settings › Collaborators** do repositório (**a validar**).

## Google Cloud (planilhas e login)

Hoje existe o projeto das planilhas. Na fase B entra o do "Entrar com Google". Faça o mesmo em cada um.

| Papel | Pode |
|---|---|
| **Owner** | Tudo do Editor, mais dar e tirar acessos e configurar cobrança |
| **Editor** | Ver e mudar as coisas do projeto (ex.: o ID do cliente do login, chaves) |
| **Viewer** | Só ver |

O Google recomenda papéis mais específicos que esses três. Para um projeto pequeno como o nosso, eles bastam.

### Dar acesso
1. Entre em https://console.cloud.google.com e escolha o projeto no alto.
2. Abra **IAM e administrador › IAM** e toque em **Conceder acesso**.
3. Escreva o e-mail da conta Google da pessoa, escolha o papel e toque em **Salvar**.
4. Para **Owner**, o convite precisa ser feito pela tela (não por comando). A pessoa pode receber um e-mail para aceitar (**a validar**).
5. Pode levar alguns minutos para valer.

**Enquanto o app estiver em teste no Google,** quem for criar planilhas também precisa estar em **Google Auth Platform › Público-alvo › Usuários de teste** (ver [ligar-ao-google.md](ligar-ao-google.md)).

### Tirar acesso
1. Em **IAM**, toque no lápis ao lado da pessoa.
2. Apague todos os papéis e toque em **Salvar**.
3. Tire a pessoa dos **Usuários de teste** e dos e-mails de contato do app.
4. Se ela tinha uma chave das planilhas no aparelho, apague essa chave (ver [chave-do-google.md](chave-do-google.md)).

## E-mail de envio (Gmail dedicado, fase B)

É uma conta comum do Google: **não tem papéis**. Quem tem a senha pode tudo. Por isso, só o mínimo de gente.

### Dar acesso
1. Guarde a senha num **gerenciador de senhas** que permita compartilhar. Nunca por mensagem.
2. Compartilhe com a segunda pessoa.
3. Na conta, ligue a **verificação em 2 passos** e cadastre também o método da segunda pessoa (chave de acesso, aplicativo autenticador ou telefone).
4. Guarde os **códigos de backup** no gerenciador.
5. Confira o e-mail e o telefone de **recuperação**.

### Tirar acesso
1. Troque a senha.
2. Tire o telefone, o autenticador, as chaves de acesso e o e-mail de recuperação da pessoa.
3. Saia de todos os outros aparelhos (em **Segurança › Seus dispositivos**).
4. Gere novos códigos de backup.
5. **Trocar a senha apaga a senha de app.** Crie outra em https://myaccount.google.com/apppasswords e cole no Supabase, em **Authentication › SMTP**. Sem isso, os códigos de acesso param de chegar.
6. Peça um código de acesso no app para conferir.

## Depois de tirar alguém

Tirar a pessoa da lista **não apaga o que ela copiou**. Se ela foi Owner, Administrator ou Developer, ou se o aparelho dela sumiu:

1. No Supabase, troque a **senha do banco** (**Database › Settings**) e a **chave secreta** (nas configurações de API, **a validar**).
2. Atualize os segredos do GitHub que usam essas chaves (backup).
3. Rode o backup uma vez e confirme que passou.
4. Se ela guardava a conexão ou um backup no computador, peça que apague.
5. No app, mude o perfil dela na **Equipe**.
6. Tire o compartilhamento das planilhas e pastas do Drive.

## Fontes
- [Supabase: controle de acesso](https://supabase.com/docs/guides/platform/access-control)
- [Supabase: cobrança e limite de projetos gratuitos](https://supabase.com/docs/guides/platform/billing-faq)
- [Supabase: MFA](https://supabase.com/docs/guides/platform/multi-factor-authentication)
- [GitHub: convidar pessoas](https://docs.github.com/en/organizations/managing-membership-in-your-organization/inviting-users-to-join-your-organization)
- [GitHub: papéis](https://docs.github.com/en/organizations/managing-peoples-access-to-your-organization-with-roles/roles-in-an-organization) e [dois Owners](https://docs.github.com/en/organizations/managing-peoples-access-to-your-organization-with-roles/maintaining-ownership-continuity-for-your-organization)
- [GitHub: remover um membro](https://docs.github.com/en/organizations/managing-membership-in-your-organization/removing-a-member-from-your-organization)
- [Google Cloud: dar e tirar acesso](https://docs.cloud.google.com/iam/docs/granting-changing-revoking-access) e [papéis](https://docs.cloud.google.com/iam/docs/roles-overview)
- [Google: senhas de app](https://support.google.com/accounts/answer/185833) e [verificação em 2 passos](https://support.google.com/accounts/answer/185839)
