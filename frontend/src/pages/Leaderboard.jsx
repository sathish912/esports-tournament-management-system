import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Trophy, Medal, Award } from 'lucide-react';

const Leaderboard = () => {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const res = await axios.get('http://localhost:8000/leaderboard/');
      setLeaderboard(res.data);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center mt-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500"></div></div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center mb-12">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-yellow-500/20 text-yellow-500 mb-6 shadow-[0_0_30px_rgba(234,179,8,0.3)]">
          <Trophy className="w-10 h-10" />
        </div>
        <h1 className="text-4xl font-extrabold text-white mb-4 tracking-tight">Global Leaderboard</h1>
        <p className="text-gray-400 text-lg">Top players ranked by performance and wins across all tournaments.</p>
      </div>

      <div className="glass-panel overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-800/50 text-gray-300 text-sm uppercase tracking-wider">
              <th className="p-4 font-semibold w-24 text-center">Rank</th>
              <th className="p-4 font-semibold">Player</th>
              <th className="p-4 font-semibold text-center">Matches</th>
              <th className="p-4 font-semibold text-center">Wins</th>
              <th className="p-4 font-semibold text-center">Win Rate</th>
              <th className="p-4 font-semibold text-right text-indigo-400">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {leaderboard.map((player, index) => (
              <tr key={player.user_id} className="hover:bg-gray-800/30 transition group">
                <td className="p-4 text-center">
                  {index === 0 ? <Trophy className="w-6 h-6 text-yellow-400 mx-auto" /> : 
                   index === 1 ? <Medal className="w-6 h-6 text-gray-300 mx-auto" /> : 
                   index === 2 ? <Award className="w-6 h-6 text-amber-600 mx-auto" /> : 
                   <span className="font-bold text-gray-500 text-lg">#{index + 1}</span>}
                </td>
                <td className="p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center font-bold text-white shadow-lg">
                      {player.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-semibold text-lg text-gray-200 group-hover:text-white transition">{player.name}</span>
                  </div>
                </td>
                <td className="p-4 text-center text-gray-400">{player.matches_played}</td>
                <td className="p-4 text-center">
                  <span className="bg-green-500/10 text-green-400 py-1 px-3 rounded-full font-medium">
                    {player.wins}
                  </span>
                </td>
                <td className="p-4 text-center text-gray-400">{player.win_rate}%</td>
                <td className="p-4 text-right font-bold text-xl text-indigo-400">{player.points}</td>
              </tr>
            ))}
            {leaderboard.length === 0 && (
              <tr>
                <td colSpan="6" className="p-8 text-center text-gray-500">
                  No player data available yet. Play matches to climb the leaderboard!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Leaderboard;
