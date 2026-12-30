// Ícones de traço no estilo Lucide (licença ISC) e Tabler (licença MIT: chama, crachá, lista com lupa), desenhados aqui para não depender de biblioteca.
// 24×24, traço 2px, cor = currentColor. Sempre acompanhados de texto ou aria-label.
import type { SVGProps } from 'react';

const caminhos = {
  check: <path d="M20 6 9 17l-5-5" />,
  relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  alerta: <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>,
  // Inscrições: a prancheta com o que já foi conferido.
  prancheta: <><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 14l2 2 4-4" /></>,
  upload: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
  baixar: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  copiar: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>,
  editar: <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  lixeira: <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6" />,
  pontos: <><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></>,
  mais: <path d="M12 5v14M5 12h14" />,
  pessoas: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
  inicio: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  busca: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  ajuda: <><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>,
  voltar: <path d="m15 18-6-6 6-6" />,
  seta: <path d="m9 18 6-6-6-6" />,
  calendario: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  painel: <><path d="M3 3v18h18" /><path d="M7 16v-4M12 16V8M17 16v-7" /></>,
  equipe: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></>,
  dados: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
  trocar: <path d="M17 3l4 4-4 4M21 7H8M7 21l-4-4 4-4M3 17h13" />,
  // Retiros: a chama, que lembra as chamas do logo do Fanuel.
  chama: <path d="M12 10.94c2.33-3.31.17-7.82-1-8.94 0 3.4-2.24 5.3-3.67 6.71C5.9 10.1 5 12 5 14.29 5 18 8.13 21 12 21s7-3 7-6.71c0-1.71-1.23-4.4-2.33-5.59-2.08 3.35-3.26 3.35-4.67 2.24" />,
  onibus: <><path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2s-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3M9 18h5" /><circle cx="7" cy="18" r="2" /><circle cx="16" cy="18" r="2" /></>,
  // Equipe: o crachá de servo.
  cracha: <><path d="M10 6H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-6" /><rect x="10" y="3" width="4" height="5" rx="1" /><rect x="7" y="12" width="3" height="4" /><path d="M14 12h4M14 16h2" /></>,
  // Servos (Núcleo): a cruz, de contorno.
  cruz: <path d="M10 2.5h4v5h5v4h-5v10h-4v-10H5v-4h5z" />,
  // Núcleo: "FNL" no estilo das letras do brasão, com a base reta e sem o escudo, que não se lê neste tamanho. Cheio, sem traço. Passa 2 unidades de cada lado do 24×24 para as letras não ficarem estreitas.
  fnl: <path fill="currentColor" stroke="none" d="M-2 5H6.6V10H4.6L4.2 7.8H2.4V10.6H3.4L3.7 9.7H5V14.2H3.7L3.4 13.3H2.4V16.4H3.7V19H-2V16.4H-.9V7.6H-2ZM7.4 5H12L14.4 12V7.6H13.1V5H18V7.6H17V19H13.6L11 11.4V16.4H12.3V19H7.4V16.4H8.4V7.6H7.4ZM18.8 5H24V7.6H23V16.2H23.9L24.3 13.4H26.2V19H18.8V16.4H19.8V7.6H18.8Z" />,
  // Filtros prontos: encontrar pessoas numa lista.
  listaLupa: <><circle cx="15" cy="15" r="4" /><path d="m18.5 18.5 2.5 2.5M4 6h16M4 12h4M4 18h4" /></>,
  dinheiro: <><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></>,
} as const;

export type NomeIcone = keyof typeof caminhos;

export function Icone({ nome, ...props }: { nome: NomeIcone } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" overflow="visible" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {caminhos[nome]}
    </svg>
  );
}
