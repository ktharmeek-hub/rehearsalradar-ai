
import { jsPDF } from 'jspdf'
import type { AnalysisResponse } from './audioApi'
import type { HistoryEntry } from './historyApi'

// jsPDF standard fonts do not support every Unicode character.
// Replace unsupported characters safely.
function pdfText(value: string): string {
  return value
    .replace(/[^\x20-\x7E]/g, '?')
    .trim()
}

function formatHz(value: number | null): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value <= 0
  ) {
    return 'N/A'
  }

  return `${value.toFixed(1)} Hz`
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return 'N/A'
  }

  return `${seconds.toFixed(1)} sec`
}

function drawMetric(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string
) {
  doc.setFillColor(242, 239, 252)
  doc.roundedRect(x, y, width, 29, 3, 3, 'F')

  doc.setTextColor(100, 85, 135)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(label, x + 4, y + 9)

  doc.setTextColor(64, 35, 117)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(value, x + 4, y + 21)
}

function drawPitchChart(
  doc: jsPDF,
  analysis: AnalysisResponse
) {
  const x = 18
  const y = 150
  const width = 174
  const height = 59

  doc.setDrawColor(218, 211, 235)
  doc.setLineWidth(0.3)
  doc.roundedRect(x, y, width, height, 3, 3, 'S')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(48, 36, 77)
  doc.text('Pitch Contour', x + 5, y + 9)

  const contour = analysis.pitch_contour ?? []

  const validPoints = contour.filter(
    (point) =>
      Number.isFinite(point.time) &&
      point.pitch_hz !== null &&
      Number.isFinite(point.pitch_hz) &&
      point.pitch_hz > 0
  )

  if (validPoints.length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(110, 110, 120)
    doc.text(
      'No valid pitch contour available.',
      x + 7,
      y + 31
    )
    return
  }

  const pitches = validPoints.map(
    (point) => point.pitch_hz as number
  )

  const minPitch = Math.min(...pitches)
  const maxPitch = Math.max(...pitches)
  const pitchRange = Math.max(1, maxPitch - minPitch)

  const chartX = x + 23
  const chartY = y + 15
  const chartWidth = width - 34
  const chartHeight = 32

  const validTimes = validPoints.map(
    (point) => point.time
  )

  const minTime = Math.min(...validTimes)
  const maxTime = Math.max(...validTimes)
  const timeRange = Math.max(0.001, maxTime - minTime)

  // Axes
  doc.setDrawColor(190, 190, 200)
  doc.line(
    chartX,
    chartY,
    chartX,
    chartY + chartHeight
  )

  doc.line(
    chartX,
    chartY + chartHeight,
    chartX + chartWidth,
    chartY + chartHeight
  )

  doc.setFontSize(7)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 110)

  doc.text(
    `${Math.round(maxPitch)} Hz`,
    x + 3,
    chartY + 2
  )

  doc.text(
    `${Math.round(minPitch)} Hz`,
    x + 3,
    chartY + chartHeight
  )

  doc.text(
    `${minTime.toFixed(1)}s`,
    chartX,
    chartY + chartHeight + 6
  )

  doc.text(
    `${maxTime.toFixed(1)}s`,
    chartX + chartWidth,
    chartY + chartHeight + 6,
    { align: 'right' }
  )

  // Draw at most ~180 sampled pitch points.
  const sampleStep = Math.max(
    1,
    Math.ceil(contour.length / 180)
  )

  doc.setDrawColor(124, 58, 237)
  doc.setLineWidth(0.55)

  let previous: { x: number; y: number } | null = null

  for (
    let index = 0;
    index < contour.length;
    index += sampleStep
  ) {
    const point = contour[index]
    const pitch = point.pitch_hz

    if (
      pitch === null ||
      !Number.isFinite(pitch) ||
      pitch <= 0 ||
      !Number.isFinite(point.time)
    ) {
      previous = null
      continue
    }

    const px =
      chartX +
      ((point.time - minTime) / timeRange) *
        chartWidth

    const py =
      chartY +
      chartHeight -
      ((pitch - minPitch) / pitchRange) *
        chartHeight

    if (previous) {
      doc.line(previous.x, previous.y, px, py)
    }

    previous = { x: px, y: py }
  }
}

