import React, { useEffect, useState } from 'react';
import { feedAPI } from '../../api/feed';
import { FeedEvent } from '../../types';
import { Card } from '../ui/Card';

// Цвет точки-индикатора слева от события
const SEVERITY_DOT: Record<string, string> = {
  success: 'bg-income',
  info: 'bg-blue-500',
  warning: 'bg-orange-500',
  error: 'bg-expense',
};

interface FeedWidgetProps {
  limit?: number;
}

export const FeedWidget: React.FC<FeedWidgetProps> = ({ limit = 3 }) => {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    feedAPI
      .getFeed(limit)
      .then(setEvents)
      .catch(() => setEvents([]))
      .finally(() => setIsLoading(false));
  }, [limit]);

  if (isLoading) return null;
  if (events.length === 0) return null;

  // Компактно: одна карточка с тонкими разделителями вместо отдельной карточки на каждое событие
  return (
    <Card className="divide-y divide-line overflow-hidden">
      {events.map((event) => (
        <div key={event.id} className="flex items-center gap-2.5 px-3 py-2">
          <span className="text-lg shrink-0 leading-none">{event.icon}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-primary truncate">{event.title}</p>
            <p className="text-xs text-secondary truncate">{event.description}</p>
          </div>
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${SEVERITY_DOT[event.severity] || 'bg-secondary'}`}
            aria-hidden="true"
          />
        </div>
      ))}
    </Card>
  );
};
