import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';

interface OwnerPasswordModalProps {
  isOpen: boolean;
  actionTitle: string;
  actionDescription: string;
  onClose: () => void;
  onAuthorized: () => Promise<void>;
}

export const OwnerPasswordModal: React.FC<OwnerPasswordModalProps> = ({
  isOpen,
  actionTitle,
  actionDescription,
  onClose,
  onAuthorized,
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setErrorMsg(null);
    setStatusLoading(true);

    fetch('/api/owner-auth/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (!active) return;
        setConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('Gagal memeriksa status password pemilik di server.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = password.trim();
    if (!trimmed) {
      setErrorMsg('Password pemilik wajib diisi.');
      return;
    }

    if (!configured) {
      if (trimmed.length < 6) {
        setErrorMsg('Password pemilik baru minimal 6 karakter.');
        return;
      }
      if (trimmed !== confirmPassword.trim()) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = configured
        ? '/api/owner-auth/verify'
        : '/api/owner-auth/claim';
      let res: Response;
      let data: { ok?: boolean; error?: string };
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: trimmed }),
        });
        data = (await res.json()) as { ok?: boolean; error?: string };
      } catch {
        setErrorMsg('Terjadi kesalahan jaringan saat memverifikasi password.');
        return;
      }

      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || 'Verifikasi password pemilik gagal.');
        return;
      }

      try {
        await onAuthorized();
        onClose();
      } catch (actionError) {
        setErrorMsg(
          actionError instanceof Error
            ? actionError.message
            : 'Gagal menjalankan aksi di database.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-password-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-5 bg-slate-900 text-white">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-700/90 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3
                id="owner-password-modal-title"
                className="font-display text-xl font-bold tracking-tight text-white"
              >
                {actionTitle}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                {actionDescription}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup dialog password"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {statusLoading ? (
            <div className="py-6 text-center text-sm text-slate-500">
              Memeriksa konfigurasi keamanan pemilik...
            </div>
          ) : (
            <>
              {!configured && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  <KeyRound className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold">
                      Pengaturan Awal Password Pemilik:
                    </strong>{' '}
                    Buat password pemilik untuk melindungi tombol penghentian tebakan dan penambahan Poin Extra Member +1 di klasemen.
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="ownerPasswordInput"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  {configured
                    ? 'Password Pemilik'
                    : 'Buat Password Pemilik Baru (Min. 6 Karakter)'}
                </label>
                <div className="relative">
                  <input
                    id="ownerPasswordInput"
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    autoComplete={configured ? 'current-password' : 'new-password'}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password pemilik..."
                    className="w-full pl-3.5 pr-11 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Sembunyikan password' : 'Intip password'}
                    className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-slate-400 hover:text-slate-700 focus:outline-none focus:text-red-700 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {!configured && (
                <div>
                  <label
                    htmlFor="ownerPasswordConfirmInput"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Konfirmasi Password Pemilik
                  </label>
                  <div className="relative">
                    <input
                      id="ownerPasswordConfirmInput"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password pemilik..."
                      className="w-full pl-3.5 pr-11 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Sembunyikan konfirmasi password'
                          : 'Lihat konfirmasi password'
                      }
                      aria-pressed={showConfirmPassword}
                      title={
                        showConfirmPassword ? 'Sembunyikan password' : 'Intip password'
                      }
                      className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-slate-400 hover:text-slate-700 focus:outline-none focus:text-red-700 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 rounded-lg"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submitting
                    ? 'Memverifikasi...'
                    : configured
                      ? 'Verifikasi & Jalankan'
                      : 'Simpan Password & Jalankan'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
