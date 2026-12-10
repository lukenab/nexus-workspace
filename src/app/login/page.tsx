import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { LoginScreen } from "@/components/login/login-screen";
import { CityScene } from "@/components/scene/city-scene";
import { SCENE_COOKIE, sceneOf } from "@/config/scenes";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false },
};

/**
 * ?error= and the cookie of the scene are read at request time, so they sit inside Suspense; the rest of the page is static. The scene is the one this browser chose (the cookie `nx-scene`, written by the app),
 * and the default for a visitor who never chose, so it is the same one the app shows after signing in: it does not change on the way.
 */
async function LoginWithError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  const scene = sceneOf((await cookies()).get(SCENE_COOKIE)?.value);
  return <LoginScreen scene={<CityScene className="lg-se" fixedLevel={2} scene={scene} locked />} error={typeof error === "string" ? error : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<div className="lg-root" aria-hidden="true" />}>
      <LoginWithError searchParams={searchParams} />
    </Suspense>
  );
}
