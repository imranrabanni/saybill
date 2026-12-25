// The single source of the document layout: preview, print and download all use this PDF.
// Imported only in the browser.
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

import { creditNoteName, type CreditNote } from "./credit";
import { formatDate } from "./dates";
import { documentTitle, printedSupplyDate, type Business, type SavedDoc } from "./document";
import {
  computeTotals,
  formatAmount,
  lineVats,
  netAmount,
  netRate,
  normalizeNumber,
  VAT_PERCENT,
} from "./money";
import { toLatin } from "./text";

type RGB = [number, number, number];

const NAVY: RGB = [7, 38, 88];
const BLUE: RGB = [38, 122, 183];
const ORANGE: RGB = [232, 118, 8];
const YELLOW: RGB = [254, 198, 43];
const DARK: RGB = [26, 34, 51];
const GREY: RGB = [102, 112, 133];
const LINE: RGB = [210, 214, 222];

const PAGE_W = 210;
const PAGE_H = 297;
const M = 15;
const RIGHT = PAGE_W - M;
const CONTENT_W = RIGHT - M;
const PAGE_BOTTOM = PAGE_H - M;

/** Logo, title and business details; returns the helpers the rest of the page is drawn with. */
function startPage(business: Business, title: string, titleSize: number) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const style = (size: number, color: RGB = DARK, bold = false) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
  };
  const wrap = (text: string, width: number): string[] =>
    text ? (pdf.splitTextToSize(toLatin(text), width) as string[]) : [];

  // Logo left, title right
  let leftY = M;
  if (business.logo) {
    const image = pdf.getImageProperties(business.logo);
    const scale = Math.min(60 / image.width, 24 / image.height);
    pdf.addImage(business.logo, "PNG", M, M, image.width * scale, image.height * scale);
    leftY = M + image.height * scale + 3;
  }
  style(titleSize, NAVY, true);
  pdf.text(title, RIGHT, M + 8, { align: "right" });
  pdf.setFillColor(...ORANGE);
  pdf.rect(RIGHT - 18, M + 12, 18, 1.2, "F");

  // Business details, left
  leftY += 4;
  const leftLines = (text: string, size: number, color: RGB, bold = false) => {
    style(size, color, bold);
    for (const line of wrap(text, 80)) {
      pdf.text(line, M, leftY);
      leftY += size * 0.48;
    }
  };
  leftLines(business.name, 11.5, DARK, true);
  leftY += 0.5;
  leftLines(business.address, 9, GREY);
  leftLines(business.phone, 9, GREY);
  leftLines(business.email, 9, BLUE);
  if (business.trn.trim()) leftLines(`TRN: ${business.trn.trim()}`, 9, DARK, true);
  if (business.tin?.trim()) leftLines(`TIN: ${business.tin.trim()}`, 9, DARK, true);

  // Label and value rows, right. An empty value prints nothing, not even its label.
  let rightY = M + 22;
  const row = (label: string, value: string, bold = false) => {
    if (!value.trim()) return;
    style(9, bold ? DARK : GREY, bold);
    pdf.text(label, 112, rightY);
    style(bold ? 11 : 9.5, DARK, bold);
    const lines = wrap(value, 58);
    lines.forEach((line, i) => pdf.text(line, RIGHT, rightY + i * 4.4, { align: "right" }));
    rightY += lines.length * 4.4 + 1;
  };
  const gap = () => (rightY += 4);
  const heading = (title: string, at: number) => {
    style(10.5, NAVY, true);
    pdf.text(title, M, at);
  };
  /** Where the next full-width section starts. */
  const below = () => Math.max(leftY, rightY) + 6;

  return { pdf, style, wrap, row, gap, heading, below };
}

const tableEnd = (pdf: jsPDF) =>
  (pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

const TABLE_STYLES = {
  font: "helvetica",
  fontSize: 9,
  textColor: DARK,
  lineColor: LINE,
  lineWidth: 0.2,
  overflow: "linebreak",
} as const;

const HEAD_STYLES = { fillColor: YELLOW, textColor: NAVY, fontStyle: "bold" } as const;

/** A large "DRAFT" across every page. */
function markDraft(pdf: jsPDF) {
  const size = 130;
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);
    pdf.saveGraphicsState();
    pdf.setGState(pdf.GState({ opacity: 0.18 }));
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(size);
    pdf.setTextColor(...ORANGE);
    const half = (pdf.getTextWidth("DRAFT") / 2) * Math.SQRT1_2;
    pdf.text("DRAFT", PAGE_W / 2 - half + 12, PAGE_H / 2 + half + 12, { angle: 45 });
    pdf.restoreGraphicsState();
  }
}

