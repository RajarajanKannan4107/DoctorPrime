const METADATA_PREFIX = "%DOCTORPRIME_REPORT_V1:";

function toPdfSafeText(input = "") {
  return String(input ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/\u00B0/g, " deg ")
    .replace(/\u03BC|\u00B5/g, "u")
    .replace(/\u2264/g, "<=")
    .replace(/\u2265/g, ">=")
    .replace(/\u2192/g, "->")
    .replace(/\u00D7/g, "x")
    .replace(/[^\x20-\x7E\n\r\t]/g, " ");
}

function pdfEscape(text = "") {
  return toPdfSafeText(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function encodeUtf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === "function") return btoa(binary);
  return Buffer.from(bytes).toString("base64");
}

function decodeBase64ToUtf8(b64) {
  let bytes;
  if (typeof atob === "function") {
    const binary = atob(b64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
  } else {
    bytes = new Uint8Array(Buffer.from(b64, "base64"));
  }
  return new TextDecoder().decode(bytes);
}

function wrapLine(text, maxChars) {
  const clean = toPdfSafeText(text).replace(/\t/g, "  ").trimEnd();
  if (!clean) return [""];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        lines.push(current);
        current = "";
      }
      let remaining = word;
      while (remaining.length > maxChars) {
        lines.push(remaining.slice(0, maxChars));
        remaining = remaining.slice(maxChars);
      }
      current = remaining;
    } else if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

function wrapParagraphs(body = "", maxChars = 84) {
  const rawLines = String(body || "").split(/\r?\n/);
  const out = [];
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      out.push("");
      continue;
    }
    const wrapped = wrapLine(trimmed, maxChars);
    out.push(...wrapped);
  }
  return out;
}

