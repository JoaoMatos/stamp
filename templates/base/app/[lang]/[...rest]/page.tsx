import { notFound } from "next/navigation";

/**
 * Any address that no page matches ends here, so visitors get the
 * translated not-found page inside the normal layout.
 */
export default function UnknownPage() {
  notFound();
}
