import { revalidateTag } from "next/cache";
import { CACHE_TAGS, clientsListTag } from "@/lib/cache-tags";
import { ClientCategory } from "@prisma/client";

export function invalidateClientsCache(category?: ClientCategory) {
  try {
    revalidateTag(CACHE_TAGS.clients);
    revalidateTag(clientsListTag(category));
    revalidateTag(clientsListTag());
    revalidateTag(CACHE_TAGS.taskFormOptions);
  } catch (error) {
    console.error("Failed to invalidate clients cache:", error);
  }
}
