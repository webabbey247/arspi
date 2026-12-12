import { NextRequest, NextResponse } from "next/server"
import type Stripe from "stripe"
import { stripe } from "@/lib/stripe"
import { confirmCheckout, expireCheckout } from "@/services/checkout.service"

/** POST /api/webhooks/stripe
 *  Verifies the Stripe signature and hands paid / expired checkouts (programme
 *  payments and workshop registrations) to services/checkout.service.
 *  Must be added to the Stripe dashboard: https://dashboard.stripe.com/webhooks
 *
 *  Events handled:
 *   - checkout.session.completed / async_payment_succeeded → confirmCheckout
 *   - checkout.session.expired                              → expireCheckout
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const sig     = req.headers.get("stripe-signature")

  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    console.error("[Stripe webhook] Signature verification failed:", err)
    return NextResponse.json({ error: "Webhook signature verification failed." }, { status: 400 })
  }

  try {
    switch (event.type) {
      // "completed" fires as soon as checkout finishes — for delayed payment
      // methods that's before the money arrives, so act only when Stripe says
      // it's paid; those methods confirm later with async_payment_succeeded.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session
        if (session.payment_status === "paid") await confirmCheckout(session)
        break
      }
      case "checkout.session.expired":
        await expireCheckout(event.data.object as Stripe.Checkout.Session)
        break
      default:
        break
    }
  } catch (err) {
    console.error("[Stripe webhook] Handler error:", err)
    return NextResponse.json({ error: "Webhook handler failed." }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
