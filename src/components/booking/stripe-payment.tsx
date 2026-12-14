"use client";

import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatYen } from "@/lib/booking/pricing";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";

let stripePromise: Promise<Stripe | null> | null = null;
function getStripePromise() {
  if (!publishableKey) return null;
  if (!stripePromise) stripePromise = loadStripe(publishableKey);
  return stripePromise;
}

export function isStripePublishableConfigured() {
  return Boolean(publishableKey);
}

type Billing = { name?: string; email?: string; phone?: string };

function StripeCheckoutForm({
  clientSecret,
  total,
  billing,
  disabled,
  returnPath,
  onSuccess,
}: {
  clientSecret: string;
  total: number;
  billing: Billing;
  disabled: boolean;
  returnPath: string;
  onSuccess: (paymentIntentId: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!stripe || !elements || paying) return;
    setError("");
    setPaying(true);
    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setError(submitError.message || "カード情報を確認してください。");
        setPaying(false);
        return;
      }
      const returnUrl = `${window.location.origin}${returnPath}`;
      const { error: confirmError, paymentIntent } =
        await stripe.confirmPayment({
          elements,
          clientSecret,
          confirmParams: {
            return_url: returnUrl,
            payment_method_data: {
              billing_details: {
                name: billing.name || undefined,
                email: billing.email || undefined,
                phone: billing.phone || undefined,
              },
            },
          },
          redirect: "if_required",
        });
      if (confirmError) {
        setError(
          confirmError.message ||
            "お支払いに失敗しました。カード情報をご確認ください。",
        );
        setPaying(false);
        return;
      }
      if (
        paymentIntent &&
        (paymentIntent.status === "succeeded" ||
          paymentIntent.status === "processing")
      ) {
        onSuccess(paymentIntent.id);
        return;
      }
      setError("お支払いが完了しませんでした。もう一度お試しください。");
      setPaying(false);
    } catch {
      setError("お支払いに失敗しました。もう一度お試しください。");
      setPaying(false);
    }
  }

  return (
    <div>
      <PaymentElement
        options={{
          layout: "tabs",
          fields: {
            billingDetails: { name: "never", email: "never", phone: "never" },
          },
        }}
      />
      {error ? <p className="mt-4 text-xs text-red-300/90">{error}</p> : null}
      <Button
        type="button"
        disabled={!stripe || !elements || paying || disabled}
        className="mt-6 w-full rounded-none bg-[#c4a574] py-6 text-xs tracking-[0.18em] text-[#161410] hover:bg-[#d4b884] disabled:opacity-60"
        onClick={handleSubmit}
      >
        {paying ? "お支払い処理中…" : `予約を確定する（${formatYen(total)}）`}
      </Button>
      <p className="mt-3 text-[11px] leading-relaxed text-[#8a8175]">
        カード情報はStripeが安全に処理します。当サイトにカード番号は保存されません。
      </p>
    </div>
  );
}

export function StripePaymentSection(props: {
  clientSecret: string;
  total: number;
  billing: Billing;
  disabled: boolean;
  returnPath: string;
  onSuccess: (paymentIntentId: string) => void;
}) {
  const promise = getStripePromise();
  if (!promise) return null;
  return (
    <Elements
      stripe={promise}
      options={{
        clientSecret: props.clientSecret,
        locale: "ja",
        appearance: {
          theme: "night",
          variables: {
            colorPrimary: "#c4a574",
            colorBackground: "#12100e",
            colorText: "#f0ebe3",
            colorDanger: "#fca5a5",
            borderRadius: "0px",
          },
        },
      }}
    >
      <StripeCheckoutForm {...props} />
    </Elements>
  );
}
