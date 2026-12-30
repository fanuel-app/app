import { linkWhatsapp } from '../pessoas/formato';
import type { ContatoWhatsapp } from './regras';

/** Um botão pequeno para cada contato. `mensagem` já deixa o texto escrito. */
export function BotoesWhatsapp({ contatos, mensagem }: { contatos: ContatoWhatsapp[]; mensagem?: (c: ContatoWhatsapp) => string }) {
  if (contatos.length === 0) return null;
  return (
    <div className="linha-botoes retiros__whatsapp">
      <span className="apoio">WhatsApp</span>
      {contatos.map((c) => (
        <a key={c.quem} className="fnl-btn fnl-btn--secundario" target="_blank" rel="noreferrer"
          href={`${linkWhatsapp(c.telefone)}${mensagem ? `?text=${encodeURIComponent(mensagem(c))}` : ''}`}
          aria-label={`WhatsApp do ${c.quem === 'responsavel' ? 'responsável' : 'participante'}, ${c.nome}`}>{c.quem === 'responsavel' ? 'Responsável' : 'Participante'}</a>
      ))}
    </div>
  );
}
