import React, { useEffect, useState } from 'react';
import { Calendar, Users, ClipboardList, FileText, Plus, Save, ShieldCheck, Trash2, MapPin, Pencil, Upload, UserPlus, Check, X } from 'lucide-react';
import BoxScoreEditor from './BoxScoreEditor';

interface Season {
  id: number;
  year: number;
  name: string;
}

interface Venue {
  id: number;
  slug: string;
  name: string;
  map_url?: string;
  notes?: string;
}

interface Team {
  id: number;
  name: string;
  abbreviation?: string;
  division?: string;
  home_venue?: string;
  home_venue_id?: number | null;
  home_venue_map_url?: string;
  home_venue_notes?: string;
  logo_url?: string;
  is_club_team: number;
}

interface Player {
  id: number;
  slug?: string;
  display_name: string;
  first_name: string;
  last_name: string;
  jersey_number: string;
  ball_size: '' | '11' | '12';
  gender: '' | 'M' | 'F';
  preferred_positions: string;
  bio_markdown?: string;
  photo_url?: string;
  awards?: string;
  email?: string;
  is_admin?: number;
  is_captain?: number;
  is_co_captain?: number;
  is_player_access?: number;
  committee_position?: string;
  is_active: number;
  hide_stats?: number;
  hide_games?: number;
  hide_bio?: number;
}

interface ClubEvent {
  id: number;
  slug: string;
  title: string;
  event_type: string;
  season_id: number | null;
  team_id: number | null;
  opponent_team_id: number | null;
  is_home?: number;
  venue: string;
  venue_id?: number | null;
  start_time: string;
  status: string;
  runs_for: number | null;
  runs_against: number | null;
}

interface MatchReport {
  id: number;
  event_id: number | null;
  slug: string;
  title: string;
  published_at: string;
  summary: string;
}

interface BoxScoreRow {
  player_id: number;
  position: string;
  started_on_bench: number;
  ab: number;
  r: number;
  h: number;
  rbi: number;
  hr: number;
  bb: number;
  k: number;
  ip: number;
  p_k: number;
  p_bb: number;
}

type Tab = 'fixtures' | 'teams' | 'roster' | 'signups' | 'boxscores' | 'reports' | 'access';

interface PlayerSignup {
  id: number;
  first_name: string;
  last_name: string;
  display_name: string;
  email: string;
  gender: string;
  ball_size: string;
  preferred_positions: string;
  experience_level: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  assigned_team_id: number | null;
  assigned_team_name?: string | null;
  linked_player_id: number | null;
  linked_player_name?: string | null;
  reviewed_by: string;
  reviewed_at: string | null;
  created_at: string;
}

interface AccessUser {
  email: string;
  name: string;
  role: 'admin' | 'committee' | 'captain' | 'player';
  created_at: string;
}

interface RosterTag {
  season_id: number;
  season_year: number;
  team_id: number;
  team_name: string;
  player_id: number;
  player_name: string;
  role: 'player' | 'captain' | 'co_captain' | 'coach' | 'exemption' | 'visitor';
}

