import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { hojeIso, idadeEm } from '../../core/datas';
import { useApp } from '../../core/contexto';
import { NOME_PARTICIPANTE, doGrupo, type PessoaEntrada, type SlugGrupo } from '../../core/dados/tipos';
import { CONFIG } from '../../core/dados/base';
import { arrumarNome, lerCpf, lerDriveId, lerTelefone } from './campos';
import { validarPessoa, type ErrosPessoa } from './schemas';
import { formatarIdade, formatarTelefone, linkDrive } from './formato';
import { FotoDrive } from '../carometro/FotoDrive';

interface Resp { nome: string; parentesco: string; telefone: string }
interface Form {
  nome: string; apelido: string; dataNascimento: string; telefone: string; cpf: string; genero: string;
  escola: string; bairro: string; rua: string; paroquia: string; observacoes: string; foto: string; resp: [Resp, Resp]; dados: string; imagem: string;
  batizado: string; batismoParoquia: string; primeiraComunhao: string; comunhaoParoquia: string;
}
const respVazio = (): Resp => ({ nome: '', parentesco: '', telefone: '' });
const VAZIO: Form = {
  nome: '', apelido: '', dataNascimento: '', telefone: '', cpf: '', genero: '', escola: '', bairro: '', rua: '', paroquia: '', observacoes: '', foto: '',
  batizado: '', batismoParoquia: '', primeiraComunhao: '', comunhaoParoquia: '',
  resp: [respVazio(), respVazio()], dados: '', imagem: '',
};
const simNao = (v: string) => (v === 'sim' ? true : v === 'nao' ? false : null);
const resposta = (v: boolean | null) => (v == null ? '' : v ? 'sim' : 'nao');

