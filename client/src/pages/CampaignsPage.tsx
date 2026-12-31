import { useEffect, useRef, useState } from 'react';

interface CampaignPlayer {
  _id: string;
  name: string | null;
  avatar: string | null;
}

interface CampaignSummary {
  _id: string;
  name: string;
  description: string;
  characterIds: string[];
  encounterIds: string[];
  playerCount: number;
  players: CampaignPlayer[];
  inviteCount: number;
  accessLevel: 'owner' | 'view' | 'delegate';
  ownerName: string | null;
  ownerAvatar: string | null;
  updatedAt: string;
}

interface HiddenCampaign {
  _id: string;
  name: string;
  ownerName: string | null;
}

export function CampaignsPage({ onEditCampaign }: { onEditCampaign: (id: string) => void }) {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CampaignSummary | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<CampaignSummary | null>(null);
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [hiddenCampaigns, setHiddenCampaigns] = useState<HiddenCampaign[]>([]);
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const [unhidingId, setUnhidingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/campaigns', { credentials: 'include' })
      .then((r) => r.json())
      .then(setCampaigns)
      .finally(() => setLoading(false));
    fetch('/api/campaigns/hidden', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setHiddenCampaigns(Array.isArray(list) ? list : []))
      .catch(() => setHiddenCampaigns([]));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (res.ok) {
        const campaign = await res.json();
        onEditCampaign(campaign._id);
      }
    } finally {
      setCreating(false);
      setNewName('');
    }
  }

  async function handleDelete(campaign: CampaignSummary) {
    setDeleteError(null);
    if (campaign.players.length > 0) {
      setDeleteTarget(campaign);
      return;
    }
    await deleteCampaign(campaign._id);
  }

  async function deleteCampaign(id: string) {
    setDeleteError(null);
    setDeletingId(id);
    try {
      const res = await fetch(`/api/campaigns/${id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) throw new Error(`Could not delete campaign (HTTP ${res.status}). Please try again.`);
      setCampaigns((prev) => prev.filter((c) => c._id !== id));
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(error instanceof Error && error.message.startsWith('Could not delete campaign')
        ? error.message
        : 'Could not delete campaign. Please check your connection and try again.');
    } finally {
      setDeletingId(null);
    }
  }

  async function memberAction(campaign: CampaignSummary, action: 'hide' | 'leave') {
    setMemberError(null);
    setLeavingId(campaign._id);
    try {
      const res = await fetch(`/api/campaigns/${campaign._id}/${action}`, { method: 'POST', credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setCampaigns((prev) => prev.filter((c) => c._id !== campaign._id));
      if (action === 'hide') {
        setHiddenCampaigns((prev) => [...prev, { _id: campaign._id, name: campaign.name, ownerName: campaign.ownerName }]);
      }
      setLeaveTarget(null);
    } catch {
      setMemberError(`Could not ${action} campaign. Please try again.`);
    } finally {
      setLeavingId(null);
    }
  }

  async function handleUnhide(campaign: HiddenCampaign) {
    setMemberError(null);
    setUnhidingId(campaign._id);
    try {
      const res = await fetch(`/api/campaigns/${campaign._id}/unhide`, { method: 'POST', credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setHiddenCampaigns((prev) => prev.filter((c) => c._id !== campaign._id));
      const listRes = await fetch('/api/campaigns', { credentials: 'include' });
      if (listRes.ok) setCampaigns(await listRes.json());
    } catch {
      setMemberError('Could not unhide campaign. Please try again.');
    } finally {
      setUnhidingId(null);
    }
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center mb-6">
        <h2 className="text-xl font-semibold" style={{ color: 'var(--color-fg-default)' }}>
          Campaigns
        </h2>
      </div>

      <form className="flex items-center gap-2 mb-6" onSubmit={handleCreate}>
        <input
          ref={inputRef}
          type="text"
          placeholder="New campaign name…"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 text-sm px-3 py-1.5 rounded border"
          style={{
            border: '1px solid var(--color-border-default)',
            background: 'var(--color-canvas-default)',
            color: 'var(--color-fg-default)',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={!newName.trim() || creating}
          className="btn btn-primary"
        >
          Create Campaign
        </button>
      </form>

      {loading && (
        <p className="text-sm" style={{ color: 'var(--color-fg-muted)' }}>Loading…</p>
      )}

      {deleteError && !deleteTarget && (
        <p role="alert" className="text-sm mb-4" style={{ color: 'var(--color-danger-fg)' }}>{deleteError}</p>
      )}
      {memberError && !leaveTarget && (
        <p role="alert" className="text-sm mb-4" style={{ color: 'var(--color-danger-fg)' }}>{memberError}</p>
      )}

      {!loading && campaigns.length === 0 && (
        <div
          className="text-center py-16 rounded-xl"
          style={{ border: '2px dashed var(--color-border-muted)', color: 'var(--color-fg-muted)' }}
        >
          <p className="font-medium">No campaigns yet.</p>
          <p className="text-sm mt-1" style={{ color: 'var(--color-fg-subtle)' }}>
            Enter a name above and click Create Campaign to get started.
          </p>
        </div>
      )}

      {!loading && campaigns.length > 0 && (
        <ul className="flex flex-col gap-2">
          {campaigns.map((c) => (
            <li
              key={c._id}
              className="flex items-center rounded-lg"
              style={{ border: '1px solid var(--color-border-default)', background: 'var(--color-canvas-default)' }}
            >
              <button
                type="button"
                className="flex-1 text-left px-4 py-3 flex gap-3"
                onClick={() => onEditCampaign(c._id)}
              >
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-sm block" style={{ color: 'var(--color-fg-default)' }}>
                    {c.name}
                  </span>
                  {(c.ownerName || c.ownerAvatar) && (
                    <div className="flex items-center gap-1.5 mt-1">
                      {c.ownerAvatar ? (
                        <img
                          src={c.ownerAvatar}
                          alt={c.ownerName ?? ''}
                          style={{ width: 18, height: 18, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                        />
                      ) : (
                        <span
                          style={{
                            width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
                            background: 'var(--color-accent-subtle)', color: 'var(--fgColor-accent)',
                            fontSize: '0.625rem', fontWeight: 600,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          }}
                          aria-hidden="true"
                        >
                          {(c.ownerName ?? '?')[0].toUpperCase()}
                        </span>
                      )}
                      <span className="text-xs" style={{ color: 'var(--color-fg-muted)' }}>
                        {c.ownerName}
                      </span>
                    </div>
                  )}
                  <span className="text-xs block mt-1" style={{ color: 'var(--color-fg-muted)' }}>
                    {c.inviteCount > 0
                      ? `${c.inviteCount} player${c.inviteCount !== 1 ? 's' : ''} (${c.players.length} accepted)`
                      : 'No players invited'}
                    {' · '}
                    {c.characterIds.length} character{c.characterIds.length !== 1 ? 's' : ''}
                    {' · '}
                    {c.encounterIds.length} encounter{c.encounterIds.length !== 1 ? 's' : ''}
                  </span>
                </div>
                {c.description && (
                  <span
                    className="text-xs self-start mt-0.5 ml-4 text-right"
                    style={{
                      color: 'var(--color-fg-muted)',
                      maxWidth: '40%',
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {c.description}
                  </span>
                )}
              </button>
              {c.accessLevel === 'owner' && (
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  disabled={deletingId !== null}
                  aria-label={`Delete ${c.name}`}
                  className="px-3 py-3 text-lg leading-none"
                  style={{ color: 'var(--color-fg-subtle)', background: 'none', border: 'none', cursor: 'pointer' }}
                  title="Delete campaign"
                >
                  ×
                </button>
              )}
              {c.accessLevel !== 'owner' && (
                <div className="flex items-center gap-1 pr-3">
                  <button
                    type="button"
                    onClick={() => memberAction(c, 'hide')}
                    disabled={leavingId !== null}
                    aria-label={`Hide ${c.name}`}
                    className="px-2 py-1 text-xs rounded border border-[var(--color-border-default)] cursor-pointer bg-[var(--color-canvas-default)] text-[color:var(--color-fg-muted)]"
                    title="Hide from my campaign list"
                  >
                    Hide
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMemberError(null); setLeaveTarget(c); }}
                    disabled={leavingId !== null}
                    aria-label={`Leave ${c.name}`}
                    className="px-2 py-1 text-xs rounded border border-[var(--color-border-default)] cursor-pointer bg-[var(--color-canvas-default)] text-[color:var(--color-danger-fg)]"
                    title="Leave campaign"
                  >
                    Leave
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!loading && hiddenCampaigns.length > 0 && (
        <div
          className="rounded-lg mt-4"
          style={{ border: '1px solid var(--color-border-default)', background: 'var(--color-canvas-default)' }}
        >
          <button
            type="button"
            aria-expanded={hiddenOpen}
            aria-controls="hidden-campaigns-list"
            onClick={() => setHiddenOpen((o) => !o)}
            className="w-full flex items-center gap-2 px-4 py-3 text-left text-sm font-medium"
            style={{ color: 'var(--color-fg-default)', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              fill="none"
              aria-hidden="true"
              style={{ transform: hiddenOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}
            >
              <path d="M3 1.5l4 3.5-4 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Hidden campaigns ({hiddenCampaigns.length})
          </button>
          {hiddenOpen && (
            <ul
              id="hidden-campaigns-list"
              className="flex flex-col"
              style={{ borderTop: '1px solid var(--color-border-muted)' }}
            >
              {hiddenCampaigns.map((c) => (
                <li
                  key={c._id}
                  className="flex items-center gap-3 px-4 py-2"
                  style={{ borderTop: '1px solid var(--color-border-muted)' }}
                >
                  <div className="flex-1 min-w-0">
                    <span className="text-sm block truncate" style={{ color: 'var(--color-fg-default)' }}>{c.name}</span>
                    {c.ownerName && (
                      <span className="text-xs block truncate" style={{ color: 'var(--color-fg-muted)' }}>{c.ownerName}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnhide(c)}
                    disabled={unhidingId !== null}
                    aria-label={`Unhide ${c.name}`}
                    title="Show in my campaign list"
                    className="p-1 rounded cursor-pointer"
                    style={{ color: 'var(--color-fg-muted)', background: 'none', border: 'none' }}
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1.5 6.5c1.6 2.4 3.6 3.5 6.5 3.5s4.9-1.1 6.5-3.5" />
                      <path d="M8 10v2.5M4.2 9.3 3 11M11.8 9.3 13 11" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {deleteTarget && (
        <div
          role="presentation"
          className="fixed inset-0 z-[300] bg-black/40 flex items-center justify-center"
          onClick={() => { if (!deletingId) setDeleteTarget(null); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && !deletingId) setDeleteTarget(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-campaign-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--color-canvas-default)] border border-[var(--color-border-default)] rounded-xl p-6 w-[360px] shadow-[0_8px_24px_rgba(0,0,0,0.2)]"
          >
            <h3 id="delete-campaign-title" className="mb-2 text-[15px] font-semibold text-[color:var(--color-fg-default)]">
              Remove campaign?
            </h3>
            <p className="mb-5 text-[13px] text-[color:var(--color-fg-muted)]">
              <strong className="text-[color:var(--color-fg-default)]">{deleteTarget.name}</strong> has {deleteTarget.players.length} invited player{deleteTarget.players.length !== 1 ? 's' : ''} and will be permanently deleted. This cannot be undone.
            </p>
            {deleteError && (
              <p role="alert" className="mb-4 text-sm" style={{ color: 'var(--color-danger-fg)' }}>{deleteError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deletingId !== null}
                className="py-[6px] px-4 rounded-[6px] text-[13px] font-semibold border border-[var(--color-border-default)] cursor-pointer bg-[var(--color-canvas-default)] text-[color:var(--color-fg-default)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteCampaign(deleteTarget._id)}
                disabled={deletingId !== null}
                className="py-[6px] px-4 rounded-[6px] text-[13px] font-semibold border-0 cursor-pointer bg-[var(--color-danger-emphasis)] text-white"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {leaveTarget && (
        <div
          role="presentation"
          className="fixed inset-0 z-[300] bg-black/40 flex items-center justify-center"
          onClick={() => { if (!leavingId) setLeaveTarget(null); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && !leavingId) setLeaveTarget(null); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-campaign-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--color-canvas-default)] border border-[var(--color-border-default)] rounded-xl p-6 w-[360px] shadow-[0_8px_24px_rgba(0,0,0,0.2)]"
          >
            <h3 id="leave-campaign-title" className="mb-2 text-[15px] font-semibold text-[color:var(--color-fg-default)]">
              Leave campaign?
            </h3>
            <p className="mb-5 text-[13px] text-[color:var(--color-fg-muted)]">
              You will lose access to <strong className="text-[color:var(--color-fg-default)]">{leaveTarget.name}</strong> and your characters will be removed from it. You will need a new invite to rejoin.
            </p>
            {memberError && (
              <p role="alert" className="mb-4 text-sm" style={{ color: 'var(--color-danger-fg)' }}>{memberError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLeaveTarget(null)}
                disabled={leavingId !== null}
                className="py-[6px] px-4 rounded-[6px] text-[13px] font-semibold border border-[var(--color-border-default)] cursor-pointer bg-[var(--color-canvas-default)] text-[color:var(--color-fg-default)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => memberAction(leaveTarget, 'leave')}
                disabled={leavingId !== null}
                className="py-[6px] px-4 rounded-[6px] text-[13px] font-semibold border-0 cursor-pointer bg-[var(--color-danger-emphasis)] text-white"
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
