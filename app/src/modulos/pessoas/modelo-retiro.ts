// Modelo de formulário de inscrição em retiro, o mesmo para todos os grupos.
// Com estes títulos de pergunta, o app liga cada coluna ao campo certo sozinho (ver modelo-retiro.test.ts).
// O manual (docs/manual/modelo-formulario-retiro.md) mostra a mesma lista: mudou aqui, mude lá.
import type { CampoFicha } from './campos';

export interface PerguntaModelo {
  pergunta: string;
  /** Tipo de pergunta no Google Forms. */
  tipo: 'Resposta curta' | 'Parágrafo' | 'Data' | 'Múltipla escolha' | 'Upload de arquivo';
  obrigatoria: boolean;
  /** Opções, nas perguntas de múltipla escolha. */
  opcoes?: string[];
  ajuda?: string;
  /** Para onde a resposta vai no app. */
  campo: CampoFicha;
}

export const MODELO_RETIRO: PerguntaModelo[] = [
  { pergunta: 'Nome completo', tipo: 'Resposta curta', obrigatoria: true, campo: 'nome' },
  { pergunta: 'Como gosta de ser chamado', tipo: 'Resposta curta', obrigatoria: false, campo: 'apelido' },
  { pergunta: 'Data de nascimento', tipo: 'Data', obrigatoria: true, campo: 'dataNascimento' },
  { pergunta: 'Celular com DDD', tipo: 'Resposta curta', obrigatoria: true, campo: 'telefone' },
  { pergunta: 'CPF', tipo: 'Resposta curta', obrigatoria: false, ajuda: 'Ajuda o app a não criar a mesma pessoa duas vezes.', campo: 'cpf' },
  { pergunta: 'Gênero', tipo: 'Múltipla escolha', obrigatoria: true, opcoes: ['Feminino', 'Masculino'], campo: 'genero' },
  { pergunta: 'Bairro', tipo: 'Resposta curta', obrigatoria: true, campo: 'bairro' },
  { pergunta: 'Paróquia que frequenta', tipo: 'Resposta curta', obrigatoria: false, campo: 'paroquia' },
  {
    pergunta: 'Participa de qual grupo do Fanuel?', tipo: 'Múltipla escolha', obrigatoria: true,
    opcoes: ['Persê', 'Crisma', 'Goff', 'Master', 'Nenhum'], campo: 'resposta',
  },
  { pergunta: 'Já fez algum retiro do Fanuel? Qual?', tipo: 'Resposta curta', obrigatoria: false, campo: 'resposta' },
  {
    pergunta: 'Alergia, restrição alimentar ou remédio de uso contínuo', tipo: 'Parágrafo', obrigatoria: false,
    ajuda: 'Informação de saúde: só a coordenação do retiro deve ver.', campo: 'resposta',
  },
  { pergunta: 'Nome do responsável', tipo: 'Resposta curta', obrigatoria: false, ajuda: 'Obrigatório para menores de 18 anos.', campo: 'resp1Nome' },
  { pergunta: 'Parentesco do responsável', tipo: 'Resposta curta', obrigatoria: false, campo: 'resp1Parentesco' },
  { pergunta: 'Celular do responsável', tipo: 'Resposta curta', obrigatoria: false, campo: 'resp1Telefone' },
  { pergunta: 'E-mail do responsável', tipo: 'Resposta curta', obrigatoria: false, campo: 'resp1Email' },
  { pergunta: 'Foto do rosto', tipo: 'Upload de arquivo', obrigatoria: false, ajuda: 'Aparece no carômetro.', campo: 'foto' },
  {
    pergunta: 'Autorizo o uso dos meus dados (LGPD) pelo Fanuel para organizar o retiro', tipo: 'Múltipla escolha', obrigatoria: true,
    opcoes: ['Sim', 'Não'], campo: 'consentimentoDados',
  },
  {
    pergunta: 'Autorizo o uso da minha imagem (fotos e vídeos) nas redes do Fanuel', tipo: 'Múltipla escolha', obrigatoria: true,
    opcoes: ['Sim', 'Não'], campo: 'consentimentoImagem',
  },
  { pergunta: 'Comprovante de pagamento', tipo: 'Upload de arquivo', obrigatoria: false, ajuda: 'Fica só no formulário: o app não importa.', campo: 'ignorar' },
];
