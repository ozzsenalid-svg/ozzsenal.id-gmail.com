import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Minus,
  Plus,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import {
  MatchQuiz,
  SCHEMA_LIMITS,
  WinnerChoice,
} from '../types/quiz';
import { formatWinnerLabel } from '../lib/scoring';
import { GoalscorerSelect } from './GoalscorerSelect';

interface OfficialResultPanelProps {
  match: MatchQuiz;
  isOwnerAdmin: boolean;
  isSaving: boolean;
  onUpdateFixture: (data: {
    opponentName: string;
    matchTitle: string;
  }) => Promise<void>;
  onSubmitOfficialResult: (data: {
    officialWinner: WinnerChoice;
    officialArsenalScore: number;
    officialOpponentScore: number;
    officialFirstGoalscorer: string;
  }) => Promise<void>;
  onReopenMatch: () => Promise<void>;
}

export const OfficialResultPanel: React.FC<OfficialResultPanelProps> = ({
  match,
  isOwnerAdmin,
  isSaving,
  onUpdateFixture,
  onSubmitOfficialResult,
  onReopenMatch,
}) => {
  const [editingFixture, setEditingFixture] = useState(false);
  const [opponentName, setOpponentName] = useState(match.opponentName);
  const [matchTitle, setMatchTitle] = useState(match.matchTitle);

  const [officialWinner, setOfficialWinner] = useState<WinnerChoice>(
    match.officialWinner || 'Arsenal'
  );
  const [arsenalScore, setArsenalScore] = useState<number>(
    match.officialArsenalScore
  );
  const [opponentScore, setOpponentScore] = useState<number>(
    match.officialOpponentScore
  );
  const [firstGoalscorer, setFirstGoalscorer] = useState<string>(
    match.officialFirstGoalscorer || 'Bukayo Saka'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setOpponentName(match.opponentName);
    setMatchTitle(match.matchTitle);
    setOfficialWinner(match.officialWinner || 'Arsenal');
    setArsenalScore(match.officialArsenalScore);
    setOpponentScore(match.officialOpponentScore);
    setFirstGoalscorer(match.officialFirstGoalscorer || 'Bukayo Saka');
  }, [match]);

  const handleSaveFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedOpp = opponentName.trim();
    const trimmedTitle = matchTitle.trim();
    if (!trimmedOpp || trimmedOpp.length > SCHEMA_LIMITS.opponentNameMax) {
      setErrorMsg('Nama tim lawan wajib diisi (maksimal 60 karakter).');
      return;
    }
    if (!trimmedTitle || trimmedTitle.length > SCHEMA_LIMITS.matchTitleMax) {
      setErrorMsg('Judul pertandingan wajib diisi (maksimal 100 karakter).');
      return;
    }
    await onUpdateFixture({
      opponentName: trimmedOpp,
      matchTitle: trimmedTitle,
    });
    setEditingFixture(false);
  };

  const handleMatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedScorer = firstGoalscorer.trim();
    if (!trimmedScorer || trimmedScorer.length > SCHEMA_LIMITS.goalscorerMax) {
      setErrorMsg(
        'Nama pencetak gol pertama resmi wajib diisi (atau pilih Tidak Ada Gol).'
      );
      return;
    }
    await onSubmitOfficialResult({
      officialWinner,
      officialArsenalScore: arsenalScore,
      officialOpponentScore: opponentScore,
      officialFirstGoalscorer: trimmedScorer,
    });
  };

  const adjustScore = (side: 'arsenal' | 'opponent', delta: number) => {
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
      id="hasil-pertandingan"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Hasil Resmi Pertandingan
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Isi 3 hasil resmi setelah pertandingan selesai untuk mencocokkan nilai (Pemenang +1, Skor +2, Pencetak Gol +2).
          </p>
        </div>

        {isOwnerAdmin && match.status === 'open' && (
          <button
            type="button"
            onClick={() => setEditingFixture((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editingFixture ? 'Tutup Pengaturan Lawan' : 'Atur Lawan & Laga'}
          </button>
        )}
      </div>

      {isOwnerAdmin && editingFixture && match.status === 'open' && (
        <form
          onSubmit={handleSaveFixture}
          className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="opponentNameInput"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Tim Lawan Arsenal
              </label>
              <input
                id="opponentNameInput"
                type="text"
                maxLength={SCHEMA_LIMITS.opponentNameMax}
                value={opponentName}
                onChange={(e) => {
                  const val = e.target.value;
                  setOpponentName(val);
                  setMatchTitle(`Arsenal vs ${val || 'Lawan'}`);
                }}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label
                htmlFor="matchTitleInput"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Judul Pertandingan
              </label>
              <input
                id="matchTitleInput"
                type="text"
                maxLength={SCHEMA_LIMITS.matchTitleMax}
                value={matchTitle}
                onChange={(e) => setMatchTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
            >
              Simpan Info Laga
            </button>
          </div>
        </form>
      )}


      {match.status === 'finished' ? (
        <div className="space-y-5">
          <div className="p-5 bg-slate-900 text-white rounded-xl">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold mb-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Pertandingan Selesai · Hasil Resmi Tercatat</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800">
              <div>
                <div className="text-xs text-slate-400 mb-1">1. Tim Pemenang</div>
                <div className="font-display text-xl font-bold text-white">
                  {formatWinnerLabel(match.officialWinner, match.opponentName)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">2. Skor Final</div>
                <div className="font-mono tabular-nums text-2xl font-bold text-white">
                  {match.officialArsenalScore} - {match.officialOpponentScore}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">
                  3. Pencetak Gol Pertama Arsenal
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {match.officialFirstGoalscorer}
                </div>
              </div>
            </div>
          </div>

          {isOwnerAdmin && (
            <button
              type="button"
              disabled={isSaving}
              onClick={onReopenMatch}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Ubah / Koreksi Hasil Pertandingan
            </button>
          )}
        </div>
      ) : !isOwnerAdmin ? (
        <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1.5">
            <Trophy className="w-4 h-4 text-red-700 shrink-0" />
            <span>Menunggu Pertandingan Selesai</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Hasil resmi pertandingan (tim pemenang, skor final, dan pencetak gol pertama Arsenal) akan diisi oleh pemilik kuis setelah pertandingan berakhir untuk menghitung klasemen akhir.
          </p>
        </div>
      ) : (
        <form onSubmit={handleMatchSubmit} className="space-y-5">
          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-2">
              1. Tim Pemenang Resmi
            </span>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { value: 'Arsenal', label: 'Arsenal' },
                  { value: 'Seri', label: 'Seri' },
                  { value: 'Lawan', label: match.opponentName || 'Lawan' },
                ] as const
              ).map((opt) => {
                const active = officialWinner === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setOfficialWinner(opt.value)}
                    className={`px-3 py-2.5 text-sm font-semibold rounded-md transition-colors truncate ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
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
            <span className="block text-sm font-semibold text-slate-800 mb-2">
              2. Skor Final Resmi
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-sm font-semibold text-slate-900">
                  Arsenal
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi skor akhir Arsenal"
                    onClick={() => adjustScore('arsenal', -1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono tabular-nums text-lg font-bold text-slate-900">
                    {arsenalScore}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah skor akhir Arsenal"
                    onClick={() => adjustScore('arsenal', 1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-sm font-semibold text-slate-900 truncate mr-2">
                  {match.opponentName || 'Lawan'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi skor akhir Lawan"
                    onClick={() => adjustScore('opponent', -1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono tabular-nums text-lg font-bold text-slate-900">
                    {opponentScore}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah skor akhir Lawan"
                    onClick={() => adjustScore('opponent', 1)}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="officialScorer"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              3. Pemain Pertama Pencetak Gol Pertama Arsenal (Skuad 2026–2027)
            </label>
            <GoalscorerSelect
              id="officialScorer"
              value={firstGoalscorer}
              onChange={setFirstGoalscorer}
              accent="slate"
            />
          </div>

          {errorMsg && (
            <div className="px-4 py-3 text-sm font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <Trophy className="w-4 h-4" />
            {isSaving ? 'Mencocokkan Data...' : 'Cocokkan Hasil & Hitung Nilai'}
          </button>
        </form>
      )}
    </section>
  );
};
