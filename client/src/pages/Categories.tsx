import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, ChevronRight } from 'lucide-react';
import { useCategoriesStore } from '../store/categoriesStore';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';

// Иконки по группам — внутри выбора группы подписаны, чтобы быстрее найти нужную
const ICON_GROUPS: { title: string; icons: string[] }[] = [
  {
    title: 'Еда и напитки',
    icons: ['🍔', '🍕', '🍟', '🌭', '🥪', '🌮', '🍜', '🍣', '🍱', '🥗', '🍝', '🍳', '🥐', '🍞', '🧀', '🍰', '🍩', '🍫', '🍦', '☕', '🍵', '🧋', '🥤', '🍺', '🍷', '🛒', '🥩', '🍎', '🥕', '🍽️'],
  },
  {
    title: 'Транспорт',
    icons: ['🚕', '🚌', '🚗', '🚙', '🚇', '🚆', '✈️', '🚲', '🛴', '🏍️', '⛽', '🅿️', '🚢', '🛵', '🚖', '🚐', '🛣️', '🧳'],
  },
  {
    title: 'Дом и быт',
    icons: ['🏠', '🛋️', '🛏️', '💡', '🚿', '🧹', '🧺', '🔧', '🔨', '🪴', '🧴', '🪥', '📶', '🔌', '🗝️', '🐶', '🐱', '🧸'],
  },
  {
    title: 'Покупки и одежда',
    icons: ['🛍️', '👕', '👖', '👗', '👟', '👜', '🧥', '🧢', '👓', '💍', '⌚', '💄', '🎒', '📦', '🏷️', '🧦'],
  },
  {
    title: 'Техника и интернет',
    icons: ['💻', '📱', '🖥️', '⌨️', '🖱️', '🎧', '📷', '📸', '🔋', '💾', '🖨️', '📡', '🕹️', '☁️', '🌐', '🤖'],
  },
  {
    title: 'Развлечения и хобби',
    icons: ['🎮', '🎬', '🎵', '🎸', '🎨', '🎭', '🎤', '📖', '🎲', '🧩', '⚽', '🏀', '🏋️', '🏊', '🎣', '⛺', '🎉', '🎟️'],
  },
  {
    title: 'Здоровье и учёба',
    icons: ['💊', '🩺', '🦷', '🏥', '🧘', '💆', '💇', '📚', '🎓', '✏️', '📝', '🏫', '🧪', '🔬'],
  },
  {
    title: 'Деньги и работа',
    icons: ['💰', '💵', '💸', '💳', '🏦', '📈', '📉', '💼', '🧾', '🤝', '🎁', '🪙', '🏆', '📌', '❤️', '⭐'],
  },
];

const CATEGORY_COLORS = [
  // насыщенные
  '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16', '#22C55E',
  '#10B981', '#14B8A6', '#06B6D4', '#0EA5E9', '#3B82F6', '#6366F1',
  '#8B5CF6', '#A855F7', '#D946EF', '#EC4899', '#F43F5E', '#78716C',
  // мягкие
  '#FCA5A5', '#FDBA74', '#FCD34D', '#BEF264', '#86EFAC', '#5EEAD4',
  '#7DD3FC', '#A5B4FC', '#C4B5FD', '#F0ABFC', '#F9A8D4', '#D6D3D1',
  // тёмные
  '#991B1B', '#9A3412', '#854D0E', '#3F6212', '#166534', '#115E59',
  '#155E75', '#1E40AF', '#3730A3', '#6B21A8', '#9D174D', '#1F2937',
];

