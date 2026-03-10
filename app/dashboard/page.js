"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";

function getWeekRange() {
  const now = new Date();
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return {
    start: monday.toISOString().split("T")[0],
    end: friday.toISOString().split("T")[0],
  };
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("upload");
  const [weekData, setWeekData] = useState([]);
  const [todayEntry, setTodayEntry] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manual, setManual] = useState({ calls: "", appointments: "", swaps: "", records_updated: "" });
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const u = localStorage.getItem("pt_user");
    if (!u) { router.push("/"); return; }
    const parsed = JSON.parse(u);
    setUser(parsed);
    if (parsed.role === "admin") { router.push("/admin"); }
  }, [router]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const { start, end } = getWeekRange();
    const res = await fetch(`/api/metrics?employee_id=${user.id}&start_date=${start}&end_date=${end}`);
    const data = await res.json();
    setWeekData(Array.isArray(data) ? data : []);
    const today = new Date().toISOString().split("T")[0];
    const todayE = (data || []).find((d) => d.entry_date === today);
    setTodayEntry(todayE || null);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setMsg("");
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result.split(",")[1];
        const mediaType = file.type || "image/png";
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: base64, mediaType }),
        });
        const metrics = await res.json();
        if (metrics.error) { setMsg("Error: " + metrics.error); setUploading(false); return; }
        // Save to DB
        await fetch("/api/metrics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employee_id: user.id, ...metrics }),
        });
        setMsg(`Extracted: ${metrics.calls} calls, ${metrics.appointments} appointments, ${metrics.swaps} swaps, ${metrics.records_updated} records`);
        loadData();
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setMsg("Error uploading: " + err.message);
      setUploading(false);
    }
  }

  async function handleManualSave() {
    setMsg("");
    await fetch("/api/metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employee_id: user.id,
        calls: parseInt(manual.calls) || 0,
        appointments: parseInt(manual.appointments) || 0,
        swaps: parseInt(manual.swaps) || 0,
        records_updated: parseInt(manual.records_updated) || 0,
      }),
    });
    setMsg("Saved successfully!");
    setManual({ calls: "", appointments: "", swaps: "", records_updated: "" });
    loadData();
  }

  async function generateReport() {
    setReportLoading(true);
    setReport(null);
    const { start, end } = getWeekRange();
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: user.id, employee_name: user.name, start_date: start, end_date: end }),
      });
      const data = await res.json();
      if (data.error) { setReport({ error: data.error }); } else { setReport(data); }
    } catch (err) {
      setReport({ error: err.message });
    }
    setReportLoading(false);
  }

  function logout() {
    localStorage.removeItem("pt_user");
    router.push("/");
  }

  if (!user) return null;

  const chartData = weekData.map((d) => ({
    date: new Date(d.entry_date + "T12:00:00").toLocaleDateString("en", { weekday: "short" }),
    Calls: d.calls,
    Appointments: d.appointments,
    Swaps: d.swaps,
    "Records Updated": d.records_updated,
  }));

  const totals = weekData.reduce(
    (acc, d) => ({
      calls: acc.calls + d.calls,
      appointments: acc.appointments + d.appointments,
      swaps: acc.swaps + d.swaps,
      records: acc.records + d.records_updated,
    }),
    { calls: 0, appointments: 0, swaps: 0, records: 0 }
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <span className="font-bold text-slate-800">PerformTrack</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-500">Hi, {user.name}</span>
            <button onClick={logout} className="text-sm text-slate-400 hover:text-red-500">Sign Out</button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-slate-200 rounded-lg p-1 w-fit">
          {[
            { key: "upload", label: "Upload" },
            { key: "stats", label: "My Stats" },
            { key: "report", label: "Weekly Report" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                tab === t.key ? "bg-white text-blue-600 shadow-sm" : "text-slate-600 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* UPLOAD TAB */}
        {tab === "upload" && (
          <div className="space-y-6">
            {/* Today's status */}
            {todayEntry && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <p className="text-green-700 font-medium text-sm">Today&apos;s entry recorded</p>
                <div className="grid grid-cols-4 gap-4 mt-2">
                  <div><span className="text-2xl font-bold text-green-700">{todayEntry.calls}</span><p className="text-xs text-green-600">Calls</p></div>
                  <div><span className="text-2xl font-bold text-green-700">{todayEntry.appointments}</span><p className="text-xs text-green-600">Appointments</p></div>
                  <div><span className="text-2xl font-bold text-green-700">{todayEntry.swaps}</span><p className="text-xs text-green-600">Swaps</p></div>
                  <div><span className="text-2xl font-bold text-green-700">{todayEntry.records_updated}</span><p className="text-xs text-green-600">Records</p></div>
                </div>
              </div>
            )}

            {/* Upload area */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-lg font-bold text-slate-800 mb-4">Upload TallyApp Screenshot</h2>
              <label className="block border-2 border-dashed border-slate-300 rounded-xl p-10 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors">
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" disabled={uploading} />
                {uploading ? (
                  <div className="text-blue-600">
                    <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto mb-2" />
                    <p className="font-medium">Reading screenshot with AI...</p>
                  </div>
                ) : (
                  <>
                    <svg className="w-10 h-10 text-slate-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    <p className="text-slate-600 font-medium">Tap to upload your TallyApp screenshot</p>
                    <p className="text-slate-400 text-sm mt-1">AI will automatically read the numbers</p>
                  </>
                )}
              </label>
              {msg && <p className="mt-3 text-sm text-blue-600 bg-blue-50 rounded-lg p-3">{msg}</p>}
            </div>

            {/* Manual entry toggle */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <button onClick={() => setManualMode(!manualMode)} className="text-sm text-slate-500 hover:text-blue-600">
                {manualMode ? "Hide" : "Or enter numbers manually"}
              </button>
              {manualMode && (
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { key: "calls", label: "Calls" },
                      { key: "appointments", label: "Appointments" },
                      { key: "swaps", label: "Swaps" },
                      { key: "records_updated", label: "Records Updated" },
                    ].map((f) => (
                      <div key={f.key}>
                        <label className="block text-xs font-medium text-slate-500 mb-1">{f.label}</label>
                        <input
                          type="number"
                          value={manual[f.key]}
                          onChange={(e) => setManual({ ...manual, [f.key]: e.target.value })}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="0"
                        />
                      </div>
                    ))}
                  </div>
                  <button onClick={handleManualSave} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
                    Save Entry
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STATS TAB */}
        {tab === "stats" && (
          <div className="space-y-6">
            {/* Weekly totals */}
            <div className="grid grid-cols-4 gap-4">
              {[
                { label: "Calls", val: totals.calls, color: "blue" },
                { label: "Appointments", val: totals.appointments, color: "emerald" },
                { label: "Swaps", val: totals.swaps, color: "violet" },
                { label: "Records Updated", val: totals.records, color: "amber" },
              ].map((s) => (
                <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-500">{s.label} (week)</p>
                  <p className={`text-3xl font-bold mt-1 text-${s.color}-600`}>{s.val}</p>
                </div>
              ))}
            </div>

            {/* Line chart */}
            {chartData.length > 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-4">This Week&apos;s Trend</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="Calls" stroke="#2563eb" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="Appointments" stroke="#059669" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="Swaps" stroke="#7c3aed" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="Records Updated" stroke="#d97706" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
                No data yet this week. Upload your first screenshot!
              </div>
            )}

            {/* Bar chart */}
            {chartData.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-4">Daily Breakdown</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Calls" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Appointments" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {/* REPORT TAB */}
        {tab === "report" && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800">Weekly Performance Report</h3>
                <button
                  onClick={generateReport}
                  disabled={reportLoading || weekData.length === 0}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white px-4 py-2 rounded-lg text-sm font-medium"
                >
                  {reportLoading ? "Generating..." : "Generate Report"}
                </button>
              </div>

              {weekData.length === 0 && (
                <p className="text-slate-400 text-center py-8">No data this week yet. Upload screenshots first.</p>
              )}

              {report && !report.error && (
                <div className="space-y-5">
                  {/* Score */}
                  <div className="flex items-center gap-4 bg-slate-50 rounded-xl p-4">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-white ${report.score >= 7 ? "bg-emerald-500" : report.score >= 5 ? "bg-amber-500" : "bg-red-500"}`}>
                      {report.score}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-500">Performance Score</p>
                      <p className="text-slate-700">{report.summary}</p>
                    </div>
                  </div>

                  {/* Strengths */}
                  <div>
                    <h4 className="font-medium text-emerald-600 mb-2 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                      Strengths
                    </h4>
                    <ul className="space-y-1">
                      {report.strengths?.map((s, i) => (
                        <li key={i} className="text-sm text-slate-700 pl-4 border-l-2 border-emerald-300 py-1">{s}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Growth areas */}
                  <div>
                    <h4 className="font-medium text-amber-600 mb-2 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z" clipRule="evenodd" /></svg>
                      Growth Areas
                    </h4>
                    <ul className="space-y-1">
                      {report.growth_areas?.map((s, i) => (
                        <li key={i} className="text-sm text-slate-700 pl-4 border-l-2 border-amber-300 py-1">{s}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Insights */}
                  <div>
                    <h4 className="font-medium text-blue-600 mb-2 flex items-center gap-2">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.464 5.05l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14c.015-.34.208-.646.477-.859a4 4 0 10-4.954 0c.27.213.462.519.476.859h4.002z" /></svg>
                      Insights
                    </h4>
                    <ul className="space-y-1">
                      {report.insights?.map((s, i) => (
                        <li key={i} className="text-sm text-slate-700 pl-4 border-l-2 border-blue-300 py-1">{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {report?.error && (
                <p className="text-red-500 text-sm bg-red-50 rounded-lg p-3">{report.error}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