/** Cadastro e edição da ficha, pensado para o celular: um campo por linha, teclado certo para cada campo. */
export function FormularioPessoa({ grupo, pessoaId }: { grupo: SlugGrupo; pessoaId?: string }) {
  const { dados, ano, atualizarEstado } = useApp();
  const navegar = useNavigate();
  const [f, setF] = useState<Form | null>(pessoaId ? null : VAZIO);
  const [erros, setErros] = useState<ErrosPessoa>({});
  const [salvando, setSalvando] = useState(false);
  const [segundo, setSegundo] = useState(false);
  const [falhou, setFalhou] = useState<string | null>(null);
  const [paroquiaFixa, setParoquiaFixa] = useState(!pessoaId && !!CONFIG[grupo].paroquia);

  useEffect(() => {
    if (!pessoaId) return;
    dados.ficha(pessoaId, ano, grupo).then((x) => {
      if (!x) { setFalhou('Não achei esta ficha. Ela pode ter sido apagada.'); return; }
      const r = (i: number): Resp => {
        const y = x.responsaveis[i];
        return y ? { nome: y.nome, parentesco: y.parentesco ?? '', telefone: formatarTelefone(y.telefone) } : respVazio();
      };
      const ultimo = (t: 'dados' | 'imagem') => [...x.consentimentos].reverse().find((c) => c.tipo === t);
      const sn = (t: 'dados' | 'imagem') => { const c = ultimo(t); return c ? (c.concedido ? 'sim' : 'nao') : ''; };
      setParoquiaFixa(x.paroquiaFixa);
      setF({
        batizado: resposta(x.batizado), batismoParoquia: x.batismoParoquia ?? '', primeiraComunhao: resposta(x.primeiraComunhao), comunhaoParoquia: x.comunhaoParoquia ?? '',
        nome: x.nome, apelido: x.apelido ?? '', dataNascimento: x.dataNascimento ?? '', telefone: formatarTelefone(x.telefone),
        cpf: x.cpf ?? '', genero: x.genero ?? '', escola: x.escola ?? '', bairro: x.bairro ?? '', rua: x.rua ?? '', paroquia: x.paroquiaFixa ? '' : x.paroquia ?? '', observacoes: x.observacoes ?? '', foto: linkDrive(x.fotoDriveId),
        resp: [r(0), r(1)], dados: sn('dados'), imagem: sn('imagem'),
      });
      setSegundo(x.responsaveis.length > 1);
    });
  }, [dados, pessoaId, ano, grupo]);

  if (falhou) return <Aviso tipo="erro" titulo="Algo deu errado">{falhou}</Aviso>;
  if (!f) return <p className="carregando">Carregando…</p>;

  const set = (k: keyof Form, v: string) => setF({ ...f, [k]: v });
  const setResp = (i: 0 | 1, k: keyof Resp, v: string) => {
    const resp = [...f.resp] as [Resp, Resp];
    resp[i] = { ...resp[i], [k]: v };
    setF({ ...f, resp });
  };

  const fotoId = lerDriveId(f.foto);
  const idade = idadeEm(f.dataNascimento);

  const montar = (): PessoaEntrada => ({
    nome: arrumarNome(f.nome), apelido: f.apelido, dataNascimento: f.dataNascimento, telefone: lerTelefone(f.telefone),
    cpf: lerCpf(f.cpf), genero: (f.genero || null) as PessoaEntrada['genero'], escola: f.escola, bairro: f.bairro, rua: f.rua, paroquia: f.paroquia, observacoes: f.observacoes,
    batizado: simNao(f.batizado), batismoParoquia: f.batizado === 'nao' ? '' : f.batismoParoquia,
    primeiraComunhao: simNao(f.primeiraComunhao), comunhaoParoquia: f.primeiraComunhao === 'nao' ? '' : f.comunhaoParoquia,
    fotoDriveId: fotoId,
    responsaveis: f.resp.filter((r) => r.nome.trim()).map((r) => ({ nome: arrumarNome(r.nome), parentesco: r.parentesco, telefone: lerTelefone(r.telefone) })),
    consentimentoDados: simNao(f.dados), consentimentoImagem: simNao(f.imagem),
  });

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const entrada = montar();
    const v = validarPessoa(entrada);
    // Erros que só o formulário vê: responsável sem nome mas com celular (para não perder o celular) e link que não é do Drive.
    const doFormulario: ErrosPessoa = {};
    f.resp.forEach((r, i) => { if (!r.nome.trim() && r.telefone.trim()) doFormulario[`resp.${i}.nome`] = 'Escreva o nome do responsável.'; });
    if (f.foto.trim() && !fotoId) doFormulario.foto = 'Este link não é de uma foto do Drive. Copie o link no Drive e cole de novo.';
    const todos = { ...(v.ok ? {} : traduzirErros(v.erros, f)), ...doFormulario };
    setErros(todos);
    if (Object.keys(todos).length) {
      setTimeout(() => document.querySelector<HTMLElement>('.fnl-campo--erro input, .fnl-campo--erro select')?.focus(), 0);
      return;
    }
    setSalvando(true);
    try {
      let id = pessoaId;
      if (pessoaId) await dados.atualizarPessoa(pessoaId, entrada);
      else id = await dados.criarPessoa(entrada, grupo, ano);
      await atualizarEstado();
      navegar(pessoaId ? '..' : `../${id}`, { relative: 'path', replace: true });
    } catch {
      setFalhou('Não foi possível salvar. Tente de novo.');
      setSalvando(false);
    }
  };

  const campo = (k: keyof Form, rotulo: string, props: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}, ajuda?: string) => (
    <Campo id={`p-${k}`} rotulo={rotulo} erro={erros[k]} ajuda={ajuda}>
      <input id={`p-${k}`} className="fnl-campo__entrada" value={f[k] as string} onChange={(e) => set(k, e.target.value)} {...props} />
    </Campo>
  );

  return (
    <form className="tela formulario" onSubmit={salvar} noValidate>
      <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />{pessoaId ? 'Ficha' : 'Pessoas'}</Link>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>{pessoaId ? 'Editar ficha' : 'Nova pessoa'}</h1>
        {!pessoaId && <p className="apoio">A pessoa entra como {NOME_PARTICIPANTE[grupo].um.toLowerCase()} {doGrupo(grupo)} em {ano}. Só o nome é obrigatório.</p>}
      </div>
      {Object.keys(erros).length > 0 && <Aviso tipo="erro" titulo="Falta arrumar alguns campos">Eles estão marcados em vermelho.</Aviso>}

      <fieldset className="cartao formulario__parte">
        <legend className="titulo-3">Pessoa</legend>
        {campo('nome', 'Nome completo', { autoComplete: 'off', required: true })}
        {campo('apelido', 'Como gosta de ser chamado', { autoComplete: 'off' })}
        {campo('dataNascimento', 'Data de nascimento', { type: 'date', max: hojeIso() }, idade == null ? undefined : formatarIdade(idade))}
        {campo('telefone', 'Celular', { type: 'tel', inputMode: 'tel', placeholder: '(31) 99999-8888' }, 'Com DDD.')}
        {campo('cpf', 'CPF', { inputMode: 'numeric', placeholder: '000.000.000-00' }, 'Serve para achar a mesma pessoa em planilhas diferentes.')}
        <Campo id="p-genero" rotulo="Gênero" erro={erros.genero}>
          <select id="p-genero" className="fnl-campo__entrada" value={f.genero} onChange={(e) => set('genero', e.target.value)}>
            <option value="">Não informado</option><option value="feminino">Feminino</option><option value="masculino">Masculino</option>
          </select>
        </Campo>
        {campo('escola', 'Escola')}
        {campo('bairro', 'Bairro')}
        {campo('rua', 'Rua e número')}
        {!paroquiaFixa && campo('paroquia', 'Paróquia')}
        <Campo id="p-observacoes" rotulo="Observações" erro={erros.observacoes} ajuda="Ex.: necessidades especiais, alergias. Evite informações que a pessoa não gostaria que fossem lidas.">
          <textarea id="p-observacoes" className="fnl-campo__entrada formulario__texto" value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} rows={3} />
        </Campo>
      </fieldset>

      <fieldset className="cartao formulario__parte">
        <legend className="titulo-3">Foto</legend>
        {campo('foto', 'Link da foto no Drive', { type: 'url', inputMode: 'url', autoCapitalize: 'none', autoComplete: 'off' }, 'No Drive, copie o link da foto e cole aqui. O app não guarda a imagem, só o link.')}
        {fotoId && <FotoDrive key={fotoId} driveId={fotoId} className="ficha-foto" reserva={<p className="apoio">A foto não apareceu aqui. Confira se este aparelho tem acesso à pasta de fotos.</p>} />}
        {f.foto && <Botao variante="discreto" icone="lixeira" onClick={() => set('foto', '')} className="formulario__mais">Remover foto</Botao>}
      </fieldset>

      {([0, 1] as const).filter((i) => i === 0 || segundo).map((i) => (
        <fieldset key={i} className="cartao formulario__parte">
          <legend className="titulo-3">Responsável {i + 1}</legend>
          <Campo id={`r${i}-nome`} rotulo="Nome" erro={erros[`resp.${i}.nome`]}>
            <input id={`r${i}-nome`} className="fnl-campo__entrada" value={f.resp[i].nome} onChange={(e) => setResp(i, 'nome', e.target.value)} autoComplete="off" />
          </Campo>
          <Campo id={`r${i}-parentesco`} rotulo="Parentesco" ajuda="Ex.: mãe, pai, avó.">
            <input id={`r${i}-parentesco`} className="fnl-campo__entrada" value={f.resp[i].parentesco} onChange={(e) => setResp(i, 'parentesco', e.target.value)} />
          </Campo>
          <Campo id={`r${i}-telefone`} rotulo="Celular" erro={erros[`resp.${i}.telefone`]}>
            <input id={`r${i}-telefone`} className="fnl-campo__entrada" type="tel" inputMode="tel" value={f.resp[i].telefone} onChange={(e) => setResp(i, 'telefone', e.target.value)} placeholder="(31) 99999-8888" />
          </Campo>
        </fieldset>
      ))}
      {!segundo && <Botao variante="discreto" icone="mais" onClick={() => setSegundo(true)} className="formulario__mais">Adicionar segundo responsável</Botao>}

      <fieldset className="cartao formulario__parte">
        <legend className="titulo-3">Sacramentos</legend>
        <SimNao id="p-batizado" rotulo="É batizado na Igreja Católica" valor={f.batizado} aoMudar={(v) => set('batizado', v)} />
        {f.batizado !== 'nao' && campo('batismoParoquia', 'Paróquia do batismo')}
        <SimNao id="p-comunhao" rotulo="Fez a Primeira Comunhão" valor={f.primeiraComunhao} aoMudar={(v) => set('primeiraComunhao', v)} />
        {f.primeiraComunhao !== 'nao' && campo('comunhaoParoquia', 'Paróquia da Primeira Comunhão')}
      </fieldset>

      <fieldset className="cartao formulario__parte">
        <legend className="titulo-3">Autorizações</legend>
        <p className="apoio">Como a pessoa (ou o responsável, se for menor de idade) respondeu no formulário de inscrição.</p>
        <SimNao id="p-dados" rotulo="Autoriza o uso dos dados pelo Fanuel" valor={f.dados} aoMudar={(v) => set('dados', v)} />
        <SimNao id="p-imagem" rotulo="Autoriza o uso de imagem (fotos e vídeos)" valor={f.imagem} aoMudar={(v) => set('imagem', v)} />
      </fieldset>

      <div className="formulario__acoes">
        <Botao type="submit" largo disabled={salvando}>{salvando ? 'Salvando…' : pessoaId ? 'Salvar alterações' : 'Cadastrar pessoa'}</Botao>
        <Link to=".." relative="path" className="fnl-btn fnl-btn--discreto">Cancelar</Link>
      </div>
    </form>
  );
}

