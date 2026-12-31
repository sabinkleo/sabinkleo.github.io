export async function carregarPaper(ler, runtime, legado, local) {
  for (const [raizDados, aviso] of [
    [runtime, ''],
    [legado, 'Fonte ao vivo indisponível. Exibindo o último registro no GitHub.'],
    [local, 'Fonte ao vivo indisponível. Exibindo a cópia publicada no site.']
  ]) {
    const url = raizDados + 'results/paper.json';
    try {
      const resultado = await ler(url);
      if (resultado.versao !== 1 || !Number.isFinite(resultado.fim) || !resultado.curva?.length
        || !resultado.metricas?.bot || !resultado.metricas?.hold) throw Error('Resultado paper incompleto');
      return {resultado, url, raizDados, aviso};
    } catch {
      // Cada URL tem seu próprio limite de tempo. Falhas nunca viram um resultado sem aviso.
    }
  }
  throw Error('Nenhuma publicação paper disponível');
}

// O status é auxiliar. Uma publicação antiga pode não conter esse arquivo.
export async function carregarStatusPaper(ler, raizDados) {
  try {
    const s = await ler(raizDados + 'results/paper-status.json');
    if (s.versao !== 1 || !['atualizado','degradado'].includes(s.estado)
      || !Number.isSafeInteger(s.ultima_abertura) || !Number.isSafeInteger(s.verificado_em)) return null;
    return s;
  } catch { return null; }
}

export function avisoAtualizacao(resultado, status, intervaloMinutos, agora=Date.now()) {
  const idade = Math.max(0, agora - resultado.fim);
  // Ignora status de outro checkpoint, inclusive durante uma troca de versão.
  const degradado = status?.estado === 'degradado' && status.ultima_abertura === resultado.fim;
  if (!degradado && idade <= 2 * intervaloMinutos * 60000) return '';
  const minutos = Math.floor(idade / 60000);
  const tempo = minutos < 1 ? 'menos de 1 min' :
    (minutos >= 60 ? Math.floor(minutos / 60) + ' h ' : '') + (minutos % 60) + ' min';
  const motivo = degradado ? 'A última consulta de cotação falhou. ' : 'Atualização atrasada. ';
  return ' ' + motivo + 'Última abertura válida há ' + tempo + '.'
    + (degradado ? ' Nenhuma operação nova foi registrada sem cotação válida.' : '');
}
