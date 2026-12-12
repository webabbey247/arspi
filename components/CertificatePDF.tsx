import path from "node:path"
import { Document, Font, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer"
import type { VerifiedCertificate } from "@/services/certificate-verification.service"
import { fmtCertificateDate } from "@/lib/certificate-ref"

/** ARPS Institute certificate — Professional Certificate for programmes,
 *  Certificate of Participation for workshops. US Letter, landscape
 *  (792 × 612 pt). Laid out with absolute positions to match the approved
 *  design; every coordinate below is in points. */

const root  = process.cwd()
const font  = (file: string) => path.join(root, "assets/fonts", file)
const asset = (file: string) => path.join(root, "public", file)

Font.register({ family: "Playfair", fonts: [
  { src: font("PlayfairDisplay-SemiBold.woff"),     fontWeight: 600 },
  { src: font("PlayfairDisplay-Bold.woff"),         fontWeight: 700 },
  { src: font("PlayfairDisplay-MediumItalic.woff"), fontWeight: 500, fontStyle: "italic" },
] })
Font.register({ family: "Fira", fonts: [
  { src: font("FiraSans-Regular.woff"),  fontWeight: 400 },
  { src: font("FiraSans-SemiBold.woff"), fontWeight: 600 },
] })
// Names and titles must never be split with a hyphen.
Font.registerHyphenationCallback(word => [word])

const NAVY  = "#0C1A3D"
const BLUE  = "#0474C4"
const MUTED = "#3F4A5C"
const RULE  = "#D5DCE8"

const W = 792
const centred = (top: number) => ({ position: "absolute" as const, top, left: 0, width: W, textAlign: "center" as const })

const s = StyleSheet.create({
  page:      { backgroundColor: "#FFFFFF", fontFamily: "Fira", color: MUTED },
  outer:     { position: "absolute", top: 17, left: 17, right: 17, bottom: 17, borderWidth: 2.5, borderColor: NAVY },
  inner:     { position: "absolute", top: 24, left: 24, right: 24, bottom: 24, borderWidth: 0.75, borderColor: BLUE },
  watermark: { position: "absolute", top: 150, left: (W - 290) / 2, width: 290, height: 290, opacity: 0.045 },
  logo:      { position: "absolute", top: 50, left: (W - 238) / 2, width: 238, height: 54 },
  heading:   { ...centred(129), fontFamily: "Playfair", fontWeight: 700, fontSize: 40, color: NAVY },
  accent:    { position: "absolute", top: 185, left: (W - 54) / 2, width: 54, height: 2, backgroundColor: BLUE },
  certify:   { ...centred(204), fontSize: 12 },
  name:      { ...centred(219), fontFamily: "Playfair", fontWeight: 500, fontStyle: "italic", fontSize: 38, color: BLUE },
  nameRule:  { position: "absolute", top: 274, left: (W - 426) / 2, width: 426, height: 0.75, backgroundColor: RULE },
  body:      { position: "absolute", top: 287, left: (W - 561) / 2, width: 561, textAlign: "center", fontSize: 11.5, lineHeight: 1.5 },
  title:     { position: "absolute", left: 60, width: W - 120, textAlign: "center", fontFamily: "Playfair", fontWeight: 600, color: NAVY },
  detail:    { position: "absolute", left: 0, width: W, textAlign: "center", fontSize: 10.5 },
  seal:      { position: "absolute", top: 408, left: (W - 96) / 2, width: 96, height: 96, borderRadius: 48, borderWidth: 1.5, borderColor: BLUE, alignItems: "center", justifyContent: "center" },
  sealFill:  { width: 86, height: 86, borderRadius: 43, backgroundColor: NAVY, alignItems: "center", justifyContent: "center" },
  sealRing:  { width: 76, height: 76, borderRadius: 38, borderWidth: 0.6, borderColor: "#8FA3C4", alignItems: "center", justifyContent: "center" },
  sealMark:  { width: 46, height: 46 },
  signature: { position: "absolute", width: 172, alignItems: "center" },
  sigImage:  { width: 130, height: 43, objectFit: "contain" },
  sigLine:   { width: 172, height: 0.9, backgroundColor: NAVY, marginTop: 2 },
  sigLabel:  { marginTop: 7, fontSize: 10, fontWeight: 600, color: NAVY },
  metaLeft:  { position: "absolute", left: 48, top: 543, fontSize: 9.5, lineHeight: 1.6 },
  metaRight: { position: "absolute", right: 110, top: 543, fontSize: 9.5, lineHeight: 1.6, alignItems: "flex-end" },
  strong:    { fontWeight: 600, color: NAVY },
  qr:        { position: "absolute", left: 692, top: 519, width: 52, height: 52 },
})

const KIND = {
  programme: {
    heading: "Professional Certificate",
    body:    "has successfully completed all requirements, including the final assessment, and has demonstrated the advanced knowledge and skills required for the professional certification programme",
  },
  workshop: {
    heading: "Certificate of Participation",
    body:    "has participated in the",
  },
} as const

const SIGNATORIES = [
  { label: "Executive Director", file: "images/signatures/executive-director.png", left: 101 },
  { label: "Program Director",   file: "images/signatures/program-director.png",   left: 518 },
]

export type QrMatrix = { size: number; data: ArrayLike<number> }

/** One path for the whole QR code: crisp at any zoom, tiny file. */
function QrCode({ qr }: { qr: QrMatrix }) {
  let d = ""
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.data[y * qr.size + x]) d += `M${x} ${y}h1v1h-1z`
    }
  }
  const box = qr.size + 4 // quiet zone of two modules each side
  return (
    <Svg style={s.qr} viewBox={`-2 -2 ${box} ${box}`}>
      <Path d={d} fill={NAVY} />
    </Svg>
  )
}

