
import GeneralContactForm from "@/components/forms/GeneralContactForm";
import PageHero from "@/components/sections/PageHero";
import GlobalOfficesSection from "@/components/sections/GlobalOfficesSection";
import MainOffice from "@/components/sections/MainOffice";
import ContactDetails from "@/components/sections/ContactDetails";
import withLayout from "@/hooks/useLayout";

const ContactPage = () => {
  return (
    <>
      <PageHero
        tagline="Get in Touch"
        captionTextOne="We'd Love to "
        highlightText="Hear from You"
        description="Whether you're exploring our programmes, looking to partner with us, need support with a product, or want to discuss institutional consulting — our team is here and ready to help."
        pageType="contact"
        imageUrl="/images/customer-care-support.jpg"
      />

      <section className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] max-w-360 mx-auto w-full px-4 sm:px-6 md:px-8 lg:px-8 gap-y-6 md:gap-y-4 lg:gap-x-10 lg:gap-y-8 lg:items-start lg:grid-rows-[auto_1fr]">
        {/* Left column, top: intro and contact details */}
        <div className="pt-8 pb-2 md:pt-12 md:pb-4 lg:pt-16 lg:pb-0 lg:col-start-1 lg:row-start-1 flex flex-col justify-start gap-4 w-full max-w-none md:max-w-xl lg:max-w-md">
          <h2 className="font-heading text-[1.375rem] sm:text-[1.5rem] md:text-[1.75rem] tracking-[-0.01em] leading-tight font-semibold text-[#0474C4]">
            Get in touch
          </h2>

          <div className="flex flex-col gap-2">
            <p className="font-body text-[0.9375rem] sm:text-[1rem] tracking-[-0.005em] leading-[1.7] font-normal text-[#262b40]">
              Have a question that isn&apos;t covered in our FAQ? Simply complete
              the form below.
            </p>
          </div>

          <ContactDetails />
        </div>
        {/* Right column: the form. On phones it comes before the main office. */}
        <div className="pb-6 md:pb-8 md:pt-4 lg:py-16 lg:col-start-2 lg:row-start-1 lg:row-span-2 w-full relative lg:max-w-2xl lg:ms-auto">
          <div className="bg-[#F9F9FB] rounded flex flex-col justify-start gap-5 sm:gap-6 md:gap-8 items-start p-4 sm:p-6 md:p-8 lg:p-10 w-full relative z-10">
            <div className="block space-y-3 sm:space-y-4">
              <h2 className="font-heading text-[1.375rem] sm:text-[1.5rem] md:text-[1.75rem] tracking-[-0.01em] leading-tight font-semibold text-[#0474C4]">
                How Can We Help?
              </h2>

              <p className="font-body text-[0.9375rem] sm:text-[1rem] tracking-[-0.005em] leading-[1.7] font-normal text-[#262b40]">
                Use the tabs below to route your message to the right team. We
                typically respond within 24–48 hours.
              </p>
            </div>

            <GeneralContactForm />
          </div>
        </div>

        {/* Left column, below the intro: the main office */}
        <MainOffice className="pb-10 md:pb-12 lg:pb-16 lg:col-start-1 lg:row-start-2 w-full max-w-none lg:max-w-md" />
      </section>

      {/* Every other office */}
      <GlobalOfficesSection />
    </>
  );
};

export default withLayout(ContactPage);
