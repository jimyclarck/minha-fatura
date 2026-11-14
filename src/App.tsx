import { useCallback, useEffect, useState } from 'react';
import AccountPrivacyModal from './components/AccountPrivacyModal';
import AuthScreen from './components/AuthScreen';
import DashboardView from './components/DashboardView';
import DivisionView from './components/DivisionView';
import HistoryView from './components/HistoryView';
import ImportInvoiceModal from './components/ImportInvoiceModal';
import Layout, { type TabId } from './components/Layout';
import OfflineIndicator from './components/OfflineIndicator';
import PeopleView from './components/PeopleView';
import PublicLegalPage from './components/PublicLegalPage';
import ReconciliationView from './components/ReconciliationView';
import TransactionsView from './components/TransactionsView';
import { useAppData } from './hooks/useAppData';
import { useAuth } from './hooks/useAuth';
import type { ExtractedInvoiceDraft } from './types/invoice';

export default function App() {
  const { user, loading, profileReady, authError, loginGoogle, logout, deleteAccount } = useAuth();
  const [routePath, setRoutePath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [accountPrivacyOpen, setAccountPrivacyOpen] = useState(false);
  const [txInitialFilter, setTxInitialFilter] = useState<string>('todos');

  const navigatePath = useCallback((path: '/' | '/privacidade' | '/excluir-conta') => {
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoutePath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoutePath(window.location.pathname);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const {
    people,
    invoices,
    itemsByInvoice,
    loadingData,
    errorData,
    addPerson,
    removePerson,
    createInvoice,
    updateInvoiceMetadata,
    deleteInvoice,
    assignItemResponsible,
    upsertInvoiceItem,
    deleteInvoiceItem,
    deleteAllUserData,
  } = useAppData(user?.uid, profileReady, selectedInvoiceId);

  useEffect(() => {
    if (invoices.length > 0 && !invoices.some((i) => i.id === selectedInvoiceId)) {
      setSelectedInvoiceId(invoices[0].id);
    } else if (invoices.length === 0) {
      setSelectedInvoiceId(null);
    }
  }, [invoices, selectedInvoiceId]);

  const handleDeleteAccount = useCallback(async () => {
    await deleteAccount(deleteAllUserData);
    setSelectedInvoiceId(null);
    setAccountPrivacyOpen(false);
  }, [deleteAccount, deleteAllUserData]);

  const normalizedRoute = routePath.replace(/\/+$/, '') || '/';
  if (normalizedRoute === '/privacidade' || normalizedRoute === '/privacy') {
    return (
      <>
        <PublicLegalPage
          mode="privacy"
          user={user}
          onNavigate={navigatePath}
          onLoginGoogle={loginGoogle}
          onDeleteAccount={handleDeleteAccount}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (normalizedRoute === '/excluir-conta' || normalizedRoute === '/delete-account') {
    return (
      <>
        <PublicLegalPage
          mode="delete-account"
          user={user}
          onNavigate={navigatePath}
          onLoginGoogle={loginGoogle}
          onDeleteAccount={handleDeleteAccount}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500 dark:text-slate-400">
        Carregando Minha Fatura Fácil...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen
          onLoginGoogle={loginGoogle}
          authError={authError}
          onNavigateLegal={navigatePath}
        />
        <OfflineIndicator />
      </>
    );
  }

  const selectedInvoice = invoices.find((i) => i.id === selectedInvoiceId) || null;
  const selectedItems = selectedInvoice ? itemsByInvoice[selectedInvoice.id] || [] : [];

  async function handleSaveImportedInvoice(draft: ExtractedInvoiceDraft) {
    const newId = await createInvoice(draft);
    setSelectedInvoiceId(newId);
    setTxInitialFilter('todos');
    setActiveTab('lancamentos');
  }

  return (
    <Layout
      user={user}
      activeTab={activeTab}
      setActiveTab={(tab) => {
        if (tab === 'lancamentos') setTxInitialFilter('todos');
        setActiveTab(tab);
      }}
      invoices={invoices}
      selectedInvoice={selectedInvoice}
      onSelectInvoiceId={setSelectedInvoiceId}
      onOpenImport={() => setImportOpen(true)}
      onOpenAccountPrivacy={() => setAccountPrivacyOpen(true)}
      onLogout={logout}
    >
      {errorData && (
        <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 p-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {errorData}
        </div>
      )}

      {loadingData ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Sincronizando seus dados...
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <DashboardView
              invoice={selectedInvoice}
              items={selectedItems}
              people={people}
              onOpenImport={() => setImportOpen(true)}
              onNavigate={setActiveTab}
              onOpenUnassignedFilter={() => {
                setTxInitialFilter('pendentes');
                setActiveTab('lancamentos');
              }}
            />
          )}

          {activeTab === 'lancamentos' && (
            <TransactionsView
              key={`${selectedInvoice?.id || 'none'}-${txInitialFilter}`}
              invoice={selectedInvoice}
              items={selectedItems}
              people={people}
              initialResponsibleFilter={txInitialFilter}
              onAssignResponsible={assignItemResponsible}
              onUpsertItem={upsertInvoiceItem}
              onDeleteItem={deleteInvoiceItem}
            />
          )}

          {activeTab === 'divisao' && (
            <DivisionView invoice={selectedInvoice} items={selectedItems} people={people} />
          )}

          {activeTab === 'conferencia' && (
            <ReconciliationView
              invoice={selectedInvoice}
              items={selectedItems}
              onUpdateInvoiceTotal={async (invoiceId, total) => {
                await updateInvoiceMetadata(invoiceId, {
                  valorTotalInformado: total ?? 0,
                  hasValorTotalInformado: total !== null,
                });
              }}
              onAddAdjustmentItem={async (invoiceId, item) => {
                await upsertInvoiceItem(invoiceId, item, true);
              }}
            />
          )}

          {activeTab === 'pessoas' && (
            <PeopleView
              people={people}
              onAddPerson={addPerson}
              onRemovePerson={removePerson}
            />
          )}

          {activeTab === 'historico' && (
            <HistoryView
              invoices={invoices}
              itemsByInvoice={itemsByInvoice}
              selectedInvoiceId={selectedInvoiceId}
              onSelectInvoice={(id) => {
                setSelectedInvoiceId(id);
                setActiveTab('dashboard');
              }}
              onDeleteInvoice={deleteInvoice}
            />
          )}
        </>
      )}

      <ImportInvoiceModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSaveInvoice={handleSaveImportedInvoice}
      />

      <AccountPrivacyModal
        isOpen={accountPrivacyOpen}
        user={user}
        onClose={() => setAccountPrivacyOpen(false)}
        onNavigateLegal={navigatePath}
        onDeleteAccount={handleDeleteAccount}
      />

      <OfflineIndicator />
    </Layout>
  );
}
