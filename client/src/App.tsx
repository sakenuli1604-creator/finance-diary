import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { ResetPassword } from './pages/ResetPassword';
import { Dashboard } from './pages/Dashboard';
import { Accounts } from './pages/Accounts';
import { AccountDetail } from './pages/AccountDetail';
import { Transactions } from './pages/Transactions';
import { AddTransaction } from './pages/AddTransaction';
import { EditTransaction } from './pages/EditTransaction';
import { TransactionDetail } from './pages/TransactionDetail';
import { Goals } from './pages/Goals';
import { GoalDetail } from './pages/GoalDetail';
import { Analytics } from './pages/Analytics';
import { Report } from './pages/Report';
import { Categories } from './pages/Categories';
import { Settings } from './pages/Settings';
import { Trash } from './pages/Trash';
import { Budgets } from './pages/Budgets';
import { Feed } from './pages/Feed';
import { Converter } from './pages/Converter';
const ImportTransactions = React.lazy(() =>
  import('./pages/ImportTransactions').then((m) => ({ default: m.ImportTransactions }))
);
const ImportReceipts = React.lazy(() =>
  import('./pages/ImportReceipts').then((m) => ({ default: m.ImportReceipts }))
);
import { ProtectedRoute } from './components/ProtectedRoute';
import { BottomNav } from './components/layout/BottomNav';
import { InstallPWA } from './components/InstallPWA';
import { TimezoneSync } from './components/TimezoneSync';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DialogHost } from './components/ui/DialogHost';
import { OutboxBanner } from './components/OutboxBanner';

function AppContent() {
  const location = useLocation();

  // Скрываем навигацию на страницах входа/регистрации
  const hideNav = ['/login', '/register', '/forgot-password', '/reset-password'].includes(location.pathname);

  return (
    <>
      <TimezoneSync />
      <DialogHost />
      <OutboxBanner />
      <ErrorBoundary resetKey={location.pathname}>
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
