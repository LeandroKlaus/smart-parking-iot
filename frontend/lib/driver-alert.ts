type Snapshot = { ticket: string; vaga: string | null; status: string; realocacoes: number };

export function driverAlert(previous: Snapshot | null, next: Snapshot) {
  if (!previous || previous.ticket !== next.ticket || next.status === 'saiu') return null;
  if (next.status === 'expirado' && previous.status !== 'expirado') return {title: 'Seu ticket expirou', message: 'O prazo para estacionar terminou. A reserva foi cancelada.'};
  if (previous.vaga === next.vaga && previous.status === next.status && previous.realocacoes === next.realocacoes) return null;
  if (!next.vaga && next.status === 'aguardando' && previous.status !== 'aguardando') {
    return { title: 'Sua reserva entrou na fila', message: 'A vaga foi ocupada e nao ha alternativa disponivel. Aguarde uma nova indicacao aqui.' };
  }
  if (next.vaga && (previous.vaga !== next.vaga || next.realocacoes > previous.realocacoes)) {
    return { title: previous.vaga ? 'Sua vaga foi atualizada' : 'Sua nova vaga esta disponivel',
      message: previous.vaga ? `A vaga mudou de ${previous.vaga} para ${next.vaga}. Siga para ${next.vaga}.` : `Siga para a vaga ${next.vaga}. Sua reserva foi atualizada.` };
  }
  return null;
}
