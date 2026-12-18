import { useState, type FormEvent } from 'react';
import { Botao } from '../../design-system/componentes';
import type { PessoaEntrada } from '../../core/dados/tipos';
import { digitos } from '../../core/importacao/texto';
import { Campo } from '../pessoas/FormularioPessoa';
import { validarPessoa, type ErrosPessoa } from '../pessoas/schemas';

/** Os campos que as inscrições conferem. O resto da ficha se edita em Pessoas, depois que a pessoa entra. */
export function CorrigirDados({ dados, aoSalvar, aoCancelar }: { dados: PessoaEntrada; aoSalvar: (d: PessoaEntrada) => void; aoCancelar: () => void }) {
  const primeiro = dados.responsaveis?.[0];
  const [f, setF] = useState({
    nome: dados.nome, dataNascimento: dados.dataNascimento ?? '', telefone: dados.telefone ?? '', cpf: dados.cpf ?? '',
    respNome: primeiro?.nome ?? '', respTelefone: primeiro?.telefone ?? '',
  });
  const [erros, setErros] = useState<ErrosPessoa>({});

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const responsaveis = [...(dados.responsaveis ?? [])];
    if (f.respNome.trim()) responsaveis[0] = { ...responsaveis[0], nome: f.respNome.trim(), telefone: digitos(f.respTelefone) || null };
    const novos: PessoaEntrada = {
      ...dados, nome: f.nome.trim(), dataNascimento: f.dataNascimento || null, telefone: digitos(f.telefone) || null, cpf: digitos(f.cpf) || null, responsaveis,
    };
    const r = validarPessoa(novos);
    const achados: ErrosPessoa = r.ok ? {} : r.erros;
    if (!f.respNome.trim() && f.respTelefone.trim()) achados['responsaveis.0.nome'] = 'Escreva o nome do responsável.';
    setErros(achados);
    if (!Object.keys(achados).length) aoSalvar(novos);
  };

  const campo = (chave: keyof typeof f, rotulo: string, erro: string, extra: { type?: string; inputMode?: 'numeric' | 'tel' } = {}) => (
    <Campo id={`corrigir-${chave}`} rotulo={rotulo} erro={erros[erro]}>
      <input id={`corrigir-${chave}`} className="fnl-campo__entrada" value={f[chave]} onChange={(e) => setF({ ...f, [chave]: e.target.value })} aria-invalid={!!erros[erro]} autoComplete="off" {...extra} />
    </Campo>
  );
  return (
    <form className="faltas__form" onSubmit={salvar} noValidate>
      {campo('nome', 'Nome completo', 'nome')}
      {campo('dataNascimento', 'Data de nascimento', 'dataNascimento', { type: 'date' })}
      {campo('telefone', 'Celular (com DDD)', 'telefone', { inputMode: 'tel' })}
      {campo('cpf', 'CPF', 'cpf', { inputMode: 'numeric' })}
      {campo('respNome', 'Nome do responsável', 'responsaveis.0.nome')}
      {campo('respTelefone', 'Celular do responsável', 'responsaveis.0.telefone', { inputMode: 'tel' })}
      <p className="apoio">A planilha não muda. O que você corrigir aqui não é desfeito na próxima leitura.</p>
      <div className="linha-botoes">
        <Botao type="submit">Salvar correção</Botao>
        <Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao>
      </div>
    </form>
  );
}
