import type { Metadata } from "next"
import PersonalDataTool from "./_components/PersonalDataTool"

export const metadata: Metadata = { title: "Personal data" }

type Props = { searchParams: Promise<{ email?: string }> }

/** Admin personal-data tool; ?email= opens straight onto one person. */
export default async function AdminPersonalDataPage({ searchParams }: Props) {
  const { email } = await searchParams
  return <PersonalDataTool email={email ?? ""} />
}
