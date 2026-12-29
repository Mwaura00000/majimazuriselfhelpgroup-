"use client";

import React, { useState } from "react";
import { UserPlus, Edit2, UserX, UserCheck, FileDown, X } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { buildMemberStatement, computeMemberBalances } from "@/lib/domain/ledger";
import { formatKES } from "@/lib/domain/money";
import { downloadStatementPdf } from "@/lib/pdf";
import { StatusBadge } from "@/components/StatusBadge";
import { MemberAvatar } from "@/components/MemberAvatar";
import type { Member } from "@/lib/types";

export default function AdminMembersPage() {
  const { state, addMember, updateMember } = useChama();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", nationalId: "" });

  const openAdd = () => {
    setEditing(null);
    setForm({ fullName: "", phone: "", email: "", nationalId: "" });
    setModalOpen(true);
  };

  const openEdit = (m: Member) => {
    setEditing(m);
    setForm({
      fullName: m.fullName,
      phone: m.phone,
      email: m.email,
      nationalId: m.nationalId,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      updateMember(editing.id, form);
    } else {
      addMember(form);
    }
    setModalOpen(false);
  };

  const handleExportPdf = (m: Member) => {
    const stmt = buildMemberStatement({
      transactions: state.ledgerTransactions,
      memberId: m.id,
      fromDate: "2026-06-01",
      toDate: state.settings.asOfDate,
    });
    downloadStatementPdf({
      chamaName: state.settings.chamaName,
      member: m,
      statement: stmt,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Members</h1>
          <p className="text-sm text-slate-500">
            {state.members.filter((m) => m.status === "ACTIVE").length} active •{" "}
            {state.members.filter((m) => m.status === "INACTIVE").length} inactive
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <UserPlus className="h-4 w-4" /> Add Member
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Member</th>
                <th className="px-4 py-3 text-left">Phone</th>
                <th className="px-4 py-3 text-right">Savings</th>
                <th className="px-4 py-3 text-right">Loan Bal.</th>
                <th className="px-4 py-3 text-right">Unpaid Fines</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.members.map((m) => {
                const bal = computeMemberBalances(state.ledgerTransactions, m.id);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <MemberAvatar name={m.fullName} size="sm" />
                        <div>
                          <div className="font-semibold text-slate-900">{m.fullName}</div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono">{m.memberNumber}</span> ·{" "}
                            {m.role === "ADMIN" ? "Treasurer" : "Member"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{m.phone}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatKES(bal.savingsCents)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatKES(bal.loanBalanceCents)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums whitespace-nowrap ${
                        bal.unpaidFinesCents > 0
                          ? "font-semibold text-red-600"
                          : "text-slate-400"
                      }`}
                    >
                      {formatKES(bal.unpaidFinesCents)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleExportPdf(m)}
                          title="Download PDF Statement"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                        >
                          <FileDown className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(m)}
                          title="Edit Member"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            updateMember(m.id, {
                              status: m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                            })
                          }
                          title={m.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                        >
                          {m.status === "ACTIVE" ? (
                            <UserX className="h-4 w-4" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? "Edit Member" : "Add New Member"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  National ID
                </label>
                <input
                  required
                  value={form.nationalId}
                  onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
              >
                {editing ? "Save Changes" : "Create Member"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
