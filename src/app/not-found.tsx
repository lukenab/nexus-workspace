import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg p-5 text-ink">
      <section className="glass flex flex-col items-center gap-3 px-6 py-14 text-center">
        <h1 className="m-0 text-2xl font-extrabold">Không tìm thấy trang</h1>
        <p className="m-0 max-w-[420px] text-[15px] leading-normal text-muted">Đường dẫn này không tồn tại trong Nexus.</p>
        <Link href="/today" className={buttonVariants({ variant: "ink" })}>
          Về Hôm nay
        </Link>
      </section>
    </main>
  );
}
