import { withAuth } from "next-auth/middleware";

// Only enforce authentication here.
// The onboarding redirect is handled inside dashboard/page.tsx, which reads
// onboardingDone directly from the DB — so it is always fresh and never stale.
export default withAuth({
  pages: { signIn: "/auth" },
  callbacks: { authorized: ({ token }) => !!token },
});

export const config = { matcher: ["/dashboard/:path*", "/onboarding"] };
