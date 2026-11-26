import type { User } from 'firebase/auth';
import {
  Building2,
  Check,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  MailPlus,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  BusinessInvite,
  BusinessMember,
  BusinessRole,
  BusinessWorkspaceSummary,
} from '../types/ledger';

interface BusinessTeamModalProps {
  isOpen: boolean;
  user: User | null;
  authLoading: boolean;
  cloudError: string | null;
  businesses: BusinessWorkspaceSummary[];
  activeBusinessId: string;
  activeOperatorLabel: string;
  activeRole: BusinessRole;
  members: BusinessMember[];
  sentInvites: BusinessInvite[];
  incomingInvites: BusinessInvite[];
  onClose: () => void;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSelectBusiness: (businessId: string) => Promise<void>;
  onCreateBusiness: (name: string, operatorLabel: string) => Promise<void>;
  onUpdateBusinessInfo: (name: string, operatorLabel: string) => Promise<void>;
  onInviteMember: (email: string, role: 'editor' | 'viewer') => Promise<void>;
  onAcceptInvite: (invite: BusinessInvite) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onCancelSentInvite: (inviteId: string) => Promise<void>;
  onChangeMemberRole: (memberUid: string, role: 'editor' | 'viewer') => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  canProvisionLalaLock?: boolean;
  onProvisionLalaLock?: () => Promise<void>;
}

