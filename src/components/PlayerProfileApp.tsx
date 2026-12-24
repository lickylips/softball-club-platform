import React, { useEffect, useState } from 'react';
import { Lock, Music, Play, Save, ShieldCheck, Square, User } from 'lucide-react';
import {
  buildYouTubeEmbedUrl,
  extractYouTubeStartSeconds,
  extractYouTubeVideoId,
  formatStartTime,
  parseStartTimeSeconds,
} from '../lib/youtube';

interface TeamEntry {
  season_year: number;
  season_name: string;
  team_name: string;
  role: string;
}

export default function PlayerProfileApp() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState('');
  const [teams, setTeams] = useState<TeamEntry[]>([]);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

  // Public profile fields
  const [displayName, setDisplayName] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [ballSize, setBallSize] = useState<'' | '11' | '12'>('');
  const [gender, setGender] = useState<'' | 'M' | 'F'>('');
  const [preferredPositions, setPreferredPositions] = useState('');
  const [bioMarkdown, setBioMarkdown] = useState('');
  const [walkupSongUrl, setWalkupSongUrl] = useState('');
  const [walkupSongStartInput, setWalkupSongStartInput] = useState('');
  const [previewingWalkup, setPreviewingWalkup] = useState(false);
  const [hideStats, setHideStats] = useState(false);
  const [hideGames, setHideGames] = useState(false);
  const [hideBio, setHideBio] = useState(false);

  // Private personal & emergency fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nokName, setNokName] = useState('');
  const [nokRelationship, setNokRelationship] = useState('');
  const [nokPhone, setNokPhone] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');

  useEffect(() => {
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setUserEmail(data.user?.email || '');
        setUserRole(data.user?.role || '');
        setTeams(data.teams || []);
        const p = data.player;
        if (p) {
          setHasProfile(true);
          setFirstName(p.first_name || '');
          setLastName(p.last_name || '');
          setDisplayName(p.display_name || '');
          setEmail(p.email || data.user?.email || '');
          setPhone(p.phone || '');
          setJerseyNumber(p.jersey_number || '');
          setBallSize(p.ball_size || '');
          setGender(p.gender || '');
          setPreferredPositions(p.preferred_positions || '');
          setBioMarkdown(p.bio_markdown || '');
          setWalkupSongUrl(p.walkup_song_url || '');
          setWalkupSongStartInput(p.walkup_song_start ? formatStartTime(Number(p.walkup_song_start)) : '');
          setHideStats(p.hide_stats === 1);
          setHideGames(p.hide_games === 1);
          setHideBio(p.hide_bio === 1);
          setNokName(p.nok_name || '');
          setNokRelationship(p.nok_relationship || '');
          setNokPhone(p.nok_phone || '');
          setMedicalNotes(p.medical_notes || '');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setIsError(false);

    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          display_name: displayName,
          email,
          phone,
          jersey_number: jerseyNumber,
          ball_size: ballSize,
          gender,
          preferred_positions: preferredPositions,
          bio_markdown: bioMarkdown,
          walkup_song_url: walkupSongUrl,
          walkup_song_start: parseStartTimeSeconds(walkupSongStartInput),
          hide_stats: hideStats ? 1 : 0,
          hide_games: hideGames ? 1 : 0,
          hide_bio: hideBio ? 1 : 0,
          nok_name: nokName,
          nok_relationship: nokRelationship,
          nok_phone: nokPhone,
          medical_notes: medicalNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setIsError(false);
        setNotice(
          data.emailChanged
            ? 'Profile saved! Your sign-in email has been updated.'
            : 'Profile saved!'
        );
      } else {
        setIsError(true);
        setNotice(data.error || 'Could not save profile.');
      }
    } catch {
      setIsError(true);
      setNotice('Network error saving profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-xl border border-neutral-200 p-6 text-sm text-neutral-500">
        Loading your profile...
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-xl border border-amber-200 bg-amber-50/60 p-6 space-y-2">
        <h1 className="club-heading text-2xl font-bold" style={{ color: 'var(--club-primary)' }}>
          My Player Profile
        </h1>
        <p className="text-sm text-neutral-700">
          You are signed in as <span className="font-mono font-semibold">{userEmail}</span> ({userRole}), but this email is not linked to an active player record in the roster. Ask a club admin to link your email in Roster &amp; Access.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="club-heading text-3xl font-bold flex items-center gap-2" style={{ color: 'var(--club-primary)' }}>
            <User size={26} /> My Player Profile
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Update your club details and emergency contact information. Match stats and team assignments are managed by captains and admins.
          </p>
        </div>
        <a
          href="/rsvp"
          className="text-xs font-bold underline"
          style={{ color: 'var(--club-primary)' }}
        >
          Back to RSVP
        </a>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
            isError
              ? 'border-red-300 bg-red-50 text-red-900'
              : 'border-emerald-300 bg-emerald-50 text-emerald-900'
          }`}
        >
          {notice}
        </div>
      )}

      {/* Privacy Guarantee Callout */}
      <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/80 p-4 flex items-start gap-3">
        <ShieldCheck className="text-emerald-700 shrink-0 mt-0.5" size={20} />
        <div className="text-xs text-emerald-950 space-y-1">
          <div className="font-extrabold uppercase tracking-wider text-emerald-900">
            Your Privacy on This Site
          </div>
          <p>
            Your <strong>full name</strong>, <strong>email address</strong>, <strong>phone number</strong>, <strong>next of kin / emergency contact</strong>, and <strong>medical notes</strong> are <strong>never shown on the public website</strong>. Only club captains, co-captains, and admins can view them for club management and matchday safety.
          </p>
        </div>
      </div>

      {/* Private Personal & Emergency Details */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3">
          <h2 className="club-heading text-xl font-bold flex items-center gap-2" style={{ color: 'var(--club-primary)' }}>
            <Lock size={18} /> Private Contact &amp; Emergency Info
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 text-[11px] font-bold uppercase">
            Captains &amp; Admins Only
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              First Name *
            </label>
            <input
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Last Name
            </label>
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Sign-In Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
            <p className="text-[11px] text-neutral-500 mt-1">
              Used for Google, GitHub, or Email Magic Link sign-in.
            </p>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Mobile Phone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 087 123 4567"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-neutral-100 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
            Next of Kin / Emergency Contact
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                Contact Name
              </label>
              <input
                value={nokName}
                onChange={(e) => setNokName(e.target.value)}
                placeholder="e.g. Jane Murphy"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                Relationship
              </label>
              <input
                value={nokRelationship}
                onChange={(e) => setNokRelationship(e.target.value)}
                placeholder="e.g. Partner, Parent"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                Emergency Phone
              </label>
              <input
                type="tel"
                value={nokPhone}
                onChange={(e) => setNokPhone(e.target.value)}
                placeholder="e.g. 086 987 6543"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Medical / Allergy Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={medicalNotes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              placeholder="e.g. Asthma inhaler in kit bag, penicillin allergy (only seen by captains & admins)"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Public Club Profile */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3">
          <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
            Public Club Profile
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold uppercase">
            Visible on Site
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Display Name *
            </label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="First name or nickname shown publicly"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
            <p className="text-[11px] text-neutral-500 mt-1">
              Tip: Use just your first name or nickname if you prefer not to show your surname publicly.
            </p>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Jersey Number
            </label>
            <input
              value={jerseyNumber}
              onChange={(e) => setJerseyNumber(e.target.value)}
              placeholder="e.g. 17"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Ball Size
            </label>
            <select
              value={ballSize}
              onChange={(e) => {
                const v = e.target.value as '' | '11' | '12';
                setBallSize(v);
                if (v === '12' && !gender) setGender('M');
                if (v === '11' && !gender) setGender('F');
              }}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">Not set</option>
              <option value="12">12&quot; Ball (Male)</option>
              <option value="11">11&quot; Ball (Female)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Preferred Positions
            </label>
            <input
              value={preferredPositions}
              onChange={(e) => setPreferredPositions(e.target.value)}
              placeholder="e.g. SS, OF, 1B"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Short Player Bio (Optional)
          </label>
          <textarea
            rows={3}
            value={bioMarkdown}
            onChange={(e) => setBioMarkdown(e.target.value)}
            placeholder="A quick line about yourself for your club profile page..."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        {/* Walk-Up Song */}
        <div className="pt-3 border-t border-neutral-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
              <Music size={14} style={{ color: 'var(--club-primary)' }} /> Walk-Up Song (Optional)
            </h3>
            {extractYouTubeVideoId(walkupSongUrl) && (
              <button
                type="button"
                onClick={() => setPreviewingWalkup((v) => !v)}
                className="text-xs font-bold px-2.5 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 inline-flex items-center gap-1 hover:bg-emerald-100"
              >
                {previewingWalkup ? (
                  <>
                    <Square size={11} fill="currentColor" /> Stop Preview
                  </>
                ) : (
                  <>
                    <Play size={11} fill="currentColor" /> Test Preview
                  </>
                )}
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                YouTube URL
              </label>
              <input
                type="url"
                value={walkupSongUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setWalkupSongUrl(val);
                  setPreviewingWalkup(false);
                  if (!walkupSongStartInput.trim()) {
                    const urlStart = extractYouTubeStartSeconds(val);
                    if (urlStart > 0) setWalkupSongStartInput(formatStartTime(urlStart));
                  }
                }}
                placeholder="https://youtu.be/... or https://www.youtube.com/watch?v=..."
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
                Start From (mm:ss)
              </label>
              <input
                value={walkupSongStartInput}
                onChange={(e) => {
                  setWalkupSongStartInput(e.target.value);
                  setPreviewingWalkup(false);
                }}
                placeholder="e.g. 0:45"
                className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>
          <p className="text-[11px] text-neutral-500">
            Played from the lineup soundboard when you step up to bat! Leave Start From blank to start at 0:00.
          </p>
          {previewingWalkup && extractYouTubeVideoId(walkupSongUrl) && (
            <div className="aspect-video max-h-48 w-full overflow-hidden rounded-lg bg-black border border-neutral-200">
              <iframe
                src={buildYouTubeEmbedUrl(
                  extractYouTubeVideoId(walkupSongUrl)!,
                  parseStartTimeSeconds(walkupSongStartInput),
                  true
                )}
                title="Walk-up song preview"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-neutral-100 space-y-2">
          <div className="text-xs font-bold uppercase text-neutral-500">Public Visibility Options</div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-neutral-700">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={hideStats} onChange={(e) => setHideStats(e.target.checked)} />
              Hide my stats on public profile
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={hideGames} onChange={(e) => setHideGames(e.target.checked)} />
              Hide my game log on public profile
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={hideBio} onChange={(e) => setHideBio(e.target.checked)} />
              Hide my bio on public profile
            </label>
          </div>
        </div>
      </div>

      {teams.length > 0 && (
        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
            My Squad Assignments (Read-Only)
          </h3>
          <div className="flex flex-wrap gap-2">
            {teams.map((t, i) => (
              <span
                key={`${t.season_year}-${t.team_name}-${i}`}
                className="px-3 py-1 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-800"
              >
                {t.season_year} · {t.team_name} ({t.role.replace('_', '-')})
              </span>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="touch-target w-full rounded-xl px-5 py-3 text-sm font-extrabold text-white inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
        style={{ backgroundColor: 'var(--club-primary)' }}
      >
        <Save size={16} /> {saving ? 'Saving Profile...' : 'Save My Profile'}
      </button>
    </form>
  );
}
