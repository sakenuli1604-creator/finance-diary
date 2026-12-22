import React from 'react';

interface Props {
  children: React.ReactNode;
  // При смене этого значения (например, адреса страницы) ошибка сбрасывается
  resetKey?: string;
}

interface State {
  error: Error | null;
}

// Если какая-то страница упала при отрисовке, вместо пустого серого экрана показываем сообщение
// с кнопкой «Обновить» — и пишем ошибку в консоль, чтобы её можно было найти
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('UI crashed:', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-screen bg-app flex items-center justify-center px-6">
        <div className="max-w-sm w-full bg-surface border border-line rounded-2xl p-6 text-center space-y-3">
          <div className="text-4xl">😵</div>
          <h1 className="text-lg font-semibold text-primary">Что-то пошло не так</h1>
          <p className="text-sm text-secondary">
            Страница не смогла отобразиться. Обновление обычно помогает, данные не потеряны.
          </p>
          <p className="text-xs text-secondary break-words bg-muted rounded-lg px-3 py-2">
            {this.state.error.message}
          </p>
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
            >
              Обновить
            </button>
            <button
              onClick={() => {
                window.location.href = '/';
              }}
              className="flex-1 px-4 py-2 rounded-lg bg-muted-strong text-primary font-medium hover:opacity-80"
            >
              На главную
            </button>
          </div>
        </div>
      </div>
    );
  }
}
