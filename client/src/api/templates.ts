import api from './axios';

export interface TransactionTemplate {
  id: string;
  name: string;
  type: 'income' | 'expense';
  amount?: number | string | null;
  accountId?: string | null;
  categoryId?: string | null;
  title?: string | null;
  shop?: string | null;
}

export type CreateTemplateData = Omit<TransactionTemplate, 'id'>;

export const templatesAPI = {
  getAll: async (): Promise<TransactionTemplate[]> => (await api.get<TransactionTemplate[]>('/templates')).data,
  create: async (data: CreateTemplateData): Promise<TransactionTemplate> =>
    (await api.post<TransactionTemplate>('/templates', data)).data,
  delete: async (id: string): Promise<void> => {
    await api.delete(`/templates/${id}`);
  },
};
