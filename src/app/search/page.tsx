import { redirect } from "next/navigation";
import { searchDestination } from "@/lib/guide-search";

/** Front-door search: a matching franchise opens its guide directly;
 *  anything else lands on Discover search results. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  redirect(searchDestination(q ?? ""));
}