/** Os erros do schema vêm por caminho ("responsaveis.0.telefone"); o formulário usa "resp.0.telefone". */
function traduzirErros(e: ErrosPessoa, f: Form): ErrosPessoa {
  const r: ErrosPessoa = {};
  // Os índices de responsáveis no schema contam só os preenchidos.
  const preenchidos = f.resp.map((x, i) => (x.nome.trim() ? i : -1)).filter((i) => i >= 0);
  for (const [k, msg] of Object.entries(e)) {
    const m = /^responsaveis\.(\d+)\.(\w+)$/.exec(k);
    if (m) r[`resp.${preenchidos[+m[1]]}.${m[2]}`] = msg;
    else r[k] = msg;
  }
  return r;
}

function Campo({ id, rotulo, erro, ajuda, children }: { id: string; rotulo: string; erro?: string; ajuda?: string; children: ReactNode }) {
  return (
    <div className={`fnl-campo${erro ? ' fnl-campo--erro' : ''}`}>
      <label className="fnl-campo__rotulo" htmlFor={id}>{rotulo}</label>
      {children}
      {erro ? <span className="fnl-campo__ajuda" role="alert"><Icone nome="alerta" style={{ width: 18, height: 18, flex: 'none' }} />{erro}</span>
        : ajuda ? <span className="fnl-campo__ajuda">{ajuda}</span> : null}
    </div>
  );
}

function SimNao({ id, rotulo, valor, aoMudar }: { id: string; rotulo: string; valor: string; aoMudar: (v: string) => void }) {
  return (
    <div className="fnl-campo" role="radiogroup" aria-labelledby={`${id}-rotulo`}>
      <span id={`${id}-rotulo`} className="fnl-campo__rotulo">{rotulo}</span>
      <div className="opcoes">
        {[['sim', 'Sim'], ['nao', 'Não'], ['', 'Não informado']].map(([v, t]) => (
          <label key={v} className={`opcoes__item${valor === v ? ' opcoes__item--marcado' : ''}`}>
            <input type="radio" name={id} value={v} checked={valor === v} onChange={() => aoMudar(v)} />{t}
          </label>
        ))}
      </div>
    </div>
  );
}
