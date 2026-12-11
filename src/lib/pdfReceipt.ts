import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import logoUrl from '../assets/logo.png';

export interface ReceiptData {
  paymentId: string;
  amount: number;
  method: string;
  paidAt: string | null;
  dueDate?: string | null;
  studentName: string;
  admissionNo: string;
  phone?: string;
  email?: string;
  courseName: string;
  courseFee: number;
  totalPaidToDate?: number;
  receivedBy?: string;
  logoBytes?: Uint8Array | ArrayBuffer;
  instituteName?: string;
  instituteAddress?: string;
  institutePhone?: string;
}

/**
 * Wraps text into multiple lines if it exceeds maxWidth.
 */
function wrapText(text: string, maxWidth: number, font: any, fontSize: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const width = font.widthOfTextAtSize(testLine, fontSize);
    if (width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines.length > 0 ? lines : [text];
}

/**
 * Generates an official compact PDF receipt using pdf-lib.
 * @param autoDownload - If true, triggers browser file download.
 */
export async function generatePaymentReceipt(
  data: ReceiptData,
  autoDownload = true
): Promise<Uint8Array> {
  try {
    const pdfDoc = await PDFDocument.create();
    // Compact Custom Receipt Page Dimensions: Width 595.28pt (A4 width), Height 500pt
    const page = pdfDoc.addPage([595.28, 500]);
    const { width, height } = page.getSize();

    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // Color System
    const primaryColor = rgb(0.12, 0.44, 0.49); // #1E707D (teal primary)
    const textColor = rgb(0.11, 0.11, 0.11);
    const secondaryTextColor = rgb(0.38, 0.38, 0.38);
    const boxBgColor = rgb(0.96, 0.97, 0.98);
    const borderColor = rgb(0.85, 0.85, 0.85);

    let logoImage = null;
    try {
      if (data.logoBytes) {
        logoImage = await pdfDoc.embedPng(data.logoBytes);
      } else if (typeof fetch !== 'undefined') {
        const logoRes = await fetch(logoUrl);
        if (logoRes.ok) {
          const logoArrayBuffer = await logoRes.arrayBuffer();
          logoImage = await pdfDoc.embedPng(logoArrayBuffer);
        }
      }
    } catch (e) {
      console.warn('Could not load logo for receipt, proceeding without logo image:', e);
    }

    let currentY = height - 35;

    // Header Section with Logo
    const logoSize = 44;
    if (logoImage) {
      page.drawImage(logoImage, {
        x: 45,
        y: currentY - logoSize + 4,
        width: logoSize,
        height: logoSize,
      });
    }

    const textX = logoImage ? 45 + logoSize + 12 : 45;
    const instName = (data.instituteName || 'PARAM COMPUTERS').toUpperCase();

    // Organization Header Text
    page.drawText(instName, {
      x: textX,
      y: currentY - 12,
      size: 17,
      font: fontBold,
      color: primaryColor,
    });

    page.drawText('Computer Training Institute', {
      x: textX,
      y: currentY - 25,
      size: 9.5,
      font: fontRegular,
      color: secondaryTextColor,
    });

    page.drawText('Official Admission & Fee Payment Receipt', {
      x: textX,
      y: currentY - 36,
      size: 8.5,
      font: fontRegular,
      color: secondaryTextColor,
    });

    currentY -= 48;

    // Primary Header Line
    page.drawLine({
      start: { x: 45, y: currentY },
      end: { x: width - 45, y: currentY },
      thickness: 1.5,
      color: primaryColor,
    });

    currentY -= 26;

    // Receipt Title & Prominent Receipt Number Box
    const receiptNo = `REC-${data.paymentId.slice(0, 8).toUpperCase()}`;
    const dateFormatted = data.paidAt
      ? new Date(data.paidAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });

    page.drawText('FEE RECEIPT', {
      x: 45,
      y: currentY,
      size: 13,
      font: fontBold,
      color: textColor,
    });

    // Highlighted Prominent Receipt Badge
    const badgeW = 155;
    page.drawRectangle({
      x: width - 45 - badgeW,
      y: currentY - 4,
      width: badgeW,
      height: 22,
      color: rgb(0.93, 0.97, 0.97),
      borderColor: primaryColor,
      borderWidth: 1,
    });

    page.drawText(`Receipt No: ${receiptNo}`, {
      x: width - 40 - badgeW + 8,
      y: currentY + 2,
      size: 9.5,
      font: fontBold,
      color: primaryColor,
    });

    page.drawText(`Date: ${dateFormatted}`, {
      x: width - 45 - badgeW,
      y: currentY - 18,
      size: 8.5,
      font: fontRegular,
      color: secondaryTextColor,
    });

    currentY -= 32;

    // Student & Course Details Box
    const boxHeight = 78;
    page.drawRectangle({
      x: 45,
      y: currentY - boxHeight,
      width: width - 90,
      height: boxHeight,
      color: boxBgColor,
      borderColor: borderColor,
      borderWidth: 1,
    });

    let innerY = currentY - 16;

    // Left Column: Student Details
    page.drawText('Student Details', {
      x: 58,
      y: innerY,
      size: 9.5,
      font: fontBold,
      color: primaryColor,
    });

    innerY -= 15;
    page.drawText('Student Name:', { x: 58, y: innerY, size: 8.5, font: fontBold, color: textColor });
    page.drawText(data.studentName, { x: 140, y: innerY, size: 8.5, font: fontRegular, color: textColor });

    innerY -= 14;
    page.drawText('Admission No:', { x: 58, y: innerY, size: 8.5, font: fontBold, color: textColor });
    page.drawText(data.admissionNo, { x: 140, y: innerY, size: 8.5, font: fontRegular, color: textColor });

    innerY -= 14;
    page.drawText('Contact:', { x: 58, y: innerY, size: 8.5, font: fontBold, color: textColor });
    page.drawText(data.phone || 'N/A', { x: 140, y: innerY, size: 8.5, font: fontRegular, color: textColor });

    // Right Column: Course Details
    innerY = currentY - 16;
    page.drawText('Course Information', {
      x: width / 2 + 10,
      y: innerY,
      size: 9.5,
      font: fontBold,
      color: primaryColor,
    });

    innerY -= 15;
    page.drawText('Enrolled Course:', { x: width / 2 + 10, y: innerY, size: 8.5, font: fontBold, color: textColor });
    page.drawText(data.courseName, { x: width / 2 + 95, y: innerY, size: 8.5, font: fontRegular, color: textColor });

    innerY -= 14;
    page.drawText('Total Course Fee:', { x: width / 2 + 10, y: innerY, size: 8.5, font: fontBold, color: textColor });
    page.drawText(`Rs. ${data.courseFee.toLocaleString('en-IN')}`, {
      x: width / 2 + 95,
      y: innerY,
      size: 8.5,
      font: fontRegular,
      color: textColor,
    });

    currentY -= boxHeight + 18;

    // Payment Particulars Table Header
    const col1X = 58;
    const col2X = 315;
    const col3X = 435;
    const tableWidth = width - 90;

    page.drawRectangle({
      x: 45,
      y: currentY - 20,
      width: tableWidth,
      height: 20,
      color: primaryColor,
    });

    page.drawText('Description / Particulars', { x: col1X, y: currentY - 14, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('Payment Method', { x: col2X, y: currentY - 14, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('Amount Paid', { x: col3X, y: currentY - 14, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });

    currentY -= 20;

    // Table Content Row
    const descriptionText = `Fee Installment Payment: ${data.courseName}`;
    const descLines = wrapText(descriptionText, 240, fontRegular, 8.5);
    const rowHeight = descLines.length > 1 ? 32 : 24;

    page.drawRectangle({
      x: 45,
      y: currentY - rowHeight,
      width: tableWidth,
      height: rowHeight,
      color: rgb(1, 1, 1),
      borderColor: borderColor,
      borderWidth: 1,
    });

    descLines.forEach((line, idx) => {
      page.drawText(line, {
        x: col1X,
        y: currentY - 15 - idx * 11,
        size: 8.5,
        font: fontRegular,
        color: textColor,
      });
    });

    page.drawText(data.method.toUpperCase(), {
      x: col2X,
      y: currentY - 15,
      size: 8.5,
      font: fontBold,
      color: textColor,
    });

    page.drawText(`Rs. ${Number(data.amount).toLocaleString('en-IN')}`, {
      x: col3X,
      y: currentY - 15,
      size: 8.5,
      font: fontBold,
      color: primaryColor,
    });

    currentY -= rowHeight + 14;

    // Restructured Right-Aligned Totals & Summary Block
    const totalPaidToDate = data.totalPaidToDate ?? data.amount;
    const courseFee = data.courseFee || 0;
    const balanceDue = Math.max(0, courseFee - totalPaidToDate);
    const isPaidInFull = courseFee > 0 && balanceDue === 0;

    const summaryW = 220;
    const summaryX = width - 45 - summaryW;

    if (isPaidInFull) {
      // Summary Card for Full Payment
      page.drawRectangle({
        x: summaryX,
        y: currentY - 44,
        width: summaryW,
        height: 44,
        color: boxBgColor,
        borderColor: borderColor,
        borderWidth: 1,
      });

      page.drawText('Total Paid In This Receipt:', {
        x: summaryX + 10,
        y: currentY - 16,
        size: 8.5,
        font: fontBold,
        color: textColor,
      });

      page.drawText(`Rs. ${Number(data.amount).toLocaleString('en-IN')}`, {
        x: summaryX + 135,
        y: currentY - 16,
        size: 9.5,
        font: fontBold,
        color: primaryColor,
      });

      // Right-aligned PAID IN FULL badge directly inside summary card
      page.drawRectangle({
        x: summaryX + 105,
        y: currentY - 38,
        width: 105,
        height: 16,
        color: rgb(0.9, 0.96, 0.93),
        borderColor: rgb(0.15, 0.55, 0.3),
        borderWidth: 1,
      });

      page.drawText('PAID IN FULL', {
        x: summaryX + 120,
        y: currentY - 33,
        size: 8,
        font: fontBold,
        color: rgb(0.15, 0.55, 0.3),
      });

      currentY -= 54;
    } else {
      // Summary Card for Partial Payment
      const summaryH = data.dueDate ? 68 : 54;
      page.drawRectangle({
        x: summaryX,
        y: currentY - summaryH,
        width: summaryW,
        height: summaryH,
        color: boxBgColor,
        borderColor: borderColor,
        borderWidth: 1,
      });

      let sumRowY = currentY - 15;
      page.drawText('Paid In This Receipt:', { x: summaryX + 10, y: sumRowY, size: 8.5, font: fontBold, color: textColor });
      page.drawText(`Rs. ${Number(data.amount).toLocaleString('en-IN')}`, { x: summaryX + 135, y: sumRowY, size: 9, font: fontBold, color: primaryColor });

      sumRowY -= 13;
      page.drawText('Total Paid To Date:', { x: summaryX + 10, y: sumRowY, size: 8, font: fontRegular, color: secondaryTextColor });
      page.drawText(`Rs. ${totalPaidToDate.toLocaleString('en-IN')}`, { x: summaryX + 135, y: sumRowY, size: 8, font: fontRegular, color: textColor });

      sumRowY -= 13;
      page.drawText('Balance Due:', { x: summaryX + 10, y: sumRowY, size: 8.5, font: fontBold, color: rgb(0.75, 0.15, 0.15) });
      page.drawText(`Rs. ${balanceDue.toLocaleString('en-IN')}`, { x: summaryX + 135, y: sumRowY, size: 8.5, font: fontBold, color: rgb(0.75, 0.15, 0.15) });

      if (data.dueDate) {
        sumRowY -= 13;
        const formattedDue = new Date(data.dueDate).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        page.drawText('Due Date:', { x: summaryX + 10, y: sumRowY, size: 8, font: fontRegular, color: secondaryTextColor });
        page.drawText(formattedDue, { x: summaryX + 135, y: sumRowY, size: 8, font: fontRegular, color: secondaryTextColor });
      }

      currentY -= summaryH + 12;
    }

    // Signature Area & Received By Line
    currentY -= 12;

    // Received By Line (Left side)
    const receivedByText = data.receivedBy ? data.receivedBy : 'Admin Institute';
    page.drawText(`Received By: ${receivedByText}`, {
      x: 45,
      y: currentY - 14,
      size: 9,
      font: fontBold,
      color: textColor,
    });

    page.drawText('Authorized Receipt Copy', {
      x: 45,
      y: currentY - 26,
      size: 8,
      font: fontRegular,
      color: secondaryTextColor,
    });

    // Authorized Signature Line (Right side)
    const sigLineW = 140;
    const sigLineX = width - 45 - sigLineW;

    page.drawLine({
      start: { x: sigLineX, y: currentY },
      end: { x: width - 45, y: currentY },
      thickness: 1,
      color: textColor,
    });

    page.drawText('Authorized Signature', {
      x: sigLineX + 22,
      y: currentY - 14,
      size: 8.5,
      font: fontRegular,
      color: secondaryTextColor,
    });

    page.drawText('Param Computers', {
      x: sigLineX + 30,
      y: currentY - 26,
      size: 8.5,
      font: fontBold,
      color: primaryColor,
    });

    // Bottom Institute Contact Footer Band
    const footerH = 22;
    const footerY = 22;

    page.drawRectangle({
      x: 45,
      y: footerY,
      width: width - 90,
      height: footerH,
      color: boxBgColor,
      borderColor: borderColor,
      borderWidth: 0.5,
    });

    const instTitle = data.instituteName || 'Param Computers Institute';
    const instAddr = data.instituteAddress || 'Main Road, Center City';
    const instPhone = data.institutePhone ? `Ph: ${data.institutePhone}` : 'Ph: +91 98765 43210';
    const footerText = `${instTitle}  |  ${instAddr}  |  ${instPhone}`;

    page.drawText(
      footerText,
      {
        x: 55,
        y: footerY + 7,
        size: 7.5,
        font: fontRegular,
        color: secondaryTextColor,
      }
    );

    // Disclaimer line
    page.drawText('This is a computer-generated official receipt.', {
      x: 45,
      y: 10,
      size: 7,
      font: fontRegular,
      color: secondaryTextColor,
    });

    // Save PDF Bytes
    const pdfBytes = await pdfDoc.save();

    // In browser environment, trigger download if autoDownload is true
    if (autoDownload && typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      const downloadLink = document.createElement('a');
      downloadLink.href = url;
      downloadLink.download = `Receipt_${data.admissionNo}_${receiptNo}.pdf`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(url);
    }

    return pdfBytes;
  } catch (err) {
    console.error('Error generating PDF receipt:', err);
    throw err;
  }
}

/**
 * Generates the PDF receipt and triggers printing.
 * Uses Electron's native print IPC bridge if available,
 * or fallback to browser print popup if running in standard browser.
 */
export async function printPaymentReceipt(data: ReceiptData): Promise<void> {
  // Generate PDF bytes without triggering file download
  const pdfBytes = await generatePaymentReceipt(data, false);

  if (window.electronAPI && typeof window.electronAPI.printPdf === 'function') {
    const result = await window.electronAPI.printPdf(pdfBytes);
    if (!result.success && result.error) {
      console.error('Electron print error:', result.error);
    }
  } else {
    // Fallback for standard browser preview environment
    const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const printWin = window.open(url, '_blank');
    if (printWin) {
      printWin.focus();
      printWin.print();
    }
  }
}