function drawAnalysisPage(
  doc: jsPDF,
  entry: HistoryEntry,
  analysis: AnalysisResponse,
  heading: string,
  isReference: boolean
) {
  const pageWidth = 210

  // Header
  doc.setFillColor(51, 27, 98)
  doc.rect(0, 0, pageWidth, 37, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(19)
  doc.setTextColor(255, 255, 255)
  doc.text('RehearsalRadar AI', 18, 17)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Personal Singing Analysis Report', 18, 26)

  // Analysis metadata
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(50, 37, 82)
  doc.text(heading, 18, 51)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(95, 95, 110)

  const reportDate = new Date(
    entry.created_at
  ).toLocaleString('en-GB')

  doc.text(
    `Report ID: ${entry.id}`,
    18,
    60
  )

  doc.text(
    `Saved: ${pdfText(reportDate)}`,
    18,
    66
  )

  doc.text(
    `Mode: ${
      entry.mode === 'compare'
        ? 'Reference Comparison'
        : 'Free Singing Analysis'
    }`,
    18,
    72
  )

  // Recording filename
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(52, 38, 83)
  doc.text('Recording Details', 18, 84)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(85, 85, 105)

  const recordingLabel =
    isReference ? 'Reference' : 'Singing'

  const safeFilename = pdfText(
    analysis.filename
  ).slice(0, 100)

  const filenameLines = doc.splitTextToSize(
    `${recordingLabel}: ${safeFilename}`,
    170
  ) as string[]

  doc.text(
    filenameLines.slice(0, 2),
    18,
    92
  )

  // Metric cards
  const metricY = 112
  const cardWidth = 42

  drawMetric(
    doc,
    18,
    metricY,
    cardWidth,
    'Duration',
    formatDuration(analysis.duration_seconds)
  )

  drawMetric(
    doc,
    62,
    metricY,
    cardWidth,
    'Median Pitch',
    formatHz(analysis.median_pitch_hz)
  )

  drawMetric(
    doc,
    106,
    metricY,
    cardWidth,
    'Minimum Pitch',
    formatHz(analysis.min_pitch_hz)
  )

  drawMetric(
    doc,
    150,
    metricY,
    cardWidth,
    'Maximum Pitch',
    formatHz(analysis.max_pitch_hz)
  )

  // Actual pitch data chart
  drawPitchChart(doc, analysis)

  // Coaching notes
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(50, 37, 82)
  doc.text('Practice Recommendations', 18, 222)

  const hasPitch =
    analysis.status === 'success' &&
    analysis.pitch_contour.some(
      (point) =>
        point.pitch_hz !== null &&
        Number.isFinite(point.pitch_hz) &&
        point.pitch_hz > 0
    )

  const tips = hasPitch
    ? [
        'Compare your pitch contour across similar vocal phrases.',
        'Practise sustaining comfortable notes and review each take.',
        'Use reference recordings at a comparable tempo.',
      ]
    : [
        'Try recording a clear solo vocal in a quiet environment.',
        'Hold a comfortable note for a few seconds.',
        'Repeat the analysis to obtain usable pitch measurements.',
      ]

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(70, 70, 85)

  tips.forEach((tip, index) => {
    const lines = doc.splitTextToSize(
      `${index + 1}. ${tip}`,
      172
    ) as string[]

    doc.text(
      lines,
      19,
      230 + index * 13
    )
  })

  // Disclaimer and footer
  doc.setDrawColor(215, 210, 230)
  doc.line(18, 274, 192, 274)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(110, 110, 120)

  doc.text(
    'Pitch measurements are estimates, not a singing-quality score.',
    18,
    281
  )

  doc.text(
    'Generated locally in your browser | RehearsalRadar AI',
    18,
    286
  )

  doc.text(
    `Page ${isReference ? 2 : 1}`,
    192,
    286,
    { align: 'right' }
  )
}

// Generate and download the selected history report.
export function downloadAnalysisReport(
  entry: HistoryEntry
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  drawAnalysisPage(
    doc,
    entry,
    entry.singing,
    'Singing Performance',
    false
  )

  // Reference comparisons receive a second page.
  if (entry.mode === 'compare' && entry.reference) {
    doc.addPage()

    drawAnalysisPage(
      doc,
      entry,
      entry.reference,
      'Reference Recording',
      true
    )
  }

  doc.save(
    `RehearsalRadar_Report_${entry.id}.pdf`
  )
}