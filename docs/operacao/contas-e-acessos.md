# Contas e acessos

> Inventário de **onde** o sistema vive e **quem** é dono de cada parte.
> **Nunca escreva senhas, códigos de recuperação ou chaves aqui.** Elas ficam no gerenciador de senhas de quem é responsável.

## Regra
Tudo fica dentro de uma **organização** ou **projeto** que aceite mais de um dono, para poder ser passado a outra conta com as mesmas permissões. O Supabase da fase B é criado numa **conta pessoal** ([ADR-0018](../tecnica/adr/0018-supabase-em-conta-pessoal.md)).

- [Dar e tirar acesso](dar-e-tirar-acesso.md)
- [Passar o Supabase para outra conta](mudar-supabase-de-conta.md)

## Inventário

| Serviço | Para quê | Dono atual | Outros Owners | Criado em | 2FA |
|---|---|---|---|---|---|
| GitHub Organization `fanuel-app` | Código e site (Pages: https://fanuel-app.github.io/app/) | Laura | _a convidar: coordenação geral da Persê_ | 2026-12-02 | _a confirmar_ |
| Repositório privado de backups | Backups do banco | _fase B_ | | | |
| Supabase Organization `Fanuel` | Banco e login. Projetos `fanuel-testes` e `fanuel-producao`, em São Paulo (a região não muda depois) | Laura | _a convidar_ | 2026-12-30 | _a confirmar_ |
| Google Cloud project (planilhas) | Chave das planilhas conectadas e [criar planilhas](ligar-ao-google.md) | Crisma | _nenhum ainda_ | 2026-12-03 | _a confirmar_ |
| Google Cloud project `FanuApp Login` | "Entrar com Google" (configurar na etapa 3) | Laura | _a convidar_ | 2026-12-30 | _a confirmar_ |
| Gmail dedicado do sistema | Envio dos códigos de acesso | _fase B_ | | | |
| Pasta/Drive de fotos e modelos | Fotos, carômetro, modelos de Forms | _fase B/C_ | | | |

## Chaves das planilhas conectadas

Uma linha por chave. Só o aparelho e a pessoa, **nunca o conteúdo da chave**. Como criar: [chave-do-google.md](chave-do-google.md).

| Pessoa | Aparelho | Criada em | Situação |
|---|---|---|---|
| Laura (crisma) | computador | 2026-12-03 | ativa |

## Risco de depender de uma conta só

| Se acontecer | Sem prevenção | Prevenção |
|---|---|---|
| Perder o celular do autenticador | Ficar de fora da conta | Segundo autenticador e códigos de recuperação guardados |
| Esquecer a senha ou perder o e-mail de entrada | Ninguém recupera o projeto | Gerenciador de senhas e e-mail de recuperação conferido |
| A pessoa se afastar do Fanuel ou ficar sem responder | Ninguém publica, religa o projeto ou restaura | **Segundo Owner** desde o primeiro dia |
| Conta bloqueada ou invadida | Sistema parado, dados em risco | 2 passos, segundo Owner e backup fora do Supabase |
| Projeto pausado sem ninguém ver o aviso | App fora do ar | Os avisos chegarem a mais de uma pessoa (**a validar** quem recebe) |

No Supabase, quem perde **todos** os autenticadores **e** os códigos só tem o pedido ao suporte, pelo e-mail da conta, sem prazo conhecido.

### Fazer no dia de criar cada conta
1. Ligar a verificação em 2 passos.
2. Guardar os códigos de recuperação num gerenciador de senhas, nunca no repositório ou no Drive compartilhado.
3. Cadastrar um segundo método de entrada.
4. Convidar o **segundo Owner** e confirmar que ele aceitou.
5. Preencher a tabela de inventário.

### Uma vez por ano (na virada do ano)
1. Cada Owner entra em cada serviço, para provar que ainda consegue.
2. Conferir quem está na lista e [tirar](dar-e-tirar-acesso.md) quem saiu.
3. Conferir os e-mails e telefones de recuperação.

## Checklist de transferência para outra conta

Vale para a conta do Fanuel ou de outra pessoa que assuma.

- [ ] **GitHub:** convidar a nova conta como **Owner** e confirmar que ela aceitou ([passo a passo](dar-e-tirar-acesso.md#github-organization-fanuel-app)).
- [ ] **Supabase:** convidar como **Owner**, depois de conferir o limite de 2 projetos gratuitos da nova conta ([passo a passo](mudar-supabase-de-conta.md)).
- [ ] **Google Cloud:** dar o papel **Owner** em cada projeto ([passo a passo](dar-e-tirar-acesso.md#google-cloud-planilhas-e-login)).
- [ ] **Gmail dedicado:** trocar a senha e o e-mail ou telefone de recuperação para os do novo responsável, e gerar uma nova senha de app (atualizar no Supabase).
- [ ] **Drive:** transferir a propriedade das pastas e arquivos para a nova conta. **Confirmar o procedimento atual do Google no momento.**
- [ ] **App:** incluir a pessoa responsável no Núcleo ou na manutenção técnica.
- [ ] Atualizar a tabela de inventário acima.
- [ ] (Opcional) Remover a conta pessoal anterior, só depois de confirmar que a nova conta tem acesso a tudo.
