"use client";
import { CmsText, CmsBody, CmsFaq } from "@/lib/toolijo-editorial/Slots";


import { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import type { Cell } from "exceljs";
import {
  FileSpreadsheet,
  FileText,
  Upload,
  X,
  Download,
  LayoutTemplate,
  Table2,
  Check,
} from "lucide-react";

type ConversionMode =
  | "layout"
  | "tables";

type SheetOutput = "single" | "separate";

type PdfTextItem = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type PdfRow = {
  y: number;
  items: PdfTextItem[];
};

type PdfOperatorValue =
  | number
  | ArrayLike<number>
  | null
  | undefined;

type PdfOperatorArgs =
  PdfOperatorValue[];

type PdfTextContentResult = Awaited<
  ReturnType<import("pdfjs-dist").PDFPageProxy["getTextContent"]>
>;

// Read the same PDF.js text chunks without requiring stream async iteration.
const readPdfTextContent = async (
  page: import("pdfjs-dist").PDFPageProxy
): Promise<PdfTextContentResult> => {
  // PDF.js handles pure XFA forms without reading a text stream.
  if (page.isPureXfa) {
    return page.getTextContent();
  }

  const reader = page.streamTextContent().getReader();
  const textContent: PdfTextContentResult = {
    items: [],
    styles: Object.create(null),
    lang: null,
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      textContent.lang ??= value.lang;
      Object.assign(textContent.styles, value.styles);
      textContent.items.push(...value.items);
    }
  } finally {
    reader.releaseLock();
  }

  return textContent;
};

