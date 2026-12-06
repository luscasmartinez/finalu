import type { Timestamp } from 'firebase/firestore';

export const CATEGORIES = ['Alimentação', 'Transporte', 'Lazer', 'Saúde', 'Moradia', 'Educação', 'Outros'] as const;
export type Category = typeof CATEGORIES[number];
export type Role = 'admin' | 'user';
export interface Profile {
  nome: string;
  email: string;
  role: Role;
  fotoUrl?: string;
  fotoPath?: string;
  adminClaimRevoked?: boolean;
  disabled?: boolean;
  createdAt: Timestamp;
}
export interface Expense {
  id: string;
  userId: string;
  data: Timestamp;
  nomeLoja?: string;
  valorTotal: number;
  parcelas: number;
  valorParcela: number;
  categoria: Category;
  descricao?: string;
  origem?: 'nubank';
  parcelaReferencia?: number;
  tipoLancamento?: 'estorno' | 'pagamento';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
export interface ExpenseInput {
  data: Date;
  nomeLoja: string;
  valorTotal: number;
  parcelas: number;
  categoria: Category;
  descricao: string;
  origem?: 'nubank';
  parcelaReferencia?: number;
  tipoLancamento?: 'estorno' | 'pagamento';
}

export interface Salary {
  month: string;
  valorCentavos: number;
}

export interface BudgetSettings {
  limiteDespesas: number;
  limiteCategoria: number;
}
