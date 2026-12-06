'use client';
import { useEffect, useState } from 'react';

type Quest = {
  id: number; name: string; difficulty: string; description: string;
  score: number; placement: number | null; projectedReward: number;
  topScore: number; participantCount: number;
  leaders: { username: string; score: number; placement: number }[];
};
type Progress = { currentRound: number; quests: Quest[]; evaluatedAt: string };

export default function LiveQuestBoard({ initial }: { initial: Progress }) {
  const [progress, setProgress] = useState(initial);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/quests/progress', { cache: 'no-store' });
        if (!response.ok) throw new Error('Quest validation is temporarily unavailable.');
        const next = await response.json() as Progress;
        if (alive) { setProgress(next); setUpdated(true); setError(''); }
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : 'Quest progress could not refresh.');
      }
    };
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 5000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  return <>
    <div className="panel mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
      <div><div className="eyebrow">LIVE QUEST VALIDATION</div><p className="mt-1 text-sm">Round {progress.currentRound} · Every approved player’s current roster is scored automatically.</p></div>
      <span className="rounded-md bg-cyan/10 px-3 py-2 text-xs font-bold text-cyan">{updated ? 'LIVE · refreshed every 5s' : 'CONNECTING…'}</span>
    </div>
    {error && <p role="status" className="mt-3 text-sm text-amber-300">{error} Showing the last successful results.</p>}
    {progress.quests.length === 0 ? <div className="panel mt-4 p-6 text-center"><p className="font-bold">No quests are active in this round.</p><p className="muted mt-2 text-sm">Quest rounds are configured by the event schedule.</p></div> :
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {progress.quests.map((quest) => {
          const percent = quest.topScore > 0 ? Math.max(0, Math.min(100, (quest.score / quest.topScore) * 100)) : 0;
          const rewardZone = quest.placement !== null && quest.placement <= 3 && quest.score > 0;
          return <article className="panel p-5" key={quest.id}>
            <div className="flex items-center justify-between gap-3"><span className="eyebrow">QUEST {String(quest.id).padStart(2, '0')}</span><span className="text-xs font-bold text-cyan">{quest.difficulty}</span></div>
            <h2 className="mt-3 text-lg font-bold">{quest.name}</h2>
            <p className="muted mt-2 min-h-10 text-sm">{quest.description}</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Metric label="YOUR SCORE" value={quest.score.toLocaleString()} />
              <Metric label="YOUR RANK" value={quest.placement ? `#${quest.placement}` : '—'} />
              <Metric label="PLAYERS" value={String(quest.participantCount)} />
            </div>
            <div className="mt-4"><div className="mb-2 flex justify-between text-xs"><span className="muted">Progress vs leader</span><b>{Math.round(percent)}%</b></div><div className="h-2 overflow-hidden rounded-full bg-[#26364d]"><div className="h-full rounded-full bg-cyan transition-all" style={{ width: `${percent}%` }} /></div></div>
            <div className="mt-4 flex items-center justify-between rounded-lg border border-line bg-[#091321] px-3 py-2"><span className="text-xs font-bold">{rewardZone ? 'CURRENTLY IN TOP 3' : 'PROJECTED QUEST REWARD'}</span><b className={rewardZone ? 'text-emerald-300' : 'text-slate-100'}>{quest.projectedReward.toLocaleString()} CR</b></div>
            <div className="mt-4 border-t border-line pt-3"><div className="eyebrow">CURRENT LEADERS</div><div className="mt-2 space-y-2">{quest.leaders.map((leader, index) => <div className="flex justify-between text-sm" key={`${leader.username}-${index}`}><span className="muted">{leader.placement}. {leader.username}</span><b className="tabular-nums">{leader.score.toLocaleString()}</b></div>)}{quest.leaders.length === 0 && <p className="muted text-xs">No scores yet.</p>}</div></div>
          </article>;
        })}
      </div>}
    <p className="muted mt-4 text-xs">Scores and projected rewards are provisional. Final rewards are locked from the official roster snapshot when the round is evaluated.</p>
  </>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-line bg-[#091321] p-3"><div className="eyebrow">{label}</div><div className="mt-2 text-lg font-black tabular-nums">{value}</div></div>;
}