export default function AdminDashboard({
  userEmail,
  userRole = 'admin',
}: {
  userEmail: string;
  userRole?: string;
}) {
  const [tab, setTab] = useState<Tab>('fixtures');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const [seasons, setSeasons] = useState<Season[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [reports, setReports] = useState<MatchReport[]>([]);
  const [configAdmins, setConfigAdmins] = useState<string[]>([]);
  const [accessUsers, setAccessUsers] = useState<AccessUser[]>([]);
  const [signups, setSignups] = useState<PlayerSignup[]>([]);
  const [signupTeamChoice, setSignupTeamChoice] = useState<Record<number, string>>({});
  const [signupSeasonChoice, setSignupSeasonChoice] = useState<Record<number, string>>({});
  const [signupLinkPlayerChoice, setSignupLinkPlayerChoice] = useState<Record<number, string>>({});
  const [processingSignupId, setProcessingSignupId] = useState<number | null>(null);

  // Access allowlist form
  const [accEmail, setAccEmail] = useState('');
  const [accName, setAccName] = useState('');
  const [accRole, setAccRole] = useState<'admin' | 'committee' | 'captain' | 'player'>('captain');

  // Fixture form
  const [evEditId, setEvEditId] = useState<number | null>(null);
  const [evSeasonId, setEvSeasonId] = useState('');
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState('match');
  const [evTeamId, setEvTeamId] = useState('');
  const [evOppTeamId, setEvOppTeamId] = useState('');
  const [evIsHome, setEvIsHome] = useState<1 | 0>(1);
  const [evVenueId, setEvVenueId] = useState('');
  const [evVenue, setEvVenue] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState('19:00');
  const [evStatus, setEvStatus] = useState('scheduled');
  const [evRunsFor, setEvRunsFor] = useState('');
  const [evRunsAgainst, setEvRunsAgainst] = useState('');

  // Standalone Venues form
  const [vnEditId, setVnEditId] = useState<number | null>(null);
  const [vnName, setVnName] = useState('');
  const [vnMapUrl, setVnMapUrl] = useState('');
  const [vnNotes, setVnNotes] = useState('');

  // Teams & Venues form
  const [tmEditId, setTmEditId] = useState<number | null>(null);
  const [tmName, setTmName] = useState('');
  const [tmDiv, setTmDiv] = useState('');
  const [tmVenueId, setTmVenueId] = useState('');
  const [tmVenue, setTmVenue] = useState('');
  const [tmMapUrl, setTmMapUrl] = useState('');
  const [tmVenueNotes, setTmVenueNotes] = useState('');
  const [tmLogoUrl, setTmLogoUrl] = useState('');
  const [tmIsClub, setTmIsClub] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Player form
  const [plEditId, setPlEditId] = useState<number | null>(null);
  const [plFirst, setPlFirst] = useState('');
  const [plLast, setPlLast] = useState('');
  const [plDisplay, setPlDisplay] = useState('');
  const [plJersey, setPlJersey] = useState('');
  const [plBallSize, setPlBallSize] = useState<'' | '11' | '12'>('12');
  const [plGender, setPlGender] = useState<'' | 'M' | 'F'>('M');
  const [plPositions, setPlPositions] = useState('');
  const [plPhotoUrl, setPlPhotoUrl] = useState('');
  const [plAwards, setPlAwards] = useState('');
  const [plEmail, setPlEmail] = useState('');
  const [plBio, setPlBio] = useState('');
  const [plIsActive, setPlIsActive] = useState(true);
  const [plHideStats, setPlHideStats] = useState(false);
  const [plHideGames, setPlHideGames] = useState(false);
  const [plHideBio, setPlHideBio] = useState(false);
  const [plIsAdmin, setPlIsAdmin] = useState(false);
  const [plIsCaptain, setPlIsCaptain] = useState(false);
  const [plIsCoCaptain, setPlIsCoCaptain] = useState(false);
  const [plIsPlayerAccess, setPlIsPlayerAccess] = useState(true);
  const [plCommitteePos, setPlCommitteePos] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Quick Add Season Year
  const [newSeasonYear, setNewSeasonYear] = useState('');

  // Roster role / exemption tags
  const [rosterTags, setRosterTags] = useState<RosterTag[]>([]);
  const [rtSeasonId, setRtSeasonId] = useState('');
  const [rtTeamId, setRtTeamId] = useState('');
  const [rtPlayerId, setRtPlayerId] = useState('');
  const [rtRole, setRtRole] = useState<'player' | 'captain' | 'co_captain' | 'coach' | 'exemption' | 'visitor'>('player');
  const [rtFilterPlayerId, setRtFilterPlayerId] = useState('');
  const [rtFilterSeasonId, setRtFilterSeasonId] = useState('');

  // Box score editor
  const [selectedEventId, setSelectedEventId] = useState('');
  const [boxRows, setBoxRows] = useState<BoxScoreRow[]>([]);

  // Report form
  const [repEditId, setRepEditId] = useState<number | null>(null);
  const [repTitle, setRepTitle] = useState('');
  const [repEventId, setRepEventId] = useState('');
  const [repSummary, setRepSummary] = useState('');
  const [repBody, setRepBody] = useState('');

  // Quick search filters
  const [fixtureSearch, setFixtureSearch] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/bootstrap');
      if (!res.ok) throw new Error('Failed to load admin data');
      const data = await res.json();
      setSeasons(data.seasons || []);
      setVenues(data.venues || []);
      setTeams(data.teams || []);
      setPlayers(data.players || []);
      setEvents(data.events || []);
      setReports(data.reports || []);
      const firstClubTeam = (data.teams || []).find((t: Team) => t.is_club_team === 1);
      if (firstClubTeam && !evTeamId) setEvTeamId(String(firstClubTeam.id));
      if (firstClubTeam && !rtTeamId) setRtTeamId(String(firstClubTeam.id));
      if ((data.seasons || []).length > 0 && !rtSeasonId) setRtSeasonId(String(data.seasons[0].id));
      if ((data.seasons || []).length > 0 && !evSeasonId) setEvSeasonId(String(data.seasons[0].id));
      if ((data.players || []).length > 0 && !rtPlayerId) setRtPlayerId(String(data.players[0].id));
      if ((data.events || []).length > 0 && !selectedEventId) {
        setSelectedEventId(String(data.events[0].id));
      }
      const rtRes = await fetch('/api/admin/roster-role');
      if (rtRes.ok) {
        const rtData = await rtRes.json();
        setRosterTags(rtData.rosters || []);
      }
      if (userRole === 'admin') {
        const [uRes, sRes] = await Promise.all([
          fetch('/api/admin/users'),
          fetch('/api/admin/signups'),
        ]);
        if (uRes.ok) {
          const uData = await uRes.json();
          setConfigAdmins(uData.configAdmins || []);
          setAccessUsers(uData.users || []);
        }
        if (sRes.ok) {
          const sData = await sRes.json();
          const loadedSignups: PlayerSignup[] = sData.signups || [];
          setSignups(loadedSignups);

          const trainingTeam = (data.teams || []).find(
            (t: Team) => t.is_club_team === 1 && t.name.toLowerCase().includes('training')
          );
          const defaultTeamId = trainingTeam
            ? String(trainingTeam.id)
            : firstClubTeam
              ? String(firstClubTeam.id)
              : '';
          const defaultSeasonId = (data.seasons || []).length > 0 ? String(data.seasons[0].id) : '';
          const allPlayers: Player[] = data.players || [];

          setSignupTeamChoice((prev) => {
            const next = { ...prev };
            loadedSignups.forEach((sg) => {
              if (next[sg.id] === undefined) next[sg.id] = defaultTeamId;
            });
            return next;
          });
          setSignupSeasonChoice((prev) => {
            const next = { ...prev };
            loadedSignups.forEach((sg) => {
              if (next[sg.id] === undefined) next[sg.id] = defaultSeasonId;
            });
            return next;
          });
          setSignupLinkPlayerChoice((prev) => {
            const next = { ...prev };
            loadedSignups.forEach((sg) => {
              if (next[sg.id] === undefined) {
                const fn = sg.first_name.trim().toLowerCase();
                const ln = sg.last_name.trim().toLowerCase();
                const match = allPlayers.find(
                  (p) =>
                    p.is_active === 1 &&
                    p.first_name.trim().toLowerCase() === fn &&
                    (!ln || p.last_name.trim().toLowerCase() === ln)
                );
                next[sg.id] = match ? String(match.id) : '';
              }
            });
            return next;
          });
        }
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!selectedEventId) return;
    fetch(`/api/admin/box-scores?event_id=${selectedEventId}`)
      .then((r) => r.json())
      .then((d) => setBoxRows(d.rows || []))
      .catch(() => setBoxRows([]));
  }, [selectedEventId]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleReviewSignup = async (signupId: number, action: 'approve' | 'reject') => {
    setProcessingSignupId(signupId);
    try {
      const teamIdVal = signupTeamChoice[signupId];
      const seasonIdVal = signupSeasonChoice[signupId];
      const existingPlayerIdVal = signupLinkPlayerChoice[signupId];
      const res = await fetch('/api/admin/signups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signup_id: signupId,
          action,
          team_id: action === 'approve' && teamIdVal ? Number(teamIdVal) : null,
          season_id: action === 'approve' && seasonIdVal ? Number(seasonIdVal) : null,
          existing_player_id: action === 'approve' && existingPlayerIdVal ? Number(existingPlayerIdVal) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        flash(action === 'approve' ? 'Player approved and access enabled!' : 'Sign-up request rejected.');
        await loadAll();
      } else {
        flash(data.error || 'Error updating sign-up request');
      }
    } finally {
      setProcessingSignupId(null);
    }
  };

  const pendingSignups = signups.filter((s) => s.status === 'pending');
  const reviewedSignups = signups.filter((s) => s.status !== 'pending');

  const clubTeamsList = teams.filter((t) => t.is_club_team === 1);
  const opponentTeamsList = teams.filter((t) => t.is_club_team === 0);

  const selectedClubTeam = teams.find((t) => String(t.id) === evTeamId);
  const selectedOppTeam = teams.find((t) => String(t.id) === evOppTeamId);

  const autoTitlePreview =
    evType === 'training'
      ? 'Club Training'
      : selectedClubTeam && selectedOppTeam
        ? evIsHome === 1
          ? `${selectedClubTeam.name} vs ${selectedOppTeam.name}`
          : `${selectedOppTeam.name} vs ${selectedClubTeam.name}`
        : 'Leave blank to auto-build from teams';

  // Auto-fill venue when creating a new fixture (don't overwrite when editing an existing one)
  useEffect(() => {
    if (evEditId) return;
    const host = evType === 'training' ? selectedClubTeam : evIsHome === 1 ? selectedClubTeam : selectedOppTeam;
    if (host?.home_venue_id) {
      setEvVenueId(String(host.home_venue_id));
      const matched = venues.find((v) => v.id === host.home_venue_id);
      setEvVenue(matched?.name || host.home_venue || '');
    } else {
      setEvVenueId('');
      setEvVenue(host?.home_venue || '');
    }
  }, [evTeamId, evOppTeamId, evIsHome, evType, venues, evEditId]);

  const resetEventForm = () => {
    setEvEditId(null);
    setEvTitle('');
    setEvType('match');
    setEvOppTeamId('');
    setEvIsHome(1);
    setEvVenueId('');
    setEvVenue('');
    setEvDate(new Date().toISOString().slice(0, 10));
    setEvTime('19:00');
    setEvStatus('scheduled');
    setEvRunsFor('');
    setEvRunsAgainst('');
    if (seasons[0]?.id) setEvSeasonId(String(seasons[0].id));
  };

  const startEditEvent = (ev: ClubEvent) => {
    setEvEditId(ev.id);
    setEvSeasonId(ev.season_id ? String(ev.season_id) : seasons[0]?.id ? String(seasons[0].id) : '');
    setEvTitle(ev.title || '');
    setEvType(ev.event_type || 'match');
    setEvTeamId(ev.team_id ? String(ev.team_id) : '');
    setEvOppTeamId(ev.opponent_team_id ? String(ev.opponent_team_id) : '');
    setEvIsHome(ev.is_home === 0 ? 0 : 1);
    setEvVenueId(ev.venue_id ? String(ev.venue_id) : '');
    setEvVenue(ev.venue || '');
    setEvDate(ev.start_time ? ev.start_time.slice(0, 10) : new Date().toISOString().slice(0, 10));
    setEvTime(ev.start_time && ev.start_time.length >= 16 ? ev.start_time.slice(11, 16) : '19:00');
    setEvStatus(ev.status || 'scheduled');
    setEvRunsFor(ev.runs_for !== null && ev.runs_for !== undefined ? String(ev.runs_for) : '');
    setEvRunsAgainst(ev.runs_against !== null && ev.runs_against !== undefined ? String(ev.runs_against) : '');
  };

  const handleDeleteEvent = async (ev: ClubEvent) => {
    if (!window.confirm(`Delete fixture "${ev.title}" (${ev.start_time.slice(0, 10)})?`)) return;
    const res = await fetch('/api/admin/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: ev.id }),
    });
    if (res.ok) {
      if (evEditId === ev.id) resetEventForm();
      flash('Fixture deleted.');
      await loadAll();
    } else {
      flash('Error deleting fixture');
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: evEditId ?? undefined,
        title: evTitle,
        event_type: evType,
        season_id: evSeasonId ? Number(evSeasonId) : seasons[0]?.id ?? null,
        team_id: evType === 'training' ? null : evTeamId ? Number(evTeamId) : null,
        opponent_team_id: evType !== 'training' && evOppTeamId ? Number(evOppTeamId) : null,
        is_home: evIsHome,
        venue_id: evVenueId ? Number(evVenueId) : null,
        venue: evVenue,
        start_time: `${evDate.trim()}T${(evTime || '19:00').trim()}`,
        status: evStatus,
        runs_for: evRunsFor !== '' ? Number(evRunsFor) : null,
        runs_against: evRunsAgainst !== '' ? Number(evRunsAgainst) : null,
      }),
    });
    if (res.ok) {
      flash(evEditId ? 'Fixture updated!' : 'Fixture saved!');
      resetEventForm();
      await loadAll();
    } else {
      flash('Error saving fixture');
    }
  };

  const handleSaveVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/venues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: vnEditId ?? undefined,
        name: vnName,
        map_url: vnMapUrl,
        notes: vnNotes,
      }),
    });
    if (res.ok) {
      setVnEditId(null);
      setVnName('');
      setVnMapUrl('');
      setVnNotes('');
      flash('Venue saved!');
      await loadAll();
    } else {
      flash('Error saving venue');
    }
  };

  const startEditVenue = (v: Venue) => {
    setVnEditId(v.id);
    setVnName(v.name);
    setVnMapUrl(v.map_url || '');
    setVnNotes(v.notes || '');
  };

  const handleDeleteVenue = async (id: number) => {
    if (!window.confirm('Delete this venue? Linked teams and fixtures will keep their venue name text.')) return;
    const res = await fetch('/api/admin/venues', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      flash('Venue deleted.');
      await loadAll();
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'teams');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setTmLogoUrl(data.url);
        flash('Logo uploaded! Click Update Team / Add Team to save.');
      } else {
        flash(data.error || 'Error uploading logo');
      }
    } catch {
      flash('Error uploading logo');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: tmEditId ?? undefined,
        name: tmName,
        division: tmDiv,
        home_venue_id: tmVenueId ? Number(tmVenueId) : null,
        home_venue: tmVenue,
        home_venue_map_url: tmMapUrl,
        home_venue_notes: tmVenueNotes,
        logo_url: tmLogoUrl,
        is_club_team: tmIsClub ? 1 : 0,
      }),
    });
    if (res.ok) {
      setTmEditId(null);
      setTmName('');
      setTmDiv('');
      setTmVenueId('');
      setTmVenue('');
      setTmMapUrl('');
      setTmVenueNotes('');
      setTmLogoUrl('');
      setTmIsClub(false);
      flash('Team saved!');
      await loadAll();
    } else {
      flash('Error saving team');
    }
  };

  const startEditTeam = (t: Team) => {
    setTmEditId(t.id);
    setTmName(t.name);
    setTmDiv(t.division || '');
    setTmVenueId(t.home_venue_id ? String(t.home_venue_id) : '');
    setTmVenue(t.home_venue || '');
    setTmMapUrl(t.home_venue_map_url || '');
    setTmVenueNotes(t.home_venue_notes || '');
    setTmLogoUrl(t.logo_url || '');
    setTmIsClub(t.is_club_team === 1);
  };

  const resetPlayerForm = () => {
    setPlEditId(null);
    setPlFirst('');
    setPlLast('');
    setPlDisplay('');
    setPlJersey('');
    setPlBallSize('12');
    setPlGender('M');
    setPlPositions('');
    setPlPhotoUrl('');
    setPlAwards('');
    setPlEmail('');
    setPlBio('');
    setPlIsActive(true);
    setPlHideStats(false);
    setPlHideGames(false);
    setPlHideBio(false);
    setPlIsAdmin(false);
    setPlIsCaptain(false);
    setPlIsPlayerAccess(true);
    setPlCommitteePos('');
  };

  const startEditPlayer = (p: Player) => {
    setPlEditId(p.id);
    setPlFirst(p.first_name || p.display_name);
    setPlLast(p.last_name || '');
    setPlDisplay(p.display_name || '');
    setPlJersey(p.jersey_number || '');
    setPlBallSize(p.ball_size || '');
    setPlGender(p.gender || '');
    setPlPositions(p.preferred_positions || '');
    setPlPhotoUrl(p.photo_url || '');
    setPlAwards(p.awards || '');
    setPlEmail(p.email || '');
    setPlBio(p.bio_markdown || '');
    setPlIsActive(p.is_active === 1);
    setPlHideStats(p.hide_stats === 1);
    setPlHideGames(p.hide_games === 1);
    setPlHideBio(p.hide_bio === 1);
    setPlIsAdmin(p.is_admin === 1);
    setPlIsCaptain(p.is_captain === 1);
    setPlIsCoCaptain(p.is_co_captain === 1);
    setPlIsPlayerAccess(p.is_player_access !== 0);
    setPlCommitteePos(p.committee_position || '');
    setRtPlayerId(String(p.id));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'players');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setPlPhotoUrl(data.url);
        flash('Photo uploaded! Click Update Player / Add Player to save.');
      } else {
        flash(data.error || 'Error uploading photo');
      }
    } catch {
      flash('Error uploading photo');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: plEditId ?? undefined,
        first_name: plFirst,
        last_name: plLast,
        display_name: plDisplay || undefined,
        jersey_number: plJersey,
        ball_size: plBallSize,
        gender: plGender,
        preferred_positions: plPositions,
        photo_url: plPhotoUrl,
        awards: plAwards,
        email: plEmail,
        bio_markdown: plBio,
        is_active: plIsActive ? 1 : 0,
        hide_stats: plHideStats ? 1 : 0,
        hide_games: plHideGames ? 1 : 0,
        hide_bio: plHideBio ? 1 : 0,
        is_admin: plIsAdmin ? 1 : 0,
        is_captain: plIsCaptain ? 1 : 0,
        is_co_captain: plIsCoCaptain ? 1 : 0,
        is_player_access: plIsPlayerAccess ? 1 : 0,
        committee_position: plCommitteePos,
      }),
    });
    if (res.ok) {
      flash(plEditId ? 'Player profile updated!' : 'Player added to roster!');
      resetPlayerForm();
      await loadAll();
    } else {
      flash('Error saving player');
    }
  };

  const handleAddSeason = async () => {
    const yr = Number(newSeasonYear);
    if (!yr || yr < 1990 || yr > 2100) {
      flash('Enter a valid 4-digit year (e.g. 2024 or 2027).');
      return;
    }
    const res = await fetch('/api/admin/seasons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: yr, name: `${yr} Season` }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewSeasonYear('');
      flash(`Added ${yr} Season!`);
      await loadAll();
      if (data.season?.id) setRtSeasonId(String(data.season.id));
    } else {
      flash('Error adding season');
    }
  };

  const handleSaveRosterTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtSeasonId || !rtTeamId || !rtPlayerId) return;
    const res = await fetch('/api/admin/roster-role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        season_id: Number(rtSeasonId),
        team_id: Number(rtTeamId),
        player_id: Number(rtPlayerId),
        role: rtRole,
      }),
    });
    if (res.ok) {
      flash('Squad role / exemption tag saved!');
      await loadAll();
    } else {
      flash('Error saving squad tag');
    }
  };

  const handleDeleteRosterTag = async (tag: RosterTag) => {
    if (!window.confirm(`Remove ${tag.player_name} (${tag.season_year} · ${tag.team_name})?`)) return;
    const res = await fetch('/api/admin/roster-role', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        season_id: tag.season_id,
        team_id: tag.team_id,
        player_id: tag.player_id,
      }),
    });
    if (res.ok) {
      flash('Removed squad tag.');
      await loadAll();
    }
  };

  const addBoxRow = () => {
    if (players.length === 0) return;
    const used = new Set(boxRows.map((r) => r.player_id));
    const nextPlayer = players.find((p) => !used.has(p.id)) || players[0];
    setBoxRows([
      ...boxRows,
      {
        player_id: nextPlayer.id,
        position: '',
        started_on_bench: 0,
        ab: 0,
        r: 0,
        h: 0,
        rbi: 0,
        hr: 0,
        bb: 0,
        k: 0,
        ip: 0,
        p_k: 0,
        p_bb: 0,
      },
    ]);
  };

  const updateBoxRow = (idx: number, field: keyof BoxScoreRow, value: string | number) => {
    setBoxRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const saveBoxScores = async () => {
    const ev = events.find((e) => String(e.id) === selectedEventId);
    const clubTeamId = ev?.team_id || teams.find((t) => t.is_club_team === 1)?.id || 1;
    const res = await fetch('/api/admin/box-scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: Number(selectedEventId),
        team_id: clubTeamId,
        rows: boxRows,
      }),
    });
    if (res.ok) {
      flash('Box scores saved and season stats updated!');
    } else {
      flash('Error saving box scores');
    }
  };

  const handlePublishReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: repEditId ?? undefined,
        title: repTitle,
        event_id: repEventId ? Number(repEventId) : null,
        summary: repSummary,
        body_markdown: repBody,
        author: userEmail,
      }),
    });
    if (res.ok) {
      flash(repEditId ? 'Match report updated!' : 'Match report published!');
      resetReportForm();
      await loadAll();
    } else {
      flash('Error publishing report');
    }
  };

  const handleSaveAccessUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: accEmail, name: accName, role: accRole }),
    });
    if (res.ok) {
      setAccEmail('');
      setAccName('');
      flash('User access saved!');
      await loadAll();
    } else {
      flash('Error saving user access');
    }
  };

  const resetReportForm = () => {
    setRepEditId(null);
    setRepTitle('');
    setRepEventId('');
    setRepSummary('');
    setRepBody('');
  };

  const startEditReport = (r: { id: number; event_id?: number | null; title: string; summary?: string; body_markdown?: string }) => {
    setRepEditId(r.id);
    setRepTitle(r.title || '');
    setRepEventId(r.event_id ? String(r.event_id) : '');
    setRepSummary(r.summary || '');
    setRepBody(r.body_markdown || '');
  };

  const handleDeleteReport = async (id: number, title: string) => {
    if (!window.confirm(`Delete match report "${title}"? This cannot be undone.`)) return;
    const res = await fetch('/api/admin/reports', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      if (repEditId === id) resetReportForm();
      flash('Match report deleted.');
      await loadAll();
    } else {
      flash('Error deleting report');
    }
  };

  const handleRevokeAccessUser = async (email: string) => {
    if (!window.confirm(`Revoke access for ${email} and immediately sign them out?`)) return;
    const res = await fetch('/api/admin/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      flash(`Removed ${email} and ended their active sessions.`);
      await loadAll();
    }
  };

  const tabClass = (t: Tab) =>
    `touch-target inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition ${
      tab === t
        ? 'text-neutral-900 shadow-sm'
        : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="club-heading text-3xl font-bold" style={{ color: 'var(--club-primary)' }}>
            Club Admin Dashboard
          </h1>
          <p className="text-xs text-neutral-500">Signed in as {userEmail}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('fixtures')}
            className={tabClass('fixtures')}
            style={tab === 'fixtures' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <Calendar size={16} /> Fixtures
          </button>
          <button
            type="button"
            onClick={() => setTab('teams')}
            className={tabClass('teams')}
            style={tab === 'teams' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <MapPin size={16} /> Teams &amp; Venues
          </button>
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={tabClass('roster')}
            style={tab === 'roster' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <Users size={16} /> Roster &amp; Access
          </button>
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setTab('signups')}
              className={tabClass('signups')}
              style={tab === 'signups' ? { backgroundColor: 'var(--club-accent)' } : undefined}
            >
              <UserPlus size={16} /> Sign-Ups
              {pendingSignups.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-red-600 text-white">
                  {pendingSignups.length}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('boxscores')}
            className={tabClass('boxscores')}
            style={tab === 'boxscores' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <ClipboardList size={16} /> Box Scores
          </button>
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={tabClass('reports')}
            style={tab === 'reports' ? { backgroundColor: 'var(--club-accent)' } : undefined}
          >
            <FileText size={16} /> Reports
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm font-medium ${
            notice.toLowerCase().includes('error') || notice.toLowerCase().includes('failed')
              ? 'border-red-300 bg-red-50 text-red-900'
              : 'border-emerald-300 bg-emerald-50 text-emerald-900'
          }`}
        >
          {notice}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-6 text-sm text-neutral-500">
          Loading club database...
        </div>
      ) : (
        <>
          {tab === 'fixtures' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleCreateEvent} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                    {evEditId ? 'Edit Fixture or Training' : 'Add Fixture or Training'}
                  </h2>
                  {evEditId && (
                    <button
                      type="button"
                      onClick={resetEventForm}
                      className="px-2.5 py-1 rounded-lg border border-neutral-300 text-xs font-semibold"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className={`grid gap-3 ${evType === 'training' ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">Season</label>
                    <select value={evSeasonId} onChange={(e) => setEvSeasonId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      {seasons.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">Type</label>
                    <select value={evType} onChange={(e) => setEvType(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      <option value="match">Match</option>
                      <option value="training">Training</option>
                      <option value="tournament">Tournament</option>
                    </select>
                  </div>
                  {evType !== 'training' && (
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">Club Team</label>
                      <select value={evTeamId} onChange={(e) => setEvTeamId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                        {clubTeamsList.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {evType !== 'training' && (
                  <div className="grid grid-cols-3 gap-3 items-end">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                        Opposing Team
                      </label>
                      <select
                        value={evOppTeamId}
                        onChange={(e) => setEvOppTeamId(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                      >
                        <option value="">-- Select opponent --</option>
                        {opponentTeamsList.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}{t.home_venue ? ` (${t.home_venue})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                        Home / Away
                      </label>
                      <div className="grid grid-cols-2 rounded-lg border border-neutral-300 overflow-hidden text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setEvIsHome(1)}
                          className={`py-2 ${evIsHome === 1 ? 'text-white' : 'bg-white text-neutral-700'}`}
                          style={evIsHome === 1 ? { backgroundColor: 'var(--club-primary)' } : undefined}
                        >
                          Home
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvIsHome(0)}
                          className={`py-2 ${evIsHome === 0 ? 'text-white' : 'bg-white text-neutral-700'}`}
                          style={evIsHome === 0 ? { backgroundColor: 'var(--club-primary)' } : undefined}
                        >
                          Away
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                    Title (optional - auto-built if blank)
                  </label>
                  <input
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder={`Auto: ${autoTitlePreview}`}
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                      Venue (auto-selected from Home/Away)
                    </label>
                    <select
                      value={evVenueId}
                      onChange={(e) => {
                        const vid = e.target.value;
                        setEvVenueId(vid);
                        const vObj = venues.find((v) => String(v.id) === vid);
                        setEvVenue(vObj ? vObj.name : '');
                      }}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm mb-1.5"
                    >
                      <option value="">-- Custom / one-off venue --</option>
                      {venues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}{v.map_url ? ' (Map)' : ''}
                        </option>
                      ))}
                    </select>
                    {!evVenueId && (
                      <input
                        value={evVenue}
                        onChange={(e) => setEvVenue(e.target.value)}
                        placeholder="Custom venue name"
                        className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                      Date (YYYY-MM-DD) &amp; Time (24h)
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      <input
                        type="text"
                        required
                        pattern="\d{4}-\d{2}-\d{2}"
                        title="Use YYYY-MM-DD format (e.g. 2027-01-25)"
                        value={evDate}
                        onChange={(e) => setEvDate(e.target.value)}
                        placeholder="YYYY-MM-DD"
                        className="col-span-3 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
                      />
                      <input
                        type="text"
                        required
                        pattern="\d{2}:\d{2}"
                        title="Use 24-hour HH:MM format (e.g. 19:00)"
                        value={evTime}
                        onChange={(e) => setEvTime(e.target.value)}
                        placeholder="19:00"
                        className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className={`grid gap-3 ${evType === 'training' ? 'grid-cols-1' : 'grid-cols-3'}`}>
                  <select value={evStatus} onChange={(e) => setEvStatus(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                    <option value="scheduled">Scheduled</option>
                    <option value="completed">Completed</option>
                    <option value="postponed">Postponed</option>
                  </select>
                  {evType !== 'training' && (
                    <>
                      <input type="number" value={evRunsFor} onChange={(e) => setEvRunsFor(e.target.value)} placeholder="Runs For" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                      <input type="number" value={evRunsAgainst} onChange={(e) => setEvRunsAgainst(e.target.value)} placeholder="Runs Against" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                    </>
                  )}
                </div>
                <button type="submit" className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2" style={{ backgroundColor: 'var(--club-primary)' }}>
                  {evEditId ? <><Save size={16} /> Update Fixture</> : <><Plus size={16} /> Save Fixture</>}
                </button>
              </form>

              <div className="bg-white rounded-xl border border-neutral-200 p-6">
                <h2 className="club-heading text-xl font-bold mb-1" style={{ color: 'var(--club-primary)' }}>
                  Recent Events ({events.length})
                </h2>
                <p className="text-xs text-neutral-500 mb-3">
                  Click the pencil icon on any fixture to edit its teams, venue, date, status, or final score.
                </p>
                <ul className="divide-y divide-neutral-200 max-h-[520px] overflow-y-auto text-sm">
                  {events.map((ev) => (
                    <li
                      key={ev.id}
                      className={`py-2.5 px-1.5 rounded flex items-center justify-between gap-2 ${
                        evEditId === ev.id ? 'bg-emerald-50' : 'hover:bg-neutral-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{ev.title}</div>
                        <div className="text-xs text-neutral-500 truncate">
                          {ev.start_time.slice(0, 10)} · {ev.venue || 'TBC'}
                          {ev.runs_for !== null && ev.runs_against !== null ? ` · ${ev.runs_for}-${ev.runs_against}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] uppercase font-bold text-neutral-600">{ev.status}</span>
                        <button
                          type="button"
                          onClick={() => startEditEvent(ev)}
                          className="p-1.5 rounded hover:bg-neutral-200 text-neutral-700"
                          title="Edit fixture"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev)}
                          className="p-1.5 rounded hover:bg-red-100 text-neutral-400 hover:text-red-700"
                          title="Delete fixture"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === 'teams' && (
            <div className="space-y-8">
              {/* Standalone Venues Registry */}
              <div className="grid gap-6 lg:grid-cols-3">
                <form onSubmit={handleSaveVenue} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                  <div>
                    <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                      {vnEditId ? 'Edit Venue' : 'Add Shared Venue'}
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Add a pitch once and share it across multiple teams or neutral-site games.
                    </p>
                  </div>
                  <input
                    required
                    value={vnName}
                    onChange={(e) => setVnName(e.target.value)}
                    placeholder="Venue Name (e.g. Tymon Park, Navan Racecourse)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="url"
                    value={vnMapUrl}
                    onChange={(e) => setVnMapUrl(e.target.value)}
                    placeholder="Google Maps / Pin URL (https://maps.google.com/...)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <textarea
                    rows={3}
                    value={vnNotes}
                    onChange={(e) => setVnNotes(e.target.value)}
                    placeholder="Parking & pitch access notes (e.g. Park at north car park, Pitch 2 behind the pavilion...)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2"
                      style={{ backgroundColor: 'var(--club-primary)' }}
                    >
                      <Save size={16} /> {vnEditId ? 'Update Venue' : 'Add Venue'}
                    </button>
                    {vnEditId && (
                      <button
                        type="button"
                        onClick={() => {
                          setVnEditId(null);
                          setVnName('');
                          setVnMapUrl('');
                          setVnNotes('');
                        }}
                        className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-2 bg-white rounded-xl border border-neutral-200 p-6">
                  <h2 className="club-heading text-xl font-bold mb-3" style={{ color: 'var(--club-primary)' }}>
                    Venues &amp; Pitches ({venues.length})
                  </h2>
                  <p className="text-xs text-neutral-500 mb-3">
                    Google Maps links and parking notes saved here automatically appear on fixture pages, team pages, RSVP cards, and calendar (.ics) feeds.
                  </p>
                  <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500">
                          <th className="py-2">Venue</th>
                          <th className="py-2">Map &amp; Access Notes</th>
                          <th className="py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {venues.map((v) => {
                          const teamCount = teams.filter((t) => t.home_venue_id === v.id).length;
                          return (
                            <tr key={v.id} className="hover:bg-neutral-50">
                              <td className="py-2 font-semibold align-top">
                                <div>{v.name}</div>
                                {teamCount > 0 && (
                                  <div className="text-[11px] font-normal text-neutral-500">
                                    Home for {teamCount} team{teamCount === 1 ? '' : 's'}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 text-xs align-top">
                                <div className="space-y-1">
                                  {v.map_url ? (
                                    <a
                                      href={v.map_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-block px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[11px] font-bold hover:underline"
                                    >
                                      Open Map Pin ↗
                                    </a>
                                  ) : (
                                    <span className="text-amber-700 italic">No map link</span>
                                  )}
                                  {v.notes && (
                                    <p className="text-neutral-600 whitespace-pre-line line-clamp-2">{v.notes}</p>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 text-right align-top whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => startEditVenue(v)}
                                  className="p-1.5 rounded hover:bg-neutral-200 text-neutral-700"
                                  title="Edit venue"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVenue(v.id)}
                                  className="p-1.5 rounded hover:bg-red-100 text-neutral-400 hover:text-red-700 ml-1"
                                  title="Delete venue"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Club & Opposing Teams */}
              <div className="grid gap-6 lg:grid-cols-3">
                <form onSubmit={handleSaveTeam} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                  <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                    {tmEditId ? 'Edit Team' : 'Add Opposing Team'}
                  </h2>
                  <input
                    required
                    value={tmName}
                    onChange={(e) => setTmName(e.target.value)}
                    placeholder="Team Name (e.g. Ashbourne Comets)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={tmDiv}
                    onChange={(e) => setTmDiv(e.target.value)}
                    placeholder="Division (e.g. Softball Leinster Division 3)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                      Default Home Venue
                    </label>
                    <select
                      value={tmVenueId}
                      onChange={(e) => {
                        const vid = e.target.value;
                        setTmVenueId(vid);
                        const vObj = venues.find((v) => String(v.id) === vid);
                        setTmVenue(vObj ? vObj.name : '');
                      }}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    >
                      <option value="">-- Select from Venues above --</option>
                      {venues.map((v) => (
                        <option key={v.id} value={v.id}>{v.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase text-neutral-500">Team Logo</span>
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-100">
                        <Upload size={13} />
                        {uploadingLogo ? 'Uploading...' : 'Upload Image'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          disabled={uploadingLogo}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-3">
                      {tmLogoUrl ? (
                        <img
                          src={tmLogoUrl}
                          alt={tmName || 'Team logo preview'}
                          className="h-12 w-12 rounded-lg border border-neutral-200 bg-white object-contain p-1 shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-lg border border-dashed border-neutral-300 bg-white flex items-center justify-center text-[10px] text-neutral-400 shrink-0">
                          No logo
                        </div>
                      )}
                      <input
                        value={tmLogoUrl}
                        onChange={(e) => setTmLogoUrl(e.target.value)}
                        placeholder="/media/teams/... or https://..."
                        className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700">
                    <input
                      type="checkbox"
                      checked={tmIsClub}
                      onChange={(e) => setTmIsClub(e.target.checked)}
                    />
                    This is one of our own club teams
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2"
                      style={{ backgroundColor: 'var(--club-primary)' }}
                    >
                      <Save size={16} /> {tmEditId ? 'Update Team' : 'Add Team'}
                    </button>
                    {tmEditId && (
                      <button
                        type="button"
                        onClick={() => {
                          setTmEditId(null);
                          setTmName('');
                          setTmDiv('');
                          setTmVenueId('');
                          setTmVenue('');
                          setTmMapUrl('');
                          setTmVenueNotes('');
                          setTmLogoUrl('');
                          setTmIsClub(false);
                        }}
                        className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-2 bg-white rounded-xl border border-neutral-200 p-6">
                  <h2 className="club-heading text-xl font-bold mb-3" style={{ color: 'var(--club-primary)' }}>
                    Club &amp; Opposing Teams ({teams.length})
                  </h2>
                  <p className="text-xs text-neutral-500 mb-3">
                    Link each team to its default home venue from the Venues table above.
                  </p>
                  <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500">
                          <th className="py-2">Team</th>
                          <th className="py-2">Division</th>
                          <th className="py-2">Default Home Venue</th>
                          <th className="py-2 text-right">Edit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {teams.map((t) => {
                          const linkedVenue = venues.find((v) => v.id === t.home_venue_id);
                          const displayVenue = linkedVenue?.name || t.home_venue;
                          const displayMap = linkedVenue?.map_url || t.home_venue_map_url;
                          const displayNotes = linkedVenue?.notes || t.home_venue_notes;
                          return (
                            <tr key={t.id} className="hover:bg-neutral-50">
                              <td className="py-2 font-semibold">
                                <div className="flex items-center gap-2.5">
                                  {t.logo_url ? (
                                    <img
                                      src={t.logo_url}
                                      alt={t.name}
                                      className="h-8 w-8 rounded border border-neutral-200 bg-white object-contain p-0.5 shrink-0"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <span className="h-8 w-8 rounded border border-dashed border-neutral-300 bg-neutral-50 flex items-center justify-center text-[10px] font-bold text-neutral-400 shrink-0">
                                      {t.name.slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                  <span>
                                    {t.name}
                                    {t.is_club_team === 1 && (
                                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase">
                                        Club
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 text-xs text-neutral-600">{t.division || '-'}</td>
                              <td className="py-2 text-xs">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    {displayVenue ? (
                                      <span className="font-medium text-neutral-800">{displayVenue}</span>
                                    ) : (
                                      <span className="text-amber-700 italic">Not set</span>
                                    )}
                                    {displayMap && (
                                      <a
                                        href={displayMap}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-bold hover:underline"
                                      >
                                        Map
                                      </a>
                                    )}
                                  </div>
                                  {displayNotes && (
                                    <p className="text-[11px] text-neutral-500 line-clamp-1">{displayNotes}</p>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => startEditTeam(t)}
                                  className="p-1.5 rounded hover:bg-neutral-200 text-neutral-700"
                                  title="Edit team, logo & venue"
                                >
                                  <Pencil size={14} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'roster' && (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2 items-start">
                <form onSubmit={handleSavePlayer} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                      {plEditId ? `Edit Player: ${plDisplay || plFirst}` : 'Add Player'}
                    </h2>
                    {plEditId && (
                      <button
                        type="button"
                        onClick={resetPlayerForm}
                        className="px-2.5 py-1 rounded-lg border border-neutral-300 text-xs font-semibold"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input required value={plFirst} onChange={(e) => setPlFirst(e.target.value)} placeholder="First Name" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                    <input value={plLast} onChange={(e) => setPlLast(e.target.value)} placeholder="Last Name" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                  </div>

                  <input
                    value={plDisplay}
                    onChange={(e) => setPlDisplay(e.target.value)}
                    placeholder="Public Display Name (optional, defaults to First + Last)"
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                      Player Email (for Google / GitHub sign-in, hidden from public)
                    </label>
                    <input
                      type="email"
                      value={plEmail}
                      onChange={(e) => setPlEmail(e.target.value)}
                      placeholder="player@gmail.com (grants Player login automatically)"
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <input value={plJersey} onChange={(e) => setPlJersey(e.target.value)} placeholder="Jersey #" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                    <select value={plGender} onChange={(e) => setPlGender(e.target.value as '' | 'M' | 'F')} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      <option value="M">Male (M)</option>
                      <option value="F">Female (F)</option>
                      <option value="">Unspecified</option>
                    </select>
                    <select value={plBallSize} onChange={(e) => setPlBallSize(e.target.value as '' | '11' | '12')} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      <option value="12">12" Ball</option>
                      <option value="11">11" Ball</option>
                      <option value="">Unspecified</option>
                    </select>
                  </div>

                  <input value={plPositions} onChange={(e) => setPlPositions(e.target.value)} placeholder="Preferred Positions (e.g. SS, 2B, CF)" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />

                  {/* Player Photo Upload */}
                  <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase text-neutral-500">Player Photo</span>
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-100">
                        <Upload size={13} />
                        {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-3">
                      {plPhotoUrl ? (
                        <img
                          src={plPhotoUrl}
                          alt={plDisplay || plFirst || 'Player photo'}
                          className="h-12 w-12 rounded-full border border-neutral-200 bg-white object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-full border border-dashed border-neutral-300 bg-white flex items-center justify-center text-[10px] text-neutral-400 shrink-0">
                          No photo
                        </div>
                      )}
                      <input
                        value={plPhotoUrl}
                        onChange={(e) => setPlPhotoUrl(e.target.value)}
                        placeholder="/media/players/... or https://..."
                        className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                      Club Awards &amp; Honors (comma-separated)
                    </label>
                    <input
                      value={plAwards}
                      onChange={(e) => setPlAwards(e.target.value)}
                      placeholder="e.g. 2025 Most Improved, 2026 Golden Glove, Captain"
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                      Player Bio (Markdown)
                    </label>
                    <textarea
                      rows={3}
                      value={plBio}
                      onChange={(e) => setPlBio(e.target.value)}
                      placeholder="Short player bio or career highlights..."
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </div>

                  {/* Website Access & Committee Role */}
                  {userRole === 'admin' && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 space-y-2.5">
                      <div className="text-[11px] font-bold uppercase text-emerald-900 flex items-center gap-1.5">
                        <ShieldCheck size={14} /> Website Access &amp; Committee Role
                      </div>
                      <p className="text-[11px] text-neutral-600">
                        Requires the player&apos;s Google or GitHub email above. Picking any Committee Position automatically grants Committee access to /admin and /captain.
                      </p>
                      <div className="flex flex-wrap gap-4 text-xs font-semibold text-neutral-800">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={plIsPlayerAccess}
                            onChange={(e) => setPlIsPlayerAccess(e.target.checked)}
                          />
                          Player (RSVP &amp; Scorekeeper)
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={plIsCaptain}
                            onChange={(e) => setPlIsCaptain(e.target.checked)}
                          />
                          Captain (Captain Hub)
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={plIsCoCaptain}
                            onChange={(e) => setPlIsCoCaptain(e.target.checked)}
                          />
                          Co-Captain / Asst. Captain
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={plIsAdmin}
                            onChange={(e) => setPlIsAdmin(e.target.checked)}
                          />
                          Admin (Full Access)
                        </label>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                          Committee Position
                        </label>
                        <select
                          value={plCommitteePos}
                          onChange={(e) => setPlCommitteePos(e.target.value)}
                          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold"
                        >
                          <option value="">None (Not on Committee)</option>
                          <option value="Chairperson">Chairperson</option>
                          <option value="Vice Chairperson">Vice Chairperson</option>
                          <option value="Secretary">Secretary</option>
                          <option value="Treasurer">Treasurer</option>
                          <option value="PRO / Social Media">PRO / Social Media</option>
                          <option value="Equipment Officer">Equipment Officer</option>
                          <option value="Child Welfare Officer">Child Welfare Officer</option>
                          <option value="Club Coach">Club Coach</option>
                          <option value="Committee Member">Committee Member</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Selective Visibility Toggles */}
                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2">
                    <div className="text-[11px] font-bold uppercase text-neutral-500">
                      Profile Visibility Controls
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 text-xs font-medium text-neutral-700">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={plIsActive} onChange={(e) => setPlIsActive(e.target.checked)} />
                        Show on Public Roster (/players)
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={plHideGames} onChange={(e) => setPlHideGames(e.target.checked)} />
                        Hide Games Played Log
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={plHideStats} onChange={(e) => setPlHideStats(e.target.checked)} />
                        Hide Stats &amp; Career Highs
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={plHideBio} onChange={(e) => setPlHideBio(e.target.checked)} />
                        Hide Bio Section
                      </label>
                    </div>
                  </div>

                  <button type="submit" className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2" style={{ backgroundColor: 'var(--club-primary)' }}>
                    {plEditId ? <><Save size={16} /> Update Player</> : <><Plus size={16} /> Add to Squad</>}
                  </button>
                </form>

                <div className="bg-white rounded-xl border border-neutral-200 p-6">
                  <h2 className="club-heading text-xl font-bold mb-1" style={{ color: 'var(--club-primary)' }}>
                    Squad Roster ({players.length})
                  </h2>
                  <p className="text-xs text-neutral-500 mb-2">
                    Click the pencil icon next to any player to edit their profile, upload a photo, set access &amp; committee roles, or assign historical seasons.
                  </p>
                  <input
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    placeholder="Search players by name, email, or role..."
                    className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs mb-3"
                  />
                  <ul className="divide-y divide-neutral-200 max-h-[580px] overflow-y-auto text-sm">
                    {players
                      .filter((p) => {
                        const q = rosterSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          p.display_name.toLowerCase().includes(q) ||
                          (p.email || '').toLowerCase().includes(q) ||
                          (p.committee_position || '').toLowerCase().includes(q)
                        );
                      })
                      .map((p) => (
                      <li key={p.id} className="py-2 flex items-center justify-between gap-2 hover:bg-neutral-50 px-1 rounded">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.photo_url ? (
                            <img src={p.photo_url} alt={p.display_name} className="h-8 w-8 rounded-full object-cover border border-neutral-200 shrink-0" loading="lazy" />
                          ) : (
                            <span className="h-8 w-8 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-[10px] font-bold text-neutral-500 shrink-0">
                              {p.jersey_number ? `#${p.jersey_number}` : p.display_name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold truncate flex flex-wrap items-center gap-1">
                              <span>{p.display_name} {p.jersey_number ? `#${p.jersey_number}` : ''}</span>
                              {p.is_admin === 1 && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold uppercase">
                                  Admin
                                </span>
                              )}
                              {p.committee_position && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 text-[10px] font-bold uppercase">
                                  {p.committee_position}
                                </span>
                              )}
                              {p.is_captain === 1 && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-bold uppercase">
                                  Captain
                                </span>
                              )}
                              {p.is_co_captain === 1 && p.is_captain !== 1 && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[10px] font-bold uppercase">
                                  Co-Captain
                                </span>
                              )}
                              {p.email && p.is_admin !== 1 && !p.committee_position && p.is_captain !== 1 && p.is_co_captain !== 1 && p.is_player_access !== 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase">
                                  Player
                                </span>
                              )}
                              {p.is_active === 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-700 text-[10px] font-bold uppercase">
                                  Hidden
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-500 truncate">
                              {p.gender || '-'} · {p.ball_size ? `${p.ball_size}"` : '-'} · {p.preferred_positions || 'Any'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEditPlayer(p)}
                          className="p-1.5 rounded hover:bg-neutral-200 text-neutral-700 shrink-0"
                          title="Edit player profile"
                        >
                          <Pencil size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Historical Seasons & Team Assignments / Squad Tags */}
              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={handleSaveRosterTag} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                  <div>
                    <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                      Season &amp; Team History / Squad Tags
                    </h2>
                    <p className="text-xs text-neutral-500 mt-1">
                      Assign a player to a historical or current season &amp; Dragons squad (e.g. 2025 Dragons Green, 2026 Dragons Gold), or tag them as Captain, Exemption, or Visitor.
                    </p>
                  </div>

                  {/* Quick Add Season Year */}
                  <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5">
                    <input
                      type="number"
                      min="1990"
                      max="2100"
                      value={newSeasonYear}
                      onChange={(e) => setNewSeasonYear(e.target.value)}
                      placeholder="Add season year (e.g. 2024 or 2027)"
                      className="flex-1 rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddSeason}
                      className="px-3 py-1.5 rounded-md text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: 'var(--club-primary)' }}
                    >
                      + Add Season
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <select value={rtSeasonId} onChange={(e) => setRtSeasonId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      {seasons.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <select value={rtTeamId} onChange={(e) => setRtTeamId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      {clubTeamsList.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <select value={rtPlayerId} onChange={(e) => setRtPlayerId(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>{p.display_name}</option>
                      ))}
                    </select>
                    <select value={rtRole} onChange={(e) => setRtRole(e.target.value as RosterTag['role'])} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                      <option value="player">Regular Squad Player</option>
                      <option value="captain">Captain</option>
                      <option value="co_captain">Co-Captain / Assistant Captain</option>
                      <option value="coach">Coach</option>
                      <option value="exemption">Exemption</option>
                      <option value="visitor">Visitor</option>
                    </select>
                  </div>
                  <button type="submit" className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2" style={{ backgroundColor: 'var(--club-primary)' }}>
                    <Save size={16} /> Save Season Assignment
                  </button>
                </form>

                <div className="bg-white rounded-xl border border-neutral-200 p-6">
                  {(() => {
                    const filteredTags = rosterTags.filter((tag) => {
                      if (rtFilterPlayerId && String(tag.player_id) !== rtFilterPlayerId) return false;
                      if (rtFilterSeasonId && String(tag.season_id) !== rtFilterSeasonId) return false;
                      return true;
                    });
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                            Saved Season &amp; Squad Assignments ({filteredTags.length}
                            {filteredTags.length !== rosterTags.length ? ` of ${rosterTags.length}` : ''})
                          </h2>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mb-3">
                          <select
                            value={rtFilterPlayerId}
                            onChange={(e) => setRtFilterPlayerId(e.target.value)}
                            className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs bg-white"
                          >
                            <option value="">All Players</option>
                            {players.map((p) => (
                              <option key={p.id} value={p.id}>{p.display_name}</option>
                            ))}
                          </select>
                          <select
                            value={rtFilterSeasonId}
                            onChange={(e) => setRtFilterSeasonId(e.target.value)}
                            className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs bg-white"
                          >
                            <option value="">All Seasons</option>
                            {seasons.map((s) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                          </select>
                        </div>
                        {filteredTags.length === 0 ? (
                          <p className="text-xs text-neutral-500">
                            {rosterTags.length === 0
                              ? "No explicit season assignments yet. Players' box score appearances still link them automatically, and cross-squad fill-ins are highlighted as Exemptions."
                              : 'No assignments match the selected filter.'}
                          </p>
                        ) : (
                          <ul className="divide-y divide-neutral-200 max-h-72 overflow-y-auto text-sm">
                            {filteredTags.map((tag) => (
                              <li key={`${tag.season_id}-${tag.team_id}-${tag.player_id}`} className="py-2 flex items-center justify-between gap-2">
                                <div>
                                  <span className="font-semibold">{tag.player_name}</span>
                                  <span className="text-xs text-neutral-500 ml-2">
                                    {tag.season_year} · {tag.team_name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-950 text-[11px] font-bold uppercase">
                                    {tag.role}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRosterTag(tag)}
                                    className="p-1 text-neutral-400 hover:text-red-600"
                                    title="Remove assignment"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* External / Non-Player Accounts (Admin Only) */}
              {userRole === 'admin' && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <form onSubmit={handleSaveAccessUser} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                    <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                      Non-Player / External Access
                    </h2>
                    <p className="text-xs text-neutral-600">
                      Grant login access to someone who is not on the playing roster (for example, a non-playing treasurer, club email, or photographer). For squad players, set their email and access checkboxes directly in their profile above.
                    </p>
                    <input
                      type="email"
                      required
                      value={accEmail}
                      onChange={(e) => setAccEmail(e.target.value)}
                      placeholder="Email address (e.g. treasurer@gmail.com)"
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                    <input
                      value={accName}
                      onChange={(e) => setAccName(e.target.value)}
                      placeholder="Name (optional)"
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                    <select
                      value={accRole}
                      onChange={(e) => setAccRole(e.target.value as 'admin' | 'committee' | 'captain' | 'player')}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold"
                    >
                      <option value="player">Player (RSVP &amp; Live Scorekeeper)</option>
                      <option value="captain">Captain (Captain Hub, Box Scores &amp; RSVP)</option>
                      <option value="committee">Committee (Fixtures, Roster, Box Scores, Reports &amp; Captain)</option>
                      <option value="admin">Admin (Full Access + Manage User Access)</option>
                    </select>
                    <button
                      type="submit"
                      className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2"
                      style={{ backgroundColor: 'var(--club-primary)' }}
                    >
                      <Plus size={16} /> Add / Update External Account
                    </button>
                  </form>

                  <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                    <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                      Super Admins &amp; External Accounts
                    </h2>
                    <div>
                      <div className="text-xs font-bold uppercase text-neutral-500 mb-1">
                        Bootstrap Super Admins (club.config.json)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {configAdmins.map((em) => (
                          <span key={em} className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-950 text-xs font-bold">
                            {em} (admin)
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-bold uppercase text-neutral-500 mb-2">
                        External Allowlist ({accessUsers.length})
                      </div>
                      {accessUsers.length === 0 ? (
                        <p className="text-xs text-neutral-500">
                          No external non-player accounts added. Roster players with emails &amp; roles above sign in automatically.
                        </p>
                      ) : (
                        <ul className="divide-y divide-neutral-200 text-sm">
                          {accessUsers.map((u) => (
                            <li key={u.email} className="py-2.5 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-semibold">{u.email}</div>
                                <div className="text-xs text-neutral-500">
                                  {u.name ? `${u.name} · ` : ''}
                                  <span className="uppercase font-bold text-neutral-700">{u.role}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRevokeAccessUser(u.email)}
                                className="p-2 rounded text-red-700 hover:bg-red-50"
                                title="Revoke access"
                              >
                                <Trash2 size={15} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'boxscores' && (
            <BoxScoreEditor
              events={events}
              players={players}
              selectedEventId={selectedEventId}
              onSelectEventId={setSelectedEventId}
              showEventSelector={true}
              onSaved={(msg) => {
                flash(msg);
                loadAll();
              }}
            />
          )}

          {tab === 'reports' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={handlePublishReport} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                    {repEditId ? 'Edit Match Report' : 'Publish Match Report'}
                  </h2>
                  {repEditId && (
                    <button
                      type="button"
                      onClick={resetReportForm}
                      className="text-xs font-bold text-neutral-500 underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <input required value={repTitle} onChange={(e) => setRepTitle(e.target.value)} placeholder="Headline" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                <select value={repEventId} onChange={(e) => setRepEventId(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                  <option value="">Link to fixture (optional)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.start_time.slice(0, 10)} - {ev.title}</option>
                  ))}
                </select>
                <input value={repSummary} onChange={(e) => setRepSummary(e.target.value)} placeholder="Short summary" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
                <textarea required rows={8} value={repBody} onChange={(e) => setRepBody(e.target.value)} placeholder="Write match report in Markdown..." className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
                <button type="submit" className="touch-target px-5 py-2.5 rounded-lg text-white font-bold text-sm inline-flex items-center gap-2" style={{ backgroundColor: 'var(--club-primary)' }}>
                  <Save size={16} /> {repEditId ? 'Update Report' : 'Publish Report'}
                </button>
              </form>

              <div className="bg-white rounded-xl border border-neutral-200 p-6">
                <h2 className="club-heading text-xl font-bold mb-3" style={{ color: 'var(--club-primary)' }}>
                  Published Reports ({reports.length})
                </h2>
                <ul className="divide-y divide-neutral-200 max-h-96 overflow-y-auto text-sm">
                  {reports.map((r) => (
                    <li key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <a href={`/reports/${r.slug}`} className="font-semibold hover:underline block truncate">{r.title}</a>
                        <div className="text-xs text-neutral-500">{r.published_at.slice(0, 10)}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditReport(r)}
                          className="p-1.5 rounded hover:bg-neutral-100 text-neutral-700"
                          title="Edit report"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReport(r.id, r.title)}
                          className="p-1.5 rounded hover:bg-red-50 text-red-600"
                          title="Delete report"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === 'signups' && userRole === 'admin' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="club-heading text-xl font-bold" style={{ color: 'var(--club-primary)' }}>
                      Pending Player Sign-Ups ({pendingSignups.length})
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Approve new players (or link an existing roster player&apos;s email) and assign them to a squad such as Navan Dragons Training.
                    </p>
                  </div>
                  <a
                    href="/signup"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold underline"
                    style={{ color: 'var(--club-primary)' }}
                  >
                    Open Public Sign-Up Form ↗
                  </a>
                </div>

                {pendingSignups.length === 0 ? (
                  <p className="text-sm text-neutral-500 py-4">No pending player sign-ups right now.</p>
                ) : (
                  <div className="space-y-4">
                    {pendingSignups.map((sg) => {
                      const isBusy = processingSignupId === sg.id;
                      const linkedVal = signupLinkPlayerChoice[sg.id] || '';
                      return (
                        <div
                          key={sg.id}
                          className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-base text-neutral-900">
                                {sg.first_name} {sg.last_name}
                                {sg.display_name && sg.display_name !== `${sg.first_name} ${sg.last_name}`.trim()
                                  ? ` (${sg.display_name})`
                                  : ''}
                              </div>
                              <div className="text-xs text-neutral-600 font-mono">{sg.email}</div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 uppercase">
                                {sg.experience_level.replace('_', ' ')}
                              </span>
                              {sg.ball_size && (
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                                  {sg.ball_size}&quot; Ball
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-neutral-200 text-neutral-700">
                                {sg.created_at.slice(0, 10)}
                              </span>
                            </div>
                          </div>

                          {(sg.preferred_positions || sg.notes) && (
                            <div className="text-xs text-neutral-700 space-y-1 bg-white rounded-lg border border-neutral-200 p-2.5">
                              {sg.preferred_positions && (
                                <div>
                                  <span className="font-bold">Positions:</span> {sg.preferred_positions}
                                </div>
                              )}
                              {sg.notes && (
                                <div>
                                  <span className="font-bold">Notes:</span> {sg.notes}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                                Roster Action
                              </label>
                              <select
                                value={linkedVal}
                                onChange={(e) =>
                                  setSignupLinkPlayerChoice((prev) => ({ ...prev, [sg.id]: e.target.value }))
                                }
                                className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs font-semibold"
                              >
                                <option value="">+ Create New Player</option>
                                {players
                                  .filter((p) => p.is_active === 1)
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      Link to: {p.first_name} {p.last_name} ({p.display_name})
                                      {p.email ? ' [has email]' : ''}
                                    </option>
                                  ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                                Assign to Team
                              </label>
                              <select
                                value={signupTeamChoice[sg.id] ?? ''}
                                onChange={(e) =>
                                  setSignupTeamChoice((prev) => ({ ...prev, [sg.id]: e.target.value }))
                                }
                                className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs font-semibold"
                              >
                                <option value="">No team assignment yet</option>
                                {clubTeamsList.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold uppercase text-neutral-500 mb-1">
                                Season
                              </label>
                              <select
                                value={signupSeasonChoice[sg.id] ?? ''}
                                onChange={(e) =>
                                  setSignupSeasonChoice((prev) => ({ ...prev, [sg.id]: e.target.value }))
                                }
                                className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs font-semibold"
                              >
                                {seasons.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReviewSignup(sg.id, 'approve')}
                              className="touch-target px-4 py-2 rounded-lg text-xs font-extrabold text-white inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50"
                              style={{ backgroundColor: 'var(--club-primary)' }}
                            >
                              <Check size={15} /> {linkedVal ? 'Link & Approve Player' : 'Approve & Add Player'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReviewSignup(sg.id, 'reject')}
                              className="touch-target px-4 py-2 rounded-lg text-xs font-bold text-red-700 bg-red-50 border border-red-200 inline-flex items-center gap-1.5 hover:bg-red-100 disabled:opacity-50"
                            >
                              <X size={15} /> Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {reviewedSignups.length > 0 && (
                <div className="bg-white rounded-xl border border-neutral-200 p-6">
                  <h3 className="club-heading text-lg font-bold mb-3" style={{ color: 'var(--club-primary)' }}>
                    Recent Sign-Up History ({reviewedSignups.length})
                  </h3>
                  <ul className="divide-y divide-neutral-200 text-xs max-h-80 overflow-y-auto">
                    {reviewedSignups.map((sg) => (
                      <li key={sg.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-neutral-900">
                            {sg.first_name} {sg.last_name}
                          </span>{' '}
                          <span className="text-neutral-500 font-mono">({sg.email})</span>
                          {sg.assigned_team_name && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold">
                              {sg.assigned_team_name}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded font-bold uppercase ${
                              sg.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {sg.status}
                          </span>
                          <span className="text-neutral-400">
                            {sg.reviewed_at ? sg.reviewed_at.slice(0, 10) : sg.created_at.slice(0, 10)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

        </>
      )}
    </div>
  );
}
