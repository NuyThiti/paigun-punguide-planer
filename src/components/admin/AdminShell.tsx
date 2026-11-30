"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Flag, LayoutDashboard, ShieldCheck, ShieldX } from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";
import { Spinner } from "@/components/ui/Spinner";
import { BackendAuthenticationError } from "@/lib/authenticated-fetch";
import { checkIsAdmin } from "@/lib/admin-api";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/moderation", label: "คิวตรวจเนื้อหา", icon: ShieldCheck, exact: false },
  { href: "/admin/reports", label: "คิวรายงาน", icon: Flag, exact: false },
];

type AccessState = "checking" | "allowed" | "denied" | "error";

// Client-side gate for every /admin page. The real protection is on the
// backend (every /admin route answers 404 to non-admins); this only decides
// whether to show the back office or a "no access" page.
export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { backendUser, isLoading } = useAuth();
  const [access, setAccess] = useState<AccessState>("checking");

  useEffect(() => {
    if (!isLoading && !backendUser) router.replace("/login");
  }, [isLoading, backendUser, router]);

  const userId = backendUser?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    checkIsAdmin()
      .then((isAdmin) => {
        if (!cancelled) setAccess(isAdmin ? "allowed" : "denied");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof BackendAuthenticationError) {
          router.replace("/login");
          return;
        }
        setAccess("error");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, router]);

  if (isLoading || !backendUser || access === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-surface)]">
        <Spinner size={28} />
      </div>
    );
  }

  if (access !== "allowed") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--color-surface)] px-4 text-center">
        <ShieldX size={40} className="text-[var(--color-muted)]" />
        <h1 className="text-lg font-bold">
          {access === "denied" ? "ไม่มีสิทธิ์เข้าหน้านี้" : "ตรวจสอบสิทธิ์ไม่สำเร็จ"}
        </h1>
        <p className="max-w-sm text-sm text-[var(--color-muted)]">
          {access === "denied"
            ? "บัญชีนี้ไม่ได้อยู่ในรายชื่อผู้ดูแลระบบ หากควรมีสิทธิ์ ให้ติดต่อทีมพัฒนาเพื่อเพิ่ม user id ใน MODERATION_ADMIN_USER_IDS"
            : "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง"}
        </p>
        <p className="text-xs text-[var(--color-muted)]">
          user id: <code className="select-all">{backendUser.id}</code>
        </p>
        <Link href="/main" className="mt-2 text-sm font-semibold text-[var(--color-primary)]">
          กลับหน้าแรก
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface)]">
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href="/admin" className="text-base font-extrabold text-[var(--color-brand-green)]">
            PunGuide <span className="font-semibold text-[var(--color-muted)]">หลังบ้าน</span>
          </Link>
          <nav className="flex flex-1 gap-1 overflow-x-auto">
            {NAV.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                    active
                      ? "bg-[var(--color-sel-bg)] text-[var(--color-brand-green)]"
                      : "text-[var(--color-muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <span className="hidden text-xs text-[var(--color-muted)] sm:inline">
            @{backendUser.username}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