export function BusinessTeamModal({
  isOpen,
  user,
  authLoading,
  cloudError,
  businesses,
  activeBusinessId,
  activeOperatorLabel,
  activeRole,
  members,
  sentInvites,
  incomingInvites,
  onClose,
  onSignInGoogle,
  onSignOut,
  onSelectBusiness,
  onCreateBusiness,
  onUpdateBusinessInfo,
  onInviteMember,
  onAcceptInvite,
  onDeclineInvite,
  onCancelSentInvite,
  onChangeMemberRole,
  onRemoveMember,
  canProvisionLalaLock = false,
  onProvisionLalaLock,
}: BusinessTeamModalProps) {
  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) ?? businesses[0];

  const [newBizName, setNewBizName] = useState('');
  const [newBizOp, setNewBizOp] = useState('');
  const [isEditingBiz, setIsEditingBiz] = useState(false);
  const [editBizName, setEditBizName] = useState('');
  const [editOpLabel, setEditOpLabel] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const isOwner = !user || activeRole === 'owner';

  const runAction = async (key: string, fn: () => Promise<void>, okMsg?: string) => {
    setBusyAction(key);
    setLocalMsg(null);
    try {
      await fn();
      if (okMsg) setLocalMsg(okMsg);
    } catch (err: unknown) {
      setLocalMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-team-modal-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl dark:border dark:border-white/12 dark:bg-[#191522] sm:rounded-[28px] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EFE8E0] pb-4 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="surface-lavender-glow flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#2E202B] dark:text-white">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="business-team-modal-title"
                className="font-display text-lg font-bold text-[#2E202B] dark:text-[#F8F3FC]"
              >
                Multi-Business &amp; Team Access
              </h2>
              <p className="text-xs text-[#6C5E66] dark:text-[#B9AEC7]">
                Switch businesses, set active user, and sync ledgers across devices in Cloud DB.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Business & Team dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE3DC] bg-[#FAF7F4] text-[#2E202B] hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cloud Account Section */}
        <div className="mt-4 rounded-[22px] border border-[#EAE3DC] bg-[#FAF7F4] p-4 dark:border-white/10 dark:bg-[#120F18]">
          {user ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F6EE] text-[#177245] dark:bg-[#1B3327] dark:text-[#6FE3A4]">
                  <Cloud className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                    {user.displayName || user.email}
                  </div>
                  <div className="truncate text-[11px] text-[#6C5E66] dark:text-[#B9AEC7]">
                    {user.email} · Cloud Firestore Sync Active
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction === 'signout'}
                onClick={() => runAction('signout', onSignOut)}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-[#EAE3DC] bg-white px-3.5 text-xs font-semibold text-[#6C5E66] hover:bg-[#FDF0ED] hover:text-[#B93829] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#C4B8CF] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FDECE0] text-[#B45309] dark:bg-[#36241B] dark:text-[#F6A463]">
                  <CloudOff className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                    Sign In Required
                  </div>
                  <div className="text-[11px] text-[#6C5E66] dark:text-[#B9AEC7]">
                    Sign in with Google to view your Cloud businesses and team ledgers.
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={authLoading || busyAction === 'signin'}
                onClick={() => runAction('signin', onSignInGoogle)}
                className="surface-peach-glow inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{busyAction === 'signin' ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          )}
        </div>

        {canProvisionLalaLock && onProvisionLalaLock && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F1C5A4] bg-[#FFF8F1] px-4 py-3 dark:border-[#F69C58]/35 dark:bg-[#281E1A]">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#9A4212] dark:text-[#FDBA85]">
                LALA LOCK (SMC-PRIVATE) LTD Ledger
              </div>
              <div className="text-[11px] text-[#7D5843] dark:text-[#C9B3A5]">
                Provision the dedicated Lala Lock statement workspace for this account.
              </div>
            </div>
            <button
              type="button"
              disabled={busyAction === 'seed-lala'}
              onClick={() =>
                runAction('seed-lala', onProvisionLalaLock, 'Lala Lock workspace added.')
              }
              className="surface-peach-glow inline-flex min-h-[36px] shrink-0 items-center rounded-xl px-3.5 text-xs font-bold text-white cursor-pointer"
            >
              {busyAction === 'seed-lala' ? 'Loading...' : 'Add Lala Lock Ledger'}
            </button>
          </div>
        )}

        {(cloudError || localMsg) && (
          <div className="mt-3 rounded-2xl border border-[#F5C6AA] bg-[#FFF4EC] px-3.5 py-2.5 text-xs font-medium text-[#8B3A0E] dark:border-[#F69C58]/35 dark:bg-[#2C1F1B] dark:text-[#FDBA85]">
            {cloudError || localMsg}
          </div>
        )}

        {/* Incoming Team Invites */}
        {user && incomingInvites.length > 0 && (
          <div className="mt-4 rounded-[22px] border border-[#D8CEF4] bg-[#F5F2FC] p-4 dark:border-[#6A5AB5]/35 dark:bg-[#221C34]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#4B3A75] dark:text-[#DCD2FA]">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Pending Business Invitations ({incomingInvites.length})</span>
            </div>
            <div className="mt-2.5 space-y-2">
              {incomingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3 dark:bg-[#191522]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                      {inv.businessName}
                    </div>
                    <div className="text-[11px] text-[#6C5E66] dark:text-[#B9AEC7]">
                      Invited by {inv.invitedByName} · Role: {inv.role}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyAction === `accept-${inv.id}`}
                      onClick={() =>
                        runAction(`accept-${inv.id}`, () => onAcceptInvite(inv), `Joined ${inv.businessName}`)
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#177245] px-3 text-xs font-semibold text-white hover:bg-[#125B37] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busyAction === `decline-${inv.id}`}
                      onClick={() =>
                        runAction(`decline-${inv.id}`, () => onDeclineInvite(inv.id))
                      }
                      className="inline-flex min-h-[36px] items-center rounded-xl border border-[#EAE3DC] px-2.5 text-xs font-semibold text-[#6C5E66] hover:bg-[#FAF7F4] dark:border-white/12 dark:text-[#C4B8CF] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Switch or Edit Business */}
        <div className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#2E202B] dark:text-[#F6F1FA]">
              <Building2 className="h-4 w-4 text-[#EE8942] dark:text-[#F6A463]" aria-hidden="true" />
              <span>Your Business Workspaces ({businesses.length})</span>
            </h3>

            {isOwner && activeBusiness && !isEditingBiz && (
              <button
                type="button"
                onClick={() => {
                  setEditBizName(activeBusiness.name);
                  setEditOpLabel(activeOperatorLabel);
                  setIsEditingBiz(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-2.5 py-1.5 text-[11px] font-semibold text-[#2E202B] hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
                Rename / Set Operator
              </button>
            )}
          </div>

          {isEditingBiz && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(
                  'edit-biz',
                  async () => {
                    await onUpdateBusinessInfo(editBizName, editOpLabel);
                    setIsEditingBiz(false);
                  },
                  'Business details updated.'
                );
              }}
              className="mt-3 grid grid-cols-1 gap-2 rounded-2xl border border-[#EE8942]/45 bg-[#FFF9F4] p-3 dark:border-[#F69C58]/35 dark:bg-[#251E2A] sm:grid-cols-2"
            >
              <input
                type="text"
                value={editBizName}
                onChange={(e) => setEditBizName(e.target.value)}
                placeholder="Business Name"
                className="h-10 rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs font-semibold text-[#2E202B] focus:border-[#EE8942] focus:outline-none dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA]"
              />
              <input
                type="text"
                value={editOpLabel}
                onChange={(e) => setEditOpLabel(e.target.value)}
                placeholder="Active User / Operator Name"
                className="h-10 rounded-xl border border-[#EAE3DC] bg-white px-3 text-xs font-semibold text-[#2E202B] focus:border-[#EE8942] focus:outline-none dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA]"
              />
              <div className="flex items-center gap-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={busyAction === 'edit-biz'}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#EE8942] px-3.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingBiz(false)}
                  className="inline-flex h-9 items-center rounded-xl border border-[#EAE3DC] px-3 text-xs font-semibold text-[#6C5E66] dark:border-white/12 dark:text-[#C4B8CF] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {businesses.map((biz) => {
              const isSelected = biz.id === activeBusinessId;
              return (
                <button
                  key={biz.id}
                  type="button"
                  onClick={() => runAction(`switch-${biz.id}`, () => onSelectBusiness(biz.id))}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#EE8942] bg-[#FDF3EA] dark:border-[#F69C58] dark:bg-[#2C2020]'
                      : 'border-[#EAE3DC] bg-[#FAF7F4] hover:bg-[#F3ECE6] dark:border-white/10 dark:bg-[#120F18] dark:hover:bg-[#221C2D]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                      {biz.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6C5E66] dark:text-[#B9AEC7]">
                      Role: {biz.role} · {biz.isCloud ? 'Cloud DB' : `User: ${biz.operatorLabel}`}
                    </div>
                  </div>
                  {isSelected && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EE8942] text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Add New Business Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBizName.trim()) return;
              void runAction(
                'create-biz',
                async () => {
                  await onCreateBusiness(newBizName, newBizOp || 'Owner');
                  setNewBizName('');
                  setNewBizOp('');
                },
                'New business workspace created!'
              );
            }}
            className="mt-3 flex flex-col gap-2 rounded-2xl border border-dashed border-[#DFD4CA] p-3 dark:border-white/15 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={newBizName}
              onChange={(e) => setNewBizName(e.target.value)}
              placeholder="New Business Name (e.g. Branch 2)"
              aria-label="New business name"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-3 text-xs font-semibold text-[#2E202B] focus:border-[#EE8942] focus:bg-white focus:outline-none dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA]"
            />
            <input
              type="text"
              value={newBizOp}
              onChange={(e) => setNewBizOp(e.target.value)}
              placeholder="Operator (optional)"
              aria-label="Operator name"
              className="h-10 min-w-0 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-3 text-xs font-semibold text-[#2E202B] focus:border-[#EE8942] focus:bg-white focus:outline-none dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA] sm:w-36"
            />
            <button
              type="submit"
              disabled={!newBizName.trim() || busyAction === 'create-biz'}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2E202B] px-4 text-xs font-semibold text-white hover:bg-[#3F2D3B] disabled:opacity-50 dark:bg-[#A89CE0] dark:text-[#161018] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Business</span>
            </button>
          </form>
        </div>

        {/* Multi-User Team Collaboration (Cloud DB) */}
        {user && (
          <div className="mt-5 border-t border-[#EFE8E0] pt-4 dark:border-white/10">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#2E202B] dark:text-[#F6F1FA]">
              <Shield className="h-4 w-4 text-[#6A5AB5] dark:text-[#B9ACEB]" aria-hidden="true" />
              <span>Team Users for {activeBusiness?.name ?? 'Business'}</span>
            </h3>

            <div className="mt-2.5 space-y-2">
              {members.map((member) => {
                const isSelf = member.uid === user.uid;
                const isMemberOwner = member.role === 'owner';
                return (
                  <div
                    key={member.uid}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EAE3DC] bg-[#FAF7F4] px-3 py-2.5 dark:border-white/10 dark:bg-[#120F18]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#2E202B] dark:text-[#F6F1FA]">
                        {member.displayName} {isSelf ? '(You)' : ''}
                      </div>
                      <div className="truncate text-[11px] text-[#6C5E66] dark:text-[#B9AEC7]">
                        {member.email}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isOwner && !isMemberOwner ? (
                        <>
                          <select
                            aria-label={`Role for ${member.displayName}`}
                            value={member.role}
                            onChange={(e) =>
                              runAction(`role-${member.uid}`, () =>
                                onChangeMemberRole(
                                  member.uid,
                                  e.target.value as 'editor' | 'viewer'
                                )
                              )
                            }
                            className="h-8 rounded-xl border border-[#EAE3DC] bg-white px-2 text-[11px] font-semibold text-[#2E202B] dark:border-white/12 dark:bg-[#191522] dark:text-[#F6F1FA]"
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer (Read Only)</option>
                          </select>
                          <button
                            type="button"
                            aria-label={`Remove ${member.displayName}`}
                            onClick={() =>
                              runAction(`rm-${member.uid}`, () =>
                                onRemoveMember(member.uid)
                              )
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#B93829] hover:bg-[#FDF0ED] dark:text-[#F89E93] dark:hover:bg-[#3A1E22] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] font-bold uppercase tracking-wide text-[#6A5AB5] dark:text-[#B9ACEB]">
                          {member.role}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {isOwner && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!inviteEmail.trim()) return;
                  void runAction(
                    'invite',
                    async () => {
                      await onInviteMember(inviteEmail, inviteRole);
                      setInviteEmail('');
                    },
                    'Invitation sent! Member will see it after signing in with Google.'
                  );
                }}
                className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Team user Google email..."
                  aria-label="Invite team member email"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-3 text-xs font-semibold text-[#2E202B] focus:border-[#6A5AB5] focus:bg-white focus:outline-none dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA]"
                />
                <select
                  aria-label="Invite role"
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as 'editor' | 'viewer')
                  }
                  className="h-10 rounded-xl border border-[#EAE3DC] bg-[#FAF7F4] px-3 text-xs font-semibold text-[#2E202B] dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA]"
                >
                  <option value="editor">Editor (Can Add/Edit)</option>
                  <option value="viewer">Viewer (Read Only)</option>
                </select>
                <button
                  type="submit"
                  disabled={!inviteEmail.trim() || busyAction === 'invite'}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#6A5AB5] px-4 text-xs font-semibold text-white hover:bg-[#58499C] disabled:opacity-50 cursor-pointer"
                >
                  <MailPlus className="h-3.5 w-3.5" />
                  <span>Invite User</span>
                </button>
              </form>
            )}

            {sentInvites.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="text-[11px] font-semibold text-[#8A7C84] dark:text-[#A99CB5]">
                  Pending Sent Invites
                </div>
                {sentInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F4] px-3 py-2 text-xs dark:bg-[#120F18]"
                  >
                    <span className="truncate text-[#2E202B] dark:text-[#F6F1FA]">
                      {inv.toEmail} ({inv.role})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(`cancel-inv-${inv.id}`, () =>
                          onCancelSentInvite(inv.id)
                        )
                      }
                      className="text-[11px] font-semibold text-[#B93829] hover:underline dark:text-[#F89E93] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
