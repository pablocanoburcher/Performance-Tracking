"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";

function getWeekRange() {
  const now = new Date();
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return { start: monday.toISOString().split("T")[0], end: friday.toISOString().split("T")[0] };
}

const COLORS = ["#2563eb", "#059669", "#7c3aed", "#d97706", "#dc2626", "#0d9488", "#db2777", "#4f46e5",
  "#65a30d", "#c026d3", "#0891b2", "#e11d48", "#16a34a", "#9333ea", "#ca8a04", "#0284c7"];

export default function Admin() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [weekData, setWeekData] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => {
    const u = localStorage.getItem("pt_user");
    if (!u) { router.push("/"); return; }
    const parsed = JSON.parse(u);
    if (parsed.role !== "admin") { router.push("/dashboard"); return; }
    setUser(parsed);
  }, [router]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const { data: emps } = await supabase.from("employees").select("*").eq("role", "employee").order("name");
    setEmployees(emps || []);

    const { start, end } = getWeekRange();
    const res = await fetch(`/api/metrics?start_date=${start}&end_date=${end}`);
    const data = await res.json();
    setWeekData(Array.isArray(data) ? data : []);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  // Aggregate by employee
  const byEmployee = {};
  weekData.forEach((e) => {
    const name = e.employees?.name || "Unknown";
    if (!byEmployee[name]) byEmployee[name] = { calls: 0, appointments: 0, swaps: 0, records: 0, days: 0, id: e.employee_id };
    byEmployee[name].calls += e.calls;
    byEmployee[name].appointments += e.appointments;
    byEmployee[name].swaps += e.swaps;
    byEmployee[name].records += e.records_updated;
    byEmployee[name].days++;
  });

  const rankingData = Object.entries(byEmployee)
    .map(([name, d]) => ({ name, ...d }))
    .sort((a, b) => b.calls - a.calls);

  const teamTotals = rankingData.reduce(
    (acc, d) => ({ calls: acc.calls + d.calls, appointments: acc.appointments + d.appointments, swaps: acc.swaps + d.swaps, records: acc.records + d.records }),
    { calls: 0, appointments: 0, swaps: 0, records: 0 }
  );

  const submittedCount = Object.keys(byEmployee).length;
  const today = new Date().toISOString().split("T")[0];
  const submittedToday = new Set(weekData.filter((e) => e.entry_date === today).map((e) => e.employee_id)).size;

  const pieData = rankingData.slice(0, 8).map((d) => ({ name: d.name, value: d.calls }));

  async function generateEmployeeReport(emp) {
    setSelectedEmployee(emp);
    setReportLoading(true);
    setReport(null);
    const { start, end } = getWeekRange();
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: emp.id, employee_name: emp.name, start_date: start, end_date: end }),
      });
      const data = await res.json();
      setReport(data);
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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <span className="font-bold text-slate-800">PerformTrack</span>
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Admin</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-500">{user.name}</span>
            <button onClick={logout} className="text-sm text-slate-400 hover:text-red-500">Sign Out</button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Quick stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Team Calls", val: teamTotals.calls, color: "text-blue-600" },
            { label: "Appointments", val: teamTotals.appointments, color: "text-emerald-600" },
            { label: "Swaps", val: teamTotals.swaps, color: "text-violet-600" },
            { label: "Records Updated", val: teamTotals.records, color: "text-amber-600" },
            { label: "Submitted Today", val: `${submittedToday}/${employees.length}`, color: "text-slate-700" },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.val}</p>
            </div>
          ))}
        </div>

        {/* Charts row */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Bar chart - calls by employee */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="font-bold text-slate-800 mb-4">Calls by Employee (This Week)</h3>
            {rankingData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={rankingData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                  <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={11} width={80} />
                  <Tooltip />
                  <Bar dataKey="calls" fill="#2563eb" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-400 text-center py-16">No data yet this week</p>
            )}
          </div>

          {/* Pie chart - calls distribution */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="font-bold text-slate-800 mb-4">Calls Distribution</h3>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={100} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={11}>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-400 text-center py-16">No data yet this week</p>
            )}
          </div>
        </div>

        {/* Appointments comparison */}
        {rankingData.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h3 className="font-bold text-slate-800 mb-4">Appointments vs Swaps Comparison</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={rankingData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} angle={-25} textAnchor="end" height={60} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip />
                <Legend />
                <Bar dataKey="appointments" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="swaps" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Employee table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="font-bold text-slate-800">Employee Details</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="text-left px-4 py-3">Name</th>
                  <th className="text-right px-4 py-3">Calls</th>
                  <th className="text-right px-4 py-3">Appts</th>
                  <th className="text-right px-4 py-3">Swaps</th>
                  <th className="text-right px-4 py-3">Records</th>
                  <th className="text-right px-4 py-3">Days</th>
                  <th className="text-center px-4 py-3">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const d = byEmployee[emp.name] || { calls: 0, appointments: 0, swaps: 0, records: 0, days: 0 };
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{emp.name}</td>
                      <td className="px-4 py-3 text-right text-blue-600 font-medium">{d.calls}</td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-medium">{d.appointments}</td>
                      <td className="px-4 py-3 text-right text-violet-600 font-medium">{d.swaps}</td>
                      <td className="px-4 py-3 text-right text-amber-600 font-medium">{d.records}</td>
                      <td className="px-4 py-3 text-right text-slate-500">{d.days}</td>
                      <td className="px-4 py-3 text-center">
                        {d.days > 0 ? (
                          <button
                            onClick={() => generateEmployeeReport(emp)}
                            className="text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-1 rounded-full font-medium"
                          >
                            Generate
                          </button>
                        ) : (
                          <span className="text-xs text-slate-300">No data</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Report modal */}
        {selectedEmployee && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => { setSelectedEmployee(null); setReport(null); }}>
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800 text-lg">Report: {selectedEmployee.name}</h3>
                <button onClick={() => { setSelectedEmployee(null); setReport(null); }} className="text-slate-400 hover:text-slate-600 text-xl">&times;</button>
              </div>

              {reportLoading && (
                <div className="text-center py-10">
                  <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto mb-2" />
                  <p className="text-slate-500">Generating AI report...</p>
                </div>
              )}

              {report && !report.error && (
                <div className="space-y-4">
                  <div className={`flex items-center gap-3 p-3 rounded-xl ${report.score >= 7 ? "bg-emerald-50" : report.score >= 5 ? "bg-amber-50" : "bg-red-50"}`}>
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold text-white ${report.score >= 7 ? "bg-emerald-500" : report.score >= 5 ? "bg-amber-500" : "bg-red-500"}`}>
                      {report.score}
                    </div>
                    <p className="text-sm text-slate-700">{report.summary}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-emerald-600 mb-1 text-sm">Strengths</h4>
                    {report.strengths?.map((s, i) => <p key={i} className="text-sm text-slate-700 pl-3 border-l-2 border-emerald-300 py-1">{s}</p>)}
                  </div>
                  <div>
                    <h4 className="font-medium text-amber-600 mb-1 text-sm">Growth Areas</h4>
                    {report.growth_areas?.map((s, i) => <p key={i} className="text-sm text-slate-700 pl-3 border-l-2 border-amber-300 py-1">{s}</p>)}
                  </div>
                  <div>
                    <h4 className="font-medium text-blue-600 mb-1 text-sm">Insights</h4>
                    {report.insights?.map((s, i) => <p key={i} className="text-sm text-slate-700 pl-3 border-l-2 border-blue-300 py-1">{s}</p>)}
                  </div>
                </div>
              )}

              {report?.error && <p className="text-red-500 text-sm">{report.error}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
