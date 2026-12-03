# Contas e acessos

> Inventário de **onde** o sistema vive e **quem** é dono de cada parte.
> **Nunca escreva senhas, códigos de recuperação ou chaves aqui.** Elas ficam no gerenciador de senhas de quem é responsável.

## Regra
Nada é criado como conta pessoal. Tudo fica dentro de uma **organização** ou **projeto** que aceite mais de um dono, para poder ser passado à conta do Fanuel com as mesmas permissões.

## Inventário

| Serviço | Para quê | Dono atual | Outros Owners | Criado em | 2FA |
|---|---|---|---|---|---|
| GitHub Organization `<nome>` | Código e site (Pages) | _a criar_ | — | — | — |
| Repositório privado de backups | Backups do banco | _fase B_ | | | |
| Supabase Organization | Banco e login | _fase B_ | | | |
| Google Cloud project | "Entrar com Google" | _fase B_ | | | |
| Gmail dedicado do sistema | Envio dos códigos de acesso | _fase B_ | | | |
| Pasta/Drive de fotos e modelos | Fotos, carômetro, modelos de Forms | _fase B/C_ | | | |

## Checklist de transferência para a conta Fanuel

- [ ] **GitHub:** Organization → People → Invite → conta Fanuel com papel **Owner**. Confirmar que ela aceitou.
- [ ] **Supabase:** Organization → Team → Invite → conta Fanuel como **Owner**. Antes, verificar o limite de 2 projetos gratuitos da conta Fanuel.
- [ ] **Google Cloud:** IAM → Grant access → conta Fanuel com papel **Owner**.
- [ ] **Gmail dedicado:** trocar a senha e o e-mail ou telefone de recuperação para os do Fanuel, e gerar uma nova senha de app (atualizar no Supabase).
- [ ] **Drive:** transferir a propriedade das pastas e arquivos para a conta Fanuel. **Confirmar o procedimento atual do Google no momento.**
- [ ] **App:** incluir a pessoa responsável no Núcleo ou na manutenção técnica.
- [ ] Atualizar a tabela de inventário acima.
- [ ] (Opcional) Remover a conta pessoal anterior, só depois de confirmar que a conta Fanuel tem acesso a tudo.
