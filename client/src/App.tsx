import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Accounts } from './pages/Accounts';
import { Transactions } from './pages/Transactions';
import { AddTransaction } from './pages/AddTransaction';
import { ProtectedRoute } from './components/ProtectedRoute';
import { BottomNav } from './components/layout/BottomNav';
import { InstallPWA } from './components/InstallPWA';
import { TimezoneSync } from './components/TimezoneSync';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DialogHost } from './components/ui/DialogHost';
import { OutboxBanner } from './components/OutboxBanner';

// Страницы, которые открываются не сразу, грузятся отдельными файлами: приложение стартует быстрее.
// Главная, операции, счета и добавление операции остаются в основном файле
const pageLoaders = {
  Register: () => import('./pages/Register'),
  ForgotPassword: () => import('./pages/ForgotPassword'),
  ResetPassword: () => import('./pages/ResetPassword'),
  AccountDetail: () => import('./pages/AccountDetail'),
  EditTransaction: () => import('./pages/EditTransaction'),
  TransactionDetail: () => import('./pages/TransactionDetail'),
  Goals: () => import('./pages/Goals'),
  GoalDetail: () => import('./pages/GoalDetail'),
  Analytics: () => import('./pages/Analytics'),
  Report: () => import('./pages/Report'),
  Categories: () => import('./pages/Categories'),
  Settings: () => import('./pages/Settings'),
  Trash: () => import('./pages/Trash'),
  Budgets: () => import('./pages/Budgets'),
  Feed: () => import('./pages/Feed'),
  Converter: () => import('./pages/Converter'),
  ImportTransactions: () => import('./pages/ImportTransactions'),
  ImportReceipts: () => import('./pages/ImportReceipts'),
};
const Register = React.lazy(() => pageLoaders.Register().then((m) => ({ default: m.Register })));
const ForgotPassword = React.lazy(() => pageLoaders.ForgotPassword().then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = React.lazy(() => pageLoaders.ResetPassword().then((m) => ({ default: m.ResetPassword })));
const AccountDetail = React.lazy(() => pageLoaders.AccountDetail().then((m) => ({ default: m.AccountDetail })));
const EditTransaction = React.lazy(() => pageLoaders.EditTransaction().then((m) => ({ default: m.EditTransaction })));
const TransactionDetail = React.lazy(() => pageLoaders.TransactionDetail().then((m) => ({ default: m.TransactionDetail })));
const Goals = React.lazy(() => pageLoaders.Goals().then((m) => ({ default: m.Goals })));
const GoalDetail = React.lazy(() => pageLoaders.GoalDetail().then((m) => ({ default: m.GoalDetail })));
const Analytics = React.lazy(() => pageLoaders.Analytics().then((m) => ({ default: m.Analytics })));
const Report = React.lazy(() => pageLoaders.Report().then((m) => ({ default: m.Report })));
const Categories = React.lazy(() => pageLoaders.Categories().then((m) => ({ default: m.Categories })));
const Settings = React.lazy(() => pageLoaders.Settings().then((m) => ({ default: m.Settings })));
const Trash = React.lazy(() => pageLoaders.Trash().then((m) => ({ default: m.Trash })));
const Budgets = React.lazy(() => pageLoaders.Budgets().then((m) => ({ default: m.Budgets })));
const Feed = React.lazy(() => pageLoaders.Feed().then((m) => ({ default: m.Feed })));
const Converter = React.lazy(() => pageLoaders.Converter().then((m) => ({ default: m.Converter })));
const ImportTransactions = React.lazy(() => pageLoaders.ImportTransactions().then((m) => ({ default: m.ImportTransactions })));
const ImportReceipts = React.lazy(() => pageLoaders.ImportReceipts().then((m) => ({ default: m.ImportReceipts })));

function AppContent() {
  const location = useLocation();

  // Через несколько секунд после старта догружаем остальные страницы в фоне: тогда они открываются
  // мгновенно и доступны без сети (service worker их запомнит). Распознавание чеков и импорт — тяжёлые, их не трогаем
  useEffect(() => {
    const timer = setTimeout(() => {
      Object.entries(pageLoaders)
        .filter(([name]) => !name.startsWith('Import'))
        .forEach(([, load]) => load().catch(() => undefined));
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  // Скрываем навигацию на страницах входа/регистрации
  const hideNav = ['/login', '/register', '/forgot-password', '/reset-password'].includes(location.pathname);

  return (
    <>
      <TimezoneSync />
      <DialogHost />
      <OutboxBanner />
      <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<div className="min-h-screen bg-app flex items-center justify-center text-secondary">Загрузка...</div>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/accounts"
          element={
            <ProtectedRoute>
              <Accounts />
            </ProtectedRoute>
          }
        />

        <Route
          path="/accounts/:id"
          element={
            <ProtectedRoute>
              <AccountDetail />
            </ProtectedRoute>
          }
        />

        <Route
          path="/transactions"
          element={
            <ProtectedRoute>
              <Transactions />
            </ProtectedRoute>
          }
        />

        <Route
          path="/transactions/add"
          element={
            <ProtectedRoute>
              <AddTransaction />
            </ProtectedRoute>
          }
        />

        <Route
          path="/transactions/:id/edit"
          element={
            <ProtectedRoute>
              <EditTransaction />
            </ProtectedRoute>
          }
        />

        <Route
          path="/transactions/:id"
          element={
            <ProtectedRoute>
              <TransactionDetail />
            </ProtectedRoute>
          }
        />

        <Route
          path="/goals"
          element={
            <ProtectedRoute>
              <Goals />
            </ProtectedRoute>
          }
        />

        <Route
          path="/goals/:id"
          element={
            <ProtectedRoute>
              <GoalDetail />
            </ProtectedRoute>
          }
        />

        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <Analytics />
            </ProtectedRoute>
          }
        />

        <Route
          path="/report"
          element={
            <ProtectedRoute>
              <Report />
            </ProtectedRoute>
          }
        />

        <Route
          path="/categories"
          element={
            <ProtectedRoute>
              <Categories />
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/trash"
          element={
            <ProtectedRoute>
              <Trash />
            </ProtectedRoute>
          }
        />

        <Route
          path="/budgets"
          element={
            <ProtectedRoute>
              <Budgets />
            </ProtectedRoute>
          }
        />

        <Route
          path="/feed"
          element={
            <ProtectedRoute>
              <Feed />
            </ProtectedRoute>
          }
        />

        <Route
          path="/converter"
          element={
            <ProtectedRoute>
              <Converter />
            </ProtectedRoute>
          }
        />

        <Route
          path="/transactions/import"
          element={
            <ProtectedRoute>
              <Suspense
                fallback={
                  <div className="min-h-screen bg-app flex items-center justify-center text-secondary">
                    Загрузка...
                  </div>
                }
              >
                <ImportTransactions />
              </Suspense>
            </ProtectedRoute>
          }
        />

        <Route
          path="/transactions/import-receipts"
          element={
            <ProtectedRoute>
              <Suspense
                fallback={
                  <div className="min-h-screen bg-app flex items-center justify-center text-secondary">
                    Загрузка...
                  </div>
                }
              >
                <ImportReceipts />
              </Suspense>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      </ErrorBoundary>

      {!hideNav && <BottomNav />}
      {!hideNav && <InstallPWA />}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
