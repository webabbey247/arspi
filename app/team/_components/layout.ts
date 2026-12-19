// Shared by the page and its loading placeholder so the two line up.
export const PAGE_BODY = "bg-white px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20 w-full space-y-14 sm:space-y-20"
export const CARD_GRID = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-10"

/** Photo width inside a card. The first category on the page gets full-width
 *  photos; every category after it gets smaller ones. */
export const photoWidth = (sectionIndex: number) => sectionIndex === 0 ? "w-full" : "w-2/3"
