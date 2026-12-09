import React, { useEffect, useState } from 'react';
import { Check, Lock, Minus, Plus, Unlock, UserPlus, X } from 'lucide-react';
import {
  PredictionEntry,
  SCHEMA_LIMITS,
  WinnerChoice,
} from '../types/quiz';
import { GoalscorerSelect } from './GoalscorerSelect';

interface PredictionFormProps {
  opponentName: string;
  isOwnerAdmin: boolean;
  predictionsClosed: boolean;
  matchFinished: boolean;
  isTogglingClosed: boolean;
  editingEntry: PredictionEntry | null;
  isSubmitting: boolean;
  onRequestToggleClosed: () => void;
  onSubmit: (data: {
    accountName: string;
    whatsappNumber: string;
    predictedWinner: WinnerChoice;
    predictedArsenalScore: number;
    predictedOpponentScore: number;
    predictedGoalscorer: string;
  }) => Promise<void>;
  onCancelEdit: () => void;
}

const SCORE_PRESETS: Array<[number, number]> = [
  [2, 0],
  [2, 1],
  [3, 1],
  [1, 0],
  [1, 1],
  [0, 0],
];

export const PredictionForm: React.FC<PredictionFormProps> = ({
  opponentName,
  isOwnerAdmin,
  predictionsClosed,
  matchFinished,
  isTogglingClosed,
  editingEntry,
  isSubmitting,
  onRequestToggleClosed,
  onSubmit,
  onCancelEdit,
}) => {
  const [accountName, setAccountName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [predictedWinner, setPredictedWinner] =
    useState<WinnerChoice>('Arsenal');
  const [arsenalScore, setArsenalScore] = useState(2);
  const [opponentScore, setOpponentScore] = useState(0);
  const [goalscorer, setGoalscorer] = useState('Bukayo Saka');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isLocked = (predictionsClosed || matchFinished) && !editingEntry;

  useEffect(() => {
    if (editingEntry) {
      setAccountName(editingEntry.accountName);
      setWhatsappNumber(editingEntry.whatsappNumber);
      setPredictedWinner(editingEntry.predictedWinner);
      setArsenalScore(editingEntry.predictedArsenalScore);
      setOpponentScore(editingEntry.predictedOpponentScore);
      setGoalscorer(editingEntry.predictedGoalscorer);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [editingEntry]);

  const resetForm = () => {
    setAccountName('');
    setWhatsappNumber('');
    setPredictedWinner('Arsenal');
    setArsenalScore(2);
    setOpponentScore(0);
    setGoalscorer('Bukayo Saka');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (isLocked) {
      setErrorMsg(
        'Input tebak skor telah berakhir dan ditutup oleh pemilik.'
      );
      return;
    }

    const trimmedName = accountName.trim();
    const trimmedWa = whatsappNumber.trim();
    const trimmedScorer = goalscorer.trim();

    if (!trimmedName || trimmedName.length > SCHEMA_LIMITS.accountNameMax) {
      setErrorMsg(
        `Nama user akun wajib diisi (maksimal ${SCHEMA_LIMITS.accountNameMax} karakter).`
      );
      return;
    }

    if (
      trimmedWa.length < SCHEMA_LIMITS.whatsappMin ||
      trimmedWa.length > SCHEMA_LIMITS.whatsappMax ||
      !SCHEMA_LIMITS.whatsappPattern.test(trimmedWa)
    ) {
      setErrorMsg(
        'Nomor WhatsApp harus valid (6–25 karakter angka, +, -, atau spasi).'
      );
      return;
    }

    if (!trimmedScorer || trimmedScorer.length > SCHEMA_LIMITS.goalscorerMax) {
      setErrorMsg(
        `Nama pencetak gol Arsenal wajib diisi (maksimal ${SCHEMA_LIMITS.goalscorerMax} karakter).`
      );
      return;
    }

    try {
      await onSubmit({
        accountName: trimmedName,
        whatsappNumber: trimmedWa,
        predictedWinner,
        predictedArsenalScore: arsenalScore,
        predictedOpponentScore: opponentScore,
        predictedGoalscorer: trimmedScorer,
      });

      if (!editingEntry) {
        resetForm();
        setSuccessMsg(`Tebakan atas nama ${trimmedName} berhasil disimpan.`);
      } else {
        setSuccessMsg(`Perubahan tebakan ${trimmedName} berhasil disimpan.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg && !msg.startsWith('{')) {
        setErrorMsg(msg);
      } else {
        setErrorMsg('Gagal menyimpan tebakan. Periksa koneksi dan coba lagi.');
      }
    }
  };

  const adjustScore = (side: 'arsenal' | 'opponent', delta: number) => {
    if (isLocked) return;
    if (side === 'arsenal') {
      setArsenalScore((prev) =>
        Math.min(SCHEMA_LIMITS.maxScore, Math.max(SCHEMA_LIMITS.minScore, prev + delta))
      );
    } else {
      setOpponentScore((prev) =>
        Math.min(SCHEMA_LIMITS.maxScore, Math.max(SCHEMA_LIMITS.minScore, prev + delta))
      );
    }
  };

  return (
    <section
      id="input-tebakan"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {editingEntry ? 'Ubah Data Tebakan Peserta' : 'Input Data Kuis Tebak Skor'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Masukkan identitas akun, WhatsApp, pemenang, skor akhir, dan pencetak gol Arsenal. Satu perangkat atau akun diizinkan mengirim lebih dari 1 jawaban.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isOwnerAdmin && !matchFinished && (
            <button
              type="button"
              disabled={isTogglingClosed}
              onClick={onRequestToggleClosed}
              title="Membutuhkan password pemilik"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                predictionsClosed
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {predictionsClosed ? (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  {isTogglingClosed
                    ? 'Memproses...'
                    : 'Buka Kembali Input Tebakan'}
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  {isTogglingClosed ? 'Memproses...' : 'Hentikan Input Tebakan'}
                </>
              )}
            </button>
          )}

          {editingEntry && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                onCancelEdit();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Batal Ubah
            </button>
          )}
        </div>
      </div>

      {isLocked && (
        <div
          role="status"
          className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-950"
        >
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold">
                Input Tebak Skor Telah Berakhir
              </div>
              <p className="text-xs text-red-800 mt-0.5 leading-relaxed">
                {matchFinished
                  ? 'Pertandingan telah selesai dan hasil resmi sudah dikunci.'
                  : 'Pemilik telah menghentikan penerimaan tebakan peserta. Tidak ada tebakan baru yang dapat dikirim saat ini.'}
              </p>
            </div>
          </div>

          {isOwnerAdmin && !matchFinished && predictionsClosed && (
            <button
              type="button"
              disabled={isTogglingClosed}
              onClick={onRequestToggleClosed}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Unlock className="w-3.5 h-3.5" />
              {isTogglingClosed
                ? 'Memproses...'
                : 'Buka Kembali Input Tebakan'}
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={isLocked} className="space-y-6 disabled:opacity-60">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="accountName"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Nama User Akun
              </label>
              <input
                id="accountName"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.accountNameMax}
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Contoh: @gooners_jakarta"
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="whatsappNumber"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Nomor WhatsApp
              </label>
              <input
                id="whatsappNumber"
                type="tel"
                required
                maxLength={SCHEMA_LIMITS.whatsappMax}
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-2">
              1. Tebak Pemenang Pertandingan (+1 Poin)
            </span>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { value: 'Arsenal', label: 'Arsenal' },
                  { value: 'Seri', label: 'Seri' },
                  { value: 'Lawan', label: opponentName || 'Lawan' },
                ] as const
              ).map((opt) => {
                const active = predictedWinner === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPredictedWinner(opt.value)}
                    className={`px-3 py-2.5 text-sm font-semibold rounded-md transition-colors truncate ${
                      active
                        ? 'bg-red-700 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-sm font-semibold text-slate-800">
                2. Tebak Skor Hasil Pertandingan (+2 Poin)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {SCORE_PRESETS.map(([a, b]) => (
                  <button
                    key={`${a}-${b}`}
                    type="button"
                    onClick={() => {
                      setArsenalScore(a);
                      setOpponentScore(b);
                    }}
                    className={`px-2 py-1 text-xs font-mono tabular-nums font-medium rounded border transition-colors ${
                      arsenalScore === a && opponentScore === b
                        ? 'border-red-700 bg-red-50 text-red-800'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {a}-{b}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-sm font-semibold text-slate-900">Arsenal</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi skor Arsenal"
                    onClick={() => adjustScore('arsenal', -1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    aria-label="Skor Arsenal"
                    min={SCHEMA_LIMITS.minScore}
                    max={SCHEMA_LIMITS.maxScore}
                    value={arsenalScore}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        setArsenalScore(
                          Math.min(SCHEMA_LIMITS.maxScore, Math.max(0, val))
                        );
                      }
                    }}
                    className="w-14 text-center font-mono tabular-nums text-lg font-bold text-slate-900 bg-white border border-slate-300 rounded-md py-1"
                  />
                  <button
                    type="button"
                    aria-label="Tambah skor Arsenal"
                    onClick={() => adjustScore('arsenal', 1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-sm font-semibold text-slate-900 truncate mr-2">
                  {opponentName || 'Lawan'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi skor Lawan"
                    onClick={() => adjustScore('opponent', -1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    aria-label="Skor Lawan"
                    min={SCHEMA_LIMITS.minScore}
                    max={SCHEMA_LIMITS.maxScore}
                    value={opponentScore}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        setOpponentScore(
                          Math.min(SCHEMA_LIMITS.maxScore, Math.max(0, val))
                        );
                      }
                    }}
                    className="w-14 text-center font-mono tabular-nums text-lg font-bold text-slate-900 bg-white border border-slate-300 rounded-md py-1"
                  />
                  <button
                    type="button"
                    aria-label="Tambah skor Lawan"
                    onClick={() => adjustScore('opponent', 1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="goalscorer"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              3. Pencetak Gol Pertama Tim Arsenal (+2 Poin · Skuad 2026–2027)
            </label>
            <GoalscorerSelect
              id="goalscorer"
              value={goalscorer}
              onChange={setGoalscorer}
              accent="red"
            />
          </div>
        </fieldset>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            <X className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isSubmitting || isLocked}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-red-700 hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            {isLocked
              ? 'Input Tebak Skor Telah Berakhir'
              : isSubmitting
                ? 'Menyimpan...'
                : editingEntry
                  ? 'Simpan Perubahan Tebakan'
                  : 'Simpan Data Tebakan'}
          </button>

          {!editingEntry && !isLocked && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-3 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Reset Form
            </button>
          )}
        </div>
      </form>
    </section>
  );
};
