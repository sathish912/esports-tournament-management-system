import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Gamepad2, Calendar, Users, Trophy, Search, Filter } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getApiErrorMessage } from '../utils/apiError';

const Dashboard = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tournaments, setTournaments] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [myMatches, setMyMatches] = useState([]);
  const [allCompletedMatches, setAllCompletedMatches] = useState([]);
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterGame, setFilterGame] = useState('All');
  const [statusFilter, setStatusFilter] = useState('upcoming');
  const [sortBy, setSortBy] = useState('latest');

  useEffect(() => {
    fetchData();
    
    const ws = new WebSocket('ws://localhost:8000/ws');
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'MATCH_UPDATED') {
        fetchData();
      }
    };
    return () => ws.close();
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      const baseRequests = [
        axios.get('http://localhost:8000/tournaments/'),
        axios.get('http://localhost:8000/matches/')
      ];
      
      if (!isAdmin) {
        baseRequests.push(axios.get('http://localhost:8000/tournaments/user/my-tournaments'));
        baseRequests.push(axios.get('http://localhost:8000/matches/user/my-matches'));
      } else {
        baseRequests.push(axios.get('http://localhost:8000/users/'));
        baseRequests.push(axios.get('http://localhost:8000/tournaments/registrations/pending'));
      }
      
      const results = await Promise.all(baseRequests);
      setTournaments(results[0].data);
      
      const completed = results[1].data.filter(m => m.winner_id != null).sort((a,b) => new Date(b.scheduled_at) - new Date(a.scheduled_at));
      setAllCompletedMatches(completed);

      if (!isAdmin) {
        setMyRegistrations(results[2].data);
        setMyMatches(results[3].data);
      } else {
        setUsers(results[2].data);
        setPendingRegistrations(results[3].data);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (tournamentId) => {
    try {
      await axios.post(`http://localhost:8000/tournaments/${tournamentId}/register`);
      fetchData(); // Refresh data
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to register'));
    }
  };



  const filteredTournaments = useMemo(() => {
    const next = tournaments.filter(t => {
      const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGame = filterGame === 'All' || t.game === filterGame;
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      return matchesSearch && matchesGame && matchesStatus;
    });
    next.sort((a, b) => {
      if (sortBy === 'upcoming') return new Date(a.start_date) - new Date(b.start_date);
      return new Date(b.created_at || b.start_date) - new Date(a.created_at || a.start_date);
    });
    return next;
  }, [tournaments, searchQuery, filterGame, statusFilter, sortBy]);

  const registeredTournamentIds = useMemo(
    () => myRegistrations.map((registration) => registration.tournament.id),
    [myRegistrations]
  );

  const handleReviewRegistration = async (tournamentId, registrationId, status) => {
    const reason = status === 'rejected'
      ? window.prompt('Optional rejection reason:', '') || null
      : null;
    try {
      await axios.patch(
        `http://localhost:8000/tournaments/${tournamentId}/registrations/${registrationId}`,
        { status, reason }
      );
      fetchData();
    } catch (error) {
      alert(getApiErrorMessage(error, 'Failed to update registration status'));
    }
  };

  if (loading) return <div className="flex justify-center mt-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div></div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Player Dashboard</h1>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search tournaments..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-indigo-500 w-full md:w-64 transition"
            />
          </div>
          <div className="relative">
            <Filter className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <select 
              value={filterGame}
              onChange={(e) => setFilterGame(e.target.value)}
              className="pl-10 pr-8 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-indigo-500 appearance-none transition"
            >
              <option value="All">All Games</option>
              <option value="BGMI">BGMI</option>
              <option value="Valorant">Valorant</option>
              <option value="League of Legends">League of Legends</option>
              <option value="Counter Strike">Counter Strike</option>
              <option value="Apex Legends">Apex Legends</option>
            </select>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-indigo-500 transition"
          >
            <option value="all">All Status</option>
            <option value="upcoming">Upcoming</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-indigo-500 transition"
          >
            <option value="latest">Newest</option>
            <option value="upcoming">Start Date</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Available Tournaments */}
        <div className="glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center"><Gamepad2 className="mr-2 text-indigo-400"/> Available Tournaments</h2>
          <div className="space-y-4">
            {filteredTournaments.map(t => (
              <div key={t.id} className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 hover:border-indigo-500/50 transition">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg">{t.name}</h3>
                    <p className="text-sm text-gray-400">{t.game}</p>
                    <div className="flex items-center text-xs text-gray-500 mt-2 space-x-4">
                      <span className="flex items-center"><Users className="w-3 h-3 mr-1"/> Max: {t.max_players}</span>
                      <span className="flex items-center"><Calendar className="w-3 h-3 mr-1"/> {new Date(t.start_date).toLocaleDateString()}</span>
                    </div>
                  </div>
                  {registeredTournamentIds.includes(t.id) ? (
                    <span className="px-3 py-1 bg-green-500/20 text-green-400 text-sm rounded-full border border-green-500/20">Registered</span>
                  ) : isAdmin ? (
                    <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-sm rounded-full border border-blue-500/20">Admin View</span>
                  ) : (
                    <button 
                      onClick={() => handleRegister(t.id)}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg transition"
                    >
                      Join
                    </button>
                  )}
                </div>
              </div>
            ))}
            {filteredTournaments.length === 0 && (
              <p className="text-gray-500 text-sm">No upcoming tournaments match your filters.</p>
            )}
          </div>
        </div>

        <div className="space-y-8">
          {isAdmin ? (
            <>
              {/* Global Pending Approvals */}
              <div className="glass-panel p-6">
                <h2 className="text-xl font-semibold mb-4 flex items-center"><Users className="mr-2 text-blue-400"/> Pending Player Approvals</h2>
                <div className="space-y-3">
                  {pendingRegistrations.length > 0 ? pendingRegistrations.map(reg => {
                    const playerName = users.find(u => u.id === reg.user_id)?.name || `User ${reg.user_id}`;
                    const tournamentName = tournaments.find(t => t.id === reg.tournament_id)?.name || `Tournament ${reg.tournament_id}`;
                    return (
                      <div key={reg.id} className="bg-gray-800/30 p-3 rounded-lg border border-gray-700/50 text-sm flex justify-between items-center">
                        <div>
                          <div className="font-medium">{playerName}</div>
                          <div className="text-xs text-gray-400">wants to join <span className="text-indigo-400">{tournamentName}</span></div>
                        </div>
                        <div className="flex space-x-2">
                          <button onClick={() => handleReviewRegistration(reg.tournament_id, reg.id, 'approved')} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded transition text-xs">Approve</button>
                          <button onClick={() => handleReviewRegistration(reg.tournament_id, reg.id, 'rejected')} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded transition text-xs">Reject</button>
                        </div>
                      </div>
                    );
                  }) : (
                    <p className="text-gray-500 text-sm">No pending registrations across all tournaments.</p>
                  )}
                </div>
              </div>

              {/* Global Completed Matches */}
              <div className="glass-panel p-6">
                <h2 className="text-xl font-semibold mb-4 flex items-center"><Gamepad2 className="mr-2 text-purple-400"/> Global Completed Matches</h2>
                <div className="space-y-3">
                  {allCompletedMatches.length > 0 ? allCompletedMatches.map(m => (
                    <div key={m.id} className="bg-gray-800/30 p-3 rounded-lg border border-gray-700/50 text-sm">
                      <div className="flex justify-between mb-2">
                        <span className="text-gray-400">Match #{m.id}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium">{m.player1_id ? `Player ${m.player1_id}` : 'TBD'}</span>
                          <span className="text-lg font-bold text-indigo-400">{m.score1}</span>
                        </div>
                        <span className="text-gray-500 text-xs font-bold">VS</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-lg font-bold text-indigo-400">{m.score2}</span>
                          <span className="font-medium">{m.player2_id ? `Player ${m.player2_id}` : 'TBD'}</span>
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-gray-400 text-center">
                        Scheduled: {new Date(m.scheduled_at).toLocaleString()}
                      </div>
                      <div className="mt-2 pt-2 border-t border-gray-700 text-center text-xs text-green-400">
                        Winner: Player {m.winner_id}
                      </div>
                    </div>
                  )) : (
                    <p className="text-gray-500 text-sm">No completed matches available.</p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* My Tournaments */}
              <div className="glass-panel p-6">
                <h2 className="text-xl font-semibold mb-4 flex items-center"><Trophy className="mr-2 text-yellow-400"/> My Tournaments</h2>
                <div className="space-y-3">
                  {myRegistrations.map((reg) => (
                    <div key={reg.id} className="flex justify-between items-center bg-gray-800/30 p-3 rounded-lg border border-gray-700/50">
                      <div>
                        <span className="font-medium block">{reg.tournament.name}</span>
                        <span className="text-xs text-gray-400 capitalize">{reg.tournament.status}</span>
                      </div>
                      <span className="text-sm bg-gray-700 px-2 py-1 rounded text-gray-300">{reg.tournament.game}</span>
                    </div>
                  ))}
                  {myRegistrations.length === 0 && <p className="text-gray-500 text-sm">You have not registered for any tournaments.</p>}
                </div>
              </div>

              {/* My Matches */}
              <div className="glass-panel p-6">
                <h2 className="text-xl font-semibold mb-4 flex items-center"><Gamepad2 className="mr-2 text-purple-400"/> Recent Matches</h2>
                <div className="space-y-3">
                  {myMatches.length > 0 ? myMatches.map(m => (
                    <div key={m.id} className="bg-gray-800/30 p-3 rounded-lg border border-gray-700/50 text-sm">
                      <div className="flex justify-between mb-2">
                        <span className="text-gray-400">Match #{m.id}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium">{m.player1_id ? `Player ${m.player1_id}` : 'TBD'}</span>
                          <span className="text-lg font-bold text-indigo-400">{m.score1}</span>
                        </div>
                        <span className="text-gray-500 text-xs font-bold">VS</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-lg font-bold text-indigo-400">{m.score2}</span>
                          <span className="font-medium">{m.player2_id ? `Player ${m.player2_id}` : 'TBD'}</span>
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-gray-400 text-center">
                        Scheduled: {new Date(m.scheduled_at).toLocaleString()}
                      </div>
                      {m.winner_id && (
                        <div className="mt-2 pt-2 border-t border-gray-700 text-center text-xs text-green-400">
                          Winner: Player {m.winner_id}
                        </div>
                      )}
                    </div>
                  )) : (
                    <p className="text-gray-500 text-sm">No matches scheduled yet.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;