type Props = {
  cert:      Pick<VerifiedCertificate, "kind" | "recipientName" | "title" | "detailLine" | "number" | "issuedAt">
  /** Shown without the protocol, e.g. iarps.com/certificates/verify/ARPS-2026-00042. */
  verifyUrl: string
  qr:        QrMatrix
}

export function CertificatePDF({ cert, verifyUrl, qr }: Props) {
  const kind = KIND[cert.kind]
  // The programme sentence runs to two lines, the workshop one to one;
  // the title and detail line follow on from wherever it ends.
  const bodyLines  = cert.kind === "programme" ? 2 : 1
  const titleTop   = 287 + bodyLines * 17.25 + 10
  const titleSize  = cert.title.length > 70 ? 17 : cert.title.length > 45 ? 20 : 23
  const titleLines = Math.ceil((cert.title.length * titleSize * 0.5) / (W - 120))
  const detailTop  = titleTop + titleLines * titleSize * 1.25 + 6
  // Long names step down so they stay inside the border.
  const nameLength = cert.recipientName.length
  const nameSize   = nameLength > 36 ? 26 : nameLength > 26 ? 32 : 38

  return (
    <Document title={`${kind.heading} — ${cert.recipientName}`} author="ARPS Institute" subject={cert.title}>
      <Page size="LETTER" orientation="landscape" style={s.page}>
        <View style={s.outer} fixed />
        <View style={s.inner} fixed />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
        <Image src={asset("brand/arps-mark.png")} style={s.watermark} />
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={asset("brand/arps-logo.png")} style={s.logo} />

        <Text style={s.heading}>{kind.heading}</Text>
        <View style={s.accent} />
        <Text style={s.certify}>This is to certify that</Text>
        <Text style={{ ...s.name, fontSize: nameSize, top: 219 + (38 - nameSize) * 0.8 }}>{cert.recipientName}</Text>
        <View style={s.nameRule} />

        <Text style={s.body}>{kind.body}</Text>
        <Text style={{ ...s.title, top: titleTop, fontSize: titleSize }}>{cert.title}</Text>
        {cert.detailLine ? <Text style={{ ...s.detail, top: detailTop }}>{cert.detailLine}</Text> : null}

        <View style={s.seal}>
          <View style={s.sealFill}>
            <View style={s.sealRing}>
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image src={asset("brand/arps-mark-white.png")} style={s.sealMark} />
            </View>
          </View>
        </View>

        {SIGNATORIES.map(sig => (
          <View key={sig.label} style={{ ...s.signature, left: sig.left, top: 433 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={asset(sig.file)} style={s.sigImage} />
            <View style={s.sigLine} />
            <Text style={s.sigLabel}>{sig.label}</Text>
          </View>
        ))}

        <View style={s.metaLeft}>
          <Text><Text style={s.strong}>Certificate No.</Text> {cert.number}</Text>
          <Text><Text style={s.strong}>Date of issue</Text> {fmtCertificateDate(cert.issuedAt)}</Text>
        </View>
        <View style={s.metaRight}>
          <Text style={s.strong}>Verify this certificate</Text>
          <Text>Scan the code or visit {verifyUrl.replace(/^https?:\/\/(www\.)?/, "")}</Text>
        </View>
        <QrCode qr={qr} />
      </Page>
    </Document>
  )
}