function formatDateReadable(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Generates a clean, multi-page A4 PDF (PDF 1.4) with embedded DoctorPrime JSON metadata
 * so reports can be opened in any PDF viewer and reopened inside the Report Editor.
 */
export function buildReportPdfBytes(draft) {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = 62;

  const pages = [];
  let cmds = [];
  let y = pageHeight - 44;

  function drawRect(x, rectY, w, h, fillRgb, strokeRgb = null) {
    cmds.push("q");
    if (fillRgb) cmds.push(`${fillRgb} rg`);
    if (strokeRgb) cmds.push(`${strokeRgb} RG 0.8 w`);
    cmds.push(`${x.toFixed(1)} ${rectY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} ${fillRgb && strokeRgb ? "B" : fillRgb ? "f" : "S"}`);
    cmds.push("Q");
  }

  function drawLine(x1, y1, x2, y2, strokeRgb = "0.90 0.87 0.96", width = 0.8) {
    cmds.push(`q ${strokeRgb} RG ${width} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S Q`);
  }

  function drawText(text, x, textY, { font = "F1", size = 10, rgb = "0.08 0.07 0.16" } = {}) {
    cmds.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(1)} ${textY.toFixed(1)} Tm (${pdfEscape(text)}) Tj ET`);
  }

  function startNewPage() {
    if (cmds.length) pages.push(cmds.join("\n"));
    cmds = [];
    y = pageHeight - 48;
    // Subtle continuation header
    drawText(draft.clinicName || "DoctorPrime Clinic", marginX, pageHeight - 28, { font: "F2", size: 9, rgb: "0.37 0.09 0.92" });
    drawText(`${draft.title || "Clinical Report"}  |  ${draft.patientName || "Patient"}`, pageWidth - marginX - 240, pageHeight - 28, { font: "F1", size: 8.5, rgb: "0.40 0.37 0.56" });
    drawLine(marginX, pageHeight - 34, pageWidth - marginX, pageHeight - 34, "0.90 0.87 0.96", 0.7);
  }

  function ensureSpace(neededHeight) {
    if (y - neededHeight < bottomLimit) {
      startNewPage();
    }
  }

  // Page 1 Header banner
  drawRect(marginX, y - 54, contentWidth, 58, "0.98 0.97 1.00", "0.86 0.82 0.96");
  drawRect(marginX, y - 54, 5, 58, "0.37 0.09 0.92");
  drawText(draft.clinicName || "DoctorPrime Clinic", marginX + 16, y - 16, { font: "F2", size: 15, rgb: "0.08 0.07 0.16" });
  drawText(
    `${draft.doctorName || "Attending Physician"}${draft.doctorDesignation ? ` - ${draft.doctorDesignation}` : ""}`,
    marginX + 16,
    y - 32,
    { font: "F1", size: 10, rgb: "0.40 0.37 0.56" }
  );
  drawText(`Ref: ${draft.reportRef || "DP-REPORT"}`, pageWidth - marginX - 135, y - 16, { font: "F2", size: 9.5, rgb: "0.37 0.09 0.92" });
  drawText(`Date: ${formatDateReadable(draft.reportDate)}`, pageWidth - marginX - 135, y - 32, { font: "F1", size: 9.5, rgb: "0.24 0.21 0.38" });
  y -= 72;

  // Report Title
  drawText(draft.title || "Clinical Report", marginX, y, { font: "F2", size: 16, rgb: "0.08 0.07 0.16" });
  y -= 18;
  drawLine(marginX, y, pageWidth - marginX, y, "0.37 0.09 0.92", 1.2);
  y -= 18;

  // Patient metadata bar
  drawRect(marginX, y - 30, contentWidth, 34, "0.97 0.96 1.00", "0.90 0.87 0.96");
  drawText("PATIENT:", marginX + 12, y - 11, { font: "F2", size: 8.5, rgb: "0.40 0.37 0.56" });
  drawText(draft.patientName || "Unspecified patient", marginX + 64, y - 11, { font: "F2", size: 10.5, rgb: "0.08 0.07 0.16" });
  drawText("PHONE:", marginX + 275, y - 11, { font: "F2", size: 8.5, rgb: "0.40 0.37 0.56" });
  drawText(draft.patientPhone || "Not recorded", marginX + 318, y - 11, { font: "F1", size: 10, rgb: "0.08 0.07 0.16" });
  drawText("TEMPLATE:", marginX + 12, y - 24, { font: "F2", size: 8, rgb: "0.40 0.37 0.56" });
  drawText(draft.templateName || "Clinical Report", marginX + 64, y - 24, { font: "F1", size: 8.5, rgb: "0.40 0.37 0.56" });
  y -= 48;

  // Vitals strip (if enabled and at least one vital is filled)
  const v = draft.vitals || {};
  const vitalItems = [
    v.bp && ["BP", v.bp],
    v.pulse && ["Pulse", v.pulse],
    v.temp && ["Temp", v.temp],
    v.spo2 && ["SpO2", v.spo2],
    v.weight && ["Weight", v.weight],
  ].filter(Boolean);

  if (draft.includeVitals && vitalItems.length > 0) {
    ensureSpace(46);
    drawRect(marginX, y - 28, contentWidth, 32, "1 1 1", "0.90 0.87 0.96");
    drawText("VITALS", marginX + 12, y - 10, { font: "F2", size: 8.5, rgb: "0.37 0.09 0.92" });
    const vitalLine = vitalItems.map(([k, val]) => `${k}: ${val}`).join("    |    ");
    drawText(vitalLine, marginX + 12, y - 22, { font: "F1", size: 9.5, rgb: "0.08 0.07 0.16" });
    y -= 44;
  }

  // Lab / Parameters table
  const labRows = (draft.labRows || []).filter(
    (row) => (row.parameter || "").trim() || (row.value || "").trim()
  );
  if (draft.includeLabTable && labRows.length > 0) {
    ensureSpace(48);
    drawText("DIAGNOSTIC PARAMETERS & RESULTS", marginX, y, { font: "F2", size: 9.5, rgb: "0.37 0.09 0.92" });
    y -= 14;

    // Table header
    const colX = [marginX, marginX + 185, marginX + 268, marginX + 332, marginX + 432];
    drawRect(marginX, y - 14, contentWidth, 18, "0.94 0.91 1.00", "0.86 0.82 0.96");
    drawText("PARAMETER", colX[0] + 8, y - 9, { font: "F2", size: 8, rgb: "0.30 0.25 0.48" });
    drawText("RESULT", colX[1] + 6, y - 9, { font: "F2", size: 8, rgb: "0.30 0.25 0.48" });
    drawText("UNIT", colX[2] + 6, y - 9, { font: "F2", size: 8, rgb: "0.30 0.25 0.48" });
    drawText("REF. RANGE", colX[3] + 6, y - 9, { font: "F2", size: 8, rgb: "0.30 0.25 0.48" });
    drawText("STATUS", colX[4] + 6, y - 9, { font: "F2", size: 8, rgb: "0.30 0.25 0.48" });
    y -= 18;

    for (let i = 0; i < labRows.length; i += 1) {
      const row = labRows[i];
      ensureSpace(22);
      const rowBg = i % 2 === 1 ? "0.99 0.98 1.00" : "1 1 1";
      drawRect(marginX, y - 15, contentWidth, 19, rowBg, "0.92 0.90 0.97");
      const statusLower = String(row.status || "Normal").toLowerCase();
      const statusRgb =
        statusLower === "critical" || statusLower === "high" || statusLower === "low"
          ? "0.75 0.07 0.24"
          : statusLower === "borderline"
            ? "0.71 0.33 0.04"
            : "0.06 0.46 0.43";

      drawText(String(row.parameter || "—").slice(0, 32), colX[0] + 8, y - 10, { font: "F2", size: 9, rgb: "0.08 0.07 0.16" });
      drawText(String(row.value || "—").slice(0, 14), colX[1] + 6, y - 10, { font: "F2", size: 9, rgb: "0.08 0.07 0.16" });
      drawText(String(row.unit || "—").slice(0, 12), colX[2] + 6, y - 10, { font: "F1", size: 8.5, rgb: "0.40 0.37 0.56" });
      drawText(String(row.range || "—").slice(0, 18), colX[3] + 6, y - 10, { font: "F1", size: 8.5, rgb: "0.40 0.37 0.56" });
      drawText(String(row.status || "Normal").slice(0, 12), colX[4] + 6, y - 10, { font: "F2", size: 8.5, rgb: statusRgb });
      y -= 19;
    }
    y -= 14;
  }

  // Clinical Sections
  for (const section of draft.sections || []) {
    const heading = (section.heading || "").trim();
    const lines = wrapParagraphs(section.body || "", 86);
    if (!heading && lines.every((l) => !l)) continue;

    ensureSpace(34);
    if (heading) {
      drawText(heading.toUpperCase(), marginX, y, { font: "F2", size: 9.5, rgb: "0.37 0.09 0.92" });
      y -= 5;
      drawLine(marginX, y, pageWidth - marginX, y, "0.90 0.87 0.96", 0.6);
      y -= 13;
    }

    for (const line of lines) {
      if (!line) {
        y -= 6;
        continue;
      }
      ensureSpace(15);
      drawText(line, marginX + 2, y, { font: "F1", size: 10, rgb: "0.14 0.12 0.24" });
      y -= 14;
    }
    y -= 8;
  }

  // Sign-off block
  ensureSpace(64);
  y -= 8;
  drawLine(marginX, y, pageWidth - marginX, y, "0.90 0.87 0.96", 0.8);
  y -= 18;
  drawText("Electronically signed by", marginX, y, { font: "F3", size: 9, rgb: "0.40 0.37 0.56" });
  drawText(draft.doctorName || "Attending Physician", marginX, y - 14, { font: "F2", size: 11, rgb: "0.08 0.07 0.16" });
  if (draft.doctorDesignation) {
    drawText(draft.doctorDesignation, marginX, y - 27, { font: "F1", size: 9, rgb: "0.40 0.37 0.56" });
  }
  if (draft.footerNote) {
    const footerLines = wrapLine(draft.footerNote, 76);
    let fy = y - 14;
    for (const fl of footerLines.slice(0, 2)) {
      drawText(fl, marginX + 210, fy, { font: "F1", size: 8, rgb: "0.45 0.42 0.58" });
      fy -= 11;
    }
  }

  if (cmds.length) pages.push(cmds.join("\n"));

  // Stamp page numbers at the bottom of every page
  const totalPages = pages.length;
  const finalizedStreams = pages.map((stream, index) => {
    const footer = `BT /F1 8 Tf 0.50 0.47 0.64 rg 1 0 0 1 ${marginX} 26 Tm (DoctorPrime Clinical Record  |  ${pdfEscape(draft.reportRef || "")}) Tj ET\n`
      + `BT /F1 8 Tf 0.50 0.47 0.64 rg 1 0 0 1 ${pageWidth - marginX - 54} 26 Tm (Page ${index + 1} of ${totalPages}) Tj ET`;
    return `${stream}\n${footer}`;
  });

  // Assemble PDF objects:
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Helvetica-Oblique
  // Then for each page i: (6 + 2*i) Page object, (7 + 2*i) Content stream
  const objects = [];
  const pageObjNums = [];
  for (let i = 0; i < finalizedStreams.length; i += 1) {
    pageObjNums.push(6 + i * 2);
  }

  objects[1] = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>\nendobj\n`;
  objects[3] = "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n";
  objects[4] = "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n";
  objects[5] = "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>\nendobj\n";

  const encoder = new TextEncoder();

  for (let i = 0; i < finalizedStreams.length; i += 1) {
    const pageNum = 6 + i * 2;
    const contentNum = pageNum + 1;
    const streamData = finalizedStreams[i];
    const streamLen = encoder.encode(streamData).length;
    objects[pageNum] = `${pageNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentNum} 0 R >>\nendobj\n`;
    objects[contentNum] = `${contentNum} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamData}\nendstream\nendobj\n`;
  }

  const parts = [];
  let byteOffset = 0;
  const pushChunk = (text) => {
    const encoded = encoder.encode(text);
    parts.push(encoded);
    byteOffset += encoded.length;
  };

  pushChunk("%PDF-1.4\n%DoctorPrime\n");

  const offsets = [0];
  for (let num = 1; num < objects.length; num += 1) {
    offsets[num] = byteOffset;
    pushChunk(objects[num]);
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let num = 1; num < objects.length; num += 1) {
    xref += `${String(offsets[num]).padStart(10, "0")} 00000 n \n`;
  }
  pushChunk(xref);

  const metaJson = JSON.stringify(draft);
  const metaB64 = encodeUtf8ToBase64(metaJson);
  pushChunk(`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n${METADATA_PREFIX}${metaB64}\n%%EOF\n`);

  const totalBytes = parts.reduce((sum, arr) => sum + arr.length, 0);
  const output = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const part of parts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

export function extractReportDraftFromPdf(bytes) {
  try {
    const raw = new TextDecoder("latin1").decode(bytes);
    const idx = raw.lastIndexOf(METADATA_PREFIX);
    if (idx === -1) return null;
    const after = raw.slice(idx + METADATA_PREFIX.length);
    const lineEnd = after.search(/[\r\n]/);
    const b64 = (lineEnd === -1 ? after : after.slice(0, lineEnd)).trim();
    if (!b64) return null;
    const parsed = JSON.parse(decodeBase64ToUtf8(b64));
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}