const faqItems = [
  {
    "question": "How do I convert PDF to Excel?",
    "answer": "Upload one PDF with selectable text. Choose Single Sheet or Separate Sheets, then select Optimized for tables or Keep style and layout. Click Convert to Excel and download the XLSX workbook. Review the extracted cells against the PDF before using the data."
  },
  {
    "question": "Which PDF to Excel conversion mode should I choose?",
    "answer": "Choose Optimized for tables for rows and columns in a text-based PDF. Choose Keep style and layout when you also want to retain the approximate placement of text and supported table borders. Complex layouts can need corrections in either mode."
  },
  {
    "question": "Can I convert a multipage PDF to one Excel sheet?",
    "answer": "Yes. Select Single Sheet to put content from all PDF pages in an All Pages worksheet. Content follows page order, and headers or footers may repeat. The tool previews the first PDF page, while conversion processes all pages."
  },
  {
    "question": "Can each PDF page become a separate Excel sheet?",
    "answer": "Yes. Select Separate Sheets before converting. The workbook creates a Page 1, Page 2 and subsequent worksheet for each PDF page. This can make it easier to compare each sheet with its source page."
  },
  {
    "question": "Can this tool convert a scanned PDF to Excel with OCR?",
    "answer": "This version reads selectable text already present in the PDF and does not run OCR. A page containing only a scan or photograph has no text for the converter to extract. A scan that already has a readable text layer may work, depending on the quality and positioning of that layer."
  },
  {
    "question": "Will the Excel file keep the original PDF formatting?",
    "answer": "Keep style and layout attempts to retain text placement and supported table borders. A PDF and a spreadsheet organize content differently, so matching the original design exactly is not guaranteed. Review merged areas, reading order, column widths and wrapped text after downloading."
  },
  {
    "question": "Does converting a PDF recreate Excel formulas?",
    "answer": "The converter reads the text visible in the PDF. It does not recover original spreadsheet formulas or calculate new totals. Check amounts, dates, decimal separators and identifiers such as account numbers. You may need to set cell types and add formulas in your spreadsheet application."
  },
  {
    "question": "What format does the PDF to Excel converter download?",
    "answer": "The output is an XLSX workbook with the same base filename as the uploaded PDF. Open it in a spreadsheet application that supports XLSX. The converter does not export the older XLS format or a CSV file."
  },
  {
    "question": "Can I convert a password-protected PDF?",
    "answer": "This converter has no password-entry or decryption step. Use an unlocked copy that you are permitted to process. An encrypted, damaged or unsupported PDF may fail to open or convert."
  },
  {
    "question": "Is this PDF to Excel converter free and browser-based?",
    "answer": "If you need a PDF to Excel converter free of account requirements, Toolijo processes one PDF at a time in your browser. PDF reading and XLSX creation run on your device. The required libraries load when needed, and larger or more complex files can take longer."
  }
];
const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Toolijo Convert PDF to Excel",
  url: "https://toolijo.com/convert-pdf-to-excel",
  description: "Convert PDF to Excel in your browser for free. Extract selectable table text, choose one sheet or separate sheets, and download an editable XLSX workbook.",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  isAccessibleForFree: true,
  provider: { "@type": "Organization", name: "Toolijo", url: "https://toolijo.com" },
};
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question", name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function PdfToExcelPage() {
  const inputRef =
    useRef<HTMLInputElement>(null);

  const resultSectionRef =
    useRef<HTMLDivElement>(null);

  const [file, setFile] =
    useState<File | null>(null);

  const [pageCount, setPageCount] =
    useState(0);

  const [loading, setLoading] =
    useState(false);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  const [converting, setConverting] =
    useState(false);

  const [progress, setProgress] =
    useState(0);

  const [downloadUrl, setDownloadUrl] =
    useState<string | null>(null);

  const [conversionMode, setConversionMode] =
    useState<ConversionMode>("tables");

  const [sheetOutput, setSheetOutput] =
    useState<SheetOutput>("single");

  const clearResult = () => {
    if (downloadUrl) {
      URL.revokeObjectURL(
        downloadUrl
      );
    }

    setDownloadUrl(null);
    setProgress(0);
  };

  const createPdfPreview = async (
    selectedFile: File
  ) => {
    const pdfjsLib =
      await import("pdfjs-dist");

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "/pdf.worker.min.mjs";

    const arrayBuffer =
      await selectedFile.arrayBuffer();

    const loadingTask =
      pdfjsLib.getDocument({
        data: new Uint8Array(
          arrayBuffer
        ),
      });

    const pdf =
      await loadingTask.promise;

    const page =
      await pdf.getPage(1);

    const viewport =
      page.getViewport({
        scale: 1.3,
      });

    const canvas =
      document.createElement(
        "canvas"
      );

    const context =
      canvas.getContext("2d");

    if (!context) return null;

    canvas.width =
      Math.ceil(viewport.width);

    canvas.height =
      Math.ceil(viewport.height);

    await page.render({
      canvas,
      canvasContext: context,
      viewport,
    }).promise;

    return canvas.toDataURL(
      "image/jpeg",
      0.92
    );
  };

  const loadPdf = async (
    selectedFile: File
  ) => {
    try {
      setLoading(true);
      clearResult();

      const bytes =
        await selectedFile.arrayBuffer();

      const pdf =
        await PDFDocument.load(bytes);

      const preview =
        await createPdfPreview(
          selectedFile
        );

      setFile(selectedFile);

      setPageCount(
        pdf.getPageCount()
      );

      setPreviewUrl(preview);
      setConversionMode("tables");
      setSheetOutput("single");
    } catch (error) {
      console.error(
        "PDF to Excel load error:",
        error
      );

      alert(
        "Unable to open this PDF."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (
    selectedFile?: File
  ) => {
    if (!selectedFile) return;

    if (
      selectedFile.type !==
      "application/pdf"
    ) {
      alert(
        "Please choose a PDF file."
      );

      return;
    }

    loadPdf(selectedFile);
  };

  const resetTool = () => {
    clearResult();

    setFile(null);
    setPageCount(0);
    setPreviewUrl(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const groupItemsIntoRows = (
    items: PdfTextItem[]
  ) => {
    const rows: PdfRow[] = [];

    const sorted =
      [...items].sort(
        (a, b) => {
          const yDifference =
            b.y - a.y;

          if (
            Math.abs(
              yDifference
            ) > 3
          ) {
            return yDifference;
          }

          return a.x - b.x;
        }
      );

    for (const item of sorted) {
      let targetRow =
        rows.find(
          (row) =>
            Math.abs(
              row.y - item.y
            ) <= 3
        );

      if (!targetRow) {
        targetRow = {
          y: item.y,
          items: [],
        };

        rows.push(targetRow);
      }

      targetRow.items.push(item);
    }

    rows.sort(
      (a, b) => b.y - a.y
    );

    for (const row of rows) {
      row.items.sort(
        (a, b) => a.x - b.x
      );
    }

    return rows;
  };

  const collapseLongTextBlocks = (
    rows: PdfRow[]
  ) => {
    const result: PdfRow[] = [];

    let index = 0;

    while (index < rows.length) {
      const current = rows[index];

      /*
        Only consider single-item rows.
        This keeps real table rows untouched.
      */

      if (
        current.items.length !== 1
      ) {
        result.push(current);
        index++;
        continue;
      }

      const blockRows: PdfRow[] = [
        current,
      ];

      let nextIndex =
        index + 1;

      while (
        nextIndex < rows.length
      ) {
        const next =
          rows[nextIndex];

        if (
          next.items.length !== 1
        ) {
          break;
        }

        const previous =
          blockRows[
            blockRows.length - 1
          ];

        const previousItem =
          previous.items[0];

        const nextItem =
          next.items[0];

        const sameLeftArea =
          Math.abs(
            previousItem.x -
              nextItem.x
          ) <= 45;

        const closeVertically =
          Math.abs(
            previous.y -
              next.y
          ) <= 18;

        if (
          !sameLeftArea ||
          !closeVertically
        ) {
          break;
        }

        blockRows.push(next);
        nextIndex++;
      }

      const combinedLength =
        blockRows.reduce(
          (total, row) =>
            total +
            row.items[0].text
              .trim().length,
          0
        );

      /*
        Short address lines stay separate.
        Only longer paragraph-like blocks
        are collapsed into one Excel row.
      */

      if (
        blockRows.length >= 2 &&
        combinedLength >= 55
      ) {
        const firstItem =
          blockRows[0].items[0];

        const combinedText =
          blockRows
            .map((row) =>
              row.items[0].text.trim()
            )
            .join(" ");

        result.push({
          y: blockRows[0].y,
          items: [
            {
              ...firstItem,
              text: combinedText,
              width:
                blockRows.reduce(
                  (
                    total,
                    row
                  ) =>
                    total +
                    Math.max(
                      row.items[0]
                        .width,
                      0
                    ),
                  0
                ),
            },
          ],
        });

        index = nextIndex;
        continue;
      }

      result.push(current);
      index++;
    }

    return result;
  };

  const detectColumns = (
    rows: PdfRow[]
  ) => {
    const tableRows =
      rows.filter(
        (row) =>
          row.items.length >= 2
      );

    const sourceRows =
      tableRows.length > 0
        ? tableRows
        : rows;

    const positions: number[] = [];

    for (const row of sourceRows) {
      for (const item of row.items) {
        positions.push(item.x);
      }
    }

    positions.sort(
      (a, b) => a - b
    );

    const clusters: number[] = [];

    const tolerance = 28;

    for (const x of positions) {
      let nearestIndex = -1;
      let nearestDistance =
        Number.POSITIVE_INFINITY;

      clusters.forEach(
        (clusterX, index) => {
          const distance =
            Math.abs(
              clusterX - x
            );

          if (
            distance <= tolerance &&
            distance <
              nearestDistance
          ) {
            nearestIndex =
              index;

            nearestDistance =
              distance;
          }
        }
      );

      if (
        nearestIndex === -1
      ) {
        clusters.push(x);
      } else {
        clusters[
          nearestIndex
        ] =
          (
            clusters[
              nearestIndex
            ] + x
          ) / 2;
      }
    }

    return clusters.sort(
      (a, b) => a - b
    );
  };

  const findNearestColumn = (
    x: number,
    columns: number[]
  ) => {
    let closestIndex = 0;

    let closestDistance =
      Number.POSITIVE_INFINITY;

    columns.forEach(
      (columnX, index) => {
        const distance =
          Math.abs(
            columnX - x
          );

        if (
          distance <
          closestDistance
        ) {
          closestDistance =
            distance;

          closestIndex =
            index;
        }
      }
    );

    return closestIndex;
  };

  const getTableHeaderRole = (text: string): "date" | "text" | "money" | null => {
    const label = text.toLowerCase().replace(/\([^)]*\)/g, "")
      .replace(/[£$€¥]/g, "").replace(/\s+/g, " ").trim();
    if (/^(?:(?:transaction|posting|value) )?date$/.test(label)) return "date";
    if (/^(?:description|details|particulars|narrative|reference|ref|type|transaction type)$/.test(label)) return "text";
    if (/^(?:paid in|paid out|money in|money out|credit|credits|debit|debits|deposit|deposits|withdrawal|withdrawals|amount|balance|running balance)$/.test(label)) return "money";
    return null;
  };

  const findSharedTableHeader = (pages: PdfRow[][]): PdfTextItem[] | null => {
    const candidates = new Map<string, { items: PdfTextItem[]; count: number }>();
    for (const rows of pages) {
      for (const row of rows) {
        const items = [...row.items].sort((a, b) => a.x - b.x);
        const roles = items.map((item) => getTableHeaderRole(item.text));
        // Only use complete, clearly recognized header rows. Otherwise retain
        // the existing position-based column detection for this document.
        if (items.length < 3 || roles.some((role) => role === null) ||
            !roles.includes("date") || !roles.includes("text") || !roles.includes("money")) continue;
        if (items.some((item, index) => index > 0 && item.x - items[index - 1].x < 12)) continue;
        const key = items.map((item) => item.text.toLowerCase().replace(/\s+/g, " ").trim()).join("|");
        const existing = candidates.get(key);
        if (existing) existing.count++;
        else candidates.set(key, { items, count: 1 });
      }
    }
    let best: { items: PdfTextItem[]; count: number } | null = null;
    for (const candidate of candidates.values()) {
      if (!best || candidate.count > best.count) best = candidate;
    }
    return best?.items ?? null;
  };

  const mapSingleTableColumn = (item: PdfTextItem, row: PdfRow, header: PdfTextItem[]) => {
    const fallback = findNearestColumn(item.x, header.map((cell) => cell.x));
    const dateIndex = header.findIndex((cell) => getTableHeaderRole(cell.text) === "date");
    if (dateIndex < 0 || row.items.length < 3) return fallback;
    const dateLeft = header[dateIndex].x - 4;
    const dateRight = header[dateIndex + 1]?.x ?? Number.POSITIVE_INFINITY;
    const dateText = row.items.filter((cell) => cell.x >= dateLeft && cell.x < dateRight - 4)
      .map((cell) => cell.text.trim()).join(" ");
    const isDate = /^(?:\d{1,4}[/.\-]\d{1,2}(?:[/.\-]\d{1,4})?|\d{1,2} [a-z]{3,9}(?: \d{2,4})?|[a-z]{3,9} \d{1,2}(?:,? \d{2,4})?)$/i.test(dateText);
    const isAmount = /^(?:[+-]?\s*[£$€¥]?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:GBP|USD|EUR))?|\([£$€¥]?\d[\d,]*(?:\.\d+)?\))$/.test(item.text.trim());
    if (!isDate || !isAmount) return fallback;
    // Numbers are frequently right aligned in PDF tables. Their center must
    // stay in the band belonging to the header, instead of selecting whichever
    // header happens to be nearest to the number's left edge.
    const center = item.x + Math.max(item.width, 0) / 2;
    let band = -1;
    for (let index = 0; index < header.length; index++) {
      if (center >= header[index].x - 2) band = index;
    }
    return band >= 0 && getTableHeaderRole(header[band].text) === "money" ? band : fallback;
  };

  const convertKeepLayoutExcel = async () => {
    if (!file) return;

    try {
      setConverting(true);
      clearResult();

      const pdfjsLib =
        await import("pdfjs-dist");

      const ExcelJS =
        await import("exceljs");

      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "/pdf.worker.min.mjs";

      const arrayBuffer =
        await file.arrayBuffer();

      const loadingTask =
        pdfjsLib.getDocument({
          data: new Uint8Array(
            arrayBuffer
          ),
        });

      const pdf =
        await loadingTask.promise;

      const workbook =
        new ExcelJS.Workbook();

      workbook.creator =
        "PDF Tools";

      workbook.created =
        new Date();

      if (sheetOutput === "single" && pdf.numPages * 48 > 1048576) {
        throw new Error("Single Sheet exceeds Excel's row limit. Use Separate Sheets.");
      }
      const combinedWorksheet = sheetOutput === "single"
        ? workbook.addWorksheet("All Pages")
        : null;

      for (
        let pageNumber = 1;
        pageNumber <= pdf.numPages;
        pageNumber++
      ) {
        const page =
          await pdf.getPage(
            pageNumber
          );

        const viewport =
          page.getViewport({
            scale: 1,
          });

        const textContent =
          await readPdfTextContent(page);

        const worksheet = combinedWorksheet ??
          workbook.addWorksheet(`Page ${pageNumber}`);

        /*
          A fine Excel grid lets us keep
          PDF text close to its original
          x / y position.
        */

        const totalColumns = 24;
        const totalRows = 48;
        const rowOffset = sheetOutput === "single"
          ? (pageNumber - 1) * totalRows : 0;

        for (
          let columnIndex = 1;
          columnIndex <= totalColumns;
          columnIndex++
        ) {
          worksheet.getColumn(
            columnIndex
          ).width = 5.2;
        }

        for (
          let rowIndex = 1;
          rowIndex <= totalRows;
          rowIndex++
        ) {
          worksheet.getRow(
            rowOffset + rowIndex
          ).height = 12;
        }

        for (
          const rawItem of
          textContent.items
        ) {
          if (!("str" in rawItem)) {
            continue;
          }

          const text =
            rawItem.str;

          if (!text.trim()) {
            continue;
          }

          const transform =
            rawItem.transform;

          const x =
            Math.max(
              0,
              transform[4]
            );

          const pdfY =
            transform[5];

          const yFromTop =
            Math.max(
              0,
              viewport.height -
                pdfY
            );

          const columnIndex =
            Math.max(
              1,
              Math.min(
                totalColumns,
                Math.round(
                  (x / viewport.width) *
                    (totalColumns - 1)
                ) + 1
              )
            );

          const rowIndex =
            Math.max(
              1,
              Math.min(
                totalRows,
                Math.round(
                  (yFromTop / viewport.height) *
                    (totalRows - 1)
                ) + 1
              )
            );

          let targetColumn =
            columnIndex;

          let targetCell =
            worksheet.getCell(
              rowOffset + rowIndex,
              targetColumn
            );

          /*
            If another PDF fragment already
            occupies this Excel cell, move
            the new fragment into the next
            available nearby cell instead
            of joining unrelated text.
          */

          while (
            targetCell.value &&
            String(
              targetCell.value
            ).trim() &&
            targetColumn <
              totalColumns
          ) {
            targetColumn += 1;

            targetCell =
              worksheet.getCell(
                rowOffset + rowIndex,
                targetColumn
              );
          }

          if (
            targetCell.value &&
            String(
              targetCell.value
            ).trim()
          ) {
            targetCell.value =
              `${targetCell.value} ${text}`;
          } else {
            targetCell.value =
              text;
          }

          const fontSize =
            Math.max(
              7,
              Math.min(
                30,
                Math.abs(
                  transform[3]
                ) ||
                  Math.abs(
                    transform[0]
                  ) ||
                  10
              )
            );

          const fontName =
            "fontName" in rawItem
              ? String(
                  rawItem.fontName
                ).toLowerCase()
              : "";

          targetCell.font = {
            name: "Arial",
            size: Math.round(
              fontSize
            ),
            bold:
              fontName.includes(
                "bold"
              ),
            italic:
              fontName.includes(
                "italic"
              ) ||
              fontName.includes(
                "oblique"
              ),
          };

          /*
            Keep every extracted PDF text fragment
            inside one real Excel cell.
            Do not merge surrounding cells.
          */

          targetCell.alignment = {
            vertical: "middle",
            horizontal: "left",
            wrapText: false,
          };
        }

        /*
          Detect simple vector table lines from the PDF
          and map them to Excel cell borders.
        */

        const applyCellBorder = (
          cell: Cell,
          side:
            | "top"
            | "bottom"
            | "left"
            | "right"
        ) => {
          const current =
            cell.border || {};

          cell.border = {
            ...current,

            [side]: {
              style: "thin",
              color: {
                argb: "FFCBD5E1",
              },
            },
          };
        };

        const mapXToColumn = (
          x: number
        ) =>
          Math.max(
            1,
            Math.min(
              totalColumns,
              Math.round(
                (x /
                  viewport.width) *
                  (totalColumns - 1)
              ) + 1
            )
          );

        const mapYToRow = (
          y: number
        ) =>
          Math.max(
            1,
            Math.min(
              totalRows,
              Math.round(
                (y /
                  viewport.height) *
                  (totalRows - 1)
              ) + 1
            )
          );

        type BorderSegment = {
          x1: number;
          y1: number;
          x2: number;
          y2: number;
        };

        let detectedBorderCount = 0;

        const drawExcelSegment = (
          segment: BorderSegment
        ) => {
          const dx =
            Math.abs(
              segment.x2 -
                segment.x1
            );

          const dy =
            Math.abs(
              segment.y2 -
                segment.y1
            );

          /*
            Ignore very small vector marks.
          */

          if (
            dx < 8 &&
            dy < 8
          ) {
            return;
          }

          /*
            Horizontal PDF line.
          */

          if (dy <= 2.5) {
            const startColumn =
              mapXToColumn(
                Math.min(
                  segment.x1,
                  segment.x2
                )
              );

            const endColumn =
              mapXToColumn(
                Math.max(
                  segment.x1,
                  segment.x2
                )
              );

            const rowIndex =
              mapYToRow(
                (
                  segment.y1 +
                  segment.y2
                ) / 2
              );

            for (
              let column =
                startColumn;
              column <=
              endColumn;
              column++
            ) {
              applyCellBorder(
                worksheet.getCell(
                  rowOffset + rowIndex,
                  column
                ),
                "bottom"
              );
            }

            detectedBorderCount++;
            return;
          }

          /*
            Vertical PDF line.
          */

          if (dx <= 2.5) {
            const startRow =
              mapYToRow(
                Math.min(
                  segment.y1,
                  segment.y2
                )
              );

            const endRow =
              mapYToRow(
                Math.max(
                  segment.y1,
                  segment.y2
                )
              );

            const columnIndex =
              mapXToColumn(
                (
                  segment.x1 +
                  segment.x2
                ) / 2
              );

            for (
              let row =
                startRow;
              row <= endRow;
              row++
            ) {
              applyCellBorder(
                worksheet.getCell(
                  rowOffset + row,
                  columnIndex
                ),
                "right"
              );
            }

            detectedBorderCount++;
          }
        };

        try {
          const operatorList =
            await page.getOperatorList();

          const OPS =
            pdfjsLib.OPS as Record<
              string,
              number
            >;

          const identity = [
            1, 0, 0, 1, 0, 0,
          ];

          let currentMatrix =
            [...identity];

          const matrixStack:
            number[][] = [];

          let pendingSegments:
            BorderSegment[] = [];

          const multiplyMatrix = (
            first: number[],
            second: number[]
          ) => {
            return [
              first[0] *
                second[0] +
                first[2] *
                  second[1],

              first[1] *
                second[0] +
                first[3] *
                  second[1],

              first[0] *
                second[2] +
                first[2] *
                  second[3],

              first[1] *
                second[2] +
                first[3] *
                  second[3],

              first[0] *
                second[4] +
                first[2] *
                  second[5] +
                first[4],

              first[1] *
                second[4] +
                first[3] *
                  second[5] +
                first[5],
            ];
          };

          const applyMatrix = (
            x: number,
            y: number,
            matrix: number[]
          ) => {
            return {
              x:
                matrix[0] * x +
                matrix[2] * y +
                matrix[4],

              y:
                matrix[1] * x +
                matrix[3] * y +
                matrix[5],
            };
          };

          const toViewportPoint = (
            x: number,
            y: number
          ) => {
            const transformed =
              applyMatrix(
                x,
                y,
                currentMatrix
              );

            return applyMatrix(
              transformed.x,
              transformed.y,
              viewport.transform
            );
          };

          const flushStroke =
            () => {
              for (
                const segment of
                pendingSegments
              ) {
                drawExcelSegment(
                  segment
                );
              }

              pendingSegments = [];
            };

          for (
            let operatorIndex = 0;
            operatorIndex <
            operatorList.fnArray.length;
            operatorIndex++
          ) {
            const fn =
              operatorList.fnArray[
                operatorIndex
              ];

            const rawArgs =
              operatorList.argsArray[
                operatorIndex
              ] as
                | PdfOperatorArgs
                | undefined;

            if (
              fn === OPS.save
            ) {
              matrixStack.push(
                [
                  ...currentMatrix,
                ]
              );

              continue;
            }

            if (
              fn === OPS.restore
            ) {
              currentMatrix =
                matrixStack.pop() ||
                [...identity];

              continue;
            }

            if (
              fn === OPS.transform &&
              rawArgs &&
              rawArgs.length >= 6
            ) {
              currentMatrix =
                multiplyMatrix(
                  currentMatrix,
                  [
                    Number(
                      rawArgs[0]
                    ),
                    Number(
                      rawArgs[1]
                    ),
                    Number(
                      rawArgs[2]
                    ),
                    Number(
                      rawArgs[3]
                    ),
                    Number(
                      rawArgs[4]
                    ),
                    Number(
                      rawArgs[5]
                    ),
                  ]
                );

              continue;
            }

            if (
              fn ===
              OPS.constructPath
            ) {
              if (
                !rawArgs ||
                rawArgs.length < 2
              ) {
                continue;
              }

              const rawOperations =
                rawArgs[0];

              const rawCoordinates =
                rawArgs[1];

              /*
                Handle the common PDF.js
                constructPath representation.
              */

              if (
                !rawOperations ||
                typeof rawOperations ===
                  "number" ||
                !rawCoordinates ||
                typeof rawCoordinates ===
                  "number"
              ) {
                continue;
              }

              const pathOperations =
                Array.from(
                  rawOperations
                ) as number[];

              const coordinates =
                Array.from(
                  rawCoordinates
                ) as number[];

              let coordinateIndex =
                0;

              let currentPoint:
                | {
                    x: number;
                    y: number;
                  }
                | null = null;

              let subpathStart:
                | {
                    x: number;
                    y: number;
                  }
                | null = null;

              for (
                const pathOperation of
                pathOperations
              ) {
                if (
                  pathOperation ===
                  OPS.moveTo
                ) {
                  const point =
                    toViewportPoint(
                      coordinates[
                        coordinateIndex
                      ],
                      coordinates[
                        coordinateIndex +
                          1
                      ]
                    );

                  coordinateIndex +=
                    2;

                  currentPoint =
                    point;

                  subpathStart =
                    point;

                  continue;
                }

                if (
                  pathOperation ===
                  OPS.lineTo
                ) {
                  const nextPoint =
                    toViewportPoint(
                      coordinates[
                        coordinateIndex
                      ],
                      coordinates[
                        coordinateIndex +
                          1
                      ]
                    );

                  coordinateIndex +=
                    2;

                  if (currentPoint) {
                    pendingSegments.push(
                      {
                        x1:
                          currentPoint.x,
                        y1:
                          currentPoint.y,
                        x2:
                          nextPoint.x,
                        y2:
                          nextPoint.y,
                      }
                    );
                  }

                  currentPoint =
                    nextPoint;

                  continue;
                }

                if (
                  pathOperation ===
                  OPS.rectangle
                ) {
                  const x =
                    coordinates[
                      coordinateIndex
                    ];

                  const y =
                    coordinates[
                      coordinateIndex +
                        1
                    ];

                  const width =
                    coordinates[
                      coordinateIndex +
                        2
                    ];

                  const height =
                    coordinates[
                      coordinateIndex +
                        3
                    ];

                  coordinateIndex +=
                    4;

                  const p1 =
                    toViewportPoint(
                      x,
                      y
                    );

                  const p2 =
                    toViewportPoint(
                      x + width,
                      y
                    );

                  const p3 =
                    toViewportPoint(
                      x + width,
                      y + height
                    );

                  const p4 =
                    toViewportPoint(
                      x,
                      y + height
                    );

                  pendingSegments.push(
                    {
                      x1: p1.x,
                      y1: p1.y,
                      x2: p2.x,
                      y2: p2.y,
                    },
                    {
                      x1: p2.x,
                      y1: p2.y,
                      x2: p3.x,
                      y2: p3.y,
                    },
                    {
                      x1: p3.x,
                      y1: p3.y,
                      x2: p4.x,
                      y2: p4.y,
                    },
                    {
                      x1: p4.x,
                      y1: p4.y,
                      x2: p1.x,
                      y2: p1.y,
                    }
                  );

                  currentPoint =
                    p1;

                  subpathStart =
                    p1;

                  continue;
                }

                if (
                  pathOperation ===
                  OPS.closePath
                ) {
                  if (
                    currentPoint &&
                    subpathStart
                  ) {
                    pendingSegments.push(
                      {
                        x1:
                          currentPoint.x,
                        y1:
                          currentPoint.y,
                        x2:
                          subpathStart.x,
                        y2:
                          subpathStart.y,
                      }
                    );

                    currentPoint =
                      subpathStart;
                  }

                  continue;
                }

                /*
                  Skip curve coordinates.
                */

                if (
                  pathOperation ===
                  OPS.curveTo
                ) {
                  coordinateIndex +=
                    6;
                  continue;
                }

                if (
                  pathOperation ===
                    OPS.curveTo2 ||
                  pathOperation ===
                    OPS.curveTo3
                ) {
                  coordinateIndex +=
                    4;
                }
              }

              continue;
            }

            if (
              fn === OPS.stroke ||
              fn ===
                OPS.closeStroke ||
              fn ===
                OPS.fillStroke ||
              fn ===
                OPS.eoFillStroke
            ) {
              flushStroke();
              continue;
            }

            if (
              fn === OPS.fill ||
              fn === OPS.eoFill
            ) {
              pendingSegments = [];
            }
          }

          /*
            Safe fallback:
            if vector borders were not available,
            add light borders to rows that look
            like structured table rows.
          */

          if (
            detectedBorderCount ===
            0
          ) {
            const fallbackItems:
              PdfTextItem[] = [];

            for (
              const rawItem of
              textContent.items
            ) {
              if (
                !("str" in rawItem)
              ) {
                continue;
              }

              const text =
                rawItem.str.trim();

              if (!text) {
                continue;
              }

              fallbackItems.push({
                text,
                x:
                  rawItem.transform[
                    4
                  ],
                y:
                  rawItem.transform[
                    5
                  ],
                width:
                  "width" in rawItem
                    ? rawItem.width
                    : 0,
                height:
                  "height" in rawItem
                    ? rawItem.height
                    : 0,
              });
            }

            const fallbackRows =
              groupItemsIntoRows(
                fallbackItems
              );

            for (
              const tableRow of
              fallbackRows
            ) {
              if (
                tableRow.items
                  .length < 3
              ) {
                continue;
              }

              const yFromTop =
                viewport.height -
                tableRow.y;

              const rowIndex =
                mapYToRow(
                  yFromTop
                );

              const startColumn =
                mapXToColumn(
                  Math.min(
                    ...tableRow.items.map(
                      (item) =>
                        item.x
                    )
                  )
                );

              const endColumn =
                mapXToColumn(
                  Math.max(
                    ...tableRow.items.map(
                      (item) =>
                        item.x +
                        Math.max(
                          item.width,
                          15
                        )
                    )
                  )
                );

              for (
                let column =
                  startColumn;
                column <=
                  endColumn;
                column++
              ) {
                applyCellBorder(
                  worksheet.getCell(
                    rowOffset + rowIndex,
                    column
                  ),
                  "bottom"
                );
              }
            }
          }
        } catch (borderError) {
          console.warn(
            "PDF border detection skipped:",
            borderError
          );
        }

        /*
          Add structured vertical borders for
          rows that clearly look like tables.
          This complements the PDF vector
          horizontal lines detected above.
        */

        try {
          const layoutItems:
            PdfTextItem[] = [];

          for (
            const rawItem of
            textContent.items
          ) {
            if (
              !("str" in rawItem)
            ) {
              continue;
            }

            const text =
              rawItem.str.trim();

            if (!text) {
              continue;
            }

            layoutItems.push({
              text,
              x:
                rawItem.transform[
                  4
                ],
              y:
                rawItem.transform[
                  5
                ],
              width:
                "width" in rawItem
                  ? rawItem.width
                  : 0,
              height:
                "height" in rawItem
                  ? rawItem.height
                  : 0,
            });
          }

          const structuredRows =
            groupItemsIntoRows(
              layoutItems
            );

          const tableRows =
            structuredRows.filter(
              (row) =>
                row.items.length >= 3
            );

          if (
            tableRows.length > 0
          ) {

            for (
              const tableRow of
              tableRows
            ) {
              const yFromTop =
                viewport.height -
                tableRow.y;

              const rowIndex =
                mapYToRow(
                  yFromTop
                );

              const usedColumns =
                tableRow.items
                  .map((item) =>
                    mapXToColumn(
                      item.x
                    )
                  )
                  .filter(
                    (
                      value,
                      index,
                      array
                    ) =>
                      array.indexOf(
                        value
                      ) === index
                  )
                  .sort(
                    (a, b) =>
                      a - b
                  );

              if (
                usedColumns.length <
                2
              ) {
                continue;
              }

              const firstColumn =
                usedColumns[0];

              const lastColumn =
                usedColumns[
                  usedColumns.length -
                    1
                ];

              /*
                Left border for every
                detected table column.
              */

              for (
                const column of
                usedColumns
              ) {
                applyCellBorder(
                  worksheet.getCell(
                    rowOffset + rowIndex,
                    column
                  ),
                  "left"
                );
              }

              /*
                Close the right side
                of the table.
              */

              applyCellBorder(
                worksheet.getCell(
                  rowOffset + rowIndex,
                  lastColumn
                ),
                "right"
              );

              /*
                Maintain a clean line
                across the whole row.
              */

              for (
                let column =
                  firstColumn;
                column <=
                  lastColumn;
                column++
              ) {
                applyCellBorder(
                  worksheet.getCell(
                    rowOffset + rowIndex,
                    column
                  ),
                  "bottom"
                );
              }
            }
          }
        } catch (
          structuredBorderError
        ) {
          console.warn(
            "Structured table borders skipped:",
            structuredBorderError
          );
        }

        worksheet.views = [
          {
            showGridLines:
              false,
          },
        ];

        if (sheetOutput !== "single" || pageNumber === 1) {
        worksheet.pageSetup = {
          orientation:
            viewport.width >
            viewport.height
              ? "landscape"
              : "portrait",

          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,

          margins: {
            left: 0.2,
            right: 0.2,
            top: 0.2,
            bottom: 0.2,
            header: 0,
            footer: 0,
          },
        };
        }

        setProgress(
          Math.round(
            (pageNumber /
              pdf.numPages) *
              100
          )
        );
      }

      const excelBuffer =
        await workbook.xlsx.writeBuffer();

      const bytes =
        new Uint8Array(
          excelBuffer
        );

      const blob =
        new Blob(
          [bytes],
          {
            type:
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }
        );

      const url =
        URL.createObjectURL(
          blob
        );

      setDownloadUrl(url);
      setProgress(100);

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 150);
    } catch (error) {
      console.error(
        "Keep Style Excel conversion error:",
        error
      );

      alert(
        "Unable to convert this PDF using Keep Style and Layout mode."
      );
    } finally {
      setConverting(false);
    }
  };

  const convertToExcel = async () => {
    if (!file) return;

    if (conversionMode === "layout") {
      await convertKeepLayoutExcel();
      return;
    }

    try {
      setConverting(true);
      clearResult();

      const pdfjsLib =
        await import("pdfjs-dist");

      const ExcelJS =
        await import("exceljs");

      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "/pdf.worker.min.mjs";

      const arrayBuffer =
        await file.arrayBuffer();

      const loadingTask =
        pdfjsLib.getDocument({
          data: new Uint8Array(
            arrayBuffer
          ),
        });

      const pdf =
        await loadingTask.promise;

      const workbook =
        new ExcelJS.Workbook();

      workbook.creator =
        "PDF Tools";

      workbook.created =
        new Date();

      let referenceWidth = 0;
      const readPageItems = async (pageNumber: number): Promise<PdfTextItem[]> => {
        const page =
          await pdf.getPage(
            pageNumber
          );

        const textContent =
          await readPdfTextContent(page);

        const items: PdfTextItem[] = [];

        for (
          const rawItem of
          textContent.items
        ) {
          if (
            !("str" in rawItem)
          ) {
            continue;
          }

          const text =
            rawItem.str.trim();

          if (!text) {
            continue;
          }

          const transform =
            rawItem.transform;

          items.push({
            text,
            x: transform[4],
            y: transform[5],
            width:
              "width" in rawItem
                ? rawItem.width
                : 0,
            height:
              "height" in rawItem
                ? rawItem.height
                : 0,
          });
        }

        if (sheetOutput === "single") {
          const width = page.getViewport({ scale: 1 }).width;
          if (!referenceWidth) referenceWidth = width;
          const ratio = width > 0 ? referenceWidth / width : 1;
          return items.map((item) => ({ ...item, x: item.x * ratio, width: item.width * ratio }));
        }
        return items;
      };

      const singlePages: PdfTextItem[][] = [];
      let sharedColumns: number[] = [];
      let sharedHeader: PdfTextItem[] | null = null;
      if (sheetOutput === "single") {
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
          singlePages.push(await readPageItems(pageNumber));
          setProgress(Math.round(pageNumber / pdf.numPages * 35));
        }
        const singlePageRows = singlePages.map((items) =>
          collapseLongTextBlocks(groupItemsIntoRows(items))
        );
        sharedHeader = findSharedTableHeader(singlePageRows);
        sharedColumns = sharedHeader ? sharedHeader.map((item) => item.x)
          : detectColumns(singlePageRows.flat());
        if (sharedColumns.length > 16384) {
          throw new Error("Single Sheet exceeds Excel's column limit. Use Separate Sheets.");
        }
      }
      const combinedWorksheet = sheetOutput === "single"
        ? workbook.addWorksheet("All Pages")
        : null;

      for (
        let pageNumber = 1;
        pageNumber <= pdf.numPages;
        pageNumber++
      ) {
        const items = singlePages[pageNumber - 1] ?? await readPageItems(pageNumber);

        const worksheet = combinedWorksheet ??
          workbook.addWorksheet(`Page ${pageNumber}`);
        const rowOffset = combinedWorksheet ? worksheet.rowCount : 0;

        if (
          items.length === 0
        ) {
          if (rowOffset + 2 > 1048576) {
            throw new Error("Single Sheet exceeds Excel's row limit. Use Separate Sheets.");
          }
          worksheet.getCell(rowOffset + 1, 1).value = combinedWorksheet
            ? `Page ${pageNumber}: No selectable text found on this page.`
            : "No selectable text found on this page.";

          worksheet.getCell(rowOffset + 2, 1).value =
            "This page may be scanned or image-based.";
        } else {
          const rawRows =
            groupItemsIntoRows(
              items
            );

          const rows =
            collapseLongTextBlocks(
              rawRows
            );

          const pageHeader = combinedWorksheet
            ? sharedHeader
            : findSharedTableHeader([rows]);
          const columns = combinedWorksheet ? sharedColumns
            : pageHeader ? pageHeader.map((item) => item.x) : detectColumns(rows);
          if (rowOffset + rows.length > 1048576) {
            throw new Error("Single Sheet exceeds Excel's row limit. Use Separate Sheets.");
          }

          rows.forEach(
            (
              pdfRow,
              rowIndex
            ) => {
              const mappedCells =
                new Map<
                  number,
                  string
                >();

              for (
                const item of
                pdfRow.items
              ) {
                const columnIndex = pageHeader
                  ? mapSingleTableColumn(item, pdfRow, pageHeader)
                  : findNearestColumn(item.x, columns);

                const existing =
                  mappedCells.get(
                    columnIndex
                  );

                mappedCells.set(
                  columnIndex,
                  existing
                    ? `${existing} ${item.text}`
                    : item.text
                );
              }

              const excelRow =
                worksheet.getRow(
                  rowOffset + rowIndex + 1
                );

              const isTableRow =
                pdfRow.items.length >= 2;

              mappedCells.forEach(
                (
                  value,
                  columnIndex
                ) => {
                  const cell =
                    excelRow.getCell(
                      columnIndex + 1
                    );

                  cell.value =
                    value;

                  cell.alignment = {
                    vertical:
                      "middle",
                    horizontal:
                      "left",

                    /*
                      Real table rows may wrap,
                      but paragraph/footer text
                      should stay on one line.
                    */
                    wrapText:
                      isTableRow,
                  };

                  if (isTableRow) {
                    cell.border = {
                      top: {
                        style:
                          "thin",
                        color: {
                          argb:
                            "FFD6DCE5",
                        },
                      },
                      left: {
                        style:
                          "thin",
                        color: {
                          argb:
                            "FFD6DCE5",
                        },
                      },
                      bottom: {
                        style:
                          "thin",
                        color: {
                          argb:
                            "FFD6DCE5",
                        },
                      },
                      right: {
                        style:
                          "thin",
                        color: {
                          argb:
                            "FFD6DCE5",
                        },
                      },
                    };
                  }
                }
              );
            }
          );

          worksheet.columns.forEach(
            (column) => {
              let maxLength = 10;

              column.eachCell?.(
                {
                  includeEmpty:
                    false,
                },
                (cell) => {
                  const value =
                    String(
                      cell.value ??
                        ""
                    );

                  maxLength =
                    Math.max(
                      maxLength,
                      value.length +
                        2
                    );
                }
              );

              column.width =
                Math.min(
                  Math.max(
                    maxLength,
                    10
                  ),
                  45
                );
            }
          );

          worksheet.views = [
            {
              showGridLines:
                true,
            },
          ];
        }

        setProgress(
          Math.round(
            (sheetOutput === "single" ? 35 : 0) +
            (pageNumber / pdf.numPages) * (sheetOutput === "single" ? 65 : 100)
          )
        );
      }

      const excelBuffer =
        await workbook.xlsx.writeBuffer();

      const bytes =
        new Uint8Array(
          excelBuffer
        );

      const blob =
        new Blob(
          [bytes],
          {
            type:
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          }
        );

      const url =
        URL.createObjectURL(blob);

      setDownloadUrl(url);
      setProgress(100);

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 150);
    } catch (error) {
      console.error(
        "PDF to Excel conversion error:",
        error
      );

      alert(
        "Unable to convert this PDF to Excel."
      );
    } finally {
      setConverting(false);
    }
  };

  const excelFileName =
    file
      ? `${file.name.replace(
          /\.pdf$/i,
          ""
        )}.xlsx`
      : "converted.xlsx";

  return (
    <main className="min-h-screen bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema).replace(/</g, "\\u003c") }} />
      <CmsFaq><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /></CmsFaq>
      <section className="mx-auto max-w-[1500px] px-5 py-10">

        <div className="mx-auto max-w-3xl text-center">

          <div className="mb-4 inline-flex rounded-full bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-600">
            PDF Tool
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl"><CmsText field="title">
            Convert PDF to Excel – Free Converter
          </CmsText></h1>

          <p className="mt-4 text-lg text-slate-600"><CmsText field="intro">
            Convert PDF to Excel with Toolijo&apos;s browser-based converter. Upload a document with selectable text, choose a conversion mode, keep every page in one sheet or create separate sheets, then download an editable XLSX workbook.
          </CmsText></p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(event) =>
            handleFile(
              event.target.files?.[0]
            )
          }
        />

        {!file ? (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

            <div className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-white px-6 py-16 shadow-[0_20px_70px_rgba(15,23,42,0.08)] md:px-12 md:py-20">

              <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-orange-100/50 blur-3xl" />

              <div className="pointer-events-none absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-amber-100/50 blur-3xl" />

              <div className="relative mx-auto max-w-3xl text-center">

                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg">
                  <FileSpreadsheet size={28} />
                </div>

                <h2 className="mt-7 text-3xl font-bold tracking-tight text-slate-950">
                  Convert PDF to Excel
                </h2>

                <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-slate-500">
                  Upload a PDF containing tables,
                  invoices or structured data.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    inputRef.current?.click()
                  }
                  onDragOver={(event) =>
                    event.preventDefault()
                  }
                  onDrop={(event) => {
                    event.preventDefault();

                    handleFile(
                      event.dataTransfer
                        .files?.[0]
                    );
                  }}
                  className="group mx-auto mt-8 flex min-h-[190px] w-full max-w-2xl flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-orange-200 bg-orange-50/40 px-6 transition hover:border-orange-500 hover:bg-orange-50"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-md transition group-hover:-translate-y-1">
                    <Upload size={25} />
                  </div>

                  <span className="mt-5 text-lg font-bold text-slate-900">
                    {loading
                      ? "Opening PDF..."
                      : "Choose PDF file"}
                  </span>

                  <span className="mt-1 text-sm text-slate-500">
                    or drag and drop it here
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">

            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">

              <div className="flex min-w-0 items-center gap-4">

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                  <FileText size={22} />
                </div>

                <div className="min-w-0">

                  <p className="truncate font-bold text-slate-950">
                    {file.name}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {pageCount}{" "}
                    {pageCount === 1
                      ? "page"
                      : "pages"}{" "}
                    |{" "}
                    {(
                      file.size /
                      1024 /
                      1024
                    ).toFixed(2)}{" "}
                    MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={resetTool}
                disabled={converting}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <X size={16} />
                Remove
              </button>
            </div>

            {/* EXCEL SHEET OUTPUT */}
            <fieldset disabled={converting} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4">
              <legend className="px-2 text-sm font-bold text-slate-950">Excel sheet output</legend>
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {([
                  ["single", "Single Sheet", "All pages in one sheet"],
                  ["separate", "Separate Sheets", "One sheet per page"],
                ] as const).map(([value, label, description]) => (
                  <label key={value} className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-3 transition focus-within:ring-2 focus-within:ring-orange-500 focus-within:ring-offset-2 ${sheetOutput === value ? "border-orange-500 bg-orange-50" : "border-slate-200 bg-white hover:border-orange-300"} ${converting ? "cursor-wait opacity-60" : ""}`}>
                    <input type="radio" name="sheet-output" value={value} checked={sheetOutput === value}
                      onChange={() => { clearResult(); setSheetOutput(value); }}
                      className="h-4 w-4 shrink-0 accent-orange-500" />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-5 text-slate-950">{label}</span>
                      <span className="mt-0.5 hidden text-xs text-slate-600 sm:block">{description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* CONVERSION MODE */}
            <div className="mt-6 rounded-[24px] border border-slate-200 bg-slate-50/70 p-5 md:p-6">

              <div className="text-center">
                <h2 className="text-lg font-bold text-slate-950">
                  Choose conversion mode
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Select how your PDF data should be converted into Excel.
                </p>
              </div>

              <div className="mx-auto mt-6 grid max-w-3xl gap-4 md:grid-cols-2">

                {/* OPTIMIZED FOR TABLES */}
                <button
                  type="button"
                  disabled={converting}
                  aria-pressed={conversionMode === "tables"}
                  onClick={() => {
                    clearResult();
                    setConversionMode("tables");
                  }}
                  className={`group relative rounded-[22px] border-2 p-6 text-left transition duration-200 ${
                    conversionMode === "tables"
                      ? "border-orange-500 bg-orange-50 shadow-[0_12px_30px_rgba(249,115,22,0.12)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"
                  }`}
                >
                  {conversionMode === "tables" && (
                    <div className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-white">
                      <Check size={16} strokeWidth={3} />
                    </div>
                  )}

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                      conversionMode === "tables"
                        ? "bg-orange-500 text-white"
                        : "bg-slate-100 text-slate-700 group-hover:bg-orange-50 group-hover:text-orange-500"
                    }`}
                  >
                    <Table2 size={23} />
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-slate-950">
                    Optimized for tables
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Best for PDFs containing mostly tables.
                    Extract rows and columns into a cleaner,
                    structured Excel spreadsheet.
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-orange-500">
                    Best for table data
                    <span>{"\u2192"}</span>
                  </div>
                </button>

                {/* KEEP STYLE AND LAYOUT */}
                <button
                  type="button"
                  disabled={converting}
                  aria-pressed={conversionMode === "layout"}
                  onClick={() => {
                    clearResult();
                    setConversionMode("layout");
                  }}
                  className={`group relative rounded-[22px] border-2 p-6 text-left transition duration-200 ${
                    conversionMode === "layout"
                      ? "border-orange-500 bg-orange-50 shadow-[0_12px_30px_rgba(249,115,22,0.12)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md"
                  }`}
                >
                  {conversionMode === "layout" && (
                    <div className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-white">
                      <Check size={16} strokeWidth={3} />
                    </div>
                  )}

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                      conversionMode === "layout"
                        ? "bg-orange-500 text-white"
                        : "bg-slate-100 text-slate-700 group-hover:bg-orange-50 group-hover:text-orange-500"
                    }`}
                  >
                    <LayoutTemplate size={23} />
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-slate-950">
                    Keep style and layout
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Best for documents containing both text
                    paragraphs and table data. Preserve the
                    original structure as closely as possible.
                  </p>

                  <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-orange-500">
                    Text + tables
                    <span>{"\u2192"}</span>
                  </div>
                </button>

              </div>
            </div>

            {/* SHEET OUTPUT NOTES */}
            <p className="mt-3 text-sm text-slate-500">
              Single Sheet keeps page headers and footers. Column alignment depends on the PDF structure. Scanned text requires OCR and is not extracted by this tool.
            </p>

            {/* PREVIEW */}
            <div className="mt-6 overflow-hidden rounded-[24px] border border-slate-200 bg-slate-100/80">

              <div className="border-b border-slate-200 bg-white px-5 py-4">

                <p className="font-bold text-slate-950">
                  PDF preview
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Page 1 of {pageCount}
                </p>
              </div>

              <div className="flex min-h-[620px] items-center justify-center p-6">

                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="PDF preview"
                    draggable={false}
                    className="block max-h-[580px] max-w-full bg-white object-contain shadow-[0_18px_45px_rgba(15,23,42,0.15)]"
                  />
                ) : (
                  <p className="text-sm text-slate-400">
                    Loading preview...
                  </p>
                )}
              </div>
            </div>

            {/* ACTION */}
            <div className="sticky bottom-4 z-40 mt-6 rounded-[24px] border border-slate-200 bg-white/95 px-5 py-4 shadow-[0_14px_45px_rgba(15,23,42,0.16)] backdrop-blur-md md:px-8">

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                <div>
                  <p className="font-bold text-slate-950">
                    Ready to convert
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {conversionMode === "layout"
                      ? "Preserve text, tables and document structure as closely as possible."
                      : "Extract rows and columns into structured Excel sheets."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={convertToExcel}
                  disabled={converting}
                  className="group inline-flex min-w-[230px] items-center justify-center rounded-2xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_28px_rgba(249,115,22,0.25)] transition duration-200 hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {converting ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Converting {progress}%
                    </span>
                  ) : (
                    <span className="flex items-center gap-3">
                      Convert to Excel

                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15">
                        {"\u2192"}
                      </span>
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* RESULT */}
            {downloadUrl && (
              <div
                ref={resultSectionRef}
                className="mt-6 rounded-[24px] border border-emerald-200 bg-emerald-50 p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                  <div>
                    <p className="font-bold text-slate-950">
                      Your Excel file is ready
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      Extracted PDF data is now available in an editable XLSX workbook.
                    </p>
                  </div>

                  <a
                    href={downloadUrl}
                    download={excelFileName}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(5,150,105,0.22)] transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-700"
                  >
                    <Download size={18} />
                    Download Excel
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        <CmsBody><section className="mx-auto mt-16 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="excel-steps">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="excel-steps" className="text-3xl font-bold tracking-tight text-slate-950">How to Convert PDF to Excel</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Choose your PDF, set up the workbook and check the extracted data.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">1. Upload a text-based PDF</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Browse for one PDF or drop it into the upload area. A preview of its first page appears with the document page count. Use a PDF with selectable text.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">2. Choose the conversion and sheet options</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Select Optimized for tables or Keep style and layout. Use Single Sheet for all pages together, or Separate Sheets for one worksheet per PDF page.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-bold text-slate-950">3. Download and review your XLSX file</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Click Convert to Excel, wait for conversion to finish and choose Download Excel. Open the workbook and compare its rows, columns and values with the source.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="PDF tables and XLSX output">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Convert PDF tables into Excel cells</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Move selectable table text from a report, invoice or list into a workbook you can edit. Optimized for tables uses the positions of text in the PDF to group it into rows and columns.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Clear, consistently aligned columns give the converter a better starting point. Merged headings, crowded columns and text that wraps across several lines may need manual cleanup.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Convert a PDF document to Excel</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">The download is an XLSX file, the current Excel workbook format. Edit its extracted cell text in a spreadsheet application that supports XLSX. The original PDF remains your reference.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">The converter reads the words and values stored on the pages. Original spreadsheet formulas are not available from the PDF, so add any calculations you need after checking the extracted data.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm md:p-8" aria-labelledby="excel-modes">
          <h2 id="excel-modes" className="text-2xl font-bold tracking-tight text-slate-950">Choose how your PDF becomes a spreadsheet</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-lg font-bold text-slate-950">Optimized for tables</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Use this mode when rows and columns matter most. It groups supported table data into a spreadsheet structure so you can review and work with the cells.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-lg font-bold text-slate-950">Keep style and layout</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">Use this mode for a mixture of paragraphs and tables. It attempts to keep text near its original position and maps supported table borders to worksheet cells. Exact design preservation is not guaranteed.</p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-slate-600">For a document made mainly of paragraphs, <a href="/converting-pdf-to-word" className="font-semibold text-blue-700 underline underline-offset-2">PDF to Word</a> offers a document format rather than a spreadsheet.</p>
        </section>

        <section className="mx-auto mt-8 grid max-w-6xl gap-6 md:grid-cols-2" aria-label="Workbook sheet options">
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Convert a multipage PDF to a single sheet</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Choose Single Sheet to bring all PDF pages into the All Pages worksheet in page order. This is useful when a table or list continues across several pages.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Page headers and footers can repeat in the workbook. Check column alignment where the PDF layout changes, then remove repeated labels in your spreadsheet if needed.</p>
          </div>
          <div className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Keep each PDF page in a separate sheet</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Choose Separate Sheets to create a Page 1, Page 2 and subsequent worksheet for each source page. This keeps pages with different tables or layouts apart.</p>
            <p className="mt-4 text-base leading-7 text-slate-600">Both sheet options process the complete PDF. The first-page preview helps identify your upload; it does not limit the download to that page.</p>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[28px] border border-blue-100 bg-blue-50 p-7" aria-labelledby="excel-review">
          <h2 id="excel-review" className="text-2xl font-bold tracking-tight text-slate-950">Check the data before using your Excel file</h2>
          <p className="mt-4 text-base leading-7 text-slate-600">Compare names, totals, dates, decimal separators and long identifiers with the original PDF. A value that looks like a number may still need the appropriate cell type or number format. Leading zeros can matter for product codes and account numbers.</p>
          <p className="mt-4 text-base leading-7 text-slate-600">This version extracts existing selectable text and does not include OCR for image-only scans. Tables with unusual spacing, merged areas or complex reading order may require corrections. Work with one unlocked PDF at a time; conversion time depends on the document and your device.</p>
        </section>

        <section className="mx-auto mt-8 max-w-6xl rounded-[32px] border border-slate-200 bg-white px-6 py-10 shadow-sm md:px-10" aria-labelledby="excel-faq">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="excel-faq" className="text-3xl font-bold tracking-tight text-slate-950">Convert PDF to Excel FAQ</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">Help with XLSX output, multipage PDFs and conversion results.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {faqItems.map((item) => (
              <div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <h3 className="text-base font-bold text-slate-950">{item.question}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p>
              </div>
            ))}
          </div>
        </section></CmsBody>
      </section>
    </main>
  );
}
