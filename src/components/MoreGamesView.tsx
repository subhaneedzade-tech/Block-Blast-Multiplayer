import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Translations } from '../game/i18n';
import { MoreGameAvatar, type MoreGameAvatarId } from './MoreGameAvatar';

interface MoreGamesViewProps {
  t: Translations;
  memoryLevel: number;
  onSelectChess: () => void;
  onSelectMemory: () => void;
  onSelectColorMatch: () => void;
  onSelect2048: () => void;
  onSelectTicTacToe: () => void;
  onSelectConnect4: () => void;
  onSelectCheckers: () => void;
  onSelectRocketLeague: () => void;
  onSelectRaftDuel: () => void;
  onSelectMonopoly: () => void;
  onBack: () => void;
}

export function MoreGamesView({
  t,
  memoryLevel,
  onSelectChess,
  onSelectMemory,
  onSelectColorMatch,
  onSelect2048,
  onSelectTicTacToe,
  onSelectConnect4,
  onSelectCheckers,
  onSelectRocketLeague,
  onSelectRaftDuel,
  onSelectMonopoly,
  onBack,
}: MoreGamesViewProps) {
  const cards: {
    key: MoreGameAvatarId;
    onClick: () => void;
    title: string;
    desc: string;
    metaLeft: string;
    metaRight: string;
    metaClass: string;
    delay: number;
  }[] = [
    {
      key: 'monopoly',
      onClick: onSelectMonopoly,
      title: t.monopolyTitle,
      desc: t.monopolyDesc,
      metaLeft: '2–4',
      metaRight: `${t.chessVsBot} · Online`,
      metaClass: 'text-[#16A34A]',
      delay: 0,
    },
    {
      key: '2048',
      onClick: onSelect2048,
      title: t.game2048Title,
      desc: t.game2048Desc,
      metaLeft: '4×4',
      metaRight: '2048+',
      metaClass: 'text-[#D97706]',
      delay: 0,
    },
    {
      key: 'chess',
      onClick: onSelectChess,
      title: t.chessTitle,
      desc: t.chessDesc,
      metaLeft: t.chessVsBot,
      metaRight: t.chessLocal2P,
      metaClass: 'text-[#2563EB]',
      delay: 35,
    },
    {
      key: 'ttt',
      onClick: onSelectTicTacToe,
      title: t.tttTitle,
      desc: t.tttDesc,
      metaLeft: '3×3',
      metaRight: t.chessVsBot,
      metaClass: 'text-[#0284C7]',
      delay: 70,
    },
    {
      key: 'c4',
      onClick: onSelectConnect4,
      title: t.c4Title,
      desc: t.c4Desc,
      metaLeft: '7×6',
      metaRight: t.chessLocal2P,
      metaClass: 'text-[#E11D48]',
      delay: 105,
    },
    {
      key: 'checkers',
      onClick: onSelectCheckers,
      title: t.checkersTitle,
      desc: t.checkersDesc,
      metaLeft: '8×8',
      metaRight: t.chessVsBot,
      metaClass: 'text-[#EA580C]',
      delay: 140,
    },
    {
      key: 'raft',
      onClick: onSelectRaftDuel,
      title: t.raftTitle,
      desc: t.raftDesc,
      metaLeft: '1v1',
      metaRight: t.chessVsBot,
      metaClass: 'text-[#0284C7]',
      delay: 175,
    },
    {
      key: 'rocket',
      onClick: onSelectRocketLeague,
      title: t.rocketTitle,
      desc: t.rocketDesc,
      metaLeft: '90s',
      metaRight: `${t.chessVsBot} · ${t.chessLocal2P}`,
      metaClass: 'text-[#0284C7]',
      delay: 210,
    },
    {
      key: 'memory',
      onClick: onSelectMemory,
      title: t.memoryTitle,
      desc: t.memoryDesc,
      metaLeft: `${t.memoryLevelLabel} ${memoryLevel}`,
      metaRight: t.memoryDifficultyHarder,
      metaClass: 'text-[#16A34A]',
      delay: 210,
    },
    {
      key: 'color',
      onClick: onSelectColorMatch,
      title: t.colorMatchTitle,
      desc: t.colorMatchDesc,
      metaLeft: t.colorMatchTargetRange,
      metaRight: '3s',
      metaClass: 'text-[#E11D48]',
      delay: 245,
    },
  ];

  return (
    <div className="relative z-10 min-h-[100dvh] w-full flex flex-col items-center px-4 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] sm:py-8">
      <div className="w-full max-w-[480px] flex flex-col gap-5">
        {/* Header */}
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backToMenu}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FFFDF5] hover:bg-white border-2 border-[#131C33] shadow-[0_3px_0_#131C33] active:translate-y-[2px] active:shadow-none inline-flex items-center justify-center text-[#131C33] transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1
              style={{ textShadow: '0 2px 0 #131C33' }}
              className="font-display text-2xl font-extrabold text-white truncate"
            >
              {t.moreGames}
            </h1>
            <p className="text-xs font-medium text-blue-100/90 truncate">
              {t.moreGamesSubtitle}
            </p>
          </div>
        </header>

        {/* Games List (9 offline + online games with Block-Blast style avatars) */}
        <div className="grid grid-cols-1 gap-3.5">
          {cards.map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              style={{ animationDelay: `${card.delay}ms` }}
              className="group animate-card-enter w-full p-4 sm:p-5 rounded-2xl bg-[#FFFDF5] hover:bg-white active:translate-y-[2px] active:shadow-none border-2 border-[#131C33] text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 shadow-[0_4px_0_#131C33]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <MoreGameAvatar game={card.key} />
                <div className="min-w-0">
                  <div className="font-display text-lg font-extrabold text-[#131C33] leading-tight">
                    {card.title}
                  </div>
                  <p className="text-xs font-medium text-slate-700 mt-1 leading-relaxed">
                    {card.desc}
                  </p>
                  <div
                    className={`flex items-center gap-2 text-[11px] font-bold ${card.metaClass} mt-2 tabular-nums`}
                  >
                    <span>{card.metaLeft}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="text-slate-700">{card.metaRight}</span>
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#131C33] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
