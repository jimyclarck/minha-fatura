import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
  Store,
  Trash2,
  X,
} from 'lucide-react';

const DEFAULT_PRODUCTION_URL =
  'https://ais-pre-b3zsbmr7iuuhidvic5sa5r-512849137465.us-east5.run.app';

interface AccountPrivacyModalProps {
  isOpen: boolean;
  user: User;
  onClose: () => void;
  onNavigateLegal: (path: '/privacidade' | '/excluir-conta') => void;
  onDeleteAccount: () => Promise<void>;
}

export default function AccountPrivacyModal({
  isOpen,
  user,
  onClose,
  onNavigateLegal,
  onDeleteAccount,
}: AccountPrivacyModalProps) {
  const [activeSection, setActiveSection] = useState<'account' | 'playstore'>('account');
  const [confirmStep, setConfirmStep] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [hostUrl, setHostUrl] = useState(DEFAULT_PRODUCTION_URL);
  const [packageId, setPackageId] = useState('br.com.minhafaturafacil.app');
  const [sha256Input, setSha256Input] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const normalizedHost = useMemo(() => {
    const trimmed = hostUrl.trim().replace(/\/+$/, '');
    return trimmed || DEFAULT_PRODUCTION_URL;
  }, [hostUrl]);

  const cleanPackageId = useMemo(
    () => packageId.trim() || 'br.com.minhafaturafacil.app',
    [packageId]
  );

  const normalizedFingerprints = useMemo(
    () =>
      sha256Input
        .split(/[\s,;]+/)
        .map((fp) => fp.trim().toUpperCase())
        .filter((fp) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fp)),
    [sha256Input]
  );

  const twaManifestJson = useMemo(() => {
    const parsedHost = (() => {
      try {
        return new URL(normalizedHost).host;
      } catch {
        return 'ais-pre-b3zsbmr7iuuhidvic5sa5r-512849137465.us-east5.run.app';
      }
    })();

    return JSON.stringify(
      {
        packageId: cleanPackageId,
        host: parsedHost,
        name: 'Minha Fatura Fácil',
        launcherName: 'Fatura Fácil',
        display: 'standalone',
        themeColor: '#1D4ED8',
        themeColorDark: '#1E40AF',
        navigationColor: '#FFFFFF',
        navigationColorDark: '#0F172A',
        navigationDividerColor: '#E2E8F0',
        navigationDividerColorDark: '#1E293B',
        backgroundColor: '#F8FAFC',
        enableNotifications: false,
        startUrl: '/',
        iconUrl: `${normalizedHost}/pwa-512x512.png`,
        maskableIconUrl: `${normalizedHost}/pwa-maskable-512x512.png`,
        monochromeIconUrl: '',
        splashScreenFadeOutDuration: 300,
        signingKey: {
          path: './android.keystore',
          alias: 'minha-fatura-facil',
        },
        appVersionName: '1.0.0',
        appVersionCode: 1,
        shortcuts: [],
        generatorApp: 'bubblewrap-cli',
        webManifestUrl: `${normalizedHost}/manifest.webmanifest`,
        fallbackType: 'customtabs',
        features: {},
        alphaDependencies: {
          enabled: false,
        },
        enableSiteSettingsShortcut: true,
        isChromeOSOnly: false,
        isMetaQuest: false,
        fullScopeUrl: `${normalizedHost}/`,
        minSdkVersion: 23,
        orientation: 'portrait-primary',
        fingerprints: normalizedFingerprints.map((fp) => ({
          name: 'Play App Signing',
          value: fp,
        })),
        additionalTrustedOrigins: [],
        retainedBundles: [],
        appVersion: '1.0.0',
      },
      null,
      2
    );
  }, [cleanPackageId, normalizedFingerprints, normalizedHost]);

  const assetLinksPreview = useMemo(
    () =>
      JSON.stringify(
        [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: {
              namespace: 'android_app',
              package_name: cleanPackageId,
              sha256_cert_fingerprints: normalizedFingerprints,
            },
          },
        ],
        null,
        2
      ),
    [cleanPackageId, normalizedFingerprints]
  );

  if (!isOpen) return null;

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? '' : prev));
      }, 2000);
    } catch {
      // Ignora se clipboard não estiver disponível
    }
  }

  function handleDownloadTwaManifest() {
    const blob = new Blob([twaManifestJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'twa-manifest.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDelete() {
    if (!confirmChecked) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await onDeleteAccount();
      onClose();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('popup-closed-by-user')) {
        setDeleteError('Confirmação Google cancelada. Seus dados permanecem intactos.');
      } else {
        setDeleteError('Não foi possível excluir a conta agora. Tente novamente.');
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden" />

        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              Conta, Privacidade e Play Store
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Gerencie sua conta e prepare o pacote Android (TWA)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSection('account')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'account'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Privacidade e Conta</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('playstore')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'playstore'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Store className="w-4 h-4 shrink-0" />
              <span>Play Store (TWA)</span>
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {activeSection === 'account' ? (
            <>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Conta conectada
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {user.displayName || 'Minha Conta'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{user.email}</p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Política de Privacidade
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Página pública exigida pela Google Play Store sem necessidade de login.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateLegal('/privacidade');
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Política</span>
                </button>
              </div>

              <div className="rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/30 p-4 space-y-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-rose-900 dark:text-rose-300">
                    Excluir minha conta e todos os dados
                  </h3>
                  <p className="text-xs text-rose-800/90 dark:text-rose-200/80 leading-relaxed">
                    Apaga definitivamente seu perfil, todas as pessoas cadastradas, faturas e
                    lançamentos salvos no Firestore e remove seu acesso do Firebase Auth.
                  </p>
                </div>

                {deleteError && (
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {deleteError}
                  </div>
                )}

                {!confirmStep ? (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmStep(true);
                      setDeleteError('');
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold px-4 py-2 text-xs sm:text-sm cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Quero excluir minha conta</span>
                  </button>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-rose-200 dark:border-rose-900">
                    <label className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmChecked}
                        onChange={(e) => setConfirmChecked(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500"
                      />
                      <span>
                        Confirmo que desejo excluir permanentemente todas as minhas faturas e minha
                        conta. Esta ação não pode ser desfeita.
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!confirmChecked || deleting}
                        onClick={handleDelete}
                        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold px-4 py-2 text-xs sm:text-sm cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>
                          {deleting ? 'Excluindo tudo...' : 'Confirmar exclusão definitiva'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => {
                          setConfirmStep(false);
                          setConfirmChecked(false);
                        }}
                        className="min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/40 p-4 space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <p className="font-bold text-slate-900 dark:text-slate-100">
                  Passo a passo para publicar na Google Play Store (TWA):
                </p>
                <p>
                  1. Clique em <strong>Compartilhar / Republicar</strong> no AI Studio para colocar no
                  ar esta versão com a Política de Privacidade, Exclusão de Conta e Asset Links.
                </p>
                <p>
                  2. Crie sua conta de desenvolvedor no <strong>Google Play Console</strong>.
                </p>
                <p>
                  3. Gere o pacote <strong>.aab</strong> usando o arquivo{' '}
                  <code className="font-mono-num font-semibold">twa-manifest.json</code> abaixo via{' '}
                  <strong>PWABuilder</strong> ou{' '}
                  <code className="font-mono-num font-semibold">npx @bubblewrap/cli build</code>.
                </p>
                <p>
                  4. Copie a impressão digital <strong>SHA-256</strong> da assinatura no Play
                  Console e configure em{' '}
                  <code className="font-mono-num font-semibold">TWA_SHA256_FINGERPRINTS</code> para
                  abrir sem barra de navegador.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Links públicos exigidos pelo Google Play Console
                </p>
                {[
                  {
                    key: 'privacy',
                    label: 'Política de Privacidade',
                    url: `${normalizedHost}/privacidade`,
                  },
                  {
                    key: 'delete',
                    label: 'Exclusão de Conta e Dados',
                    url: `${normalizedHost}/excluir-conta`,
                  },
                  {
                    key: 'assetlinks',
                    label: 'Verificação Android (Digital Asset Links)',
                    url: `${normalizedHost}/.well-known/assetlinks.json`,
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num truncate">
                        {item.url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.key, item.url)}
                      className="min-h-[40px] inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      {copiedKey === item.key ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === item.key ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    URL HTTPS publicada do app
                  </label>
                  <input
                    type="url"
                    value={hostUrl}
                    onChange={(e) => setHostUrl(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    ID do Pacote Android (applicationId)
                  </label>
                  <input
                    type="text"
                    value={packageId}
                    onChange={(e) => setPackageId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-xs font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  SHA-256 do certificado de assinatura (opcional agora, obrigatório no Play Console)
                </label>
                <input
                  type="text"
                  value={sha256Input}
                  onChange={(e) => setSha256Input(e.target.value)}
                  placeholder="Ex: AA:BB:CC:DD:... (32 pares hexadecimais)"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-xs font-mono-num"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadTwaManifest}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 text-xs sm:text-sm cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Baixar twa-manifest.json</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'bubblewrap',
                      `npx @bubblewrap/cli init --manifest=${normalizedHost}/manifest.webmanifest && npx @bubblewrap/cli build`
                    )
                  }
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold px-4 py-2 text-xs sm:text-sm cursor-pointer"
                >
                  {copiedKey === 'bubblewrap' ? (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>
                    {copiedKey === 'bubblewrap'
                      ? 'Comando copiado'
                      : 'Copiar comando Bubblewrap'}
                  </span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-950 text-slate-100 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Prévia de /.well-known/assetlinks.json
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('assetjson', assetLinksPreview)}
                    className="text-[11px] font-semibold text-blue-300 hover:text-blue-200 cursor-pointer"
                  >
                    {copiedKey === 'assetjson' ? 'Copiado' : 'Copiar JSON'}
                  </button>
                </div>
                <pre className="text-[11px] font-mono-num overflow-x-auto leading-relaxed">
                  {assetLinksPreview}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
