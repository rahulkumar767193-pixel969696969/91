import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Play, 
  Square, 
  TrendingUp, 
  History, 
  Target, 
  Zap,
  CheckCircle2,
  XCircle,
  Clock
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';

interface GameResult {
  id: number;
  period: string;
  number: number;
  size: string;
  color: string;
  prediction_number: number;
  prediction_size: string;
  prediction_color: string;
  is_correct: number;
  timestamp: string;
}

interface Prediction {
  number: number;
  size: string;
  color: string;
  confidence: number;
}

export default function App() {
  const [isActive, setIsActive] = useState(false);
  const [currentPeriod, setCurrentPeriod] = useState<number | null>(null);
  const [nextPrediction, setNextPrediction] = useState<Prediction | null>(null);
  const [history, setHistory] = useState<GameResult[]>([]);
  const [lastResult, setLastResult] = useState<any>(null);
  const [socketStatus, setSocketStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting');
  const [manualPeriod, setManualPeriod] = useState('');
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const connectSocket = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}`);
      
      socket.onopen = () => {
        setSocketStatus('connected');
        fetchStatus();
      };

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'UPDATE') {
          setCurrentPeriod(data.currentPeriod);
          setLastResult(data.lastResult);
          setNextPrediction(data.nextPrediction);
          setHistory(data.history);
        } else if (data.type === 'STATUS') {
          setIsActive(data.active);
        }
      };

      socket.onclose = () => {
        setSocketStatus('disconnected');
        setTimeout(connectSocket, 3000);
      };

      socketRef.current = socket;
    };

    connectSocket();
    return () => socketRef.current?.close();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      setIsActive(data.active);
      setCurrentPeriod(data.currentPeriod);
      setNextPrediction(data.nextPrediction);
      setLastResult(data.lastResult);
      setHistory(data.history);
    } catch (err) {
      console.error('Failed to fetch status', err);
    }
  };

  const toggleBot = async () => {
    const endpoint = isActive ? '/api/stop' : '/api/start';
    try {
      await fetch(endpoint, { method: 'POST' });
      setIsActive(!isActive);
    } catch (err) {
      console.error('Failed to toggle bot', err);
    }
  };

  const updatePeriod = async () => {
    if (!manualPeriod) return;
    try {
      await fetch('/api/period', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period: manualPeriod }),
      });
      setManualPeriod('');
    } catch (err) {
      console.error('Failed to update period', err);
    }
  };

  const getColorClass = (color: string) => {
    switch (color) {
      case 'Red': return 'text-red-500';
      case 'Green': return 'text-emerald-500';
      case 'Violet': return 'text-purple-500';
      default: return 'text-white';
    }
  };

  const getBgClass = (color: string) => {
    switch (color) {
      case 'Red': return 'bg-red-500/20 border-red-500/50';
      case 'Green': return 'bg-emerald-500/20 border-emerald-500/50';
      case 'Violet': return 'bg-purple-500/20 border-purple-500/50';
      default: return 'bg-slate-800/50 border-slate-700';
    }
  };

  const accuracyRate = history.length > 0 
    ? (history.filter(h => h.is_correct).length / history.length * 100).toFixed(1)
    : '0.0';

  const chartData = [...history].reverse().map(h => ({
    period: h.period.slice(-4),
    number: h.number,
    accuracy: h.is_correct ? 1 : 0
  }));

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-200 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="border-b border-white/5 bg-[#0d0d14]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/20">
              <Zap className="text-white fill-white" size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">91Club AI Prediction Bot</h1>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-semibold opacity-50">
                <span className={`w-1.5 h-1.5 rounded-full ${socketStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></span>
                Server: {socketStatus === 'connected' ? 'Active ✓' : 'Connecting...'}
              </div>
            </div>
          </div>
          
          <button 
            onClick={toggleBot}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all active:scale-95 ${
              isActive 
                ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20' 
                : 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700'
            }`}
          >
            {isActive ? <Square size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            {isActive ? 'STOP BOT' : 'START PREDICTION'}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
        {/* Manual Period Input */}
        <div className="bg-[#0d0d14] border border-white/5 rounded-2xl p-6 flex flex-col md:flex-row items-center gap-4">
          <div className="flex-1">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Manual Period Sync</h3>
            <p className="text-xs text-slate-500">Type the last 4 digits of the current 91 Club serial number to sync the bot.</p>
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <input 
              type="number" 
              placeholder="e.g. 3527"
              value={manualPeriod}
              onChange={(e) => setManualPeriod(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white font-mono focus:outline-none focus:border-blue-500/50 w-full md:w-40"
            />
            <button 
              onClick={updatePeriod}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-bold transition-all active:scale-95 whitespace-nowrap"
            >
              SYNC PERIOD
            </button>
          </div>
        </div>

        {/* Top Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard icon={<Clock className="text-blue-400" />} label="Current Period" value={currentPeriod || '----'} />
          <StatCard icon={<Target className="text-emerald-400" />} label="Accuracy Rate" value={`${accuracyRate}%`} />
          <StatCard icon={<History className="text-purple-400" />} label="Total Rounds" value={history.length} />
          <StatCard icon={<Activity className="text-orange-400" />} label="System Load" value="Optimal" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Prediction Panel */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div 
              layout
              className="bg-[#0d0d14] border border-white/5 rounded-3xl p-8 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4">
                <div className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-[10px] font-bold text-blue-400 tracking-wider">
                  AI ENGINE V2.5
                </div>
              </div>

              <div className="space-y-8">
                <div>
                  <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-1">Next Period Prediction</h2>
                  <p className="text-4xl font-black text-white tracking-tighter">
                    {currentPeriod ? currentPeriod : 'Waiting...'}
                  </p>
                </div>

                <AnimatePresence mode="wait">
                  {isActive && nextPrediction ? (
                    <motion.div 
                      key={currentPeriod}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      className="grid grid-cols-1 md:grid-cols-3 gap-6"
                    >
                      <div className={`p-6 rounded-2xl border ${getBgClass(nextPrediction.color)}`}>
                        <p className="text-xs font-bold opacity-60 uppercase mb-2">Predicted Number</p>
                        <p className="text-5xl font-black">{nextPrediction.number}</p>
                      </div>
                      <div className="p-6 rounded-2xl border border-white/5 bg-white/5">
                        <p className="text-xs font-bold opacity-60 uppercase mb-2">Predicted Size</p>
                        <p className="text-5xl font-black">{nextPrediction.size}</p>
                      </div>
                      <div className="p-6 rounded-2xl border border-white/5 bg-white/5">
                        <p className="text-xs font-bold opacity-60 uppercase mb-2">Confidence</p>
                        <div className="flex items-baseline gap-1">
                          <p className="text-5xl font-black text-blue-400">{nextPrediction.confidence}</p>
                          <span className="text-xl font-bold text-blue-400/50">%</span>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="h-40 flex flex-col items-center justify-center border border-dashed border-white/10 rounded-2xl bg-white/[0.02]">
                      <Zap className="text-slate-700 mb-2" size={32} />
                      <p className="text-slate-500 font-medium">Start the bot to see predictions</p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            {/* Trend Chart */}
            <div className="bg-[#0d0d14] border border-white/5 rounded-3xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold flex items-center gap-2">
                  <TrendingUp size={18} className="text-blue-400" />
                  Pattern Visualization
                </h3>
                <div className="flex gap-4 text-[10px] font-bold uppercase tracking-widest opacity-50">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span> Number Trend
                  </div>
                </div>
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorNum" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                    <XAxis 
                      dataKey="period" 
                      stroke="#ffffff20" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                    />
                    <YAxis 
                      stroke="#ffffff20" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      domain={[0, 9]}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0d0d14', border: '1px solid #ffffff10', borderRadius: '12px' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="number" 
                      stroke="#3b82f6" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorNum)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Results */}
          <div className="bg-[#0d0d14] border border-white/5 rounded-3xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <History size={18} className="text-purple-400" />
                Recent Results
              </h3>
              <span className="text-[10px] font-bold bg-white/5 px-2 py-1 rounded-md opacity-50">LIVE</span>
            </div>
            <div className="flex-1 overflow-y-auto max-h-[600px] scrollbar-hide">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#0d0d14] z-10">
                  <tr className="text-[10px] uppercase tracking-widest font-bold text-slate-500 border-b border-white/5">
                    <th className="px-6 py-4">Period</th>
                    <th className="px-4 py-4">Num</th>
                    <th className="px-4 py-4">Size</th>
                    <th className="px-6 py-4 text-right">Acc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <AnimatePresence initial={false}>
                    {history.map((res) => (
                      <motion.tr 
                        key={res.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="hover:bg-white/[0.02] transition-colors group"
                      >
                        <td className="px-6 py-4 font-mono text-xs opacity-60">{res.period}</td>
                        <td className="px-4 py-4">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${getBgClass(res.color)}`}>
                            {res.number}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${res.size === 'Big' ? 'border-blue-500/30 text-blue-400' : 'border-orange-500/30 text-orange-400'}`}>
                            {res.size}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {res.is_correct ? (
                            <CheckCircle2 size={16} className="text-emerald-500 inline" />
                          ) : (
                            <XCircle size={16} className="text-red-500/30 inline" />
                          )}
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
              {history.length === 0 && (
                <div className="p-12 text-center opacity-30">
                  <p className="text-sm font-medium">No history available</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string | number }) {
  return (
    <div className="bg-[#0d0d14] border border-white/5 rounded-2xl p-5 flex items-center gap-4">
      <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center">
        {icon}
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-0.5">{label}</p>
        <p className="text-xl font-black text-white">{value}</p>
      </div>
    </div>
  );
}
