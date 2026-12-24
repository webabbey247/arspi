import * as yup from "yup"
import { BUDGETS, SERVICE_AREAS, TIMELINES } from "@/lib/consulting"

/** Shared by the public form and POST /api/consulting. */
export const consultationSchema = yup.object({
  fullName:     yup.string().trim().required("Full name is required").min(2, "Full name must be at least 2 characters").max(120),
  organisation: yup.string().trim().required("Organisation is required").max(160),
  email:        yup.string().trim().lowercase().required("Email address is required").email("Please enter a valid email address"),
  phone: yup
    .string()
    .trim()
    .optional()
    .matches(/^[+\d\s\-().]{7,20}$/, { message: "Please enter a valid phone number", excludeEmptyString: true }),
  serviceArea:  yup.string().required().oneOf(SERVICE_AREAS, "Choose a service area"),
  timeline:     yup.string().required().oneOf(TIMELINES, "Choose a timeline"),
  budget:       yup.string().required().oneOf(BUDGETS, "Choose a budget range"),
  message:      yup.string().trim().required("Tell us about your project").min(10, "Please add a little more detail (10 characters or more)").max(5000),
})

export type ConsultationInput = Omit<yup.InferType<typeof consultationSchema>, "phone"> & { phone?: string }
