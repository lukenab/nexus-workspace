import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginScreen } from "@/components/login/login-screen";
import { CityScene } from "@/components/scene/city-scene";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false },
};

/** ?error= is read at request time, so it sits inside Suspense; the rest of the page is static. */
async function LoginWithError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  return <LoginScreen scene={<CityScene className="lg-se" fixedLevel={2} scene="saigon" locked />} error={typeof error === "string" ? error : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<div className="lg-root" aria-hidden="true" />}>
      <LoginWithError searchParams={searchParams} />
    </Suspense>
  );
}
