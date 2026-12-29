import { db } from "@/lib/db";

export const getPurchasedWebinar = async (webinarRootId: string) => {
  const w = await db.purchase.findMany({
    where: { productId: webinarRootId },
    select: { id: true },
  });

  return w.length;
};
