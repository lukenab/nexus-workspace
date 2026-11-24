import Link from "next/link";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { NAV_BY_ID } from "@/config/navigation";
import type { PageId } from "@/types/nexus";

/** Empty state for sections that are not built yet. */
export function ComingSoon({ page }: { page: PageId }) {
  const { label, icon } = NAV_BY_ID[page];
  return (
    <section className="glass flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Icon d={icon} size={48} strokeWidth={1.5} className="text-accent" />
      <h2 className="m-0 text-2xl font-extrabold">{label} sắp có</h2>
      <p className="m-0 max-w-[420px] text-[15px] leading-normal text-muted">
        Màn hình này sẽ được dựng ở bước tiếp theo của lộ trình. Bây giờ bạn có thể xem Kế hoạch và Hôm nay.
      </p>
      <Link href="/plan" className={buttonVariants({ variant: "ink" })}>
        Về Kế hoạch
      </Link>
    </section>
  );
}
