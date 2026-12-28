# Publicar o app (GitHub Pages)

> Camada 2 (operação). Como o app chega ao link que as pessoas abrem.

## Como funciona
A cada `push` na branch `main`, o workflow `.github/workflows/publicar.yml`:
1. instala as dependências do app (`app/`);
2. roda os testes (`npm test`) e, se algum falhar, **não publica**;
3. gera o app (`npm run build`);
4. publica a pasta `app/dist` no GitHub Pages.

O link é <https://fanuel-app.github.io/app/>.

## Checagem no pull request
Cada mudança entra por um pull request (PR) para a `main`. Em todo PR, o workflow `.github/workflows/checar-pr.yml` roda as mesmas conferências de quem desenvolve: tipos (`tsc`), `eslint`, testes e build. Ele **não publica** nada; quem publica é o push na `main`, depois de mesclar.

Como ler:
1. Abra o PR no GitHub e desça até o fim da conversa, na caixa das checagens.
2. **Checar PR / Tipos, eslint, testes e build** mostra:
   - bolinha amarela: ainda rodando (leva alguns minutos);
   - ✓ verde: tudo passou, pode mesclar;
   - ✗ vermelho: algo falhou. **Não mescle.** Clique em **Details** e veja qual passo ficou vermelho (ex.: "Testes").
3. Cada novo commit no PR roda a checagem de novo e cancela a anterior.

Para exigir o ✓ antes de mesclar (opcional): crie uma regra para a `main` em **Settings → Rules → Rulesets**, com **Require status checks to pass** e a checagem acima (nomes dos menus: a validar).

## Configuração única (já feita)
Só é preciso repetir se o repositório mudar de lugar. O link passa a ser `https://<organizacao>.github.io/<repositorio>/`.
1. Crie a Organization no GitHub e o repositório (público) dentro dela.
2. No repositório, abra **Settings → Pages** e, em **Build and deployment → Source**, escolha **GitHub Actions**.
3. Envie o código para a branch `main`. A primeira publicação leva alguns minutos.
4. O link aparece em **Settings → Pages** e na aba **Actions**, no passo "deploy".

## Rodar no computador (para quem desenvolve)
Requer Node 22 (`.nvmrc`).
```bash
cd app
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes
npm run build      # gera app/dist
npm run preview    # testa a versão de produção em http://localhost:4173
```
Depois de mudar `src/design-system/tokens.json`, rode `npm run tokens`.

## Se der errado
- **A Action falhou nos testes:** abra a aba **Actions**, entre no workflow com ✗ e leia o passo em vermelho. O app publicado continua sendo a última versão que deu certo.
- **O app não atualizou no celular:** feche e abra o app. Deve aparecer "Nova versão disponível, toque em Atualizar".
- **Workflows parados:** o GitHub desativa workflows agendados de repositórios públicos depois de 60 dias sem atividade. Este workflow não é agendado (roda a cada push), então não é afetado.
