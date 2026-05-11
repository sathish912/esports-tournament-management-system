import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Settings, Plus, Swords, Trophy, Gamepad2 } from 'lucide-react';
import { getApiErrorMessage } from '../utils/apiError';

const AdminDashboard = () => {
  const [tournaments, setTournaments] = useState([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState('');
  const [registrations, setRegistrations] = useState([]);
  const [users, setUsers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [registrationSearch, setRegistrationSearch] = useState('');
  const [registrationStatusFilter, setRegistrationStatusFilter] = useState('all');
  const [registrationSort, setRegistrationSort] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [newTourney, setNewTourney] = useState({
    name: '',
    game: '',
    max_players: 16,
    start_date: new Date().toISOString().slice(0, 16),
    rules: '',
  });
  const [allMatches, setAllMatches] = useState([]);
  const [leaderboardRows, setLeaderboardRows] = useState([]);
  const [playerAdjustments, setPlayerAdjustments] = useState({});
  const [newMatch, setNewMatch] = useState({
    player1_id: '',
    player2_id: '',
    scheduled_at: new Date().toISOString().slice(0, 16),
  });
  const [globalNewMatch, setGlobalNewMatch] = useState({
    tournament_id: '',
    player1_id: '',
    player2_id: '',
    scheduled_at: new Date().toISOString().slice(0, 16),
    score1: 0,
    score2: 0,
    winner_id: '',
  });

  useEffect(() => {
    fetchData();
    
    const ws = new WebSocket('ws://localhost:8000/ws');
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'MATCH_UPDATED') {
        fetchData();
        if (selectedTournamentId) {
          fetchMatches(selectedTournamentId);
        }
      }
    };
    return () => ws.close();
  }, [selectedTournamentId]);

  useEffect(() => {
    if (selectedTournamentId) {
      fetchRegistrations(selectedTournamentId);
      fetchMatches(selectedTournamentId);
    } else {
      setRegistrations([]);
      setMatches([]);
    }
  }, [selectedTournamentId]);

  const fetchData = async () => {
    try {
      const [tournamentsRes, usersRes, matchesRes, leaderboardRes] = await Promise.all([
        axios.get('http://localhost:8000/tournaments/'),
        axios.get('http://localhost:8000/users'),
        axios.get('http://localhost:8000/matches/'),
        axios.get('http://localhost:8000/leaderboard/'),
      ]);
      setTournaments(tournamentsRes.data);
      setUsers(usersRes.data.filter((user) => user.role === 'player'));
      setAllMatches(matchesRes.data);
      setLeaderboardRows(leaderboardRes.data);
      const nextAdjustments = {};
      leaderboardRes.data.forEach((row) => {
        nextAdjustments[row.user_id] = row.bonus_points ?? 0;
      });
      setPlayerAdjustments(nextAdjustments);
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveGlobalMatchResult = async (matchId, score1, score2, winnerId) => {
    try {
      await axios.patch(`http://localhost:8000/matches/${matchId}/result`, {
        score1: Number(score1),
        score2: Number(score2),
        winner_id: Number(winnerId),
      });
      fetchData();
      if (selectedTournamentId) {
        fetchMatches(selectedTournamentId);
      }
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to update result'));
    }
  };

  const handleSavePlayerPoints = async (userId) => {
    try {
      await axios.patch(`http://localhost:8000/users/${userId}/stats`, {
        bonus_points: Number(playerAdjustments[userId] || 0),
      });
      fetchData();
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to update player points'));
    }
  };

  const fetchRegistrations = async (tournamentId) => {
    try {
      const response = await axios.get(`http://localhost:8000/tournaments/${tournamentId}/registrations`);
      setRegistrations(response.data);
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to fetch registrations'));
    }
  };

  const fetchMatches = async (tournamentId) => {
    try {
      const response = await axios.get(`http://localhost:8000/matches?tournament_id=${tournamentId}`);
      setMatches(response.data);
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to fetch matches'));
    }
  };

  const handleCreateTournament = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:8000/tournaments/', newTourney);
      setNewTourney({ name: '', game: '', max_players: 16, start_date: new Date().toISOString().slice(0, 16), rules: '' });
      fetchData();
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to create tournament'));
    }
  };

  const handleCreateGlobalMatch = async (e) => {
    e.preventDefault();
    if (!globalNewMatch.tournament_id) return alert('Please select a tournament');
    if (!globalNewMatch.player1_id || !globalNewMatch.player2_id) return alert('Please select both players');
    try {
      const matchRes = await axios.post('http://localhost:8000/matches/', {
        tournament_id: parseInt(globalNewMatch.tournament_id),
        player1_id: parseInt(globalNewMatch.player1_id),
        player2_id: parseInt(globalNewMatch.player2_id),
        scheduled_at: globalNewMatch.scheduled_at,
      });

      if (globalNewMatch.winner_id) {
        await axios.patch(`http://localhost:8000/matches/${matchRes.data.id}/result`, {
          score1: Number(globalNewMatch.score1),
          score2: Number(globalNewMatch.score2),
          winner_id: Number(globalNewMatch.winner_id),
        });
      }

      setGlobalNewMatch({ 
        tournament_id: '', 
        player1_id: '', 
        player2_id: '', 
        scheduled_at: new Date().toISOString().slice(0, 16),
        score1: 0,
        score2: 0,
        winner_id: ''
      });
      fetchData();
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to create match or save result'));
    }
  };

  const handleDelete = async (id) => {
    if(window.confirm('Are you sure you want to delete this tournament?')) {
      try {
        await axios.delete(`http://localhost:8000/tournaments/${id}`);
        if (String(id) === String(selectedTournamentId)) setSelectedTournamentId('');
        fetchData();
      } catch (error) {
        alert(getApiErrorMessage(error, 'Failed to delete tournament'));
      }
    }
  };

  const handleUpdateTournamentStatus = async (id, status) => {
    try {
      await axios.patch(`http://localhost:8000/tournaments/${id}`, { status });
      fetchData();
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to update status'));
    }
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    if (!selectedTournamentId) return;
    try {
      await axios.post('http://localhost:8000/matches/', {
        tournament_id: Number(selectedTournamentId),
        player1_id: Number(newMatch.player1_id),
        player2_id: Number(newMatch.player2_id),
        scheduled_at: newMatch.scheduled_at,
      });
      setNewMatch({ player1_id: '', player2_id: '', scheduled_at: new Date().toISOString().slice(0, 16) });
      fetchMatches(selectedTournamentId);
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to create match'));
    }
  };

  const handleSaveResult = async (matchId, score1, score2, winnerId) => {
    try {
      await axios.patch(`http://localhost:8000/matches/${matchId}/result`, {
        score1: Number(score1),
        score2: Number(score2),
        winner_id: Number(winnerId),
      });
      fetchMatches(selectedTournamentId);
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to update result'));
    }
  };

  const handleReviewRegistration = async (registrationId, status) => {
    const reason = status === 'rejected'
      ? window.prompt('Optional rejection reason:', '') || null
      : null;
    try {
      await axios.patch(
        `http://localhost:8000/tournaments/${selectedTournamentId}/registrations/${registrationId}`,
        { status, reason }
      );
      await fetchRegistrations(selectedTournamentId);
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to update registration status'));
    }
  };

  const handleGenerateBracket = async () => {
    if (!selectedTournamentId) return;
    if (!window.confirm('Generate bracket using approved players?')) return;
    try {
      await axios.post(`http://localhost:8000/matches/tournaments/${selectedTournamentId}/generate-bracket`);
      await fetchMatches(selectedTournamentId);
      await fetchData();
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to generate bracket'));
    }
  };

  const filteredRegistrations = registrations
    .filter((registration) => {
      const user = users.find((player) => player.id === registration.user_id);
      const name = user?.name?.toLowerCase() || '';
      const email = user?.email?.toLowerCase() || '';
      const searchValue = registrationSearch.toLowerCase();
      const matchesSearch = !searchValue || name.includes(searchValue) || email.includes(searchValue);
      const matchesStatus = registrationStatusFilter === 'all' || registration.status === registrationStatusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const aTime = new Date(a.created_at).getTime();
      const bTime = new Date(b.created_at).getTime();
      return registrationSort === 'latest' ? bTime - aTime : aTime - bTime;
    });

  const approvedRegistrations = registrations.filter((registration) => registration.status === 'approved');

  if (loading) return <div className="flex justify-center mt-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div></div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold flex items-center"><Settings className="mr-3 text-gray-400" /> Admin Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Create Tournament Form */}
        <div className="glass-panel p-6 lg:col-span-1">
          <h2 className="text-xl font-semibold mb-6 flex items-center"><Plus className="mr-2 text-indigo-400" /> Create Tournament</h2>
          <form onSubmit={handleCreateTournament} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Name</label>
              <input type="text" required value={newTourney.name} onChange={e => setNewTourney({...newTourney, name: e.target.value})} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Game</label>
              <select required value={newTourney.game} onChange={e => setNewTourney({...newTourney, game: e.target.value})} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white">
                <option value="">Select Game</option>
                <option value="BGMI">BGMI</option>
                <option value="Valorant">Valorant</option>
                <option value="League of Legends">League of Legends</option>
                <option value="Counter Strike">Counter Strike</option>
                <option value="Apex Legends">Apex Legends</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Max Players</label>
              <input type="number" required min="2" value={newTourney.max_players} onChange={e => setNewTourney({...newTourney, max_players: parseInt(e.target.value)})} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Start Date</label>
              <input type="datetime-local" required value={newTourney.start_date} onChange={e => setNewTourney({...newTourney, start_date: e.target.value})} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Rules</label>
              <textarea value={newTourney.rules} onChange={e => setNewTourney({...newTourney, rules: e.target.value})} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white" rows="3" placeholder="Max rounds, map rotation, tie-breaker rules..." />
            </div>
            <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 rounded transition">
              Create Tournament
            </button>
          </form>
        </div>

        {/* Manage Tournaments */}
        <div className="glass-panel p-6 lg:col-span-2">
          <h2 className="text-xl font-semibold mb-6 flex items-center"><Swords className="mr-2 text-red-400" /> Manage Tournaments</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-700 text-gray-400 text-sm">
                  <th className="pb-3">Name</th>
                  <th className="pb-3">Game</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Players</th>
                  <th className="pb-3">Actions</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {tournaments.map(t => (
                  <tr key={t.id} className="border-b border-gray-800 hover:bg-gray-800/30 transition">
                    <td className="py-4 font-medium">{t.name}</td>
                    <td className="py-4 text-gray-400">{t.game}</td>
                    <td className="py-4">
                      <span className={`px-2 py-1 rounded text-xs ${t.status === 'upcoming' ? 'bg-blue-500/20 text-blue-400' : t.status === 'ongoing' ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'}`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="py-4 text-gray-400">{t.max_players}</td>
                    <td className="py-4 space-x-2">
                      <button onClick={() => setSelectedTournamentId(String(t.id))} className="text-indigo-400 hover:text-indigo-300">Manage</button>
                      <button onClick={() => handleUpdateTournamentStatus(t.id, 'ongoing')} className="text-green-400 hover:text-green-300">Start</button>
                      <button onClick={() => handleUpdateTournamentStatus(t.id, 'completed')} className="text-yellow-400 hover:text-yellow-300">Complete</button>
                      <button onClick={() => handleDelete(t.id)} className="text-red-400 hover:text-red-300">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {tournaments.length === 0 && <p className="text-gray-500 mt-4 text-center">No tournaments created yet.</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Global Match Results */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center"><Gamepad2 className="mr-2 text-purple-400"/> Enter Match Results</h2>
          
          <form onSubmit={handleCreateGlobalMatch} className="mb-4 space-y-2 p-3 bg-gray-800/30 border border-gray-700/50 rounded-lg">
            <h3 className="text-sm font-medium text-gray-300">Quick Add Match</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select value={globalNewMatch.tournament_id} onChange={e => setGlobalNewMatch({...globalNewMatch, tournament_id: e.target.value})} className="bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white">
                <option value="">Select Tournament</option>
                {tournaments.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="datetime-local" value={globalNewMatch.scheduled_at} onChange={e => setGlobalNewMatch({...globalNewMatch, scheduled_at: e.target.value})} className="bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select required value={globalNewMatch.player1_id} onChange={e => setGlobalNewMatch({...globalNewMatch, player1_id: e.target.value})} className="bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white">
                <option value="">Select Player 1</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
              <select required value={globalNewMatch.player2_id} onChange={e => setGlobalNewMatch({...globalNewMatch, player2_id: e.target.value})} className="bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white">
                <option value="">Select Player 2</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <div>
                <label className="text-xs text-gray-400 block mb-1">Score 1</label>
                <input type="number" min="0" value={globalNewMatch.score1} onChange={e => setGlobalNewMatch({...globalNewMatch, score1: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">Score 2</label>
                <input type="number" min="0" value={globalNewMatch.score2} onChange={e => setGlobalNewMatch({...globalNewMatch, score2: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-gray-400 block mb-1">Winner</label>
                <select value={globalNewMatch.winner_id} onChange={e => setGlobalNewMatch({...globalNewMatch, winner_id: e.target.value})} className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm text-white">
                  <option value="">None / TBD</option>
                  {globalNewMatch.player1_id && <option value={globalNewMatch.player1_id}>Player 1</option>}
                  {globalNewMatch.player2_id && <option value={globalNewMatch.player2_id}>Player 2</option>}
                </select>
              </div>
            </div>
            <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm py-2 rounded transition mt-2">
              Add Match & Result
            </button>
          </form>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {allMatches.length > 0 ? allMatches.map((m) => {
              const p1Name = m.player1_id ? (users.find((u) => u.id === m.player1_id)?.name || `Player ${m.player1_id}`) : 'TBD';
              const p2Name = m.player2_id ? (users.find((u) => u.id === m.player2_id)?.name || `Player ${m.player2_id}`) : 'TBD';
              return (
                <GlobalMatchResultEditor key={m.id} match={m} p1Name={p1Name} p2Name={p2Name} onSave={handleSaveGlobalMatchResult} />
              );
            }) : (
              <p className="text-gray-500 text-sm">No matches available.</p>
            )}
          </div>
        </div>

        {/* Player Statistics */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center"><Trophy className="mr-2 text-yellow-400"/> Player Statistics</h2>
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {leaderboardRows.map((row) => (
              <div key={row.user_id} className="bg-gray-800/30 p-3 rounded-lg border border-gray-700/50">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">{row.name}</span>
                  <span className="text-xs text-gray-400">W: {row.wins} | Played: {row.matches_played}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">Current Points</label>
                    <div className="text-sm bg-gray-900 border border-gray-700 rounded p-2">{row.points}</div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">Bonus / Penalty</label>
                    <input
                      type="number"
                      value={playerAdjustments[row.user_id] ?? 0}
                      onChange={(e) => setPlayerAdjustments((prev) => ({ ...prev, [row.user_id]: e.target.value }))}
                      className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-sm"
                    />
                  </div>
                  <button
                    onClick={() => handleSavePlayerPoints(row.user_id)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded p-2 transition"
                  >
                    Save Points
                  </button>
                </div>
              </div>
            ))}
            {leaderboardRows.length === 0 && <p className="text-gray-500 text-sm">No player statistics available.</p>}
          </div>
        </div>
      </div>

      {selectedTournamentId && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="glass-panel p-6">
            <h2 className="text-xl font-semibold mb-4">Registered Players</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
              <input
                type="text"
                value={registrationSearch}
                onChange={(e) => setRegistrationSearch(e.target.value)}
                placeholder="Search player..."
                className="bg-gray-800 border border-gray-700 rounded p-2 text-white text-sm"
              />
              <select
                value={registrationStatusFilter}
                onChange={(e) => setRegistrationStatusFilter(e.target.value)}
                className="bg-gray-800 border border-gray-700 rounded p-2 text-white text-sm"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <select
                value={registrationSort}
                onChange={(e) => setRegistrationSort(e.target.value)}
                className="bg-gray-800 border border-gray-700 rounded p-2 text-white text-sm"
              >
                <option value="latest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
            <div className="space-y-2">
              {filteredRegistrations.map((registration) => {
                const user = users.find((player) => player.id === registration.user_id);
                return (
                  <div key={registration.id} className="bg-gray-800/40 p-3 rounded border border-gray-700">
                    <div className="flex justify-between items-center">
                      <div>
                        <div>{user?.name || `Player #${registration.user_id}`}</div>
                        <div className="text-xs text-gray-500">{user?.email || '-'}</div>
                      </div>
                      <span className="text-xs text-gray-400 capitalize">{registration.status}</span>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() => handleReviewRegistration(registration.id, 'approved')}
                        className="text-xs bg-green-600 hover:bg-green-700 px-2 py-1 rounded"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleReviewRegistration(registration.id, 'rejected')}
                        className="text-xs bg-red-600 hover:bg-red-700 px-2 py-1 rounded"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredRegistrations.length === 0 && <p className="text-gray-500 text-sm">No players match filters.</p>}
            </div>
          </div>

          <div className="glass-panel p-6">
            <h2 className="text-xl font-semibold mb-4">Create Match</h2>
            <button onClick={handleGenerateBracket} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded mb-3">
              Generate Knockout Bracket
            </button>
            <form onSubmit={handleCreateMatch} className="space-y-3">
              <select required value={newMatch.player1_id} onChange={(e) => setNewMatch({ ...newMatch, player1_id: e.target.value })} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white">
                <option value="">Select Player 1</option>
                {approvedRegistrations.map((reg) => <option key={`p1-${reg.id}`} value={reg.user_id}>{users.find((u) => u.id === reg.user_id)?.name || `Player ${reg.user_id}`}</option>)}
              </select>
              <select required value={newMatch.player2_id} onChange={(e) => setNewMatch({ ...newMatch, player2_id: e.target.value })} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white">
                <option value="">Select Player 2</option>
                {approvedRegistrations.map((reg) => <option key={`p2-${reg.id}`} value={reg.user_id}>{users.find((u) => u.id === reg.user_id)?.name || `Player ${reg.user_id}`}</option>)}
              </select>
              <input type="datetime-local" value={newMatch.scheduled_at} onChange={(e) => setNewMatch({ ...newMatch, scheduled_at: e.target.value })} className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-white" />
              <button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded">Schedule Match</button>
            </form>
          </div>
        </div>
      )}

      {selectedTournamentId && (
        <div className="glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">Match Results</h2>
          <div className="space-y-3">
            {matches.map((match) => {
              const p1Name = match.player1_id ? (users.find((u) => u.id === match.player1_id)?.name || `Player ${match.player1_id}`) : 'TBD';
              const p2Name = match.player2_id ? (users.find((u) => u.id === match.player2_id)?.name || `Player ${match.player2_id}`) : 'TBD';
              return (
                <MatchResultEditor
                  key={match.id}
                  match={match}
                  p1Name={p1Name}
                  p2Name={p2Name}
                  onSave={handleSaveResult}
                />
              );
            })}
            {matches.length === 0 && <p className="text-gray-500 text-sm">No matches scheduled.</p>}
          </div>
        </div>
      )}
    </div>
  );
};

const MatchResultEditor = ({ match, p1Name, p2Name, onSave }) => {
  const [score1, setScore1] = useState(match.score1 ?? 0);
  const [score2, setScore2] = useState(match.score2 ?? 0);
  const [winnerId, setWinnerId] = useState(match.winner_id || match.player1_id);

  return (
    <div className="bg-gray-800/30 p-4 rounded border border-gray-700">
      <div className="text-sm text-gray-400 mb-2">Match #{match.id} - {new Date(match.scheduled_at).toLocaleString()}</div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
        <span>{p1Name}</span>
        <input type="number" min="0" value={score1} onChange={(e) => setScore1(e.target.value)} className="bg-gray-900 border border-gray-700 rounded p-2" />
        <span className="text-center text-xs text-gray-500">VS</span>
        <input type="number" min="0" value={score2} onChange={(e) => setScore2(e.target.value)} className="bg-gray-900 border border-gray-700 rounded p-2" />
        <span>{p2Name}</span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <select value={winnerId} onChange={(e) => setWinnerId(e.target.value)} className="bg-gray-900 border border-gray-700 rounded p-2 text-sm">
          <option value={match.player1_id}>{p1Name}</option>
          <option value={match.player2_id}>{p2Name}</option>
        </select>
        {match.round_number && (
          <span className="text-xs text-gray-400">Round {match.round_number} | Slot {match.slot_number || '-'}</span>
        )}
        <button onClick={() => onSave(match.id, score1, score2, winnerId)} className="bg-indigo-600 hover:bg-indigo-700 px-3 py-2 rounded text-sm">
          Save Result
        </button>
      </div>
    </div>
  );
};

const GlobalMatchResultEditor = ({ match, p1Name, p2Name, onSave }) => {
  const [score1, setScore1] = useState(match.score1 ?? 0);
  const [score2, setScore2] = useState(match.score2 ?? 0);
  const [winnerId, setWinnerId] = useState(match.winner_id || match.player1_id);

  return (
    <div className="bg-gray-800/30 p-3 rounded-lg border border-gray-700/50 text-sm">
      <div className="text-xs text-gray-400 mb-2">
        Match #{match.id} | Tournament {match.tournament_id}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
        <span>{p1Name}</span>
        <input type="number" min="0" value={score1} onChange={(e) => setScore1(e.target.value)} className="bg-gray-900 border border-gray-700 rounded p-2" />
        <span className="text-center text-xs text-gray-500">VS</span>
        <input type="number" min="0" value={score2} onChange={(e) => setScore2(e.target.value)} className="bg-gray-900 border border-gray-700 rounded p-2" />
        <span>{p2Name}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 items-center">
        <select value={winnerId} onChange={(e) => setWinnerId(e.target.value)} className="bg-gray-900 border border-gray-700 rounded p-2 text-sm">
          {match.player1_id && <option value={match.player1_id}>Winner: {p1Name}</option>}
          {match.player2_id && <option value={match.player2_id}>Winner: {p2Name}</option>}
        </select>
        <button onClick={() => onSave(match.id, score1, score2, winnerId)} className="bg-indigo-600 hover:bg-indigo-700 px-3 py-2 rounded text-sm">
          Save Result
        </button>
      </div>
    </div>
  );
};

export default AdminDashboard;
