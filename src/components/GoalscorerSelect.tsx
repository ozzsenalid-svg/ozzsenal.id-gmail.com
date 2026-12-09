import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import {
  ARSENAL_SQUAD_2026_2027,
  NO_GOAL_OPTION,
  SCHEMA_LIMITS,
} from '../types/quiz';

interface GoalscorerSelectProps {
  id: string;
  value: string;
  onChange: (playerName: string) => void;
  accent?: 'red' | 'slate';
}

const POSITION_GROUPS = ['Penyerang', 'Gelandang', 'Bek'] as const;

export const GoalscorerSelect: React.FC<GoalscorerSelectProps> = ({
  id,
  value,
  onChange,
  accent = 'red',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customMode, setCustomMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const knownPlayer = useMemo(
    () =>
      ARSENAL_SQUAD_2026_2027.find(
        (p) => p.name.toLowerCase() === value.trim().toLowerCase()
      ) ?? null,
    [value]
  );

  const isKnownOrNoGoal =
    Boolean(knownPlayer) ||
    value.trim().toLowerCase() === NO_GOAL_OPTION.toLowerCase();

  useEffect(() => {
    if (value && !isKnownOrNoGoal) {
      setCustomMode(true);
    } else if (isKnownOrNoGoal) {
      setCustomMode(false);
    }
  }, [value, isKnownOrNoGoal]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ARSENAL_SQUAD_2026_2027;
    return ARSENAL_SQUAD_2026_2027.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.position.toLowerCase().includes(q) ||
        String(p.number).includes(q)
    );
  }, [searchQuery]);

  const ringClass =
    accent === 'red'
      ? 'focus:ring-red-600 focus:border-red-600'
      : 'focus:ring-slate-900 focus:border-slate-900';

  const activeItemClass =
    accent === 'red'
      ? 'bg-red-50 text-red-800 font-semibold'
      : 'bg-slate-100 text-slate-900 font-semibold';

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 ${ringClass} transition-colors`}
      >
        <div className="min-w-0 flex items-center gap-2">
          {knownPlayer ? (
            <>
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 w-6 shrink-0">
                #{knownPlayer.number}
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {knownPlayer.name}
              </span>
              <span className="text-xs text-slate-500 shrink-0">
                · {knownPlayer.position}
              </span>
            </>
          ) : (
            <span className="font-semibold text-slate-900 truncate">
              {value || 'Pilih pemain Arsenal (Musim 2026-2027)'}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Daftar pemain Arsenal musim 2026-2027 tanpa kiper"
          className="absolute z-40 mt-1.5 w-full bg-white border border-slate-300 rounded-xl shadow-lg overflow-hidden"
        >
          <div className="p-2 border-b border-slate-200 bg-slate-50">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, nomor, atau posisi (2026-2027)..."
                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {POSITION_GROUPS.map((group) => {
              const items = filteredPlayers.filter((p) => p.position === group);
              if (items.length === 0) return null;
              return (
                <div key={group} className="py-1">
                  <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 bg-slate-50/80">
                    {group} (Skuad 2026–2027)
                  </div>
                  {items.map((player) => {
                    const isSelected =
                      value.trim().toLowerCase() === player.name.toLowerCase();
                    return (
                      <button
                        key={player.name}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setCustomMode(false);
                          onChange(player.name);
                          setIsOpen(false);
                          setSearchQuery('');
                        }}
                        className={`w-full px-3 py-2 text-sm flex items-center justify-between gap-2 text-left transition-colors ${
                          isSelected
                            ? activeItemClass
                            : 'text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-xs text-slate-500 w-6 shrink-0">
                            #{player.number}
                          </span>
                          <span className="truncate">{player.name}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              );
            })}

            <div className="py-1">
              <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 bg-slate-50/80">
                Lainnya
              </div>
              <button
                type="button"
                role="option"
                aria-selected={
                  value.trim().toLowerCase() === NO_GOAL_OPTION.toLowerCase()
                }
                onClick={() => {
                  setCustomMode(false);
                  onChange(NO_GOAL_OPTION);
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className={`w-full px-3 py-2 text-sm flex items-center justify-between gap-2 text-left transition-colors ${
                  value.trim().toLowerCase() === NO_GOAL_OPTION.toLowerCase()
                    ? activeItemClass
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span>{NO_GOAL_OPTION} (Skor 0-0 / tanpa gol Arsenal)</span>
                {value.trim().toLowerCase() ===
                  NO_GOAL_OPTION.toLowerCase() && (
                  <Check className="w-4 h-4 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCustomMode(true);
                  setIsOpen(false);
                  setSearchQuery('');
                }}
                className="w-full px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 text-left"
              >
                Ketik nama pemain lain secara manual...
              </button>
            </div>
          </div>
        </div>
      )}

      {customMode && (
        <div className="mt-2 flex items-center gap-2">
          <input
            type="text"
            maxLength={SCHEMA_LIMITS.goalscorerMax}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Ketik nama pencetak gol Arsenal"
            className={`w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 ${ringClass}`}
          />
          <button
            type="button"
            onClick={() => {
              setCustomMode(false);
              onChange('Bukayo Saka');
            }}
            className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
          >
            Pilih Skuad
          </button>
        </div>
      )}

      <p className="text-xs text-slate-500 mt-1.5">
        Memuat {ARSENAL_SQUAD_2026_2027.length} pemain Arsenal musim 2026–2027 (penyerang, gelandang, dan bek; tanpa kiper).
      </p>
    </div>
  );
};
