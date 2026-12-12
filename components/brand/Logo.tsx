import Image from "next/image"

/** The ARPS Institute logo. Files live in /public/brand. */
const FILES = {
  full: { color: "/brand/arps-logo.png", white: "/brand/arps-logo-white.png", width: 1059, height: 240 },
  mark: { color: "/brand/arps-mark.png", white: "/brand/arps-mark-white.png", width: 512,  height: 512 },
} as const

type LogoProps = {
  /** "full" is the mark with the wordmark; "mark" is the round A alone. */
  variant?:  keyof typeof FILES
  /** "white" for dark backgrounds. */
  tone?:     "color" | "white"
  /** Size it with a height class, e.g. "h-9 w-auto". */
  className?: string
  priority?: boolean
}

export default function Logo({ variant = "full", tone = "color", className, priority }: LogoProps) {
  const f = FILES[variant]
  return (
    <Image
      src={f[tone]}
      alt="ARPS Institute"
      width={f.width}
      height={f.height}
      className={className}
      priority={priority}
    />
  )
}

/** Dashboard tile: the white mark on the LMS gradient. */
export function BrandMark({ className = "w-[42px] h-[42px]" }: { className?: string }) {
  return (
    <span className={`grid place-items-center rounded-[12px] bg-[linear-gradient(145deg,#2C2368,#6655DF)] shrink-0 ${className}`}>
      <Logo variant="mark" tone="white" className="w-[72%] h-auto" />
    </span>
  )
}