export function buildPdf(doc: SavedDoc): jsPDF {
  const { business } = doc;
  const totals = computeTotals(doc.items, doc.vatEnabled, doc.advance);
  const isQuote = doc.kind === "quote";
  const title = documentTitle(doc.kind, business);
  const { pdf, style, wrap, row, gap, heading, below } = startPage(business, title, 26);

  row(isQuote ? "Quote #" : "Invoice #", doc.number);
  row(isQuote ? "Quote Date" : "Inv. Date", formatDate(doc.issueDate));
  row("Original Inv. #", doc.originalNumber ?? "");
  row("Date of Supply", formatDate(printedSupplyDate(doc)));
  row(isQuote ? "Valid Until" : "Due Date", formatDate(doc.dueDate));
  row("Amount", `AED ${formatAmount(totals.total)}`, true);
  gap();
  row("Bill To", doc.clientName);
  row("Address", doc.clientAddress);
  row("Contact", doc.clientContact);
  row("Email", doc.clientEmail);
  row("Client TRN", doc.clientTrn ?? "");
  row("Customer TIN", doc.clientTin ?? "");

  // Service details
  let y = below();
  const details = (
    [
      ["Reference:", doc.reference],
      ["Scope:", doc.scope],
    ] as const
  ).filter(([, value]) => value.trim());
  if (details.length) {
    heading("SERVICE DETAILS", y);
    y += 6;
    for (const [label, value] of details) {
      style(9, GREY);
      pdf.text(label, M, y);
      style(9.5);
      const lines = wrap(value, CONTENT_W - 22);
      lines.forEach((line, i) => pdf.text(line, M + 22, y + i * 4.4));
      y += lines.length * 4.4 + 0.8;
    }
  }

  // Items table. Tax invoices also show VAT on every line.
  const vats =
    doc.vatEnabled && documentTitle(doc.kind, business) === "TAX INVOICE"
      ? lineVats(doc.items)
      : null;
  const columns: { title: string; width?: number; align: "left" | "center" | "right" }[] = [
    { title: "Code", width: vats ? 12 : 18, align: "left" },
    { title: "Description", align: "left" },
    { title: "Qty", width: vats ? 13 : 17, align: "right" },
    { title: "Rate", width: vats ? 24 : 28, align: "right" },
    { title: "Curr.", width: vats ? 12 : 14, align: "center" },
    { title: "Amount (AED)", width: vats ? 28 : 32, align: "right" },
    ...(vats
      ? ([
          { title: "VAT %", width: 15, align: "right" },
          { title: "VAT (AED)", width: 23, align: "right" },
        ] as const)
      : []),
  ];
  autoTable(pdf, {
    startY: y + 2,
    margin: { left: M, right: M, top: M, bottom: M },
    theme: "grid",
    rowPageBreak: "avoid",
    styles: { ...TABLE_STYLES, cellPadding: vats ? 2 : 2.4 },
    headStyles: HEAD_STYLES,
    columnStyles: Object.fromEntries(
      columns.map(({ width, align }, i) => [
        i,
        { halign: align, ...(width ? { cellWidth: width } : {}) },
      ]),
    ),
    head: [columns.map((column) => column.title)],
    body: doc.items.map((item, index) => [
      toLatin(item.code) || String(index + 1).padStart(2, "0"),
      toLatin(item.description),
      normalizeNumber(item.quantity),
      formatAmount(netRate(item, doc.vatEnabled) ?? 0),
      "AED",
      formatAmount(netAmount(item, doc.vatEnabled) ?? 0),
      ...(vats ? [`${VAT_PERCENT}%`, formatAmount(vats[index] ?? 0)] : []),
    ]),
    didParseCell: (data) => {
      if (data.section === "head") {
        data.cell.styles.halign = columns[data.column.index]?.align ?? "left";
      }
    },
  });
  y = tableEnd(pdf);

  // Totals box, right
  const boxX = 116;
  const rows: [string, string][] = [["Subtotal", formatAmount(totals.subtotal)]];
  if (doc.vatEnabled) rows.push([`VAT (${VAT_PERCENT}%)`, formatAmount(totals.vat)]);
  if (totals.advance > 0) rows.push(["Advance", formatAmount(totals.advance)]);
  const boxH = rows.length * 7 + 11;
  y += 4;
  if (y + boxH > PAGE_BOTTOM) {
    pdf.addPage();
    y = M;
  }
  pdf.setDrawColor(...LINE);
  pdf.setLineWidth(0.2);
  pdf.rect(boxX, y, RIGHT - boxX, boxH);
  rows.forEach(([label, value], i) => {
    const rowY = y + i * 7;
    style(9.5, GREY);
    pdf.text(label, boxX + 3, rowY + 4.8);
    style(9.5);
    pdf.text(value, RIGHT - 3, rowY + 4.8, { align: "right" });
    pdf.line(boxX, rowY + 7, RIGHT, rowY + 7);
  });
  const totalY = y + rows.length * 7 + 7.4;
  style(13, NAVY, true);
  pdf.text("Total", boxX + 3, totalY);
  pdf.text(`AED ${formatAmount(totals.total)}`, RIGHT - 3, totalY, { align: "right" });
  y += boxH;

  // Bank details and footer, pinned to the bottom of the last page
  const bank = (
    [
      ["Bank", business.bankName],
      ["Account Title", business.accountTitle],
      ["Account No.", business.accountNumber],
      ["IBAN", business.iban],
      ["SWIFT", business.swift],
    ] as const
  ).filter(([, value]) => value.trim());

  style(9);
  const bankRows = bank.map(([label, value]) => ({ label, lines: wrap(value, 100) }));
  const bankH = bankRows.reduce((h, r) => h + r.lines.length * 4.6, bankRows.length ? 6 : 0);
  const footerH = 11;
  const bankTop = PAGE_BOTTOM - footerH - bankH;
  if (y + 8 > bankTop) pdf.addPage();

  if (bankRows.length) {
    let bankY = bankTop + 3;
    heading("BANK DETAILS", bankY);
    bankY += 6;
    for (const { label, lines } of bankRows) {
      style(9, GREY);
      pdf.text(label, M, bankY);
      style(9);
      lines.forEach((line, i) => pdf.text(line, M + 28, bankY + i * 4.6));
      bankY += lines.length * 4.6;
    }
  }
  pdf.setDrawColor(...LINE);
  pdf.line(M, PAGE_BOTTOM - 7, RIGHT, PAGE_BOTTOM - 7);
  style(9.5, NAVY);
  pdf.text("Thank you for your business.", PAGE_W / 2, PAGE_BOTTOM - 1, { align: "center" });

  if (doc.kind === "invoice" && doc.status === "draft") markDraft(pdf);
  pdf.setProperties({ title: `${title} ${doc.number}` });
  return pdf;
}

