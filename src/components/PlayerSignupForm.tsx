import React, { useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';

export default function PlayerSignupForm({
  clubName,
  initialEmail = '',
}: {
  clubName: string;
  initialEmail?: string;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [gender, setGender] = useState<'' | 'M' | 'F'>('');
  const [ballSize, setBallSize] = useState<'' | '11' | '12'>('');
  const [experienceLevel, setExperienceLevel] = useState('beginner');
  const [preferredPositions, setPreferredPositions] = useState('');
  const [notes, setNotes] = useState('');
  const [website, setWebsite] = useState(''); // honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneMessage, setDoneMessage] = useState('');
  const [alreadyApproved, setAlreadyApproved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          display_name: displayName || undefined,
          email,
          gender,
          ball_size: ballSize,
          experience_level: experienceLevel,
          preferred_positions: preferredPositions,
          notes,
          website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not submit sign-up. Please try again.');
        return;
      }
      setAlreadyApproved(Boolean(data.alreadyApproved));
      setDoneMessage(
        data.message ||
          'Thanks for signing up! A club admin will review your request and enable your login.'
      );
    } catch {
      setError('Network error submitting your sign-up. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (doneMessage) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-xl shadow-sm border border-emerald-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
          <CheckCircle2 size={28} />
        </div>
        <h1 className="club-heading text-2xl font-bold" style={{ color: 'var(--club-primary)' }}>
          {alreadyApproved ? 'You Already Have Access!' : 'Sign-Up Request Received'}
        </h1>
        <p className="text-sm text-neutral-700">{doneMessage}</p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          {alreadyApproved ? (
            <a
              href="/login?next=/rsvp"
              className="touch-target inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-bold text-white hover:opacity-95"
              style={{ backgroundColor: 'var(--club-primary)' }}
            >
              Sign In to RSVP
            </a>
          ) : (
            <a
              href="/"
              className="touch-target inline-flex items-center px-5 py-2.5 rounded-lg text-sm font-bold text-white hover:opacity-95"
              style={{ backgroundColor: 'var(--club-primary)' }}
            >
              Back to Home
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto bg-white rounded-xl shadow-sm border border-neutral-200 p-6 sm:p-8 space-y-5">
      <div>
        <h1 className="club-heading text-3xl font-bold flex items-center gap-2" style={{ color: 'var(--club-primary)' }}>
          <UserPlus size={26} /> Player Sign-Up
        </h1>
        <p className="text-sm text-neutral-600 mt-1">
          Register for {clubName} player access so you can RSVP to training and games. Once a club admin approves your request and assigns your squad, you&apos;ll be able to sign in with your Google or GitHub account.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Honeypot field */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="website">Website</label>
          <input
            id="website"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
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
              placeholder="e.g. Seán"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Last Name *
            </label>
            <input
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="e.g. Murphy"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Preferred / Display Name (optional)
          </label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="How you'd like your name shown on RSVPs & lineups"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Email Address *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@gmail.com"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
          />
          <p className="text-[11px] text-neutral-500 mt-1">
            Use the Google (Gmail) or GitHub email address you will sign in with.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Experience Level
            </label>
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="beginner">Complete Beginner (Training Squad)</option>
              <option value="some">Some Softball / Baseball Experience</option>
              <option value="experienced">Experienced Player</option>
              <option value="existing_member">Existing Club Player (Linking Email)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
              Batting Ball Size (Co-ed Rules)
            </label>
            <select
              value={ballSize}
              onChange={(e) => {
                const val = e.target.value as '' | '11' | '12';
                setBallSize(val);
                if (val === '12' && !gender) setGender('M');
                if (val === '11' && !gender) setGender('F');
              }}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">Not sure yet</option>
              <option value="12">12&quot; Ball (Male)</option>
              <option value="11">11&quot; Ball (Female)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Preferred Positions (optional)
          </label>
          <input
            value={preferredPositions}
            onChange={(e) => setPreferredPositions(e.target.value)}
            placeholder="e.g. Outfield, 1B, Anywhere / Not sure"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase text-neutral-500 mb-1">
            Notes for Club Admin (optional)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Already playing for Dragons Green, or coming to January indoor training!"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="touch-target w-full rounded-lg px-5 py-3 text-sm font-extrabold text-white hover:opacity-95 disabled:opacity-60"
          style={{ backgroundColor: 'var(--club-primary)' }}
        >
          {submitting ? 'Submitting...' : 'Submit Player Sign-Up'}
        </button>

        <p className="text-xs text-center text-neutral-500">
          Already approved?{' '}
          <a href="/login?next=/rsvp" className="font-bold underline" style={{ color: 'var(--club-primary)' }}>
            Sign in here
          </a>
        </p>
      </form>
    </div>
  );
}
