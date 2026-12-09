import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Download,
  Edit2,
  Lock,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { MatchQuiz, PredictionEntry, ScoredPrediction } from '../types/quiz';
import { formatWinnerLabel } from '../lib/scoring';

interface LeaderboardTableProps {
  match: MatchQuiz;
  isOwnerAdmin: boolean;
  currentUid: string;
  scoredList: ScoredPrediction[];
  isLoading: boolean;
  isResetting: boolean;
  togglingExtraId: string | null;
  deletingId: string | null;
  onToggleExtraChecklist: (entry: PredictionEntry) => Promise<void>;
  onEditEntry: (entry: PredictionEntry) => void;
  onDeleteEntry: (entry: PredictionEntry) => Promise<void>;
  onResetLeaderboard: () => void;
}

type FilterMode = 'all' | 'extra' | 'scored';

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  match,
  isOwnerAdmin,
  currentUid,
  scoredList,
  isLoading,
  isResetting,
  togglingExtraId,
  deletingId,
  onToggleExtraChecklist,
  onEditEntry,
  onDeleteEntry,
  onResetLeaderboard,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return scoredList.filter((item) => {
      if (filterMode === 'extra' && !item.entry.hasExtraChecklist) {
        return false;
      }
      if (filterMode === 'scored' && item.totalPoints <= 0) {
        return false;
      }
      if (!query) return true;
      return (
        item.entry.accountName.toLowerCase().includes(query) ||
        item.entry.whatsappNumber.toLowerCase().includes(query) ||
        item.entry.predictedGoalscorer.toLowerCase().includes(query)
      );
    });
  }, [scoredList, filterMode, searchTerm]);

  const handleExportCsv = () => {
    const headers = [
      'Peringkat',
      'Nama Akun',
      'Nomor WhatsApp',
      'Poin Extra Member +1',
      'Tebakan Pemenang',
      'Tebakan Skor',
      'Pencetak Gol Arsenal',
      'Jumlah Benar',
      'Poin Dasar',
      'Nilai Extra Member',
      'Total Nilai',
    ];
    const rows = filtered.map((item, idx) => [
      String(idx + 1),
      `"${item.entry.accountName.replace(/"/g, '""')}"`,
      `"${item.entry.whatsappNumber.replace(/"/g, '""')}"`,
      item.entry.hasExtraChecklist ? 'Aktif (+1)' : 'Tidak',
      `"${formatWinnerLabel(item.entry.predictedWinner, match.opponentName)}"`,
      `${item.entry.predictedArsenalScore}-${item.entry.predictedOpponentScore}`,
      `"${item.entry.predictedGoalscorer.replace(/"/g, '""')}"`,
      `${item.correctCount}/3`,
      String(item.basePoints),
      String(item.extraPoints),
      String(item.totalPoints),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `klasemen-tebak-skor-${match.opponentName.toLowerCase().replace(/\s+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="tabel-klasemen"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="p-6 sm:p-8 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Tabel Klasemen Penebak
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Pemenang (+1), Skor (+2), Pencetak Gol (+2). Tombol{' '}
            <span className="font-semibold text-slate-900">
              Poin Extra Member +1
            </span>{' '}
            memerlukan password pemilik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari akun atau WhatsApp..."
              aria-label="Cari peserta"
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'extra', label: 'Extra Member +1' },
                { id: 'scored', label: 'Poin > 0' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isOwnerAdmin && (
            <>
              <button
                type="button"
                disabled={filtered.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh CSV
              </button>

              <button
                type="button"
                disabled={scoredList.length === 0 || isResetting}
                onClick={onResetLeaderboard}
                title="Membutuhkan password pemilik untuk mereset seluruh tabel klasemen"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isResetting ? 'Mereset...' : 'Reset Klasemen'}</span>
                <Lock className="w-3 h-3 text-red-500" />
              </button>
            </>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 sm:p-8 space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-12 bg-slate-100 rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : scoredList.length === 0 ? (
        <div className="p-12 text-center">
          <Trophy className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold text-slate-900 mb-1">
            Belum Ada Penebak Terdaftar
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-5">
            Tambahkan data peserta pertama melalui formulir Input Data Kuis Tebak Skor di atas untuk mulai menyusun klasemen.
          </p>
          <a
            href="#input-tebakan"
            className="inline-flex items-center justify-center px-5 py-2.5 bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Input Tebakan Pertama
          </a>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm text-slate-600">
            Tidak ada peserta yang sesuai dengan pencarian atau filter saat ini.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-slate-200 text-xs font-semibold">
                <th className="py-3.5 px-4 whitespace-nowrap">Peringkat</th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  Akun &amp; WhatsApp
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  Tebak Pemenang
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap text-center">
                  Tebak Skor
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap">
                  Pencetak Gol Arsenal
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap text-center">
                  Poin Extra Member +1
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">
                  Rincian Nilai
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">
                  Total Nilai
                </th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.map((item) => {
                const overallRank =
                  scoredList.findIndex((s) => s.entry.id === item.entry.id) + 1;
                const isFirst = overallRank === 1 && item.totalPoints > 0;
                const isTogglingExtra = togglingExtraId === item.entry.id;
                const isDeleting = deletingId === item.entry.id;
                const isConfirmingDelete = confirmDeleteId === item.entry.id;
                const isChecked = Boolean(item.entry.hasExtraChecklist);
                const isOwnEntry = item.entry.submitterUid === currentUid;
                const canSeeWhatsapp = isOwnerAdmin || isOwnEntry;
                const canEditEntry =
                  isOwnerAdmin ||
                  (isOwnEntry &&
                    match.status === 'open' &&
                    !match.predictionsClosed);

                return (
                  <tr
                    key={item.entry.id}
                    className={`transition-colors ${
                      isFirst ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono tabular-nums font-bold text-sm ${
                            isFirst ? 'text-amber-700' : 'text-slate-700'
                          }`}
                        >
                          #{overallRank}
                        </span>
                        {isFirst && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            Puncak
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {item.entry.accountName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                        <span className="font-mono tabular-nums">
                          {canSeeWhatsapp
                            ? item.entry.whatsappNumber
                            : 'Nomor WhatsApp terlindungi'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {formatWinnerLabel(
                          item.entry.predictedWinner,
                          match.opponentName
                        )}
                      </div>
                      {match.status === 'finished' && (
                        <div
                          className={`inline-flex items-center gap-1 text-xs font-semibold mt-0.5 ${
                            item.winnerCorrect
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.winnerCorrect ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Benar +1
                            </>
                          ) : (
                            <>
                              <X className="w-3.5 h-3.5" />
                              Salah 0
                            </>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      <div className="font-mono tabular-nums font-bold text-slate-900 text-base">
                        {item.entry.predictedArsenalScore} -{' '}
                        {item.entry.predictedOpponentScore}
                      </div>
                      {match.status === 'finished' && (
                        <div
                          className={`inline-flex items-center justify-center gap-1 text-xs font-semibold mt-0.5 ${
                            item.scoreCorrect
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.scoreCorrect ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Benar +2
                            </>
                          ) : (
                            <>
                              <X className="w-3.5 h-3.5" />
                              Salah 0
                            </>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">
                        {item.entry.predictedGoalscorer}
                      </div>
                      {match.status === 'finished' && (
                        <div
                          className={`inline-flex items-center gap-1 text-xs font-semibold mt-0.5 ${
                            item.scorerCorrect
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.scorerCorrect ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Benar +2
                            </>
                          ) : (
                            <>
                              <X className="w-3.5 h-3.5" />
                              Salah 0
                            </>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      {isOwnerAdmin ? (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          aria-label={`Tambah poin extra member +1 untuk ${item.entry.accountName}`}
                          title="Membutuhkan password pemilik untuk menambah atau mencabut Poin Extra Member +1"
                          disabled={isTogglingExtra}
                          onClick={() => onToggleExtraChecklist(item.entry)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                            isChecked
                              ? 'bg-emerald-700 hover:bg-emerald-800 border-emerald-700 text-white'
                              : 'bg-white hover:bg-emerald-50 border-slate-300 text-slate-700 hover:border-emerald-600'
                          }`}
                        >
                          {isChecked ? (
                            <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          )}
                          {isTogglingExtra
                            ? '...'
                            : isChecked
                              ? 'Extra Member +1 Aktif'
                              : 'Poin Extra Member +1'}
                        </button>
                      ) : isChecked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                          +1 Extra Member
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="text-xs text-slate-600 font-mono tabular-nums">
                        {match.status === 'finished'
                          ? `${item.correctCount}/3 benar · Dasar ${item.basePoints}`
                          : 'Menunggu hasil'}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-600 mt-0.5">
                        {item.extraPoints > 0 ? (
                          <span className="font-semibold text-emerald-700">
                            Extra Member +{item.extraPoints}
                          </span>
                        ) : (
                          <span className="text-slate-400">Tanpa poin extra</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                        {item.totalPoints}
                      </span>
                      <span className="text-xs text-slate-500 ml-1">poin</span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-2">

                        {canEditEntry && (
                          <button
                            type="button"
                            aria-label={`Ubah tebakan ${item.entry.accountName}`}
                            onClick={() => onEditEntry(item.entry)}
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}

                        {isOwnerAdmin && (
                          isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={async () => {
                                  await onDeleteEntry(item.entry);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap"
                              >
                                {isDeleting ? '...' : 'Hapus'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Hapus tebakan ${item.entry.accountName}`}
                              onClick={() => setConfirmDeleteId(item.entry.id)}
                              className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
