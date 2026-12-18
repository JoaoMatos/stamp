import { auth } from "@/lib/auth/server";
import { route } from "@/lib/http/route";

// Better Auth answers every request under /api/auth: sign-up, sign-in,
// sign-out and the session. Its paths are listed in the Better Auth docs.
const handler = route((request) => auth().handler(request));

export { handler as GET, handler as POST };
