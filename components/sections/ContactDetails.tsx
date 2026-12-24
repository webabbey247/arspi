import { getPublicContactDetails } from "@/lib/public-data"

const labelCls = "font-body text-[0.75rem] tracking-[0.07em] uppercase font-medium text-[#637AA3]"
const valueCls = "font-body text-[0.9375rem] sm:text-[1rem] tracking-[-0.005em] leading-[1.7] font-normal text-[#262b40] hover:text-[#0474C4] break-all"

/** "Contact details" on the Contact page, as set under Settings by an admin.
 *  A detail that hasn't been set is left out. */
export default async function ContactDetails() {
  const { contactEmail, contactPhone } = await getPublicContactDetails()
  if (!contactEmail && !contactPhone) return null

  return (
    <div className="flex flex-col justify-start items-start w-full gap-3 md:gap-4 mt-2 md:mt-4">
      <h4 className="font-heading text-[1.125rem] sm:text-[1.25rem] md:text-[1.375rem] tracking-[-0.005em] leading-[1.3] font-semibold text-[#0474C4]">
        Contact details
      </h4>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 sm:gap-6 lg:gap-4 w-full">
        {contactEmail && (
          <div className="flex flex-col gap-0.5 min-w-0">
            <dt className={labelCls}>Email</dt>
            <dd><a href={`mailto:${contactEmail}`} className={valueCls}>{contactEmail}</a></dd>
          </div>
        )}
        {contactPhone && (
          <div className="flex flex-col gap-0.5 min-w-0">
            <dt className={labelCls}>Phone</dt>
            <dd><a href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`} className={valueCls}>{contactPhone}</a></dd>
          </div>
        )}
      </dl>
    </div>
  )
}
