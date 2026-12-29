import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Member } from "./types";
import type { MemberStatement } from "./domain/ledger";
import { formatKES } from "./domain/money";
import { formatReadableDate } from "./domain/dates";

export function downloadStatementPdf(params: {
  chamaName: string;
  member: Member;
  statement: MemberStatement;
}): void {
  const { chamaName, member, statement } = params;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Brand header bar (Majimazuri deep forest + gold hairline)
  doc.setFillColor(8, 59, 46);
  doc.rect(0, 0, 210, 29, "F");
  doc.setFillColor(212, 171, 72);
  doc.rect(0, 29, 210, 1.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(chamaName, 14, 13.5);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text("Official Member Account Statement  •  Currency: KES  •  EAT (Africa/Nairobi)", 14, 21.5);

  // Member details
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(member.fullName, 14, 38);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Member No: ${member.memberNumber}   |   Phone: ${member.phone}`, 14, 44);
  doc.text(
    `Period: ${formatReadableDate(statement.fromDate)} to ${formatReadableDate(statement.toDate)}`,
    14,
    50
  );

  // Summary boxes
  const summaryData = [
    ["Opening Balance", formatKES(statement.openingBalanceCents, { showDecimals: true })],
    ["Total Savings", formatKES(statement.totals.savingsCents, { showDecimals: true })],
    ["Loan Balance", formatKES(statement.totals.loanBalanceCents, { showDecimals: true })],
    ["Unpaid Fines", formatKES(statement.totals.unpaidFinesCents, { showDecimals: true })],
    ["Closing Balance", formatKES(statement.closingBalanceCents, { showDecimals: true })],
  ];

  autoTable(doc, {
    startY: 56,
    head: [["Metric", "Amount (KES)"]],
    body: summaryData,
    theme: "grid",
    headStyles: { fillColor: [8, 59, 46], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
    margin: { left: 14, right: 14 },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY;

  // Transaction table
  const rows = statement.lines.map((l) => [
    formatReadableDate(l.date),
    l.reference,
    l.description,
    l.debitCents > 0 ? formatKES(l.debitCents, { showDecimals: true }) : "—",
    l.creditCents > 0 ? formatKES(l.creditCents, { showDecimals: true }) : "—",
    formatKES(l.runningBalanceCents, { showDecimals: true }),
  ]);

  if (rows.length === 0) {
    rows.push(["—", "—", "No transactions in selected date range", "—", "—", "—"]);
  }

  autoTable(doc, {
    startY: afterSummaryY + 8,
    head: [["Date", "Reference", "Description", "Debit", "Credit", "Balance"]],
    body: rows,
    theme: "striped",
    headStyles: { fillColor: [6, 44, 34], fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    columnStyles: {
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right", fontStyle: "bold" },
    },
    margin: { left: 14, right: 14 },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${chamaName}  •  Generated from append-only ledger (Demo Statement)  •  Page ${i} of ${pageCount}`,
      14,
      289
    );
  }

  const fileName = `${member.memberNumber}-statement-${statement.fromDate}-to-${statement.toDate}.pdf`;
  doc.save(fileName);
}
