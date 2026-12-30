/** Faz o navegador baixar um arquivo gerado no aparelho (nada é enviado para fora). */
export function baixarArquivo(nome: string, conteudo: string | Blob, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
