export const currency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
export const dateBR = (date: Date) => new Intl.DateTimeFormat('pt-BR').format(date);
export const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const today = () => localDate(new Date());
export function friendlyError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'Email ou senha incorretos.',
    'auth/email-already-in-use': 'Este email já está cadastrado.',
    'auth/invalid-email': 'Informe um email válido.',
    'auth/weak-password': 'A senha deve ter pelo menos 6 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
    'auth/network-request-failed': 'Erro de conexão. Verifique sua internet.',
    'auth/operation-not-allowed': 'Habilite o provedor Email/senha no Firebase Authentication.',
    'auth/invalid-api-key': 'A chave de API do Firebase é inválida. Confira as variáveis de ambiente.',
    'auth/configuration-not-found': 'Confira a configuração do Firebase Authentication e o projeto selecionado.',
    'auth/unauthorized-domain': 'Adicione este domínio aos domínios autorizados do Firebase Authentication.',
    'permission-denied': 'Você não tem permissão para realizar esta ação.',
    'unavailable': 'Não foi possível conectar ao Firebase. Verifique a conexão e tente novamente.',
    'functions/permission-denied': 'Você não tem permissão para realizar esta ação.',
    'functions/unauthenticated': 'Sua sessão expirou. Entre novamente.',
  };
  return messages[code] || (error instanceof Error && error.message ? error.message : 'Não foi possível concluir a operação.');
}
