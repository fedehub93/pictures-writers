"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { BeatLoader } from "react-spinners";

import { Button } from "@/shared/ui/button";

const CHECKOUT_ERROR_MESSAGE = "Qualcosa è andato storto!";

interface BuyProps {
  productId: string;
}
export const BuyButton = ({ productId }: BuyProps) => {
  const [isLoading, setIsLoading] = useState(false);

  const notifyFailure = () => toast.error(CHECKOUT_ERROR_MESSAGE);

  const onBuy = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId }),
      });

      if (!res.ok) {
        notifyFailure();
        return;
      }

      const data: { url?: string } | null = await res.json().catch(() => null);

      if (!data?.url) {
        notifyFailure();
        return;
      }

      window.location.assign(data.url);
    } catch {
      notifyFailure();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <Button type="button" className="flex" onClick={onBuy}>
        Acquista
        <BeatLoader color="white" loading={isLoading} className={`ml-4`} />
      </Button>
    </div>
  );
};