export function buildCreditNotePdf(note: CreditNote): jsPDF {
  const { business } = note;
  const title = creditNoteName(business).toUpperCase();
  const { pdf, style, wrap, row, gap, heading, below } = startPage(business, title, 20);
  const total = note.difference + note.vat;

  row("Credit Note #", note.number);
  row("Issue Date", formatDate(note.issueDate));
  row("Original Inv. #", note.invoiceNumber);
  row("Inv. Date", formatDate(note.invoiceDate));
  row("Amount", `AED ${formatAmount(total)}`, true);
  gap();
  row("Bill To", note.clientName);
  row("Address", note.clientAddress);
  row("Contact", note.clientContact);
  row("Email", note.clientEmail);
  row("Client TRN", note.clientTrn ?? "");

  let y = below();
  heading("REASON", y);
  y += 6;
  style(9.5);
  for (const line of wrap(note.reason, CONTENT_W)) {
    pdf.text(line, M, y);
    y += 4.4;
  }

  const taxed = note.vat > 0;
  autoTable(pdf, {
    startY: y + 2,
    margin: { left: M, right: M, top: M, bottom: M },
    theme: "grid",
    rowPageBreak: "avoid",
    styles: { ...TABLE_STYLES, cellPadding: 2.4 },
    headStyles: HEAD_STYLES,
    columnStyles: {
      1: { halign: "right", cellWidth: 17 },
      2: { halign: "right", cellWidth: 36 },
      ...(taxed ? { 3: { halign: "right" as const, cellWidth: 30 } } : {}),
    },
    head: [["Description", "Qty", "Amount (AED)", ...(taxed ? ["VAT (AED)"] : [])]],
    body: note.lines.map((line) => [
      toLatin(line.description),
      line.quantity,
      formatAmount(line.net),
      ...(taxed ? [formatAmount(line.vat)] : []),
    ]),
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index > 0) data.cell.styles.halign = "right";
    },
  });
  y = tableEnd(pdf) + 4;

  const boxX = 100;
  const rows: [string, string][] = [
    ["Original value", formatAmount(note.originalValue)],
    ["Corrected value", formatAmount(note.correctedValue)],
    ["Difference", formatAmount(note.difference)],
    ...(taxed
      ? [[`VAT (${VAT_PERCENT}%) on difference`, formatAmount(note.vat)] as [string, string]]
      : []),
  ];
  const boxH = rows.length * 7 + 11;
  if (y + boxH > PAGE_BOTTOM - 12) {
    pdf.addPage();
    y = M;
  }
  pdf.setDrawColor(...LINE);
  pdf.setLineWidth(0.2);
  pdf.rect(boxX, y, RIGHT - boxX, boxH);
  rows.forEach(([label, value], i) => {
    const rowY = y + i * 7;
    style(9.5, GREY);
    pdf.text(`${label} (AED)`, boxX + 3, rowY + 4.8);
    style(9.5);
    pdf.text(value, RIGHT - 3, rowY + 4.8, { align: "right" });
    pdf.line(boxX, rowY + 7, RIGHT, rowY + 7);
  });
  const totalY = y + rows.length * 7 + 7.4;
  style(13, NAVY, true);
  pdf.text("Total credit", boxX + 3, totalY);
  pdf.text(`AED ${formatAmount(total)}`, RIGHT - 3, totalY, { align: "right" });

  pdf.setProperties({ title: `${title} ${note.number}` });
  return pdf;
}
