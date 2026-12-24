import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Google from "next-auth/providers/google";
import Github from "next-auth/providers/github";
import { db } from "@/server";
import Credentials from "@auth/core/providers/credentials";
import { consumeTwoFactorCode } from "./auth-tokens";
import { LoginSchema } from "@/types/login-schema";
import { eq } from "drizzle-orm";
import { accounts, users } from "./schema";
import bcrypt from "bcrypt";
import { errorKind } from "./orders/log-failure";
import Stripe from "stripe";

const LOGIN_PAGE = "/auth/login";

export const { handlers, signOut, signIn, auth } = NextAuth({
  adapter: DrizzleAdapter(db),
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt" },
  // OAuth errors such as OAuthAccountNotLinked land on our own login page.
  pages: { signIn: LOGIN_PAGE, error: LOGIN_PAGE },
  events: {
    createUser: async ({ user }) => {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
        apiVersion: "2024-06-20",
      });

      const customer = await stripe.customers.create({
        email: user.email!,
        name: user.name!,
      });
      await db
        .update(users)
        .set({ customerId: customer.id })
        .where(eq(users.id, user.id!));
    },
  },
  callbacks: {
    async session({ session, token }) {
      if (session && token.sub) {
        session.user.id = token.sub;
      }
      if (session.user && token.role) {
        session.user.role = token.role as string;
      }
      if (session.user) {
        session.user.isTwoFactorEnabled = token.isTwoFactorEnabled as boolean;
        session.user.name = token.name;
        session.user.email = token.email as string;
        session.user.isOAuth = token.isOAuth as boolean;
        session.user.image = token.image as string;
      }
      return session;
    },
    async jwt({ token }) {
      if (!token.sub) return token;
      try {
        const existingUser = await db.query.users.findFirst({
          where: eq(users.id, token.sub),
        });
        // The account was deleted: its sessions end.
        if (!existingUser) return null;
        const existingAccount = await db.query.accounts.findFirst({
          where: eq(accounts.userId, existingUser.id),
        });
        token.isOAuth = !!existingAccount;
        token.name = existingUser.name;
        token.email = existingUser.email;
        token.role = existingUser.role;
        token.isTwoFactorEnabled = existingUser.twoFactorEnabled;
        token.image = existingUser.image;
      } catch (error) {
        // Auth.js removes the session cookie when this callback throws.
        console.error("Could not refresh the session", errorKind(error));
        // The old role can be out of date. The next good read brings it back.
        token.role = "user";
      }
      return token;
    },
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    Github({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
    }),
    Credentials({
      authorize: async (credentials) => {
        const validatedFields = LoginSchema.safeParse(credentials);
        if (validatedFields.success) {
          const { email, password, code } = validatedFields.data;
          const user = await db.query.users.findFirst({
            where: eq(users.email, email),
          });
          if (!user || !user.password) return null;
          const matchPassword = await bcrypt.compare(password, user.password);
          // This is the last gate: /api/auth can be called without emailSignIn.
          if (!matchPassword || !user.emailVerified) return null;
          if (user.twoFactorEnabled) {
            const codeOk =
              !!code &&
              (await consumeTwoFactorCode(db, email, code, new Date()));
            if (!codeOk) return null;
          }
          return user;
        }

        return null;
      },
    }),
  ],
});
