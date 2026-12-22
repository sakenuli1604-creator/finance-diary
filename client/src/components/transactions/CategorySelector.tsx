import React, { useEffect, useState } from 'react';
import { useCategoriesStore } from '../../store/categoriesStore';
import { categoriesAPI } from '../../api/categories';

interface CategorySelectorProps {
  type: 'income' | 'expense';
  selectedCategoryId?: string;
  onSelect: (categoryId: string) => void;
}

export const CategorySelector: React.FC<CategorySelectorProps> = ({
  type,
  selectedCategoryId,
  onSelect,
}) => {
  const { categories, fetchCategories } = useCategoriesStore();
  const [usageCounts, setUsageCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchCategories(type);
    categoriesAPI
      .getUsage(type)
      .then(setUsageCounts)
      .catch(() => setUsageCounts({}));
  }, [type, fetchCategories]);

  // Часто используемые категории — первыми, дальше остальные в исходном порядке
  const filteredCategories = categories
    .filter((c) => c.type === type)
    .slice()
    .sort((a, b) => (usageCounts[b.id] || 0) - (usageCounts[a.id] || 0));

  return (
    <div>
      <label className="block text-sm font-medium text-secondary mb-2">
        Категория
      </label>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
        {filteredCategories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelect(category.id)}
            className={`px-1.5 py-2 rounded-lg border-2 transition-all min-w-0 ${
              selectedCategoryId === category.id
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-line hover:border-blue-500/40'
            }`}
          >
            <div className="text-xl leading-none mb-1">{category.icon || '📌'}</div>
            <div className="text-xs font-medium text-secondary leading-tight truncate">{category.name}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
