const BULAN_SINGKAT = [
  'jan',
  'feb',
  'mar',
  'apr',
  'mei',
  'jun',
  'jul',
  'ags',
  'sep',
  'okt',
  'nov',
  'des',
];

const BULAN_LABEL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function slugifyBagian(teks) {
  return String(teks || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatTanggalCetak() {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

/**
 * Bentuk nama file sesuai template:
 * "nama menu yang di eskpor-RT brp-bulan-tahun.pdf"
 */
export function buatNamaFilePdf({
  namaMenu,
  rtFilter = '',
  bulan = '',
  tahun = '',
}) {
  const segmenMenu = slugifyBagian(namaMenu || 'laporan');
  const segmenRt = rtFilter ? `rt-${slugifyBagian(rtFilter)}` : 'semua-rt';

  let segmenBulan = 'semua-bulan';
  if (bulan && bulan !== 'semua') {
    const angkaBulan = Number(bulan);
    if (angkaBulan >= 1 && angkaBulan <= 12) {
      segmenBulan = BULAN_SINGKAT[angkaBulan - 1];
    } else {
      segmenBulan = slugifyBagian(bulan);
    }
  }

  const segmenTahun =
    tahun && tahun !== 'semua' ? slugifyBagian(tahun) : 'semua-tahun';

  return `${segmenMenu}-${segmenRt}-${segmenBulan}-${segmenTahun}.pdf`;
}

/**
 * Helper ekspor PDF modern & profesional untuk Koperasi RW 031 Villa Makmur II
 */
export async function exportLaporanPdf({
  judulLaporan,
  namaMenu,
  rtFilter = '',
  bulan = '',
  tahun = '',
  head = [],
  body = [],
  orientation = 'landscape',
  columnStyles = {},
  highlightLastRow = true,
}) {
  const [{ jsPDF: JsPDF }, { default: autoTableFn }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new JsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  const labelRt = rtFilter ? `RT ${rtFilter}` : 'Semua RT';
  const angkaBulan = Number(bulan);
  const labelBulan =
    bulan && bulan !== 'semua'
      ? angkaBulan >= 1 && angkaBulan <= 12
        ? `Bulan ${BULAN_LABEL[angkaBulan - 1]}`
        : `Bulan ${bulan}`
      : 'Semua Bulan';
  const labelTahun =
    tahun && tahun !== 'semua' ? `Tahun ${tahun}` : 'Semua Tahun';

  // Aksen bar vertikal modern di kiri kop
  doc.setFillColor(30, 41, 59); // slate-800
  doc.rect(marginX, 12, 1.4, 15.5, 'F');

  const textStartX = marginX + 4.2;

  // Nama Koperasi (kecil, uppercase, tracking rapi)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text('KOPERASI RW 031 VILLA MAKMUR II', textStartX, 14.5);

  // Judul Utama Laporan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(String(judulLaporan || 'Laporan Koperasi'), textStartX, 20.5);

  // Metadata RT, Bulan, Tahun & Tanggal Cetak
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(
    `${labelRt}   /   ${labelBulan}   /   ${labelTahun}   /   Cetak: ${formatTanggalCetak()}`,
    textStartX,
    26.5
  );

  // Garis pemisah tipis modern
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.4);
  doc.line(marginX, 30.5, pageWidth - marginX, 30.5);

  autoTableFn(doc, {
    head,
    body,
    startY: 34,
    margin: { left: marginX, right: marginX, bottom: 16 },
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: { top: 2.5, right: 2, bottom: 2.5, left: 2 },
      textColor: [30, 41, 59], // slate-800
      lineColor: [241, 245, 249], // slate-100
      lineWidth: { bottom: 0.25, top: 0, left: 0, right: 0 },
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [248, 250, 252], // slate-50
      textColor: [51, 65, 85], // slate-700
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
      valign: 'middle',
      lineColor: [203, 213, 225], // slate-300
      lineWidth: { top: 0.4, bottom: 0.5, left: 0, right: 0 },
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
    },
    alternateRowStyles: {
      fillColor: [252, 253, 254],
    },
    columnStyles,
    didParseCell(data) {
      const isLastRow =
        highlightLastRow &&
        data.section === 'body' &&
        data.row.index === body.length - 1;

      if (isLastRow) {
        data.cell.styles.fillColor = [241, 245, 249]; // slate-100
        data.cell.styles.textColor = [15, 23, 42]; // slate-900
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.lineColor = [148, 163, 184]; // slate-400
        data.cell.styles.lineWidth = { top: 0.5, bottom: 0.6, left: 0, right: 0 };
      }
    },
    didDrawPage() {
      const totalPages = doc.getNumberOfPages();
      const currentPage = doc.internal.getCurrentPageInfo().pageNumber;

      doc.setDrawColor(226, 232, 240); // slate-200
      doc.setLineWidth(0.3);
      doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139); // slate-500

      doc.text(
        'Koperasi RW 031 Villa Makmur II  •  Catatan Internal Pengurus',
        marginX,
        pageHeight - 7.5
      );
      doc.text(
        `Hal ${currentPage} / ${totalPages}`,
        pageWidth - marginX,
        pageHeight - 7.5,
        { align: 'right' }
      );
    },
  });

  const namaFileFinal = buatNamaFilePdf({
    namaMenu: namaMenu || judulLaporan,
    rtFilter,
    bulan,
    tahun,
  });

  doc.save(namaFileFinal);
}