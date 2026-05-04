import NextAuth, { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "../../../src/lib/prisma";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      try {
        await prisma.user.upsert({
          where: { email: user.email },
          update: { name: user.name, image: user.image },
          create: { email: user.email, name: user.name, image: user.image },
        });
        return true;
      } catch (e) {
        console.error("[Auth] signIn error:", e);
        return false;
      }
    },

    async jwt({ token, user, trigger }) {
      if (user?.email) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { email: user.email },
            select: { id: true, onboardingDone: true },
          });
          token.userId = dbUser?.id;
          token.onboardingDone = dbUser?.onboardingDone ?? false;
        } catch (e) {
          console.error("[Auth] jwt DB error:", e);
        }
      } else if (trigger === "update" && token.email) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { email: token.email as string },
            select: { onboardingDone: true },
          });
          if (dbUser) token.onboardingDone = dbUser.onboardingDone;
        } catch (e) {
          console.error("[Auth] jwt update error:", e);
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.userId;
        (session.user as any).onboardingDone = token.onboardingDone;
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth",
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export default NextAuth(authOptions);
