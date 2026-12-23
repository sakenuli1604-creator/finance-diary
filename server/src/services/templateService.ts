import { prisma } from '../lib/prisma';

export interface CreateTemplateDTO {
  name?: string;
  type?: string;
  amount?: number | string | null;
  accountId?: string;
  categoryId?: string;
  title?: string;
  shop?: string;
}

const MAX_TEMPLATES = 30;

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

class TemplateService {
  getAll(userId: string) {
    return prisma.transactionTemplate.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  async create(userId: string, data: CreateTemplateDTO) {
    const name = text(data.name, 40);
    if (!name) throw new Error('name is required');
    if (data.type !== 'income' && data.type !== 'expense') throw new Error('type must be income or expense');

    if ((await prisma.transactionTemplate.count({ where: { userId } })) >= MAX_TEMPLATES) {
      throw new Error(`Можно хранить не больше ${MAX_TEMPLATES} шаблонов`);
    }

    const amount = Number(data.amount);
    return prisma.transactionTemplate.create({
      data: {
        userId,
        name,
        type: data.type,
        amount: Number.isFinite(amount) && amount > 0 ? amount : null,
        accountId: text(data.accountId, 64),
        categoryId: text(data.categoryId, 64),
        title: text(data.title, 200),
        shop: text(data.shop, 200),
      },
    });
  }

  async delete(userId: string, id: string) {
    // deleteMany с userId — чужой шаблон удалить нельзя
    const result = await prisma.transactionTemplate.deleteMany({ where: { id, userId } });
    if (result.count === 0) throw new Error('Template not found');
  }
}

export default new TemplateService();
