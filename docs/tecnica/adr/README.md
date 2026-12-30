# Registro de decisões (ADRs)

Cada decisão importante vira um arquivo numerado. As ADRs não são apagadas: se uma decisão mudar, cria-se uma nova ADR que **substitui** a anterior, e a antiga recebe o status "substituída". Template: [../../templates/adr.md](../../templates/adr.md).

| # | Decisão | Status |
|---|---|---|
| [0001](0001-stack.md) | Stack do aplicativo | aceita |
| [0002](0002-prototipo-local-adaptadores.md) | Protótipo local + camada de dados por adaptadores | aceita |
| [0003](0003-pglite-no-navegador.md) | PGlite como banco local do protótipo | aceita |
| [0015](0015-pdf-das-escalas-com-jspdf.md) | PDF das escalas gerado no aparelho, com jsPDF | proposta |
| [0016](0016-criar-planilha-no-google-drive.md) | Criar planilhas no Google Drive de quem usa o app | aceita |
| [0017](0017-espera-do-retiro-nas-mesmas-tabelas.md) | Espera do retiro nas mesmas tabelas da espera da turma | aceita |
| [0019](0019-fase-b-em-etapas-e-primeira-virada.md) | Fase B em etapas, com Crisma, equipes e retiros na primeira virada | aceita |
| [0018](0018-supabase-em-conta-pessoal.md) | Supabase da fase B numa conta pessoal | aceita |
| [0012](0012-inscricoes-conferidas-antes-da-turma.md) | Inscrições conferidas antes da turma; "apagar de vez" como exceção ao soft delete | aceita |
| [0013](0013-lista-de-espera-da-turma.md) | Lista de espera da turma, fora das inscrições | aceita |
| [0014](0014-planilhas-so-pelo-link.md) | Planilhas entram só pelo link do Google | aceita |
| [0011](0011-edicao-simultanea-realtime-e-conflito.md) | Edição simultânea na fase B: Realtime onde importa + aviso de conflito | aceita |
| [0010](0010-manual-dentro-do-app.md) | Manual de uso dentro do app, lido dos próprios arquivos do repositório | aceita |
| [0009](0009-tipos-de-formulario-e-historico.md) | Tipo de formulário na importação e histórico em modelos fixos | aceita |
| [0008](0008-carometro-como-pagina-do-app.md) | Carômetro como página do app, sem Apps Script | aceita |
| [0007](0007-planilhas-conectadas-com-conta-de-servico.md) | Planilhas conectadas com conta de serviço do Google | aceita |
| [0006](0006-importar-pelo-link-da-planilha.md) | Importar pelo link da planilha, sem abrir a planilha | substituída pela 0007 |
| [0005](0005-leitura-de-planilhas-sem-biblioteca.md) | Ler planilhas sem biblioteca externa | substituída pela 0014 |
| [0004](0004-interface-sem-framework-de-css.md) | CSS do design system e rotas por hash (ajusta a 0001) | aceita |