export const Categories: React.FC = () => {
  const navigate = useNavigate();
  const { categories, isLoading, fetchCategories, createCategory, updateCategory, deleteCategory } = useCategoriesStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');

  const [formData, setFormData] = useState({
    name: '',
    type: 'expense' as 'income' | 'expense',
    icon: '📌',
    color: '#3B82F6',
    excludeFromStats: false,
  });

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleOpenCreate = (type: 'income' | 'expense') => {
    setEditingCategory(null);
    setFormData({
      name: '',
      type,
      icon: '📌',
      color: '#3B82F6',
      excludeFromStats: false,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (category: any) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      type: category.type,
      icon: category.icon || '📌',
      color: category.color || '#3B82F6',
      excludeFromStats: !!category.excludeFromStats,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        // базовую категорию можно менять только в части «не учитывать в статистике»
        await updateCategory(
          editingCategory.id,
          editingCategory.isDefault ? { excludeFromStats: formData.excludeFromStats } : formData
        );
      } else {
        await createCategory(formData);
      }
      setIsModalOpen(false);
      fetchCategories();
    } catch (error) {
      console.error('Failed to save category:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Вы уверены, что хотите удалить эту категорию?')) return;
    try {
      await deleteCategory(id);
      setIsModalOpen(false);
      fetchCategories();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Не удалось удалить категорию');
    }
  };

  const filteredCategories = categories.filter((c) => {
    if (filter === 'all') return true;
    return c.type === filter;
  });

  const expenseCategories = filteredCategories.filter((c) => c.type === 'expense');
  const incomeCategories = filteredCategories.filter((c) => c.type === 'income');

  // Одна строка на категорию: [иконка] Название …  Тап открывает правку (у базовых — только галочка «не учитывать в статистике»)
  const renderList = (list: any[]) => (
    <div className="bg-surface rounded-xl border border-line divide-y divide-line overflow-hidden">
      {list.map((category) => (
        <button
          key={category.id}
          onClick={() => handleOpenEdit(category)}
          className="w-full text-left flex items-center gap-3 px-4 py-2.5 hover:bg-muted transition-colors"
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0"
            style={{ backgroundColor: category.color || '#E5E7EB' }}
          >
            {category.icon || '📌'}
          </div>
          <span className="flex-1 min-w-0 truncate text-primary">{category.name}</span>
          {category.excludeFromStats && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-secondary shrink-0">
              не в статистике
            </span>
          )}
          <ChevronRight size={18} className="text-secondary shrink-0" />
        </button>
      ))}
    </div>
  );

  const renderSection = (type: 'expense' | 'income', title: string, list: any[]) => {
    const mine = list.filter((c) => !c.isDefault);
    const base = list.filter((c) => c.isDefault);
    return (
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={() => handleOpenCreate(type)}
            className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700"
            title="Добавить категорию"
          >
            <Plus size={18} />
          </button>
        </div>
        {mine.length > 0 && (
          <>
            <p className="text-xs uppercase tracking-wide text-secondary mb-2">Мои</p>
            {renderList(mine)}
          </>
        )}
        {base.length > 0 && (
          <>
            <p className="text-xs uppercase tracking-wide text-secondary mt-4 mb-2">Базовые</p>
            {renderList(base)}
          </>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-app pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">
      {/* Header */}
      <div className="bg-surface border-b sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={() => navigate('/')}
              className="text-secondary hover:text-primary"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-2xl font-bold text-primary">Категории</h1>
          </div>

          {/* Filter */}
          <div className="flex gap-2">
            <Button
              variant={filter === 'all' ? 'primary' : 'secondary'}
              onClick={() => setFilter('all')}
              className="flex-1"
            >
              Все
            </Button>
            <Button
              variant={filter === 'expense' ? 'primary' : 'secondary'}
              onClick={() => setFilter('expense')}
              className="flex-1"
            >
              Расходы
            </Button>
            <Button
              variant={filter === 'income' ? 'primary' : 'secondary'}
              onClick={() => setFilter('income')}
              className="flex-1"
            >
              Доходы
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {isLoading ? (
          <div className="text-center py-8 text-secondary">Загрузка...</div>
        ) : (
          <>
            {(filter === 'all' || filter === 'expense') &&
              renderSection('expense', 'Расходы', expenseCategories)}
            {(filter === 'all' || filter === 'income') &&
              renderSection('income', 'Доходы', incomeCategories)}
          </>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCategory ? (editingCategory.isDefault ? editingCategory.name : 'Редактировать категорию') : 'Новая категория'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingCategory?.isDefault && (
            <>
              <Input
                label="Название"
                placeholder="Например: Продукты"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />

              <div>
                <label className="block text-sm font-medium text-secondary mb-2">
                  Иконка
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0"
                    style={{ backgroundColor: formData.color || '#E5E7EB' }}
                  >
                    {formData.icon || '📌'}
                  </div>
                  <input
                    type="text"
                    value={formData.icon}
                    onChange={(e) => setFormData({ ...formData, icon: e.target.value.slice(0, 4) })}
                    placeholder="или вставьте свой эмодзи"
                    className="flex-1 px-3 py-2 text-sm border border-line rounded-lg bg-surface text-primary outline-none"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto space-y-3 pr-1">
                  {ICON_GROUPS.map((group) => (
                    <div key={group.title}>
                      <p className="text-xs text-secondary mb-1">{group.title}</p>
                      <div className="grid grid-cols-6 gap-1.5">
                        {group.icons.map((icon) => (
                          <button
                            key={icon}
                            type="button"
                            className={`p-1.5 text-2xl rounded-lg border-2 transition-all ${
                              formData.icon === icon
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-line hover:border-line'
                            }`}
                            onClick={() => setFormData({ ...formData, icon })}
                          >
                            {icon}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary mb-2">
                  Цвет
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {CATEGORY_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`h-9 rounded-lg border-2 transition-all ${
                        formData.color === color
                          ? 'border-primary scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData({ ...formData, color })}
                    />
                  ))}
                </div>
                <label className="flex items-center gap-3 mt-3 text-sm text-secondary">
                  Свой цвет
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(formData.color || '') ? formData.color : '#3B82F6'}
                    onChange={(e) => setFormData({ ...formData, color: e.target.value.toUpperCase() })}
                    className="w-12 h-9 p-0 border border-line rounded-lg bg-transparent cursor-pointer"
                  />
                </label>
              </div>
            </>
          )}

          <label className="flex items-start gap-3 p-3 rounded-lg bg-muted cursor-pointer">
            <input
              type="checkbox"
              className="mt-1"
              checked={formData.excludeFromStats}
              onChange={(e) => setFormData({ ...formData, excludeFromStats: e.target.checked })}
            />
            <span>
              <span className="block text-sm font-medium text-primary">Не учитывать в статистике</span>
              <span className="block text-xs text-secondary mt-0.5">
                Для долгов и возвратов: деньги двигаются по счетам как обычно, а в аналитику не попадают
              </span>
            </span>
          </label>

          <Button type="submit" fullWidth>
            {editingCategory ? 'Сохранить' : 'Создать'}
          </Button>

          {editingCategory && !editingCategory.isDefault && (
            <button
              type="button"
              onClick={() => handleDelete(editingCategory.id)}
              className="w-full text-center text-sm text-expense hover:underline py-1"
            >
              Удалить категорию
            </button>
          )}
        </form>
      </Modal>
    </div>
  );
};
