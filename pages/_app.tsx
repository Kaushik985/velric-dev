import "@/styles/globals.css";
import "@/styles/glassmorphic.css";
import type { AppProps } from "next/app";
import type { NextPage } from "next";
import type { ReactElement, ReactNode } from "react";
import Head from "next/head";
import { SessionProvider } from "next-auth/react";
import ReduxProvider from "@/components/ReduxProvider";
import { AuthProvider } from "@/contexts/AuthContext";

export type NextPageWithLayout<P = {}, IP = P> = NextPage<P, IP> & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

export default function App({ Component, pageProps: { session, ...pageProps } }: AppPropsWithLayout) {
  // Use the layout defined at the page level, if available
  const getLayout = Component.getLayout ?? ((page) => page);

  return (
    <SessionProvider session={session}>
      <ReduxProvider>
        <AuthProvider>
          <Head>
            <link
              rel="icon"
              type="image/png"
              sizes="32x32"
              href="/assets/logo.png"
            />
            <link
              rel="icon"
              type="image/png"
              sizes="16x16"
              href="/assets/logo.png"
            />
          </Head>
          {getLayout(<Component {...pageProps} />)}
        </AuthProvider>
      </ReduxProvider>
    </SessionProvider>
  );
}
